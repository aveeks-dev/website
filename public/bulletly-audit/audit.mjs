import { compare } from './compare.mjs';

const el = id => document.getElementById(id);
const source = el('source');
const revision = el('revision');

function highlight(target, text, tokens, difference) {
  const fragment = document.createDocumentFragment();
  let cursor = 0;
  for (const token of tokens) {
    fragment.append(text.slice(cursor,token.start));
    const mark = document.createElement('mark');
    mark.className = token.matched ? 'match' : 'difference';
    mark.textContent = token.text;
    if (!token.matched) {
      const description = document.createElement('small');
      description.textContent = difference;
      mark.append(description);
    }
    fragment.append(mark);
    cursor = token.start + token.text.length;
  }
  fragment.append(text.slice(cursor));
  target.replaceChildren(fragment);
}

function render() {
  const results = compare(source.value, revision.value);
  highlight(el('source-review'), source.value, results.source, 'missing');
  highlight(el('revision-review'), revision.value, results.revision, 'added');
  const missing = results.source.filter(token => !token.matched).length;
  const added = results.revision.filter(token => !token.matched).length;
  el('summary').textContent = !source.value.trim() && !revision.value.trim()
    ? 'Enter two bullets to compare.'
    : !results.source.length && !results.revision.length
      ? 'No numeric claims found.'
      : `${results.revision.length - added} matched · ${added} added · ${missing} missing`;
}

function sample() {
  source.value = 'Built a data import pipeline that processed 12,000 records with 8 validation rules.';
  revision.value = 'Built an import pipeline that processed 12000 records and cut processing time by 30%.';
  render();
}

source.addEventListener('input',render);
revision.addEventListener('input',render);
el('sample').addEventListener('click',sample);
sample();
