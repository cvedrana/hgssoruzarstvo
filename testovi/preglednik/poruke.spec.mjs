import { test, expect } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { prijavi, otvori, pratiGreske } from './pomoc.mjs';

// Poruke (korak 24 plana): greška stoji uz polje koje fali, uspjeh se vidi iznad donje trake s kvačicom,
// a "Na servis" greškom poništava se jednim dodirom (osim sigurnosne opreme, koja sa servisa izlazi pregledom).
const kontrast = (page, sel) => page.locator(sel).first().evaluate((e) => {
  const rgb = (s) => (s.match(/[\d.]+/g) || []).map(Number).slice(0, 3);
  const lum = ([r, g, b]) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
  const s = getComputedStyle(e), a = lum(rgb(s.color)), b = lum(rgb(s.backgroundColor));
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
});

test('greška stoji uz polje: polje je označeno i u fokusu, a poruka nestaje kad se upiše', async ({ page }) => {
  const greske = pratiGreske(page);
  await prijavi(page, 'oruzar@test.hr');
  await page.evaluate(() => openItem('ZB-UZE-001'));
  await page.locator('#sheet').getByRole('button', { name: 'Prijavi oštećenje' }).click();
  await page.locator('#g_vrsta').selectOption('Udar');   // korak 49: vrsta se bira
  await page.locator('#sheet').getByRole('button', { name: 'Prijavi i stavi u karantenu' }).click();
  const opis = page.locator('#g_opis'), gr = page.locator('#g_opis_gr');
  await expect(gr).toHaveText('Opiši što se dogodilo.');
  await expect(opis).toHaveAttribute('aria-invalid', 'true');
  await expect(opis).toHaveAttribute('aria-describedby', /g_opis_gr/);
  await expect(opis).toBeFocused();
  await expect(page.locator('.toast')).toHaveCount(0);   // ne i poruka na dnu
  await opis.fill('Pao s police');
  await expect(gr).toHaveCount(0);
  await expect(opis).not.toHaveAttribute('aria-invalid', 'true');
  // dok je list otvoren, poruka iz baze stoji na vrhu (ne prekriva gumbe na dnu lista), a dodir prolazi kroz nju do ×
  await page.evaluate(() => toast('Nema veze s bazom.', 'bad'));
  const t = await page.locator('.toast.t-bad').evaluate((e) => e.getBoundingClientRect().toJSON());
  expect(t.top).toBeLessThan(60);
  expect(await page.locator('.toast.t-bad').evaluate((e) => getComputedStyle(e).pointerEvents)).toBe('none');

  // obrazac člana: prazno ime i neispravna adresa svaka ima svoju poruku
  await page.locator('#sheet button.x').first().click();
  await page.locator('#sheet').getByRole('button', { name: 'Odbaci izmjene' }).click();   // korak 63: upisano se ne baca bez pitanja
  await otvori(page, 'Članovi');
  await page.getByRole('button', { name: 'Dodaj člana' }).click();
  await page.locator('#sheet').getByRole('button', { name: 'Spremi' }).click();
  await expect(page.locator('#c_ime_gr')).toHaveText('Upiši ime i prezime.');
  await page.locator('#c_ime').fill('Novi Član');
  await page.locator('#sheet').getByRole('button', { name: 'Spremi' }).click();
  await expect(page.locator('#c_spol_gr')).toContainText('Odaberi spol.');   // spol je obavezan za novog člana
  await page.locator('#c_spol').selectOption('M');
  await page.locator('#c_email').fill('nije-adresa');
  await page.locator('#sheet').getByRole('button', { name: 'Spremi' }).click();
  await expect(page.locator('#c_email_gr')).toHaveText('Upiši ispravnu adresu e-pošte.');
  await expect(page.locator('#c_email')).toBeFocused();
  expect(greske).toEqual([]);
});

