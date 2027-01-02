const email = document.querySelector('.contact a');
const copyEmail = document.querySelector('#copy-email');
const copyStatus = document.querySelector('#copy-status');
let clearMessage;
if (navigator.clipboard?.writeText) {
  copyEmail.hidden = false;
  copyEmail.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(email.textContent);
      copyStatus.textContent = 'Email copied';
    } catch {
      const range = document.createRange();
      range.selectNodeContents(email);
      const selection = getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      copyStatus.textContent = 'Address selected';
    }
    clearTimeout(clearMessage);
    clearMessage = setTimeout(() => copyStatus.textContent = '', 4000);
  });
}

const cards = [...document.querySelectorAll('article')];
const filters = [...document.querySelectorAll('[data-filter]')];
const search = document.querySelector('#project-search');
const catalog = document.querySelector('#catalog');
const demosOnly = document.querySelector('#demos-only');
const reset = document.querySelector('#reset-projects');
const share = document.querySelector('#share-projects');
const sharedStatus = document.querySelector('#shared-status');
const manual = document.querySelector('#manual-link');
const normalize = value => value.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
const entries = cards.map(card => ({
  card,
  // Don't match link labels or strings that straddle adjacent elements.
  words: normalize([card.dataset.alias, card.dataset.category, card.dataset.topic,
    ...Array.from(card.querySelectorAll('p,h3'), el => el.textContent)].join(' ')),
  demo: !!card.querySelector('a[data-demo]')
}));
let category = 'All';
let selection = null;
let revision = 0;

// Short technology names should match whole words. Otherwise a search
// for AI includes Termtrail and a search for ML finds MLB.
const expansions = new Map([['js','javascript'], ['ts','typescript'], ['ml','machine learning']]);
function matchesTerm(words, term) {
  const expanded = expansions.get(term);
  if (expanded) return words.includes(expanded);
  if (term === 'ai') return words.split(/[^a-z0-9]+/).includes(term);
  return words.includes(term);
}

function filterProjects() {
  revision++;
  manual.hidden = true;
  sharedStatus.textContent = '';
  const terms = normalize(search.value).split(/\s+/).filter(Boolean);
  filters.forEach(button => button.setAttribute('aria-pressed', !selection && button.dataset.filter === category));
  for (const {card, words, demo} of entries) {
    const matches = category === 'All' || [card.dataset.category, card.dataset.topic].includes(category);
    card.hidden = selection ? !selection.has(card.id) :
      !matches || (demosOnly.checked && !demo) || !terms.every(term => matchesTerm(words, term));
  }
  const visible = cards.filter(card => !card.hidden).length;
  document.querySelector('#count').textContent = (selection ? 'Shared selection · ' : '') + visible + ' of ' + cards.length + ' projects';
  document.querySelector('#empty').hidden = visible !== 0;
  reset.hidden = !selection && !terms.length && category === 'All' && !demosOnly.checked;
  share.hidden = visible === 0 || visible === cards.length;
}

function resetFilters() {
  category = 'All';
  search.value = '';
  demosOnly.checked = false;
}
function applyFilters() {
  if (selection) history.replaceState(history.state, '', '#projects');
  selection = null;
  filterProjects();
}
filters.forEach(button => button.addEventListener('click', () => {
  category = button.dataset.filter;
  applyFilters();
}));
search.addEventListener('input', applyFilters);
demosOnly.addEventListener('change', applyFilters);
reset.addEventListener('click', () => {
  resetFilters();
  applyFilters();
  search.focus();
});

// Share only a snapshot of known public project IDs. Search text, URL
// parameters and the state of unrelated demos stay in the current tab.
share.addEventListener('click', async () => {
  const url = new URL(location.pathname, location.origin);
  url.hash = 'projects=' + cards.filter(card => !card.hidden).map(card => card.id).join(',');
  const request = ++revision;
  try {
    await navigator.clipboard.writeText(url.href);
    if (request === revision) sharedStatus.textContent = 'Link copied. Only matching projects are included.';
  } catch {
    if (request !== revision) return;
    manual.value = url.href;
    manual.hidden = false;
    manual.focus();
    manual.select();
    sharedStatus.textContent = 'Copy the selected link.';
  }
});

