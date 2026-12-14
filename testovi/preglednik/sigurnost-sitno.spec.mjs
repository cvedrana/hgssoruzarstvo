import { test, expect } from '@playwright/test';
import { prijavi, LOZINKA } from './pomoc.mjs';

test.use({ serviceWorkers: 'block' });
// Korak 68: poveznica s prijavom drugog računa ne prebacuje uređaj bez pitanja; istekla ili opozvana prijava briše
// podatke spremljene na uređaju.

test('poveznica s prijavom drugog računa pita prije prebacivanja', async ({ page }) => {
  await prijavi(page, 'clan@test.hr');
  const tuda = await page.evaluate(async (l) => authPoziv('token?grant_type=password', { email: 'oruzar@test.hr', password: l }), LOZINKA);
  await page.goto('about:blank');   // poveznica iz e-pošte otvara stranicu iznova
  await page.goto('/#access_token=' + tuda.access_token + '&refresh_token=' + tuda.refresh_token + '&expires_in=3600&token_type=bearer');
  const sheet = page.locator('#sheet');
  await expect(sheet).toContainText('Prijava na drugi račun');
  await expect(sheet).toContainText('oruzar@test.hr');
  await expect.poll(() => page.evaluate(() => (typeof JA !== 'undefined' && JA ? JA.email : null))).toBe('clan@test.hr');   // još uvijek ista prijava
  await sheet.getByRole('button', { name: 'Prijavi drugi račun' }).click();
  await expect.poll(() => page.evaluate(() => (typeof JA !== 'undefined' && JA ? JA.email : null))).toBe('oruzar@test.hr');
});

test('poveznica s istim računom prijavljuje bez pitanja (poveznica iz e-pošte)', async ({ page }) => {
  await prijavi(page, 'clan@test.hr');
  const ista = await page.evaluate(async (l) => authPoziv('token?grant_type=password', { email: 'clan@test.hr', password: l }), LOZINKA);
  await page.goto('about:blank');
  await page.goto('/#access_token=' + ista.access_token + '&refresh_token=' + ista.refresh_token + '&expires_in=3600&token_type=bearer');
  await expect(page.locator('#app')).toBeVisible();
  await expect(page.locator('#sheet')).not.toContainText('Prijava na drugi račun');
});

test('istekla ili opozvana prijava briše podatke spremljene na uređaju', async ({ page }) => {
  await prijavi(page, 'oruzar@test.hr');
  await expect.poll(() => page.evaluate(() => !!localStorage.getItem('oruzarna_podaci_v1'))).toBe(true);
  await page.evaluate(() => greska(nijePrijavljen()));
  await expect(page.locator('#prijava')).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('oruzarna_podaci_v1'))).toBeNull();
});
