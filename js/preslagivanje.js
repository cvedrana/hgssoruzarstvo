"use strict";
/* Preslagivanje: prijedlog za razgovor u stanici. */

/* ---------- preslagivanje: prijedlog za razgovor u stanici ---------- */
/* Tekstovi, koraci i strelice prijedloga stoje u bazi (postavka "preslagivanje"), napravljeni koraci
   u postavci "preslagivanje_stanje", a fotografije u tablici fotografije. Tlocrt i slike stanice
   tako ostaju iza prijave i ne ulaze u javni kod. */
let PRES = {mod: "d", sel: ""};
let FOTO = null, FOTO_P = null;
const FOTO_V = {};
const brojN = v => Number(v) || 0;
const glatko = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";

/* Male slike stižu jednim upitom tek kad zatrebaju; velika se učitava kad se fotografija poveća. */
function ucitajFotografije(){
  if(!FOTO_P) FOTO_P = rest("fotografije?select=id,opis,snimljeno,slika&order=id")
    .then(r => { FOTO = {}; (r || []).forEach(f => { FOTO[f.id] = f; }); popuniFotografije(); })
    .catch(e => { FOTO = {}; greska(e); });
  return FOTO_P;
}
function popuniFotografije(){
  const prazne = document.querySelectorAll("img[data-foto]:not([src])");
  if(!prazne.length) return;
  if(!FOTO){ ucitajFotografije(); return; }
  prazne.forEach(i => { const f = FOTO[i.dataset.foto]; if(f){ i.src = f.slika; i.alt = f.opis ? "Fotografija: " + f.opis : "Fotografija"; } });
}

/* Mjesta s karte spojena s prijedlogom. Današnja zona dolazi iz baze, pa prijedlog sam "nestaje"
   kad se mjesto u bazi premjesti u predloženu zonu. Dodatna mjesta (npr. dizalica) imaju svoj oblik. */
function prJedinice(){
  const P = POST.preslagivanje || {}, po = {};
  (P.mjesta || []).forEach(x => { if(x && x.id) po[x.id] = x; });
  const U = MJ.map(m => { const x = po[m.id] || {};
    return {id: m.id, n: m.n, vrsta: m.vrsta, oblik: m.oblik, natpis: m.natpis, zd: m.zona, zp: x.zona || m.zona,
      natpisP: Array.isArray(x.natpis) ? x.natpis : null, tocka: Array.isArray(x.tocka) ? x.tocka : null, x, baza: true}; });
  (P.mjesta || []).forEach(x => {
    if(!x || !x.id || mjOd(x.id) || !Array.isArray(x.oblik)) return;
    U.push({id: x.id, n: x.naziv || x.id, vrsta: x.vrsta || "", oblik: x.oblik, natpis: [], zd: x.zona_danas || x.zona,
      zp: x.zona || x.zona_danas, natpisP: Array.isArray(x.natpis) ? x.natpis : null, tocka: Array.isArray(x.tocka) ? x.tocka : null, x, baza: false});
  });
  return U;
}
const prJedinica = id => prJedinice().find(u => u.id === id);
const prZ0 = id => { const z = zonaOd(id); return !!z && !z.posudiva; };

