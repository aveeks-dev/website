import { chromium } from '@playwright/test';
for (const args of [['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'], ['--use-gl=angle','--use-angle=metal','--ignore-gpu-blocklist','--headless=new']]) {
const b = await chromium.launch({ channel: 'chromium', args });
const p = await b.newPage();
await p.goto('about:blank');
console.log(await p.evaluate(() => { const g = document.createElement('canvas').getContext('webgl2'); const e = g.getExtension('WEBGL_debug_renderer_info'); return g.getParameter(e.UNMASKED_RENDERER_WEBGL); }));
if (args.length === 3) {
p.on('console', (m) => console.log(m.type(), m.text().slice(0, 200))); p.on('pageerror', (e) => console.log('ERR', e.message));
p.on('requestfailed', r => console.log('fail', r.url()));
await p.goto('http://localhost:4391/website/?debug', {waitUntil:'commit'});
for (let i=0;i<6;i++){ await new Promise(r=>setTimeout(r,2000)); const r = await Promise.race([p.evaluate(()=>[document.readyState, document.body.className, !!window.lab]), new Promise(r=>setTimeout(()=>r('BLOCKED'),1500))]); console.log(i, r); }
}
await b.close();
}
