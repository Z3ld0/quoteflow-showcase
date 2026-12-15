import { detailData,resourceSchema } from '@/lib/server/data';
import { HttpError,json,route } from '@/lib/server/http';
export async function GET(_request:Request,{params}:{params:Promise<{resource:string;id:string}>}){return route(async()=>{
  const {resource,id}=await params;const r=resourceSchema.safeParse(resource);if(!r.success)throw new HttpError(404,'NOT_FOUND','Record not found.');return json(await detailData(r.data,id));
});}
