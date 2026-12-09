import { test, expect } from '@playwright/test';
import { prijavi, otvori, pratiGreske } from './pomoc.mjs';

// Vlastita domena (korak 31 plana): kartica Naljepnice pokazuje adresu koja ide u QR kod. Dok je to github.io,
// piše da je adresa privremena (prije većeg ispisa bolja je vlastita domena).
test('naljepnice pokazuju adresu u QR kodu, a github.io je privremena adresa', async ({ page }) => {
  const greske = pratiGreske(page);
  await prijavi(page, 'oruzar@test.hr');
  await otvori(page, 'Naljepnice');
  const adresa = await page.evaluate(() => ADRESA.replace(/^https?:\/\//, ''));
  await expect(page.locator('#view')).toContainText('Adresa u QR kodu: ' + adresa);
  await expect(page.locator('#view')).not.toContainText('privremena adresa');   // testni poslužitelj nije na github.io
  expect(await page.evaluate(() => [privremenaAdresa('cvedrana.github.io'), privremenaAdresa('zaduzi.se'), privremenaAdresa('127.0.0.1')]))
    .toEqual([true, false, false]);
  expect(greske).toEqual([]);
});
