import { ctx, login, shot, zatvori, sheet, vise, istakni, cisto, tab, SLIKE, bezKamere, OUT } from './lib.mjs';
const { c, p } = await ctx();
await bezKamere(p);
await login(p, 'oruzar@test.hr');
const S = sheet(p);
const posao = (t) => p.locator('article.posao', { hasText: t }).first();
await shot(p, 'o-pocetna');
await shot(p, 'o-pocetna-cijela', { visina: 3000 });
// zadužnica: odbij (samo pogled), pa odobri bez jednog komada
await posao('traži').getByRole('button', { name: 'Odbij' }).click(); await p.waitForTimeout(300);
await p.fill('#l_raz', 'treba nam za vježbu u subotu');
await shot(p, 'o-odbij');
await p.evaluate(() => closeSheet());
await posao('traži').getByRole('button', { name: 'Odobri' }).click(); await p.waitForTimeout(300);
const cb = S.locator('label.cb', { hasText: 'Duo S' }).locator('input');
await cb.uncheck();
await shot(p, 'o-odobri', { visina: 1100 });
await S.getByRole('button', { name: 'Odobri i izdaj' }).click(); await p.waitForTimeout(1500);
// povrat koji kasni: jedan komad nije u redu
await posao('kasni').getByRole('button', { name: 'Zaprimi povrat' }).click(); await p.waitForTimeout(400);
const st = S.locator('.pov-st', { hasText: 'Beal' });
await st.getByRole('button', { name: 'Nije u redu' }).click();
await st.locator('.r_opis').fill('plašt oštećen na 12 m, vidi se jezgra');
await shot(p, 'o-povrat', { visina: 1100 });
await S.getByRole('button', { name: 'Zaprimi označeno' }).click(); await p.waitForTimeout(1500);
await shot(p, 'o-povrat-gotovo', { ostaviPoruke: true });
// javljeni povrat (s fotografijom)
await p.evaluate(() => window.scrollTo(0, 0));
const jav = posao('javlja povrat');
await jav.scrollIntoViewIfNeeded();
await jav.screenshot({ path: OUT + 'o-javljen-povrat.png' });
await p.locator('article.posao', { hasText: 'Ana Članica javlja povrat' }).getByRole('button', { name: 'Zaprimi povrat' }).click(); await p.waitForTimeout(400);
await shot(p, 'o-povrat-javljen');
await S.getByRole('button', { name: 'Zaprimi označeno' }).click(); await p.waitForTimeout(1500);
await p.locator('article.posao', { hasText: 'Marko Član javlja povrat' }).getByRole('button', { name: 'Zaprimi povrat' }).click(); await p.waitForTimeout(400);
await S.getByRole('button', { name: 'Zaprimi označeno' }).click(); await p.waitForTimeout(1500);
// karton člana
await p.evaluate(() => clanKarton('10000000-0000-4000-8000-000000000003')); await p.waitForTimeout(500);
await shot(p, 'o-karton');
await p.evaluate(() => closeSheet());
// izdavanje izravno: trajno
await tab(p, 'Oprema'); await p.locator('.seg button', { hasText: 'Popis' }).click(); await p.waitForTimeout(300);
await p.fill('.search', 'motorola'); await p.waitForTimeout(600);
await p.locator('.red.gr:has(.plus)', { hasText: 'Motorola' }).first().locator('.plus').click(); await p.waitForTimeout(300);
await p.click('#kos button'); await p.waitForTimeout(400);
await p.selectOption('#k_clan', { label: 'Marko Član' });
await shot(p, 'o-izdaj', { visina: 1000 });
await p.selectOption('#k_vrsta', 'trajno'); await p.dispatchEvent('#k_vrsta', 'change');
await p.fill('#k_svrha', 'osobna radio stanica');
await shot(p, 'o-izdaj-trajno', { visina: 1000 });
await p.click('#k_izdaj'); await p.waitForTimeout(1500);
await p.fill('.search', ''); await p.waitForTimeout(400);
// Pregledi
await p.evaluate(() => go('pregledi')); await p.waitForTimeout(500);
await shot(p, 'o-pregledi');
await shot(p, 'o-pregledi-cijela', { visina: 2600 });
await p.locator('.kpi', { hasText: 'Sigurnosna oprema' }).click(); await p.waitForTimeout(300);
const oz = p.locator('#preg_popis input[type=checkbox]:not([disabled])');
await oz.nth(0).check(); await p.waitForTimeout(300); await p.locator('#preg_popis input[type=checkbox]:not([disabled])').nth(1).check(); await p.waitForTimeout(300);
await shot(p, 'o-pregledi-oznaceno');
await p.click('#preg_upisi'); await p.waitForTimeout(300);
await p.selectOption('#sp_nalaz', 'ISPRAVNO'); await p.dispatchEvent('#sp_nalaz', 'change');
await shot(p, 'o-skupni');
await p.evaluate(() => { closeSheet(); pregOdznaci(); });
// pojedinačni pregled
await p.evaluate(() => openItem('ZB-UZE-002')); await p.waitForTimeout(700);
await shot(p, 'o-kartica-istekao');
await S.getByRole('button', { name: 'Upiši pregled' }).first().click(); await p.waitForTimeout(300);
await p.selectOption('#c_nalaz', 'ISPRAVNO');
await p.fill('#c_nap', 'plašt i jezgra bez oštećenja');
await shot(p, 'o-pregled', { visina: 1000 });
await S.getByRole('button', { name: 'Spremi pregled' }).click(); await p.waitForTimeout(1500);
// skupina: pregled za sve
await tab(p, 'Oprema'); await p.locator('.seg button', { hasText: 'Popis' }).click(); await p.waitForTimeout(300);
await p.fill('.search', "am'd"); await p.waitForTimeout(600);
await p.locator('.red.gr', { hasText: '× ' }).first().click(); await p.waitForTimeout(400);
await shot(p, 'o-grupa');
await S.getByRole('button', { name: 'Upiši pregled za sve' }).click(); await p.waitForTimeout(300);
await shot(p, 'o-grupa-pregled');
await p.evaluate(() => closeSheet());
await p.fill('.search', ''); await p.waitForTimeout(400);
// karantena: sigurnosna oprema
await p.evaluate(() => openItem('ZB-OSI-002')); await p.waitForTimeout(700);
await shot(p, 'o-karantena-psa', { visina: 1100 });
await S.getByRole('button', { name: 'Odbaci prijavu' }).click(); await p.waitForTimeout(300);
await p.fill('#op_razlog', 'spuštalica nije bila na toj vježbi');
await shot(p, 'o-odbaci');
await p.evaluate(() => openItem('ZB-OSI-002')); await p.waitForTimeout(600);
await S.getByRole('button', { name: 'Rashoduj' }).click(); await p.waitForTimeout(300);
await shot(p, 'o-rashod');
await p.evaluate(() => closeSheet());
// karantena: obična oprema
await p.evaluate(() => openItem('ZB-ZIM-001')); await p.waitForTimeout(700);
await shot(p, 'o-karantena');
await S.getByRole('button', { name: 'Vrati u uporabu' }).first().click(); await p.waitForTimeout(300);
await shot(p, 'o-vrati-uporaba');
await p.evaluate(() => closeSheet());
// servis
await p.evaluate(() => openItem('ZB-PPO-001')); await p.waitForTimeout(700);
await shot(p, 'o-kartica-servis', { visina: 1200 });
await S.getByRole('button', { name: 'Upiši servis' }).first().click(); await p.waitForTimeout(300);
await p.fill('#s_nap', 'zamijenjena baterija, samotest u redu');
await shot(p, 'o-servis');
await p.evaluate(() => closeSheet());
// fotografija proizvoda
await p.evaluate(() => openItem('ZB-RAS-003')); await p.waitForTimeout(700);
await S.locator('input[type=file]').setInputFiles(SLIKE + 'proizvod.jpg'); await p.waitForTimeout(2500);
await p.evaluate(() => openItem('ZB-RAS-003')); await p.waitForTimeout(1500);
await shot(p, 'o-foto-proizvoda');
await p.locator('#sheet .sheet-b').evaluate(e => e.scrollTop = e.scrollHeight); await p.waitForTimeout(300);
await shot(p, 'o-kartica-gumbi');
await p.evaluate(() => closeSheet());
// komplet
await p.evaluate(() => openItem('ZB-KPL-001')); await p.waitForTimeout(700);
await shot(p, 'o-komplet', { visina: 1100 });
await S.getByRole('button', { name: 'Provjeri komplet' }).first().click(); await p.waitForTimeout(400);
await shot(p, 'o-komplet-provjera');
await p.evaluate(() => closeSheet());
await c.close();
await zatvori();
