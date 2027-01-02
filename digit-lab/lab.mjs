import { classify, bestToggle, pairedOutcomes } from './model.mjs';

const el = id => document.getElementById(id);
const pixels = Array(64).fill(0);
const sample = [
  '00111100','00100100','00100100','00111100',
  '00100100','00100100','00111100','00000000'
];
let model, original, selected;

const cells = pixels.map((_, index) => {
  const button = document.createElement('button');
  button.type = 'button';
  button.tabIndex = index === 0 ? 0 : -1;
  button.setAttribute('aria-label', `Row ${Math.floor(index / 8) + 1}, column ${index % 8 + 1}`);
  button.setAttribute('aria-pressed', 'false');
  button.addEventListener('click', () => {
    pixels[index] = pixels[index] ? 0 : 16;
    render();
  });
  button.addEventListener('focus', () => cells.forEach((cell, position) => {
    cell.tabIndex = position === index ? 0 : -1;
  }));
  button.addEventListener('keydown', event => {
    const next = { ArrowUp:index >= 8 ? index-8 : index, ArrowDown:index < 56 ? index+8 : index,
      ArrowLeft:index % 8 ? index-1 : index, ArrowRight:index % 8 < 7 ? index+1 : index }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    cells[next].focus();
  });
  return button;
});
el('pixels').append(...cells);
function render() {
  el('effect').textContent = '';
  el('probe').disabled = !original;
  el('probe').textContent = original ? 'Find the best flip for digit ' + original.label : 'Find the best pixel to flip';
  for (const cell of cells) cell.classList.remove('highlight');
  cells.forEach((cell,index) => {
    cell.setAttribute('aria-pressed', String(pixels[index] > 0));
    cell.style.setProperty('--ink', pixels[index] * 6.25 + '%');
  });
  const changed = pixels.some((p,i) => p !== original?.pixels[i]);
  el('mode').textContent = changed ? 'Seed 0 · Edited' : 'Seed 0 · Original';
  el('reset').disabled = !changed;
  if (!model) return;
  const { scores, activations } = classify(model,pixels);
  if (!pixels.some(Boolean)) {
    el('scores').replaceChildren();
    el('activations').replaceChildren();
    el('prediction').textContent = 'Draw a digit to classify it.';
    return;
  }
  const winner = scores.indexOf(Math.max(...scores));
  el('prediction').textContent = `Top-scored digit: ${winner}`;
  el('scores').replaceChildren(...scores.map((score,digit) => {
    const row = document.createElement('li');
    const label = document.createElement('span');
    label.textContent = digit;
    const meter = document.createElement('meter');
    meter.min = 0;
    meter.max = 1;
    meter.value = score;
    meter.setAttribute('aria-label', `Digit ${digit}`);
    const value = document.createElement('span');
    value.textContent = `${(score*100).toFixed(1)}%`;
    row.append(label,meter,value);
    return row;
  }));
  el('activations').replaceChildren(...activations.map((count,index) => {
    const item = document.createElement('li');
    item.textContent = `Layer ${index+1}: ${count} of ${model.layers[index].biases.length} active`;
    return item;
  }));
}
el('probe').onclick = () => {
  const result = bestToggle(model,pixels,original.label);
  if (!result) {
    el('effect').textContent = 'None of the 64 toggles raises this digit’s score.';
    return;
  }
  const {index, before, after, winner} = result;
  cells[index].click();
  cells[index].classList.add('highlight');
  const percent = value => (value*100).toFixed(2)+'%';
  const change = percent(before) === percent(after) ? 'increased by less than 0.01 percentage points' : `went from ${percent(before)} to ${percent(after)}`;
  el('effect').textContent = `Tried 64 toggles and applied the best one at row ${1+Math.floor(index/8)}, column ${1+index%8}. Score for ${original.label} ${change}. Top prediction: ${winner}.`;
};
el('clear').onclick = () => { pixels.fill(0); render(); };
el('sample').onclick = () => {
  [...sample.join('')].forEach((value,index) => { pixels[index] = Number(value) * 16; });
  render();
};

function tile(title, value, wrong=false, note='') {
  const box = document.createElement('div');
  box.className = wrong ? 'vote wrong' : 'vote';
  const name = document.createElement('small');
  name.textContent = title;
  const number = document.createElement('b');
  number.textContent = value;
  box.append(name,number,note);
  return box;
}

