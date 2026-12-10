"use strict";
/* Zadužnice po članu: odobravanje, povrat. */

/* ---------- zadužnice: po članu ----------
   Glavno pitanje ove kartice je "što je kod koga". Zato su zaduženja složena po članu,
   a zadužnica (više komada traženih zajedno) vidi se dok čeka odobrenje. */
const fmtKratko = x => { const t = d(String(x).slice(0, 10)); return t ? t.getDate() + ". " + (t.getMonth() + 1) + "." : "-"; };
function poClanovima(list){
  const m = new Map();
  list.forEach(l => { if(!m.has(l.clanId)) m.set(l.clanId, {id: l.clanId, ime: l.clan, a: []}); m.get(l.clanId).a.push(l); });
  return [...m.values()].sort((x, y) => (Number(y.a.some(kasni)) - Number(x.a.some(kasni))) || x.ime.localeCompare(y.ime, "hr"));
}
function stavkeSRokom(a){
  const m = new Map();
  a.forEach(l => { const it = byId(l.opr), k = (it ? it.naziv : l.opr) + "|" + (l.trajno ? "" : l.rok); if(!m.has(k)) m.set(k, []); m.get(k).push(l); });
  return `<div class="zad-s">${[...m.values()].map(ls => { const l = ls[0], it = byId(l.opr);
    return `<button class="it${kasni(l) ? " k" : ""}" onclick="openItem(${js(l.opr)})">${esc(it ? it.naziv : l.opr)}${ls.length > 1 ? `<b>× ${ls.length}</b>` : ""}${l.trajno ? "" : `<i>do ${fmtKratko(l.rok)}</i>`}</button>`; }).join("")}</div>`;
}
function tijeloClana(a){
  const sr = a.filter(l => !l.trajno).sort((x, y) => x.rok.localeCompare(y.rok)), tr = a.filter(l => l.trajno);
  return `<div class="zadt">` + (sr.length ? `<div class="zad-l">S rokom povrata</div>${stavkeSRokom(sr)}` : "")
    + (tr.length ? `<div class="zad-l">Trajno, osobna oprema</div>${stavkeSRokom(tr)}` : "") + `</div>`;
}
function clanKartica(c, radnje){
  const sr = c.a.filter(l => !l.trajno).sort((x, y) => x.rok.localeCompare(y.rok)), tr = c.a.filter(l => l.trajno);
  const k = "c" + c.id; ZADREG[k] = {k, a: c.a, l: c.a[0]};
  const opis = [sr.length ? sr.length + " s rokom" : "", tr.length ? tr.length + " trajno" : ""].filter(Boolean).join(", ");
  return `<div class="zad ${sr.some(kasni) ? "b" : ""}">
    <div class="zad-h"><div><b>${esc(c.ime)}</b><span class="zs">${komada(c.a.length)} · ${opis}</span></div>
      <div class="red-p">${sr.length ? rokPill(sr[0]) : ""}${tr.length ? `<span class="pill p-mute">Trajno ${tr.length}</span>` : ""}</div></div>
    ${tijeloClana(c.a)}
    ${slikeClana(c.a, c.id)}
    ${radnje ? `<div class="zad-a"><button class="btn sm" onclick="povratZad(${js(k)})">Zaprimi povrat</button>
      <button class="btn sm alt" onclick="clanKarton(${js(c.id)})">Karton člana</button></div>` : ""}
  </div>`;
}
/* Članovi vide kod koga je oprema (ime i rok), ali ne i tuđu povijest. */
function kodKogaJe(){
  const m = new Map();
  Object.entries(S.vani).forEach(([opr, v]) => { if(JA && v.clan === JA.ime) return; if(!m.has(v.clan)) m.set(v.clan, []); m.get(v.clan).push(Object.assign({opr}, v)); });
  if(!m.size) return "";
  return `<div class="card">
    <h2>Kod koga je što</h2>
    <p class="sub">Oprema koja je trenutno kod drugih članova. Ako ti treba nešto od toga, dogovori se izravno.</p>
    <div class="lista">${[...m.entries()].sort((a, b) => a[0].localeCompare(b[0], "hr")).map(([ime, a]) => `<div class="zad">
      <div class="zad-h"><div><b>${esc(ime)}</b><span class="zs">${komada(a.length)}</span></div></div>
      ${stavkeSRokom(a.map(x => ({opr: x.opr, rok: x.rok, trajno: x.trajno, status: "AKTIVNO"})))}</div>`).join("")}</div>
  </div>`;
}
function tablicaPovijesti(stara, sClanom){
  const opis = l => l.status === "VRACENO" ? ((l.vrat && l.rok && d(l.vrat) > d(l.rok)) ? ["p-warn", "Vraćeno s kašnjenjem"] : ["p-ok", "Vraćeno"])
    : l.status === "ODBIJENO" ? ["p-warn", "Odbijeno"] : ["p-mute", "Otkazano"];
  return `<table><thead><tr><th>Oznaka</th><th>Oprema</th>${sClanom ? "<th>Član</th>" : ""}<th>Izdano</th>
    <th>Vraćeno</th><th>Napomena</th><th>Status</th></tr></thead><tbody>
    ${stara.map(l => { const it = byId(l.opr), [k, t] = opis(l);
      return `<tr class="click" onclick="openItem(${js(l.opr)})"><td class="mono">${esc(l.opr)}</td><td class="tname">${esc(it ? it.naziv : "-")}</td>
      ${sClanom ? `<td>${esc(l.clan)}</td>` : ""}<td>${fmt(l.od)}</td><td>${fmt(l.vrat)}</td>
      <td class="tsub">${esc(l.status === "ODBIJENO" ? (l.razlog || "-") : (l.stanje && l.stanje !== "ISPRAVNO" ? (NALAZ_NAZIV[l.stanje] || l.stanje) + (l.opis ? ": " + l.opis : "") : (l.svrha || "-")))}</td>
      <td><span class="pill ${k}">${t}</span></td></tr>`;
    }).join("")}</tbody></table>`;
}
function vZad(){
  const or = jeOruzar(), vid = l => or || moja(l);
  const zah = poZaduznici(zahtjevi().filter(vid));
  const akt = aktivna().filter(vid), clanovi = poClanovima(akt);
  const stara = S.loans.filter(l => l.status !== "ZAHTJEV" && l.status !== "AKTIVNO" && vid(l));
  const kasnih = clanovi.filter(c => c.a.some(kasni)).length;
  return `
  <div class="card">
    <div class="ch"><div><h2>${or ? "Čeka odobrenje" : "Moji zahtjevi"}</h2>
      <p class="sub">${or ? "Odobri cijelu zadužnicu ili iz nje makni pojedini komad. Kad komad izdaš jednom članu, ostali zahtjevi za njega sami se odbijaju."
        : "Zaduženje vrijedi tek kad ga oružar odobri."}</p></div>
      <button class="btn sm" onclick="go('oprema')">Nova zadužnica</button></div>
    ${zah.length ? `<div class="lista">${zah.map(zadKartica).join("")}</div>` : `<div class="empty">Nema zadužnica na čekanju.</div>`}
  </div>
  <div class="card">
    <h2>${or ? "Što je kod koga" : "Kod mene"}</h2>
    <p class="sub">${or ? (clanovi.length ? komada(akt.length) + " kod " + clanovi.length + (clanovi.length === 1 ? " člana" : " članova")
        + (kasnih ? ". Kasni: " + kasnih + "." : ". Sve je u roku.") + " Uz svaki komad piše do kada je zadužen, a osobna oprema je trajna." : "")
      : (akt.length ? "Oprema zadužena na tvoje ime. Povrat zaprima oružar." : "")}</p>
    ${clanovi.length ? `<div class="lista">${clanovi.map(c => clanKartica(c, or)).join("")}</div>`
      : `<div class="empty">${or ? "Nitko trenutno nema zaduženu opremu." : "Na tvoje ime nije ništa zaduženo."}</div>`}
  </div>
  ${or ? "" : kodKogaJe()}
  <div class="card tbl">
    <h2>Povijest</h2>
    <p class="sub">Vraćena oprema i odbijeni zahtjevi ostaju zapisani.${stara.length >= 300 ? " Prikazano je zadnjih 300." : ""}</p>
    ${stara.length ? tablicaPovijesti(stara, or) : `<div class="empty">Još nema zatvorenih zadužnica.</div>`}
  </div>`;
}
/* Karton člana: sve što je trenutno kod njega, što čeka odobrenje i što je nedavno vratio. */
function clanKarton(id){
  const c = CL.find(x => x.id === id), akt = aktivna().filter(l => l.clanId === id);
  const zah = poZaduznici(zahtjevi().filter(l => l.clanId === id));
  const stara = S.loans.filter(l => l.clanId === id && l.status === "VRACENO").slice(0, 12);
  const ime = c ? c.ime : (akt[0] ? akt[0].clan : (zah[0] ? zah[0].l.clan : "Član"));
  const k = "c" + id; if(akt.length) ZADREG[k] = {k, a: akt, l: akt[0]};
  list(`${glava(c ? (ULOGE[c.uloga] || "član") + (c.aktivan ? "" : " · isključen") : "", ime)}
    <div class="sheet-b">
      ${akt.length ? `<div class="blk"><span class="lab">Trenutno zaduženo · ${komada(akt.length)}</span>${tijeloClana(akt)}${slikeClana(akt, id)}</div>`
        : `<div class="empty">Trenutno nema zaduženu opremu.</div>`}
      ${zah.length ? `<div class="pov"><h4>Čeka odobrenje</h4><div class="lista">${zah.map(zadKartica).join("")}</div></div>` : ""}
      ${stara.length ? `<div class="pov"><h4>Zadnje vraćeno</h4>${stara.map(l => { const it = byId(l.opr);
        return `<div class="pv"><span class="pd">${fmt(l.vrat)}</span><span>${esc(it ? it.naziv : l.opr)} <span class="mono tsub">${esc(l.opr)}</span></span>
          ${l.stanje && l.stanje !== "ISPRAVNO" ? `<span class="ps">${esc((NALAZ_NAZIV[l.stanje] || l.stanje) + (l.opis ? ": " + l.opis : ""))}</span>` : ""}</div>`; }).join("")}</div>` : ""}
      <div class="acts">
        ${akt.length ? `<button class="btn bez-mreze" onclick="povratZad(${js(k)})">Zaprimi povrat</button>` : ""}
        ${c && c.aktivan ? `<button class="btn bez-mreze ${akt.length ? "alt" : ""}" onclick="zaduziClana(${js(id)})">Nova zadužnica za člana</button>` : ""}
        <button class="btn alt" onclick="closeSheet()">Zatvori</button></div>
    </div>`);
}
function zaduziClana(id){
  KOS_F = Object.assign({}, KOS_F, {clan: id}); closeSheet(); go("oprema");
  toast("Dodaj opremu plusom na popisu, pa otvori zadužnicu.", "ok");
}

