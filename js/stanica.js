"use strict";
/* Tablet u stanici (korak 30 plana). Na tabletu je prijavljen račun „Stanica“: vidi pregled stanja, a prije izmjene
   pita „Tko si?“ i traži PIN. Član tada radi sa svojim pravima, kao na svom mobitelu, dok ne dodirne Gotovo ili dok
   tablet ne miruje 90 sekundi. Njegova prijava je samo u memoriji (SES_KAO u jezgra.js), a podaci se ne spremaju na
   tablet. Na tabletu ostaju donja traka i okrugli gumb za skeniranje: prikaz je kao na mobitelu. */
const NA_STANICI = {stanica: null, zadnje: 0, od: 0};   // stanica: profil tableta dok na njemu radi član
const STANICA_MIR = (window.CEKANJE && window.CEKANJE.stanica) || 90000;
// prijava člana na tabletu traje najviše 30 minuta, i dok radi; baza je tada gasi (prijava se više ne može osvježiti)
const STANICA_NAJDULJE = (window.CEKANJE && window.CEKANJE.stanicaNajdulje) || 30 * 60000;
const jeStanica = () => !!JA && JA.uloga === "stanica";   // tablet, bez člana
const naStanici = () => !!NA_STANICI.stanica;              // član radi na tabletu
let TS = {id: "", ime: "", pin: "", greska: ""}, TS_TECE = false;
/* Obrazac koji se na tabletu otvara tek kad se član prijavi PIN-om (korak 46): upisano se inače gubilo, jer „Tko si?“
   kod slanja zamijeni obrazac, a nakon PIN-a se otvara Početna. Vrijedi dvije minute. */
let CEKA_OBRAZAC = null;
function prvoTkoSi(otvori, uvod){
  if(!jeStanica()) return false;
  CEKA_OBRAZAC = {otvori, kad: Date.now()};
  tkoSi(uvod);
  return true;
}

/* Na tabletu donja traka i okrugli gumb za skeniranje, kao na mobitelu. Uspravno je prikaz širok 720 px, kao velik
   mobitel. Položeno se ne smanjuje: na 1138 × 712 ostalo bi samo 451 px visine, pa PIN tipke 7 do 0, „Vani“ i karta ne
   bi stali (korak 45). Tada je prikaz u punoj širini, a traku i gumb daje body.stanica (css/aplikacija.css). */
function prikazStanice(){
  const da = jeStanica() || naStanici();
  document.body.classList.toggle("stanica", da);
  const m = document.querySelector('meta[name="viewport"]');
  if(!m) return;
  if(!m.dataset.izvorno) m.dataset.izvorno = m.content;
  const polozeno = !!window.matchMedia && matchMedia("(orientation: landscape)").matches;
  const zeli = da && !polozeno ? "width=720, viewport-fit=cover" : m.dataset.izvorno;
  if(m.content !== zeli) m.content = zeli;
}
// okretanje tableta: uspravno 720 px, položeno puna širina
if(window.matchMedia){
  const okret = matchMedia("(orientation: landscape)"), f = () => { try{ prikazStanice(); }catch(e){} };
  if(okret.addEventListener) okret.addEventListener("change", f);
  else if(okret.addListener) okret.addListener(f);   // Safari stariji od 14
}

