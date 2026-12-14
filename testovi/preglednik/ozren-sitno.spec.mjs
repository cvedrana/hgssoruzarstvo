import { test, expect } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { prijavi, otvori, pratiGreske, LOZINKA } from './pomoc.mjs';

const sql = (n) => execFileSync('psql', ['-X', '-q', '-t', '-A', '-v', 'ON_ERROR_STOP=1', '-d', process.env.TEST_BAZA, '-c', n], { encoding: 'utf8' }).trim();
test.use({ serviceWorkers: 'block' });

// Korak 63 (prvi dio): sitnice od Ozrena.

test('isključen član dobiva poruku da mu je račun isključen', async ({ page }) => {
  sql(`update public.clanovi set aktivan = false where email = 'clan2@test.hr'`);
  try {
    await page.goto('/');
    await page.locator('#p_email').fill('clan2@test.hr');
    await page.locator('#p_loz').fill(LOZINKA);
    await page.locator('#p_gumb').click();
    await expect(page.locator('.prijava-err')).toHaveText('Tvoj račun je isključen.');
  } finally {
    sql(`update public.clanovi set aktivan = true where email = 'clan2@test.hr'`);
  }
});

test('zadužnica u pripremi ostaje i kad se aplikacija zatvori i ponovno otvori', async ({ page, context }) => {
  await prijavi(page, 'clan@test.hr');
  await page.evaluate(() => { kosDodaj(['ZB-RAS-002']); });
  await page.close();
  const nova = await context.newPage();   // nova kartica: sessionStorage je prazan, localStorage ostaje
  await nova.goto('/');
  await expect(nova.locator('#app')).toBeVisible();
  expect(await nova.evaluate(() => KOS)).toEqual(['ZB-RAS-002']);
  await nova.evaluate(() => odjavaSad());
  await expect.poll(() => nova.evaluate(() => localStorage.getItem('oruzarstvo_zaduznica_v1'))).toBeNull();
});

test('dežurstva se ispisuju na listu izvještaja', async ({ page }) => {
  const greske = pratiGreske(page);
  sql(`insert into public.dezurstva (datum, naziv, trosak) values (public.danas(), 'Probno dežurstvo za ispis', 50)`);
  try {
    await prijavi(page, 'procelnik@test.hr');
    await page.evaluate(() => { window.print = () => { window.__ispis = 1; }; });
    await otvori(page, 'Dežurstva');
    await page.locator('#view').getByRole('button', { name: 'Ispiši' }).click();
    const list = page.locator('#dz_izv .izvjestaj');
    await expect(list.locator('h2')).toHaveText('Dežurstva');
    await expect(list).toContainText('Probno dežurstvo za ispis');
    await expect.poll(() => page.evaluate(() => window.__ispis)).toBe(1);
    expect(greske).toEqual([]);
  } finally {
    sql(`delete from public.dezurstva where naziv = 'Probno dežurstvo za ispis'`);
  }
});
