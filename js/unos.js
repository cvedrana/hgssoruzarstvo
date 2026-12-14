"use strict";
/* Unos, uređivanje, uvoz i izvoz opreme. */

/* ---------- unos i uređivanje opreme ---------- */
function nextId(k){
  // najveći postojeći broj + 1, jer se broj nikad ne reciklira
  const n = S.items.filter(i => i.kat === k).reduce((m, i) => Math.max(m, parseInt(String(i.id).slice(-3), 10) || 0), 0) + 1;
  return "ZB-" + k + "-" + String(n).padStart(3, "0");
}
function mjestoOpcije(i){
  const sel = i ? (i.mjId ? "m:" + i.mjId : "z:" + i.zona) : (MJ[0] ? "m:" + MJ[0].id : "z:" + (ZONE[0] ? ZONE[0].id : ""));
  const poZoni = ZONE.map(z => { const ms = MJ.filter(m => m.zona === z.id);
    return ms.length ? `<optgroup label="${esc(z.id + " · " + z.n)}">${ms.map(m =>
      `<option value="m:${esc(m.id)}" ${sel === "m:" + m.id ? "selected" : ""}>${esc(m.n)}</option>`).join("")}</optgroup>` : ""; }).join("");
  return poZoni + `<optgroup label="Samo zona, bez mjesta na karti">${ZONE.map(z =>
    `<option value="z:${esc(z.id)}" ${sel === "z:" + z.id ? "selected" : ""}>${esc(z.id + " · " + z.n)}</option>`).join("")}</optgroup>`;
}
/* Ista polja služe za novi komad i za uređivanje postojećeg. */
function poljaOpreme(i){
  const kat = i ? i.kat : (Object.keys(KAT)[0] || ""), psa = i ? i.psa : !!KATPSA[kat];
  const kompleti = S.items.filter(x => x.status !== "RASHODOVANO" && !x.komplet && (!i || x.id !== i.id) && (jeKomplet(x) || x.kat === "KPL"));
  const detalji = [...new Set(S.items.map(x => x.mjesto).filter(Boolean))].sort((a, b) => a.localeCompare(b, "hr"));
  const nazivi = [...new Set(S.items.filter(x => x.status !== "RASHODOVANO" && x.kat !== "KPL").map(x => x.naziv))].sort((a, b) => a.localeCompare(b, "en"));
  const dobavljaci = [...new Set(S.items.map(x => x.dobavljac).filter(Boolean))].sort((a, b) => a.localeCompare(b, "hr"));
  return `<div class="frm">
      <div class="f"><label for="f_kat">Kategorija</label>
        <select id="f_kat" ${i ? "" : `onchange="promjenaKategorije(this.value)"`}>
        ${Object.entries(KAT).map(([c, n]) => `<option value="${esc(c)}" ${c === kat ? "selected" : ""}>${esc(n)}</option>`).join("")}</select></div>
      <div class="f"><label for="f_id">Oznaka</label><input type="text" id="f_id" value="${esc(i ? i.id : nextId(kat))}" ${i ? "disabled" : ""}
        autocapitalize="characters" spellcheck="false">
        <div class="hint">${i ? "Oznaka se ne mijenja." : "Predlaže se sama. Broj se nikad ne koristi dvaput."}</div></div>
      <div class="f full"><label for="f_naziv">Naziv</label><input type="text" id="f_naziv" list="f_nazivi" value="${esc(i ? i.naziv : "")}"
        placeholder="npr. Petzl I'D S Descender" autocomplete="off" ${i ? "" : `onchange="premaNazivu(this.value)"`}>
        <datalist id="f_nazivi">${nazivi.map(x => `<option value="${esc(x)}">`).join("")}</datalist>
        <div class="hint">Točan naziv proizvoda na engleskom, kako ga piše proizvođač ili webshop. Ponuđeni su nazivi koji već postoje${i ? "" : ", a odabir popuni ostala polja"}.</div></div>
      <div class="f"><label for="f_proiz">Proizvođač</label><input type="text" id="f_proiz" value="${esc(i ? i.proiz : "")}"></div>
      <div class="f"><label for="f_model">Model</label><input type="text" id="f_model" value="${esc(i ? i.model : "")}"></div>
      <div class="f"><label for="f_mj">Gdje živi</label><select id="f_mj">${mjestoOpcije(i)}</select></div>
      ${VRSTE.length ? `<div class="f"><label for="f_vrsta">Vrsta spašavanja</label><select id="f_vrsta">
        <option value="">Prema kategoriji${KATVRSTA[kat] ? " (" + esc(vrstaNaziv(KATVRSTA[kat])) + ")" : ""}</option>
        ${VRSTE.map(v => `<option value="${esc(v.id)}" ${i && i.vrsta === v.id ? "selected" : ""}>${esc(v.n)}</option>`).join("")}</select>
        <div class="hint">Obično je dovoljna kategorija. Promijeni samo za iznimke, npr. spuštalicu za speleo.</div></div>` : ""}
      <div class="f"><label for="f_mjesto">Polica, kuka ili ladica</label><input type="text" id="f_mjesto" list="f_det" value="${esc(i ? i.mjesto : "")}" placeholder="npr. polica 3">
        <datalist id="f_det">${detalji.map(x => `<option value="${esc(x)}">`).join("")}</datalist></div>
      <div class="f"><label for="f_kpl">Dio kompleta</label><select id="f_kpl"><option value="">nije u kompletu</option>
        ${kompleti.map(x => `<option value="${esc(x.id)}" ${i && i.komplet === x.id ? "selected" : ""}>${esc(x.naziv)} (${esc(x.id)})</option>`).join("")}</select>
        <div class="hint">Komad u kompletu živi tamo gdje i komplet.</div></div>
      <div class="f"><label for="f_ser">Serijski broj</label><input type="text" id="f_ser" value="${esc(i ? i.ser : "")}"></div>
      <div class="f"><label for="f_vrij">Nabavna cijena (EUR)</label><input type="number" id="f_vrij" value="${i ? i.vrijednost : 0}" min="0" step="0.01" inputmode="decimal">
        <div class="hint">Ako je ne znaš, upiši procjenu.</div></div>
      <div class="f"><label for="f_nab">Datum nabave</label><input type="date" id="f_nab" value="${esc(i && i.nabava || "")}" max="${iso(0)}"></div>
      <div class="f"><label for="f_dob">Dobavljač</label><input type="text" id="f_dob" list="f_dobavljaci" value="${esc(i ? i.dobavljac : "")}" autocomplete="off">
        <datalist id="f_dobavljaci">${dobavljaci.map(x => `<option value="${esc(x)}">`).join("")}</datalist></div>
      <div class="f"><label for="f_racun">Broj računa</label><input type="text" id="f_racun" value="${esc(i ? i.racun : "")}"></div>
      <div class="f"><label for="f_narudzba">Broj narudžbe</label><input type="text" id="f_narudzba" value="${esc(i ? i.narudzba : "")}"></div>
      <div class="f"><label for="f_otpis">Otpis kroz (godina)</label><input type="number" id="f_otpis" value="${i && i.otpisGod ? i.otpisGod : ""}" min="1" max="50" inputmode="numeric"
        placeholder="${Number(POST.amortizacija_godina) || 5}">
        <div class="hint">Prazno: kao za svu opremu, ${brojRijec(Number(POST.amortizacija_godina) || 5, "godinu", "godine", "godina")}. Promijeni samo za iznimke, npr. AED ili vozilo.</div></div>
      <div class="f"><label for="f_servis">Sljedeći servis do</label><input type="date" id="f_servis" value="${esc(i && i.servisDo || "")}">
        <div class="hint">Samo ako proizvođač propisuje servis, npr. sprave, nosila ili AED. Kad rok prođe, oprema se ne izdaje.</div></div>
      <div class="f full"><label for="f_psa">Je li ovo sigurnosna oprema?</label><select id="f_psa" onchange="(this.closest('#sheet') || document).querySelector('#psafields').style.display=this.value==='da'?'grid':'none'">
        <option value="ne" ${psa ? "" : "selected"}>Ne</option><option value="da" ${psa ? "selected" : ""}>Da: prati se godišnji pregled i rok rashoda</option></select></div>
    </div>
    <div class="frm" id="psafields" style="display:${psa ? "grid" : "none"};margin-top:12px;padding-top:12px;border-top:1px solid var(--line)">
      <div class="f"><label for="f_dproiz">Datum proizvodnje</label><input type="date" id="f_dproiz" value="${esc(i && i.datProiz || "")}" max="${iso(0)}">
        <div class="hint">Od ovog datuma teče rok rashoda.</div></div>
      <div class="f"><label for="f_vijek">Vijek (godina)</label><input type="number" id="f_vijek" value="${i ? i.vijek : (["UZE", "POJ", "TRA", "KAC"].includes(kat) ? 10 : 0)}" min="0" max="50" inputmode="numeric">
        <div class="hint">10 za tekstil i plastiku, 0 za metal.</div></div>
      <div class="f"><label for="f_norma">Norma</label><input type="text" id="f_norma" value="${esc(i ? i.norma : "")}" placeholder="npr. EN 1891 A"></div>
      <div class="f"><label for="f_prva">Datum prve uporabe</label><input type="date" id="f_prva" value="${esc(i && i.prvaUp || "")}" max="${iso(0)}"></div>
      <div class="f"><label for="f_vijek_up">Vijek od prve uporabe (godina)</label><input type="number" id="f_vijek_up" value="${i ? i.vijekUp || 0 : 0}" min="0" max="50" inputmode="numeric">
        <div class="hint">Ako ga proizvođač navodi. Vrijedi raniji od dva roka.</div></div>
      ${i ? "" : `<div class="f"><label for="f_pregled">Zadnji pregled</label><input type="date" id="f_pregled" max="${iso(0)}">
        <div class="hint">Ostavi prazno ako pregleda još nije bilo.</div></div>
      <div class="f"><label for="f_pregledao">Pregled obavio</label><input type="text" id="f_pregledao" value="${esc(JA ? JA.ime : "")}"></div>`}
    </div>
    <div class="frm" style="margin-top:12px">
      <div class="f full"><label for="f_nap">Napomena</label><input type="text" id="f_nap" value="${esc(i ? i.nap : "")}"></div>
    </div>`;
}
/* Odabir naziva koji već postoji popuni ono što je o tom proizvodu poznato. Upisano se ne dira. */
function premaNazivu(n){
  const uzor = S.items.filter(x => x.naziv === n && x.status !== "RASHODOVANO").sort((a, b) => String(b.id).localeCompare(String(a.id)))[0];
  if(!uzor) return;
  if(KAT[uzor.kat] && val("f_kat") !== uzor.kat){ el("f_kat").value = uzor.kat; promjenaKategorije(uzor.kat); }
  if(!val("f_proiz")) el("f_proiz").value = uzor.proiz || "";
  if(!val("f_model")) el("f_model").value = uzor.model || "";
  if(!Number(val("f_vrij")) && uzor.vrijednost) el("f_vrij").value = uzor.vrijednost;
  if(!val("f_dob")) el("f_dob").value = uzor.dobavljac || "";
  if(!val("f_otpis") && uzor.otpisGod) el("f_otpis").value = uzor.otpisGod;
  el("f_psa").value = uzor.psa ? "da" : "ne"; el("psafields").style.display = uzor.psa ? "grid" : "none";
  if(uzor.psa){ el("f_vijek").value = uzor.vijek || 0; el("f_vijek_up").value = uzor.vijekUp || 0; if(!val("f_norma")) el("f_norma").value = uzor.norma || ""; }
  if(el("f_vrsta") && !val("f_vrsta")) el("f_vrsta").value = uzor.vrsta || "";
  if(!val("f_mjesto")){
    const v = uzor.mjId ? "m:" + uzor.mjId : "z:" + uzor.zona;
    if([...el("f_mj").options].some(o => o.value === v)) el("f_mj").value = v;
    el("f_mjesto").value = uzor.mjesto || "";
  }
  toast("Popunjeno prema " + uzor.id + ". Provjeri prije spremanja.", "ok", 3000);
}
function promjenaKategorije(k){
  el("f_id").value = nextId(k);
  const fv = el("f_vrsta"); if(fv && fv.options[0]) fv.options[0].textContent = "Prema kategoriji" + (KATVRSTA[k] ? " (" + vrstaNaziv(KATVRSTA[k]) + ")" : "");
  el("f_psa").value = KATPSA[k] ? "da" : "ne";
  el("psafields").style.display = KATPSA[k] ? "grid" : "none";
  el("f_vijek").value = ["UZE", "POJ", "TRA", "KAC"].includes(k) ? 10 : 0;
}
/* Obrazac opreme ima ista polja na kartici Novo i u listu za izmjenu komada. Kad je list s obrascem otvoren,
   čita se i označava njegov obrazac, a ne onaj na kartici iza njega. */
