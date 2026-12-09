import { test, expect } from '@playwright/test';
import { prijavi, pratiGreske } from './pomoc.mjs';

// Korak 43: polja koja član ispunjava imaju najveću duljinu kao i baza (opis prijave 450, jer baza uz njega sprema i vrstu
// oštećenja, ukupno najviše 500; svrha 200, razlog za robu 300), pa preduga poruka ne stiže do baze.
test('opis prijave, svrha zadužnice i razlog za robu imaju najveću duljinu', async ({ page }) => {
  const greske = pratiGreske(page);
  await prijavi(page, 'clan@test.hr');
  await page.evaluate(() => openItem('ZB-RAS-001'));
  await page.locator('#sheet').getByRole('button', { name: 'Prijavi oštećenje' }).click();
  await expect(page.locator('#g_opis')).toHaveAttribute('maxlength', '450');
  await page.locator('#g_opis').fill('x'.repeat(600));
  expect((await page.locator('#g_opis').inputValue()).length).toBe(450);
  await page.evaluate(() => { kosDodaj(['ZB-RAS-001']); otvoriZaduznicu(); });
  await expect(page.locator('#k_svrha')).toHaveAttribute('maxlength', '200');
  await page.evaluate(() => { closeSheet(); zatraziRobuForm(); });
  await expect(page.locator('#r_razlog')).toHaveAttribute('maxlength', '300');
  expect(greske).toEqual([]);
});
