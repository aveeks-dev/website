import {teams, distance, greedy, slotRoutes, minimaxTrip} from './solver.mjs?v=3';

const el = id => document.getElementById(id);
const home = el('home');
const map = el('map');
const ctx = map.getContext('2d');
const defaultStops = ['BOS','NYK','CLE','CHI','MIL','ATL','MIA'];
const state = new Set(defaultStops);
const format = new Intl.NumberFormat('en-US',{maximumFractionDigits:0});
let comparison;

home.replaceChildren(...teams.map(team => new Option(team.name,team.code)));

const params = new URLSearchParams(location.search);
if (params.get('map') === 'balanced') el('route').value = 'balanced';
const knownCodes = new Set(teams.map(team => team.code));
if (knownCodes.has(params.get('start'))) home.value = params.get('start');
if (params.has('stops')) {
  state.clear();
  params.get('stops').split(',').filter(code => knownCodes.has(code)).forEach(code => state.add(code));
}
el('return').checked = params.get('return') !== '0';

const toMiles = km => km / 1.609344;
let featured = params.get('arena') || 'MIA';
let fixed = Number(params.get('visit')) || 0;

function showSlots(cities, routes, best) {
  const arena = cities.find(city => city.code === featured);
  const extra = routes.map(route => Math.max(0,toMiles(route.cost-best.cost)));
  const scale = Math.max(...extra,1);
  const chart = el('slots');
  chart.style.setProperty('--n',routes.length);
  chart.style.setProperty('--half',Math.ceil(routes.length/2));
  if (chart.children.length !== routes.length) {
    chart.replaceChildren(...routes.map((_,i) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.innerHTML = '<span></span><span class="context"></span><i></i><b></b>';
      button.addEventListener('click', () => {
        fixed = fixed === i+1 ? 0 : i+1;
        update();
      });
      return button;
    }));
  }
  extra.forEach((miles,i) => {
    const button = chart.children[i];
    const amount = miles < 1e-7 ? '0' : miles < 0.5 ? '<1' : format.format(miles);
    button.firstElementChild.textContent = amount;
    button.querySelector('i').style.height = (4+46*miles/scale)+'px';
    button.lastElementChild.textContent = i+1;
    button.querySelector('.context').textContent = ' extra miles for '+arena.name+' at stop ';
    button.setAttribute('aria-pressed',fixed === i+1);
    button.classList.toggle('free',miles < 1e-7);
  });
  const cheapest = extra.flatMap((miles,i) => miles < 1e-7 ? [i+1] : []);
  el('penalty').textContent = fixed
    ? arena.name+' at stop '+fixed+(extra[fixed-1]<1e-7 ? ' adds no miles.' :
      ' adds '+chart.children[fixed-1].firstElementChild.textContent+' mi to the shortest trip.')+' All routes use this stop.'
    : 'No extra miles for '+arena.name+' at '+(cheapest.length===1?'stop ':'stops ')+cheapest.join(' or ')+'.';
  el('release').disabled = !fixed;
}

el('arena').addEventListener('change', () => {
  featured = el('arena').value;
  update();
});
el('release').addEventListener('click', () => {
  const previous = fixed;
  fixed = 0;
  update();
  el('slots').children[previous-1]?.focus();
});

function saveTrip() {
  const url = new URL(location.href);
  url.searchParams.set('start', home.value);
  url.searchParams.set('stops', teams.filter(team => state.has(team.code)).map(team => team.code).join(','));
  url.searchParams.set('return', el('return').checked ? '1' : '0');
  if (featured) url.searchParams.set('arena',featured); else url.searchParams.delete('arena');
  if (fixed) url.searchParams.set('visit',fixed); else url.searchParams.delete('visit');
  if (el('route').value === 'balanced') url.searchParams.set('map','balanced');
  else url.searchParams.delete('map');
  if (url.href !== location.href) history.replaceState(null, '', url);
}

