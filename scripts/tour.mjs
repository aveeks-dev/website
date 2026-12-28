// node tour.mjs <prefix> <w> <h> <place,place...>
import { chromium } from '@playwright/test';
const [pre = 'd', w = 1440, h = 900, list = 'home,burrow,tandem,termtrail,rink,noted'] = process.argv.slice(2);
setTimeout(() => { console.log('TIMEOUT'); process.exit(1); }, 70000);
const b = await chromium.launch({ channel: 'chromium', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
const small = +w < 800;
const p = await b.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: small ? 2 : 1, hasTouch: small, isMobile: small });
p.on('console', (m) => ['error', 'warning'].includes(m.type()) && console.log(m.type(), m.text().slice(0, 300)));
p.on('pageerror', (e) => console.log('PAGEERROR', e.message));
await p.addInitScript(() => sessionStorage.setItem('bench-awake', '1')); await p.goto('http://localhost:4390/website/?debug'); await p.waitForSelector('body.loaded', { timeout: 15000 }); await p.waitForTimeout(3600);
for (const s of list.split(',')) {
  if (s !== 'home') { await p.evaluate((s) => window.lab.app.go(s), s); await p.waitForTimeout(s === 'noted' ? 6000 : 3800); }
  await p.screenshot({ path: `shots/${pre}-${s}.png` });
}
process.exit(0);
