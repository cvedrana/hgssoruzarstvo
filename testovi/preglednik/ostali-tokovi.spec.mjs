import { test, expect } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { prijavi, otvori, pratiGreske, poruka } from './pomoc.mjs';

// Korak 74: tokovi koji dosad nisu imali test u pregledniku. Svaki test počisti za sobom (afterEach), jer testovi dijele bazu.
const sql = (n) => execFileSync('psql', ['-X', '-q', '-t', '-A', '-v', 'ON_ERROR_STOP=1', '-d', process.env.TEST_BAZA, '-c', n], { encoding: 'utf8' }).trim();
const novi = (browser) => browser.newContext({ baseURL: test.info().project.use.baseURL, serviceWorkers: 'block', locale: 'hr-HR', timezoneId: 'Europe/Zagreb' });
const ZAD = 'aaaaaaaa-7474-4000-8000-000000000074';
test.afterEach(() => sql(`delete from public.dogadaji where oprema_id like 'ZB-RAS-74%';
  delete from public.nabava_plan where naziv like 'Test 74%';
  delete from public.oprema where id like 'ZB-RAS-74%';
  delete from public.potrosno where naziv like 'Test 74%';
  delete from public.rokovi where naziv like 'Test 74%';
  delete from public.zaduzenja where zaduznica = '${ZAD}';
  delete from public.dnevnik where redak like 'ZB-RAS-74%' or redak like 'ZB-POT-%' or redak like 'ZB-ROK-%' or novo->>'naziv' like 'Test 74%';
  update public.mjesta set oblik = '[]'::jsonb where id = 'R-UZE';
  update public.postavke set vrijednost = '{"katovi":[]}'::jsonb where kljuc = 'tlocrt'`));

test('nabava: oružar šalje zahtjev, admin odbija, oružar ispravlja, admin odobrava, stiglo se upisuje u inventar', async ({ page, browser }) => {
  const greske = pratiGreske(page);
  await prijavi(page, 'oruzar@test.hr');
  await otvori(page, 'Nabava');
  await page.locator('#view').getByRole('button', { name: 'Novi zahtjev' }).click();
  await page.locator('#pl_n').fill('Test 74 čeona lampa');
  await page.locator('#pl_kat').selectOption('RAS');
  await page.locator('#pl_kol').fill('2');
  await page.locator('#pl_url').fill('trgovina.hr/lampa');
  await page.locator('#sheet').getByRole('button', { name: 'Pošalji adminu' }).click();
  await expect(page.locator('#pl_url_gr')).toHaveText('Poveznica mora počinjati s https://');
  await page.locator('#pl_url').fill('');
  await page.locator('#sheet').getByRole('button', { name: 'Pošalji adminu' }).click();
  await expect(poruka(page)).toContainText('Zahtjev je poslan adminu.');

  // admin odbija s porukom
  const ctx = await novi(browser), a = await ctx.newPage();
  await prijavi(a, 'procelnik@test.hr');
  await otvori(a, 'Nabava');
  const red = (p) => p.locator('#view .red').filter({ hasText: 'Test 74 čeona lampa' });
  await red(a).getByRole('button', { name: 'Odluči' }).click();
  await expect(a.locator('#sheet')).toContainText('Cijena nije upisana');
  await a.locator('#nb_odg').fill('Treba cijena');
  await a.locator('#sheet').getByRole('button', { name: 'Odbij' }).click();
  await expect(poruka(a)).toContainText('Zahtjev je odbijen.');

  // oružar ispravlja i šalje ponovno
  await page.reload();
  await otvori(page, 'Nabava');
  await expect(red(page)).toContainText('Admin: Treba cijena');
  await red(page).getByRole('button', { name: 'Radnje' }).click();
  await page.locator('#sheet').getByRole('button', { name: 'Ispravi i pošalji ponovno' }).click();
  await page.locator('#pl_cij').fill('45.5');
  await page.locator('#sheet').getByRole('button', { name: 'Pošalji adminu' }).click();
  await expect(poruka(page)).toContainText('Zahtjev je poslan adminu.');
  expect(sql(`select status || ' ' || cijena::float from public.nabava_plan where naziv = 'Test 74 čeona lampa'`)).toBe('CEKA 45.5');

  // admin odobrava: gumb ponavlja količinu i iznos
  await a.reload();
  await otvori(a, 'Nabava');
  await red(a).getByRole('button', { name: 'Odluči' }).click();
  await a.locator('#sheet').getByRole('button', { name: /^Odobri · 2 komada · 91/ }).click();
  await expect(poruka(a)).toContainText('Zahtjev je odobren.');
  await ctx.close();

  // oružar: naručeno, pa stiglo, upis u inventar s podacima iz zahtjeva
  await page.reload();
  await otvori(page, 'Nabava');
  await red(page).getByRole('button', { name: 'Radnje' }).click();
  await page.locator('#sheet').getByRole('button', { name: 'Naručeno' }).click();
  await expect(poruka(page)).toContainText('Označeno kao naručeno.');
  await red(page).getByRole('button', { name: 'Radnje' }).click();
  await page.locator('#sheet').getByRole('button', { name: 'Stiglo, upiši u inventar' }).click();
  await expect(page.locator('#f_naziv')).toHaveValue('Test 74 čeona lampa');
  await expect(page.locator('#f_n')).toHaveValue('2');
  await expect(page.locator('#f_vrij')).toHaveValue('45.5');
  await page.locator('#f_id').fill('ZB-RAS-741');
  await page.getByRole('button', { name: 'Spremi', exact: true }).click();
  await expect(poruka(page)).toContainText('ZB-RAS-741');
  expect(sql(`select count(*) from public.oprema where id in ('ZB-RAS-741', 'ZB-RAS-742') and naziv = 'Test 74 čeona lampa'`)).toBe('2');
  expect(sql(`select status from public.nabava_plan where naziv = 'Test 74 čeona lampa'`)).toBe('STIGLO');
  expect(greske).toEqual([]);
});

