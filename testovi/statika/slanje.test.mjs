import { test } from 'node:test';
import assert from 'node:assert/strict';
import { posaljiRed } from '../../supabase/functions/obavijesti/slanje.js';

// Korak 72: slanje reda obavijesti protiv lažnog push servisa i lažne baze.
// red: preuzete obavijesti; pretplate: uređaji; push(endpoint) vraća status ili baca grešku (nema veze).
function okolina(red, pretplate, push) {
  const baza = [];
  const rest = async (put, opc = {}) => {
    baza.push({ m: opc.method ?? 'GET', put, tijelo: opc.body ? JSON.parse(opc.body) : null });
    if (put === 'rpc/uzmi_obavijesti') return red;
    if (put.startsWith('obavijesti_pretplate?select')) return pretplate;
    return null;
  };
  const poslano = [];
  const fetch = async (url, opc) => {
    poslano.push({ url, opc });
    const s = push(url);
    if (s instanceof Error) throw s;
    return { ok: s < 300, status: s, text: async () => 'odgovor ' + s };
  };
  const pripremi = async (poruka, p, hitno) => (p.endpoint.endsWith('kvar') ? Promise.reject(new Error('VAPID kvar')) : { zaglavlja: { Urgency: hitno ? 'high' : 'normal' }, tijelo: poruka });
  return { baza, poslano, env: { rest, fetch, pripremi } };
}
const o1 = { id: 1, clan_id: 'a', naslov: 'N', tekst: 'T', url: '', oznaka: 'x', hitno: true };
const uredaj = (id, clan_id, endpoint) => ({ id, clan_id, endpoint, p256dh: 'k', auth: 'a' });
const zapis = (o, put) => o.baza.find((z) => z.put === put);

test('prazan red: ništa se ne šalje i ne čitaju se pretplate', async () => {
  const o = okolina([], [], () => 201);
  assert.deepEqual(await posaljiRed(o.env), { redova: 0, poslano: 0 });
  assert.equal(o.baza.length, 1);
});

test('poslano: obavijest je označena brojem uređaja, sadržaj i hitnost idu servisu', async () => {
  const o = okolina([o1], [uredaj(7, 'a', 'https://fcm.googleapis.com/1'), uredaj(8, 'b', 'https://fcm.googleapis.com/2')], () => 201);
  assert.deepEqual(await posaljiRed(o.env), { redova: 1, poslano: 1 });
  assert.equal(o.poslano.length, 1, 'tuđi uređaj ne dobiva obavijest');
  assert.equal(o.poslano[0].opc.headers.Urgency, 'high');
  assert.ok(o.poslano[0].opc.signal instanceof AbortSignal, 'zahtjev servisu ima vremensko ograničenje');
  assert.deepEqual(JSON.parse(new TextDecoder().decode(o.poslano[0].opc.body)), { naslov: 'N', tekst: 'T', url: '', oznaka: 'x' });
  assert.deepEqual(zapis(o, 'obavijesti_red?id=eq.1'), { m: 'PATCH', put: 'obavijesti_red?id=eq.1', tijelo: { uredaja: 1, greska: '' } });
});

test('410: pretplata se briše, a obavijest je završena bez ponovnog pokušaja', async () => {
  const o = okolina([o1], [uredaj(7, 'a', 'https://fcm.googleapis.com/1')], () => 410);
  await posaljiRed(o.env);
  assert.equal(zapis(o, 'obavijesti_pretplate?id=eq.7').m, 'DELETE');
  assert.deepEqual(zapis(o, 'obavijesti_red?id=eq.1').tijelo, { uredaja: 0, greska: '' });
  assert.equal(zapis(o, 'rpc/vrati_u_red'), undefined);
});

test('503 ili nema veze: obavijest se vraća u red s greškom', async () => {
  for (const odg of [503, 429, new Error('mreža pala')]) {
    const o = okolina([o1], [uredaj(7, 'a', 'https://fcm.googleapis.com/1')], () => odg);
    await posaljiRed(o.env);
    const v = zapis(o, 'rpc/vrati_u_red');
    assert.equal(v.tijelo.p_id, 1);
    assert.match(v.tijelo.p_greska, odg instanceof Error ? /mreža pala/ : new RegExp(String(odg)));
    assert.equal(zapis(o, 'obavijesti_red?id=eq.1'), undefined);
  }
});

test('400: trajna greška se zapiše, bez ponovnog pokušaja', async () => {
  const o = okolina([o1], [uredaj(7, 'a', 'https://fcm.googleapis.com/1')], () => 400);
  await posaljiRed(o.env);
  assert.deepEqual(zapis(o, 'obavijesti_red?id=eq.1').tijelo, { uredaja: 0, greska: '400 odgovor 400' });
  assert.equal(zapis(o, 'rpc/vrati_u_red'), undefined);
});

test('jedan uređaj primi, drugi padne: obavijest je poslana, ne vraća se u red', async () => {
  const o = okolina([o1], [uredaj(7, 'a', 'https://fcm.googleapis.com/1'), uredaj(9, 'a', 'https://fcm.googleapis.com/pada')],
    (u) => (u.endsWith('pada') ? new Error('ne') : 201));
  await posaljiRed(o.env);
  assert.equal(zapis(o, 'obavijesti_red?id=eq.1').tijelo.uredaja, 1);
  assert.equal(zapis(o, 'rpc/vrati_u_red'), undefined);
});

test('greška kod jedne obavijesti ne zaustavlja ostale', async () => {
  const o2 = { ...o1, id: 2, clan_id: 'b' };
  const o = okolina([o1, o2], [uredaj(7, 'a', 'https://fcm.googleapis.com/pada'), uredaj(8, 'b', 'https://fcm.googleapis.com/2')],
    (u) => (u.endsWith('pada') ? new Error('ne') : 201));
  assert.deepEqual(await posaljiRed(o.env), { redova: 2, poslano: 1 });
  assert.equal(zapis(o, 'rpc/vrati_u_red').tijelo.p_id, 1);
  assert.equal(zapis(o, 'obavijesti_red?id=eq.2').tijelo.uredaja, 1);
});

test('kvar pri šifriranju ili potpisu: obavijest se vraća u red, ništa se ne šalje', async () => {
  const o = okolina([o1], [uredaj(7, 'a', 'https://fcm.googleapis.com/kvar')], () => 201);
  await posaljiRed(o.env);
  assert.equal(o.poslano.length, 0);
  assert.match(zapis(o, 'rpc/vrati_u_red').tijelo.p_greska, /VAPID kvar/);
});
