import { quoteDetailData } from '@/lib/server/data';
import { context } from '@/lib/server/supabase';
import { HttpError,privateHeaders,route } from '@/lib/server/http';
import { rateLimit } from '@/lib/server/rate-limit';
import { proposalPdf } from '@/lib/server/proposal-pdf';
export const runtime='nodejs';
export const maxDuration=30;
export async function GET(request:Request,{params}:{params:Promise<{id:string}>}){return route(async()=>{
  const ctx=await context();await rateLimit(request,'pdf',20,900,ctx.user.id);const {id}=await params;const quote=await quoteDetailData(id);
  const requested=new URL(request.url).searchParams.get('version');
  const version=requested?quote.versions?.find(v=>v.id===requested||String(v.version_number)===requested):quote.current_version;
  if(!version||!quote.customer)throw new HttpError(404,'NOT_FOUND','Proposal version not found.');
  const bytes=await proposalPdf(quote,version,ctx.organization,quote.customer);
  return new Response(Buffer.from(bytes),{headers:{...privateHeaders,'Content-Type':'application/pdf','Content-Disposition':`attachment; filename="${quote.number.replace(/[^a-zA-Z0-9-]/g,'')}-v${version.version_number}.pdf"`}});
});}
