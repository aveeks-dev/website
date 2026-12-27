import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { Guestbook, tidy } from '../../src/logic/guestbook.ts';
import { Editors, IDS } from '../../src/logic/editors.ts';

const wasm = readFileSync(new URL('../../src/engines/burrow.wasm', import.meta.url));

test('a crash mid-save keeps every earlier note and never half a new one', async () => {
  let kept = 0, lost = 0, torn = 0;
  for (let seed = 1; seed <= 120; seed++) {
    const g = await Guestbook.open(wasm, [{ name: 'a', note: 'one' }, { name: "O'Neil", note: "it's two" }]);
    const c = g.crash({ name: 'Zed', note: 'three' }, seed * 7919);
    assert.ok(c.report.intact);
    assert.equal(c.report.acked, false);
    const e = g.entries();
    assert.deepEqual(e.slice(0, 2).map((x) => x.note), ['one', "it's two"]);
    assert.equal(e.length, c.survived ? 3 : 2);
    if (c.survived) { kept++; assert.deepEqual(e[2], { id: 3, name: 'Zed', note: 'three' }); }
    else { lost++; if (c.report.recovered.tornBytes || c.report.recovered.discarded) torn++; }
  }
  console.log({ kept, lost, torn });
  assert.ok(kept > 5 && lost > 5, 'both outcomes should really happen');
});

test('an acknowledged note survives any number of power cuts', async () => {
  const g = await Guestbook.open(wasm);
  g.sign('Ada', 'saved');
  for (let s = 1; s < 30; s++) g.crash(null, s * 104729);
  assert.deepEqual(g.entries(), [{ id: 1, name: 'Ada', note: 'saved' }]);
});

test('guest text is cleaned and cannot break out of SQL', async () => {
  const g = await Guestbook.open(wasm);
  const evil = "'); DROP TABLE guestbook; --";
  g.sign(tidy(evil, 48), tidy('  a\n\tb  ', 48));
  assert.deepEqual(g.entries()[0], { id: 1, name: evil, note: 'a b' });
});

test('cut cables diverge, reconnected cables converge', () => {
  const e = new Editors('meet me at the rink');
  for (let i = 0; i < 3; i++) e.setCut(i, true);
  e.carets[0] = 0; e.type(0, 'please ');
  e.erase(1, 4); e.type(1, 'library');
  e.type(2, ' at 9');
  for (let i = 0; i < 40; i++) e.tick(100);
  assert.equal(e.converged(), false);
  assert.equal(new Set(IDS.map((_, i) => e.text(i))).size, 3);
  for (let i = 0; i < 3; i++) e.setCut(i, false);
  for (let i = 0; i < 80; i++) e.tick(100);
  assert.ok(e.converged());
  assert.equal(e.text(0), e.text(2));
  for (const w of ['please', 'library', 'at 9']) assert.ok(e.text(0).includes(w), e.text(0));
  console.log(e.text(0), '| naive:', IDS.map((_, i) => e.naiveText(i)));
});
