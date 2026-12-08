import { test, expect } from '@playwright/test';
import { prijavi, pratiGreske } from './pomoc.mjs';

const ULOGE = [
  { email: 'oruzar@test.hr', kartice: ['Početna', 'Oprema', 'Zadužnice', 'Roba', 'Pregledi', 'Nabava i rokovi', 'Naljepnice', 'Članovi', 'Vrijednost'] },
  { email: 'procelnik@test.hr', kartice: ['Početna', 'Oprema', 'Zadužnice', 'Roba', 'Pregledi', 'Nabava i rokovi', 'Članovi'] },
  { email: 'clan@test.hr', kartice: ['Početna', 'Oprema', 'Moje zadužnice', 'Roba'], nema: ['Pregledi', 'Nabava i rokovi', 'Članovi', 'Vrijednost'] },
];

for (const u of ULOGE) {
  test(`${u.email}: sve kartice se otvaraju bez greške`, async ({ page }) => {
    const greske = pratiGreske(page);
    await page.setViewportSize({ width: 1280, height: 900 });
    await prijavi(page, u.email);
    const nav = page.locator('#nav');
    for (const k of u.kartice) {
      await nav.getByRole('button', { name: new RegExp(`^${k}`) }).click();
      await expect(nav.getByRole('button', { name: new RegExp(`^${k}`) })).toHaveClass(/on/);
      await expect(page.locator('#view')).not.toBeEmpty();
    }
    await expect(page.locator('#probni')).not.toContainText('Baza je starija');
    for (const k of u.nema || []) {
      await expect(nav.getByRole('button', { name: new RegExp(`^${k}`) })).toHaveCount(0);
    }
    expect(greske).toEqual([]);
  });
}

test('mobitel: donja traka i izbornik Više', async ({ page }) => {
  const greske = pratiGreske(page);
  await prijavi(page, 'oruzar@test.hr');
  await expect(page.locator('#tabbar')).toBeVisible();
  await page.locator('#tabbar').getByRole('button', { name: /^Više/ }).click();
  await expect(page.locator('#sheet').getByRole('button', { name: /^Pregledi/ })).toBeVisible();
  const sirina = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(sirina, 'stranica se ne smije širiti vodoravno').toBeLessThanOrEqual(1);
  expect(greske).toEqual([]);
});

test('kriva lozinka daje jasnu poruku', async ({ page }) => {
  await page.goto('/');
  await page.locator('#p_email').fill('clan@test.hr');
  await page.locator('#p_loz').fill('kriva-lozinka');
  await page.locator('#p_gumb').click();
  await expect(page.locator('#prijava')).toContainText(/lozink/i);
  await expect(page.locator('#app')).toBeHidden();
});

test('osoba izvan popisa članova ne ulazi', async ({ page }) => {
  await page.goto('/');
  await page.locator('#p_email').fill('nepoznat@test.hr');
  await page.locator('#p_loz').fill('lozinka-za-testove');
  await page.locator('#p_gumb').click();
  await expect(page.locator('#prijava')).toContainText(/nije na popisu/i);
  await expect(page.locator('#app')).toBeHidden();
});

test('oružar vidi upozorenje kad je baza starija od aplikacije', async ({ page }) => {
  await prijavi(page, 'oruzar@test.hr');
  await page.evaluate(() => { POST.verzija_sheme = 20200101; render(); });
  await expect(page.locator('#probni')).toContainText('Baza je starija od aplikacije');
});