function prKartaSvg(U){
  const t = POST.tlocrt, P = POST.preslagivanje || {}, pr = PRES.mod === "p";
  const vb = (t.vb || [0, 0, 1000, 660]).map(brojN).join(" ");
  let s = `<defs><marker id="prah" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto"><path class="ah" d="M0 0L10 5L0 10z"/></marker></defs>`;
  s += tlocrtOsnova(t);
  U.forEach(u => {
    const zona = pr ? u.zp : u.zd, id = esc(u.id);
    const cls = ["mj", u.vrsta === "vozila" ? "voz" : "", prZ0(zona) ? "z0" : "", pr && u.zd !== u.zp ? "chg" : "", PRES.sel === u.id ? "sel" : ""].filter(Boolean).join(" ");
    s += `<g class="${cls}" tabindex="0" role="button" aria-label="${esc(u.n)}" onclick="prOdaberi('${id}')" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();prOdaberi('${id}')}">`;
    (u.oblik || []).forEach(r => { s += `<rect class="s" x="${brojN(r[0])}" y="${brojN(r[1])}" width="${brojN(r[2])}" height="${brojN(r[3])}" rx="6"/>`; });
    ((pr && u.natpisP) || u.natpis || []).forEach(n => { const x = brojN(n.x), y = brojN(n.y), rot = brojN(n.rot);
      s += `<text x="${x}" y="${y}" dominant-baseline="central"${rot ? ` transform="rotate(${rot} ${x} ${y})"` : ""}>${esc(n.t)}</text>`; });
    if(!pr && u.tocka) s += `<circle class="dot" cx="${brojN(u.tocka[0])}" cy="${brojN(u.tocka[1])}" r="7"/>`;
    s += `</g>`;
  });
  if(pr) (P.selidbe || []).forEach((a, i) => {
    const d = (a.put || []).map(Number); if(d.length !== 8 || d.some(isNaN)) return;
    const mx = (d[0] + 3 * d[2] + 3 * d[4] + d[6]) / 8, my = (d[1] + 3 * d[3] + 3 * d[5] + d[7]) / 8;
    s += `<path class="arr" marker-end="url(#prah)" d="M${d[0]} ${d[1]}C${d[2]} ${d[3]},${d[4]} ${d[5]},${d[6]} ${d[7]}"/>`
      + `<g class="bdg"><circle cx="${mx}" cy="${my}" r="11"/><text x="${mx}" y="${my}" dominant-baseline="central">${i + 1}</text></g>`;
  });
  return `<svg class="karta prk" viewBox="${vb}" role="group" aria-label="Tlocrt stanice, ${pr ? "prijedlog" : "danas"}">${s}</svg>`;
}
function prLegenda(){
  const P = POST.preslagivanje || {};
  if(PRES.mod === "d") return `<span><i class="up"></i>ovdje ima posla</span><span><i class="z0"></i>Zona 0, oprema za akciju</span>`;
  return (P.selidbe || []).map((a, i) => `<span><b class="nb">${i + 1}</b>${esc(a.t)}</span>`).join("")
    + `<span><i class="z0"></i>nova Zona 0</span><span><i class="chg"></i>mijenja zonu</span>`;
}
const prSegment = () => [["d", "Danas"], ["p", "Prijedlog"]].map(([k, l]) =>
  `<button class="${PRES.mod === k ? "on" : ""}" aria-pressed="${PRES.mod === k}" onclick="prMod('${k}')">${l}</button>`).join("");

function prPanel(U){
  const P = POST.preslagivanje || {}, u = U.find(x => x.id === PRES.sel);
  if(!u) return `<div class="empty"><b>Odaberi mjesto na karti</b>Vidjet ćeš fotografiju, što je ondje danas i što se predlaže.</div>`;
  const x = u.x || {}, n = (P.koraci || []).length, st = u.baza ? stanjeMjesta(u.id) : null;
  const zl = id => `${zchip(id)} <span class="tsub">${esc((zonaOd(id) || {}).n || "")}</span>`;
  const koraci = (x.koraci || []).map(Number).filter(k => k >= 1 && k <= n);
  const foto = (x.foto || []).map(Number).filter(Boolean);
  return `<div class="prz">${zl(u.zd)}${u.zd !== u.zp ? `<span class="prs" aria-hidden="true">→</span>${zl(u.zp)}` : ""}</div>
    <h3>${esc(u.n)}</h3>
    ${foto.length ? `<div class="fths">${foto.map(f => `<button type="button" class="fth" onclick="prFoto(${f},'${esc(u.id)}')" aria-label="Povećaj fotografiju"><img data-foto="${f}" alt=""></button>`).join("")}</div>` : ""}
    ${x.danas ? `<h4>Danas</h4><p>${esc(x.danas)}</p>` : ""}
    ${x.prijedlog ? `<h4>Prijedlog</h4><p>${esc(x.prijedlog)}</p>` : `<p class="sub">Za ovo mjesto nema prijedloga.</p>`}
    ${koraci.length || (st && st.n) ? `<div class="prv">
      ${koraci.length ? `<span>U planu: ${koraci.map(k => `<a href="#" onclick="prNaKorak(${k});return false">korak ${k}</a>`).join(", ")}</span>` : ""}
      ${st && st.n ? `<a href="#" onclick="odaberiMjesto('${esc(u.id)}');return false">Oprema na ovom mjestu: ${komada(st.n)}</a>` : ""}</div>` : ""}`;
}

const BROJ_KORAKA = ["Jedan korak", "Dva koraka", "Tri koraka", "Četiri koraka", "Pet koraka", "Šest koraka", "Sedam koraka",
  "Osam koraka", "Devet koraka", "Deset koraka"];
