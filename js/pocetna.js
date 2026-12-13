"use strict";
/* Zadužnica kao kartica i Početna (ploča poslova). */

/* ---------- zadužnica kao kartica (ploča i kartica Zadužnice) ---------- */
function rokPill(l){
  if(l.trajno) return `<span class="pill p-mute">Trajno</span>`;
  const n = days(d(l.rok), TODAY);
  return `<span class="pill ${n < 0 ? "p-bad" : n <= 3 ? "p-warn" : "p-info"}">${n < 0 ? "Kasni " + Math.abs(n) + " d" : n === 0 ? "Rok je danas" : "Još " + n + " d"}</span>`;
}
function stavkeZaduznice(a){
  const m = new Map();
  a.forEach(l => { const it = byId(l.opr), n = it ? it.naziv : l.opr; if(!m.has(n)) m.set(n, []); m.get(n).push(l); });
  return `<div class="zad-s">${[...m.entries()].map(([n, ls]) =>
    `<button class="it" onclick="openItem(${js(ls[0].opr)})">${esc(n)}${ls.length > 1 ? `<b>× ${ls.length}</b>` : ""}</button>`).join("")}</div>`;
}
function zadKartica(g){
  const l = g.l, or = jeOruzar(), n = g.a.length;
  let pill = "", kl = "", gumbi = "", pod = "";
  if(l.status === "ZAHTJEV"){
    pill = `<span class="pill p-warn">Čeka odobrenje</span>`; kl = "w";
    pod = komada(n) + " · do " + fmt(l.rok);
    gumbi = or ? `<button class="btn sm" onclick="odobriZad(${js(g.k)})">Odobri</button><button class="btn sm alt" onclick="odbijZad(${js(g.k)})">Odbij</button>`
      : (moja(l) ? `<button class="btn sm alt" onclick="otkaziZad(${js(g.k)})">Otkaži zahtjev</button>` + (l.z ? `<button class="btn sm alt" onclick="dodajSlikuForm(${js(l.z)})">Dodaj fotografiju</button>` : "") : "");
  }else if(l.status === "AKTIVNO"){
    const najgori = g.a.slice().sort((a, b) => (a.rok || "9999").localeCompare(b.rok || "9999"))[0];
    pill = rokPill(najgori); kl = g.a.some(kasni) ? "b" : "";
    pod = komada(n) + (l.trajno ? " · od " + fmt(l.od) : " · izdano " + fmt(l.od) + ", rok " + fmt(najgori.rok));
    const jav = g.a.filter(x => x.javljen);
    if(jav.length){ pill = `<span class="pill p-info">Povrat javljen</span>`; kl = ""; pod += " · povrat javljen " + danMj(jav[0].javljen); }
    gumbi = or ? `<button class="btn sm" onclick="povratZad(${js(g.k)})">Zaprimi povrat</button>`
      : (moja(l) ? (g.a.some(x => !x.javljen) ? `<button class="btn sm" onclick="javiPovratForm(${js(g.k)})">Javi povrat</button>` : "")
        + (l.z ? `<button class="btn sm alt" onclick="dodajSlikuForm(${js(l.z)})">Dodaj fotografiju</button>` : "") : "");
  }
  const napJ = [...new Set(g.a.map(x => x.pnap).filter(Boolean))].join(" · ");
  return `<div class="zad ${kl}">
    <div class="zad-h"><div><b>${esc(or ? l.clan : (l.svrha || "Zadužnica"))}</b>
      <span class="zs">${esc(pod)}${or && l.svrha ? " · " + esc(l.svrha) : ""}</span></div>${pill}</div>
    ${stavkeZaduznice(g.a)}
    ${napJ ? `<p class="sub" style="margin:8px 0 0">Napomena uz povrat: ${esc(napJ)}</p>` : ""}
    ${slikeZad(l.z, l.clanId)}
    ${gumbi ? `<div class="zad-a">${gumbi}</div>` : ""}
  </div>`;
}

/* ---------- ploča ---------- */
function vPloca(){ return jeStanica() ? vPlocaStanica() : jeOruzar() ? vPlocaOruzar() : vPlocaClan(); }

