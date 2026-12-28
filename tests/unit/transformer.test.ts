import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { LONGEST, SHORTEST, Transformer, line } from '../../src/transformer/model.ts';

const at = (p: string) => new URL(p, import.meta.url);
const json = (p: string) => JSON.parse(readFileSync(at(p), 'utf8'));
const bin = readFileSync(at('../../src/transformer/weights.bin'));
const model = new Transformer(json('../../src/transformer/weights.json'), new Uint8Array(bin).buffer);

test('the browser transformer matches the NumPy one', () => {
  const f = json('./transformer.json');
  f.ids.forEach((ids: number[], n: number) => {
    const r = model.run(ids), T = ids.length, V = model.meta.vocab;
    const e = f.logits[n].map(Math.exp), sum = e.reduce((a: number, b: number) => a + b);
    e.forEach((x: number, i: number) => assert.ok(Math.abs(r.probs[(T - 1) * V + i] - x / sum) < 1e-4));
    for (const l of [0, 1]) for (let h = 0; h < 4; h++) f.lastRow[l][n][h].forEach((a: number, u: number) => assert.ok(Math.abs(r.patterns[l][h][(T - 1) * T + u] - a) < 1e-4));
  });
});

test('the edits do what the page says they do', () => {
  let s = 7; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const lines = Array.from({ length: 150 }, () => { const period = SHORTEST + Math.floor(rnd() * (LONGEST - SHORTEST + 1)); return { period, ids: line(24, 41, period, rnd) }; });
  assert.ok(model.score(lines) > 0.99);
  assert.ok(model.score(lines, { blind: 'late' }) > 0.98);
  assert.ok(model.score(lines, { blind: 'early' }) < 0.15);
  assert.ok(model.score(lines, { off: new Set(['0.0', '0.1', '0.2', '0.3']) }) < 0.15);
});
