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
    if(differences.length){
      // Build the message once. Large duplicate groups otherwise repeat the
      // full list of row numbers in every entry in the exported JSON.
      const where=rows.length>8?rows.length+' rows':'rows '+rows.map(x=>x.row).join(', ')
      const message='Conflicting SKU in '+where+'. Compare '+differences.join(', ')+'.'
      for(const r of rows)r.issues.push(message)
    }
    if(rows.every(r=>!r.issues.length))products.push(first)
    else for(const r of rows)if(!r.issues.length)r.issues.push('A matching SKU failed validation. Review the entire group.')
  }
  return {products,report}
}

// Compare normalized values but write drafts using the receiving feed's keys.
const fields = ['title','cents','stock','category','spec'] as const
type Field = typeof fields[number]
const keys = {
  shop:{title:'title',cents:'price',stock:'stock',category:'category',spec:'spec'},
  erp:{title:'name',cents:'cents',stock:'qty',category:'kind',spec:'rating'}
} as const

export function disagreements(report:Check[], row:number){
  const owner = report[row-1]
  if(!owner?.item.sku) return []
  const group = report.filter(r=>r.item.sku===owner.item.sku)
  return fields.filter(field=>group.some(r=>r.item[field]!==owner.item[field])).map(field=>({
    field,
    values:group.map(r=>({
      row:r.row,source:r.source,key:r.source?keys[r.source][field]:null,value:r.item[field]
    }))
  }))
}

export function dollarsText(cents:number){
  return String(Math.floor(cents/100))+'.'+String(cents%100).padStart(2,'0')
}

export function draftFrom(input:unknown[], row:number, donor:number, field:Field){
  const active=normalize(input[row-1],row-1), peer=normalize(input[donor-1],donor-1)
  if(!active.source || !peer.source || !active.item.sku || active.item.sku!==peer.item.sku ||
      !fields.includes(field) || active.row===peer.row) throw Error('Choose another row of this SKU.')
  const value=peer.item[field]
  if(value===null || value==='' || (field==='cents' && value===0)) throw Error('No usable value in that row.')
  const converted=field==='cents' && active.source==='shop' ? dollarsText(peer.item.cents!) : value
  return {...input[row-1] as Record<string,unknown>,[keys[active.source][field]]:converted}
}

// Re-audit both SKU groups when the draft moves a row from one group to another.
export function preview(input:unknown[], row:number, draft:unknown, before=audit(input)){
  if(!Number.isInteger(row)||row<1||row>input.length)throw Error('Select an input row.')
  const next=input.slice()
  next[row-1]=draft
  const after=audit(next)
  const released:number[]=[], held:number[]=[]
  after.report.forEach((entry,i)=>{
    const wasHeld=before.report[i].issues.length>0
    if(wasHeld && !entry.issues.length)released.push(entry.row)
    if(!wasHeld && entry.issues.length)held.push(entry.row)
  })
  const prior = new Map(before.products.map(p=>[p.sku,p]))
  const current = new Map(after.products.map(p=>[p.sku,p]))
  const added = [...current.keys()].filter(id=>!prior.has(id))
  const removed = [...prior.keys()].filter(id=>!current.has(id))
  const changed = after.products.filter(p=>{
    const old=prior.get(p.sku)
    return old && fields.some(field=>old[field]!==p[field])
  }).map(p=>p.sku)
  return {after,released,held,added,removed,changed}
}
