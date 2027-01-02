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
      description.textContent = token.changedFrom || token.changedTo ? 'check' : difference;
      if (token.changedFrom || token.changedTo) mark.className = 'changed';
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
  const changes = results.revision.filter(token => token.changedFrom);
  el('changes').replaceChildren(...changes.map(token => {
    const row = document.createElement('li');
    row.textContent = token.changedFrom + ' → ' + token.text;
    return row;
  }));
  el('details').hidden = !changes.length;
  const missing = results.source.filter(token => !token.matched).length - changes.length;
  const added = results.revision.filter(token => !token.matched).length - changes.length;
  el('summary').textContent = !source.value.trim() && !revision.value.trim()
    ? 'Enter two bullets to compare.'
    : !results.source.length && !results.revision.length
      ? 'No numeric claims found.'
      : `${results.revision.length - added - changes.length} matched · ${added} added · ${missing} missing` + (changes.length ? ` · ${changes.length} to check` : "");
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

el('swap').addEventListener('click', () => {
  source.value = 'Cut response time to 35 ms and tested 12 endpoints across 4 services.';
  revision.value = 'Cut response time to 35 seconds and tested 4 endpoints across 12 services.';
  render();
});
