import { test, expect } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { prijavi, otvori, pratiGreske } from './pomoc.mjs';

// Skeniranje u nizu (korak 23 plana): zadužnica, dan pregleda i povrat skeniraju se komad po komad, bez vraćanja
// na početak. Kamera se u testu ne može upaliti, pa se skeniranje glumi pozivom kao da je kamera pročitala kod.
const sql = (naredba) => execFileSync('psql', ['-X', '-q', '-t', '-A', '-v', 'ON_ERROR_STOP=1', '-d', process.env.TEST_BAZA, '-c', naredba], { encoding: 'utf8' }).trim();
const skeniraj = (page, kod) => page.evaluate((k) => nizKod(procitajKod(k)), kod);

test('okrugli gumb otvara skeniranje, a zadužnica se slaže skeniranjem u nizu', async ({ page }) => {
  const greske = pratiGreske(page);
  await prijavi(page, 'oruzar@test.hr');
  await page.locator('#tabbar .tb-scan').click();
  const sheet = page.locator('#sheet');
  await expect(sheet).toContainText('Skeniraj ili upiši oznaku');
  await sheet.getByRole('button', { name: 'Na zadužnicu' }).click();
  await expect(sheet.locator('#sk_gotovo')).toBeVisible();
  expect(await skeniraj(page, 'https://primjer.hr/oruzarstvo/#o=ZB-RAS-001')).toBe(true);
  expect(await skeniraj(page, 'ZB-RAS-001')).toBe(false);             // isti komad ne broji se dvaput
  expect(await skeniraj(page, 'ZB-UZE-002')).toBe(false);             // istekao pregled: ne može na zadužnicu
  await page.locator('#sk_kod').fill('zb-uze-001');                   // i ručno, Enterom
  await page.locator('#sk_kod').press('Enter');
  await expect(sheet.locator('.sk-broj')).toContainText('2 komada na zadužnici');
  await expect(sheet.locator('.sk-niz li.w').first()).toBeVisible();
  await sheet.locator('#sk_gotovo').click();
  await expect(sheet).toContainText('Nova zadužnica');
  await expect(sheet.locator('#k_izdaj')).toHaveText('Izdaj · 2 komada');
  await sheet.getByRole('button', { name: 'Isprazni' }).click();
  expect(greske.filter((g) => !/getUserMedia|Requested device not found|NotFoundError/.test(g))).toEqual([]);
});

test('dan pregleda: skenirani komadi idu ravno u skupni pregled', async ({ page }) => {
  await prijavi(page, 'oruzar@test.hr');
  await otvori(page, 'Pregledi');
  await page.locator('#view').getByRole('button', { name: 'Skeniraj komade' }).click();
  expect(await skeniraj(page, 'ZB-UZE-002')).toBe(true);
  expect(await skeniraj(page, 'ZB-KAR-002')).toBe(true);
  expect(await skeniraj(page, 'ZB-RAS-001')).toBe(false);             // nije sigurnosna oprema
  await page.locator('#sheet #sk_gotovo').click();
  await expect(page.locator('#sheet')).toContainText('Skupni pregled, 2 komada');
  await page.locator('#sheet').getByRole('button', { name: 'Odustani' }).click();
});

test('povrat: skenirano vraćeno označeno je u obrascu povrata', async ({ page }) => {
  const z = sql(`insert into public.zaduzenja (oprema_id, clan_id, clan_ime, od, rok, status, zaduznica, javljen_povrat)
    values ('ZB-RAS-001', t.id('clan@test.hr'), 'Ana Članica', public.danas() - 3, public.danas() + 4, 'AKTIVNO', '00000000-0000-4000-8000-0000000000bb', now()),
           ('ZB-UZE-003', t.id('clan@test.hr'), 'Ana Članica', public.danas() - 3, public.danas() + 4, 'AKTIVNO', '00000000-0000-4000-8000-0000000000bb', now())
    returning id`).split('\n').join(',');
  try {
    await prijavi(page, 'oruzar@test.hr');
    await page.locator('#view .posao').filter({ hasText: 'Povrat čeka potvrdu' }).getByRole('button', { name: 'Zaprimi povrat' }).first().click();
    await page.locator('#sheet').getByRole('button', { name: 'Skeniraj vraćeno' }).click();
    expect(await skeniraj(page, 'ZB-RAS-001')).toBe(true);
    expect(await skeniraj(page, 'ZB-KAC-001')).toBe(false);           // nije na ovoj zadužnici
    await expect(page.locator('#sheet .sk-broj')).toContainText('1 komad od 2 vraćeno');
    await page.locator('#sheet #sk_gotovo').click();
    const sheet = page.locator('#sheet');
    await expect(sheet.locator('.pov-st').filter({ hasText: 'ZB-RAS-001' }).locator('.r_cb')).toBeChecked();
    await expect(sheet.locator('.pov-st').filter({ hasText: 'ZB-UZE-003' }).locator('.r_cb')).not.toBeChecked();
  } finally {
    sql(`delete from public.zaduzenja where id in (${z})`);
  }
});

