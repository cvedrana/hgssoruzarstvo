import { test, expect } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { prijavi, otvori, pratiGreske, poruka } from './pomoc.mjs';

// Tablet u stanici (korak 30 plana): račun „Stanica“ vidi pregled stanja; prije izmjene član odabere sebe i upiše PIN,
// pa tablet radi s njegovim pravima dok ne dodirne Gotovo ili dok tablet ne miruje. Odjava miče obavijesti s uređaja.
const sql = (naredba) => execFileSync('psql', ['-X', '-q', '-t', '-A', '-v', 'ON_ERROR_STOP=1', '-d', process.env.TEST_BAZA, '-c', naredba], { encoding: 'utf8' }).trim();
test.use({ serviceWorkers: 'block' });
test.describe.configure({ mode: 'serial' });

test.beforeAll(() => {
  sql(`select t.admin_novi('stanica@test.hr', 'lozinka-za-testove');
       insert into public.clanovi (id, user_id, email, ime, uloga, aktivan)
       select '10000000-0000-4000-8000-0000000000aa', id, 'stanica@test.hr', 'Stanica', 'stanica', true from auth.users where email = 'stanica@test.hr';
       insert into privatno.pinovi (clan_id, hash) values
         ('10000000-0000-4000-8000-000000000001', extensions.crypt('1357', extensions.gen_salt('bf', 4))),
         ('10000000-0000-4000-8000-000000000003', extensions.crypt('2468', extensions.gen_salt('bf', 4)))`);
});
test.afterAll(() => {
  sql(`delete from privatno.pinovi; delete from public.clanovi where email = 'stanica@test.hr'; delete from auth.users where email = 'stanica@test.hr'`);
});
const upisiPin = async (page, pin) => { for (const z of pin) await page.locator('#ts_tipke').getByRole('button', { name: z, exact: true }).click(); };
async function tkoSi(page, ime, pin) {
  await page.locator('#tabbar').getByRole('button', { name: 'Tko si?' }).click();
  await page.locator('#sheet').getByRole('button', { name: new RegExp(ime) }).click();
  await upisiPin(page, pin);
}

