import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { classify } from './model.mjs';

const model = JSON.parse(readFileSync(new URL('./model.json',import.meta.url),'utf8'));

test('browser forward pass matches NumPy logits on an original fixture', () => {
  const result = classify(model, model.fixture.pixels);
  for (const [index, logit] of result.logits.entries()) {
    assert(Math.abs(logit - model.fixture.logits[index]) < 1e-5);
  }
  assert(Math.abs(result.scores.reduce((a,b) => a+b,0) - 1) < 1e-12);
  assert.equal(result.activations.length,2);
});

test('rejects malformed pixel arrays', () => {
  assert.throws(() => classify(model,[16]),RangeError);
  assert.throws(() => classify(model,Array(64).fill(17)),RangeError);
});

const data = JSON.parse(readFileSync(new URL('./cases.json', import.meta.url),'utf8'));
test('all held-out predictions match the Python run, including constant training pixels', () => {
  assert.equal(data.cases.length,model.heldOutSize);
  assert.equal(new Set(data.cases.map(c=>c.id)).size,model.heldOutSize);
  for (const c of data.cases) {
    const {scores} = classify(model,c.pixels);
    assert.equal(scores.indexOf(Math.max(...scores)),c.votes[0], 'image '+c.id);
  }
  assert.equal(data.cases.filter(c=>c.label===c.votes[0]).length/data.cases.length,model.heldOutAccuracy);
});
test('fixed experiment has five votes per row and reproducible error groups',()=>{
  assert.deepEqual(data.seeds,[0,1,2,3,4]);
  assert.ok(data.cases.every(c=>c.votes.length===5));
  assert.equal(data.cases.filter(c=>new Set(c.votes).size>1).length,16);
  assert.equal(data.cases.filter(c=>!c.votes.includes(c.label)).length,6);
  assert.equal(data.cases.filter(c=>c.baseline===c.label).length,324);
});

import { bestToggle } from './model.mjs';
test('best toggle maximizes the true-label score without modifying the test case',()=>{
  const c=data.cases.find(c=>c.id===899);
  const pixels=Object.freeze([...c.pixels]);
  const best=bestToggle(model,pixels,c.label);
  const all=pixels.map((v,i)=>classify(model,pixels.with(i,v?0:16)).scores[c.label]);
  assert.equal(best.after, Math.max(...all));
  assert.equal(best.index,all.indexOf(best.after));
  assert.ok(best.before<best.after);
});

import { pairedOutcomes } from './model.mjs';

test('paired comparisons account for every original image exactly once for each seed', () => {
  const { cases, seeds } = JSON.parse(readFileSync(new URL('./cases.json',import.meta.url)));
  for (const i of seeds.keys()) {
    const groups = pairedOutcomes(cases,i);
    const [wins,losses,both,neither] = groups;
    assert.equal(new Set(groups.flat()).size,cases.length);
    assert.equal(groups.flat().length,cases.length);
    assert.equal(wins.length+both.length,cases.filter(c=>c.votes[i]===c.label).length);
    assert.equal(losses.length+both.length,cases.filter(c=>c.baseline===c.label).length);
    assert.ok(neither.every(c=>c.label!==c.baseline && c.label!==c.votes[i]));
    assert.ok(losses.every(c=>c.label===c.baseline && c.label!==c.votes[i]));
  }
  assert.deepEqual(pairedOutcomes(cases,0).map(rows=>rows.length),[30,3,321,6]);
});
