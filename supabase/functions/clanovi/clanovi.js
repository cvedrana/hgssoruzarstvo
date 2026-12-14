// Oružar sprema člana i postavlja mu lozinku.
// Račun za prijavu ide kroz Supabaseov Admin API (ne izravno u tablice auth.*), a red u tablici clanovi
// upisuje se s ovlastima oružara koji poziva, pa pravila baze i dnevnik vrijede kao i inače.
// Ako upis člana ne uspije, novootvoreni račun se briše, da ne ostane račun bez člana.
// Lozinka postojećeg računa mijenja se tek kad je član upisan, i to oružaru ili adminu samo kad
// to radi admin ili taj oružar sam.
//
// Obični JavaScript bez Deno ili Node posebnosti: isti kod pokreće Supabase (index.ts) i testovi.

const NAJMANJE = 10;
const NAJVISE_BAJTOVA = 72; // bcrypt gleda samo prva 72 bajta

/* session_id iz pristupnog žetona (JWT), bez provjere potpisa: žeton je upravo izdao Supabase. */
function sesijaIzZetona(t) {
  try {
    const d = String(t).split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    return JSON.parse(atob(d + '='.repeat((4 - d.length % 4) % 4))).session_id || '';
  } catch { return ''; }
}

export class Greska extends Error {
  constructor(poruka, status = 400) { super(poruka); this.status = status; }
}

