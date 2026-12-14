import { test, expect } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { prijavi, otvori, pratiGreske, LOZINKA } from './pomoc.mjs';

const sql = (n) => execFileSync('psql', ['-X', '-q', '-t', '-A', '-v', 'ON_ERROR_STOP=1', '-d', process.env.TEST_BAZA, '-c', n], { encoding: 'utf8' }).trim();

// Blagajna (korak 15 plana): početno stanje, uplata, trošak, predujam s obračunom i povratom, storno, popis gotovine
// i izvoz. Vodi je admin ili član kojemu admin da pravo; oružar i član bez prava je ne vide.
const stanje = (page) => page.locator('.kpi').filter({ hasText: 'Stanje gotovine' }).locator('.val');
const list = (page) => page.locator('#sheet');

test('admin vodi blagajnu: uplata, trošak, predujam do zaključenja, storno i popis gotovine', async ({ page }) => {
  const greske = pratiGreske(page);
  await prijavi(page, 'procelnik@test.hr');
  await otvori(page, 'Blagajna');
  await page.locator('#bl_iznos').fill('200,00');
  await page.getByRole('button', { name: 'Upiši početno stanje' }).click();
  await expect(stanje(page)).toHaveText('200,00 €');

  await page.locator('#view').getByRole('button', { name: 'Uplata' }).click();
  await list(page).locator('#bl_iznos').fill('50');
  await expect(list(page).locator('#bl_spremi')).toHaveText('Upiši uplatu · 50,00 €');
  await list(page).locator('#bl_spremi').click();
  await expect(stanje(page)).toHaveText('250,00 €');

  await page.locator('#view').getByRole('button', { name: 'Trošak' }).click();
  await list(page).locator('#bl_iznos').fill('30');
  await list(page).locator('#bl_spremi').click();
  await expect(page.locator('#bl_opis_gr')).toHaveText('Upiši za što je trošak.');   // poruka uz polje
  await list(page).locator('#bl_opis').fill('Gorivo za vozilo');
  await list(page).locator('#bl_spremi').click();
  await expect(stanje(page)).toHaveText('220,00 €');

  await page.locator('#view').getByRole('button', { name: 'Predujam članu' }).click();
  await list(page).locator('#bl_iznos').fill('100');
  await list(page).locator('#bl_clan_f').selectOption({ label: 'Ana Članica' });
  await expect(list(page).locator('#bl_spremi')).toHaveText('Daj predujam · 100,00 € · Ana Članica');
  await list(page).locator('#bl_spremi').click();
  await expect(stanje(page)).toHaveText('120,00 €');
  const predujam = page.locator('.bl-pred').filter({ hasText: 'Ana Članica' });
  await expect(predujam).toContainText('Čeka obračun računa.');

  // obračun: potrošeno 80 od 100, pa član vraća 20; nakon povrata predujam se zaključi sam
  await predujam.getByRole('button', { name: 'Obračun' }).click();
  await list(page).locator('#bl_iznos').fill('80');
  await expect(list(page).locator('#bl_razlika')).toContainText('Član treba vratiti 20,00 €.');
  await list(page).locator('#bl_spremi').click();
  await expect(predujam).toContainText('Član treba vratiti 20,00 €.');
  await predujam.getByRole('button', { name: 'Vraćeno' }).click();
  await expect(list(page).locator('#bl_iznos')).toHaveValue('20,00');
  await expect(list(page).locator('#bl_razlika')).toContainText('Predujam se zaključuje.');
  await list(page).locator('#bl_spremi').click();
  await expect(page.locator('.bl-pred')).toHaveCount(0);
  await expect(stanje(page)).toHaveText('140,00 €');
  await expect(page.locator('#view table.bl-promet')).toContainText('Zaključenje predujma');
  // zbroj na mobitelu: svaka ćelija ima svoj naslov
  await expect(page.locator('#view table.bl-promet tfoot td[data-l="Ulaz"]')).toHaveText('270,00 €');   // 200 početno + 50 uplata + 20 povrat

  // storno uplate: suprotan upis, izvorni ostaje označen
  await page.locator('#view tr').filter({ hasText: 'Uplata' }).getByRole('button', { name: 'Storno' }).click();
  await list(page).getByRole('button', { name: /^Storniraj/ }).click();
  await expect(page.locator('#bl_opis_gr')).toHaveText('Upiši zašto se upis stornira.');
  await list(page).locator('#bl_opis').fill('Upisano dvaput');
  await list(page).getByRole('button', { name: 'Storniraj · 50,00 €' }).click();
  await expect(stanje(page)).toHaveText('90,00 €');
  await expect(page.locator('#view table.bl-promet tbody tr').filter({ hasText: 'stornirano' })).toContainText('Uplata');

  // popis gotovine s razlikom: obrazloženje je obavezno, a korekcija izjednači knjigu s izbrojenim
  await page.locator('#view').getByRole('button', { name: 'Popis gotovine' }).click();
  await list(page).locator('#bl_iznos').fill('95');
  await expect(list(page).locator('#bl_razlika')).toContainText('Razlika +5,00 €');
  await list(page).locator('#bl_spremi').click();
  await expect(page.locator('#bl_opis_gr')).toContainText('Obrazloži razliku');
  await list(page).locator('#bl_opis').fill('Kovanice u drugoj kutiji');
  await list(page).locator('#bl_spremi').click();
  await expect(stanje(page)).toHaveText('95,00 €');
  await expect(page.locator('.kpi').filter({ hasText: 'Zadnji popis gotovine' })).toContainText('razlika +5,00 €');

  const [d] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Izvoz u tablicu' }).click()]);
  expect(d.suggestedFilename()).toMatch(/^blagajna-\d{4}-\d{2}-\d{2}\.xlsx$/);
  expect(greske).toEqual([]);
});