test('tablet: pregled stanja, a donja traka i gumb za skeniranje ostaju i na širokom zaslonu', async ({ browser }) => {
  const ctx = await browser.newContext({ baseURL: test.info().project.use.baseURL, serviceWorkers: 'block', locale: 'hr-HR', timezoneId: 'Europe/Zagreb',
    viewport: { width: 1138, height: 712 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  const greske = pratiGreske(page);
  await prijavi(page, 'stanica@test.hr');
  await expect(page.locator('#view')).toContainText('Tablet u stanici');
  await expect(page.locator('#tabbar .tb-scan')).toBeVisible();
  await expect(page.locator('#tabbar')).toContainText('Tko si?');
  await expect(page.locator('#nav')).toBeHidden();
  // tablet ne vidi alate oružara ni tuđe zadužnice
  expect(await page.evaluate(() => TABS.map((t) => t[0]))).toEqual(['ploca', 'oprema', 'karta']);
  expect(greske).toEqual([]);
  await ctx.close();
});

// Korak 45: položeno tablet ne smanjuje prikaz na 720 px (ostalo bi 451 px visine), nego ima punu širinu i mobilnu traku.
test('tablet položeno: sve PIN tipke i „Vani“ stanu bez pomicanja, a uspravno je prikaz širok 720 px', async ({ browser }) => {
  const opcije = { baseURL: test.info().project.use.baseURL, serviceWorkers: 'block', locale: 'hr-HR', timezoneId: 'Europe/Zagreb',
    isMobile: true, hasTouch: true, deviceScaleFactor: 2 };
  const ctx = await browser.newContext({ ...opcije, viewport: { width: 1138, height: 712 } });
  const page = await ctx.newPage();
  const greske = pratiGreske(page);
  await prijavi(page, 'stanica@test.hr');
  expect(await page.evaluate(() => [innerWidth, innerHeight])).toEqual([1138, 712]);
  const vani = page.locator('#view .card').filter({ hasText: 'Vani' });
  const okvir = await vani.boundingBox();
  expect(okvir.y + 40).toBeLessThan(712 - 70);   // naslov „Vani“ vidi se iznad donje trake
  await expect(page.locator('#tabbar .tb-scan')).toBeVisible();
  await page.locator('#tabbar').getByRole('button', { name: 'Tko si?' }).click();
  await page.locator('#sheet').getByRole('button', { name: /Ivo Oružar/ }).click();
  for (const k of ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', 'Obriši znamenku']) {
    const b = await page.locator('#ts_tipke').getByRole('button', { name: k, exact: true }).boundingBox();
    expect(b.y + b.height, `tipka ${k}`).toBeLessThanOrEqual(712);
  }
  expect(greske).toEqual([]);
  await ctx.close();
  const ctx2 = await browser.newContext({ ...opcije, viewport: { width: 712, height: 1138 } });
  const page2 = await ctx2.newPage();
  await prijavi(page2, 'stanica@test.hr');
  expect(await page2.evaluate(() => document.documentElement.clientWidth)).toBeLessThanOrEqual(720);   // uspravno kao na mobitelu
  await expect(page2.locator('#tabbar .tb-scan')).toBeVisible();
  await ctx2.close();
});

// Korak 46: na tabletu „Prijavi oštećenje“ prvo pita „Tko si?“, a nakon PIN-a otvara obrazac kao član (upisano se ne gubi).
test('tablet: prijava oštećenja prvo pita Tko si?, a nakon PIN-a otvara obrazac i šalje ga kao člana', async ({ page }) => {
  const greske = pratiGreske(page);
  await prijavi(page, 'stanica@test.hr');
  await page.evaluate(() => openItem('ZB-RAS-001'));
  const sheet = page.locator('#sheet');
  await sheet.getByRole('button', { name: 'Prijavi oštećenje' }).click();
  await expect(sheet).toContainText('Tko si?');
  await expect(sheet).toContainText('pa prijavi oštećenje');
  await sheet.getByRole('button', { name: /Ana Članica/ }).click();
  await upisiPin(page, '2468');
  await expect(sheet).toContainText('Prijava događaja');
  await sheet.locator('#g_opis').fill('Ne pali se ni s novim baterijama.');
  await page.locator('#g_vrsta').selectOption('Udar');   // korak 49: vrsta se bira
  await sheet.getByRole('button', { name: 'Prijavi i stavi u karantenu' }).click();
  await expect(poruka(page)).toContainText('je u karanteni');
  expect(sql(`select status from public.oprema where id = 'ZB-RAS-001'`)).toBe('KARANTENA');
  expect(sql(`select prijavio from public.dogadaji where oprema_id = 'ZB-RAS-001' order by id desc limit 1`)).toBe('Ana Članica');
  await page.evaluate(() => zavrsiNaStanici());
  sql(`select set_config('oruzarna.rpc', '1', false); update public.oprema set status = 'NA STANJU' where id = 'ZB-RAS-001';
    delete from public.dogadaji where oprema_id = 'ZB-RAS-001'`);
  expect(greske).toEqual([]);
});

// Korak 47: „Vani“ po članu, bez „kasni“ za javljen povrat; tablet ne odjavljuje tko god prođe; „Još si tu?“ prije kraja.
test('tablet: Vani po članu, a javljen povrat ne piše kasni', async ({ page }) => {
  const greske = pratiGreske(page);
  sql(`insert into public.zaduzenja (oprema_id, clan_id, clan_ime, status, rok, od) values
    ('ZB-UZE-002', '10000000-0000-4000-8000-000000000003', 'Ana Članica', 'AKTIVNO', current_date - 2, current_date - 9),
    ('ZB-RAS-002', '10000000-0000-4000-8000-000000000003', 'Ana Članica', 'AKTIVNO', current_date + 3, current_date - 1);
    insert into public.zaduzenja (oprema_id, clan_id, clan_ime, status, rok, od, javljen_povrat) values
    ('ZB-UZE-003', '10000000-0000-4000-8000-000000000004', 'Marko Član', 'AKTIVNO', current_date - 3, current_date - 9, now())`);
  try {
    await prijavi(page, 'stanica@test.hr');
    const grupe = page.locator('#view .vani-g');
    await expect(grupe).toHaveCount(2);
    await expect(grupe.nth(0).locator('summary')).toContainText('Ana Članica');
    await expect(grupe.nth(0).locator('summary')).toContainText('2 komada · 1 kasni');
    await expect(grupe.nth(1).locator('summary')).toContainText('Marko Član');
    await expect(grupe.nth(1).locator('summary')).toContainText('1 komad · povrat javljen');
    await expect(grupe.nth(1)).not.toContainText('kasni');
    await grupe.nth(0).locator('summary').click();
    await expect(grupe.nth(0)).toContainText('kasni, rok');
    expect(greske).toEqual([]);
  } finally {
    sql(`delete from public.zaduzenja where oprema_id in ('ZB-UZE-002', 'ZB-RAS-002', 'ZB-UZE-003') and status = 'AKTIVNO'`);
  }
});

test('tablet: Odjavu tableta nudi samo oružaru nakon PIN-a, a prije kraja rada pita Još si tu?', async ({ page }) => {
  const greske = pratiGreske(page);
  await prijavi(page, 'stanica@test.hr');
  await page.evaluate(() => otvoriVise());
  await expect(page.locator('#sheet')).not.toContainText('Odjava');
  await page.evaluate(() => closeSheet());
  await tkoSi(page, 'Ivo Oružar', '1357');
  await expect(page.locator('#probni .na-stanici')).toContainText('Ivo Oružar');
  await page.evaluate(() => otvoriVise());
  await expect(page.locator('#sheet')).toContainText('Odjavi tablet');
  await page.evaluate(() => closeSheet());
  // zadnje sekunde mirovanja: traka „Još si tu?“, a Nastavi produžuje rad
  await page.evaluate(() => { NA_STANICI.zadnje = Date.now() - (STANICA_MIR - STANICA_UPOZORI / 2); mirTraka(); });
  await expect(page.locator('#mir_traka')).toContainText('Još si tu?');
  await page.locator('#mir_traka').getByRole('button', { name: 'Nastavi' }).click();
  await expect(page.locator('#mir_traka')).toHaveCount(0);
  await expect(page.locator('#probni .na-stanici')).toContainText('Ivo Oružar');
  await page.evaluate(() => zavrsiNaStanici());
  expect(greske).toEqual([]);
});

test('tablet: Tko si? i PIN, oružar radi sa svojim pravima i u dnevniku je on, a Gotovo vraća tablet', async ({ page }) => {
  const greske = pratiGreske(page);
  await prijavi(page, 'stanica@test.hr');
  await tkoSi(page, 'Ivo Oružar', '1357');
  await expect(page.locator('#probni .na-stanici')).toContainText('Ivo Oružar');
  expect(await page.evaluate(() => TABS.map((t) => t[0]))).toContain('pregledi');   // sve što oružar smije
  try {
    await page.evaluate(() => openItem('ZB-RAS-001'));
    await page.locator('#sheet').getByRole('button', { name: 'Na servis' }).click();
    await expect(page.locator('.toast').filter({ hasText: 'na servisu' })).toBeVisible();
    expect(sql(`select tko_ime from public.dnevnik where tablica = 'oprema' and redak = 'ZB-RAS-001' order by id desc limit 1`)).toBe('Ivo Oružar');
    // podaci člana ne ostaju na tabletu
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('oruzarna_podaci_v1') || '{"ja":{}}').ja.uloga)).toBe('stanica');
    await page.locator('#probni .na-stanici').getByRole('button', { name: 'Gotovo' }).click();
    await expect(page.locator('#view')).toContainText('Tablet u stanici');
    await expect(page.locator('#probni .na-stanici')).toHaveCount(0);
    expect(await page.evaluate(() => SES_KAO)).toBeNull();
  } finally {
    sql(`select set_config('oruzarna.rpc', '1', false); update public.oprema set status = 'NA STANJU' where id = 'ZB-RAS-001'`);
  }
  expect(greske).toEqual([]);
});