test('potrošno: dodaj, jedan manje do liste za nabavu, uredi i obriši', async ({ page }) => {
  const greske = pratiGreske(page);
  await prijavi(page, 'oruzar@test.hr');
  await otvori(page, 'Nabava');
  await page.locator('#view').getByRole('button', { name: 'Dodaj stavku' }).click();
  const id = await page.locator('#t_id').inputValue();
  expect(id).toMatch(/^ZB-POT-\d{3}$/);
  await page.locator('#t_naziv').fill('Test 74 baterije AA');
  await page.locator('#t_kol').fill('3');
  await page.locator('#t_min').fill('2');
  await page.locator('#sheet').getByRole('button', { name: 'Spremi' }).click();
  await expect(poruka(page)).toContainText(id + ' je dodan.');
  const red = page.locator('#view tr').filter({ hasText: 'Test 74 baterije AA' });
  await expect(red.locator('.pill')).toHaveText('Dovoljno');
  await red.getByRole('button', { name: 'Jedan manje' }).click();
  await expect(red.locator('.pill')).toHaveText('Na minimumu');
  await expect.poll(() => sql(`select kol from public.potrosno where id = '${id}'`)).toBe('2');
  await red.getByRole('button', { name: 'Jedan manje' }).click();
  await expect(red.locator('.pill')).toHaveText('Naručiti');
  await expect(page.locator('#view .note.w')).toContainText('Test 74 baterije AA');
  await expect.poll(() => sql(`select kol from public.potrosno where id = '${id}'`)).toBe('1');
  await red.getByRole('button', { name: 'Uredi' }).click();
  await page.locator('#t_naziv').fill('Test 74 baterije AAA');
  await page.locator('#sheet').getByRole('button', { name: 'Spremi' }).click();
  await expect(poruka(page)).toContainText('Spremljeno.');
  await page.locator('#view tr').filter({ hasText: 'Test 74 baterije AAA' }).getByRole('button', { name: 'Uredi' }).click();
  await page.locator('#sheet').getByRole('button', { name: 'Obriši' }).click();
  await expect(page.locator('#sheet')).toContainText('trajno se briše');
  await page.locator('#sheet').getByRole('button', { name: 'Obriši' }).click();
  await expect(poruka(page)).toContainText(id + ' je obrisan.');
  expect(sql(`select count(*) from public.potrosno where id = '${id}'`)).toBe('0');
  expect(greske).toEqual([]);
});

