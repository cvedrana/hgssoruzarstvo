import { test, expect } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { prijavi, pratiGreske, poruka } from './pomoc.mjs';

const sql = (naredba) => execFileSync('psql', ['-X', '-q', '-t', '-A', '-v', 'ON_ERROR_STOP=1', '-d', process.env.TEST_BAZA, '-c', naredba], { encoding: 'utf8' }).trim();
test.use({ serviceWorkers: 'block' });

// Korak 58: uz pregled ide zapisnik (PDF), a u povijesti komada je gumb Dokument.
test('pregled s PDF zapisnikom: dokument je u povijesti komada', async ({ page }) => {
  const greske = pratiGreske(page);
  const prije = sql(`select coalesce(max(id), 0) from public.pregledi`);
  try {
    await prijavi(page, 'oruzar@test.hr');
    await page.evaluate(() => logCheck('ZB-UZE-002'));
    const sheet = page.locator('#sheet');
    await sheet.locator('#c_nalaz').selectOption('ISPRAVNO');
    await sheet.locator('#c_dok').setInputFiles({ name: 'zapisnik.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4\n%%EOF\n') });
    await sheet.getByRole('button', { name: 'Spremi pregled' }).click();
    await expect(poruka(page)).toContainText('Pregled je upisan');
    const put = sql(`select dokument from public.pregledi where id > ${prije} and oprema_id = 'ZB-UZE-002'`);
    expect(put).toMatch(/^ZB-UZE-002\/[0-9a-f-]{36}\.pdf$/);
    await page.evaluate(() => openItem('ZB-UZE-002'));
    const [prozor] = await Promise.all([page.waitForEvent('popup'), sheet.getByRole('button', { name: 'Dokument (PDF)' }).click()]);
    await expect.poll(() => prozor.url()).toContain('/object/public/dokumenti/' + put);
    expect(greske).toEqual([]);
  } finally {
    sql(`delete from public.pregledi where id > ${prije}; delete from storage.objects where bucket_id = 'dokumenti'`);
  }
});

// Pregled PR-a #100: fotografija uz servis sprema se kao JPEG; kad upis ne prođe, spremljeni dokument se briše.
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
test('servis s fotografijom: dokument je JPEG', async ({ page }) => {
  const prije = sql(`select coalesce(max(id), 0) from public.dogadaji`);
  try {
    await prijavi(page, 'oruzar@test.hr');
    await page.evaluate(() => servisForm('ZB-KPL-001'));
    const sheet = page.locator('#sheet');
    await sheet.locator('#s_bez').check();
    await sheet.locator('#s_dok').setInputFiles({ name: 'zapisnik.png', mimeType: 'image/png', buffer: PNG });
    await sheet.getByRole('button', { name: 'Spremi servis' }).click();
    await expect(poruka(page)).toContainText('Servis je upisan');
    expect(sql(`select dokument from public.dogadaji where id > ${prije} and vrsta = 'SERVIS'`)).toMatch(/^ZB-KPL-001\/[0-9a-f-]{36}\.jpg$/);
  } finally {
    sql(`delete from public.dogadaji where id > ${prije}; delete from storage.objects where bucket_id = 'dokumenti'`);
  }
});

test('upis koji ne prođe briše već spremljeni dokument', async ({ page }) => {
  await prijavi(page, 'oruzar@test.hr');
  await page.evaluate(() => logCheck('ZB-UZE-002'));
  const sheet = page.locator('#sheet');
  await sheet.locator('#c_nalaz').selectOption('ISPRAVNO');
  await sheet.locator('#c_dok').setInputFiles({ name: 'zapisnik.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4\n%%EOF\n') });
  sql(`select set_config('oruzarna.rpc', '1', false); update public.oprema set psa = false where id = 'ZB-UZE-002'`);   // upis pregleda će pasti
  try {
    const [brisanje] = await Promise.all([
      page.waitForRequest((r) => r.method() === 'DELETE' && r.url().includes('/storage/v1/object/dokumenti/ZB-UZE-002/')),
      sheet.getByRole('button', { name: 'Spremi pregled' }).click()]);
    expect(brisanje.url()).toMatch(/\.pdf$/);
  } finally {
    sql(`update public.oprema set psa = true where id = 'ZB-UZE-002'; delete from storage.objects where bucket_id = 'dokumenti'`);
  }
});
