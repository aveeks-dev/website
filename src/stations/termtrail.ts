import type { App, StationImpl } from '../lab/app.ts';
import { COURSES, TERM, rows, search, type Search } from '../logic/timetable.ts';

export function termtrailStation(app: App): StationImpl {
  let picked = ['econ-101', 'eecs-281', 'math-215', 'eecs-370'];
  let late = false, fridays = false, index = 0, found: Search | null = null, card: HTMLElement | null = null;
  const fmt = (n: number) => n.toLocaleString('en-US');

  // The search takes a few hundred ms, so it runs off the main thread and the room keeps moving.
  let ticket = 0, worker: Worker | null = null;
  const settle = (f: Search) => { found = f; index = 0; show(); };
  function run() {
    const id = ++ticket, opts = { late, fridays };
    const here = () => { worker = null; settle(search(picked, opts)); };
    try {
      worker ??= new Worker(new URL('../logic/timetable.worker.ts', import.meta.url), { type: 'module' });
      worker.onmessage = (e: MessageEvent<{ id: number; found: Search }>) => { if (e.data.id === ticket) settle(e.data.found); };
      worker.onerror = here;
      worker.postMessage({ id, picked, opts });
    } catch { here(); }
  }
  function show() {
    const r = found!.result;
    const n = r.schedules.length;
    const head = n ? `${fmt(r.explored)} WAYS`.padEnd(15) + `OPTION ${index + 1}/${n}`.padStart(15) : 'CANCELLED'.padEnd(30);
    app.board.set([head, ...(n ? rows(r.schedules[index]) : ['', 'NOTHING FITS. DROP A CLASS', 'OR WAKE UP EARLIER.'])]);
    if (!card || app.place() !== 'termtrail') return;
    card.querySelector('[data-count]')!.innerHTML = n
      ? `<b>${fmt(r.explored)}</b> schedules work. Your browser checked them in ${Math.max(1, Math.round(found!.ms))} ms.`
      : 'No schedule fits all of that.';
    card.querySelector<HTMLButtonElement>('[data-next]')!.disabled = n < 2;
  }
  return {
    enter() {
      card = app.card(`
        <h2 tabindex="-1">Every schedule that actually works.</h2>
        <p>Termtrail plans a Michigan degree. This board runs its schedule search on eight courses from ${TERM}.</p>
        <p style="margin-bottom:5px"><b>Pick up to five</b></p>
        <div class="segs" data-courses>${COURSES.map((c) => `<button type="button" data-id="${c.id}" aria-pressed="${picked.includes(c.id)}" title="${c.title}">${c.code}</button>`).join('')}</div>
        <div class="segs"><button type="button" data-late aria-pressed="${late}">Nothing before 10</button><button type="button" data-fri aria-pressed="${fridays}">No Fridays</button></div>
        <p data-count aria-live="polite">Checking every combination…</p>
        <div class="row"><button type="button" class="btn" data-next disabled>Next departure</button></div>
        <small>It also skips back-to-back classes on campuses too far apart to walk between. The board shows one class time per course.</small>
        <div class="links"><a href="https://backpacker-ec1u.vercel.app">Plan a real term</a><a href="https://github.com/aveeks-dev/backpacker">Source</a></div><i class="stub" aria-hidden="true"></i>`, 'ticket');
      card.addEventListener('click', (e) => {
        const b = (e.target as HTMLElement).closest<HTMLElement>('button');
        if (!b) return;
        if (b.dataset.id) {
          const on = picked.includes(b.dataset.id);
          if (!on && picked.length >= 5) return app.say('Five is plenty. Sleep is a class too.', 'worried', 4);
          if (on && picked.length === 1) return;
          picked = on ? picked.filter((x) => x !== b.dataset.id) : [...picked, b.dataset.id];
          b.setAttribute('aria-pressed', String(!on));
          run();
        } else if ('late' in b.dataset) { late = !late; b.setAttribute('aria-pressed', String(late)); run(); }
        else if ('fri' in b.dataset) { fridays = !fridays; b.setAttribute('aria-pressed', String(fridays)); run(); }
        else if ('next' in b.dataset && found?.result.schedules.length) { index = (index + 1) % found!.result.schedules.length; show(); }
      });
      run();
    },
    leave() { card = null; },
  };
}