async function tkoSi(uvod){
  if(!jeStanica()) return;
  let popis = [];
  try{ popis = await rpc("stanica_clanovi") || []; }catch(e){ greska(e); return; }
  list(`${glava("Tablet u stanici", "Tko si?")}
    <div class="sheet-b">
      ${uvod ? `<p>${esc(uvod)}</p>` : ""}
      <div class="ts-lista">${popis.map(c => `<button class="ts-clan" ${c.ima_pin ? "" : "disabled"} onclick="tsPin(${js(c.id)}, ${js(c.ime)})">
        <span>${esc(c.ime)}</span>${c.ima_pin ? "" : `<small>nema PIN</small>`}</button>`).join("")}</div>
      ${popis.length ? "" : `<p class="hint">Na popisu još nema članova s računom za prijavu.</p>`}
      <p class="hint">PIN se postavlja na svom mobitelu: Više, PIN za tablet u stanici.</p>
      <div class="acts"><button class="btn alt" onclick="closeSheet()">Odustani</button></div>
    </div>`);
}
function tsPin(id, ime){ TS = {id, ime, pin: "", greska: ""}; tsCrtaj(); }
function tsCrtaj(){
  const tipke = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "", "0", "⌫"];
  list(`${glava("Tko si?", TS.ime)}
    <div class="sheet-b">
      <p>Upiši svoj PIN.</p>
      <div class="ts-pin" role="status" aria-label="Upisano ${TS.pin.length} od 4 znamenke">${[0, 1, 2, 3].map(i => `<span class="${i < TS.pin.length ? "on" : ""}"></span>`).join("")}</div>
      ${TS.greska ? `<div class="polje-gr ts-gr" role="alert">${esc(TS.greska)}</div>` : ""}
      <div class="ts-tipke" id="ts_tipke">${tipke.map(k => k === "" ? "<span></span>"
        : `<button type="button" class="ts-tipka" onclick="tsTipka(${js(k)})"${k === "⌫" ? ' aria-label="Obriši znamenku"' : ""}>${k}</button>`).join("")}</div>
      <div class="acts"><button class="btn alt" onclick="tkoSi()">Natrag na popis</button></div>
    </div>`);
}
async function tsTipka(k){
  if(TS_TECE) return;
  if(k === "⌫"){ TS.pin = TS.pin.slice(0, -1); TS.greska = ""; tsCrtaj(); return; }
  if(TS.pin.length >= 4) return;
  TS.pin += k; TS.greska = ""; tsCrtaj();
  if(TS.pin.length < 4) return;
  TS_TECE = true;
  try{ await pocniNaStanici(await funkcija("clanovi", {akcija: "kao_clan", clan: TS.id, pin: TS.pin})); }
  catch(e){ TS.pin = ""; TS.greska = e && e.message ? e.message : "PIN nije provjeren."; if(el("ts_tipke")) tsCrtaj(); }
  finally{ TS_TECE = false; }
}
// PIN i s tipkovnicom tableta
document.addEventListener("keydown", e => {
  if(!jeStanica() || !el("ts_tipke") || !el("ov").classList.contains("on") || e.ctrlKey || e.metaKey || e.altKey) return;
  if(e.target && e.target.closest && e.target.closest("input, textarea, select")) return;
  if(/^[0-9]$/.test(e.key)){ e.preventDefault(); tsTipka(e.key); }
  else if(e.key === "Backspace"){ e.preventDefault(); tsTipka("⌫"); }
});

/* Član počinje raditi na tabletu: njegova prijava, njegov profil i njegovi podaci (samo u memoriji). */
async function pocniNaStanici(s){
  const stanica = JA, kao = izOdgovora(s);
  // Profil se dohvaća s novom prijavom člana izravno, a tablet na člana prelazi tek kad ga ima, sve u jednom koraku.
  // Učitavanje koje krene u međuvremenu (npr. kad se vrati veza) tako ide s prijavom tableta, za tablet (pregled #67).
  // Kad prijava ne uspije, nova prijava člana odmah se odjavljuje.
  const odbaci = () => authPoziv("logout?scope=local", {}, kao.access_token).catch(() => {});
  let profil;
  try{ profil = await profilClana(kao); }catch(e){ odbaci(); throw e; }
  if(!profil || !profil[0] || profil[0].uloga === "stanica"){ odbaci(); throw new Error("Član nije pronađen."); }
  SES_KAO = kao;
  NA_STANICI.stanica = stanica; NA_STANICI.zadnje = NA_STANICI.od = Date.now();
  const kos = KOS.slice();   // što je složeno na tabletu prije „Tko si?“, ide na zadužnicu člana
  JA = profil[0]; TAB = "ploca"; KAO_CLAN = false;
  kosZaKorisnika(); KOS = [...new Set(KOS.concat(kos))]; kosSpremi();
  const ceka = CEKA_OBRAZAC;   // closeSheet ga briše (odustajanje od „Tko si?“)
  zaboraviUcitavanja(); closeSheet();
  try{ await ucitaj(); }catch(e){ greska(e); }
  render();
  toast(JA.ime + " radi na tabletu. Kad završiš, dodirni Gotovo.", "ok", 5000);
  CEKA_OBRAZAC = null;
  if(ceka && Date.now() - ceka.kad < 120000) ceka.otvori();
  else if(kos.length) otvoriZaduznicu();
}
async function profilClana(kao){
  const {r, tekst} = await dohvatiNaVrijeme(BAZA + "/rest/v1/rpc/moj_profil", {method: "POST",
    headers: {"apikey": KLJUC, "Authorization": "Bearer " + kao.access_token, "Content-Type": "application/json"}, body: "{}"});
  const t = procitajJson(r, tekst);
  if(!r.ok){ const g = new Error(porukaBaze(t, r.status)); g.status = r.status; throw g; }
  return t;
}
/* Tablet odjavljuje samo oružar ili admin, nakon PIN-a (korak 47): račun stanice inače bi mogao odjaviti tko god prođe,
   a za ponovnu prijavu treba lozinka računa tableta. */
