import test from 'node:test';
import assert from 'node:assert/strict';
import {compare} from './compare.mjs';

test('ignores grouping commas while distinguishing count, percentage, and multiplier', () => {
  const results = compare('1,200 rows, 20 tasks, and a 2x increase', '1200 rows, 20% time saved, and a 2× increase');
  assert.deepEqual(results.source.map(item=>item.matched),[true,false,true]);
  assert.deepEqual(results.revision.map(item=>item.matched),[true,false,true]);
});

test('matches each occurrence once and highlights unsupported repetition', () => {
  const results = compare('10M records', '10M records, 10M users, and 10M+ rows');
  assert.deepEqual(results.revision.map(item=>item.matched),[true,false,false]);
});

test('handles empty text and measures offsets used by the highlighter', () => {
  assert.deepEqual(compare('', ''), {source:[],revision:[]});
  const {revision:[token]}=compare('25 rows', 'Revised 25 rows');
  assert.equal(token.start,8);
});
