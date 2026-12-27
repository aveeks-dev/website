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
let index = 0;
let score = 0;
let answered = false;

function showMoment(i) {
  if (!challenge.hidden) quiz.textContent = 'Resume exercise →';
  challenge.hidden = true;
  explanation.hidden = false;
  route.style.visibility = cost.style.visibility = 'visible';
  buttons.forEach((button,j) => button.setAttribute('aria-pressed', String(i === j)));
  route.setAttribute('d', i ? 'M50 130L200 32L350 130' : 'M50 130H350');
  [quote.textContent, note.textContent, cost.textContent] = moments[i];
}

function selectMoment(i) {
  const hash = '#t-' + buttons[i].dataset.second;
  if (location.hash !== hash) history.pushState(null, '', hash);
  showMoment(i);
}

function restoreMoment() {
  const i = [...buttons].findIndex(button => location.hash === '#t-' + button.dataset.second);
  showMoment(Math.max(0, i));
  if (i >= 0) viewer.scrollIntoView({behavior:'instant'});
}
buttons.forEach((button,i) => button.addEventListener('click', () => selectMoment(i)));
addEventListener('hashchange', restoreMoment);
restoreMoment();

function ask() {
  const prompt = prompts[index];
  answered = false;
  evidence.hidden = next.hidden = true;
  feedback.textContent = '';
  document.querySelector('#progress').textContent = 'QUESTION ' + (index + 1) + ' OF ' + prompts.length;
  question.textContent = prompt.text;
  options.replaceChildren();
  prompt.answers.forEach((answer,i) => {
    const button = document.createElement('button');
    button.textContent = answer;
    button.addEventListener('click', () => {
      if (answered) return;
      answered = true;
      const correct = i === prompt.correct;
      if (correct) score++;
      for (const item of options.children) item.setAttribute('aria-disabled','true');
      options.children[prompt.correct].dataset.result = 'correct';
      if (!correct) button.dataset.result = 'miss';
      const last = index === prompts.length - 1;
      feedback.textContent = (correct ? 'Correct. ' : 'Not quite. ') + prompt.why +
        (last ? ' You got ' + score + ' of ' + prompts.length + ' correct.' : '');
      evidence.textContent = 'Review ' + buttons[index].querySelector('time').textContent;
      next.textContent = last ? 'Try again' : 'Next question →';
      evidence.hidden = next.hidden = false;
    });
    options.append(button);
  });
  displayExercise();
}

function displayExercise() {
  buttons.forEach(button => button.setAttribute('aria-pressed','false'));
  explanation.hidden = true;
  route.style.visibility = cost.style.visibility = 'hidden';
  challenge.hidden = false;
  quiz.textContent = 'Current question →';
  question.focus({preventScroll:true});
  document.querySelector('#moment').scrollIntoView({block:'start'});
}

quiz.hidden = false;
quiz.addEventListener('click', () => {
  if (options.childElementCount) displayExercise();
  else ask();
});
next.addEventListener('click', () => {
  index = (index + 1) % prompts.length;
  if (!index) score = 0;
  ask();
});
evidence.addEventListener('click', () => {
  selectMoment(index);
  buttons[index].focus();
  viewer.scrollIntoView();
});
