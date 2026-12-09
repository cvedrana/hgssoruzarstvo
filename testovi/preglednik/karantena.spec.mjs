import { test, expect } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { prijavi, otvori, pratiGreske, poruka } from './pomoc.mjs';

// Karantena je zaseban posao na Početnoj, s prijavom; sigurnosna oprema vraća se ispravnim pregledom
// koji nije stariji od prijave, a komplet tek kad je pregledana sigurnosna oprema u njemu.
const sql = (naredba) => execFileSync('psql', ['-X', '-q', '-t', '-A', '-v', 'ON_ERROR_STOP=1', '-d', process.env.TEST_BAZA, '-c', naredba], { encoding: 'utf8' }).trim();
const uKarantenu = (id, opis) => sql(`insert into public.dogadaji (oprema_id, datum, opis, prijavio) values ('${id}', public.danas(), '${opis}', 'Ana Članica');
  select set_config('oruzarna.rpc', '1', false); update public.oprema set status = 'KARANTENA' where id = '${id}';`);
const izKarantene = (id) => sql(`select set_config('oruzarna.rpc', '1', false); update public.oprema set status = 'NA STANJU' where id = '${id}';
  delete from public.dogadaji where oprema_id = '${id}';`);
const status = (id) => sql(`select status from public.oprema where id = '${id}'`);

test('karantena na Početnoj i na kartici komada', async ({ page }) => {
  const greske = pratiGreske(page);
  uKarantenu('ZB-UZE-002', 'Udar kamena na vježbi');
  try {
    await prijavi(page, 'oruzar@test.hr');
    const posao = page.locator('#view .posao').filter({ hasText: 'Karantena' });
    await expect(posao).toContainText('Ana Članica: Udar kamena na vježbi');
    // ZB-UZE-002 ima istekao pregled, ali u karanteni je zaseban posao (bez važećeg pregleda ostaju ZB-KAC-001 i ZB-KAR-002)
    await expect(page.locator('#view')).toContainText('2 komada bez važećeg pregleda');
    await posao.getByRole('button', { name: 'Pregledaj' }).click();
    const sheet = page.locator('#sheet');
    await expect(sheet).toContainText('Prijava');
    await expect(sheet.getByRole('button', { name: 'Upiši pregled' })).toBeVisible();
    await expect(sheet.getByRole('button', { name: 'Prijavi oštećenje' })).toHaveCount(0);
    await expect(sheet.getByRole('button', { name: 'Vrati u uporabu' })).toHaveCount(0);
    expect(greske).toEqual([]);
  } finally {
    izKarantene('ZB-UZE-002');
  }
});

test('stariji pregled ostaje u povijesti, a komad iz karantene vraća tek pregled od prijave nadalje', async ({ page }) => {
  const greske = pratiGreske(page);
  uKarantenu('ZB-UZE-002', 'Pad na vježbi');
  const jucer = sql(`select (public.danas() - 1)::text`);
  try {
    await prijavi(page, 'oruzar@test.hr');
    const sheet = page.locator('#sheet');
    const upisi = async (datum) => {
      await page.locator('#view .posao').filter({ hasText: 'Karantena' }).getByRole('button', { name: 'Pregledaj' }).click();
      await sheet.getByRole('button', { name: 'Upiši pregled' }).click();
      await expect(sheet).toContainText('upisuje se u povijest, ali komad ne vraća u uporabu');
      if (datum) await page.locator('#c_dat').fill(datum);
      await page.locator('#c_nalaz').selectOption('ISPRAVNO');   // korak 49: nalaz se bira
      await sheet.getByRole('button', { name: 'Spremi pregled' }).click();
    };
    await upisi(jucer);
    await expect(poruka(page)).toContainText('Komad ostaje u karanteni jer je pregled stariji od');
    expect(status('ZB-UZE-002')).toBe('KARANTENA');
    await upisi(null);
    await expect(poruka(page)).toContainText('Komad je vraćen u uporabu.');
    expect(status('ZB-UZE-002')).toBe('NA STANJU');
    expect(greske).toEqual([]);
  } finally {
    izKarantene('ZB-UZE-002');
    sql(`delete from public.pregledi where oprema_id = 'ZB-UZE-002' and datum >= public.danas() - 1`);
  }
});

test('komplet iz karantene: prvo pregled sigurnosne opreme u njemu, pa povratak u uporabu', async ({ page }) => {
  const greske = pratiGreske(page);
  uKarantenu('ZB-KPL-001', 'Torba pala u potok');
  try {
    await prijavi(page, 'oruzar@test.hr');
    await otvori(page, 'Oprema');
    await page.locator('#view input.search').fill('Torba za tehničko');
    await page.locator('#view .red.gr').filter({ hasText: 'Torba za tehničko' }).click();
    const sheet = page.locator('#sheet');
    await expect(sheet).toContainText('pregledaj sigurnosnu opremu u kompletu: ZB-KAR-001');
    await expect(sheet.getByRole('button', { name: 'Komplet je potpun' })).toHaveCount(0);
    await sheet.getByRole('button', { name: 'Pregledaj sadržaj (1)' }).click();
    await expect(sheet).toContainText('Skupni pregled, 1 komad');
    await page.locator('#sp_nalaz').selectOption('ISPRAVNO');   // korak 49: nalaz se bira
    await sheet.getByRole('button', { name: 'Spremi pregled za 1 komad' }).click();
    await expect(poruka(page)).toContainText('Pregled je upisan za 1 komad.');
    // natrag na kartici kompleta: sad se može vratiti u uporabu, uz potvrdu
    await sheet.getByRole('button', { name: 'Vrati u uporabu' }).click();
    await expect(sheet).toContainText('je u karanteni zbog prijave');
    await sheet.locator('#pot_da').click();
    await expect.poll(() => status('ZB-KPL-001')).toBe('NA STANJU');
    expect(greske).toEqual([]);
  } finally {
    izKarantene('ZB-KPL-001');
    sql(`delete from public.pregledi where oprema_id = 'ZB-KAR-001' and datum = public.danas()`);
  }
});