const obrazacOpreme = () => { const s = el("sheet"); return el("ov").classList.contains("on") && s.querySelector("#f_naziv") ? s : document; };
const poljeOpreme = id => obrazacOpreme().querySelector("#" + id);
function procitajOpremu(){
  const val = id => { const e = poljeOpreme(id); return e ? String(e.value).trim() : ""; }, el = poljeOpreme;
  const psa = val("f_psa") === "da", mv = val("f_mj");
  const p = {kat: val("f_kat"), naziv: val("f_naziv"), proizvodac: val("f_proiz"), model: val("f_model"), serijski: val("f_ser"),
    mjesto: val("f_mjesto"), vrijednost: Math.max(0, Number(String(val("f_vrij")).replace(",", ".")) || 0), nabava: val("f_nab") || null,
    servis_do: val("f_servis") || null,
    dobavljac: val("f_dob"), racun: val("f_racun"), narudzba: val("f_narudzba"),
    otpis_godina: Number(val("f_otpis")) >= 1 ? Math.min(50, Math.round(Number(val("f_otpis")))) : null,
    napomena: val("f_nap"), psa, norma: psa ? val("f_norma") : "",
    dat_proiz: psa ? (val("f_dproiz") || null) : null, prva_uporaba: psa ? (val("f_prva") || null) : null,
    vijek: psa ? Math.max(0, Number(val("f_vijek")) || 0) : 0, vijek_uporabe: psa ? Math.min(50, Math.max(0, Math.round(Number(val("f_vijek_up")) || 0))) : 0,
    komplet: val("f_kpl") || null};
  if(el("f_vrsta")) p.vrsta = val("f_vrsta") || null;
  if(mv.startsWith("m:")){ p.mjesto_id = mv.slice(2); const m = mjOd(p.mjesto_id); p.zona = m ? m.zona : (ZONE[0] ? ZONE[0].id : ""); }
  else{ p.mjesto_id = null; p.zona = mv.slice(2); }
  return p;
}
function vNovo(){
  return `<div class="card">
    <h2>Nova oprema</h2>
    ${POST.probni_podaci === true ? `<p class="sub"><b class="pozor">Probni podaci su još uključeni.</b> Obriši ih prije unosa prave opreme (Više, Obriši probne podatke), jer se s njima briše sve što je upisano.</p>` : ""}
    <p class="sub">Za više jednakih komada upiši koliko ih je: oznake se dodjeljuju redom. Na popisu će biti jedan redak s brojem, a svaki komad i dalje ima svoju karticu.</p>
    ${poljaOpreme(null)}
    <div class="frm" style="margin-top:12px">
      <div class="f"><label for="f_n">Broj jednakih komada</label><input type="number" id="f_n" value="1" min="1" max="50" inputmode="numeric"></div>
    </div>
    <div class="acts" style="margin-top:14px">
      <button class="btn" onclick="addItem(false)">Spremi</button>
      <button class="btn alt" onclick="addItem(true)">Spremi i unesi sljedeće</button></div>
  </div>
  <div class="card">
    <h2>Uvoz iz tablice</h2>
    <p class="sub">Za popunjavanje odjednom. Preuzmi predložak, popuni ga u Excelu ili Google tablicama, spremi kao CSV i učitaj ovdje.
      Prije uvoza vidiš koji se redovi preskaču i zašto.</p>
    <div class="bar">
      <button class="btn alt" onclick="predlozak()">Preuzmi predložak</button>
      <input type="file" id="u_dat" accept=".csv,text/csv" onchange="ucitajCsv(this)" aria-label="CSV datoteka">
    </div>
    <div id="u_ishod"></div>
  </div>`;
}
async function addItem(sljedeci){
  const p = procitajOpremu(), prva = val("f_id").toUpperCase(), n = Math.max(1, Math.min(50, Number(val("f_n")) || 1));
  if(!p.naziv){ greskaPolja("f_naziv", "Upiši naziv opreme."); return; }
  if(!/^[A-Z0-9][A-Z0-9-]{2,31}$/.test(prva)){ greskaPolja("f_id", "Oznaka ima 3 do 32 znaka: velika slova, brojke i crtica."); return; }
  const m = prva.match(/^(.*?)(\d+)$/);
  if(n > 1 && !m){ greskaPolja("f_id", "Za više komada oznaka mora završavati brojem."); return; }
  const ids = n === 1 ? [prva] : Array.from({length: n}, (_, k) => m[1] + String(Number(m[2]) + k).padStart(m[2].length, "0"));
  const zauzeta = ids.find(id => IDX.has(id));
  if(zauzeta){ greskaPolja("f_id", "Oznaka " + zauzeta + " već postoji."); return; }
  const pregled = p.psa ? val("f_pregled") : "", pregledao = val("f_pregledao") || (JA ? JA.ime : "");
  try{
    /* Jedna radnja u bazi: oprema, prvi pregled i zatvaranje nabave upišu se zajedno ili nikako. */
    await rpc("unesi_opremu", {p_komadi: ids.map(id => Object.assign({id}, p)),
      p_pregledi: pregled ? ids.map(id => ({oprema_id: id, datum: pregled, pregledao, nalaz: "ISPRAVNO", napomena: "Upisano pri unosu."})) : [],
      p_nabava: UNOS_PLAN || null});
    nakonSpremanja();
    UNOS_PLAN = null;
    await ucitaj();
    toast(n === 1 ? prva + " je u inventaru." : komada(n) + " u inventaru, " + ids[0] + " do " + ids[n - 1] + ".", "ok");
    if(sljedeci){ el("f_id").value = nextId(p.kat); el("f_ser").value = ""; el("f_n").value = 1; kosTraka(); }
    else go("oprema");
  }catch(e){ greska(e); }
}
/* Uređivanje šalje samo polja koja je oružar promijenio (korak 34): obrazac je možda otvoren iz starijih podataka, a
   spremanje svih polja vratilo bi izmjene koje je u međuvremenu napravio drugi oružar. */
