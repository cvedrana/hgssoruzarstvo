"use strict";
/* Koordinata za SVG: iz baze dolazi kao JSON, a u atribut smije ući samo broj. */
const kb = v => { const n = Number(v); return Number.isFinite(n) ? n : 0; };
/* Karta oružarstva. */

/* ---------- karta oružarstva ---------- */
function stanjeMjesta(id, det){
  const it = S.items.filter(i => i.mjId === id && i.status !== "RASHODOVANO" && (!det || i.mjesto === det));
  return {it, n: it.length, vani: it.filter(i => i.status === "ZADUŽENO" || i.status === "U AKCIJI").length,
    up: it.filter(nijeZaUporabu).length};
}
function pogledZaMjesto(m){
  const t = POST.tlocrt; if(!t || !m || !m.oblik.length) return "sve";
  const [x, y, w, h] = m.oblik[0], cx = x + w / 2, cy = y + h / 2;
  const p = (t.pogledi || []).find(p => p.id !== "sve" && cx >= p.vb[0] && cx <= p.vb[0] + p.vb[2] && cy >= p.vb[1] && cy <= p.vb[1] + p.vb[3]);
  return p ? p.id : "sve";
}
/* Pod, zidovi, prozori, vrata i natpisi prostorija; zajedničko karti oružarstva i prijedlogu preslagivanja. */
function tlocrtOsnova(t, mini){
  const L = (c, a) => `<line class="${c}" x1="${kb(a[0])}" y1="${kb(a[1])}" x2="${kb(a[2])}" y2="${kb(a[3])}"/>`;
  let s = "";
  (t.podovi || (t.pod ? [t.pod] : [])).forEach(p => { s += `<rect class="pod" x="${kb(p[0])}" y="${kb(p[1])}" width="${kb(p[2])}" height="${kb(p[3])}"/>`; });
  (t.crte || []).forEach(c => { s += L("crta", c); });
  (t.zidovi || []).forEach(z => { s += L("zid", z); });
  (t.prozori || []).forEach(z => { s += L("prz2", z) + L("prz", z); });
  (t.vrata || []).forEach(v => {
    s += L(v.garazna ? "gvr" : "vr", [v.x1, v.y1, v.x2, v.y2]);
    if(v.n && !mini) s += `<text class="sm" x="${kb(v.lx)}" y="${kb(v.ly)}"${v.rot ? ` transform="rotate(${kb(Number(v.rot) || 0)} ${kb(v.lx)} ${kb(v.ly)})"` : ""}>${esc(v.n)}</text>`;
  });
  (t.ostalo || []).forEach(x => {
    s += `<rect class="ost" x="${kb(x.x)}" y="${kb(x.y)}" width="${kb(x.w)}" height="${kb(x.h)}" rx="5"/>`;
    if(x.n && !mini) s += `<text class="sm" x="${kb(x.lx)}" y="${kb(x.ly)}"${x.rot ? ` transform="rotate(${kb(Number(x.rot) || 0)} ${kb(x.lx)} ${kb(x.ly)})"` : ""}>${esc(x.n)}</text>`;
  });
  if(!mini) (t.prostorije || []).forEach(p => {
    s += `<text class="pr${p.m ? " pm" : ""}" x="${kb(p.x)}" y="${kb(p.y)}"${p.rot ? ` transform="rotate(${kb(p.rot)} ${kb(p.x)} ${kb(p.y)})"` : ""}>${esc(p.n)}</text>`; });
  // Mjerilo u metrima: tlocrt je crtan prema izmjerenim zidovima.
  if(t.mjerilo && !mini){
    const m = t.mjerilo, n = m.m || 2, j = m.jm;
    let g = "";
    for(let i = 0; i < n; i++) g += `<rect class="${i % 2 ? "b" : "a"}" x="${kb(m.x + i * j)}" y="${kb(m.y)}" width="${kb(j)}" height="7"/>`;
    for(let i = 0; i <= n; i++) g += `<text x="${kb(m.x + i * j)}" y="${kb(m.y + 24)}">${i}${i === n ? " m" : ""}</text>`;
    s += `<g class="mjer" aria-hidden="true">${g}</g>`;
  }
  return s;
}
function kartaSvg(o){
  const t = POST.tlocrt; if(!t) return "";
  const pg = (t.pogledi || []).find(p => p.id === o.pogled), vb = (pg ? pg.vb : (t.vb || [0, 0, 1000, 660])).map(kb).join(" ");
  let s = tlocrtOsnova(t, o.mini);
  MJ.forEach(m => {
    const z = zonaOd(m.zona), st = o.mini ? null : stanjeMjesta(m.id);
    const cls = ["mj", m.vrsta === "vozila" ? "voz" : "", z && !z.posudiva ? "z0" : "", o.sel === m.id ? "sel" : ""].filter(Boolean).join(" ");
    s += `<g class="${cls}"${o.mini ? "" : ` tabindex="0" role="button" aria-label="${esc(m.n)}" onclick="odaberiMjesto(${js(m.id)})" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();odaberiMjesto(${js(m.id)})}"`}>`;
    m.oblik.forEach(r => { s += `<rect class="s" x="${kb(r[0])}" y="${kb(r[1])}" width="${kb(r[2])}" height="${kb(r[3])}" rx="6"/>`; });
    if(!o.mini){
      m.natpis.forEach(n => { s += `<text x="${kb(n.x)}" y="${kb(n.y)}" dominant-baseline="central"${n.rot ? ` transform="rotate(${kb(n.rot)} ${kb(n.x)} ${kb(n.y)})"` : ""}>${esc(n.t)}</text>`; });
      if(st.n && m.oblik[0]) s += `<circle class="tk ${st.up ? "up" : "ok"}" cx="${kb(m.oblik[0][0] + m.oblik[0][2] - 4)}" cy="${kb(m.oblik[0][1] + 4)}" r="6.5"/>`;
    }
    s += `</g>`;
  });
  return `<svg class="karta${o.mini ? " mini" : ""}" viewBox="${vb}" role="${o.mini ? "img" : "group"}" aria-label="Karta oružarstva">${s}</svg>`;
}
function uPogledu(m, pid){
  const t = POST.tlocrt, p = t && (t.pogledi || []).find(x => x.id === pid);
  if(!p || !m.oblik.length) return true;
  const [x, y, w, h] = m.oblik[0], cx = x + w / 2, cy = y + h / 2;
  return cx >= p.vb[0] && cx <= p.vb[0] + p.vb[2] && cy >= p.vb[1] && cy <= p.vb[1] + p.vb[3];
}
function odaberiMjesto(id){
  const m = mjOd(id); if(!m) return;
  const vec = TAB === "karta";
  KARTA.sel = (vec && KARTA.sel === id) ? "" : id;
  if(!vec) TAB = "karta";
  if(!KARTA.pogled) KARTA.pogled = uskiZaslon() ? pogledZaMjesto(m) : "sve";
  if(KARTA.sel && !uPogledu(m, KARTA.pogled)) KARTA.pogled = uskiZaslon() ? pogledZaMjesto(m) : "sve";
  render();
  if(!vec) window.scrollTo(0, 0);
  if(uskiZaslon() && KARTA.sel){ const p = el("mjp"); if(p) p.scrollIntoView({behavior: "smooth", block: "start"}); }
}
function mjestoSadrzaj(id, det, bezNaslova){
  const m = mjOd(id), z = zonaOd(m.zona), st = stanjeMjesta(id, det);
  const gr = grupiraj(st.it.filter(i => !i.komplet)).sort(poNazivu);
  const pot = det ? [] : S.cons.filter(c => c.zona === m.zona);
  const roba = det ? [] : ROBA.art.filter(a => a.mjId === id && a.aktivan);
  const pravilo = z && z.no ? (/ništa|\bne\b|nije/i.test(z.no) ? "Pravilo zone" : "Ne ide ovdje") : "";
  return `<div>${zchip(m.zona)} <span class="tsub">${esc(z ? z.n : "")}</span></div>
    ${bezNaslova ? "" : `<h3>${esc(m.n)}${det ? " · " + esc(det) : ""}</h3>`}
    ${m.opis ? `<p class="sub">${esc(m.opis)}</p>` : ""}
    ${gr.length || !roba.length ? `<div class="brojke"><span><b>${st.n}</b> ${st.n % 10 === 1 && st.n % 100 !== 11 ? "komad" : "komada"}</span><span><b>${st.vani}</b> vani</span>
      ${st.up ? `<span><b>${st.up}</b> treba pažnju</span>` : ""}</div>` : ""}
    ${pravilo ? `<div class="note ${z.posudiva ? "" : "w"}"><b>${pravilo}.</b> ${esc(z.no)}</div>` : ""}
    ${gr.length ? `<div class="lista">${gr.map(g => redGrupe(g, {bezMjesta: 1})).join("")}</div>` : roba.length ? "" : `<div class="empty"><b>Bijela mrlja</b>Ovdje još nema upisane opreme.</div>`}
    ${roba.length ? `<div class="lista">${roba.map(a => `<button class="red" onclick="closeSheet();go('roba')"><span class="red-m"><span class="red-t">${esc(a.n)}</span>
      <span class="red-s">${esc([a.polica ? "polica " + a.polica : "", a.vel.map(v => velNaziv(v) + " " + zalihaOd(a.id, v)).join(", ")].filter(Boolean).join(" · "))}</span></span></button>`).join("")}</div>` : ""}
    ${pot.length ? `<p class="hint">U ovoj zoni je i potrošni materijal: ${brojRijec(pot.length, "stavka", "stavke", "stavki")}. <a href="#" onclick="closeSheet();go('nabava');return false">Otvori nabavu</a></p>` : ""}`;
}
function zonePregled(){
  const or = jeOruzar();
  return `<h2>Zone</h2>
    <p class="sub">Zona kaže gdje oprema živi i kamo se vraća. Dodirni regal na karti ili zonu na popisu.</p>
    <div class="zl">${ZONE.map(z => { const n = S.items.filter(i => i.zona === z.id && i.status !== "RASHODOVANO").length;
      return `<div class="red" role="button" tabindex="0" onclick="filt={q:'',zona:${js(z.id)},kat:'',status:'',dost:false};go('oprema')" onkeydown="if(event.key==='Enter')this.click()">
        ${zchip(z.id)}<span class="red-m"><span class="red-t">${esc(z.n)}</span><span class="red-s">${esc(z.loc || "")}${z.posudiva ? "" : " · ne posuđuje se"}</span></span>
        <span class="red-p"><span class="tsub">${n}</span></span>
        ${or ? `<button class="btn sm alt" onclick="event.stopPropagation();zonaForm(${js(z.id)})">Uredi</button>` : ""}</div>`; }).join("")}</div>`;
}
function vKarta(){
  const t = POST.tlocrt;
  if(!t || !MJ.length) return `<div class="bar">${segOprema()}</div><div class="card"><div class="empty"><b>Karta još nije nacrtana</b>
    Tlocrt i mjesta upisuju se u bazu. Do tada se oprema traži na popisu.</div></div>`;
  const pogledi = t.pogledi || [];
  if(!KARTA.pogled || !pogledi.some(p => p.id === KARTA.pogled)) KARTA.pogled = (uskiZaslon() && pogledi.length > 1) ? pogledi[1].id : (pogledi[0] ? pogledi[0].id : "sve");
  const bez = S.items.filter(i => !i.mjId && i.status !== "RASHODOVANO").length;
  return `<div class="bar">${segOprema()}
      ${pogledi.length > 1 ? `<div class="seg" role="group" aria-label="Dio stanice">${pogledi.map(p =>
        `<button class="${KARTA.pogled === p.id ? "on" : ""}" onclick="KARTA.pogled=${js(p.id)};render()">${esc(p.n)}</button>`).join("")}</div>` : ""}
    </div>
    <div class="kgrid">
      <div><div class="kartaw">${kartaSvg({pogled: KARTA.pogled, sel: KARTA.sel})}</div>
        <div class="kleg"><span><i class="ok"></i>sve na mjestu</span><span><i class="up"></i>treba pažnju</span><span><i class="z0"></i>Zona 0, ne posuđuje se</span></div>
        ${bez ? `<p class="hint">${komada(bez)} još nema mjesto na karti.</p>` : ""}
        ${POST.preslagivanje ? `<p class="hint"><a href="#" onclick="go('preslagivanje');return false">Prijedlog preslagivanja s fotografijama</a></p>` : ""}</div>
      <div class="card mjp" id="mjp">${KARTA.sel && mjOd(KARTA.sel) ? mjestoSadrzaj(KARTA.sel) : zonePregled()}</div>
    </div>`;
}
/* QR oznaka mjesta (polica, kuka) otvara popis onoga što ondje živi. */
function otvoriMjesto(kod){
  const [id, det] = String(kod || "").split("~"), m = mjOd(String(id).toUpperCase());
  if(!m){ toast("Mjesto " + id + " nije na karti.", "bad"); return; }
  list(`${glava("", m.n + (det ? " · " + det : ""))}
    <div class="sheet-b">${mjestoSadrzaj(m.id, det || "", true)}
      <div class="acts"><button class="btn alt" onclick="closeSheet()">Zatvori</button>
        <button class="btn alt" onclick="closeSheet();odaberiMjesto(${js(m.id)})">Pokaži na karti</button></div></div>`);
}
function gdjeBlok(i){
  const mj = mjOd(i.mjId), z = zonaOd(i.zona), kpl = i.komplet ? byId(i.komplet) : null;
  const naziv = mj ? mj.n : (z ? z.n : i.zona), zn = z && z.n !== naziv ? z.n : "";
  const tekst = `<div><b>${esc(naziv)}</b>
    <span class="gs">${zchip(i.zona)} ${esc([zn, i.mjesto].filter(Boolean).join(" · "))}</span>
    ${kpl ? `<span class="gs">u kompletu <a href="#" onclick="openItem(${js(kpl.id)});return false">${esc(kpl.naziv)}</a></span>` : ""}</div>`;
  if(!mj || !POST.tlocrt) return `<div class="gdje">${tekst}</div>`;
  return `<div class="gdje"><a class="mk" href="#" onclick="closeSheet();odaberiMjesto(${js(mj.id)});return false" aria-label="Pokaži na karti">
    ${kartaSvg({pogled: pogledZaMjesto(mj), sel: mj.id, mini: true})}</a>${tekst}</div>`;
}
function zonaForm(id){
  const z = zonaOd(id); if(!z) return;
  list(`${glava(z.id, "Uredi zonu")}
    <div class="sheet-b"><div class="frm">
      <div class="f full"><label for="z_n">Naziv</label><input type="text" id="z_n" value="${esc(z.n)}"></div>
      <div class="f full"><label for="z_loc">Gdje se nalazi</label><input type="text" id="z_loc" value="${esc(z.loc)}"></div>
      <div class="f full"><label for="z_no">Pravilo zone ili što ovdje ne ide</label><input type="text" id="z_no" value="${esc(z.no)}"></div>
      <div class="f full"><label for="z_pos">Smije li se oprema iz ove zone posuđivati?</label><select id="z_pos">
        <option value="da" ${z.posudiva ? "selected" : ""}>Da</option><option value="ne" ${z.posudiva ? "" : "selected"}>Ne, to je oprema za akciju</option></select></div>
    </div>
    <div class="acts">
      <button class="btn" onclick="spremiZonu(${js(z.id)})">Spremi</button>
      <button class="btn alt" onclick="closeSheet()">Odustani</button></div></div>`);
}
function spremiZonu(id){
  const p = {naziv: val("z_n"), lokacija: val("z_loc"), zabrana: val("z_no"), posudiva: val("z_pos") === "da"};
  if(!p.naziv){ greskaPolja("z_n", "Upiši naziv zone."); return; }
  return radnja(() => izmijeni("zone", "id", id, p), "Zona je spremljena.");
}