function heroSpremnost(){
  const s = spremnost();
  if(!s.ima) return "";
  const stanje = s.prob.length ? "nije" : s.upoz.length ? "upoz" : "";
  const naslov = s.prob.length ? "Zona 0 nije spremna" : "Zona 0 je spremna";
  const pod = s.prob.length ? (s.prob.length === 1 ? "Jedna stvar dijeli stanicu od pune spremnosti." : s.prob.length + " stvari dijele stanicu od pune spremnosti.")
    : s.upoz.length ? "Sve je na mjestu. Uskoro treba riješiti:" : "Sve je na mjestu, pregledano i u roku.";
  const red = (x, u) => `<li class="${u ? "u" : ""}"><button type="button" class="z0-b" onclick="${x.id ? "openItem(" + js(x.id) + ")" : "go('nabava')"}"><b>${esc(x.n)}</b> <span>${esc(x.t)}</span></button></li>`;
  return `<div class="hero ${stanje}">
    <div class="hm">
      <div class="k">Spremnost za akciju</div>
      <h2><span class="st"></span>${naslov}</h2>
      <p>${pod}</p>
      ${s.prob.length || s.upoz.length ? `<ul>${s.prob.slice(0, 4).map(x => red(x)).join("")}${s.upoz.slice(0, Math.max(0, 4 - s.prob.length)).map(x => red(x, 1)).join("")}</ul>` : ""}
    </div>
    <div class="ha">
      <span class="k">${komada(s.n)} · ${s.kompleti} ${s.kompleti === 1 ? "komplet" : "kompleta"}${s.zadnja ? "<br>kompleti provjereni " + fmt(s.zadnja) : ""}</span>
    </div>
  </div>`;
}
function trebaRijesiti(){
  const pa = psaAlerts(), kar = quarantine(), nab = toOrder(), exp = expAlerts();
  const G = {sig: {t: "Povući iz uporabe ili pregledati", r: []}, kas: {t: "Kasni povrati", r: []},
    rok: {t: "Rokovi", r: []}, pre: {t: "Pregled uskoro", r: []}, nab: {t: "Za nabavu", r: []}};
  const dodaj = (g, o) => { const p = G[g].r.find(x => x.id === o.id);
    if(p){ p.pills.push(...o.pills); p.bad = p.bad || o.bad; } else G[g].r.push(o); };
  const pl = (k, t) => `<span class="pill p-${k}">${esc(t)}</span>`;
  pa.filter(x => x.s.k === "bad").forEach(x => dodaj("sig", {bad: 1, pills: [pl("bad", x.s.t)], id: x.i.id, n: x.i.naziv, a: gdjeTekst(x.i, 1)}));
  kar.forEach(i => dodaj("sig", {bad: 1, pills: [pl("bad", "Karantena")], id: i.id, n: i.naziv, a: "pregledati i odlučiti"}));
  poClanovima(kasne()).forEach(c => { const prvi = c.a.slice().sort((x, y) => x.rok.localeCompare(y.rok))[0];
    G.kas.r.push({bad: 1, pills: [pl("bad", "Kasni " + Math.abs(days(d(prvi.rok), TODAY)) + " d")], n: c.ime,
      a: komada(c.a.length) + ", rok je bio " + fmt(prvi.rok), klik: "clanKarton(" + js(c.id) + ")"}); });
  exp.filter(x => x.n < 0).forEach(x => dodaj("rok", {bad: 1, pills: [pl("bad", "Isteklo")], id: x.r.id, n: x.r.naziv, a: "izbaciti i nadopuniti", nab: 1}));
  exp.filter(x => x.n >= 0).forEach(x => dodaj("rok", {pills: [pl("warn", "Ističe za " + x.n + " d")], id: x.r.id, n: x.r.naziv, a: x.r.vrsta || "rok", nab: 1}));
  pa.filter(x => x.s.k === "warn").forEach(x => dodaj("pre", {pills: [pl("warn", x.s.t)], id: x.i.id, n: x.i.naziv, a: gdjeTekst(x.i, 1)}));
  nab.forEach(c => dodaj("nab", {pills: [pl("warn", potreba(c) ? "Naručiti " + potreba(c) + " " + c.jed : "Na minimumu")], id: c.id, n: c.naziv, a: "ispod minimalne zalihe", nab: 1}));
  const gs = Object.values(G).filter(g => g.r.length);
  if(!gs.length) return `<div class="empty"><b>Nema otvorenih stavki</b>Sve je na svom mjestu.</div>`;
  return gs.map(g => `<div class="grp">
    <div class="grp-h"><span class="gd ${g.r.some(r => r.bad) ? "bad" : ""}"></span>${esc(g.t)}<span class="gn">${g.r.length}</span></div>
    <div class="lista">${g.r.slice(0, 8).map(r => `<button class="red ${r.bad ? "b" : "w"}" onclick="${r.klik || (r.nab ? "go('nabava')" : "openItem(" + js(r.id) + ")")}">
      <span class="red-m"><span class="red-t">${esc(r.n)}</span>
        <span class="red-s">${r.id ? `<span class="mono">${esc(r.id)}</span> &middot; ` : ""}${esc(r.a)}</span></span>
      <span class="red-p">${r.pills.join("")}</span><span class="chev">&rsaquo;</span></button>`).join("")}
      ${g.r.length > 8 ? `<div class="hint">i još ${g.r.length - 8}. Sve je na kartici ${g === G.nab || g === G.rok ? "Nabava i rokovi" : "Pregledi"}.</div>` : ""}</div>
  </div>`).join("");
}
function vaniPoClanu(){
  const cl = poClanovima(aktivna().filter(l => !l.trajno));
  if(!cl.length) return `<div class="empty">Ništa nije vani.</div>`;
  return `<div class="lista">${cl.map(c => { const prvi = c.a.slice().sort((x, y) => x.rok.localeCompare(y.rok))[0];
    return `<button class="red ${c.a.some(kasni) ? "b" : ""}" onclick="clanKarton(${js(c.id)})">
      <span class="red-m"><span class="red-t">${esc(c.ime)}</span><span class="red-s">${komada(c.a.length)} · najraniji rok ${fmt(prvi.rok)}</span></span>
      <span class="red-p">${rokPill(prvi)}</span><span class="chev">&rsaquo;</span></button>`; }).join("")}</div>`;
}
function karticaKarte(){
  if(!POST.tlocrt || !MJ.length) return "";
  return `<div class="card">
    <div class="ch"><div><h2>Karta oružarstva</h2><p class="sub">Zelena točka: sve je na mjestu. Žuta: nešto treba pažnju. Dodirni regal za popis.</p></div>
      <button class="btn alt sm" onclick="go('karta')">Otvori kartu</button></div>
    <div class="kartaw mala">${kartaSvg({pogled: "sve", sel: ""})}</div>
  </div>`;
}