let UREDI_POCETNO = null;
// Zona i mjesto biraju se jednim izborom, pa idu zajedno. Sigurnosna polja idu zajedno samo kad se mijenja je li komad
// sigurnosna oprema (obrazac ih tada briše ili otvara); inače samo promijenjeno polje, da se ne vrati npr. datum
// proizvodnje koji je drugi oružar upravo upisao uz pregled (pregled PR-ova #71 do #73).
const MJESTO_OPREME = ["zona", "mjesto_id"], SIGURNOSNA_POLJA = ["psa", "norma", "dat_proiz", "prva_uporaba", "vijek", "vijek_uporabe"];
function urediForm(id){
  const i = byId(id); if(!i) return;
  list(`${glava(i.id, "Uredi opremu")}
    <div class="sheet-b">${poljaOpreme(i)}
    <div class="acts">
      <button class="btn" onclick="spremiOpremu(${js(i.id)})">Spremi</button>
      <button class="btn alt" onclick="openItem(${js(i.id)})">Odustani</button></div></div>`);
  const p = procitajOpremu();
  // obrazac ne može prikazati npr. rashodovani komplet ili mjesto koje više ne postoji: što se vidi, to se i sprema
  const uvijek = [];
  if((p.komplet || null) !== (i.komplet || null)){
    uvijek.push("komplet");
    const k = poljeOpreme("f_kpl");
    if(k) k.insertAdjacentHTML("afterend", `<div class="hint">${esc(i.komplet)} se ne može odabrati (npr. rashodovan je), pa spremanje vadi komad iz njega.</div>`);
  }
  if((p.mjesto_id || null) !== (i.mjId || null) || p.zona !== i.zona) uvijek.push(...MJESTO_OPREME);
  UREDI_POCETNO = {id: i.id, p, uvijek};
}
async function spremiOpremu(id){
  const p = procitajOpremu();
  if(!p.naziv){ greskaPolja(poljeOpreme("f_naziv"), "Upiši naziv opreme."); return; }
  const uredi = UREDI_POCETNO && UREDI_POCETNO.id === id ? UREDI_POCETNO : {p: {}, uvijek: []};
  const izmjene = Object.fromEntries(Object.entries(p).filter(([k, v]) => JSON.stringify(v) !== JSON.stringify(uredi.p[k])));
  const zajedno = sk => sk.forEach(k => { if(k in p) izmjene[k] = p[k]; });
  if(MJESTO_OPREME.some(k => k in izmjene)) zajedno(MJESTO_OPREME);
  if("psa" in izmjene) zajedno(SIGURNOSNA_POLJA);
  uredi.uvijek.forEach(k => { if(k in p) izmjene[k] = p[k]; });
  if(!Object.keys(izmjene).length){ toast("Nema promjena.", "ok"); openItem(id); return; }
  if(await radnja(() => izmijeni("oprema", "id", id, izmjene), id + " je spremljen.", true)) openItem(id);
}

