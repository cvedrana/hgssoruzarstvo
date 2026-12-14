import { test, expect } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { prijavi, otvori, pratiGreske, poruka } from './pomoc.mjs';

const sql = (n) => execFileSync('psql', ['-X', '-q', '-t', '-A', '-v', 'ON_ERROR_STOP=1', '-d', process.env.TEST_BAZA, '-c', n], { encoding: 'utf8' }).trim();
const Z = 'aaaaaaaa-7373-4000-8000-000000000073';
const ocisti = () => sql(`delete from public.zaduznice_slike where zaduznica = '${Z}'; delete from public.zaduzenja where zaduznica = '${Z}'`);
const zaduznica = () => { ocisti(); sql(`insert into public.zaduzenja (oprema_id, clan_id, clan_ime, status, rok, zaduznica)
  select 'ZB-RAS-002', id, ime, 'ZAHTJEV', public.danas() + 3, '${Z}' from public.clanovi where email = 'clan@test.hr'`); };
// zadužnica na čekanju ne smije ostati drugim testovima ni kad test padne (npr. hrvatski.spec.mjs broji kartice koje čekaju)
test.afterEach(ocisti);

// Član uz novu zadužnicu doda fotografiju pa je makne. Do 8. 12. × nije micao fotografiju:
// dvije funkcije zvale su se kosMakni, pa je jedna tiho zamijenila drugu (testovi/statika/skripte.test.mjs).
const SLIKA = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');

test('član dodaje fotografiju uz novu zadužnicu i miče je', async ({ page }) => {
  const greske = pratiGreske(page);
  await prijavi(page, 'clan@test.hr');
  await otvori(page, 'Oprema');
  await page.locator('#view input.search').fill('Duo S');
  await page.getByRole('button', { name: 'Dodaj na zadužnicu', exact: true }).first().click();
  await page.locator('#kos').getByRole('button', { name: 'Otvori' }).click();
  const sheet = page.locator('#sheet');
  await sheet.locator('.slizb input[type=file]').setInputFiles({ name: 'oprema.png', mimeType: 'image/png', buffer: SLIKA });
  await expect(sheet.locator('.slizb-i img')).toHaveCount(1);
  await sheet.getByRole('button', { name: 'Makni fotografiju' }).click();
  await expect(sheet.locator('.slizb-i img')).toHaveCount(0);
  expect(greske).toEqual([]);
});

// Korak 69: kad se zapis fotografije ne upiše, prenesena datoteka se briše (da ne ostane u spremištu bez zapisa).
test('fotografija bez zapisa briše se iz spremišta', async ({ page }) => {
  await prijavi(page, 'clan@test.hr');
  await page.route('**/rest/v1/zaduznice_slike', (r) => r.request().method() === 'POST'
    ? r.fulfill({ status: 403, contentType: 'application/json', body: JSON.stringify({ message: 'new row violates row-level security policy' }) }) : r.continue());
  const [brisanje] = await Promise.all([
    page.waitForRequest((r) => r.method() === 'DELETE' && r.url().includes('/storage/v1/object/zaduznice/')),
    page.evaluate(() => posaljiSlike('11111111-2222-4333-8444-555555555555', 'UZETO', [{ blob: new Blob(['x'], { type: 'image/jpeg' }) }]).catch(() => {}))]);
  expect(brisanje.url()).toContain('/11111111-2222-4333-8444-555555555555/uzeto-');
});

// Korak 73: od dvije fotografije spremi se prva, a druga ne. Ponovni pokušaj šalje samo drugu (bez duplikata),
// a oružar fotografije vidi na zadužnici.
test('fotografije zadužnice: prijenos koji napola uspije, ponovni pokušaj i pregled', async ({ page, browser }) => {
  zaduznica();
  const greske = pratiGreske(page);
  await prijavi(page, 'clan@test.hr');
  let poslano = 0, padni = true;
  await page.route('**/storage/v1/object/zaduznice/**', async (r) => {
    if (r.request().method() !== 'POST') return r.continue();
    if (padni && poslano === 1) return r.fulfill({ status: 500, contentType: 'application/json', body: '{"message":"pukla veza"}' });
    poslano++;
    return r.continue();
  });
  await page.evaluate((z) => dodajSlikuForm(z), Z);
  const sheet = page.locator('#sheet');
  for (const ime of ['prva.png', 'druga.png']) {
    await sheet.locator('.slizb input[type=file]').setInputFiles({ name: ime, mimeType: 'image/png', buffer: SLIKA });
  }
  await expect(sheet.locator('.slizb-i img')).toHaveCount(2);
  await sheet.getByRole('button', { name: 'Spremi' }).click();
  await expect(poruka(page)).toContainText('Dio fotografija je spremljen, a ostale nisu.');
  await expect(sheet.locator('.slizb-i img')).toHaveCount(1);   // spremljena je izašla iz popisa
  expect(sql(`select count(*) from public.zaduznice_slike where zaduznica = '${Z}'`)).toBe('1');
  padni = false;
  await sheet.getByRole('button', { name: 'Spremi' }).click();
  await expect(poruka(page)).toContainText('Fotografija je spremljena.');
  expect(poslano).toBe(2);                                        // bez ponovnog slanja prve
  expect(sql(`select count(*) from public.zaduznice_slike where zaduznica = '${Z}'`)).toBe('2');
  expect(greske).toEqual([]);

  // pregled: oružar otvara fotografiju sa zadužnice i dobiva potpisanu poveznicu
  const ctx = await browser.newContext({ baseURL: test.info().project.use.baseURL, serviceWorkers: 'block' });
  const o = await ctx.newPage();
  await prijavi(o, 'oruzar@test.hr');
  await o.evaluate(() => osvjezi());
  await expect.poll(() => o.evaluate((z) => (SLIKE_Z[z] || []).length, Z)).toBe(2);
  const put = await o.evaluate((z) => SLIKE_Z[z][0].put, Z);
  await o.evaluate((p) => pogledajSliku(p), put);
  await o.evaluate(() => popuniSlikeZad());
  await expect(o.locator('#sheet img.zsl-v')).toHaveAttribute('src', /\/storage\/v1\/object\/public\/zaduznice\/.*token=test/);
  await ctx.close();
});

// Pregled PR-a: član za vrijeme slanja makne fotografiju koja se upravo šalje. Iz popisa ne smije izaći druga.
test('fotografija maknuta za vrijeme slanja ne odnosi drugu', async ({ page }) => {
  zaduznica();
  await prijavi(page, 'clan@test.hr');
  let pusti, prva = true;
  const stigla = new Promise((r) => { pusti = r; });
  let drzi;
  const drzana = new Promise((r) => { drzi = r; });
  await page.route('**/storage/v1/object/zaduznice/**', async (r) => {
    if (r.request().method() === 'POST' && prva) { prva = false; drzi(); await stigla; }
    return r.continue();
  });
  await page.evaluate((z) => dodajSlikuForm(z), Z);
  const sheet = page.locator('#sheet');
  for (const ime of ['prva.png', 'druga.png']) {
    await sheet.locator('.slizb input[type=file]').setInputFiles({ name: ime, mimeType: 'image/png', buffer: SLIKA });
  }
  await sheet.getByRole('button', { name: 'Spremi' }).click();
  await drzana;
  await page.evaluate(() => dodMakni(0));   // makne prvu dok se šalje
  pusti();
  await expect(poruka(page)).toContainText('Fotografija je spremljena.');
  expect(sql(`select count(*) from public.zaduznice_slike where zaduznica = '${Z}'`)).toBe('2');   // poslana je i druga
});
