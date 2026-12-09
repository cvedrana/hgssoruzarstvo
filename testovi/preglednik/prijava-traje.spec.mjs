import { test, expect } from '@playwright/test';
import { prijavi } from './pomoc.mjs';

// Prijava ne istječe sama (korak 29 plana): više kartica i kratki prekid Supabasea ne odjavljuju člana.
// Testni poslužitelj mijenja žeton za osvježavanje kao Supabase: kad se pošalje stari, zatvara se cijela prijava,
// a odjava bez scope=local odjavljuje člana na svim uređajima.
test.use({ serviceWorkers: 'block' });
const REST = /\/rest\/v1\//;
const OSVJEZI = /\/auth\/v1\/token\?grant_type=refresh_token/;
const istekni = (page) => page.evaluate(() => { SES.expires_at = 1; spremiSes(SES); });
async function prijavljen(page) {
  await expect(page.locator('#app')).toBeVisible();
  await expect(page.locator('#p_email')).toHaveCount(0);
}

test('kartica koja je dugo bila u pozadini ne troši stari žeton i nikoga ne odjavljuje', async ({ page, context }) => {
  await prijavi(page, 'oruzar@test.hr');
  const druga = await context.newPage();
  await druga.goto('/');
  await prijavljen(druga);
  const stara = await druga.evaluate(() => JSON.stringify(SES));
  // prva kartica dvaput osvježi prijavu (kao kroz dva sata), a druga je bila zamrznuta i to nije vidjela
  await page.evaluate(async () => { await osvjeziSes(SES.access_token); await osvjeziSes(SES.access_token); });
  await druga.evaluate((s) => { SES = JSON.parse(s); SES.expires_at = 1; }, stara);
  await druga.evaluate(() => osvjezi());
  await prijavljen(druga);
  // ni prva kartica nije odjavljena
  await istekni(page);
  await page.evaluate(() => osvjezi());
  await prijavljen(page);
  await druga.evaluate(() => osvjezi());
  await prijavljen(druga);
});

test('kratki prekid Supabasea ne odjavljuje, a aplikacija radi sa spremljenim podacima', async ({ page }) => {
  await page.addInitScript(() => { window.CEKANJE = { citanje: 1500, spremanje: 3000 }; });
  await prijavi(page, 'oruzar@test.hr');
  await istekni(page);
  // osvježavanje prijave vraća 503
  await page.route(OSVJEZI, (r) => r.fulfill({ status: 503, contentType: 'text/plain', body: 'Service Unavailable' }));
  await page.evaluate(() => osvjezi().catch(() => {}));
  await expect(page.locator('#probni .bezveze')).toBeVisible();
  await prijavljen(page);
  expect(await page.evaluate(() => !!localStorage.getItem('oruzarna_sesija_v1'))).toBe(true);
  // osvježavanje prijave bez odgovora odustaje, pa ne zaključa sve ostale zahtjeve
  await page.unroute(OSVJEZI);
  await page.route(OSVJEZI, () => {});
  const t0 = Date.now();
  await page.evaluate(() => osvjezi().catch(() => {}));
  expect(Date.now() - t0).toBeLessThan(6000);
  await prijavljen(page);
  await page.unroute(OSVJEZI);
  // baza se ponovno pokreće (503): aplikacija se otvara sa spremljenim podacima, a ne s greškom
  await page.route(REST, (r) => r.fulfill({ status: 503, contentType: 'application/json', body: '{"message":"Database client error"}' }));
  await page.reload();
  await prijavljen(page);
  await expect(page.locator('#probni .bezveze')).toBeVisible();
  await page.unroute(REST);
  // Supabase se vratio: svježi podaci bez nove prijave
  await page.evaluate(() => osvjezi());
  await expect(page.locator('#probni .bezveze')).toHaveCount(0);
  expect(await page.evaluate(() => SES.expires_at - Date.now() / 1000)).toBeGreaterThan(3000);
});

test('odjava na jednom uređaju ne odjavljuje člana na drugom, a odjavljuje druge kartice istog preglednika', async ({ page, context, browser }) => {
  await prijavi(page, 'clan@test.hr');
  const mobitel = await browser.newContext({ baseURL: test.info().project.use.baseURL, serviceWorkers: 'block' });
  const m = await mobitel.newPage();
  await prijavi(m, 'clan@test.hr');
  const kartica = await context.newPage();
  await kartica.goto('/');
  await prijavljen(kartica);
  await page.evaluate(() => odjavaSad());
  await expect(page.locator('#p_email')).toBeVisible();
  await expect(kartica.locator('#p_email')).toBeVisible();   // ista prijava, druga kartica: i ona je odjavljena
  // mobitel ostaje prijavljen i kad osvježi prijavu
  await istekni(m);
  await m.evaluate(() => osvjezi());
  await prijavljen(m);
  await mobitel.close();
});

// Ispravci nakon neovisnog pregleda PR-a #54
test('409 pri osvježavanju (dvije kartice u isti čas) ne odjavljuje', async ({ page }) => {
  await prijavi(page, 'oruzar@test.hr');
  await istekni(page);
  await page.route(OSVJEZI, (r) => r.fulfill({ status: 409, contentType: 'application/json',
    body: '{"code":409,"error_code":"conflict","msg":"Too many concurrent token refresh requests on the same session or refresh token"}' }));
  await page.evaluate(() => osvjezi().catch(() => {}));
  await expect(page.locator('#probni .bezveze')).toBeVisible();
  await prijavljen(page);
  await page.unroute(OSVJEZI);
  await page.evaluate(() => osvjezi());
  await expect(page.locator('#probni .bezveze')).toHaveCount(0);
});

