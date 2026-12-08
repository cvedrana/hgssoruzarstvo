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
