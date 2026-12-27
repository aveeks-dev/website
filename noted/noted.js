const buttons = document.querySelectorAll('.rail [data-second]');
const quote = document.querySelector('blockquote');
const note = document.querySelector('#note');
const cost = document.querySelector('#cost');
const route = document.querySelector('#route');
const moments = [
  [quote.textContent, note.textContent, cost.textContent],
  ['“Try going through B instead. Two plus three beats eight.”',
    'Relax the edge from B to C. The new cost is 5, so update C’s distance and record B as its predecessor.', '2 + 3 < 8'],
  ['“Now C is the closest unvisited vertex, so we can settle it.”',
    'All edge weights are nonnegative. C’s distance is now final. Follow predecessors back from C to B to A to recover the shortest path.', 'A → B → C = 5']
];

const viewer = document.querySelector('.viewer');
const quiz = document.querySelector('#quiz');
const challenge = document.querySelector('#challenge');
const explanation = document.querySelector('#explanation');
const feedback = document.querySelector('#feedback');
const evidence = document.querySelector('#evidence');
const next = document.querySelector('#next');
const options = document.querySelector('#options');
const question = document.querySelector('#question');

const prompts = [
  {
    text: 'After visiting A, which vertex should we visit next?',
    answers: ['C, because it is the goal', 'B, because 2 is less than 8', 'Either vertex'],
    correct: 1,
    why: 'Dijkstra’s algorithm picks the smallest tentative distance. B costs 2 and C costs 8.'
  },
  {
    text: 'After visiting B, what is the new distance from A to C?',
    answers: ['3', '8', '5'],
    correct: 2,
    why: 'The edge from B to C costs 3. Add the 2 already spent reaching B to get 5.'
  },
  {
    text: 'Why can we now treat the distance to C as final?',
    answers: ['C has the lowest remaining cost and all weights are nonnegative', 'C is the goal', 'C has two incoming routes'],
    correct: 0,
    why: 'C is closest among the remaining vertices. With no negative edges, a detour cannot improve its distance.'
  }
];
const recap = document.querySelector('#recap');
const results = document.querySelector('#results');
const retry = document.querySelector('#retry');
const all = prompts.map((_, i) => i);

// Keep answers in this history entry. Sharing the address starts a fresh exercise.
function readRound(saved) {
  if (!saved || !Array.isArray(saved.order) || !Array.isArray(saved.picks)) return null;
  const { order, picks, cursor } = saved;
  if (!order.length || !order.every((n,i) => all.includes(n) && (!i || n > order[i-1]))) return null;
  if (!Number.isInteger(cursor) || cursor < 0 || cursor >= order.length) return null;
  if (picks.length !== cursor && picks.length !== cursor + 1) return null;
  if (!picks.every((n,i) => Number.isInteger(n) && n >= 0 && n < prompts[order[i]].answers.length)) return null;
  return { order, picks, cursor };
}
let round = readRound(history.state?.exercise);
function saveRound() {
  history.replaceState({ exercise: round }, '');
}
function visit(hash) {
  if (location.hash !== hash) history.pushState({ exercise: round }, '', hash);
}
function markResume() {
  if (!round) return;
  quiz.textContent = round.picks.length === round.order.length
    ? 'Return to results →'
    : 'Resume ' + (round.cursor + 1) + ' of ' + round.order.length + ' →';
}

const lab = document.querySelector('#lab');
const explore = document.querySelector('#explore');
const sliders = [...lab.querySelectorAll('input')];
const original = sliders.map(input => Number(input.defaultValue));
const graph = document.querySelector('.board svg');
const labels = document.querySelectorAll('#weights text');
const direct = 'M50 130H350';
const via = 'M50 130L200 32L350 130';

function labelGraph(weights) {
  labels.forEach((label, i) => label.textContent = weights[i]);
  const [ab, bc, ac] = weights;
  graph.setAttribute('aria-label', 'Edge weights from A to B ' + ab + ', B to C ' + bc + ', A to C ' + ac + '.');
}

