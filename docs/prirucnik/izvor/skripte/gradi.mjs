// Gradi priručnik: HTML (puni i za članove) i PDF s brojevima stranica u sadržaju.
import { chromium } from 'playwright';
import { readFileSync, writeFileSync } from 'node:fs';
const D = new URL('../', import.meta.url).pathname;
function ukloniKomentare(input) {
  let prev;
  let out = input;
  do {
    prev = out;
    out = out.replace(/<!--[\s\S]*?-->/g, '');
  } while (out !== prev);
  return out;
}
const izvor = ukloniKomentare(readFileSync(D + 'prirucnik-izvor.html', 'utf8'));
const css = readFileSync(D + 'prirucnik.css', 'utf8');
const dim = (f) => { const b = readFileSync(D + 'snimke/' + f + '.png'); return [b.readUInt32BE(16), b.readUInt32BE(20)]; };
const CM = 37.795;   // px po cm pri 96 dpi
function slika(ime, opis, kl, kontekst, n) {
  const [w, h] = dim(ime), r = h / w;
  let sir;
  const siroka = (kl.includes('siroka') || ime.startsWith('t-')) && kontekst !== 'par-t';
  if (siroka) sir = Math.min(16, 12.5 / r);
  else if (kontekst === 'par3') sir = Math.min(4.8, 9.6 / r);
  else if (kontekst === 'par' || kontekst === 'par-t') sir = kontekst === 'par-t' ? Math.min(8, 8 / r) : Math.min(5.3, 9.6 / r);
  else sir = Math.min(5.0, 10.8 / r);
  return `<figure class="${siroka || kontekst === 'par-t' ? 'sir' : 'tel'}" style="width:${sir.toFixed(2)}cm"><img src="snimke/${ime}.png" style="width:100%" alt=""><figcaption>Slika ${n}. ${opis}</figcaption></figure>`;
}
function gradi(izdanje) {
  let h = izvor.replace('{{IZDANJE}}', izdanje === 'clan' ? 'Izdanje za članove' : 'Cjelovito izdanje: član, oružar, admin i tablet');
  if (izdanje === 'clan') {
    h = h.replace(/<section class="pog"[^>]*data-izd="puni"[\s\S]*?<\/section>/g, '');
    h = h.replace(/<(h3|p) class="([^"]*\b)?puni\b[^"]*">[\s\S]*?<\/\1>/g, '');
  }
  // slike, s brojem; kontekst = najbliži okvir par/par3/par-t
  let n = 0;
  h = h.replace(/<div class="(par3|par-t|par)">([\s\S]*?)<\/div>/g, (m, k, unutra) => `<div class="${k}">` + unutra.replace(/<slika s="([^"]+)"( class="([^"]*)")?>([\s\S]*?)<\/slika>/g, (x, s, _, kl, o) => `@@SL ${s}|${kl || ''}|${k}|${o}@@`) + '</div>');
  h = h.replace(/<slika s="([^"]+)"( class="([^"]*)")?>([\s\S]*?)<\/slika>/g, (x, s, _, kl, o) => `@@SL ${s}|${kl || ''}||${o}@@`);
  h = h.replace(/@@SL ([^|]+)\|([^|]*)\|([^|]*)\|([\s\S]*?)@@/g, (x, s, kl, k, o) => slika(s, o, kl, k, ++n));
  // brojevi poglavlja i odjeljaka, sadržaj
  let c = 0, o2 = 0; const toc = [];
  h = h.replace(/<section class="pog"[^>]*>|<h1>([\s\S]*?)<\/h1>|<h2>([\s\S]*?)<\/h2>/g, (m, t1, t2) => {
    if (m.startsWith('<section')) return m;
    if (t1 !== undefined) { c++; o2 = 0; const id = 'p' + c; toc.push({ r: 1, id, t: c + '. ' + t1 }); return `<h1 id="${id}"><span class="br">${c}.</span>${t1}</h1>`; }
    o2++; const id = 'p' + c + '-' + o2; toc.push({ r: 2, id, t: c + '.' + o2 + '. ' + t2 }); return `<h2 id="${id}"><span class="br">${c}.${o2}.</span>${t2}</h2>`;
  });
  return { h, toc };
}
const omot = (tijelo) => `<!doctype html><html lang="hr"><head><meta charset="utf-8"><title>Oružarstvo — priručnik</title><style>${css}</style></head><body>${tijelo}<script>document.querySelectorAll('h2,h3').forEach(h=>{const n=h.nextElementSibling;if(n&&n.classList.contains('uz')){n.prepend(h);return;}if(h.parentElement.classList.contains('uz'))return;const w=document.createElement('div');w.className='drzi';h.before(w);w.append(h);if(n&&!/^H[123]$/.test(n.tagName))w.append(n);});</script></body></html>`;
const tocHtml = (toc, br) => toc.map(e => `<p class="toc-p toc-${e.r}"><a class="t" href="#${e.id}" style="color:inherit;text-decoration:none">${e.t}</a><span class="d"></span><span class="n">${br ? br[e.id] : '00'}</span></p>`).join('');
const PDF = { format: 'A4', printBackground: true, margin: { top: '15mm', bottom: '17mm', left: '17mm', right: '17mm' }, displayHeaderFooter: true,
  headerTemplate: '<div></div>',
  footerTemplate: '<div style="font-family:sans-serif;font-size:8px;color:#777;width:100%;padding:0 17mm;display:flex;justify-content:space-between"><span>Oružarstvo — priručnik · HGSS stanica Zlatar Bistrica</span><span><span class="pageNumber"></span> / <span class="totalPages"></span></span></div>' };
const stranica = (buf) => (buf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;
const b = await chromium.launch({ channel: 'chrome' });
const p = await b.newPage();
for (const [izd, ime] of [['puni', 'Prirucnik-Oruzarstvo'], ['clan', 'Prirucnik-za-clanove']]) {
  const { h, toc } = gradi(izd);
  const put = D + ime + '.html';
  writeFileSync(put, omot(h.replace('<div id="sadrzaj"></div>', `<div id="sadrzaj">${tocHtml(toc)}</div>`)));
  // stranica svakog naslova: PDF do naslova i bloka iza njega, pa broj stranica
  const br = {};
  for (const e of toc) {
    await p.goto('file://' + put); await p.evaluate(() => document.fonts.ready);
    await p.evaluate((id) => {
      const h = document.getElementById(id), n = /drzi|uz/.test(h.parentElement.className) ? h.parentElement : h;
      let x = n !== h ? n : (n.nextElementSibling || n);
      while (x.nextElementSibling) x.nextElementSibling.remove();
      let s = n.closest('section'); while (s.nextElementSibling) s.nextElementSibling.remove();
    }, e.id);
    br[e.id] = stranica(await p.pdf(PDF));
  }
  writeFileSync(put, omot(h.replace('<div id="sadrzaj"></div>', `<div id="sadrzaj">${tocHtml(toc, br)}</div>`)));
  await p.goto('file://' + put); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(300);
  const pdf = await p.pdf({ ...PDF, path: new URL('../../', import.meta.url).pathname + ime + '.pdf' });
  console.log(ime, stranica(pdf), 'stranica');
}
await b.close();
