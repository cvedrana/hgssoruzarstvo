import { test, expect } from '@playwright/test';
import { prijavi, pratiGreske, poruka } from './pomoc.mjs';

// Slab signal (korak 28 plana): aplikacija se odmah otvara sa spremljenim podacima, zahtjev koji ne stigne odustaje,
// spremljena kopija se ne prepisuje praznim popisima, a bez veze gumb za spremanje kaže da čeka vezu.
// Service worker bi zahtjeve uzeo prije page.route, pa je isključen; čekanje je skraćeno na 1,5 s.
test.use({ serviceWorkers: 'block' });
const REST = /\/rest\/v1\//;
const spremljeno = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('oruzarna_podaci_v1') || 'null'));

test('sa spremljenim podacima aplikacija se otvara odmah, i dok se svježi podaci još učitavaju', async ({ page }) => {
  const greske = pratiGreske(page);
  await prijavi(page, 'oruzar@test.hr');
  expect(await spremljeno(page)).not.toBeNull();
  await page.route(REST, async (r) => { await new Promise((k) => setTimeout(k, 4000)); await r.continue().catch(() => {}); });
  const t0 = Date.now();
  await page.reload();
  await expect(page.locator('#view .posao').first()).toBeVisible({ timeout: 2500 });
  expect(Date.now() - t0).toBeLessThan(3000);
  await expect(page.locator('#probni .bezveze')).toHaveCount(0);   // dok se učitava, nije "nema veze"
  await page.unroute(REST);
  expect(greske).toEqual([]);
});

test('zahtjev koji ne stigne odustaje, a aplikacija radi sa spremljenim podacima', async ({ page }) => {
  await page.addInitScript(() => { window.CEKANJE = { citanje: 1500, spremanje: 3000 }; });
  await prijavi(page, 'oruzar@test.hr');
  await page.route(REST, () => {});   // odgovor nikad ne stiže
  await page.evaluate(() => osvjezi().catch(() => {}));
  await expect(page.locator('#probni .bezveze')).toBeVisible({ timeout: 4000 });
  await expect(page.locator('#view .posao').first()).toBeVisible();
  await page.unroute(REST);
});

test('kad zahtjev padne zbog veze, spremljena kopija ostaje cijela', async ({ page }) => {
  await prijavi(page, 'oruzar@test.hr');
  const prije = (await spremljeno(page)).d.rArt.length;
  expect(prije).toBeGreaterThan(0);
  await page.route(/\/rest\/v1\/roba_artikli/, (r) => r.abort('internetdisconnected'));
  await page.evaluate(() => osvjezi().catch(() => {}));
  expect((await spremljeno(page)).d.rArt.length).toBe(prije);   // prazan popis nije prepisao spremljeni
  await expect(page.locator('#probni .bezveze')).toBeVisible();
  await page.unroute(/\/rest\/v1\/roba_artikli/);
});

test('bez veze gumb za spremanje kaže da čeka vezu, a upisano ostaje', async ({ page }) => {
  await prijavi(page, 'oruzar@test.hr');
  await page.route(REST, (r) => r.abort('internetdisconnected'));
  await page.evaluate(() => osvjezi().catch(() => {}));
  await expect(page.locator('#probni .bezveze')).toBeVisible();
  await page.evaluate(() => openItem('ZB-UZE-001'));
  await page.locator('#sheet').getByRole('button', { name: 'Prijavi oštećenje' }).click();
  const gumb = page.locator('#sheet').getByRole('button', { name: 'Prijavi i stavi u karantenu' });
  expect(await gumb.evaluate((b) => getComputedStyle(b, '::after').content)).toContain('čeka vezu');
  await page.locator('#g_opis').fill('Pao s police');
  await gumb.click();
  await expect(poruka(page)).toContainText('Nema veze, pa se ništa ne sprema.');
  await expect(page.locator('#g_opis')).toHaveValue('Pao s police');
  // gumb koji samo otvara drugi obrazac ne čeka vezu
  await page.evaluate(() => scanPrompt('otvori'));
  expect(await page.locator('#sk_otvori').evaluate((b) => getComputedStyle(b, '::after').content)).toBe('none');
  await page.unroute(REST);
});

test('dok se bez veze provjerava ima li je, gumb je zaključan', async ({ page }) => {
  await page.addInitScript(() => { window.CEKANJE = { citanje: 1500, spremanje: 3000 }; });
  await prijavi(page, 'oruzar@test.hr');
  await page.route(REST, () => {});   // slab signal: odgovor ne stiže
  await page.evaluate(() => osvjezi().catch(() => {}));
  await expect(page.locator('#probni .bezveze')).toBeVisible({ timeout: 4000 });
  await page.evaluate(() => openItem('ZB-UZE-001'));
  await page.locator('#sheet').getByRole('button', { name: 'Prijavi oštećenje' }).click();
  await page.locator('#g_opis').fill('Pao s police');
  const gumb = page.locator('#sheet').getByRole('button', { name: 'Prijavi i stavi u karantenu' });
  await gumb.click();
  await expect(gumb).toBeDisabled();   // drugi dodir ne pokreće ništa
  await expect(poruka(page)).toContainText('Nema veze, pa se ništa ne sprema.', { timeout: 5000 });
  await expect(gumb).toBeEnabled();
  await page.unroute(REST);
});

test('starije učitavanje koje stigne zadnje ne vraća stanje od prije radnje', async ({ page }) => {
  await prijavi(page, 'oruzar@test.hr');
  const OPREMA = /\/rest\/v1\/oprema_stanje/;
  let procitano, prvi = true;
  const staroProcitano = new Promise((k) => { procitano = k; });
  await page.route(OPREMA, async (r) => {
    if(!prvi) return r.continue();
    prvi = false;
    const odg = await r.fetch(); procitano();   // stanje iz baze prije radnje
    await new Promise((k) => setTimeout(k, 1500));
    await r.fulfill({ response: odg });
  });
  await page.evaluate(() => { window.staroUcitavanje = ucitaj(); });
  await staroProcitano;
  await page.evaluate(() => rpc('postavi_status', { p_oprema: 'ZB-RAS-001', p_status: 'NA SERVISU' }));
  try{
    await page.evaluate(() => ucitaj());
    expect(await page.evaluate(() => byId('ZB-RAS-001').status)).toBe('NA SERVISU');
    await page.evaluate(() => window.staroUcitavanje);
    expect(await page.evaluate(() => byId('ZB-RAS-001').status)).toBe('NA SERVISU');
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('oruzarna_podaci_v1')).d.oprema
      .find((i) => i.id === 'ZB-RAS-001').status)).toBe('NA SERVISU');
  }finally{
    await page.unroute(OPREMA);
    await page.evaluate(() => rpc('postavi_status', { p_oprema: 'ZB-RAS-001', p_status: 'NA STANJU' }));   // za ostale testove
  }
});