function leaveLab() {
  explore.setAttribute('aria-pressed', 'false');
  lab.hidden = true;
  labelGraph(original);
}

function showMoment(i) {
  leaveLab();
  markResume();
  challenge.hidden = true;
  explanation.hidden = false;
  route.style.visibility = cost.style.visibility = 'visible';
  buttons.forEach((button,j) => button.setAttribute('aria-pressed', String(i === j)));
  route.setAttribute('d', i ? via : direct);
  [quote.textContent, note.textContent, cost.textContent] = moments[i];
}

function selectMoment(i) {
  const hash = '#t-' + buttons[i].dataset.second;
  visit(hash);
  showMoment(i);
}

function renderLab() {
  const weights = sliders.map(input => Number(input.value));
  const [ab, bc, ac] = weights;
  const throughB = ab + bc;
  const tied = throughB === ac;
  labelGraph(weights);
  sliders.forEach(input => input.nextElementSibling.textContent = input.value);
  route.setAttribute('d', tied ? direct + via : throughB < ac ? via : direct);
  cost.textContent = throughB + (tied ? ' = ' : throughB < ac ? ' < ' : ' > ') + ac;
  document.querySelector('#outcome').textContent = tied ? 'Both paths cost ' + ac :
    throughB < ac ? 'Going through B saves ' + (ac - throughB) : 'Going direct saves ' + (throughB - ac);
  const first = ab < ac ? 'B comes first.' : ab === ac ? 'B and C start tied. Visit B first here.' : 'C is settled before B.';
  const action = tied ? 'Either path is shortest.' : throughB < ac ? 'Update C from ' + ac + ' to ' + throughB + '.' : 'Keep the direct path.';
  document.querySelector('#reason').textContent = first + ' Via B costs ' + ab + ' + ' + bc + ' = ' + throughB +
    '. The direct edge costs ' + ac + '. ' + action;
}

function showLab(weights) {
  markResume();
  challenge.hidden = explanation.hidden = true;
  lab.hidden = false;
  route.style.visibility = cost.style.visibility = 'visible';
  buttons.forEach(button => button.setAttribute('aria-pressed','false'));
  explore.setAttribute('aria-pressed','true');
  sliders.forEach((input,i) => input.value = weights[i]);
  renderLab();
}

function updateWeights(weights) {
  showLab(weights);
  history.replaceState({ exercise: round }, '', '#weights-' + weights.join('-'));
}

function currentWeights() {
  return sliders.map(input => Number(input.value));
}

explore.hidden = false;
explore.addEventListener('click', () => {
  const weights = currentWeights();
  if (lab.hidden) visit('#weights-' + weights.join('-'));
  updateWeights(weights);
  document.querySelector('#outcome').focus({preventScroll:true});
  document.querySelector('#moment').scrollIntoView({block:'start'});
});
sliders.forEach(input => {
  input.addEventListener('input', renderLab);
  input.addEventListener('change', () => history.replaceState({ exercise: round }, '', '#weights-' + currentWeights().join('-')));
});
document.querySelector('#reset').addEventListener('click', () => updateWeights(original));
document.querySelector('#tie').addEventListener('click', () => {
  const [ab,bc] = currentWeights();
  // Keep the first leg when possible and fit the total on the direct slider.
  const first = Math.min(ab, 8);
  const total = Math.min(ab + bc, 9);
  updateWeights([first, total - first, total]);
});

function restoreMoment() {
  if (location.hash === '#exercise') {
    openExercise();
    return;
  }
  if (round) saveRound();
  const weights = /^#weights-([1-9])-([1-9])-([1-9])$/.exec(location.hash);
  if (weights) {
    showLab(weights.slice(1).map(Number));
    viewer.scrollIntoView({behavior:'instant'});
    return;
  }
  const i = [...buttons].findIndex(button => location.hash === '#t-' + button.dataset.second);
  showMoment(Math.max(0, i));
  if (i >= 0) viewer.scrollIntoView({behavior:'instant'});
}
buttons.forEach((button,i) => button.addEventListener('click', () => selectMoment(i)));
addEventListener('hashchange', restoreMoment);
function showEvidence(i) {
  selectMoment(i);
  buttons[i].focus({preventScroll:true});
  viewer.scrollIntoView();
}

