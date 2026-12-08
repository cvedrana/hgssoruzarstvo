import { test, expect } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { prijavi, pratiGreske, poruka } from './pomoc.mjs';

// Povrat po komadu (korak 22 plana): za svaki komad "U redu" ili "Nije u redu", uz napomenu;
// što nije u redu traži opis i ide u karantenu.
const sql = (naredba) => execFileSync('psql', ['-X', '-q', '-t', '-A', '-v', 'ON_ERROR_STOP=1', '-d', process.env.TEST_BAZA, '-c', naredba], { encoding: 'utf8' }).trim();

test('oružar zaprima povrat po komadu: jedan u redu s napomenom, drugi nije u redu', async ({ page }) => {
  const greske = pratiGreske(page);
  const z = sql(`insert into public.zaduzenja (oprema_id, clan_id, clan_ime, od, rok, status, zaduznica, javljen_povrat)
    values ('ZB-RAS-001', t.id('clan@test.hr'), 'Ana Članica', public.danas() - 3, public.danas() + 4, 'AKTIVNO', '00000000-0000-4000-8000-0000000000aa', now()),
           ('ZB-UZE-003', t.id('clan@test.hr'), 'Ana Članica', public.danas() - 3, public.danas() + 4, 'AKTIVNO', '00000000-0000-4000-8000-0000000000aa', now())
    returning id`).split('\n').join(',');
  sql(`select set_config('oruzarna.rpc', '1', false); update public.oprema set status = 'ZADUŽENO' where id in ('ZB-RAS-001', 'ZB-UZE-003')`);
  try {
    await prijavi(page, 'oruzar@test.hr');
    await page.locator('#view .posao').filter({ hasText: 'Povrat čeka potvrdu' }).getByRole('button', { name: 'Zaprimi povrat' }).first().click();
    const sheet = page.locator('#sheet');
    const uze = sheet.locator('.pov-st').filter({ hasText: 'ZB-UZE-003' }), lampa = sheet.locator('.pov-st').filter({ hasText: 'ZB-RAS-001' });
    await lampa.locator('.r_opis').fill('Malo prljavo');
    await uze.getByRole('button', { name: 'Nije u redu' }).click();
    await expect(uze.locator('.r_opis')).toBeFocused();
    await sheet.getByRole('button', { name: 'Zaprimi označeno' }).click();
    await expect(uze.locator('.polje-gr')).toHaveText('Opiši što nije u redu.');   // poruka uz polje
    await expect(uze.locator('.r_opis')).toBeFocused();
    await uze.locator('.r_opis').fill('Plašt prerezan na 20 m');
    await sheet.getByRole('button', { name: 'Zaprimi označeno' }).click();
    await expect(poruka(page)).toContainText('Povrat je zaprimljen: 2 komada. Komad koji nije u redu je u karanteni.');
    expect(sql(`select status from public.oprema where id = 'ZB-RAS-001'`)).toBe('NA STANJU');
    expect(sql(`select status from public.oprema where id = 'ZB-UZE-003'`)).toBe('KARANTENA');
    expect(sql(`select povrat_opis from public.zaduzenja where oprema_id = 'ZB-RAS-001' and id in (${z})`)).toBe('Malo prljavo');
    expect(sql(`select prijava_opis from public.oprema_stanje where id = 'ZB-UZE-003'`)).toBe('Vraćeno oštećeno: Plašt prerezan na 20 m');

    // uže je sigurnosna oprema vraćena kao neispravna: iz karantene izlazi pregledom, pa nema Poništi
    await expect(page.locator('.toast').filter({ hasText: 'Povrat je zaprimljen' }).getByRole('button', { name: 'Poništi' })).toHaveCount(0);
    expect(greske).toEqual([]);
  } finally {
    sql(`delete from public.zaduzenja where id in (${z}); delete from public.dogadaji where oprema_id = 'ZB-UZE-003';
         select set_config('oruzarna.rpc', '1', false); update public.oprema set status = 'NA STANJU' where id in ('ZB-RAS-001', 'ZB-UZE-003')`);
  }
});

