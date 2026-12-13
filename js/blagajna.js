"use strict";
/* Blagajna: gotovina stanice. Uplate, troškovi, predujmovi članovima (povrat, isplata, obračun, zaključenje),
   korekcije, storno i popis gotovine. Vodi je admin ili član kojemu je admin dao pravo (smijeBlagajnu).
   Iznosi su u centima, a sva pravila provjerava baza. Ništa se ne briše: pogrešan upis poništava se stornom, s razlogom. */

const BL_VRSTA = {POCETNO: "Početno stanje", UPLATA: "Uplata", TROSAK: "Trošak", PREDUJAM: "Predujam",
  POVRAT: "Povrat predujma", NADOKNADA: "Isplata članu", OBRACUN: "Obračun predujma", ZAKLJUCENJE: "Zaključenje predujma",
  KOREKCIJA: "Korekcija", STORNO: "Storno"};
const eurC = c => (Number(c || 0) / 100).toLocaleString("hr-HR", {minimumFractionDigits: 2, maximumFractionDigits: 2}) + " €";
/* Iznos u eurima, kako ga ljudi upisuju: "50", "50,5", "12.50", "1.234,56" ili "1 234,56 €". Najviše dvije decimale;
   točka je tisućica samo u skupinama po tri ("1.234"), pa se "0.500" i "12,5,3" odbijaju, a ne pretvaraju u krivi iznos.
   Vraća cente ili NaN (i za prazno polje). Nula samo gdje je dopuštena. */
function iznosUCentima(s, nula){
  s = String(s == null ? "" : s).trim().replace(/^€|€$|^eur[ao]?\.?|eur[ao]?\.?$/gi, "").replace(/[\s\u00a0\u202f]/g, "")
    .replace(/[.,]-?$/, "").replace(/^[.,](?=\d)/, "0,");
  let x = NaN;
  if(/^\d+([.,]\d{1,2})?$/.test(s)) x = Number(s.replace(",", "."));
  else if(/^[1-9]\d{0,2}(\.\d{3})+(,\d{1,2})?$/.test(s)) x = Number(s.replace(/\./g, "").replace(",", "."));
  return isFinite(x) && (x > 0 || (nula && x === 0)) && x <= 1000000 ? Math.round(x * 100) : NaN;
}
const blIznos = (id, nula) => iznosUCentima(val(id), nula);
/* Knjiga ide redom po datumu: novi upis ne može biti prije zadnjeg (isto provjerava baza). */
const blZadnjiDatum = () => BLAG.stavke.reduce((a, b) => b.datum > a ? b.datum : a, "");
const blDatumPolje = () => `<div class="f"><label for="bl_dat">Datum</label><input type="date" id="bl_dat" value="${iso(0)}" max="${iso(0)}"${blZadnjiDatum() ? ` min="${blZadnjiDatum()}"` : ""}></div>`;
function blDatumOk(dat){
  if(dat && dat > iso(0)){ greskaPolja("bl_dat", "Datum ne može biti u budućnosti."); return false; }
  if(dat && blZadnjiDatum() && dat < blZadnjiDatum()){
    greskaPolja("bl_dat", "Datum ne može biti prije zadnjeg upisa (" + fmt(blZadnjiDatum()) + "). Zaboravljeni upis unesi s današnjim datumom."); return false; }
  return true;
}
const fmtTrenutak = t => t ? fmt(isoLok(new Date(t))) : "";   // vrijeme upisa u lokalnom danu (baza ga vraća u UTC)
let BL = {od: "", do: "", vrsta: "", clan: "", html: "", godina: ""};   // filtri prometa, zadnji ispis i godina pregleda po mjesecima
const blStornirani = () => new Set(BLAG.stavke.filter(b => b.storno_od).map(b => b.storno_od));
const blStanje = () => BLAG.stavke.reduce((a, b) => a + Number(b.promjena || 0), 0);
const blClanovi = () => (BLAG.clanovi || CL).slice().sort((a, b) => a.ime.localeCompare(b.ime, "hr"));
const blIme = id => { const c = (BLAG.clanovi || CL).find(x => x.id === id); return c ? c.ime : ""; };
/* Stanje predujma, isto kao public.predujam_stanje: razlika je koliko je gotovine još kod člana (+) ili mu se duguje (−). */
function blPredujam(p, st){
  const v = BLAG.stavke.filter(b => b.predujam_id === p.id && b.vrsta !== "STORNO" && !st.has(b.id));
  const zbroj = vr => v.filter(b => b.vrsta === vr).reduce((a, b) => a + Number(b.iznos), 0);
  const obr = v.filter(b => b.vrsta === "OBRACUN" || b.vrsta === "ZAKLJUCENJE").sort((a, b) => b.id - a.id)[0];
  const vraceno = zbroj("POVRAT"), isplaceno = zbroj("NADOKNADA"), potroseno = obr && obr.potroseno != null ? Number(obr.potroseno) : null;
  return {izdano: Number(p.iznos), vraceno, isplaceno, potroseno, zakljucen: v.some(b => b.vrsta === "ZAKLJUCENJE"),
    razlika: Number(p.iznos) + isplaceno - vraceno - (potroseno == null ? 0 : potroseno)};
}
function blPredujmovi(){
  const st = blStornirani();
  return BLAG.stavke.filter(b => b.vrsta === "PREDUJAM" && !st.has(b.id)).map(p => ({p, s: blPredujam(p, st)}));
}
const blStanjePredujma = s => s.potroseno == null ? "Čeka obračun računa."
  : s.razlika > 0 ? "Član treba vratiti " + eurC(s.razlika) + "."
  : s.razlika < 0 ? "Članu treba isplatiti " + eurC(-s.razlika) + "." : "Poklapa se.";

