import { test, expect } from '@playwright/test';
import { prijavi, otvori, pratiGreske } from './pomoc.mjs';

// Dobre ideje iz Ozrenove aplikacije (korak 27 plana): fokus ide u list i vraća se na ono što ga je otvorilo,
// Tab ne izlazi iz lista, aktivna kartica ima aria-current, a datum se piše i riječima kad mobitel nije na hrvatskom.
test('fokus ulazi u list, Tab ostaje u njemu, a Escape vraća fokus na redak koji ga je otvorio', async ({ page }) => {
  const greske = pratiGreske(page);
  await prijavi(page, 'oruzar@test.hr');
  await otvori(page, 'Oprema');
  await page.locator('#view input.search').fill('Edelrid');
  const redak = page.locator('#view .red.gr').first();
  await redak.focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#ov')).toHaveClass(/on/);
  expect(await page.evaluate(() => document.getElementById('sheet').contains(document.activeElement))).toBe(true);
  for (let i = 0; i < 25; i++) {
    await page.keyboard.press('Tab');
    expect(await page.evaluate(() => document.getElementById('sheet').contains(document.activeElement))).toBe(true);
  }
  await page.keyboard.press('Escape');
  await expect(page.locator('#ov')).not.toHaveClass(/on/);
  await expect(redak).toBeFocused();
  await expect(page.locator('#tabbar button[aria-current="page"]')).toContainText('Oprema');
  expect(greske).toEqual([]);
});

test.describe('mobitel koji nije na hrvatskom', () => {
  test.use({ locale: 'en-US' });
  test('uz polje za datum piše datum riječima', async ({ page }) => {
    await prijavi(page, 'oruzar@test.hr');
    await page.evaluate(() => openItem('ZB-UZE-001'));
    await page.locator('#sheet').getByRole('button', { name: 'Prijavi oštećenje' }).click();
    await page.locator('#g_dat').fill('2026-12-09');
    await expect(page.locator('#g_dat + .dat-hr')).toHaveText('srijeda, 9. prosinca 2026.');
  });
});