test('rokovi: istekao rok se ističe, uređuje i briše', async ({ page }) => {
  const greske = pratiGreske(page);
  await prijavi(page, 'oruzar@test.hr');
  await otvori(page, 'Nabava');
  await page.locator('#view').getByRole('button', { name: 'Dodaj rok' }).click();
  const id = await page.locator('#t_id').inputValue();
  await page.locator('#t_naziv').fill('Test 74 elektrode AED');
  await page.locator('#sheet').getByRole('button', { name: 'Spremi' }).click();
  await expect(page.locator('#t_rok_gr')).toHaveText('Upiši rok.');
  const prije = new Date(Date.now() - 3 * 864e5).toISOString().slice(0, 10);
  await page.locator('#t_rok').fill(prije);
  await page.locator('#sheet').getByRole('button', { name: 'Spremi' }).click();
  await expect(poruka(page)).toContainText(id + ' je dodan.');
  const red = page.locator('#view tr').filter({ hasText: 'Test 74 elektrode AED' });
  await expect(red.locator('.pill')).toHaveText(/^Isteklo prije \d d$/);
  await expect(page.locator('#view .note.d')).toContainText('Test 74 elektrode AED');
  await red.getByRole('button', { name: 'Uredi' }).click();
  const kasnije = new Date(Date.now() + 400 * 864e5).toISOString().slice(0, 10);
  await page.locator('#t_rok').fill(kasnije);
  await page.locator('#sheet').getByRole('button', { name: 'Spremi' }).click();
  await expect(poruka(page)).toContainText('Spremljeno.');
  await expect(red.locator('.pill')).toHaveText('U roku');
  await red.getByRole('button', { name: 'Uredi' }).click();
  await page.locator('#sheet').getByRole('button', { name: 'Obriši' }).click();
  await page.locator('#sheet').getByRole('button', { name: 'Obriši' }).click();
  await expect(poruka(page)).toContainText(id + ' je obrisan.');
  expect(sql(`select count(*) from public.rokovi where id = '${id}'`)).toBe('0');
  expect(greske).toEqual([]);
});

test('odbijanje zadužnice: oružar odbija s obrazloženjem, član ga vidi', async ({ page, browser }) => {
  sql(`insert into public.zaduzenja (oprema_id, clan_id, clan_ime, status, rok, svrha, zaduznica)
       select 'ZB-RAS-002', id, ime, 'ZAHTJEV', public.danas() + 3, 'Test 74 vježba', '${ZAD}' from public.clanovi where email = 'clan2@test.hr'`);
  const greske = pratiGreske(page);
  await prijavi(page, 'oruzar@test.hr');
  const kartica = page.locator('#view article').filter({ hasText: 'Marko Član traži 1 komad' }).filter({ hasText: 'Test 74 vježba' });
  await kartica.getByRole('button', { name: 'Odbij', exact: true }).click();
  await expect(page.locator('#sheet')).toContainText('Marko Član će vidjeti da je zadužnica odbijena');
  await page.locator('#l_raz').fill('Treba nam za vježbu u subotu');
  await page.locator('#sheet').getByRole('button', { name: 'Odbij zadužnicu' }).click();
  await expect(poruka(page)).toContainText('Zadužnica je odbijena.');
  expect(sql(`select status || ' · ' || razlog from public.zaduzenja where zaduznica = '${ZAD}'`)).toBe('ODBIJENO · Treba nam za vježbu u subotu');
  expect(greske).toEqual([]);

  const ctx = await novi(browser), c = await ctx.newPage();
  await prijavi(c, 'clan2@test.hr');
  await expect(c.locator('#view')).toContainText('Treba nam za vježbu u subotu');
  await ctx.close();
});