// Poništi (korak 24): povrat zaprimljen greškom vraća se jednim dodirom, ako nije sigurnosna oprema koja nije u redu.
test('povrat zaprimljen greškom poništava se jednim dodirom', async ({ page }) => {
  const greske = pratiGreske(page);
  const z = sql(`insert into public.zaduzenja (oprema_id, clan_id, clan_ime, od, rok, status, zaduznica, javljen_povrat)
    values ('ZB-RAS-001', t.id('clan@test.hr'), 'Ana Članica', public.danas() - 3, public.danas() + 4, 'AKTIVNO', '00000000-0000-4000-8000-0000000000ab', now()),
           ('ZB-RAS-002', t.id('clan@test.hr'), 'Ana Članica', public.danas() - 3, public.danas() + 4, 'AKTIVNO', '00000000-0000-4000-8000-0000000000ab', now())
    returning id`).split('\n').join(',');
  sql(`select set_config('oruzarna.rpc', '1', false); update public.oprema set status = 'ZADUŽENO' where id in ('ZB-RAS-001', 'ZB-RAS-002')`);
  try {
    await prijavi(page, 'oruzar@test.hr');
    await page.locator('#view .posao').filter({ hasText: 'Povrat čeka potvrdu' }).getByRole('button', { name: 'Zaprimi povrat' }).first().click();
    const sheet = page.locator('#sheet');
    const druga = sheet.locator('.pov-st').filter({ hasText: 'ZB-RAS-002' });
    await druga.getByRole('button', { name: 'Nije u redu' }).click();
    await druga.locator('.r_opis').fill('Kućište puklo');
    await sheet.getByRole('button', { name: 'Zaprimi označeno' }).click();
    await page.locator('.toast').filter({ hasText: 'Povrat je zaprimljen' }).getByRole('button', { name: 'Poništi' }).click();
    await expect(page.locator('.toast').filter({ hasText: 'Povrat je poništen. Komadi su opet zaduženi.' })).toBeVisible();
    expect(sql(`select string_agg(status, ',' order by id) from public.oprema where id in ('ZB-RAS-001', 'ZB-RAS-002')`)).toBe('ZADUŽENO,ZADUŽENO');
    expect(sql(`select count(*) from public.zaduzenja where id in (${z}) and status = 'AKTIVNO' and vrat is null`)).toBe('2');
    expect(sql(`select count(*) from public.dogadaji where oprema_id = 'ZB-RAS-002' and opis like 'Vraćeno oštećeno%'`)).toBe('0');
    await expect(page.locator('#view .posao').filter({ hasText: 'Povrat čeka potvrdu' })).toBeVisible();   // članova napomena ostaje
    expect(greske).toEqual([]);
  } finally {
    sql(`delete from public.zaduzenja where id in (${z}); delete from public.dogadaji where oprema_id = 'ZB-RAS-002';
         select set_config('oruzarna.rpc', '1', false); update public.oprema set status = 'NA STANJU' where id in ('ZB-RAS-001', 'ZB-RAS-002')`);
  }
});

test('"U redu" u retku povrata briše grešku i oznake za čitač zaslona (pregled PR-a #49)', async ({ page }) => {
  const z = sql(`insert into public.zaduzenja (oprema_id, clan_id, clan_ime, od, rok, status, zaduznica, javljen_povrat)
    values ('ZB-UZE-003', t.id('clan@test.hr'), 'Ana Članica', public.danas() - 3, public.danas() + 4, 'AKTIVNO', '00000000-0000-4000-8000-0000000000ab', now())
    returning id`);
  sql(`select set_config('oruzarna.rpc', '1', false); update public.oprema set status = 'ZADUŽENO' where id = 'ZB-UZE-003'`);
  try {
    await prijavi(page, 'oruzar@test.hr');
    await page.locator('#view .posao').filter({ hasText: 'Povrat čeka potvrdu' }).getByRole('button', { name: 'Zaprimi povrat' }).first().click();
    const uze = page.locator('#sheet .pov-st').filter({ hasText: 'ZB-UZE-003' }), opis = uze.locator('.r_opis');
    await uze.getByRole('button', { name: 'Nije u redu' }).click();
    await page.locator('#sheet').getByRole('button', { name: 'Zaprimi označeno' }).click();
    await expect(uze.locator('.polje-gr')).toHaveText('Opiši što nije u redu.');
    await uze.getByRole('button', { name: 'U redu', exact: true }).click();
    await expect(uze.locator('.polje-gr')).toHaveCount(0);
    await expect(opis).not.toHaveAttribute('aria-invalid', 'true');
    expect(await opis.getAttribute('aria-describedby') || '').not.toContain('_gr');
  } finally {
    sql(`delete from public.zaduzenja where id = ${z};
         select set_config('oruzarna.rpc', '1', false); update public.oprema set status = 'NA STANJU' where id = 'ZB-UZE-003'`);
  }
});
