import { test, expect } from '@playwright/test';
import { prijavi, pratiGreske } from './pomoc.mjs';

// Izgled: tamni je osnovni, svijetli (za sunce) bira se u izborniku i pamti na uređaju.
// U svijetlom izgledu aktivna kartica mora imati kontrast barem 4,5 : 1 (prije je bio 1,9 : 1).
const kontrastAktivne = (page) => page.evaluate(() => {
  // rgb(…) ili, za color-mix, color(srgb r g b / a) s vrijednostima od 0 do 1
  const rgb = (s) => { const n = (s.match(/[\d.]+/g) || []).map(Number); return s.startsWith('color(') ? [...n.slice(0, 3).map(v => v * 255), n[3] ?? 1] : n.slice(0, 4); };
  const pozadina = (e) => { for (; e; e = e.parentElement) { const c = rgb(getComputedStyle(e).backgroundColor); if (c.length === 3 || c[3] > 0) return c; } return [255, 255, 255]; };
  const lum = ([r, g, b]) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
  const b = document.querySelector('.tabbar button.on'), l1 = lum(rgb(getComputedStyle(b).color)), l2 = lum(pozadina(b));
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
});

test('tamni izgled je osnovni, svijetli se bira u izborniku i pamti', async ({ page }) => {
  const greske = pratiGreske(page);
  await prijavi(page, 'clan@test.hr');
  const tema = () => page.evaluate(() => document.documentElement.dataset.tema);
  const pozadina = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  expect(await tema()).toBe('tamna');
  expect(await pozadina()).toBe('rgb(16, 23, 19)');
  await page.locator('#tabbar').getByRole('button', { name: /^Više/ }).click();
  await page.locator('#sheet').getByRole('button', { name: 'Svijetli, za sunce' }).click();
  expect(await tema()).toBe('svijetla');
  expect(await pozadina()).toBe('rgb(242, 244, 239)');
  await page.reload();
  await expect(page.locator('#app')).toBeVisible();
  expect(await tema()).toBe('svijetla');
  expect(await kontrastAktivne(page)).toBeGreaterThanOrEqual(4.5);
  expect(greske).toEqual([]);
});

test('izbor izgleda stane i na uski mobitel, a izbornik ne skače na vrh', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await prijavi(page, 'oruzar@test.hr');   // oružar ima dulji izbornik, pa se stvarno pomiče
  await page.locator('#tabbar').getByRole('button', { name: /^Više/ }).click();
  const gumbi = page.locator('#sheet .izgled .seg button');
  await expect(gumbi).toHaveCount(3);
  const preliva = await gumbi.evaluateAll((a) => a.filter((b) => b.scrollWidth > b.clientWidth + 1).map((b) => b.textContent));
  expect(preliva).toEqual([]);
  const tijelo = page.locator('#sheet .sheet-b');
  await tijelo.evaluate((e) => { e.scrollTop = e.scrollHeight; });
  const prije = await tijelo.evaluate((e) => e.scrollTop);
  expect(prije).toBeGreaterThan(0);
  await page.locator('#sheet').getByRole('button', { name: 'Kao mobitel' }).scrollIntoViewIfNeeded();
  await tijelo.evaluate((e) => { e.scrollTop = e.scrollHeight; });
  const vrh = await tijelo.evaluate((e) => e.scrollTop);
  await page.locator('#sheet').getByRole('button', { name: 'Kao mobitel' }).click();
  await expect(page.locator('#sheet').getByRole('button', { name: 'Kao mobitel' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#sheet').getByRole('button', { name: 'Tamni' })).toHaveAttribute('aria-pressed', 'false');
  expect(await tijelo.evaluate((e) => e.scrollTop)).toBe(vrh);
});

test('hitan posao na Početnoj razlikuje se po svjetlini i u svijetlom izgledu, a obrub fokusa na izboru izgleda nije odrezan (pregled PR-a #57)', async ({ page }) => {
  await prijavi(page, 'oruzar@test.hr');
  await page.evaluate(() => { document.documentElement.dataset.tema = 'svijetla'; });
  const boje = await page.evaluate(() => {
    const h = document.querySelector('#view .posao.hit'), z = document.createElement('i');
    z.style.color = 'var(--znak)'; document.body.appendChild(z);
    const r = [h && getComputedStyle(h).borderTopColor, getComputedStyle(z).color]; z.remove(); return r;
  });
  expect(boje[0]).toBeTruthy();
  expect(boje[0]).toBe(boje[1]);   // tamnozlatna oznaka za pažnju, a ne svijetlo zlatna
  await page.evaluate(() => otvoriVise());
  expect(await page.locator('.vise .izgled .seg').evaluate((e) => getComputedStyle(e).overflowX)).toBe('visible');
});
