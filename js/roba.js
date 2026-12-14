"use strict";
/* Roba: odjeća i obuća po veličini i količini. */

/* ---------- roba: odjeća i obuća po veličini i količini ----------
   Roba se izdaje trajno i nema naljepnicu na svakom komadu. Član vidi svoje veličine, što mu je izdano
   i svoje zahtjeve. Oružar vodi skladište po veličinama, izdaje robu i odlučuje o zahtjevima. */
// Na policama piše (M) i (Ž), a jakne i hlače imaju veličine slovima (ORT) ili brojem (Goretex, kombinezon).
const MJERE = {kroj: "Kroj", majica: "Majica", jakna: "Jakna", jakna_br: "Jakna, broj", hlace: "Hlače", hlace_br: "Hlače, broj", obuca: "Obuća"};
const KROJ = {M: "muški kroj", Z: "ženski kroj"};
const brojcane = a => a.vel.length > 0 && a.vel.every(x => /^\d+$/.test(x));
// Veličina člana koja vrijedi za artikl: slovima ili brojem, ovisno o tome kako artikl ide.
const velClanaZa = (a, v) => a.mjera === "jedna" ? a.vel[0] : ((a.mjera === "obuca" ? v.obuca : v[a.mjera + (brojcane(a) ? "_br" : "")]) || "");
const MJERA_NAZIV = {jakna: "jakna i gornji dio", majica: "majica", hlace: "hlače", obuca: "obuća", jedna: "jedna veličina"};
const MJERA_VEL = {jakna: "XS, S, M, L, XL, 2XL, 3XL", majica: "XS, S, M, L, XL, 2XL, 3XL", hlace: "XS, S, M, L, XL, 2XL",
  obuca: "36, 37, 38, 39, 40, 41, 42, 43, 44, 45, 46, 47", jedna: "UNI"};
const VEL_PRIJEDLOG = {majica: MJERA_VEL.majica, jakna: MJERA_VEL.jakna, jakna_br: "36, 38, 40, 42, 44, 46, 48, 50, 52, 54, 56, 58",
  hlace: MJERA_VEL.hlace, hlace_br: "36, 38, 40, 42, 44, 46, 48, 50, 52, 54, 56, 58", obuca: MJERA_VEL.obuca};
const ROBA_STATUS = {CEKA: ["p-warn", "Čeka oružara"], NARUCENO: ["p-info", "Naručeno"], IZDANO: ["p-ok", "Izdano"],
  ODBIJENO: ["p-mute", "Odbijeno"], OTKAZANO: ["p-mute", "Otkazano"]};
const artOd = id => ROBA.art.find(a => a.id === Number(id));
const zalihaOd = (art, vel) => ((ROBA.zal[art] || {})[vel]) || 0;
const velNaziv = v => v === "UNI" ? "jedna veličina" : v;
const imeClana = id => { const c = CL.find(x => x.id === id); return c ? c.ime : (JA && id === JA.id ? JA.ime : "Član"); };
const velicineClana = id => (JA && id === JA.id && !pravaOruzara()) ? MOJE_VEL : ((CL.find(c => c.id === id) || {}).velicine || {});
const robaOtvoreni = () => ROBA.zah.filter(z => z.status === "CEKA" || z.status === "NARUCENO");
const imaRobu = () => ROBA.art.length > 0 || pravaOruzara();

