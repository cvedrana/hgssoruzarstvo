// Objava na GitHub Pages smije objaviti samo kod koji je prošao testove na grani main ovog repozitorija,
// i to samo najnoviji commit. Testovi se pokreću i za pull requestove iz forka, a grana u forku također
// se može zvati "main". Uvjet se uspoređuje cijeli, da i zamjena && u || padne.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const citaj = (put) => readFileSync(new URL(put, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const yml = citaj('../../.github/workflows/objava.yml');
const uvjet = (yml.match(/^ {4}if:\s*>-?\n((?: {6}.*\n)+)/m)?.[1] ?? yml.match(/^ {4}if:\s*(.+)$/m)?.[1] ?? '').replace(/\s+/g, ' ').trim();

test('objava samo nakon testova pokrenutih pushom na najnoviji commit grane main, ručno samo s main', () => {
  assert.equal(uvjet,
    "(github.event_name == 'workflow_dispatch' && github.ref == 'refs/heads/main') || ( " +
    "github.event.workflow_run.conclusion == 'success' && " +
    "github.event.workflow_run.event == 'push' && " +
    "github.event.workflow_run.head_branch == 'main' && " +
    "github.event.workflow_run.head_repository.full_name == github.repository && " +
    "github.event.workflow_run.head_sha == github.sha)");
});

test('objavljuje se upravo provjereni commit', () => {
  assert.match(yml, /ref: \$\{\{ github\.sha \}\}/);
});

test('objavljena stranica smije se spajati samo na Supabase projekt iz config.js', () => {
  assert.match(yml, /sed -i "s#https:\/\/\\\*\\\.supabase\\\.co#\$H#g" _site\/index\.html/);
  assert.match(citaj('../../index.html'), /connect-src 'self' https:\/\/\*\.supabase\.co;/,
    'objava traži ovaj zapis u index.html da bi ga zamijenila');
});

test('objava ima dva posla: slaganje pa objava (paket je spremljen prije objave)', () => {
  assert.match(yml, /^  slaganje:\n/m);
  assert.match(yml, /^  objava:\n    needs: slaganje\n/m);
});

// Korak 67: Edge Functions se objavljuju iz CI-ja, pod istim uvjetom kao stranica, s ispravnom provjerom JWT-a.
test('funkcije se objavljuju nakon slaganja, obje, s provjerom JWT-a iz config.toml', () => {
  assert.match(yml, /^  funkcije:\n    needs: slaganje\n/m);
  assert.match(yml, /supabase functions deploy clanovi --project-ref "\$REF"/);
  assert.match(yml, /supabase functions deploy obavijesti --project-ref "\$REF"/);
  const toml = citaj('../../supabase/config.toml');
  assert.match(toml, /\[functions\.clanovi\]\nverify_jwt = true/);
  assert.match(toml, /\[functions\.obavijesti\]\nverify_jwt = false/);
});
