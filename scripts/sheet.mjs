// node sheet.mjs out.png a.png b.png ... : tile screenshots for review
import { chromium } from '@playwright/test'; import { readFileSync } from 'node:fs';
const [out, ...f] = process.argv.slice(2); const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1560, height: 100 } });
await p.setContent(`<body style="margin:0;display:flex;flex-wrap:wrap;gap:8px;background:#888">${f.map((x) => `<img style="height:${f[0].includes('/p') ? 830 : 480}px" src="data:image/png;base64,${readFileSync(x, 'base64')}">`).join('')}`);
await p.waitForTimeout(300); await p.screenshot({ path: out, fullPage: true }); process.exit(0);