test('kartica koja se upravo učitava ispočetka ne vraća odjavu napravljenu u drugoj kartici', async ({ page, context }) => {
  await prijavi(page, 'oruzar@test.hr');
  const druga = await context.newPage();
  await druga.goto('/');
  await prijavljen(druga);
  // prva kartica osvježava prijavu na slabom signalu, a i ponovno učitavanje stranice joj traje
  await istekni(page);
  // Supabase osvježavanje odmah obradi, a odgovor kasni
  await page.route(OSVJEZI, async (r) => { const odg = await r.fetch(); await new Promise((k) => setTimeout(k, 1500)); await r.fulfill({ response: odg }).catch(() => {}); });
  await page.evaluate(() => { osvjezi().catch(() => {}); });
  await page.waitForTimeout(200);
  await page.route((u) => new URL(u).pathname === '/', async (r) => { await new Promise((k) => setTimeout(k, 3000)); await r.continue().catch(() => {}); });
  await druga.evaluate(() => odjavaSad());
  await druga.waitForTimeout(2500);   // odgovor na osvježavanje stigne dok se prva kartica još učitava
  expect(await druga.evaluate(() => localStorage.getItem('oruzarna_sesija_v1'))).toBeNull();
  expect(await druga.evaluate(() => localStorage.getItem('oruzarna_podaci_v1'))).toBeNull();
  await page.unroute(OSVJEZI);
});

test('poruka funkcije clanovi uz 502 stiže do člana, a 502 Supabasea znači da se provjeri spremanje', async ({ page }) => {
  await prijavi(page, 'oruzar@test.hr');
  const FUNKCIJA = /\/functions\/v1\/clanovi/;
  await page.route(FUNKCIJA, (r) => r.fulfill({ status: 502, contentType: 'application/json',
    body: JSON.stringify({ message: 'Lozinka je promijenjena, ali to se nije zapisalo. Za minutu postavi još jednu, drukčiju.', izvor: 'clanovi' }) }));
  expect(await page.evaluate(() => funkcija('clanovi', {}).catch((e) => e.message))).toContain('Lozinka je promijenjena');
  await page.unroute(FUNKCIJA);
  await page.route(FUNKCIJA, (r) => r.fulfill({ status: 502, contentType: 'application/json', body: '{"message":"An invalid response was received from the upstream server"}' }));
  expect(await page.evaluate(() => funkcija('clanovi', {}).catch((e) => e.message))).toContain('Možda je ipak spremljeno');
  await page.unroute(FUNKCIJA);
});

test('kartica koja dugo drži ključ za osvježavanje ne zaključa prijavu u ostalima', async ({ page, context }) => {
  await page.addInitScript(() => { window.CEKANJE = { citanje: 1000, spremanje: 3000 }; });
  await prijavi(page, 'oruzar@test.hr');
  const druga = await context.newPage();
  await druga.goto('/');
  await prijavljen(druga);
  await druga.evaluate(() => { navigator.locks.request('oruzarna_prijava', () => new Promise(() => {})); });   // zamrznuta usred osvježavanja
  await istekni(page);
  const t0 = Date.now();
  await page.evaluate(() => osvjezi());
  expect(Date.now() - t0).toBeLessThan(8000);
  await prijavljen(page);
  expect(await page.evaluate(() => SES.expires_at - Date.now() / 1000)).toBeGreaterThan(3000);
});

// Ispravci nakon neovisnog pregleda PR-ova #55 i #56: odjava i prijava drugog člana u istoj kartici dok stari odgovori još putuju
async function prijaviObrascem(page, email) {
  await page.locator('#p_email').fill(email);
  await page.locator('#p_loz').fill('lozinka-za-testove');
  await page.locator('#p_gumb').click();
  await expect(page.locator('#app')).toBeVisible();
}

test('kasni odgovor na osvježavanje prijave prethodnog člana ne odjavljuje novoga', async ({ page }) => {
  await prijavi(page, 'oruzar@test.hr');
  await istekni(page);
  await page.route(OSVJEZI, async (r) => { const odg = await r.fetch(); await new Promise((k) => setTimeout(k, 1500)); await r.fulfill({ response: odg }).catch(() => {}); });
  await page.evaluate(() => { osvjezi().catch(() => {}); });
  await page.waitForTimeout(200);
  await page.evaluate(() => odjavaSad());
  await prijaviObrascem(page, 'clan@test.hr');
  await page.waitForTimeout(1800);   // odgovor za prethodnog člana je stigao
  await page.unroute(OSVJEZI);
  expect(await page.evaluate(() => korisnikIzSesije())).toBe('00000000-0000-4000-8000-000000000003');   // prijava novog člana je cijela
  await page.evaluate(() => rucnoOsvjezi());
  await prijavljen(page);
  expect(await page.evaluate(() => JA.email)).toBe('clan@test.hr');
});

test('kasni profil prethodnog člana ne preuzima prijavu novoga', async ({ page }) => {
  await prijavi(page, 'oruzar@test.hr');
  let prvi = true;
  await page.route(/\/rest\/v1\/rpc\/moj_profil/, async (r) => {
    if (!prvi) return r.continue();
    prvi = false;
    const odg = await r.fetch(); await new Promise((k) => setTimeout(k, 1500)); await r.fulfill({ response: odg }).catch(() => {});
  });
  await page.reload();
  await expect(page.locator('#app')).toBeVisible();   // otvoreno sa spremljenim podacima, profil još putuje
  await page.evaluate(() => odjavaSad());
  await prijaviObrascem(page, 'clan@test.hr');
  await page.waitForTimeout(1800);
  expect(await page.evaluate(() => JA.email)).toBe('clan@test.hr');
  expect(await page.evaluate(() => TABS.map((t) => t[0]))).not.toContain('pregledi');   // ne vidi alate oružara
  await page.unroute(/\/rest\/v1\/rpc\/moj_profil/);
});
