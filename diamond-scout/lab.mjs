import {defaults, normalize, rank, slate, stress} from './model.mjs';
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
  el('summary').textContent = `${pitchers[0].name} leads by ${(pitchers[0].score-pitchers[1].score).toFixed(1)} points.` + (weights.some(Boolean) ? '' : ' All controls are zero, so the default weights apply.');
  el('rankings').replaceChildren(...pitchers.map(({name,score},index) => {
    const row = document.createElement('tr');
    const change = initial.get(name) - index;
    row.insertCell().textContent = name;
    row.insertCell().textContent = score.toFixed(1);
    const movement = row.insertCell();
    movement.textContent = change > 0 ? `Up ${change}` : change < 0 ? `Down ${-change}` : '—';
    movement.className = change > 0 ? 'positive' : change < 0 ? 'negative' : '';
    return row;
  }));
  el('ranges').replaceChildren(...stress(slate,weights,Number(el('factor').value)).map(({from,to,leader}) => {
    const item = document.createElement('li');
    item.textContent = `${from === to ? from : `${from}–${to}`}% · ${leader}`;
    return item;
  }));
}
el('reset').addEventListener('click',() => {
  inputs.forEach(({input},index) => { input.value = defaults[index]; });
  el('factor').value = 0;
  render();
});
el('factor').addEventListener('change',render);
render();
