import { test, expect } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { prijavi, poruka } from './pomoc.mjs';

// iPhone (korak 35 plana): osnovni put kroz aplikaciju u Safariju (WebKit, projekt "iphone"). Safari nema čitač kodova
// u pregledniku (BarcodeDetector), pa se oznaka upisuje ručno ili se naljepnica skenira kamerom mobitela (poveznica).
const sql = (naredba) => execFileSync('psql', ['-X', '-q', '-t', '-A', '-v', 'ON_ERROR_STOP=1', '-d', process.env.TEST_BAZA, '-c', naredba], { encoding: 'utf8' }).trim();
const ANA = '10000000-0000-4000-8000-000000000003';

test('prijava, početna i donja traka', async ({ page }) => {
  await prijavi(page, 'clan@test.hr');
  await expect(page.locator('#tabbar')).toBeVisible();
  expect(await page.evaluate(() => TABS.length)).toBeGreaterThan(2);
});

test('poveznica s naljepnice otvara komad', async ({ page }) => {
  await prijavi(page, 'clan@test.hr');
  await page.goto('about:blank');
  await page.goto('/#o=ZB-RAS-001');
  await expect(page.locator('#sheet .sheet-h')).toContainText('ZB-RAS-001');
});

test('bez čitača kodova oznaka se upisuje ručno', async ({ page }) => {
  await prijavi(page, 'clan@test.hr');
  expect(await page.evaluate(() => imaCitac())).toBe(false);
  await page.evaluate(() => scanPrompt('otvori'));
  await page.locator('#sk_kod').fill('ZB-RAS-001');
  await page.locator('#sk_kod').press('Enter');
  await expect(page.locator('#sheet .sheet-h')).toContainText('ZB-RAS-001');
});

test('član šalje zadužnicu', async ({ page }) => {
  await prijavi(page, 'clan@test.hr');
  try {
    await page.evaluate(() => { kosDodaj(['ZB-RAS-001']); otvoriZaduznicu(); });
    await page.locator('#k_rok').fill(await page.evaluate(() => iso(2)));
    await page.locator('#k_svrha').fill('Vježba na Ivanščici');
    await page.locator('#k_izdaj').click();
    await expect.poll(() => sql(`select count(*) from public.zaduzenja where oprema_id = 'ZB-RAS-001' and clan_id = '${ANA}' and status = 'ZAHTJEV'`)).toBe('1');
    await expect(poruka(page)).toBeVisible();
  } finally {
    sql(`update public.zaduzenja set status = 'OTKAZANO' where oprema_id = 'ZB-RAS-001' and clan_id = '${ANA}' and status = 'ZAHTJEV'`);
    await page.evaluate(() => { KOS = []; kosSpremi(); });
  }
});
