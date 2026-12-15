"use strict";
/* Oprema: popis, pretraga i zadužnica u pripremi. */

/* ---------- oprema: popis ---------- */
/* Oprema se gleda po vrsti spašavanja (pločice), kao popis ili na karti. */
let OPR_POGLED = "vrste", OPR_POREDAK = "naziv";   // poredak popisa: po nazivu ili dostupno prvo (korak 63)
const poVrsti = () => VRSTE.length > 0;
const segOprema = () => `<div class="seg" role="group" aria-label="Prikaz opreme">
  ${poVrsti() ? `<button class="${TAB === "oprema" && OPR_POGLED === "vrste" ? "on" : ""}" onclick="pogledVrste()">Po vrsti</button>` : ""}
  <button class="${TAB === "oprema" && (OPR_POGLED !== "vrste" || !poVrsti()) ? "on" : ""}" onclick="OPR_POGLED='popis';go('oprema')">Popis</button>
  <button class="${TAB === "karta" ? "on" : ""}" onclick="go('karta')">Karta</button></div>`;
function pogledVrste(){ OPR_POGLED = "vrste"; filt = {q: "", zona: "", kat: "", status: "", dost: false, vrsta: ""}; go("oprema"); }
function otvoriVrstu(id){ filt = {q: "", zona: "", kat: "", status: "", dost: false, vrsta: id}; OPR_POGLED = "popis"; go("oprema"); }
const VRSTA_IKONE = {
  // karabiner s otvorenom bravicom, nagnut kao kad visi na pojasu
  tehnicko: '<g transform="rotate(28 12 12)"><path d="M7 9V7.8A4.8 4.8 0 0 1 11.8 3h.9a4.8 4.8 0 0 1 4.8 4.8v7.7A5.5 5.5 0 0 1 12 21a5 5 0 0 1-5-5v-1"/><path d="M7 15l2.6-5.8"/></g>',
  prva_pomoc: '<path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6z"/>',
  transport: '<path d="M3 14h18M5 14l2-5h10l2 5M7 18.5a1.5 1.5 0 1 0 0-.01M17 18.5a1.5 1.5 0 1 0 0-.01"/>',
  speleo: '<path d="M2 20h20M4 20a8 8 0 0 1 16 0M9 20a3 3 0 0 1 6 0"/>',
  voda: '<path d="M2 15c2.5 0 2.5-2 5-2s2.5 2 5 2 2.5-2 5-2 2.5 2 5 2M2 19c2.5 0 2.5-2 5-2s2.5 2 5 2 2.5-2 5-2 2.5 2 5 2M12 3v7"/>',
  zima: '<path d="M12 2v20M4.5 6.5l15 11M19.5 6.5l-15 11"/>',
  // ručna radio stanica (prije: žarulja)
  veze: '<path d="M9 8h6a1.5 1.5 0 0 1 1.5 1.5v10A1.5 1.5 0 0 1 15 21H9a1.5 1.5 0 0 1-1.5-1.5v-10A1.5 1.5 0 0 1 9 8zM10 8V3M14.5 8V6.5M10.5 12h3M10.5 15.5h3"/>',
  logistika: '<path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.6 2.6-2.4-.6-.6-2.4z"/>',
  // ruksak s poklopcem i prednjim džepom (prije: vrećica za kupovinu)
  kompleti: '<path d="M7.5 7h9A2.5 2.5 0 0 1 19 9.5V19a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V9.5A2.5 2.5 0 0 1 7.5 7zM9 7V5.5A1.5 1.5 0 0 1 10.5 4h3A1.5 1.5 0 0 1 15 5.5V7M8.5 14h7v3.5h-7zM5 11h14"/>',
  odjeca: '<path d="M8 3l4 2 4-2 5 4-3 3v11H6V10L3 7z"/>',
  _: '<path d="M3 7l9-4 9 4-9 4-9-4zM3 7v10l9 4 9-4V7M12 11v10"/>'
};
/* Pločice po vrsti spašavanja: koliko je komada, koliko ih je na mjestu i treba li nešto pregled. */
function vVrste(){
  const or = jeOruzar();
  const st = {}; VRSTE.forEach(v => { st[v.id] = {uk: 0, tu: 0, pz: 0}; });
  let bez = 0;
  S.items.filter(i => i.status !== "RASHODOVANO" && !i.komplet).forEach(i => {
    const v = st[vrstaOd(i)]; if(!v){ bez++; return; }
    v.uk++; if(i.status === "NA STANJU") v.tu++;
    if(nijeZaUporabu(i)) v.pz++;
  });
  const ukupno = S.items.filter(i => i.status !== "RASHODOVANO" && !i.komplet).length;
  return `<div class="bar">
      <input class="search" type="text" placeholder="Traži: kaciga, I'D, uže 60 m…" value="" oninput="traziOpremu(this)" aria-label="Traži opremu">
      ${segOprema()}
    </div>
    ${or ? `<div class="bar"><span class="tsub">${komada(ukupno)} u uporabi</span><span style="flex:1"></span>
      <button class="btn alt sm" onclick="izvoz()">Izvoz u tablicu</button><button class="btn sm" onclick="go('novo')">Unos opreme</button></div>` : ""}
    <div class="vrste">${VRSTE.filter(v => st[v.id].uk).map(v => { const x = st[v.id], pct = Math.round(x.tu / x.uk * 100);
      return `<button class="vrsta ${x.pz ? "pz" : ""}" onclick="otvoriVrstu(${js(v.id)})">
        <span class="vr-h"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${VRSTA_IKONE[v.id] || VRSTA_IKONE._}</svg>
          ${x.pz ? `<span class="vr-p">${x.pz} ${x.pz === 1 ? "pregled" : "pregleda"}</span>` : ""}</span>
        <span class="vr-n">${esc(v.n)}</span>
        <span class="vr-o">${esc(v.opis)}</span>
        <span class="vr-b" aria-hidden="true"><span style="width:${pct}%"></span></span>
        <span class="vr-s">${x.tu} od ${x.uk} na mjestu</span>
      </button>`; }).join("")}</div>
    ${bez ? `<p class="hint">${komada(bez)} nema vrstu spašavanja. <a href="#" onclick="OPR_POGLED='popis';go('oprema');return false">Otvori popis</a></p>` : ""}`;
}
/* Pretraga ne gleda kvačice ni padeže: svaka riječ upita mora se naći u oznaci, nazivu, proizvođaču, modelu,
   mjestu ili kategoriji. Nazivi opreme su engleski, pa hrvatske riječi za vrstu opreme vode do kategorije. */
