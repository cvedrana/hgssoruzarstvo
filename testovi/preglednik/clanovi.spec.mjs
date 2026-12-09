import { test, expect } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { prijavi, otvori, pratiGreske } from './pomoc.mjs';

test.describe.configure({ mode: 'serial' });
const toast = (page, tekst) => expect(page.locator('.toast').filter({ hasText: tekst })).toBeVisible();

test('oružar dodaje članicu s početnom lozinkom (Edge Function, Admin API)', async ({ page }) => {
  const greske = pratiGreske(page);
  await prijavi(page, 'oruzar@test.hr');
  await otvori(page, 'Članovi');
  await page.getByRole('button', { name: 'Dodaj člana' }).click();
  await page.locator('#c_ime').fill('Nova Članica');
  await page.locator('#c_email').fill('nova@test.hr');
  await page.locator('#c_spol').selectOption('Z');
  await page.locator('#c_loz').fill('kratka');
  await page.locator('#sheet').getByRole('button', { name: 'Spremi' }).click();
  await expect(page.locator('#c_loz_gr')).toContainText('najmanje 10 znakova');   // poruka uz polje
  await page.locator('#c_loz').fill('pocetna-lozinka-123');
  await page.locator('#sheet').getByRole('button', { name: 'Spremi' }).click();
  await toast(page, 'Nova Članica je na popisu. Javi joj lozinku.');
  expect(greske).toEqual([]);
});

test('nova članica se prijavljuje početnom lozinkom i odmah postavlja svoju', async ({ page }) => {
  const greske = pratiGreske(page);
  await prijavi(page, 'nova@test.hr', 'pocetna-lozinka-123');
  await expect(page.locator('#view')).toContainText('Postavi svoju lozinku');
  await expect(page.locator('#tabbar button')).toHaveCount(0);
  await expect(page.locator('#hmeni')).toBeHidden();
  await expect(page.locator('#n_email')).toHaveValue('nova@test.hr');
  await expect(page.locator('#n_loz1')).toBeFocused();
  // početna lozinka ne vrijedi kao nova
  await page.locator('#n_loz1').fill('pocetna-lozinka-123');
  await page.locator('#n_loz2').fill('pocetna-lozinka-123');
  await page.getByRole('button', { name: 'Spremi lozinku' }).click();
  await toast(page, 'Nova lozinka mora biti drukčija od dosadašnje.');
  // osvježavanje u pozadini (npr. povratak iz upravitelja lozinki) ne briše upisano
  await page.locator('#n_loz1').fill('moja-nova-lozinka-1');
  await page.evaluate(() => osvjezi());
  await expect(page.locator('#n_loz1')).toHaveValue('moja-nova-lozinka-1');
  // Enter u polju sprema
  await page.locator('#n_loz2').fill('moja-nova-lozinka-1');
  await page.locator('#n_loz2').press('Enter');
  await toast(page, 'Lozinka je spremljena.');
  await expect(page.locator('#hja')).toContainText('Nova Članica');
  expect(greske).toEqual([]);
});

test('nakon toga se prijavljuje svojom lozinkom, bez ponovne promjene', async ({ page }) => {
  await prijavi(page, 'nova@test.hr', 'moja-nova-lozinka-1');
  await expect(page.locator('#hja')).toContainText('Nova Članica');
  await expect(page.locator('#view')).not.toContainText('Postavi svoju lozinku');
});

test('član bez prava ne može pozvati funkciju za članove', async ({ page }) => {
  await prijavi(page, 'clan@test.hr');
  const odg = await page.evaluate(async () => {
    const s = JSON.parse(localStorage.getItem('oruzarna_sesija_v1'));
    const r = await fetch('/functions/v1/clanovi', { method: 'POST', headers: { Authorization: 'Bearer ' + s.access_token, apikey: 'x', 'Content-Type': 'application/json' },
      body: JSON.stringify({ clan: { ime: 'Uljez', email: 'uljez@test.hr', uloga: 'oruzar' }, lozinka: 'neka-duga-lozinka' }) });
    return { status: r.status, tijelo: await r.json() };
  });
  expect(odg.status).toBe(403);
  expect(odg.tijelo.message).toContain('samo oružar');
});

