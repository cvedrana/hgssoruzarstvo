"use strict";
/* Pregledi sigurnosne opreme, nabava, potrošno i rokovi. */

/* ---------- pregledi sigurnosne opreme ---------- */
/* Filtar popisa: "red" (hitno i uskoro), "hitno", "uskoro" ili "sve". Pločice na vrhu su filtri. */
let PREG_FILT = "red", PREG_Q = "", PREG_KAT = "";   // pretraga i kategorija na Pregledima (korak 63)
const PREG_SEL = new Set();   // komadi označeni za skupni pregled
const PREG_UVJET = {sve: () => true, hitno: x => x.s.k === "bad", uskoro: x => x.s.k === "warn", red: x => x.s.k !== "ok"};
function pregPopis(){
  const sve = S.items.filter(i => i.psa && i.status !== "RASHODOVANO").map(i => ({i, s: psaStanje(i)})).sort((a, b) => a.s.n - b.s.n);
  const rijeci = rijeciUpita(PREG_Q.trim().toLowerCase());   // isto podudaranje kao na popisu opreme
  const trazi = x => (!PREG_KAT || x.i.kat === PREG_KAT) && (!rijeci.length || odgovaraUpitu(x.i, rijeci));
  return {sve, list: sve.filter(PREG_UVJET[PREG_FILT] || PREG_UVJET.red).filter(trazi)};
}
/* Promjena filtra briše označeno, da se ne upiše pregled komadima koji se ne vide. Fokus ostaje na istom gumbu ili kvačici. */
const vratiFokus = sel => { const e = document.querySelector(sel); if(e) e.focus(); };
function pregFilt(f){
  PREG_FILT = PREG_FILT === f ? "red" : f; PREG_SEL.clear(); render();
  vratiFokus(document.querySelector(`.kpis [data-filt="${f}"]`) ? `.kpis [data-filt="${f}"]` : "#preg_filtar");
}
/* Pri odjavi ili isteku prijave: označeno i filtar ne prelaze na sljedećeg korisnika. */
function ocistiOdabir(){ PREG_SEL.clear(); PREG_FILT = "red"; PREG_Q = ""; PREG_KAT = ""; }
/* Pretraga zadržava fokus i mjesto pisanja; označeno se briše, kao i kod promjene filtra. */
/* Kao pretraga opreme (korak 36): polje se ne crta iznova (tipkovnica na mobitelu i predviđanje riječi rade normalno),
   nego se nakon kratke stanke osvježi samo popis ispod njega. */
let PREG_SAT = 0;
function pregTrazi(v){
  PREG_Q = v; clearTimeout(PREG_SAT);
  PREG_SAT = setTimeout(() => {
    PREG_SEL.clear();
    const t = document.createElement("div"); t.innerHTML = vPregledi();
    const n = t.querySelector("#preg_popis"), o = el("preg_popis");
    if(n && o) o.replaceWith(n); else render();
  }, 150);
}
function pregSel(id, da){ if(da) PREG_SEL.add(id); else PREG_SEL.delete(id); render(); vratiFokus(`input[data-id="${CSS.escape(id)}"]`); }
function pregOznaci(){ pregPopis().list.forEach(x => { if(zaSkupniPregled(x.i) && uOruzarstvu(x.i)) PREG_SEL.add(x.i.id); }); render(); vratiFokus("#preg_upisi"); }
function pregOdznaci(){ PREG_SEL.clear(); render(); vratiFokus("#preg_oznaci"); }
/* S Početne i drugih kartica: Pregledi s filtrom (npr. samo hitno) i bez ičeg označenog. */
/* Prijave jednog člana koje drže tri ili više komada u karanteni (korak 39): oružar ih može odbaciti odjednom,
   npr. kad je netko s tuđim mobitelom ili PIN-om stavio opremu u karantenu. */
function prijaveViseKomada(kar){
  const po = {};
  kar.forEach(i => { const p = i.prijava; if(p && p.id && p.clan) (po[p.clan] = po[p.clan] || []).push(i); });
  return Object.values(po).filter(a => a.length >= 3);
}
function odbaciPrijaveForm(clan){
  const a = quarantine().filter(i => i.prijava && i.prijava.clan === clan); if(!a.length) return;
  const ime = a[0].prijava.prijavio || "član";
  list(`${glava("Karantena", "Odbaci sve prijave: " + ime)}
    <div class="sheet-b">
      <p class="sub">${esc(brojRijec(a.length, "komad", "komada", "komada"))} u karanteni zbog prijava koje nose ime ${esc(ime)}. Sve se odbacuju odjednom,
        s istim razlogom. Prijave ostaju u povijesti, a komadi se vraćaju u stanje prije prijave${a.some(i => i.psa) ? ", i sigurnosna oprema bez pregleda" : ""}.</p>
      <div class="note">${a.map(i => `<b>${esc(i.id)}</b> ${esc(i.naziv)}: ${esc(i.prijava.opis)}`).join("<br>")}</div>
      <div class="frm"><div class="f full"><label for="op_razlog">Zašto se prijave odbacuju</label>
        <textarea id="op_razlog" rows="2" placeholder="Npr. prijave s tuđeg mobitela"></textarea></div></div>
      <div class="acts">
        <button class="btn dgr" onclick="odbaciPrijave(${js(clan)})">Odbaci ${esc(brojRijec(a.length, "prijavu", "prijave", "prijava"))}</button>
        <button class="btn alt" onclick="closeSheet()">Odustani</button></div>
    </div>`);
}
async function odbaciPrijave(clan){
  const a = quarantine().filter(i => i.prijava && i.prijava.clan === clan), razlog = val("op_razlog"); if(!a.length) return;
  if(!razlog){ greskaPolja("op_razlog", "Napiši zašto se prijave odbacuju."); return; }
  const od = a.map(i => i.prijava.upisano).filter(Boolean).sort()[0];
  let n = 0;
  if(await radnja(async () => { n = await rpc("odbaci_prijave_clana", {p_clan: clan, p_od: od, p_razlog: razlog}); }, null))
    toast("Odbačeno: " + brojRijec(Number(n) || 0, "prijava", "prijave", "prijava") + ".", "ok");
}
function naPreglede(f){ PREG_FILT = f || "red"; PREG_SEL.clear(); go("pregledi"); }
const PREG_PRAZNO = {
  red: ["Sve je pregledano", "Nijedan komad nije na redu u idućih " + PRAG.pregled_dana + " dana."],
  hitno: ["Ništa nije hitno", "Svi komadi imaju valjan pregled."],
  uskoro: ["Ništa ne ističe uskoro", "Nijedan pregled ne ističe u idućih " + PRAG.pregled_dana + " dana."],
  sve: ["Nema sigurnosne opreme", "Sigurnosna oprema označava se pri unosu opreme."]};
