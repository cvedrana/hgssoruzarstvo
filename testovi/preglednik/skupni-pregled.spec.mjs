import { test, expect } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { prijavi, otvori, pratiGreske, poruka, LOZINKA } from './pomoc.mjs';

// Skupni pregled (korak 12 plana): pločice na Pregledima su filtri, označeni komadi upisuju se odjednom, sve ili ništa.
const sql = (naredba) => execFileSync('psql', ['-X', '-q', '-t', '-A', '-v', 'ON_ERROR_STOP=1', '-d', process.env.TEST_BAZA, '-c', naredba], { encoding: 'utf8' }).trim();
const danasnjih = (ids) => Number(sql(`select count(*) from public.pregledi where datum = public.danas() and oprema_id in (${ids.map((x) => `'${x}'`).join(',')})`));
const pocisti = () => sql(`delete from public.pregledi where datum = public.danas() and oprema_id like 'ZB-%'`);

test('pločice filtriraju popis, a označeni komadi dobiju pregled odjednom', async ({ page }) => {
  const greske = pratiGreske(page);
  try {
    await prijavi(page, 'oruzar@test.hr');
    await otvori(page, 'Pregledi');
    const view = page.locator('#view'), redovi = view.locator('.card.tbl').filter({ hasText: 'Poredano po hitnosti' }).locator('tbody tr');
    await expect(view.getByRole('heading', { name: 'Na redu za pregled' })).toBeVisible();
    await expect(redovi).toHaveCount(3);

    const hitno = view.locator('button.kpi').filter({ hasText: 'Hitno' });
    await expect(hitno.locator('.val')).toHaveText('3');
    await hitno.click();
    await expect(view.getByRole('heading', { name: 'Hitno na pregled' })).toBeVisible();
    await expect(view.locator('button.kpi').filter({ hasText: 'Hitno' })).toHaveAttribute('aria-pressed', 'true');
    await expect(view.locator('button.kpi').filter({ hasText: 'Hitno' })).toBeFocused();
    // drugi dodir na istu pločicu vraća popis "Na redu za pregled"
    await view.locator('button.kpi').filter({ hasText: 'Hitno' }).click();
    await expect(view.getByRole('heading', { name: 'Na redu za pregled' })).toBeVisible();
    await view.locator('button.kpi').filter({ hasText: 'Uskoro' }).click();
    await expect(view).toContainText('Ništa ne ističe uskoro');
    await expect(view).not.toContainText('Sve je pregledano');
    await view.locator('button.kpi').filter({ hasText: 'Sigurnosna oprema' }).click();
    await expect(view.getByRole('heading', { name: 'Sva sigurnosna oprema' })).toBeVisible();
    await expect(redovi).toHaveCount(6);
    await view.getByRole('button', { name: 'Poništi filtar' }).click();
    await expect(view.getByRole('heading', { name: 'Na redu za pregled' })).toBeVisible();

    await expect(view.getByRole('button', { name: 'Upiši pregled za označene (0)' })).toBeDisabled();
    await view.getByRole('checkbox', { name: 'Označi ZB-UZE-002' }).check();
    await expect(view.getByRole('checkbox', { name: 'Označi ZB-UZE-002' })).toBeFocused();
    await view.getByRole('checkbox', { name: 'Označi ZB-KAR-002' }).check();
    await view.getByRole('button', { name: 'Upiši pregled za označene (2)' }).click();
    const sheet = page.locator('#sheet');
    await expect(sheet).toContainText('Skupni pregled, 2 komada');
    await expect(sheet).toContainText('ZB-UZE-002');
    await expect(sheet).toContainText('ZB-KAR-002');
    await page.locator('#sp_nalaz').selectOption('ISPRAVNO');   // korak 49: nalaz se bira
    await sheet.getByRole('button', { name: 'Spremi pregled za 2 komada' }).click();
    await expect(poruka(page)).toContainText('Pregled je upisan za 2 komada.');
    expect(danasnjih(['ZB-UZE-002', 'ZB-KAR-002'])).toBe(2);
    await expect(view.locator('button.kpi').filter({ hasText: 'Hitno' }).locator('.val')).toHaveText('1');
    await expect(view.getByRole('button', { name: 'Upiši pregled za označene (0)' })).toBeDisabled();
    expect(greske).toEqual([]);
  } finally {
    pocisti();
  }
});

test('skupni pregled se ne upisuje djelomično', async ({ page }) => {
  const greske = pratiGreske(page);
  try {
    await prijavi(page, 'oruzar@test.hr');
    await otvori(page, 'Pregledi');
    const view = page.locator('#view');
    await view.getByRole('button', { name: 'Označi sve u oružarstvu (3)' }).click();
    await view.getByRole('button', { name: 'Upiši pregled za označene (3)' }).click();
    // dok je obrazac otvoren, jedan komad prestane biti sigurnosna oprema: baza mora odbiti cijeli upis
    sql(`select set_config('oruzarna.rpc', '1', false); update public.oprema set psa = false where id = 'ZB-KAR-002';`);
    await page.locator('#sp_nalaz').selectOption('ISPRAVNO');   // korak 49: nalaz se bira
    await page.locator('#sheet').getByRole('button', { name: 'Spremi pregled za 3 komada' }).click();
    await expect(poruka(page)).toContainText('samo za sigurnosnu opremu');
    expect(danasnjih(['ZB-UZE-002', 'ZB-KAC-001', 'ZB-KAR-002'])).toBe(0);
    expect(greske.filter((g) => !/400|Bad Request/.test(g))).toEqual([]);
  } finally {
    sql(`select set_config('oruzarna.rpc', '1', false); update public.oprema set psa = true where id = 'ZB-KAR-002';`);
    pocisti();
  }
});

