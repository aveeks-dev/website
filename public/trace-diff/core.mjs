export function parse(text){
 const lines=text.trim().split(/\r?\n/)
 if(lines.shift()?.trim()!=='ms,value'||!lines.length||lines.length>10000)throw Error('Expected ms,value followed by 1 to 10,000 samples.')
 let last=-1
 return lines.map((row,i)=>{
  const fields=row.split(',').map(s=>s.trim())
  const [t,v]=fields.map(Number)
  if(fields.length!==2||fields.some(s=>!s||!Number.isFinite(Number(s)))||t<=last||t<0||t>1e10||Math.abs(v)>1e9)throw Error('Check line '+(i+2)+'. Use increasing nonnegative timestamps and numeric values.')
  last=t
  return {t,v}
 })
}
export function compare(a,b,tolerance,window){
 if(![tolerance,window].every(n=>Number.isFinite(n)&&n>=0))throw Error('Set nonnegative limits.')
 let i=0,j=0,rows=[]
 while(i<a.length||j<b.length){
  let left=a[i],right=b[j]
  if(!right||(left&&left.t<right.t-window)){rows.push({status:'missing',left});i++}
  else if(!left||right.t<left.t-window){rows.push({status:'extra',right});j++}
  else{
   const delta=right.v-left.v
   rows.push({status:Math.abs(delta)>tolerance?'drift':'match',left,right,delta})
   i++;j++
  }
 }
 return rows
}