test('rashod s kartice komada: potvrda, pa komad više nije dostupan', async ({ page }) => {
  sql(`insert into public.oprema (id, kat, naziv, zona) values ('ZB-RAS-749', 'RAS', 'Test 74 stara lampa', 'Z3')`);
  const greske = pratiGreske(page);
  await prijavi(page, 'oruzar@test.hr');
  // u karantenu pravim putem: prijava oštećenja
  await page.evaluate(() => openItem('ZB-RAS-749'));
  await page.locator('#sheet').getByRole('button', { name: 'Prijavi oštećenje' }).click();
  await page.locator('#g_vrsta').selectOption('Udar');
  await page.locator('#g_opis').fill('Pukao kućište');
  await page.locator('#sheet').getByRole('button', { name: 'Prijavi i stavi u karantenu' }).click();
  await expect.poll(() => sql(`select status from public.oprema where id = 'ZB-RAS-749'`)).toBe('KARANTENA');
  await expect(poruka(page)).toBeVisible();   // radnja je gotova (i list zatvoren)
  await expect.poll(() => page.evaluate(() => byId('ZB-RAS-749').status)).toBe('KARANTENA');
  await page.evaluate(() => openItem('ZB-RAS-749'));
  // u karanteni oružar komad popravlja ili rashoduje
  await page.locator('#sheet').getByRole('button', { name: 'Rashoduj' }).first().click();
  await expect(page.locator('#sheet')).toContainText('trajno se povlači iz uporabe');
  await page.locator('#sheet .btn.dgr', { hasText: 'Rashoduj' }).last().click();
  await expect.poll(() => sql(`select status from public.oprema where id = 'ZB-RAS-749'`)).toBe('RASHODOVANO');
  await expect.poll(() => page.evaluate(() => byId('ZB-RAS-749').status)).toBe('RASHODOVANO');
  await page.evaluate(() => openItem('ZB-RAS-749'));
  await expect(page.locator('#sheet')).toContainText('Rashodovano');
  await expect(page.locator('#sheet').getByRole('button', { name: /Dodaj u zadužnicu/ })).toHaveCount(0);
  expect(greske).toEqual([]);
});

test('prijava bez lozinke: kod iz poruke prijavljuje, krivi kod javlja grešku', async ({ page }) => {
  const greske = pratiGreske(page);
  await page.goto('/');
  await page.locator('#p_email').fill('Clan2@Test.hr');
  const otp = page.waitForRequest((r) => r.url().includes('/auth/v1/otp'));
  await page.getByRole('link', { name: 'Prijava bez lozinke, poveznicom na e-poštu' }).click();
  const zahtjev = await otp;
  expect(zahtjev.postDataJSON()).toEqual({ email: 'clan2@test.hr', create_user: false });   // ne otvara novi račun
  expect(new URL(zahtjev.url()).searchParams.get('redirect_to')).toMatch(/^http/);
  await expect(page.locator('.prijava-ok')).toContainText('Poruka je poslana na clan2@test.hr');
  await page.locator('#p_kod').fill('000000');
  await page.locator('#p_gumb').click();
  await expect(page.locator('.prijava-err')).toHaveText('Kod ili poveznica više ne vrijedi. Zatraži novu.');
  await page.locator('#p_kod').fill('123 456');
  await page.locator('#p_gumb').click();
  await expect(page.locator('#app')).toBeVisible();
  await expect(page.locator('#view h2').first()).toHaveText('Bok, Marko');   // prijavljen je baš taj član
  // isti kod ne vrijedi drugi put
  const opet = await page.evaluate(() => authPoziv('verify', { type: 'email', email: 'clan2@test.hr', token: '123456' }).then(() => 'prošlo', (e) => e.message));
  expect(opet).toBe('Kod ili poveznica više ne vrijedi. Zatraži novu.');
  expect(greske).toEqual([]);
});

test('karta: dodir na mjesto pokazuje što ondje živi, a red otvara komad', async ({ page }) => {
  // testni podaci nemaju tlocrt (pravi tlocrt stanice nije u javnom repozitoriju): mali izmišljeni, s jednim mjestom
  sql(`update public.postavke set vrijednost = '{"vb":[0,0,400,300],"podovi":[[10,10,380,280]],"zidovi":[[10,10,390,10],[390,10,390,290]]}'::jsonb where kljuc = 'tlocrt';
       update public.mjesta set oblik = '[[40,40,160,90]]'::jsonb where id = 'R-UZE'`);
  const greske = pratiGreske(page);
  await prijavi(page, 'oruzar@test.hr');
  await otvori(page, 'Oprema');
  await page.locator('#view .seg').getByRole('button', { name: 'Karta' }).click();
  await page.locator('.karta').getByRole('button', { name: 'Zid s užadi', exact: true }).click();
  await expect(page.locator('#mjp h3')).toHaveText('Zid s užadi');
  const red = page.locator('#mjp .lista .red').first();
  await expect(red).toBeVisible();
  await red.click();
  await expect(page.locator('#sheet')).toBeVisible();
  expect(greske).toEqual([]);
});
