import { test, expect } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { prijavi, pratiGreske } from './pomoc.mjs';

// Korak 40: PIN od 4 znamenke na tabletu ne otvara blagajnu, dežurstva ni odluke o nabavi (tko vidi PIN, ne smije raditi
// s novcem ni odlučivati u tuđe ime). Račun tableta u stanici otvara samo admin.
const sql = (n) => execFileSync('psql', ['-X', '-q', '-t', '-A', '-v', 'ON_ERROR_STOP=1', '-d', process.env.TEST_BAZA, '-c', n], { encoding: 'utf8' }).trim();
test.use({ serviceWorkers: 'block' });
test.describe.configure({ mode: 'serial' });
const MARKO = '10000000-0000-4000-8000-000000000004', PETRA = '10000000-0000-4000-8000-000000000002';

test.beforeAll(() => {
  sql(`update public.clanovi set blagajna = true where id = '${MARKO}';
    select t.admin_novi('stanica@test.hr', 'lozinka-za-testove');
    insert into public.clanovi (id, user_id, email, ime, uloga, aktivan)
      select '10000000-0000-4000-8000-0000000000aa', id, 'stanica@test.hr', 'Stanica', 'stanica', true from auth.users where email = 'stanica@test.hr';
    insert into privatno.pinovi (clan_id, hash) values ('${MARKO}', extensions.crypt('3691', extensions.gen_salt('bf', 4))),
      ('${PETRA}', extensions.crypt('4826', extensions.gen_salt('bf', 4)));
    insert into public.nabava_plan (naziv, kolicina, cijena) values ('Uže 60 m za tablet', 1, 180)`);
});
test.afterAll(() => {
  sql(`update public.clanovi set blagajna = false where id = '${MARKO}';
    delete from privatno.pinovi; delete from public.clanovi where email = 'stanica@test.hr'; delete from auth.users where email = 'stanica@test.hr';
    delete from public.nabava_plan where naziv = 'Uže 60 m za tablet'`);
});
async function tkoSi(page, ime, pin) {
  await page.locator('#tabbar').getByRole('button', { name: 'Tko si?' }).click();
  await page.locator('#sheet').getByRole('button', { name: new RegExp(ime) }).click();
  for (const z of pin) await page.locator('#ts_tipke').getByRole('button', { name: z, exact: true }).click();
  await expect(page.locator('#probni .na-stanici')).toContainText(ime);
}
const kartice = (page) => page.evaluate(() => TABS.map((t) => t[0]));

test('blagajnik PIN-om na tabletu nema blagajnu ni dežurstva', async ({ page }) => {
  const greske = pratiGreske(page);
  await prijavi(page, 'stanica@test.hr');
  await tkoSi(page, 'Marko Član', '3691');
  await expect.poll(() => page.evaluate(() => !UCITAVA)).toBe(true);
  expect(await page.evaluate(() => !!JA.blagajna && !smijeBlagajnu())).toBe(true);
  const k = await kartice(page);
  expect(k).not.toContain('blagajna');
  expect(k).not.toContain('dezurstva');
  await page.evaluate(() => zavrsiNaStanici());
  expect(greske).toEqual([]);
});

test('admin PIN-om na tabletu vidi nabavu, ali o njoj ne odlučuje', async ({ page }) => {
  const greske = pratiGreske(page);
  await prijavi(page, 'stanica@test.hr');
  await tkoSi(page, 'Petra Pročelnik', '4826');
  await expect.poll(() => page.evaluate(() => !UCITAVA)).toBe(true);
  expect(await kartice(page)).not.toContain('blagajna');
  await page.evaluate(() => go('nabava'));
  const red = page.locator('#view .red').filter({ hasText: 'Uže 60 m za tablet' });
  await expect(red).toBeVisible();
  await expect(red.getByRole('button', { name: 'Odluči' })).toHaveCount(0);
  await page.evaluate(() => zavrsiNaStanici());
  expect(greske).toEqual([]);
});

test('admin na svom mobitelu odlučuje o nabavi i otvara račun tableta', async ({ page }) => {
  const greske = pratiGreske(page);
  await prijavi(page, 'procelnik@test.hr');
  await page.evaluate(() => go('nabava'));
  await expect(page.locator('#view .red').filter({ hasText: 'Uže 60 m za tablet' }).getByRole('button', { name: 'Odluči' })).toBeVisible();
  await page.evaluate(() => clanForm());
  await expect(page.locator('#c_uloga option[value="stanica"]')).toHaveCount(1);
  expect(greske).toEqual([]);
});

test('oružar ne otvara račun tableta i ne mijenja postojeći', async ({ page }) => {
  const greske = pratiGreske(page);
  await prijavi(page, 'oruzar@test.hr');
  await page.evaluate(() => clanForm());
  await expect(page.locator('#c_uloga option[value="stanica"]')).toHaveCount(0);
  await page.evaluate(() => clanForm('10000000-0000-4000-8000-0000000000aa'));
  await expect(page.locator('#c_email')).toBeDisabled();
  await expect(page.locator('#c_uloga')).toBeDisabled();
  expect(greske).toEqual([]);
});
