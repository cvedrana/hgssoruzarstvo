// Edge Function clanovi, promjena vlastite lozinke (moja_lozinka): poruke na hrvatskom za Supabaseove (GoTrue) greške
// i brisanje oznake početne lozinke samo kad je postavljena. Supabase se ovdje glumi, odgovorima kakve on stvarno šalje.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { obradi } from '../../supabase/functions/clanovi/clanovi.js';

function okolina({ korisnik = { status: 200, tijelo: { id: 'u1' } }, oznaka = true, brisanje = [204] } = {}) {
  const pozivi = [];
  const odg = (status, tijelo) => ({ ok: status < 300, status, text: async () => (tijelo == null ? '' : JSON.stringify(tijelo)) });
  const fetch = async (url, opc) => {
    const put = new URL(url).pathname;
    pozivi.push(put);
    if (put === '/rest/v1/rpc/moj_profil') return odg(200, [{ id: 'c1', user_id: 'u1', uloga: 'clan', mora_promijeniti_lozinku: oznaka }]);
    if (put === '/auth/v1/user') return odg(korisnik.status, korisnik.tijelo);
    if (put === '/rest/v1/rpc/lozinka_promijenjena') return odg(brisanje.shift() ?? 204, null);
    if (put.startsWith('/auth/v1/admin/')) throw new Error('vlastita lozinka ne smije ići kroz Admin API');
    return odg(404, { message: 'nema ' + put });
  };
  return { pozivi, env: { BAZA: 'http://supabase.test', KLJUC: 'servisni-kljuc', fetch } };
}
const zahtjev = (lozinka = 'moja-nova-lozinka-1') => ({ metoda: 'POST', zaglavlja: new Headers({ authorization: 'Bearer zeton', apikey: 'javni' }),
  tijelo: { akcija: 'moja_lozinka', lozinka } });

test('vlastita lozinka ide članovom prijavom, a oznaka se briše samo kad je postavljena', async () => {
  let o = okolina();
  await obradi(zahtjev(), o.env);
  assert.deepEqual(o.pozivi, ['/rest/v1/rpc/moj_profil', '/auth/v1/user', '/rest/v1/rpc/lozinka_promijenjena']);
  o = okolina({ oznaka: false });
  await obradi(zahtjev(), o.env);
  assert.ok(!o.pozivi.includes('/rest/v1/rpc/lozinka_promijenjena'), 'bez oznake nema brisanja oznake');
});

test('greške pri promjeni lozinke stižu na hrvatskom', async () => {
  const slucajevi = [
    [{ status: 422, tijelo: { code: 422, error_code: 'same_password', msg: 'New password should be different from the old password.' } }, /drukčija od dosadašnje/, 400],
    [{ status: 422, tijelo: { code: 422, error_code: 'weak_password', msg: 'Password is known to be weak', weak_password: { reasons: ['pwned'] } } }, /procurjelim/, 400],
    [{ status: 422, tijelo: { code: 422, error_code: 'weak_password', msg: 'Password should contain', weak_password: { reasons: ['characters'] } } }, /vrsta znakova/, 400],
    [{ status: 400, tijelo: { code: 400, error_code: 'reauthentication_needed', msg: 'Password update requires reauthentication' } }, /odjavi se i ponovno prijavi/, 400],
    [{ status: 403, tijelo: { code: 403, error_code: 'session_not_found', msg: 'Session from session_id claim in JWT does not exist' } }, /Prijava je istekla/, 401],
    [{ status: 429, tijelo: { code: 429, error_code: 'over_request_rate_limit', msg: 'Request rate limit reached' } }, /Previše pokušaja/, 429],
  ];
  for (const [korisnik, poruka, status] of slucajevi) {
    await assert.rejects(obradi(zahtjev(), okolina({ korisnik }).env), (e) => poruka.test(e.message) && e.status === status, korisnik.tijelo.error_code);
  }
});

test('ako se oznaka ne zapiše ni u drugom pokušaju, poruka kaže da je lozinka ipak promijenjena', async () => {
  const o = okolina({ brisanje: [500, 500] });
  await assert.rejects(obradi(zahtjev(), o.env), /Lozinka je promijenjena/);
  assert.equal(o.pozivi.filter((p) => p === '/rest/v1/rpc/lozinka_promijenjena').length, 2);
  await obradi(zahtjev(), okolina({ brisanje: [500, 204] }).env);   // drugi pokušaj uspije: nema greške
});

test('lozinka mora biti tekst od barem 10 znakova', async () => {
  await assert.rejects(obradi(zahtjev({}), okolina().env), /najmanje 10 znakova/);
  await assert.rejects(obradi(zahtjev('kratka'), okolina().env), /najmanje 10 znakova/);
});
