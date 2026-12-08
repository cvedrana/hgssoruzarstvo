import { test, expect } from '@playwright/test';
import { prijavi, otvori, pratiGreske } from './pomoc.mjs';

// Hrvatski bez zapinjanja (korak 26 plana): zadužnica koja čeka ne piše "Odobrena", a oznake uz polja slažu se s njima.
test('zadužnica koja čeka: trenutni korak je "Čeka odobrenje", ne "Odobrena"', async ({ page }) => {
  const greske = pratiGreske(page);
  await prijavi(page, 'clan@test.hr');
  await otvori(page, 'Oprema');
  await page.locator('#view input.search').fill('Duo S');
  await page.getByRole('button', { name: 'Dodaj na zadužnicu', exact: true }).first().click();
  await page.locator('#kos').getByRole('button', { name: 'Otvori' }).click();
  await expect(page.locator('#sheet')).toContainText('Fotografija (nije obavezna)');
  await expect(page.locator('#sheet')).toContainText('Ako je oružar u stanici, opremu preuzimaš kad odobri.');
  await page.locator('#k_svrha').fill('Vježba');
  await page.locator('#k_izdaj').click();
  await otvori(page, 'Početna');   // član vidi svoju zadužnicu na Početnoj
  const kartica = page.locator('#view .card').filter({ has: page.locator('.korak3') }).first();
  await expect(kartica.locator('.korak3 li.sad')).toHaveText('Čeka odobrenje');
  await expect(kartica.locator('.korak3')).not.toContainText('Odobrena');
  await kartica.getByRole('button', { name: 'Otkaži' }).click();          // zahtjev se povlači, baza ostaje kakva je bila
  await page.locator('#sheet').getByRole('button', { name: 'Otkaži zahtjev' }).click();
  await expect(page.locator('#view .korak3')).toHaveCount(0);
  expect(greske).toEqual([]);
});
