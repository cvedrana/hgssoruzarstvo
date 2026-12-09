import { test, expect } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { prijavi, otvori, pratiGreske, poruka } from './pomoc.mjs';

// Prijava oštećenja bez zloupotrebe (korak 39): datum ne u budućnosti ni stariji od 30 dana, a oružar odbacuje
// neosnovanu prijavu s kartice komada ili sve prijave jednog člana odjednom.
const sql = (naredba) => execFileSync('psql', ['-X', '-q', '-t', '-A', '-v', 'ON_ERROR_STOP=1', '-d', process.env.TEST_BAZA, '-c', naredba], { encoding: 'utf8' }).trim();
const prijavaClana = (email, id, opis) => sql(`select set_config('request.jwt.claims', json_build_object('sub',
  (select id from auth.users where email = '${email}'), 'role', 'authenticated')::text, false);
  set role authenticated; select public.prijavi_dogadaj('${id}', public.danas(), '${opis}'); reset role;`);
const vrati = (ids) => sql(`select set_config('oruzarna.rpc', '1', false);
  update public.oprema set status = 'NA STANJU' where id in (${ids.map((x) => `'${x}'`).join(', ')});
  delete from public.dogadaji where oprema_id in (${ids.map((x) => `'${x}'`).join(', ')});`);
const status = (id) => sql(`select status from public.oprema where id = '${id}'`);

test('prijava s datumom u budućnosti ili starijim od 30 dana ne prolazi već u obrascu', async ({ page }) => {
  const greske = pratiGreske(page);
  await prijavi(page, 'clan@test.hr');
  await page.evaluate(() => openItem('ZB-RAS-001'));
  const sheet = page.locator('#sheet');
  await sheet.getByRole('button', { name: 'Prijavi oštećenje' }).click();
  const dat = sheet.locator('#g_dat');
  const [danas, sutra, prije31] = await page.evaluate(() => [iso(0), iso(1), iso(-31)]);
  await expect(dat).toHaveAttribute('max', danas);
  await expect(dat).toHaveAttribute('min', await page.evaluate(() => iso(-30)));
  await sheet.locator('#g_opis').fill('Ne svijetli');
  await dat.evaluate((e, v) => { e.value = v; }, sutra);
  await sheet.getByRole('button', { name: 'Prijavi i stavi u karantenu' }).click();
  await expect(sheet).toContainText('Datum ne može biti u budućnosti');
  await dat.evaluate((e, v) => { e.value = v; }, prije31);
  await sheet.getByRole('button', { name: 'Prijavi i stavi u karantenu' }).click();
  await expect(sheet).toContainText('Najviše 30 dana unatrag');
  expect(status('ZB-RAS-001')).toBe('NA STANJU');
  expect(greske).toEqual([]);
});

test('oružar odbacuje neosnovanu prijavu s kartice komada', async ({ page }) => {
  const greske = pratiGreske(page);
  prijavaClana('clan@test.hr', 'ZB-UZE-001', 'Pad na vježbi');
  try {
    expect(status('ZB-UZE-001')).toBe('KARANTENA');
    await prijavi(page, 'oruzar@test.hr');
    await page.evaluate(() => openItem('ZB-UZE-001'));
    const sheet = page.locator('#sheet');
    await sheet.getByRole('button', { name: 'Odbaci prijavu' }).click();
    await expect(sheet).toContainText('Ana Članica: Pad na vježbi');
    await expect(sheet).toContainText('bez pregleda');
    await sheet.getByRole('button', { name: 'Odbaci prijavu' }).click();
    await expect(sheet).toContainText('Napiši zašto se prijava odbacuje');
    expect(status('ZB-UZE-001')).toBe('KARANTENA');
    await sheet.locator('#op_razlog').fill('Uže nije bilo na toj vježbi');
    await sheet.getByRole('button', { name: 'Odbaci prijavu' }).click();
    await expect(poruka(page)).toContainText('prijava je odbačena. Stanje: na mjestu.');
    expect(status('ZB-UZE-001')).toBe('NA STANJU');
    await page.evaluate(() => openItem('ZB-UZE-001'));
    await expect(sheet).toContainText('Događaj, prijava odbačena');
    await expect(sheet).toContainText('Odbačeno (Ivo Oružar): Uže nije bilo na toj vježbi.');
    expect(greske).toEqual([]);
  } finally {
    vrati(['ZB-UZE-001']);
  }
});

test('oružar odbacuje sve prijave jednog člana odjednom, na Pregledima', async ({ page }) => {
  const greske = pratiGreske(page);
  const ids = ['ZB-RAS-001', 'ZB-RAS-002', 'ZB-KAC-001'];
  for (const id of ids) prijavaClana('clan@test.hr', id, 'Oštećeno');
  try {
    await prijavi(page, 'oruzar@test.hr');
    await otvori(page, 'Pregledi');
    const gumb = page.locator('#view').getByRole('button', { name: 'Odbaci sve prijave: Ana Članica (3)' });
    await gumb.click();
    const sheet = page.locator('#sheet');
    await expect(sheet).toContainText('3 komada u karanteni');
    await sheet.locator('#op_razlog').fill('Prijave s tuđeg mobitela');
    await sheet.getByRole('button', { name: 'Odbaci 3 prijave' }).click();
    await expect(poruka(page)).toContainText('Odbačeno: 3 prijave.');
    for (const id of ids) expect(status(id)).toBe('NA STANJU');
    await expect(page.locator('#view')).not.toContainText('Odbaci sve prijave');
    expect(greske).toEqual([]);
  } finally {
    vrati(ids);
  }
});