const bezKvacica = s => String(s || "").toLowerCase().replace(/đ/g, "d").normalize("NFD").replace(/\p{M}/gu, "");
const KAT_RIJECI = {UZE: "uže užad konop", KAR: "karabiner", OSI: "spuštalica penjalica sprava blokant", KOL: "kolotur",
  POJ: "pojas trokut", TRA: "traka gurtna petlja", KAC: "kaciga šljem", SID: "sidrište pločica zaštita ruba štitnik", RAS: "lampa svjetiljka čeona",
  AKI: "akija nosila", IMO: "imobilizacija udlaga ovratnik madrac daska nosila", PPO: "prva pomoć defibrilator kisik tlakomjer oksimetar ruksak",
  VOD: "voda odijelo prsluk čizme rukavice kaciga vreća", ZIM: "zima skije štapovi cepin dereze", VOZ: "vozilo quad prikolica lanci",
  KOM: "radio stanica gps računalo fotoaparat", ALA: "alat ljestve bušilica dizalica kompresor usisavač vitlo",
  ELE: "struja kabel punjač reflektor grijalica", KAM: "kutija vreća cerada", ODJ: "odjeća jakna kapa majica kaciga", KPL: "komplet torba ruksak"};
/* Proizvođač i model ispod naziva, osim onoga što već piše u nazivu (npr. "Petzl Vertex Helmet"). */
const bezPonavljanja = i => { const nz = bezKvacica(i.naziv); return [i.proiz, i.model].filter(x => x && !nz.includes(bezKvacica(x))).join(" "); };
const rijeciUpita = q => bezKvacica(q).split(/\s+/).filter(Boolean);
function odgovaraUpitu(i, rijeci){
  const mj = mjOd(i.mjId);
  const h = bezKvacica([i.id, i.naziv, i.proiz, i.model, i.mjesto, mj ? mj.n : "", KAT[i.kat], KAT_RIJECI[i.kat]].join(" "));
  return rijeci.every(w => h.includes(w) || (w.length >= 5 && (h.includes(w.slice(0, -1)) || h.includes(w.slice(0, -2)))));
}
function filtrirana(bezKat){
  const q = filt.q.trim().toLowerCase(), rijeci = rijeciUpita(q);
  return S.items.filter(i => {
    if(filt.zona && i.zona !== filt.zona) return false;
    if(!bezKat && filt.kat && i.kat !== filt.kat) return false;
    if(filt.vrsta && vrstaOd(i) !== filt.vrsta) return false;
    if(filt.status ? i.status !== filt.status : i.status === "RASHODOVANO") return false;
    if(filt.dost && zapreka(i)) return false;
    if(i.komplet && !q) return false;
    if(rijeci.length && !odgovaraUpitu(i, rijeci)) return false;
    return true; });
}
const kodKoga = i => { const v = S.vani[i.id]; return v ? "kod: " + v.clan + (v.trajno ? ", trajno" : ", do " + fmt(v.rok)) : ""; };
function redGrupe(g, opc){
  const gid = regGrupu(g.k), i = g.i;
  const uKos = g.a.filter(x => KOS.includes(x.id)).length;
  const lose = g.a.flatMap(x => [psaStanje(x), servisStanje(x)]).filter(p => p && p.k !== "ok").sort((a, b) => a.n - b.n)[0];
  let pill;
  if(g.n === 1) pill = statusPill(i);
  else if(g.dost) pill = `<span class="pill p-ok">${g.dost} od ${g.n} dostupno</span>`;
  else{
    const tu = g.a.filter(x => x.status === "NA STANJU").length;
    pill = `<span class="pill p-mute">${tu === g.n ? "Na mjestu" : tu + " od " + g.n + " na mjestu"}</span>`;
  }
  if(lose) pill += psaPill(lose);
  const pm = bezPonavljanja(i);
  const dj = g.n === 1 ? (DJECA[i.id] || []).length : 0;
  const gdje = opc && opc.bezMjesta ? (i.mjesto || "") : gdjeTekst(i, 1);
  const pod = [g.n === 1 ? i.id : "", dj ? "komplet, " + komada(dj) : "", pm, gdje, g.n === 1 ? kodKoga(i) : ""].filter(Boolean).join(" · ");
  const bezPlusa = opc && opc.bezPlusa;
  return `<div class="red gr" data-dost="${g.dost || 0}" role="button" tabindex="0" onclick="otvoriGrupu(${js(gid)})" onkeydown="if(event.key==='Enter')otvoriGrupu(${js(gid)})">
    <span class="kat">${esc(i.kat)}</span>
    ${slikaProizvoda(i) ? `<img class="red-sl" data-kanta="proizvodi" data-put="${esc(slikaProizvoda(i))}" alt="">` : ""}
    <span class="red-m"><span class="red-t">${esc(i.naziv)}${g.n > 1 ? `<span class="x">× ${g.n}</span>` : ""}</span>
      <span class="red-s">${esc(pod)}</span></span>
    <span class="red-p">${pill}</span>
    ${!bezPlusa && g.dost ? `<button class="plus ${uKos ? "je" : ""}" ${g.dost > uKos ? "" : "disabled"} onclick="event.stopPropagation();kosIzGrupe(${js(gid)},1)" aria-label="Dodaj na zadužnicu">${uKos || "+"}</button>` : ""}
  </div>`;
}
const poNazivu = (a, b) => a.i.kat.localeCompare(b.i.kat) || a.i.naziv.localeCompare(b.i.naziv, "hr") || a.k.localeCompare(b.k);
function vOprema(){
  const or = jeOruzar();
  if(!S.items.length) return `<div class="bar">${segOprema()}</div><div class="card"><div class="empty"><b>Bijela mrlja na karti</b>
    Inventar je još prazan.${or ? "" : " Oružar ga upravo popunjava."}</div>
    ${or ? `<button class="btn" onclick="go('novo')">Unesi opremu</button>` : ""}</div>`;
  if(poVrstamaSad()) return vVrste();
  // popis ispod pretrage je zaseban dio: pretraga osvježava samo njega, a polje za pretragu ostaje isto
  return `<div class="bar">
      <input class="search" type="text" placeholder="Traži po nazivu, oznaci, proizvođaču ili mjestu" value="${esc(filt.q)}" oninput="traziOpremu(this)" aria-label="Traži opremu">
      ${segOprema()}
    </div>
    <div id="opr_popis">${vOpremaPopis()}</div>`;
}
/* Prikaz po vrstama spašavanja kad nijedan filtar nije postavljen. */
const poVrstamaSad = () => OPR_POGLED === "vrste" && poVrsti() && !filt.q && !filt.zona && !filt.kat && !filt.status && !filt.dost && !filt.vrsta;
function vOpremaPopis(){
  const or = jeOruzar();
  const sve = filtrirana(true), list = filt.kat ? sve.filter(i => i.kat === filt.kat) : sve;
  const poKat = {}; sve.forEach(i => { poKat[i.kat] = (poKat[i.kat] || 0) + 1; });
  const gr = grupiraj(list).sort(OPR_POREDAK === "dostupno" ? (a, b) => (b.dost > 0) - (a.dost > 0) || b.dost - a.dost || poNazivu(a, b) : poNazivu);
  const imaFiltar = filt.q || filt.zona || filt.kat || filt.status || filt.dost || filt.vrsta;
  return `${filt.vrsta ? `<div class="vrsta-f"><span>Vrsta spašavanja</span><button class="chip on" onclick="filt.vrsta='';${poVrsti() ? "OPR_POGLED='vrste';" : ""}render()" aria-label="Makni filtar vrste">${esc(vrstaNaziv(filt.vrsta) || filt.vrsta)} <b aria-hidden="true">&times;</b></button></div>` : ""}
    <div class="chips"><button class="chip ${filt.kat ? "" : "on"}" onclick="filt.kat='';render()">Sve<b>${sve.length}</b></button>
      ${Object.keys(KAT).filter(k => poKat[k]).map(k => `<button class="chip ${filt.kat === k ? "on" : ""}" onclick="filt.kat=${js(k)};render()">${esc(KAT[k])}<b>${poKat[k]}</b></button>`).join("")}</div>
    <div class="bar">
      <label class="sw"><input type="checkbox" ${filt.dost ? "checked" : ""} onchange="filt.dost=this.checked;render()">Samo dostupno</label>
      <select onchange="filt.zona=this.value;render()" aria-label="Zona">${zoneOpcije(filt.zona, "Sve zone")}</select>
      <select id="opr_poredak" onchange="OPR_POREDAK=this.value;render()" aria-label="Poredak"><option value="naziv" ${OPR_POREDAK === "naziv" ? "selected" : ""}>Po nazivu</option>
        <option value="dostupno" ${OPR_POREDAK === "dostupno" ? "selected" : ""}>Dostupno prvo</option></select>
      ${or ? `<select onchange="filt.status=this.value;render()" aria-label="Status"><option value="">Bez rashodovanog</option>
        ${STATUSI.map(s => `<option value="${s}" ${filt.status === s ? "selected" : ""}>${STATUS_NAZIV[s]}</option>`).join("")}</select>` : ""}
      ${imaFiltar ? `<button class="btn alt sm" onclick="filt={q:'',zona:'',kat:'',status:'',dost:false,vrsta:''};render()">Poništi filtre</button>` : ""}
      <span style="flex:1"></span>
      ${or ? `<button class="btn alt sm" onclick="izvoz()">Izvoz u tablicu</button><button class="btn sm" onclick="go('novo')">Unos opreme</button>` : ""}
    </div>
    <div class="card">
      <p class="sub" style="margin-bottom:10px">${komada(list.length)}. Jednaki komadi na istom mjestu prikazani su kao jedan redak, a sadržaj kompleta vidi se u kompletu. Plus stavlja komad na zadužnicu.</p>
      ${gr.length ? `<div class="lista">${gr.slice(0, 300).map(g => redGrupe(g)).join("")}</div>`
        : `<div class="empty"><b>Bijela mrlja na karti</b>Nema opreme za zadane filtre.</div>`}
    </div>`;
}
/* Pretraga (korak 36 plana): ne crta cijeli zaslon na svako slovo. Pričeka kratku stanku u tipkanju, pa osvježi samo popis;
   polje za pretragu ostaje isto (tipkovnica, kursor i prijedlozi na mobitelu se ne prekidaju). Cijeli zaslon crta se
   samo kad se mijenja oblik prikaza (prikaz po vrstama spašavanja i popis). */
