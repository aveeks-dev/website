const cards = [...document.querySelectorAll('article')];
const filters = [...document.querySelectorAll('[data-filter]')];
const search = document.querySelector('#project-search');
let category = 'All';

function filterProjects() {
  const terms = search.value.toLowerCase().trim().split(/\s+/).filter(Boolean);
  filters.forEach(button => button.setAttribute('aria-pressed', button.dataset.filter === category));
  cards.forEach(card => {
    const inCategory = category === 'All' || category === card.dataset.category;
    const text = card.textContent.toLowerCase();
    card.hidden = !inCategory || !terms.every(term => text.includes(term));
  });
  const visible = cards.filter(card => !card.hidden).length;
  document.querySelector('#count').textContent = `${visible} of ${cards.length} projects`;
  document.querySelector('#empty').hidden = visible !== 0;
}

filters.forEach(button => button.addEventListener('click', () => {
  category = button.dataset.filter;
  filterProjects();
}));
search.addEventListener('input', filterProjects);
filterProjects();

addEventListener('hashchange', () => {
  const target = cards.find(card => `#${card.id}` === location.hash);
  if (!target?.hidden) return;
  category = 'All';
  search.value = '';
  filterProjects();
  target.scrollIntoView();
});

const canvas = document.querySelector('canvas');
const ctx = canvas.getContext('2d');
const motion = matchMedia('(prefers-reduced-motion: reduce)');
let width, height, frame, tilt = 0;
function draw(ms) {
  ctx.clearRect(0, 0, width, height);
  const size = Math.min(width * .28, height * .43);
  const center = width * (width < 650 ? .84 : .76);
  const time = motion.matches ? 0 : ms / 2800;
  for (let ring = 0; ring < 18; ring++) {
    ctx.beginPath();
    for (let step = 0; step <= 180; step++) {
      const angle = step * Math.PI / 90;
      const radius = size * (.26 + ring * .046) * (1 + .14 * Math.sin(angle * 4 + ring * .28 + time));
      const x = center + radius * Math.cos(angle + tilt * .2);
      const y = height * .48 + radius * Math.sin(angle) * .80;
      if (step === 0) ctx.moveTo(x,y); else ctx.lineTo(x,y);
    }
    ctx.strokeStyle = `rgba(195,250,147,${(width < 650 ? .11 : .25) + ring * .004})`;
    ctx.stroke();
  }
  if (!motion.matches) frame = requestAnimationFrame(draw);
}
function resize() {
  width = canvas.clientWidth;
  height = canvas.clientHeight;
  const ratio = Math.min(devicePixelRatio, 2);
  canvas.width = width * ratio;
  canvas.height = height * ratio;
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  cancelAnimationFrame(frame);
  draw(performance.now());
}
document.querySelector('.hero').addEventListener('pointermove', event => { tilt = event.offsetX / width - .5; });
motion.addEventListener('change', resize);
new ResizeObserver(resize).observe(canvas);