/* ---------- uvoz i izvoz ---------- */
const CSV_STUPCI = ["oznaka", "kategorija", "naziv", "proizvodac", "model", "serijski", "zona", "mjesto na karti", "polica", "komplet",
  "sigurnosna", "norma", "datum proizvodnje", "prva uporaba", "vijek", "nabavna cijena", "datum nabave", "zadnji pregled", "sljedeći servis", "napomena",
  "dobavljač", "broj računa", "broj narudžbe", "otpis godina", "vijek od prve uporabe"];
function preuzmi(ime, redovi){
  const csv = "\uFEFF" + redovi.map(r => r.map(c => `"${String(c == null ? "" : c).replace(/"/g, '""')}"`).join(";")).join("\r\n");
  const a = document.createElement("a"), u = URL.createObjectURL(new Blob([csv], {type: "text/csv;charset=utf-8"}));
  a.href = u; a.download = ime; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(u), 2000);
}
function predlozak(){
  preuzmi("oruzarstvo-predlozak.csv", [CSV_STUPCI,
    ["ZB-UZE-900", "UZE", "Statičko uže 10,5 mm, 60 m", "Beal", "Industrie", "", "Z1", MJ.some(m => m.id === "H-ZID") ? "H-ZID" : "", "A2 · 60 m", "",
      "DA", "EN 1891 A", "15.01.2021.", "14.06.2021.", 10, 180, "01.03.2021.", "18.04.2026.", "", "primjer, obriši ovaj red",
      "Planinarski centar d.o.o.", "R-2021-0457", "N-118", ""]]);
}
/* Izvoz inventara za Excel. Naslovi stupaca isti su kao u predlošku za uvoz, pa se tablica spremljena kao CSV
   može opet uvesti (uvoz ne gleda velika slova ni kvačice). */