/* Promet s tekućim stanjem: stanje se računa kroz cijelu knjigu, a prikazuju se upisi iz odabranog razdoblja. */
function blPromet(){
  const st = blStornirani(); let s = 0;
  const svi = BLAG.stavke.map(b => { s += Number(b.promjena || 0); return {b, stanje: s, storniran: st.has(b.id)}; });
  const od = BL.od || "", doDana = BL.do || "";
  const pocetak = svi.filter(r => od && r.b.datum < od).reduce((a, r) => a + Number(r.b.promjena || 0), 0);
  const redovi = svi.filter(r => (!od || r.b.datum >= od) && (!doDana || r.b.datum <= doDana)
    && (!BL.vrsta || r.b.vrsta === BL.vrsta) && (!BL.clan || r.b.clan_id === BL.clan));
  return {pocetak, redovi};
}
/* Pregled po mjesecima (korak 61): za odabranu godinu stanje na početku mjeseca, ulaz, izlaz i stanje na kraju.
   Storno je u knjizi upis sa suprotnim iznosom, pa se poništeni upis i njegov storno sami ponište. */
const BL_MJ = ["Siječanj", "Veljača", "Ožujak", "Travanj", "Svibanj", "Lipanj", "Srpanj", "Kolovoz", "Rujan", "Listopad", "Studeni", "Prosinac"];
function blPoMjesecima(god){
  const st = BLAG.stavke, zadnji = god === TODAY.getFullYear() ? TODAY.getMonth() : 11;
  // prva godina knjige počinje mjesecom prvog upisa (prije njega blagajna nije vođena)
  const prvi = st.reduce((a, b) => b.datum < a ? b.datum : a, "9999-99"), prviMj = prvi.slice(0, 4) === String(god) ? Number(prvi.slice(5, 7)) - 1 : 0;
  let stanje = st.filter(b => b.datum < god + "-01-01").reduce((a, b) => a + Number(b.promjena || 0), 0);
  const pocetak = stanje, mj = [];
  for(let m = prviMj; m <= zadnji; m++){
    const p = god + "-" + String(m + 1).padStart(2, "0"), u = st.filter(b => b.datum.slice(0, 7) === p);
    const ulaz = u.reduce((a, b) => a + Math.max(Number(b.promjena || 0), 0), 0), izlaz = u.reduce((a, b) => a + Math.max(-Number(b.promjena || 0), 0), 0);
    mj.push({ime: BL_MJ[m], poc: stanje, ulaz, izlaz, kraj: stanje + ulaz - izlaz, n: u.length});
    stanje += ulaz - izlaz;
  }
  return {pocetak, mj, kraj: stanje};
}
/* Otvoreni predujmovi po članu (korak 61): koliko je tko dobio i što treba vratiti ili dobiti. */
function blPredujmoviPoClanu(otvoreni){
  const po = new Map();
  otvoreni.forEach(({p, s}) => {
    const r = po.get(p.clan_id) || {ime: blIme(p.clan_id) || "Član", n: 0, izdano: 0, kod: 0, isplatiti: 0, ceka: 0};
    // „kod člana“ isto kao na vrhu stranice: izdano i isplaćeno, manje vraćeno i potrošeno (dok nema obračuna, bez potrošenog)
    r.n++; r.izdano += s.izdano; r.kod += Math.max(s.razlika, 0);
    if(s.potroseno == null) r.ceka++; else if(s.razlika < 0) r.isplatiti -= s.razlika;
    po.set(p.clan_id, r);
  });
  return [...po.values()].sort((a, b) => a.ime.localeCompare(b.ime, "hr"));
}

function blOpis(b){
  const izvor = b.storno_od ? BLAG.stavke.find(x => x.id === b.storno_od) : null;
  const dio = [];
  if(izvor) dio.push("poništava: " + (BL_VRSTA[izvor.vrsta] || izvor.vrsta) + " od " + fmt(izvor.datum) + (izvor.promjena ? ", " + eurC(Math.abs(izvor.promjena)) : ""));
  if((b.vrsta === "OBRACUN" || b.vrsta === "ZAKLJUCENJE") && b.potroseno != null) dio.push("potrošeno " + eurC(b.potroseno));
  if(b.opis) dio.push(b.opis);
  return dio.join(" · ");
}

