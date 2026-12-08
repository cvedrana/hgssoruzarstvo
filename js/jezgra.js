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
function addM(isoD, m){
  if(!isoD) return null;
  const x = d(isoD), uk = x.getMonth() + m, g = x.getFullYear() + Math.floor(uk / 12), mj = ((uk % 12) + 12) % 12;
  const pr = (g % 4 === 0 && (g % 100 !== 0 || g % 400 === 0));
  const uMj = [31, pr ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][mj];
  return isoLok(new Date(g, mj, Math.min(x.getDate(), uMj)));
}
const el = id => document.getElementById(id);
const val = id => { const e = el(id); return e ? String(e.value).trim() : ""; };

/* ---------- sesija ---------- */
const SES_K = "oruzarna_sesija_v1", OTV_K = "oruzarna_otvori_v1";
let SES = null;
function ucitajSes(){ try{ SES = JSON.parse(localStorage.getItem(SES_K) || "null"); }catch(e){ SES = null; } }
function spremiSes(s){
  SES = s;
  try{ if(s) localStorage.setItem(SES_K, JSON.stringify(s)); else localStorage.removeItem(SES_K); }catch(e){}
}
function izOdgovora(t){
  return {access_token: t.access_token, refresh_token: t.refresh_token,
          expires_at: t.expires_at || Math.floor(Date.now() / 1000) + (Number(t.expires_in) || 3600)};
}
/* Koju verziju baze (supabase/schema.sql, postavka verzija_sheme) ova aplikacija treba. */
const SHEMA_TREBA = 20261225;

/* Tko je prijavljen na ovom uređaju (iz žetona sesije), i kad nema veze s bazom. */
function korisnikIzSesije(){
  try{ return JSON.parse(atob(SES.access_token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/"))).sub || null; }catch(e){ return null; }
}
function mreznaGreska(){ const e = new Error("Nema veze s poslužiteljem. Provjeri mrežu i pokušaj ponovno."); e.mreza = true; return e; }
/* Slab signal: zahtjev koji ne stigne na vrijeme prekida se i vodi se kao "nema veze". Čitanje čeka 12 s, spremanje 25 s
   (ono je možda ipak stiglo do baze, pa poruka kaže da se provjeri prije ponovnog pokušaja). Testovi skraćuju preko CEKANJE. */
const CEKANJE = Object.assign({citanje: 12000, spremanje: 25000}, window.CEKANJE || {});
async function dohvatiNaVrijeme(url, opc, spremanje){
  const kontrola = new AbortController(), sat = setTimeout(() => kontrola.abort(), spremanje ? CEKANJE.spremanje : CEKANJE.citanje);
  try{ return await fetch(url, Object.assign({}, opc, {signal: kontrola.signal})); }
  catch(e){
    if(kontrola.signal.aborted && spremanje){
      const g = new Error("Veza je prespora pa odgovor nije stigao. Prije ponovnog pokušaja osvježi i provjeri je li se spremilo."); g.mreza = true; throw g; }
    throw mreznaGreska();
  }
  finally{ clearTimeout(sat); }
}
function nijePrijavljen(){ const e = new Error("401"); e.odjava = true; return e; }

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
  try{ r = await fetch(BAZA + "/auth/v1/" + put, {method: metoda || "POST", headers: zagl, body: JSON.stringify(tijelo || {})}); }
  catch(e){ throw mreznaGreska(); }
  let t = null; try{ const x = await r.text(); t = x ? JSON.parse(x) : null; }catch(e){}
  if(!r.ok){ const g = new Error(porukaPrijave(t, r.status)); g.status = r.status; throw g; }
  return t;
}
let OSVJ = null;
function osvjeziSes(){
  if(!SES || !SES.refresh_token) return Promise.reject(nijePrijavljen());
  if(!OSVJ) OSVJ = (async () => {
    try{
      const t = await authPoziv("token?grant_type=refresh_token", {refresh_token: SES.refresh_token});
      spremiSes(izOdgovora(t));
    }catch(e){
      if(e.mreza) throw e;
      spremiSes(null); throw nijePrijavljen();
    }finally{ OSVJ = null; }
  })();
  return OSVJ;
}
async function token(){
  if(!SES) throw nijePrijavljen();
  if(SES.expires_at - Date.now() / 1000 < 60) await osvjeziSes();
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
  const tk = await token();
  const r = await dohvatiNaVrijeme(BAZA + "/rest/v1/" + put, {
      method: opc.method || "GET",
      headers: Object.assign({"apikey": KLJUC, "Authorization": "Bearer " + tk, "Content-Type": "application/json"}, opc.headers || {}),
      body: opc.body !== undefined ? JSON.stringify(opc.body) : undefined}, (opc.method || "GET") !== "GET");
  if(r.status === 401 && ponovi !== false){ await osvjeziSes(); return rest(put, opc, false); }
  if(r.status === 401) throw nijePrijavljen();
  let t = null; try{ const x = await r.text(); t = x ? JSON.parse(x) : null; }catch(e){}
  if(!r.ok){ const g = new Error(porukaBaze(t, r.status)); g.status = r.status; throw g; }
  return t;
}
const rpc = (ime, arg) => rest("rpc/" + ime, {method: "POST", body: arg || {}});
/* Poziv Edge Functiona (supabase/functions), s prijavom korisnika. */
async function funkcija(ime, tijelo, ponovi){
  const tk = await token();
  const r = await dohvatiNaVrijeme(BAZA + "/functions/v1/" + ime, {method: "POST",
    headers: {"apikey": KLJUC, "Authorization": "Bearer " + tk, "Content-Type": "application/json"}, body: JSON.stringify(tijelo || {})}, true);
  if(r.status === 401 && ponovi !== false){ await osvjeziSes(); return funkcija(ime, tijelo, false); }
  let t = null; try{ const x = await r.text(); t = x ? JSON.parse(x) : null; }catch(e){}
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