function velicineKartice(v){
  return `<div class="velg">${Object.entries(MJERE).map(([k, n]) =>
    `<span class="velc"><span>${n}</span><b>${esc(v[k] || "–")}</b></span>`).join("")}</div>`;
}
/* Zaliha po veličini. Istaknuta je veličina koju netko traži; žuto je ispod najmanje zalihe. */
function zalihaTraka(a, istakni){
  return `<div class="zalg">${a.vel.map(v => { const n = zalihaOd(a.id, v);
    return `<span class="zalc${v === istakni ? " ist" : ""}${n ? "" : " nula"}${a.min && n < a.min ? " nisko" : ""}">
      <b>${esc(v)}</b><span>${n}</span></span>`; }).join("")}</div>`;
}
function najbliza(a, vel){
  const i = a.vel.indexOf(vel); if(i < 0) return "";
  for(let k = 1; k < a.vel.length; k++)
    for(const j of [i + k, i - k]){ const v = a.vel[j]; if(v && zalihaOd(a.id, v)) return " Najbliža je " + velNaziv(v) + " (" + zalihaOd(a.id, v) + ")."; }
  return "";
}
function izdanoLista(list, or){
  if(!list.length) return `<p class="sub" style="margin:0">Još ništa nije izdano.</p>`;
  return `<div class="lista">${list.map(x => { const a = artOd(x.art);
    return `<div class="red stat"><span class="red-m"><span class="red-t">${esc(a ? a.n : "Artikl")}</span>
      <span class="red-s">${esc(velNaziv(x.vel))}${x.kol > 1 ? " × " + x.kol : ""} · izdano ${fmt(x.datum)}${x.izdao ? ", " + esc(x.izdao) : ""}${x.nap ? " · " + esc(x.nap) : ""}</span></span>
      ${or ? `<span class="red-p"><button class="btn sm alt" onclick="vratiRobuForm(${Number(x.id)})">Vrati</button></span>` : ""}</div>`; }).join("")}</div>`;
}
/* Zahtjevi: oružar na popisu vidi ime člana, u kartonu člana i član sam vide naziv artikla. */
function zahtjeviLista(list, or, uKartonu){
  return `<div class="lista">${list.map(z => { const a = artOd(z.art), [kl, t] = ROBA_STATUS[z.status] || ["p-mute", z.status];
    const otvoren = z.status === "CEKA" || z.status === "NARUCENO", n = a ? zalihaOd(a.id, z.vel) : 0;
    const naslov = or && !uKartonu ? imeClana(z.clan) : (a ? a.n : "Artikl");
    const opis = [or && !uKartonu && a ? a.n : "", "veličina " + velNaziv(z.vel), "zatraženo " + fmtKratko(z.datum), z.razlog].filter(Boolean).join(" · ");
    return `<div class="zad${z.status === "CEKA" ? " w" : ""}">
      <div class="zad-h"><div><b>${esc(naslov)}</b><span class="zs">${esc(opis)}</span></div>
        <div class="red-p"><span class="pill ${kl}">${t}</span></div></div>
      ${or && otvoren && a ? `${zalihaTraka(a, z.vel)}
        <p class="hint" style="margin:0">${n ? "Na skladištu: " + n + "." : "Veličine " + esc(velNaziv(z.vel)) + " nema na skladištu." + esc(najbliza(a, z.vel))}</p>` : ""}
      ${z.odgovor ? `<p class="hint" style="margin:0">Oružar: ${esc(z.odgovor)}</p>` : ""}
      ${or && otvoren ? `<div class="zad-a"><button class="btn sm" onclick="izdajRobuForm(${js(z.clan)}, ${Number(z.art)}, ${js(z.vel)}, ${Number(z.id)})">Izdaj</button>
        ${z.status === "CEKA" ? `<button class="btn sm alt" onclick="odluciRobu(${Number(z.id)}, 'NARUCENO', '')">Naručeno</button>` : ""}
        <button class="btn sm alt" onclick="odbijRobuForm(${Number(z.id)})">Odbij</button></div>` : ""}
      ${!or && otvoren ? `<div class="zad-a"><button class="btn sm alt" onclick="otkaziRobu(${Number(z.id)})">Otkaži zahtjev</button></div>` : ""}
    </div>`; }).join("")}</div>`;
}

