import {frames,labels,record,decisions,nextPending,audit,previewImport,validateAudit} from './model.mjs?v=2';
import {draw} from './render.mjs';
const $=s=>document.querySelector(s);
let index=0,history=[],overlay=true;
const editor=$('form'),reason=$('textarea'),selector=$('select');
const buttons=frames.map((frame,i)=>{
  const button=document.createElement('button');
  button.onclick=()=>{index=i;render();persist()};
  $('#items').append(button);
  return button;
});
function editing(open){
  editor.hidden=!open;
  $('#resume').disabled=open;
  $('#undo').disabled=open||!history.length;
  for(const button of buttons)button.disabled=open;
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
  render(decisions(history).size===frames.length?'All frames reviewed. Export your audit.':'Reviewed frame '+frame.id);
  persist();
  $('#approve').focus({preventScroll:true});
}
$('#approve').onclick=()=>save(frames[index].prediction,'');
$('#correct').onclick=()=>{editing(true);persist()};
$('#cancel').onclick=()=>{render();persist();$('#correct').focus()};
reason.oninput=()=>{reason.setCustomValidity('');persist()};
selector.onchange=persist;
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
  persist();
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
  if(importer.open)return;
  if(e.altKey||e.ctrlKey||e.metaKey||e.repeat)return;
  if(e.key==='Escape'&&!editor.hidden){$('#cancel').click();return}
  if(!editor.hidden)return;
  const key=e.key.toLowerCase();
  if(key==='arrowleft'||key==='arrowright'){
    e.preventDefault();
    index=(index+(key==='arrowleft'?-1:1)+frames.length)%frames.length;
    render();persist();buttons[index].focus({preventScroll:true});
  }
  if(key==='a')$('#approve').click();
  if(key==='c')$('#correct').click();
  if(key==='b')$('#overlay').click();
});
const importer=$('#importer');
let pending, request=0;
function clearPreview(message=''){
  request++;
  pending=null;
  $('#preview').replaceChildren();
  $('#notice').textContent=message;
  $('#policy').hidden=true;
  $('#apply').disabled=true;
  $('#apply').textContent='Add decisions';
}
function describe(event){
  if(!event)return 'Unreviewed';
  return event.label+(event.reason?' · '+event.reason:'');
}
const outcomes={new:'Add frame',extend:'Add revision',same:'Already here',older:'Older copy',conflict:'Keep local'};
function preview(input,title){
  const {rows,additions}=previewImport(history,input);
  const count=additions.length;
  const conflicts=rows.filter(row=>row.status==='conflict').length;
  $('#notice').textContent=title+' · '+(count?count+' new decision'+(count===1?'':'s'):'No new decisions')+
    (conflicts?' · '+conflicts+' conflicting '+(conflicts===1?'frame':'frames'):'');
  for(const {id,status,local,incoming} of rows){
    const row=document.createElement('article');
    row.className=status;
    const heading=document.createElement('h3');
    heading.textContent='#'+id+' · '+outcomes[status];
    row.append(heading);
    for(const [name,events] of [['This tab',local],['File',incoming]]){
      const line=document.createElement('p');
      const label=document.createElement('b');
      label.textContent=name;
      const value=document.createElement('span');
      value.textContent=describe(events.at(-1));
      line.append(label,value);
      row.append(line);
    }
    if(status==='conflict' || incoming.length>1 || local.length>1){
      const details=document.createElement('details');
      const summary=document.createElement('summary');
      summary.textContent='Compare revision history';
      details.append(summary);
      for(const [name,events] of [['This tab',local],['File',incoming]]){
        for(const [i,event] of events.entries()){
          const item=document.createElement('div');
          const title=document.createElement('b');
          title.textContent=name+' · '+(i+1)+' · '+event.time;
          item.append(title,document.createElement('br'),document.createTextNode(describe(event)));
          details.append(item);
        }
      }
      row.append(details);
    }
    $('#preview').append(row);
  }
  $('#policy').hidden=!rows.length;
  if(count){
    pending=additions;
    $('#apply').textContent='Add '+count+' decision'+(count===1?'':'s');
    $('#apply').disabled=false;
  }
}
$('#resume').onclick=()=>{
  clearPreview();
  importer.showModal();
};
$('#dismiss').onclick=()=>importer.close();
importer.onclose=()=>clearPreview();
$('#choose').onclick=()=>$('#file').click();
$('#file').onchange=async event=>{
  const file=event.target.files[0];
  event.target.value='';
  if(!file)return;
  clearPreview('Reading file…');
  const current=request;
  try{
    if(file.size>8*1024*1024)throw Error('Choose an audit of 8 MB or less.');
    const text=await file.text();
    if(current!==request||!importer.open)return;
    preview(JSON.parse(text),file.name);
  }catch(error){
    if(current===request&&importer.open)
      clearPreview(error instanceof SyntaxError?'Invalid JSON. Choose an exported review.':error.message);
  }
};
$('#example').onclick=()=>{
  clearPreview();
  const first=record([],frames[0],'Surface patch','Straight edges and a flush surface.','2026-12-10T10:00:00.000Z');
  const second=record(first,frames[1],frames[1].prediction,'','2026-12-10T10:01:00.000Z');
  preview(audit(second),'Example audit');
};
$('#apply').onclick=()=>{
  if(!pending)return;
  const count=pending.length;
  history=history.concat(pending);
  const latest=decisions(history);
  const next=frames.findIndex(frame=>!latest.has(frame.id));
  index=next<0?frames.findIndex(frame=>frame.id===pending.at(-1).id):next;
  importer.close();
  render('Added '+count+' decision'+(count===1?'':'s')+'. Undo removes one at a time.');
  persist();
};