function vBlagajna(){
  if(BLAG.greskaBl) return `<div class="card"><h2>Blagajna</h2>
    <div class="note w">Blagajna se nije učitala. Provjeri vezu ili javi oružaru da baza možda treba ažuriranje.</div>
    <div class="acts"><button class="btn alt" onclick="rucnoOsvjezi()">Pokušaj ponovno</button></div></div>`;
  if(!BLAG.stavke.length) return `<div class="card">
    <h2>Blagajna</h2>
    <p class="sub">Gotovina stanice: uplate, troškovi i predujmovi članovima. Ništa se ne briše. Pogrešan upis poništava se stornom.</p>
    <div class="note">Za početak upiši koliko je gotovine sada u blagajni. Ako je prazna, upiši 0.</div>
    <div class="frm">
      <div class="f"><label for="bl_iznos">Početno stanje (€)</label><input type="text" inputmode="decimal" id="bl_iznos" placeholder="npr. 250,00"
        oninput="const c = blIznos('bl_iznos', true); el('bl_spremi').textContent = 'Upiši početno stanje' + (isNaN(c) ? '' : ' · ' + eurC(c))"></div>
      <div class="f"><label for="bl_dat">Datum</label><input type="date" id="bl_dat" value="${iso(0)}" max="${iso(0)}"></div>
    </div>
    <div class="acts"><button class="btn" id="bl_spremi" onclick="blPocetno()">Upiši početno stanje</button></div>
  </div>`;
  const stanje = blStanje(), pred = blPredujmovi(), otvoreni = pred.filter(x => !x.s.zakljucen);
  const kodClanova = otvoreni.reduce((a, x) => a + Math.max(x.s.razlika, 0), 0), pop = BLAG.popisi[0];
  const {pocetak, redovi} = blPromet(), st = blStornirani();
  const ulaz = redovi.reduce((a, r) => a + Math.max(Number(r.b.promjena), 0), 0), izlaz = redovi.reduce((a, r) => a + Math.max(-Number(r.b.promjena), 0), 0);
  const godina = TODAY.getFullYear();
  return `<div class="kpis noprint">
    <div class="kpi"><div class="lab">Stanje gotovine</div><div class="val">${eurC(stanje)}</div><div class="foot">prema knjizi blagajne</div></div>
    <div class="kpi ${otvoreni.length ? "a" : ""}"><div class="lab">Otvoreni predujmovi</div><div class="val">${otvoreni.length}</div>
      <div class="foot">${otvoreni.length ? "kod članova " + eurC(kodClanova) : "nema otvorenih"}</div></div>
    <div class="kpi ${pop && pop.razlika ? "a" : ""}"><div class="lab">Zadnji popis gotovine</div><div class="val">${pop ? fmtTrenutak(pop.upisano) : "nije rađen"}</div>
      <div class="foot">${pop ? (pop.razlika ? "razlika " + (pop.razlika > 0 ? "+" : "−") + eurC(Math.abs(pop.razlika)) : "bez razlike") : "izbroji gotovinu i usporedi s knjigom"}</div></div>
  </div>
  <div class="card noprint">
    <div class="ch"><div><h2>Blagajna</h2>
      <p class="sub">Ništa se ne briše. Pogrešan upis poništava se stornom, uz razlog.</p></div></div>
    <div class="acts">
      <button class="btn" onclick="blForm('UPLATA')">Uplata</button>
      <button class="btn alt" onclick="blForm('TROSAK')">Trošak</button>
      <button class="btn alt" onclick="blForm('PREDUJAM')">Predujam članu</button>
      <button class="btn alt" onclick="blPopisForm()">Popis gotovine</button>
      <button class="btn alt" onclick="blKorekcijaForm()">Korekcija</button></div>
  </div>
  ${otvoreni.length ? `<div class="card noprint">
    <h2>Otvoreni predujmovi</h2>
    <p class="sub">Predujam se zaključi sam kad se gotovina i računi poklope.</p>
    ${otvoreni.map(({p, s}) => `<div class="red stat bl-pred">
      <div class="red-t"><b>${esc(blIme(p.clan_id) || "Član")}</b> · ${fmt(p.datum)}${p.opis ? " · " + esc(p.opis) : ""}
        <div class="tsub">Izdano ${eurC(s.izdano)}${s.vraceno ? ", vraćeno " + eurC(s.vraceno) : ""}${s.isplaceno ? ", isplaćeno članu " + eurC(s.isplaceno) : ""}${s.potroseno != null ? ", potrošeno " + eurC(s.potroseno) : ""}. ${esc(blStanjePredujma(s))}</div></div>
      <div class="acts">
        <button class="btn sm" onclick="blPredForm(${Number(p.id)}, 'OBRACUN')">Obračun</button>
        <button class="btn sm alt" onclick="blPredForm(${Number(p.id)}, 'POVRAT')">Vraćeno</button>
        <button class="btn sm alt" onclick="blPredForm(${Number(p.id)}, 'NADOKNADA')">Isplati članu</button>
        <button class="btn sm alt" onclick="blPredForm(${Number(p.id)}, 'ZAKLJUCENJE')">Zaključi</button></div>
    </div>`).join("")}
  </div>` : ""}
  ${otvoreni.length ? `<div class="card tbl noprint">
    <h2>Predujmovi po članu</h2>
    <div class="izv-sirina"><table class="bl-pc"><thead><tr><th>Član</th><th class="num">Otvorenih</th><th class="num">Izdano</th>
      <th class="num">Kod člana</th><th class="num">Treba isplatiti</th><th class="num">Čeka obračun</th></tr></thead><tbody>
      ${blPredujmoviPoClanu(otvoreni).map(r => `<tr><td>${esc(r.ime)}</td><td class="num">${r.n}</td><td class="num">${eurC(r.izdano)}</td>
        <td class="num">${r.kod ? eurC(r.kod) : ""}</td><td class="num">${r.isplatiti ? eurC(r.isplatiti) : ""}</td><td class="num">${r.ceka || ""}</td></tr>`).join("")}
    </tbody></table></div></div>` : ""}
  ${(() => { const g = Number(BL.godina) || godina, prva = Number((BLAG.stavke[0] || {}).datum ? BLAG.stavke.reduce((a, b) => b.datum < a ? b.datum : a, "9999").slice(0, 4) : godina);
    const godine = []; for(let y = godina; y >= Math.min(prva, godina); y--) godine.push(y);
    const pm = blPoMjesecima(g);
    return `<div class="card tbl noprint">
    <div class="ch"><div><h2>Po mjesecima</h2><p class="sub">Stanje gotovine na početku i na kraju svakog mjeseca.</p></div>
      <div class="f"><label for="bl_god">Godina</label><select id="bl_god" onchange="BL.godina=this.value;render()">${godine.map(y => `<option value="${y}" ${y === g ? "selected" : ""}>${y}.</option>`).join("")}</select></div></div>
    <div class="izv-sirina"><table class="bl-mj"><thead><tr><th>Mjesec</th><th class="num">Početno stanje</th><th class="num">Ulaz</th><th class="num">Izlaz</th><th class="num">Završno stanje</th></tr></thead><tbody>
      ${pm.mj.map(m => `<tr class="${m.n ? "" : "tsub"}"><td>${m.ime}</td><td class="num">${eurC(m.poc)}</td><td class="num">${m.ulaz ? eurC(m.ulaz) : ""}</td>
        <td class="num">${m.izlaz ? eurC(m.izlaz) : ""}</td><td class="num">${eurC(m.kraj)}</td></tr>`).join("")}
    </tbody><tfoot><tr><td>Ukupno ${g}.</td><td class="num">${eurC(pm.pocetak)}</td><td class="num">${eurC(pm.mj.reduce((a, m) => a + m.ulaz, 0))}</td>
      <td class="num">${eurC(pm.mj.reduce((a, m) => a + m.izlaz, 0))}</td><td class="num">${eurC(pm.kraj)}</td></tr></tfoot></table></div></div>`; })()}
  <div class="card tbl noprint">
    <div class="ch"><div><h2>Promet</h2>
      <p class="sub">Stupac Stanje pokazuje stanje blagajne nakon tog upisa.</p></div>
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        <button class="btn alt sm" onclick="blIzvoz()">Izvoz u tablicu</button>
        <button class="btn alt sm" onclick="blIspis()">Ispiši razdoblje</button></div></div>
    <div class="frm">
      <div class="f"><label for="bl_od">Od</label><input type="date" id="bl_od" value="${esc(BL.od)}" onchange="blFiltar()"></div>
      <div class="f"><label for="bl_do">Do</label><input type="date" id="bl_do" value="${esc(BL.do)}" onchange="blFiltar()"></div>
      <div class="f"><label for="bl_vrsta">Vrsta</label><select id="bl_vrsta" onchange="blFiltar()"><option value="">Sve</option>
        ${Object.entries(BL_VRSTA).map(([k, n]) => `<option value="${k}" ${BL.vrsta === k ? "selected" : ""}>${n}</option>`).join("")}</select></div>
      <div class="f"><label for="bl_clan">Član</label><select id="bl_clan" onchange="blFiltar()"><option value="">Svi</option>
        ${blClanovi().map(c => `<option value="${esc(c.id)}" ${BL.clan === c.id ? "selected" : ""}>${esc(c.ime)}</option>`).join("")}</select></div>
    </div>
    <div class="acts" style="margin-top:8px"><button class="btn alt sm" onclick="BL.od=${js(godina + "-01-01")};BL.do='';BL.html='';render()">Ova godina</button>
      ${BL.od || BL.do || BL.vrsta || BL.clan ? `<button class="btn alt sm" onclick="BL.od='';BL.do='';BL.vrsta='';BL.clan='';BL.html='';render()">Sve</button>` : ""}</div>
    ${redovi.length ? `<div class="izv-sirina"><table class="bl-promet"><thead><tr><th>Datum</th><th>Vrsta</th><th>Član</th><th>Opis</th>
      <th class="num">Ulaz</th><th class="num">Izlaz</th><th class="num">Stanje</th><th></th></tr></thead><tbody>
      ${redovi.slice().reverse().map(({b, stanje: s, storniran}) => `<tr class="${storniran ? "bl-stornirano" : ""}">
        <td>${fmt(b.datum)}</td><td>${esc(BL_VRSTA[b.vrsta] || b.vrsta)}${storniran ? ` <span class="pill p-mute">stornirano</span>` : ""}</td>
        <td>${esc(blIme(b.clan_id))}</td><td class="tsub">${esc(blOpis(b))}${b.racun ? ` <button type="button" class="btn sm alt" onclick="pogledajRacun(${js(b.racun)})">Račun</button>` : ""}</td>
        <td class="num">${b.promjena > 0 ? eurC(b.promjena) : ""}</td><td class="num">${b.promjena < 0 ? eurC(-b.promjena) : ""}</td>
        <td class="num">${eurC(s)}</td>
        <td style="text-align:right">${b.vrsta !== "STORNO" && !storniran && !st.has(b.id) ? `<button class="btn sm alt" onclick="blStornoForm(${Number(b.id)})">Storno</button>` : ""}</td></tr>`).join("")}
      </tbody><tfoot><tr><td>${BL.od ? "Prije " + fmt(BL.od) + ": " + eurC(pocetak) : "Ukupno"}</td><td></td><td></td><td></td>
        <td class="num">${eurC(ulaz)}</td><td class="num">${eurC(izlaz)}</td><td></td><td></td></tr></tfoot></table></div>`
      : `<p class="hint">U odabranom razdoblju nema upisa.</p>`}
  </div>
  ${BLAG.popisi.length ? `<div class="card tbl noprint">
    <h2>Popisi gotovine</h2>
    <table><thead><tr><th>Kada</th><th class="num">U knjizi</th><th class="num">Izbrojeno</th><th class="num">Razlika</th><th>Napomena</th><th>Tko</th></tr></thead><tbody>
      ${BLAG.popisi.map(p => `<tr><td>${fmtTrenutak(p.upisano)}</td><td class="num">${eurC(p.ocekivano)}</td><td class="num">${eurC(p.stvarno)}</td>
        <td class="num">${p.razlika ? (p.razlika > 0 ? "+" : "−") + eurC(Math.abs(p.razlika)) : "0,00 €"}</td>
        <td class="tsub">${esc(p.opis || "")}${p.korekcija_id ? (p.opis ? " · " : "") + "upisana korekcija" : ""}</td><td>${esc(p.upisao || "")}</td></tr>`).join("")}
    </tbody></table></div>` : ""}
  <div id="bl_izv">${BL.html}</div>`;
}
function blFiltar(){
  BL.od = val("bl_od"); BL.do = val("bl_do"); BL.vrsta = val("bl_vrsta"); BL.clan = val("bl_clan"); BL.html = "";
  render();
}

