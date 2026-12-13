import { test, expect } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { prijavi, otvori, pratiGreske, poruka } from './pomoc.mjs';

const sql = (naredba) => execFileSync('psql', ['-X', '-q', '-t', '-A', '-v', 'ON_ERROR_STOP=1', '-d', process.env.TEST_BAZA, '-c', naredba], { encoding: 'utf8' }).trim();
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
test.use({ serviceWorkers: 'block' });

// Korak 60: oružar doda fotografiju jednom komadu, a vidi se na svim komadima istog proizvoda, na kartici i na popisu.
test('fotografija proizvoda vrijedi za sve komade istog naziva i modela', async ({ page }) => {
  const greske = pratiGreske(page);
  try {
    await prijavi(page, 'oruzar@test.hr');
    await page.evaluate(() => openItem('ZB-UZE-001'));
    const sheet = page.locator('#sheet');
    await sheet.locator('input[type=file]').setInputFiles({ name: 'uze.png', mimeType: 'image/png', buffer: PNG });
    await expect(poruka(page)).toContainText('Fotografija proizvoda je spremljena');
    expect(sql(`select naziv from public.proizvodi_slike`)).toBe('Edelrid Performance Static 10.5 mm, 60 m');
    // ZB-UZE-002 je isti proizvod: ista fotografija
    await page.evaluate(() => openItem('ZB-UZE-002'));
    await expect(sheet.locator('.kart-sl img')).toHaveAttribute('src', /object\/public\/proizvodi\//);
    await page.evaluate(() => closeSheet());
    await otvori(page, 'Oprema');
    await page.locator('#view input.search').fill('Edelrid');
    await expect(page.locator('#view .red.gr', { hasText: 'Edelrid Performance Static' }).first().locator('img.red-sl')).toHaveAttribute('src', /proizvodi/);
    await page.locator('#view input.search').fill('Beal');
    await expect(page.locator('#view .red.gr', { hasText: 'Beal Industrie' }).first()).toBeVisible();
    await expect(page.locator('#view .red.gr img.red-sl')).toHaveCount(0);
    // micanje
    await page.evaluate(() => openItem('ZB-UZE-001'));
    await sheet.getByRole('button', { name: 'Makni fotografiju' }).click();
    await expect(poruka(page)).toContainText('maknuta');
    expect(sql(`select count(*) from public.proizvodi_slike`)).toBe('0');
    expect(greske).toEqual([]);
  } finally {
    sql(`delete from public.proizvodi_slike; delete from storage.objects where bucket_id = 'proizvodi'`);
  }
});

test('član vidi fotografiju proizvoda, ali je ne mijenja', async ({ page }) => {
  sql(`insert into storage.objects (bucket_id, name) values ('proizvodi', '11111111-1111-1111-1111-111111111111.jpg');
    insert into public.proizvodi_slike (kljuc, naziv, proiz, model, put) select public.kljuc_proizvoda(naziv, proizvodac, model), naziv, coalesce(proizvodac, ''), coalesce(model, ''),
      '11111111-1111-1111-1111-111111111111.jpg' from public.oprema where id = 'ZB-KAC-001'`);
  try {
    await prijavi(page, 'clan@test.hr');
    await page.evaluate(() => openItem('ZB-KAC-001'));
    const sheet = page.locator('#sheet');
    await expect(sheet.locator('.kart-sl img')).toHaveAttribute('src', /proizvodi/);
    await expect(sheet.getByRole('button', { name: /Dodaj fotografiju|Zamijeni fotografiju|Makni fotografiju/ })).toHaveCount(0);
  } finally {
    sql(`delete from public.proizvodi_slike; delete from storage.objects where bucket_id = 'proizvodi'`);
  }
});

// Pregled PR-a #102: kad baza odbije sliku, spremljena datoteka se briše.
test('odbijena fotografija proizvoda briše se iz spremišta', async ({ page }) => {
  await prijavi(page, 'oruzar@test.hr');
  await page.route('**/rest/v1/rpc/postavi_sliku_proizvoda', (r) => r.fulfill({ status: 400, contentType: 'application/json', body: JSON.stringify({ message: 'Proizvod nema naziv.' }) }));
  await page.evaluate(() => openItem('ZB-UZE-001'));
  try {
    const [brisanje] = await Promise.all([
      page.waitForRequest((r) => r.method() === 'DELETE' && r.url().includes('/storage/v1/object/proizvodi/')),
      page.locator('#sheet input[type=file]').setInputFiles({ name: 'uze.png', mimeType: 'image/png', buffer: PNG })]);
    expect(brisanje.url()).toMatch(/\.jpg$/);
  } finally {
    sql(`delete from storage.objects where bucket_id = 'proizvodi'`);
  }
});