/* Oružar na ploči dobiva popis poslova, najhitnije na vrhu. Svaki posao ima radnju na jedan dodir.
   Oznaka iznad naslova (vrsta) piše se samo kad kaže nešto što naslov ne kaže: "Rokovi" iznad "Rokovi ističu" je višak. */
const brojRijec = (n, jedan, dva, pet) => n + " " + ((n % 10 === 1 && n % 100 !== 11) ? jedan : ([2, 3, 4].includes(n % 10) && ![12, 13, 14].includes(n % 100)) ? dva : pet);
const danasTekst = () => { const t = TODAY.toLocaleDateString("hr-HR", {weekday: "long", day: "numeric", month: "long"}); return t.charAt(0).toUpperCase() + t.slice(1); };
const IK_POSAO = {
  upoz: '<path d="M12 8v5M12 16.5h.01M10.3 3.9L2.4 18a2 2 0 0 0 1.7 3h15.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/>',
  zad: '<path d="M7 4h10a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM9 12h6M9 16h4"/>',
  povrat: '<path d="M9 14L4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>',
  z0: '<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>',
  pregled: '<path d="M9 11l3 3 8-8M20 12v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h9"/>',
  rok: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2 2M9 2h6"/>',
  nabava: '<path d="M6 6h15l-1.5 9h-12zM6 6L5 3H2M9 20h.01M18 20h.01"/>',
  roba: '<path d="M8 3l4 2 4-2 5 4-3 3v11H6V10L3 7z"/>'
};
function posaoKartica(p){
  return `<article class="posao${p.hitno ? " hit" : ""}">
    <div class="posao-g"><span class="posao-i"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IK_POSAO[p.ik] || IK_POSAO.zad}</svg></span>
      <div class="posao-t">${p.vrsta ? `<span class="posao-v">${esc(p.vrsta)}</span>` : ""}<b>${esc(p.naslov)}</b>${p.opis ? `<span class="posao-o">${esc(p.opis)}</span>` : ""}</div></div>
    ${p.stavke && p.stavke.length ? `<div class="posao-s">${p.stavke.slice(0, 6).map(x => x.klik
      ? `<button class="it" onclick="${x.klik}">${esc(x.t)}</button>` : `<span class="it">${esc(x.t)}</span>`).join("")}${p.stavke.length > 6 ? `<span class="it">i još ${p.stavke.length - 6}</span>` : ""}</div>` : ""}
    ${p.slike || ""}
    <div class="posao-a">${p.gumbi}</div>
  </article>`;
}
const sviClana = c => aktivna().filter(l => l.clanId === c.id);
function posloviOruzara(){
  const P = [], sp = spremnost();
  const naziviZad = a => { const m = new Map(); a.forEach(l => { const it = byId(l.opr), n = it ? it.naziv : l.opr; m.set(n, (m.get(n) || {n: 0, id: l.opr})); m.get(n).n++; });
    return [...m.entries()].map(([n, x]) => ({t: n + (x.n > 1 ? " × " + x.n : ""), klik: "openItem(" + js(x.id) + ")"})); };
  poClanovima(kasne()).forEach(c => {
    const prvi = c.a.slice().sort((x, y) => x.rok.localeCompare(y.rok))[0], n = Math.abs(days(d(prvi.rok), TODAY));
    // povrat jednog člana je jedan obrazac (korak 51): svi njegovi komadi, označeni oni koji kasne
    const k = "k" + c.id; ZADREG[k] = {k, a: sviClana(c), l: c.a[0], oznaci: new Set(c.a.map(l => l.id))};
    P.push({r: 3, hitno: 1, ik: "upoz", vrsta: "Povrat kasni", naslov: c.ime + " kasni " + brojRijec(n, "dan", "dana", "dana"),
      opis: komada(c.a.length) + ", rok je bio " + fmt(prvi.rok), stavke: naziviZad(c.a),
      gumbi: `<button class="btn sm" onclick="povratZad(${js(k)})">Zaprimi povrat</button><button class="btn sm alt" onclick="podsjeti(${js(c.id)})">Podsjeti</button><button class="btn sm alt" onclick="clanKarton(${js(c.id)})">Karton člana</button>`});
  });
  poClanovima(javljeni()).forEach(c => {
    const k = "j" + c.id; ZADREG[k] = {k, a: sviClana(c), l: c.a[0], oznaci: new Set(c.a.map(l => l.id))};
    const zadnje = c.a.map(l => l.javljen).sort().slice(-1)[0], nap = [...new Set(c.a.map(l => l.pnap).filter(Boolean))].join(" · ");
    P.push({r: 2, ik: "povrat", vrsta: "Povrat čeka potvrdu", naslov: c.ime + " javlja povrat",
      opis: komada(c.a.length) + " · javljeno " + danMj(zadnje) + (nap ? " · " + nap : ""), stavke: naziviZad(c.a),
      slike: slikeClana(c.a, c.id),
      gumbi: `<button class="btn sm" onclick="povratZad(${js(k)})">Zaprimi povrat</button>`});
  });
  if(sp.ima && sp.prob.length) P.push({hitno: 1, ik: "z0", naslov: "Zona 0 nije spremna",
    opis: sp.prob.length === 1 ? "Jedna stvar dijeli stanicu od pune spremnosti." : sp.prob.length + " stvari dijele stanicu od pune spremnosti.",
    stavke: sp.prob.map(x => ({t: x.n + ": " + x.t, klik: x.id ? "openItem(" + js(x.id) + ")" : "go('nabava')"})),
    gumbi: `<button class="btn sm" onclick="${sp.prob[0].id ? "openItem(" + js(sp.prob[0].id) + ")" : "go('nabava')"}">Riješi prvo</button>`});
  poZaduznici(zahtjevi()).forEach(g => { const l = g.l;
    P.push({r: 2, ik: "zad", vrsta: "Zadužnica", naslov: l.clan + " traži " + komada(g.a.length),
      opis: [l.svrha, "do " + fmt(l.rok)].filter(Boolean).join(" · "), stavke: naziviZad(g.a), slike: slikeZad(l.z, l.clanId),
      gumbi: `<button class="btn sm" onclick="odobriZad(${js(g.k)})">Odobri</button><button class="btn sm alt" onclick="odbijZad(${js(g.k)})">Odbij</button>`}); });
  const kar = quarantine();
  if(kar.length) P.push({hitno: 1, ik: "pregled", vrsta: "Karantena",
    naslov: kar.length === 1 ? kar[0].naziv : brojRijec(kar.length, "komad", "komada", "komada") + " u karanteni",
    opis: kar.length === 1 ? (kar[0].prijava ? prijavaTekst(kar[0]) : "Ne izdaje se do pregleda ili rashoda.")
      : "Ne izdaju se dok ih ne pregledaš ili rashoduješ.",
    stavke: kar.length > 1 ? kar.map(i => ({t: i.naziv + (i.prijava ? ": " + i.prijava.opis : ""), klik: "openItem(" + js(i.id) + ")"})) : [],
    gumbi: kar.length === 1 ? `<button class="btn sm" onclick="openItem(${js(kar[0].id)})">Pregledaj</button>` : `<button class="btn sm" onclick="naPreglede()">Pregledi</button>`});
  const sig = psaAlerts().filter(x => x.s.k === "bad" && x.i.status !== "KARANTENA").map(x => x.i);
  if(sig.length) P.push({hitno: 1, ik: "pregled", vrsta: "Sigurnosna oprema", naslov: brojRijec(sig.length, "komad", "komada", "komada") + " bez važećeg pregleda",
    opis: "Ne mogu na zadužnicu dok ih ne pregledaš ili rashoduješ.", stavke: sig.map(i => ({t: i.naziv, klik: "openItem(" + js(i.id) + ")"})),
    gumbi: `<button class="btn sm" onclick="naPreglede('hitno')">Upiši preglede</button>`});
  const srv = servisAlerts(), srvIst = srv.filter(x => x.s.k === "bad").length;
  if(srv.length) P.push({hitno: srvIst ? 1 : 0, ik: "pregled",
    naslov: srvIst ? "Servis je istekao za " + brojRijec(srvIst, "komad", "komada", "komada") : brojRijec(srv.length, "komad", "komada", "komada") + " uskoro na servis",
    opis: "Kad rok servisa prođe, oprema se ne izdaje.", stavke: srv.map(x => ({t: x.i.naziv + ": " + x.s.t.toLowerCase(), klik: "openItem(" + js(x.i.id) + ")"})),
    gumbi: `<button class="btn sm${srvIst ? "" : " alt"}" onclick="naPreglede()">Pregledi i servis</button>`});
  const z0n = new Set(sp.prob.map(x => x.n)), rok = expAlerts().filter(x => !z0n.has(x.r.naziv) && x.n <= PRAG.rok_dana);
  if(rok.length) P.push({hitno: rok.some(x => x.n < 0) ? 1 : 0, ik: "rok", naslov: rok.some(x => x.n < 0) ? "Istekli rokovi" : "Rokovi ističu",
    opis: "Lijekovi, hrana, baterije i registracije.", stavke: rok.map(x => ({t: x.r.naziv + (x.n < 0 ? ": isteklo" : ": za " + brojRijec(x.n, "dan", "dana", "dana")), klik: "go('nabava')"})),
    gumbi: `<button class="btn sm" onclick="go('nabava')">Otvori nabavu</button>`});
  const cekaPr = PLAN.filter(p => p.status === "CEKA").sort((a, b) => a.id - b.id);   // redom kako su poslani
  // adminove odluke prve su na njegovoj Početnoj (prvo: 1); svaki zahtjev otvara se s cijenom i razlogom
  if(jeProcelnik() && cekaPr.length) P.push({prvo: 1, hitno: 1, ik: "nabava", vrsta: "Nabava", naslov: brojRijec(cekaPr.length, "zahtjev čeka", "zahtjeva čekaju", "zahtjeva čeka") + " tvoju odluku",
    opis: "Šalje: " + ([...new Set(cekaPr.map(p => p.dodao).filter(Boolean))].join(", ") || "oružar") + ".",
    stavke: cekaPr.map(p => ({t: p.n + " × " + p.kol + (p.cijena ? ", " + eur(p.cijena * p.kol) : ", bez cijene"), klik: "odlukaNabave(" + Number(p.id) + ")"})),
    gumbi: cekaPr.length === 1 ? `<button class="btn sm" onclick="odlukaNabave(${Number(cekaPr[0].id)})">Pregledaj i odluči</button>`
      : `<button class="btn sm" onclick="odlukaNabave(${Number(cekaPr[0].id)}, true)">Kreni od prvog</button><button class="btn sm alt" onclick="go('nabava')">Svi zahtjevi</button>`});
  const nab = toOrder(), odobreno = PLAN.filter(p => p.status === "ODOBRENO");
  if(nab.length || odobreno.length) P.push({ik: "nabava", naslov: brojRijec(nab.length + odobreno.length, "stavka", "stavke", "stavki") + " za naručiti",
    stavke: [...odobreno.map(p => ({t: p.n + " × " + p.kol + ": odobreno", klik: "go('nabava')"})), ...nab.map(c => ({t: c.naziv + ": " + c.kol + " od " + c.min + " " + c.jed, klik: "go('nabava')"}))],
    gumbi: `<button class="btn sm" onclick="go('nabava')">Otvori nabavu</button>`});
  const rzP = new Map();
  robaOtvoreni().filter(z => z.status === "CEKA").forEach(z => { if(!rzP.has(z.clan)) rzP.set(z.clan, []); rzP.get(z.clan).push(z); });
  rzP.forEach((zs, clan) => P.push({ik: "roba", vrsta: "Roba", naslov: imeClana(clan) + " traži " + brojRijec(zs.length, "artikl", "artikla", "artikala"),
    opis: zs.map(z => z.razlog).filter(Boolean)[0] || "", stavke: zs.map(z => { const a = artOd(z.art); return {t: (a ? a.n : "artikl") + ", " + velNaziv(z.vel), klik: "robaKarton(" + js(clan) + ")"}; }),
    gumbi: `<button class="btn sm" onclick="robaKarton(${js(clan)})">Izdaj ili odbij</button>`}));
  const usk = psaAlerts().filter(x => x.s.k === "warn");
  if(usk.length) P.push({ik: "pregled", naslov: brojRijec(usk.length, "komad", "komada", "komada") + " uskoro na pregled",
    stavke: usk.map(x => ({t: x.i.naziv + ": " + x.s.t.toLowerCase(), klik: "openItem(" + js(x.i.id) + ")"})),
    gumbi: `<button class="btn sm alt" onclick="naPreglede()">Pregledi</button>`});
  // redom (korak 51): povrat koji kasni, pa netko čeka (zadužnica, javljen povrat), pa ostalo hitno, pa ostalo
  const rang = p => p.r || (p.hitno ? 1 : 0);
  return P.sort((x, y) => (y.prvo || 0) - (x.prvo || 0) || rang(y) - rang(x));
}
function vPlocaOruzar(){
  if(!S.items.length && !S.cons.length && !S.rokovi.length) return `<div class="hero">
    <div class="hm"><div class="k">Bijela mrlja na karti</div><h2>Inventar je još prazan</h2>
      <p>Kreni s unosom opreme: komad po komad, više jednakih odjednom ili uvozom iz tablice. Članove dodaješ na kartici Članovi.</p></div>
    <div class="ha"><button class="btn" onclick="go('novo')">Unesi opremu</button><button class="btn alt" onclick="go('clanovi')">Dodaj članove</button></div></div>
    ${karticaKarte()}`;
  const P = posloviOruzara(), sp = spremnost(), kas = poClanovima(kasne()).length, zah = poZaduznici(zahtjevi()).length;
  const sig = psaAlerts().filter(x => x.s.k === "bad" && x.i.status !== "KARANTENA").length, karN = quarantine().length;
  const chip = (t, hit) => `<span class="hchip${hit ? " hit" : ""}">${esc(t)}</span>`;
  const chips = [kas ? chip(brojRijec(kas, "povrat kasni", "povrata kasne", "povrata kasni"), 1) : "",
    zah ? chip(brojRijec(zah, "zadužnica", "zadužnice", "zadužnica")) : "",
    sig ? chip(brojRijec(sig, "pregled", "pregleda", "pregleda"), 1) : "",
    karN ? chip(brojRijec(karN, "komad", "komada", "komada") + " u karanteni", 1) : "",
    jeProcelnik() && PLAN.some(p => p.status === "CEKA") ? chip(brojRijec(PLAN.filter(p => p.status === "CEKA").length, "zahtjev za nabavu", "zahtjeva za nabavu", "zahtjeva za nabavu"), 1) : "",
    sp.ima ? (sp.prob.length ? chip("Zona 0 nije spremna", 1) : `<span class="hchip ok">Zona 0 je spremna</span>`) : ""].join("");
  return `<div class="hero ${P.some(p => p.hitno) ? "upoz" : ""}">
      <div class="hm"><div class="k">${esc(danasTekst())}</div>
        <h2>${P.length ? brojRijec(P.length, "posao", "posla", "poslova") + " za tebe" : "Sve je riješeno"}</h2>
        ${P.length ? "" : `<p>Nema zahtjeva, kašnjenja ni isteklih pregleda.</p>`}
        <div class="hchips">${chips}</div></div></div>
    ${karticaObavijesti()}
    ${P.length ? `<div class="poslovi">${P.map(posaoKartica).join("")}</div>` : ""}
    ${karticaKarte()}`;
}

