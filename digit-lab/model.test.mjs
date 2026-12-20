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
