import {frames,labels,record,decisions,nextPending,audit} from './model.mjs';
import {draw} from './render.mjs';
const $=s=>document.querySelector(s);
let index=0,history=[],overlay=true;
const editor=$('form'),reason=$('textarea'),selector=$('select');
const buttons=frames.map((frame,i)=>{
  const button=document.createElement('button');
  button.onclick=()=>{index=i;render()};
  $('#items').append(button);
  return button;
});
function editing(open){
  editor.hidden=!open;
  $('#approve').hidden=$('#correct').hidden=open;
  $('#correct').setAttribute('aria-expanded',String(open));
  if(open)selector.focus();
}
function render(message=''){
  editing(false);
  const frame=frames[index],latest=decisions(history),decision=latest.get(frame.id);
  $('#summary').textContent=latest.size+' of '+frames.length+' reviewed';
  $('progress').value=latest.size;
  $('#message').textContent=message;
  $('#undo').disabled=!history.length;
  buttons.forEach((b,i)=>{
    const f=frames[i],done=latest.has(f.id);
    b.className=done?'row done':'row';
    b.setAttribute('aria-current',String(index===i));
    b.innerHTML='<small>#'+f.id+(done?' ✓':'')+'<span>'+f.confidence+'%</span></small>'+f.prediction;
  });
  const row=buttons[index],list=$('#items');
  if(list.scrollWidth>list.clientWidth)list.scrollLeft=row.offsetLeft-list.offsetLeft-6;
  $('#frame').textContent='FRAME '+frame.id+' / '+frame.metres+' m';
  $('#label').textContent=frame.prediction;
  $('#confidence').textContent=frame.confidence+'%';
  $('.rule div').style.width=frame.confidence+'%';
  $('#evidence').textContent=frame.evidence;
  $('#status').textContent=!decision?'':decision.action==='approve'?'✓ Approved':'✓ Corrected to '+decision.label+' — '+decision.reason;
  selector.replaceChildren(...labels.filter(l=>l!==frame.prediction).map(l=>new Option(l,l)));
  if(decision?.action==='correct')selector.value=decision.label;
  reason.value=decision?.reason??'';
  reason.setCustomValidity('');
  $('canvas').setAttribute('aria-label','Synthetic road, frame '+frame.id+'. '+frame.evidence);
  draw($('canvas'),frame,overlay);
}
function save(label,note){
  const frame=frames[index];
  history=record(history,frame,label,note);
  index=nextPending(history,index);
  render(decisions(history).size===frames.length?'All frames reviewed. Export your audit.':'Saved frame '+frame.id);
  $('#approve').focus({preventScroll:true});
}
$('#approve').onclick=()=>save(frames[index].prediction,'');
$('#correct').onclick=()=>editing(true);
$('#cancel').onclick=()=>{editing(false);$('#correct').focus()};
reason.oninput=()=>reason.setCustomValidity('');
editor.onsubmit=e=>{
  e.preventDefault();
  if(!reason.value.trim()){
    reason.setCustomValidity('Describe the visible evidence.');
    reason.reportValidity();return;
  }
  save(selector.value,reason.value);
};
$('#undo').onclick=()=>{
  const last=history.pop();
  index=frames.findIndex(f=>f.id===last.id);
  render('Reverted frame '+last.id);
};
$('#overlay').onclick=e=>{
  overlay=!overlay;
  e.currentTarget.textContent=overlay?'Box on':'Box off';
  e.currentTarget.setAttribute('aria-pressed',String(overlay));
  draw($('canvas'),frames[index],overlay);
};
$('#export').onclick=()=>{
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([JSON.stringify(audit(history),null,2)],{type:'application/json'}));
  a.download='cedar-loop-review.json';
  a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
  $('#message').textContent='Exported '+decisions(history).size+' reviewed frames.';
};
document.addEventListener('keydown',e=>{
  if(e.altKey||e.ctrlKey||e.metaKey||e.repeat)return;
  if(e.key==='Escape'&&!editor.hidden){$('#cancel').click();return}
  if(!editor.hidden)return;
  const key=e.key.toLowerCase();
  if(key==='arrowleft'||key==='arrowright'){
    e.preventDefault();
    index=(index+(key==='arrowleft'?-1:1)+frames.length)%frames.length;
    render();buttons[index].focus({preventScroll:true});
  }
  if(key==='a')$('#approve').click();
  if(key==='c')$('#correct').click();
  if(key==='b')$('#overlay').click();
});
render();
