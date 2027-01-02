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

test('finds unchanged numbers assigned to different units and counts', () => {
  const {revision} = compare('12ms, 8 users, 3 tasks', '12 seconds, 3 users, 8 tasks');
  assert.deepEqual(revision.map(t=>t.changedFrom), ['12ms','3 tasks','8 users']);
  assert.ok(revision.every(t=>!t.matched));
});

test('reserves exact contexts even when a changed duplicate appears first', () => {
  const {revision} = compare('4 users, 4 services', '4 pages, 4 users, 4 requests');
  assert.equal(revision[0].changedFrom,'4 services');
  assert.equal(revision[1].matched,true);
  assert.equal(revision[2].changedFrom,undefined);
});

test('handles spelling variants, rates, and bits versus bytes', () => {
  const {revision} = compare('6 ms, 40 requests/s, 4 MB, 5 queries per minute',
    '6 milliseconds, 40 requests per second, 4 Mb, 5 queries/hour');
  assert.deepEqual(revision.map(t=>t.matched),[true,true,false,false]);
});

test('checks omitted labels while preserving literal fallback for unknown prose', () => {
  const {revision} = compare('3 weeks, 15 widgets', '3, 15 gadgets');
  assert.equal(revision[0].changedFrom,'3 weeks');
  assert.equal(revision[1].matched,true);
});

test('looks through filler removed by the offline editor', () => {
  const {revision} = compare('4 robust services, 6 world-class teams', '4 services, 6 endpoints');
  assert.equal(revision[0].matched,true);
  assert.equal(revision[1].changedFrom,'6 world-class teams');
});
