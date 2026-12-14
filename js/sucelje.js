"use strict";
/* Pomoćno za sučelje, prijava i okvir (izbornik, crtanje kartica). */

/* ---------- pomoćno za sučelje ---------- */
let TOAST_HR = null, TOAST_HITNO = null;
/* Poruka na dnu; radnja = {t: "Poništi", f: funkcija} dodaje gumb. Čitač zaslona poruke čita sam (aria-live).
   Poruka s gumbom ne nestaje dok je na njoj pokazivač ili fokus. Vraća element poruke. */
function toastHr(){
  if(!TOAST_HR){
    TOAST_HR = document.createElement("div"); TOAST_HR.className = "toasti";
    TOAST_HR.setAttribute("role", "status"); TOAST_HR.setAttribute("aria-live", "polite");
    document.body.appendChild(TOAST_HR);
    // greška se čita odmah i samo jednom: tekst ide u zasebno, nevidljivo područje, a ne kao alert unutar područja poruka
    TOAST_HITNO = document.createElement("div"); TOAST_HITNO.className = "za-citac"; TOAST_HITNO.setAttribute("role", "alert");
    document.body.appendChild(TOAST_HITNO);
  }
  return TOAST_HR;
}
function toast(tekst, vrsta, trajanje, radnja){
  toastHr();
  const e = document.createElement("div");
  e.className = "toast" + (vrsta ? " t-" + vrsta : "") + (radnja ? " s-radnjom" : "");
  const t = document.createElement("span"); t.textContent = tekst; e.appendChild(t);
  if(vrsta === "bad"){
    t.setAttribute("aria-hidden", "true");
    const n = document.createElement("div"); n.textContent = tekst; TOAST_HITNO.replaceChildren(n);   // nov čvor: čita se i ista poruka
  }
  if(radnja){
    const b = document.createElement("button"); b.type = "button"; b.textContent = radnja.t;
    b.onclick = () => {
      if(RADNJA_TECE){ toast("Pričekaj, prethodna radnja još traje.", "warn", 1800); return; }   // gumb ostaje, pa se može ponoviti
      e.remove(); radnja.f();
    };
    e.appendChild(b);
  }
  TOAST_HR.appendChild(e);
  const traje = trajanje || (vrsta === "bad" ? 7000 : 4200);
  let sat = setTimeout(() => e.remove(), traje);
  if(radnja){
    const stani = () => clearTimeout(sat), kreni = () => { clearTimeout(sat); sat = setTimeout(() => e.remove(), traje); };
    e.addEventListener("mouseenter", stani); e.addEventListener("mouseleave", kreni);
    e.addEventListener("focusin", stani); e.addEventListener("focusout", kreni);
  }
  return e;
}
/* Natrag (Android i preglednik): zatvara otvoreni list, s druge kartice vraća na Početnu, a tek s Početne izlazi.
   Aplikacija u povijesti drži onoliko svojih koraka koliko je razina otvoreno: kartica koja nije Početna (1)
   i otvoreni list (1). Svaki korak nosi svoju dubinu (history.state.oruzarna), pa se povijest nakon svake promjene
   uskladi sa zaslonom: višak se vrati jednim skokom natrag, a manjak se doda. Dok aplikacija čeka svoj skok natrag,
   ništa ne dodaje (inače Chrome skok primijeni na krivi korak i aplikacija se zatvori). Natrag i Naprijed korisnika
   prepoznaju se po dubini koraka na koji je stigao. */
const POV = {ceka: false, nakon: null};
const povDubina = () => { const s = history.state; return s && typeof s.oruzarna === "number" ? s.oruzarna : 0; };
const povZeljena = () => JA ? (TAB !== "ploca" ? 1 : 0) + (el("ov").classList.contains("on") ? 1 : 0) : 0;
function povSkladi(){
  if(POV.ceka) return;
  let d = povDubina();
  const z = povZeljena();
  try{
    if(z < d){ POV.ceka = true; history.go(z - d); return; }
    while(d < z) history.pushState({oruzarna: ++d}, "");
  }catch(e){ POV.ceka = false; }
}
/* Poveznica unutar aplikacije (#o=…, #m=…, #t=…) doda svoj korak u povijest. Aplikacija ga prvo vrati, pa onda otvori
   odredište, da Natrag poslije ne stoji na mjestu. */
