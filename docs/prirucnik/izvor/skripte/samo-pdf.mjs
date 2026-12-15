import { chromium } from 'playwright';
const D = new URL('../', import.meta.url).pathname;
const PDF = { format: 'A4', printBackground: true, margin: { top: '15mm', bottom: '17mm', left: '17mm', right: '17mm' }, displayHeaderFooter: true,
  headerTemplate: '<div></div>',
  footerTemplate: '<div style="font-family:sans-serif;font-size:8px;color:#777;width:100%;padding:0 17mm;display:flex;justify-content:space-between"><span>Oružarstvo — priručnik · HGSS stanica Zlatar Bistrica</span><span><span class="pageNumber"></span> / <span class="totalPages"></span></span></div>' };
const b = await chromium.launch({ channel: 'chrome' }); const p = await b.newPage();
for (const ime of ['Prirucnik-Oruzarstvo', 'Prirucnik-za-clanove']) {
  await p.goto('file://' + D + ime + '.html'); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(400);
  const buf = await p.pdf({ ...PDF, path: new URL('../../', import.meta.url).pathname + ime + '.pdf' });
  console.log(ime, (buf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length);
}
await b.close();
