import './noted.css';
import { esc, type App, type StationImpl } from '../lab/app.ts';
import { LENGTH, LINES, clock, find, lineAt } from '../logic/lecture.ts';
import { sfx } from '../sound.ts';

export function notedStation(app: App): StationImpl {
  const root = document.querySelector<HTMLElement>('#lecture')!;
  let t = 0, playing = false, raf = 0, token = 0, query = '';

  root.innerHTML = `
    <div class="lens" role="region" aria-label="Lecture seen through smart glasses">
      <canvas role="img" aria-label="Chalkboard with a graph: A to B costs 2, B to C costs 3, A to C costs 8"></canvas>
      <div class="hud"><i></i>Sample lecture, not a real class</div>
      <aside><h2 tabindex="-1">What did they mean by “this edge”?</h2>
      <p>At MHacks, my team used smart glasses to record lectures. I built the React dashboard where students search them. Try <b>eight</b> or <b>ink</b>.</p>
      <input type="search" aria-label="Search the lecture" placeholder="Search what was said">
      <ol></ol></aside>
      <div class="bar"><button type="button" data-play>Play</button><input type="range" min="0" max="${LENGTH}" step="1" value="0" aria-label="Lecture time"><output></output><button type="button" class="off" data-off>Take them off</button></div>
    </div>`;
  const canvas = root.querySelector('canvas')!, g = canvas.getContext('2d')!;
  const list = root.querySelector('ol')!, range = root.querySelector<HTMLInputElement>('[type=range]')!, out = root.querySelector('output')!;
  const search = root.querySelector<HTMLInputElement>('[type=search]')!, playBtn = root.querySelector<HTMLButtonElement>('[data-play]')!;

  const paintList = () => {
    const hits = find(query), words = query.trim().split(/\s+/).filter(Boolean).map((w) => w.replaceAll("'", '’').replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
    const re = words.length ? new RegExp(`(${words.join('|')})`, 'gi') : null;
    const mark = (s: string) => (re ? s.split(re).map((p, i) => (i % 2 ? `<mark>${esc(p)}</mark>` : esc(p))).join('') : esc(s));
    list.innerHTML = hits.length ? hits.map((l) => `<li><button type="button" data-t="${l.t}"><time>${clock(l.t)}</time><span>${l.who === 'Student' ? '<b>Student:</b> ' : ''}${mark(l.text)}</span></button></li>`).join('') : '<li class="none">Nobody said that. Try “eight”.</li>';
  };
  const sync = (scroll = false) => {
    range.value = String(t);
    range.setAttribute('aria-valuetext', clock(t));
    out.textContent = `${clock(t)} / ${clock(LENGTH)}`;
    const cur = LINES[lineAt(t)].t;
    list.querySelectorAll<HTMLElement>('button').forEach((b) => {
      const on = +b.dataset.t! === cur;
      if (on && scroll && !b.hasAttribute('aria-current')) b.scrollIntoView({ block: 'nearest' });
      if (on) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current');
    });
    draw();
  };

  // --- chalk ---
  let seed = 1;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) - 0.5;
  function chalk(pts: [number, number][], k: number, color: string, width = 5) {
    if (k <= 0) return;
    const n = Math.max(1, Math.round((pts.length - 1) * Math.min(1, k)));
    for (let pass = 0; pass < 3; pass++) {
      g.strokeStyle = color; g.globalAlpha = 0.42; g.lineWidth = width * (0.6 + pass * 0.18); g.lineCap = 'round';
      g.beginPath();
      for (let i = 0; i <= n; i++) g.lineTo(pts[i][0] + rnd() * 1.7, pts[i][1] + rnd() * 1.7);
      g.stroke();
    }
    g.globalAlpha = 1;
  }
  const seg = (a: number[], b: number[], n = 26): [number, number][] => Array.from({ length: n + 1 }, (_, i) => [a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n + Math.sin((i / n) * Math.PI) * -3]);
  const ring = (x: number, y: number, r: number): [number, number][] => Array.from({ length: 41 }, (_, i) => [x + Math.cos((i / 38) * 6.283 - 1.4) * (r + i * 0.05), y + Math.sin((i / 38) * 6.283 - 1.4) * r]);
  const word = (s: string, x: number, y: number, size: number, color: string, k: number) => {
    if (k <= 0) return;
    g.globalAlpha = Math.min(1, k) * 0.93; g.fillStyle = color; g.font = `600 ${size}px "Shantell Sans Variable", cursive`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(s, x, y); g.globalAlpha = 1;
  };
  let board: HTMLCanvasElement | null = null;
  function draw() {
    const W = canvas.clientWidth, H = canvas.clientHeight;
    if (!W || !H) return;
    const dpr = Math.min(devicePixelRatio, 2);
    if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) { canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); board = null; }
    if (!board) {
      board = document.createElement('canvas'); board.width = canvas.width; board.height = canvas.height;
      const b = board.getContext('2d')!;
      b.fillStyle = '#2b3d35'; b.fillRect(0, 0, board.width, board.height);
      let s = 9; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
      for (let i = 0; i < 90; i++) { b.strokeStyle = `rgba(226,238,226,${0.012 + r() * 0.03})`; b.lineWidth = 10 + r() * 60; b.lineCap = 'round'; b.beginPath(); const x = r() * board.width, y = r() * board.height; b.moveTo(x, y); b.quadraticCurveTo(x + r() * 300 - 150, y - 60, x + r() * 500 - 250, y + r() * 160 - 80); b.stroke(); }
    }
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.drawImage(board, 0, 0);
    const S = Math.min(W / 760, H / 640) * dpr;
    g.setTransform(S, 0, 0, S, (canvas.width - 760 * S) / 2, (canvas.height - 600 * S) / 2 + 12 * S);
    seed = 42;
    const at = (from: number, dur = 5) => (t - from) / dur;
    const A = [140, 420], B = [390, 150], D = [640, 420];
    const white = '#f2efe2', yellow = '#ffd257', pink = '#ff9f8c';
    const trim = (p: number[], q: number[], r = 48) => { const d = Math.hypot(q[0] - p[0], q[1] - p[1]); return seg([p[0] + ((q[0] - p[0]) * r) / d, p[1] + ((q[1] - p[1]) * r) / d], [q[0] - ((q[0] - p[0]) * r) / d, q[1] - ((q[1] - p[1]) * r) / d]); };
    const quick = playing || t > 12 ? 1 : 0.35 + t / 12;
    [[A, 'A'], [B, 'B'], [D, 'C']].forEach(([p, n]) => { const q = p as number[]; chalk(ring(q[0], q[1], 44), quick * 1.5, white); word(n as string, q[0], q[1] + 2, 46, white, quick * 1.5); });
    const l1 = t >= 86, direct = t >= 18 && t < 50;
    chalk(trim(A, B), quick * 1.4, l1 || (t >= 50 && t < 86) ? yellow : white, l1 || t >= 50 ? 9 : 5);
    chalk(trim(B, D), quick * 1.4, l1 ? yellow : white, l1 ? 9 : 5);
    chalk(trim(A, D), quick * 1.4, direct ? pink : white, direct ? 10 : 5);
    if (l1 && t < 96) chalk(trim(B, D), at(86, 6), yellow, 12);
    word('2', 236, 258, 42, white, quick); word('3', 546, 258, 42, white, quick); word('8', 390, 462, 42, white, quick);
    if (direct) { chalk(seg([300, 560], [352, 486]), at(18, 3), pink); word('this edge', 270, 580, 36, pink, at(17.4, 1.2)); }
    word('0', 140, 346, 34, yellow, at(8, 3));
    word('2', 390, 78, 38, t >= 68 ? yellow : white, at(50, 3));
    if (t >= 68) chalk(ring(390, 76, 30), at(68, 4), yellow, 4);
    word('8', 690, 346, 38, white, at(34, 3));
    if (t >= 104) { chalk(seg([668, 362], [712, 328], 10), at(104, 2), pink, 6); word('5', 740, 340, 44, t >= 150 ? yellow : white, at(106, 2)); }
    if (t >= 122 && t < 150) word('–1 ?', 566, 210, 40, pink, at(122, 2));
    if (t >= 150) { chalk(ring(740, 338, 31), at(150, 4), yellow, 4); word('A → B → C  =  5', 390, 560, 44, yellow, at(153, 3)); }
    g.setTransform(1, 0, 0, 1, 0, 0);
  }

  // Play at 4x: nobody came here to sit through a lecture.
  let last = 0;
  const loop = (now: number) => {
    if (!playing) return;
    t = Math.min(LENGTH, t + Math.min(0.1, (now - last) / 1000) * 4);
    last = now;
    if (t >= LENGTH) setPlay(false);
    sync(true);
    raf = requestAnimationFrame(loop);
  };
  function setPlay(on: boolean) {
    playing = on;
    playBtn.textContent = on ? 'Pause' : 'Play';
    cancelAnimationFrame(raf);
    if (on) { if (t >= LENGTH) t = 0; last = performance.now(); raf = requestAnimationFrame(loop); }
  }
  playBtn.addEventListener('click', () => { setPlay(!playing); sfx.click(); });
  range.addEventListener('input', () => { setPlay(false); t = +range.value; sync(true); });
  list.addEventListener('click', (e) => { const b = (e.target as HTMLElement).closest<HTMLElement>('button'); if (b) { setPlay(false); t = +b.dataset.t! + 5; sfx.key(); sync(); } });
  search.addEventListener('input', () => { query = search.value; paintList(); sync(); });
  search.addEventListener('keydown', (e) => { if (e.key === 'Enter') list.querySelector<HTMLElement>('button')?.click(); });
  root.querySelector('[data-off]')!.addEventListener('click', () => app.go('home'));
  new ResizeObserver(() => { if (!root.hidden) draw(); }).observe(canvas);
  paintList();

  return {
    async enter() {
      const mine = ++token;
      document.querySelector<HTMLElement>('#card')!.hidden = true;
      app.say('Hold still. These need your whole head.', 'happy', 2);
      await app.sleep(1250);
      if (mine !== token || app.place() !== 'noted') return;
      root.hidden = false;
      document.body.classList.add('covered');
      if (t === 0) { t = 0; setPlay(!app.reduced); if (app.reduced) t = 23; }
      root.querySelector<HTMLElement>('h2')!.focus({ preventScroll: true });
      sync();
    },
    leave() { token++; setPlay(false); root.hidden = true; document.body.classList.remove('covered'); },
  };
}
