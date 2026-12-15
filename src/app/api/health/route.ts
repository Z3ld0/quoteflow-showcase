import { json } from '@/lib/server/http';
import { config } from '@/lib/server/config';
export const dynamic='force-dynamic';
export async function GET(){return json({status:'ok',configured:config().configured,version:'0.1.0'});}
