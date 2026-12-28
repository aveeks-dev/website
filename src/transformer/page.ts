import meta from './weights.json';
import weightsUrl from './weights.bin?url';
import { LONGEST, SHORTEST, Transformer, line, type Edits, type Run } from './model.ts';

const $ = <T extends Element>(s: string) => document.querySelector<T>(s)!;
const NAMES = 'ABCDEFGHIJKLMNOPQRSTUVWX';
const T = meta.length;
const model = new Transformer(meta, await (await fetch(weightsUrl)).arrayBuffer());

const narrow = innerWidth < 700; // start where both ends of the string fit on screen
let period = 11, at = narrow ? 13 : 26, ids: number[] = [], run: Run;
const off = new Set<string>();
let blind: Edits['blind'] = null;
const edits = (): Edits => ({ off, blind });

const tiles = $<HTMLElement>('.tiles'), pos = $<HTMLInputElement>('[data-pos]');
tiles.innerHTML = Array.from({ length: T }, (_, t) => `<button type="button" tabindex="-1" data-t="${t}"></button>`).join('');
const tile = [...tiles.children] as HTMLButtonElement[];
for (const l of [0, 1]) $(`[data-layer="${l}"]`).innerHTML = [0, 1, 2, 3].map((h) => `<button type="button" class="on" data-head="${l}.${h}" aria-pressed="true" aria-label="Head ${h + 1} of layer ${l + 1}">${h + 1}</button>`).join('');

function shuffle() { ids = line(meta.vocab, T, period); think(); }
function think() { run = model.run(ids, edits()); draw(); }

/** Average attention of the heads that are still switched on. */
function look(layer: number, from: number): number[] {
  const live = run.patterns[layer].filter((_, h) => !off.has(`${layer}.${h}`));
  return Array.from({ length: from + 1 }, (_, u) => live.reduce((s, a) => s + a[from * T + u], 0) / (live.length || 1));
}
const cell = (t: number) => ((t + 0.5) * 1000) / T;
function string(from: number, to: number, w: number, up: boolean) {
  const a = cell(from), b = cell(to), h = up ? 190 : 96;
  const reach = Math.min(h * 1.24, 34 + Math.abs(a - b) * 0.62);
  const y = up ? h : 0, c = up ? h - reach : reach;
  return `<path d="M${a} ${y}C${a} ${c} ${b} ${c} ${b} ${y}" fill="none" stroke="${up ? '#c4311c' : '#1f4a78'}" stroke-width="${(1 + w * 9).toFixed(2)}" stroke-linecap="round" opacity="${Math.min(1, 0.25 + w * 1.6).toFixed(2)}"/>`;
}
function draw() {
  const seen = at >= period, want = at - period + 1, g = model.guess(run, at);
  const far = look(1, at), top = $('[data-top]'), low = $('[data-low]');
  for (const [s, h] of [[top, 190], [low, 96]] as const) { s.setAttribute('viewBox', `0 0 1000 ${h}`); s.setAttribute('preserveAspectRatio', 'none'); }
  top.innerHTML = far.map((w, u) => (w > 0.03 && u !== at ? string(at, u, w, true) : '')).join('');
  // Below: what the spot it landed on had already peeked at.
  const landed = far.indexOf(Math.max(...far));
  low.innerHTML = look(0, landed).map((w, u) => (w > 0.06 && u !== landed ? string(landed, u, w, false) : '')).join('');
  tile.forEach((b, t) => {
    b.textContent = NAMES[ids[t]];
    b.setAttribute('aria-label', `Letter ${t + 1}, ${NAMES[ids[t]]}`);
    b.setAttribute('aria-pressed', String(t === at));
    b.classList.toggle('first', t < period);
    b.classList.toggle('copy', t === landed && t !== at);
    b.classList.toggle('wrong', t > period && model.guess(run, t - 1).token !== ids[t]);
  });
  const now = `<b>${NAMES[ids[at]]}</b>`, said = `<b class="hit">${NAMES[g.token]}</b>`, sure = `${Math.round(g.p * 100)}% sure`;
  const next = ids[want];
  $('[data-answer]').innerHTML = !seen
    ? `At ${now} nothing has repeated yet, so any guess is luck. It says ${said}, ${sure}.`
    : g.token === next ? `After ${now} it says ${said}, ${sure}. Right.` : `After ${now} it says ${said}, ${sure}. Wrong: it was <b>${NAMES[next]}</b>.`;
  pos.value = String(at);
  pos.setAttribute('aria-valuetext', `Letter ${at + 1}, ${NAMES[ids[at]]}`);
}

// The same 100 lines every time, so a changed score means a changed model.
const exam = Array.from({ length: 100 }, () => { const p = SHORTEST + Math.floor(Math.random() * (LONGEST - SHORTEST + 1)); return { period: p, ids: line(meta.vocab, T + 1, p) }; });
let ticket = 0;
async function grade() {
  const mine = ++ticket;
  let sum = 0;
  $('[data-score]').textContent = '…';
  for (let i = 0; i < exam.length; i += 10) {
    await new Promise((r) => setTimeout(r));
    if (mine !== ticket) return;
    sum += model.score(exam.slice(i, i + 10), edits()) / 10;
  }
  $('[data-score]').textContent = `${sum > 0.99 ? Math.floor(sum * 1000 + 1e-6) / 10 : Math.round(sum * 100)}%` // never round up to a perfect score
}
function changed() {
  document.querySelectorAll<HTMLElement>('[data-head]').forEach((b) => { const cut = off.has(b.dataset.head!); b.className = cut ? 'cut' : 'on'; b.setAttribute('aria-pressed', String(!cut)); });
  document.querySelectorAll<HTMLElement>('[data-v]').forEach((b) => { const on = blind === b.dataset.v; b.className = on ? 'cut' : ''; b.setAttribute('aria-pressed', String(on)); });
  $<HTMLButtonElement>('[data-fix]').disabled = !off.size && !blind;
  think(); grade();
}

tiles.addEventListener('click', (e) => { const b = (e.target as Element).closest<HTMLElement>('button'); if (b) { at = Math.max(1, +b.dataset.t!); draw(); } });
pos.addEventListener('input', () => { at = +pos.value; draw(); tile[at].scrollIntoView({ block: 'nearest', inline: 'center' }); });
$<HTMLInputElement>('[data-period]').addEventListener('input', (e) => { period = +(e.target as HTMLInputElement).value; $('[data-len]').textContent = String(period); shuffle(); });
$('[data-shuffle]').addEventListener('click', shuffle);
document.querySelector('.break')!.addEventListener('click', (e) => {
  const b = (e.target as Element).closest<HTMLElement>('button');
  if (!b) return;
  const h = b.dataset.head, v = b.dataset.v as 'early' | 'late' | undefined;
  if (h) { if (!off.delete(h)) off.add(h); } else if (v) blind = blind === v ? null : v; else { off.clear(); blind = null; }
  changed();
});
shuffle(); grade();
