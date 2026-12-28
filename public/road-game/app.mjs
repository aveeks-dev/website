import {teams, distance, solve, greedy} from './solver.mjs';

const el = id => document.getElementById(id);
const home = el('home');
const map = el('map');
const ctx = map.getContext('2d');
const defaultStops = ['BOS','NYK','CLE','CHI','MIL','ATL','MIA'];
const state = new Set(defaultStops);
const format = new Intl.NumberFormat('en-US',{maximumFractionDigits:0});
let comparison;

home.replaceChildren(...teams.map(team => new Option(team.name,team.code)));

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
  const exact = solve(matrix,roundTrip);
  const baseline = greedy(matrix,roundTrip);
  const toMiles = km => km / 1.609344;
  const saved = Math.max(0,baseline.cost-exact.cost);
  comparison = {cities,exact,baseline};
  el('summary').innerHTML = [
    ['Exact route', toMiles(exact.cost)],
    ['Greedy route', toMiles(baseline.cost)],
    ['Miles saved', toMiles(saved)]
  ].map(([label,value]) => `<div><strong>${format.format(value)} mi</strong>${label}</div>`).join('');
  const sequence = result => result.path.map(index => cities[index].code).join(' → ');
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
  const {cities,exact,baseline} = comparison;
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
  if (mode !== 'exact') paint(baseline.path,'#94380d',[]);
  if (mode !== 'greedy') paint(exact.path,'#07544a',mode === 'both' ? [6,4] : []);
  const boxes = [];
  locations.forEach(([x,y],index) => {
    ctx.beginPath();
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
  map.setAttribute('aria-label',`Schematic map departing ${cities[0].name}. Green dashed line is the exact route in the comparison, and rust is the greedy route. Route sequences follow the map.`);
}
home.addEventListener('change',() => {updateStops();update();});
el('return').addEventListener('change',update);
el('route').addEventListener('change',draw);
el('preset').addEventListener('click',() => {
  state.clear();
  defaultStops.forEach(code => state.add(code));
  home.value = 'DET';
  el('return').checked = true;
  el('route').value = 'both';
  updateStops();
  update();
});
new ResizeObserver(draw).observe(map);
updateStops();
update();