test('uspjeh je iznad donje trake, čitljiv, a "Na servis" se može poništiti', async ({ page }) => {
  const greske = pratiGreske(page);
  await prijavi(page, 'oruzar@test.hr');
  await page.evaluate(() => openItem('ZB-RAS-001'));   // ručna svjetiljka, nije sigurnosna oprema
  await page.locator('#sheet').getByRole('button', { name: 'Na servis' }).click();
  const poruka = page.locator('.toast.t-ok').filter({ hasText: 'na servisu' });
  await expect(poruka).toBeVisible();
  const [p, traka] = await Promise.all([poruka.evaluate((e) => e.getBoundingClientRect().toJSON()),
    page.locator('#tabbar').evaluate((e) => e.getBoundingClientRect().toJSON())]);
  expect(p.bottom).toBeLessThanOrEqual(traka.top);          // ne skriva se iza donje trake
  expect(traka.top - p.bottom).toBeLessThan(60);             // i stoji odmah iznad nje
  expect(await kontrast(page, '.toast.t-ok')).toBeGreaterThanOrEqual(4.5);
  // i sama poruka se razlikuje od stranice (prije tamnozelena na tamnom, 1,1 : 1)
  const podloga = await page.evaluate(() => [getComputedStyle(document.querySelector('.toast.t-ok')).backgroundColor, getComputedStyle(document.body).backgroundColor]);
  expect(podloga[0]).not.toBe(podloga[1]);
  await poruka.getByRole('button', { name: 'Poništi' }).click();
  await expect(page.locator('.toast.t-ok').filter({ hasText: 'vraćeno na mjesto' })).toBeVisible();
  expect(await page.evaluate(() => byId('ZB-RAS-001').status)).toBe('NA STANJU');
  expect(greske).toEqual([]);
});

test('poruka je iznad trake zadužnice kad je ona otvorena', async ({ page }) => {
  await prijavi(page, 'oruzar@test.hr');
  await otvori(page, 'Oprema');
  await page.locator('#view input.search').fill('Duo S');
  await page.getByRole('button', { name: 'Dodaj na zadužnicu', exact: true }).first().click();
  await expect(page.locator('#kos')).toHaveClass(/on/);
  await page.evaluate(() => toast('Probna poruka.', 'ok'));
  const [t, kos] = await Promise.all([page.locator('.toast.t-ok').last().evaluate((e) => e.getBoundingClientRect().toJSON()),
    page.locator('#kos').evaluate((e) => e.getBoundingClientRect().toJSON())]);
  expect(t.bottom).toBeLessThanOrEqual(kos.top);
  await page.evaluate(() => { KOS = []; kosSpremi(); kosTraka(); });
});

// Nalaz pregleda PR-a #43: obrazac opreme postoji i na kartici Novo i u listu za izmjenu, s istim oznakama polja.
test('izmjena komada dok je otvorena kartica Novo sprema ono što je upisano u listu', async ({ page }) => {
  const greske = pratiGreske(page);
  await prijavi(page, 'oruzar@test.hr');
  const staro = await page.evaluate(() => byId('ZB-RAS-001').naziv);
  await page.evaluate(() => go('novo'));
  await page.locator('#view #f_naziv').fill('Nešto sasvim drugo');
  await page.evaluate(() => openItem('ZB-RAS-001'));
  await page.locator('#sheet').getByRole('button', { name: 'Uredi' }).click();
  await page.locator('#sheet #f_naziv').fill('');
  await page.locator('#sheet').getByRole('button', { name: 'Spremi' }).click();
  await expect(page.locator('#sheet #f_naziv_gr')).toHaveText('Upiši naziv opreme.');   // poruka u listu, ne iza njega
  await page.locator('#sheet #f_naziv').fill(staro + ' (izmjena)');
  await page.locator('#sheet').getByRole('button', { name: 'Spremi' }).click();
  await expect.poll(() => page.evaluate(() => byId('ZB-RAS-001').naziv)).toBe(staro + ' (izmjena)');
  await page.evaluate((n) => izmijeni('oprema', 'id', 'ZB-RAS-001', { naziv: n }), staro);
  expect(greske).toEqual([]);
});

// Ispravci nakon neovisnog pregleda PR-a #49
const sql = (naredba) => execFileSync('psql', ['-X', '-q', '-t', '-A', '-v', 'ON_ERROR_STOP=1', '-d', process.env.TEST_BAZA, '-c', naredba], { encoding: 'utf8' }).trim();