test('oružar i član bez prava ne vide blagajnu; admin daje pravo članu', async ({ page }) => {
  const greske = pratiGreske(page);
  const kao = async (email) => {
    if (await page.locator('#app').isVisible()) await page.evaluate(() => odjavaSad());
    await prijavi(page, email);
  };
  for (const email of ['clan@test.hr', 'oruzar@test.hr']) {
    await kao(email);
    await page.locator('#tabbar').getByRole('button', { name: /^Više/ }).click();
    await expect(list(page).getByRole('button', { name: /^Blagajna/ })).toHaveCount(0);
    await expect(list(page).getByRole('button', { name: /^Dežurstva/ })).toHaveCount(0);
    await list(page).locator('button.x').first().click();
  }
  // oružar u obrascu člana ne vidi pravo na blagajnu
  await otvori(page, 'Članovi');
  await page.locator('#view tr').filter({ hasText: 'Ana Članica' }).getByRole('button', { name: 'Uredi' }).click();
  await expect(list(page).locator('#c_blag')).toHaveCount(0);
  await list(page).locator('button.x').first().click();

  await kao('procelnik@test.hr');
  await otvori(page, 'Članovi');
  await page.locator('#view tr').filter({ hasText: 'Ana Članica' }).getByRole('button', { name: 'Uredi' }).click();
  await list(page).locator('#c_blag').check();
  await list(page).getByRole('button', { name: 'Spremi' }).click();
  await expect(page.locator('#view tr').filter({ hasText: 'Ana Članica' })).toContainText('blagajna');

  await page.evaluate(() => odjavaSad());
  await page.locator('#p_email').fill('clan@test.hr');
  await page.locator('#p_loz').fill(LOZINKA);
  await page.locator('#p_gumb').click();
  await expect(page.locator('#app')).toBeVisible();
  await otvori(page, 'Blagajna');
  await expect(stanje(page)).toBeVisible();
  expect(greske).toEqual([]);
});

// Nalazi pregleda PR-a #42: iznos se ne pogađa, a knjiga koja se nije učitala ne izgleda prazno.
test('iznos u eurima: dvosmisleni upisi se odbijaju, a prazno nije nula', async ({ page }) => {
  await prijavi(page, 'procelnik@test.hr');
  const c = (s, nula) => page.evaluate(([s, n]) => iznosUCentima(s, n), [s, nula]);
  expect(await c('50')).toBe(5000);
  expect(await c('50,5')).toBe(5050);
  expect(await c('12.50')).toBe(1250);
  expect(await c('1.234,56')).toBe(123456);
  expect(await c('1 234,56 €')).toBe(123456);
  expect(await c('12.500')).toBe(1250000);       // skupine po tri: dvanaest tisuća petsto
  for (const los of ['', '0.500', '12,5,3', '0,005', '50 kn', '-5', 'abc', '1eur2', '1,234.56']) expect(await c(los)).toBeNaN();
  // kako ljudi još pišu iznose (nalaz pregleda PR-a #48)
  expect(await c('12,-')).toBe(1200);
  expect(await c('12.-')).toBe(1200);
  expect(await c('12 eura')).toBe(1200);
  expect(await c('€ 12,50')).toBe(1250);
  expect(await c(',50')).toBe(50);
  expect(await c('0', true)).toBe(0);
  expect(await c('', true)).toBeNaN();             // prazno nije početno stanje 0
});

