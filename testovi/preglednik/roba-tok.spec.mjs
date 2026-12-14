import { test, expect } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { prijavi, otvori, pratiGreske, poruka } from './pomoc.mjs';

// Korak 73: roba od zahtjeva člana preko narudžbe i izdavanja do povrata na zalihu, kroz sučelje oba korisnika.
const sql = (n) => execFileSync('psql', ['-X', '-q', '-t', '-A', '-v', 'ON_ERROR_STOP=1', '-d', process.env.TEST_BAZA, '-c', n], { encoding: 'utf8' }).trim();
const zaliha = () => Number(sql(`select kolicina from public.roba_zaliha where artikl = 1 and velicina = 'M'`));
// i kad test padne, Markovi zahtjevi i zaliha se vraćaju, da ne smetaju drugim testovima
test.afterEach(() => sql(`delete from public.roba_zahtjevi where clan in (select id from public.clanovi where email in ('clan2@test.hr', 'bivsi@test.hr'));
  delete from public.roba_izdano where clan = (select id from public.clanovi where email = 'clan2@test.hr');
  update public.roba_zaliha set kolicina = 2 where artikl = 1 and velicina = 'M'`));
const novi = (browser) => browser.newContext({ baseURL: test.info().project.use.baseURL, serviceWorkers: 'block', locale: 'hr-HR', timezoneId: 'Europe/Zagreb' });

test('zahtjev za robu: član traži, oružar naruči pa izda, član vidi, povrat ide na skladište', async ({ page, browser }) => {
  const greske = pratiGreske(page);
  sql(`delete from public.roba_zahtjevi where clan = (select id from public.clanovi where email = 'clan2@test.hr');
       delete from public.roba_izdano where clan = (select id from public.clanovi where email = 'clan2@test.hr');
       update public.roba_zaliha set kolicina = 2 where artikl = 1 and velicina = 'M'`);
  // član
  await prijavi(page, 'clan2@test.hr');
  await otvori(page, 'Roba');
  await page.locator('#view').getByRole('button', { name: 'Zatraži robu' }).click();
  await page.locator('#r_vel').selectOption('M');
  await page.locator('#r_razlog').fill('Stara je poderana');
  await page.locator('#sheet').getByRole('button', { name: 'Pošalji oružaru' }).click();
  await expect(poruka(page)).toContainText('Zahtjev je poslan oružaru.');
  await expect(page.locator('#view')).toContainText('Stara je poderana');

  // oružar: naručeno, pa izdaj po zahtjevu
  const ctx = await novi(browser), o = await ctx.newPage();
  const greskeO = pratiGreske(o);
  await prijavi(o, 'oruzar@test.hr');
  await otvori(o, 'Roba');
  const zah = o.locator('#view .zad').filter({ hasText: 'Marko Član' });
  await zah.getByRole('button', { name: 'Naručeno' }).click();
  await expect(poruka(o)).toContainText('Zahtjev je označen kao naručen.');
  await expect(zah.getByRole('button', { name: 'Naručeno' })).toHaveCount(0);
  await zah.getByRole('button', { name: 'Izdaj' }).click();
  await expect(o.locator('#r_clan')).toBeDisabled();             // korak 73: po zahtjevu se izdaje samo tom članu
  await expect(o.locator('#r_clan')).toHaveValue(/.+/);
  await expect(o.locator('#r_vel')).toHaveValue('M');
  await o.locator('#r_izdaj').click();
  await expect(poruka(o)).toContainText('Izdano: HGSS majica kratki rukav, M · Marko Član');
  expect(zaliha()).toBe(1);
  expect(sql(`select status from public.roba_zahtjevi where clan = (select id from public.clanovi where email = 'clan2@test.hr')`)).toBe('IZDANO');

  // član vidi izdano
  await page.reload();
  await otvori(page, 'Roba');
  await expect(page.locator('#view')).toContainText('HGSS majica kratki rukav');
  await expect(page.locator('#view').getByRole('button', { name: 'Otkaži zahtjev' })).toHaveCount(0);

  // oružar: povrat na skladište s kartona člana
  await o.evaluate(() => robaKarton(CL.find((c) => c.email === 'clan2@test.hr').id));
  await o.locator('#sheet').getByRole('button', { name: 'Vrati' }).click();
  await o.locator('#sheet').getByRole('button', { name: 'Vrati na skladište' }).click();
  await expect(poruka(o)).toContainText('Vraćeno na skladište.');
  expect(zaliha()).toBe(2);
  expect(greske).toEqual([]);
  expect(greskeO).toEqual([]);
  await ctx.close();
});

test('član otkaže zahtjev, a oružar odbije drugi s obrazloženjem', async ({ page, browser }) => {
  sql(`delete from public.roba_zahtjevi where clan = (select id from public.clanovi where email = 'clan2@test.hr')`);
  await prijavi(page, 'clan2@test.hr');
  await otvori(page, 'Roba');
  const posalji = async () => {
    await page.locator('#view').getByRole('button', { name: 'Zatraži robu' }).click();
    await page.locator('#sheet').getByRole('button', { name: 'Pošalji oružaru' }).click();
    await expect(poruka(page)).toContainText('Zahtjev je poslan oružaru.');
  };
  await posalji();
  await page.locator('#view').getByRole('button', { name: 'Otkaži zahtjev' }).click();
  await page.locator('#sheet').getByRole('button', { name: 'Otkaži zahtjev' }).click();
  await expect(poruka(page)).toContainText('Zahtjev je otkazan.');
  expect(sql(`select status from public.roba_zahtjevi where clan = (select id from public.clanovi where email = 'clan2@test.hr')`)).toBe('OTKAZANO');

  await posalji();
  const ctx = await novi(browser), o = await ctx.newPage();
  await prijavi(o, 'oruzar@test.hr');
  await otvori(o, 'Roba');
  await o.locator('#view .zad').filter({ hasText: 'Marko Član' }).getByRole('button', { name: 'Odbij' }).click();
  await o.locator('#r_odg').fill('Majica je izdana prošli mjesec');
  await o.locator('#sheet').getByRole('button', { name: 'Odbij' }).click();
  await expect(poruka(o)).toContainText('Zahtjev je odbijen.');
  await ctx.close();
  await page.reload();
  await otvori(page, 'Roba');
  await expect(page.locator('#view')).toContainText('Oružar: Majica je izdana prošli mjesec');
});

test('zahtjev člana koji više nije aktivan: obrazac kaže da ga treba odbiti, izdavanje je zaključano', async ({ page }) => {
  sql(`insert into public.roba_zahtjevi (clan, artikl, velicina, razlog) select id, 1, 'M', '' from public.clanovi where email = 'bivsi@test.hr'`);
  await prijavi(page, 'oruzar@test.hr');
  await otvori(page, 'Roba');
  await page.locator('#view .zad').filter({ hasText: 'Bivši Član' }).getByRole('button', { name: 'Izdaj' }).click();
  await expect(page.locator('#sheet')).toContainText('više nije aktivan, pa mu se roba ne izdaje');
  await expect(page.locator('#r_izdaj')).toBeDisabled();
});
