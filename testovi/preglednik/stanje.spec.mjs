import { test, expect } from '@playwright/test';
import { prijavi, pratiGreske } from './pomoc.mjs';

// Jedan poziv za cijelo stanje (korak 32 plana): nakon radnje aplikacija sve podatke dobiva jednim zahtjevom
// (rpc/stanje) umjesto devetnaest. Starija baza bez te funkcije i dalje radi: podaci se tada učitaju dio po dio.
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

for (const email of ['oruzar@test.hr', 'procelnik@test.hr', 'clan@test.hr']) {
  test(`jedan poziv daje iste podatke kao učitavanje dio po dio (${email})`, async ({ page }) => {
    await prijavi(page, email);
    await mirno(page);
    const [jednim, poDijelovima] = await page.evaluate(async () => [await dohvatiPodatke(), await dohvatiPodatkePoDijelovima()]);
    expect(jednim.oprema.length).toBeGreaterThan(0);
    expect(jednim).toEqual(poDijelovima);
  });
}

test('starija baza bez stanje(): podaci se učitaju dio po dio, a pad jednog dijela ne prepisuje spremljene', async ({ page }) => {
  const greske = pratiGreske(page);
  await prijavi(page, 'oruzar@test.hr');
  await mirno(page);
  await page.route(STANJE, (r) => r.fulfill(NEMA_FUNKCIJE));
  try {
    const z = zahtjeviBaze(page);
    await page.evaluate(() => osvjezi());
    expect(z).toContain('/rest/v1/oprema_stanje');
    await expect(page.locator('#probni .bezveze')).toHaveCount(0);
    await expect(page.locator('#probni')).not.toContainText('Podaci nisu osvježeni');
    // jedan dio padne zbog veze: spremljena kopija ostaje cijela, a ne prepisuje se praznim popisom
    const prije = (await spremljeno(page)).d.rArt.length;
    expect(prije).toBeGreaterThan(0);
    await page.route(/\/rest\/v1\/roba_artikli/, (r) => r.abort('internetdisconnected'));
    await page.evaluate(() => osvjezi().catch(() => {}));
    expect((await spremljeno(page)).d.rArt.length).toBe(prije);
    await expect(page.locator('#probni .bezveze')).toBeVisible();
  } finally {
    await page.unroute(/\/rest\/v1\/roba_artikli/);
    await page.unroute(STANJE);
  }
  expect(greske).toEqual([]);
});

test('starija baza: odbijeni poziv stanje() pamti se, pa sljedeće učitavanje ne čeka prvo njega (pregled PR-a #64)', async ({ page }) => {
  await prijavi(page, 'oruzar@test.hr');
  await mirno(page);
  let poziva = 0;
  await page.route(STANJE, (r) => { poziva++; return r.fulfill(NEMA_FUNKCIJE); });
  try {
    await page.evaluate(() => osvjezi());
    await page.evaluate(() => osvjezi());
    expect(poziva).toBe(1);
    await expect(page.locator('#probni')).not.toContainText('Podaci nisu osvježeni');
  } finally {
    await page.unroute(STANJE);
  }
});