function blPocetno(){
  const c = blIznos("bl_iznos", true), dat = val("bl_dat");
  if(isNaN(c)){ greskaPolja("bl_iznos", "Upiši iznos u eurima, npr. 250,00. Ako je blagajna prazna, upiši 0."); return; }
  if(dat && dat > iso(0)){ greskaPolja("bl_dat", "Datum ne može biti u budućnosti."); return; }
  return radnja(() => rpc("blagajna_upis", {p_vrsta: "POCETNO", p_iznos: c, p_datum: dat || null, p_opis: "Početno stanje"}),
    "Početno stanje je upisano: " + eurC(c) + ".");
}

/* Uplata, trošak i predujam članu. Gumb ponavlja iznos, da se vidi što se upisuje. */
const BL_GUMB = {UPLATA: "Upiši uplatu", TROSAK: "Upiši trošak", PREDUJAM: "Daj predujam"};
function blForm(vrsta){
  const clanovi = blClanovi().filter(c => c.aktivan !== false);
  list(`${glava("Blagajna", BL_VRSTA[vrsta])}
    <div class="sheet-b">
      ${vrsta === "PREDUJAM" ? `<div class="note">Predujam je gotovina koju član nosi za troškove akcije ili tečaja. Poslije se obračuna s računima.</div>` : ""}
      <div class="frm">
        <div class="f"><label for="bl_iznos">Iznos (€)</label><input type="text" inputmode="decimal" id="bl_iznos" placeholder="npr. 50,00" oninput="blGumb(${js(vrsta)})"></div>
        ${blDatumPolje()}
        ${vrsta === "PREDUJAM" ? `<div class="f full"><label for="bl_clan_f">Član</label><select id="bl_clan_f" onchange="blGumb(${js(vrsta)})"><option value="">Odaberi člana…</option>
          ${clanovi.map(c => `<option value="${esc(c.id)}">${esc(c.ime)}</option>`).join("")}</select></div>` : ""}
        <div class="f full"><label for="bl_opis">${vrsta === "TROSAK" ? "Za što" : vrsta === "PREDUJAM" ? "Za što" : "Od koga ili za što"}${vrsta === "TROSAK" ? "" : ` <span class="opc">(nije obavezno)</span>`}</label>
          <input type="text" id="bl_opis" maxlength="300" placeholder="${vrsta === "TROSAK" ? "npr. gorivo za vozilo, račun 123" : vrsta === "PREDUJAM" ? "npr. tečaj na Sljemenu" : "npr. članarina, donacija"}"></div>
        ${vrsta === "TROSAK" ? racunPolje("bl_racun") : ""}
      </div>
      <div class="acts"><button class="btn" id="bl_spremi" onclick="blSpremi(${js(vrsta)})">${BL_GUMB[vrsta]}</button>
        <button class="btn alt" onclick="closeSheet()">Odustani</button></div>
    </div>`);
  el("bl_iznos").focus();
}
function blGumb(vrsta){
  const c = blIznos("bl_iznos"), b = el("bl_spremi"), cl = el("bl_clan_f");
  if(!b) return;
  b.textContent = BL_GUMB[vrsta] + (isNaN(c) ? "" : " · " + eurC(c)) + (cl && cl.value ? " · " + blIme(cl.value) : "");
}
function blSpremi(vrsta){
  const c = blIznos("bl_iznos"), dat = val("bl_dat"), opis = val("bl_opis"), clan = vrsta === "PREDUJAM" ? val("bl_clan_f") : "";
  if(isNaN(c)){ greskaPolja("bl_iznos", "Upiši iznos veći od nule, npr. 50,00."); return; }
  if(!blDatumOk(dat)) return;
  if(vrsta === "TROSAK" && !opis){ greskaPolja("bl_opis", "Upiši za što je trošak."); return; }
  if(vrsta === "PREDUJAM" && !clan){ greskaPolja("bl_clan_f", "Odaberi člana kojemu daješ predujam."); return; }
  if(vrsta !== "UPLATA" && c > blStanje()){ greskaPolja("bl_iznos", "U blagajni nema toliko gotovine. Stanje je " + eurC(blStanje()) + "."); return; }
  const racun = el("bl_racun") && el("bl_racun").files[0];
  return radnja(() => sRacunom(racun, put => rpc("blagajna_upis", {p_vrsta: vrsta, p_iznos: c, p_datum: dat || null, p_opis: opis, p_clan: clan || null, p_racun: put})),
    BL_VRSTA[vrsta] + " je upisan" + (vrsta === "UPLATA" ? "a" : "") + ": " + eurC(c) + ".");
}