test('skener zatvoren i odmah ponovno otvoren: radi nova kamera, a stara se gasi (pregled PR-a #49)', async ({ page }) => {
  // prva kamera se pali sporo, druga brzo; obje su pravi MediaStream (iz platna), pa se vidi koja je ugašena
  await page.addInitScript(() => {
    let n = 0; window.kamere = [];
    window.BarcodeDetector = class { async detect() { return []; } };
    navigator.mediaDevices.getUserMedia = () => {
      const k = n++, c = document.createElement('canvas'); c.width = c.height = 8;
      const s = c.captureStream(); window.kamere.push(s);
      return new Promise((r) => setTimeout(() => r(s), k === 0 ? 900 : 100));
    };
  });
  await prijavi(page, 'oruzar@test.hr');
  await page.evaluate(() => scanPrompt('otvori'));   // skener sam pali kameru
  await page.waitForTimeout(60);
  await page.evaluate(() => { closeSheet(); scanPrompt('otvori'); });
  await expect.poll(() => page.evaluate(() => kamere.map((s) => s.getTracks()[0].readyState).join()), { timeout: 4000 }).toBe('ended,live');
  expect(await page.evaluate(() => SK.stream === kamere[1])).toBe(true);   // skener čita s kamere koja se vidi
  // drugi dodir na "Skeniraj kamerom" dok kamera radi ne pali još jednu
  await page.evaluate(() => pokreniKameru());
  await expect.poll(() => page.evaluate(() => kamere.map((s) => s.getTracks()[0].readyState).join())).toBe('ended,live,ended');
  expect(await page.evaluate(() => SK.stream === kamere[1])).toBe(true);
  await page.evaluate(() => closeSheet());
  expect(await page.evaluate(() => kamere[1].getTracks()[0].readyState)).toBe('ended');   // i gasi se kad se zatvori
});

test('skener: gumb Otvori zadržava oznaku da radi i bez veze kad se promijeni način (pregled PR-a #56)', async ({ page }) => {
  await prijavi(page, 'oruzar@test.hr');
  await page.evaluate(() => scanPrompt('otvori'));
  await page.locator('#sheet').getByRole('button', { name: 'Na zadužnicu' }).click();
  await page.locator('#sheet').getByRole('button', { name: 'Otvori komad' }).click();
  await expect(page.locator('#sk_otvori')).toHaveClass(/bez-mreze/);
  await expect(page.locator('#sk_otvori')).not.toHaveClass(/\balt\b/);
});

// Pregled PR-ova #83 do #95: na računalu skener ne pali kameru sam, nego čeka upis (ili USB čitač).
test('na računalu skener ne pali kameru, a polje za upis ima fokus', async ({ browser }) => {
  const ctx = await browser.newContext({ baseURL: test.info().project.use.baseURL, serviceWorkers: 'block', locale: 'hr-HR', timezoneId: 'Europe/Zagreb',
    viewport: { width: 1280, height: 800 }, isMobile: false, hasTouch: false });
  const page = await ctx.newPage();
  await page.addInitScript(() => { window.__kamera = 0;
    if (navigator.mediaDevices) navigator.mediaDevices.getUserMedia = () => { window.__kamera++; return Promise.reject(Object.assign(new Error('x'), { name: 'NotFoundError' })); }; });
  await prijavi(page, 'oruzar@test.hr');
  await page.evaluate(() => scanPrompt());
  await expect(page.locator('#sk_kod')).toBeFocused();
  expect(await page.evaluate(() => window.__kamera)).toBe(0);
  await ctx.close();
});
