import { test, expect } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { prijavi, pratiGreske } from './pomoc.mjs';

// Posebni znakovi (korak 35 plana): tekst koji upišu članovi ili oružar (nazivi, napomene, opisi, imena, svrha) u svakom
// se prikazu i za svaku ulogu prikazuje kao tekst, nikad kao HTML ili kod.
const sql = (naredba) => execFileSync('psql', ['-X', '-q', '-t', '-A', '-v', 'ON_ERROR_STOP=1', '-d', process.env.TEST_BAZA, '-c', naredba], { encoding: 'utf8' }).trim();
test.use({ serviceWorkers: 'block' });
test.describe.configure({ mode: 'serial' });
const Z = `Ž"'<b>x</b><img src=x onerror="window.__xss=1">&amp;`;
const L = (s) => "'" + s.replace(/'/g, "''") + "'";   // SQL literal
const CLAN = '10000000-0000-4000-8000-0000000000ee';

test.beforeAll(() => {
  sql(`select set_config('oruzarna.rpc', '1', false);
    insert into public.oprema (id, kat, naziv, proizvodac, model, zona, mjesto_id, mjesto, napomena, psa, vijek, vrijednost)
      values ('ZB-ZNK-001', 'RAS', ${L(Z)}, ${L(Z)}, ${L(Z)}, 'Z6', 'R-RAS', ${L(Z)}, ${L(Z)}, false, 0, 0);
    insert into public.clanovi (id, email, ime, uloga, aktivan) values ('${CLAN}', 'znakovi@test.hr', ${L(Z)}, 'clan', true);
    insert into public.zaduzenja (oprema_id, clan_id, clan_ime, status, rok, od, svrha, odlucio)
      values ('ZB-ZNK-001', '${CLAN}', ${L(Z)}, 'AKTIVNO', current_date + 7, current_date, ${L(Z)}, 'Ivo Oružar');
    update public.oprema set status = 'ZADUŽENO' where id = 'ZB-ZNK-001';
    insert into public.dogadaji (oprema_id, datum, opis, odluka, prijavio) values ('ZB-ZNK-001', current_date, ${L(Z)}, ${L(Z)}, ${L(Z)});
    insert into public.pregledi (oprema_id, datum, pregledao, nalaz, napomena) values ('ZB-ZNK-001', current_date, ${L(Z)}, 'ISPRAVNO S NAPOMENOM', ${L(Z)});
    insert into public.potrosno (id, naziv, kol, min_kol, zona) values ('PO-ZNAKOVI', ${L(Z)}, 1, 5, 'Z8');
    insert into public.rokovi (id, naziv, vrsta, rok, zona) values ('RK-ZNAKOVI', ${L(Z)}, 'lijek', current_date + 10, 'Z0');
    insert into public.nabava_plan (naziv, kolicina, cijena) values (${L(Z)}, 1, 10);
    insert into public.roba_artikli (id, naziv) overriding system value values (900, ${L(Z)});
    insert into public.dezurstva (datum, naziv, sudionici, trosak) values (current_date, ${L(Z)}, ${L(Z)}, 1)`);
});
test.afterAll(() => {
  sql(`select set_config('oruzarna.rpc', '1', false);
    delete from public.dezurstva where naziv = ${L(Z)}; delete from public.roba_artikli where id = 900;
    delete from public.nabava_plan where naziv = ${L(Z)}; delete from public.rokovi where id = 'RK-ZNAKOVI';
    delete from public.potrosno where id = 'PO-ZNAKOVI'; delete from public.pregledi where oprema_id = 'ZB-ZNK-001';
    delete from public.dogadaji where oprema_id = 'ZB-ZNK-001'; delete from public.zaduzenja where oprema_id = 'ZB-ZNK-001';
    delete from public.oprema where id = 'ZB-ZNK-001'; delete from public.clanovi where id = '${CLAN}'`);
});

for (const email of ['clan@test.hr', 'oruzar@test.hr', 'procelnik@test.hr']) {
  test(`posebni znakovi su samo tekst na svakoj kartici (${email})`, async ({ page }) => {
    const greske = pratiGreske(page);
    await page.addInitScript(() => { window.alert = () => { window.__xss = 1; }; });
    await prijavi(page, email);
    const kartice = await page.evaluate(() => TABS.map((t) => t[0]));
    expect(kartice.length).toBeGreaterThan(2);
    for (const k of kartice) {
      await page.evaluate((x) => go(x), k);
      await page.waitForTimeout(100);
      expect(await page.locator('img[src="x"], b:text-is("x")').count(), 'kartica ' + k).toBe(0);
    }
    await page.evaluate(() => openItem('ZB-ZNK-001'));
    await expect(page.locator('#sheet')).toContainText('<b>x</b><img src=x');   // vidi se kao tekst
    await expect(page.locator('#pov_ZB-ZNK-001')).toContainText('onerror=');   // i u povijesti komada
    expect(await page.locator('img[src="x"], b:text-is("x")').count()).toBe(0);
    // i prikazi do kojih se dolazi dodirom (pregled PR-a #71): dnevnik, karton člana, povrat i izvještaj
    if (email !== 'clan@test.hr') {
      const prikazi = [
        ['dnevnik', async () => { await page.evaluate(() => { closeSheet(); go('clanovi'); });
          await page.locator('#view').getByRole('button', { name: 'Prikaži dnevnik' }).click(); await expect(page.locator('#dn table')).toBeVisible(); }],
        ['karton člana', async () => { await page.evaluate((id) => clanKarton(id), CLAN); await expect(page.locator('#sheet')).toContainText('onerror='); }],
        ['povrat', async () => { await page.evaluate(() => povratForm(aktivna().find((l) => l.opr === 'ZB-ZNK-001').id));
          await expect(page.locator('#sheet')).toContainText('onerror='); }],
        ['izvještaj', async () => { await page.evaluate(() => { closeSheet(); go('izvjestaji'); napraviIzvjestaj(); }); await page.waitForTimeout(300); }],
      ];
      for (const [ime, otvori] of prikazi) {
        await otvori();
        await page.waitForTimeout(150);
        expect(await page.locator('img[src="x"], b:text-is("x")').count(), ime).toBe(0);
      }
    }
    expect(await page.evaluate(() => window.__xss)).toBeUndefined();
    expect(greske).toEqual([]);
  });
}