/* Predujam: obračun (koliko je stvarno potrošeno prema računima), vraćeno u blagajnu, isplaćeno članu i zaključenje. */
const BL_PRED = {OBRACUN: "Obračun predujma", POVRAT: "Član vraća gotovinu", NADOKNADA: "Isplata članu", ZAKLJUCENJE: "Zaključi predujam"};
function blPredForm(id, vrsta){
  const st = blStornirani(), p = BLAG.stavke.find(b => b.id === Number(id) && b.vrsta === "PREDUJAM");
  if(!p){ toast("Predujam nije pronađen.", "warn"); return; }
  const s = blPredujam(p, st), ime = blIme(p.clan_id);
  // prijedlog iznosa: koliko treba vratiti ili isplatiti; za obračun i zaključenje dosad potrošeno ili izdano
  const predlog = vrsta === "POVRAT" ? Math.max(s.razlika, 0) : vrsta === "NADOKNADA" ? Math.max(-s.razlika, 0)
    : s.potroseno != null ? s.potroseno : s.izdano + s.isplaceno - s.vraceno;
  const potrosnja = vrsta === "OBRACUN" || vrsta === "ZAKLJUCENJE";
  list(`${glava("", BL_PRED[vrsta] + " · " + ime)}
    <div class="sheet-b">
      <dl class="kv"><dt>Izdano</dt><dd>${eurC(s.izdano)}, ${fmt(p.datum)}${p.opis ? " · " + esc(p.opis) : ""}</dd>
        ${s.vraceno ? `<dt>Vraćeno</dt><dd>${eurC(s.vraceno)}</dd>` : ""}${s.isplaceno ? `<dt>Isplaćeno članu</dt><dd>${eurC(s.isplaceno)}</dd>` : ""}
        ${s.potroseno != null ? `<dt>Potrošeno</dt><dd>${eurC(s.potroseno)}</dd>` : ""}<dt>Stanje</dt><dd>${esc(blStanjePredujma(s))}</dd></dl>
      <div class="frm">
        <div class="f"><label for="bl_iznos">${potrosnja ? "Potrošeno prema računima (€)" : vrsta === "POVRAT" ? "Vraćeno u blagajnu (€)" : "Isplaćeno članu (€)"}</label>
          <input type="text" inputmode="decimal" id="bl_iznos" value="${predlog ? esc((predlog / 100).toLocaleString("hr-HR", {minimumFractionDigits: 2})) : ""}" oninput="blPredRazlika(${Number(p.id)}, ${js(vrsta)})"></div>
        ${blDatumPolje()}
        <div class="f full"><label for="bl_opis">Napomena${vrsta === "ZAKLJUCENJE" ? "" : ` <span class="opc">(nije obavezna)</span>`}</label>
          <input type="text" id="bl_opis" maxlength="300" placeholder="${vrsta === "ZAKLJUCENJE" ? "obavezno ako se ne poklapa, npr. izgubljen račun" : "npr. računi u fascikli 2026"}"></div>
        ${potrosnja ? racunPolje("bl_racun") : ""}
        <div class="f full" id="bl_razlika"></div>
      </div>
      <div class="acts"><button class="btn" id="bl_spremi" onclick="blPredSpremi(${Number(p.id)}, ${js(vrsta)})">${BL_PRED[vrsta]}</button>
        <button class="btn alt" onclick="closeSheet()">Odustani</button></div>
    </div>`);
  blPredRazlika(p.id, vrsta);
}
function blPredRazlika(id, vrsta){
  const p = BLAG.stavke.find(b => b.id === Number(id)), s = blPredujam(p, blStornirani()), c = blIznos("bl_iznos", vrsta === "OBRACUN" || vrsta === "ZAKLJUCENJE");
  const e = el("bl_razlika"), b = el("bl_spremi"); if(!e || !b) return;
  if(isNaN(c)){ e.innerHTML = ""; b.textContent = BL_PRED[vrsta]; return; }
  const n = {izdano: s.izdano, vraceno: s.vraceno + (vrsta === "POVRAT" ? c : 0), isplaceno: s.isplaceno + (vrsta === "NADOKNADA" ? c : 0),
    potroseno: vrsta === "OBRACUN" || vrsta === "ZAKLJUCENJE" ? c : s.potroseno};
  n.razlika = n.izdano + n.isplaceno - n.vraceno - (n.potroseno == null ? 0 : n.potroseno);
  e.innerHTML = `<div class="note${n.potroseno != null && n.razlika !== 0 ? " w" : ""}">Nakon upisa: ${esc(blStanjePredujma(n))}${n.potroseno != null && n.razlika === 0 ? " Predujam se zaključuje." : ""}</div>`;
  b.textContent = BL_PRED[vrsta] + " · " + eurC(c);
}
function blPredSpremi(id, vrsta){
  const potrosnja = vrsta === "OBRACUN" || vrsta === "ZAKLJUCENJE", c = blIznos("bl_iznos", potrosnja), dat = val("bl_dat"), opis = val("bl_opis");
  if(isNaN(c)){ greskaPolja("bl_iznos", potrosnja ? "Upiši koliko je potrošeno prema računima." : "Upiši iznos veći od nule."); return; }
  if(!blDatumOk(dat)) return;
  const p = BLAG.stavke.find(b => b.id === Number(id)), s = blPredujam(p, blStornirani());
  // prije obračuna član vraća najviše ono što je kod njega, a poslije najviše ono što je dužan
  if(vrsta === "POVRAT" && c > Math.max(s.razlika, 0)){ greskaPolja("bl_iznos", "Član treba vratiti najviše " + eurC(Math.max(s.razlika, 0)) + "."); return; }
  if(vrsta === "NADOKNADA" && s.potroseno == null){ greskaPolja("bl_iznos", "Prvo upiši obračun predujma: koliko je potrošeno prema računima."); return; }
  if(vrsta === "NADOKNADA" && c > -s.razlika){ greskaPolja("bl_iznos", "Članu se duguje najviše " + eurC(Math.max(-s.razlika, 0)) + "."); return; }
  if(vrsta === "NADOKNADA" && c > blStanje()){ greskaPolja("bl_iznos", "U blagajni nema toliko gotovine. Stanje je " + eurC(blStanje()) + "."); return; }
  if(vrsta === "ZAKLJUCENJE" && !opis && s.izdano + s.isplaceno - s.vraceno - c !== 0){
    greskaPolja("bl_opis", "Predujam se zaključuje s razlikom. Upiši zašto."); return; }
  // poruka kaže i kad se predujam time zaključi
  const n = {izdano: s.izdano, vraceno: s.vraceno + (vrsta === "POVRAT" ? c : 0), isplaceno: s.isplaceno + (vrsta === "NADOKNADA" ? c : 0),
    potroseno: potrosnja ? c : s.potroseno};
  const zatvara = vrsta === "ZAKLJUCENJE" || (n.potroseno != null && n.izdano + n.isplaceno - n.vraceno - n.potroseno === 0);
  const poruka = {OBRACUN: "Obračun je upisan.", POVRAT: "Povrat je upisan.", NADOKNADA: "Isplata je upisana.", ZAKLJUCENJE: ""}[vrsta];
  const racun = potrosnja && el("bl_racun") && el("bl_racun").files[0];
  return radnja(() => sRacunom(racun, put => rpc("blagajna_upis", {p_vrsta: vrsta, p_iznos: potrosnja ? 0 : c, p_datum: dat || null, p_opis: opis,
    p_predujam: Number(id), p_potroseno: potrosnja ? c : null, p_racun: put})), (poruka + (zatvara ? " Predujam je zaključen." : "")).trim());
}

