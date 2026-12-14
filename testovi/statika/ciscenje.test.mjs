import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ocistiSlike } from '../../supabase/functions/obavijesti/ciscenje.js';

// Korak 69: čišćenje fotografija zadužnica briše prvo datoteke (Storage API), pa zapise; kad datoteke ne uspiju, zapisi ostaju.
function okolina(popis, storageOk = true) {
  const pozivi = [];
  const odg = (status, tijelo) => ({ ok: status < 300, status, text: async () => (tijelo == null ? '' : JSON.stringify(tijelo)) });
  const fetch = async (url, opc) => {
    const put = new URL(url).pathname;
    pozivi.push({ m: opc.method, put: put + new URL(url).search, tijelo: opc.body });
    if (put === '/rest/v1/rpc/slike_za_brisanje') return odg(200, popis);
    if (put === '/storage/v1/object/zaduznice') return storageOk ? odg(200, []) : odg(500, { message: 'ne' });
    if (put === '/rest/v1/zaduznice_slike') return odg(204, null);
    return odg(404, {});
  };
  return { pozivi, env: { BAZA: 'http://supabase.test', zaglavlja: { apikey: 'k' }, fetch } };
}

test('briše datoteke pa zapise', async () => {
  const o = okolina([{ id: 3, put: 'a/b/uzeto-1-0.jpg' }, { id: 4, put: 'a/b/vraceno-1-0.jpg' }]);
  assert.deepEqual(await ocistiSlike(o.env), { obrisano: 2 });
  assert.equal(o.pozivi[1].m, 'DELETE');
  assert.deepEqual(JSON.parse(o.pozivi[1].tijelo), { prefixes: ['a/b/uzeto-1-0.jpg', 'a/b/vraceno-1-0.jpg'] });
  assert.equal(o.pozivi[2].put, '/rest/v1/zaduznice_slike?id=in.(3,4)');
});

test('kad nema ničega za brisanje, ne briše ništa', async () => {
  const o = okolina([]);
  assert.deepEqual(await ocistiSlike(o.env), { obrisano: 0 });
  assert.equal(o.pozivi.length, 1);
});

test('kad brisanje datoteka ne uspije, zapisi ostaju (sutra ponovno)', async () => {
  const o = okolina([{ id: 3, put: 'a/b/uzeto-1-0.jpg' }], false);
  await assert.rejects(ocistiSlike(o.env));
  assert.ok(!o.pozivi.some((p) => p.put.startsWith('/rest/v1/zaduznice_slike')));
});
