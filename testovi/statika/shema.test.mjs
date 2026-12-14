import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Korak 67: primjena sheme ne čeka zaključavanje beskonačno (prva naredba nakon zaglavlja).
test('shema na vrhu postavlja rok čekanja na zaključavanje', () => {
  const s = readFileSync(new URL('../../supabase/schema.sql', import.meta.url), 'utf8');
  const prva = s.split('\n').find((r) => r.trim() && !r.trim().startsWith('--'));
  assert.match(prva, /^set lock_timeout = '\d+s';$/);
});
