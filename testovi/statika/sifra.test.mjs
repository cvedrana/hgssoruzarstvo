// Šifriranje obavijesti na mobitel (korak 35 plana): Web Push bez vanjskih biblioteka (supabase/functions/obavijesti).
// Poruku mora moći pročitati samo mobitel kojem je poslana, a push servis mora prihvatiti potpis poslužitelja.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sifriraj, vapid, b64u } from '../../supabase/functions/obavijesti/sifra.js';

const enc = new TextEncoder();
// RFC 8291, Dodatak A: ključevi, sol i očekivani šifrat
const poruka = enc.encode('When I grow up, I want to be a watermelon');
const p256dh = 'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4';
const auth = 'BTBZMqHH6r4Tts7J_aSIgg';
const PRIMJER = { asJavni: 'BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8',
  asPrivatni: 'yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw', salt: 'DGv6ra1nlYgDCS1FRnbzlw' };
const OCEKIVANO = 'DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN';

test('šifrat je točno onaj iz primjera u RFC 8291', async () => {
  assert.equal(b64u.u(await sifriraj(poruka, p256dh, auth, PRIMJER)), OCEKIVANO);
});

test('svaka obavijest ima novu sol i novi ključ poslužitelja', async () => {
  const a = await sifriraj(poruka, p256dh, auth), b = await sifriraj(poruka, p256dh, auth);
  assert.notDeepEqual(a.slice(0, 16), b.slice(0, 16), 'sol');
  assert.notDeepEqual(a.slice(21, 86), b.slice(21, 86), 'javni ključ poslužitelja');
  assert.deepEqual([...a.slice(16, 21)], [0, 0, 16, 0, 65], 'zapis od 4096 bajtova i ključ od 65 bajtova');
});

test('VAPID potpis vrijedi za javni ključ, a publika je samo adresa push servisa', async () => {
  const par = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
  const javni = b64u.u(new Uint8Array(await crypto.subtle.exportKey('raw', par.publicKey)));
  const privatni = (await crypto.subtle.exportKey('jwk', par.privateKey)).d;
  const zaglavlje = await vapid('https://fcm.googleapis.com/fcm/send/abc?x=1', javni, privatni, 'mailto:oruzar@example.org');
  const [, jwt, k] = zaglavlje.match(/^vapid t=([^,]+), k=(.+)$/);
  assert.equal(k, javni);
  const [h, c, potpis] = jwt.split('.');
  const tvrdnje = JSON.parse(new TextDecoder().decode(b64u.b(c)));
  assert.equal(tvrdnje.aud, 'https://fcm.googleapis.com');
  assert.equal(tvrdnje.sub, 'mailto:oruzar@example.org');
  const sad = Math.floor(Date.now() / 1000);
  assert.ok(tvrdnje.exp > sad && tvrdnje.exp <= sad + 24 * 3600, 'rok najviše 24 sata (RFC 8292)');
  assert.ok(await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, par.publicKey, b64u.b(potpis), enc.encode(h + '.' + c)), 'potpis vrijedi');
});
