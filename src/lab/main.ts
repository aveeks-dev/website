import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { SMAAPass } from 'three/examples/jsm/postprocessing/SMAAPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { N8AOPass } from 'n8ao';
import { isStation, type Place, type Station } from '../routes.ts';
import { setHum, setSound, sfx, soundOn } from '../sound.ts';
import type { App, Pick, StationImpl } from './app.ts';
import { buildBoard } from './board.ts';
import { buildCrts } from './crts.ts';
import { buildGlasses } from './glasses.ts';
import { bake, clamp, damp, ease } from './kit.ts';
import { buildRink } from './rink.ts';
import { buildRobot } from './robot.ts';
import { buildRoom } from './room.ts';
import { buildServer } from './server.ts';
import { burrowStation } from '../stations/burrow.ts';
import { tandemStation } from '../stations/tandem.ts';
import { notedStation } from '../stations/noted.ts';
import { termtrailStation } from '../stations/termtrail.ts';
import { rinkStation } from '../stations/rink.ts';

const $ = <T extends HTMLElement>(s: string) => document.querySelector<T>(s)!;
type View = { p: THREE.Vector3; t: THREE.Vector3; fov: number };
const view = (p: number[], t: number[], fov: number): View => ({ p: new THREE.Vector3(...p), t: new THREE.Vector3(...t), fov });

const WIDE: Record<Place, View> = {
  home: view([0.9, 4.9, 17.0], [0.9, 3.3, -1], 34),
  burrow: view([-1.3, 3.5, 6.6], [-3.75, 1.95, -1.9], 36),
  tandem: view([1.0, 4.9, 8.0], [1.0, 0.86, -1.3], 38),
  noted: view([1.5, 1.7, 4.2], [0.9, 0.7, 1.7], 34),
  termtrail: view([2.35, 5.0, 5.4], [2.35, 5.45, -3.7], 40),
  rink: view([7.2, 5.2, 4.3], [7.5, 0.3, -0.65], 36),
};
// The site loads unplugged; this is the view until someone fixes that.
const OPENING = { wide: view([0.1, 2.9, 10.4], [0.1, 1.85, -1], 36), tall: view([-1.5, 3.2, 12.5], [-1.5, 2.3, -1], 44) };
const TALL: Record<Place, View> = {
  home: view([-0.9, 5.4, 17.5], [-0.9, 3.9, -1], 43),
  burrow: view([-3.1, 4.4, 11.8], [-3.85, 2.15, -1.9], 44),
  tandem: view([1.0, 6.4, 12.4], [1.0, 1.35, -1.3], 50),
  noted: view([1.5, 1.9, 4.8], [0.9, 0.7, 1.7], 40),
  termtrail: view([2.35, 5.0, 12.6], [2.35, 5.45, -3.7], 50),
  rink: view([7.4, 8.6, 6.0], [7.55, 0.3, -0.6], 46),
};

