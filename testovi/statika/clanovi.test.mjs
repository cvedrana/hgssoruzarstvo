// Edge Function clanovi, promjena vlastite lozinke (moja_lozinka): poruke na hrvatskom za Supabaseove (GoTrue) greške
// i brisanje oznake početne lozinke samo kad je postavljena. Supabase se ovdje glumi, odgovorima kakve on stvarno šalje.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { obradi } from '../../supabase/functions/clanovi/clanovi.js';

function okolina({ korisnik = { status: 200, tijelo: { id: 'u1' } }, oznaka = true, brisanje = [204], tablet = false } = {}) {
  const pozivi = [];
  const odg = (status, tijelo) => ({ ok: status < 300, status, text: async () => (tijelo == null ? '' : JSON.stringify(tijelo)) });
  const fetch = async (url, opc) => {
    const put = new URL(url).pathname;
    pozivi.push(put);
    if (put === '/rest/v1/rpc/moj_profil') return odg(200, [{ id: 'c1', user_id: 'u1', uloga: 'clan', mora_promijeniti_lozinku: oznaka }]);
    if (put === '/rest/v1/rpc/tablet_sesija') return odg(200, tablet);
    if (put === '/auth/v1/user') return odg(korisnik.status, korisnik.tijelo);
    if (put === '/rest/v1/rpc/lozinka_promijenjena') { const st = brisanje.shift() ?? 204; return odg(st, st === 200 ? true : null); }
    if (put.startsWith('/auth/v1/admin/')) throw new Error('vlastita lozinka ne smije ići kroz Admin API');
    return odg(404, { message: 'nema ' + put });
  };
  return { pozivi, env: { BAZA: 'http://supabase.test', KLJUC: 'servisni-kljuc', fetch } };
}
const zahtjev = (lozinka = 'moja-nova-lozinka-1') => ({ metoda: 'POST', zaglavlja: new Headers({ authorization: 'Bearer zeton', apikey: 'javni' }),
  tijelo: { akcija: 'moja_lozinka', lozinka } });

test('vlastita lozinka ide članovom prijavom, a nakon nje se uvijek brišu oznaka i PIN za tablet', async () => {
  let o = okolina();
  await obradi(zahtjev(), o.env);
  assert.deepEqual(o.pozivi, ['/rest/v1/rpc/moj_profil', '/rest/v1/rpc/tablet_sesija', '/auth/v1/user', '/rest/v1/rpc/lozinka_promijenjena']);
  // i kad oznake nema: PIN je mogao postaviti netko tko je znao prijašnju lozinku (pregled PR-a #63)
  o = okolina({ oznaka: false, brisanje: [200] });
  assert.deepEqual(await obradi(zahtjev(), o.env), { id: 'c1', pin_obrisan: true });
  assert.ok(o.pozivi.includes('/rest/v1/rpc/lozinka_promijenjena'), 'PIN se briše i bez oznake početne lozinke');
});

test('greške pri promjeni lozinke stižu na hrvatskom', async () => {
  const slucajevi = [
    [{ status: 422, tijelo: { code: 422, error_code: 'same_password', msg: 'New password should be different from the old password.' } }, /drukčija od dosadašnje/, 400],
    [{ status: 422, tijelo: { code: 422, error_code: 'weak_password', msg: 'Password is known to be weak', weak_password: { reasons: ['pwned'] } } }, /procurjelim/, 400],
    [{ status: 422, tijelo: { code: 422, error_code: 'weak_password', msg: 'Password should contain', weak_password: { reasons: ['characters'] } } }, /vrsta znakova/, 400],
    [{ status: 400, tijelo: { code: 400, error_code: 'reauthentication_needed', msg: 'Password update requires reauthentication' } }, /odjavi se i ponovno prijavi/, 400],
    [{ status: 403, tijelo: { code: 403, error_code: 'session_not_found', msg: 'Session from session_id claim in JWT does not exist' } }, /Prijava je istekla/, 401],
    [{ status: 429, tijelo: { code: 429, error_code: 'over_request_rate_limit', msg: 'Request rate limit reached' } }, /Previše pokušaja/, 429],
    [{ status: 500, tijelo: { code: 500, msg: 'Unable to check password against HIBP' } }, /trenutno ne radi/, 502],
  ];
  for (const [korisnik, poruka, status] of slucajevi) {
    await assert.rejects(obradi(zahtjev(), okolina({ korisnik }).env), (e) => poruka.test(e.message) && e.status === status, korisnik.tijelo.error_code || String(korisnik.status));
  }
  // dvostruka provjera (MFA) nije istek prijave: ne smije voditi na zaslon za prijavu
  await assert.rejects(obradi(zahtjev(), okolina({ korisnik: { status: 401, tijelo: { code: 401, error_code: 'insufficient_aal', msg: 'AAL2 required' } } }).env),
    (e) => !/Prijava je istekla/.test(e.message));
});