function vPregledi(){
  const {sve, list} = pregPopis(), or = jeOruzar();
  const bad = sve.filter(PREG_UVJET.hitno).length, warn = sve.filter(PREG_UVJET.uskoro).length;
  const ima = new Set(sve.filter(x => zaSkupniPregled(x.i)).map(x => x.i.id));
  for(const id of PREG_SEL) if(!ima.has(id)) PREG_SEL.delete(id);   // rashodovano, u karanteni ili više nije sigurnosna oprema
  const moze = list.filter(x => zaSkupniPregled(x.i)), sviMoze = moze.filter(x => uOruzarstvu(x.i));
  const sviOznaceni = sviMoze.every(x => PREG_SEL.has(x.i.id)), prazno = PREG_PRAZNO[PREG_FILT] || PREG_PRAZNO.red;
  const kar = quarantine();
  return `
  ${kar.length ? `<div class="card tbl"><h2>Karantena</h2>
    <p class="sub">Komad u karanteni ne izdaje se dok ga ne pregledaš ili rashoduješ.${kar.some(i => i.psa) ? " Sigurnosna oprema vraća se u uporabu tek ispravnim pregledom obavljenim nakon prijave." : ""}</p>
    <table><thead><tr><th>Oznaka</th><th>Naziv</th><th>Prijava</th></tr></thead><tbody>
    ${kar.map(i => `<tr class="click" onclick="openItem(${js(i.id)})"><td class="mono">${esc(i.id)}</td><td><div class="tname">${esc(i.naziv)}</div></td>
      <td class="tsub">${esc(prijavaTekst(i) || "-")}</td></tr>`).join("")}</tbody></table>
    ${or ? prijaveViseKomada(kar).map(a => `<div class="acts"><button class="btn sm alt" onclick="odbaciPrijaveForm(${js(a[0].prijava.clan)})">Odbaci sve prijave: ${esc(a[0].prijava.prijavio || "član")} (${a.length})</button></div>`).join("") : ""}</div>` : ""}
  <div class="kpis">
    <button class="kpi kpi-filt ${PREG_FILT === "sve" ? "on" : ""}" data-filt="sve" aria-pressed="${PREG_FILT === "sve"}" onclick="pregFilt('sve')"><span class="lab">Sigurnosna oprema</span><span class="val">${sve.length}</span><span class="foot">${komada(sve.length).replace(/^\d+ /, "")} u uporabi</span></button>
    <button class="kpi kpi-filt ${bad ? "r" : "g"} ${PREG_FILT === "hitno" ? "on" : ""}" data-filt="hitno" aria-pressed="${PREG_FILT === "hitno"}" onclick="pregFilt('hitno')"><span class="lab">Hitno</span><span class="val">${bad}</span>
      <span class="foot">pregled istekao ili nedostaje</span></button>
    <button class="kpi kpi-filt ${warn ? "a" : "g"} ${PREG_FILT === "uskoro" ? "on" : ""}" data-filt="uskoro" aria-pressed="${PREG_FILT === "uskoro"}" onclick="pregFilt('uskoro')"><span class="lab">Uskoro</span><span class="val">${warn}</span>
      <span class="foot">pregled u idućih ${PRAG.pregled_dana} dana</span></button>
  </div>
  <div class="card tbl">
    <div class="ch"><div><h2>${{sve: "Sva sigurnosna oprema", hitno: "Hitno na pregled", uskoro: "Uskoro na pregled"}[PREG_FILT] || "Na redu za pregled"}</h2>
      <p class="sub">Poredano po hitnosti. Dodir na redak otvara karticu.${or ? " Za skupni pregled označi komade kvačicom." : ""}</p></div>
      ${PREG_FILT !== "red" ? `<button class="btn alt sm" id="preg_filtar" onclick="pregFilt('red')">Poništi filtar</button>` : `<button class="btn alt sm" id="preg_filtar" onclick="pregFilt('sve')">Prikaži sve (${sve.length})</button>`}</div>
    <div class="bar">
      <input class="search" type="search" id="preg_q" placeholder="Traži po nazivu, oznaci ili proizvođaču" value="${esc(PREG_Q)}" oninput="pregTrazi(this.value)" aria-label="Traži na Pregledima">
      <select id="preg_kat" aria-label="Kategorija" onchange="PREG_KAT=this.value;PREG_SEL.clear();render()"><option value="">Sve kategorije</option>
        ${[...new Set(sve.map(x => x.i.kat))].sort((a, b) => String(KAT[a] || a).localeCompare(String(KAT[b] || b), "hr")).map(k => `<option value="${esc(k)}" ${PREG_KAT === k ? "selected" : ""}>${esc(KAT[k] || k)}</option>`).join("")}</select>
    </div>
    <div id="preg_popis">
    ${or && moze.length ? `<div class="bar pregsel">
      <button class="btn sm" id="preg_upisi" ${PREG_SEL.size ? "" : "disabled"} onclick="skupniPregledForm()">Upiši pregled za označene (${PREG_SEL.size})</button>
      <button class="btn alt sm" onclick="scanPrompt('pregled')">Skeniraj komade</button>
      ${sviOznaceni ? "" : `<button class="btn alt sm" id="preg_oznaci" onclick="pregOznaci()">Označi sve u oružarstvu (${sviMoze.length})</button>`}
      ${PREG_SEL.size ? `<button class="btn alt sm" onclick="pregOdznaci()">Odznači sve</button>` : ""}</div>` : ""}
    ${list.length ? `<table><thead><tr>${or ? `<th class="sel"></th>` : ""}<th>Oznaka</th><th>Naziv</th><th>Gdje</th><th>Proizvedeno</th>
      <th>Rok rashoda</th><th>Zadnji pregled</th><th>Sljedeći</th><th>Stanje</th></tr></thead><tbody>
    ${list.map(({i, s}) => { const r = rashod(i), sp = sljPregled(i);
      return `<tr class="click" onclick="openItem(${js(i.id)})">
      ${or ? `<td class="sel" onclick="event.stopPropagation()"><label class="sel-l">${zaSkupniPregled(i)
        ? `<input type="checkbox" data-id="${esc(i.id)}" aria-label="Označi ${esc(i.id)}" ${PREG_SEL.has(i.id) ? "checked" : ""} onclick="pregSel(${js(i.id)}, this.checked)">`
        : `<input type="checkbox" disabled aria-label="${esc(i.id)} je ${i.status === "KARANTENA" ? "u karanteni" : "na servisu"}, pregledava se na svojoj kartici" title="Pregledaj ga na njegovoj kartici">`}</label></td>` : ""}
      <td class="mono">${esc(i.id)}</td>
      <td><div class="tname">${esc(i.naziv)}</div>${bezPonavljanja(i) ? `<div class="tsub">${esc(bezPonavljanja(i))}</div>` : ""}</td>
      <td class="tsub">${uOruzarstvu(i) ? esc(gdjeTekst(i, 1)) : `<b class="vani">${esc(gdjeJe(i))}</b>`}</td>
      <td>${i.datProiz ? fmt(i.datProiz) : (i.vijek ? `<span class="pill p-bad">nedostaje</span>` : `<span class="tsub">-</span>`)}</td>
      <td>${r ? fmt(r) : `<span class="tsub">${i.vijek || i.vijekUp ? "-" : "metal, bez roka"}</span>`}</td>
      <td>${fmt(i.zadnjiPregled)}</td>
      <td>${sp ? fmt(sp) : "-"}</td>
      <td>${psaPill(s)}</td></tr>`;
    }).join("")}</tbody></table>` : PREG_Q || PREG_KAT ? `<div class="empty"><b>Ništa ne odgovara pretrazi.</b>Promijeni upit ili kategoriju.
      <div class="acts" style="justify-content:center"><button class="btn alt sm" onclick="PREG_Q='';PREG_KAT='';render()">Poništi pretragu</button></div></div>`
      : `<div class="empty"><b>${esc(prazno[0])}</b>${esc(prazno[1])}</div>`}
    </div>
  </div>
  ${vServis()}`;
}
/* Servis prema uputama proizvođača: svi komadi s upisanim rokom, najprije oni kojima je rok prošao. */
function vServis(){
  const sa = S.items.map(i => ({i, s: servisStanje(i)})).filter(x => x.s).sort((a, b) => a.s.n - b.s.n);
  return `<div class="card tbl">
    <h2>Servis</h2>
    <p class="sub">Oprema kojoj proizvođač propisuje servis, npr. sprave, nosila i AED. Kad rok prođe, oprema se ne izdaje.
      Rok se upisuje u Uredi, a nakon servisa ${jeOruzar() ? "na kartici komada, gumbom Upiši servis" : "ga upisuje oružar"}.</p>
    ${sa.length ? `<table><thead><tr><th>Oznaka</th><th>Naziv</th><th>Gdje</th><th>Servis do</th><th>Stanje</th></tr></thead><tbody>
    ${sa.map(({i, s}) => `<tr class="click" onclick="openItem(${js(i.id)})"><td class="mono">${esc(i.id)}</td>
      <td><div class="tname">${esc(i.naziv)}</div></td><td class="tsub">${esc(gdjeTekst(i, 1))}</td><td>${fmt(i.servisDo)}</td>
      <td><span class="pill ${s.k === "bad" ? "p-bad" : s.k === "warn" ? "p-warn" : "p-ok"}">${esc(s.t)}</span></td></tr>`).join("")}</tbody></table>`
      : `<div class="empty"><b>Nijedan komad nema rok servisa</b>Upiši ga u Uredi, polje Sljedeći servis do.</div>`}
  </div>`;
}

