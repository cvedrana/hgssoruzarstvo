import { test, expect } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { prijavi, pratiGreske, poruka } from './pomoc.mjs';

const sql = (naredba) => execFileSync('psql', ['-X', '-q', '-t', '-A', '-v', 'ON_ERROR_STOP=1', '-d', process.env.TEST_BAZA, '-c', naredba], { encoding: 'utf8' }).trim();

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
  await expect(poruka(page)).toContainText('Nema veze, pa ništa nije spremljeno.');
  await expect(page.locator('#g_opis')).toHaveValue('Pao s police');
  // gumb koji radi i bez veze (otvara drugi obrazac, odjava) ne kaže da čeka vezu
  await page.evaluate(() => scanPrompt('otvori'));
  expect(await page.locator('#sk_otvori').evaluate((b) => getComputedStyle(b, '::after').content)).toBe('none');
  await page.evaluate(() => odjava());
  expect(await page.locator('#pot_da').evaluate((b) => getComputedStyle(b, '::after').content)).toBe('none');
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
  await expect(poruka(page)).toContainText('Nema veze, pa ništa nije spremljeno.', { timeout: 5000 });
  await expect(gumb).toBeEnabled();
  await page.unroute(REST);
});

test('starije učitavanje koje stigne zadnje ne vraća stanje od prije radnje', async ({ page }) => {
  await prijavi(page, 'oruzar@test.hr');
  const OPREMA = /\/rest\/v1\/oprema_stanje/;
  let procitano, pusti, prvi = true;
  const staroProcitano = new Promise((k) => { procitano = k; }), novoGotovo = new Promise((k) => { pusti = k; });
  await page.route(OPREMA, async (r) => {
    if(!prvi) return r.continue();
    prvi = false;
    const odg = await r.fetch(); procitano();   // stanje iz baze prije radnje
    await novoGotovo;                           // staro stiže tek kad je novo učitavanje gotovo
    await r.fulfill({ response: odg });
  });
  await page.evaluate(() => { window.staroUcitavanje = ucitaj(); });
  await staroProcitano;
  await page.evaluate(() => rpc('postavi_status', { p_oprema: 'ZB-RAS-001', p_status: 'NA SERVISU' }));
  try{
    await page.evaluate(() => ucitaj());
    expect(await page.evaluate(() => byId('ZB-RAS-001').status)).toBe('NA SERVISU');
    pusti();
    await page.evaluate(() => window.staroUcitavanje);
    expect(await page.evaluate(() => byId('ZB-RAS-001').status)).toBe('NA SERVISU');
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('oruzarna_podaci_v1')).d.oprema
      .find((i) => i.id === 'ZB-RAS-001').status)).toBe('NA SERVISU');
  }finally{
    await page.unroute(OPREMA);
    await page.evaluate(() => rpc('postavi_status', { p_oprema: 'ZB-RAS-001', p_status: 'NA STANJU' }));   // za ostale testove
  }
});

// Ispravci nakon neovisnog pregleda PR-a #53
const ISTEKLA = (page) => page.evaluate(() => { SES.expires_at = 1; spremiSes(SES); });
const OSVJEZI_PRIJAVU = /\/auth\/v1\/token\?grant_type=refresh_token/;
const ODBIJENA = { status: 400, contentType: 'application/json', body: '{"error_code":"refresh_token_not_found","msg":"Invalid Refresh Token"}' };

test('odgovor koji pukne usred tijela vrijedi kao bez veze: inventar ostaje, a spremljeno se ne prepisuje', async ({ page }) => {
  await prijavi(page, 'oruzar@test.hr');
  const prije = await page.evaluate(() => S.items.length);
  await page.route(/\/rest\/v1\/oprema_stanje/, (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '[{"id":"ZB-UZE-001","naz' }));
  await page.evaluate(() => osvjezi().catch(() => {}));
  await expect(page.locator('#probni .bezveze')).toBeVisible();
  expect(await page.evaluate(() => S.items.length)).toBe(prije);
  expect((await spremljeno(page)).d.oprema.length).toBe(prije);
  await page.unroute(/\/rest\/v1\/oprema_stanje/);
});