const IZVOZ_STUPCI = [["Oznaka", "t", 13], ["Kategorija", "t", 10], ["Naziv", "t", 34], ["Proizvođač", "t"], ["Model", "t"], ["Serijski", "t"],
  ["Zona", "t", 7], ["Mjesto na karti", "t"], ["Polica", "t"], ["Komplet", "t", 13], ["Sigurnosna", "t", 10], ["Norma", "t"],
  ["Datum proizvodnje", "d"], ["Prva uporaba", "d"], ["Vijek", "n", 7], ["Nabavna cijena", "e"], ["Datum nabave", "d"], ["Zadnji pregled", "d"],
  ["Sljedeći servis", "d"], ["Napomena", "t", 30], ["Dobavljač", "t"], ["Broj računa", "t"], ["Broj narudžbe", "t"], ["Otpis godina", "n", 9],
  ["Status", "t", 13], ["Vijek od prve uporabe", "n", 9], ["Sljedeći pregled", "d"], ["Kraj vijeka", "d"], ["Ne izdaje se jer", "t", 30]].map(([n, t, w]) => ({n, t, w}));
function izvoz(){
  const red = S.items.map(i => [i.id, i.kat, i.naziv, i.proiz || "", i.model || "", i.ser || "", i.zona, i.mjId || "", i.mjesto || "", i.komplet || "",
    i.psa ? "DA" : "NE", i.norma || "", i.datProiz || "", i.prvaUp || "", i.vijek || 0, i.vrijednost || 0, i.nabava || "",
    i.zadnjiPregled || "", i.servisDo || "", i.nap || "", i.dobavljac || "", i.racun || "", i.narudzba || "", i.otpisGod || "", STATUS_NAZIV[i.status] || i.status,
    // korak 62: kad je sljedeći pregled, kad istječe vijek i zašto se komad ne izdaje (prema pravilima iz baze)
    i.psa ? i.vijekUp || 0 : "", i.psa && i.status !== "RASHODOVANO" ? i.sljPregl || "" : "", i.rokRashoda || "", i.status === "RASHODOVANO" ? "" : (zapreka(i) || "")]);
  preuzmiTablicu("oruzarstvo-" + iso(0), "Inventar", IZVOZ_STUPCI, red);
}
function parsirajCsv(t){
  t = t.replace(/^\uFEFF/, "");
  const prvi = t.split(/\r?\n/)[0] || "";
  const raz = (prvi.split(";").length >= prvi.split(",").length) ? ";" : ",";
  const redovi = []; let red = [], polje = "", uNav = false;
  for(let k = 0; k < t.length; k++){
    const c = t[k];
    if(uNav){
      if(c === '"'){ if(t[k + 1] === '"'){ polje += '"'; k++; } else uNav = false; }
      else polje += c;
    }else if(c === '"') uNav = true;
    else if(c === raz){ red.push(polje); polje = ""; }
    else if(c === "\n" || c === "\r"){
      if(c === "\r" && t[k + 1] === "\n") k++;
      red.push(polje); polje = ""; if(red.some(x => x.trim() !== "")) redovi.push(red); red = [];
    }else polje += c;
  }
  red.push(polje); if(red.some(x => x.trim() !== "")) redovi.push(red);
  return redovi;
}
/* Prima 2021-01-15 i 15.1.2021. Vraća ISO datum, null za prazno ili undefined za neispravno. */
/* Broj iz tablice kako ga Excel spremi: "180,5", "180,50 €", "1.234,56 €", "1 234,56". Zadnji separator je decimalni,
   osim kad su same točke u skupinama po tri (1.234 = tisuću dvjesto…). Prazno je 0, a što nije broj je NaN. */
