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

test('kad mreža zapne, instalirana aplikacija se ipak otvara iz spremljenog za nekoliko sekundi', async ({ page }) => {
  test.setTimeout(60_000);
  await prijavi(page, 'clan@test.hr');
  await expect.poll(() => page.evaluate(async () => {
    const k = await caches.keys();
    return k.length ? (await (await caches.open(k[0])).keys()).length : 0;
  }), { timeout: 15_000 }).toBeGreaterThan(20);
  // jedna crtica signala: stranica i datoteke bez oznake verzije ne stižu (ni greška ni odgovor)
  await page.request.post('/test/visi', { data: { putovi: ['/', '/config.js', '/fonts/fonts.css', '/manifest.webmanifest'] } });
  try {
    const t0 = Date.now();
    await page.reload({ timeout: 15_000 });
    await expect(page.locator('#app')).toBeVisible({ timeout: 5_000 });
    expect(Date.now() - t0).toBeLessThan(8_000);
    await otvori(page, 'Oprema');
    await page.locator('#view input.search').fill('Edelrid');
    await expect(page.locator('#view')).toContainText('Edelrid Performance Static');
  } finally {
    await page.request.post('/test/visi', { data: { putovi: [] } });
  }
});

test('odjava briše spremljene podatke s uređaja', async ({ page }) => {
  await prijavi(page, 'clan@test.hr');
  expect(await page.evaluate(() => !!localStorage.getItem('oruzarna_podaci_v1'))).toBe(true);
  await page.evaluate(() => odjavaSad());
  await expect(page.locator('#p_email')).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('oruzarna_podaci_v1'))).toBeNull();
});