test('tablet: član bez PIN-a ne može na popis, pogrešan PIN se javlja, a pet pogrešnih zaključa PIN', async ({ page }) => {
  await prijavi(page, 'stanica@test.hr');
  await page.locator('#tabbar').getByRole('button', { name: 'Tko si?' }).click();
  await expect(page.locator('#sheet').getByRole('button', { name: /Marko Član/ })).toBeDisabled();
  await page.locator('#sheet').getByRole('button', { name: /Ana Članica/ }).click();
  try {
    for (let i = 0; i < 5; i++) {
      await upisiPin(page, '0000');
      await expect(page.locator('#sheet .ts-gr')).toContainText('Pogrešan PIN.');
    }
    await upisiPin(page, '2468');
    await expect(page.locator('#sheet .ts-gr')).toContainText('zaključan 15 minuta');
    await expect(page.locator('#probni .na-stanici')).toHaveCount(0);
  } finally {
    sql(`update privatno.pinovi set pogresno = 0, zakljucan_do = null`);
  }
});

test('tablet sam ništa ne mijenja: radnja prvo pita Tko si?', async ({ page }) => {
  await prijavi(page, 'stanica@test.hr');
  await page.evaluate(() => radnja(() => rpc('postavi_status', { p_oprema: 'ZB-RAS-001', p_status: 'NA SERVISU' }), 'x'));
  await expect(page.locator('#sheet')).toContainText('Tko si?');
  await expect(page.locator('#sheet')).toContainText('Prije izmjene odaberi sebe');
  expect(sql(`select status from public.oprema where id = 'ZB-RAS-001'`)).toBe('NA STANJU');
});

