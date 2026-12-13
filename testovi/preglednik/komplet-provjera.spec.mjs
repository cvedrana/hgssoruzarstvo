import { test, expect } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { prijavi, pratiGreske, poruka } from './pomoc.mjs';

// Korak 41: „Komplet je potpun“ je provjera kompleta, a ne pregled. Torbi koja je i sama sigurnosna oprema ne
// produljuje godišnji pregled, a na kartici se vidi kao provjera kompleta.
const sql = (n) => execFileSync('psql', ['-X', '-q', '-t', '-A', '-v', 'ON_ERROR_STOP=1', '-d', process.env.TEST_BAZA, '-c', n], { encoding: 'utf8' }).trim();

test('potvrda kompleta na torbi koja je sigurnosna oprema ne produljuje pregled', async ({ page }) => {
  const greske = pratiGreske(page);
  sql(`update public.oprema set psa = true, dat_proiz = date '2023-01-01', vijek = 10 where id = 'ZB-KPL-001';
    insert into public.pregledi (oprema_id, datum, pregledao, nalaz, napomena) values ('ZB-KPL-001', public.danas() - 430, 'Ivo Oružar', 'ISPRAVNO', 'Stari pregled torbe')`);
  try {
    await prijavi(page, 'oruzar@test.hr');
    await page.evaluate(() => openItem('ZB-KPL-001'));
    const sheet = page.locator('#sheet');
    await sheet.getByRole('button', { name: 'Provjeri komplet' }).click();
    for (const c of await sheet.locator('.kpl-r input').all()) await c.check();   // korak 59: komad po komad
    await sheet.getByRole('button', { name: 'Spremi provjeru' }).click();
    await expect(poruka(page)).toContainText('komplet je provjeren i potpun');
    expect(sql(`select nalaz from public.pregledi where oprema_id = 'ZB-KPL-001' order by id desc limit 1`)).toBe('KOMPLET POTPUN');
    expect(sql(`select psa_razlog is not null from public.oprema_stanje where id = 'ZB-KPL-001'`)).toBe('t');
    await page.evaluate(() => openItem('ZB-KPL-001'));
    await expect(sheet).toContainText('Provjera kompleta: potpun');
    await expect(sheet).toContainText('Zadnja provjera kompleta: ' + await page.evaluate(() => fmt(iso(0))));
    await expect(sheet.getByRole('button', { name: 'Dodaj u zadužnicu' })).toHaveCount(0);
    expect(greske).toEqual([]);
  } finally {
    sql(`update public.oprema set psa = false, dat_proiz = null, vijek = 0 where id = 'ZB-KPL-001';
      delete from public.pregledi where oprema_id = 'ZB-KPL-001'`);
  }
});

