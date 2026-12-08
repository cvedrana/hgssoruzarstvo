import { test, expect } from '@playwright/test';
import { prijavi, otvori, pratiGreske } from './pomoc.mjs';

// Poruke (korak 24 plana): greška stoji uz polje koje fali, uspjeh se vidi iznad donje trake s kvačicom,
// a "Na servis" greškom poništava se jednim dodirom (osim sigurnosne opreme, koja sa servisa izlazi pregledom).
const kontrast = (page, sel) => page.locator(sel).first().evaluate((e) => {
  const rgb = (s) => (s.match(/[\d.]+/g) || []).map(Number).slice(0, 3);
  const lum = ([r, g, b]) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
  const s = getComputedStyle(e), a = lum(rgb(s.color)), b = lum(rgb(s.backgroundColor));
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
});

test('greška stoji uz polje: polje je označeno i u fokusu, a poruka nestaje kad se upiše', async ({ page }) => {
  const greske = pratiGreske(page);
  await prijavi(page, 'oruzar@test.hr');
  await page.evaluate(() => openItem('ZB-UZE-001'));
  await page.locator('#sheet').getByRole('button', { name: 'Prijavi oštećenje' }).click();
  await page.locator('#sheet').getByRole('button', { name: 'Prijavi i stavi u karantenu' }).click();
  const opis = page.locator('#g_opis'), gr = page.locator('#g_opis_gr');
  await expect(gr).toHaveText('Opiši što se dogodilo.');
  await expect(opis).toHaveAttribute('aria-invalid', 'true');
  await expect(opis).toHaveAttribute('aria-describedby', /g_opis_gr/);
  await expect(opis).toBeFocused();
  await expect(page.locator('.toast')).toHaveCount(0);   // ne i poruka na dnu
  await opis.fill('Pao s police');
  await expect(gr).toHaveCount(0);
  await expect(opis).not.toHaveAttribute('aria-invalid', 'true');
  // dok je list otvoren, poruka iz baze stoji na vrhu i ne prekriva gumbe na dnu lista
  await page.evaluate(() => toast('Nema veze s bazom.', 'bad'));
  const [t, gumb] = await Promise.all([page.locator('.toast.t-bad').evaluate((e) => e.getBoundingClientRect().toJSON()),
    page.locator('#sheet').getByRole('button', { name: 'Prijavi i stavi u karantenu' }).evaluate((e) => e.getBoundingClientRect().toJSON())]);
  expect(t.bottom).toBeLessThan(gumb.top);

  // obrazac člana: prazno ime i neispravna adresa svaka ima svoju poruku
  await page.locator('#sheet button.x').first().click();
  await otvori(page, 'Članovi');
  await page.getByRole('button', { name: 'Dodaj člana' }).click();
  await page.locator('#sheet').getByRole('button', { name: 'Spremi' }).click();
  await expect(page.locator('#c_ime_gr')).toHaveText('Upiši ime i prezime.');
  await page.locator('#c_ime').fill('Novi Član');
  await page.locator('#sheet').getByRole('button', { name: 'Spremi' }).click();
  await expect(page.locator('#c_spol_gr')).toContainText('Odaberi spol.');   // spol je obavezan za novog člana
  await page.locator('#c_spol').selectOption('M');
  await page.locator('#c_email').fill('nije-adresa');
  await page.locator('#sheet').getByRole('button', { name: 'Spremi' }).click();
  await expect(page.locator('#c_email_gr')).toHaveText('Upiši ispravnu adresu e-pošte.');
  await expect(page.locator('#c_email')).toBeFocused();
  expect(greske).toEqual([]);
});

test('uspjeh je iznad donje trake, čitljiv, a "Na servis" se može poništiti', async ({ page }) => {
  const greske = pratiGreske(page);
  await prijavi(page, 'oruzar@test.hr');
  await page.evaluate(() => openItem('ZB-RAS-001'));   // ručna svjetiljka, nije sigurnosna oprema
  await page.locator('#sheet').getByRole('button', { name: 'Na servis' }).click();
  const poruka = page.locator('.toast.t-ok').filter({ hasText: 'na servisu' });
  await expect(poruka).toBeVisible();
  const [p, traka] = await Promise.all([poruka.evaluate((e) => e.getBoundingClientRect().toJSON()),
    page.locator('#tabbar').evaluate((e) => e.getBoundingClientRect().toJSON())]);
  expect(p.bottom).toBeLessThanOrEqual(traka.top);          // ne skriva se iza donje trake
  expect(traka.top - p.bottom).toBeLessThan(60);             // i stoji odmah iznad nje
  expect(await kontrast(page, '.toast.t-ok')).toBeGreaterThanOrEqual(4.5);
  await poruka.getByRole('button', { name: 'Poništi' }).click();
  await expect(page.locator('.toast.t-ok').filter({ hasText: 'vraćeno na stanje' })).toBeVisible();
  expect(await page.evaluate(() => byId('ZB-RAS-001').status)).toBe('NA STANJU');
  expect(greske).toEqual([]);
});