function missed() {
  return round.order.filter((id, i) => round.picks[i] !== prompts[id].correct);
}

function summarize() {
  const wrong = missed();
  results.replaceChildren(...round.order.map(id => {
    const button = document.createElement('button');
    const status = document.createElement('span');
    const time = document.createElement('time');
    time.textContent = buttons[id].querySelector('time').textContent;
    status.textContent = wrong.includes(id) ? 'Missed' : 'Correct';
    button.append(time, ['First visit', 'New distance', 'Final distance'][id], status);
    button.addEventListener('click', () => showEvidence(id));
    return button;
  }));
  retry.hidden = !wrong.length;
  retry.textContent = wrong.length === 1 ? 'Retry the missed question' : 'Retry ' + wrong.length + ' missed questions';
  recap.hidden = false;
}

function grade() {
  const { order, cursor, picks } = round;
  const id = order[cursor];
  const prompt = prompts[id];
  const correct = picks[cursor] === prompt.correct;
  for (const item of options.children) item.setAttribute('aria-disabled','true');
  const answer = options.children[prompt.correct];
  answer.dataset.result = 'correct';
  answer.setAttribute('aria-label', answer.textContent + (correct ? ', your answer, correct' : ', correct answer'));
  if (!correct) {
    const choice = options.children[picks[cursor]];
    choice.dataset.result = 'miss';
    choice.setAttribute('aria-label', choice.textContent + ', your answer, incorrect');
  }
  const last = cursor === order.length - 1;
  feedback.textContent = (correct ? 'Correct. ' : 'Not quite. ') + prompt.why +
    (last ? ' You got ' + (order.length - missed().length) + ' of ' + order.length + ' correct.' : '');
  evidence.textContent = 'Review ' + buttons[id].querySelector('time').textContent;
  evidence.hidden = last;
  next.textContent = last ? 'Restart all questions' : 'Next question →';
  next.hidden = false;
  if (last) summarize();
}

function openExercise(order) {
  if (order || !round) round = { order: order || all, picks: [], cursor: 0 };
  visit('#exercise');
  saveRound();
  const { cursor, picks } = round;
  const prompt = prompts[round.order[cursor]];
  recap.hidden = evidence.hidden = next.hidden = true;
  feedback.textContent = '';
  const mode = round.order.length === all.length ? 'QUESTION ' : 'RETRY ';
  document.querySelector('#progress').textContent = mode + (cursor + 1) + ' OF ' + round.order.length;
  question.textContent = prompt.text;
  options.replaceChildren();
  prompt.answers.forEach((answer,i) => {
    const button = document.createElement('button');
    button.textContent = answer;
    button.addEventListener('click', () => {
      if (picks.length > cursor) return;
      picks.push(i);
      saveRound();
      grade();
    });
    options.append(button);
  });
  if (picks.length > cursor) grade();
  leaveLab();
  buttons.forEach(button => button.setAttribute('aria-pressed','false'));
  explanation.hidden = true;
  route.style.visibility = cost.style.visibility = 'hidden';
  challenge.hidden = false;
  quiz.textContent = 'Current question →';
  const complete = picks.length === round.order.length;
  const target = complete ? recap.querySelector('h4') : question;
  target.focus({preventScroll:true});
  (complete ? feedback : document.querySelector('#moment')).scrollIntoView({block:'start'});
}

quiz.hidden = false;
quiz.addEventListener('click', () => openExercise());
next.addEventListener('click', () => {
  if (round.cursor === round.order.length - 1) openExercise(all);
  else {
    round.cursor++;
    openExercise();
  }
});
retry.addEventListener('click', () => openExercise(missed()));
evidence.addEventListener('click', () => showEvidence(round.order[round.cursor]));
restoreMoment();