test('član postavlja svoj PIN u izborniku', async ({ page }) => {
  await prijavi(page, 'clan2@test.hr');
  await page.evaluate(() => pinForm());
  await page.locator('#pin1').fill('9753');
  await page.locator('#pin2').fill('9750');
  await page.locator('#sheet').getByRole('button', { name: 'Spremi PIN' }).click();
  await expect(page.locator('#pin2_gr')).toHaveText('PIN-ovi nisu jednaki.');
  await page.locator('#pin2').fill('9753');
  await page.locator('#sheet').getByRole('button', { name: 'Spremi PIN' }).click();
  await expect(poruka(page)).toContainText('PIN je spremljen.');
  expect(sql(`select count(*) from privatno.pinovi where clan_id = '10000000-0000-4000-8000-000000000004'`)).toBe('1');
});

test('član koji ode od tableta ne ostaje prijavljen', async ({ page }) => {
  await page.addInitScript(() => { window.CEKANJE = { stanica: 1500 }; });
  await prijavi(page, 'stanica@test.hr');
  await tkoSi(page, 'Ana Članica', '2468');
  await expect(page.locator('#probni .na-stanici')).toContainText('Ana Članica');
  await expect(page.locator('#probni .na-stanici')).toHaveCount(0, { timeout: 6000 });
  await expect(page.locator('#view')).toContainText('Tablet u stanici');
  await expect(poruka(page)).toContainText('Tablet je mirovao');
});

