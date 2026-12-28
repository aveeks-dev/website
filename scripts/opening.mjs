// node opening.mjs <w> <h>: screenshots of the opening, before, during and after the plug goes in
import { chromium } from '@playwright/test';
const [w = 1440, h = 900] = process.argv.slice(2).map(Number);
setTimeout(() => process.exit(1), 60000);
const b = await chromium.launch({ channel: 'chromium', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: w, height: h }, isMobile: w < 800, hasTouch: w < 800 });
p.on('pageerror', (e) => console.log('PAGEERROR', e.message));
await p.goto('http://localhost:4390/website/?debug'); await p.waitForSelector('body.loaded'); await p.waitForTimeout(2900);
await p.screenshot({ path: `shots/open-${w}-1.png` });
await p.click('#plug-in'); await p.waitForTimeout(900);
await p.screenshot({ path: `shots/open-${w}-2.png` });
await p.waitForTimeout(3600);
await p.screenshot({ path: `shots/open-${w}-3.png` });
process.exit(0);
