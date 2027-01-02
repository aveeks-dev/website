import {audit,disagreements,preview,draftFrom,dollarsText} from './engine.js?v=2'
const $=id=>document.getElementById(id)
let sample,data,picked=2,filter=false,result
const pretty=x=>JSON.stringify(x,null,2)
function element(tag,text){const el=document.createElement(tag);el.textContent=text;return el}
const edits=[]
const names={title:'Title',cents:'Price in USD',category:'Category',spec:'Rating',stock:'Stock'}
function compareSources(active){
 const fields=disagreements(result.report,picked)
 $('compare').hidden=!fields.length
 $('fields').replaceChildren()
 for(const {field,values} of fields){
  $('fields').append(element('h4',names[field].toUpperCase()))
  for(const {row,source,key,value} of values){
   const line=element('div','')
   line.className='value'
   const text=element('div','')
   const shown=value===null||value===''?'Invalid or missing':field==='cents'?'$'+dollarsText(value):String(value)
   text.append(element('small','#'+row+' · '+(source||'unknown').toUpperCase()+' / '+(key||'?')),element('strong',shown))
   line.append(text)
   if(row===picked){
    const tag=element('span','Selected row')
    tag.className='active'
    line.append(tag)
   }
   else if(source && active.source && value!==null && value!=='' && value!==active.item[field] && !(field==='cents'&&value===0)){
    const button=element('button','Preview')
    button.setAttribute('aria-label','Preview '+names[field]+' from row '+row+' in row '+picked)
    button.onclick=()=>{
     $('record').value=pretty(draftFrom(data,picked,row,field))
     updateDraft()
     $('record').focus({preventScroll:true})
     $('impact').scrollIntoView({block:'nearest'})
    }
    line.append(button)
   }
   $('fields').append(line)
  }
 }
}
function markDraft(dirty){
 if($('download').disabled!==dirty){
  for(const button of document.querySelectorAll('#list button,#fields button,#held,#all,#download,#edit,#reset'))button.disabled=dirty
 }
 $('back-row').disabled=dirty
 $('undo').disabled=dirty||!edits.length
 $('record-label').textContent=dirty?'Draft JSON · not applied':'Source JSON'
 $('discard').hidden=!dirty
 $('impact').hidden=!dirty
 $('save').disabled=!dirty
 $('error').textContent=''
}
function updateDraft(){
 const text=$('record').value
 const dirty=text!==pretty(data[picked-1])
 markDraft(dirty)
 if(!dirty){
  $('output').textContent=pretty(result.report[picked-1].item)
  return
 }
 const impact=$('impact')
 impact.replaceChildren()
 try{
  const draft=JSON.parse(text)
  const {after,released,held,added,removed,changed}=preview(data,picked,draft,result)
  const check=after.report[picked-1]
  impact.classList.toggle('warning',!!(check.issues.length||held.length||removed.length))
  impact.append(element('h3','Draft · row '+picked+(check.issues.length?' would be held':' would pass')))
  const counts=element('p','Ready SKUs ')
  counts.append(element('strong',result.products.length+' → '+after.products.length))
  impact.append(counts)
  for(const [label,items] of [['Released rows',released],['Newly held rows',held],['Added SKUs',added],['Removed SKUs',removed],['Updated SKUs',changed]]){
   if(items.length)impact.append(element('p',label+' · '+items.slice(0,8).join(', ')+(items.length>8?' and '+(items.length-8)+' more':'')))
  }
  if(check.issues.length)impact.append(element('p',check.issues.join(' ')))
  $('output').textContent=pretty(check.item)
 }catch{
  $('save').disabled=true
  impact.hidden=true
  $('output').textContent='—'
  $('error').textContent='Enter valid JSON to preview the edit, or discard the draft.'
 }
}
function render(){
 markDraft(false)
 result=audit(data)
 const {report,products}=result
 const blocked=report.filter(x=>x.issues.length)
 const visible=filter?blocked:report
 const active=visible.find(x=>x.row===picked)||visible[0]
 $('stats').replaceChildren()
 for(const [key,value] of Object.entries({'Input rows':data.length,'Held rows':blocked.length,'Merged copies':data.length-blocked.length-products.length,'Ready SKUs':products.length})){
 const cell=element('div',key);cell.prepend(element('strong',value));$('stats').append(cell)}
 $('all').setAttribute('aria-pressed',!filter);$('held').setAttribute('aria-pressed',filter)
 $('list').replaceChildren();$('error').textContent=''
 for(const r of visible){
 const btn=element('button',String(r.row).padStart(2,'0'))
 btn.className='row';btn.setAttribute('aria-pressed',active===r)
 const main=element('span',r.item.title||'Untitled')
 main.append(element('small',(r.source||'?').toUpperCase()+' / '+(r.item.sku||'Missing SKU')))
 const state=element('em',r.issues.length?'Held':'Valid')
 if(r.issues.length)state.className='bad'
 btn.append(main,state)
 btn.onclick=()=>{picked=r.row;render();$('title').focus({preventScroll:true});$('panel').scrollIntoView({block:'start'})}
 $('list').append(btn)}
 $('panel').hidden=!active
 if(!active){$('list').textContent=filter?'No rows held.':'No records in this batch.';return}
 picked=active.row
 compareSources(active)
 $('title').textContent=active.item.title||'Untitled'
 $('label').textContent='INSPECT / ROW '+picked
 $('issues').replaceChildren(...active.issues.map(x=>element('p',x)))
 $('record').value=pretty(data[picked-1]);$('output').textContent=pretty(active.item)
}
$('all').onclick=()=>{filter=false;render()}
$('held').onclick=()=>{filter=true;render()}
$('record').oninput=updateDraft
$('discard').onclick=()=>{
 $('record').value=pretty(data[picked-1])
 updateDraft()
 $('record').focus()
}
$('save').onclick=()=>{
 const draft=JSON.parse($('record').value)
 edits.push({row:picked,prior:data[picked-1]})
 data[picked-1]=draft
 render()
 if($('panel').hidden)$('undo').focus()
 else $('title').focus()
}
$('undo').onclick=()=>{
 const {row,prior}=edits.pop()
 data[row-1]=prior
 picked=row
 filter=false
 render()
 $('title').focus()
}
$('reset').onclick=()=>{edits.length=0;data=sample.slice();filter=false;picked=2;render()}
$('edit').onclick=()=>{$('batch').value=pretty(data);$('message').textContent='';$('dialog').showModal()}
$('cancel').onclick=()=>$('dialog').close()
$('run').onclick=()=>{try{const next=JSON.parse($('batch').value);audit(next);edits.length=0;data=next;filter=false;picked=1;render();$('dialog').close()}catch(e){$('message').textContent=e.message}}
$('download').onclick=()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([pretty(result)],{type:'application/json'}));a.download='catalog-audit.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)}

$('back-row').onclick=()=>document.querySelector('#list [aria-pressed="true"]')?.focus()

async function loadSample(){
 const retrying=!$('retry').hidden
 $('retry').disabled=true
 $('load-status').textContent='Loading the sample feed…'
 try{
  const response=await fetch('./sample.json',{cache:'no-cache',signal:AbortSignal.timeout(12000)})
  if(!response.ok)throw Error('Sample unavailable')
  const rows=await response.json()
  audit(rows)
  sample=rows
  data=sample.slice()
 }catch{
  $('load-status').textContent='The sample feed could not load. Check your connection and try again.'
  $('retry').hidden=false
  $('retry').disabled=false
  return
 }
 render()
 $('loading').hidden=true
 $('workspace').hidden=false
 if(retrying)$('all').focus()
}
$('retry').onclick=loadSample
loadSample()
