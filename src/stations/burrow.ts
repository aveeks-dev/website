import wasmUrl from '../engines/burrow.wasm?url';
import { esc, type App, type StationImpl } from '../lab/app.ts';
import type { Slot } from '../lab/server.ts';
import { Guestbook, LIMITS, tidy, type Crash, type Entry } from '../logic/guestbook.ts';
import { setHum, sfx } from '../sound.ts';

const KEY = 'bench-guestbook';
const SYNC_MS = 7000;
type Note = Omit<Entry, 'id'>;

export function burrowStation(app: App) {
  let book: Guestbook | null = null;
  let pending: Note | null = null;
  let stop: (() => void) | null = null;
  let busy = false, cuts = 0, crash: Crash | null = null;
  let draft: Note = { name: '', note: '' };

  const load = (): Note[] => { try { return JSON.parse(localStorage.getItem(KEY) ?? '[]').slice(-12).map((e: Note) => ({ name: tidy(String(e.name), LIMITS.name), note: tidy(String(e.note), LIMITS.note) })); } catch { return []; } };
  const store = () => { try { localStorage.setItem(KEY, JSON.stringify(book!.entries().slice(1).map(({ name, note }) => ({ name, note })))); } catch { /* private mode */ } };

  const ready = fetch(wasmUrl).then((r) => r.arrayBuffer()).then(async (b) => {
    book = await Guestbook.open(b, [{ name: 'the robot', note: 'please leave the plug alone' }, ...load()]);
    idle();
  });
  ready.catch((e) => { console.error(e); app.server.setScreen(['database failed to load']); });

  const slotsNow = (extra: Slot[] = []): Slot[] => {
    const n = Math.min(book!.frames(), 24 - extra.length);
    return [...Array<Slot>(n).fill('full'), ...extra];
  };
  function idle() {
    if (!book) return;
    const n = book.entries().length;
    app.server.setScreen([`${n} note${n === 1 ? '' : 's'} on disk`, `${book.frames()} pages in the log`, cuts ? `${cuts} power cut${cuts === 1 ? '' : 's'} survived` : 'no power cuts so far'], { big: 'GUESTBOOK' });
    app.server.setSlots(slotsNow());
    app.server.nudge = 0;
  }

  const links = `<div class="links"><a href="https://aveeks-dev.github.io/burrow/">Full SQL playground</a><a href="https://github.com/aveeks-dev/burrow">Source</a><a href="./engineering/burrow/">How it works</a></div>`;

  function form() {
    pending = null; stop?.(); stop = null;
    const el = app.card(`
      <h2 tabindex="-1">Sign the guestbook. Then pull the plug.</h2>
      <p>I wrote this database in Rust. It’s running in your browser right now, and it’s about to save your note to a simulated disk.</p>
      <form><label>Your name<input type="text" name="name" maxlength="${LIMITS.name}" autocomplete="off" required></label>
      <label>Your note<input type="text" name="note" maxlength="${LIMITS.note}" autocomplete="off" required></label>
      <div class="row"><button class="btn">Save my note</button></div></form>
      <small>Notes stay in this browser. I never see them.</small>${links}`, 'guestbook');
    const f = el.querySelector('form')!;
    const [name, note] = f.querySelectorAll('input');
    name.value = draft.name; note.value = draft.note;
    f.addEventListener('input', () => { draft = { name: name.value, note: note.value }; });
    f.addEventListener('submit', async (e) => {
      e.preventDefault();
      const entry = { name: tidy(name.value, LIMITS.name), note: tidy(note.value, LIMITS.note) };
      if (!entry.name) return name.focus();
      if (!entry.note) return note.focus();
      await ready;
      save(entry);
    });
    idle();
  }

  function save(entry: Note) {
    pending = entry;
    const el = app.card(`
      <h2 tabindex="-1">Saving. Now’s your chance.</h2>
      <p>I slowed the disk down so you can ruin this. Until it answers, nobody knows whether your note is safe.</p>
      <ol class="steps"><li class="done">Write the changed pages to the log</li><li class="now">Wait for the disk to confirm</li><li>Tell you it’s saved</li></ol>
      <div class="meter"><i></i></div>
      <div class="row"><button type="button" class="btn" data-yank>Pull the plug</button><button type="button" class="btn plain" data-wait>Let it finish</button></div>`, 'guestbook');
    el.querySelector('[data-yank]')!.addEventListener('click', yank);
    el.querySelector('[data-wait]')!.addEventListener('click', () => { at = SYNC_MS; });
    const bar = el.querySelector<HTMLElement>('.meter i')!;
    app.server.nudge = 1;
    app.server.setScreen(['log written', 'waiting for the disk...'], { big: 'SAVING' });
    app.server.setSlots(slotsNow(['writing', 'writing']));
    app.say('You wouldn’t. Not in the middle of a save.', 'worried', 6);
    let at = 0, last = performance.now(), raf = 0;
    const tick = (now: number) => {
      if (!document.hidden) at += Math.min(now - last, 100);
      last = now;
      bar.style.width = `${Math.min(100, (at / SYNC_MS) * 100)}%`;
      if (at < SYNC_MS) { raf = requestAnimationFrame(tick); return; }
      book!.sign(entry.name, entry.note);
      pending = null; stop = null;
      store(); idle(); sfx.good();
      saved();
    };
    raf = requestAnimationFrame(tick);
    stop = () => cancelAnimationFrame(raf);
  }

  const guests = (mark = -1) => `<ul class="guests">${book!.entries().slice(-4).map((e) => `<li${e.id === mark ? ' class="new"' : ''}><b>${esc(e.name)}</b> ${esc(e.note)}</li>`).join('')}</ul>`;

  function saved() {
    draft = { name: '', note: '' };
    const el = app.card(`
      <h2 tabindex="-1">Saved. Now it’s Burrow’s problem.</h2>
      <p>The disk confirmed, so your note has to survive anything you do next. Go on, test that.</p>
      ${guests(book!.entries().at(-1)!.id)}
      <div class="row"><button type="button" class="btn" data-yank>Pull the plug</button><button type="button" class="btn plain" data-again>Write another</button></div>${links}`, 'guestbook');
    el.querySelector('[data-yank]')!.addEventListener('click', yank);
    el.querySelector('[data-again]')!.addEventListener('click', form);
    app.say('Phew.', 'happy', 3);
  }

  async function yank() {
    if (busy || !book || !app.server.plugged) return;
    busy = true;
    stop?.(); stop = null;
    const seed = crypto.getRandomValues(new Uint32Array(1))[0];
    crash = book.crash(pending, seed);
    pending = null; cuts++;
    app.server.nudge = 0;
    app.server.setPlugged(false);
    sfx.yank(); setHum(false);
    document.body.classList.add('dark');
    await app.setMains(false);
    await app.sleep(500);
    app.stepBack(true);
    app.robotHome();
    await app.sleep(1300);
    app.say(crash.pending ? 'You did it. In the middle of a save.' : cuts > 1 ? 'Again? Really?' : 'That was the whole website, you know.', 'shock', 60);
    sfx.chirp(false);
    await app.sleep(900);
    const box = document.querySelector<HTMLElement>('#blackout')!;
    box.hidden = false;
    document.querySelector<HTMLElement>('#replug')!.focus({ preventScroll: true });
    busy = false;
  }

  async function replug() {
    if (busy || app.server.plugged || !crash || !book) return;
    busy = true;
    const c = crash, r = c.report.recovered;
    document.querySelector<HTMLElement>('#blackout')!.hidden = true;
    app.say('Okay. Moment of truth.', 'worried', 4);
    app.stepBack(false);
    app.robotTo('burrow');
    await app.sleep(700);
    app.server.setPlugged(true);
    if (app.place() !== 'burrow') app.go('burrow');
    await app.sleep(480);
    sfx.plug(); setHum(true);
    app.server.setSlots([]);
    app.server.setScreen([], { big: 'BURROW' });
    await app.setMains(true);
    const good = c.survived;
    const torn = r.discarded > 0 || r.tornBytes > 0;
    const lines = ['reading the log...'];
    const show = async (l: string, ms = 520) => { lines.push(l); app.server.setScreen(lines, { big: 'RECOVERY' }); sfx.relay(); await app.sleep(ms); };
    app.server.setScreen(lines, { big: 'RECOVERY' });
    await app.sleep(500);
    app.server.setSlots([...Array<Slot>(Math.min(20, r.frames)).fill('back'), ...Array<Slot>(Math.min(4, torn ? Math.max(1, r.discarded) : 0)).fill('torn')]);
    await show(`${r.frames} pages replayed`);
    await show(torn ? `${r.discarded ? `${r.discarded} page${r.discarded > 1 ? 's' : ''}` : `${r.tornBytes} bytes`} thrown away` : 'nothing half-written');
    await show(c.report.intact ? 'every table checks out' : 'integrity check failed', 650);
    document.body.classList.remove('dark');
    if (good) sfx.good(); else sfx.bad();
    result(c, torn);
    if (c.pending && good) store();
    crash = null; busy = false;
  }

  function result(c: Crash, torn: boolean) {
    const r = c.report.recovered;
    const [title, body, line, mood] = !c.pending
      ? ['Everything’s still here.', 'Nothing was being saved when the lights went out, so Burrow replayed its log and carried on. That’s the boring result, and boring is the goal.', 'Told you. Rock solid.', 'happy']
      : c.survived
        ? ['Your note made it.', 'The power died before the disk could confirm, but the whole write had already landed. Burrow found a complete commit in the log, checked it and brought it back.', 'It lived! Nobody promised that, by the way.', 'happy']
        : torn
          ? ['Your note didn’t make it. Good.', 'Only part of it reached the disk. The checksum didn’t match, so Burrow threw the scraps away. It never told you the note was saved, so it kept its word.', 'We lost it honestly. That counts.', 'ok']
          : ['Your note vanished. Good.', 'The power died before any of it reached the disk. Burrow never told you it was saved, so it kept its word. Every earlier note is still here.', 'Gone. But look, everything else is fine.', 'ok'];
    const lostIt = c.pending && !c.survived;
    if (!lostIt) draft = { name: '', note: '' };
    const el = app.card(`
      <h2 tabindex="-1">${title}</h2><p>${body}</p>
      ${guests(c.pending && c.survived ? book!.entries().at(-1)!.id : -1)}
      <dl class="facts"><dt>Log pages replayed</dt><dd>${r.frames}</dd><dt>Half-written pages thrown away</dt><dd>${r.discarded}</dd><dt>Stray bytes ignored</dt><dd>${r.tornBytes}</dd><dt>Table and index check</dt><dd>${c.report.intact ? 'passed' : 'failed'}</dd></dl>
      <div class="row"><button type="button" class="btn" data-again>${lostIt ? 'Try that again' : 'Do it again'}</button></div>
      <p class="fine">The simulated disk picks what survives, so you can get a different ending each time.</p>${links}`, 'guestbook');
    el.querySelector('[data-again]')!.addEventListener('click', form);
    app.server.setScreen([title.replace(/’/g, "'"), `${book!.entries().length} notes on disk`, `${cuts} power cut${cuts === 1 ? '' : 's'} survived`], { big: 'BACK UP' });
    app.server.setSlots(slotsNow());
    app.say(line, mood as 'ok', 6);
  }

  document.querySelector('#replug')!.addEventListener('click', replug);

  const station: StationImpl & { yank(): void; replug(): void } = {
    enter() { if (!busy && app.server.plugged) form(); },
    leave() { if (pending) { stop?.(); stop = null; pending = null; idle(); } },
    pick(id) {
      if (id !== 'plug') return false;
      if (app.server.plugged) yank(); else replug();
      return true;
    },
    yank, replug,
  };
  return station;
}
