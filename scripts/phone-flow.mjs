// Walk the blackout and the merge by touch at phone size. Run against `npm run preview`.
import { chromium } from '@playwright/test';
setTimeout(() => { console.log('TIMEOUT'); process.exit(1); }, 75000);
const b = await chromium.launch({ channel: 'chromium', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
p.on('console', (m) => m.type() === 'error' && console.log(m.text())); p.on('pageerror', (e) => console.log('PAGEERROR', e.message));
const shot = (n) => p.screenshot({ path: `shots/p-flow-${n}.png` });
await p.goto('http://localhost:4390/website/?debug'); await p.waitForSelector('body.loaded', { timeout: 20000 }); await p.waitForTimeout(1500);
await p.tap('.start button'); await p.waitForTimeout(2200);
await p.fill('[name=name]', 'Sam'); await p.fill('[name=note]', 'hello from a phone');
await p.tap('text=Save my note'); await p.waitForTimeout(900); await shot('saving');
await p.tap('[data-yank]'); await p.waitForSelector('#replug', { state: 'visible', timeout: 15000 }); await p.waitForTimeout(1500); await shot('dark');
await p.tap('#replug'); await p.waitForSelector('.facts', { timeout: 25000 }); await p.waitForTimeout(1200); await shot('result');
await p.tap('#bench [data-go=tandem]'); await p.waitForTimeout(2500);
await p.tap('text=Make a mess for me'); await p.waitForSelector('.compare', { timeout: 25000 }); await p.waitForTimeout(900); await shot('merged');
console.log('overflow', await p.evaluate(() => document.documentElement.scrollWidth - innerWidth));
process.exit(0);
