// Stanje za snimke: zaduženja, kašnjenje, javljeni povrat, odbijeni zahtjev, karantena, nabava. Sve lokalno.
import { ctx, login, sql, zatvori } from './lib.mjs';
const kao = async (email, f, arg) => { const { c, p } = await ctx(); await login(p, email); const r = await p.evaluate(f, arg); await c.close(); return r; };
const d = (n) => { const t = new Date(); t.setDate(t.getDate() + n); return t.toISOString().slice(0, 10); };
const ANA = '10000000-0000-4000-8000-000000000003', MARKO = '10000000-0000-4000-8000-000000000004';
await kao('oruzar@test.hr', async ([ANA, MARKO, r5, r3, r7]) => {
  await rpc('zaduzi_vise', { p_oprema: ['ZB-RAS-001', 'ZB-POJ-002'], p_clan: ANA, p_rok: r5, p_svrha: 'speleo vježba', p_trajno: false });
  await rpc('zaduzi_vise', { p_oprema: ['ZB-KOM-001'], p_clan: ANA, p_rok: null, p_svrha: 'osobna radio stanica', p_trajno: true });
  await rpc('zaduzi_vise', { p_oprema: ['ZB-UZE-003', 'ZB-KAR-003'], p_clan: MARKO, p_rok: r3, p_svrha: 'vježba na stijeni', p_trajno: false });
  await rpc('zaduzi_vise', { p_oprema: ['ZB-VOD-001'], p_clan: MARKO, p_rok: r7, p_svrha: 'vježba na Dravi', p_trajno: false });
  await upisi('nabava_plan', [{ naziv: 'Scurion 1500 Headlamp', proizvodac: 'Scurion', model: '1500', kat: 'RAS', kolicina: 3, cijena: 420, poveznica: 'https://example.com/scurion-1500', napomena: 'za speleo tečaj, stare lampe ne drže punjenje' }]);
  await upisi('nabava_plan', [{ naziv: 'Petzl Rig Descender', proizvodac: 'Petzl', model: 'Rig', kat: 'OSI', kolicina: 2, cijena: 165, poveznica: '', napomena: 'zamjena za istrošene spuštalice' }]);
}, [ANA, MARKO, d(5), d(3), d(7)]);
// kašnjenje: rok je prošao
sql(`update zaduzenja set rok = current_date - 4, od = current_date - 12 where oprema_id in ('ZB-UZE-003','ZB-KAR-003') and status = 'AKTIVNO'`);
sql(`update zaduzenja set od = current_date - 9 where oprema_id in ('ZB-RAS-001','ZB-POJ-002') and status = 'AKTIVNO'`);
// Ana: zahtjev koji oružar odbije; zahtjev za robu
await kao('clan@test.hr', async () => {
  await rpc('zatrazi_vise', { p_oprema: ['ZB-ZIM-002'], p_rok: new Date(Date.now() + 6 * 864e5).toISOString().slice(0, 10), p_svrha: 'zimski tečaj' });
});
// Marko: javlja povrat prsluka i prijavljuje oštećenje spuštalice
await kao('clan2@test.hr', async () => {
  const l = S.loans.find(x => x.opr === 'ZB-VOD-001' && x.status === 'AKTIVNO');
  await rpc('javi_povrat', { p_ids: [l.id], p_napomena: 'prsluk je mokar, suši se na ormaru' });
  await rpc('prijavi_dogadaj', { p_oprema: 'ZB-OSI-002', p_datum: new Date().toISOString().slice(0, 10), p_opis: 'Pad ili jak trzaj: pao s visine oko 3 m na kamen' });
});
await kao('oruzar@test.hr', async () => {
  const z = S.loans.find(x => x.opr === 'ZB-ZIM-002' && x.status === 'ZAHTJEV');
  await rpc('odluci_zaduznicu', { p_zaduznica: z.z, p_odobri: false, p_razlog: 'cepini su rezervirani za tečaj u subotu', p_rok: null, p_izuzmi: [] });
});
await kao('procelnik@test.hr', async () => {
  const p = PLAN.find(x => x.n === 'Petzl Rig Descender');
  await izmijeni('nabava_plan', 'id', p.id, { status: 'ODOBRENO', odgovor: 'u redu, naruči kod istog dobavljača' });
});
console.log(sql(`select oprema_id, clan_ime, status, rok, javljen is not null from zaduzenja order by id`));
await zatvori();
