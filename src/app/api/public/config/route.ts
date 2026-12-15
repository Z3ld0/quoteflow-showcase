import { json } from '@/lib/server/http';
export async function GET(){
  const value=process.env.CONTACT_URL;
  let contact:string|null=null;
  try{if(value){const url=new URL(value);if(['https:','mailto:'].includes(url.protocol)&&!url.username&&!url.password)contact=url.href;}}catch{/* An invalid destination is not advertised. */}
  const email=process.env.SECURITY_CONTACT_EMAIL;
  return json({contact_url:contact,security_contact_email:email&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)?email:null});
}