test('odgovor koji zastane usred tijela odustaje, a aplikacija radi sa spremljenim podacima', async ({ page }) => {
  await page.addInitScript(() => { window.CEKANJE = { citanje: 1500, spremanje: 3000 }; });
  await prijavi(page, 'oruzar@test.hr');
  const prije = await page.evaluate(() => S.items.length);
  await page.request.post('/test/zastoj', { data: { put: 'oprema_stanje', bajtova: 40 } });
  const t0 = Date.now();
  await page.evaluate(() => osvjezi().catch(() => {}));
  expect(Date.now() - t0).toBeLessThan(6000);
  await expect(page.locator('#probni .bezveze')).toBeVisible();
  expect(await page.evaluate(() => S.items.length)).toBe(prije);
});

test('prekinut odgovor na osvježavanje prijave ne odjavljuje', async ({ page }) => {
  await prijavi(page, 'oruzar@test.hr');
  await ISTEKLA(page);
  await page.route(OSVJEZI_PRIJAVU, (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{"access_token":"eyJ' }));
  await page.evaluate(() => osvjezi().catch(() => {}));
  await expect(page.locator('#probni .bezveze')).toBeVisible();
  await expect(page.locator('#p_email')).toHaveCount(0);
  await page.unroute(OSVJEZI_PRIJAVU);
  await page.evaluate(() => osvjezi());
  await expect(page.locator('#probni .bezveze')).toHaveCount(0);
});

test('spremljeni podaci u starijem obliku ne ruše pokretanje', async ({ page }) => {
  const greske = pratiGreske(page);
  await prijavi(page, 'oruzar@test.hr');
  await page.evaluate(() => {
    const s = JSON.parse(localStorage.getItem('oruzarna_podaci_v1')); delete s.d.zone;
    localStorage.setItem('oruzarna_podaci_v1', JSON.stringify(s));
  });
  await page.reload();
  await expect(page.locator('#app')).toBeVisible();
  await expect(page.locator('#view .posao').first()).toBeVisible();
  expect(greske).toEqual([]);
});

test('poveznica s naljepnice otvara komad iz svježih podataka i kad se aplikacija otvori sa spremljenima', async ({ page }) => {
  await prijavi(page, 'oruzar@test.hr');
  // komad je dodan nakon što su podaci spremljeni na uređaju
  sql(`select set_config('oruzarna.rpc', '1', false); insert into public.oprema (id, kat, naziv, proizvodac, zona, mjesto_id, psa, dat_proiz, vijek, vrijednost, nabava)
       values ('ZB-RAS-777', 'RAS', 'Testna svjetiljka', 'Petzl', 'Z6', 'R-RAS', false, null, 0, 0, null)`);
  try {
    await page.route(/\/rest\/v1\/oprema_stanje/, async (r) => { await new Promise((k) => setTimeout(k, 800)); await r.continue().catch(() => {}); });
    await page.goto('about:blank');
    await page.goto('/#o=ZB-RAS-777');
    await expect(page.locator('#sheet')).toContainText('Testna svjetiljka');
    await expect(page.locator('.toast').filter({ hasText: 'nije u inventaru' })).toHaveCount(0);
  } finally {
    await page.unroute(/\/rest\/v1\/oprema_stanje/);
    sql(`select set_config('oruzarna.rpc', '1', false); delete from public.oprema where id = 'ZB-RAS-777'`);
  }
});

test('istek prijave dok se aplikacija otvara sa spremljenim podacima zatvara otvoreni list', async ({ page }) => {
  await prijavi(page, 'oruzar@test.hr');
  await ISTEKLA(page);
  await page.route(OSVJEZI_PRIJAVU, async (r) => { await new Promise((k) => setTimeout(k, 1200)); await r.fulfill(ODBIJENA); });
  await page.reload();
  await expect(page.locator('#app')).toBeVisible();
  await page.evaluate(() => openItem('ZB-UZE-001'));
  await expect(page.locator('#p_email')).toBeVisible({ timeout: 5000 });
  await expect(page.locator('#ov')).not.toHaveClass(/\bon\b/);
  await page.unroute(OSVJEZI_PRIJAVU);
});

test('bez veze i s isteklom prijavom dodir na spremanje vodi na prijavu, a ne na "nema veze"', async ({ page }) => {
  await prijavi(page, 'oruzar@test.hr');
  await page.route(REST, (r) => r.abort('internetdisconnected'));
  await page.evaluate(() => osvjezi().catch(() => {}));
  await expect(page.locator('#probni .bezveze')).toBeVisible();
  await ISTEKLA(page);
  await page.route(OSVJEZI_PRIJAVU, (r) => r.fulfill(ODBIJENA));
  await page.evaluate(() => openItem('ZB-UZE-001'));
  await page.locator('#sheet').getByRole('button', { name: 'Prijavi oštećenje' }).click();
  await page.locator('#g_opis').fill('Pao s police');
  await page.locator('#sheet').getByRole('button', { name: 'Prijavi i stavi u karantenu' }).click();
  await expect(page.locator('#p_email')).toBeVisible();
  await page.unroute(REST);
  await page.unroute(OSVJEZI_PRIJAVU);
});

test('učitavanje koje padne zbog veze ne poništava starije koje je uspjelo', async ({ page }) => {
  await prijavi(page, 'oruzar@test.hr');
  const [bezVezeNakonNovog, bezVezeNaKraju] = await page.evaluate(async () => {
    const pravi = dohvatiPodatke; let n = 0;
    window.dohvatiPodatke = async () => {
      if(n++ === 0){ await new Promise((k) => setTimeout(k, 800)); return pravi(); }
      const e = new Error('Nema veze'); e.mreza = true; throw e;
    };
    try{
      const staro = ucitaj();
      await new Promise((k) => setTimeout(k, 50));
      await ucitaj().catch(() => {});
      const b = BEZ_VEZE > 0;
      await staro;
      return [b, BEZ_VEZE];
    }finally{ window.dohvatiPodatke = pravi; }
  });
  expect(bezVezeNakonNovog).toBe(true);
  expect(bezVezeNaKraju).toBe(0);   // starije je uspjelo, pa su podaci svježi i traka nestaje
});

test('bez odgovora na moj_profil poruka kaže da nema veze, a ne da se provjeri spremanje', async ({ page }) => {
  await page.addInitScript(() => { window.CEKANJE = { citanje: 1500, spremanje: 6000 }; });
  await prijavi(page, 'oruzar@test.hr');
  await page.evaluate(() => zaboraviPodatke());
  await page.route(/\/rest\/v1\/rpc\/moj_profil/, () => {});
  const t0 = Date.now();
  await page.reload();
  await expect(page.locator('.prijava-err')).toContainText('Nema veze s poslužiteljem', { timeout: 5000 });
  expect(Date.now() - t0).toBeLessThan(5000);
  await page.unroute(/\/rest\/v1\/rpc\/moj_profil/);
});

// Ispravci nakon neovisnog pregleda PR-ova #55 i #56
test('nakon spremanja starije učitavanje ne vraća stanje od prije, ni kad osvježavanje nakon spremanja padne', async ({ page }) => {
  await prijavi(page, 'oruzar@test.hr');
  await page.evaluate(() => openItem('ZB-RAS-001'));
  const kadPrije = (await spremljeno(page)).kad;
  await page.evaluate(() => {
    const pravi = dohvatiPodatke; let n = 0;
    window.vratiDohvat = () => { window.dohvatiPodatke = pravi; };
    let pusti; window.pustiStaro = new Promise((k) => { pusti = k; }); window.pustiStaroSad = () => pusti();
    window.procitanoStaro = false;
    window.dohvatiPodatke = async () => {
      if(n++ === 0){ const d = await pravi(); window.procitanoStaro = true; await window.pustiStaro; return d; }   // krenulo prije spremanja
      const e = new Error('Nema veze'); e.mreza = true; throw e;                                                   // osvježavanje nakon spremanja
    };
    window.staro = ucitaj();
  });
  await expect.poll(() => page.evaluate(() => window.procitanoStaro)).toBe(true);
  try {
    await page.locator('#sheet').getByRole('button', { name: 'Na servis' }).click();
    await expect(page.locator('.toast').filter({ hasText: 'na servisu' })).toBeVisible();
    await page.evaluate(() => { window.pustiStaroSad(); return window.staro; });   // staro stiže tek nakon spremanja
    expect(await page.evaluate(() => BEZ_VEZE > 0)).toBe(true);           // podaci na zaslonu nisu svježi i to se vidi
    expect((await spremljeno(page)).kad).toBe(kadPrije);                  // staro stanje nije spremljeno kao svježe
  } finally {
    await page.evaluate(() => window.vratiDohvat());
    sql(`select set_config('oruzarna.rpc', '1', false); update public.oprema set status = 'NA STANJU' where id = 'ZB-RAS-001'`);
  }
});

test('greška baze pri pokretanju sa spremljenim podacima: traka kaže da podaci nisu osvježeni', async ({ page }) => {
  await prijavi(page, 'oruzar@test.hr');
  await page.route(/\/rest\/v1\/oprema_stanje/, (r) => r.fulfill({ status: 500, contentType: 'application/json', body: '{"message":"canceling statement due to statement timeout"}' }));
  await page.reload();
  await expect(page.locator('#app')).toBeVisible();
  await expect(page.locator('#probni')).toContainText('Podaci nisu osvježeni');
  await page.unroute(/\/rest\/v1\/oprema_stanje/);
  await page.evaluate(() => osvjezi());
  await expect(page.locator('#probni')).not.toContainText('Podaci nisu osvježeni');
});

test('poveznica s naljepnice: poznati komad otvara se odmah, a ona koja čeka ne prekriva list koji je član otvorio', async ({ page }) => {
  await prijavi(page, 'oruzar@test.hr');
  await page.route(/\/rest\/v1\/oprema_stanje/, async (r) => { await new Promise((k) => setTimeout(k, 1500)); await r.continue().catch(() => {}); });
  await page.goto('about:blank');
  await page.goto('/#o=ZB-UZE-001');
  await expect(page.locator('#sheet')).toContainText('ZB-UZE-001', { timeout: 1200 });   // već je u spremljenim podacima
  // nepoznata oznaka čeka svježe podatke; član je u međuvremenu otvorio drugi komad
  sql(`select set_config('oruzarna.rpc', '1', false); insert into public.oprema (id, kat, naziv, proizvodac, zona, mjesto_id, psa, dat_proiz, vijek, vrijednost, nabava)
       values ('ZB-RAS-778', 'RAS', 'Druga testna svjetiljka', 'Petzl', 'Z6', 'R-RAS', false, null, 0, 0, null)`);
  try {
    await page.goto('about:blank');
    await page.goto('/#o=ZB-RAS-778');
    await expect(poruka(page)).toContainText('Otvaram ZB-RAS-778');
    await page.evaluate(() => openItem('ZB-RAS-001'));
    await expect.poll(() => page.evaluate(() => ZADNJE_UCITANO > Date.now() - 60000 && !UCITAVA), { timeout: 8000 }).toBe(true);   // svježi su stigli
    await expect(page.locator('#sheet')).toContainText('ZB-RAS-001');
    await expect(page.locator('#sheet')).not.toContainText('Druga testna svjetiljka');
    expect(await page.evaluate(() => localStorage.getItem('oruzarna_otvori_v1'))).toBeNull();   // ne ostaje za sljedeći put
    await expect(page.locator('.toast').filter({ hasText: 'nije otvorena' }).getByRole('button', { name: 'Otvori' })).toBeVisible();
  } finally {
    await page.unroute(/\/rest\/v1\/oprema_stanje/);
    sql(`select set_config('oruzarna.rpc', '1', false); delete from public.oprema where id = 'ZB-RAS-778'`);
  }
});

test('ručno osvježavanje bez veze kaže da podaci nisu osvježeni', async ({ page }) => {
  await prijavi(page, 'oruzar@test.hr');
  await page.route(REST, (r) => r.abort('internetdisconnected'));
  await page.evaluate(() => rucnoOsvjezi());
  await expect(poruka(page)).toContainText('Nema veze, pa podaci nisu osvježeni.');
  await page.unroute(REST);
});

test('komad otvoren s naljepnice iz spremljenih podataka osvježi se kad stignu svježi (pregled PR-a #60)', async ({ page }) => {
  await prijavi(page, 'oruzar@test.hr');
  sql(`select set_config('oruzarna.rpc', '1', false); update public.oprema set status = 'NA SERVISU' where id = 'ZB-RAS-001'`);
  try {
    await page.route(/\/rest\/v1\/oprema_stanje/, async (r) => { await new Promise((k) => setTimeout(k, 1500)); await r.continue().catch(() => {}); });
    await page.goto('about:blank');
    await page.goto('/#o=ZB-RAS-001');
    await expect(page.locator('#sheet .pill').first()).toHaveText('Dostupno');          // odmah, iz spremljenih
    await expect(page.locator('#sheet .pill').first()).toHaveText('Na servisu', { timeout: 8000 });   // svježe stanje
  } finally {
    await page.unroute(/\/rest\/v1\/oprema_stanje/);
    sql(`select set_config('oruzarna.rpc', '1', false); update public.oprema set status = 'NA STANJU' where id = 'ZB-RAS-001'`);
  }
});
