import {defaults, normalize, rank, slate, sweep} from './model.mjs?v=2';
const labels = ['Pitcher skill','Opponent matchup','Recent form','Park / home'];
const el = id => document.getElementById(id);
const initial = new Map(rank(slate,defaults).map(({name},index) => [name,index]));
const inputs = labels.map((name,index) => {
  const wrapper = document.createElement('label');
  wrapper.className = 'weight';
  const label = document.createElement('span');
  label.textContent = name;
  const output = document.createElement('output');
  const input = Object.assign(document.createElement('input'), {type:'range',min:0,max:100,value:defaults[index]});
  input.setAttribute('aria-label',name);
  input.addEventListener('input',render);
  wrapper.append(label,output,input);
  el('controls').append(wrapper);
  return {input,output};
});

function render() {
  const weights = inputs.map(({input}) => Number(input.value));
  normalize(weights).forEach((share,index) => { inputs[index].output.textContent = `${(share*100).toFixed(1)}%`; });
  const pitchers = rank(slate,weights);
  const margin=pitchers[0].score-pitchers[1].score;
  const lead=margin<1e-10 ? pitchers.filter(p=>pitchers[0].score-p.score<1e-10).map(p=>p.name).join(' and ')+' tie for first.' :
    pitchers[0].name+' leads by '+(margin<.005?'less than 0.01':margin.toFixed(2))+' points.';
  el('summary').textContent=lead+(weights.some(Boolean)?'':' All controls are zero, so the default weights apply.');
  el('rankings').replaceChildren(...pitchers.map(({name,score}) => {
    const row = document.createElement('tr');
    const placement = pitchers.findIndex(p=>Math.abs(p.score-score)<1e-10);
    const change = initial.get(name) - placement;
    row.insertCell().textContent = name;
    row.insertCell().textContent = score.toFixed(2);
    const movement = row.insertCell();
    movement.textContent = change > 0 ? `Up ${change}` : change < 0 ? `Down ${-change}` : '—';
    movement.className = change > 0 ? 'positive' : change < 0 ? 'negative' : '';
    return row;
  }));
  buildSweep(weights);
}

const colors=['#f6cd75','#8ad1ff','#e5acff','#f4a98b','#88e4c3'];
const color=name=>colors[slate.findIndex(p=>p.name===name)];
const pct=value=>(value*100).toFixed(2)+'%';
const y=score=>205-4*(score-50);
let model;
function line(x1,y1,x2,y2,stroke,width){
  const node=document.createElementNS('http://www.w3.org/2000/svg','line');
  for(const [attr,value] of Object.entries({x1:600*x1,y1,x2:600*x2,y2,stroke,'stroke-width':width,'vector-effect':'non-scaling-stroke'}))
    node.setAttribute(attr,value);
  el('plot').append(node);
  return node;
}

function buildSweep(weights){
  const factor=Number(el('factor').value);
  model=sweep(slate,weights,factor);
  const {lines,ranges,current,nearest,ties,fallback}=model;
  const distance=nearest?100*Math.abs(nearest.share-current):0;
  const movement=distance<1e-8?'The current weights already produce a tie.':
    (nearest?.share>current?'Increase ':'Decrease ')+labels[factor].toLowerCase()+' by '+
    (distance<.005?'less than 0.01':distance.toFixed(2))+' percentage points to reach the nearest tie.';
  el('nearest').textContent=nearest?movement+' '+nearest.leaders.join(' and ')+' share first at '+pct(nearest.share)+'.':'The same leader holds across the entire range.';
  el('axis-title').textContent=labels[factor]+' share';
  el('method').textContent='The preview leaves the rankings above unchanged. '+
    (fallback?'The other three weights are zero, so their default proportions apply. ':'The other three weights keep their relative proportions. ')+
    'Each score is a straight line in this share. Tie buttons use the calculated intersection before rounding for display.';
  el('plot').replaceChildren();
  for(const step of [0,.25,.5,.75,1])line(step,0,step,210,'#405354',1);
  for(const score of [60,70,80,90])line(0,y(score),1,y(score),'#405354',1);
  for(const item of lines) line(0,y(item.left),1,y(item.right),color(item.name),1.6).setAttribute('opacity','.66');
  el('ranges').replaceChildren(...ranges.map(({from,to,leaders})=>{
    line(from,y(model.at(from).score),to,y(model.at(to).score),color(leaders[0]),4);
    const item=document.createElement('li');
    item.style.borderLeft='4px solid '+color(leaders[0]);
    item.textContent=pct(from)+'–'+pct(to)+' · '+leaders.join(' and ');
    return item;
  }));
  const cursor=line(current,0,current,210,'white',1.6);
  cursor.id='cursor';
  cursor.setAttribute('stroke-dasharray','4 3');
  el('jumps').replaceChildren(...[current,...ties.map(t=>t.share)].map((value,i)=>{
    const button=document.createElement('button');
    button.textContent=(i?'Tie at ':'Current · ')+pct(value);
    button.onclick=()=>inspect(value);
    button.dataset.value=value;
    return button;
  }));
  inspect(current);
}

function inspect(share){
  const {leaders,score,scores}=model.at(share);
  el('share').value=100*share;
  el('fraction').textContent=pct(share);
  el('share').setAttribute('aria-valuetext',pct(share));
  for(const attr of ['x1','x2'])el('cursor').setAttribute(attr,600*share);
  for(const button of el('jumps').children)button.setAttribute('aria-pressed',String(Math.abs(Number(button.dataset.value)-share)<1e-10));
  const precision=leaders.length===1 && scores.some(p=>p.name!==leaders[0] && score-p.score<.01) ? 4 : 2;
  el('outcome').textContent=leaders.join(' and ')+(leaders.length>1?' tie at ':' leads at ')+score.toFixed(precision);
  el('scores').replaceChildren(...scores.sort((a,b)=>b.score-a.score).map(player=>{
    const row=document.createElement('li');
    row.style.setProperty('--dot',color(player.name));
    const value=document.createElement('b');
    value.textContent=player.score.toFixed(precision);
    row.append(player.name,value);
    return row;
  }));
}
el('plot').addEventListener('click',event=>{
  const box=el('plot').getBoundingClientRect();
  const x=Math.max(0,Math.min(1,(event.clientX-box.left)/box.width));
  const nearest=model.ties.slice().sort((a,b)=>Math.abs(a.share-x)-Math.abs(b.share-x))[0];
  inspect(nearest && Math.abs(nearest.share-x)*box.width<6 ? nearest.share : Math.round(x*10000)/10000);
});
el('share').addEventListener('input',e=>inspect(e.target.valueAsNumber/100));
el('reset').addEventListener('click',() => {
  inputs.forEach(({input},index) => { input.value = defaults[index]; });
  el('factor').value = 0;
  render();
});
el('factor').addEventListener('change',render);
render();