function explore({cases, seeds}) {
  const groups = [
    ['Split votes', cases.filter(c => new Set(c.votes).size > 1)],
    ['All missed', cases.filter(c => !c.votes.includes(c.label))],
    ['All correct', cases.filter(c => c.votes.every(v => v === c.label))],
    ['All images', cases]
  ];
  el('split').textContent = groups[0][1].length;
  el('miss').textContent = groups[1][1].length;
  const controls = groups.map(([title, rows],i) => {
    const button = document.createElement('button');
    button.textContent = title + ' · ' + rows.length;
    button.onclick = () => show(i,0);
    return button;
  });
  document.querySelector('.filters').append(...controls);
  const pairedStart = groups.length;
  const outcomes = ['Network only', 'Baseline only', 'Both correct', 'Both missed'];
  const selector = el('seed');
  seeds.forEach(seed => selector.add(new Option('Seed '+seed, String(seed))));
  const pairedControls = outcomes.map((title,i) => {
    const button = document.createElement('button');
    button.onclick = () => show(pairedStart+i,0);
    return button;
  });
  controls.push(...pairedControls);
  el('outcomes').append(...pairedControls);

  function compareSeed(index) {
    selector.selectedIndex = index;
    const rows = pairedOutcomes(cases,index);
    rows.forEach((subset,i) => {
      groups[pairedStart+i] = [outcomes[i], subset];
      const button = pairedControls[i];
      button.disabled = !subset.length;
      const count = document.createElement('b');
      count.textContent = subset.length;
      button.replaceChildren(count, ' '+outcomes[i]);
    });
    const delta = rows[0].length - rows[1].length;
    el('delta').textContent = `Seed ${seeds[index]} got ${rows[0].length} images right that the baseline missed, but missed ${rows[1].length} the baseline got right. Net change: ${delta>0?'+':''}${delta} out of ${cases.length}.`;
  }
  selector.onchange = () => {
    compareSeed(selector.selectedIndex);
    // Keep the image and live pixel edits in place if the new seed changes its outcome.
    const group = selected < pairedStart ? selected :
      groups.findIndex(([,rows],i) => i >= pairedStart && rows.includes(original));
    show(group,groups[group][1].indexOf(original),true);
  };
  const runs = [...seeds.map((_,i)=>cases.filter(c=>c.votes[i]===c.label).length),
    cases.filter(c=>c.baseline===c.label).length];
  const average = runs.slice(0,-1).reduce((a,b)=>a+b,0) / seeds.length;
  el('runs').replaceChildren(...runs.map((n,i)=>tile(i===seeds.length?'Baseline':'Seed '+seeds[i],
    (100*n/cases.length).toFixed(1)+'%',false,n+'/'+cases.length)));
  el('benchmark').textContent = `The average training run classified ${(100*average/cases.length).toFixed(1)}% of held-out digits correctly. The baseline got ${runs.at(-1)} right. The two filters for split votes and all misses overlap when the networks disagree and none gets the label right.`;

  function show(group,index,keepEdits=false) {
    selected = group;
    const rows = groups[group][1];
    const i = (index + rows.length) % rows.length;
    original = rows[i];
    const {label,id,votes,baseline} = original;
    controls.forEach((button,k)=>button.setAttribute('aria-pressed',String(k===group)));
    const paired = group >= pairedStart;
    el('case').textContent = `#${id} · ${i+1} of ${rows.length}`;
    el('truth').textContent = 'True label · ' + label;
    el('votes').replaceChildren(...votes.map((v,k)=>tile('Seed '+seeds[k],v,v!==label)),
      tile('Base',baseline,baseline!==label));
    const hits = votes.filter(v=>v===label).length;
    el('caption').textContent = `${hits} of ${votes.length} networks got it right. The baseline ${baseline===label?'matched the label':'predicted '+baseline}.`;
    if (paired) {
      const seed = selector.selectedIndex;
      el('caption').textContent = `${groups[group][0]} · Seed ${seeds[seed]} predicted ${votes[seed]}. The baseline predicted ${baseline}. Pixel edits affect only seed 0.`;
    }
    const seedParam = selector.selectedIndex ? '&seed='+selector.value : '';
    history.replaceState(null,'',`#case=${id}&group=${group}${seedParam}`);
    if (!keepEdits) restore();
  }
  function restore() {
    pixels.splice(0,64,...original.pixels);
    render();
  }
  const move = delta => show(selected,groups[selected][1].indexOf(original)+delta);
  el('prev').onclick = () => move(-1);
  el('next').onclick = () => move(1);
  el('reset').onclick = restore;

  function fromHash() {
    const params = new URLSearchParams(location.hash.slice(1));
    compareSeed(Math.max(0,seeds.indexOf(Number(params.get('seed')))));
    const id = params.get('case');
    let group = Number(params.get('group'));
    if (!Number.isInteger(group) || !groups[group]?.[1].length) group = 0;
    let index = groups[group][1].findIndex(c=>String(c.id)===id);
    if (index < 0 && id !== null) {
      index = cases.findIndex(c=>String(c.id)===id);
      if (index >= 0) group = 3;
    }
    show(group,Math.max(index,0));
  }
  window.addEventListener('hashchange',fromHash);
  fromHash();
}

async function get(file) {
  const response = await fetch(file);
  if (!response.ok) throw new Error(file);
  return response.json();
}
try {
  model = await get('./model.json');
  render();
  explore(await get('./cases.json'));
} catch {
  if (!model) el('prediction').textContent = 'The model could not load. Reload to try again.';
  document.querySelector('.intro').textContent = 'Examples unavailable. Reload to try again.';
  for (const id of ['prev','next','reset']) el(id).disabled = true;
}
