import { test, expect } from '@playwright/test';
import { prijavi, otvori, pratiGreske } from './pomoc.mjs';

// Sitni ispravci izgleda (korak 25 plana): traka zadužnice je puna i čitljiva, a list mjesta s naljepnice police
// ima razmake u brojkama, jedan naslov i bez interne oznake mjesta.
const boja = (s) => (s.match(/[\d.]+/g) || []).map(Number);
const kontrast = (page, sel) => page.locator(sel).first().evaluate((e) => {
  const rgb = (s) => (s.match(/[\d.]+/g) || []).map(Number).slice(0, 3);
  const lum = ([r, g, b]) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
  const s = getComputedStyle(e), a = lum(rgb(s.color)), b = lum(rgb(s.backgroundColor));
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
});

test('traka zadužnice je puna i čitljiva u oba izgleda', async ({ page }) => {
  const greske = pratiGreske(page);
  await prijavi(page, 'oruzar@test.hr');
  await otvori(page, 'Oprema');
  await page.locator('#view input.search').fill('Duo S');
  await page.getByRole('button', { name: 'Dodaj na zadužnicu', exact: true }).first().click();
  const kos = page.locator('#kos');
  await expect(kos).toHaveClass(/on/);
  for (const izgled of ['tamni', 'svijetli']) {
    await page.evaluate((i) => postaviIzgled(i), izgled);
    const pozadina = boja(await kos.evaluate((e) => getComputedStyle(e).backgroundColor));
    expect(pozadina.length === 3 || pozadina[3] === 1).toBe(true);   // nije prozirna: popis se ne vidi kroz nju
    expect(await kontrast(page, '#kos')).toBeGreaterThanOrEqual(4.5);
    expect(await kontrast(page, '#kos .btn')).toBeGreaterThanOrEqual(4.5);
  }
  await page.evaluate(() => { postaviIzgled('tamni'); KOS = []; kosSpremi(); kosTraka(); });
  expect(greske).toEqual([]);
});

test('list mjesta s naljepnice: brojke s razmakom, jedan naslov, bez interne oznake', async ({ page }) => {
  const greske = pratiGreske(page);
  await prijavi(page, 'oruzar@test.hr');
  await page.evaluate(() => otvoriMjesto('R-UZE'));
  const sheet = page.locator('#sheet');
  await expect(sheet.locator('.brojke')).toHaveText(/\d+ komada?\s*\d+ vani/);
  await expect(sheet.locator('h3')).toHaveCount(1);
  await expect(sheet.locator('.sheet-h')).not.toContainText('R-UZE');
  expect(greske).toEqual([]);
});