function revealProject() {
  const target = cards.find(card => '#' + card.id === location.hash);
  const shared = location.hash.startsWith('#projects=');
  if (shared) {
    resetFilters();
    const ids = new Set(location.hash.slice('#projects='.length).split(','));
    selection = cards.some(card => ids.has(card.id)) ? ids : null;
  } else {
    selection = null;
    if (target?.hidden) resetFilters();
  }
  filterProjects();
  if (!target && !shared && location.hash !== '#projects') return;
  catalog.open = true;
  (target || document.querySelector('#projects')).scrollIntoView();
}
addEventListener('hashchange', revealProject);
document.querySelector('a.all').addEventListener('click', () => { catalog.open = true; });
revealProject();

const motion = matchMedia('(prefers-reduced-motion: reduce)');
const scenes = [...document.querySelectorAll('.scene')];
const links = document.querySelectorAll('.guide nav a');
let pending = false;
function updateScenes() {
  pending = false;
  const middle = innerHeight * .46;
  let current = 0;
  const bounds = scenes.map(scene => scene.getBoundingClientRect());
  scenes.forEach((scene,i) => {
    const rect = bounds[i];
    if (rect.top <= middle) current = i;
    const delta = motion.matches ? 0 : Math.max(-1,Math.min(1,(rect.top + rect.height*.35 - middle)/innerHeight));
    scene.style.setProperty('--shift',delta*78+'px');
    scene.style.setProperty('--lift',delta*16+'px');
  });
  links.forEach((link,i) => {
    if (link.hasAttribute('aria-current') === (i === current)) return;
    if (i === current) link.setAttribute('aria-current','location');
    else link.removeAttribute('aria-current');
  });
}
function schedule() {
  if (!pending) requestAnimationFrame(updateScenes);
  pending = true;
}
addEventListener('scroll',schedule,{passive:true});
addEventListener('resize',schedule);
motion.addEventListener('change',schedule);
updateScenes();

