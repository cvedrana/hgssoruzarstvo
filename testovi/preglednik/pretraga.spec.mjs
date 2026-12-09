import { test, expect } from '@playwright/test';
import { prijavi, otvori, pratiGreske } from './pomoc.mjs';

// Pretraga opreme (korak 36 plana): ne crta cijeli zaslon na svako slovo, nego nakon kratke stanke osvježi samo popis.
// Polje za pretragu ostaje isto, pa se tipkovnica, kursor i prijedlozi na mobitelu ne prekidaju.
test('pretraga osvježava samo popis, a polje za pretragu ostaje isto', async ({ page }) => {
  const greske = pratiGreske(page);
  await prijavi(page, 'oruzar@test.hr');
  await otvori(page, 'Oprema');
  const polje = page.locator('#view input.search');
  await polje.click();
  await page.keyboard.type('P');                                  // iz prikaza po vrstama prelazi u popis
  await expect(page.locator('#view .lista')).toBeVisible();
  await page.evaluate(() => {
    window.__polje = document.querySelector('#view input.search'); window.__crtanja = 0;
    const r = window.render; window.render = (...a) => { window.__crtanja++; return r(...a); };
  });
  await page.keyboard.type('etzl Duo', { delay: 30 });
  await expect(page.locator('#view .lista')).toContainText('Petzl Duo S Headlamp');
  await expect(page.locator('#view .lista')).not.toContainText('Edelrid');
  expect(await page.evaluate(() => window.__crtanja)).toBe(0);
  expect(await page.evaluate(() => window.__polje === document.querySelector('#view input.search'))).toBe(true);
  await expect(polje).toHaveValue('Petzl Duo');
  await expect(polje).toBeFocused();
  // prazna pretraga vraća prikaz po vrstama spašavanja (cijeli zaslon), a fokus ostaje u pretrazi
  await page.keyboard.press('ControlOrMeta+a');
  await page.keyboard.press('Backspace');
  await expect(page.locator('#view .lista')).toHaveCount(0);
  await expect(page.locator('#view input.search')).toBeFocused();
  await expect(page.locator('#view input.search')).toHaveValue('');
  expect(greske).toEqual([]);
});

test('dodir na drugi gumb odmah nakon tipkanja: fokus ne skače natrag u pretragu (pregled PR-a #72)', async ({ page }) => {
  await prijavi(page, 'oruzar@test.hr');
  await otvori(page, 'Oprema');
  const polje = page.locator('#view input.search');
  await polje.click();
  await page.keyboard.type('Pet');
  await expect(page.locator('#view .lista')).toBeVisible();
  await page.waitForTimeout(300);
  await page.keyboard.type('z');                                                           // još jedno slovo...
  await page.locator('#view').getByRole('button', { name: 'Poništi filtre' }).click();     // ...i odmah Poništi filtre
  await page.waitForTimeout(400);
  expect(await page.evaluate(() => !!document.activeElement && document.activeElement.matches('input.search'))).toBe(false);
});
