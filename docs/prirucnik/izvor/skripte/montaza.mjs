import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';
const [out, w, ...files] = process.argv.slice(2);
const b = await chromium.launch({ channel: 'chrome' });
const p = await b.newPage({ viewport: { width: 1600, height: 900 } });
const html = `<body style="margin:0;background:#888;display:flex;flex-wrap:wrap;gap:6px;align-items:flex-start">${files.map(f => `<figure style="margin:0;width:${w}px"><img style="width:100%" src="data:image/png;base64,${readFileSync(f).toString('base64')}"><figcaption style="font:12px Arial;color:#fff">${f.split('/').pop()}</figcaption></figure>`).join('')}</body>`;
await p.setContent(html); await p.waitForTimeout(200);
await p.screenshot({ path: out, fullPage: true });
await b.close();