test('ako se oznaka ne zapiše ni u drugom pokušaju, poruka kaže da je lozinka ipak promijenjena', async () => {
  const o = okolina({ brisanje: [500, 500] }); o.env.pauza = 0;
  await assert.rejects(obradi(zahtjev(), o.env), /Lozinka je promijenjena/);
  assert.equal(o.pozivi.filter((p) => p === '/rest/v1/rpc/lozinka_promijenjena').length, 2);
  const o2 = okolina({ brisanje: [500, 204] }); o2.env.pauza = 0;
  await obradi(zahtjev(), o2.env);   // drugi pokušaj uspije: nema greške
});

test('lozinka mora biti tekst od barem 10 znakova', async () => {
  await assert.rejects(obradi(zahtjev({}), okolina().env), /najmanje 10 znakova/);
  await assert.rejects(obradi(zahtjev('kratka'), okolina().env), /najmanje 10 znakova/);
});

// Oružar koji sebi mijenja adresu e-pošte smije novoj adresi postaviti lozinku (novi račun, ne onaj s kojim je prijavljen),
// a lozinku računa s kojim je sad prijavljen ne mijenja kroz obrazac člana.
function okolinaClana(postojeci, tablet = false) {
  const pozivi = [];
  const odg = (status, tijelo) => ({ ok: status < 300, status, text: async () => (tijelo == null ? '' : JSON.stringify(tijelo)) });
  const fetch = async (url, opc) => {
    const u = new URL(url), put = u.pathname;
    pozivi.push((opc.method || 'GET') + ' ' + put);
    if (put === '/rest/v1/rpc/je_oruzar') return odg(200, true);
    if (put === '/rest/v1/rpc/tablet_sesija') return odg(200, tablet);
    if (put === '/rest/v1/rpc/moj_profil') return odg(200, [{ id: 'c1', user_id: 'u1', uloga: 'oruzar' }]);
    if (put === '/rest/v1/clanovi' && opc.method === 'GET') return odg(200, [{ id: 'c1', uloga: 'oruzar' }]);
    if (put === '/rest/v1/rpc/korisnik_po_emailu') return odg(200, postojeci);
    if (put === '/auth/v1/admin/users' && opc.method === 'POST') return odg(200, { id: 'u2' });
    if (put === '/rest/v1/clanovi' && opc.method === 'PATCH') return odg(200, [{ id: 'c1' }]);
    if (put.startsWith('/auth/v1/admin/users/')) return odg(200, {});
    return odg(404, { message: 'nema ' + put });
  };
  return { pozivi, env: { BAZA: 'http://supabase.test', KLJUC: 'servisni-kljuc', fetch } };
}
const mojRed = (email, promijenjen) => ({ metoda: 'POST', zaglavlja: new Headers({ authorization: 'Bearer zeton', apikey: 'javni' }),
  tijelo: { clan: { id: 'c1', ime: 'Ivo Oružar', email, uloga: 'oruzar', email_promijenjen: promijenjen }, lozinka: 'nova-adresa-lozinka' } });

test('svojoj novoj adresi oružar smije postaviti lozinku, a lozinku sadašnjeg računa ne', async () => {
  const o = okolinaClana(null);
  assert.deepEqual(await obradi(mojRed('nova@test.hr', true), o.env), { id: 'c1' });
  assert.ok(o.pozivi.includes('POST /auth/v1/admin/users'), 'za novu adresu otvara se račun s lozinkom');
  await assert.rejects(obradi(mojRed('ivo@test.hr', false), okolinaClana('u1').env), /Promijeni lozinku/);
});

