import { test, expect } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { prijavi, otvori, pratiGreske } from './pomoc.mjs';

const sql = (naredba) => execFileSync('psql', ['-X', '-q', '-t', '-A', '-v', 'ON_ERROR_STOP=1', '-d', process.env.TEST_BAZA, '-c', naredba], { encoding: 'utf8' }).trim();

// Izvještaji za ispis: inventar i zaduženja u razdoblju; na papiru taman tekst na bijelom i bez obrasca.
test('oružar radi izvještaje i ispisuje ih', async ({ page }) => {
  const greske = pratiGreske(page);
  // zaduženje upisano dok se članica drukčije zvala: izvještaj je vodi pod sadašnjim imenom
  sql(`insert into public.zaduzenja (oprema_id, clan_id, clan_ime, od, rok, status)
       values ('ZB-RAS-001', t.id('clan@test.hr'), 'Ana Stara', public.danas() - 10, public.danas() + 5, 'AKTIVNO');
       insert into public.zaduzenja (oprema_id, clan_id, clan_ime, od, rok, status, vrat)
       values ('ZB-RAS-002', t.id('clan@test.hr'), 'Ana Stara', public.danas() - 20, public.danas() - 8, 'VRACENO', public.danas() - 2)`);
  try {
  await prijavi(page, 'oruzar@test.hr');
  await otvori(page, 'Izvještaji');
  await page.locator('#iz_vrsta').selectOption('inventar');
  await page.getByRole('button', { name: 'Prikaži' }).click();
  const list = page.locator('#izv .izvjestaj');
  await expect(list).toContainText('Inventar opreme');
  await expect(list).toContainText('Ukupno: 10 komada');
  await expect(list).toContainText('HGSS Stanica Zlatar Bistrica');
  await page.locator('#iz_vrsta').selectOption('zaduzenja');
  await page.getByRole('button', { name: 'Prikaži' }).click();
  await expect(page.locator('#izv .izvjestaj h2')).toContainText('Zaduženja od');
  await expect(list).toContainText('Ana Članica · 2 komada');
  await expect(list).not.toContainText('Ana Stara');
  await expect(list).toContainText('Na kraju razdoblja kod članova: 1 komad');
  // razdoblje koje završava prije povrata ZB-RAS-002: tada su kod članice bila oba komada
  const doDana = sql(`select (public.danas() - 5)::text`);
  await page.locator('#iz_do').fill(doDana);
  await page.getByRole('button', { name: 'Prikaži' }).click();
  await expect(list).toContainText('Na kraju razdoblja kod članova: 2 komada');
  await page.locator('#iz_do').fill(sql(`select public.danas()::text`));
  await page.getByRole('button', { name: 'Prikaži' }).click();
  // i na mobitelu tablica ima naslove stupaca
  await expect(page.locator('#izv .izv-t thead')).toBeVisible();
  await expect(page.locator('#izv .izv-t th').filter({ hasText: 'Izdano' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Ispiši ili spremi PDF' })).toBeVisible();
  await page.emulateMedia({ media: 'print' });
  expect(await page.evaluate(() => getComputedStyle(document.querySelector('.izvjestaj')).color)).toBe('rgb(22, 33, 27)');
  await expect(page.locator('.card.noprint').first()).toBeHidden();
  await expect(page.locator('#izv .izvjestaj')).toBeVisible();
  expect(greske).toEqual([]);
  } finally {
    sql(`delete from public.zaduzenja where clan_ime = 'Ana Stara'`);
  }
});

// Dva brza pritiska na Prikaži: odgovor koji kasni ne prepisuje noviji izvještaj (nalaz pregleda PR-a #39).
// Service worker bi zahtjeve uzeo prije page.route, pa je za ovaj test isključen.
test.describe('bez service workera', () => {
test.use({ serviceWorkers: 'block' });
test('zakašnjeli odgovor ne prepisuje noviji izvještaj zaduženja', async ({ page }) => {
  await prijavi(page, 'oruzar@test.hr');
  await otvori(page, 'Izvještaji');
  let prvi = true;
  await page.route(/\/rest\/v1\/zaduzenja\?/, async (r) => {
    const ovaj = prvi; prvi = false;
    if (ovaj) await new Promise((k) => setTimeout(k, 1500));
    await r.continue();
  });
  await page.locator('#iz_od').fill('2020-01-01');
  await page.getByRole('button', { name: 'Prikaži' }).click();      // spori zahtjev
  await page.locator('#iz_od').fill('2026-06-01');
  await page.getByRole('button', { name: 'Prikaži' }).click();      // brzi zahtjev
  await expect(page.locator('#izv .izvjestaj h2')).toContainText('Zaduženja od 01. 06. 2026.');
  await page.waitForTimeout(1800);                                   // spori stiže kasnije i ne smije ništa promijeniti
  await expect(page.locator('#izv .izvjestaj h2')).toContainText('Zaduženja od 01. 06. 2026.');
});
});

// Korak 56: rashodovano ostaje u izvještaju vrijednosti, u razdoblju u kojem je rashodovano.
test('vrijednost opreme: rashod ove godine je u stupcu Rashodovano, a prošle godine je komad još u uporabi', async ({ page }) => {
  const greske = pratiGreske(page);
  sql(`select set_config('oruzarna.rpc', '1', false); update public.oprema set status = 'RASHODOVANO' where id = 'ZB-UZE-003'`);
  try {
    expect(sql(`select rashodovano = public.danas() from public.oprema where id = 'ZB-UZE-003'`)).toBe('t');
    await prijavi(page, 'oruzar@test.hr');
    await otvori(page, 'Izvještaji');
    await page.locator('#iz_vrsta').selectOption('vrijednost');
    const god = new Date().getFullYear();
    await page.locator('#iz_od').fill(`${god}-01-01`);
    await page.getByRole('button', { name: 'Prikaži' }).click();
    const list = page.locator('#izv .izvjestaj');
    await expect(list.locator('th', { hasText: 'Rashodovano u razdoblju' })).toBeVisible();
    await expect(list.locator('tbody tr', { hasText: 'Užad' }).locator('td').nth(4)).toHaveText('1');
    await expect(list.locator('tfoot td').nth(4)).toHaveText('1');
    await expect(list).toContainText('Rashodovano u razdoblju: 1 komad (150 €)');
    await expect(list).toContainText('Na početku razdoblja u uporabi: 10 komada');
    await expect(list).toContainText('Na kraju razdoblja u uporabi: 9 komada');
    // prošla godina: komad je tada još bio u uporabi, a kraj prošle godine je početak ove
    await page.locator('#iz_od').fill(`${god - 1}-01-01`);
    await page.locator('#iz_do').fill(`${god - 1}-12-31`);
    await page.getByRole('button', { name: 'Prikaži' }).click();
    await expect(list).toContainText('Rashodovano u razdoblju: 0 komada');
    await expect(list).toContainText('Na kraju razdoblja u uporabi: 10 komada');
    expect(greske).toEqual([]);
  } finally {
    sql(`set session_replication_role = replica; update public.oprema set status = 'NA STANJU', rashodovano = null where id = 'ZB-UZE-003'`);
  }
});

// Pregled PR-a #97: zbroj se slaže (početak + nabavljeno − rashodovano = kraj) i kad razdoblje počinje dan nakon
// pomicanja sata, i kad je u razdoblju nabavljen komad rashodovan prije nego što se dan rashoda bilježio.
test('vrijednost opreme: početak, nabavljeno, rashodovano i kraj se slažu', async ({ page }) => {
  await prijavi(page, 'oruzar@test.hr');
  const r = await page.evaluate(() => {
    const it = S.items.filter((i) => i.status !== 'RASHODOVANO');
    it[0].nabava = '2026-03-29';                                          // dan pomicanja sata, dan prije Od
    for (const x of [it[1], it[2]]) Object.assign(x, { nabava: '2026-05-01', status: 'RASHODOVANO', rashodovano: null });   // rashod bez dana
    Object.assign(IZV, { od: '2026-03-30', do: '2026-12-31' });
    izvVrijednost();
    const t = IZV.html.replace(/<[^>]+>/g, ' ');
    const broj = (s) => Number((t.match(new RegExp(s + ':? ([0-9]+) komad')) || [])[1]);
    return { pocetak: broj('Na početku razdoblja u uporabi'), novi: broj('Nabavljeno u razdoblju'), rash: broj('Rashodovano u razdoblju'), kraj: broj('Na kraju razdoblja u uporabi') };
  });
  expect(Object.values(r).every(Number.isFinite), JSON.stringify(r)).toBe(true);
  expect(r.pocetak + r.novi - r.rash, JSON.stringify(r)).toBe(r.kraj);
});