test('dok je list otvoren, gumb Poništi u poruci ne stoji na × lista', async ({ page }) => {
  await prijavi(page, 'oruzar@test.hr');
  await page.evaluate(() => openItem('ZB-UZE-001'));
  await page.evaluate(() => toast('Zadužnica je ispražnjena.', 'ok', 8000, { t: 'Poništi', f: () => {} }));
  const [t, x] = await Promise.all([page.locator('.toast').last().evaluate((e) => e.getBoundingClientRect().toJSON()),
    page.locator('#sheet .sheet-h .x').first().evaluate((e) => e.getBoundingClientRect().toJSON())]);
  expect(t.right).toBeLessThanOrEqual(x.left);   // dodir na × ne poništava prethodnu radnju
});

test('greška uz polje ostaje dok se polje ne ispravi: tekst u drugom polju i odlazak iz polja je ne brišu', async ({ page }) => {
  const greske = pratiGreske(page);
  await prijavi(page, 'oruzar@test.hr');
  await otvori(page, 'Članovi');
  await page.getByRole('button', { name: 'Dodaj člana' }).click();
  await page.locator('#c_ime').fill('Novi Član');
  await page.locator('#c_email').fill('novi.clan@test.hr');
  await page.locator('#sheet').getByRole('button', { name: 'Spremi' }).click();
  await expect(page.locator('#c_spol_gr')).toContainText('Odaberi spol.');
  await page.locator('#c_email').fill('novi.clan2@test.hr');
  await page.locator('#c_ime').focus();   // e-pošta je promijenjena, ali spol i dalje nije odabran
  await expect(page.locator('#c_spol_gr')).toContainText('Odaberi spol.');
  await expect(page.locator('#c_spol')).toHaveAttribute('aria-invalid', 'true');
  await page.locator('#c_spol').selectOption('Z');
  await expect(page.locator('#c_spol_gr')).toHaveCount(0);
  await expect(page.locator('#c_spol')).not.toHaveAttribute('aria-invalid', 'true');
  // skener: nepoznata oznaka i Enter; poruka ostaje i kad polje izgubi fokus
  await page.locator('#sheet button.x').first().click();
  await page.evaluate(() => scanPrompt('otvori'));
  await page.locator('#sk_kod').fill('ZB-NEMA-999');
  await page.locator('#sk_kod').press('Enter');
  await expect(page.locator('#sk_kod_gr')).toContainText('nije u inventaru');
  await page.locator('#sk_kod').blur();
  await expect(page.locator('#sk_kod_gr')).toContainText('nije u inventaru');
  expect(greske).toEqual([]);
});

test('greška se čitaču zaslona javlja odmah i samo jednom', async ({ page }) => {
  await prijavi(page, 'oruzar@test.hr');
  await page.evaluate(() => toast('Nema veze s bazom.', 'bad'));
  await expect(page.locator('.toast.t-bad')).toBeVisible();
  await expect(page.locator('.toasti [role=alert]')).toHaveCount(0);   // ne alert unutar područja poruka (čitalo bi se dvaput)
  await expect(page.locator('.toast.t-bad span')).toHaveAttribute('aria-hidden', 'true');
  await expect(page.locator('body > [role=alert]')).toHaveText('Nema veze s bazom.');
});

test('"Na servis" ne nudi Poništi kad je zahtjev za komad stigao nakon zadnjeg učitavanja', async ({ page }) => {
  await prijavi(page, 'oruzar@test.hr');
  await page.evaluate(() => openItem('ZB-RAS-001'));
  // član traži svjetiljku dok oružar ima otvorenu njezinu karticu
  const z = sql(`insert into public.zaduzenja (oprema_id, clan_id, clan_ime, od, rok, status)
    values ('ZB-RAS-001', t.id('clan2@test.hr'), 'Član Drugi', public.danas(), public.danas() + 3, 'ZAHTJEV') returning id`);
  try {
    await page.locator('#sheet').getByRole('button', { name: 'Na servis' }).click();
    const p = page.locator('.toast.t-ok').filter({ hasText: 'na servisu' });
    await expect(p).toBeVisible();
    await expect(p.getByRole('button', { name: 'Poništi' })).toHaveCount(0);   // odbijeni zahtjev ne bi se vratio
    expect(sql(`select status from public.zaduzenja where id = ${z}`)).toBe('ODBIJENO');
  } finally {
    sql(`delete from public.zaduzenja where id = ${z};
         select set_config('oruzarna.rpc', '1', false); update public.oprema set status = 'NA STANJU' where id = 'ZB-RAS-001'`);
  }
});
