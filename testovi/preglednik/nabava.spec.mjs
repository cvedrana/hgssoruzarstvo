import { test, expect } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { prijavi, pratiGreske, poruka } from './pomoc.mjs';

// Pročelnik odobrava s cijenom pred sobom (korak 19 plana): njegove odluke prve su na Početnoj,
// a prije potvrde vidi količinu, cijenu i ukupno, razlog i poveznicu.
const sql = (naredba) => execFileSync('psql', ['-X', '-q', '-t', '-A', '-v', 'ON_ERROR_STOP=1', '-d', process.env.TEST_BAZA, '-c', naredba], { encoding: 'utf8' }).trim();
const zahtjev = (naziv, kol, cijena, napomena) => sql(`insert into public.nabava_plan (naziv, kolicina, cijena, napomena, poveznica, dodao)
  values ('${naziv}', ${kol}, ${cijena}, '${napomena}', 'https://example.com/proizvod', 'Ivo Oružar') returning id`);

test('pročelnik vidi zahtjeve prve na Početnoj i odlučuje s cijenom pred sobom, jedan za drugim', async ({ page }) => {
  const greske = pratiGreske(page);
  const a = zahtjev("Petzl I''D S Descender", 3, 180, 'Stari su istrošeni'), b = zahtjev('Beal Industrie 11 mm, 50 m', 1, 'null', 'Za novu vježbu na stijeni');
  try {
    await prijavi(page, 'procelnik@test.hr');
    const prvi = page.locator('#view .posao').first();
    await expect(prvi).toContainText('2 zahtjeva čekaju tvoju odluku');
    await prvi.getByRole('button', { name: 'Kreni od prvog' }).click();
    const sheet = page.locator('#sheet');
    await expect(sheet).toContainText('Petzl I\'D S Descender');
    await expect(sheet).toContainText('3 komada');
    await expect(sheet).toContainText('ukupno 540 €');
    await expect(sheet).toContainText('Stari su istrošeni');
    await expect(sheet.getByRole('link', { name: 'stranica proizvoda' })).toHaveAttribute('href', 'https://example.com/proizvod');
    await sheet.getByRole('button', { name: 'Odobri · 3 komada · 540 €' }).click();
    await expect(poruka(page)).toContainText('Zahtjev je odobren.');
    // u nizu se odmah otvara sljedeći, bez cijene: pročelnik ga odbija s porukom
    await expect(sheet).toContainText('Beal Industrie 11 mm, 50 m');
    await expect(sheet).toContainText('Cijena nije upisana.');
    await page.locator('#nb_odg').fill('Pošalji cijenu');
    await sheet.getByRole('button', { name: 'Odbij' }).click();
    await expect(poruka(page)).toContainText('Zahtjev je odbijen.');
    expect(sql(`select status || '|' || odlucio from public.nabava_plan where id = ${a}`)).toBe('ODOBRENO|Petra Pročelnik');
    expect(sql(`select status || '|' || odgovor from public.nabava_plan where id = ${b}`)).toBe('ODBIJENO|Pošalji cijenu');
    await expect(page.locator('#view')).not.toContainText('čekaju tvoju odluku');
    expect(greske).toEqual([]);
  } finally {
    sql(`delete from public.nabava_plan where id in (${a}, ${b})`);
  }
});
