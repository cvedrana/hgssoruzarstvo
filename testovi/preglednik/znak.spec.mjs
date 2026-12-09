import { test, expect } from '@playwright/test';
import { prijavi, otvori, pratiGreske } from './pomoc.mjs';

// Znak HGSS-a umjesto slova "HGSS" u kvadratu (zaglavlje, prijava i glava izvještaja). Prijava ima isti red kao aplikacija:
// znak i naziv su na nebu, ispod je obris planine, a obrazac je na tlu, pri vrhu zaslona i bez okvira sa sjenom.
const ucitana = (page, sel) => page.locator(sel).evaluate((s) => s.complete && s.naturalWidth > 0);

test('prijava: znak i naziv na nebu, obris, pa obrazac na tlu', async ({ page }) => {
  const greske = pratiGreske(page);
  await page.goto('/');
  await expect(page.locator('#p_email')).toBeVisible();
  await expect(page.locator('#prijava img.prijava-logo')).toHaveAttribute('alt', 'Znak HGSS-a');
  await expect.poll(() => ucitana(page, '#prijava img.prijava-logo')).toBe(true);
  const [glava, greben, obrazac] = await Promise.all(['#prijava .prijava-glava', '#prijava .greben', '#prijava .prijava-box']
    .map((s) => page.locator(s).evaluate((e) => e.getBoundingClientRect().toJSON())));
  expect(glava.bottom).toBeLessThanOrEqual(greben.top + 1);
  expect(obrazac.top).toBeGreaterThanOrEqual(greben.bottom - 1);
  // cijeli obrazac stane u gornje dvije trećine zaslona, iznad tipkovnice
  const gumb = await page.locator('#p_gumb').evaluate((e) => e.getBoundingClientRect().bottom);
  expect(gumb).toBeLessThan(page.viewportSize().height * 2 / 3);
  expect(await page.locator('#prijava .prijava-box').evaluate((e) => getComputedStyle(e).boxShadow)).toBe('none');
  expect(greske).toEqual([]);
});

test('zaglavlje: znak HGSS-a je slika, učitana i bez slova pokraj nje', async ({ page }) => {
  const greske = pratiGreske(page);
  await prijavi(page, 'clan@test.hr');
  await expect(page.locator('header img.badge')).toHaveAttribute('alt', 'Znak HGSS-a');
  await expect.poll(() => ucitana(page, 'header img.badge')).toBe(true);
  await expect(page.locator('header')).not.toContainText('HGSS');
  expect(greske).toEqual([]);
});

test('izvještaj: u glavi je znak HGSS-a, a ne nacrtana slova', async ({ page }) => {
  const greske = pratiGreske(page);
  await prijavi(page, 'oruzar@test.hr');
  await otvori(page, 'Izvještaji');
  await page.locator('#iz_vrsta').selectOption('inventar');
  await page.getByRole('button', { name: 'Prikaži' }).click();
  await expect(page.locator('#izv .izv-glava img.izv-znak')).toBeVisible();
  await expect.poll(() => ucitana(page, '#izv .izv-glava img.izv-znak')).toBe(true);
  await expect(page.locator('#izv .izv-glava svg')).toHaveCount(0);
  expect(greske).toEqual([]);
});