/* Storno: suprotan upis s razlogom; izvorni upis ostaje u knjizi, označen kao storniran. */
function blStornoForm(id){
  const b = BLAG.stavke.find(x => x.id === Number(id)); if(!b) return;
  list(`${glava("Storno", BL_VRSTA[b.vrsta] + " od " + fmt(b.datum))}
    <div class="sheet-b">
      <div class="note">Storno upisuje suprotan iznos i razlog. Izvorni upis ostaje u knjizi, označen kao storniran.</div>
      <dl class="kv"><dt>Iznos</dt><dd>${b.promjena ? (b.promjena > 0 ? "ulaz " : "izlaz ") + eurC(Math.abs(b.promjena)) : "bez promjene gotovine"}</dd>
        ${b.clan_id ? `<dt>Član</dt><dd>${esc(blIme(b.clan_id))}</dd>` : ""}${blOpis(b) ? `<dt>Opis</dt><dd>${esc(blOpis(b))}</dd>` : ""}
        <dt>Tko</dt><dd>${esc(b.upisao || "")}</dd></dl>
      <div class="frm"><div class="f full"><label for="bl_opis">Zašto se stornira</label>
        <input type="text" id="bl_opis" maxlength="300" placeholder="npr. krivi iznos, upisano dvaput"></div></div>
      <div class="acts"><button class="btn dgr" onclick="blStorno(${Number(b.id)})">Storniraj${b.promjena ? " · " + eurC(Math.abs(b.promjena)) : ""}</button>
        <button class="btn alt" onclick="closeSheet()">Odustani</button></div>
    </div>`);
  el("bl_opis").focus();
}
function blStorno(id){
  const opis = val("bl_opis");
  if(!opis){ greskaPolja("bl_opis", "Upiši zašto se upis stornira."); return; }
  return radnja(() => rpc("blagajna_storno", {p_id: Number(id), p_opis: opis}), "Upis je storniran.");
}

