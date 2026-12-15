import sharp from 'sharp';
import { z } from 'zod';
import { detectImageType, MAX_IMAGE_PIXELS, MAX_UPLOAD_BYTES,uuidSchema } from '@/lib/domain';
import { context,internalClient } from '@/lib/server/supabase';
import { assertOrigin,boundedBytes,databaseError,HttpError,json,route } from '@/lib/server/http';
import { rateLimit } from '@/lib/server/rate-limit';
export const runtime='nodejs';
export const maxDuration=30;
export async function POST(request:Request){return route(async()=>{
  assertOrigin(request);const ctx=await context();if(ctx.organization.is_demo)throw new HttpError(403,'DEMO_UPLOADS_DISABLED','The public demo accepts synthetic seed attachments only.');
  if(ctx.membership.role==='customer')throw new HttpError(403,'FORBIDDEN','A team member must request and process photos.');
  await rateLimit(request,'upload',15,3600,ctx.user.id);
  const maxBody=MAX_UPLOAD_BYTES+32_000;
  if(!/^multipart\/form-data\s*;/i.test(request.headers.get('content-type')??''))throw new HttpError(415,'CONTENT_TYPE','Choose one image using the upload form.');
  const bytes=await boundedBytes(request,maxBody);
  let form:FormData;
  try{form=await new Response(new Uint8Array(bytes),{headers:{'Content-Type':request.headers.get('content-type')??''}}).formData();}catch{throw new HttpError(400,'INVALID_INPUT','The upload form could not be read. Choose the image and retry.');}
  const file=form.get('file');const opportunityId=form.get('opportunity_id');
  const parsedOpportunity=uuidSchema.safeParse(opportunityId);
  if(!(file instanceof File)||form.getAll('file').length!==1||!parsedOpportunity.success)throw new HttpError(422,'INVALID_INPUT','Choose one image and a valid opportunity.');
  if(file.size>MAX_UPLOAD_BYTES)throw new HttpError(413,'TOO_LARGE','Compress the image below 3 MB and retry.');
  const original=Buffer.from(await file.arrayBuffer());const actualType=detectImageType(original);
  if(!actualType||actualType!==file.type)throw new HttpError(415,'UNSUPPORTED_FILE','The file content must be JPEG, PNG or WebP. PDF uploads are disabled until a quarantine scanner is configured.');
  let processed:Buffer;
  try{processed=await sharp(original,{limitInputPixels:MAX_IMAGE_PIXELS,animated:false}).rotate().resize({width:1600,height:1600,fit:'inside',withoutEnlargement:true}).jpeg({quality:82}).toBuffer();}catch{throw new HttpError(415,'INVALID_IMAGE','The image could not be decoded or exceeds the pixel limit.');}
  const filename=file.name.replace(/[^a-zA-Z0-9._ -]/g,'').slice(0,100).replace(/\.[^.]+$/,'')+'.jpg';
  const {data:result,error}=await ctx.supabase.rpc('qf_command',{payload:{action:'create_attachment',organization_id:ctx.organization.id,opportunity_id:parsedOpportunity.data,filename,media_type:'image/jpeg',byte_size:processed.length,request_id:crypto.randomUUID()}});if(error)databaseError(error);
  const record=z.object({id:z.uuid(),storage_path:z.string().max(200)}).parse(result);
  if(!record.storage_path.startsWith(`${ctx.organization.id}/`))throw new HttpError(503,'UPLOAD_FAILED','The upload destination could not be confirmed.');
  // Bounded privileged byte write: target was allocated by user-context RPC;
  // bytes passed validation and sharp. Direct user Storage INSERT is denied.
  const {error:uploadError}=await internalClient().storage.from('quote-attachments').upload(record.storage_path,processed,{contentType:'image/jpeg',upsert:false,cacheControl:'0'});
  if(uploadError)throw new HttpError(503,'UPLOAD_FAILED','The upload was not confirmed. Your opportunity is safe; retry the photo.');
  const {error:finalError}=await ctx.supabase.rpc('qf_command',{payload:{action:'finalize_attachment',organization_id:ctx.organization.id,id:record.id,success:true,request_id:crypto.randomUUID()}});if(finalError)databaseError(finalError);
  return json({data:{id:record.id,filename},ok:true},201);
});}