function prKoraci(){
  const P = POST.preslagivanje || {}, st = POST.preslagivanje_stanje || {}, or = jeOruzar();
  return (P.koraci || []).map((k, i) => {
    const n = i + 1, g = st[n], kad = g ? fmtKratko(g.d) + (g.tko ? " · " + String(g.tko).split(/\s+/)[0] : "") : "";
    return `<li id="prk${n}" class="${g ? "gotov" : ""}">
      <div class="prk-h"><span class="prb">${n}</span>${g && !or ? `<span class="pill p-ok">Napravljeno ${esc(kad)}</span>` : ""}</div>
      <h3>${esc(k.t)}</h3>
      <p>${esc(k.tekst)}</p>
      ${k.zasto ? `<p class="zs"><b>Zašto:</b> ${esc(k.zasto)}</p>` : ""}
      <div class="prk-a">
        ${k.mjesto ? `<button class="btn sm alt" onclick="prPokazi('${esc(k.mjesto)}')">Pokaži na karti</button>` : ""}
        ${or ? `<label class="prchk" for="prchk${n}"><input type="checkbox" id="prchk${n}" ${g ? "checked" : ""} onchange="prNapravljeno(${n}, this.checked)">Napravljeno${g ? ` <span class="tsub">${esc(kad)}</span>` : ""}</label>` : ""}
      </div></li>`;
  }).join("");
}
function prZaglavlje(){
  const P = POST.preslagivanje || {}, n = (P.koraci || []).length, st = POST.preslagivanje_stanje || {};
  const g = Object.keys(st).filter(k => Number(k) >= 1 && Number(k) <= n).length;
  return `<div class="hero prh">${izohipse(5, [[520, 60, 12, 12, 17], [70, 185, 8, 14, 18]])}
    <div class="hm"><div class="k">Prijedlog izmjene</div>
      <h2>${esc(P.naslov || "Preslagivanje oružarstva")}</h2>
      <p>${esc(P.uvod || "")}${P.pravilo ? ` <b>${esc(P.pravilo)}</b>` : ""}${P.pravilo_dalje ? " " + esc(P.pravilo_dalje) : ""}</p></div>
    <div class="ha prn">
      ${n ? `<div class="prnap"><span class="k">Napravljeno: ${g} od ${n} koraka</span><span class="prbar"><i style="width:${Math.round(g / n * 100)}%"></i></span></div>` : ""}
      <button class="btn alt sm" onclick="prPodijeli()">Podijeli poveznicu</button></div>
  </div>`;
}
function vPreslagivanje(){
  const P = POST.preslagivanje;
  if(!P) return `<div class="card"><div class="empty"><b>Prijedloga još nema</b>Kad se upiše prijedlog preslagivanja, pojavit će se ovdje.</div></div>`;
  const U = prJedinice();
  if(!PRES.sel || !U.some(u => u.id === PRES.sel)) PRES.sel = U.some(u => u.id === P.odabrano) ? P.odabrano : (U[0] ? U[0].id : "");
  const n = (P.koraci || []).length;
  return `${prZaglavlje()}
    ${POST.tlocrt && U.length ? `<div class="card" id="prkarta">
      <h2>Karta: danas i prijedlog</h2>
      ${P.karta_uvod ? `<p class="sub">${esc(P.karta_uvod)}</p>` : ""}
      <div class="bar"><div class="seg" id="prseg" role="group" aria-label="Prikaz karte">${prSegment()}</div></div>
      <div class="prgrid">
        <div><div class="prmapa" id="prmapa">${prKartaSvg(U)}</div><p class="hint prpovuci">Povuci kartu u stranu za ostatak stanice.</p><div class="kleg" id="prleg">${prLegenda()}</div></div>
        <div class="prp" id="prp" aria-live="polite">${prPanel(U)}</div>
      </div></div>` : ""}
    ${n ? `<div class="card"><h2>${BROJ_KORAKA[n - 1] || n + " koraka"}, redom</h2>
      ${P.koraci_uvod ? `<p class="sub">${esc(P.koraci_uvod)}</p>` : ""}
      <ol class="prkoraci">${prKoraci()}</ol></div>` : ""}
    ${(P.pitanja || []).length ? `<div class="card"><h2>Što treba odlučiti u stanici</h2>
      <div class="prpit">${P.pitanja.map(q => `<div class="prq"><h3>${esc(q.t)}</h3><p>${esc(q.p)}</p></div>`).join("")}</div>
      ${P.napomena ? `<p class="sub prnap2">${esc(P.napomena)}</p>` : ""}</div>` : ""}`;
}