function odobriZad(k){
  const g = ZADREG[k]; if(!g) return;
  const l = g.l, imaSig = g.a.some(x => { const it = byId(x.opr); return it && it.psa; });
  list(`${glava("", "Odobri zadužnicu")}
    <div class="sheet-b">
      <div class="note"><b>${esc(l.clan)}</b> traži ${komada(g.a.length)}${l.svrha ? ". Aktivnost: " + esc(l.svrha) : ""}.
        Makni kvačicu s komada koji ne izdaješ.${imaSig ? " Sigurnosnu opremu pregledaj prije izdavanja." : ""}</div>
      <div class="lista" style="margin-bottom:14px">${g.a.map(x => { const it = byId(x.opr), zap = it ? zapreka(it) : "oprema ne postoji";
        return `<label class="cb ${zap ? "off" : ""}"><input type="checkbox" class="o_cb" value="${x.id}" ${zap ? "disabled" : "checked"}>
          <span>${esc(it ? it.naziv : x.opr)}<small><span class="mono">${esc(x.opr)}</span>${it ? " · " + esc(gdjeTekst(it, 1)) : ""}${zap ? " · ne može se izdati: " + esc(zap.toLowerCase()) : ""}</small></span></label>`; }).join("")}</div>
      <div class="frm"><div class="f full"><label for="l_rok">Rok povrata</label>
        <input type="date" id="l_rok" min="${iso(0)}" value="${esc(l.rok && l.rok >= iso(0) ? l.rok : iso(PRAG.zaduzenje_dana))}">
        <div class="hint">Traženo do ${fmt(l.rok)}. Zaduženje počinje danas.</div></div></div>
      <div class="acts">
        <button class="btn" onclick="odluciZad(${js(k)})">Odobri i izdaj</button>
        <button class="btn alt" onclick="odbijZad(${js(k)})">Odbij sve</button>
        <button class="btn alt" onclick="closeSheet()">Odustani</button></div>
    </div>`);
}
function odluciZad(k){
  const g = ZADREG[k]; if(!g) return;
  const rok = val("l_rok");
  if(!rok || rok < iso(0)){ greskaPolja("l_rok", "Rok povrata mora biti danas ili kasnije."); return; }
  const da = [...document.querySelectorAll(".o_cb")].filter(c => c.checked).map(c => Number(c.value));
  if(!da.length){ toast("Nijedan komad nije označen. Ako ne izdaješ ništa, odbij zadužnicu.", "warn"); return; }
  const izuzmi = g.a.map(x => x.id).filter(id => !da.includes(id));
  if(g.l.z) return radnja(() => rpc("odluci_zaduznicu", {p_zaduznica: g.l.z, p_odobri: true, p_razlog: "", p_rok: rok, p_izuzmi: izuzmi}),
    "Zadužnica je odobrena: " + komada(da.length) + ", rok " + fmt(rok));
  return radnja(() => rpc("odluci_zahtjev", {p_id: g.l.id, p_odobri: true, p_razlog: "", p_rok: rok}), "Zahtjev je odobren, rok " + fmt(rok));
}
function odbijZad(k){
  const g = ZADREG[k]; if(!g) return;
  list(`${glava("", "Odbij zadužnicu")}
    <div class="sheet-b">
      <div class="note">${esc(g.l.clan)} će vidjeti da je zadužnica odbijena i tvoje obrazloženje.</div>
      <div class="frm"><div class="f full"><label for="l_raz">Obrazloženje</label>
        <input type="text" id="l_raz" placeholder="npr. treba nam za vježbu u subotu"></div></div>
      <div class="acts">
        <button class="btn dgr" onclick="potvrdiOdbij(${js(k)})">Odbij zadužnicu</button>
        <button class="btn alt" onclick="closeSheet()">Odustani</button></div>
    </div>`);
}
function potvrdiOdbij(k){
  const g = ZADREG[k]; if(!g) return;
  const raz = val("l_raz");
  if(g.l.z) return radnja(() => rpc("odluci_zaduznicu", {p_zaduznica: g.l.z, p_odobri: false, p_razlog: raz, p_rok: null, p_izuzmi: []}), "Zadužnica je odbijena.");
  return radnja(() => rpc("odluci_zahtjev", {p_id: g.l.id, p_odobri: false, p_razlog: raz, p_rok: null}), "Zahtjev je odbijen.");
}
function otkaziZad(k){
  const g = ZADREG[k]; if(!g) return;
  potvrdi("Otkazivanje zahtjeva", "Zadužnica za " + komada(g.a.length) + " se otkazuje. Opremu možeš zatražiti ponovno.", "Otkaži zahtjev",
    () => g.l.z ? radnja(() => rpc("otkazi_zaduznicu", {p_zaduznica: g.l.z}), "Zahtjev je otkazan.")
                : radnja(() => rpc("otkazi_zahtjev", {p_id: g.l.id}), "Zahtjev je otkazan."));
}
/* Povrat po komadu: oružar označi što je vraćeno i za svaki komad je li u redu, uz napomenu.
   Što nije u redu traži opis i ide u karantenu, s tim opisom kao razlogom. Trajno zaduženo nije unaprijed označeno. */
