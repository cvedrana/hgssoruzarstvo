import { test, expect } from '@playwright/test';
import { prijavi, pratiGreske } from './pomoc.mjs';

// Izgled "Greben" (odabran 8. 12. 2026.): zaglavlje je na tamnijem nebu, a na njegovu dnu je jedan obris planine,
// od ruba do ruba zaslona. Nema izohipsi ni kote "▲ Ivanščica 1060". Obris je boje stranice, pa planina prelazi u stranicu.
const obris = (page, gdje) => page.locator(`${gdje} .greben`).evaluate((s) => {
  const r = s.getBoundingClientRect();
  return { lijevo: r.left, sirina: r.width, visina: r.height, zaslon: document.documentElement.clientWidth };
});

test('obris planine je jednom, od ruba do ruba, bez izohipsi i kote', async ({ page }) => {
  const greske = pratiGreske(page);
  await page.goto('/');
  await expect(page.locator('#p_email')).toBeVisible();
  await expect(page.locator('#prijava .greben')).toHaveCount(1);   // i na zaslonu za prijavu
  await expect(page.locator('.topo')).toHaveCount(0);

  await prijavi(page, 'oruzar@test.hr');
  await expect(page.locator('.greben:visible')).toHaveCount(1);
  await expect(page.locator('.topo')).toHaveCount(0);
  await expect(page.locator('#app')).not.toContainText('Ivanščica 1060');
  let o = await obris(page, '.nebo');
  expect(o.lijevo).toBe(0);
  expect(o.sirina).toBe(o.zaslon);
  expect(o.visina).toBeGreaterThanOrEqual(40);

  await page.setViewportSize({ width: 1280, height: 800 });   // računalo
  o = await obris(page, '.nebo');
  expect(o.lijevo).toBe(0);
  expect(o.sirina).toBe(o.zaslon);
  // zaglavlje i izbornik su iznad obrisa, sadržaj ispod njega
  const [zaglavlje, izbornik, greben, sadrzaj] = await Promise.all(['header', '#nav', '.nebo .greben', '#view']
    .map((s) => page.locator(s).evaluate((e) => e.getBoundingClientRect().toJSON())));
  expect(zaglavlje.bottom).toBeLessThanOrEqual(greben.top + 1);
  expect(izbornik.bottom).toBeLessThanOrEqual(greben.top + 1);
  expect(sadrzaj.top).toBeGreaterThanOrEqual(greben.bottom);

  const boje = await page.evaluate(() => ({
    nebo: getComputedStyle(document.querySelector('.nebo')).backgroundColor,
    tlo: getComputedStyle(document.body).backgroundColor,
    planina: getComputedStyle(document.querySelector('.nebo .greben .g-ploha')).fill,
  }));
  expect(boje.nebo).not.toBe(boje.tlo);
  expect(boje.planina).toBe(boje.tlo);
  expect(greske).toEqual([]);
});