/* Popis gotovine: izbrojeno se uspoređuje s knjigom; razlika se obrazlaže i po želji odmah ispravlja korekcijom. */
function blPopisForm(){
  list(`${glava("Blagajna", "Popis gotovine")}
    <div class="sheet-b">
      <div class="note">Izbroji gotovinu u blagajni i upiši koliko je ima. U knjizi je <b>${eurC(blStanje())}</b>.</div>
      <div class="frm">
        <div class="f"><label for="bl_iznos">Izbrojeno (€)</label><input type="text" inputmode="decimal" id="bl_iznos" oninput="blPopisRazlika()"></div>
        <div class="f full" id="bl_razlika"></div>
        <div class="f full"><label for="bl_opis">Napomena <span class="opc" id="bl_opis_opc">(obavezna ako se ne poklapa)</span></label>
          <input type="text" id="bl_opis" maxlength="300" placeholder="npr. kovanice u drugoj kutiji"></div>
        <div class="f full"><label class="cb"><input type="checkbox" id="bl_kor" checked><span>Ispravi stanje u knjizi na izbrojeno
          <small>Upisuje se korekcija s ovom napomenom.</small></span></label></div>
      </div>
      <div class="acts"><button class="btn" id="bl_spremi" onclick="blPopis()">Upiši popis</button>
        <button class="btn alt" onclick="closeSheet()">Odustani</button></div>
    </div>`);
  el("bl_iznos").focus();
}
function blPopisRazlika(){
  const c = blIznos("bl_iznos", true), e = el("bl_razlika"), b = el("bl_spremi"); if(!e || !b) return;
  if(isNaN(c)){ e.innerHTML = ""; b.textContent = "Upiši popis"; return; }
  const r = c - blStanje();
  e.innerHTML = `<div class="note${r ? " w" : ""}">${r ? "Razlika " + (r > 0 ? "+" : "−") + eurC(Math.abs(r)) + (r > 0 ? ": gotovine ima više nego u knjizi." : ": gotovine ima manje nego u knjizi.") : "Poklapa se s knjigom."}</div>`;
  b.textContent = "Upiši popis · " + eurC(c);
}
function blPopis(){
  const c = blIznos("bl_iznos", true), opis = val("bl_opis");
  if(isNaN(c)){ greskaPolja("bl_iznos", "Upiši koliko je gotovine izbrojeno."); return; }
  if(c !== blStanje() && !opis){ greskaPolja("bl_opis", "Obrazloži razliku između izbrojenog i knjige."); return; }
  return radnja(() => rpc("blagajna_popis", {p_stvarno: c, p_korekcija: !!(el("bl_kor") && el("bl_kor").checked), p_opis: opis}),
    "Popis gotovine je upisan.");
}

