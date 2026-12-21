import {audit} from './engine.js'
const $=id=>document.getElementById(id)
const sample=await (await fetch('./sample.json')).json()
let data=sample.slice(),picked=2,filter=false,result
const pretty=x=>JSON.stringify(x,null,2)
function element(tag,text){const el=document.createElement(tag);el.textContent=text;return el}
function render(){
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
 btn.onclick=()=>{picked=r.row;render();if(matchMedia('(max-width:790px)').matches)$('panel').scrollIntoView()}
 $('list').append(btn)}
 $('panel').hidden=!active
 if(!active){$('list').textContent=filter?'No rows held.':'No records in this batch.';return}
 picked=active.row
 $('title').textContent=active.item.title||'Untitled'
 $('label').textContent='INSPECT / ROW '+picked
 $('issues').replaceChildren(...active.issues.map(x=>element('p',x)))
 $('record').value=pretty(data[picked-1]);$('output').textContent=pretty(active.item)
}
$('all').onclick=()=>{filter=false;render()}
$('held').onclick=()=>{filter=true;render()}
$('save').onclick=()=>{try{data[picked-1]=JSON.parse($('record').value);render()}catch(e){$('error').textContent=e.message}}
$('reset').onclick=()=>{data=sample.slice();filter=false;picked=2;render()}
$('edit').onclick=()=>{$('batch').value=pretty(data);$('message').textContent='';$('dialog').showModal()}
$('cancel').onclick=()=>$('dialog').close()
$('run').onclick=()=>{try{const next=JSON.parse($('batch').value);audit(next);data=next;filter=false;picked=1;render();$('dialog').close()}catch(e){$('message').textContent=e.message}}
$('download').onclick=()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([pretty(result)],{type:'application/json'}));a.download='catalog-audit.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)}
render()