function updateStops() {
  const controls = teams.filter(team => team.code !== home.value).map(team => {
    const label = document.createElement('label');
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.checked = state.has(team.code);
    input.setAttribute('aria-label',team.name);
    input.addEventListener('change',() => {
      if (input.checked) state.add(team.code); else state.delete(team.code);
      update();
    });
    label.title = team.name;
    label.append(input,team.code);
    return label;
  });
  el('stops').replaceChildren(...controls);
}
function showLegs(id, result, cities, matrix) {
  const rows = result.path.slice(1).map((destination, index) => {
    const origin = result.path[index];
    const row = document.createElement('tr');
    for (const value of [cities[origin].code,cities[destination].code,format.format(matrix[origin][destination]/1.609344)]) {
      row.insertCell().textContent = value;
    }
    return row;
  });
  el(id).replaceChildren(...rows);
}
function update() {
  const startingTeam = teams.find(team => team.code === home.value);
  const cities = [startingTeam,...teams.filter(team => team !== startingTeam && state.has(team.code))];
  const choices = cities.slice(1);
  if (!choices.some(city => city.code === featured)) {
    featured = choices[0]?.code || '';
    fixed = 0;
  }
  if (!Number.isInteger(fixed) || fixed < 1 || fixed > choices.length) fixed = 0;
  el('balance').hidden = !choices.length;
  el('scenario').hidden = !choices.length;
  el('arena').replaceChildren(...choices.map(city => new Option(city.name,city.code)));
  el('arena').value = featured;
  saveTrip();
  if (cities.length < 2) {
    comparison = null;
    el('summary').textContent = 'Select at least one visiting arena.';
    el('exact').textContent = el('greedy').textContent = '—';
    document.querySelectorAll('.legs').forEach(details => { details.hidden = true; });
    el('exact-legs').replaceChildren();
    el('greedy-legs').replaceChildren();
    draw();
    return;
  }
  const matrix = cities.map(a => cities.map(b => distance(a,b)));
  const roundTrip = el('return').checked;
  const arena = cities.findIndex(city => city.code === featured);
  const routes = slotRoutes(matrix,roundTrip,arena);
  const best = routes.reduce((a,b) => a.cost <= b.cost ? a : b);
  const exact = fixed ? routes[fixed-1] : best;
  const baseline = greedy(matrix,roundTrip,arena,fixed || undefined);
  showSlots(cities,routes,best);
  const saved = Math.max(0,baseline.cost-exact.cost);
  const balanced = minimaxTrip(matrix,roundTrip,arena,fixed);
  comparison = {cities,exact,baseline,balanced};
  const peak = Math.max(...exact.path.slice(1).map((to,i) => matrix[exact.path[i]][to]));
  const miles = km => format.format(toMiles(km));
  const extra = toMiles(balanced.cost-exact.cost);
  el('trade').textContent = peak === balanced.peak
    ? 'The shortest trip already minimizes the longest leg at '+miles(peak)+' mi.'
    : 'Longest leg: '+miles(peak)+' → '+miles(balanced.peak)+' mi. Total: '+miles(balanced.cost)+' mi ('+
      (extra < 1e-7 ? 'no extra miles' : '+'+(extra < 0.5 ? '<1' : format.format(extra))+' mi')+').';
  showLegs('balance-legs',balanced,cities,matrix);
  el('summary').innerHTML = [
    ['Exact route', toMiles(exact.cost)],
    ['Greedy route', toMiles(baseline.cost)],
    ['Miles saved', toMiles(saved)]
  ].map(([label,value]) => `<div><strong>${format.format(value)} mi</strong>${label}</div>`).join('');
  const sequence = result => result.path.map(index => cities[index].code).join(' → ');
  el('balanced').textContent = sequence(balanced);
  el('exact').textContent = sequence(exact);
  el('greedy').textContent = sequence(baseline);
  showLegs('exact-legs',exact,cities,matrix);
  showLegs('greedy-legs',baseline,cities,matrix);
  document.querySelectorAll('.legs').forEach(details => { details.hidden = false; });
  draw();
}