let TRAZI_T = 0;
function traziOpremu(e){
  filt.q = e.value;
  clearTimeout(TRAZI_T);
  TRAZI_T = setTimeout(() => {
    if(TAB !== "oprema" || !e.isConnected) return;   // u međuvremenu je dodirnuto nešto drugo (kartica, filtar, vrste)
    const popis = el("opr_popis");
    if(popis && !poVrstamaSad()){ popis.innerHTML = vOpremaPopis(); return; }
    const fokus = document.activeElement === e, p = e.selectionStart; render();
    const n = document.querySelector(".search");
    if(n && fokus){ n.focus(); try{ n.setSelectionRange(p, p); }catch(x){} }
  }, 150);
}

/* Skupina jednakih komada: koliko ih je, gdje su i koliko ih ide na zadužnicu. */
let GR_MAX = 0;
function grKol(dn){
  const e = el("gr_n"); if(!e) return;
  e.textContent = Math.max(Math.min(1, GR_MAX), Math.min(GR_MAX, Number(e.textContent) + dn));
}
function otvoriGrupu(gid){
  const g = grupaPoKljucu(GRK[gid]);
  if(!g){ toast("Te opreme više nema na popisu.", "warn"); return; }
  if(g.n === 1){ openItem(g.i.id); return; }
  const i = g.i, uKos = g.a.filter(x => KOS.includes(x.id)).length, slob = g.dost - uKos;
  GR_MAX = slob;
  list(`${glava(KAT[i.kat] || i.kat, i.naziv + " × " + g.n)}
    <div class="sheet-b">
      <div class="blk"><span class="lab">Gdje je</span>${gdjeBlok(i)}</div>
      ${g.dost ? `<div class="blk"><span class="lab">Na zadužnicu</span>
        <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap">
          <div class="step"><button onclick="grKol(-1)" aria-label="Manje">&minus;</button><b id="gr_n">${Math.min(1, slob)}</b><button onclick="grKol(1)" aria-label="Više">+</button></div>
          <button class="btn" ${slob ? "" : "disabled"} onclick="kosIzGrupe(${js(gid)}, Number(el('gr_n').textContent), true)">Dodaj na zadužnicu</button>
          <span class="hint" style="margin:0">${g.dost} dostupno${uKos ? ", " + uKos + " već na zadužnici" : ""}</span>
        </div></div>` : ""}
      <div class="pov"><h4>Komadi</h4><div class="lista">${g.a.map(x => `<button class="red" onclick="openItem(${js(x.id)})">
        <span class="red-m"><span class="red-t mono">${esc(x.id)}</span>${kodKoga(x) ? `<span class="red-s">${esc(kodKoga(x))}</span>` : ""}</span>
        <span class="red-p">${statusPill(x)}${x.psa && psaStanje(x).k !== "ok" ? psaPill(psaStanje(x)) : ""}${servisStanje(x) && servisStanje(x).k !== "ok" ? servisPill(servisStanje(x)) : ""}</span><span class="chev">&rsaquo;</span></button>`).join("")}</div></div>
      <div class="acts"><button class="btn alt" onclick="closeSheet()">Zatvori</button>
        ${jeOruzar() && g.a.some(x => zaSkupniPregled(x) && uOruzarstvu(x)) ? `<button class="btn alt" onclick="pregledGrupe(${js(gid)})">Upiši pregled za sve</button>` : ""}</div>
    </div>`);
}
function pregledGrupe(gid){
  const g = grupaPoKljucu(GRK[gid]); if(!g) return;
  const a = skupinaZaPregled(g), kar = g.a.filter(x => x.psa && x.status === "KARANTENA"), vani = g.a.filter(x => zaSkupniPregled(x) && !uOruzarstvu(x));
  if(!a.length){ toast("U ovoj skupini nema komada za skupni pregled.", "warn"); return; }
  PG = {gid, ids: a.map(x => x.id)};
  list(`${glava(KAT[g.i.kat] || g.i.kat, "Pregled: " + g.i.naziv + " × " + a.length)}
    <div class="sheet-b">
      <div class="note">Jedan upis vrijedi za ${kar.length || vani.length ? "ostale" : "sve"} komade ove skupine. Komad koji nije ispravan izdvoji i upiši mu pregled zasebno, na njegovoj kartici.</div>
      ${kar.length ? `<div class="note d">${esc(nabroji(kar.map(x => x.id)))} ${kar.length === 1 ? "je u karanteni i nije u ovom upisu. Pregledaj ga na njegovoj kartici."
        : "su u karanteni i nisu u ovom upisu. Svaki pregledaj na njegovoj kartici."}</div>` : ""}
      ${vani.length ? `<div class="note w">${esc(nabroji(vani.map(x => x.id + " (" + gdjeJe(x) + ")")))} ${vani.length === 1 ? "nije u oružarstvu i nije" : "nisu u oružarstvu i nisu"} u ovom upisu.</div>` : ""}
      <div class="frm">
        <div class="f"><label for="c_dat">Datum pregleda</label><input type="date" id="c_dat" value="${iso(0)}" max="${iso(0)}"></div>
        <div class="f"><label for="c_tko">Pregled obavio</label><input type="text" id="c_tko" value="${esc(JA ? JA.ime : "")}"></div>
        <div class="f full"><label for="c_nap">Napomena</label><input type="text" id="c_nap"></div>
      </div>
      <div class="acts"><button class="btn" onclick="spremiPregledGrupe(${js(gid)})">Svi su ispravni, spremi</button>
        <button class="btn alt" onclick="otvoriGrupu(${js(gid)})">Odustani</button></div>
    </div>`);
}
/* Skupina jednakih komada: pregled samo za one koji su u oružarstvu i nisu u karanteni. */
let PG = {gid: "", ids: []};
const skupinaZaPregled = g => g.a.filter(x => zaSkupniPregled(x) && uOruzarstvu(x));
function spremiPregledGrupe(gid){
  const g = grupaPoKljucu(GRK[gid]);
  const dat = val("c_dat"), tko = val("c_tko"), nap = val("c_nap"), a = g ? skupinaZaPregled(g) : [];
  if(!dat || dat > iso(0)){ greskaPolja("c_dat", dat ? "Datum pregleda ne može biti u budućnosti." : "Upiši datum pregleda."); return; }
  // dok je obrazac bio otvoren, skupina se možda promijenila: tada se obrazac osvježi i ništa ne sprema
  if(a.map(x => x.id).join() !== PG.ids.join()){
    toast("Skupina se u međuvremenu promijenila. Provjeri popis pa spremi.", "warn");
    if(!(g && a.length)) return closeSheet();
    pregledGrupe(gid);
    for(const [k, v] of Object.entries({c_dat: dat, c_tko: tko, c_nap: nap})) if(el(k)) el(k).value = v;   // upisano ostaje
    LIST_STANJE = "\u0000";   // i dalje su to izmjene: zatvaranje pita
    return;
  }
  return radnja(() => rpc("upisi_preglede", {p_oprema: PG.ids, p_datum: dat, p_pregledao: tko, p_nalaz: "ISPRAVNO", p_napomena: nap}),
    "Pregled je upisan za " + komada(a.length) + ".");
}