export async function openLab() {
  await Promise.all(['700 40px "Bricolage Grotesque Variable"', '700 40px "Martian Mono Variable"', '600 40px "Shantell Sans Variable"'].map((f) => document.fonts.load(f)));
  const canvas = $<HTMLCanvasElement>('#room');
  const reducedQuery = matchMedia('(prefers-reduced-motion: reduce)');
  const coarse = matchMedia('(pointer: coarse)').matches;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  // asking for link errors forces the page to wait on the GPU; only worth it while developing
  renderer.debug.checkShaderErrors = import.meta.env.DEV;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x1d1830);
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.05).texture;
  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 80);

  const room = buildRoom(scene);
  const server = buildServer(scene), crts = buildCrts(scene), board = buildBoard(scene);
  const glasses = buildGlasses(scene), rink = buildRink(scene), robot = buildRobot(scene);

  bake(scene);

  // pipeline
  const composer = new EffectComposer(renderer);
  const ao = new N8AOPass(scene, camera, 100, 100);
  Object.assign(ao.configuration, { aoRadius: 0.9, distanceFalloff: 0.6, intensity: 3.2, halfRes: true, aoSamples: 12, denoiseSamples: 6, gammaCorrection: false });
  ao.configuration.color = new THREE.Color(0x120a1e);
  composer.addPass(ao);
  const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.22, 0.5, 1.0);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
  composer.addPass(new SMAAPass());

  let place: Place = 'home', w = 1, h = 1, quality = coarse ? 1 : 0;
  const ratios = [Math.min(devicePixelRatio, 1.75), Math.min(devicePixelRatio, 1.35), 1, 0.8];
  const tall = () => w / h < 0.85;
  const views = () => (tall() ? TALL : WIDE);
  const resize = () => {
    w = innerWidth; h = innerHeight;
    renderer.setPixelRatio(ratios[quality]);
    renderer.setSize(w, h, false);
    composer.setPixelRatio(ratios[quality]);
    composer.setSize(w, h);
    ao.enabled = true;
    ao.configuration.aoSamples = quality ? 8 : 12;
    ao.configuration.intensity = quality > 2 ? 0 : 3.2;
  };
  addEventListener('resize', resize);
  resize();

  // camera
  const seen = () => { try { return !!sessionStorage.getItem('bench-awake'); } catch { return false; } };
  let opening = !reducedQuery.matches && !isStation(location.hash.slice(1)) && !seen();
  const openView = () => (tall() ? OPENING.tall : OPENING.wide);
  const first0 = opening ? openView() : views().home;
  const pos = first0.p.clone(), tgt = first0.t.clone();
  let fov = first0.fov;
  const from = { p: pos.clone(), t: tgt.clone(), fov, x: 0, y: 0 };
  let travel = 1, shiftX = 0, shiftY = 0, back = false;
  const depart = () => { from.p.copy(pos); from.t.copy(tgt); from.fov = fov; from.x = shiftX; from.y = shiftY; travel = reducedQuery.matches ? 1 : 0; };
  const mouse = new THREE.Vector2(), par = new THREE.Vector2();
  const shiftFor = (p: Place) => {
    if (p === 'home' || p === 'noted') return [0, 0];
    return tall() || w <= 820 ? [0, h * 0.24] : [Math.min(390, w * 0.38) / 2 + 20, 0];
  };

  // power
  let mains = opening ? 0 : 1, mainsAnim: { t: number; keys: [number, number][]; done: () => void } | null = null;
  const setMains = (on: boolean) => new Promise<void>((done) => {
    mainsAnim = { t: 0, done, keys: reducedQuery.matches ? [[0, on ? 0 : 1], [0.35, on ? 1 : 0]] : on ? [[0, 0], [0.1, 0.35], [0.17, 0.02], [0.4, 0.05], [0.46, 0.75], [0.54, 0.12], [0.75, 0.2], [0.85, 1], [1.0, 0.86], [1.15, 1]] : [[0, 1], [0.04, 0.3], [0.09, 0.8], [0.13, 0]] };
  });

  // speech
  const bubble = $('#bubble');
  let bubbleUntil = 0;
  const cardEl = $('#card');
  const app: App = {
    server, crts, board, glasses, rink, robot, camera,
    get reduced() { return reducedQuery.matches; },
    place: () => place, go, setMains,
    robotHome: () => robot.drive(...spotFor('home')),
    robotTo: (p) => robot.drive(...spotFor(p)),
    stepBack(on) { if (back !== on) { back = on; depart(); } }, mains: () => mains,
    say(text, mood = 'ok', seconds = 5) {
      bubble.textContent = text;
      bubble.hidden = false;
      bubbleUntil = performance.now() + seconds * 1000;
      robot.mood = mood;
      robot.talk(Math.min(2.2, text.length * 0.045));
      robot.hop();
    },
    card(html, kind) {
      cardEl.dataset.kind = kind;
      cardEl.innerHTML = `<button type="button" class="close" aria-label="Back to the bench">✕</button>${html}`;
      cardEl.hidden = false;
      cardEl.scrollTop = 0;
      cardEl.style.animation = 'none'; void cardEl.offsetWidth; cardEl.style.animation = '';
      cardEl.querySelector('.close')!.addEventListener('click', () => go('home'));
      cardEl.querySelector<HTMLElement>('h2')?.focus({ preventScroll: true });
      return cardEl;
    },
    sleep: (ms) => new Promise((r) => setTimeout(r, reducedQuery.matches ? Math.min(ms, 260) : ms)),
  };

  const burrow = burrowStation(app);
  const rinkS = rinkStation(app), rinkScore = () => rinkS.score();
  const stations: Record<Station, StationImpl> = { burrow, tandem: tandemStation(app), noted: notedStation(app), termtrail: termtrailStation(app), rink: rinkS };

  // At rest, the departure board reports on everything else on the bench.
  const homeBoard = () => board.set([
    'EXHIBIT   KIND     STATUS',
    `BURROW    DATABASE ${server.plugged ? 'PLUGGED IN' : 'IN THE DARK'}`,
    `TANDEM    EDITOR   ${crts.links.some((l) => l.cut) ? 'UNPLUGGED' : 'IN SYNC'}`,
    'NOTED     GLASSES  WATCHING',
    'TERMTRAIL PLANNER  ON TIME',
    `RINK      HOCKEY   ${rinkScore()}`,
  ]);
  const HOME_LINES = ['Welcome. Touch everything except the plug.', 'He says that one’s “for science.”', 'I run on batteries. You’ll see why.', 'The board on the wall is real class data.', 'You can type on those screens, you know.', 'One of those books is about a very small brain.'];
  const ROBOT_SPOTS: Record<Place, [number, number]> = { home: [4.75, 1.5], burrow: [-1.65, 0.25], tandem: [-2.6, 1.35], noted: [4.75, 1.5], termtrail: [4.75, 1.5], rink: [5.0, 0.7] };
  const spotFor = (p: Place): [number, number] => (tall() && p !== 'rink' && p !== 'burrow' ? [-1.9, 2.75] : ROBOT_SPOTS[p]);
  let homeLine = 0, idleAt = 0;

  // Opening: the room is dark because the plug is out. Whoever visits puts it back, or the robot does.
  let openTimer = 0;
  function startOpening() {
    document.body.classList.add('opening');
    server.setPlugged(false);
    setHum(false);
    robot.lantern = 9;
    robot.group.position.set(...(tall() ? [-1.5, 0, 2.2] : [3.25, 0, 1.5]) as [number, number, number]);
    setTimeout(() => { if (opening) app.say('Psst. Somebody unplugged the website.', 'worried', 20); }, 1100);
    setTimeout(() => { if (opening) $('#wake').hidden = false; }, 1900);
    openTimer = window.setTimeout(() => { if (opening) { app.say('Fine. I’ll get it.', 'ok', 3); setTimeout(plugIn, 1200); } }, 14000);
  }
  async function plugIn() {
    if (!opening) return;
    opening = false;
    clearTimeout(openTimer);
    try { sessionStorage.setItem('bench-awake', '1'); } catch { /* private mode */ }
    $('#wake').hidden = true;
    bubble.hidden = true;
    canvas.style.cursor = '';
    server.setPlugged(true);
    await app.sleep(480);
    sfx.plug(); setHum(true);
    await setMains(true);
    robot.lantern = 20;
    homeBoard();
    depart();
    robot.drive(...spotFor('home'));
    document.body.classList.remove('opening');
    app.say('And we’re live. Everything here works, so go break it.', 'happy', 6);
  }
  $('#plug-in').addEventListener('click', plugIn);

  function go(p: Place, push = true) {
    if (opening && p !== 'home') { opening = false; clearTimeout(openTimer); $('#wake').hidden = true; server.setPlugged(true); mains = 1; setHum(true); robot.lantern = 20; document.body.classList.remove('opening'); }
    if (p === place || document.body.classList.contains('dark') && p !== 'burrow') return;
    const old = place;
    if (old !== 'home') stations[old].leave();
    place = p;
    document.body.dataset.at = p;
    depart();
    document.querySelectorAll('#bench button').forEach((b) => b.toggleAttribute('aria-current', (b as HTMLElement).dataset.go === p));
    document.querySelector('#bench [aria-current]')?.setAttribute('aria-current', 'true');
    robot.drive(...spotFor(p));
    if (push) history.pushState(null, '', p === 'home' ? location.pathname + location.search : `#${p}`);
    bubble.hidden = true;
    if (p === 'home') {
      cardEl.hidden = true;
      homeBoard();
      robot.mood = 'ok';
      idleAt = performance.now() + 4000;
      document.querySelector<HTMLElement>(`#bench [data-go=${old}]`)?.focus({ preventScroll: true });
    } else if (!document.body.classList.contains('dark')) stations[p].enter();
    sfx.click();
  }
  addEventListener('popstate', () => { const s = location.hash.slice(1); go(isStation(s) ? s : 'home', false); });
  document.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-go]');
    if (b) go(b.dataset.go as Place);
  });
  $('#home-link').addEventListener('click', (e) => { e.preventDefault(); go('home'); });
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && place !== 'home') go('home'); });
  $('#sound').addEventListener('click', async () => {
    await setSound(!soundOn());
    $('#sound').textContent = soundOn() ? 'Sound on' : 'Sound off';
    $('#sound').setAttribute('aria-pressed', String(soundOn()));
    sfx.chirp();
  });

  // picking
  const picks: Pick[] = [
    { id: 'plug', object: server.plugHit, tip: 'Pull the plug', at: ['home', 'burrow'] },
    { id: 'burrow', object: server.hit, tip: 'Burrow', at: ['home'] },
    ...crts.terms.map((t, i) => ({ id: `term${i}`, object: t.hit, tip: 'Tandem', at: ['home', 'tandem'] as Place[] })),
    ...crts.links.map((l, i) => ({ id: `link${i}`, object: l.hit, tip: 'Cable', at: ['tandem'] as Place[] })),
    { id: 'noted', object: glasses.hit, tip: 'Put these on', at: ['home'] },
    { id: 'termtrail', object: board.hit, tip: 'Termtrail', at: ['home'] },
    { id: 'rink', object: rink.hit, tip: 'Take a shot', at: ['home'] },
    { id: 'robot', object: robot.hit, tip: 'Hello', at: ['home'] },
    { id: 'books', object: room.booksHit, tip: 'A tiny transformer', at: ['home'] },
    { id: 'lamp', object: room.lampHit, tip: 'Lamp', at: ['home', 'burrow'] },
  ];
  const ray = new THREE.Raycaster();
  const aim = (e: PointerEvent) => { mouse.set((e.clientX / w) * 2 - 1, 1 - (e.clientY / h) * 2); ray.setFromCamera(mouse, camera); };
  const find = () => {
    const live = picks.filter((p) => (opening ? p.id === 'plug' : p.at!.includes(place)));
    // cables win over whatever is behind them
    const hits = ray.intersectObjects(live.map((p) => p.object), false);
    const all = hits.map((x) => live.find((p) => p.object === x.object)!);
    return all.find((p) => p.id.startsWith('link') || p.id === 'plug') ?? all[0] ?? null;
  };
  const tip = $('#tip');
  let shot: { x: number; z: number } | null = null;
  const icePoint = () => { const x = ray.intersectObject(rink.ice)[0]; return x ? rink.group.worldToLocal(x.point.clone()) : null; };
  canvas.addEventListener('pointermove', (e) => {
    aim(e);
    robot.look(ray.ray.at(9, new THREE.Vector3()));
    if (shot) {
      const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.335), hit = new THREE.Vector3();
      if (ray.ray.intersectPlane(plane, hit)) { rink.group.worldToLocal(hit); shot = { x: rink.puck.position.x - hit.x, z: rink.puck.position.z - hit.z }; rink.aim(shot); }
      return;
    }
    const p = document.body.classList.contains('dark') ? null : find();
    canvas.style.cursor = p || (place === 'rink' && icePoint()) ? 'pointer' : '';
    tip.hidden = !p || e.pointerType !== 'mouse' || place !== 'home' && p.id !== 'plug' && !p.id.startsWith('link');
    if (p && !tip.hidden) {
      tip.textContent = p.id.startsWith('link') ? (crts.links[+p.id[4]].cut ? 'Plug back in' : 'Unplug') : p.id === 'plug' && !server.plugged ? 'Plug it in' : p.tip;
      tip.style.transform = `translate(${Math.min(e.clientX + 16, w - 190)}px,${e.clientY + 18}px)`;
    }
  });
  canvas.addEventListener('pointerleave', () => { tip.hidden = true; });
  canvas.addEventListener('pointerdown', (e) => {
    aim(e);
    if (place === 'rink' && icePoint() && !rink.moving) { rink.reset(); canvas.setPointerCapture(e.pointerId); shot = { x: 0, z: 0 }; return; }
    const p = find();
    if (!p) return;
    if (document.body.classList.contains('dark')) { if (p.id === 'plug') burrow.replug(); return; }
    if (opening) { plugIn(); return; }
    e.preventDefault(); // keep focus where the station puts it
    tip.hidden = true;
    if (p.id === 'lamp') { sfx.click(); app.say(room.toggleLamp() ? 'Better.' : 'Moody.', 'ok', 3); }
    else if (p.id === 'robot') { sfx.chirp(); app.say(HOME_LINES[homeLine++ % HOME_LINES.length], 'happy', 5); }
    else if (p.id === 'books') { sfx.click(); location.href = './attention/'; }
    else if (p.id === 'plug') burrow.pick!('plug');
    else if (place === 'home') { go(p.id.startsWith('term') && p.id !== 'termtrail' ? 'tandem' : (p.id as Place)); if (/^term\d/.test(p.id)) stations.tandem.pick!(p.id); }
    else stations[place as Station].pick?.(p.id);
  });
  const release = () => { if (!shot) return; const s = shot; shot = null; rink.aim(null); if (Math.hypot(s.x, s.z) > 0.12) { sfx.puck(3); rink.shoot(s.x * 4.6, s.z * 4.6); } };
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', () => { shot = null; rink.aim(null); });
  board.onFlap = () => sfx.flap();
  rink.onHit = (v) => sfx.puck(v);

  // loop
  const clock = new THREE.Timer();
  const v = new THREE.Vector3();
  let running = false, slow = 0, frames = 0, simT = 0;
  const covered = () => document.body.classList.contains('covered');
  function frame(now: number) {
    if (document.hidden) { running = false; return; }
    requestAnimationFrame(frame);
    clock.update(now);
    const raw = clock.getDelta(), dt = Math.min(raw, 0.05);
    simT += dt;
    if (covered()) return;
    if (mainsAnim) {
      const a = mainsAnim;
      a.t += dt;
      const k = a.keys;
      let i = k.findIndex(([t]) => t > a.t);
      if (i < 0) { mains = k.at(-1)![1]; mainsAnim = null; a.done(); }
      else { i = Math.max(1, i); mains = k[i - 1][1] + (k[i][1] - k[i - 1][1]) * clamp((a.t - k[i - 1][0]) / (k[i][0] - k[i - 1][0]), 0, 1); }
    }
    scene.environmentIntensity = 0.012 + 0.148 * mains;
    // camera
    travel = Math.min(1, travel + dt / 1.35);
    const spot: Place = back ? 'home' : place;
    const goal = opening ? openView() : views()[spot], [gx, gy] = shiftFor(spot), e = ease(travel);
    pos.lerpVectors(from.p, goal.p, e); tgt.lerpVectors(from.t, goal.t, e);
    fov = from.fov + (goal.fov - from.fov) * e;
    shiftX = from.x + (gx - from.x) * e; shiftY = from.y + (gy - from.y) * e;
    par.x = damp(par.x, reducedQuery.matches ? 0 : mouse.x, 3, dt);
    par.y = damp(par.y, reducedQuery.matches ? 0 : mouse.y, 3, dt);
    const amt = spot === 'home' ? 1 : 0.35;
    camera.position.set(pos.x + par.x * 0.9 * amt, pos.y + par.y * 0.45 * amt, pos.z);
    // fit the bench on wide and narrow windows alike
    const fit = spot === 'home' && !tall() ? clamp(1.62 / (w / h), 1, 1.5) : 1;
    camera.fov = 2 * THREE.MathUtils.radToDeg(Math.atan(Math.tan(THREE.MathUtils.degToRad(fov / 2)) * fit));
    camera.lookAt(tgt);
    camera.setViewOffset(w, h, shiftX, shiftY, w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();

    room.update(simT, dt, mains);
    server.update(simT, dt, mains); crts.update(simT, dt, mains); board.update(simT, dt, mains);
    glasses.update(simT, mains); rink.update(simT, dt, mains); robot.update(simT, dt, mains);
    for (const s of Object.values(stations)) s.update?.(simT, dt);
    renderer.toneMappingExposure = 1.05;

    // speech bubble follows the robot
    if (!bubble.hidden) {
      if (now > bubbleUntil) { bubble.hidden = true; if (robot.mood !== 'shock') robot.mood = 'ok'; }
      v.copy(robot.headWorld); v.y += 0.75; v.project(camera);
      const x = (v.x * 0.5 + 0.5) * w, y = (0.5 - v.y * 0.5) * h;
      const edge = w > 820 && !cardEl.hidden && !back ? cardEl.offsetLeft : w; // stay clear of the panel
      const bw = bubble.offsetWidth, bx = clamp(x - 34, 10, edge - bw - 10);
      const visible = x > 20 && x < edge - 20 && y > 50 && y < (w <= 820 && !cardEl.hidden && !back ? h * 0.48 : h - 40) && v.z < 1;
      bubble.classList.toggle('radio', !visible);
      bubble.style.setProperty('--tail', `${clamp(x - bx - 10, 12, bw - 32)}px`);
      const by = visible ? Math.max(8, y - bubble.offsetHeight - 14) : w <= 820 ? 62 : h - bubble.offsetHeight - 108;
      bubble.style.transform = `translate(${visible ? bx : w <= 820 ? 14 : 28}px,${by}px)`;
    } else if (place === 'home' && idleAt && now > idleAt) { idleAt = 0; app.say(HOME_LINES[homeLine++ % HOME_LINES.length], 'happy', 6); }

    composer.render(dt);
    // step quality down if this machine is struggling
    frames++;
    if (frames > 40 && raw < 0.2) { slow = damp(slow, raw > 1 / 42 ? 1 : 0, 0.9, dt); if (slow > 0.72 && quality < 3) { quality++; slow = 0; frames = 0; resize(); } }
  }
  const run = () => { if (!running && !document.hidden) { running = true; requestAnimationFrame(frame); } };
  document.addEventListener('visibilitychange', run);

  // Let the GPU build its programs in the background, so the page stays usable meanwhile.
  renderer.setRenderTarget((ao as any).beautyRenderTarget ?? null);
  const warm = renderer.compileAsync(scene, camera);
  renderer.setRenderTarget(null);
  await Promise.race([warm, new Promise((r) => setTimeout(r, 6000))]);

  if (tall()) robot.group.position.set(-1.9, 0, 2.75);
  const first = location.hash.slice(1);
  history.replaceState(null, '', location.href);
  stations.tandem.update?.(0, 0);
  run();
  requestAnimationFrame(() => requestAnimationFrame(() => {
    canvas.classList.add('ready');
    if (opening) startOpening(); else homeBoard();
    document.body.classList.add('loaded');
    if (opening) return;
    if (isStation(first)) { place = 'home'; go(first, false); } else idleAt = performance.now() + 2600;
  }));
  if (import.meta.env.DEV || location.search.includes('debug')) Object.assign(window, { lab: { app, scene, camera, renderer, WIDE, TALL, composer, ao, bloom, get quality() { return quality; }, OPENING, get opening() { return opening; }, get mains() { return mains; } } });
}
