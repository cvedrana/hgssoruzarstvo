import { test, expect } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { prijavi, otvori, pratiGreske, poruka } from './pomoc.mjs';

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
    await expect(view.getByRole('heading', { name: 'Hitno', exact: true })).toBeVisible();
    await expect(view.locator('button.kpi').filter({ hasText: 'Hitno' })).toHaveAttribute('aria-pressed', 'true');
    await view.locator('button.kpi').filter({ hasText: 'Uskoro' }).click();
    await expect(view).toContainText('Sve je pregledano');
    await view.locator('button.kpi').filter({ hasText: 'Sigurnosna oprema' }).click();
    await expect(view.getByRole('heading', { name: 'Sva sigurnosna oprema' })).toBeVisible();
    await expect(redovi).toHaveCount(6);
    await view.getByRole('button', { name: 'Poništi filtar' }).click();
    await expect(view.getByRole('heading', { name: 'Na redu za pregled' })).toBeVisible();

    await view.getByRole('checkbox', { name: 'Označi ZB-UZE-002' }).check();
    await view.getByRole('checkbox', { name: 'Označi ZB-KAR-002' }).check();
    await view.getByRole('button', { name: 'Upiši pregled za označene (2)' }).click();
    const sheet = page.locator('#sheet');
    await expect(sheet).toContainText('Skupni pregled, 2 komada');
    await expect(sheet).toContainText('ZB-UZE-002');
    await expect(sheet).toContainText('ZB-KAR-002');
    await sheet.getByRole('button', { name: 'Spremi pregled za 2 komada' }).click();
    await expect(poruka(page)).toContainText('Pregled je upisan za 2 komada.');
    expect(danasnjih(['ZB-UZE-002', 'ZB-KAR-002'])).toBe(2);
    await expect(view.locator('button.kpi').filter({ hasText: 'Hitno' }).locator('.val')).toHaveText('1');
    await expect(view.getByRole('button', { name: /Upiši pregled za označene/ })).toHaveCount(0);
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
    await view.getByRole('button', { name: /Označi sve na popisu \(3\)/ }).click();
    await view.getByRole('button', { name: 'Upiši pregled za označene (3)' }).click();
    // dok je obrazac otvoren, jedan komad prestane biti sigurnosna oprema: baza mora odbiti cijeli upis
    sql(`select set_config('oruzarna.rpc', '1', false); update public.oprema set psa = false where id = 'ZB-KAR-002';`);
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
    await expect(sheet).toContainText('U karanteni, ne upisuje se ovdje: ZB-UZE-001');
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
