import trace from './trace.js';

const panel = document.querySelector('#loan-trace');
const slider = panel.querySelector('input');
const jumps = panel.querySelectorAll('button');
const fmt = n => n.toLocaleString('en-US');
const blocks = trace.map((loan,i) => {
  const block = document.createElement('span');
  if (loan.added) block.textContent = '+';
  block.onclick = () => choose(i + 1);
  return block;
});
panel.querySelector('#loan-strip').append(...blocks);

function show(step) {
  const loan = trace[step - 1];
  const count = 435 + trace.slice(0,step).filter(row => row.added).length;
  slider.value = step;
  const label = 'Loan ' + step + ' of ' + trace.length;
  panel.querySelector('#loan-number').textContent = label;
  slider.setAttribute('aria-valuetext', label + ', ID ' + loan.id);
  blocks.forEach((block,i) => {
    block.classList.toggle('counted', i < step);
    block.classList.toggle('active', i === step - 1);
  });
  jumps.forEach(button => button.setAttribute('aria-pressed', String(Number(button.dataset.step) === step)));
  const delta = count === 436 ? 'tied with the scan' : count < 436 ? 'one below the scan' : 'one above the scan';
  panel.querySelector('#loan-tally').textContent = count + ' pages · ' + delta;
  const location = 'Loan ' + fmt(loan.id) + ' sits on leaf ' + loan.leaf +
    ' (IDs ' + fmt(loan.first) + '–' + fmt(loan.last) + '). ';
  panel.querySelector('#loan-place').textContent = location +
    (loan.added ? 'This adds one page.' : 'That page was already counted.');
}

function choose(step) {
  show(step);
  history.replaceState(null, '', '?loan=' + trace[step - 1].id + '#crossover');
}
function restore() {
  const id = new URLSearchParams(location.search).get('loan');
  const i = trace.findIndex(row => String(row.id) === id);
  show(i < 0 ? 7 : i + 1);
}
restore();
panel.hidden = false;
slider.addEventListener('input', () => choose(slider.valueAsNumber));
for (const button of jumps) button.onclick = () => choose(Number(button.dataset.step));
addEventListener('popstate', restore);
