import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { prijavi, otvori, pratiGreske } from './pomoc.mjs';

// Izvoz u tablicu (korak 14 plana): .xlsx koji Excel otvara bez uvoza, s pravim datumima i iznosima.
const preuzmi = async (page, gumb) => {
  const [d] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: gumb }).first().click()]);
  return { ime: d.suggestedFilename(), b: readFileSync(await d.path()) };
};

test('inventar i vrijednost preuzimaju se kao radna knjiga za Excel', async ({ page }) => {
  const greske = pratiGreske(page);
  await prijavi(page, 'oruzar@test.hr');
  await otvori(page, 'Oprema');
  await page.locator('#view').getByRole('button', { name: 'Popis' }).click().catch(() => {});
  let f = await preuzmi(page, 'Izvoz u tablicu');
  expect(f.ime).toMatch(/^oruzarstvo-\d{4}-\d{2}-\d{2}\.xlsx$/);
  expect(f.b.subarray(0, 2).toString()).toBe('PK');
  const t = f.b.toString('utf8');
  expect(t).toContain('<t>Proizvođač</t>');
  expect(t).toContain('ZB-UZE-001');
  expect(t).toMatch(/<c r="P2" s="4"><v>\d/);   // nabavna cijena kao iznos u eurima
  await otvori(page, 'Vrijednost');
  f = await preuzmi(page, 'Izvoz u tablicu');
  expect(f.ime).toMatch(/^oruzarstvo-vrijednost-\d{4}-\d{2}-\d{2}\.xlsx$/);
  expect(f.b.toString('utf8')).toContain('<t>Otpis u razdoblju</t>');
  expect(greske).toEqual([]);
});
