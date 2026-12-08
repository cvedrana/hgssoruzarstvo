import { test, expect } from '@playwright/test';
import { prijavi, otvori, pratiGreske, poruka } from './pomoc.mjs';

// Bez unaprijed odabranih osoba (korak 20 plana): "Kome" i "Član" počinju s "Odaberi člana…",
// gumb ponavlja izbor, a "Isprazni" se može poništiti.
test('zadužnica: nitko nije unaprijed odabran, gumb ponavlja izbor, Isprazni se može poništiti', async ({ page }) => {
  const greske = pratiGreske(page);
  await prijavi(page, 'oruzar@test.hr');
  await otvori(page, 'Oprema');
  await page.locator('#view input.search').fill('Duo S');
  await page.getByRole('button', { name: 'Dodaj na zadužnicu', exact: true }).first().click();
  await page.locator('#kos').getByRole('button', { name: 'Otvori' }).click();
  const sheet = page.locator('#sheet'), gumb = sheet.locator('#k_izdaj');
  await expect(page.locator('#k_clan')).toHaveValue('');
  await expect(gumb).toHaveText('Izdaj · 1 komad');
  await gumb.click();
  await expect(page.locator('#k_clan_gr')).toHaveText('Odaberi kome se izdaje.');   // poruka uz polje
  await page.locator('#k_clan').selectOption({ label: 'Ana Članica' });
  await expect(gumb).toHaveText('Izdaj · 1 komad · Ana Članica');
  await sheet.getByRole('button', { name: 'Isprazni' }).click();
  await expect(page.locator('.toast').filter({ hasText: 'Zadužnica je ispražnjena.' })).toBeVisible();
  await expect(page.locator('.toasti')).toHaveAttribute('aria-live', 'polite');   // čitač zaslona čuje poruku
  const ponisti = page.locator('.toast').getByRole('button', { name: 'Poništi' });
  await expect(ponisti).toBeFocused();                                             // fokus ne pada na dno stranice
  await page.evaluate(() => { KOS.push('ZB-UZE-001'); kosSpremi(); });             // u međuvremenu dodano
  await ponisti.click();
  await expect(sheet).toContainText('Nova zadužnica');
  expect(await page.evaluate(() => KOS.length)).toBe(2);                           // vraćeno ispražnjeno, dodano ostaje
  await page.evaluate(() => { KOS = KOS.filter((id) => id !== 'ZB-UZE-001'); kosSpremi(); otvoriZaduznicu(); });
  await expect(gumb).toHaveText('Izdaj · 1 komad · Ana Članica');   // vraćeni su i komadi i odabir
  await sheet.getByRole('button', { name: 'Isprazni' }).click();
  expect(greske).toEqual([]);
});

test('izdavanje robe: član nije unaprijed odabran, gumb ponavlja izbor', async ({ page }) => {
  const greske = pratiGreske(page);
  await prijavi(page, 'oruzar@test.hr');
  await otvori(page, 'Roba');
  await page.locator('#view').getByRole('button', { name: 'Izdaj robu' }).first().click();
  const gumb = page.locator('#r_izdaj');
  await expect(page.locator('#r_clan')).toHaveValue('');
  await expect(gumb).toHaveText('Izdaj · 1 komad');
  await gumb.click();
  await expect(page.locator('#r_clan_gr')).toHaveText('Odaberi kome se izdaje.');
  await page.locator('#r_clan').selectOption({ label: 'Ana Članica' });
  await page.locator('#r_kol').fill('2');
  await expect(gumb).toHaveText('Izdaj · 2 komada · Ana Članica');
  expect(greske).toEqual([]);
});