function povNakon(f){
  POV.nakon = f;
  if(POV.ceka) return;
  POV.ceka = true;
  try{ history.back(); }catch(e){ POV.ceka = false; POV.nakon = null; f(); }
}
window.addEventListener("popstate", () => {
  if(POV.ceka){
    POV.ceka = false;
    const f = POV.nakon; POV.nakon = null;
    if(f) f();
    povSkladi();
    return;
  }
  if(/(^#|&)(o|m|t)=/.test(location.hash)) return;   // poveznica: njome se bavi hashchange
  if(!JA){ povSkladi(); return; }                    // prijava: nema što zatvarati
  const d = povDubina();
  let vise = povZeljena() - d;                        // koliko je razina korisnik zatvorio
  // Natrag zatvara list; obrazac s izmjenama prvo pita (korak 63), a povijest se vrati na otvoreni list
  if(vise > 0 && el("ov").classList.contains("on") && (listPromijenjen() || el("odbaci_izmjene"))){ zatvoriList(); povSkladi(); return; }
  if(vise > 0 && el("ov").classList.contains("on")){ ugasiKameru(); el("ov").classList.remove("on"); vise--; }
  if(vise > 0 && TAB !== "ploca"){ TAB = "ploca"; render(); window.scrollTo(0, 0); }                             // Natrag vraća na Početnu
  povSkladi();                                         // Naprijed ili nesklad: povijest se vrati na stanje zaslona
});
/* Fokus u listu: kad se list otvori, fokus ide na njegov naslov (čitač zaslona čuje o čemu je), Tab kruži unutar
   lista (pokretanje.js), a kad se list zatvori, fokus se vraća na gumb ili redak koji ga je otvorio.
   Obrazac koji odmah fokusira polje to radi nakon list(), pa polje ostaje u fokusu. */
let LIST_FOKUS = null;
function list(html){
  if(!el("ov").classList.contains("on")){
    const a = document.activeElement;
    LIST_FOKUS = a && a !== document.body && !el("sheet").contains(a) ? a : null;
  }
  ugasiKameru(); el("sheet").innerHTML = html; el("ov").classList.add("on");
  LIST_KLJUC = Date.now() + "-" + Math.random().toString(36).slice(2);   // novi list, nova radnja (korak 65)
  const b = el("sheet").querySelector(".sheet-b"); if(b) b.scrollTop = 0;
  popuniSlikeZad();
  datumiHr(el("sheet"));
  povSkladi();
  LIST_STANJE = stanjeObrasca();   // korak 63: s čime je obrazac otvoren, da se pri zatvaranju vidi je li išta mijenjano
  const h = el("sheet").querySelector(".sheet-h h3");
  if(h && !h.id) h.id = "sheet-naslov";
  if(h) el("sheet").setAttribute("aria-labelledby", h.id); else el("sheet").removeAttribute("aria-labelledby");
  if(h){ h.tabIndex = -1; try{ h.focus({preventScroll: true}); }catch(e){} }
}
/* Pitanje prije zatvaranja obrasca s izmjenama (korak 63): ×, dodir izvan lista i Esc ne bacaju upisano bez pitanja.
   Gumbi Odustani i Spremi zatvaraju bez pitanja (to je odluka korisnika). */
let LIST_STANJE = null;
const stanjeObrasca = () => [...el("sheet").querySelectorAll("input, select, textarea")].filter(x => x.type !== "hidden")
  .map(x => x.type === "checkbox" || x.type === "radio" ? x.checked : x.type === "file" ? x.files.length : x.value).join("\u0001");
const listPromijenjen = () => el("ov").classList.contains("on") && LIST_STANJE !== null && stanjeObrasca() !== LIST_STANJE;
let LIST_POLJE = null;   // polje u kojem se pisalo: nakon „Nastavi uređivati“ fokus se vraća na njega
function zatvoriList(){
  if(el("odbaci_izmjene")){ nastaviUredivati(); return; }   // pitanje je već otvoreno: Esc ili × znači „nastavi“
  if(listPromijenjen()){
    const b = el("sheet").querySelector(".sheet-b");
    if(b){
      const a = document.activeElement; LIST_POLJE = a && el("sheet").contains(a) && a.matches("input, select, textarea") ? a : null;
      b.insertAdjacentHTML("afterbegin", `<div class="note w" id="odbaci_izmjene" role="alert"><b>Izmjene nisu spremljene.</b> Želiš li ih odbaciti?
        <div class="acts" style="margin-top:8px"><button type="button" class="btn sm alt" onclick="nastaviUredivati()">Nastavi uređivati</button>
        <button type="button" class="btn sm dgr" onclick="closeSheet()">Odbaci izmjene</button></div></div>`);
      b.scrollTop = 0; el("odbaci_izmjene").querySelector("button").focus();   // prvi je „Nastavi“: Enter ne baca upisano
      return;
    }
  }
  closeSheet();
}
function nastaviUredivati(){
  const n = el("odbaci_izmjene"); if(n) n.remove();
  const f = LIST_POLJE && document.contains(LIST_POLJE) ? LIST_POLJE : el("sheet").querySelector("input:not([type=hidden]), select, textarea");
  LIST_POLJE = null; if(f) try{ f.focus(); }catch(e){}
}
function closeSheet(){
  LIST_KLJUC = "";   // radnja izvan obrasca nije nastavak zadnjeg obrasca (korak 65)
  const bio = el("ov").classList.contains("on");
  ugasiKameru(); el("ov").classList.remove("on");
  try{ CEKA_OBRAZAC = null; }catch(e){}   // tko odustane od „Tko si?“, obrazac ne čeka sljedećeg člana
  povSkladi();
  if(!bio) return;
  const f = LIST_FOKUS; LIST_FOKUS = null;
  if(f && document.contains(f) && f.offsetParent !== null) try{ f.focus({preventScroll: true}); }catch(e){}
}
/* Datum riječima uz polje za datum, kad mobitel nije na hrvatskom: izbornik datuma tada piše po pravilima mobitela
   (npr. 12/09/2026), pa se ispod piše "srijeda, 9. prosinca 2026.". */
const HR_JEZIK = /^(hr|bs|sr)/i.test(navigator.language || "");
function datumiHr(korijen){
  if(HR_JEZIK || !korijen) return;
  korijen.querySelectorAll('input[type="date"]').forEach(p => {
    if(p.dataset.hr) return;
    p.dataset.hr = "1";
    const s = document.createElement("small"); s.className = "dat-hr"; s.setAttribute("aria-hidden", "true");
    const piši = () => { const v = p.value; s.textContent = v ? new Date(v + "T12:00:00").toLocaleDateString("hr-HR", {weekday: "long", day: "numeric", month: "long", year: "numeric"}) : ""; };
    p.insertAdjacentElement("afterend", s); p.addEventListener("input", piši); p.addEventListener("change", piši); piši();
  });
}
const glava = (kod, naslov) => `<div class="sheet-h"><div>${kod ? `<div class="code">${esc(kod)}</div>` : ""}<h3 id="sheet-naslov">${esc(naslov)}</h3></div>
  <button class="x" onclick="zatvoriList()" aria-label="Zatvori">&times;</button></div>`;
/* bezMreze: radnja radi i bez veze (npr. odjava), pa gumb ne kaže da čeka vezu */
function potvrdi(naslov, tekst, oznakaDa, naDa, opasno, bezMreze){
  list(`${glava("", naslov)}
    <div class="sheet-b">
      <div class="note${opasno ? " d" : ""}">${esc(tekst)}</div>
      <div class="acts">
        <button class="btn ${opasno ? "dgr" : ""}${bezMreze ? " bez-mreze" : ""}" id="pot_da">${esc(oznakaDa)}</button>
        <button class="btn alt" onclick="closeSheet()">Odustani</button></div>
    </div>`);
  el("pot_da").onclick = () => { closeSheet(); naDa(); };
}
/* Greška uz polje: zlatna poruka ispod polja, polje označeno (aria-invalid, aria-describedby) i u fokusu.
   Poruka nestaje čim se polje promijeni. Ako polja nema (obrazac nije otvoren), poruka ide na dno. */
let GRESKA_N = 0;
function greskaPolja(polje, poruka){
  const p = typeof polje === "string" ? el(polje) : polje;
  if(!p){ toast(poruka, "warn"); return; }
  makniGresku(p);   // ista greška dvaput: jedna poruka i jedan par slušatelja
  const f = p.closest(".f, .pov-st") || p.parentNode;
  let g = f.querySelector(".polje-gr");
  if(!g){
    g = document.createElement("div"); g.className = "polje-gr"; g.setAttribute("role", "alert");
    g.id = (p.id || "polje-" + (++GRESKA_N)) + "_gr";
    if(f.classList.contains("pov-st")) f.appendChild(g); else p.insertAdjacentElement("afterend", g);
  }
  g.textContent = poruka;
  const prije = (p.getAttribute("aria-describedby") || "").split(" ").filter(x => x && x !== g.id);
  p.setAttribute("aria-invalid", "true");
  p.setAttribute("aria-describedby", [...prije, g.id].join(" "));
  const obrazac = p.closest(".frm, .pov-st, form") || f;
  // poruka nestaje kad se polje ispravi, a i kad kvačica ili izbor u istom obrascu riješi grešku (npr. "servis više ne
  // treba", druga veličina). Tekst upisan u drugo polje ne rješava je, a ni "change" samog polja, koji nakon Entera
  // stiže tek kad polje izgubi fokus (promjena polja vidi se već kao "input").
  const drugo = ev => { const t = ev.target; if(t !== p && t.matches && t.matches("select, input[type=checkbox], input[type=radio]")) makni(); };
  const makni = () => {
    g.remove(); p.removeAttribute("aria-invalid");
    if(prije.length) p.setAttribute("aria-describedby", prije.join(" ")); else p.removeAttribute("aria-describedby");
    p.removeEventListener("input", makni); obrazac.removeEventListener("change", drugo); delete p._makniGresku;
  };
  p._makniGresku = makni;
  p.addEventListener("input", makni); obrazac.addEventListener("change", drugo);
  p.focus();
}
/* Briše grešku uz polje (i oznake za čitač zaslona) kad je kod riješi drukčije, npr. "U redu" u retku povrata. */
function makniGresku(p){ if(p && p._makniGresku) p._makniGresku(); }
function statusPill(i){ const [c, t] = statusPrikaz(i); return `<span class="pill ${c}">${esc(t)}</span>`; }
const psaPill = ps => ps ? `<span class="pill ${ps.k === "ok" ? "p-ok" : ps.k === "warn" ? "p-warn" : "p-bad"}">${esc(ps.t)}</span>` : "";
const zchip = id => { const z = zonaOd(id); return `<span class="zchip${z && !z.posudiva ? " z0" : ""}">${esc(id)}</span>`; };
const zoneOpcije = (odabrana, prazna) => (prazna ? `<option value="">${esc(prazna)}</option>` : "") +
  ZONE.map(z => `<option value="${esc(z.id)}" ${odabrana === z.id ? "selected" : ""}>${esc(z.id)} &middot; ${esc(z.n)}</option>`).join("");
const uskiZaslon = () => window.matchMedia("(max-width: 720px)").matches;

const ik = p => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
const IKONE = {
  ploca: ik('<path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/>'),
  oprema: ik('<path d="M3 7l9-4 9 4-9 4-9-4z"/><path d="M3 7v10l9 4 9-4V7"/><path d="M12 11v10"/>'),
  zaduznice: ik('<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4h6v3H9zM9 12h6M9 16h4"/>'),
  tko: ik('<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.4 3.6-8 8-8s8 3.6 8 8"/>'),
  scan: ik('<path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3M8 9v6M12 9v6M16 9v6"/>'),
  vise: `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="19" cy="12" r="1.8"/></svg>`
};

/* ---------- prijava ---------- */
function zaslon(html){
  prikazStanice();   // npr. odjava s tableta: prikaz se vraća na običan
  el("app").style.display = "none";
  const p = el("prijava"); p.style.display = "flex";
  // isti red kao u aplikaciji: znak i naziv na nebu, isti obris planine, pa sadržaj na tlu
  const g = document.querySelector(".nebo .greben");
  p.innerHTML = `<div class="prijava-nebo"><div class="prijava-glava">${logo}</div>${g ? g.outerHTML : ""}</div>${html}`;
}
const logo = `<img class="prijava-logo" src="ikone/znak-hgss.png" alt="Znak HGSS-a" width="48" height="48"><h1>Oružarstvo Zlatar Bistrica</h1>`;
function prikaziPostavljanje(){
  zaslon(`<div class="prijava-box">
    <p>Aplikacija još nije povezana s bazom. U datoteku <b>config.js</b> treba upisati adresu Supabase projekta i javni ključ.
    Upute korak po korak su u datoteci <b>POSTAVLJANJE.md</b>.</p></div>`);
}
let PRIJAVA_EMAIL = "";
function prikaziPrijavu(poruka, uspjeh, email){
  PRIJAVA_EMAIL = "";
  const v = el("view"); if(v) v.innerHTML = "";   // ništa od prethodnog korisnika ne ostaje u prikazu
  zaslon(`<form class="prijava-box" onsubmit="prijaviSe(event)">
      <p>Upiši e-poštu s kojom si na popisu članova i svoju lozinku.</p>
      ${poruka ? `<div class="prijava-err">${esc(poruka)}</div>` : ""}
      ${uspjeh ? `<div class="prijava-ok">${esc(uspjeh)}</div>` : ""}
      <label for="p_email">E-pošta</label>
      <input type="email" id="p_email" autocomplete="username" inputmode="email" autocapitalize="off" spellcheck="false" required value="${esc(email || "")}">
      <label for="p_loz">Lozinka</label>
      <input type="password" id="p_loz" autocomplete="current-password">
      <button class="btn" type="submit" id="p_gumb">Prijavi se</button>
      <div class="prijava-alt"><a href="#" onclick="traziPoveznicu();return false">Prijava bez lozinke, poveznicom na e-poštu</a></div>
    </form>`);
  const prvi = el(email ? "p_loz" : "p_email"); if(prvi) prvi.focus();
}
function prikaziKod(email, poruka){
  PRIJAVA_EMAIL = email;
  zaslon(`<form class="prijava-box" onsubmit="potvrdiKod(event)">
      ${poruka ? `<div class="prijava-err">${esc(poruka)}</div>` : ""}
      <div class="prijava-ok">Poruka je poslana na ${esc(email)}. Otvori poveznicu iz poruke na ovom uređaju.</div>
      <p>Ako se poveznica otvori u drugom pregledniku, ovdje upiši kod iz iste poruke.</p>
      <label for="p_kod">Kod iz poruke</label>
      <input type="text" id="p_kod" inputmode="numeric" autocomplete="one-time-code" spellcheck="false">
      <button class="btn" type="submit" id="p_gumb">Prijavi me kodom</button>
      <div class="prijava-alt"><a href="#" onclick="prikaziPrijavu();return false">Natrag na prijavu</a></div>
    </form>`);
  const k = el("p_kod"); if(k) k.focus();
}
async function prijaviSe(ev){
  ev.preventDefault();
  const email = val("p_email").toLowerCase(), loz = el("p_loz") ? el("p_loz").value : "", g = el("p_gumb");
  if(!email) return;
  if(!loz){ traziPoveznicu(); return; }
  if(g){ g.disabled = true; g.textContent = "Prijavljujem..."; }
  try{
    const t = await authPoziv("token?grant_type=password", {email, password: loz});
    spremiSes(izOdgovora(t));
    await start();
  }catch(e){ prikaziPrijavu(e.message, "", email); }
}
async function traziPoveznicu(){
  const email = val("p_email").toLowerCase(), g = el("p_gumb");
  if(!email){ prikaziPrijavu("Prvo upiši adresu e-pošte."); return; }
  if(g){ g.disabled = true; g.textContent = "Šaljem..."; }
  try{
    await authPoziv("otp?redirect_to=" + encodeURIComponent(ADRESA), {email, create_user: false});
    prikaziKod(email);
  }catch(e){ prikaziPrijavu(e.message, "", email); }
}
async function potvrdiKod(ev){
  ev.preventDefault();
  const kod = val("p_kod").replace(/\s+/g, ""), g = el("p_gumb");
  if(!kod) return;
  if(g){ g.disabled = true; g.textContent = "Provjeravam..."; }
  try{
    const t = await authPoziv("verify", {type: "email", email: PRIJAVA_EMAIL, token: kod});
    spremiSes(izOdgovora(t));
    await start();
  }catch(e){ prikaziKod(PRIJAVA_EMAIL, e.message); }
}
async function prikaziBezPristupa(){
  // korak 63: isključen račun dobiva svoju poruku (baza to kaže samo za vlastiti račun)
  let iskljucen = false;
  const prijava = PRIJAVA_BR;
  try{ iskljucen = !!(await rpc("moj_racun_iskljucen")); }catch(e){}
  if(prijava !== PRIJAVA_BR) return;   // u međuvremenu odjava ili prijava drugog člana
  zaslon(`<div class="prijava-box">
    ${iskljucen ? `<div class="prijava-err">Tvoj račun je isključen.</div>
    <p>Ako misliš da je to pogreška, javi se oružaru ili adminu stanice.</p>` : `<div class="prijava-err">Ova adresa e-pošte nije na popisu članova.</div>
    <p>Javi oružaru adresu s kojom se prijavljuješ, pa pokušaj ponovno kad te doda.</p>`}
    <button class="btn" onclick="start()">Pokušaj ponovno</button>
    <div class="prijava-alt"><a href="#" onclick="odjavaSad();return false">Odjava</a></div></div>`);
}
function odjava(){
  if(naStanici()){ zavrsiNaStanici("Rad člana je završen."); return; }   // na tabletu odjava člana vraća tablet
  potvrdi("Odjava", "Odjavit ćeš se s ovog uređaja.", "Odjavi me", odjavaSad, false, true);
}
async function odjavaSad(){
  const tk = SES && SES.access_token;
  try{ localStorage.removeItem(OTV_K); }catch(e){}   // poveznica koja čeka ne ostaje za sljedećeg člana na ovom uređaju
  if(SES_KAO){ authPoziv("logout?scope=local", {}, SES_KAO.access_token).catch(() => {}); SES_KAO = null; NA_STANICI.stanica = null; }
  // odjava miče obavijesti s ovog uređaja: tko se ovdje prijavi poslije, ne dobiva tuđe obavijesti
  const sub = OBAV.pretplata; OBAV.pretplata = null;
  if(sub){
    if(tk) dohvatiNaVrijeme(BAZA + "/rest/v1/rpc/makni_pretplatu", {method: "POST", headers: {"apikey": KLJUC, "Authorization": "Bearer " + tk,
      "Content-Type": "application/json"}, body: JSON.stringify({p_endpoint: sub.endpoint})}, true).catch(() => {});
    try{ Promise.resolve(sub.unsubscribe()).catch(() => {}); }catch(e){}
  }
  spremiSes(null);
  // odjavljuje samo ovaj uređaj (bez scope=local Supabase odjavi člana i na mobitelu i svim drugim uređajima),
  // a na slabom signalu aplikacija ne čeka odgovor
  if(tk) authPoziv("logout?scope=local", {}, tk).catch(() => {});
  S = {items: [], loans: [], cons: [], rokovi: [], vani: {}}; IDX = new Map(); DJECA = {}; JA = null; CL = []; KAO_CLAN = false;
  TAB = "ploca"; TABS = []; closeSheet();   // sljedeći korisnik počinje na Početnoj, a koraci u povijesti se vraćaju
  BL = {od: "", do: "", vrsta: "", clan: "", html: "", godina: ""}; DZ = {godina: "", status: "", html: ""};   // filtri blagajne i dežurstava ne prelaze na sljedećeg
  zaboraviPodatke(); zaboraviUcitavanja();
  KOS = []; KOS_ZA = "";
  try{ localStorage.removeItem(KOS_K); sessionStorage.removeItem(KOS_K); }catch(e){}   // zadužnica u pripremi ne ostaje na uređaju
  ocistiOdabir();
  prikaziPrijavu();
}
function lozinkaForm(){
  list(`${glava("", "Promjena lozinke")}
    <form class="sheet-b" onsubmit="event.preventDefault();spremiLozinku('m')">
      <div class="note">Lozinkom se prijavljuješ na bilo kojem uređaju, bez čekanja poruke e-pošte.</div>
      <div class="frm">
        <input type="email" autocomplete="username" value="${esc(JA ? JA.email : "")}" hidden>
        <div class="f full"><label for="m_loz1">Nova lozinka</label><input type="password" id="m_loz1" autocomplete="new-password">
          <div class="hint">Najmanje 10 znakova, drukčija od dosadašnje.</div></div>
        <div class="f full"><label for="m_loz2">Ponovi lozinku</label><input type="password" id="m_loz2" autocomplete="new-password"></div>
      </div>
      <div class="acts">
        <button class="btn" type="submit">Spremi lozinku</button>
        <button class="btn alt" type="button" onclick="closeSheet()">Odustani</button></div>
    </form>`);
}
/* Lozinka se mijenja kroz Edge Function clanovi: ona briše i oznaku da je lozinka početna. */
/* p = "n" (prva prijava) ili "m" (izbornik). Dok se sprema, drugi Enter ili dodir ne šalje ponovno. */
let LOZ_TECE = false;
async function spremiLozinku(p){
  if(LOZ_TECE) return;
  const a = el(p + "_loz1").value, b = el(p + "_loz2").value;
  if(a.length < 10){ greskaPolja(p + "_loz1", "Lozinka mora imati najmanje 10 znakova."); return; }
  if(a !== b){ greskaPolja(p + "_loz2", "Lozinke nisu jednake."); return; }
  const gumb = el(p + "_loz1").form && el(p + "_loz1").form.querySelector("button[type=submit]");
  LOZ_TECE = true; if(gumb) gumb.disabled = true;
  try{
    const o = await funkcija("clanovi", {akcija: "moja_lozinka", lozinka: a});
    const prva = !!(JA && JA.mora_promijeniti_lozinku);
    if(JA) JA.mora_promijeniti_lozinku = false;
    if(p === "m") closeSheet();
    // PIN za tablet postavljen je uz prijašnju lozinku, pa s njom prestaje vrijediti
    if(o && o.pin_obrisan) toast("Lozinka je spremljena. Stari PIN za tablet više ne vrijedi: novi postavi u Više, PIN za tablet u stanici.", "ok", 7000);
    else toast("Lozinka je spremljena.", "ok");
    if(prva){ render(); otvoriCekano(); }
  }catch(e){ greska(e); }
  finally{ LOZ_TECE = false; if(gumb) gumb.disabled = false; }
}
/* Prva prijava s početnom lozinkom: prije svega ostalog član postavlja svoju. */
function vPrvaLozinka(){
  return `<form class="card prva-lozinka" data-za="${esc(JA.id)}" onsubmit="event.preventDefault();spremiLozinku('n')">
    <h2>Postavi svoju lozinku</h2>
    <p class="sub">Početna lozinka služi samo za prvu prijavu. Sad postavi svoju, koju znaš samo ti.</p>
    <div class="frm">
      <div class="f full"><label for="n_email">E-pošta</label><input type="email" id="n_email" autocomplete="username" value="${esc(JA.email || "")}" readonly></div>
      <div class="f full"><label for="n_loz1">Nova lozinka</label><input type="password" id="n_loz1" autocomplete="new-password">
        <div class="hint">Najmanje 10 znakova, drukčija od početne.</div></div>
      <div class="f full"><label for="n_loz2">Ponovi lozinku</label><input type="password" id="n_loz2" autocomplete="new-password"></div>
    </div>
    <div class="acts" style="margin-top:12px"><button class="btn" type="submit">Spremi lozinku</button>
      <button class="btn alt" type="button" onclick="odjava()">Odjava</button></div>
  </form>`;
}
/* Odredište iz QR naljepnice ili poveznice čeka dok član ne postavi svoju lozinku. */
function otvoriCekano(){
  let ceka = ""; try{ ceka = localStorage.getItem(OTV_K) || ""; localStorage.removeItem(OTV_K); }catch(e){}
  otvoriOdrediste(ceka);
}
/* Pokretanje sa spremljenim podacima: poveznica s naljepnice otvara se odmah ako je komad (ili mjesto) već u njima.
   Nepoznata oznaka čeka svježe podatke, uz poruku da se otvara. */
function otvoriCekanoAkoPoznato(){
  let ceka = ""; try{ ceka = localStorage.getItem(OTV_K) || ""; }catch(e){}
  if(!ceka || prvaLozinka()) return "";
  if(ceka.startsWith("t:") || postojiKod(ceka)){ otvoriCekano(); return ceka; }
  toast("Otvaram " + ceka.slice(2) + " čim stignu svježi podaci.", "ok", 3000);
  return "";
}
/* Je li otvorena baš kartica toga komada. Obrasci otvoreni s kartice (prijava, servis, pregled, uređivanje) imaju istu
   oznaku u zaglavlju, a kartica sigurnosne opreme uz oznaku piše i „sigurnosna oprema“, pa se gleda oznaka kartice. */
const naKomadu = id => { const h = el("ov").classList.contains("on") && el("sheet").querySelector(".sheet-h[data-komad]"); return !!h && h.dataset.komad === id; };
/* Poveznica koja je čekala svježe podatke, a član je u međuvremenu otvorio drugi list: ne otvara se preko njega,
   nego se nudi u poruci, i ne ostaje na uređaju za sljedeće pokretanje ili sljedećeg člana. */
function odbaciCekano(){
  let c = ""; try{ c = localStorage.getItem(OTV_K) || ""; localStorage.removeItem(OTV_K); }catch(e){}
  if(c && !c.startsWith("t:")) toast("Poveznica " + c.slice(2) + " nije otvorena jer je otvoren drugi list.", "warn", 8000, {t: "Otvori", f: () => otvoriOdrediste(c)});
}

/* Poveznica iz e-pošte vraća korisnika na stranicu sa žetonima iza znaka #.
   QR naljepnice vode na #o=OZNAKA (komad) ili #m=MJESTO (polica, kuka), a #t=KARTICA otvara karticu. */
let PRIJAVA_IZ_POVEZNICE = null;
function ponudiPrijavuIzPoveznice(){
  const nova = PRIJAVA_IZ_POVEZNICE; PRIJAVA_IZ_POVEZNICE = null;
  if(!nova) return;
  let email = ""; try{ email = JSON.parse(atob(nova.access_token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/"))).email || ""; }catch(e){}
  potvrdi("Prijava na drugi račun", "Poveznica prijavljuje " + (email ? "račun " + email : "drugi račun") + ", a na ovom uređaju je " + (JA && JA.spol === "Z" ? "prijavljena " : "prijavljen ")
    + (JA && JA.ime ? JA.ime : "drugi član") + ". Prijavi se tim računom samo ako je poveznica tvoja.",
    "Prijavi drugi račun", () => { spremiSes(nova); location.reload(); }, true);
}
function procitajAdresu(){
  const h = location.hash.replace(/^#/, "");
  if(!h) return null;
  const p = new URLSearchParams(h);
  let ishod = null;
  if(p.get("access_token") && p.get("refresh_token")){
    const nova = izOdgovora({access_token: p.get("access_token"), refresh_token: p.get("refresh_token"),
      expires_at: Number(p.get("expires_at")) || 0, expires_in: p.get("expires_in")});
    // korak 68: poveznica s prijavom drugog računa (npr. podmetnuta ili na QR naljepnici) ne prebacuje uređaj bez pitanja
    const sad = procitajSes();
    if(sad && korisnikIz(sad) && korisnikIz(sad) !== korisnikIz(nova)) PRIJAVA_IZ_POVEZNICE = nova;
    else spremiSes(nova);
  }else if(p.get("error") || p.get("error_code")){
    ishod = porukaPrijave({error_code: p.get("error_code"), message: (p.get("error_description") || "").replace(/\+/g, " ")}, 400);
  }else if(p.get("o")){
    try{ localStorage.setItem(OTV_K, "o:" + ocistiKod(p.get("o"))); }catch(e){}
  }else if(p.get("m")){
    try{ localStorage.setItem(OTV_K, "m:" + p.get("m")); }catch(e){}
  }else if(p.get("t")){
    try{ localStorage.setItem(OTV_K, "t:" + p.get("t")); }catch(e){}
  }else return null;
  try{ history.replaceState(null, "", location.pathname + location.search); }catch(e){ location.hash = ""; }
  return ishod;
}
function otvoriOdrediste(c){
  if(!c) return;
  if(c.startsWith("t:")){ const t = c.slice(2); if(TABS.some(x => x[0] === t)) go(t); return; }
  if(c.startsWith("m:")) otvoriMjesto(c.slice(2));
  else openItem(c.replace(/^o:/, ""));
}

async function start(){
  if(!POSTAVLJENO){ prikaziPostavljanje(); return; }
  if(!SES){ prikaziPrijavu(); return; }
  // Slab signal: kad na uređaju postoje zadnji podaci istog računa, aplikacija se odmah otvara s njima, a svježe učitava
  // u pozadini. Tek ako ni to ne uspije, prikazuje se traka "Nema veze" s vremenom podataka. Poveznica s naljepnice
  // (#o=, #m=) otvara se odmah ako je komad u spremljenim podacima (a kad stignu svježi, njegova se kartica osvježi);
  // nepoznata oznaka čeka svježe podatke, da komad dodan u međuvremenu ne javi "nije u inventaru".
  const spremljeno = procitajPodatke(korisnikIzSesije());
  let odmah = false;
  if(spremljeno){ JA = spremljeno.ja; odmah = prikaziSpremljene(spremljeno); if(!odmah) JA = null; }
  let izSpremljenih = "";
  if(odmah){ kosZaKorisnika(); pokaziAplikaciju(true); izSpremljenih = otvoriCekanoAkoPoznato(); }
  else zaslon(`<div class="prijava-box"><p>Učitavam...</p></div>`);
  const cekano = () => {
    if(prvaLozinka()) return;
    // komad otvoren iz spremljenih podataka: kad stignu svježi, njegova se kartica otvara ponovno (ako je još otvorena)
    if(izSpremljenih){ const id = izSpremljenih.slice(2); if(izSpremljenih.startsWith("o:") && naKomadu(id)) openItem(id); return; }
    // poveznica koja je čekala ne prekriva list koji je član u međuvremenu otvorio, a ni ne ostaje za sljedeći put
    if(el("ov").classList.contains("on")){ odbaciCekano(); return; }
    otvoriCekano();
  };
  // odjava (pa prijava drugog člana) dok pokretanje čeka odgovor: ovo pokretanje više ne vrijedi
  const prijava = PRIJAVA_BR, nevazece = () => prijava !== PRIJAVA_BR;
  try{
    const profil = await rpc("moj_profil");
    if(nevazece()) return;
    JA = profil && profil[0] ? profil[0] : null;
    // prijavljeni račun nema pristup, a poveznica nosi drugi: vrijedi poveznica (korak 68)
    if(!JA && PRIJAVA_IZ_POVEZNICE){ const n = PRIJAVA_IZ_POVEZNICE; PRIJAVA_IZ_POVEZNICE = null; spremiSes(n); return start(); }
    if(!JA){ zaboraviPodatke(); zaboraviUcitavanja(); closeSheet(); prikaziBezPristupa(); return; }
    kosZaKorisnika();
    await ucitaj();
    if(nevazece()) return;
  }catch(e){
    if(nevazece() || e.zastarjelo) return;
    // stara prijava na uređaju više ne vrijedi: poveznica se ne gubi, nego vrijedi ona (korak 68)
    if(e.odjava && PRIJAVA_IZ_POVEZNICE){ const n = PRIJAVA_IZ_POVEZNICE; PRIJAVA_IZ_POVEZNICE = null; spremiSes(n); return start(); }
    if(e.odjava){ greska(e); return; }   // kao istek prijave usred rada: list se zatvara, podaci se ne učitavaju dalje
    if(e.mreza){
      // bez signala: što je na zaslonu, ostaje; ako nema ničega, zadnji podaci s ovog uređaja
      if(!PODACI_OD){ const s = procitajPodatke(korisnikIzSesije()); if(s){ JA = s.ja; if(!prikaziSpremljene(s)) JA = null; } }
      if(PODACI_OD){ BEZ_VEZE = PODACI_OD; if(odmah){ render(); cekano(); } else pokaziAplikaciju(); ponudiPrijavuIzPoveznice(); return; }
    }
    // aplikacija je već otvorena sa spremljenim podacima: greška ide u poruku, a traka kaže da podaci nisu svježi
    if(odmah){ STARI_PODACI = PODACI_OD || Date.now(); render(); toast(e.message, "bad"); cekano(); ponudiPrijavuIzPoveznice(); return; }
    zaslon(`<div class="prijava-box"><div class="prijava-err">${esc(e.message)}</div>
      <button class="btn" onclick="start()">Pokušaj ponovno</button></div>`);
    return;
  }
  if(odmah){ render(); cekano(); } else pokaziAplikaciju();   // već prikazano iz spremljenih: samo osvježi prikaz
  ponudiPrijavuIzPoveznice();   // korak 68: poveznica s drugim računom pita prije prebacivanja
}
/* bezCekanog: poveznica s naljepnice otvara se poslije, kad stignu svježi podaci */
function pokaziAplikaciju(bezCekanog){
  el("prijava").style.display = "none";
  el("app").style.display = "block";
  render();
  obavPokreni();
  if(!bezCekanog && !prvaLozinka()) otvoriCekano();
}

/* ---------- okvir ---------- */
let TABS = [];
/* Prva prijava s početnom lozinkom: dok član ne postavi svoju, aplikacija prikazuje samo taj obrazac. */
const prvaLozinka = () => !!(JA && JA.mora_promijeniti_lozinku && !BEZ_VEZE);
function render(){
  osvjeziDan();
  document.body.classList.toggle("prva-loz", prvaLozinka());
  document.body.classList.toggle("bez-veze", !!BEZ_VEZE);
  if(prvaLozinka()){
    if(document.querySelector(`#view .prva-lozinka[data-za="${CSS.escape(String(JA.id))}"]`)) return;   // već prikazan istom članu: osvježavanje ne briše upisano
    TAB = "ploca"; closeSheet();
    el("nav").innerHTML = ""; el("tabbar").innerHTML = ""; el("probni").innerHTML = "";
    el("view").innerHTML = vPrvaLozinka();
    const p = el("n_loz1"); if(p) p.focus();
    return;
  }
  const or = jeOruzar();
  const zahZ = poZaduznici(zahtjevi()), kas = kasne();
  // znak na Početnoj broji isto što i naslov: poslove (korak 51)
  const hitno = or ? posloviOruzara().length : kas.filter(moja).length;
  const tabs = jeStanica() ? [["ploca", "Početna", 0], ["oprema", "Oprema", 0], ["karta", "Karta", 0]] : [["ploca", "Početna", hitno], ["oprema", "Oprema", 0],
    ["zaduznice", or ? "Zadužnice" : "Moje zadužnice", or ? zahZ.length + new Set(kas.concat(javljeni()).map(l => l.z || l.id)).size : kas.filter(moja).length],
    ...(imaRobu() ? [["roba", "Roba", or ? robaOtvoreni().filter(z => z.status === "CEKA").length : 0]] : [])];
  // Pregledi, nabava i alati oružarstva ne trebaju članu: on zadužuje, vidi što je kod njega i traži robu.
  if(or && !jeStanica()) tabs.push(["pregledi", "Pregledi", psaAlerts().length + servisAlerts().length],
    ["nabava", "Nabava i rokovi", toOrder().length + expAlerts().filter(x => x.n < 0).length + PLAN.filter(p => p.status === (jeProcelnik() ? "CEKA" : "ODOBRENO")).length],
    ["naljepnice", "Naljepnice", 0], ["clanovi", "Članovi", 0], ["vrijednost", "Vrijednost", 0], ["izvjestaji", "Izvještaji", 0]);
  if(or && POST.preslagivanje) tabs.push(["preslagivanje", "Preslagivanje", 0]);
  // Blagajna i dežurstva: admin i član kojemu je admin dao pravo (i kad nije oružar)
  if(smijeBlagajnu()) tabs.push(["blagajna", "Blagajna", blPredujmovi().filter(x => !x.s.zakljucen).length],
    ["dezurstva", "Dežurstva", BLAG.dez.filter(d => !d.placeno).length]);
  // Karta i unos su dijelovi Opreme: nemaju svoju karticu u izborniku.
  const dio = jeStanica() ? {} : {karta: "oprema", ...(or ? {novo: "oprema"} : {})};
  if(!tabs.some(t => t[0] === TAB) && !dio[TAB]) TAB = "ploca";
  TABS = tabs;
  el("nav").innerHTML = tabs.map(([k, l, n]) =>
    `<button class="${TAB === k || dio[TAB] === k ? "on" : ""}"${TAB === k || dio[TAB] === k ? ' aria-current="page"' : ""} onclick="go(${js(k)})">${l}${n > 0 ? `<span class="n">${n}</span>` : ""}</button>`).join("");
  const tb = k => tabs.find(x => x[0] === k) || [k, "", 0];
  const gumb = (k, l, n, on) => `<button class="${on ? "on" : ""}"${on ? ' aria-current="page"' : ""} onclick="go(${js(k)})">${IKONE[k]}${l}${n > 0 ? `<span class="n">${n}</span>` : ""}</button>`;
  const glavne = ["ploca", "oprema", "karta", "novo", "zaduznice"];
  const viseN = tabs.filter(t => !glavne.includes(t[0])).reduce((a, t) => a + t[2], 0);
  el("tabbar").innerHTML = gumb("ploca", "Početna", tb("ploca")[2], TAB === "ploca")
    + gumb("oprema", "Oprema", 0, TAB === "oprema" || !!dio[TAB])
    + `<button class="tb-scan" onclick="scanPrompt()" aria-label="Skeniraj naljepnicu">${IKONE.scan}</button>`
    + (jeStanica() ? `<button onclick="tkoSi()">${IKONE.tko}Tko si?</button>` : gumb("zaduznice", "Zadužnice", tb("zaduznice")[2], TAB === "zaduznice"))
    + `<button class="${glavne.includes(TAB) ? "" : "on"}" onclick="otvoriVise()">${IKONE.vise}Više${viseN > 0 ? `<span class="n">${viseN}</span>` : ""}</button>`;
  el("hja").textContent = JA ? (JA.ime + " · " + (KAO_CLAN ? "pogled člana" : (ULOGE[JA.uloga] || "član"))) : "";
  el("hmeni").textContent = JA ? JA.ime.split(/\s+/).map(x => x[0] || "").join("").slice(0, 2).toUpperCase() : "";
  const staraBaza = pravaOruzara() && Number(POST.verzija_sheme || 0) < SHEMA_TREBA;
  prikazStanice();
  el("probni").innerHTML = (naStanici() ? `<div class="probni na-stanici" role="status"><b>${esc(JA.ime)}</b><span>radi na tabletu u stanici.</span>
      <button class="btn sm" onclick="zavrsiNaStanici('Rad člana je završen.')">Gotovo</button></div>` : "")
    + (staraBaza ? `<div class="probni" role="alert"><b>Baza je starija od aplikacije</b>
    <span>Neke radnje neće raditi dok se u Supabaseu ponovno ne pokrene supabase/schema.sql (POSTAVLJANJE.md, korak 2).</span></div>` : "")
    + (STARI_PODACI && !BEZ_VEZE ? `<div class="probni bezveze" role="status"><b>Podaci nisu osvježeni</b>
    <span>Prikazani su podaci od ${esc(new Date(STARI_PODACI).toLocaleString("hr-HR", {day: "numeric", month: "numeric", hour: "2-digit", minute: "2-digit"}))}.
    Pokušaj ponovno: Više, Osvježi podatke.</span></div>` : "")
    + (BEZ_VEZE ? `<div class="probni bezveze" role="status"><b>Nema veze</b>
    <span>Prikazani su podaci od ${esc(new Date(BEZ_VEZE).toLocaleString("hr-HR", {day: "numeric", month: "numeric", hour: "2-digit", minute: "2-digit"}))}.
    Izmjene se ne mogu spremiti dok se veza ne vrati.</span></div>` : "");
  const views = new Map([["ploca", vPloca], ["oprema", vOprema], ["karta", vKarta], ["zaduznice", vZad], ["pregledi", vPregledi], ["nabava", vNabava],
    ["naljepnice", vNaljepnice], ["novo", vNovo], ["clanovi", vClanovi], ["vrijednost", vVrijednost], ["izvjestaji", vIzvjestaji], ["preslagivanje", vPreslagivanje], ["roba", vRoba],
    ["blagajna", vBlagajna], ["dezurstva", vDezurstva]]);
  const viewFn = views.has(TAB) ? views.get(TAB) : null;
  el("view").innerHTML = typeof viewFn === "function" ? viewFn() : vPloca();
  ukrasi();
  datumiHr(el("view"));
  popuniFotografije();
  popuniSlikeZad();
  kosTraka();
  povSkladi();
}
function go(t){
  clearTimeout(TRAZI_T);   // pretraga koja je čekala stanku ne dolazi poslije na drugu karticu
  TAB = t; render(); window.scrollTo(0, 0);   // render() usklađuje i povijest
}
function otvoriVise(){
  const glavne = uskiZaslon() ? ["ploca", "oprema", "zaduznice"] : TABS.map(t => t[0]);
  const ostale = TABS.filter(t => !glavne.includes(t[0]));
  list(`${glava("", JA ? JA.ime : "Izbornik")}
    <div class="sheet-b"><div class="vise">
      ${JA ? `<div class="tko">${esc(JA.email)} · ${ULOGE[JA.uloga] || "član"}${KAO_CLAN ? " · trenutno gledaš kao član" : ""}</div>` : ""}
      ${ostale.map(([k, l, n]) => `<button class="${TAB === k ? "on" : ""}" onclick="closeSheet();go(${js(k)})"><span>${l}</span>${n > 0 ? `<span class="n">${n}</span>` : ""}</button>`).join("")}
      ${ostale.length ? `<div class="sep"></div>` : ""}
      ${pravaOruzara() ? `<button onclick="pogledClana()"><span>${KAO_CLAN ? "Vrati pogled oružara" : "Pogledaj kao član"}</span></button>` : ""}
      <div class="izgled"><span>Izgled</span><div class="seg" role="group" aria-label="Izgled">${Object.entries(IZGLEDI).map(([k, n]) =>
        `<button class="${izgled() === k ? "on" : ""}" aria-pressed="${izgled() === k}" onclick="odaberiIzgled(this, ${js(k)})">${n}</button>`).join("")}</div></div>
      ${jeStanica() || naStanici() ? "" : `<button onclick="obavijestiForm()"><span>Obavijesti na mobitel</span><span class="sub">${OBAV.pretplata ? "uključene" : "isključene"}</span></button>
      <button onclick="pinForm()"><span>PIN za tablet u stanici</span></button>`}
      <button onclick="closeSheet();rucnoOsvjezi()"><span>Osvježi podatke</span></button>
      ${jeStanica() || naStanici() ? "" : `<button onclick="lozinkaForm()"><span>Promijeni lozinku</span></button>`}
      ${pravaOruzara() && POST.probni_podaci === true ? `<button onclick="obrisiProbne()"><span>Obriši probne podatke</span></button>` : ""}
      ${jeStanica() ? "" : `<button onclick="closeSheet();odjava()"><span>${naStanici() ? "Gotovo, natrag na tablet" : "Odjava"}</span></button>`}
      ${naStanici() && jeOruzar() ? `<button onclick="closeSheet();odjaviTablet()"><span>Odjavi tablet</span><span class="sub">tablet se odjavljuje s računa stanice</span></button>` : ""}
    </div></div>`);
}
function pogledClana(){
  KAO_CLAN = !KAO_CLAN; closeSheet(); go("ploca");
  toast(KAO_CLAN ? "Gledaš aplikaciju kao član. Vrati pogled oružara u izborniku." : "Vraćen je pogled oružara.", "ok");
}
function obrisiProbne(){
  potvrdi("Brisanje probnih podataka", "Briše se sve iz inventara: oprema, zadužnice, pregledi, potrošno, rokovi, roba na skladištu i njihov dnevnik. To uključuje i pravu opremu ako je već upisana. Ostaju zone, mjesta na karti, popis artikala robe i pravi članovi. Ovo se ne može poništiti.",
    "Obriši probne podatke", () => { KOS = []; kosSpremi(); radnja(() => rpc("obrisi_probne_podatke"), "Probni podaci su obrisani. Inventar je prazan i spreman za pravi unos."); }, true);
}
/* Oznake stupaca za prikaz kartica na mobitelu i boja ruba po hitnosti. */
function ukrasi(){
  document.querySelectorAll("#view table:not(.izv-t)").forEach(t => {
    const hs = [...t.querySelectorAll("thead th")].map(h => h.textContent.trim());
    t.querySelectorAll("tbody tr, tfoot tr").forEach(tr => {
      let imaId = false, imaMain = false;
      [...tr.children].forEach((td, ix) => {
        const l = hs[ix] || "", txt = td.textContent.trim();
        if(td.querySelector("input[type=checkbox]")) td.classList.add("c-chk");
        else if(!l) td.classList.add("c-act");
        else if(!imaId && ix < 2 && td.classList.contains("mono")){ td.classList.add("c-id"); imaId = true; }
        else if(!imaMain && (td.classList.contains("tname") || td.querySelector(".tname"))){ td.classList.add("c-main"); imaMain = true; }
        else if(/^(Stanje|Status)$/.test(l)) td.classList.add("c-stat");
        else { td.dataset.l = l; if(txt === "-" || txt === "") td.classList.add("c-prazno"); }
      });
      if(tr.querySelector(".c-chk") && tr.querySelector(".c-stat")) tr.classList.add("chk-l");
      if(tr.querySelector(".pill.p-bad")) tr.classList.add("s-bad");
      else if(tr.querySelector(".pill.p-warn")) tr.classList.add("s-warn");
    });
  });
  const nav = el("nav"), on = nav && nav.querySelector("button.on");
  if(on) nav.scrollLeft = on.offsetLeft - nav.offsetLeft - (nav.clientWidth - on.offsetWidth) / 2;
}
