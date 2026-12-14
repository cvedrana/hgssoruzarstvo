"use strict";
/* Postavke, sesija i pozivi prema Supabaseu (REST, RPC, Edge Functions). */

/* =====================================================================
   Oružarstvo Zlatar Bistrica (HGSS)
   Aplikacija je statična stranica. Podaci, prijava i pravila žive u
   Supabase projektu (vidi supabase/schema.sql). Ovdje nema tajni:
   ključ u config.js je javni, a pristup podacima brani baza (RLS).
   ===================================================================== */

const CFG = window.ORUZARNA || {};
const BAZA = String(CFG.SUPABASE_URL || "").trim().replace(/\/+$/, "");
const KLJUC = String(CFG.SUPABASE_KEY || "").trim();
const POSTAVLJENO = /^https?:\/\//.test(BAZA) && KLJUC.length > 20;
const ADRESA = location.origin + location.pathname;

let TODAY = new Date(new Date().toDateString());
/* Aplikacija na mobitelu ostaje otvorena danima: datum se osvježava kod svakog crtanja. */
function osvjeziDan(){ const d = new Date(new Date().toDateString()); if(d.getTime() !== TODAY.getTime()) TODAY = d; }
const d = s => s ? new Date(s + "T00:00:00") : null;
const days = (a, b) => Math.round((a - b) / 86400000);
const fmt = x => x ? new Date(String(x).slice(0, 10) + "T00:00:00").toLocaleDateString("hr-HR", {day:"2-digit", month:"2-digit", year:"numeric"}) : "-";
const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
/* Vrijednost kao tekst u JavaScriptu unutar HTML atributa, npr. onclick="otvori(${js(o.id)})".
   esc() tu nije dovoljan: preglednik &#39; vrati u ' prije nego što pokrene kod, pa bi navodnik iz podataka
   završio tekst i ostatak bi se izvršio. JSON.stringify ispravno označi navodnike, a esc() ih zatim sakrije od HTML-a. */
const js = s => esc(JSON.stringify(String(s == null ? "" : s)));
const isoLok = x => x.getFullYear() + "-" + String(x.getMonth() + 1).padStart(2, "0") + "-" + String(x.getDate()).padStart(2, "0");
function iso(off){ osvjeziDan(); const x = new Date(TODAY); x.setDate(x.getDate() + off); return isoLok(x); }
const el = id => document.getElementById(id);
const val = id => { const e = el(id); return e ? String(e.value).trim() : ""; };

/* ---------- sesija ---------- */
const SES_K = "oruzarna_sesija_v1", OTV_K = "oruzarna_otvori_v1";
let SES = null;
/* Prijava spremljena na uređaju; null kad je nema. Ista je za sve kartice aplikacije u ovom pregledniku. */
function procitajSes(){ try{ return JSON.parse(localStorage.getItem(SES_K) || "null"); }catch(e){ return null; } }
/* Radi li spremnik na ovom uređaju (u nekim privatnim prozorima ne radi): tada prijava živi samo u ovoj kartici. */
const SES_TRAJNO = (() => { try{ localStorage.setItem("oruzarna_proba", "1"); localStorage.removeItem("oruzarna_proba"); return true; }catch(e){ return false; } })();
function ucitajSes(){ SES = procitajSes(); }
function spremiSes(s){
  SES = s;
  try{ if(s) localStorage.setItem(SES_K, JSON.stringify(s)); else localStorage.removeItem(SES_K); }catch(e){}
}
function izOdgovora(t){
  // istek po satu ovog uređaja (expires_in): sat koji kasni ili žuri ne skraćuje prijavu ni ne tjera na stalno osvježavanje
  const za = Number(t.expires_in), sad = Math.floor(Date.now() / 1000);
  return {access_token: t.access_token, refresh_token: t.refresh_token,
          expires_at: za > 0 ? sad + za : (Number(t.expires_at) || sad + 3600)};
}
/* Koju verziju baze (supabase/schema.sql, postavka verzija_sheme) ova aplikacija treba. */
const SHEMA_TREBA = 20261257;

