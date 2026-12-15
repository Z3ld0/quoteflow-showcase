import { listData } from '@/lib/server/data';
import { json,route } from '@/lib/server/http';
export async function GET(request:Request){return route(async()=>json(await listData(new URL(request.url))));}
