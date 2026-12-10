import { test, expect } from '@playwright/test';
import { prijavi, otvori } from './pomoc.mjs';

// Dodir rukavicom: na mobitelu sve što se dodiruje mora imati barem 44 × 44 px (WCAG 2.5.5).
// Iznimka su poveznice unutar rečenice i polja za upis teksta.
async function premale(page) {
  return page.evaluate(() => {
    const sel = 'button, a[href], [role="button"], select, input[type="checkbox"], input[type="radio"], .plus, .it';
    const vidljiv = (e) => { const r = e.getBoundingClientRect(), s = getComputedStyle(e);
      return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none'; };
    const uRecenici = (e) => e.tagName === 'A' && e.closest('p, .hint, .sub, .note');
    return [...document.querySelectorAll(sel)].filter(vidljiv).filter(e => !uRecenici(e)).map(e => {
      const r = e.getBoundingClientRect(), ziv = e.matches('input') ? (e.closest('label') || e) : e, rr = ziv.getBoundingClientRect();
      return { el: e.tagName.toLowerCase() + (e.className ? '.' + String(e.className).trim().split(/\s+/).join('.') : ''), t: (e.innerText || e.getAttribute('aria-label') || '').trim().slice(0, 30),
        w: Math.round(Math.max(r.width, rr.width)), h: Math.round(Math.max(r.height, rr.height)) };
    }).filter(x => x.w < 44 || x.h < 44);
  });
}

for (const [ime, kartica] of [['Početna', null], ['Oprema', 'Oprema'], ['Pregledi', 'Pregledi']]) {
  test(`oružar na mobitelu: na kartici ${ime} sve se može dodirnuti rukavicom`, async ({ page }) => {
    await prijavi(page, 'oruzar@test.hr');
    if (kartica) await otvori(page, kartica);
    const p = await premale(page);
    expect(p, JSON.stringify(p, null, 1)).toEqual([]);
  });
}

// Korak 53: i ono što je ostalo malo (−/+ na zadužnici, Naljepnice, poveznice u naslovu kartice) i tablet na dodir s
// običnim računom (izbornik i gumbi u zaglavlju).
test('oružar na mobitelu: nova zadužnica s −/+ i Naljepnice mogu se dodirnuti rukavicom', async ({ page }) => {
  await prijavi(page, 'oruzar@test.hr');
  await page.evaluate(() => { kosDodaj(['ZB-UZE-001', 'ZB-UZE-002']); otvoriZaduznicu(); });
  await expect(page.locator('#sheet .step')).toHaveCount(1);
  let p = await premale(page);
  expect(p, JSON.stringify(p, null, 1)).toEqual([]);
  await page.evaluate(() => { kosMakni(['ZB-UZE-001', 'ZB-UZE-002']); closeSheet(); });
  await otvori(page, 'Naljepnice');
  p = await premale(page);
  expect(p, JSON.stringify(p, null, 1)).toEqual([]);
});

test('tablet na dodir s računom oružara: izbornik, zaglavlje, Početna i Pregledi za rukavicu', async ({ browser }) => {
  const ctx = await browser.newContext({ baseURL: test.info().project.use.baseURL, serviceWorkers: 'block', locale: 'hr-HR',
    timezoneId: 'Europe/Zagreb', viewport: { width: 1138, height: 712 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  await prijavi(page, 'oruzar@test.hr');
  let p = await premale(page);
  expect(p, JSON.stringify(p, null, 1)).toEqual([]);
  await page.evaluate(() => go('pregledi'));
  p = await premale(page);
  expect(p, JSON.stringify(p, null, 1)).toEqual([]);
  await ctx.close();
});
