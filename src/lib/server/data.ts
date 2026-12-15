import 'server-only';
import { z } from 'zod';
import { context } from './supabase';
import { databaseError, HttpError } from './http';

export const resourceSchema=z.enum(['opportunities','customers','quotes','follow_ups','service_items','memberships','audit_events','delivery_attempts']);
export type Resource=z.infer<typeof resourceSchema>;
export const idSchema=z.uuid();
const opportunityStatus=z.enum(['new','qualified','visit','quote','won','lost']);
const quoteStatus=z.enum(['draft','sent','approved','rejected','expired','superseded']);
const discountType=z.enum(['none','fixed','percentage']);
const quoteVersionValues=z.object({status:quoteStatus,locale:z.enum(['en-CA','es']),discount_type:discountType,tax_config:z.array(z.object({name:z.string(),rate_bps:z.number().int().min(0).max(10000)}))});
function filterValue<T>(schema:z.ZodType<T>,value:string){const result=schema.safeParse(value);if(!result.success)throw new HttpError(422,'INVALID_INPUT','Invalid filter.');return result.data;}

export async function listData(url:URL){
  const resource=filterValue(resourceSchema,url.searchParams.get('resource')??'');
  const ctx=await context();
  if(ctx.membership.role==='customer'&&!['quotes','customers'].includes(resource))throw new HttpError(403,'FORBIDDEN','This resource is not available.');
  if(resource==='audit_events'&&ctx.membership.role!=='owner')throw new HttpError(403,'FORBIDDEN','Owner access is required.');
  const page=Math.max(1,Math.min(10000,Number.parseInt(url.searchParams.get('page')??'1',10)||1));
  const pageSize=25;const search=(url.searchParams.get('search')??'').trim().slice(0,120).replace(/[%_\\]/g,'');
  const status=url.searchParams.get('status');const customerId=url.searchParams.get('customer_id');
  if(customerId)filterValue(idSchema,customerId);
  if(resource==='quotes'){
    let query=ctx.supabase.from('quotes').select('*,current_version:quote_versions!quotes_organization_id_current_version_id_fkey!inner(*),customers(id,name,email)',{count:'exact'}).eq('organization_id',ctx.organization.id);
    if(url.searchParams.get('include_archived')!=='1')query=query.is('archived_at',null);
    if(search)query=query.ilike('title',`%${search}%`);
    if(status)query=query.eq('current_version.status',filterValue(quoteStatus,status));
    if(customerId)query=query.eq('customer_id',customerId);
    const {data,error,count}=await query.order('created_at',{ascending:false}).range((page-1)*pageSize,page*pageSize-1);
    if(error)databaseError(error);
    return {data:(data??[]).map(row=>({...row,customer:row.customers})),count,page,page_size:pageSize};
  }
  if(resource==='opportunities'){
    let query=ctx.supabase.from('opportunities').select('*,customers(id,name,email)',{count:'exact'}).eq('organization_id',ctx.organization.id);
    if(search)query=query.ilike('title',`%${search}%`);
    if(status)query=query.eq('status',filterValue(opportunityStatus,status));
    if(customerId)query=query.eq('customer_id',customerId);
    if(url.searchParams.get('unassigned')==='1')query=query.is('assignee_id',null);
    const {data,error,count}=await query.order('created_at',{ascending:false}).range((page-1)*pageSize,page*pageSize-1);
    if(error)databaseError(error);
    return {data:(data??[]).map(row=>({...row,customer:row.customers})),count,page,page_size:pageSize};
  }
  if(resource==='memberships'){
    const {data,error,count}=await ctx.supabase.from('memberships').select('id,role,active,display_name,created_at',{count:'exact'}).eq('organization_id',ctx.organization.id).order('created_at').range((page-1)*pageSize,page*pageSize-1);
    if(error)databaseError(error);return {data:data??[],count,page,page_size:pageSize};
  }
  let query=ctx.supabase.from(resource).select('*',{count:'exact'}).eq('organization_id',ctx.organization.id);
  if(search&&['customers','service_items'].includes(resource))query=query.ilike('name',`%${search}%`);
  if(resource==='customers'&&url.searchParams.get('include_archived')!=='1')query=query.is('archived_at',null);
  if(resource==='follow_ups'&&status==='open')query=query.is('completed_at',null);
  const {data,error,count}=await query.order(resource==='service_items'?'name':'created_at',{ascending:resource==='service_items'}).range((page-1)*pageSize,page*pageSize-1);
  if(error)databaseError(error);return {data:data??[],count,page,page_size:pageSize};
}

