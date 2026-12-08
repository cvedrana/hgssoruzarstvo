// Oružar sprema člana i postavlja mu lozinku.
// Račun za prijavu ide kroz Supabaseov Admin API (ne izravno u tablice auth.*), a red u tablici clanovi
// upisuje se s ovlastima oružara koji poziva, pa pravila baze i dnevnik vrijede kao i inače.
// Ako upis člana ne uspije, novootvoreni račun se briše, da ne ostane račun bez člana.
// Lozinka postojećeg računa mijenja se tek kad je član upisan, i to oružaru ili pročelniku samo kad
// to radi pročelnik ili taj oružar sam.
//
// Obični JavaScript bez Deno ili Node posebnosti: isti kod pokreće Supabase (index.ts) i testovi.

const NAJMANJE = 10;
const NAJVISE_BAJTOVA = 72; // bcrypt gleda samo prva 72 bajta

export class Greska extends Error {
  constructor(poruka, status = 400) { super(poruka); this.status = status; }
}

/**
 * @param {{metoda: string, zaglavlja: Headers, tijelo: any}} zahtjev
 * @param {{BAZA: string, KLJUC: string, fetch?: typeof fetch}} okolina  KLJUC je servisni ključ
 * @returns {Promise<{id: string}>}
 */
export async function obradi(zahtjev, okolina) {
  const f = okolina.fetch || fetch;
  const BAZA = okolina.BAZA.replace(/\/+$/, '');
  if (zahtjev.metoda !== 'POST') throw new Greska('Samo POST.', 405);

  const tok = (zahtjev.zaglavlja.get('authorization') || '').replace(/^Bearer\s+/i, '');
  const javni = zahtjev.zaglavlja.get('apikey') || '';
  if (!tok) throw new Greska('Nisi prijavljen.', 401);

  const kaoPozivatelj = { apikey: javni, Authorization: 'Bearer ' + tok, 'Content-Type': 'application/json' };
  const kaoServis = okolina.KLJUC.startsWith('sb_')
    ? { apikey: okolina.KLJUC, 'Content-Type': 'application/json' }
    : { apikey: okolina.KLJUC, Authorization: 'Bearer ' + okolina.KLJUC, 'Content-Type': 'application/json' };

  async function poziv(put, opc, zag) {
    const r = await f(BAZA + put, { ...opc, headers: { ...zag, ...(opc.headers || {}) } });
    const t = await r.text();
    let j = null; try { j = t ? JSON.parse(t) : null; } catch { j = null; }
    if (!r.ok) {
      const p = j && (j.message || j.msg || j.error_description || j.error) || t.slice(0, 200) || ('Greška ' + r.status);
      const g = new Greska(String(p), r.status >= 500 ? 502 : 400);
      g.kod = j && (j.error_code || j.code) || '';
      throw g;
    }
    return j;
  }

  // 0. Član mijenja svoju lozinku. Oznaka "mora promijeniti lozinku" briše se tek kad je lozinka stvarno promijenjena.
  //    Lozinka se mijenja članovim žetonom, kao da je mijenja sam: Supabase tada odbija dosadašnju lozinku
  //    i ne odjavljuje ovu prijavu. Admin API bi prihvatio i početnu lozinku i odjavio člana sa svih uređaja.
  if ((zahtjev.tijelo || {}).akcija === 'moja_lozinka') {
    const nova = zahtjev.tijelo.lozinka;
    if (typeof nova !== 'string' || nova.length < NAJMANJE) throw new Greska(`Lozinka mora imati najmanje ${NAJMANJE} znakova.`);
    if (new TextEncoder().encode(nova).length > NAJVISE_BAJTOVA) throw new Greska('Lozinka je preduga.');
    const ja = ((await poziv('/rest/v1/rpc/moj_profil', { method: 'POST', body: '{}' }, kaoPozivatelj)) || [])[0];
    if (!ja || !ja.user_id) throw new Greska('Nisi na popisu članova.', 403);
    try {
      await poziv('/auth/v1/user', { method: 'PUT', body: JSON.stringify({ password: nova }) }, kaoPozivatelj);
    } catch (e) {
      if (e.kod === 'same_password') throw new Greska('Nova lozinka mora biti drukčija od dosadašnje.');
      if (e.kod === 'weak_password') throw new Greska('Lozinka je preslaba. Uzmi dulju ili manje uobičajenu.');
      if (e.kod === 'reauthentication_needed') throw new Greska('Za promjenu lozinke odjavi se i ponovno prijavi.');
      throw e;
    }
    try {
      await poziv('/rest/v1/rpc/lozinka_promijenjena', { method: 'POST', body: JSON.stringify({ p_clan: ja.id }) }, kaoServis);
    } catch {
      throw new Greska('Lozinka je promijenjena, ali to se nije zapisalo. Pri sljedećoj prijavi aplikacija će opet tražiti novu lozinku.', 502);
    }
    return { id: ja.id };
  }

  // 1. Smije li pozivatelj ovo? Pita se baza, s njegovim ovlastima.
  const oruzar = await poziv('/rest/v1/rpc/je_oruzar', { method: 'POST', body: '{}' }, kaoPozivatelj);
  if (oruzar !== true) throw new Greska('Ovo smije samo oružar.', 403);

  // 2. Provjera ulaza
  const ulaz = zahtjev.tijelo || {};
  const c = ulaz.clan || {};
  const email = String(c.email || '').trim().toLowerCase();
  const lozinka = String(ulaz.lozinka || '');
  if (!String(c.ime || '').trim() || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new Greska('Upiši ime i ispravnu adresu e-pošte.');
  if (lozinka && lozinka.length < NAJMANJE) throw new Greska(`Lozinka mora imati najmanje ${NAJMANJE} znakova.`);
  if (new TextEncoder().encode(lozinka).length > NAJVISE_BAJTOVA) throw new Greska('Lozinka je preduga.');

  // 3. Tko poziva i čiji se red mijenja. Lozinku oružaru ili pročelniku mijenja samo pročelnik ili on sam.
  const ja = ((await poziv('/rest/v1/rpc/moj_profil', { method: 'POST', body: '{}' }, kaoPozivatelj)) || [])[0] || null;
  const cilj = c.id ? ((await poziv('/rest/v1/clanovi?id=eq.' + encodeURIComponent(c.id) + '&select=id,uloga', { method: 'GET' }, kaoPozivatelj)) || [])[0] || null : null;
  if (lozinka && cilj && cilj.uloga !== 'clan' && !(ja && (ja.uloga === 'procelnik' || ja.id === cilj.id))) {
    throw new Greska('Lozinku oružaru ili pročelniku mijenja samo pročelnik ili on sam.', 403);
  }

  // 4. Račun za prijavu: novi član ga uvijek dobiva (i bez lozinke, za prijavu poveznicom iz e-pošte),
  //    a i postojeći kad mu se mijenja adresa, da se novom može prijaviti.
  //    Postojeći se ovdje samo pronađe; lozinka mu se mijenja tek u koraku 6. Aplikacija sama računa ne otvara.
  let korisnik = null, novi = false;
  if (lozinka || !c.id || c.email_promijenjen) {
    korisnik = await poziv('/rest/v1/rpc/korisnik_po_emailu', { method: 'POST', body: JSON.stringify({ p_email: email }) }, kaoServis);
    if (!korisnik) {
      const u = await poziv('/auth/v1/admin/users', { method: 'POST',
        body: JSON.stringify(lozinka ? { email, password: lozinka, email_confirm: true } : { email, email_confirm: true }) }, kaoServis);
      korisnik = u && (u.id || (u.user && u.user.id));
      if (!korisnik) throw new Greska('Račun za prijavu nije otvoren.', 502);
      novi = true;
    }
  }

  // 5. Član, s ovlastima oružara (pravila baze i dnevnik). Ako baza odbije, ništa na računima nije promijenjeno.
  const polja = { ime: String(c.ime).trim(), email, uloga: c.uloga || 'clan', aktivan: c.aktivan !== false, spol: c.spol || null };
  // Lozinku koju oružar postavi drugome član pri prvoj prijavi zamjenjuje svojom. Oznaku ovdje samo postavljamo;
  // briše je baza tek nakon stvarne promjene lozinke (korak 0).
  if (lozinka && !(ja && cilj && ja.id === cilj.id)) polja.mora_promijeniti_lozinku = true;
  if (korisnik) polja.user_id = korisnik;
  else if (c.id && c.email_promijenjen) polja.user_id = null;
  try {
    const red = c.id
      ? await poziv('/rest/v1/clanovi?id=eq.' + encodeURIComponent(c.id) + '&select=id', { method: 'PATCH', body: JSON.stringify(polja), headers: { Prefer: 'return=representation' } }, kaoPozivatelj)
      : await poziv('/rest/v1/clanovi?select=id', { method: 'POST', body: JSON.stringify(polja), headers: { Prefer: 'return=representation' } }, kaoPozivatelj);
    if (!red || !red[0]) throw new Greska('Član nije pronađen.', 404);
    // 6. Tek sada lozinka postojećeg računa.
    if (korisnik && !novi && lozinka) {
      await poziv('/auth/v1/admin/users/' + korisnik, { method: 'PUT', body: JSON.stringify({ password: lozinka, email_confirm: true }) }, kaoServis);
    }
    return { id: red[0].id };
  } catch (e) {
    if (novi) await poziv('/auth/v1/admin/users/' + korisnik, { method: 'DELETE' }, kaoServis).catch(() => {});
    throw e;
  }
}