function odjaviTablet(){
  if(!naStanici() || !jeOruzar()) return;
  potvrdi("Odjava tableta", "Tablet se odjavljuje s računa stanice. Za ponovnu prijavu treba lozinka računa tableta.", "Odjavi tablet",
    async () => { await zavrsiNaStanici(); await odjavaSad(); }, true, true);
}
/* Kraj rada člana: njegova prijava na tabletu se odjavljuje, a tablet se vraća na pregled stanja. */
async function zavrsiNaStanici(poruka){
  CEKA_OBRAZAC = null;
  if(!naStanici()) return;
  const kao = SES_KAO; SES_KAO = null;
  if(kao) authPoziv("logout?scope=local", {}, kao.access_token).catch(() => {});
  JA = NA_STANICI.stanica; NA_STANICI.stanica = null;
  TAB = "ploca"; KAO_CLAN = false; closeSheet(); ocistiOdabir();
  BL = {od: "", do: "", vrsta: "", clan: "", html: "", godina: ""}; DZ = {godina: "", status: "", html: ""};   // ispis i filtri ne ostaju sljedećem članu
  // podaci člana odmah nestaju sa zaslona (na slabom signalu tablet se osvježava i dulje)
  S = {items: [], loans: [], cons: [], rokovi: [], vani: {}}; IDX = new Map(); DJECA = {}; CL = [];
  BLAG = {stavke: [], popisi: [], dez: [], clanovi: null, greskaBl: false, greskaDz: false};
  kosZaKorisnika(); zaboraviUcitavanja(); render();
  try{ await ucitaj(); }catch(e){}
  render();
  if(poruka) toast(poruka, "ok", 4000);
}
// član koji ode od tableta ne ostaje prijavljen. Tablet koji je spavao (mjerači su stajali) budi se dodirom: ako je rok
// mirovanja već prošao, taj dodir završava rad prethodnog člana, a ne produžuje ga.
// Kad je rok prošao, dodir ga više ne produžuje ni dok radnja još traje: rad člana završava čim radnja završi.
["pointerdown", "keydown", "wheel", "touchstart"].forEach(d => document.addEventListener(d, () => {
  if(naStanici() && Date.now() - NA_STANICI.zadnje > STANICA_MIR){
    if(!RADNJA_TECE) zavrsiNaStanici("Tablet je mirovao, pa je rad člana završen.");
    return;
  }
  NA_STANICI.zadnje = Date.now();
}, {passive: true, capture: true}));
/* Fotografija se snima u aplikaciji za kameru, pa je stranica za to vrijeme skrivena i nitko je ne dodiruje: član na
   tabletu dobiva vremena za snimanje (ukupno najviše 5 minuta), a ne biva odjavljen usred zadužnice. Kad se vrati iz
   kamere (ili je zatvori), opet vrijedi obični rok mirovanja. */
const STANICA_FOTO = (window.CEKANJE && window.CEKANJE.stanicaFoto) || Math.max(0, 5 * 60000 - STANICA_MIR);
function stanicaSnima(){ if(naStanici()) NA_STANICI.zadnje = Math.max(NA_STANICI.zadnje, Date.now() + STANICA_FOTO); }
document.addEventListener("visibilitychange", () => {
  if(document.visibilityState === "visible" && naStanici() && NA_STANICI.zadnje > Date.now()) NA_STANICI.zadnje = Date.now();
});
/* Zadnjih 15 sekundi prije kraja rada zbog mirovanja traka pita „Još si tu?“ (korak 47): član koji čita karticu ili
   rukavicama piše opis inače bi bio odjavljen usred obrasca. Dodir bilo gdje, pa i na „Nastavi“, rad produžuje. */
const STANICA_UPOZORI = Math.min(15000, STANICA_MIR / 6);
function mirTraka(){
  let t = el("mir_traka");
  const ostalo = STANICA_MIR - (Date.now() - NA_STANICI.zadnje);
  if(!naStanici() || RADNJA_TECE || ostalo > STANICA_UPOZORI || ostalo <= 0){ if(t) t.remove(); return; }
  if(!t){
    t = document.createElement("div"); t.id = "mir_traka"; t.className = "mir-traka"; t.setAttribute("role", "alert");
    t.innerHTML = `<span>Još si tu?</span> <span aria-hidden="true"></span><button type="button" class="btn sm" onclick="NA_STANICI.zadnje = Date.now(); mirTraka()">Nastavi</button>`;
    document.body.appendChild(t);
  }
  t.children[1].textContent = "Rad se završava za " + Math.ceil(ostalo / 1000) + " s.";
}
setInterval(() => {
  if(!naStanici() || RADNJA_TECE){ mirTraka(); return; }
  if(Date.now() - NA_STANICI.zadnje > STANICA_MIR) zavrsiNaStanici("Tablet je mirovao, pa je rad člana završen.");
  else if(Date.now() - NA_STANICI.od > STANICA_NAJDULJE) zavrsiNaStanici("Prijava na tabletu traje najviše 30 minuta. Za nastavak odaberi sebe ponovno.");
  mirTraka();
}, 1000);