test('blagajna koja se nije učitala javlja grešku, a ne nudi upis početnog stanja (starija baza, učitavanje dio po dio)', async ({ page }) => {
  await page.route(/\/rest\/v1\/rpc\/stanje/, (r) => r.fulfill({ status: 404, contentType: 'application/json',
    body: '{"code":"PGRST202","message":"Could not find the function public.stanje without parameters in the schema cache"}' }));
  await page.route(/\/rest\/v1\/(blagajna|dezurstva)\?/, (r) => r.fulfill({ status: 500, body: '{}' }));
  await prijavi(page, 'procelnik@test.hr');
  await otvori(page, 'Blagajna');
  await expect(page.locator('#view')).toContainText('Blagajna se nije učitala');
  await expect(page.locator('#view')).not.toContainText('Upiši početno stanje');
});

test('kad baza ne vrati blagajnu koju aplikacija očekuje, javlja grešku i ne nudi upis početnog stanja', async ({ page }) => {
  // npr. sesija je u međuvremenu ugašena, pa baza više ne daje blagajnu, a aplikacija još misli da smije
  await page.route(/\/rest\/v1\/rpc\/stanje/, async (r) => {
    const odg = await r.fetch(); const s = await odg.json(); s.bl = null;
    await r.fulfill({ response: odg, json: s });
  });
  await prijavi(page, 'procelnik@test.hr');
  await otvori(page, 'Blagajna');
  await expect(page.locator('#view')).toContainText('Blagajna se nije učitala');
  await expect(page.locator('#view')).not.toContainText('Upiši početno stanje');
});

test('oružar ne postavlja lozinku članu koji vodi blagajnu', async ({ page }) => {
  await prijavi(page, 'oruzar@test.hr');
  await otvori(page, 'Članovi');
  await page.locator('#view tr').filter({ hasText: 'Ana Članica' }).getByRole('button', { name: 'Uredi' }).click();
  await expect(page.locator('#sheet')).toContainText('Lozinku članu koji vodi blagajnu postavlja admin.');
  await expect(page.locator('#sheet #c_loz')).toHaveCount(0);
});

