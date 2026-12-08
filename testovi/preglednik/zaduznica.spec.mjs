import { test, expect } from '@playwright/test';
import { prijavi, otvori, pratiGreske } from './pomoc.mjs';

// Cijeli put jedne zadužnice, korak po korak, kroz četiri prijave. Koraci ovise jedan o drugom.
test.describe.configure({ mode: 'serial' });

const toast = (page, tekst) => expect(page.locator('.toast').filter({ hasText: tekst })).toBeVisible();

test('član slaže zadužnicu i šalje je oružaru', async ({ page }) => {
  const greske = pratiGreske(page);
  await prijavi(page, 'clan@test.hr');
  await otvori(page, 'Oprema');
  await page.locator('#view input.search').fill('Duo S');
  await page.getByRole('button', { name: 'Dodaj na zadužnicu', exact: true }).first().click();
  await toast(page, 'dodano na zadužnicu');
  await page.locator('#kos').getByRole('button', { name: 'Otvori' }).click();
  await page.locator('#k_svrha').fill('Vježba Ivanščica');
  await page.locator('#sheet').getByRole('button', { name: /^Pošalji oružaru/ }).click();
  await toast(page, 'Zadužnica je poslana oružaru.');
  expect(greske).toEqual([]);
});

test('oružar odobrava zadužnicu s Početne', async ({ page }) => {
  const greske = pratiGreske(page);
  await prijavi(page, 'oruzar@test.hr');
  await expect(page.locator('#view')).toContainText('Ana Članica');
  await page.locator('#view').getByRole('button', { name: /^Odobri$/ }).first().click();
  await expect(page.locator('#sheet')).toContainText('Vježba Ivanščica');
  await page.locator('#sheet').getByRole('button', { name: 'Odobri i izdaj' }).click();
  await toast(page, 'Zadužnica je odobrena: 1 komad');
  expect(greske).toEqual([]);
});

test('član vidi opremu kod sebe i javlja povrat', async ({ page }) => {
  const greske = pratiGreske(page);
  await prijavi(page, 'clan@test.hr');
  await expect(page.locator('#view')).toContainText('Petzl Duo S Headlamp');
  await page.locator('#view').getByRole('button', { name: 'Javi povrat' }).first().click();
  await page.locator('#jp_nap').fill('Vraćeno na regal');
  await page.locator('#sheet').getByRole('button', { name: 'Javi povrat' }).click();
  await toast(page, 'Povrat je javljen');
  expect(greske).toEqual([]);
});

test('oružar zaprima povrat', async ({ page }) => {
  const greske = pratiGreske(page);
  await prijavi(page, 'oruzar@test.hr');
  await expect(page.locator('#view')).toContainText('Povrat čeka potvrdu');
  await page.locator('#view').getByRole('button', { name: 'Zaprimi povrat' }).first().click();
  await page.locator('#sheet').getByRole('button', { name: 'Zaprimi označeno' }).click();
  await toast(page, 'Povrat je zaprimljen: 1 komad');
  expect(greske).toEqual([]);
});
