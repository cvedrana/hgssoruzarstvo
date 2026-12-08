import { test, expect } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { prijavi, otvori, pratiGreske, poruka } from './pomoc.mjs';

// Vrijednost i nabava po komadu (korak 13 plana): dobavljač, račun, narudžba, otpis po komadu i otpis za bilo koje razdoblje.
const sql = (naredba) => execFileSync('psql', ['-X', '-q', '-t', '-A', '-v', 'ON_ERROR_STOP=1', '-d', process.env.TEST_BAZA, '-c', naredba], { encoding: 'utf8' }).trim();

test('otpis u razdoblju: početak + nabavljeno - otpis = kraj', async ({ page }) => {
  await prijavi(page, 'oruzar@test.hr');
  const r = await page.evaluate(() => [
    otpisURazdoblju({ vrijednost: 1000, nabava: '2025-01-01', otpisGod: 4 }, '2026-01-01', '2026-12-31'),
    otpisURazdoblju({ vrijednost: 1000, nabava: '2026-07-01', otpisGod: 4 }, '2026-01-01', '2026-12-31'),
    otpisURazdoblju({ vrijednost: 1000, nabava: '2019-01-01', otpisGod: 4 }, '2026-01-01', '2026-12-31'),
    otpisURazdoblju({ vrijednost: 1000, nabava: null, otpisGod: 4 }, '2026-01-01', '2026-12-31')]);
  const zaokr = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, Math.round(v)]));
  expect(zaokr(r[0])).toEqual({ pocetak: 750, kupljeno: 0, kraj: 501, otpis: 249 });   // godina dana otpisa od četiri
  expect(zaokr(r[1])).toEqual({ pocetak: 0, kupljeno: 1000, kraj: 875, otpis: 125 });  // kupljeno usred razdoblja (183 dana)
  expect(zaokr(r[2])).toEqual({ pocetak: 0, kupljeno: 0, kraj: 0, otpis: 0 });         // već otpisano
  expect(zaokr(r[3])).toEqual({ pocetak: 1000, kupljeno: 0, kraj: 1000, otpis: 0 });   // bez datuma: po nabavnoj cijeni
});

test('oružar upisuje dobavljača, račun, narudžbu i otpis, a kartica i Vrijednost ih prikazuju', async ({ page }) => {
  const greske = pratiGreske(page);
  try {
    await prijavi(page, 'oruzar@test.hr');
    await otvori(page, 'Oprema');
    await page.getByRole('button', { name: 'Unos opreme' }).click();
    await page.locator('#f_kat').selectOption('RAS');
    await page.locator('#f_id').fill('ZB-RAS-300');
    await page.locator('#f_naziv').fill('AED Philips HeartStart');
    await page.locator('#f_vrij').fill('1500');
    await page.locator('#f_nab').fill('2024-05-01');
    await page.locator('#f_dob').fill('Medi-Tech d.o.o.');
    await page.locator('#f_racun').fill('R-77/2024');
    await page.locator('#f_narudzba').fill('N-12');
    await page.locator('#f_otpis').fill('8');
    await page.getByRole('button', { name: 'Spremi', exact: true }).click();
    await expect(poruka(page)).toContainText('ZB-RAS-300 je u inventaru.');
    expect(sql(`select dobavljac || '|' || racun || '|' || narudzba || '|' || otpis_godina from public.oprema where id = 'ZB-RAS-300'`))
      .toBe('Medi-Tech d.o.o.|R-77/2024|N-12|8');
    await page.evaluate(() => openItem('ZB-RAS-300'));
    const sheet = page.locator('#sheet');
    await expect(sheet).toContainText('Medi-Tech d.o.o.');
    await expect(sheet).toContainText('račun R-77/2024, narudžba N-12');
    await expect(sheet).toContainText('otpis kroz 8 godina');
    await page.evaluate(() => closeSheet());
    await otvori(page, 'Vrijednost');
    const raz = page.locator('#vr_razdoblje');
    await expect(raz).toContainText('Otpis u razdoblju');
    await expect(raz.locator('tfoot')).toContainText('Ukupno');
    await page.locator('#vr_od').fill('2030-01-01');
    await page.locator('#vr_od').dispatchEvent('change');
    await expect(page.locator('#vr_razdoblje')).toContainText('datum Od neka bude prije datuma Do');
    expect(greske).toEqual([]);
  } finally {
    sql(`delete from public.oprema where id = 'ZB-RAS-300'`);
  }
});