function makeBars(selector,count) {
  const node = document.querySelector(selector);
  return Array.from({length:count},()=>node.appendChild(document.createElement('i')));
}
function choices(selector,initial,render) {
  const buttons = document.querySelectorAll(selector+' button');
  function select(i) {
    buttons.forEach((button,j)=>button.setAttribute('aria-pressed',String(i===j)));
    render(i);
  }
  buttons.forEach((button,i)=>button.addEventListener('click',()=>select(i)));
  select(initial);
  return select;
}
const waveform = makeBars('.sound',72);
waveform.forEach((bar,i) => bar.style.height = 12 + 86*Math.abs(Math.sin(i*.47)*Math.cos(i*1.82))+'%');
const moments = [
  '“This edge gets us to C in one hop. Does that make it the cheapest route?”',
  '“Try going through B instead. Two plus three beats eight.”',
  '“Now C is the closest unvisited vertex, so we can settle it.”'
];
const seconds = [18,86,161];
let moment;
const selectMoment = choices('.lecture-demo',1,i=>{
  moment = seconds[i];
  document.querySelector('.quote').textContent=moments[i];
  const timeline = document.querySelector('#lecture > a');
  timeline.href = './noted/#t-' + moment;
  const stamp = document.querySelectorAll('.lecture-demo button')[i].textContent;
  timeline.textContent = 'Open lecture at ' + stamp + ' ↗';
  waveform.forEach((bar,j)=>bar.classList.toggle('lit',j<[8,38,72][i]));
  document.querySelector('.route').setAttribute('d',i===0?'M78 114H362':'M78 114L220 35 362 114');
});
// Meeting trace from Tandem c3a285c, src/core/replay.ts. The first
// four states are identical under both algorithms. Only Alice's last
// sentence changes when insertions use absolute positions.
const meeting = [
  ['', ''],
  ['outside', ''],
  ['outside', 'at noon'],
  ['outside', 'outside at noon'],
  ['outside at noon', 'outside at noon']
];
const timeline = document.querySelector('#edit-time');
const syncButton = document.querySelector('.sync button');
const methods = document.querySelectorAll('.editor-demo .controls button');
let positions = false;
let aliceFirst = true;
const deliveries = [document.querySelector('#to-bob'),document.querySelector('#to-alice')];
deliveries.forEach((button,i) => button.addEventListener('click', () => {
  aliceFirst = i === 0;
  timeline.valueAsNumber = 3;
  renderMeeting();
}));
function renderMeeting() {
  methods.forEach((button,i) => button.setAttribute('aria-pressed', String(i === Number(positions))));
  const step = timeline.valueAsNumber;
  const end = step === 4;
  const divergent = end && positions;
  const reverse = !aliceFirst && step === 3;
  deliveries.forEach((button,i) => button.setAttribute('aria-pressed',String(i === Number(!aliceFirst))));
  const state = ['Same starting text', 'Alice types', 'Two offline edits', reverse ? 'Alice gets Bob’s edit' : 'Bob gets Alice’s edit',
    divergent ? 'Copies disagree' : 'Both copies match'][step];
  const note = [
    'Both editors start with the same invitation.',
    'Alice adds “outside”. Bob is offline and still sees the original sentence.',
    positions
      ? 'Both edits target position 11. Choose which message arrives first.'
      : 'Both phrases attach to the “t” in “today”. Choose which message arrives first.',
    reverse
      ? (positions ? 'Alice puts Bob’s words first at position 11. Bob still needs her edit.'
        : 'Alice sorts by author ID and keeps her words first. Bob still needs her edit.')
      : positions
      ? 'Bob puts Alice’s words first at position 11. What happens when her copy gets his edit?'
      : 'Bob sorts by author ID and puts Alice’s words first. Her copy still needs his edit.',
    positions
      ? 'Each editor puts the incoming phrase first at position 11. Switch to stable IDs to fix the mismatch.'
      : 'Both phrases point to “today”. Author IDs break the tie. Try positions to see the order change.'
  ][step];
  document.querySelectorAll('.docs > div > div').forEach((node, i) => {
    const middle = reverse
      ? (i === 1 ? 'at noon' : positions ? 'at noon outside' : 'outside at noon')
      : divergent && i === 0 ? 'at noon outside' : meeting[step][i];
    node.replaceChildren('Let’s meet ');
    for (const phrase of middle.match(/outside|at noon/g) || []) {
      const mark = document.createElement('mark');
      if (phrase === 'at noon') mark.className = 'bob';
      mark.textContent = phrase;
      node.append(mark, ' ');
    }
    node.append('today.');
  });
  const label = (step + 1) + ' / 5';
  timeline.setAttribute('aria-valuetext', label + ' · ' + state);
  document.querySelector('#edit-step').textContent = label;
  document.querySelector('#edit-note').textContent = note;
  document.querySelector('.sync span').textContent = state;
  syncButton.textContent = end ? 'Reset ↺' : step < 2 ? 'Next →' : step === 2 ? 'Deliver first →' : 'Deliver last →';
  const replay = document.querySelector('#run-merge');
  const url = new URL(replay.href);
  url.searchParams.set('step', reverse ? 4 : step);
  replay.href = url.href;
  replay.textContent = end || reverse ? 'Compare both results in Tandem ↗' : 'Inspect this step in Tandem ↗';
}
methods.forEach((button, i) => button.addEventListener('click', () => {
  positions = i === 1;
  renderMeeting();
}));
timeline.addEventListener('input', renderMeeting);
syncButton.addEventListener('click', () => {
  const step = timeline.valueAsNumber;
  timeline.valueAsNumber = step === 4 ? 2 : step + 1;
  renderMeeting();
});
renderMeeting();
// Generated by scripts/burrow-preview.mjs against Burrow d945d64.
// Last member, loans, total pages, table branches, index pages, leaf bitmap.
const samples = [
  [1,27,33,4,3,"0000800084020020000000008010000020080000440002001000400004108400000030100004080000000000000000200000000420000"],
  [5,140,126,4,4,"00448900a40a00b00260e04084158a04304c0230441c6e0014c8400a2cb887012211f81810c4c95240028824612422a203210c04aa280"],
  [10,294,220,4,5,"6e5ddf28bd8a54b1c266e04194978a04704e16b1e4de7e085fc8d31b2cfb97a32353f81a53cce9764603ac67616d3ae647258c04af284"],
  [25,704,352,4,10,"ffffff2afdfbd4fdd37efe6dfcffca0dfffedffdeffffe7fdfdbd77ffeffbfebffdbfc1b7bfffffee6e3efe7776f7fe66f258e86bfbe4"],
  [49,1389,435,4,17,"fffffffbfffbfffffbfffefffeffffbfffffffffffffff7fffffdffffffffffffffffdfffffffffffffbfff7ff7f7feeff6ffedeffffc"],
  [50,1417,437,4,17,"fffffffbfffbfffffbfffeffffffffbfffffffffffffff7fffffdffffffffffffffffdfffffffffffffbfff7ff7fffeeff6ffedeffffc"],
  [100,2729,467,4,30,"fffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffdffffffffffffffffffffffffffffffffffffffc"],
  [250,6929,510,4,72,"ffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffc"],
  [500,13864,573,4,135,"ffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffc"],
  [900,25000,695,4,257,"ffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffc"]
];
const members = document.querySelector('#members');
const rangeButtons = document.querySelectorAll('.cross-controls button');
const leafCells = makeBars('#page-map',434);
const readLeaf = (bitmap,i) => Boolean(parseInt(bitmap[i >> 2],16) & (8 >> (i % 4)));
const beforeCrossing = samples.find(([last]) => last === 49)[5];
rangeButtons.forEach(button => button.addEventListener('click', () => {
  members.valueAsNumber = samples.findIndex(([last]) => last === Number(button.dataset.last));
  updateCost();
}));
function updateCost() {
  const [last, loans, pages, branches, tree, bitmap] = samples[members.valueAsNumber];
  rangeButtons.forEach(button => button.setAttribute('aria-pressed',String(Number(button.dataset.last) === last)));
  leafCells.forEach((cell,i) => {
    const read = readLeaf(bitmap,i);
    cell.className = !read ? '' : last === 50 && !readLeaf(beforeCrossing,i) ? 'extra' : 'read';
  });
  const footprint = document.querySelector('#footprint');
  footprint.textContent = `Data pages read: ${pages-branches-tree} of 434. Add ${branches} table branches and ${tree} index pages.` +
    (last === 50 ? ' Two new pages are marked in gold.' : '');
  const delta = pages - 436;
  const run = document.querySelector('#run-range');
  run.href = 'https://aveeks-dev.github.io/burrow/?members=1-' + last + '#index-experiment';
  run.textContent = (last === 1 ? 'Run member 1' : 'Run members 1–' + last) + ' in Burrow ↗';
  members.setAttribute('aria-valuetext',last === 1 ? 'One member' : 'Members 1 to ' + last);
  document.querySelector('#range-label').textContent = last === 1 ? '1 only' : '1–' + last;
  document.querySelector('#index-pages').textContent = pages + ' pages';
  document.querySelector('#index-bar').style.width = (100 * pages / 695) + '%';
  const change = Math.abs(delta) + (delta < 0 ? ' fewer' : ' more') + (Math.abs(delta) === 1 ? ' page' : ' pages');
  document.querySelector('#difference').textContent = loans.toLocaleString('en-US') + ' loans · Index reads ' + change;
}
members.addEventListener('input',updateCost);
updateCost();

