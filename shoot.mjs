// Dev helper: node shoot.mjs <name> <hash> [w h] ["js to run"] [waitMs]
import { chromium } from '@playwright/test';
const [name, hash = '', w = 1440, h = 900, js = '', wait = 1500] = process.argv.slice(2);
setTimeout(() => { console.log(name, 'TIMEOUT'); process.exit(1); }, 40000);
const b = await chromium.launch({ channel: 'chromium', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: +w < 800 ? 2 : 1, hasTouch: +w < 800, isMobile: +w < 800 });
p.on('console', (m) => ['error', 'warning'].includes(m.type()) && console.log(m.type(), m.text().slice(0, 300)));
p.on('pageerror', (e) => console.log('PAGEERROR', e.message));
const T=Date.now();const lap=(s)=>process.env.LAP&&console.log(s,Date.now()-T);
await p.goto(`http://localhost:4390/website/?debug${hash ? '#' + hash : ''}`);
await p.waitForSelector('body.loaded', { timeout: 30000 }); lap('loaded');
await p.waitForTimeout(2300);
if (js) { console.log(await p.evaluate(`(async()=>{${js}})()`)); await p.waitForTimeout(+wait); }
lap('shot');await p.screenshot({ path: `shots/${name}.png` }); lap('done');
const fps = await p.evaluate(() => new Promise((r) => { let n = 0; const t = performance.now(); const f = () => { n++; performance.now() - t > 1000 ? r(n) : requestAnimationFrame(f); }; requestAnimationFrame(f); }));
console.log(name, 'fps', fps, 'quality', await p.evaluate(() => window.lab.quality), 'draws', await p.evaluate(() => window.lab.renderer.info.render.triangles));
await Promise.race([b.close(), new Promise((r) => setTimeout(r, 3000))]);
process.exit(0);
