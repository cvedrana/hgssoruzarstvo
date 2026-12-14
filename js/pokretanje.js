"use strict";
/* Pokretanje aplikacije. Učitava se zadnja. */

/* ---------- pokretanje ---------- */
document.addEventListener("keydown", e => {
  if(e.key === "Escape") zatvoriList();
  // Tab kruži unutar otvorenog lista, ne odlazi na stranicu iza njega
  if(e.key === "Tab" && el("ov").classList.contains("on")){
    const f = [...el("sheet").querySelectorAll('a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex="0"]')]
      .filter(x => x.offsetParent !== null);
    if(!f.length) return;
    const a = document.activeElement, prvi = f[0], zadnji = f[f.length - 1];
    if(!el("sheet").contains(a)){ e.preventDefault(); prvi.focus(); }
    else if(e.shiftKey && (a === prvi || !f.includes(a) && a.matches(".sheet-h h3"))){ e.preventDefault(); zadnji.focus(); }
    else if(!e.shiftKey && a === zadnji){ e.preventDefault(); prvi.focus(); }
  }
});
document.addEventListener("visibilitychange", () => {
  if(!document.hidden && JA && Date.now() - ZADNJE_UCITANO > 60000 && !el("ov").classList.contains("on"))
    osvjezi().catch(() => {});
});
// prijava je zajednička svim karticama: kad je druga kartica osvježi, ova preuzme novu, a kad se u drugoj kartici
// odjavi ili prijavi netko drugi, ova se učita ispočetka (ne ostaje na podacima prethodnog člana)
window.addEventListener("storage", e => {
  // zadužnica u pripremi iz druge kartice istog člana (korak 63): obje kartice imaju isti popis
  if(e.key === KOS_K){
    try{ const s = JSON.parse(e.newValue || "null"); if(JA && s && s.za === JA.id && Array.isArray(s.a)){ KOS = s.a; render(); } }catch(err){}
    return;
  }
  if(!SES || (e.key !== SES_K && e.key !== null)) return;
  const s = procitajSes();
  if(s && korisnikIz(s) === korisnikIzSesije()){ SES = novijaSes(SES, s); return; }
  // dok se stranica učitava (na slabom signalu i nekoliko sekundi), stara ne smije ništa spremiti ni poslati
  SES = null; JA = null;
  location.reload();
});
// veza se vratila: svježi podaci umjesto spremljenih
window.addEventListener("online", () => { if(JA && BEZ_VEZE) osvjezi().catch(() => {}); });
// događaj "online" ne stiže pouzdano na svakom uređaju, pa se bez veze pokušava i sam, svakih 20 sekundi
// (ne dok prethodno učitavanje još traje: na slabom signalu inače se gomilaju)
setInterval(() => { if(JA && BEZ_VEZE && !UCITAVA && navigator.onLine !== false && !document.hidden) osvjezi().catch(() => {}); }, 20000);
// tablet u stanici osvježava pregled svakih par minuta (kad nitko ne radi u listu)
setInterval(() => {
  if(jeStanica() && !document.hidden && !UCITAVA && !el("ov").classList.contains("on") && Date.now() - ZADNJE_UCITANO > 170000) osvjezi().catch(() => {});
}, 30000);
window.addEventListener("hashchange", () => {
  const p = new URLSearchParams(location.hash.replace(/^#/, ""));
  if(!(p.get("o") || p.get("m") || p.get("t"))) return;
  const c = p.get("t") ? "t:" + p.get("t") : p.get("m") ? "m:" + p.get("m") : "o:" + ocistiKod(p.get("o"));
  // na prijavi ili dok se učitava: odredište se otvara nakon prijave
  if(!JA || prvaLozinka()){ povNakon(() => { try{ localStorage.setItem(OTV_K, c); }catch(e){} }); return; }
  povNakon(() => otvoriOdrediste(c));
});

try{ history.scrollRestoration = "manual"; }catch(e){}
toastHr();   // područje za poruke postoji od početka, pa čitač zaslona čuje i prvu poruku
kosUcitaj();
povSkladi();   // nakon ponovnog učitavanja: koraci iz prošlog učitavanja vraćaju se, aplikacija kreće s Početne
ucitajSes();
const PORUKA_ADRESE = procitajAdresu();
if(PORUKA_ADRESE && POSTAVLJENO) prikaziPrijavu(PORUKA_ADRESE); else start();