test('ako upis člana ne uspije, novi račun za prijavu se briše', async ({ page }) => {
  await prijavi(page, 'oruzar@test.hr');
  const odg = await page.evaluate(async () => {
    const s = JSON.parse(localStorage.getItem('oruzarna_sesija_v1'));
    const r = await fetch('/functions/v1/clanovi', { method: 'POST', headers: { Authorization: 'Bearer ' + s.access_token, apikey: 'x', 'Content-Type': 'application/json' },
      body: JSON.stringify({ clan: { ime: 'Kriva Uloga', email: 'kriva@test.hr', uloga: 'kralj' }, lozinka: 'neka-duga-lozinka' }) });
    return r.status;
  });
  expect(odg).toBe(400);
  await page.evaluate(() => localStorage.clear());
  await page.goto('/');
  await page.locator('#p_email').fill('kriva@test.hr');
  await page.locator('#p_loz').fill('neka-duga-lozinka');
  await page.locator('#p_gumb').click();
  await expect(page.locator('#prijava')).toContainText(/nisu točni/);
});

// Lozinku oružaru ili pročelniku mijenja samo pročelnik ili on sam; postojeći račun se dira tek kad je član upisan.
const pozoviClanove = (page, tijelo) => page.evaluate(async (t) => {
  const s = JSON.parse(localStorage.getItem('oruzarna_sesija_v1'));
  const r = await fetch('/functions/v1/clanovi', { method: 'POST', headers: { Authorization: 'Bearer ' + s.access_token, apikey: 'x', 'Content-Type': 'application/json' },
    body: JSON.stringify(t) });
  return { status: r.status, tijelo: await r.json() };
}, tijelo);

async function pročelnikSePrijavljuje(page) {
  await page.evaluate(() => localStorage.clear());
  await prijavi(page, 'procelnik@test.hr');
  await expect(page.locator('#hja')).toContainText('Petra Pročelnik');
}

test('oružar ne mijenja lozinku pročelniku', async ({ page }) => {
  await prijavi(page, 'oruzar@test.hr');
  const odg = await pozoviClanove(page, { clan: { id: '10000000-0000-4000-8000-000000000002', ime: 'Petra Pročelnik', email: 'procelnik@test.hr', uloga: 'procelnik' },
    lozinka: 'tuda-lozinka-1234' });
  expect(odg.status).toBe(403);
  expect(odg.tijelo.message).toContain('samo pročelnik');
  await pročelnikSePrijavljuje(page);
});

test('oružar ne preuzima pročelnikov račun kao "novog člana" s istom adresom', async ({ page }) => {
  await prijavi(page, 'oruzar@test.hr');
  const odg = await pozoviClanove(page, { clan: { ime: 'Netko Novi', email: 'procelnik@test.hr', uloga: 'clan' }, lozinka: 'tuda-lozinka-1234' });
  expect(odg.status).toBe(400);
  await pročelnikSePrijavljuje(page);
});

const sql = (naredba) => execFileSync('psql', ['-X', '-q', '-t', '-A', '-v', 'ON_ERROR_STOP=1', '-d', process.env.TEST_BAZA, '-c', naredba], { encoding: 'utf8' }).trim();

test('oružar u obrascu pročelnika i blagajnika ne mijenja ono što smije samo pročelnik (pregled PR-a #52)', async ({ page }) => {
  sql(`update public.clanovi set blagajna = true where email = 'clan@test.hr'`);
  try {
    await prijavi(page, 'oruzar@test.hr');
    const obrazac = (email) => page.evaluate((e) => clanForm(CL.find((c) => c.email === e).id), email);
    await obrazac('procelnik@test.hr');
    for (const id of ['#c_email', '#c_akt', '#c_uloga']) await expect(page.locator(id)).toBeDisabled();
    await expect(page.locator('#sheet')).toContainText('Adresu ovog računa mijenja pročelnik.');
    await obrazac('clan@test.hr');   // vodi blagajnu
    await expect(page.locator('#c_email')).toBeDisabled();
    await expect(page.locator('#c_akt')).toBeDisabled();
    await expect(page.locator('#c_uloga')).toBeEnabled();
    await obrazac('clan2@test.hr');  // običan član
    for (const id of ['#c_email', '#c_akt', '#c_uloga']) await expect(page.locator(id)).toBeEnabled();
    // ime se i dalje sprema (zaključana polja šalju dosadašnje vrijednosti, pa ih baza ne odbija)
    await obrazac('clan@test.hr');
    await page.locator('#c_ime').fill('Ana Članica');
    await page.locator('#sheet').getByRole('button', { name: 'Spremi' }).click();
    await expect(page.locator('.toast').filter({ hasText: 'Spremljeno.' })).toBeVisible();
  } finally {
    sql(`update public.clanovi set blagajna = false where email = 'clan@test.hr'`);
  }
});