const remember=$('#remember'),storage=$('#storage');
const storageKey='road-review:cedar-loop:1';
const off=storage.textContent;
function storageStatus(message,warning=false){
  if(storage.textContent!==message)storage.textContent=message;
  storage.classList.toggle('warning',warning);
}
function persist(){
  if(!remember.checked)return;
  const draft=editor.hidden?null:{label:selector.value,reason:reason.value};
  try{
    sessionStorage.setItem(storageKey,JSON.stringify({report:audit(history),index,draft}));
    storageStatus('Saved in this tab, including drafts. Turn off to clear the saved copy.');
  }catch{
    storageStatus('Latest changes could not be saved. Reloading may restore an older copy. Export decisions and copy any draft before leaving.',true);
  }
}
remember.onchange=()=>{
  if(remember.checked){persist();return}
  try{
    sessionStorage.removeItem(storageKey);
    storageStatus(off);
  }catch{
    storageStatus('Saving stopped. The previous copy could not be cleared and may return on reload.',true);
  }
};
function start(){
  remember.checked=false;
  let raw;
  try{raw=sessionStorage.getItem(storageKey)}
  catch{
    remember.disabled=true;
    storageStatus('Tab storage unavailable. Export decisions and copy any draft before leaving.',true);
  }
  if(raw===null||raw===undefined){render();return}
  let restored;
  try{
    const {report,index:position,draft}=JSON.parse(raw);
    const log=validateAudit(report);
    if(!Number.isInteger(position)||!frames[position])throw Error();
    if(draft!==null&&(!labels.includes(draft.label)||draft.label===frames[position].prediction||
        typeof draft.reason!=='string'||draft.reason.length>400))throw Error();
    restored={log,position,draft};
  }catch{
    remember.disabled=true;
    storageStatus('Saved review failed validation. The original copy is untouched. Import a valid audit or start in a new tab.',true);
    render();return;
  }
  history=restored.log;
  index=restored.position;
  remember.checked=true;
  render('Review restored.');
  if(restored.draft){
    selector.value=restored.draft.label;
    reason.value=restored.draft.reason;
    editing(true);
  }
  storageStatus('Restored in this tab. Saving decisions and drafts. Turn off to clear the saved copy.');
}
start();