/* Supabaseove (GoTrue) greške pri promjeni vlastite lozinke, na hrvatskom. */
export function porukaLozinke(e) {
  const k = e.kod || '', razlozi = (e.podaci && e.podaci.weak_password && e.podaci.weak_password.reasons) || [];
  if (k === 'same_password') return new Greska('Nova lozinka mora biti drukčija od dosadašnje.');
  if (k === 'weak_password' && razlozi.includes('pwned')) return new Greska('Ta se lozinka pojavila među procurjelim lozinkama. Odaberi drugu.');
  if (k === 'weak_password' && razlozi.includes('characters')) return new Greska('Lozinka treba imati više vrsta znakova: mala i velika slova, brojke i posebne znakove.');
  if (k === 'weak_password') return new Greska('Lozinka je preslaba. Odaberi dulju ili manje uobičajenu.');
  if (k === 'reauthentication_needed') return new Greska('Za promjenu lozinke odjavi se i ponovno prijavi.');
  if (k === 'current_password_required') return new Greska('Promjena lozinke trenutno ne radi zbog postavki prijave. Javi oružaru.');
  if (e.izvorni === 429 || k === 'over_request_rate_limit') return new Greska('Previše pokušaja. Pokušaj ponovno za minutu.', 429);
  // samo greške koje znače da prijava više ne vrijedi; ostale 401/403 (npr. dvostruka provjera) nisu istek prijave
  if (['session_not_found', 'bad_jwt', 'user_not_found', 'no_authorization'].includes(k) || (e.izvorni === 401 && !k)) {
    return new Greska('Prijava je istekla. Prijavi se ponovno.', 401);   // aplikacija tada osvježi prijavu ili otvori zaslon za prijavu
  }
  if (e.izvorni >= 500) return new Greska('Promjena lozinke trenutno ne radi. Pokušaj ponovno za nekoliko minuta.', 502);
  return e;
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

  // Je li poziv s prijave koju je izdao tablet u stanici (PIN od 4 znamenke). Starija baza nema tu funkciju.
  async function sTableta() {
    try { return (await poziv('/rest/v1/rpc/tablet_sesija', { method: 'POST', body: '{}' }, kaoPozivatelj)) === true; }
    catch (e) { if (e.izvorni !== 404) throw e; return false; }
  }

  async function poziv(put, opc, zag) {
    const r = await f(BAZA + put, { ...opc, headers: { ...zag, ...(opc.headers || {}) } });
    const t = await r.text();
    let j = null; try { j = t ? JSON.parse(t) : null; } catch { j = null; }
    if (!r.ok) {
      const p = j && (j.message || j.msg || j.error_description || j.error) || t.slice(0, 200) || ('Greška ' + r.status);
      const g = new Greska(String(p), r.status >= 500 ? 502 : 400);
      g.kod = j && (j.error_code || j.code) || '';
      g.podaci = j; g.izvorni = r.status;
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
    // s prijave koju je izdao tablet lozinka se ne mijenja: inače bi PIN od 4 znamenke otvarao cijeli račun
    if (await sTableta()) throw new Greska('Lozinku mijenjaš na svom mobitelu, ne na tabletu u stanici.', 403);
    try {
      await poziv('/auth/v1/user', { method: 'PUT', body: JSON.stringify({ password: nova }) }, kaoPozivatelj);
    } catch (e) {
      throw porukaLozinke(e);
    }
    // Nakon svake promjene briše se oznaka početne lozinke i PIN za tablet: PIN je postavljen uz prijašnju lozinku,
    // a nju je mogao znati i oružar koji je postavio početnu. Jedan ponovni pokušaj ako baza zakaže.
    const obrisi = () => poziv('/rest/v1/rpc/lozinka_promijenjena', { method: 'POST', body: JSON.stringify({ p_clan: ja.id }) }, kaoServis);
    let pin, ponovljeno = false;
    try { pin = await obrisi(); } catch {
      await new Promise((r) => setTimeout(r, okolina.pauza ?? 500));   // kratka pauza pa još jedan pokušaj
      ponovljeno = true;
      try { pin = await obrisi(); } catch {
        throw new Greska('Lozinka je promijenjena, ali to se nije zapisalo. Za minutu postavi još jednu, drukčiju.', 502);
      }
    }
    // prvi pokušaj je možda uspio, a samo se odgovor izgubio: tada drugi kaže da PIN-a nema, pa poruka ide svejedno
    return { id: ja.id, pin_obrisan: pin === true || ponovljeno };
  }

  // Tablet u stanici (korak 30 plana): član odabere sebe i upiše PIN, a tablet dobije kratku prijavu toga člana.
  // Tablet tada radi s članovim pravima i u dnevniku je član. PIN provjerava baza, s prijavom tableta (samo račun
  // „Stanica“; brojač pogrešnih pokušaja). Prijavu člana izdaje Admin API: jednokratna poveznica koja se odmah
  // iskoristi (bez e-pošte). Tablet tu prijavu drži samo u memoriji i odjavljuje je kad član završi.
  if ((zahtjev.tijelo || {}).akcija === 'kao_clan') {
    const { clan, pin } = zahtjev.tijelo;
    if (typeof clan !== 'string' || !/^[0-9a-f-]{36}$/i.test(clan)) throw new Greska('Odaberi sebe na popisu.');
    if (typeof pin !== 'string' || !/^[0-9]{4}$/.test(pin)) throw new Greska('PIN ima 4 znamenke.');
    const p = ((await poziv('/rest/v1/rpc/provjeri_pin', { method: 'POST', body: JSON.stringify({ p_clan: clan, p_pin: pin }) }, kaoPozivatelj)) || [])[0];
    if (p && p.ishod === 'zakljucan') throw new Greska('Previše pogrešnih pokušaja. PIN je zaključan 15 minuta.', 429);
    if (p && p.ishod === 'trajno_zakljucan') throw new Greska('PIN je zaključan. Postavi novi na svom mobitelu: Više, PIN za tablet u stanici.', 429);
    if (p && p.ishod === 'nema_pina') throw new Greska('Još nemaš PIN. Postavi ga na svom mobitelu: Više, PIN za tablet u stanici.');
    if (p && p.ishod === 'pocetna_lozinka') throw new Greska('Na svom mobitelu prvo zamijeni početnu lozinku svojom, pa postavi PIN.');
    if (!p || p.ishod !== 'ok' || !p.email || !p.user_id) throw new Greska('Pogrešan PIN.');
    const veza = await poziv('/auth/v1/admin/generate_link', { method: 'POST', body: JSON.stringify({ type: 'magiclink', email: p.email }) }, kaoServis);
    const svojstva = (veza && veza.properties) || veza || {};
    const vezaRacun = (veza && (veza.id || (veza.user && veza.user.id))) || '';
    // samo postojeći račun toga člana: poveznica za novi račun (signup) ili za drugi račun nikoga ne prijavljuje
    if (!svojstva.hashed_token || (svojstva.verification_type || 'magiclink') !== 'magiclink' || vezaRacun !== p.user_id) {
      throw new Greska('Prijava na tabletu nije uspjela. Javi oružaru.', 502);
    }
    const s = await poziv('/auth/v1/verify', { method: 'POST', body: JSON.stringify({ type: 'magiclink', token_hash: svojstva.hashed_token }) },
      { apikey: javni, 'Content-Type': 'application/json' });
    // Prijava koja se ne izda (tuđi račun, bez oznake sesije ili se ne može zapisati) odmah se odjavljuje: bez zapisa
    // je baza ne bi ugasila nakon 30 minuta, a tokeni se nikome ne daju, pa bi samo ostala visjeti.
    const odbaci = async () => {
      if (s && s.access_token) {
        try { await poziv('/auth/v1/logout?scope=local', { method: 'POST' }, { apikey: javni, Authorization: 'Bearer ' + s.access_token }); } catch { /* istječe sama */ }
      }
      throw new Greska('Prijava na tabletu nije uspjela. Pokušaj ponovno.', 502);
    };
    if (!s || !s.access_token || !s.refresh_token || (s.user && s.user.id !== p.user_id)) await odbaci();
    // prijava s tableta ima rok (baza je briše nakon 30 minuta), pa se zapisuje; bez zapisa se ne izdaje
    const sid = sesijaIzZetona(s.access_token);
    if (!sid) await odbaci();
    try {
      await poziv('/rest/v1/rpc/zapisi_tablet_sesiju', { method: 'POST', body: JSON.stringify({ p_sesija: sid, p_clan: clan }) }, kaoServis);
    } catch { await odbaci(); }
    return { access_token: s.access_token, refresh_token: s.refresh_token, expires_in: s.expires_in, expires_at: s.expires_at };
  }

  // 1. Smije li pozivatelj ovo? Pita se baza, s njegovim ovlastima.
  const oruzar = await poziv('/rest/v1/rpc/je_oruzar', { method: 'POST', body: '{}' }, kaoPozivatelj);
  if (oruzar !== true) throw new Greska('Ovo smije samo oružar.', 403);
  // s prijave s tableta članovi se ne dodaju ni uređuju: lozinka ili nova e-pošta otvarale bi trajni pristup računu
  if (await sTableta()) throw new Greska('Članove uređuješ na svom mobitelu, ne na tabletu u stanici.', 403);

  // 2. Provjera ulaza
  const ulaz = zahtjev.tijelo || {};
  const c = ulaz.clan || {};
  const email = String(c.email || '').trim().toLowerCase();
  const lozinka = String(ulaz.lozinka || '');
  if (!String(c.ime || '').trim() || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new Greska('Upiši ime i ispravnu adresu e-pošte.');
  if (lozinka && lozinka.length < NAJMANJE) throw new Greska(`Lozinka mora imati najmanje ${NAJMANJE} znakova.`);
  if (new TextEncoder().encode(lozinka).length > NAJVISE_BAJTOVA) throw new Greska('Lozinka je preduga.');

  // 3. Tko poziva i čiji se red mijenja. Lozinku oružaru ili adminu mijenja samo admin ili on sam.
  const ja = ((await poziv('/rest/v1/rpc/moj_profil', { method: 'POST', body: '{}' }, kaoPozivatelj)) || [])[0] || null;
  const cilj = c.id ? ((await poziv('/rest/v1/clanovi?id=eq.' + encodeURIComponent(c.id) + '&select=id,uloga,blagajna', { method: 'GET' }, kaoPozivatelj)) || [])[0] || null : null;
  // Član s pravom na blagajnu štiti se kao oružar: inače bi oružar postavio lozinku i radio s blagajnom u njegovo ime.
  if (lozinka && cilj && (cilj.uloga !== 'clan' || cilj.blagajna) && !(ja && (ja.uloga === 'procelnik' || ja.id === cilj.id))) {
    throw new Greska('Lozinku oružaru, adminu i članu koji vodi blagajnu mijenja samo admin ili vlasnik računa.', 403);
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
    } else if (!lozinka) {
      // korak 68: postojeći račun (npr. sam se netko registrirao tom adresom) ne preuzima se s lozinkom koju oružar ne zna;
      // uz početnu lozinku račun dobiva novu lozinku, a član je mijenja pri prvoj prijavi
      throw new Greska('Za adresu ' + email + ' već postoji račun za prijavu. Zadaj početnu lozinku: član je mijenja pri prvoj prijavi.', 409);
    }
  }

  // Lozinku računa s kojim je pozivatelj sad prijavljen mijenja samo on, u izborniku (korak 0, svojom prijavom):
  // Admin API bi ga odjavio i prihvatio dosadašnju lozinku. Za novu adresu (novi račun) lozinka se smije postaviti.
  if (lozinka && ja && korisnik && korisnik === ja.user_id) {
    if (novi) await poziv('/auth/v1/admin/users/' + korisnik, { method: 'DELETE' }, kaoServis).catch(() => {});
    throw new Greska('Svoju lozinku promijeni u izborniku: Promijeni lozinku.');
  }

  // 5. Član, s ovlastima oružara (pravila baze i dnevnik). Ako baza odbije, ništa na računima nije promijenjeno.
  const polja = { ime: String(c.ime).trim(), email, uloga: c.uloga || 'clan', aktivan: c.aktivan !== false, spol: c.spol || null };
  if (typeof c.blagajna === 'boolean') polja.blagajna = c.blagajna;   // pravo na blagajnu daje samo admin (provjerava baza)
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