/* Tko je prijavljen na ovom uređaju (iz žetona sesije), i kad nema veze s bazom. */
function korisnikIz(s){
  try{ return JSON.parse(atob(s.access_token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/"))).sub || null; }catch(e){ return null; }
}
const korisnikIzSesije = () => korisnikIz(SES);
/* Od dvije prijave istog člana novija je ona koja kasnije istječe (osvježena je poslije). */
const novijaSes = (a, b) => !a ? b : !b ? a : (Number(b.expires_at) > Number(a.expires_at) ? b : a);
function mreznaGreska(){ const e = new Error("Nema veze s poslužiteljem. Provjeri mrežu i pokušaj ponovno."); e.mreza = true; return e; }
/* Slab signal: zahtjev koji ne stigne na vrijeme prekida se i vodi kao "nema veze". Na početak odgovora čeka se 12 s
   (čitanje) ili 25 s (spremanje); tijelo smije stizati i dulje (velika tablica na slabom signalu), ali ne smije toliko
   zastati. Spremanje koje pukne usput možda je ipak stiglo do baze, pa poruka kaže da se provjeri.
   Vraća odgovor i cijelo tijelo kao tekst. Testovi skraćuju čekanje preko CEKANJE. */
const CEKANJE = Object.assign({citanje: 12000, spremanje: 25000, slanje: 90000}, window.CEKANJE || {});
function prekinutoSpremanje(){
  const g = new Error("Odgovor nije stigao. Možda je ipak spremljeno. Osvježi i provjeri prije novog pokušaja."); g.mreza = true; return g;
}
async function dohvatiNaVrijeme(url, opc, spremanje, cekaj){
  const rok = cekaj || (spremanje ? CEKANJE.spremanje : CEKANJE.citanje), kontrola = new AbortController();
  let sat = setTimeout(() => kontrola.abort(), rok);
  try{
    const r = await fetch(url, Object.assign({}, opc, {signal: kontrola.signal}));
    let tekst = "";
    if(r.body && r.body.getReader && window.TextDecoder){
      const citac = r.body.getReader(), dek = new TextDecoder();
      for(;;){
        clearTimeout(sat); sat = setTimeout(() => kontrola.abort(), rok);   // dok podaci stižu, čeka se dalje
        const {done, value} = await citac.read();
        if(done) break;
        tekst += dek.decode(value, {stream: true});
      }
      tekst += dek.decode();
    }else tekst = await r.text();
    return {r, tekst};
  }
  catch(e){ throw spremanje && navigator.onLine !== false ? prekinutoSpremanje() : mreznaGreska(); }
  finally{ clearTimeout(sat); }
}
/* JSON iz odgovora. Uspješan odgovor koji se ne da pročitati prekinut je usput (veza je pukla): vrijedi kao bez veze,
   da prazan popis ne zamijeni podatke na zaslonu i na uređaju. */
function procitajJson(r, tekst, spremanje){
  if(!tekst) return null;
  try{ return JSON.parse(tekst); }
  catch(e){ if(r.ok) throw spremanje ? prekinutoSpremanje() : mreznaGreska(); return null; }
}
function nijePrijavljen(){ const e = new Error("401"); e.odjava = true; return e; }
/* Odgovor stigao za člana koji se u ovoj kartici u međuvremenu odjavio (pa se prijavio drugi): ne vrijedi i ne javlja se. */
function zastarjelo(){ const e = new Error("Prijava se u međuvremenu promijenila."); e.zastarjelo = true; return e; }
/* Supabase privremeno ne odgovara (502, 503, 504, npr. kratki prekid ili ponovno pokretanje baze): isto kao bez veze,
   pa aplikacija radi sa spremljenim podacima. Spremanje je možda ipak prošlo, pa tada poruka kaže da se provjeri. */
const PREKID_POSLUZITELJA = [502, 503, 504];
const nedostupno = spremanje => spremanje ? prekinutoSpremanje() : mreznaGreska();

function porukaPrijave(t, status){
  const kod = t && (t.error_code || t.code), tekst = t && (t.msg || t.message || t.error_description || t.error) || "";
  if(kod === "invalid_credentials" || /invalid login/i.test(tekst)) return "E-pošta ili lozinka nisu točni.";
  if(kod === "weak_password") return "Lozinka je preslaba. Neka ima barem 10 znakova.";
  if(kod === "same_password") return "Nova lozinka je ista kao stara.";
  if(kod === "email_not_confirmed") return "Adresa e-pošte još nije potvrđena. Javi oružaru.";
  if(kod === "email_address_not_authorized") return "Na ovu adresu još ne možemo slati poruke. Prijavi se lozinkom ili je zatraži od oružara.";
  if(kod === "over_email_send_rate_limit" || status === 429) return "Previše poruka u kratkom vremenu. Pričekaj nekoliko minuta pa pokušaj ponovno.";
  if(kod === "otp_expired" || /expired|invalid/i.test(tekst)) return "Kod ili poveznica više ne vrijedi. Zatraži novu.";
  if(kod === "otp_disabled" && /signups? not allowed/i.test(tekst)) return "Ova adresa nije na popisu članova. Javi oružaru.";
  if(kod === "signup_disabled" || kod === "otp_disabled") return "Prijava e-poštom nije uključena. Javi oružaru.";
  if(kod === "validation_failed" || /valid email/i.test(tekst)) return "Adresa e-pošte nije ispravna.";
  return tekst || ("Prijava nije uspjela (" + status + ").");
}
async function authPoziv(put, tijelo, tok, metoda){
  let r;
  const zagl = {"Content-Type": "application/json", "apikey": KLJUC};
  if(tok) zagl.Authorization = "Bearer " + tok;
  // i prijava odustaje kad odgovor ne stiže: osvježavanje nakon 12 s (dotad čeka svaki zahtjev), ostalo nakon 25 s
  const o = await dohvatiNaVrijeme(BAZA + "/auth/v1/" + put, {method: metoda || "POST", headers: zagl, body: JSON.stringify(tijelo || {})},
    false, /^token\?grant_type=refresh_token/.test(put) ? CEKANJE.citanje : CEKANJE.spremanje);
  r = o.r;
  // prekinut odgovor nije odbijena prijava: bez ovoga bi osvježavanje s pola odgovora odjavilo člana
  const t = procitajJson(r, o.tekst, false);
  if(!r.ok){ const g = new Error(porukaPrijave(t, r.status)); g.status = r.status; throw g; }
  if(/^(token|verify)/.test(put) && !(t && t.access_token)) throw mreznaGreska();
  return t;
}
/* Osvježavanje prijave (korak 29 plana). Supabase žeton za osvježavanje prima jednom: kad kartica koja je dugo bila
   u pozadini pošalje stari žeton, Supabase zatvori prijavu na svim karticama. Zato kartice osvježavaju jedna po jedna
   (Web Locks), a svaka prije toga preuzme prijavu koju je druga kartica u međuvremenu osvježila i spremila.
   Prekid ili preopterećenje Supabasea (bez veze, 5xx, 429) ne odjavljuje: prijava ostaje, aplikacija radi sa spremljenim
   podacima i pokušava ponovno. Odjavljuje samo kad Supabase odbije žeton, i to tek kad ni druga kartica nema noviji. */
let OSVJ = null;
function osvjeziSes(odbijen){
  if(!SES || !SES.refresh_token) return Promise.reject(nijePrijavljen());
  if(!OSVJ){
    const posao = () => osvjeziJednom(odbijen || SES.access_token);
    let p;
    if(navigator.locks && navigator.locks.request){
      // druga kartica može ključ držati i dulje (npr. zamrznuta usred osvježavanja): nakon roka osvježava se bez njega,
      // a Supabase tada objema vrati isti žeton (prethodni žeton smije se poslati još jednom)
      const k = new AbortController(), sat = setTimeout(() => k.abort(), CEKANJE.citanje + 3000);
      p = navigator.locks.request("oruzarna_prijava", {signal: k.signal}, () => { clearTimeout(sat); return posao(); })
        .catch(e => { if(k.signal.aborted && e && e.name === "AbortError") return posao(); throw e; });
    }else p = posao();
    OSVJ = p.finally(() => { OSVJ = null; });
  }
  return OSVJ;
}
/* Supabase je prijavu stvarno odbio (400, 401, 403). Sve ostalo je privremeno i ne odjavljuje: bez veze, prekinut
   odgovor, 409 kad dvije kartice osvježavaju u isti čas, 429, 5xx. */
const odbijenaPrijava = e => [400, 401, 403].includes(e && e.status);
async function osvjeziJednom(odbijen){
  if(!SES) throw nijePrijavljen();
  const ja = korisnikIz(SES), sp = procitajSes();
  // u spremniku više nije ova prijava: odjava ili drugi član u drugoj kartici (ova se upravo učitava ispočetka)
  if(SES_TRAJNO && !(sp && korisnikIz(sp) === ja)){ SES = null; throw nijePrijavljen(); }
  SES = novijaSes(SES, sp);
  // druga kartica je u međuvremenu osvježila prijavu, a njezin žeton još vrijedi
  if(SES.access_token !== odbijen && SES.expires_at - Date.now() / 1000 >= 60) return;
  const stari = SES.refresh_token;
  try{
    const nova = izOdgovora(await authPoziv("token?grant_type=refresh_token", {refresh_token: stari}));
    if(!SES) throw nijePrijavljen();   // odjava dok je osvježavanje trajalo: prijava se ne vraća
    if(korisnikIz(SES) !== ja) throw zastarjelo();   // u ovoj kartici se u međuvremenu prijavio drugi član
    // u spremnik se piše samo ako je u njemu još prijava istog člana (inače bi se vratila odjava ili prepisao drugi član)
    const sad = procitajSes();
    if(SES_TRAJNO && !(sad && korisnikIz(sad) === ja)){ SES = null; throw nijePrijavljen(); }
    if(novijaSes(nova, sad) === nova) spremiSes(nova); else SES = sad;
  }catch(e){
    if(e.odjava || e.zastarjelo) throw e;
    if(!odbijenaPrijava(e)) throw mreznaGreska();
    if(!SES || korisnikIz(SES) !== ja) throw zastarjelo();   // novog člana u ovoj kartici odbijen stari žeton ne odjavljuje
    // odbijen je žeton koji je druga kartica upravo zamijenila: vrijedi njezin
    const n = procitajSes();
    if(n && n.refresh_token && n.refresh_token !== stari && korisnikIz(n) === ja){ SES = n; return; }
    // briše se samo ova prijava; prijava drugog člana iz druge kartice ostaje
    if(!n || n.refresh_token === stari) spremiSes(null); else SES = null;
    throw nijePrijavljen();
  }
}
/* Tablet u stanici (korak 30): dok član radi na tabletu, zahtjevi idu s njegovom kratkom prijavom. Ona je samo u
   memoriji (u spremniku ostaje prijava tableta) i odjavljuje se kad član završi (stanica.js). */
let SES_KAO = null;
const PRIJAVA_CLANA_ISTEKLA = "Prijava člana na tabletu je istekla. Odaberi se ponovno.";
async function osvjeziKao(){
  const stara = SES_KAO;
  try{
    const nova = izOdgovora(await authPoziv("token?grant_type=refresh_token", {refresh_token: stara.refresh_token}));
    if(SES_KAO === stara) SES_KAO = nova;
  }catch(e){
    if(!odbijenaPrijava(e)) throw mreznaGreska();
    if(SES_KAO === stara) zavrsiNaStanici(PRIJAVA_CLANA_ISTEKLA);
    throw new Error(PRIJAVA_CLANA_ISTEKLA);
  }
}
async function token(){
  if(SES_KAO){ if(SES_KAO.expires_at - Date.now() / 1000 < 60) await osvjeziKao(); return SES_KAO.access_token; }
  if(!SES) throw nijePrijavljen();
  if(SES.expires_at - Date.now() / 1000 < 60) await osvjeziSes(SES.access_token);
  return SES.access_token;
}

/* ---------- baza (Supabase Data API) ---------- */
function porukaBaze(t, status){
  const kod = t && t.code, tekst = t && t.message || "";
  if(kod === "23505"){
    if(/zaduzenja_jedno_aktivno/.test(tekst + " " + (t.details || ""))) return "Taj komad je upravo izdan nekome drugom. Osvježi i pogledaj kod koga je.";
    if(/oprema_pkey|duplicate key value violates unique constraint "oprema/.test(tekst)) return "Ta oznaka već postoji. Broj se ne reciklira.";
    return "Takav zapis već postoji.";
  }
  if(kod === "23503") return "Nepoznata zona, kategorija ili oznaka opreme.";
  if(kod === "23514" || kod === "22P02" || kod === "22007" || kod === "22008") return "Neki podatak nije u ispravnom obliku. Provjeri oznaku, datume i brojeve.";
  if(kod === "42501" || status === 403) return "Nemaš ovlasti za ovu radnju.";
  return tekst || ("Greška " + status);
}
async function rest(put, opc, ponovi){
  opc = opc || {};
  const tk = await token(), spremanje = !opc.citanje && (opc.method || "GET") !== "GET";
  const {r, tekst} = await dohvatiNaVrijeme(BAZA + "/rest/v1/" + put, {
      method: opc.method || "GET",
      headers: Object.assign({"apikey": KLJUC, "Authorization": "Bearer " + tk, "Content-Type": "application/json"}, opc.headers || {}),
      body: opc.body !== undefined ? JSON.stringify(opc.body) : undefined}, spremanje);
  if(r.status === 401 && ponovi !== false){ await (SES_KAO ? osvjeziKao() : osvjeziSes(tk)); return rest(put, opc, false); }
  if(r.status === 401){ if(SES_KAO){ zavrsiNaStanici(PRIJAVA_CLANA_ISTEKLA); throw new Error(PRIJAVA_CLANA_ISTEKLA); } throw nijePrijavljen(); }
  if(PREKID_POSLUZITELJA.includes(r.status)) throw nedostupno(spremanje);
  const t = procitajJson(r, tekst, spremanje);
  if(!r.ok){ const g = new Error(porukaBaze(t, r.status)); g.status = r.status; throw g; }
  return t;
}
/* RPC-ovi koji samo čitaju idu kao čitanje: kraće čekanje i poruka "nema veze", a ne "provjeri je li se spremilo". */
const RPC_CITANJE = new Set(["moj_profil", "moj_racun_iskljucen", "vani", "clanovi_za_blagajnu", "stanje"]);
/* Radnja se ne knjiži dvaput (korak 65): uz ove radnje ide ključ od otvorenog lista, imena radnje i onoga što se šalje.
   Isti obrazac poslan ponovno (npr. nakon izgubljenog odgovora) ima isti ključ, pa ga baza ne knjiži drugi put. */
const RPC_JEDNOM = new Set(["blagajna_upis", "izdaj_robu", "primi_robu", "prijavi_dogadaj", "upisi_servis"]);
let LIST_KLJUC = "";
async function kljucRadnje(ime, arg){
  // prilog (račun, dokument) nije dio ključa: ponovno slanje ga može prenijeti pod drugim imenom, a radnja je ista.
  // Izvan obrasca (bez otvorenog lista) svaka radnja dobiva svoj ključ, da se dvije namjerne ne stope u jednu.
  const {p_racun, p_dokument, ...bez} = arg || {};
  const t = new TextEncoder().encode((LIST_KLJUC || "pogled-" + Date.now() + "-" + Math.random()) + "|" + ime + "|" + JSON.stringify(bez));
  try{ return [...new Uint8Array(await crypto.subtle.digest("SHA-256", t))].map(b => b.toString(16).padStart(2, "0")).join(""); }
  catch(e){ return null; }   // bez crypto.subtle (stari preglednik): radnja ide bez ključa, kao prije
}
const rpc = async (ime, arg) => {
  if(RPC_JEDNOM.has(ime) && !(arg && arg.p_kljuc)){ const k = await kljucRadnje(ime, arg); if(k) arg = Object.assign({}, arg, {p_kljuc: k}); }
  return rest("rpc/" + ime, {method: "POST", body: arg || {}, citanje: RPC_CITANJE.has(ime)});
};
/* Poziv Edge Functiona (supabase/functions), s prijavom korisnika. */
async function funkcija(ime, tijelo, ponovi){
  const tk = await token();
  const {r, tekst} = await dohvatiNaVrijeme(BAZA + "/functions/v1/" + ime, {method: "POST",
    headers: {"apikey": KLJUC, "Authorization": "Bearer " + tk, "Content-Type": "application/json"}, body: JSON.stringify(tijelo || {})}, true);
  if(r.status === 401 && ponovi !== false){ await (SES_KAO ? osvjeziKao() : osvjeziSes(tk)); return funkcija(ime, tijelo, false); }
  const t = procitajJson(r, tekst, true);
  // 502 s porukom naše funkcije (oznaka izvor) nije prekid Supabasea: poruka ide članu kakva jest
  if(PREKID_POSLUZITELJA.includes(r.status) && !(t && t.izvor)) throw nedostupno(true);
  if(!r.ok){ const g = new Error(t && t.message ? t.message : porukaBaze(t, r.status)); g.status = r.status; throw g; }
  return t;
}
const upisi = (tablica, redovi) => rest(tablica, {method: "POST", body: redovi, headers: {"Prefer": "return=minimal"}});
const izmijeni = (tablica, stupac, id, polja) =>
  rest(tablica + "?" + stupac + "=eq." + encodeURIComponent(id), {method: "PATCH", body: polja, headers: {"Prefer": "return=minimal"}});
const obrisi = (tablica, id) => rest(tablica + "?id=eq." + encodeURIComponent(id), {method: "DELETE"});
/* Čita sve redove, stranicu po stranicu (Data API vraća najviše 1000 odjednom). */
async function sve(tablica, upit){
  const N = 1000, out = [];
  for(let od = 0; ; od += N){
    const dio = await rest(tablica + "?" + upit, {headers: {"Range-Unit": "items", "Range": od + "-" + (od + N - 1)}}) || [];
    out.push(...dio);
    if(dio.length < N) break;
  }
  return out;
}
