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
// Keep the same inclusive time test in both directions. When the two
// endpoints can pair, exchanging a later partner for the available one
// preserves the maximum number of ordered pairs.
function align(a,b,tolerance,window,step){
 const forward=step===1
 let i=forward?0:a.length-1, j=forward?0:b.length-1
 const rows=[]
 while(a[i]||b[j]){
  const left=a[i],right=b[j]
  if(!right||(left&&(forward?before(left.t,right.t,window):before(right.t,left.t,window)))){
   rows.push({status:'missing',left}); i+=step
  }else if(!left||(forward?before(right.t,left.t,window):before(left.t,right.t,window))){
   rows.push({status:'extra',right}); j+=step
  }else{
   const {value:delta,exceeds}=difference(right.v,left.v,tolerance)
   rows.push({status:exceeds?'drift':'match',left,right,delta})
   i+=step; j+=step
  }
 }
 return forward?rows:rows.reverse()
}

export function compare(a,b,tolerance,window){
 if(![tolerance,window].every(n=>Number.isFinite(n)&&n>=0))throw Error('Set nonnegative limits.')
 return align(a,b,tolerance,window,1)
}

// Count local candidates separately. Even a unique maximum alignment may
// have overlapping windows, which remain a reason to flag an automated run.
function candidates(left,right,window){
 let j=0,count=0,first
 for(const {t} of left){
  while(j<right.length && before(right[j].t,t,window)) j++
  // Decimal timestamps can round differently when adding and subtracting
  // the window. Preserve the original CLI warning at either boundary.
  if(j+1>=right.length)continue
  const second=right[j+1].t
  const roundingOnly=before(t,second,window)
  if(!roundingOnly || second<=t+window || t>=second-window){
   count++
   first ??= {time:t,partners:[right[j].t,second],...(roundingOnly?{roundingOnly:true}:{})}
  }
 }
 return {count,first}
}

function totals(rows){
 const counts={match:0,missing:0,extra:0,drift:0}
 for(const row of rows)counts[row.status]++
 return counts
}

// Subtract the decimal timestamps as written by JS. In particular, a
// 0.3 to 0.4 ms interval must pass an inclusive 0.1 ms limit.
function decimal(value){
 const [digits,power='0']=String(value).split('e')
 const [whole,fraction='']=digits.split('.')
 return {units:BigInt(whole+fraction),power:Number(power)-fraction.length}
}

// Compare before converting the result back to a Number for JSON. A
// difference slightly above a limit can round to the limit itself.
function difference(a,b,limit){
 if(Number.isSafeInteger(a)&&Number.isSafeInteger(b)){
  const value=a-b
  return {value,exceeds:Math.abs(value)>limit}
 }
 const x=decimal(a),y=decimal(b),bound=decimal(limit)
 const power=Math.min(x.power,y.power,bound.power)
 const scale=n=>n.units*10n**BigInt(n.power-power)
 const units=scale(x)-scale(y)
 return {value:Number(units+'e'+power),exceeds:(units<0n?-units:units)>scale(bound)}
}

function before(a,b,window){
 return a<b && difference(b,a,window).exceeds
}

function coverage(samples,limit){
 const gaps=[]
 let longest=null
 for(let i=1;i<samples.length;i++){
  const {value:duration,exceeds}=difference(samples[i].t,samples[i-1].t,limit)
  const interval={from:samples[i-1].t,to:samples[i].t,duration}
  if(!longest||duration>longest.duration)longest=interval
  if(exceeds)gaps.push(interval)
 }
 return {samples:samples.length,longest,gaps,pass:!!longest&&!gaps.length}
}

export function inspect(a,b,tolerance,window,maxGapMs){
 const rows=compare(a,b,tolerance,window)
 const counts=totals(rows)
 const base=candidates(a,b,window),replay=candidates(b,a,window)
 const ambiguousSamples=base.count+replay.count
 const report={
  pass:counts.match===rows.length&&ambiguousSamples===0,
  counts,ambiguousSamples,firstDifference:rows.find(r=>r.status!=='match')??null
 }
 if(maxGapMs!==undefined){
  if(!Number.isFinite(maxGapMs)||maxGapMs<=0)throw Error('Use a positive sample gap in milliseconds or leave it blank.')
  const baseline=coverage(a,maxGapMs),replay=coverage(b,maxGapMs)
  report.coverage={maxGapMs,baseline,replay}
  report.pass=report.pass&&baseline.pass&&replay.pass
 }
 if(!ambiguousSamples)return {rows,report}
 report.firstOverlap=base.first?{side:'baseline',...base.first}:{side:'replay',...replay.first}
 const latest=align(a,b,tolerance,window,-1)
 const paired=row=>row.left&&row.right
 const earlyPairs=rows.filter(paired),latePairs=latest.filter(paired)
 // Compare partners, not the relative order of unpaired rows. At every
 // rank a maximum matching lies between these two extremal pairings.
 const index=earlyPairs.findIndex((row,i)=>row.left!==latePairs[i].left||row.right!==latePairs[i].right)
 report.alternative=index<0?null:{
  pair:index+1,earliest:earlyPairs[index],latest:latePairs[index],counts:totals(latest)
 }
 return {rows,report,latest:index<0?undefined:latest}
}
