import {parse,inspect} from './core.mjs?v=4'
const $=s=>document.querySelector(s),canvas=$('canvas'),ctx=canvas.getContext('2d')
let report, result, series, useLatest=false

function plot(){
 const [a,b]=series
 canvas.width=Math.floor(canvas.clientWidth*2);canvas.height=400
 const values=a.concat(b).map(p=>p.v),low=Math.min(...values),high=Math.max(...values)
 const start=Math.min(a[0].t,b[0].t),end=Math.max(a.at(-1).t,b.at(-1).t)
 const x=t=>24+(canvas.width-48)*(t-start)/(end-start||1)
 const y=v=>high===low?185:328-288*(v-low)/(high-low)
 ctx.fillStyle='#a7bdcf'
 ctx.font='24px system-ui'
 ctx.fillText(start+' ms',14,386)
 if(end!==start){
  ctx.textAlign='right'
  ctx.fillText(end+' ms',canvas.width-14,386)
 }
 ctx.strokeStyle='#294053'
 for(let i=40;i<=360;i+=80){ctx.beginPath();ctx.moveTo(0,i);ctx.lineTo(canvas.width,i);ctx.stroke()}
 if(result.report.coverage){
  for(const [side,y,color] of [['baseline',32,'#62e7cd33'],['replay',188,'#ffbb7733']]){
   ctx.fillStyle=color
   for(const gap of result.report.coverage[side].gaps){
    ctx.fillRect(x(gap.from),y,Math.max(1,x(gap.to)-x(gap.from)),148)
   }
  }
 }
 const alternative=result.report.alternative
 if(alternative){
  const {left,right}=useLatest?alternative.latest:alternative.earliest
  ctx.lineWidth=4
  ctx.strokeStyle='#eef4ff'
  ctx.beginPath();ctx.moveTo(x(left.t),y(left.v));ctx.lineTo(x(right.t),y(right.v));ctx.stroke()
  for(const {t,v} of [left,right]){
   ctx.beginPath();ctx.arc(x(t),y(v),16,0,Math.PI*2);ctx.stroke()
  }
 }
 for(const [samples,color,size] of [[a,'#62e7cd',8],[b,'#ffbb77',5]]){
  ctx.fillStyle=color
  for(const {t,v} of samples){ctx.beginPath();ctx.arc(x(t),y(v),size,0,Math.PI*2);ctx.fill()}
 }
}

function show(){
 const {report:check,latest,rows}=result
 const {alternative,firstOverlap,ambiguousSamples}=check
 const view=useLatest?latest:rows
 const counts=useLatest?alternative.counts:check.counts
 $('#review').hidden=!ambiguousSamples
 $('#choices').hidden=!alternative
 if(firstOverlap){
  const {side,time,partners}=firstOverlap
  $('#overlap').textContent=firstOverlap.roundingOnly
   ? 'Rounding can make '+partners[1]+' ms appear inside the '+side+' window at '+time+' ms.'
   : 'The '+side+' window at '+time+' ms includes '+partners.join(' and ')+' ms.'
  $('#reason').textContent=alternative
   ? 'Both alignments form '+(counts.match+counts.drift)+(counts.match+counts.drift===1?' pair.':' pairs.')+' The chart highlights pair '+alternative.pair+', the first difference. Times and values run from baseline to replay.'
   : firstOverlap.roundingOnly
   ? 'The decimal comparison excludes that partner. Check the timestamp precision before accepting the run.'
   : 'Only one ordered alignment pairs the maximum number of readings. The timing overlap still needs review.'
  if(alternative){
   for(const key of ['earliest','latest']){
    const {left,right,status}=alternative[key]
    const button=$('#'+key)
    button.setAttribute('aria-pressed',String(useLatest===(key==='latest')))
    button.querySelector('span').textContent=left.t+' → '+right.t+' ms'
    button.querySelector('b').textContent=left.v+' → '+right.v+' · '+status
   }
  }
 }
 $('#verdict').textContent=check.pass?'Pass':ambiguousSamples?'Review timing · '+ambiguousSamples+' ambiguous '+(ambiguousSamples===1?'sample':'samples'):'Review differences'
 $('#coverage').hidden=!check.coverage
 if(check.coverage){
  let failed=false
  for(const side of ['baseline','replay']){
   const {pass,longest,gaps}=check.coverage[side]
   failed ||= !pass
   const title=document.createElement('b')
   title.textContent=side==='baseline'?'Baseline':'Replay'
   if(pass)title.className='pass'
   const status=!longest?'Need two samples to check spacing.':
    (pass?'Within limit':gaps.length+' over limit')+' · Longest interval '+longest.duration+' ms ('+longest.from+' → '+longest.to+' ms)'
   $('#'+side).replaceChildren(title,' · '+status)
  }
  if(failed)$('#verdict').textContent='Review sampling gaps'+(ambiguousSamples?' and timing':'')
 }
 $('#verdict').classList.toggle('pass',check.pass)
 $('#summary').textContent=counts.match+' matched · '+counts.missing+' missing · '+counts.extra+' extra · '+counts.drift+' drift'
 $('#summary').classList.remove('error')
 $('tbody').replaceChildren()
 for(const row of view.filter(r=>r.status!=='match').slice(0,100)){
  const tr=$('tbody').insertRow()
  for(const value of [row.left?.t??'—',row.right?.t??'—',row.left?.v??'—',row.right?.v??'—',row.status])tr.insertCell().textContent=value
 }
 $('table').hidden=!$('tbody').children.length
 plot()
}