test('odjava miče obavijesti s uređaja', async ({ page }) => {
  await prijavi(page, 'clan@test.hr');
  let maknuto = null;
  await page.route(/\/rest\/v1\/rpc\/makni_pretplatu/, async (r) => { maknuto = r.request().postDataJSON(); await r.fulfill({ status: 204, body: '' }); });
  await page.evaluate(() => { window.odjavljeno = false; OBAV.pretplata = { endpoint: 'https://push.test/uredaj-1', unsubscribe: async () => { window.odjavljeno = true; return true; } }; });
  await page.evaluate(() => odjavaSad());
  await expect(page.locator('#p_email')).toBeVisible();
  await expect.poll(() => maknuto && maknuto.p_endpoint).toBe('https://push.test/uredaj-1');
  expect(await page.evaluate(() => window.odjavljeno)).toBe(true);
});

// Ispravci nakon pregleda PR-a #59
test('tipkovnica ne šalje PIN kad je ploča za PIN zatvorena', async ({ page }) => {
  await prijavi(page, 'stanica@test.hr');
  let poziva = 0;
  await page.route(/\/functions\/v1\/clanovi/, async (r) => { poziva++; await r.continue(); });
  await page.locator('#tabbar').getByRole('button', { name: 'Tko si?' }).click();
  await page.locator('#sheet').getByRole('button', { name: /Ana Članica/ }).click();
  await page.locator('#sheet button.x').first().click();
  await page.evaluate(() => go('oprema'));
  await page.locator('#view input.search').fill('');
  await page.locator('#view input.search').pressSequentially('2468');
  await expect(page.locator('#view input.search')).toHaveValue('2468');
  await page.waitForTimeout(300);
  expect(poziva).toBe(0);
  await expect(page.locator('#ov')).not.toHaveClass(/\bon\b/);
});

test('zadužnica složena na tabletu prelazi na člana koji se prijavi PIN-om', async ({ page }) => {
  await prijavi(page, 'stanica@test.hr');
  await page.evaluate(() => kosDodaj(['ZB-RAS-001']));
  await tkoSi(page, 'Ana Članica', '2468');
  await expect(page.locator('#probni .na-stanici')).toContainText('Ana Članica');
  expect(await page.evaluate(() => KOS)).toContain('ZB-RAS-001');
  await expect(page.locator('#sheet')).toContainText('ZB-RAS-001');   // zadužnica je otvorena za slanje
  await page.evaluate(() => { KOS = []; kosSpremi(); zavrsiNaStanici(); });
});

test('nakon Gotovo podaci člana odmah nestaju s tableta, i dok se tablet osvježava', async ({ page }) => {
  await prijavi(page, 'stanica@test.hr');
  await tkoSi(page, 'Ivo Oružar', '1357');
  await expect(page.locator('#probni .na-stanici')).toContainText('Ivo Oružar');
  expect(await page.evaluate(() => CL.length)).toBeGreaterThan(0);   // oružar vidi članove
  await page.route(/\/rest\/v1\/rpc\/stanje/, async (r) => { await new Promise((k) => setTimeout(k, 1500)); await r.continue().catch(() => {}); });
  await page.locator('#probni .na-stanici').getByRole('button', { name: 'Gotovo' }).click();
  expect(await page.evaluate(() => [CL.length, JA.uloga])).toEqual([0, 'stanica']);
  await expect(page.locator('#view')).toContainText('Tablet u stanici');
  await page.unroute(/\/rest\/v1\/rpc\/stanje/);
});

