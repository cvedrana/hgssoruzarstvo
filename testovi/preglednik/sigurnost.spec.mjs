import { test, expect } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { prijavi, otvori, pratiGreske } from './pomoc.mjs';

// Podaci iz baze ne smiju postati kod. Navodnik u veličini robe nekad je u oružarevu "Izdaj" ubacivao naredbu.
// Baza takvu veličinu više ne prima (ni dulju od 12 znakova, korak 43), pa se zahtjev ovdje upisuje izravno, kao da je
// stigao prije tih provjera: ograničenje duljine se za taj upis makne i vrati bez provjere starih redova (not valid).
const sql = (naredba) => execFileSync('psql', ['-X', '-q', '-v', 'ON_ERROR_STOP=1', '-d', process.env.TEST_BAZA, '-c', naredba], { encoding: 'utf8' });

test('navodnik u podacima ne postaje kod (veličina robe i gumb Izdaj)', async ({ page }) => {
  const greske = pratiGreske(page);
  sql(`begin;
       alter table public.roba_zahtjevi drop constraint if exists roba_zahtjevi_duljina;
       insert into public.roba_zahtjevi (clan, artikl, velicina, razlog)
         values ('10000000-0000-4000-8000-000000000004', 1, $$M');window.__podmetnuto=1;('$$, 'test podmetanja');
       alter table public.roba_zahtjevi add constraint roba_zahtjevi_duljina check (length(razlog) <= 300 and length(velicina) <= 12) not valid;
       commit;`);
  try {
    await prijavi(page, 'oruzar@test.hr');
    await otvori(page, 'Roba');
    const red = page.locator('#view .zad').filter({ hasText: 'test podmetanja' });
    await red.getByRole('button', { name: 'Izdaj', exact: true }).click();
    await expect(page.locator('#sheet')).toContainText('Izdaj robu');
    expect(await page.evaluate(() => window.__podmetnuto)).toBeUndefined();
    expect(greske).toEqual([]);
  } finally {
    sql(`delete from public.roba_zahtjevi where razlog = 'test podmetanja'`);
  }
});

test('drugi dodir dok radnja traje ne šalje je ponovno', async ({ page }) => {
  await prijavi(page, 'clan@test.hr');
  const r = await page.evaluate(async () => {
    let poziva = 0;
    const posao = () => new Promise((ok) => { poziva++; setTimeout(ok, 300); });
    const [prva, druga] = await Promise.all([radnja(posao, null, true), radnja(posao, null, true)]);
    return { poziva, prva, druga };
  });
  expect(r).toEqual({ poziva: 1, prva: true, druga: false });
});