/* Član odmah vidi što je kod njega i do kada. Dvije velike radnje: skeniraj ili složi zadužnicu. */
const DAN_U = ["nedjelju", "ponedjeljak", "utorak", "srijedu", "četvrtak", "petak", "subotu"];
const DAN_DO = ["nedjelje", "ponedjeljka", "utorka", "srijede", "četvrtka", "petka", "subote"];
function kadPovrat(rok){
  const n = days(d(rok), TODAY), t = d(rok);
  if(n === 0) return "danas"; if(n === 1) return "sutra";
  return n > 1 && n <= 6 ? "u " + DAN_U[t.getDay()] + ", " + fmtKratko(rok) : fmtKratko(rok);
}
function rokNaslov(rok){
  const n = days(d(rok), TODAY), t = d(rok);
  if(n < 0) return "Rok je bio " + fmtKratko(rok);
  if(n === 0) return "Vrati danas"; if(n === 1) return "Vrati do sutra";
  return n <= 6 ? "Vrati do " + DAN_DO[t.getDay()] : "Vrati do " + fmtKratko(rok);
}
function rokOznaka(rok){
  const n = days(d(rok), TODAY);
  if(n < 0) return `<span class="pill p-bad">Kasni ${brojRijec(-n, "dan", "dana", "dana")}</span>`;
  if(n === 0) return `<span class="pill p-warn">Danas</span>`;
  return `<span class="pill ${n <= 3 ? "p-warn" : "p-info"}">za ${brojRijec(n, "dan", "dana", "dana")}</span>`;
}
function redKodMene(l){
  const it = byId(l.opr);
  // korak 57: član vidi kad njegovoj opremi ističe pregled, rok uporabe ili servis
  const st = it ? [it, ...(DJECA[it.id] || [])].flatMap(x => [psaStanje(x), servisStanje(x)]).filter(s => s && s.k !== "ok") : [];
  const s = st.find(x => x.k === "bad") || st[0];   // i komad u kompletu koji član ima
  return `<button class="mr" onclick="openItem(${js(l.opr)})"><span class="kat">${esc(it ? it.kat : "")}</span>
    <span class="mr-t"><b>${esc(it ? it.naziv : l.opr)}</b><span class="mono">${esc(l.opr)}</span></span>${s ? servisPill(s) : ""}<span class="chev">&rsaquo;</span></button>`;
}
function vPlocaClan(){
  const mojaA = aktivna().filter(l => moja(l) && !l.trajno && !l.javljen).sort((x, y) => x.rok.localeCompare(y.rok)), trajno = aktivna().filter(l => moja(l) && l.trajno && !l.javljen);
  const javljeno = aktivna().filter(l => moja(l) && l.javljen);
  const mojiZ = poZaduznici(zahtjevi().filter(moja)), kasnim = mojaA.filter(kasni).length, sp = spremnost();
  const odbijeni = S.loans.filter(l => moja(l) && l.status === "ODBIJENO" && l.odluceno && days(TODAY, new Date(l.odluceno)) <= 14);
  const uk = mojaA.length + trajno.length + javljeno.length, je = ([2, 3, 4].includes(uk % 10) && ![12, 13, 14].includes(uk % 100)) ? "su" : "je";
  const recenica = kasnim ? "Rok povrata je prošao za " + komada(kasnim) + ". Vrati opremu ili se javi oružaru."
    : uk ? "Kod tebe " + je + " " + komada(uk) + "." + (mojaA.length ? " Prvi povrat je " + kadPovrat(mojaA[0].rok).replace(/\.?$/, ".") : "")
    : "Na tvoje ime trenutno nije ništa zaduženo.";
  const poRoku = new Map(); mojaA.forEach(l => { if(!poRoku.has(l.rok)) poRoku.set(l.rok, []); poRoku.get(l.rok).push(l); });
  const mojaRoba = robaOtvoreni().filter(z => z.clan === JA.id);
  return `<div class="hero ${kasnim ? "nije" : ""}">
    <div class="hm"><div class="k">${esc(danasTekst())}</div>
      <h2>Bok, ${esc((JA.ime || "").split(/\s+/)[0])}</h2>
      <p>${esc(recenica)}</p>
      ${sp.ima ? `<div class="hchips">${sp.prob.length ? `<span class="hchip hit">Zona 0 nije spremna</span>` : `<span class="hchip ok">Zona 0 je spremna</span>`}</div>` : ""}</div>
  </div>
  <div class="akc2">
    <button class="akc g" onclick="scanPrompt()"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3M8 9v6M12 9v6M16 9v6"/></svg>
      <b>Skeniraj naljepnicu</b><span>Pogledaj komad ili ga dodaj u zadužnicu</span></button>
    <button class="akc" onclick="go('oprema')"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4h6v3H9zM12 11v6M9 14h6"/></svg>
      <b>Nova zadužnica</b><span>Složi popis za tečaj, turu ili akciju</span></button>
  </div>
  ${karticaObavijesti()}
  ${uk ? `<div class="card">
    <div class="ch"><h2>Kod mene</h2><a href="#" onclick="go('zaduznice');return false">Sve zadužnice</a></div>
    ${[...poRoku.entries()].map(([rok, ls]) => `<div class="mr-g"><span class="mr-l">${esc(rokNaslov(rok))}</span>${rokOznaka(rok)}</div>
      <div class="mr-s">${ls.map(redKodMene).join("")}</div>`).join("")}
    ${trajno.length ? `<div class="mr-g"><span class="mr-l">Trajno, osobna oprema</span></div><div class="mr-s">${trajno.map(redKodMene).join("")}</div>` : ""}
    ${javljeno.length ? `<div class="mr-g"><span class="mr-l">Povrat javljen, čeka oružara</span></div><div class="mr-s">${javljeno.map(redKodMene).join("")}</div>` : ""}
    ${mojaA.length ? `<div class="zad-a" style="margin-top:12px"><button class="btn sm" onclick="javiPovratForm('')">Javi povrat</button></div>` : ""}
  </div>` : ""}
  ${mojiZ.map(g => { const l = g.l;
    return `<div class="card">
      <div class="ch"><div><h2>${esc(l.svrha || "Zadužnica")}</h2><p class="sub" style="margin:2px 0 0">${komada(g.a.length)} · do ${fmt(l.rok)}</p></div></div>
      <ol class="korak3"><li class="da"><span></span>Poslana</li><li class="sad"><span></span>Čeka odobrenje</li><li><span></span>Vraćena</li></ol>
      ${stavkeZaduznice(g.a)}
      <p class="sub" style="margin:10px 0 0">Čeka oružara. Kad je odobri, oprema je zadužena na tebe.</p>
      <div class="zad-a" style="margin-top:10px"><button class="btn sm alt" onclick="otkaziZad(${js(g.k)})">Otkaži</button></div>
    </div>`; }).join("")}
  ${odbijeni.length ? `<div class="card"><h2>Odbijeno</h2><div class="lista">${odbijeni.map(l => { const it = byId(l.opr); return `<button class="red" onclick="openItem(${js(l.opr)})">
      <span class="red-m"><span class="red-t">${esc(it ? it.naziv : l.opr)}</span><span class="red-s">${esc(l.razlog || "bez obrazloženja")}</span></span>
      <span class="red-p"><span class="pill p-warn">Odbijeno</span></span></button>`; }).join("")}</div></div>` : ""}
  ${mojaRoba.length ? `<div class="card"><div class="ch"><h2>Roba</h2><a href="#" onclick="go('roba');return false">Moja roba</a></div>
    <div class="lista">${mojaRoba.map(z => { const a = artOd(z.art), [kl, t] = ROBA_STATUS[z.status] || ["p-mute", z.status];
      return `<div class="red stat"><span class="red-m"><span class="red-t">${esc(a ? a.n : "Artikl")}</span><span class="red-s">veličina ${esc(velNaziv(z.vel))}</span></span>
        <span class="red-p"><span class="pill ${kl}">${t}</span></span></div>`; }).join("")}</div></div>` : ""}
`;
}
