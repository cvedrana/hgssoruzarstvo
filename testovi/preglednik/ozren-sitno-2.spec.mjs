import { test, expect } from '@playwright/test';
import { prijavi, otvori, pratiGreske } from './pomoc.mjs';

test.use({ serviceWorkers: 'block' });
// Korak 63 (drugi dio): pitanje prije zatvaranja obrasca s izmjenama, pretraga i kategorija na Pregledima, poredak po dostupnosti.

test('obrazac s izmjenama pita prije zatvaranja, a bez izmjena se zatvara odmah', async ({ page }) => {
  const greske = pratiGreske(page);
  await prijavi(page, 'oruzar@test.hr');
  await page.evaluate(() => urediForm('ZB-UZE-001'));
  const sheet = page.locator('#sheet');
  await page.keyboard.press('Escape');                         // bez izmjena: zatvara se
  await expect(page.locator('#ov')).not.toHaveClass(/\bon\b/);
  await page.evaluate(() => urediForm('ZB-UZE-001'));
  await sheet.locator('#f_nap').fill('Nova napomena');
  await page.keyboard.press('Escape');
  await expect(sheet.locator('#odbaci_izmjene')).toContainText('Izmjene nisu spremljene');
  await sheet.getByRole('button', { name: 'Nastavi uređivati' }).click();
  await expect(sheet.locator('#f_nap')).toHaveValue('Nova napomena');   // upisano je ostalo
  await sheet.locator('.sheet-h .x').click();
  await sheet.getByRole('button', { name: 'Odbaci izmjene' }).click();
  await expect(page.locator('#ov')).not.toHaveClass(/\bon\b/);
  expect(greske).toEqual([]);
});

test('Pregledi: pretraga i kategorija suze popis', async ({ page }) => {
  await prijavi(page, 'oruzar@test.hr');
  await otvori(page, 'Pregledi');
  await page.locator('#preg_filtar').click();   // sva sigurnosna oprema
  const redovi = page.locator('#view table tbody tr');
  const sve = await redovi.count();
  await page.locator('#preg_q').fill('Edelrid');
  await expect(page.locator('#preg_q')).toBeFocused();
  await expect(redovi).toHaveCount(2);
  await expect(page.locator('#view table tbody')).not.toContainText('Beal');
  await page.locator('#preg_q').fill('');
  await expect(redovi).toHaveCount(sve);
  await page.locator('#preg_kat').selectOption('KAC');
  await expect(redovi.first()).toContainText('Helmet');
  expect(await redovi.count()).toBeLessThan(sve);
});

test('Oprema: poredak „Dostupno prvo“ stavlja dostupne komade na vrh', async ({ page }) => {
  await prijavi(page, 'oruzar@test.hr');
  await page.evaluate(() => { const i = byId('ZB-RAS-001'); i.status = 'NA SERVISU'; });   // jedan nedostupan, prvi po nazivu
  await otvori(page, 'Oprema');
  await page.locator('#view input.search').fill('Petzl');   // popis umjesto prikaza po vrstama
  const dostupni = () => page.locator('#view .red.gr').evaluateAll((e) => e.map((x) => Number(x.dataset.dost) > 0));
  await page.locator('#opr_poredak').selectOption('dostupno');
  const d = await dostupni();
  expect(d).toContain(true);
  expect(d).toContain(false);
  expect(d.slice(d.indexOf(false)).every((x) => !x)).toBe(true);   // nakon prvog nedostupnog nema dostupnih
});