// Član s pravom na blagajnu štiti se kao oružar (nalaz pregleda PR-a #42): oružar mu ne postavlja lozinku,
// inače bi se prijavio kao on i radio s blagajnom u njegovo ime. Admin smije.
function okolinaBlagajnika(ja) {
  const pozivi = [];
  const odg = (status, tijelo) => ({ ok: status < 300, status, text: async () => (tijelo == null ? '' : JSON.stringify(tijelo)) });
  const fetch = async (url, opc) => {
    const put = new URL(url).pathname;
    pozivi.push((opc.method || 'GET') + ' ' + put);
    if (put === '/rest/v1/rpc/je_oruzar') return odg(200, true);
    if (put === '/rest/v1/rpc/moj_profil') return odg(200, [ja]);
    if (put === '/rest/v1/clanovi' && opc.method === 'GET') return odg(200, [{ id: 'c7', uloga: 'clan', blagajna: true }]);
    if (put === '/rest/v1/rpc/korisnik_po_emailu') return odg(200, 'u7');
    if (put === '/rest/v1/clanovi' && opc.method === 'PATCH') return odg(200, [{ id: 'c7' }]);
    if (put.startsWith('/auth/v1/admin/users/')) return odg(200, {});
    return odg(404, { message: 'nema ' + put });
  };
  return { pozivi, env: { BAZA: 'http://supabase.test', KLJUC: 'servisni-kljuc', fetch } };
}
const blagajnik = { metoda: 'POST', zaglavlja: new Headers({ authorization: 'Bearer zeton', apikey: 'javni' }),
  tijelo: { clan: { id: 'c7', ime: 'Ana Članica', email: 'ana@test.hr', uloga: 'clan' }, lozinka: 'tuda-lozinka-1234' } };

test('oružar ne postavlja lozinku članu koji vodi blagajnu, a admin smije', async () => {
  const o = okolinaBlagajnika({ id: 'c1', user_id: 'u1', uloga: 'oruzar' });
  await assert.rejects(obradi(blagajnik, o.env), (e) => e.status === 403 && /vodi blagajnu/.test(e.message));
  assert.ok(!o.pozivi.some((p) => p.includes('/auth/v1/admin/')), 'račun se ne dira');
  const p = okolinaBlagajnika({ id: 'c2', user_id: 'u2', uloga: 'procelnik' });
  assert.deepEqual(await obradi(blagajnik, p.env), { id: 'c7' });
});

// Tablet u stanici (korak 30): PIN provjerava baza s prijavom tableta, a prijavu člana izdaje Admin API.
const ZETON_TABLETA = 'zaglavlje.' + Buffer.from(JSON.stringify({ sub: 'u-ana', session_id: 'sesija-1' })).toString('base64url') + '.potpis';
function okolinaStanice(ishod = { ishod: 'ok', email: 'clan@test.hr', user_id: 'u-ana' }, { racun = 'u-ana', vrsta = 'magiclink', zapis = 204, verify = null } = {}) {
  const pozivi = [];
  const odg = (status, tijelo) => ({ ok: status < 300, status, text: async () => (tijelo == null ? '' : JSON.stringify(tijelo)) });
  const fetch = async (url, opc) => {
    const put = new URL(url).pathname;
    pozivi.push({ put, prijava: (opc.headers || {}).Authorization || '', tijelo: opc.body ? JSON.parse(opc.body) : null });
    if (put === '/rest/v1/rpc/provjeri_pin') return odg(200, [ishod]);
    if (put === '/auth/v1/admin/generate_link') return odg(200, { id: racun, hashed_token: 'jednokratno', verification_type: vrsta, email: 'clan@test.hr' });
    if (put === '/auth/v1/verify') return odg(200, verify || { access_token: ZETON_TABLETA, refresh_token: 'clanov-osvjezi', expires_in: 3600, expires_at: 1, user: { id: 'u-ana' } });
    if (put === '/rest/v1/rpc/zapisi_tablet_sesiju') return odg(zapis, null);
    if (put === '/auth/v1/logout') return odg(204, null);
    return odg(404, { message: 'nema ' + put });
  };
  return { pozivi, env: { BAZA: 'http://supabase.test', KLJUC: 'servisni-kljuc', fetch } };
}
const naTabletu = (pin = '2468', clan = '10000000-0000-4000-8000-000000000003') => ({ metoda: 'POST',
  zaglavlja: new Headers({ authorization: 'Bearer zeton-tableta', apikey: 'javni' }), tijelo: { akcija: 'kao_clan', clan, pin } });