/* ---------- zadužnica u pripremi ---------- */
const KOS_K = "oruzarstvo_zaduznica_v1";
let KOS_F = {};
/* Zadužnica u pripremi čuva se na uređaju i nakon zatvaranja aplikacije (korak 63), uz to čija je: drugi korisnik na
   istom uređaju je ne nasljeđuje, a odjava je briše. */
let KOS_ZA = "";
function kosSpremi(){ try{ localStorage.setItem(KOS_K, JSON.stringify({za: JA ? JA.id : KOS_ZA, a: KOS})); }catch(e){} }
function kosUcitaj(){
  try{ const s = JSON.parse(localStorage.getItem(KOS_K) || sessionStorage.getItem(KOS_K) || "[]");   // sessionStorage: prije koraka 63
    KOS = Array.isArray(s) ? s : Array.isArray(s.a) ? s.a : []; KOS_ZA = Array.isArray(s) ? "" : String(s.za || ""); }
  catch(e){ KOS = []; KOS_ZA = ""; }
}
/* Pri svakoj prijavi: ako je prijavljen netko drugi nego onaj čija je zadužnica i odabir, oni se brišu. */
function kosZaKorisnika(){
  if(!JA) return;
  if(KOS_ZA && KOS_ZA !== JA.id){ KOS = []; KOS_F = {}; ocistiOdabir(); }
  KOS_ZA = JA.id; kosSpremi();
}
function kosDodaj(ids){ ids.forEach(id => { if(!KOS.includes(id)) KOS.push(id); }); kosSpremi(); }
function kosMakni(ids){ KOS = KOS.filter(x => !ids.includes(x)); kosSpremi(); }
function kosTraka(){
  const e = el("kos"); if(!e) return;
  if(!KOS.length || !JA){ e.classList.remove("on"); e.innerHTML = ""; return; }
  e.classList.add("on");
  e.innerHTML = `<span>Zadužnica · <b>${komada(KOS.length)}</b></span><button class="btn sm" onclick="otvoriZaduznicu()">Otvori</button>`;
}
function kosIzGrupe(gid, n, zatvori){
  const g = grupaPoKljucu(GRK[gid]); if(!g) return;
  const slobodni = g.a.filter(x => !zapreka(x) && !KOS.includes(x.id)).slice(0, Math.max(1, n || 1));
  if(!slobodni.length){ toast("Nema više dostupnih komada.", "warn"); return; }
  kosDodaj(slobodni.map(x => x.id));
  if(zatvori) closeSheet();
  render();
  toast((slobodni.length === 1 ? g.i.naziv : komada(slobodni.length)) + ": dodano na zadužnicu.", "ok", 1800);
}
function kosPolja(){ if(el("k_svrha")) KOS_F = {svrha: val("k_svrha"), rok: val("k_rok"), clan: val("k_clan"), vrsta: val("k_vrsta")}; }
function kosKorak(gid, dn){
  kosPolja();
  const k = GRK[gid], cijela = grupaPoKljucu(k); if(!cijela) return;
  if(dn > 0){ const x = cijela.a.find(i => !zapreka(i) && !KOS.includes(i.id)); if(x) kosDodaj([x.id]); }
  else{ const x = cijela.a.filter(i => KOS.includes(i.id)).pop(); if(x) kosMakni([x.id]); }
  render();
  if(KOS.length) otvoriZaduznicu(); else closeSheet();
}
function otvoriZaduznicu(){
  const or = jeOruzar(), it = KOS.map(byId).filter(Boolean);
  if(!it.length){ toast("Zadužnica je prazna. Opremu dodaješ plusom na popisu.", "warn"); kosTraka(); return; }
  const mjRed = id => { const k = MJ.findIndex(m => m.id === id); return k < 0 ? 999 : k; };
  const gr = grupiraj(it).sort((a, b) => mjRed(a.i.mjId) - mjRed(b.i.mjId) || String(a.i.mjesto || "").localeCompare(String(b.i.mjesto || ""), "hr") || poNazivu(a, b));
  const nedost = it.filter(i => zapreka(i));
  const trajno = or && KOS_F.vrsta === "trajno";
  list(`${glava("", "Nova zadužnica")}
    <div class="sheet-b">
      ${nedost.length ? `<div class="note d">Više nije dostupno i neće ući u zadužnicu: ${nedost.map(i => esc(i.naziv) + " (" + esc(i.id) + ")").join(", ")}.</div>` : ""}
      <p class="hint" style="margin:0 0 6px">Poredano po mjestu u stanici, redom za skupljanje.</p>
      <div class="lista" style="margin-bottom:14px">${gr.map(g => { const gid = regGrupu(g.k), cijela = grupaPoKljucu(g.k);
        const jos = cijela ? cijela.a.filter(x => !zapreka(x) && !KOS.includes(x.id)).length : 0;
        return `<div class="red stat"><span class="kat">${esc(g.i.kat)}</span>
          <span class="red-m"><span class="red-t">${esc(g.i.naziv)}</span>
            <span class="red-s">${esc((g.n === 1 ? g.i.id + " · " : "") + gdjeTekst(g.i, 1))}</span></span>
          <div class="step"><button onclick="kosKorak(${js(gid)},-1)" aria-label="Jedan manje">&minus;</button><b>${g.n}</b><button onclick="kosKorak(${js(gid)},1)" ${jos ? "" : "disabled"} aria-label="Jedan više">+</button></div></div>`; }).join("")}</div>
      <div class="frm">
        ${or ? `<div class="f"><label for="k_clan">Kome</label><select id="k_clan" onchange="kosGumb()">
          <option value="">Odaberi člana…</option>
          ${CL.filter(c => c.aktivan && c.uloga !== "stanica").map(c => `<option value="${esc(c.id)}" ${KOS_F.clan === c.id ? "selected" : ""}>${esc(c.ime)}</option>`).join("")}</select></div>
        <div class="f"><label for="k_vrsta">Vrsta zaduženja</label><select id="k_vrsta" onchange="el('k_rokf').style.display=this.value==='trajno'?'none':''">
          <option value="rok">S rokom povrata</option><option value="trajno" ${trajno ? "selected" : ""}>Trajno, osobna oprema</option></select></div>` : ""}
        <div class="f" id="k_rokf" style="${trajno ? "display:none" : ""}"><label for="k_rok">${or ? "Rok povrata" : "Do kada ti treba"}</label>
          <input type="date" id="k_rok" min="${iso(0)}" value="${esc(KOS_F.rok || iso(PRAG.zaduzenje_dana))}"></div>
        <div class="f"><label for="k_svrha">Aktivnost</label><input type="text" id="k_svrha" maxlength="200" placeholder="npr. visokogorstvo, speleo vježba, tečaj skijanja" value="${esc(KOS_F.svrha || "")}"></div>
        ${or ? "" : `<div class="f full"><label>Fotografija <span class="opc">(nije obavezna)</span></label>${slikeIzbor(KOS_SL, "kosSlika", "kosMakniSliku")}
          <div class="hint">Ako oružar nije u stanici, slikaj što uzimaš. Odobrit će na daljinu.</div></div>`}
      </div>
      ${or ? "" : `<p class="hint">Zadužnica ide oružaru. Ako je oružar u stanici, opremu preuzimaš kad odobri.</p>`}
      <div class="acts">
        <button class="btn" id="k_izdaj" data-n="${it.length - nedost.length}" onclick="posaljiZaduznicu()"></button>
        <button class="btn alt" onclick="kosPolja();closeSheet()">Dodaj još</button>
        <button class="btn alt" onclick="kosPolja();scanPrompt('kos')">Skeniraj još</button>
        <button class="btn alt" onclick="kosIsprazni()">Isprazni</button></div>
    </div>`);
  kosGumb();
}
/* Gumb ponavlja što se radi i kome: "Izdaj · 4 komada · Ana Perić". */
function kosGumb(){
  const b = el("k_izdaj"); if(!b) return;
  const c = el("k_clan") ? CL.find(x => x.id === val("k_clan")) : null;
  b.textContent = (jeOruzar() ? "Izdaj" : "Pošalji oružaru") + " · " + komada(Number(b.dataset.n) || 0) + (c ? " · " + c.ime : "");
}
/* Isprazni se može vratiti: poruka ima gumb Vrati. */
function kosIsprazni(){
  const staro = {kos: KOS.slice(), f: Object.assign({}, KOS_F)};
  kosPolja(); staro.f = Object.assign({}, KOS_F);
  KOS = []; KOS_F = {}; kosSpremi(); closeSheet(); render();
  // Poništi vraća ispražnjeno, a zadržava i ono što je u međuvremenu dodano
  const t = toast("Zadužnica je ispražnjena.", "", 7000, {t: "Poništi", f: () => {
    KOS = [...staro.kos, ...KOS.filter(id => !staro.kos.includes(id))]; KOS_F = Object.assign({}, KOS_F, staro.f);
    kosSpremi(); render(); otvoriZaduznicu(); }});
  const b = t.querySelector("button"); if(b) b.focus();   // fokus ne pada na dno stranice
}
async function posaljiZaduznicu(){
  const or = jeOruzar(), ids = KOS.filter(id => { const i = byId(id); return i && !zapreka(i); });
  if(!ids.length){ toast("Na zadužnici nema dostupne opreme.", "warn"); return; }
  const trajno = or && val("k_vrsta") === "trajno", rok = val("k_rok"), svrha = val("k_svrha");
  if(!trajno && (!rok || rok < iso(0))){ greskaPolja("k_rok", "Rok povrata mora biti danas ili kasnije."); return; }
  const gotovo = () => { KOS = []; KOS_F = {}; kosSpremi(); };
  if(or){
    const clan = val("k_clan"), c = CL.find(x => x.id === clan);
    if(!clan){ greskaPolja("k_clan", "Odaberi kome se izdaje."); return; }
    return radnja(async () => { await rpc("zaduzi_vise", {p_oprema: ids, p_clan: clan, p_rok: trajno ? null : rok, p_svrha: svrha, p_trajno: trajno}); gotovo(); },
      "Zaduženo: " + komada(ids.length) + " · " + (c ? c.ime : "član") + (trajno ? " · trajno" : " · rok " + fmt(rok)));
  }
  const sl = KOS_SL.slice();
  let pr = "Zadužnica je poslana oružaru.";
  const ok = await radnja(async () => {
    const z = await rpc("zatrazi_vise", {p_oprema: ids, p_rok: rok, p_svrha: svrha});
    gotovo(); KOS_SL = [];
    if(sl.length && z){ try{ await posaljiSlike(z, "UZETO", sl); pr = "Zadužnica i fotografija su poslane oružaru."; }
      catch(e){ pr = e.spremljeno ? "Zadužnica je poslana, ali dio fotografija nije. Dodaj ih na kartici zadužnice." : "Zadužnica je poslana, ali fotografija nije. Dodaj je na kartici zadužnice."; } }
  });
  if(ok) toast(pr, pr.includes("nije") ? "warn" : "ok");
}