function povratZad(k, skenirano){
  const g = ZADREG[k]; if(!g) return;
  const a = g.a.filter(x => x.status === "AKTIVNO").sort((x, y) => Number(x.trajno) - Number(y.trajno) || (x.rok || "").localeCompare(y.rok || ""));
  const imaSig = a.some(x => { const it = byId(x.opr); return it && it.psa; });
  // nakon skeniranja označeno je točno ono što je skenirano; inače sve osim trajno zaduženog
  const odabir = skenirano || g.oznaci;   // s Početne: označeno ono zbog čega je kartica (kasni ili javljeno)
  const oznaci = x => odabir ? odabir.has(x.id) : (a.length === 1 || !x.trajno);
  const napomene = [...new Set(g.a.filter(x => x.status === "AKTIVNO").map(x => x.pnap).filter(Boolean))];   // svaka napomena člana, jednom
  list(`${glava("", "Povrat: " + g.l.clan)}
    <div class="sheet-b">
      <div class="note">Označi što je vraćeno; neoznačeno ostaje zaduženo. Za svaki komad odaberi je li u redu.
        Komad koji nije u redu ide u karantenu, s tvojim opisom.${imaSig ? " Sigurnosnu opremu pregledaj prije nego što je vratiš na mjesto." : ""}</div>
      ${napomene.length ? `<div class="note w">${esc(g.l.clan)} uz povrat: ${napomene.map(esc).join(" · ")}</div>` : ""}
      <div class="pov-lista">${a.map(x => { const it = byId(x.opr), kar = it && it.status === "KARANTENA";
        // prijavljen kao oštećen dok je bio vani: ostaje u karanteni, a povrat bilježi prijavu (nema izbora "U redu")
        if(kar) return `<div class="pov-st kar" data-id="${Number(x.id)}">
          <label class="cb"><input type="checkbox" class="r_cb" value="${Number(x.id)}" ${oznaci(x) ? "checked" : ""}>
            <span>${esc(it.naziv)}<small><span class="mono">${esc(x.opr)}</span> · ostaje u karanteni do pregleda</small></span></label>
          <div class="note d">Prijavljeno oštećenje${it.prijava ? ": " + esc(prijavaTekst(it)) : ""}.</div>
        </div>`;
        return `<div class="pov-st" data-id="${Number(x.id)}">
          <label class="cb"><input type="checkbox" class="r_cb" value="${Number(x.id)}" ${oznaci(x) ? "checked" : ""}>
            <span>${esc(it ? it.naziv : x.opr)}<small><span class="mono">${esc(x.opr)}</span>${x.trajno ? " · trajno zaduženo" : " · rok " + fmt(x.rok)}${it ? " · vraća se na: " + esc(gdjeTekst(it, 1)) : ""}</small></span></label>
          <div class="pov-izbor">
            <div class="seg" role="group" aria-label="Stanje ${esc(x.opr)}">
              <button type="button" class="on" aria-pressed="true" onclick="povratStanje(this, true)">U redu</button>
              <button type="button" aria-pressed="false" onclick="povratStanje(this, false)">Nije u redu</button></div>
            <input type="text" class="r_opis" maxlength="500" placeholder="Napomena, nije obavezna" aria-label="Napomena za ${esc(x.opr)}"></div>
        </div>`; }).join("")}</div>
      <div class="acts"><button class="btn" onclick="zaprimiZad()">Zaprimi označeno</button>
        ${a.length > 1 ? `<button class="btn alt" onclick="scanPrompt('povrat', ${js(k)})">Skeniraj vraćeno</button>` : ""}
        <button class="btn alt" onclick="closeSheet()">Odustani</button></div>
    </div>`);
}
function povratStanje(b, ok){
  const st = b.closest(".pov-st"), inp = st.querySelector(".r_opis");
  st.dataset.ispravno = ok ? "" : "ne"; st.classList.toggle("nije", !ok);
  b.parentNode.querySelectorAll("button").forEach(x => { x.classList.toggle("on", x === b); x.setAttribute("aria-pressed", String(x === b)); });
  const kod = st.querySelector(".mono").textContent;
  inp.placeholder = ok ? "Napomena, nije obavezna" : "Što nije u redu? Obavezno";
  inp.setAttribute("aria-label", ok ? "Napomena za " + kod : "Što nije u redu sa " + kod + ", obavezno");
  inp.setAttribute("aria-required", String(!ok));
  if(ok) makniGresku(inp);   // "U redu": opis više ne treba
  if(!ok){ st.querySelector(".r_cb").checked = true; inp.focus(); }
}
function zaprimiZad(){
  const st = [...document.querySelectorAll(".pov-st")].filter(s => s.querySelector(".r_cb").checked);
  if(!st.length){ toast("Označi barem jedan komad.", "warn"); return; }
  // kao u bazi: razmaci, NBSP i nevidljivi razmak ne vrijede kao opis
  const prazno = v => !v.replace(/[\s\u00a0\u200b\u2028\u2029\ufeff]/g, "");
  const bez = st.find(s => s.dataset.ispravno === "ne" && prazno(s.querySelector(".r_opis").value));
  if(bez){ greskaPolja(bez.querySelector(".r_opis"), "Opiši što nije u redu."); return; }
  const stavke = st.map(s => ({id: Number(s.dataset.id), ispravno: s.dataset.ispravno !== "ne", opis: s.querySelector(".r_opis") ? s.querySelector(".r_opis").value.trim() : ""}));
  const los = stavke.filter(x => !x.ispravno).length, ids = stavke.map(x => x.id);
  // sigurnosna oprema (i komplet s njom) vraćena kao neispravna izlazi iz karantene pregledom: tada nema Poništi
  const opr = id => { const l = S.loans.find(x => x.id === id); return l ? byId(l.opr) : null; };
  const psaLos = stavke.some(x => { const i = opr(x.id); return !x.ispravno && i && (i.psa || (DJECA[i.id] || []).some(c => c.psa)); });
  // komad koji je već u karanteni (prijava dok je bio vani) ostaje u njoj do pregleda: ni tada nema Poništi
  const kar = stavke.filter(x => { const i = opr(x.id); return i && i.status === "KARANTENA"; }).length;
  // Poništi (10 minuta, samo onaj tko je zaprimio): zaduženja su opet aktivna, a prijava oštećenja iz povrata nestaje
  const ponisti = () => radnja(() => rpc("ponisti_povrat", {p_ids: ids}),
    "Povrat je poništen. " + (ids.length === 1 ? "Komad je opet zadužen." : "Komadi su opet zaduženi."), true);   // otvoreni list ostaje
  return radnja(() => rpc("zaprimi_povrat", {p_stavke: stavke}), "Povrat je zaprimljen: " + komada(stavke.length) + "."
    + (los ? (los === 1 ? " Komad koji nije u redu je u karanteni." : " Komadi koji nisu u redu su u karanteni.") : "")
    + (kar ? " Prijavljeno oštećenje ostaje u karanteni do pregleda." : ""), false, psaLos || kar ? null : ponisti);
}
function povratForm(lid){
  const l = S.loans.find(x => x.id === lid); if(!l) return;
  const k = "p" + lid; ZADREG[k] = {k, a: [l], l};
  povratZad(k);
}