test('tablet u stanici: PIN s prijavom tableta, a prijava člana jednokratnom poveznicom', async () => {
  const o = okolinaStanice();
  const s = await obradi(naTabletu(), o.env);
  assert.equal(s.access_token, ZETON_TABLETA);
  assert.equal(s.refresh_token, 'clanov-osvjezi');
  assert.deepEqual(o.pozivi.map((p) => p.put), ['/rest/v1/rpc/provjeri_pin', '/auth/v1/admin/generate_link', '/auth/v1/verify', '/rest/v1/rpc/zapisi_tablet_sesiju']);
  assert.deepEqual(o.pozivi[3].tijelo, { p_sesija: 'sesija-1', p_clan: '10000000-0000-4000-8000-000000000003' }, 'prijava s tableta zapisana je (rok 30 minuta)');
  assert.equal(o.pozivi[3].prijava, 'Bearer servisni-kljuc');
  assert.equal(o.pozivi[0].prijava, 'Bearer zeton-tableta', 'PIN provjerava baza s prijavom tableta (samo račun „Stanica“)');
  assert.equal(o.pozivi[1].prijava, 'Bearer servisni-kljuc', 'poveznicu izdaje Admin API');
  assert.deepEqual(o.pozivi[1].tijelo, { type: 'magiclink', email: 'clan@test.hr' });
  assert.deepEqual(o.pozivi[2].tijelo, { type: 'magiclink', token_hash: 'jednokratno' });
});

test('tablet u stanici: pogrešan, zaključan ili nepostojeći PIN ne izdaje prijavu', async () => {
  for (const [ishod, poruka, status] of [
    [{ ishod: 'pogresan', email: null }, /Pogrešan PIN/, 400],
    [{ ishod: 'zakljucan', email: null }, /zaključan 15 minuta/, 429],
    [{ ishod: 'nema_pina', email: null }, /Još nemaš PIN/, 400],
    [{ ishod: 'trajno_zakljucan', email: null }, /Postavi novi/, 429],
    [{ ishod: 'pocetna_lozinka', email: null }, /zamijeni početnu lozinku/, 400],
  ]) {
    const o = okolinaStanice(ishod);
    await assert.rejects(obradi(naTabletu(), o.env), (e) => poruka.test(e.message) && e.status === status);
    assert.ok(!o.pozivi.some((p) => p.put.startsWith('/auth/v1/')), 'bez ispravnog PIN-a nema prijave člana');
  }
  await assert.rejects(obradi(naTabletu('12a4'), okolinaStanice().env), /4 znamenke/);
  await assert.rejects(obradi(naTabletu('2468', 'nije-oznaka'), okolinaStanice().env), /Odaberi sebe/);
});

test('tablet u stanici: poveznica za novi ili tuđi račun nikoga ne prijavljuje', async () => {
  for (const [opc, opis] of [[{ vrsta: 'signup' }, 'poveznica za novi račun'], [{ racun: 'netko-drugi' }, 'poveznica za drugi račun']]) {
    const o = okolinaStanice(undefined, opc);
    await assert.rejects(obradi(naTabletu(), o.env), /nije uspjela/, opis);
    assert.ok(!o.pozivi.some((p) => p.put === '/auth/v1/verify'), opis + ': nema prijave');
  }
});

test('tablet u stanici: prijava koja se ne zapiše odmah se odjavljuje (pregled PR-a #63)', async () => {
  const o = okolinaStanice(undefined, { zapis: 500 });
  await assert.rejects(obradi(naTabletu(), o.env), /nije uspjela/);
  const odjava = o.pozivi.find((p) => p.put === '/auth/v1/logout');
  assert.ok(odjava, 'nezapisana prijava se odjavljuje, inače bi ostala dok ne istekne');
  assert.equal(odjava.prijava, 'Bearer ' + ZETON_TABLETA, 'odjavljuje se baš nova prijava člana');
});

