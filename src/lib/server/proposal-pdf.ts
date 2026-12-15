import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import { calculateQuote, formatDate, formatMoney, formatRate, translate, type QuoteVersion, type Quote, type Organization, type Customer } from '@/lib/domain';

/** Break by measured font width, including long unbroken customer text. */
export function wrapPdfText(value: string, measure: (text: string) => number, maxWidth: number): string[] {
  const result: string[] = [];
  for (const paragraph of value.split('\n')) {
    let current = '';
    for (const word of paragraph.split(/\s+/).filter(Boolean)) {
      if (current && measure(`${current} ${word}`) <= maxWidth) { current += ` ${word}`; continue; }
      if (current) { result.push(current); current = ''; }
      for (const character of word) {
        if (current && measure(current + character) > maxWidth) { result.push(current); current = ''; }
        current += character;
      }
    }
    result.push(current);
  }
  return result;
}

export async function proposalPdf(quote:Pick<Quote,'number'|'title'>,version:QuoteVersion,organization:Pick<Organization,'name'|'is_demo'|'timezone'>,customer:Pick<Customer,'name'>){
  const calculation=calculateQuote({lines:version.lines,discount_type:version.discount_type,discount_value:version.discount_value,taxes:version.tax_config});
  for(const key of ['subtotal_cents','line_discount_cents','discount_cents','net_cents','tax_cents','total_cents'] as const)if(calculation[key]!==Number(version[key]))throw new Error('Snapshot calculation mismatch');
  const locale=version.locale==='es'?'es':'en-CA';const t=(key:Parameters<typeof translate>[1])=>translate(locale,key);
  const doc=await PDFDocument.create();doc.setTitle(`${quote.number} - v${version.version_number}`);doc.setAuthor(organization.name);doc.setCreator('QuoteFlow');
  const regular=await doc.embedFont(StandardFonts.Helvetica);const bold=await doc.embedFont(StandardFonts.HelveticaBold);
  const petrol=rgb(.08,.28,.32);const graphite=rgb(.15,.18,.19);const muted=rgb(.36,.4,.4);
  let page=doc.addPage([612,792]);let y=738;const margin=48;
  const clean=(value:unknown)=>String(value??'').normalize('NFC').replace(/[\u2010-\u2015\u2212]/g,'-').replace(/[\u2018\u2019]/g,"'").replace(/[\u201c\u201d]/g,'"').replace(/\u2026/g,'...').replace(/[\u202f\u2009]/g,' ').replace(/[^\x20-\x7E\xA0-\xFF\n]/g,'?');
  const newPage=()=>{page=doc.addPage([612,792]);y=738;};
  const line=(value:unknown,size=10,strong=false,color=graphite)=>{
    const font=strong?bold:regular;
    for(const text of wrapPdfText(clean(value),text=>font.widthOfTextAtSize(text,size),516)){if(y<65)newPage();page.drawText(text,{x:margin,y,size,font,color});y-=size+5;}
  };
  const section=(title:string,content:unknown)=>{y-=17;line(title,11,true,petrol);line(content);};
  line('QuoteFlow',12,true,petrol);y-=22;line(t('proposal'),28,true);line(`${quote.number} / ${t('version')} ${version.version_number}`,11,false,muted);y-=16;
  if(organization.is_demo)line(t('demo_banner'),10,true,petrol);
  line(`${t('prepared_by')}: ${organization.name}`,11);line(`${t('prepared_for')}: ${customer.name}`,11);line(`${t('valid_until')}: ${formatDate(version.valid_until,locale,organization.timezone)}`,10);
  y-=22;line(quote.title,18,true);y-=12;
  line(`${t('description')} / ${t('quantity')} x ${t('unit_price')}`,9,true,muted);y-=8;
  for(const [index,item] of version.lines.entries()){
    if(y<120)newPage();
    line(item.description,11,true);line(`${new Intl.NumberFormat(locale,{maximumFractionDigits:3}).format(Number(item.quantity))} ${item.unit} x ${formatMoney(item.unit_price_cents,locale)}     ${formatMoney(calculation.lines[index].net_cents,locale)}`,10);
    if(item.discount_type!=='none')line(`${t('line_discount')}: ${formatMoney(calculation.lines[index].discount_cents,locale)}`,9,false,muted);
    y-=8;
  }
  y-=14;line(`${t('subtotal')}: ${formatMoney(calculation.subtotal_cents,locale)}`,11);
  if(calculation.line_discount_cents)line(`${t('line_discount')}: -${formatMoney(calculation.line_discount_cents,locale)}`,10);
  if(calculation.discount_cents)line(`${t('global_discount')}: -${formatMoney(calculation.discount_cents,locale)}`,10);
  line(`${t('net')}: ${formatMoney(calculation.net_cents,locale)}`,10);
  for(const tax of calculation.taxes)line(`${tax.name} (${formatRate(tax.rate_bps,locale)}): ${formatMoney(tax.amount_cents,locale)}`,10);
  y-=7;line(`${t('total')}: ${formatMoney(calculation.total_cents,locale)}`,22,true,petrol);
  if(version.deposit_requested_cents)line(`${t('deposit')}: ${formatMoney(version.deposit_requested_cents,locale)}`,11);
  section(t('scope'),version.scope);section(t('exclusions'),version.exclusions);section(t('terms'),version.terms);
  section(t('next_step'),t('approval_description'));
  if(organization.is_demo)section(t('tax_example'),t('proposal_footer'));
  for(const [index,p] of doc.getPages().entries())p.drawText(`${quote.number} - v${version.version_number} | ${index+1} / ${doc.getPageCount()} | CAD`,{x:margin,y:30,font:regular,size:8,color:muted});
  return doc.save();
}
