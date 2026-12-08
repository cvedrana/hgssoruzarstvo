import { test, expect } from '@playwright/test';
import { prijavi, otvori, pratiGreske } from './pomoc.mjs';

// Natrag na Androidu (korak 21 plana): zatvara otvorenu karticu, s druge kartice vraća na Početnu,
// a ne izlazi iz aplikacije. Zatvaranje gumbom ne ostavlja suvišan korak u povijesti.
const natrag = (page) => page.evaluate(() => new Promise((r) => { addEventListener('popstate', () => setTimeout(r, 50), { once: true }); history.back(); }));

test('Natrag zatvara karticu komada, pa vraća na Početnu, a aplikacija ostaje otvorena', async ({ page }) => {
  const greske = pratiGreske(page);
  await prijavi(page, 'oruzar@test.hr');
  await otvori(page, 'Oprema');
  await page.locator('#view input.search').fill('Edelrid');
  await page.locator('#view .red.gr').first().click();
  await expect(page.locator('#ov')).toHaveClass(/on/);
  await natrag(page);
  await expect(page.locator('#ov')).not.toHaveClass(/on/);
  await expect(page.locator('#view input.search')).toBeVisible();   // i dalje na Opremi
  await natrag(page);
  await expect(page.locator('#view .posao').first()).toBeVisible();   // Početna
  await expect(page.locator('#app')).toBeVisible();
  expect(greske).toEqual([]);
});

test('kartica zatvorena gumbom ne ostavlja korak u povijesti', async ({ page }) => {
  await prijavi(page, 'oruzar@test.hr');
  await otvori(page, 'Oprema');
  await page.locator('#view input.search').fill('Edelrid');
  await page.locator('#view .red.gr').first().click();
  await page.locator('#sheet button.x').first().click();
  await expect(page.locator('#ov')).not.toHaveClass(/on/);
  await natrag(page);
  await expect(page.locator('#view .posao').first()).toBeVisible();   // jedan Natrag: ravno na Početnu
  await expect(page.locator('#ov')).not.toHaveClass(/on/);
});

test('list koji zamijeni drugi list zatvara se jednim Natrag', async ({ page }) => {
  await prijavi(page, 'oruzar@test.hr');
  await page.evaluate(() => { openItem('ZB-UZE-001'); });
  await page.locator('#sheet').getByRole('button', { name: 'Uredi' }).click();   // drugi list u istom unosu povijesti
  await expect(page.locator('#sheet')).toContainText('Uredi opremu');
  await natrag(page);
  await expect(page.locator('#ov')).not.toHaveClass(/on/);
  await expect(page.locator('#app')).toBeVisible();
});
