import { test, expect } from '@playwright/test';
import { prijavi, otvori, pratiGreske } from './pomoc.mjs';

// Izvještaji za ispis: inventar i zaduženja u razdoblju; na papiru taman tekst na bijelom i bez obrasca.
test('oružar radi izvještaje i ispisuje ih', async ({ page }) => {
  const greske = pratiGreske(page);
  await prijavi(page, 'oruzar@test.hr');
  await otvori(page, 'Izvještaji');
  await page.locator('#iz_vrsta').selectOption('inventar');
  await page.getByRole('button', { name: 'Prikaži' }).click();
  const list = page.locator('#izv .izvjestaj');
  await expect(list).toContainText('Inventar opreme');
  await expect(list).toContainText('Ukupno: 10 komada');
  await expect(list).toContainText('HGSS Stanica Zlatar Bistrica');
  await page.locator('#iz_vrsta').selectOption('zaduzenja');
  await page.getByRole('button', { name: 'Prikaži' }).click();
  await expect(page.locator('#izv .izvjestaj h2')).toContainText('Zaduženja od');
  await expect(page.getByRole('button', { name: 'Ispiši ili spremi PDF' })).toBeVisible();
  await page.emulateMedia({ media: 'print' });
  expect(await page.evaluate(() => getComputedStyle(document.querySelector('.izvjestaj')).color)).toBe('rgb(22, 33, 27)');
  await expect(page.locator('.card.noprint').first()).toBeHidden();
  await expect(page.locator('#izv .izvjestaj')).toBeVisible();
  expect(greske).toEqual([]);
});