/* Početna tableta: tko si, spremnost i što je vani. */
function vPlocaStanica(){
  const vani = Object.entries(S.vani).map(([id, v]) => Object.assign({id, i: byId(id)}, v)).filter(x => x.i)
    .sort((a, b) => (a.trajno - b.trajno) || String(a.rok || "9").localeCompare(String(b.rok || "9")));
  // kasni samo ono što nije javljeno kao vraćeno (korak 47)
  const kasni = x => !x.trajno && !x.javljen && x.rok && x.rok < iso(0);
  // „Vani“ po članu (korak 47): ime, koliko komada i što kasni ili je javljeno, a komadi na dodir
  const po = {};
  vani.forEach(x => (po[x.clan] = po[x.clan] || []).push(x));
  const grupe = Object.entries(po).map(([clan, a]) => ({clan, a, k: a.filter(kasni).length, j: a.filter(x => x.javljen).length}))
    .sort((x, y) => (y.k - x.k) || x.clan.localeCompare(y.clan, "hr"));
  const opisGrupe = g => [brojRijec(g.a.length, "komad", "komada", "komada"), g.k ? (g.k === g.a.length ? "kasni" : brojRijec(g.k, "kasni", "kasne", "kasni")) : "",
    g.j ? (g.j === g.a.length ? "povrat javljen" : brojRijec(g.j, "javljen", "javljena", "javljeno")) : "", g.a.every(x => x.trajno) ? "trajno" : ""].filter(Boolean).join(" · ");
  return `<div class="hero"><div class="hm"><div class="k">Tablet u stanici</div><h2>${esc(danasTekst())}</h2>
      <p>Za zaduženje, povrat, pregled ili prijavu oštećenja odaberi sebe i upiši svoj PIN.</p></div>
      <div class="ha"><button class="btn" onclick="tkoSi()">Tko si?</button></div></div>
    <div class="stanica-st">${heroSpremnost()}
    <div class="card"><h2>Vani</h2>
      ${vani.length ? `<div class="vani">${grupe.map(g => `<details class="vani-g${g.k ? " kasni" : ""}"><summary>
        <span class="tname">${esc(g.clan)}</span><span class="tsub">${esc(opisGrupe(g))}</span></summary>
        ${g.a.map(x => `<button class="vani-r${kasni(x) ? " kasni" : ""}" onclick="openItem(${js(x.id)})">
        <span class="tname">${esc(x.i.naziv)}</span><span class="tsub">${x.trajno ? "trajno" : x.rok ? (x.javljen ? "povrat javljen, rok " : kasni(x) ? "kasni, rok " : "rok ") + fmt(x.rok) : ""}</span></button>`).join("")}</details>`).join("")}</div>`
        : `<p class="hint">Sva oprema je u stanici.</p>`}</div></div>`;
}

/* PIN za tablet: član ga postavlja na svom računu. */
async function pinForm(){
  let ima = false; try{ ima = await rpc("ima_pin"); }catch(e){}
  list(`${glava("", "PIN za tablet u stanici")}
    <form class="sheet-b" onsubmit="event.preventDefault();spremiPin()">
      <p>Na tabletu u stanici odabereš sebe i upišeš ovaj PIN. Tablet tada radi s tvojim pravima, dok ne dodirneš Gotovo.</p>
      <div class="frm">
        <div class="f"><label for="pin1">PIN (4 znamenke)</label><input type="password" id="pin1" inputmode="numeric" maxlength="4" autocomplete="off"></div>
        <div class="f"><label for="pin2">Ponovi PIN</label><input type="password" id="pin2" inputmode="numeric" maxlength="4" autocomplete="off"></div>
      </div>
      <div class="acts"><button class="btn" type="submit">${ima ? "Promijeni PIN" : "Spremi PIN"}</button>
        ${ima ? `<button class="btn alt" type="button" onclick="makniPin()">Makni PIN</button>` : ""}
        <button class="btn alt" type="button" onclick="closeSheet()">Odustani</button></div>
    </form>`);
}
function spremiPin(){
  const a = val("pin1"), b = val("pin2");
  if(!/^[0-9]{4}$/.test(a)){ greskaPolja("pin1", "PIN ima točno 4 znamenke."); return; }
  if(a !== b){ greskaPolja("pin2", "PIN-ovi nisu jednaki."); return; }
  return radnja(() => rpc("postavi_pin", {p_pin: a}), "PIN je spremljen. Na tabletu u stanici odaberi sebe i upiši ga.");
}
function makniPin(){ return radnja(() => rpc("makni_pin"), "PIN je maknut. Na tabletu više ne možeš raditi dok ga ne postaviš."); }
