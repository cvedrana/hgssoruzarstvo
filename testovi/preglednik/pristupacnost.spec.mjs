import { test, expect } from '@playwright/test';
import { prijavi } from './pomoc.mjs';

// Korak 55: čitač zaslona i tipkovnica.

test('list ima ime iz naslova, a QR kôd ima opis', async ({ page }) => {
  await prijavi(page, 'oruzar@test.hr');
  await page.evaluate(() => openItem('ZB-UZE-001'));
  const sheet = page.locator('#sheet');
  await expect(sheet).toBeVisible();
  const ime = await page.evaluate(() => {
    const s = document.getElementById('sheet'), id = s.getAttribute('aria-labelledby');
    return id && document.getElementById(id) ? document.getElementById(id).textContent : null;
  });
  expect(ime).toBe(await page.locator('#sheet .sheet-h h3').textContent());
  await expect(sheet).toHaveAccessibleName(ime);
  const qr = page.locator('#sheet svg.qr');
  if (await qr.count()) await expect(qr.first()).toHaveAttribute('aria-label', /QR/);
});

test('prvi Tab nudi Preskoči na sadržaj, a Enter vodi na sadržaj', async ({ page }) => {
  await prijavi(page, 'oruzar@test.hr');
  // Prvo što tipkovnica može dobiti u dokumentu je poveznica za preskakanje.
  const prvi = await page.evaluate(() => [...document.querySelectorAll('a[href], button, input, select, textarea, [tabindex]')]
    .find((e) => e.tabIndex >= 0 && !e.disabled && e.getClientRects().length)?.className);
  expect(prvi).toBe('preskoci');
  const p = page.locator('a.preskoci');
  await p.focus();
  await expect(p).toBeInViewport();
  await expect(p).toHaveText('Preskoči na sadržaj');
  await page.keyboard.press('Enter');
  await expect(page.locator('#view')).toBeFocused();
});

test('karta: razmaknica na polici odabire mjesto kao i Enter', async ({ page }) => {
  await prijavi(page, 'oruzar@test.hr');
  await page.evaluate(() => go('karta'));
  const g = page.locator('.karta g[role="button"]').first();
  await g.focus();
  await page.keyboard.press(' ');
  expect(await page.evaluate(() => KARTA.sel)).not.toBe('');
});

test('Zona 0: stavke na početnoj su gumbi do kojih se dolazi tipkovnicom', async ({ page }) => {
  await prijavi(page, 'oruzar@test.hr');
  const li = page.locator('.hero li');
  test.skip(!(await li.count()), 'u probnim podacima Zona 0 je spremna');
  await expect(li.first()).toHaveAttribute('role', 'button');
  await expect(li.first()).toHaveAttribute('tabindex', '0');
});

test('podnožje u tamnoj temi ima dovoljan kontrast (4,5 : 1)', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await prijavi(page, 'oruzar@test.hr');
  const omjer = await page.evaluate(() => {
    const rgb = (c) => c.match(/\d+(\.\d+)?/g).slice(0, 3).map(Number);
    const L = (c) => { const [r, g, b] = rgb(c).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
      return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
    const dno = document.querySelector('.dno');
    const a = L(getComputedStyle(dno).color), b = L(getComputedStyle(document.body).backgroundColor);
    return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
  });
  expect(omjer).toBeGreaterThanOrEqual(4.5);
});

test('izvještaj na mobitelu kaže da se tablica pomiče vodoravno', async ({ page }) => {
  await prijavi(page, 'oruzar@test.hr');
  await page.evaluate(() => { document.getElementById('view').innerHTML = izvList('Proba', '', '<table class="izv-t"></table>'); });
  await expect(page.locator('.izv-klizi')).toBeVisible();
});
