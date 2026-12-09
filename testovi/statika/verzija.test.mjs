// Verzija sheme (korak 35 plana): aplikacija traži točno onu verziju baze koju supabase/schema.sql postavlja. Ako se
// razlikuju, oružar bez razloga vidi „Baza je starija od aplikacije“, ili ga ne vidi kad bi trebao.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const citaj = (put) => readFileSync(new URL(put, import.meta.url), 'utf8');
const shema = citaj('../../supabase/schema.sql');
const postavlja = Number(shema.match(/values \('verzija_sheme', '(\d+)'::jsonb\)/)?.[1]);

test('aplikacija traži istu verziju sheme koju schema.sql postavlja', () => {
  const treba = Number(citaj('../../js/jezgra.js').match(/const SHEMA_TREBA = (\d+);/)?.[1]);
  assert.ok(postavlja > 0 && treba > 0, 'obje verzije su pronađene');
  assert.equal(treba, postavlja, 'SHEMA_TREBA u js/jezgra.js i verzija_sheme u supabase/schema.sql');
});

test('jednokratne nadogradnje u shemi odnose se na verziju koju shema postavlja ili stariju', () => {
  // inače bi se pokretale pri svakom pokretanju sheme (npr. brisanje svih PIN-ova)
  const granice = [...shema.matchAll(/kljuc = 'verzija_sheme'\), 0\) < (\d+)/g)].map((m) => Number(m[1]));
  for (const g of granice) assert.ok(g <= postavlja, `nadogradnja "< ${g}" je novija od verzije ${postavlja}`);
});
