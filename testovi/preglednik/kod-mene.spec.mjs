import { test, expect } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { prijavi, pratiGreske } from './pomoc.mjs';

const sql = (naredba) => execFileSync('psql', ['-X', '-q', '-t', '-A', '-v', 'ON_ERROR_STOP=1', '-d', process.env.TEST_BAZA, '-c', naredba], { encoding: 'utf8' }).trim();

// Korak 57: član na „Kod mene“ vidi kad njegovoj opremi ističe pregled (i trajno zaduženoj osobnoj opremi).
test('Kod mene: uz komad piše da pregled ističe za 10 dana', async ({ page }) => {
  const greske = pratiGreske(page);
  const stari = sql(`select coalesce(string_agg(id::text, ','), '') from public.pregledi where oprema_id = 'ZB-UZE-002'`);
  sql(`set session_replication_role = replica;
    insert into public.zaduzenja (oprema_id, clan_id, clan_ime, status, rok, od, trajno)
      values ('ZB-UZE-002', t.id('clan@test.hr'), 'Ana Članica', 'AKTIVNO', null, public.danas() - 30, true);
    insert into public.pregledi (oprema_id, datum, pregledao, nalaz)
      values ('ZB-UZE-002', (public.danas() + 10 - interval '12 months')::date, 'Ivo Oružar', 'ISPRAVNO')`);
  try {
    await prijavi(page, 'clan@test.hr');
    const red = page.locator('#view .mr', { hasText: 'ZB-UZE-002' });
    await expect(red).toBeVisible();
    await expect(red.locator('.pill')).toHaveText('Pregled za 10 d');
    expect(greske).toEqual([]);
  } finally {
    sql(`set session_replication_role = replica;
      delete from public.zaduzenja where oprema_id = 'ZB-UZE-002' and status = 'AKTIVNO';
      delete from public.pregledi where oprema_id = 'ZB-UZE-002'${stari ? ` and id not in (${stari})` : ''}`);
  }
});

// Pregled PR-a #99: komplet koji član ima pokazuje i istek pregleda komada u njemu.
test('Kod mene: komplet pokazuje istek pregleda komada u kompletu', async ({ page }) => {
  sql(`set session_replication_role = replica;
    insert into public.zaduzenja (oprema_id, clan_id, clan_ime, status, rok, od)
      values ('ZB-KPL-001', t.id('clan@test.hr'), 'Ana Članica', 'AKTIVNO', public.danas() + 5, public.danas());
    update public.pregledi set datum = datum - 345 where oprema_id = 'ZB-KAR-001'`);   // pregled ističe za 10-ak dana
  try {
    await prijavi(page, 'clan@test.hr');
    await expect(page.locator('#view .mr', { hasText: 'ZB-KPL-001' }).locator('.pill')).toHaveText(/Pregled za \d+ d/);
  } finally {
    sql(`set session_replication_role = replica;
      delete from public.zaduzenja where oprema_id = 'ZB-KPL-001' and status = 'AKTIVNO';
      update public.pregledi set datum = datum + 345 where oprema_id = 'ZB-KAR-001'`);
  }
});