// Nalazi neovisnog pregleda PR-a #63
test('upaljena kamera ne drži člana prijavljenim na tabletu kad nitko nije uz tablet', async ({ page }) => {
  await page.addInitScript(() => {
    window.CEKANJE = { stanica: 1500 };
    window.BarcodeDetector = class { async detect() { return []; } };   // kamera radi, ali ništa ne skenira
    navigator.mediaDevices.getUserMedia = async () => {
      const c = document.createElement('canvas'); c.width = c.height = 8; const x = c.getContext('2d');
      setInterval(() => { x.fillStyle = '#' + Math.floor(Math.random() * 4095).toString(16).padStart(3, '0'); x.fillRect(0, 0, 8, 8); }, 50);
      return c.captureStream();
    };
  });
  await prijavi(page, 'stanica@test.hr');
  await tkoSi(page, 'Ana Članica', '2468');
  await expect(page.locator('#probni .na-stanici')).toContainText('Ana Članica');
  await page.evaluate(() => scanPrompt('kos'));
  await expect.poll(() => page.evaluate(() => !!SK.stream)).toBe(true);
  await expect(page.locator('#probni .na-stanici')).toHaveCount(0, { timeout: 6000 });   // bez dodira i skeniranja
  await expect(page.locator('#view')).toContainText('Tablet u stanici');
});

test('kao rad na tabletu računa se samo skeniranje koje doda komad, a ne ista naljepnica ponovno', async ({ page }) => {
  await prijavi(page, 'stanica@test.hr');
  await tkoSi(page, 'Ana Članica', '2468');
  await expect(page.locator('#probni .na-stanici')).toContainText('Ana Članica');
  try {
    const [prvi, drugi] = await page.evaluate(() => {
      NIZ.nacin = 'kos';
      NA_STANICI.zadnje = 1; const dodan = nizKod('o:ZB-RAS-001'); const a = NA_STANICI.zadnje;
      NA_STANICI.zadnje = 1; nizKod('o:ZB-RAS-001'); return [dodan && a, NA_STANICI.zadnje];   // isti kod: već je na zadužnici
    });
    expect(prvi).toBeGreaterThan(1);
    expect(drugi).toBe(1);
  } finally {
    await page.evaluate(() => { NA_STANICI.zadnje = Date.now(); KOS = []; kosSpremi(); zavrsiNaStanici(); });
  }
});

test('prijava člana na tabletu traje najviše 30 minuta, i dok član radi', async ({ page }) => {
  await page.clock.install();   // lažni sat (korak 71): pravih 30 minuta ne čeka se
  await prijavi(page, 'stanica@test.hr');
  await tkoSi(page, 'Ana Članica', '2468');
  await expect(page.locator('#probni .na-stanici')).toContainText('Ana Članica');
  for (let i = 0; i < 40 && await page.locator('#probni .na-stanici').count(); i++) {
    await page.keyboard.press('Shift');   // član radi: tablet ne miruje
    await page.clock.fastForward(60000);
  }
  await expect(page.locator('#probni .na-stanici')).toHaveCount(0);
  await expect(poruka(page)).toContainText('najviše 30 minuta');
});

// Nalazi neovisnog pregleda PR-a #65
test('tablet koji je spavao: prvi dodir nakon roka mirovanja završava rad člana, a ne produžuje ga', async ({ page }) => {
  await prijavi(page, 'stanica@test.hr');
  await tkoSi(page, 'Ana Članica', '2468');
  await expect(page.locator('#probni .na-stanici')).toContainText('Ana Članica');
  // mjerači su stajali dok je tablet spavao: rok je prošao, a provjera svake sekunde još nije stigla
  const jos = await page.evaluate(() => {
    NA_STANICI.zadnje = Date.now() - STANICA_MIR - 5000;
    document.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
    return naStanici();
  });
  expect(jos).toBe(false);
  await expect(page.locator('#view')).toContainText('Tablet u stanici');
});

test('dok član snima fotografiju za zadužnicu, tablet ga ne odjavljuje', async ({ page }) => {
  await page.clock.install();   // lažni sat (korak 71)
  await page.addInitScript(() => { window.CEKANJE = { stanica: 1500, stanicaFoto: 6000 }; });
  await prijavi(page, 'stanica@test.hr');
  await tkoSi(page, 'Ana Članica', '2468');
  await expect(page.locator('#probni .na-stanici')).toContainText('Ana Članica');
  try {
    await page.evaluate(() => { kosDodaj(['ZB-RAS-001']); otvoriZaduznicu(); });
    const izbor = page.waitForEvent('filechooser');
    await page.locator('#sheet').getByRole('button', { name: 'Dodaj fotografiju' }).click();
    await izbor;                               // otvorena je kamera; stranicu nitko ne dodiruje
    await page.clock.fastForward(3000);        // dvostruko dulje od roka mirovanja
    await expect(page.locator('#probni .na-stanici')).toContainText('Ana Članica');
  } finally {
    await page.evaluate(() => { KOS = []; kosSpremi(); zavrsiNaStanici(); });
  }
});