/* Skupni pregled: isti datum, nalaz i napomena za više komada, upisano sve ili ništa.
   Bez argumenata uzima komade označene na Pregledima; s kartice kompleta dobiva njegov sadržaj i vraća se na nju. */
let SP = {ids: [], nazad: ""};
function skupniPregledForm(ids, nazad){
  SP = {ids: ids || [...PREG_SEL], nazad: nazad || ""};
  const a = SP.ids.map(byId).filter(Boolean), vani = a.filter(i => !uOruzarstvu(i));
  if(!a.length) return;
  list(`${glava(SP.nazad || "Pregledi", "Skupni pregled, " + komada(a.length))}
    <div class="sheet-b">
      <div class="note">${a.slice(0, 12).map(i => esc(i.id + " " + i.naziv)).join("<br>")}${a.length > 12 ? "<br>i još " + (a.length - 12) : ""}</div>
      ${vani.length ? `<div class="note w">${esc(nabroji(vani.map(i => i.id + " (" + gdjeJe(i) + ")")))} ${vani.length === 1 ? "nije" : "nisu"} u oružarstvu.
        Upiši pregled samo ako ${vani.length === 1 ? "ga" : "ih"} imaš pred sobom.</div>` : ""}
      <div class="frm">
        <div class="f"><label for="sp_dat">Datum pregleda</label><input type="date" id="sp_dat" value="${iso(0)}" max="${iso(0)}"></div>
        <div class="f"><label for="sp_tko">Pregled obavio</label><input type="text" id="sp_tko" value="${esc(JA ? JA.ime : "")}"></div>
        <div class="f full"><label for="sp_nalaz">Nalaz za sve${SP.nazad ? "" : " označene"}</label><select id="sp_nalaz" onchange="spNalaz(this.value)">
          <option value="" selected disabled>Odaberi nalaz</option>${NALAZI.map(n => `<option value="${n}">${NALAZ_NAZIV[n]}</option>`).join("")}</select>
          <div class="hint">Ako neki komad nije u istom stanju kao ostali, ${SP.nazad ? "" : "odznači ga i "}upiši mu pregled na njegovoj kartici.</div></div>
        <div class="f full note d" id="sp_upoz" style="display:none"></div>
        <div class="f full"><label for="sp_nap">Napomena <span class="opc">(nije obavezna)</span></label><input type="text" id="sp_nap"></div>
      </div>
      <div class="acts"><button class="btn" id="sp_spremi" onclick="spremiSkupniPregled()">Spremi pregled za ${komada(a.length)}</button>
        <button class="btn alt" onclick="${SP.nazad ? `openItem(${js(SP.nazad)})` : "closeSheet()"}">Odustani</button></div>
    </div>`);
}
/* "Za servis" i "Za rashod" povlače sve označene iz uporabe; rashod ima crveni gumb. */
function spNalaz(v){
  const u = el("sp_upoz"), b = el("sp_spremi"), n = SP.ids.length;
  u.style.display = /^ZA /.test(v) ? "" : "none";
  const svi = SP.nazad ? "Svi komadi" : "Svi označeni komadi";
  u.textContent = svi + (v === "ZA RASHOD" ? " trajno se rashoduju." : " idu na servis.") + " Ako je neki zadužen, vodi se kao vraćen.";
  b.className = "btn" + (v === "ZA RASHOD" ? " dgr" : "");
  b.textContent = (v === "ZA RASHOD" ? "Rashoduj " : "Spremi pregled za ") + komada(n);
}
async function spremiSkupniPregled(){
  const {ids, nazad} = SP, dat = val("sp_dat");
  if(!val("sp_nalaz")){ greskaPolja("sp_nalaz", "Odaberi nalaz za sve komade."); return; }   // korak 49
  if(!dat || dat > iso(0)){ greskaPolja("sp_dat", dat ? "Datum pregleda ne može biti u budućnosti." : "Upiši datum pregleda."); return; }
  // dok je obrazac bio otvoren, neki je komad možda otišao u karantenu ili rashod: tada se popis osvježi i ništa ne sprema
  const ok = ids.filter(id => { const i = byId(id); return i && zaSkupniPregled(i); });
  if(ok.length !== ids.length){
    if(!nazad) ids.forEach(id => { if(!ok.includes(id)) PREG_SEL.delete(id); });
    toast("Neki komad u međuvremenu više nije za skupni pregled. Provjeri popis pa spremi.", "warn");
    if(!ok.length){ if(nazad) openItem(nazad); else { closeSheet(); render(); } return; }
    const upisano = {sp_dat: dat, sp_tko: val("sp_tko"), sp_nalaz: val("sp_nalaz"), sp_nap: val("sp_nap")};
    skupniPregledForm(ok, nazad);
    for(const [k, v] of Object.entries(upisano)) if(el(k)) el(k).value = v;   // upisano ostaje, i nalaz (npr. za rashod)
    LIST_STANJE = "\u0000";   // i dalje su to izmjene: zatvaranje pita
    spNalaz(upisano.sp_nalaz);
    return;
  }
  if(await radnja(async () => {
      await rpc("upisi_preglede", {p_oprema: ids, p_datum: dat, p_pregledao: val("sp_tko"), p_nalaz: val("sp_nalaz"), p_napomena: val("sp_nap")});
      if(!nazad) PREG_SEL.clear();   // odmah, da se isti popis ne pošalje dvaput dok se podaci osvježavaju
    }, "Pregled je upisan za " + komada(ids.length) + ".") && nazad) openItem(nazad);
}

