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
    await page.locator('#g_vrsta').selectOption('Udar');   // korak 49: vrsta se bira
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

// Pregled PR-a #70
const KAO_ORUZAR = `select set_config('request.jwt.claims', json_build_object('sub', '00000000-0000-4000-8000-000000000001', 'role', 'authenticated')::text, false); set role authenticated;`;
const KAO_MARKO = `select set_config('request.jwt.claims', json_build_object('sub', '00000000-0000-4000-8000-000000000004', 'role', 'authenticated')::text, false); set role authenticated;`;
const VRATI_KOMPLET = `select set_config('oruzarna.rpc', '1', false);
  update public.zaduzenja set status = 'VRACENO', vrat = current_date where oprema_id = 'ZB-KPL-001' and status = 'AKTIVNO';
  update public.oprema set status = 'NA STANJU' where id in ('ZB-KPL-001', 'ZB-KAR-001');
  delete from public.dogadaji where oprema_id in ('ZB-KPL-001', 'ZB-KAR-001') and opis like '%test-70%'`;

test('komplet prijavljen dok je vani: ni njegov sadržaj nije u oružarstvu, a povrat ne nudi Poništi (pregled PR-a #70)', async ({ page }) => {
  sql(`${KAO_ORUZAR} select public.zaduzi_vise(array['ZB-KPL-001'], '${ANA}', current_date + 7, 'Akcija'); reset role;
       ${KAO_MARKO} select public.prijavi_dogadaj('ZB-KPL-001', current_date, 'Oštećenje: torba poderana test-70'); reset role`);
  try {
    await prijavi(page, 'oruzar@test.hr');
    const [gdje, uOruz] = await page.evaluate(() => { const d = byId('ZB-KAR-001'); return [gdjeJe(d), uOruzarstvu(d)]; });
    expect(uOruz).toBe(false);
    expect(gdje).toContain('ZB-KPL-001');
    // povrat: prijava umjesto izbora "U redu", a nakon zaprimanja nema Poništi
    await page.evaluate(() => povratForm(aktivna().find((l) => l.opr === 'ZB-KPL-001').id));
    await expect(page.locator('#sheet .pov-st.kar')).toContainText('Prijavljeno oštećenje');
    await expect(page.locator('#sheet .pov-st.kar').getByRole('button', { name: 'U redu' })).toHaveCount(0);
    await page.locator('#sheet').getByRole('button', { name: 'Zaprimi označeno' }).click();
    await expect(poruka(page)).toContainText('Prijavljeno oštećenje ostaje u karanteni do pregleda.');
    await expect(page.locator('.toast').getByRole('button', { name: 'Poništi' })).toHaveCount(0);
    expect(sql(`select stanje_povrat from public.zaduzenja where oprema_id = 'ZB-KPL-001' and status = 'VRACENO' order by id desc limit 1`)).toBe('PRIJAVLJEN DOGAĐAJ');
  } finally {
    sql(VRATI_KOMPLET);
  }
});

test('uređivanje mjesta: zona i mjesto spremaju se zajedno, kako ih je oružar odabrao (pregled PR-a #70)', async ({ page }) => {
  const prije = sql(`select quote_nullable(zona) || ', ' || quote_nullable(mjesto_id) from public.oprema where id = 'ZB-RAS-001'`);
  await prijavi(page, 'oruzar@test.hr');
  await page.evaluate(() => urediForm('ZB-RAS-001'));
  // drugi oružar u međuvremenu premjesti komad
  sql(`select set_config('oruzarna.rpc', '1', false); update public.oprema set mjesto_id = 'R-UZE' where id = 'ZB-RAS-001'`);
  try {
    await page.locator('#sheet #f_mj').selectOption('z:Z6');   // samo zona, bez mjesta na karti
    await page.locator('#sheet').getByRole('button', { name: 'Spremi' }).click();
    await expect(poruka(page)).toContainText('ZB-RAS-001 je spremljen');
    expect(sql(`select zona || ' ' || coalesce(mjesto_id, '-') from public.oprema where id = 'ZB-RAS-001'`)).toBe('Z6 -');
  } finally {
    sql(`select set_config('oruzarna.rpc', '1', false); update public.oprema set (zona, mjesto_id) = (select ${prije}) where id = 'ZB-RAS-001'`);
  }
});

test('dio rashodovanog kompleta može se izvaditi iz njega (pregled PR-a #70)', async ({ page }) => {
  // privremeni komplet: rashod se ne poništava
  sql(`select set_config('oruzarna.rpc', '1', false);
       insert into public.oprema (id, kat, naziv, proizvodac, zona, mjesto_id, psa, vijek, vrijednost)
         values ('ZB-KPL-090', 'KPL', 'Stara torba', '', 'Z6', 'R-RAS', false, 0, 0);
       insert into public.oprema (id, kat, naziv, proizvodac, zona, mjesto_id, psa, vijek, vrijednost, komplet)
         values ('ZB-RAS-090', 'RAS', 'Svjetiljka iz stare torbe', 'Petzl', 'Z6', 'R-RAS', false, 0, 0, 'ZB-KPL-090');
       update public.oprema set status = 'RASHODOVANO' where id = 'ZB-KPL-090'`);
  try {
    await prijavi(page, 'oruzar@test.hr');
    await page.evaluate(() => urediForm('ZB-RAS-090'));
    await expect(page.locator('#sheet #f_kpl')).toHaveValue('');   // rashodovani komplet nije među ponuđenima
    await page.locator('#sheet').getByRole('button', { name: 'Spremi' }).click();
    await expect(poruka(page)).toContainText('ZB-RAS-090 je spremljen');
    expect(sql(`select coalesce(komplet, '-') from public.oprema where id = 'ZB-RAS-090'`)).toBe('-');
  } finally {
    sql(`delete from public.oprema where id = 'ZB-RAS-090'; delete from public.oprema where id = 'ZB-KPL-090'`);
  }
});

// Pregled PR-ova #71 do #73
test('izmjena samo norme ne vraća datum proizvodnje koji je drugi oružar upravo upisao pregledom', async ({ page }) => {
  sql(`select set_config('oruzarna.rpc', '1', false);
       insert into public.oprema (id, kat, naziv, proizvodac, zona, mjesto_id, psa, vijek, vrijednost)
         values ('ZB-UZE-090', 'UZE', 'Uže bez datuma', 'Beal', 'Z1', 'R-UZE', true, 10, 0)`);
  try {
    await prijavi(page, 'oruzar@test.hr');
    await page.evaluate(() => urediForm('ZB-UZE-090'));   // datum proizvodnje u obrascu je prazan
    sql(`select set_config('request.jwt.claims', json_build_object('sub', '00000000-0000-4000-8000-000000000002', 'role', 'authenticated')::text, false);
         set role authenticated; select public.upisi_pregled('ZB-UZE-090', current_date, 'Petra', 'ISPRAVNO', '', date '2022-05-01', 10)`);
    await page.locator('#sheet #f_norma').fill('EN 1891 A');
    await page.locator('#sheet').getByRole('button', { name: 'Spremi' }).click();
    await expect(poruka(page)).toContainText('ZB-UZE-090 je spremljen');
    expect(sql(`select coalesce(norma, '') || ' / ' || coalesce(dat_proiz::text, 'bez datuma') from public.oprema where id = 'ZB-UZE-090'`))
      .toBe('EN 1891 A / 2022-05-01');
  } finally {
    sql(`delete from public.pregledi where oprema_id = 'ZB-UZE-090'; delete from public.oprema where id = 'ZB-UZE-090'`);
  }
});