// Korak 61: pregled po mjesecima (stanje se nastavlja iz mjeseca u mjesec i iz godine u godinu, storno poništava
// upis i kad je u drugom mjesecu) i otvoreni predujmovi po članu (kod člana isto kao na vrhu stranice).
test('blagajna: po mjesecima i predujmovi po članu', async ({ page }) => {
  await prijavi(page, 'procelnik@test.hr');
  const mjesec = await page.evaluate(() => TODAY.getMonth());
  test.skip(mjesec === 0, 'u siječnju nema dva mjeseca iste godine');
  await page.evaluate(() => {
    const g = TODAY.getFullYear(), m = String(TODAY.getMonth() + 1).padStart(2, '0'), pm = String(TODAY.getMonth()).padStart(2, '0');
    const ana = (BLAG.clanovi || CL).find((c) => c.ime === 'Ana Članica').id;
    BLAG.stavke = [
      {id: 1, vrsta: 'POCETNO', iznos: 10000, promjena: 10000, datum: (g - 1) + '-12-20'},
      {id: 2, vrsta: 'UPLATA', iznos: 5000, promjena: 5000, datum: g + '-' + pm + '-05'},
      {id: 3, vrsta: 'TROSAK', iznos: 2000, promjena: -2000, datum: g + '-' + pm + '-06', opis: 'Gorivo'},
      {id: 4, vrsta: 'STORNO', iznos: 2000, promjena: 2000, storno_od: 3, datum: g + '-' + m + '-01'},
      {id: 5, vrsta: 'PREDUJAM', iznos: 3000, promjena: -3000, clan_id: ana, datum: g + '-' + m + '-01'},
      {id: 6, vrsta: 'POVRAT', iznos: 1000, promjena: 1000, clan_id: ana, predujam_id: 5, datum: g + '-' + m + '-01'},
      {id: 7, vrsta: 'PREDUJAM', iznos: 1000, promjena: -1000, clan_id: ana, datum: g + '-' + m + '-01'},
      {id: 8, vrsta: 'OBRACUN', iznos: 0, promjena: 0, clan_id: ana, predujam_id: 7, potroseno: 1500, datum: g + '-' + m + '-01'}];
    BLAG.popisi = []; go('blagajna');
  });
  const red = (n) => page.locator('table.bl-mj tbody tr').nth(n).locator('td');
  const n = mjesec + 1, prosli = n - 2, ovaj = n - 1;
  await expect(page.locator('table.bl-mj tbody tr')).toHaveCount(n);
  await expect(red(prosli).nth(1)).toHaveText('100,00 €');   // početak = kraj prošle godine
  await expect(red(prosli).nth(2)).toHaveText('50,00 €');
  await expect(red(prosli).nth(3)).toHaveText('20,00 €');
  await expect(red(prosli).nth(4)).toHaveText('130,00 €');
  await expect(red(ovaj).nth(1)).toHaveText('130,00 €');     // kraj prošlog mjeseca je početak ovoga
  await expect(red(ovaj).nth(2)).toHaveText('30,00 €');      // storno 20 + povrat 10
  await expect(red(ovaj).nth(3)).toHaveText('40,00 €');      // predujmovi 30 + 10
  await expect(red(ovaj).nth(4)).toHaveText('120,00 €');
  await expect(page.locator('table.bl-mj tfoot td').first()).toHaveText(/^Ukupno \d{4}\.$/);
  const pc = page.locator('table.bl-pc tbody tr', { hasText: 'Ana Članica' }).locator('td');
  await expect(pc.nth(1)).toHaveText('2');
  await expect(pc.nth(2)).toHaveText('40,00 €');
  await expect(pc.nth(3)).toHaveText('20,00 €');   // 30 − 10 vraćeno, čeka obračun
  await expect(pc.nth(4)).toHaveText('5,00 €');    // drugi: potrošeno 15 od 10
  await expect(pc.nth(5)).toHaveText('1');
  await expect(page.locator('.kpi', { hasText: 'Otvoreni predujmovi' })).toContainText('kod članova 20,00 €');
  // prošla godina: prva godina knjige počinje mjesecom prvog upisa (prosinac)
  await page.locator('#bl_god').selectOption(String(await page.evaluate(() => TODAY.getFullYear() - 1)));
  await expect(page.locator('table.bl-mj tbody tr')).toHaveCount(1);
  await expect(red(0).nth(0)).toHaveText('Prosinac');
  await expect(red(0).nth(4)).toHaveText('100,00 €');
});

