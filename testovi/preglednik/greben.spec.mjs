import { test, expect } from '@playwright/test';
import { prijavi, otvori, pratiGreske } from './pomoc.mjs';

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

// Nalazi pregleda PR-a #38.
test('ispis: naljepnice počinju na rubu papira, i kad je prikazano upozorenje (Avery L7160 ima 0,1 mm zazora)', async ({ page }) => {
  await prijavi(page, 'oruzar@test.hr');
  await otvori(page, 'Naljepnice');
  // upozorenje "Nema veze" iznad sadržaja; na papiru se ne vidi i ne smije ništa pomaknuti
  await page.evaluate(() => { BEZ_VEZE = Date.now(); render(); });
  await expect(page.locator('#probni .probni')).toBeVisible();
  await page.emulateMedia({ media: 'print' });
  const vrh = await page.locator('#view').evaluate((v) => v.getBoundingClientRect().top + window.scrollY);
  expect(vrh).toBe(0);
  await expect(page.locator('.nebo')).toBeHidden();
  await page.emulateMedia({ media: 'screen' });
  await page.evaluate(() => { BEZ_VEZE = 0; render(); });
});

test('svijetli izgled ima svoje nebo, a obris je boje stranice', async ({ page }) => {
  await prijavi(page, 'clan@test.hr');
  await page.evaluate(() => postaviIzgled('svijetli'));
  const b = await page.evaluate(() => ({
    nebo: getComputedStyle(document.querySelector('.nebo')).backgroundColor,
    tlo: getComputedStyle(document.body).backgroundColor,
    planina: getComputedStyle(document.querySelector('.nebo .greben .g-ploha')).fill,
  }));
  await page.evaluate(() => postaviIzgled('tamni'));
  expect(b.nebo).not.toBe(b.tlo);
  expect(b.planina).toBe(b.tlo);
});

test('prijava na niskom zaslonu: obris ne prekriva polja, a vrh okvira se vidi', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 300 });
  await page.goto('/');
  await expect(page.locator('#p_email')).toBeAttached();
  // od vrha zaslona za prijavu: okvir počinje unutar zaslona, a ostatak se može pomaknuti (prije je vrh bio odrezan)
  const r = await page.locator('#prijava').evaluate((p) => { p.scrollTop = 0; const b = p.querySelector('.prijava-box').getBoundingClientRect();
    return { vrh: b.top, pomice: p.scrollHeight > p.clientHeight }; });
  expect(r.vrh).toBeGreaterThanOrEqual(0);
  expect(r.pomice).toBe(true);
  for (const id of ['#p_email', '#p_loz', '#p_gumb']) {
    await page.locator(id).scrollIntoViewIfNeeded();
    const pogodak = await page.locator(id).evaluate((e) => { const r = e.getBoundingClientRect();
      const t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return t === e || e.contains(t); });
    expect(pogodak).toBe(true);
  }
});
