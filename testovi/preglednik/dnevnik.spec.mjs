import { readFileSync } from 'node:fs';
import { test, expect } from '@playwright/test';
import { prijavi, otvori, pratiGreske } from './pomoc.mjs';

// Dnevnik na kartici Članovi: filtri, staro → novo i izvoz za Excel.
test('oružar filtrira dnevnik i preuzima ga za Excel', async ({ page }) => {
  const greske = pratiGreske(page);
  await prijavi(page, 'oruzar@test.hr');
  await otvori(page, 'Članovi');
  await page.locator('#dn_sto').selectOption('oprema');
  await page.getByRole('button', { name: 'Prikaži dnevnik' }).click();
  const redovi = page.locator('#dn tbody tr');
  await expect(redovi.first()).toBeVisible();
  const sto = await page.locator('#dn tbody tr td:nth-child(3)').allInnerTexts();
  expect(sto.length).toBeGreaterThan(0);
  for (const s of sto) expect(s).toMatch(/: oprema$/);
  const [preuzimanje] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Preuzmi za Excel' }).click(),
  ]);
  expect(preuzimanje.suggestedFilename()).toMatch(/^oruzarstvo-dnevnik-\d{4}-\d{2}-\d{2}\.xlsx$/);
  const b = readFileSync(await preuzimanje.path());
  expect(b.subarray(0, 2).toString()).toBe('PK');   // radna knjiga za Excel (ZIP), ne CSV
  expect(b.toString('utf8')).toContain('<t>Kada</t>');
  expect(greske).toEqual([]);
});
