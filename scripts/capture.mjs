// Photograph the bench for the 60-second page and the share card. Run against `npm run preview`.
import { chromium } from '@playwright/test';
setTimeout(() => { console.log('TIMEOUT'); process.exit(1); }, 80000);
const b = await chromium.launch({ channel: 'chromium', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
const c = await b.newContext(); await c.addInitScript(() => sessionStorage.setItem('bench-awake', '1'));
const p = await c.newPage(); await p.setViewportSize({ width: 1200, height: 800 });
await p.goto('http://localhost:4390/website/?debug'); await p.waitForSelector('body.loaded', { timeout: 20000 });
await p.addStyleTag({ content: 'body>*:not(#room){visibility:hidden!important}' });
await p.waitForTimeout(3500);
const V = {
  burrow: [[-2.4, 3.3, 5.4], [-3.75, 2.15, -1.9], 42], tandem: [[1.2, 3.0, 5.6], [1.0, 1.15, -1.5], 50],
  termtrail: [[1.2, 4.4, 4.2], [2.35, 5.35, -3.7], 52], noted: [[1.9, 2.1, 4.9], [0.75, 0.62, 1.75], 40],
};
await p.evaluate(() => { window.lab.app.go('tandem'); document.querySelector('[data-play]').click(); });
await p.waitForSelector('.compare', { state: 'attached', timeout: 25000 });
await p.evaluate(() => window.lab.app.go('home'));
await p.evaluate(() => window.lab.app.board.set(['WINTER 2027        OPTION 1/24', 'ECON 101    TTH    1:00-2:30', 'EECS 281    TTH    4:30-6:00', 'MATH 215    MWF   12:00-1:00', 'EECS 370    TTH    3:00-4:30']));
await p.waitForTimeout(5000);
for (const [n, [a, t, f]] of Object.entries(V)) {
  await p.evaluate(([a, t, f]) => { const v = window.lab.WIDE.home; v.p.set(...a); v.t.set(...t); v.fov = f; window.lab.app.robot.drive(4.75, 1.5); document.querySelector('#room').dispatchEvent(new PointerEvent('pointermove', { clientX: 600, clientY: 400 })); }, [a, t, f]);
  await p.waitForTimeout(1500);
  await p.screenshot({ path: `public/bench/${n}.jpg`, type: 'jpeg', quality: 82 });
}
// the share card is the opening: dark room, plug out
const s = await b.newPage({ viewport: { width: 1200, height: 630 } });
await s.goto('http://localhost:4390/website/?debug'); await s.waitForSelector('body.loaded', { timeout: 20000 });
await s.addStyleTag({ content: '#top nav,#bench,#wake{display:none!important}' });
await s.waitForTimeout(4500); await s.screenshot({ path: 'public/share.jpg', type: 'jpeg', quality: 86 });
process.exit(0);
