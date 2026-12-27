// Walk the blackout from form to result, screenshotting each beat.
import { chromium } from '@playwright/test';
const [w = 1440, h = 900, pre = 'f'] = process.argv.slice(2);
setTimeout(() => { console.log('TIMEOUT'); process.exit(1); }, 70000);
const b = await chromium.launch({ channel: 'chromium', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
const small = +w < 800;
const p = await b.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: small ? 2 : 1, hasTouch: small, isMobile: small });
p.on('console', (m) => ['error', 'warning'].includes(m.type()) && console.log(m.type(), m.text().slice(0, 300)));
p.on('pageerror', (e) => console.log('PAGEERROR', e.message));
const shot = (n) => p.screenshot({ path: `shots/${pre}-${n}.png` });
await p.goto('http://localhost:4390/website/?debug#burrow'); await p.waitForSelector('body.loaded', { timeout: 15000 }); await p.waitForTimeout(3000);
await p.fill('[name=name]', 'Sam'); await p.fill('[name=note]', 'I was here before the lights went out');
await p.click('text=Save my note'); await p.waitForTimeout(1200); await shot('saving');
await p.click('[data-yank]'); await p.waitForSelector('#replug', { state: 'visible' }); await p.waitForTimeout(1500); await shot('dark');
await p.click('#replug'); await p.waitForTimeout(3400); await shot('boot');
await p.waitForSelector('.facts'); await p.waitForTimeout(1500); await shot('result');
console.log(await p.textContent('#card'));
process.exit(0);
