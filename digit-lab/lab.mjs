import { classify } from './model.mjs';

const el = id => document.getElementById(id);
const pixels = Array(64).fill(0);
const sample = [
  '00111100','00100100','00100100','00111100',
  '00100100','00100100','00111100','00000000'
];
let model;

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
  cells.forEach((cell,index) => cell.setAttribute('aria-pressed', String(pixels[index] > 0)));
  if (!model) return;
  const { scores, activations } = classify(model,pixels);
  const winner = scores.indexOf(Math.max(...scores));
  el('prediction').textContent = pixels.some(Boolean) ? `Top-scored digit: ${winner}` : 'Draw a digit to classify it.';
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
el('clear').addEventListener('click', () => { pixels.fill(0); render(); });
el('sample').addEventListener('click', () => {
  [...sample.join('')].forEach((value,index) => { pixels[index] = Number(value) * 16; });
  render();
});
try {
  const response = await fetch('./model.json');
  if (!response.ok) throw new Error('Model download failed.');
  model = await response.json();
  el('benchmark').textContent = `This training run classified ${(model.heldOutAccuracy*100).toFixed(1)}% of ${model.heldOutSize} held-out scikit-learn digits correctly. Browser input ignores pixels that were constant during training.`;
  render();
} catch {
  el('prediction').textContent = 'The model could not load. Reload the page to try again.';
}