function brojIzCsv(x){
  let s = String(x == null ? "" : x).replace(/[\s\u00A0\u202F€]|EUR|kn/gi, "");
  if(!s) return 0;
  if(/^-?\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, "");
  const z = Math.max(s.lastIndexOf(","), s.lastIndexOf("."));
  if(z >= 0) s = s.slice(0, z).replace(/[.,]/g, "") + "." + s.slice(z + 1);
  return /^-?\d+(\.\d+)?$/.test(s) ? Number(s) : NaN;
}
function datumIzCsv(x){
  x = String(x || "").trim(); if(!x) return null;
  let m = x.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/), g, mj, dan;
  if(m){ g = +m[1]; mj = +m[2]; dan = +m[3]; }
  else if((m = x.match(/^(\d{1,2})\s*[.\/]\s*(\d{1,2})\s*[.\/]\s*(\d{4})\.?$/))){ dan = +m[1]; mj = +m[2]; g = +m[3]; }
  else return undefined;
  const t = new Date(g, mj - 1, dan);
  if(t.getFullYear() !== g || t.getMonth() !== mj - 1 || t.getDate() !== dan) return undefined;
  return isoLok(t);
}
let UVOZ = null;
function ucitajCsv(ulaz){
  const f = ulaz.files && ulaz.files[0]; if(!f) return;
  const citac = new FileReader();
  // Excel na Windowsima CSV često sprema u windows-1250: ako UTF-8 ne prolazi čisto, čita se tako
  citac.onload = () => { const b = citac.result; let t = new TextDecoder("utf-8").decode(b);
    if(t.includes("\uFFFD")){ try{ t = new TextDecoder("windows-1250").decode(b); }catch(e){} }
    pripremiUvoz(t); };
  citac.onerror = () => toast("Datoteku nije moguće pročitati.", "bad");
  citac.readAsArrayBuffer(f);
}
function pripremiUvoz(tekst){
  const redovi = parsirajCsv(tekst), ishod = el("u_ishod");
  UVOZ = null;
  if(redovi.length < 2){ ishod.innerHTML = `<div class="note d">Datoteka je prazna ili nema redova ispod zaglavlja.</div>`; return; }
  const norm = s => String(s).trim().toLowerCase().replace(/đ/g, "d").normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const zagl = redovi[0].map(norm), ix = n => zagl.indexOf(n);
  const fali = ["oznaka", "kategorija", "naziv"].filter(n => ix(n) < 0);
  if(ix("zona") < 0 && ix("mjesto na karti") < 0) fali.push("zona ili mjesto na karti");
  if(fali.length){ ishod.innerHTML = `<div class="note d">U zaglavlju nedostaju stupci: ${esc(fali.join(", "))}.</div>`; return; }
  /* Čita prvi stupac koji postoji. Stari predložak imao je nazive "mjesto", "psa" i "vrijednost". */
  const g = (r, ...ime) => { for(const n of ime){ const k = ix(n); if(k >= 0) return String(r[k] == null ? "" : r[k]).trim(); } return ""; };
  const oprema = [], pregledi = [], greske = [], videno = new Set(S.items.map(i => i.id));
  const uDatoteci = new Set(redovi.slice(1).map(r => g(r, "oznaka").toUpperCase()));
  redovi.slice(1).forEach((r, k) => {
    const br = k + 2, id = g(r, "oznaka").toUpperCase(), kat = g(r, "kategorija").toUpperCase();
    const mj = g(r, "mjesto na karti").toUpperCase(), kpl = g(r, "komplet").toUpperCase();
    let zona = g(r, "zona").toUpperCase();
    const g2 = [];
    if(!/^[A-Z0-9][A-Z0-9-]{2,31}$/.test(id)) g2.push("neispravna oznaka");
    else if(videno.has(id)) g2.push("oznaka " + id + " već postoji");
    if(!KAT[kat]) g2.push("nepoznata kategorija " + kat);
    if(mj && !mjOd(mj)) g2.push("nepoznato mjesto na karti " + mj);
    if(mj && mjOd(mj)) zona = mjOd(mj).zona;
    if(!zonaOd(zona)) g2.push("nepoznata zona " + (zona || "(prazno)"));
    if(!g(r, "naziv")) g2.push("nema naziva");
    if(kpl && !(byId(kpl) || uDatoteci.has(kpl))) g2.push("komplet " + kpl + " ne postoji");
    if(kpl && kpl === id) g2.push("komad ne može biti dio samog sebe");
    const sigTxt = norm(g(r, "sigurnosna", "psa")), psa = sigTxt ? ["da", "d", "1", "true", "x"].includes(sigTxt) : !!KATPSA[kat];
    const dp = datumIzCsv(g(r, "datum proizvodnje")), pu = datumIzCsv(g(r, "prva uporaba")), zp = datumIzCsv(g(r, "zadnji pregled")), nb = datumIzCsv(g(r, "datum nabave"));
    const sd = datumIzCsv(g(r, "sljedeci servis", "sljedeci servis do", "servis do"));
    if(dp === undefined || pu === undefined || zp === undefined || nb === undefined || sd === undefined) g2.push("datum nije u obliku 15.1.2021. ili 2021-01-15");
    if(zp && d(zp) > TODAY) g2.push("zadnji pregled je u budućnosti");
    const broj = x => { const n = brojIzCsv(x); return isNaN(n) ? 0 : n; };
    for(const [stupac, ime] of [["nabavna cijena", "cijena"], ["vijek", "vijek"], ["otpis godina", "otpis"], ["vijek od prve uporabe", "vijek od prve uporabe"]])
      if(isNaN(brojIzCsv(g(r, stupac)))) g2.push(ime + " nije broj: " + g(r, stupac));
    const vijekTxt = g(r, "vijek");
    if(g2.length){ greske.push("Red " + br + ": " + g2.join(", ")); return; }
    videno.add(id);
    oprema.push({id, kat, naziv: g(r, "naziv"), proizvodac: g(r, "proizvodac"), model: g(r, "model"), serijski: g(r, "serijski"),
      zona, mjesto_id: mj || null, mjesto: g(r, "polica", "mjesto"), komplet: kpl || null, psa, norma: g(r, "norma"),
      dat_proiz: psa ? dp : null, prva_uporaba: psa ? pu : null,
      vijek: psa ? Math.min(50, Math.max(0, Math.round(vijekTxt === "" ? (["UZE", "POJ", "TRA", "KAC"].includes(kat) ? 10 : 0) : broj(vijekTxt)))) : 0,
      vrijednost: Math.max(0, broj(g(r, "nabavna cijena", "vrijednost"))), nabava: nb, servis_do: sd, napomena: g(r, "napomena"),
      dobavljac: g(r, "dobavljac"), racun: g(r, "broj racuna", "racun"), narudzba: g(r, "broj narudzbe", "narudzba"),
      otpis_godina: broj(g(r, "otpis godina", "otpis")) >= 1 ? Math.min(50, Math.round(broj(g(r, "otpis godina", "otpis")))) : null,
      vijek_uporabe: psa ? Math.min(50, Math.max(0, Math.round(broj(g(r, "vijek od prve uporabe"))))) : 0});
    if(psa && zp) pregledi.push({oprema_id: id, datum: zp, pregledao: JA.ime, nalaz: "ISPRAVNO", napomena: "Upisano pri uvozu."});
  });
  UVOZ = {oprema, pregledi};
  ishod.innerHTML = `
    ${greske.length ? `<div class="note d"><b>${greske.length === 1 ? "Jedan red se preskače" : brojRijec(greske.length, "red se preskače", "reda se preskaču", "redova se preskače")}:</b><br>${greske.slice(0, 12).map(esc).join("<br>")}${greske.length > 12 ? "<br>i još " + (greske.length - 12) : ""}</div>` : ""}
    <div class="note">Spremno za uvoz: <b>${komada(oprema.length)}</b>, od toga ${oprema.filter(o => o.psa).length} sigurnosne opreme i ${pregledi.length} sa zadnjim pregledom.</div>
    <button class="btn" ${oprema.length ? "" : "disabled"} onclick="provediUvoz()">Uvezi ${komada(oprema.length)}</button>`;
}
async function provediUvoz(){
  if(!UVOZ || !UVOZ.oprema.length) return;
  const u = UVOZ; UVOZ = null;
  el("u_ishod").innerHTML = `<div class="note">Uvozim...</div>`;
  try{
    /* Cijela datoteka u jednoj radnji: ako jedan red ne prođe, ne upisuje se ništa. */
    await rpc("unesi_opremu", {p_komadi: u.oprema, p_pregledi: u.pregledi});
    nakonSpremanja();
    await ucitaj(); go("oprema");
    toast("Uvezeno: " + komada(u.oprema.length) + ".", "ok");
  }catch(e){
    greska(e);
    try{ await osvjezi(); }catch(x){}
  }
}