function vRoba(){ return jeOruzar() ? vRobaOruzar() : vRobaClan(); }
function vRobaClan(){
  const moje = ROBA.izd.filter(x => x.clan === JA.id);
  const zah = ROBA.zah.filter(z => z.clan === JA.id && z.status !== "OTKAZANO").slice(0, 12);
  return `<div class="card">
    <div class="ch"><div><h2>Moja roba</h2><p class="sub">Odjeća i obuća izdana tebi trajno. Novu tražiš ovdje, a izdaje je oružar.</p></div>
      ${ROBA.art.some(a => a.aktivan) ? `<button class="btn sm" onclick="zatraziRobuForm()">Zatraži robu</button>` : ""}</div>
    <div class="blk"><span class="lab">Moje veličine</span>${velicineKartice(MOJE_VEL)}
      <p class="hint"><a href="#" onclick="velicineForm(${js(JA.id)});return false">Upiši ili promijeni veličine</a></p></div>
    <div class="blk"><span class="lab">Izdano tebi</span>${izdanoLista(moje, false)}</div>
    ${zah.length ? `<div class="blk"><span class="lab">Moji zahtjevi</span>${zahtjeviLista(zah, false)}</div>` : ""}
  </div>`;
}
function vRobaOruzar(){
  const otv = robaOtvoreni(), clanovi = CL.filter(c => c.aktivan && c.uloga !== "stanica");
  const zaNabavu = [];
  ROBA.art.forEach(a => a.vel.forEach(v => { const n = zalihaOd(a.id, v), t = otv.filter(z => z.art === a.id && z.vel === v).length;
    if(t > n) zaNabavu.push(a.n + " " + velNaziv(v) + " × " + (t - n)); }));
  return `<div class="bar"><button class="btn sm" onclick="izdajRobuForm()">Izdaj robu</button>
      <button class="btn alt sm" onclick="artiklForm()">Novi artikl</button></div>
    <div class="card">
      <h2>Zahtjevi</h2>
      <p class="sub">Član traži robu svoje veličine. Izdaj je, označi kao naručenu ili odbij uz obrazloženje.</p>
      ${otv.length ? zahtjeviLista(otv, true) : `<div class="empty"><b>Nema otvorenih zahtjeva</b>Novi zahtjevi pojavit će se ovdje.</div>`}
      ${zaNabavu.length ? `<div class="note w" style="margin:12px 0 0"><b>Za nabavu:</b> ${esc(zaNabavu.join(", "))}.</div>` : ""}
    </div>
    <div class="card">
      <h2>Skladište</h2>
      <p class="sub">Komada po veličini. Žuto je ispod najmanje zalihe.</p>
      ${ROBA.art.length ? `<div class="robal">${ROBA.art.map(a => `<div class="robaa">
          <div class="robaa-h"><span class="robaa-n"><b>${esc(a.n)}</b>
            <span class="tsub">${esc(MJERA_NAZIV[a.mjera] || a.mjera)} · ukupno ${a.vel.reduce((s, v) => s + zalihaOd(a.id, v), 0)}${a.aktivan ? "" : " · više se ne izdaje"}</span></span>
            <span class="robaa-a"><button class="btn sm alt" onclick="primkaForm(${Number(a.id)})">Primka</button>
              <button class="btn sm alt" onclick="artiklForm(${Number(a.id)})">Uredi</button></span></div>
          ${zalihaTraka(a)}</div>`).join("")}</div>`
        : `<div class="empty"><b>Još nema artikala</b>Dodaj artikl, npr. jaknu, s veličinama koje se izdaju.</div>`}
    </div>
    <div class="card">
      <h2>Po članu</h2>
      <p class="sub">Veličine i ono što je izdano. Dodir na člana otvara njegov karton robe.</p>
      <div class="lista">${clanovi.map(c => { const v = c.velicine || {}, n = ROBA.izd.filter(x => x.clan === c.id).reduce((s, x) => s + x.kol, 0);
        const vs = Object.keys(MJERE).filter(k => v[k]).map(k => k === "kroj" ? (KROJ[v[k]] || "") : MJERE[k] + " " + v[k]).join(" · ");
        const t = otv.filter(z => z.clan === c.id).length;
        return `<button class="red" onclick="robaKarton(${js(c.id)})"><span class="red-m"><span class="red-t">${esc(c.ime)}</span>
          <span class="red-s">${vs ? esc(vs) : "veličine nisu upisane"}</span></span>
          <span class="red-p">${t ? `<span class="pill p-warn">Traži ${t}</span>` : ""}<span class="pill p-mute">${komada(n)}</span></span><span class="chev">&rsaquo;</span></button>`; }).join("")}</div>
    </div>`;
}
/* Karton robe jednog člana: veličine, otvoreni zahtjevi i izdano. */
function robaKarton(id){
  const or = jeOruzar(), izd = ROBA.izd.filter(x => x.clan === id), zah = robaOtvoreni().filter(z => z.clan === id);
  list(`${glava("Roba", imeClana(id))}
    <div class="sheet-b">
      <div class="blk"><span class="lab">Veličine</span>${velicineKartice(velicineClana(id))}
        <p class="hint"><a href="#" onclick="velicineForm(${js(id)});return false">Upiši ili promijeni veličine</a></p></div>
      ${zah.length ? `<div class="blk"><span class="lab">Traži</span>${zahtjeviLista(zah, or, true)}</div>` : ""}
      <div class="blk"><span class="lab">Izdano</span>${izdanoLista(izd, or)}</div>
      <div class="acts">${or ? `<button class="btn bez-mreze" onclick="izdajRobuForm(${js(id)})">Izdaj robu</button>` : ""}
        <button class="btn alt" onclick="closeSheet()">Zatvori</button></div>
    </div>`);
}

