type Product = {sku:string; title:string; cents:number|null; stock:number|null; category:string; spec:number|null}
type Source = 'shop'|'erp'
type Check = {row:number; source:Source|null; item:Product; issues:string[]}
const rules = new Map([['mouse',['DPI',100,100000]],['monitor',['Hz',24,1000]],['keyboard',['keys',20,150]]] as const)
function str(v:unknown){return typeof v==='string'?v.trim().replace(/\s+/g,' '):''}
function integer(v:unknown){
  if(typeof v==='string' && /^\d+$/.test(v.trim()))v=Number(v)
  return typeof v==='number' && Number.isSafeInteger(v) && v>=0?v:null
}
function dollars(v:unknown){
  if(typeof v!=='number' && typeof v!=='string')return null
  const raw=String(v).trim()
  if(!/^\d+(\.\d{1,2})?$/.test(raw))return null
  const [whole,fraction='']=raw.split('.')
  return integer(whole+fraction.padEnd(2,'0'))
}
function normalize(record:unknown,index:number):Check{
  const r=record && typeof record==='object' && !Array.isArray(record)?record as Record<string,unknown>:{}
  const source=r.source==='erp'||r.source==='shop'?r.source:null
  const erp=source==='erp'
  const item={
    sku:str(erp?r.code:r.sku).toUpperCase(),title:str(erp?r.name:r.title),
    cents:erp?integer(r.cents):dollars(r.price),stock:integer(erp?r.qty:r.stock),
    category:str(erp?r.kind:r.category).toLowerCase(),spec:integer(erp?r.rating:r.spec)
  }
  const issues:string[]=[]
  if(!source)issues.push('Set source to shop or erp.')
  if(!/^[A-Z0-9][A-Z0-9_-]{1,39}$/.test(item.sku))issues.push('Use a 2–40 character SKU with letters, digits, dashes or underscores.')
  if(!item.title)issues.push('Provide a product name.')
  if(!item.cents)issues.push(erp?'Use positive integer cents.':'Use a positive USD price with at most two decimal places.')
  if(item.stock===null)issues.push('Use a whole, nonnegative stock count.')
  const rule=rules.get(item.category as 'mouse'|'keyboard'|'monitor')
  if(!rule)issues.push('Choose mouse, monitor or keyboard.')
  else if(!item.spec||item.spec<rule[1]||item.spec>rule[2])issues.push('Expected '+rule[1]+'–'+rule[2]+' '+rule[0]+'. Check the units.')
  return {row:index+1,source,item,issues}
}
export function audit(input:unknown){
  if(!Array.isArray(input)||input.length>1000)throw Error('Provide a JSON array of at most 1,000 records.')
  const report=input.map(normalize)
  const groups=new Map<string,Check[]>()
  for(const check of report){
    const id=check.item.sku
    if(!id)continue
    if(!groups.has(id))groups.set(id,[])
    groups.get(id)!.push(check)
  }
  const products:Product[]=[]
  for(const rows of groups.values()){
    const first=rows[0].item
    const differences=(Object.keys(first) as (keyof Product)[]).filter(k=>rows.some(r=>r.item[k]!==first[k]))
    if(differences.length)for(const r of rows)r.issues.push('Conflicting SKU in rows '+rows.map(x=>x.row).join(', ')+'. Compare '+differences.join(', ')+'.')
    if(rows.every(r=>!r.issues.length))products.push(first)
    else for(const r of rows)if(!r.issues.length)r.issues.push('A matching SKU failed validation. Review the entire group.')
  }
  return {products,report}
}
