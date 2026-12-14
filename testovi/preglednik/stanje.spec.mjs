import { test, expect } from '@playwright/test';
import { prijavi, pratiGreske } from './pomoc.mjs';

// Jedan poziv za cijelo stanje (korak 32 plana): nakon radnje aplikacija sve podatke dobiva jednim zahtjevom
// (rpc/stanje) umjesto devetnaest. Starija baza bez te funkcije dobiva poruku da treba ažuriranje.
// Service worker bi zahtjeve uzeo prije page.route, pa je isključen.
test.use({ serviceWorkers: 'block' });
const STANJE = /\/rest\/v1\/rpc\/stanje/;
const NEMA_FUNKCIJE = { status: 404, contentType: 'application/json',
  body: '{"code":"PGRST202","message":"Could not find the function public.stanje without parameters in the schema cache"}' };
const spremljeno = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('oruzarna_podaci_v1') || 'null'));
const mirno = (page) => expect.poll(() => page.evaluate(() => !UCITAVA)).toBe(true);
const zahtjeviBaze = (page) => {
  const z = [];
  page.on('request', (r) => { const u = new URL(r.url()); if(u.pathname.startsWith('/rest/v1/')) z.push(u.pathname); });
  return z;
};

test('osvježavanje je jedan zahtjev za cijelo stanje', async ({ page }) => {
  const greske = pratiGreske(page);
  await prijavi(page, 'oruzar@test.hr');
  await mirno(page);
  const z = zahtjeviBaze(page);
  await page.evaluate(() => osvjezi());
  expect(z).toEqual(['/rest/v1/rpc/stanje']);
  await expect(page.locator('#view .posao').first()).toBeVisible();
  expect(greske).toEqual([]);
});

// korak 71: staro učitavanje dio po dio je maknuto; baza bez stanje() dobiva jasnu poruku, a spremljeni podaci ostaju
test('starija baza bez stanje(): pri pokretanju jasna poruka, a spremljeni podaci se ne prepisuju', async ({ page }) => {
  await prijavi(page, 'oruzar@test.hr');
  await mirno(page);
  const prije = (await spremljeno(page)).d.oprema.length;
  await page.route(STANJE, (r) => r.fulfill(NEMA_FUNKCIJE));
  try {
    await page.reload();
    await expect(page.locator('.toast').last()).toContainText('Baza treba ažuriranje: pokreni supabase/schema.sql.');
    await expect(page.locator('#probni')).toContainText('Podaci nisu osvježeni');
    expect((await spremljeno(page)).d.oprema.length).toBe(prije);
  } finally {
    await page.unroute(STANJE);
  }
});