test('skupni pregled skupine preskače komad u karanteni', async ({ page }) => {
  const greske = pratiGreske(page);
  sql(`insert into public.dogadaji (oprema_id, datum, opis, prijavio) values ('ZB-UZE-001', public.danas(), 'Pad na vježbi', 'Ana Članica');
       select set_config('oruzarna.rpc', '1', false); update public.oprema set status = 'KARANTENA' where id = 'ZB-UZE-001';`);
  try {
    await prijavi(page, 'oruzar@test.hr');
    await otvori(page, 'Oprema');
    await page.locator('#view input.search').fill('Edelrid');
    await page.locator('#view .red.gr').filter({ hasText: 'Edelrid Performance Static' }).click();
    const sheet = page.locator('#sheet');
    await sheet.getByRole('button', { name: 'Upiši pregled za sve' }).click();
    await expect(sheet).toContainText('ZB-UZE-001 je u karanteni i nije u ovom upisu.');
    await expect(sheet.locator('h3')).toContainText('× 1');
    await sheet.getByRole('button', { name: 'Svi su ispravni, spremi' }).click();
    await expect(poruka(page)).toContainText('Pregled je upisan za 1 komad.');
    expect(sql(`select status from public.oprema where id = 'ZB-UZE-001'`)).toBe('KARANTENA');
    expect(danasnjih(['ZB-UZE-001'])).toBe(0);
    expect(danasnjih(['ZB-UZE-002'])).toBe(1);

    // ni na Pregledima komad u karanteni ne može se označiti za skupni pregled
    await otvori(page, 'Pregledi');
    await page.locator('#view button.kpi').filter({ hasText: 'Sigurnosna oprema' }).click();
    await expect(page.locator('#view').getByRole('checkbox', { name: /ZB-UZE-001 je u karanteni/ })).toBeDisabled();
    expect(greske).toEqual([]);
  } finally {
    sql(`select set_config('oruzarna.rpc', '1', false); update public.oprema set status = 'NA STANJU' where id = 'ZB-UZE-001';
         delete from public.dogadaji where oprema_id = 'ZB-UZE-001';`);
    pocisti();
  }
});

test('zadužen komad na Pregledima: vidi se kod koga je, a "Označi sve" ga preskače', async ({ page }) => {
  const greske = pratiGreske(page);
  sql(`insert into public.zaduzenja (oprema_id, clan_id, clan_ime, od, rok, status)
       values ('ZB-UZE-002', t.id('clan@test.hr'), 'Ana Članica', public.danas() - 2, public.danas() + 5, 'AKTIVNO');
       select set_config('oruzarna.rpc', '1', false); update public.oprema set status = 'ZADUŽENO' where id = 'ZB-UZE-002';`);
  try {
    await prijavi(page, 'oruzar@test.hr');
    await otvori(page, 'Pregledi');
    const view = page.locator('#view');
    await expect(view.locator('tr').filter({ hasText: 'ZB-UZE-002' })).toContainText('zaduženo, Ana Članica');
    await view.getByRole('button', { name: 'Označi sve u oružarstvu (2)' }).click();
    await expect(view.getByRole('checkbox', { name: 'Označi ZB-UZE-002' })).not.toBeChecked();
    // pojedinačno se može označiti, uz upozorenje u obrascu
    await view.getByRole('checkbox', { name: 'Označi ZB-UZE-002' }).check();
    await view.getByRole('button', { name: 'Upiši pregled za označene (3)' }).click();
    const sheet = page.locator('#sheet');
    await expect(sheet).toContainText('ZB-UZE-002 (zaduženo, Ana Članica) nije u oružarstvu.');
    // rashod za sve traži crveni gumb s jasnim natpisom
    await page.locator('#sp_nalaz').selectOption('ZA RASHOD');
    await expect(sheet).toContainText('Svi označeni komadi trajno se rashoduju.');
    await expect(sheet.locator('#sp_spremi')).toHaveText('Rashoduj 3 komada');
    await expect(sheet.locator('#sp_spremi')).toHaveClass(/dgr/);
    await sheet.getByRole('button', { name: 'Odustani' }).click();
    expect(greske).toEqual([]);
  } finally {
    sql(`delete from public.zaduzenja where oprema_id = 'ZB-UZE-002' and clan_ime = 'Ana Članica';
         select set_config('oruzarna.rpc', '1', false); update public.oprema set status = 'NA STANJU' where id = 'ZB-UZE-002';`);
  }
});

