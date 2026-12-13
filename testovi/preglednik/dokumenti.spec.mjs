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
    await expect(sheet.getByRole('button', { name: 'Dokument (PDF)' })).toBeVisible();
    expect(greske).toEqual([]);
  } finally {
    sql(`delete from public.pregledi where id > ${prije}; delete from storage.objects where bucket_id = 'dokumenti'`);
  }
});