// Pregled PR-ova #67 do #69
test('na tabletu oružar ne dodaje ni ne uređuje članove', async ({ page }) => {
  await prijavi(page, 'stanica@test.hr');
  await tkoSi(page, 'Ivo Oružar', '1357');
  await expect(page.locator('#probni .na-stanici')).toContainText('Ivo Oružar');
  try {
    await page.evaluate(() => go('clanovi'));
    await expect(page.locator('#view')).toContainText('Ana Članica');
    await expect(page.locator('#view').getByRole('button', { name: 'Uredi' })).toHaveCount(0);
    await expect(page.locator('#view').getByRole('button', { name: 'Dodaj člana' })).toHaveCount(0);
  } finally {
    await page.evaluate(() => zavrsiNaStanici());
  }
});

test('tablet koji se probudi dok radnja još traje: dodir ne produžuje rad člana, koji završava kad radnja završi', async ({ page }) => {
  await prijavi(page, 'stanica@test.hr');
  await tkoSi(page, 'Ana Članica', '2468');
  await expect(page.locator('#probni .na-stanici')).toContainText('Ana Članica');
  const [jos, nijeProduzeno] = await page.evaluate(() => {
    RADNJA_TECE = true;                                   // npr. slanje zadužnice na slabom signalu
    NA_STANICI.zadnje = Date.now() - STANICA_MIR - 5000;  // tablet je spavao
    document.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
    return [naStanici(), Date.now() - NA_STANICI.zadnje > STANICA_MIR];
  });
  expect(jos).toBe(true);            // dok radnja traje, ne prekida se
  expect(nijeProduzeno).toBe(true);  // ali dodir ne produžuje rad
  await page.evaluate(() => { RADNJA_TECE = false; });
  await expect(page.locator('#probni .na-stanici')).toHaveCount(0, { timeout: 4000 });
});

test('nakon povratka iz kamere opet vrijedi obični rok mirovanja', async ({ page }) => {
  await page.addInitScript(() => { window.CEKANJE = { stanica: 1500, stanicaFoto: 60000 }; });
  await prijavi(page, 'stanica@test.hr');
  await tkoSi(page, 'Ana Članica', '2468');
  await expect(page.locator('#probni .na-stanici')).toContainText('Ana Članica');
  await page.evaluate(() => {
    stanicaSnima();   // otvorena je kamera
    Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));   // član se vratio iz kamere
  });
  await expect(page.locator('#probni .na-stanici')).toHaveCount(0, { timeout: 5000 });
});

// Ispravci nakon pregleda PR-ova #83 do #95.
test('tablet: Vani slaže glagol s brojem (2 kasne, 2 javljena)', async ({ page }) => {
  sql(`insert into public.zaduzenja (oprema_id, clan_id, clan_ime, status, rok, od) values
    ('ZB-UZE-002', '10000000-0000-4000-8000-000000000003', 'Ana Članica', 'AKTIVNO', current_date - 2, current_date - 9),
    ('ZB-RAS-002', '10000000-0000-4000-8000-000000000003', 'Ana Članica', 'AKTIVNO', current_date - 1, current_date - 9);
    insert into public.zaduzenja (oprema_id, clan_id, clan_ime, status, rok, od, javljen_povrat) values
    ('ZB-UZE-003', '10000000-0000-4000-8000-000000000003', 'Ana Članica', 'AKTIVNO', current_date + 3, current_date - 9, now()),
    ('ZB-UZE-001', '10000000-0000-4000-8000-000000000003', 'Ana Članica', 'AKTIVNO', current_date + 3, current_date - 9, now())`);
  try {
    await prijavi(page, 'stanica@test.hr');
    await expect(page.locator('#view .vani-g summary').first()).toContainText('4 komada · 2 kasne · 2 javljena');
  } finally {
    sql(`delete from public.zaduzenja where oprema_id in ('ZB-UZE-001', 'ZB-UZE-002', 'ZB-RAS-002', 'ZB-UZE-003') and status = 'AKTIVNO'`);
  }
});

