import { context } from '@/lib/server/supabase';
import { uuidSchema } from '@/lib/domain';
import { databaseError,HttpError,privateHeaders,route } from '@/lib/server/http';
import sharp from 'sharp';
export async function GET(_request:Request,{params}:{params:Promise<{id:string}>}){return route(async()=>{
  const {id}=await params;if(!uuidSchema.safeParse(id).success)throw new HttpError(404,'NOT_FOUND','File not found.');const ctx=await context();
  const {data:record,error}=await ctx.supabase.from('attachments').select('*').eq('id',id).eq('organization_id',ctx.organization.id).eq('status','ready').maybeSingle();if(error)databaseError(error);if(!record)throw new HttpError(404,'NOT_FOUND','File not found.');
  if(record.synthetic&&ctx.organization.is_demo){
    const svg='<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="640"><rect width="1000" height="640" fill="#f4f1e8"/><text x="55" y="75" font-family="sans-serif" font-size="28" fill="#173e48">QuoteFlow - fictional site plan</text><rect x="55" y="125" width="890" height="370" rx="4" fill="#ffffff" stroke="#173e48" stroke-width="4"/><path d="M500 125V495M55 310H500M700 125V495" stroke="#173e48" stroke-width="4"/><text x="100" y="220" font-family="sans-serif" font-size="24">Office A</text><text x="100" y="420" font-family="sans-serif" font-size="24">Office B</text><text x="530" y="320" font-family="sans-serif" font-size="24">Lobby</text><text x="730" y="320" font-family="sans-serif" font-size="24">Service area</text><text x="55" y="570" font-family="sans-serif" font-size="20" fill="#173e48">DEMO: synthetic illustration. No real address or customer photo.</text></svg>';
    const png=await sharp(Buffer.from(svg)).png().toBuffer();return new Response(png,{headers:{...privateHeaders,'Content-Type':'image/png','Content-Disposition':'inline; filename="fictional-site-plan.png"'}});
  }
  const {data,error:downloadError}=await ctx.supabase.storage.from('quote-attachments').download(record.storage_path);if(downloadError||!data)throw new HttpError(404,'NOT_FOUND','File is unavailable.');
  return new Response(data,{headers:{...privateHeaders,'Content-Type':record.mime_type,'Content-Disposition':`inline; filename="${record.name.replace(/[^a-zA-Z0-9._ -]/g,'')}"`}});
});}