// Pregled PR-a #65
test('s prijave koju je izdao tablet lozinka se ne mijenja', async () => {
  const o = okolina({ tablet: true });
  await assert.rejects(obradi(zahtjev(), o.env), (e) => /svom mobitelu/.test(e.message) && e.status === 403);
  assert.ok(!o.pozivi.includes('/auth/v1/user'), 'lozinka se nije ni pokušala promijeniti');
});

test('ako je brisanje PIN-a trebalo ponoviti, član svejedno dobije poruku o PIN-u', async () => {
  const o = okolina({ brisanje: [500, 204] }); o.env.pauza = 0;
  assert.deepEqual(await obradi(zahtjev(), o.env), { id: 'c1', pin_obrisan: true });
});

test('tablet u stanici: prijava za tuđi račun ili bez oznake sesije odmah se odjavljuje', async () => {
  const bezSesije = 'zaglavlje.' + Buffer.from(JSON.stringify({ sub: 'u-ana' })).toString('base64url') + '.potpis';
  for (const [verify, opis] of [
    [{ access_token: ZETON_TABLETA, refresh_token: 'r', user: { id: 'netko-drugi' } }, 'tuđi račun'],
    [{ access_token: bezSesije, refresh_token: 'r', user: { id: 'u-ana' } }, 'bez oznake sesije'],
  ]) {
    const o = okolinaStanice(undefined, { verify });
    await assert.rejects(obradi(naTabletu(), o.env), /nije uspjela/, opis);
    const odjava = o.pozivi.find((p) => p.put === '/auth/v1/logout');
    assert.ok(odjava, opis + ': prijava se odjavljuje');
    assert.equal(odjava.prijava, 'Bearer ' + verify.access_token, opis + ': baš ta prijava');
  }
});

// Pregled PR-ova #67 do #69: PIN oružara na tabletu ne smije otvoriti trajni pristup računu (nova adresa s lozinkom)
test('s prijave s tableta članovi se ne dodaju ni uređuju', async () => {
  const o = okolinaClana(null, true);
  await assert.rejects(obradi(mojRed('nova@test.hr', true), o.env), (e) => /svom mobitelu/.test(e.message) && e.status === 403);
  assert.ok(!o.pozivi.some((p) => p.includes('/auth/v1/admin/') || p.startsWith('PATCH')), 'ni račun ni red člana nisu dirani');
});

// Korak 68: za adresu koja već ima račun (npr. sam se registrirao) novi član ne preuzima taj račun bez početne lozinke.
const noviClan = (lozinka) => ({ metoda: 'POST', zaglavlja: new Headers({ authorization: 'Bearer zeton', apikey: 'javni' }),
  tijelo: { clan: { ime: 'Novi Član', email: 'postoji@test.hr', uloga: 'clan', spol: 'M' }, ...(lozinka ? { lozinka } : {}) } });
test('postojeći račun se ne preuzima bez početne lozinke, a s njom dobiva novu lozinku', async () => {
  const bez = okolinaClana('u9');
  await assert.rejects(obradi(noviClan(), bez.env), (e) => e.status === 409 && /već postoji račun/.test(e.message));
  assert.ok(!bez.pozivi.some((p) => p.startsWith('POST /rest/v1/clanovi')), 'član se ne upisuje');
  const sa = okolinaClana('u9');
  const odg = (status, tijelo) => ({ ok: status < 300, status, text: async () => JSON.stringify(tijelo) });
  const f0 = sa.env.fetch;
  sa.env.fetch = async (url, opc) => (new URL(url).pathname === '/rest/v1/clanovi' && opc.method === 'POST') ? (sa.pozivi.push('POST /rest/v1/clanovi'), odg(201, [{ id: 'c9' }])) : f0(url, opc);
  assert.deepEqual(await obradi(noviClan('pocetna-lozinka-123'), sa.env), { id: 'c9' });
  assert.ok(sa.pozivi.includes('PUT /auth/v1/admin/users/u9'), 'postojećem računu postavlja se početna lozinka');
});
