import { test, expect } from '@playwright/test';
import { prijavi, otvori, pratiGreske } from './pomoc.mjs';

// Član uz novu zadužnicu doda fotografiju pa je makne. Do 8. 12. × nije micao fotografiju:
// dvije funkcije zvale su se kosMakni, pa je jedna tiho zamijenila drugu (testovi/statika/skripte.test.mjs).
const SLIKA = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');

test('član dodaje fotografiju uz novu zadužnicu i miče je', async ({ page }) => {
  const greske = pratiGreske(page);
  await prijavi(page, 'clan@test.hr');
  await otvori(page, 'Oprema');
  await page.locator('#view input.search').fill('Duo S');
  await page.getByRole('button', { name: 'Dodaj na zadužnicu', exact: true }).first().click();
  await page.locator('#kos').getByRole('button', { name: 'Otvori' }).click();
  const sheet = page.locator('#sheet');
  await sheet.locator('.slizb input[type=file]').setInputFiles({ name: 'oprema.png', mimeType: 'image/png', buffer: SLIKA });
  await expect(sheet.locator('.slizb-i img')).toHaveCount(1);
  await sheet.getByRole('button', { name: 'Makni fotografiju' }).click();
  await expect(sheet.locator('.slizb-i img')).toHaveCount(0);
  expect(greske).toEqual([]);
});

// Korak 69: kad se zapis fotografije ne upiše, prenesena datoteka se briše (da ne ostane u spremištu bez zapisa).
test('fotografija bez zapisa briše se iz spremišta', async ({ page }) => {
  await prijavi(page, 'clan@test.hr');
  await page.route('**/rest/v1/zaduznice_slike', (r) => r.request().method() === 'POST'
    ? r.fulfill({ status: 403, contentType: 'application/json', body: JSON.stringify({ message: 'new row violates row-level security policy' }) }) : r.continue());
  const [brisanje] = await Promise.all([
    page.waitForRequest((r) => r.method() === 'DELETE' && r.url().includes('/storage/v1/object/zaduznice/')),
    page.evaluate(() => posaljiSlike('11111111-2222-4333-8444-555555555555', 'UZETO', [{ blob: new Blob(['x'], { type: 'image/jpeg' }) }]).catch(() => {}))]);
  expect(brisanje.url()).toContain('/11111111-2222-4333-8444-555555555555/uzeto-');
});
