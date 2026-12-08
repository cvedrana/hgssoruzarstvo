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
