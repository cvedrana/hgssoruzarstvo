import { test, expect } from '@playwright/test';
import { prijavi, otvori } from './pomoc.mjs';

test('bez signala: aplikacija se otvara sa zadnjim podacima i jasno to kaže', async ({ page, context }) => {
  test.setTimeout(60_000);
  await prijavi(page, 'clan@test.hr');
  // service worker se registrira nakon prijave i spremi aplikaciju
  await expect.poll(() => page.evaluate(async () => {
    const k = await caches.keys();
    return k.length ? (await (await caches.open(k[0])).keys()).length : 0;
  }), { timeout: 15_000 }).toBeGreaterThan(20);

  await context.setOffline(true);
  await page.reload();
  await expect(page.locator('#app')).toBeVisible();
  await expect(page.locator('#probni')).toContainText('Nema veze');
  await expect(page.locator('#probni')).toContainText('Izmjene se ne mogu spremiti');
  await otvori(page, 'Oprema');
  await page.locator('#view input.search').fill('Edelrid');
  await expect(page.locator('#view')).toContainText('Edelrid Performance Static');

  // kad se veza vrati, aplikacija se sama osvježi (događaj "online" ili pokušaj svakih 20 s)
  await context.setOffline(false);
  await expect(page.locator('#probni')).not.toContainText('Nema veze', { timeout: 25_000 });
});

test('odjava briše spremljene podatke s uređaja', async ({ page }) => {
  await prijavi(page, 'clan@test.hr');
  expect(await page.evaluate(() => !!localStorage.getItem('oruzarna_podaci_v1'))).toBe(true);
  await page.evaluate(() => odjavaSad());
  await expect(page.locator('#p_email')).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('oruzarna_podaci_v1'))).toBeNull();
});
