import { test, expect } from '@playwright/test';
import { prijavi, otvori, pratiGreske } from './pomoc.mjs';

const toast = (page, tekst) => expect(page.locator('.toast').filter({ hasText: tekst })).toBeVisible();

test('oružar unosi tri jednaka komada odjednom', async ({ page }) => {
  const greske = pratiGreske(page);
  await prijavi(page, 'oruzar@test.hr');
  await otvori(page, 'Oprema');
  await page.getByRole('button', { name: 'Unos opreme' }).click();
  await page.locator('#f_kat').selectOption('RAS');
  await page.locator('#f_id').fill('ZB-RAS-100');
  await page.locator('#f_naziv').fill('Petzl Swift RL Headlamp');
  await page.locator('#f_n').fill('3');
  await page.getByRole('button', { name: 'Spremi', exact: true }).click();
  await toast(page, '3 komada u inventaru, ZB-RAS-100 do ZB-RAS-102');
  expect(greske).toEqual([]);
});

test('uvoz iz tablice upisuje sve redove jednom radnjom', async ({ page }) => {
  const greske = pratiGreske(page);
  await prijavi(page, 'oruzar@test.hr');
  await otvori(page, 'Oprema');
  await page.getByRole('button', { name: 'Unos opreme' }).click();
  const stupci = 'oznaka;kategorija;naziv;zona;sigurnosna;datum proizvodnje;vijek;zadnji pregled';
  const csv = [stupci,
    'ZB-UZE-200;UZE;Beal Industrie 10.5 mm, 60 m;Z1;DA;01.03.2024.;10;01.12.2026.',
    'ZB-UZE-201;UZE;Beal Industrie 10.5 mm, 60 m;Z1;DA;01.03.2024.;10;01.12.2026.'].join('\r\n');
  await page.locator('#u_dat').setInputFiles({ name: 'uvoz.csv', mimeType: 'text/csv', buffer: Buffer.from(csv) });
  await expect(page.locator('#u_ishod')).toContainText('Spremno za uvoz: 2 komada');
  await page.locator('#u_ishod').getByRole('button', { name: /^Uvezi/ }).click();
  await toast(page, 'Uvezeno: 2 komada.');
  await page.locator('#view input.search').fill('ZB-UZE-201');
  await expect(page.locator('#view')).toContainText('Beal Industrie');
  expect(greske).toEqual([]);
});

// Pregled PR-ova #83 do #95: s 2 do 4 reda glagol je u množini.
test('uvoz: tri neispravna reda pišu „3 reda se preskaču“', async ({ page }) => {
  await prijavi(page, 'oruzar@test.hr');
  await otvori(page, 'Oprema');
  await page.getByRole('button', { name: 'Unos opreme' }).click();
  const csv = ['oznaka;kategorija;naziv;zona;vijek',
    'ZB-UZE-210;UZE;Uže A;Z1;deset', 'ZB-UZE-211;UZE;Uže B;Z1;deset', 'ZB-UZE-212;UZE;Uže C;Z1;deset',
    'ZB-UZE-213;UZE;Uže D;Z1;10'].join('\r\n');
  await page.locator('#u_dat').setInputFiles({ name: 'uvoz.csv', mimeType: 'text/csv', buffer: Buffer.from(csv) });
  await expect(page.locator('#u_ishod')).toContainText('3 reda se preskaču');
});
