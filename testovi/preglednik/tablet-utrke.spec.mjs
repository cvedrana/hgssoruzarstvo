import { test, expect } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { prijavi } from './pomoc.mjs';

// Pregled PR-a #64: odgovor na učitavanje nosi i podatke o onome tko je pitao (pravo na blagajnu, početna lozinka).
// Kad se na tabletu član promijeni dok odgovor putuje, ti podaci ne smiju prijeći na drugoga.
const sql = (n) => execFileSync('psql', ['-X', '-q', '-t', '-A', '-v', 'ON_ERROR_STOP=1', '-d', process.env.TEST_BAZA, '-c', n], { encoding: 'utf8' }).trim();
test.use({ serviceWorkers: 'block' });
test.describe.configure({ mode: 'serial' });
const MARKO = '10000000-0000-4000-8000-000000000004';
const STANJE = /\/rest\/v1\/rpc\/stanje/;

test.beforeAll(() => {
  sql(`update public.clanovi set blagajna = true where id = '${MARKO}';
    select t.admin_novi('stanica@test.hr', 'lozinka-za-testove');
    insert into public.clanovi (id, user_id, email, ime, uloga, aktivan)
      select '10000000-0000-4000-8000-0000000000aa', id, 'stanica@test.hr', 'Stanica', 'stanica', true from auth.users where email = 'stanica@test.hr';
    insert into privatno.pinovi (clan_id, hash) values ('${MARKO}', extensions.crypt('3691', extensions.gen_salt('bf', 4)))`);
});
test.afterAll(() => {
  sql(`update public.clanovi set blagajna = false, uloga = 'clan' where id = '${MARKO}';
    delete from privatno.pinovi; delete from public.clanovi where email = 'stanica@test.hr'; delete from auth.users where email = 'stanica@test.hr'`);
});
async function tkoSi(page, ime, pin) {
  await page.locator('#tabbar').getByRole('button', { name: 'Tko si?' }).click();
  await page.locator('#sheet').getByRole('button', { name: new RegExp(ime) }).click();
  for (const z of pin) await page.locator('#ts_tipke').getByRole('button', { name: z, exact: true }).click();
  await expect(page.locator('#probni .na-stanici')).toContainText(ime);
}
// prvi odgovor na učitavanje zadrži dok ga test ne pusti (pročitan je odmah, s prijavom koja je pitala)
async function zadrziPrvo(page) {
  let pusti, zadrzan, prvi = true;
  const cekaj = new Promise((k) => { pusti = k; }), poslan = new Promise((k) => { zadrzan = k; });
  await page.route(STANJE, async (r) => {
    if (!prvi) return r.continue().catch(() => {});
    prvi = false; const odg = await r.fetch(); zadrzan(); await cekaj; await r.fulfill({ response: odg }).catch(() => {});
  });
  return { poslan, pusti: () => pusti() };
}
const kartice = (page) => page.evaluate(() => TABS.map((t) => t[0]));

test('blagajnik dodirne Gotovo dok se njegovo stanje još učitava: tablet ne dobiva njegovu blagajnu', async ({ page }) => {
  await prijavi(page, 'stanica@test.hr');
  await tkoSi(page, 'Marko Član', '3691');
  await expect.poll(() => page.evaluate(() => !UCITAVA)).toBe(true);
  expect(await page.evaluate(() => [JA.ime, !!JA.blagajna])).toEqual(['Marko Član', true]);
  expect(await kartice(page)).not.toContain('blagajna');   // na tabletu blagajne nema ni blagajniku (korak 40)
  const z = await zadrziPrvo(page);
  try {
    await page.evaluate(() => { window.staro = osvjezi().catch(() => {}); });   // osvježavanje nakon radnje, s prijavom člana
    await z.poslan;
    await page.evaluate(() => zavrsiNaStanici());                               // Gotovo: tablet učita svoje stanje
    await expect.poll(() => page.evaluate(() => !NA_STANICI.stanica && UCITAVA === 1)).toBe(true);
    z.pusti();
    await page.evaluate(() => window.staro);
    await expect.poll(() => page.evaluate(() => UCITAVA)).toBe(0);
    expect(await page.evaluate(() => [JA.uloga, !!JA.blagajna, smijeBlagajnu()])).toEqual(['stanica', false, false]);
    expect(await kartice(page)).not.toContain('blagajna');
  } finally {
    z.pusti();
    await page.unroute(STANJE);
  }
});