/* Promjena prikaza ili odabira ne crta cijelu stranicu, pa karta zadrži svoj vodoravni pomak na mobitelu. */
function prOsvjezi(){
  if(TAB !== "preslagivanje" || !el("prmapa")){ render(); return; }
  const U = prJedinice();
  el("prmapa").innerHTML = prKartaSvg(U);
  el("prleg").innerHTML = prLegenda();
  el("prseg").innerHTML = prSegment();
  el("prp").innerHTML = prPanel(U);
  popuniFotografije();
}
function prMod(m){ PRES.mod = m === "p" ? "p" : "d"; prOsvjezi(); }
function prOdaberi(id){
  PRES.sel = id; prOsvjezi();
  if(uskiZaslon()){ const p = el("prp"); if(p) p.scrollIntoView({behavior: glatko(), block: "start"}); }
}
function prPokazi(id){
  PRES.mod = "p"; PRES.sel = id; prOsvjezi();
  const k = el("prkarta"); if(k) k.scrollIntoView({behavior: glatko(), block: "start"});
  prCentriraj(id);
}
function prCentriraj(id){
  const w = el("prmapa"), svg = w && w.querySelector("svg"), u = prJedinica(id), t = POST.tlocrt;
  if(!w || !svg || !u || !(u.oblik || []).length || w.scrollWidth <= w.clientWidth) return;
  const vb = (t.vb || [0, 0, 1000, 660]).map(brojN), r = u.oblik[0].map(brojN);
  w.scrollLeft = Math.max(0, (r[0] + r[2] / 2 - vb[0]) / vb[2] * svg.clientWidth - w.clientWidth / 2);
}
function prNaKorak(n){
  const li = el("prk" + n); if(!li) return;
  li.scrollIntoView({behavior: glatko(), block: "center"});
  li.classList.remove("blic"); void li.offsetWidth; li.classList.add("blic");
}
async function prFoto(id, mjId){
  if(!FOTO) await ucitajFotografije();
  const f = FOTO && FOTO[id], u = prJedinica(mjId), sve = (u && (u.x.foto || []).map(Number)) || [id];
  list(`${glava(f && f.snimljeno ? "Snimljeno " + fmt(f.snimljeno) : "", u ? u.n : "Fotografija")}
    <div class="sheet-b"><figure class="fvel">
      <img id="fvel" data-id="${Number(id)}"${f ? ` src="${f.slika}"` : ""} alt="${esc(f && f.opis ? "Fotografija: " + f.opis : "Fotografija")}">
      ${f && f.opis ? `<figcaption>${esc(f.opis)}</figcaption>` : ""}</figure>
      ${sve.length > 1 ? `<div class="acts fvel-a">${sve.map((n, i) => `<button class="btn sm ${n === Number(id) ? "" : "alt"}" onclick="prFoto(${n},'${esc(mjId)}')">Fotografija ${i + 1}</button>`).join("")}</div>` : ""}
    </div>`);
  prVelika(Number(id));
}
async function prVelika(id){
  if(FOTO_V[id] === undefined){
    try{ const r = await rest("fotografije?select=velika&id=eq." + id); FOTO_V[id] = (r && r[0] && r[0].velika) || ""; }
    catch(e){ return; }
  }
  const img = el("fvel");
  if(img && img.dataset.id === String(id) && FOTO_V[id]) img.src = FOTO_V[id];
}
async function prNapravljeno(n, da){
  const st = Object.assign({}, POST.preslagivanje_stanje || {});
  if(da) st[n] = {d: iso(0), tko: JA ? JA.ime : ""}; else delete st[n];
  const ok = await radnja(() => rest("postavke", {method: "POST", body: {kljuc: "preslagivanje_stanje", vrijednost: st},
    headers: {"Prefer": "resolution=merge-duplicates,return=minimal"}}), da ? "Korak " + n + " je napravljen." : "Korak " + n + " opet čeka.");
  if(!ok) render();
}
async function prPodijeli(){
  const url = location.origin + location.pathname + "#t=preslagivanje";
  if(navigator.share){
    try{ await navigator.share({title: "Preslagivanje oružarstva", url}); return; }
    catch(e){ if(e && e.name === "AbortError") return; }
  }
  try{ await navigator.clipboard.writeText(url); toast("Poveznica je kopirana. Prijedlog se otvara nakon prijave.", "ok"); return; }catch(e){}
  list(`${glava("", "Poveznica na prijedlog")}
    <div class="sheet-b"><p class="sub">Kopiraj i pošalji. Prijedlog se otvara nakon prijave.</p>
      <input type="text" id="prurl" value="${esc(url)}" readonly onclick="this.select()" style="width:100%"></div>`);
}