/* Korekcija stanja, uvijek s razlogom (npr. pronađena gotovina, zaokruživanje). */
function blKorekcijaForm(){
  list(`${glava("Blagajna", "Korekcija stanja")}
    <div class="sheet-b">
      <div class="note">Za ispravke koje nisu uplata ni trošak. Pogrešan upis bolje je stornirati.</div>
      <div class="frm">
        <div class="f"><label for="bl_smjer">Stanje</label><select id="bl_smjer" onchange="blKorGumb()">
          <option value="1">Povećaj</option><option value="-1">Smanji</option></select></div>
        <div class="f"><label for="bl_iznos">Iznos (€)</label><input type="text" inputmode="decimal" id="bl_iznos" oninput="blKorGumb()"></div>
        <div class="f full"><label for="bl_opis">Razlog</label><input type="text" id="bl_opis" maxlength="300" placeholder="npr. pronađena kovanica"></div>
      </div>
      <div class="acts"><button class="btn" id="bl_spremi" onclick="blKorekcija()">Upiši korekciju</button>
        <button class="btn alt" onclick="closeSheet()">Odustani</button></div>
    </div>`);
}
function blKorGumb(){
  const c = blIznos("bl_iznos"), b = el("bl_spremi"); if(!b) return;
  b.textContent = "Upiši korekciju" + (isNaN(c) ? "" : " · " + (val("bl_smjer") === "-1" ? "−" : "+") + eurC(c));
}
function blKorekcija(){
  const c = blIznos("bl_iznos"), opis = val("bl_opis"), smjer = val("bl_smjer") === "-1" ? -1 : 1;
  if(isNaN(c)){ greskaPolja("bl_iznos", "Upiši iznos veći od nule."); return; }
  if(!opis){ greskaPolja("bl_opis", "Upiši razlog korekcije."); return; }
  if(smjer < 0 && c > blStanje()){ greskaPolja("bl_iznos", "Stanje ne može pasti ispod nule. Sada je " + eurC(blStanje()) + "."); return; }
  return radnja(() => rpc("blagajna_korekcija", {p_promjena: smjer * c, p_opis: opis}), "Korekcija je upisana.");
}

/* Izvoz i ispis odabranog razdoblja. */
function blIzvoz(){
  const {redovi} = blPromet();
  preuzmiTablicu("blagajna-" + iso(0), "Blagajna", [
    {n: "Datum", t: "d"}, {n: "Vrsta", w: 22}, {n: "Član", w: 22}, {n: "Opis", w: 40}, {n: "Ulaz", t: "e"}, {n: "Izlaz", t: "e"},
    {n: "Stanje", t: "e"}, {n: "Stornirano", w: 12}, {n: "Tko", w: 20}, {n: "Upisano", t: "dt"}],
    redovi.map(({b, stanje: s, storniran}) => [b.datum, BL_VRSTA[b.vrsta] || b.vrsta, blIme(b.clan_id), blOpis(b),
      b.promjena > 0 ? b.promjena / 100 : null, b.promjena < 0 ? -b.promjena / 100 : null, s / 100, storniran ? "da" : "", b.upisao || "", b.upisano]));
}
function blIspis(){
  const {pocetak, redovi} = blPromet();
  const ulaz = redovi.reduce((a, r) => a + Math.max(Number(r.b.promjena), 0), 0), izlaz = redovi.reduce((a, r) => a + Math.max(-Number(r.b.promjena), 0), 0);
  const razdoblje = [BL.od || BL.do ? (BL.od ? "od " + fmt(BL.od) : "od početka") + " do " + (BL.do ? fmt(BL.do) : fmt(iso(0))) : "cijela knjiga",
    BL.vrsta ? BL_VRSTA[BL.vrsta] : "", BL.clan ? blIme(BL.clan) : ""].filter(Boolean).join(" · ");
  const tijelo = `<table class="izv-t"><thead><tr><th>Datum</th><th>Vrsta</th><th>Član</th><th>Opis</th><th class="num">Ulaz</th><th class="num">Izlaz</th><th class="num">Stanje</th></tr></thead><tbody>
    ${redovi.map(({b, stanje: s, storniran}) => `<tr><td>${fmt(b.datum)}</td><td>${esc(BL_VRSTA[b.vrsta] || b.vrsta)}${storniran ? " (stornirano)" : ""}</td>
      <td>${esc(blIme(b.clan_id))}</td><td>${esc(blOpis(b))}</td><td class="num">${b.promjena > 0 ? eurC(b.promjena) : ""}</td>
      <td class="num">${b.promjena < 0 ? eurC(-b.promjena) : ""}</td><td class="num">${eurC(s)}</td></tr>`).join("")}
    </tbody></table>
    <p class="izv-zbroj">${BL.od ? "Stanje prije razdoblja: " + eurC(pocetak) + ". " : ""}Ulaz ${eurC(ulaz)}, izlaz ${eurC(izlaz)}.
      ${redovi.length ? "Stanje nakon zadnjeg upisa: " + eurC(redovi[redovi.length - 1].stanje) + "." : "U razdoblju nema upisa."}</p>`;
  BL.html = izvList("Blagajnički izvještaj", razdoblje, tijelo);
  render();
  const e = el("bl_izv"); if(e) e.scrollIntoView({behavior: "smooth", block: "start"});
  setTimeout(() => window.print(), 300);
}