test('osvježavanje tableta stigne nakon što se blagajnik prijavio PIN-om: blagajniku ostaje njegov profil', async ({ page }) => {
  await prijavi(page, 'stanica@test.hr');
  await expect.poll(() => page.evaluate(() => !UCITAVA)).toBe(true);
  const z = await zadrziPrvo(page);
  try {
    await page.evaluate(() => { window.staro = osvjezi().catch(() => {}); });   // s prijavom tableta
    await z.poslan;
    await tkoSi(page, 'Marko Član', '3691');
    await expect.poll(() => page.evaluate(() => UCITAVA)).toBe(1);             // članovo učitavanje je gotovo
    z.pusti();
    await page.evaluate(() => window.staro);
    await expect.poll(() => page.evaluate(() => UCITAVA)).toBe(0);
    expect(await page.evaluate(() => [JA.ime, JA.blagajna])).toEqual(['Marko Član', true]);
    expect(await kartice(page)).not.toContain('blagajna');   // na tabletu blagajne nema ni blagajniku (korak 40)
  } finally {
    z.pusti();
    await page.unroute(STANJE);
    await page.evaluate(() => zavrsiNaStanici());
  }
});

test('blagajnik koji postane oružar dok je aplikacija otvorena i dalje vidi imena u blagajni', async ({ page }) => {
  await prijavi(page, 'clan2@test.hr');
  await expect.poll(() => page.evaluate(() => !UCITAVA && !!BLAG.clanovi)).toBe(true);
  sql(`update public.clanovi set uloga = 'oruzar' where id = '${MARKO}'`);
  try {
    await page.evaluate(() => osvjezi());
    expect(await page.evaluate(() => BLAG.clanovi && BLAG.clanovi.length)).toBeGreaterThan(0);
  } finally {
    sql(`update public.clanovi set uloga = 'clan' where id = '${MARKO}'`);
  }
});

test('prijava PIN-om koja ne uspije ne ostavlja tabletu članovu blagajnu, a nova prijava člana se odjavljuje', async ({ page }) => {
  test.setTimeout(60_000);
  // prethodni test promaknuo je Marka u oružara, a promaknuće briše PIN
  sql(`insert into privatno.pinovi (clan_id, hash) values ('${MARKO}', extensions.crypt('3691', extensions.gen_salt('bf', 4)))
       on conflict (clan_id) do update set hash = excluded.hash, pogresno = 0, ukupno = 0, zakljucan_do = null`);
  await prijavi(page, 'stanica@test.hr');
  await expect.poll(() => page.evaluate(() => !UCITAVA)).toBe(true);
  const tokTableta = await page.evaluate(() => SES.access_token);
  const clanova = [], odjave = [];
  page.on('request', (r) => {
    if (/rpc\/stanje/.test(r.url()) && r.headers().authorization !== 'Bearer ' + tokTableta) clanova.push(r.url());
    if (/auth\/v1\/logout/.test(r.url())) odjave.push(r.headers().authorization);
  });
  let prvi = true;
  await page.route(/rest\/v1\/rpc\/moj_profil/, async (r) => {
    if (!prvi || r.request().headers().authorization === 'Bearer ' + tokTableta) return r.continue().catch(() => {});
    prvi = false;
    // dok profil člana putuje, vrati se veza i aplikacija sama osvježi podatke; zatim se profil izgubi
    await page.evaluate(() => { BEZ_VEZE = Date.now(); window.dispatchEvent(new Event('online')); });
    await new Promise((k) => setTimeout(k, 1500));
    await r.abort('internetdisconnected').catch(() => {});
  });
  try {
    await page.locator('#tabbar').getByRole('button', { name: 'Tko si?' }).click();
    await page.locator('#sheet').getByRole('button', { name: /Marko Član/ }).click();
    for (const z of '3691') await page.locator('#ts_tipke').getByRole('button', { name: z, exact: true }).click();
    await expect(page.locator('#sheet .ts-gr')).toBeVisible({ timeout: 30_000 });   // prijava člana nije uspjela
    await expect.poll(() => page.evaluate(() => !UCITAVA)).toBe(true);
    const st = await page.evaluate(() => ({ uloga: JA.uloga, naStanici: naStanici(), kao: SES_KAO, smije: smijeBlagajnu() }));
    expect(st).toEqual({ uloga: 'stanica', naStanici: false, kao: null, smije: false });
    expect(clanova, 'ništa se ne učitava s prijavom člana prije nego što tablet prijeđe na njega').toEqual([]);
    await expect.poll(() => odjave.filter((a) => a && a !== 'Bearer ' + tokTableta).length).toBeGreaterThan(0);   // nova prijava se odjavljuje
  } finally {
    await page.unroute(/rest\/v1\/rpc\/moj_profil/);
  }
});