function draw() {
  const {width,height} = map.getBoundingClientRect();
  const ratio = Math.min(devicePixelRatio,2);
  map.width = width*ratio;
  map.height = height*ratio;
  ctx.setTransform(ratio,0,0,ratio,0,0);
  ctx.strokeStyle = '#d0d9d0';
  ctx.lineWidth = 1;
  for (let x = 20; x < width; x += 25) {
    ctx.beginPath(); ctx.moveTo(x,0); ctx.lineTo(x,height); ctx.stroke();
  }
  for (let y = 20; y < height; y += 25) {
    ctx.beginPath(); ctx.moveTo(0,y); ctx.lineTo(width,y); ctx.stroke();
  }
  if (!comparison) {
    map.setAttribute('aria-label','Select visiting arenas to display the schematic map.');
    return;
  }
  const {cities,exact,baseline,balanced} = comparison;
  const scale = Math.min((width-55)/25,(height-55)/21);
  const locations = cities.map(city => [
    width/2 + (city.lon+81.5)*scale*.94,
    height/2 - (city.lat-35)*scale
  ]);
  function paint(path,color,dashes) {
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.5;
    ctx.setLineDash(dashes);
    ctx.beginPath();
    path.forEach((index,step) => {
      const [x,y] = locations[index];
      if (step) ctx.lineTo(x,y); else ctx.moveTo(x,y);
    });
    ctx.stroke();
    ctx.setLineDash([]);
  }
  const mode = el('route').value;
  const focused = mode === 'balanced';
  el('preview').textContent = focused ? 'Show exact + greedy' : 'Map this route';
  if (focused) paint(balanced.path,'#493898',[]);
  else {
    if (mode !== 'exact') paint(baseline.path,'#94380d',[]);
    if (mode !== 'greedy') paint(exact.path,'#07544a',mode === 'both' ? [6,4] : []);
  }
  const boxes = [];
  locations.forEach(([x,y],index) => {
    ctx.beginPath();
    if (fixed && cities[index].code === featured) {
      ctx.arc(x,y,9,0,Math.PI*2);
      ctx.strokeStyle = '#94380d';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.beginPath();
    }
    ctx.arc(x,y,index ? 4 : 6,0,Math.PI*2);
    ctx.fillStyle = '#143b35';
    ctx.fill();
  });
  locations.forEach(([x,y],index) => {
    ctx.font = '700 11px system-ui';
    const positions = [[8,-6],[8,14],[-31,-6],[-31,14],[8,-20],[-31,-20],[8,28],[-31,28]];
    const [dx,dy] = positions.find(([dx,dy]) => {
      const left = x+dx, top = y+dy-11;
      return left >= 2 && left+26 <= width-2 && top >= 2 && top+15 <= height-2 &&
        boxes.every(([bx,by]) => left+26 < bx || bx+26 < left || top+15 < by || by+15 < top) &&
        locations.every(([px,py]) => px+4 < left || px-4 > left+26 || py+4 < top || py-4 > top+15);
    }) || positions[0];
    boxes.push([x+dx,y+dy-11]);
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#e8eee6';
    ctx.strokeText(cities[index].code,x+dx,y+dy);
    ctx.fillStyle = '#172421';
    ctx.fillText(cities[index].code,x+dx,y+dy);
  });
  const description = {balanced:'Purple shows the trip with the shortest maximum leg.', both:'Green dashes show the shortest trip and rust shows the greedy route.', exact:'Green shows the shortest trip.', greedy:'Rust shows the greedy route.'};
  map.setAttribute('aria-label', 'Schematic map departing '+cities[0].name+'. '+description[mode]);
}
home.addEventListener('change',() => {updateStops();update();});
el('return').addEventListener('change',update);
el('route').addEventListener('change',() => {saveTrip();draw();});
el('preview').addEventListener('click',() => {
  el('route').value = el('route').value === 'balanced' ? 'both' : 'balanced';
  saveTrip();
  draw();
});
el('preset').addEventListener('click',() => {
  state.clear();
  defaultStops.forEach(code => state.add(code));
  home.value = 'DET';
  featured = 'MIA';
  fixed = 0;
  el('return').checked = true;
  el('route').value = 'both';
  updateStops();
  update();
});
new ResizeObserver(draw).observe(map);
updateStops();
update();