// Restore all three previews together. Only known sample values can enter
// a shared link. A private catalog search never travels with the example.
const examples = {
  lecture: { key: 'second', read: () => String(moment), label: 'timestamp' },
  editor: { key: 'edit', read: () => (positions ? 'positions-' : 'ids-') + timeline.value + (aliceFirst ? '' : '-bob'), label: 'edit' },
  database: { key: 'members', read: () => String(samples[members.valueAsNumber][0]), label: 'range' }
};

function restoreExamples() {
  const params = new URLSearchParams(location.search);
  const stamp = seconds.findIndex(value => String(value) === params.get('second'));
  selectMoment(stamp < 0 ? 1 : stamp);
  const edit = /^(ids|positions)-([0-4])(-bob)?$/.exec(params.get('edit'));
  aliceFirst = !edit?.[3];
  positions = edit?.[1] === 'positions';
  timeline.value = edit?.[2] ?? '2';
  renderMeeting();
  const sample = samples.findIndex(([last]) => String(last) === params.get('members'));
  members.valueAsNumber = sample < 0 ? 3 : sample;
  updateCost();
}
restoreExamples();
addEventListener('popstate', restoreExamples);
addEventListener('pageshow', restoreExamples);

for (const scene of scenes) {
  const example = examples[scene.id];
  // Replace the current entry so dragging a slider never fills Back history.
  function remember() {
    const url = new URL(location.href);
    url.searchParams.set(example.key, example.read());
    url.hash = scene.id;
    if (url.href !== location.href) history.replaceState(history.state, '', url);
  }
  scene.querySelector('.demo').addEventListener('input', remember);
  scene.querySelector('.demo').addEventListener('click', event => {
    if (event.target.closest('button')) remember();
  });

  const button = document.createElement('button');
  const status = document.createElement('span');
  const label = 'Copy ' + example.label + ' link';
  button.className = 'share-example';
  button.textContent = label;
  status.setAttribute('role','status');
  status.className = 'share-feedback';
  let reset;
  button.addEventListener('click', async () => {
    const url = new URL(location.pathname, location.origin);
    url.searchParams.set(example.key, example.read());
    url.hash = scene.id;
    try {
      await navigator.clipboard.writeText(url.href);
      status.textContent = 'Link copied';
      clearTimeout(reset);
      reset = setTimeout(() => status.textContent = '', 3000);
    } catch {
      window.prompt('Copy this ' + example.label + ' link', url.href);
    }
  });
  scene.append(button,status);
}