function update(){
 report=null
 useLatest=false
 $('#save').disabled=true
 try{
  const a=parse($('#a').value),b=parse($('#b').value)
  const tolerance=$('#tol').valueAsNumber,windowMs=$('#win').valueAsNumber
  const gap=$('#gap')
  result=inspect(a,b,tolerance,windowMs,gap.value===''&&!gap.validity.badInput?undefined:gap.valueAsNumber)
  series=[a,b]
  show()
  report={tolerance,windowMs,...result}
  $('#save').disabled=false
 }catch(e){
  $('#summary').textContent=e.message
  $('#summary').classList.add('error')
  $('#verdict').textContent='Check inputs'
  $('#verdict').classList.remove('pass')
  $('#coverage').hidden=$('#review').hidden=$('table').hidden=true
  ctx.clearRect(0,0,canvas.width,canvas.height)
 }
}
for(const key of ['earliest','latest'])$('#'+key).onclick=()=>{
 useLatest=key==='latest'
 show()
}
function reset(){
 $('#gap').value=''
 const data=Array.from({length:80},(_,i)=>[i*10,Math.round(35+10*Math.sin(i/7)+3*Math.cos(i/3))])
 $('#a').value=['ms,value',...data].join('\n')
 const replay=data.map(([t,v],i)=>[t+1,v+(i>=43&&i<48?5:0)])
 replay.splice(17,1);replay.splice(30,0,[306,24])
 $('#b').value=['ms,value',...replay].join('\n');$('#tol').value=1;$('#win').value=2;update()
}
$('#save').onclick=()=>{if(!report)return;const link=document.createElement('a');link.href=URL.createObjectURL(new Blob([JSON.stringify({...report,displayed:useLatest?'latest':'earliest'},null,2)],{type:'application/json'}));link.download='trace-diff.json';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),1000)}
function timing(){
 $('#gap').value=''
 $('#a').value='ms,value\n0,10\n10,35\n20,70\n30,50'
 $('#b').value='ms,value\n0,10\n15,35\n30,50'
 $('#tol').value=1
 $('#win').value=5
 update()
}
function outage(){
 $('#a').value=$('#b').value='ms,value\n0,12\n10,18\n20,16\n100,15\n110,19\n120,17'
 $('#tol').value=0
 $('#win').value=0
 $('#gap').value=10
 update()
}
$('#outage').onclick=outage
$('#reset').onclick=reset
$('#timing').onclick=timing
document.addEventListener('input',update)
window.addEventListener('resize',()=>{if(report)plot()})
const example=new URLSearchParams(location.search).get('case')
if(example==='gap')outage()
else if(example==='timing')timing()
else reset()