// Korak 59: provjera po komadu. Ništa nije unaprijed označeno; što ostane neoznačeno, zapisuje se da fali.
// Skenirani komad označava se na popisu, a komad iz drugog kompleta se ne prima.
test('provjera kompleta: skeniran komad je označen, neoznačen fali i vidi se u povijesti', async ({ page }) => {
  const greske = pratiGreske(page);
  sql(`update public.oprema set komplet = 'ZB-KPL-001' where id = 'ZB-RAS-002'`);   // drugi komad u kompletu
  try {
    await prijavi(page, 'oruzar@test.hr');
    await page.evaluate(() => openItem('ZB-KPL-001'));
    const sheet = page.locator('#sheet');
    await sheet.getByRole('button', { name: 'Provjeri komplet' }).click();
    const kvacice = sheet.locator('.kpl-r input');
    const n = await kvacice.count();
    expect(n).toBeGreaterThan(1);
    for (let k = 0; k < n; k++) await expect(kvacice.nth(k)).not.toBeChecked();
    const dj = await page.evaluate(() => DJECA['ZB-KPL-001'].map((x) => x.id).sort());
    await sheet.getByRole('button', { name: 'Skeniraj sadržaj' }).click();
    await expect(sheet).toContainText('Komplet: skeniraj sadržaj');
    expect(await page.evaluate((k) => nizKod(procitajKod(k)), dj[0])).toBe(true);
    expect(await page.evaluate(() => nizKod(procitajKod('ZB-UZE-001')))).toBe(false);   // nije u ovom kompletu
    await sheet.getByRole('button', { name: 'Gotovo' }).click();
    await expect(sheet.locator(`.kpl-r input[value="${dj[0]}"]`)).toBeChecked();
    await sheet.getByRole('button', { name: 'Spremi provjeru' }).click();
    await expect(page.locator('.toast', { hasText: 'zapisano da fali' })).toBeVisible();   // poruka o kameri zna stići kasnije
    expect(sql(`select nalaz || ':' || array_to_string(nedostaje, ',') from public.pregledi where oprema_id = 'ZB-KPL-001' order by id desc limit 1`))
      .toBe('KOMPLET NEPOTPUN:' + dj.slice(1).join(','));
    expect(sql(`select array_to_string(nedostaje_u_kompletu, ',') from public.oprema_stanje where id = 'ZB-KPL-001'`)).toBe(dj.slice(1).join(','));
    await page.evaluate(() => openItem('ZB-KPL-001'));
    await expect(sheet).toContainText('Provjera kompleta: nepotpun');
    await expect(sheet).toContainText('Fali: ');
    expect(greske).toEqual([]);
  } finally {
    sql(`update public.oprema set komplet = null where id = 'ZB-RAS-002'; delete from public.pregledi where oprema_id = 'ZB-KPL-001'`);
  }
});

test('komplet u Zoni 0 kojem nešto fali: Zona 0 nije spremna', async ({ page }) => {
  await prijavi(page, 'oruzar@test.hr');
  const prob = await page.evaluate(() => {
    const k = byId('ZB-KPL-001'), z0 = ZONE.find((z) => !z.posudiva);
    k.zona = z0.id; S.items.filter((x) => x.komplet === k.id).forEach((x) => { x.zona = z0.id; });
    k.nedostaje = ['ZB-KAR-001'];
    return spremnost().prob.filter((p) => p.id === 'ZB-KPL-001').map((p) => p.t);
  });
  expect(prob).toContain('fali 1 komad');
});

// Pregled PR-a #101: komad dodan u komplet dok je popis otvoren ne zapisuje se kao prisutan; kartica kaže što fali.
test('provjera kompleta: promijenjen sadržaj traži novu provjeru, a kartica pokazuje što fali', async ({ page }) => {
  try {
    await prijavi(page, 'oruzar@test.hr');
    await page.evaluate(() => provjeraKompletaForm('ZB-KPL-001'));
    const sheet = page.locator('#sheet');
    for (const c of await sheet.locator('.kpl-r input').all()) await c.check();
    sql(`update public.oprema set komplet = 'ZB-KPL-001' where id = 'ZB-RAS-002'`);
    await page.evaluate(() => ucitaj());   // osvježeni podaci: u kompletu je novi komad
    await sheet.getByRole('button', { name: 'Spremi provjeru' }).click();
    await expect(page.locator('.toast').last()).toContainText('Sadržaj kompleta se promijenio');
    await expect(sheet.locator('.kpl-r input[value="ZB-RAS-002"]')).not.toBeChecked();
    expect(sql(`select count(*) from public.pregledi where oprema_id = 'ZB-KPL-001'`)).toBe('0');
    await sheet.getByRole('button', { name: 'Spremi provjeru' }).click();   // RAS-002 nije označen: fali
    await expect(poruka(page)).toContainText('zapisano da fali 1 komad');
    await page.evaluate(() => openItem('ZB-KPL-001'));
    await expect(sheet.locator('.note.w')).toContainText('U zadnjoj provjeri falilo je:');
    await expect(sheet.locator('.note.w')).toContainText('(ZB-RAS-002)');
  } finally {
    sql(`update public.oprema set komplet = null where id = 'ZB-RAS-002'; delete from public.pregledi where oprema_id = 'ZB-KPL-001'`);
  }
});