/* ---------- nabava i rokovi ---------- */
/* ---------- zahtjevi za nabavu ----------
   Oružar šalje zahtjev, admin ga odobrava ili odbija. Odobreno se naruči, a kad stigne,
   upisuje se u inventar. Pravila tijeka provodi baza (okidač nabava_plan_prije). */
const NAB_STATUS = {CEKA: ["p-warn", "Čeka admina"], ODOBRENO: ["p-ok", "Odobreno, za naručiti"], NARUCENO: ["p-info", "Naručeno"],
  ODBIJENO: ["p-mute", "Odbijeno"], STIGLO: ["p-ok", "Stiglo"], ODUSTALO: ["p-mute", "Povučeno"]};
const planOtvoren = () => PLAN.filter(p => ["CEKA", "ODOBRENO", "NARUCENO"].includes(p.status)
  || (p.status === "ODBIJENO" && p.odluceno && days(TODAY, d(p.odluceno)) <= 30));
function planNabave(){
  const or = jeOruzar(), pr = jeProcelnik(), otv = planOtvoren();
  const ukupno = otv.filter(p => p.status !== "ODBIJENO").reduce((s, p) => s + (p.cijena || 0) * p.kol, 0);
  const bezCijene = otv.filter(p => p.status !== "ODBIJENO" && !p.cijena).length;
  return `<div class="card">
    <div class="ch"><div><h2>Zahtjevi za nabavu</h2>
      <p class="sub">Oružar šalje zahtjev, admin ga odobrava. Odobreno se naručuje, a kad stigne, upisuje se u inventar.</p></div>
      ${or ? `<button class="btn sm" onclick="planForm()">Novi zahtjev</button>` : ""}</div>
    ${otv.length ? `<div class="lista">${otv.map(p => { const [kl, t] = NAB_STATUS[p.status] || ["p-mute", p.status];
      const opis = [p.cijena ? eur(p.cijena) + " po komadu" : "cijena nije upisana", p.nap,
        (p.dodao ? rod(clanPoImenu(p.dodao), "poslao") + " " + p.dodao : "poslano") + " " + fmtKratko(p.dodano),
        p.odlucio ? rod(clanPoImenu(p.odlucio), p.status === "ODBIJENO" ? "odbio" : "odobrio") + " " + p.odlucio + (p.odluceno ? " " + fmtKratko(p.odluceno) : "") : ""].filter(Boolean).join(" · ");
      // o nabavi admin odlučuje na svom mobitelu, ne PIN-om na tabletu (korak 40)
      const gumbi = pr && p.status === "CEKA" && !naStanici() ? `<button class="btn sm" onclick="odlukaNabave(${Number(p.id)})">Odluči</button>`
        : or ? `<button class="btn sm alt" onclick="planRadnje(${Number(p.id)})">Radnje</button>` : "";
      return `<div class="red stat">
        <span class="kat">${esc(p.kat)}</span>
        <span class="red-m"><span class="red-t">${esc(p.n)}<span class="x">× ${p.kol}</span></span>
          <span class="red-s">${esc(opis)}${/^https?:\/\//i.test(p.url || "") ? ` · <a href="${esc(p.url)}" target="_blank" rel="noopener noreferrer">stranica proizvoda</a>` : ""}</span>
          ${p.odgovor ? `<span class="red-s">Admin: ${esc(p.odgovor)}</span>` : ""}</span>
        <span class="red-p"><span class="pill ${kl}">${t}</span>${gumbi}</span></div>`; }).join("")}</div>
      ${ukupno || bezCijene ? `<p class="hint">${ukupno ? "Procjena: " + eur(ukupno) + "." : ""}${bezCijene ? " Bez cijene: " + bezCijene + "." : ""}</p>` : ""}`
      : `<div class="empty"><b>Nema otvorenih zahtjeva</b>Oružar ovdje šalje zahtjev za opremu koju treba kupiti.</div>`}
  </div>`;
}
function planRadnje(id){
  const p = PLAN.find(x => x.id === Number(id)); if(!p) return;
  const g = [];
  if(p.status === "ODOBRENO" || p.status === "NARUCENO") g.push(`<button class="btn bez-mreze" onclick="planStiglo(${Number(id)})">Stiglo, upiši u inventar</button>`);
  if(p.status === "ODOBRENO") g.push(`<button class="btn alt" onclick="planStatus(${Number(id)}, 'NARUCENO')">Naručeno</button>`);
  if(p.status === "CEKA") g.push(`<button class="btn alt" onclick="planForm(${Number(id)})">Uredi</button>`);
  if(p.status === "ODBIJENO") g.push(`<button class="btn bez-mreze" onclick="planForm(${Number(id)})">Ispravi i pošalji ponovno</button>`);
  if(["CEKA", "ODOBRENO", "NARUCENO", "ODBIJENO"].includes(p.status)) g.push(`<button class="btn alt" onclick="planStatus(${Number(id)}, 'ODUSTALO')">Povuci zahtjev</button>`);
  list(`${glava("Zahtjev za nabavu", p.n + " × " + p.kol)}
    <div class="sheet-b">
      <div class="note">${esc((NAB_STATUS[p.status] || ["", p.status])[1])}.${p.status === "CEKA" ? " Zahtjev čeka admina. Dok čeka, smiješ ga urediti." : ""}${p.odgovor ? " Admin: " + esc(p.odgovor) : ""}</div>
      <div class="acts">${g.join("")}<button class="btn alt" onclick="closeSheet()">Zatvori</button></div></div>`);
}
function planStatus(id, status){
  return radnja(() => izmijeni("nabava_plan", "id", id, {status}),
    status === "NARUCENO" ? "Označeno kao naručeno." : "Zahtjev je povučen.");
}
/* Odluka; u nizu (s Početne, "Kreni od prvog") odmah se otvara sljedeći zahtjev koji čeka. */
let NAB_NIZ = false;
async function odluciNabavu(id, odobri, odgovor){
  const ok = await radnja(() => izmijeni("nabava_plan", "id", id, {status: odobri ? "ODOBRENO" : "ODBIJENO", odgovor: odgovor || ""}),
    odobri ? "Zahtjev je odobren. Oružar ga može naručiti." : "Zahtjev je odbijen.");
  // ako se popis nije osvježio, i dalje zna da je o ovom zahtjevu odlučeno, pa se ne otvara ponovno
  const p = ok && PLAN.find(x => x.id === Number(id)); if(p && p.status === "CEKA") p.status = odobri ? "ODOBRENO" : "ODBIJENO";
  const sljedeci = ok && NAB_NIZ ? PLAN.filter(x => x.status === "CEKA" && x.id !== Number(id)).sort((a, b) => a.id - b.id)[0] : null;
  if(!sljedeci){ NAB_NIZ = false; return; }
  odlukaNabave(sljedeci.id, true);
  const h = el("sheet").querySelector(".sheet-h h3"); if(h){ h.tabIndex = -1; h.focus(); }   // čitač zaslona čuje sljedeći zahtjev
}
/* Admin odlučuje s cijelim zahtjevom pred sobom: količina, cijena i ukupno, razlog, poveznica i tko ga je poslao.
   Odobrenje se ne može poništiti, pa gumb ponavlja što se odobrava. */
