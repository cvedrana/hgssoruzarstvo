import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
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

// Korak 62: izvoz ima sljedeći pregled, kraj vijeka i razlog zašto se komad ne izdaje.
test('izvoz inventara ima sljedeći pregled, kraj vijeka i razlog', async ({ page }) => {
  await prijavi(page, 'oruzar@test.hr');
  const razlog = await page.evaluate(() => zapreka(byId('ZB-KAR-002')));
  expect(razlog).toBeTruthy();
  await otvori(page, 'Oprema');
  await page.locator('#view').getByRole('button', { name: 'Popis' }).click().catch(() => {});
  const t = (await preuzmi(page, 'Izvoz u tablicu')).b.toString('utf8');
  for (const s of ['Sljedeći pregled', 'Kraj vijeka', 'Ne izdaje se jer', 'Vijek od prve uporabe']) expect(t).toContain('<t>' + s + '</t>');
  expect(t).toContain(razlog);
});

const sql = (n) => execFileSync('psql', ['-X', '-q', '-t', '-A', '-v', 'ON_ERROR_STOP=1', '-d', process.env.TEST_BAZA, '-c', n], { encoding: 'utf8' }).trim();
test('vijek od prve uporabe u obrascu skraćuje rok uporabe', async ({ page }) => {
  const prije = sql(`select coalesce(prva_uporaba::text, 'null') from public.oprema where id = 'ZB-UZE-002'`);
  try {
    await prijavi(page, 'oruzar@test.hr');
    await page.evaluate(() => urediForm('ZB-UZE-002'));
    const sheet = page.locator('#sheet');
    await sheet.locator('#f_prva').fill('2024-06-01');
    await sheet.locator('#f_vijek_up').fill('3');
    await sheet.getByRole('button', { name: /Spremi/ }).first().click();
    await expect.poll(() => page.evaluate(() => byId('ZB-UZE-002').rokRashoda)).toBe('2027-06-01');
  } finally {
    sql(`update public.oprema set prva_uporaba = ${prije === 'null' ? 'null' : `date '${prije}'`}, vijek_uporabe = 0 where id = 'ZB-UZE-002'`);
  }
});
