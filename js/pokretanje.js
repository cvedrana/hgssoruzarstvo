"use strict";
/* Pokretanje aplikacije. Učitava se zadnja. */

/* ---------- pokretanje ---------- */
document.addEventListener("keydown", e => { if(e.key === "Escape") closeSheet(); });
document.addEventListener("visibilitychange", () => {
  if(!document.hidden && JA && Date.now() - ZADNJE_UCITANO > 60000 && !el("ov").classList.contains("on"))
    osvjezi().catch(() => {});
});
// veza se vratila: svježi podaci umjesto spremljenih
window.addEventListener("online", () => { if(JA && BEZ_VEZE) osvjezi().catch(() => {}); });
// događaj "online" ne stiže pouzdano na svakom uređaju, pa se bez veze pokušava i sam, svakih 20 sekundi
setInterval(() => { if(JA && BEZ_VEZE && navigator.onLine !== false && !document.hidden) osvjezi().catch(() => {}); }, 20000);
window.addEventListener("hashchange", () => {
  const p = new URLSearchParams(location.hash.replace(/^#/, ""));
  if(!JA || !(p.get("o") || p.get("m") || p.get("t"))) return;
  const c = p.get("t") ? "t:" + p.get("t") : p.get("m") ? "m:" + p.get("m") : "o:" + ocistiKod(p.get("o"));
  try{ history.replaceState(null, "", location.pathname + location.search); }catch(e){}
  if(prvaLozinka()){ try{ localStorage.setItem(OTV_K, c); }catch(e){} return; }
  otvoriOdrediste(c);
});

// izohipse jednom, oko kote Ivanščice u zaglavlju: vrh je oznaka ▲, a crtež se ne reže
{ const k = document.querySelector("header .kota"); if(k) k.insertAdjacentHTML("afterbegin", izohipse(7, [[0, 0, 7, 7, 10]], "xMidYMid meet")); }
kosUcitaj();
ucitajSes();
const PORUKA_ADRESE = procitajAdresu();
if(PORUKA_ADRESE && POSTAVLJENO) prikaziPrijavu(PORUKA_ADRESE); else start();
