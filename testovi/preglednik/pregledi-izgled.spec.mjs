import { test, expect } from '@playwright/test';
import { prijavi, otvori } from './pomoc.mjs';

// Pregledi počinju brojkama i popisom; objašnjenje što je sigurnosna oprema više nije na vrhu zaslona.
test('pregledi: zaslon počinje brojkama, bez objašnjenja iznad njih', async ({ page }) => {
  await prijavi(page, 'oruzar@test.hr');
  await otvori(page, 'Pregledi');
  await expect(page.locator('#view .kpis')).toBeVisible();
  await expect(page.locator('#view .kpis').locator('xpath=preceding-sibling::*[contains(concat(" ", normalize-space(@class), " "), " note ")]')).toHaveCount(0);
  await expect(page.locator('#view')).not.toContainText('o čemu ovisi život');
});

// Na mobitelu je redak kartica: kvačica je lijevo, a oznaka komada desno od nje s razmakom, ne zalijepljena.
test('pregledi: kvačica i oznaka komada nisu zalijepljene', async ({ page }) => {
  await prijavi(page, 'oruzar@test.hr');
  await otvori(page, 'Pregledi');
  const red = page.locator('#view tbody tr.click', { has: page.locator('td.sel input:not([disabled])') }).first();
  await expect(red).toBeVisible();
  const razmak = await red.evaluate((tr) => {
    const kv = tr.querySelector('td.sel input').getBoundingClientRect();
    const r = document.createRange(); r.selectNodeContents(tr.querySelector('td.mono'));
    const oz = r.getBoundingClientRect();
    return oz.left >= kv.right ? oz.left - kv.right : kv.left - oz.right;   // na računalu su u susjednim stupcima
  });
  expect(razmak).toBeGreaterThanOrEqual(8);
  // kvačicu se i dalje može pogoditi prstom
  const meta = await red.locator('td.sel .sel-l').evaluate((l) => { const b = l.getBoundingClientRect(); return Math.min(b.width, b.height); });
  expect(meta).toBeGreaterThanOrEqual(44);
});