test('tablet: stavke Zone 0 su pravi gumbi u popisu i otvaraju komad', async ({ page }) => {
  await prijavi(page, 'stanica@test.hr');
  const id = await page.evaluate(() => {
    const z0 = ZONE.filter((z) => !z.posudiva).map((z) => z.id);
    // komad se namjesti u pregledniku: raniji testovi ostavljaju opremu u drugim stanjima (npr. zaduženu)
    const i = S.items.find((x) => !jeKomplet(x) && x.status !== 'RASHODOVANO');
    Object.assign(i, { zona: z0[0], komplet: null, status: 'NA SERVISU' });
    S.items.splice(S.items.indexOf(i), 1); S.items.unshift(i);   // prvi u popisu: prikazuju se najviše četiri problema
    render(); return i.id;
  });
  const b = page.locator(`.hero li > button.z0-b[onclick*="${id}"]`).first();   // isti komad može imati i drugi problem (npr. bez pregleda)
  await expect(b).toBeVisible();
  await b.focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#sheet .code')).toContainText(id);
});

test('tablet: odustajanje od Tko si? ne ostavlja obrazac sljedećem članu', async ({ page }) => {
  await prijavi(page, 'stanica@test.hr');
  await page.evaluate(() => openItem('ZB-RAS-001'));
  const sheet = page.locator('#sheet');
  await sheet.getByRole('button', { name: 'Prijavi oštećenje' }).click();
  await expect(sheet).toContainText('Tko si?');
  await sheet.getByRole('button', { name: 'Odustani' }).click();
  await tkoSi(page, 'Ana Članica', '2468');
  await expect(page.locator('#view')).toContainText('Bok, Ana');
  await expect(sheet).not.toContainText('Prijava događaja');
  await page.evaluate(() => zavrsiNaStanici());
});

test('tablet: Još si tu? čitač izgovori jednom, bez odbrojavanja svake sekunde', async ({ page }) => {
  await prijavi(page, 'stanica@test.hr');
  await tkoSi(page, 'Ana Članica', '2468');
  await expect(page.locator('#view')).toContainText('Bok, Ana');
  await page.evaluate(() => { NA_STANICI.zadnje = Date.now() - STANICA_MIR + 10000; mirTraka(); });
  const t = page.locator('#mir_traka');
  await expect(t).toHaveAttribute('role', 'alert');
  await expect(t.locator('[aria-hidden="true"]')).toContainText('Rad se završava za');
  expect(await t.evaluate((e) => [...e.childNodes].filter((n) => !(n.nodeType === 1 && (n.getAttribute('aria-hidden') === 'true' || n.tagName === 'BUTTON')))
    .map((n) => n.textContent).join('').trim())).toBe('Još si tu?');
  await page.evaluate(() => zavrsiNaStanici());
});

test('tablet sa starim Safarijem (bez addEventListener na matchMedia) radi i završava rad člana', async ({ page }) => {
  await page.addInitScript(() => { if (window.MediaQueryList) Object.defineProperty(MediaQueryList.prototype, 'addEventListener', { value: undefined }); });
  const greske = pratiGreske(page);
  await prijavi(page, 'stanica@test.hr');
  expect(await page.evaluate(() => typeof STANICA_UPOZORI)).toBe('number');
  expect(greske).toEqual([]);
});