test('odjava briše označeno i filtar', async ({ page }) => {
  await prijavi(page, 'oruzar@test.hr');
  await otvori(page, 'Pregledi');
  await page.locator('#view button.kpi').filter({ hasText: 'Sigurnosna oprema' }).click();
  await page.locator('#view').getByRole('checkbox', { name: 'Označi ZB-UZE-002' }).check();
  await page.evaluate(() => odjavaSad());
  // ponovna prijava kroz obrazac, bez ponovnog učitavanja stranice (inače bi se sve ionako izgubilo)
  await page.locator('#p_email').fill('procelnik@test.hr');
  await page.locator('#p_loz').fill(LOZINKA);
  await page.locator('#p_gumb').click();
  await expect(page.locator('#app')).toBeVisible();
  await otvori(page, 'Pregledi');
  await expect(page.locator('#view').getByRole('heading', { name: 'Na redu za pregled' })).toBeVisible();
  await expect(page.locator('#view').getByRole('button', { name: 'Upiši pregled za označene (0)' })).toBeDisabled();
});

test('obrazac osvježen nakon odbijenog spremanja zadržava nalaz i napomenu', async ({ page }) => {
  const greske = pratiGreske(page);
  try {
    await prijavi(page, 'oruzar@test.hr');
    await otvori(page, 'Pregledi');
    const view = page.locator('#view'), sheet = page.locator('#sheet');
    await view.getByRole('checkbox', { name: 'Označi ZB-UZE-002' }).check();
    await view.getByRole('checkbox', { name: 'Označi ZB-KAC-001' }).check();
    await view.getByRole('button', { name: 'Upiši pregled za označene (2)' }).click();
    await page.locator('#sp_nalaz').selectOption('ZA RASHOD');
    await page.locator('#sp_nap').fill('Plašt prerezan');
    // dok je obrazac otvoren, netko prijavi oštećenje kacige: baza odbija cijeli upis
    sql(`insert into public.dogadaji (oprema_id, datum, opis, prijavio) values ('ZB-KAC-001', public.danas(), 'Pala s police', 'Ana Članica');
         select set_config('oruzarna.rpc', '1', false); update public.oprema set status = 'KARANTENA' where id = 'ZB-KAC-001';`);
    await sheet.locator('#sp_spremi').click();
    await expect(poruka(page)).toContainText('U karanteni');
    // nakon odbijanja aplikacija osvježi podatke u pozadini; drugi dodir ima smisla tek kad stignu
    await expect.poll(() => page.evaluate(() => byId('ZB-KAC-001').status)).toBe('KARANTENA');
    await sheet.locator('#sp_spremi').click();   // popis se osvježi, upisano ostaje
    await expect(sheet).toContainText('Skupni pregled, 1 komad');
    await expect(page.locator('#sp_nalaz')).toHaveValue('ZA RASHOD');
    await expect(page.locator('#sp_nap')).toHaveValue('Plašt prerezan');
    await expect(sheet.locator('#sp_spremi')).toHaveText('Rashoduj 1 komad');
    await sheet.getByRole('button', { name: 'Odustani' }).click();
    expect(sql(`select status from public.oprema where id = 'ZB-UZE-002'`)).toBe('NA STANJU');
    expect(greske.filter((g) => !/400|Bad Request/.test(g))).toEqual([]);
  } finally {
    sql(`select set_config('oruzarna.rpc', '1', false); update public.oprema set status = 'NA STANJU' where id = 'ZB-KAC-001';
         delete from public.dogadaji where oprema_id = 'ZB-KAC-001';`);
  }
});

test('sadržaj zaduženog kompleta nije u oružarstvu', async ({ page }) => {
  sql(`insert into public.zaduzenja (oprema_id, clan_id, clan_ime, od, rok, status)
       values ('ZB-KPL-001', t.id('clan@test.hr'), 'Ana Članica', public.danas() - 1, public.danas() + 5, 'AKTIVNO');
       select set_config('oruzarna.rpc', '1', false); update public.oprema set status = 'ZADUŽENO' where id = 'ZB-KPL-001';`);
  try {
    await prijavi(page, 'oruzar@test.hr');
    await otvori(page, 'Pregledi');
    const view = page.locator('#view');
    await view.locator('button.kpi').filter({ hasText: 'Sigurnosna oprema' }).click();
    await expect(view.locator('tr').filter({ hasText: 'ZB-KAR-001' })).toContainText('u kompletu ZB-KPL-001, zaduženo, Ana Članica');
    await view.getByRole('button', { name: /Označi sve u oružarstvu/ }).click();
    await expect(view.getByRole('checkbox', { name: 'Označi ZB-KAR-001' })).not.toBeChecked();
  } finally {
    sql(`delete from public.zaduzenja where oprema_id = 'ZB-KPL-001' and status = 'AKTIVNO';
         select set_config('oruzarna.rpc', '1', false); update public.oprema set status = 'NA STANJU' where id = 'ZB-KPL-001';`);
  }
});