/* ---------- roba: obrasci ---------- */
function izdajRobuForm(clanId, artId, vel, zahId){
  const arts = ROBA.art.filter(a => a.aktivan || a.id === Number(artId));
  if(!arts.length){ toast("Prvo dodaj artikl robe.", "warn"); artiklForm(); return; }
  const a0 = artOd(artId) || arts[0], clanovi = CL.filter(c => c.aktivan && c.uloga !== "stanica");
  const bezClana = zahId && !clanovi.some(c => c.id === clanId);   // član iz zahtjeva više nije aktivan
  list(`${glava("Roba", "Izdaj robu")}
    <div class="sheet-b"><div class="frm">
      <div class="f full"><label for="r_clan">Član</label><select id="r_clan" onchange="robaVelPrijedlog();robaGumb()" ${zahId ? "disabled" : ""}>
        <option value="">Odaberi člana…</option>
        ${clanovi.map(c => `<option value="${esc(c.id)}" ${c.id === clanId ? "selected" : ""}>${esc(c.ime)}</option>`).join("")}</select></div>
      <div class="f full"><label for="r_art">Artikl</label><select id="r_art" onchange="robaVelPrijedlog()">
        ${arts.map(a => `<option value="${Number(a.id)}" ${a.id === a0.id ? "selected" : ""}>${esc(a.n)}</option>`).join("")}</select></div>
      <div class="f"><label for="r_vel">Veličina</label><select id="r_vel"></select></div>
      <div class="f"><label for="r_kol">Količina</label><input type="number" id="r_kol" value="1" min="1" max="20" inputmode="numeric" oninput="robaGumb()"></div>
      <div class="f full"><label for="r_nap">Napomena</label><input type="text" id="r_nap" placeholder="npr. zamjena za poderanu"></div>
    </div>
    ${bezClana ? `<div class="note d">Član koji je poslao zahtjev više nije aktivan, pa mu se roba ne izdaje. Zahtjev odbij.</div>`
      : zahId ? `<p class="hint">Izdaje se po zahtjevu ovog člana. Artikl i veličinu smiješ zamijeniti, npr. ženskim krojem.</p>` : ""}
    <div class="acts"><button class="btn" id="r_izdaj" onclick="spremiIzdavanje(${zahId ? Number(zahId) : "null"})" ${bezClana ? "disabled" : ""}>Izdaj</button>
      <button class="btn alt" onclick="closeSheet()">Odustani</button></div></div>`);
  robaVelPrijedlog(vel); robaGumb();
}
/* Gumb ponavlja izbor: "Izdaj · 1 komad · Ana Perić". */
function robaGumb(){
  const b = el("r_izdaj"); if(!b) return;
  const c = CL.find(x => x.id === val("r_clan")), kol = Math.round(Number(val("r_kol")) || 0);
  b.textContent = "Izdaj" + (kol > 0 ? " · " + komada(kol) : "") + (c ? " · " + c.ime : "");
}
/* Popis veličina s brojem na skladištu; unaprijed je odabrana tražena ili članova veličina. */
function robaVelPrijedlog(vel){
  const a = artOd(val("r_art")); if(!a) return;
  const clanova = velClanaZa(a, velicineClana(val("r_clan")));
  const odabrana = vel || clanova;
  el("r_vel").innerHTML = a.vel.map(v => { const n = zalihaOd(a.id, v);
    return `<option value="${esc(v)}" ${v === odabrana ? "selected" : ""}>${esc(velNaziv(v))} · ${n ? n + " na skladištu" : "nema"}${v === clanova && a.mjera !== "jedna" ? " · veličina člana" : ""}</option>`; }).join("");
}
function spremiIzdavanje(zahId){
  const a = artOd(val("r_art")), v = val("r_vel"), c = val("r_clan"), kol = Math.round(Number(val("r_kol")) || 0);
  if(!c){ greskaPolja("r_clan", "Odaberi kome se izdaje."); return; }
  if(!a || !v){ greskaPolja(a ? "r_vel" : "r_art", "Odaberi artikl i veličinu."); return; }
  if(kol < 1){ greskaPolja("r_kol", "Količina mora biti barem 1."); return; }
  if(zalihaOd(a.id, v) < kol){ greskaPolja("r_kol", "Na skladištu nema dovoljno veličine " + velNaziv(v) + ". Upiši primku ili odaberi drugu veličinu."); return; }
  return radnja(() => rpc("izdaj_robu", {p_clan: c, p_artikl: a.id, p_velicina: v, p_kolicina: kol, p_napomena: val("r_nap"), p_zahtjev: zahId}),
    "Izdano: " + a.n + ", " + velNaziv(v) + " · " + imeClana(c));
}
function odluciRobu(id, status, odgovor){
  return radnja(() => rpc("odluci_robu", {p_zahtjev: id, p_status: status, p_odgovor: odgovor || ""}),
    status === "NARUCENO" ? "Zahtjev je označen kao naručen." : "Zahtjev je odbijen.");
}
function odbijRobuForm(id){
  list(`${glava("Roba", "Odbij zahtjev")}
    <div class="sheet-b"><div class="frm"><div class="f full"><label for="r_odg">Obrazloženje za člana</label>
      <input type="text" id="r_odg" placeholder="npr. jakna je izdana prošle godine"></div></div>
    <div class="acts"><button class="btn" onclick="odluciRobu(${Number(id)}, 'ODBIJENO', val('r_odg'))">Odbij</button>
      <button class="btn alt" onclick="closeSheet()">Odustani</button></div></div>`);
}
function otkaziRobu(id){
  // potvrda kaže točno što se otkazuje
  const x = ROBA.zah.find(r => r.id === Number(id)), a = x ? artOd(x.art) : null;
  potvrdi("Otkaži zahtjev", (a ? a.n + ", " + velNaziv(x.vel) : "Zahtjev za robu") + ": zahtjev se otkazuje. Možeš ga poslati ponovno.", "Otkaži zahtjev",
    () => radnja(() => rpc("otkazi_robu", {p_zahtjev: id}), "Zahtjev je otkazan."));
}
function vratiRobuForm(id){
  const x = ROBA.izd.find(y => y.id === id), a = x && artOd(x.art); if(!x) return;
  list(`${glava("Roba", "Povrat robe")}
    <div class="sheet-b">
      <div class="note"><b>${esc(imeClana(x.clan))}</b> vraća ${esc(a ? a.n : "artikl")}, ${esc(velNaziv(x.vel))}${x.kol > 1 ? " × " + x.kol : ""}.
        Ispravna roba ide natrag na skladište, istrošena ne.</div>
      <div class="acts"><button class="btn" onclick="vratiRobu(${Number(id)}, true)">Vrati na skladište</button>
        <button class="btn alt" onclick="vratiRobu(${Number(id)}, false)">Istrošeno, ne vraća se</button>
        <button class="btn alt" onclick="closeSheet()">Odustani</button></div></div>`);
}
function vratiRobu(id, naZalihu){
  return radnja(() => rpc("vrati_robu", {p_izdano: id, p_na_zalihu: naZalihu}), naZalihu ? "Vraćeno na skladište." : "Povrat je upisan.");
}
function primkaForm(artId){
  const a = artOd(artId); if(!a) return;
  list(`${glava("Roba", "Primka: " + a.n)}
    <div class="sheet-b"><div class="frm">
      <div class="f"><label for="p_vel">Veličina</label><select id="p_vel">
        ${a.vel.map(v => `<option value="${esc(v)}">${esc(velNaziv(v))} · sada ${zalihaOd(a.id, v)}</option>`).join("")}</select></div>
      <div class="f"><label for="p_kol">Komada</label><input type="number" id="p_kol" value="1" step="1" inputmode="numeric">
        <div class="hint">Za ispravak upiši minus, npr. -1.</div></div>
    </div>
    <div class="acts"><button class="btn" onclick="spremiPrimku(${Number(a.id)})">Spremi</button>
      <button class="btn alt" onclick="closeSheet()">Odustani</button></div></div>`);
}
function spremiPrimku(artId){
  const kol = Math.round(Number(val("p_kol")) || 0), v = val("p_vel");
  if(!kol){ greskaPolja("p_kol", "Upiši koliko je komada."); return; }
  return radnja(() => rpc("primi_robu", {p_artikl: artId, p_velicina: v, p_kolicina: kol}),
    (kol > 0 ? "Na skladište je dodano " : "Sa skladišta je oduzeto ") + Math.abs(kol) + ", veličina " + velNaziv(v) + ".");
}
function artiklForm(id){
  const a = id ? artOd(id) : null;
  list(`${glava("Roba", a ? "Uredi artikl" : "Novi artikl")}
    <div class="sheet-b"><div class="frm">
      <div class="f full"><label for="a_naziv">Naziv</label><input type="text" id="a_naziv" value="${esc(a ? a.naziv : "")}" placeholder="npr. ORT jakna"></div>
      <div class="f"><label for="a_kroj">Kroj</label><select id="a_kroj"><option value="">Za sve</option>
        ${Object.entries(KROJ).map(([k, n]) => `<option value="${k}" ${a && a.kroj === k ? "selected" : ""}>${n}</option>`).join("")}</select></div>
      <div class="f"><label for="a_mj">Mjesto</label><select id="a_mj"><option value="">Nije upisano</option>
        ${MJ.map(m => `<option value="${esc(m.id)}" ${(a ? a.mjId : "R-BIJELI") === m.id ? "selected" : ""}>${esc(m.n)}</option>`).join("")}</select></div>
      <div class="f"><label for="a_pol">Polica <span class="opc">(nije obavezna)</span></label><input type="text" id="a_pol" value="${esc(a ? a.polica : "")}" placeholder="npr. 2"></div>
      <div class="f"><label for="a_mjera">Koja veličina člana vrijedi</label><select id="a_mjera" onchange="artiklMjera()">
        ${Object.entries(MJERA_NAZIV).map(([k, n]) => `<option value="${k}" ${(a ? a.mjera : "jakna") === k ? "selected" : ""}>${esc(n)}</option>`).join("")}</select></div>
      <div class="f"><label for="a_min">Najmanja zaliha po veličini</label><input type="number" id="a_min" value="${a ? a.min : 1}" min="0" inputmode="numeric"></div>
      <div class="f full"><label for="a_vel">Veličine, odvojene zarezom</label><input type="text" id="a_vel" value="${esc(a ? a.vel.join(", ") : MJERA_VEL.jakna)}">
        <div class="hint">Redom kako idu, od najmanje do najveće.</div></div>
      ${a ? `<div class="f full"><label class="sw"><input type="checkbox" id="a_akt" ${a.aktivan ? "checked" : ""}>Još se izdaje</label></div>` : ""}
    </div>
    <div class="acts"><button class="btn" onclick="spremiArtikl(${a ? Number(a.id) : "null"})">Spremi</button>
      <button class="btn alt" onclick="closeSheet()">Odustani</button></div></div>`);
}
function artiklMjera(){
  const p = el("a_vel"); if(!p) return;
  if(!p.value.trim() || Object.values(MJERA_VEL).includes(p.value.trim())) p.value = MJERA_VEL[val("a_mjera")] || "";
}
function spremiArtikl(id){
  const naziv = val("a_naziv"), vel = [...new Set(val("a_vel").split(/[,;]+/).map(x => x.trim().toUpperCase()).filter(Boolean))];
  if(!naziv){ greskaPolja("a_naziv", "Upiši naziv artikla."); return; }
  if(!vel.length){ greskaPolja("a_vel", "Upiši barem jednu veličinu."); return; }
  const polja = {naziv, mjera: val("a_mjera"), velicine: vel, min_kol: Math.max(0, Math.round(Number(val("a_min")) || 0)),
    kroj: val("a_kroj") || null, mjesto_id: val("a_mj") || null, polica: val("a_pol")};
  if(id) polja.aktivan = !!(el("a_akt") && el("a_akt").checked);
  return radnja(() => id ? izmijeni("roba_artikli", "id", id, polja) : upisi("roba_artikli", [polja]),
    id ? "Artikl je spremljen." : "Artikl je dodan. Upiši primku za veličine na skladištu.");
}
function velicineForm(clanId){
  const v = velicineClana(clanId);
  list(`${glava("Roba", "Veličine · " + imeClana(clanId))}
    <div class="sheet-b"><div class="frm">
      <div class="f full"><label for="v_kroj">Kroj</label><select id="v_kroj"><option value="">Svejedno</option>
        ${Object.entries(KROJ).map(([k, n]) => `<option value="${k}" ${v.kroj === k ? "selected" : ""}>${n.replace(" kroj", "")}</option>`).join("")}</select></div>
      ${Object.entries(MJERE).filter(([k]) => k !== "kroj").map(([k, n]) => `<div class="f"><label for="v_${k}">${n}</label>
        <input type="text" id="v_${k}" list="vl_${k}" value="${esc(v[k] || "")}" autocapitalize="characters" spellcheck="false" placeholder="${k.endsWith("_br") ? "npr. 50" : k === "obuca" ? "npr. 43" : "npr. L"}">
        <datalist id="vl_${k}">${VEL_PRIJEDLOG[k].split(", ").map(x => `<option value="${esc(x)}">`).join("")}</datalist></div>`).join("")}
    </div>
    <p class="hint">Jakne i hlače ORT idu slovima, a Goretex i kombinezon brojem.</p>
    <div class="acts"><button class="btn" onclick="spremiVelicine(${js(clanId)})">Spremi</button>
      <button class="btn alt" onclick="closeSheet()">Odustani</button></div></div>`);
}
function spremiVelicine(clanId){
  const p = {}; Object.keys(MJERE).forEach(k => { const x = val("v_" + k).toUpperCase(); if(x) p[k] = x; });
  return radnja(() => rpc("postavi_velicine", {p_velicine: p, p_clan: clanId === (JA && JA.id) ? null : clanId}), "Veličine su spremljene.");
}
function zatraziRobuForm(){
  const arts = ROBA.art.filter(a => a.aktivan);
  if(!arts.length){ toast("Roba još nije upisana.", "warn"); return; }
  list(`${glava("Roba", "Zatraži robu")}
    <div class="sheet-b"><div class="frm">
      <div class="f full"><label for="r_art">Što trebaš</label><select id="r_art" onchange="robaVelZahtjev()">
        ${arts.map(a => `<option value="${Number(a.id)}">${esc(a.n)}</option>`).join("")}</select></div>
      <div class="f"><label for="r_vel">Veličina</label><select id="r_vel"></select></div>
      <div class="f full"><label for="r_razlog">Zašto</label><input type="text" id="r_razlog" maxlength="300" placeholder="npr. stara je poderana"></div>
    </div>
    <div class="acts"><button class="btn" onclick="posaljiZahtjevRobe()">Pošalji oružaru</button>
      <button class="btn alt" onclick="closeSheet()">Odustani</button></div></div>`);
  robaVelZahtjev();
}
function robaVelZahtjev(){
  const a = artOd(val("r_art")); if(!a) return;
  const moja = velClanaZa(a, MOJE_VEL);
  el("r_vel").innerHTML = a.vel.map(v => `<option value="${esc(v)}" ${v === moja ? "selected" : ""}>${esc(velNaziv(v))}${v === moja && a.mjera !== "jedna" ? " · tvoja veličina" : ""}</option>`).join("");
}
function posaljiZahtjevRobe(){
  const a = artOd(val("r_art")), v = val("r_vel");
  if(!a || !v){ greskaPolja(a ? "r_vel" : "r_art", "Odaberi što trebaš i veličinu."); return; }
  return radnja(() => rpc("zatrazi_robu", {p_artikl: a.id, p_velicina: v, p_razlog: val("r_razlog")}), "Zahtjev je poslan oružaru.");
}
