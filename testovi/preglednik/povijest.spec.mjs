import { test, expect } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { prijavi, poruka } from './pomoc.mjs';

// Točna povijest (korak 34 plana): povijest komada ne staje na zadnjih 300 zaduženja, prijava oštećenja ne zatvara
// zaduženje, a dva oružara ne brišu jedan drugome izmjene (oprema, preslagivanje).
const sql = (naredba) => execFileSync('psql', ['-X', '-q', '-t', '-A', '-v', 'ON_ERROR_STOP=1', '-d', process.env.TEST_BAZA, '-c', naredba], { encoding: 'utf8' }).trim();
test.use({ serviceWorkers: 'block' });
const ANA = '10000000-0000-4000-8000-000000000003', MARKO = '10000000-0000-4000-8000-000000000004';

test('povijest komada pokazuje i zaduženja starija od zadnjih 300', async ({ page }) => {
  sql(`insert into public.zaduzenja (oprema_id, clan_id, clan_ime, status, rok, od, vrat, svrha)
       values ('ZB-RAS-001', '${ANA}', 'Ana Članica', 'VRACENO', date '2025-01-12', date '2025-01-10', date '2025-01-12', 'Stara vježba');
       insert into public.zaduzenja (oprema_id, clan_id, clan_ime, status, rok, od, vrat, svrha)
       select 'ZB-UZE-002', '${MARKO}', 'Marko Član', 'VRACENO', current_date - 1, current_date - 2, current_date - 1, 'test-povijest ' || g
       from generate_series(1, 305) g`);
  try {
    await prijavi(page, 'oruzar@test.hr');
    expect(await page.evaluate(() => S.loans.some((l) => l.svrha === 'Stara vježba'))).toBe(false);   // nije među zadnjih 300
    await page.evaluate(() => openItem('ZB-RAS-001'));
    await expect(page.locator('#pov_ZB-RAS-001')).toContainText('Ana Članica, vraćeno 12. 01. 2025. · Stara vježba');
  } finally {
    sql(`delete from public.zaduzenja where svrha = 'Stara vježba' or svrha like 'test-povijest %'`);
  }
});

test('uređivanje opreme ne vraća izmjenu koju je u međuvremenu napravio drugi oružar', async ({ page }) => {
  const prije = sql(`select quote_nullable(naziv) || ', ' || quote_nullable(napomena) from public.oprema where id = 'ZB-RAS-001'`);
  await prijavi(page, 'oruzar@test.hr');
  await page.evaluate(() => urediForm('ZB-RAS-001'));
  sql(`select set_config('oruzarna.rpc', '1', false); update public.oprema set napomena = 'Upisao drugi oružar' where id = 'ZB-RAS-001'`);
  try {
    await page.locator('#sheet #f_naziv').fill('Petzl Duo S Headlamp, nova traka');
    await page.locator('#sheet').getByRole('button', { name: 'Spremi' }).click();
    await expect(poruka(page)).toContainText('ZB-RAS-001 je spremljen');
    expect(sql(`select naziv || ' | ' || napomena from public.oprema where id = 'ZB-RAS-001'`)).toBe('Petzl Duo S Headlamp, nova traka | Upisao drugi oružar');
  } finally {
    sql(`select set_config('oruzarna.rpc', '1', false); update public.oprema set (naziv, napomena) = (select ${prije}) where id = 'ZB-RAS-001'`);
  }
});

test('preslagivanje: korak koji označi jedan oružar ne briše korak koji je označio drugi', async ({ page }) => {
  const prije = sql(`select coalesce((select quote_literal(vrijednost::text) from public.postavke where kljuc = 'preslagivanje_stanje'), '')`);
  await prijavi(page, 'oruzar@test.hr');
  // drugi oružar označio je korak 2 nakon što je ovaj učitao podatke
  sql(`insert into public.postavke (kljuc, vrijednost) values ('preslagivanje_stanje', '{"2": {"d": "2026-12-01", "tko": "Petra Pročelnik"}}')
       on conflict (kljuc) do update set vrijednost = excluded.vrijednost`);
  try {
    await page.evaluate(() => prNapravljeno(1, true));
    const st = JSON.parse(sql(`select vrijednost from public.postavke where kljuc = 'preslagivanje_stanje'`));
    expect(Object.keys(st).sort()).toEqual(['1', '2']);
    expect(st['1'].tko).toBe('Ivo Oružar');
  } finally {
    sql(prije ? `update public.postavke set vrijednost = ${prije}::jsonb where kljuc = 'preslagivanje_stanje'`
              : `delete from public.postavke where kljuc = 'preslagivanje_stanje'`);
  }
});

test('član prijavi oštećenje komada koji je kod njega: karantena, a zaduženje ostaje dok ga ne vrati', async ({ page }) => {
  sql(`select set_config('request.jwt.claims', json_build_object('sub', '00000000-0000-4000-8000-000000000001', 'role', 'authenticated')::text, false);
       set role authenticated; select public.zaduzi_vise(array['ZB-RAS-001'], '${ANA}', current_date + 7, 'Vježba'); reset role`);
  try {
    await prijavi(page, 'clan@test.hr');
    await page.evaluate(() => openItem('ZB-RAS-001'));
    await page.locator('#sheet').getByRole('button', { name: 'Prijavi oštećenje' }).click();
    await page.locator('#g_opis').fill('Ne pali se');
    await page.locator('#sheet').getByRole('button', { name: 'Prijavi i stavi u karantenu' }).click();
    await expect(poruka(page)).toContainText('Ne koristi ga i vrati ga u oružarstvo.');
    expect(sql(`select status from public.zaduzenja where oprema_id = 'ZB-RAS-001' and clan_id = '${ANA}' order by id desc limit 1`)).toBe('AKTIVNO');
    expect(sql(`select status from public.oprema where id = 'ZB-RAS-001'`)).toBe('KARANTENA');
    await page.evaluate(() => openItem('ZB-RAS-001'));
    await expect(page.locator('#sheet')).toContainText('Kod tebe do');
  } finally {
    sql(`select set_config('oruzarna.rpc', '1', false);
         update public.zaduzenja set status = 'VRACENO', vrat = current_date where oprema_id = 'ZB-RAS-001' and status = 'AKTIVNO';
         update public.oprema set status = 'NA STANJU' where id = 'ZB-RAS-001';
         delete from public.dogadaji where oprema_id = 'ZB-RAS-001' and opis like '%Ne pali se%'`);
  }
});