// Korak 61: fotografija računa uz trošak i uz obračun predujma; u prometu je gumb Račun.
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
test('blagajna: trošak i obračun s fotografijom računa', async ({ page }) => {
  const greske = pratiGreske(page);
  try {
    await prijavi(page, 'procelnik@test.hr');
    await otvori(page, 'Blagajna');
    if (await page.locator('#bl_iznos').count()) {   // prazna knjiga: početno stanje
      await page.locator('#bl_iznos').fill('200,00');
      await page.getByRole('button', { name: 'Upiši početno stanje' }).click();
      await expect(stanje(page)).toHaveText('200,00 €');
    }
    await page.locator('#view').getByRole('button', { name: 'Trošak' }).click();
    await list(page).locator('#bl_iznos').fill('12');
    await list(page).locator('#bl_opis').fill('Baterije');
    await list(page).locator('#bl_racun').setInputFiles({ name: 'racun.png', mimeType: 'image/png', buffer: PNG });
    await list(page).locator('#bl_spremi').click();
    await expect(page.locator('.toast', { hasText: 'Trošak je upisan' })).toBeVisible();
    expect(sql(`select racun from public.blagajna where vrsta = 'TROSAK' and opis = 'Baterije'`)).toMatch(/^[0-9a-f-]{36}\.jpg$/);
    await page.locator('table.bl-promet tr', { hasText: 'Baterije' }).getByRole('button', { name: 'Račun' }).click();
    await expect(list(page).locator('img[data-kanta="racuni"]')).toHaveAttribute('src', /object\/public\/racuni\//);
    await page.evaluate(() => closeSheet());

    await page.locator('#view').getByRole('button', { name: 'Predujam članu' }).click();
    await list(page).locator('#bl_iznos').fill('20');
    await list(page).locator('#bl_clan_f').selectOption({ label: 'Ana Članica' });
    await list(page).locator('#bl_spremi').click();
    const pred = page.locator('.bl-pred').filter({ hasText: 'Ana Članica' }).last();
    await pred.getByRole('button', { name: 'Obračun' }).click();
    await list(page).locator('#bl_iznos').fill('20');
    await list(page).locator('#bl_racun').setInputFiles({ name: 'racun2.png', mimeType: 'image/png', buffer: PNG });
    await list(page).locator('#bl_spremi').click();
    await expect(page.locator('.toast', { hasText: 'Obračun je upisan' })).toBeVisible();
    expect(sql(`select count(*) from public.blagajna where vrsta = 'OBRACUN' and racun is not null`)).toBe('1');
    expect(greske).toEqual([]);
  } finally {
    sql(`alter table public.blagajna disable trigger blagajna_zakljucana; delete from public.blagajna_popisi; delete from public.blagajna;
      alter table public.blagajna enable trigger blagajna_zakljucana; delete from storage.objects where bucket_id = 'racuni'`);
  }
});

// Korak 65: odgovor se izgubi (uplata je ipak knjižena), korisnik pritisne Spremi ponovno: uplata je u knjizi jednom.
test('blagajna: ponovno slanje nakon izgubljenog odgovora ne knjiži uplatu dvaput', async ({ page }) => {
  try {
    await prijavi(page, 'procelnik@test.hr');
    await otvori(page, 'Blagajna');
    if (await page.locator('#bl_iznos').count()) {
      await page.locator('#bl_iznos').fill('100,00');
      await page.getByRole('button', { name: 'Upiši početno stanje' }).click();
      await expect(stanje(page)).toHaveText('100,00 €');
    }
    let prvi = true;
    await page.route('**/rest/v1/rpc/blagajna_upis', async (r) => {
      if (prvi) { prvi = false; await r.fetch(); return r.abort('failed'); }   // stiglo u bazu, odgovor izgubljen
      return r.continue();
    });
    await page.locator('#view').getByRole('button', { name: 'Uplata' }).click();
    await list(page).locator('#bl_iznos').fill('7');
    await list(page).locator('#bl_opis').fill('Članarina dvaput poslana');
    await list(page).locator('#bl_spremi').click();
    await expect(page.locator('.toast').last()).toContainText(/veze|spremljeno/i);
    await list(page).locator('#bl_spremi').click();   // isti obrazac još jednom
    await expect(page.locator('.toast', { hasText: 'Uplata je upisana' })).toBeVisible();
    expect(sql(`select count(*) from public.blagajna where opis = 'Članarina dvaput poslana' and storno_od is null`)).toBe('1');
  } finally {
    sql(`alter table public.blagajna disable trigger blagajna_zakljucana; delete from public.blagajna_popisi; delete from public.blagajna;
      alter table public.blagajna enable trigger blagajna_zakljucana`);
  }
});

// Pregled PR-a #110: i s fotografijom računa ponovno slanje knjiži trošak jednom, a račun se ne prenosi drugi put.
test('blagajna: trošak s računom nakon izgubljenog odgovora jednom, s jednom fotografijom', async ({ page }) => {
  try {
    await prijavi(page, 'procelnik@test.hr');
    await otvori(page, 'Blagajna');
    if (await page.locator('#bl_iznos').count()) {
      await page.locator('#bl_iznos').fill('100,00');
      await page.getByRole('button', { name: 'Upiši početno stanje' }).click();
      await expect(stanje(page)).toHaveText('100,00 €');
    }
    let prvi = true;
    await page.route('**/rest/v1/rpc/blagajna_upis', async (r) => {
      if (prvi) { prvi = false; await r.fetch(); return r.abort('failed'); }
      return r.continue();
    });
    await page.locator('#view').getByRole('button', { name: 'Trošak' }).click();
    await list(page).locator('#bl_iznos').fill('4');
    await list(page).locator('#bl_opis').fill('Trošak s računom dvaput poslan');
    await list(page).locator('#bl_racun').setInputFiles({ name: 'racun.png', mimeType: 'image/png', buffer: PNG });
    await list(page).locator('#bl_spremi').click();
    await expect(page.locator('.toast').last()).toContainText(/veze|spremljeno/i);
    await list(page).locator('#bl_spremi').click();
    await expect(page.locator('.toast', { hasText: 'Trošak je upisan' })).toBeVisible();
    expect(sql(`select count(*) from public.blagajna where opis = 'Trošak s računom dvaput poslan'`)).toBe('1');
    expect(sql(`select count(*) from storage.objects where bucket_id = 'racuni'`)).toBe('1');
  } finally {
    sql(`alter table public.blagajna disable trigger blagajna_zakljucana; delete from public.blagajna_popisi; delete from public.blagajna;
      alter table public.blagajna enable trigger blagajna_zakljucana; delete from storage.objects where bucket_id = 'racuni'`);
  }
});
