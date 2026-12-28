import { esc, type App, type StationImpl } from '../lab/app.ts';
import { Editors, IDS, PAIRS } from '../logic/editors.ts';
import { sfx } from '../sound.ts';

const NAMES = ['left', 'middle', 'right'];
const COLORS = [0xffb84d, 0x8fd8ff, 0xff9a8a];
const START = 'meet me at the rink';
const MAX = 72;

export function tandemStation(app: App): StationImpl {
  const ed = new Editors(START, 5);
  let active = 1, dirty = true, typed = false, everCut = false, playing = 0;
  let wasConverged = true, blink = 0;

  // One hidden field catches typing, so phones get a keyboard and screen readers get a label.
  const field = document.createElement('input');
  field.className = 'ghost';
  field.hidden = true; // only reachable while the visitor is at the terminals
  field.autocapitalize = 'off';
  field.autocomplete = 'off';
  field.spellcheck = false;
  field.setAttribute('aria-label', 'Type on the middle screen');
  document.querySelector('main')!.append(field);
  field.value = '  ';

  const type = (i: number, s: string) => {
    const room = MAX - ed.text(i).length;
    if (room <= 0) return app.say('That’s all the glass I’ve got.', 'worried', 3);
    ed.type(i, s.slice(0, room));
    sfx.key(); dirty = true;
  };
  field.addEventListener('beforeinput', (e) => {
    if (app.place() !== 'tandem' || playing) return e.preventDefault();
    if (e.isComposing) return;
    e.preventDefault();
    if (e.inputType.startsWith('delete')) { ed.erase(active, e.inputType.includes('Word') ? 5 : 1); sfx.key(); dirty = true; }
    else if (e.data) type(active, e.data.replace(/[^\x20-\x7e]/g, ''));
    typed = true;
  });
  field.addEventListener('compositionend', (e) => { if (e.data) type(active, e.data.replace(/[^\x20-\x7e]/g, '')); field.value = '  '; });
  field.addEventListener('keydown', (e) => {
    const len = ed.text(active).length, c = ed.carets;
    if (e.key === 'ArrowLeft') c[active] = Math.max(0, c[active] - 1);
    else if (e.key === 'ArrowRight') c[active] = Math.min(len, c[active] + 1);
    else if (e.key === 'Home' || e.key === 'ArrowUp') c[active] = 0;
    else if (e.key === 'End' || e.key === 'ArrowDown') c[active] = len;
    else return;
    e.preventDefault(); dirty = true;
  });

  function select(i: number) {
    active = i;
    field.setAttribute('aria-label', `Type on the ${NAMES[i]} screen`);
    field.focus({ preventScroll: true });
    dirty = true;
    refresh();
  }
  function toggle(i: number, quiet = false) {
    ed.setCut(i, !ed.cut[i]);
    app.crts.setCut(i, ed.cut[i]);
    sfx.relay();
    everCut ||= ed.cut[i];
    dirty = true;
    if (!quiet && ed.cut.every(Boolean)) app.say('Nobody can hear anybody now. Type on two of them.', 'worried', 7);
    refresh();
  }

  let card: HTMLElement | null = null;
  const pick = (i: number) => `<button type="button" data-term="${i}" aria-pressed="${i === active}">${NAMES[i][0].toUpperCase() + NAMES[i].slice(1)}</button>`;
  const cable = (i: number) => `<button type="button" data-link="${i}" aria-pressed="${ed.cut[i]}">${NAMES[PAIRS[i][0]]}–${NAMES[PAIRS[i][1]]}</button>`;
  function show() {
    card = app.card(`
      <h2 tabindex="-1">Three people. One sentence. No Wi-Fi.</h2>
      <p>Click a screen and type. Then unplug a cable and make two of them disagree.</p>
      <p style="margin-bottom:5px"><b>Type on</b></p><div class="segs" data-terms></div>
      <p style="margin-bottom:5px"><b>Unplug</b></p><div class="segs" data-cables></div>
      <div class="row"><button type="button" class="btn" data-play>Make a mess for me</button><button type="button" class="btn plain" data-fix>Reconnect</button></div>
      <div data-out aria-live="polite"></div>
      <small>Each color is the person who typed it. Dots on the cables are real messages.</small>
      <div class="links"><a href="https://tandem-seven-gilt.vercel.app">Full simulator</a><a href="https://github.com/aveeks-dev/tandem">Source</a><a href="./engineering/tandem/">How it works</a></div>`, 'patchbay');
    card.addEventListener('click', onClick);
    refresh();
  }
  function onClick(e: MouseEvent) {
    const b = (e.target as HTMLElement).closest('button');
    if (!b) return;
    if (b.dataset.term) select(+b.dataset.term);
    else if (b.dataset.link) { if (!playing) toggle(+b.dataset.link); }
    else if ('play' in b.dataset) play();
    else if ('fix' in b.dataset) reconnect();
  }
  function reconnect() {
    ed.cut.forEach((c, i) => c && toggle(i, true));
    if (matchMedia('(pointer: fine)').matches) field.focus({ preventScroll: true });
  }
  function refresh() {
    if (!card || app.place() !== 'tandem') return;
    const t = card.querySelector('[data-terms]'), c = card.querySelector('[data-cables]');
    if (!t || !c) return;
    // keep focus on whichever button was used
    const f = document.activeElement as HTMLElement | null;
    const key = f?.dataset.term ? `[data-term="${f.dataset.term}"]` : f?.dataset.link ? `[data-link="${f.dataset.link}"]` : '';
    t.innerHTML = [0, 1, 2].map(pick).join('');
    c.innerHTML = [0, 1, 2].map(cable).join('');
    if (key) card.querySelector<HTMLElement>(key)?.focus({ preventScroll: true });
    card.querySelector<HTMLButtonElement>('[data-fix]')!.disabled = !ed.cut.some(Boolean) || !!playing;
    card.querySelector<HTMLButtonElement>('[data-play]')!.disabled = !!playing;
    const out = card.querySelector('[data-out]')!;
    let html = '';
    if (ed.cut.some(Boolean) && !ed.converged()) html = `<p>The screens disagree now. Each one keeps its own edits until it can hear the others.</p>`;
    else if (everCut && ed.converged() && !ed.cut.some(Boolean)) {
      html = `<div class="compare"><p><b>All three screens, using Tandem</b>${esc(ed.text(0)) || '(empty)'}</p>`;
      html += ed.naiveAgrees() && ed.naiveText(0) === ed.text(0) ? '' : `<p class="bad"><b>Same edits, if I only tracked positions</b>${[0, 1, 2].map((i) => esc(ed.naiveText(i)) || '(empty)').join('<br>')}</p>`;
      html += `</div><p>${ed.naiveAgrees() ? 'Nobody’s edit was lost.' : 'Tandem gives every letter its own ID, so nobody’s edit gets lost or lands inside someone else’s word.'}</p>`;
    }
    if (out.innerHTML !== html) { out.innerHTML = html; if (html.includes('compare')) out.scrollIntoView({ block: 'nearest', behavior: app.reduced ? 'auto' : 'smooth' }); }
  }

  async function play() {
    const run = ++playing;
    const alive = () => playing === run && app.place() === 'tandem';
    ed.reset(); [0, 1, 2].forEach((i) => app.crts.setCut(i, false));
    everCut = false; dirty = true; refresh();
    await app.sleep(500);
    for (const i of [2, 0, 1]) { if (!alive()) return; toggle(i, true); await app.sleep(260); }
    app.say('Everyone’s offline. Go wild.', 'happy', 5);
    const keys = async (i: number, s: string) => { active = i; refresh(); for (const ch of s) { if (!alive()) return; type(i, ch); await app.sleep(62); } };
    const rub = async (i: number, n: number) => { active = i; refresh(); for (let k = 0; k < n; k++) { if (!alive()) return; ed.erase(i); sfx.key(); dirty = true; await app.sleep(80); } };
    await app.sleep(300);
    ed.carets[0] = 0; await keys(0, 'please ');
    await rub(1, 4); await keys(1, 'library');
    await keys(2, ' at 9');
    if (!alive()) return;
    app.say('Three versions. Now plug them back in.', 'worried', 5);
    await app.sleep(1900);
    for (const i of [0, 1, 2]) { if (!alive()) return; toggle(i, true); await app.sleep(420); }
    if (playing === run) playing = 0;
    refresh();
  }

  return {
    enter() {
      field.hidden = false;
      show();
      if (!typed) app.say('Same document on all three. Watch the cables when you type.', 'ok', 6);
      if (matchMedia('(pointer: fine)').matches) select(active);
      dirty = true;
    },
    leave() { playing = 0; field.blur(); field.hidden = true; dirty = true; },
    pick(id) {
      if (playing) return true;
      if (id.startsWith('term')) select(+id[4]);
      else if (id.startsWith('link')) toggle(+id[4]);
      return true;
    },
    update(t, dt) {
      const here = app.place() === 'tandem';
      const moved = ed.tick(dt * 1000);
      if (moved.length) dirty = true;
      const conv = ed.converged();
      if (conv !== wasConverged) {
        wasConverged = conv;
        if (conv && everCut && here && !ed.cut.some(Boolean)) { app.say('Same sentence, everywhere. Nobody lost a word.', 'happy', 6); sfx.good(); }
        refresh(); dirty = true;
      }
      const b = Math.floor(t * 2) % 2;
      if (b !== blink) { blink = b; if (here) dirty = true; }
      app.crts.packets(ed.packets().filter((p) => !ed.cut[p.link]).map((p) => ({ link: p.link, t: p.t, dir: p.dir, color: p.sync ? 0x7a7088 : COLORS[p.from] })));
      if (!dirty) return;
      dirty = false;
      IDS.forEach((_, i) => {
        const alone = PAIRS.every(([a, c], k) => (a !== i && c !== i) || ed.cut[k]);
        app.crts.draw(i, ed.text(i), { title: NAMES[i].toUpperCase(), authors: ed.authors(i), caret: blink || app.reduced ? ed.carets[i] : null, active: here && i === active, status: alone ? 'offline' : conv ? 'in sync' : 'syncing' });
      });
    },
  };
}