export async function detailData(resource:Resource,id:string){
  if(!idSchema.safeParse(id).success)throw new HttpError(404,'NOT_FOUND','Record not found.');
  const ctx=await context();
  if(ctx.membership.role==='customer'&&!['quotes','customers'].includes(resource))throw new HttpError(403,'FORBIDDEN','This resource is not available.');
  if(['memberships','audit_events'].includes(resource)&&ctx.membership.role!=='owner')throw new HttpError(403,'FORBIDDEN','Owner access is required.');
  if(resource==='quotes'){
    const {data:quote,error}=await ctx.supabase.from('quotes').select('*').eq('id',id).eq('organization_id',ctx.organization.id).maybeSingle();
    if(error)databaseError(error);if(!quote)throw new HttpError(404,'NOT_FOUND','Record not found.');
    let versionQuery=ctx.supabase.from('quote_versions').select('*').eq('quote_id',id).eq('organization_id',ctx.organization.id).order('version_number',{ascending:false}).limit(50);
    if(ctx.membership.role==='customer'){
      if(!quote.current_version_id)throw new HttpError(404,'NOT_FOUND','The proposal is not available.');
      versionQuery=versionQuery.eq('id',quote.current_version_id);
    }
    const [versionRows,customer,payments,deliveries,messages,attachments]=await Promise.all([
      versionQuery,
      ctx.supabase.from('customers').select('*').eq('id',quote.customer_id).maybeSingle(),
      ctx.supabase.from('payment_records').select('*').eq('quote_id',id).order('recorded_at',{ascending:false}).limit(30),
      ctx.membership.role==='customer'||!quote.current_version_id?Promise.resolve({data:[],error:null}):ctx.supabase.from('delivery_attempts').select('*').eq('quote_version_id',quote.current_version_id).order('created_at',{ascending:false}).limit(20),
      quote.opportunity_id?ctx.supabase.from('opportunity_notes').select('body,created_at').eq('opportunity_id',quote.opportunity_id).eq('visibility','customer').order('created_at',{ascending:false}).limit(30):Promise.resolve({data:[],error:null}),
      quote.opportunity_id?ctx.supabase.from('attachments').select('id,name,mime_type,size_bytes').eq('opportunity_id',quote.opportunity_id).eq('shared_with_customer',true).eq('status','ready').limit(25):Promise.resolve({data:[],error:null})
    ]);
    for(const result of [versionRows,customer,payments,deliveries,messages,attachments])if(result.error)databaseError(result.error);
    const versionIds=(versionRows.data??[]).map(v=>v.id);
    const [lines,taxes]=await Promise.all([
      ctx.supabase.from('quote_lines').select('*').in('quote_version_id',versionIds).order('position'),
      ctx.supabase.from('tax_snapshots').select('*').in('quote_version_id',versionIds)
    ]);
    if(lines.error)databaseError(lines.error);if(taxes.error)databaseError(taxes.error);
    const versions=(versionRows.data??[]).map(version=>{
      const normalized=quoteVersionValues.safeParse(version);if(!normalized.success)throw new HttpError(503,'DATABASE_UNAVAILABLE','Proposal data is invalid.');
      return {...version,...normalized.data,lines:(lines.data??[]).filter(line=>line.quote_version_id===version.id).map(line=>{const type=discountType.safeParse(line.discount_type);if(!type.success)throw new HttpError(503,'DATABASE_UNAVAILABLE','Proposal data is invalid.');return {...line,discount_type:type.data,quantity:String(line.quantity)};}),taxes:(taxes.data??[]).filter(tax=>tax.quote_version_id===version.id)};
    });
    return {data:{...quote,customer:customer.data,customers:customer.data,versions,current_version:versions.find(version=>version.id===quote.current_version_id)??null,payments:payments.data??[],delivery_attempts:deliveries.data??[],customer_messages:messages.data??[],shared_attachments:(attachments.data??[]).map(a=>({...a,filename:a.name,media_type:a.mime_type,byte_size:a.size_bytes}))}};
  }
  if(resource==='opportunities'){
    const {data:opportunity,error}=await ctx.supabase.from('opportunities').select('*').eq('id',id).eq('organization_id',ctx.organization.id).maybeSingle();
    if(error)databaseError(error);if(!opportunity)throw new HttpError(404,'NOT_FOUND','Record not found.');
    const [customer,notes,visits,followUps,attachments,quotes]=await Promise.all([
      ctx.supabase.from('customers').select('*').eq('id',opportunity.customer_id).maybeSingle(),
      ctx.supabase.from('opportunity_notes').select('*').eq('opportunity_id',id).order('created_at',{ascending:false}).limit(50),
      ctx.supabase.from('site_visits').select('*').eq('opportunity_id',id).order('scheduled_at',{ascending:false}).limit(20),
      ctx.supabase.from('follow_ups').select('*').eq('opportunity_id',id).order('due_at').limit(25),
      ctx.supabase.from('attachments').select('id,name,mime_type,size_bytes,shared_with_customer,status').eq('opportunity_id',id).limit(25),
      ctx.supabase.from('quotes').select('*,current_version:quote_versions!quotes_organization_id_current_version_id_fkey(*)').eq('opportunity_id',id).order('created_at',{ascending:false}).limit(20)
    ]);
    for(const result of [customer,notes,visits,followUps,attachments,quotes])if(result.error)databaseError(result.error);
    return {data:{...opportunity,customer:customer.data,customers:customer.data,notes:notes.data,visits:visits.data,site_visits:visits.data,follow_ups:followUps.data,attachments:attachments.data?.map(a=>({...a,filename:a.name,media_type:a.mime_type,byte_size:a.size_bytes})),quotes:quotes.data}};
  }
  if(resource==='customers'){
    const {data:customer,error}=await ctx.supabase.from('customers').select('*').eq('id',id).eq('organization_id',ctx.organization.id).maybeSingle();
    if(error)databaseError(error);if(!customer)throw new HttpError(404,'NOT_FOUND','Record not found.');
    const [opportunities,quotes,contacts]=await Promise.all([
      ctx.supabase.from('opportunities').select('*').eq('customer_id',id).order('created_at',{ascending:false}).limit(25),
      ctx.supabase.from('quotes').select('*,current_version:quote_versions!quotes_organization_id_current_version_id_fkey(*)').eq('customer_id',id).order('created_at',{ascending:false}).limit(25),
      ctx.supabase.from('customer_contacts').select('*').eq('customer_id',id).limit(25)
    ]);
    for(const result of [opportunities,quotes,contacts])if(result.error)databaseError(result.error);
    return {data:{...customer,opportunities:opportunities.data,quotes:quotes.data,contacts:contacts.data}};
  }
  const {data,error}=await ctx.supabase.from(resource).select('*').eq('id',id).eq('organization_id',ctx.organization.id).maybeSingle();
  if(error)databaseError(error);if(!data)throw new HttpError(404,'NOT_FOUND','Record not found.');return {data};
}

/** Dedicated narrowing for exports; callers do not cast the generic resource union. */
export async function quoteDetailData(id:string){
  const result=await detailData('quotes',id);
  if(!('versions' in result.data))throw new HttpError(404,'NOT_FOUND','Proposal not found.');
  return result.data;
}