// A trefoil drawn as depth-sorted cross sections. The pointer rotates the view.
const canvas = document.querySelector('.art canvas');
const ctx = canvas.getContext('2d');
const toggle = document.querySelector('#motion');
let w,h,frame,visible=false,angle=0,target=0;
let paused=false,elapsed=0,last=null;
const rings = Array.from({length:232},(_,i)=>{
  const t = 2*Math.PI*i/232;
  return {x:Math.sin(t)+2*Math.sin(2*t),y:Math.cos(t)-2*Math.cos(2*t),
    z:-Math.sin(3*t),dx:Math.cos(t)+4*Math.cos(2*t),dy:-Math.sin(t)+4*Math.sin(2*t),
    dz:-3*Math.cos(3*t),t};
});
function draw() {
  const time = motion.matches ? 0 : elapsed*.00045;
  const a = .32+Math.sin(time)*.19+angle, b = -.23+.12*Math.cos(time*.7);
  const ca=Math.cos(a),sa=Math.sin(a),cb=Math.cos(b),sb=Math.sin(b);
  const scale=Math.min(w/7.35,h/7.05);
  ctx.clearRect(0,0,w,h);
  ctx.save();
  ctx.translate(w/2,h*.545);
  ctx.rotate(-.25);
  ctx.scale(scale,scale);
  const view = rings.map(({x,y,z,dx,dy,dz,t})=>{
    const depth=ca*z-sa*x, slope=ca*dz-sa*dx;
    const u=ca*dx+sa*dz,v=cb*dy-sb*slope,q=cb*slope+sb*dy;
    return {x:ca*x+sa*z,y:cb*y-sb*depth,z:cb*depth+sb*y,t,
      turn:Math.atan2(v,u),ratio:Math.abs(q)/Math.hypot(u,v,q)};
  }).sort((p,q)=>p.z-q.z);
  for(const p of view){
    const f=(p.z+2.3)/4.6;
    const radius=.6+.084*Math.cos(6*p.t+time*2);
    ctx.beginPath();
    ctx.ellipse(p.x,p.y,Math.max(.006,p.ratio*radius),radius,p.turn,0,Math.PI*2);
    ctx.fillStyle='rgba(10,25,29,.22)';
    ctx.fill();
    ctx.lineWidth=1.15/scale;
    ctx.strokeStyle='hsla('+Math.round(173-84*f)+',88%,'+Math.round(48+32*f)+'%,'+(.34+.58*f)+')';
    ctx.stroke();
  }
  ctx.restore();
}
// Keep simulation time independent of the wall clock. A pause, hidden
// tab or trip down the page should never fast-forward the knot.
function loop(ms) {
  if (paused || !visible || document.hidden || motion.matches) return;
  if (last === null) last = ms;
  if (ms - last >= 32) {
    elapsed += Math.min(ms - last, 100);
    last = ms;
    angle += (target - angle) * .1;
    draw();
  }
  frame = requestAnimationFrame(loop);
}

function refreshArt() {
  cancelAnimationFrame(frame);
  last = null;
  if (!visible || document.hidden || !ctx) return;
  w = canvas.clientWidth;
  h = canvas.clientHeight;
  if (!w || !h) return;
  const dpr = Math.min(2, devicePixelRatio);
  const width = Math.round(w*dpr), height = Math.round(h*dpr);
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }
  ctx.setTransform(dpr,0,0,dpr,0,0);
  if (motion.matches) angle = 0;
  draw();
  if (!paused && !motion.matches) frame = requestAnimationFrame(loop);
}

if (ctx) {
  toggle.hidden = false;
  toggle.addEventListener('click', () => {
    paused = !paused;
    toggle.title = paused ? 'Resume animation' : 'Pause animation';
    toggle.setAttribute('aria-label', toggle.title);
    toggle.querySelector('path').setAttribute('d', paused ? 'M5 2L17 10L5 18Z' : 'M5 3h3v14H5zm7 0h3v14h-3z');
    refreshArt();
  });
  canvas.addEventListener('pointermove', e => target = (e.offsetX/w-.5)*.9);
  canvas.addEventListener('pointerleave', () => target = 0);
  new ResizeObserver(refreshArt).observe(canvas);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    refreshArt();
  }).observe(canvas);
  document.addEventListener('visibilitychange', refreshArt);
  motion.addEventListener('change', refreshArt);
}