function odlukaNabave(id, niz){
  const p = PLAN.find(x => x.id === Number(id)); if(!p) return;
  NAB_NIZ = !!niz;
  const jos = PLAN.filter(x => x.status === "CEKA" && x.id !== p.id).length;
  if(p.status !== "CEKA"){ toast("Zahtjev više ne čeka odobrenje.", "warn"); return; }
  const ukupno = p.cijena ? p.cijena * p.kol : 0, web = /^https?:\/\//i.test(p.url || "");
  list(`${glava("Zahtjev za nabavu", p.n)}
    <div class="sheet-b">
      <dl class="kv">
        <dt>Količina</dt><dd>${komada(p.kol)}</dd>
        <dt>Cijena</dt><dd>${p.cijena ? eur(p.cijena) + " po komadu, ukupno <b>" + eur(ukupno) + "</b>" : "nije upisana"}</dd>
        ${p.proiz || p.model ? `<dt>Proizvođač i model</dt><dd>${esc([p.proiz, p.model].filter(Boolean).join(" "))}</dd>` : ""}
        ${p.kat ? `<dt>Kategorija</dt><dd>${esc(KAT[p.kat] || p.kat)}</dd>` : ""}
        <dt>Zašto</dt><dd>${p.nap ? esc(p.nap) : `<span class="tsub">nije upisano</span>`}</dd>
        ${web ? `<dt>Proizvod</dt><dd><a href="${esc(p.url)}" target="_blank" rel="noopener noreferrer">stranica proizvoda</a></dd>` : ""}
        <dt>${esc(rod(clanPoImenu(p.dodao), "Poslao"))}</dt><dd>${esc(p.dodao || "oružar")}, ${fmtKratko(p.dodano)}</dd>
      </dl>
      ${p.cijena ? "" : `<div class="note w">Cijena nije upisana. Možeš odobriti i bez nje ili odbiti i tražiti cijenu.</div>`}
      <div class="frm"><div class="f full"><label for="nb_odg">Poruka oružaru <span class="opc">(nije obavezna; kod odbijanja napiši zašto)</span></label>
        <input type="text" id="nb_odg" placeholder="npr. pričekati proljetni proračun"></div></div>
      <div class="acts">
        <button class="btn" onclick="odluciNabavu(${Number(p.id)}, true, val('nb_odg'))">Odobri · ${komada(p.kol)}${ukupno ? " · " + eur(ukupno) : ""}</button>
        <button class="btn alt" onclick="odluciNabavu(${Number(p.id)}, false, val('nb_odg'))">Odbij</button>
        <button class="btn alt" onclick="NAB_NIZ=false;closeSheet()">Odustani</button></div>
      ${NAB_NIZ && jos ? `<p class="hint">Nakon odluke otvara se sljedeći zahtjev (još ${jos}).</p>` : ""}
    </div>`);
}
/* Stiglo: otvara Unos s podacima iz zahtjeva. Zahtjev se zatvara tek kad se oprema spremi. */
function planStiglo(id){
  const p = PLAN.find(x => x.id === Number(id)); if(!p) return;
  UNOS_PLAN = id; closeSheet(); go("novo");
  if(p.kat && KAT[p.kat]){ el("f_kat").value = p.kat; promjenaKategorije(p.kat); }
  el("f_naziv").value = p.n; el("f_proiz").value = p.proiz; el("f_model").value = p.model;
  if(p.cijena) el("f_vrij").value = p.cijena;
  if(el("f_vrsta") && p.vrsta) el("f_vrsta").value = p.vrsta;
  el("f_nab").value = iso(0); el("f_n").value = p.kol;
  toast("Podaci su preneseni iz zahtjeva za nabavu. Odaberi gdje živi i spremi.", "ok", 4500);
}
function planForm(id){
  const p = id ? PLAN.find(x => x.id === Number(id)) : null;
  list(`${glava("Zahtjev za nabavu", p ? (p.status === "ODBIJENO" ? "Ispravi i pošalji ponovno" : "Uredi zahtjev") : "Novi zahtjev za nabavu")}
    <div class="sheet-b">
      ${p && p.odgovor ? `<div class="note w"><b>Admin:</b> ${esc(p.odgovor)}</div>` : ""}
      <div class="frm">
      <div class="f full"><label for="pl_n">Naziv</label><input type="text" id="pl_n" value="${esc(p ? p.n : "")}" placeholder="npr. Scurion 1500 Headlamp"></div>
      <div class="f"><label for="pl_proiz">Proizvođač</label><input type="text" id="pl_proiz" value="${esc(p ? p.proiz : "")}"></div>
      <div class="f"><label for="pl_model">Model</label><input type="text" id="pl_model" value="${esc(p ? p.model : "")}"></div>
      <div class="f"><label for="pl_kat">Kategorija</label><select id="pl_kat">${Object.entries(KAT).map(([c, n]) =>
        `<option value="${esc(c)}" ${p && p.kat === c ? "selected" : ""}>${esc(n)}</option>`).join("")}</select></div>
      <div class="f"><label for="pl_kol">Komada</label><input type="number" id="pl_kol" value="${p ? p.kol : 1}" min="1" max="200" inputmode="numeric"></div>
      <div class="f"><label for="pl_cij">Cijena po komadu (EUR)</label><input type="number" id="pl_cij" value="${p && p.cijena ? p.cijena : ""}" min="0" step="0.01" inputmode="decimal"></div>
      <div class="f full"><label for="pl_url">Poveznica na proizvod</label><input type="text" id="pl_url" value="${esc(p ? p.url : "")}" placeholder="https://"></div>
      <div class="f full"><label for="pl_nap">Zašto treba</label><input type="text" id="pl_nap" value="${esc(p ? p.nap : "")}" placeholder="npr. za speleo tečaj, stare lampe ne drže punjenje"></div>
    </div>
    <div class="acts"><button class="btn" onclick="spremiPlan(${p ? Number(p.id) : "null"})">${p && p.status === "CEKA" ? "Spremi" : "Pošalji adminu"}</button>
      <button class="btn alt" onclick="closeSheet()">Odustani</button></div></div>`);
}
function spremiPlan(id){
  const p = id ? PLAN.find(x => x.id === Number(id)) : null;
  const naziv = val("pl_n"), kol = Math.round(Number(val("pl_kol")) || 0), cij = val("pl_cij"), url = val("pl_url");
  if(!naziv){ greskaPolja("pl_n", "Upiši naziv."); return; }
  if(kol < 1){ greskaPolja("pl_kol", "Broj komada mora biti barem 1."); return; }
  if(url && !/^https?:\/\//i.test(url)){ greskaPolja("pl_url", "Poveznica mora počinjati s https://"); return; }
  const polja = {naziv, proizvodac: val("pl_proiz"), model: val("pl_model"), kat: val("pl_kat") || null, kolicina: kol,
    cijena: cij === "" ? null : Math.max(0, Number(String(cij).replace(",", ".")) || 0), poveznica: url, napomena: val("pl_nap")};
  if(p && p.status === "ODBIJENO") polja.status = "CEKA";
  return radnja(() => p ? izmijeni("nabava_plan", "id", id, polja) : upisi("nabava_plan", [polja]),
    p && p.status === "CEKA" ? "Zahtjev je spremljen." : "Zahtjev je poslan adminu.");
}

function vNabava(){
  const or = jeOruzar(), ord = toOrder(), exp = expAlerts();
  return `${planNabave()}
  <div class="card tbl">
    <div class="ch"><div><h2>Potrošni materijal</h2>
      <p class="sub">Stavka koja padne na minimalnu zalihu ili ispod nje ulazi na listu za nabavu.</p></div>
      ${or ? `<button class="btn sm" onclick="potrosnoForm()">Dodaj stavku</button>` : ""}</div>
    ${S.cons.length ? `<table><thead><tr><th>Šifra</th><th>Naziv</th><th class="num">Na stanju</th><th class="num">Minimum</th>
      <th class="num">Naručiti</th><th>Gdje</th><th>Status</th><th></th></tr></thead><tbody>
    ${S.cons.slice().sort((a, b) => (a.kol - a.min) - (b.kol - b.min)).map(c => { const low = c.kol <= c.min;
      return `<tr><td class="mono">${esc(c.id)}</td><td class="tname">${esc(c.naziv)}</td>
      <td class="num">${c.kol} ${esc(c.jed)}</td><td class="num">${c.min}</td>
      <td class="num"><b>${low ? potreba(c) : 0}</b></td><td class="tsub">${esc([c.zona, c.mjesto].filter(Boolean).join(" · ") || "-")}</td>
      <td><span class="pill ${low ? (potreba(c) ? "p-bad" : "p-warn") : "p-ok"}">${low ? (potreba(c) ? "Naručiti" : "Na minimumu") : "Dovoljno"}</span></td>
      <td style="text-align:right">${or ? `
        <button class="btn sm alt" onclick="adj(${js(c.id)},-1)" aria-label="Jedan manje">&minus;</button>
        <button class="btn sm alt" onclick="adj(${js(c.id)},1)" aria-label="Jedan više">+</button>
        <button class="btn sm alt" onclick="potrosnoForm(${js(c.id)})">Uredi</button>` : ""}</td></tr>`;
    }).join("")}</tbody></table>` : `<div class="empty">Još nema upisanog potrošnog materijala.</div>`}
    ${ord.length ? `<div class="note w" style="margin:13px 0 0"><b>Lista za nabavu:</b> ${
      ord.map(c => esc(c.naziv) + " (" + (potreba(c) ? potreba(c) + " " + esc(c.jed) : "na minimumu") + ")").join(", ")}.</div>` : ""}
  </div>
  <div class="card tbl">
    <div class="ch"><div><h2>Rokovi</h2>
      <p class="sub">Sve što ističe: sanitetski materijal i lijekovi, hrana i voda, elektrode i baterije AED-a, registracija vozila.
        Upozorenje stiže ${PRAG.rok_dana} dana ranije.</p></div>
      ${or ? `<button class="btn sm" onclick="rokForm()">Dodaj rok</button>` : ""}</div>
    ${S.rokovi.length ? `<table><thead><tr><th>Oznaka</th><th>Naziv</th><th>Vrsta</th><th>Pripada</th><th class="num">Kol.</th>
      <th>Rok</th><th>Status</th><th></th></tr></thead><tbody>
    ${S.rokovi.map(r => ({r, n: days(d(r.rok), TODAY)})).sort((a, b) => a.n - b.n).map(({r, n}) => { const uz = r.opr ? byId(r.opr) : null;
      return `<tr><td class="mono">${esc(r.id)}</td><td class="tname">${esc(r.naziv)}</td>
      <td class="tsub">${esc(r.vrsta || "-")}</td>
      <td class="tsub">${uz ? `<a href="#" onclick="openItem(${js(uz.id)});return false">${esc(uz.naziv)}</a>` : esc(r.zona || "-")}</td>
      <td class="num">${r.kol}</td><td>${fmt(r.rok)}</td>
      <td><span class="pill ${n < 0 ? "p-bad" : n <= PRAG.rok_dana ? "p-warn" : "p-ok"}">${n < 0 ? "Isteklo prije " + Math.abs(n) + " d" : n <= PRAG.rok_dana ? "Ističe za " + n + " d" : "U roku"}</span></td>
      <td style="text-align:right">${or ? `<button class="btn sm alt" onclick="rokForm(${js(r.id)})">Uredi</button>` : ""}</td></tr>`;
    }).join("")}</tbody></table>` : `<div class="empty">Još nema upisanih rokova.</div>`}
    ${exp.filter(x => x.n < 0).length ? `<div class="note d" style="margin:13px 0 0">
      <b>Isteklo, zamijeniti:</b> ${exp.filter(x => x.n < 0).map(x => esc(x.r.naziv)).join(", ")}.</div>` : ""}
  </div>`;
}
function sljedecaOznaka(popis, prefiks){
  const n = popis.filter(x => x.id.startsWith(prefiks)).reduce((m, x) => Math.max(m, parseInt(x.id.slice(-3), 10) || 0), 0) + 1;
  return prefiks + String(n).padStart(3, "0");
}
function potrosnoForm(id){
  const c = id ? S.cons.find(x => x.id === id) : null;
  list(`${glava(c ? c.id : "", c ? "Uredi stavku" : "Nova stavka potrošnog materijala")}
    <div class="sheet-b"><div class="frm">
      <div class="f"><label for="t_id">Šifra</label><input type="text" id="t_id" value="${esc(c ? c.id : sljedecaOznaka(S.cons, "ZB-POT-"))}" ${c ? "disabled" : ""}></div>
      <div class="f"><label for="t_jed">Jedinica</label><input type="text" id="t_jed" value="${esc(c ? c.jed : "kom")}"></div>
      <div class="f full"><label for="t_naziv">Naziv</label><input type="text" id="t_naziv" value="${esc(c ? c.naziv : "")}" placeholder="npr. Baterije AA"></div>
      <div class="f"><label for="t_kol">Na stanju</label><input type="number" id="t_kol" min="0" inputmode="numeric" value="${c ? c.kol : 0}"></div>
      <div class="f"><label for="t_min">Minimalna zaliha</label><input type="number" id="t_min" min="0" inputmode="numeric" value="${c ? c.min : 0}"></div>
      <div class="f"><label for="t_zona">Zona</label><select id="t_zona">${zoneOpcije(c ? c.zona : "Z8", "bez zone")}</select></div>
      <div class="f"><label for="t_mjesto">Ladica ili polica</label><input type="text" id="t_mjesto" value="${esc(c ? c.mjesto : "")}"></div>
    </div>
    <div class="acts">
      <button class="btn" onclick="spremiPotrosno(${c ? js(c.id) : "null"})">Spremi</button>
      ${c ? `<button class="btn dgr" onclick="brisi('potrosno',${js(c.id)},${js(c.naziv)})">Obriši</button>` : ""}
      <button class="btn alt" onclick="closeSheet()">Odustani</button></div></div>`);
}
function spremiPotrosno(id){
  const p = {naziv: val("t_naziv"), jed: val("t_jed") || "kom", kol: Math.max(0, Number(val("t_kol")) || 0),
    min_kol: Math.max(0, Number(val("t_min")) || 0), zona: val("t_zona") || null, mjesto: val("t_mjesto")};
  if(!p.naziv){ greskaPolja("t_naziv", "Upiši naziv."); return; }
  if(id) return radnja(() => izmijeni("potrosno", "id", id, p), "Spremljeno.");
  p.id = val("t_id").toUpperCase();
  return radnja(() => upisi("potrosno", p), p.id + " je dodan.");
}
function rokForm(id){
  const r = id ? S.rokovi.find(x => x.id === id) : null;
  const kandidati = S.items.filter(i => i.status !== "RASHODOVANO" && !i.komplet && (jeKomplet(i) || ["KPL", "PPO", "VOZ", "KAM"].includes(i.kat)));
  list(`${glava(r ? r.id : "", r ? "Uredi rok" : "Novi rok")}
    <div class="sheet-b"><div class="frm">
      <div class="f"><label for="t_id">Oznaka</label><input type="text" id="t_id" value="${esc(r ? r.id : sljedecaOznaka(S.rokovi, "ZB-ROK-"))}" ${r ? "disabled" : ""}></div>
      <div class="f"><label for="t_vrsta">Vrsta</label><input type="text" id="t_vrsta" value="${esc(r ? r.vrsta : "")}" placeholder="npr. sanitetski materijal, vozila"></div>
      <div class="f full"><label for="t_naziv">Naziv</label><input type="text" id="t_naziv" value="${esc(r ? r.naziv : "")}" placeholder="npr. Elektrode za AED"></div>
      <div class="f"><label for="t_kol">Količina</label><input type="number" id="t_kol" min="0" inputmode="numeric" value="${r ? r.kol : 1}"></div>
      <div class="f"><label for="t_rok">Rok</label><input type="date" id="t_rok" value="${esc(r ? r.rok : "")}"></div>
      <div class="f"><label for="t_zona">Zona</label><select id="t_zona">${zoneOpcije(r ? r.zona : "Z0", "bez zone")}</select></div>
      <div class="f"><label for="t_opr">Pripada kompletu ili komadu</label><select id="t_opr"><option value="">ne pripada</option>
        ${kandidati.map(i => `<option value="${esc(i.id)}" ${r && r.opr === i.id ? "selected" : ""}>${esc(i.naziv)} (${esc(i.id)})</option>`).join("")}</select>
        <div class="hint">Rok se tada vidi i na kartici tog kompleta.</div></div>
    </div>
    <div class="acts">
      <button class="btn" onclick="spremiRok(${r ? js(r.id) : "null"})">Spremi</button>
      ${r ? `<button class="btn dgr" onclick="brisi('rokovi',${js(r.id)},${js(r.naziv)})">Obriši</button>` : ""}
      <button class="btn alt" onclick="closeSheet()">Odustani</button></div></div>`);
}
function spremiRok(id){
  const p = {naziv: val("t_naziv"), vrsta: val("t_vrsta"), kol: Math.max(0, Number(val("t_kol")) || 0),
    rok: val("t_rok"), zona: val("t_zona") || null, oprema_id: val("t_opr") || null};
  if(!p.naziv){ greskaPolja("t_naziv", "Upiši naziv."); return; }
  if(!p.rok){ greskaPolja("t_rok", "Upiši rok."); return; }
  if(id) return radnja(() => izmijeni("rokovi", "id", id, p), "Spremljeno.");
  p.id = val("t_id").toUpperCase();
  return radnja(() => upisi("rokovi", p), p.id + " je dodan.");
}
function brisi(tablica, id, naziv){
  potvrdi("Brisanje stavke", naziv + " (" + id + ") trajno se briše. Ovo se ne može poništiti.", "Obriši",
    () => radnja(() => obrisi(tablica, id), id + " je obrisan."), true);
}
async function adj(cid, delta){
  const c = S.cons.find(x => x.id === cid); if(!c) return;
  c.kol = Math.max(0, c.kol + delta); render();
  const ok = UCITAJ_OK;
  try{
    const kol = await rpc("potrosno_promjena", {p_id: cid, p_delta: delta});
    // učitavanje koje je završilo dok se ovo spremalo zamijenilo je popis: količina ide u stavku koja je sad na zaslonu
    const sad = S.cons.find(x => x.id === cid); if(sad) sad.kol = kol;
    const ucitano = UCITAJ_OK !== ok;
    nakonSpremanja(); render();
    // učitavanje koje je trajalo ili je u međuvremenu stiglo moglo je pročitati stanje prije promjene: novo, da podaci ne ostanu stari
    if(UCITAVA || ucitano) osvjezi().catch(() => {});
  }
  catch(e){ greska(e); try{ await osvjezi(); }catch(x){} }
}
