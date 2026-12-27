const buttons = document.querySelectorAll('.rail button');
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
buttons.forEach((button, i) => {
  button.addEventListener('click', () => {
    buttons.forEach(item => item.setAttribute('aria-pressed', item === button));
    route.setAttribute('d', i ? 'M50 130L200 32L350 130' : 'M50 130H350');
    [quote.textContent, note.textContent, cost.textContent] = moments[i];
  });
});
