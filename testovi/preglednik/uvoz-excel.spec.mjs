import { test, expect } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { prijavi, otvori, pratiGreske } from './pomoc.mjs';

// Uvoz tablice kakvu Excel spremi kao CSV: cijene s eurom i tisućama, hrvatska slova u kodnoj stranici windows-1250.
const sql = (naredba) => execFileSync('psql', ['-X', '-q', '-t', '-A', '-v', 'ON_ERROR_STOP=1', '-d', process.env.TEST_BAZA, '-c', naredba], { encoding: 'utf8' }).trim();
const W1250 = { 'č': 0xE8, 'ć': 0xE6, 'đ': 0xF0, 'š': 0x9A, 'ž': 0x9E, 'Č': 0xC8, 'Ć': 0xC6, 'Đ': 0xD0, 'Š': 0x8A, 'Ž': 0x8E, '€': 0x80 };
const uWindows1250 = (t) => Buffer.from([...t].map((z) => W1250[z] ?? z.charCodeAt(0)));

test('brojevi kakve Excel sprema čitaju se ispravno, a što nije broj javlja se', async ({ page }) => {
  await prijavi(page, 'oruzar@test.hr');
  const r = await page.evaluate(() => ['180,5', '180,50 €', '1.234,56 €', '1 234,56', '1.234', '12.5', '', 'oko 100'].map(brojIzCsv));
  expect(r.slice(0, 7)).toEqual([180.5, 180.5, 1234.56, 1234.56, 1234, 12.5, 0]);
  expect(Number.isNaN(r[7])).toBe(true);
});

test('CSV iz Excela (windows-1250, cijene s eurom) uvozi se bez gubitka', async ({ page }) => {
  const greske = pratiGreske(page);
  try {
    await prijavi(page, 'oruzar@test.hr');
    await otvori(page, 'Oprema');
    await page.getByRole('button', { name: 'Unos opreme' }).click();
    const csv = 'Oznaka;Kategorija;Naziv;Proizvođač;Zona;Nabavna cijena;Dobavljač;Napomena\r\n'
      + 'ZB-RAS-700;RAS;Čeona svjetiljka;Petzl;Z6;1.234,50 €;Planinarski centar Žumberak;Čišćeno\r\n'
      + 'ZB-RAS-701;RAS;Rezervna svjetiljka;Petzl;Z6;oko 100;;\r\n';
    await page.locator('#u_dat').setInputFiles({ name: 'iz-excela.csv', mimeType: 'text/csv', buffer: uWindows1250(csv) });
    const ishod = page.locator('#u_ishod');
    await expect(ishod).toContainText('Red 3: cijena nije broj: oko 100');
    await expect(ishod).toContainText('Spremno za uvoz: 1 komad');
    await ishod.getByRole('button', { name: /Uvezi/ }).click();
    await expect.poll(() => sql(`select naziv || '|' || proizvodac || '|' || vrijednost || '|' || dobavljac || '|' || napomena from public.oprema where id = 'ZB-RAS-700'`))
      .toBe('Čeona svjetiljka|Petzl|1234.50|Planinarski centar Žumberak|Čišćeno');
    expect(greske).toEqual([]);
  } finally {
    sql(`delete from public.oprema where id in ('ZB-RAS-700', 'ZB-RAS-701')`);
  }
});

test('oružar na svom redu vidi polje za lozinku tek kad mijenja adresu', async ({ page }) => {
  await prijavi(page, 'oruzar@test.hr');
  await otvori(page, 'Članovi');
  await page.locator('#view tr').filter({ hasText: 'Ivo Oružar' }).getByRole('button', { name: 'Uredi' }).click();
  await expect(page.locator('#c_loz_f')).toBeHidden();
  await page.locator('#c_email').fill('ivo.novi@test.hr');
  await expect(page.locator('#c_loz_f')).toBeVisible();
  await page.locator('#c_email').fill('oruzar@test.hr');
  await expect(page.locator('#c_loz_f')).toBeHidden();
});
