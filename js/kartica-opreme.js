"use strict";
/* Kartica opreme i radnje nad opremom. */

/* ---------- kartica opreme ---------- */
/* Žigovi pregleda: vijek komada kao obilaznica od proizvodnje do rashoda. Svaki pregled je žig. */
/* Pregledi kao mjerilo na karti: svaka godina je jedan odsječak, prošle godine su ispunjene.
   Oznake iznad trake su pregledi (zlatna kad nalaz nije bio ispravan), obrubljena zlatna je sljedeći pregled. */
function zigovi(i, pregledi){
  const dat = (pregledi || []).filter(p => !/^KOMPLET /.test(p.nalaz)).map(p => ({t: d(String(p.datum).slice(0, 10)), ok: p.nalaz === "ISPRAVNO" || p.nalaz === "ISPRAVNO S NAPOMENOM"}))
    .filter(p => p.t).sort((a, b) => a.t - b.t);
  if(!dat.length && i.zadnjiPregled) dat.push({t: d(i.zadnjiPregled), ok: true});
  const r = rashod(i), slj = sljPregled(i), DAN = 864e5;
  const poc = i.datProiz ? d(i.datProiz) : (dat[0] ? new Date(dat[0].t.getTime() - 60 * DAN) : new Date(TODAY.getTime() - 365 * DAN));
  let kraj = r ? d(r) : new Date(Math.max(TODAY.getTime(), slj ? d(slj).getTime() : 0) + 240 * DAN);
  if(kraj <= poc) kraj = new Date(poc.getTime() + 365 * DAN);
  const korak = (kraj.getFullYear() - poc.getFullYear()) > 12 ? 2 : 1;
  const g0 = poc.getFullYear(); let g1 = Math.max(kraj.getFullYear(), TODAY.getFullYear()) + 1;
  g1 = g0 + Math.ceil((g1 - g0) / korak) * korak;
  const W = 320, x0 = 4, x1 = W - 4, Y = 24, H = 9, t0 = new Date(g0, 0, 1).getTime(), t1 = new Date(g1, 0, 1).getTime();
  const X = t => x0 + (Math.min(Math.max(t.getTime(), t0), t1) - t0) / (t1 - t0) * (x1 - x0);
  let s = "";
  for(let g = g0, k = 0; g < g1; g += korak, k++){
    const a = X(new Date(g, 0, 1)), b = X(new Date(g + korak, 0, 1)), prosla = new Date(g + korak, 0, 1) <= TODAY;
    s += `<rect class="sg ${prosla ? "p" : "f"}${k % 2}" x="${a.toFixed(1)}" y="${Y}" width="${(b - a).toFixed(1)}" height="${H}"/>`
      + `<text x="${((a + b) / 2).toFixed(1)}" y="${Y + H + 13}">'${String(g).slice(2)}</text>`;
  }
  s += `<rect class="okv" x="${x0}" y="${Y}" width="${x1 - x0}" height="${H}"/>`;
  dat.forEach(p => { const x = X(p.t); s += `<path class="pz${p.ok ? "" : " n"}" d="M${(x - 4).toFixed(1)} ${Y - 9}h8l-4 7z"/>`; });
  if(slj && i.status !== "RASHODOVANO"){ const t = d(slj), x = X(t);
    s += `<path class="sl${t < TODAY ? " k" : ""}" d="M${(x - 4.5).toFixed(1)} ${Y - 10}h9l-4.5 8z"/>`; }
  const xd = X(TODAY);
  s += `<line class="dn" x1="${xd.toFixed(1)}" y1="${Y - 3}" x2="${xd.toFixed(1)}" y2="${Y + H + 3}"/>`
    + `<text class="d" x="${Math.min(Math.max(xd, 18), W - 18).toFixed(1)}" y="10">danas</text>`;
  return `<svg class="zig" viewBox="0 0 ${W} 56" role="img" aria-label="Pregledi kroz vijek opreme, mjerilo u godinama">${s}</svg>`;
}
function naZaduznicu(id){
  const i = byId(id); kosDodaj([id]); closeSheet(); render();
  toast((i ? i.naziv : id) + ": dodano na zadužnicu.", "ok", 1800);
}
function openItem(id){
  const i = byId(id);
  if(!i){
    if(S.cons.find(x => x.id === id) || S.rokovi.find(x => x.id === id)){ closeSheet(); go("nabava"); return; }
    toast("Oznaka " + id + " nije u inventaru.", "bad"); return; }
  const or = jeOruzar(), ps = psaStanje(i), sv = servisStanje(i), r = rashod(i), sp = sljPregled(i), eid = esc(i.id);
  const loan = aktivna().find(l => l.opr === i.id), kod = S.vani[i.id];
  const zah = poZaduznici(zahtjevi().filter(l => l.opr === i.id && or));
  const mojZ = zahtjevi().find(l => l.opr === i.id && moja(l));
  const z = zonaOd(i.zona), z0 = z ? !z.posudiva : false, zap = zapreka(i);
  const dj = DJECA[i.id] || [], uKos = KOS.includes(i.id), rokovi = S.rokovi.filter(x => x.opr === i.id);
  const naZad = uKos ? `<button class="btn alt vel" onclick="kosMakni([${js(i.id)}]);closeSheet();render()">Makni sa zadužnice</button>`
                     : `<button class="btn vel" onclick="naZaduznicu(${js(i.id)})">Dodaj u zadužnicu</button>`;
  /* Glavna radnja je na vrhu kartice, uz nju najčešće dvije; rjeđe radnje su na dnu. */
  let glavna = "", druge = [], ostalo = "";
  const nep = nepregledaniSadrzaj(i);
  const prijavi = `<button class="btn alt" onclick="prijaviDogadaj(${js(i.id)})">Prijavi oštećenje</button>`;
  if(or){
    if(loan) glavna = `<button class="btn vel" onclick="povratForm(${loan.id})">Zaprimi povrat</button>`;
    else if(i.status === "NA SERVISU") glavna = `<button class="btn vel" onclick="servisForm(${js(i.id)})">Servis je obavljen</button>`;
    else if(nep.length) glavna = `<button class="btn vel" onclick="pregledajSadrzaj(${js(i.id)})">Pregledaj sadržaj (${nep.length})</button>`;
    else if(i.psa && (i.status === "KARANTENA" || i.status === "NA PREGLEDU")) glavna = `<button class="btn vel" onclick="logCheck(${js(i.id)})">Upiši pregled</button>`;
    else if(i.status === "KARANTENA") glavna = nep.length
      ? `<button class="btn vel" onclick="pregledajSadrzaj(${js(i.id)})">Pregledaj sadržaj (${nep.length})</button>`
      : `<button class="btn vel" onclick="vratiIzKarantene(${js(i.id)})">Vrati u uporabu</button>`;
    else if(i.status === "U AKCIJI") glavna = `<button class="btn vel" onclick="setStatus(${js(i.id)},'NA STANJU')">Vraćeno s akcije</button>`;
    // korak 50: kad je istekao vijek, prvo rashod; kad je istekao servis, prvo upis servisa
    else if(r && r < iso(0) && i.status !== "RASHODOVANO") glavna = `<button class="btn vel dgr" onclick="potvrdiRashod(${js(i.id)})">Rashoduj</button>`;
    else if(sv && sv.k === "bad" && i.status !== "RASHODOVANO") glavna = `<button class="btn vel" onclick="servisForm(${js(i.id)})">Upiši servis</button>`;
    else if(!zap) glavna = naZad;
    else if(dj.length && !["RASHODOVANO", "KARANTENA"].includes(i.status)) glavna = `<button class="btn vel" onclick="provjeraKompletaForm(${js(i.id)})">Provjeri komplet</button>`;
    if(i.psa && !["RASHODOVANO", "KARANTENA", "NA PREGLEDU"].includes(i.status)) druge.push(`<button class="btn alt" onclick="logCheck(${js(i.id)})">Upiši pregled</button>`);
    if(i.status !== "RASHODOVANO" && i.status !== "KARANTENA") druge.push(prijavi);
    if(dj.length && !["RASHODOVANO", "KARANTENA"].includes(i.status) && !glavna.includes("provjeraKompletaForm")) ostalo += `<button class="btn alt" onclick="provjeraKompletaForm(${js(i.id)})">Provjeri komplet</button>`;
    if(z0 && !i.komplet && i.status === "NA STANJU") ostalo += `<button class="btn alt" onclick="setStatus(${js(i.id)},'U AKCIJI')">Izlazi na akciju</button>`;
    if(i.status !== "RASHODOVANO" && i.status !== "NA SERVISU" && (i.servisDo || sv) && !glavna.includes("servisForm")) ostalo += `<button class="btn alt" onclick="servisForm(${js(i.id)})">Upiši servis</button>`;
    ostalo += `<button class="btn alt" onclick="urediForm(${js(i.id)})">Uredi</button>`;
    // korak 60: jedna fotografija za sve komade istog proizvoda
    ostalo += `<button class="btn alt" onclick="this.nextElementSibling.click()">${slikaProizvoda(i) ? "Zamijeni fotografiju" : "Dodaj fotografiju proizvoda"}</button>
      <input type="file" accept="image/*" hidden onchange="postaviSlikuProizvoda(${js(i.id)}, this)">`;
    if(slikaProizvoda(i)) ostalo += `<button class="btn alt" onclick="makniSlikuProizvoda(${js(i.id)})">Makni fotografiju</button>`;
    if(["NA SERVISU", "NA PREGLEDU"].includes(i.status) && !i.psa) ostalo += `<button class="btn alt" onclick="setStatus(${js(i.id)},'NA STANJU')">Vrati u uporabu</button>`;
    if(i.status === "NA STANJU" && !i.komplet) ostalo += `<button class="btn alt" onclick="setStatus(${js(i.id)},'NA SERVISU')">Na servis</button>`;
    if(i.status === "KARANTENA" && i.prijava && i.prijava.id && i.prijava.clan) ostalo += `<button class="btn alt" onclick="odbaciPrijavuForm(${js(i.id)})">Odbaci prijavu</button>`;
    if((i.status === "KARANTENA" || i.status === "NA SERVISU") && !loan) ostalo += `<button class="btn dgr" onclick="potvrdiRashod(${js(i.id)})">Rashoduj</button>`;
  }else{
    // svoj komad član vraća odavde, uz policu s komadom u ruci (korak 48)
    if(loan && moja(loan)) glavna = loan.javljen ? `<button class="btn vel" disabled>Povrat javljen, čeka oružara</button>`
      : `<button class="btn vel" onclick="javiPovratKomad(${Number(loan.id)})">Javi povrat</button>`;
    else if(mojZ) glavna = `<button class="btn vel" disabled>Čeka odobrenje</button>`;
    else if(!zap) glavna = naZad;
    if(i.status !== "RASHODOVANO" && i.status !== "KARANTENA") druge.push(prijavi);
  }
  const gumbi = ostalo + `<button class="btn alt" onclick="closeSheet()">Zatvori</button>`;
  const vrh = glavna || druge.length ? `<div class="glavno">${glavna}${druge.length ? `<div class="glavno-d n${druge.length}">${druge.join("")}</div>` : ""}</div>` : "";
  const razlog = zap && !z0 && !i.komplet && i.status === "NA STANJU" ? zap : "";
  list(`
    <div class="sheet-h" data-komad="${eid}">
      ${qr(qrSadrzaj(i.id))}
      <div><div class="code">${eid}${i.psa ? " · sigurnosna oprema" : ""}</div><h3>${esc(i.naziv)}</h3>
        <div style="margin-top:7px;display:flex;gap:5px;flex-wrap:wrap">${statusPill(i)}${ps && ps.k !== "ok" ? psaPill(ps) : ""}${sv && sv.k !== "ok" ? servisPill(sv) : ""}</div></div>
      <button class="x" onclick="closeSheet()" aria-label="Zatvori">&times;</button>
    </div>
    <div class="sheet-b">
      ${slikaProizvoda(i) ? `<button type="button" class="kart-sl" onclick="pogledajSlikuProizvoda(${js(i.id)})" aria-label="Povećaj fotografiju proizvoda">
        <img data-kanta="proizvodi" data-put="${esc(slikaProizvoda(i))}" alt="Fotografija proizvoda ${esc(i.naziv)}"></button>` : ""}
      ${i.status === "KARANTENA" ? `<div class="note d"><b>Karantena.</b> ${i.prijava ? "Prijava " + esc(prijavaTekst(i)) + ". " : ""}Komad je izdvojen i ne smije se koristiti dok ga oružar ne pregleda i ne odluči.${i.psa ? " U uporabu se vraća ispravnim pregledom" + (i.pregledOd ? " od " + fmt(i.pregledOd) + " nadalje" : "") + "." : ""}${or && nep.length ? " Prije povratka u uporabu pregledaj sigurnosnu opremu u kompletu: " + esc(nep.map(x => x.id).join(", ")) + "." : ""}</div>` : ""}
      ${i.psa && i.status === "NA PREGLEDU" ? `<div class="note w"><b>Čeka pregled.</b> U uporabu se vraća ispravnim pregledom${i.pregledOd ? " od " + fmt(i.pregledOd) + " nadalje" : ""}.</div>` : ""}
      ${z0 ? `<div class="note w"><b>Zona ${esc(z.id)}, oprema za akciju.</b> Ne posuđuje se ni za vježbu ni za vikend.</div>` : ""}
      ${razlog ? `<div class="note w">Ne može na zadužnicu: ${esc(razlog.toLowerCase())}.</div>` : ""}
      ${kod ? `<div class="note${!kod.trajno && !kod.javljen && kod.rok && kod.rok < iso(0) ? " w" : ""}">${loan && moja(loan) ? (kod.trajno ? "Kod tebe je trajno." : "Kod tebe do " + fmt(kod.rok))
        : `<b>${esc(kod.clan)}</b> ${kod.trajno ? "ima ovaj komad trajno zadužen." : "ima ovaj komad do " + fmt(kod.rok)}`}${!kod.trajno && !kod.javljen && kod.rok && kod.rok < iso(0) ? ` <b>Kasni ${days(TODAY, d(kod.rok))} d.</b>` : ""}</div>` : ""}
      ${i.nap ? `<div class="note">${esc(i.nap)}</div>` : ""}
      ${vrh}
      ${zah.length ? `<div class="pov"><h4>Zadužnice koje traže ovaj komad</h4><div class="lista">${zah.map(zadKartica).join("")}</div></div>` : ""}
      <div class="blk"><span class="lab">Gdje živi</span>${gdjeBlok(i)}</div>
      ${dj.length ? `<div class="blk"><span class="lab">Sadržaj kompleta · ${komada(dj.length)}</span>
        <div class="lista">${grupiraj(dj).sort(poNazivu).map(g => redGrupe(g, {bezPlusa: 1, bezMjesta: 1})).join("")}</div>
        ${i.nedostaje && i.nedostaje.length ? `<div class="note w">U zadnjoj provjeri falilo je: ${esc(i.nedostaje.map(x => { const c = byId(x); return c ? c.naziv + " (" + x + ")" : x; }).join(", "))}.</div>` : ""}
        <p class="hint">${i.provjeraKompleta || i.zadnjiPregled ? "Zadnja provjera kompleta: " + fmt(i.provjeraKompleta || i.zadnjiPregled) : "Komplet još nije provjeren."}</p></div>` : ""}
      ${rokovi.length ? `<div class="blk"><span class="lab">Rokovi</span><div class="lista">${rokovi.map(x => { const n = days(d(x.rok), TODAY);
        return `<div class="red stat ${n < 0 ? "b" : n <= PRAG.rok_dana ? "w" : ""}"><span class="red-m"><span class="red-t">${esc(x.naziv)}</span><span class="red-s">rok ${fmt(x.rok)}</span></span>
          <span class="red-p"><span class="pill ${n < 0 ? "p-bad" : n <= PRAG.rok_dana ? "p-warn" : "p-ok"}">${n < 0 ? "Isteklo" : n <= PRAG.rok_dana ? "Ističe za " + n + " d" : "U roku"}</span></span></div>`; }).join("")}</div></div>` : ""}
      ${i.psa ? `<div class="blk"><span class="lab">Pregledi</span><div id="zig_${eid}">${zigovi(i, [])}</div>
        <div class="zigleg"><span>${i.datProiz ? "proizvedeno <b>" + fmt(i.datProiz) + "</b>" : (i.vijek && !r ? "<b style='color:var(--bad-fg)'>nema datuma proizvodnje</b>" : "datum proizvodnje nije upisan")}</span>
          <span>${r ? "rashod <b>" + fmt(r) + "</b>" : (i.vijek || i.vijekUp ? "rok rashoda nije određen" + (i.vijekUp && !i.prvaUp ? " (nema datuma prve uporabe)" : "") : "metal, bez roka rashoda")}</span></div>
        <div class="zigleg"><span>zadnji pregled <b>${fmt(i.zadnjiPregled)}</b>${i.pregledao ? ", " + esc(i.pregledao) : ""}</span>
          <span>sljedeći <b>${sp ? fmt(sp) : "-"}</b></span></div></div>` : ""}
      <dl class="kv">
        <dt>Kategorija</dt><dd>${esc(KAT[i.kat] || i.kat)}</dd>
        ${i.proiz || i.model ? `<dt>Proizvođač i model</dt><dd>${esc([i.proiz, i.model].filter(Boolean).join(" "))}</dd>` : ""}
        ${i.ser ? `<dt>Serijski broj</dt><dd class="mono">${esc(i.ser)}</dd>` : ""}
        ${i.psa && i.norma ? `<dt>Norma</dt><dd>${esc(i.norma)}</dd>` : ""}
        ${i.psa && i.prvaUp ? `<dt>Prva uporaba</dt><dd>${fmt(i.prvaUp)}</dd>` : ""}
        ${i.servisDo ? `<dt>Sljedeći servis</dt><dd>${fmt(i.servisDo)}</dd>` : ""}
        ${or ? `<dt>Nabavna cijena</dt><dd>${i.vrijednost ? eur(i.vrijednost) + (i.nabava ? ", nabavljeno " + fmt(i.nabava) : "") : "nije upisana"}</dd>
          ${i.dobavljac ? `<dt>Dobavljač</dt><dd>${esc(i.dobavljac)}</dd>` : ""}
          ${i.racun || i.narudzba ? `<dt>Račun i narudžba</dt><dd>${esc([i.racun ? "račun " + i.racun : "", i.narudzba ? "narudžba " + i.narudzba : ""].filter(Boolean).join(", "))}</dd>` : ""}
          ${i.vrijednost ? `<dt>Sadašnja vrijednost</dt><dd>${eur(sadVrijednost(i))} <span class="tsub">procjena, otpis kroz ${brojRijec(otpisGodina(i), "godinu", "godine", "godina")}</span></dd>` : ""}` : ""}
      </dl>
      <div id="pov_${eid}"></div>
      <div class="acts">${gumbi}</div>
    </div>`);
  ucitajPovijest(i.id);
}
/* Povijest se dohvaća tek kad se kartica otvori. */
async function ucitajPovijest(id){
  let pregledi = [], dogadaji = [], posudbe = [];
  try{
    // zaduženja se dohvaćaju za komad (korak 34): zajednički popis ima samo zadnjih 300, pa bi starija nestala iz povijesti
    [pregledi, dogadaji, posudbe] = await Promise.all([
      rest("pregledi?select=datum,pregledao,nalaz,napomena,dokument&oprema_id=eq." + encodeURIComponent(id) + "&order=datum.desc,id.desc&limit=30"),
      rest("dogadaji?select=datum,vrsta,opis,odluka,prijavio,odbaceno,dokument&oprema_id=eq." + encodeURIComponent(id) + "&order=datum.desc,id.desc&limit=20"),
      rest("zaduzenja?select=od,vrat,clan_ime,svrha,trajno&oprema_id=eq." + encodeURIComponent(id) + "&od=not.is.null&order=od.desc,id.desc&limit=20")]);
  }catch(e){ return; }
  const i = byId(id), zig = el("zig_" + id);
  if(i && zig) zig.innerHTML = zigovi(i, pregledi || []);
  const cilj = el("pov_" + id); if(!cilj) return;
  const r = [];
  (dogadaji || []).forEach(x => r.push(x.vrsta === "SERVIS"
    ? {d: x.datum, k: "p-ok", t: "Servis", dok: x.dokument, s: [x.opis, x.odluka, x.prijavio ? rod(clanPoImenu(x.prijavio), "Upisao") + ": " + x.prijavio : ""].filter(Boolean).join(" · ")}
    : {d: x.datum, k: x.odbaceno ? "p-warn" : "p-bad", t: x.odbaceno ? "Događaj, prijava odbačena" : "Događaj",
       s: [x.opis, x.odluka, x.prijavio ? rod(clanPoImenu(x.prijavio), "Prijavio") + ": " + x.prijavio : ""].filter(Boolean).join(" ")}));
  (pregledi || []).forEach(x => r.push({d: x.datum, dok: x.dokument, k: x.nalaz === "ISPRAVNO" || x.nalaz === "KOMPLET POTPUN" ? "p-ok" : "p-warn",
    t: x.nalaz === "KOMPLET POTPUN" ? "Provjera kompleta: potpun"   // nije pregled (korak 41)
      : x.nalaz === "KOMPLET NEPOTPUN" ? "Provjera kompleta: nepotpun"   // korak 59: što fali je u napomeni
      : (i && !i.psa ? "Provjera" : "Pregled") + ": " + (NALAZ_NAZIV[x.nalaz] || x.nalaz || "").toLowerCase(),
    s: [x.pregledao, x.napomena].filter(Boolean).join(" · ")}));
  (posudbe || []).forEach(l => r.push({d: l.od, k: "p-info", t: l.trajno ? "Trajno zaduženje" : "Zaduženje",
    s: l.clan_ime + (l.vrat ? ", vraćeno " + fmt(l.vrat) : ", još vani") + (l.svrha ? " · " + l.svrha : "")}));
  if(!r.length) return;
  r.sort((a, b) => String(b.d).localeCompare(String(a.d)));
  const prik = r.slice(0, 8);
  cilj.innerHTML = `<div class="pov"><h4>Povijest${r.length > prik.length ? " (zadnjih " + prik.length + ")" : ""}</h4>
    ${prik.map(x => `<div class="pv"><span class="pd">${fmt(x.d)}</span>
      <span><span class="pill ${x.k}">${esc(x.t)}</span></span>
      ${x.s ? `<span class="ps">${esc(x.s)}</span>` : ""}
      ${x.dok ? `<button type="button" class="btn alt sm pv-dok" onclick="otvoriDokument(${js(x.dok)})">Dokument${/\.pdf$/.test(x.dok) ? " (PDF)" : ""}</button>` : ""}</div>`).join("")}</div>`;
}

/* ---------- radnje nad opremom ---------- */
function prijaviDogadaj(id){
  const i = byId(id); if(!i) return;
  // na tabletu prvo „Tko si?“, pa obrazac (korak 46): inače bi se upisano izgubilo pri prijavi PIN-om
  if(prvoTkoSi(() => prijaviDogadaj(id), "Odaberi sebe i upiši svoj PIN, pa prijavi oštećenje.")) return;
  list(`${glava(id, "Prijava događaja")}
    <div class="sheet-b">
      <div class="note d"><b>${esc(i.naziv)}.</b>
        Nakon prijave komad odmah ide u karantenu i ne može se zadužiti dok ga oružar ne pregleda.
        To je namjerno: bolje dan bez opreme nego dan s opremom kojoj se ne može vjerovati.</div>
      <div class="frm">
        <div class="f"><label for="g_dat">Datum</label><input type="date" id="g_dat" value="${iso(0)}" min="${iso(-30)}" max="${iso(0)}"></div>
        <div class="f"><label for="g_vrsta">Što se dogodilo</label><select id="g_vrsta">
          <option value="" selected disabled>Odaberi što se dogodilo</option><option>Pad ili jak trzaj</option><option>Udar</option>
          <option>Dodir s kemikalijom</option><option>Oštar brid</option>
          <option>Velika vrućina ili hladnoća</option><option>Oštećenje</option><option>Drugo</option></select></div>
        <div class="f full"><label for="g_opis">Opis</label>
          <textarea id="g_opis" rows="3" maxlength="450" placeholder="Opiši što točnije možeš: gdje, kako i što se vidi na opremi."></textarea></div>
      </div>
      <div class="acts">
        <button class="btn dgr" onclick="posaljiDogadaj(${js(id)})">Prijavi i stavi u karantenu</button>
        <button class="btn alt" onclick="openItem(${js(id)})">Odustani</button></div>
    </div>`);
}
function posaljiDogadaj(id){
  const opis = val("g_opis"), dat = val("g_dat") || iso(0), vrsta = val("g_vrsta");
  // baza isto odbija (korak 39): prijava iz budućnosti zaključala bi opremu, a starije od 30 dana zna samo oružar
  if(dat > iso(0)){ greskaPolja("g_dat", "Datum ne može biti u budućnosti. Provjeri datum na uređaju."); return; }
  if(dat < iso(-30)){ greskaPolja("g_dat", "Najviše 30 dana unatrag. Za stariji događaj javi se oružaru."); return; }
  if(!vrsta){ greskaPolja("g_vrsta", "Odaberi što se dogodilo."); return; }   // korak 49: bez unaprijed odabranog
  if(!opis){ greskaPolja("g_opis", "Opiši što se dogodilo."); return; }
  // zaduženi komad ostaje zadužen dok ga oružar ne zaprimi (korak 34): član koji ga ima treba ga vratiti
  // i dio zaduženog kompleta: komplet je kod člana
  const i = byId(id), k = i && i.komplet ? i.komplet : "";
  const kod = S.vani[id] || (k && S.vani[k]), moj = aktivna().some(l => (l.opr === id || (k && l.opr === k)) && moja(l));
  return radnja(() => rpc("prijavi_dogadaj", {p_oprema: id, p_datum: dat, p_opis: vrsta + ": " + opis}),
    id + " je u karanteni. " + (moj ? "Ne koristi ga i vrati ga u oružarstvo." : kod ? "Oružar to vidi na Početnoj, a član koji ga ima vidi to u svojim zadužnicama." : "Oružar to vidi na Početnoj."));
}
/* Servis je obavljen: datum, rok sljedećeg servisa i napomena. Komad s servisa se vraća na mjesto. */
function servisForm(id){
  const i = byId(id); if(!i) return;
  const slj = i.servisDo && d(i.servisDo) > TODAY ? i.servisDo : "";
  list(`${glava(id, "Upis servisa")}
    <div class="sheet-b">
      <div class="note">${esc(i.naziv)}${i.status === "NA SERVISU" ? (i.psa ? ". Nakon upisa ide na pregled, pa tek onda u uporabu." : ". Nakon upisa vraća se na mjesto.") : ""}</div>
      <div class="frm">
        <div class="f"><label for="s_dat">Datum servisa</label><input type="date" id="s_dat" value="${iso(0)}" max="${iso(0)}"></div>
        <div class="f"><label for="s_do">Sljedeći servis do</label><input type="date" id="s_do" value="${esc(slj)}" min="${iso(1)}">
          <div class="hint">Prema uputama proizvođača.</div></div>
        <div class="f full"><label class="cb"><input type="checkbox" id="s_bez" onchange="el('s_do').disabled=this.checked"><span>Servis više ne treba</span></label></div>
        <div class="f full"><label for="s_nap">Što je napravljeno <span class="opc">(nije obavezno)</span></label><input type="text" id="s_nap"></div>
        ${dokumentPolje("s_dok")}
      </div>
      <div class="acts">
        <button class="btn" onclick="spremiServis(${js(id)})">Spremi servis</button>
        <button class="btn alt" onclick="openItem(${js(id)})">Odustani</button></div>
    </div>`);
}
async function spremiServis(id){
  const dat = val("s_dat"), bez = el("s_bez") && el("s_bez").checked, slj = bez ? null : (val("s_do") || null);
  if(!dat){ greskaPolja("s_dat", "Upiši datum servisa."); return; }
  if(!bez && !slj){ greskaPolja("s_do", "Upiši rok sljedećeg servisa ili označi da servis više ne treba."); return; }
  if(slj && (slj <= dat || slj <= iso(0))){ greskaPolja("s_do", "Sljedeći servis mora biti nakon današnjeg dana."); return; }
  const i = byId(id), naPregled = i && i.psa && i.status === "NA SERVISU";
  const dok = el("s_dok") && el("s_dok").files[0], nap = val("s_nap");
  if(await radnja(() => sDokumentom(id, dok, put => rpc("upisi_servis", {p_oprema: id, p_datum: dat, p_servis_do: slj, p_napomena: nap, p_dokument: put})),
    naPregled ? "Servis je upisan. Prije uporabe upiši pregled." : "Servis je upisan.", true)) openItem(id);
}
function logCheck(id){
  const i = byId(id); if(!i) return;
  list(`${glava(id, "Upis pregleda")}
    <div class="sheet-b">
      <div class="note">${esc(i.naziv)}${i.norma ? " · " + esc(i.norma) : ""}</div>
      <div class="frm">
        <div class="f"><label for="c_dat">Datum pregleda</label><input type="date" id="c_dat" value="${iso(0)}" max="${iso(0)}">
          ${blokOd(i) ? `<div class="hint">Pregled prije ${fmt(blokOd(i))} upisuje se u povijest, ali komad ne vraća u uporabu.</div>` : ""}</div>
        <div class="f"><label for="c_tko">Pregled obavio</label><input type="text" id="c_tko" value="${esc(JA ? JA.ime : "")}"></div>
        ${(i.vijek && !i.datProiz) ? `<div class="f"><label for="c_dproiz">Datum proizvodnje</label><input type="date" id="c_dproiz" max="${iso(0)}">
          <div class="hint">Nedostaje. Potraži ga na etiketi proizvoda.</div></div>
        <div class="f"><label for="c_vijek">Vijek (godina)</label><input type="number" id="c_vijek" value="${i.vijek || 10}" min="0" max="50"></div>` : ""}
        <div class="f full"><label for="c_nalaz">Nalaz</label><select id="c_nalaz">
          <option value="" selected disabled>Odaberi nalaz</option>${NALAZI.map(n => `<option value="${n}">${NALAZ_NAZIV[n]}</option>`).join("")}</select>
          <div class="hint">„Za servis“ šalje opremu na servis. „Za rashod“ je trajno povlači iz uporabe.</div></div>
        <div class="f full"><label for="c_nap">Napomena</label><input type="text" id="c_nap"></div>
        ${dokumentPolje("c_dok")}
      </div>
      <div class="acts">
        <button class="btn" onclick="doCheck(${js(id)})">Spremi pregled</button>
        <button class="btn alt" onclick="openItem(${js(id)})">Odustani</button></div>
    </div>`);
}
/* Sigurnosna oprema u karanteni, na pregledu ili na servisu: od kojeg datuma ispravan pregled vraća u uporabu. */
const BLOK = {"KARANTENA": "u karanteni", "NA PREGLEDU": "na pregledu"};   // sa servisa se vraća upisom servisa
const blokOd = i => i && i.psa && BLOK[i.status] ? i.pregledOd : null;
function doCheck(id){
  const nalaz = val("c_nalaz"), dat = val("c_dat"), i = byId(id), od = blokOd(i);
  // nalaz se uvijek bira (korak 49): sigurnosni zapis ne smije nastati jer je netko prebrzo dodirnuo Spremi
  if(!nalaz){ greskaPolja("c_nalaz", "Odaberi nalaz pregleda."); return; }
  if(!dat || dat > iso(0)){ greskaPolja("c_dat", dat ? "Datum pregleda ne može biti u budućnosti." : "Upiši datum pregleda."); return; }
  const blok = i && i.psa && BLOK[i.status] && /^ISPRAVNO/.test(nalaz);
  const poruka = !blok ? "Pregled je upisan: " + (NALAZ_NAZIV[nalaz] || nalaz).toLowerCase() + "."
    : od && dat < od ? "Pregled je upisan u povijest. Komad ostaje " + BLOK[i.status] + " jer je pregled stariji od " + fmt(od)
    : "Pregled je upisan. Komad je vraćen u uporabu.";
  const dok = el("c_dok") && el("c_dok").files[0];
  const p = {p_oprema: id, p_datum: dat, p_pregledao: val("c_tko"), p_nalaz: nalaz,
    p_napomena: val("c_nap"), p_dat_proiz: val("c_dproiz") || null, p_vijek: el("c_vijek") ? Number(val("c_vijek")) : null};
  return radnja(() => sDokumentom(id, dok, put => rpc("upisi_pregled", Object.assign(p, {p_dokument: put}))), poruka);
}
function setStatus(id, st){
  const i = byId(id), prije = i && i.status;
  // "Na servis" greškom: komad koji nije sigurnosna oprema vraća se jednim dodirom (sigurnosna oprema sa servisa izlazi pregledom).
  // Ne nudi se ako je netko tražio komad: servis odbija njegov zahtjev i šalje mu obavijest, a to se ne može poništiti.
  const trazen = zahtjevi().some(l => l.opr === id);
  const vrati = i && !i.psa && !trazen && prije === "NA STANJU" && st === "NA SERVISU"
    ? () => radnja(async () => {
        // komad se u međuvremenu možda promijenio (prijava oštećenja, karantena): tada se ne vraća
        await osvjezi(); if(BEZ_VEZE) throw mreznaGreska();   // provjera ne smije gledati stare podatke
        const sad = byId(id);
        if(!sad || sad.status !== "NA SERVISU") throw new Error(i.naziv + " se u međuvremenu promijenio, pa se ne vraća.");
        await rpc("postavi_status", {p_oprema: id, p_status: prije});
      }, i.naziv + ": vraćeno na mjesto.", true) : null;
  return radnja(async () => {
    // zahtjev je mogao stići nakon zadnjeg učitavanja: servis ga odbija i šalje obavijest, pa se tada ne nudi Poništi
    const trazenSad = vrati && (await rest("zaduzenja?select=id&status=eq.ZAHTJEV&limit=1&oprema_id=eq." + encodeURIComponent(id))).length > 0;
    await rpc("postavi_status", {p_oprema: id, p_status: st});
    if(trazenSad) return BEZ_PONISTI;
  }, (i ? i.naziv : id) + ": " + (STATUS_NAZIV[st] || st).toLowerCase() + ".", false, vrati);
}
/* Komad koji nije sigurnosna oprema vraća se iz karantene uz potvrdu; sigurnosna oprema samo ispravnim pregledom. */
function vratiIzKarantene(id){
  const i = byId(id);
  potvrdi("Vrati u uporabu", (i ? i.naziv : id) + (i && i.prijava ? " je u karanteni zbog prijave " + prijavaTekst(i) + "." : " je u karanteni.")
    + " Vrati komad u uporabu samo ako si ga " + rod(JA, "provjerio") + " i ispravan je.",
    "Vrati u uporabu", () => setStatus(id, "NA STANJU"));
}
/* Neosnovana prijava (korak 39): oružar je odbacuje uz razlog. Prijava ostaje u povijesti komada, a komad koji je
   u karanteni samo zbog nje vraća se u stanje prije prijave (zadužen ako je još kod člana), i sigurnosna oprema bez pregleda. */
function odbaciPrijavuForm(id){
  const i = byId(id); if(!i || !i.prijava) return;
  list(`${glava(id, "Odbaci prijavu")}
    <div class="sheet-b">
      <div class="note w"><b>${esc(i.naziv)}.</b> Prijava ${esc(prijavaTekst(i))}.</div>
      <p class="sub">Odbaci je samo kad je sigurno neosnovana, npr. zabuna ili prijava s tuđeg mobitela. Prijava ostaje u povijesti
        komada, s razlogom i tvojim imenom. Ako je jedina, komad se vraća u stanje prije prijave${i.psa ? ", bez pregleda" : ""}.</p>
      <div class="frm"><div class="f full"><label for="op_razlog">Zašto se prijava odbacuje</label>
        <textarea id="op_razlog" rows="2" placeholder="Npr. uže nije bilo na toj vježbi"></textarea></div></div>
      <div class="acts">
        <button class="btn dgr" onclick="odbaciPrijavu(${js(id)})">Odbaci prijavu</button>
        <button class="btn alt" onclick="openItem(${js(id)})">Odustani</button></div>
    </div>`);
}
async function odbaciPrijavu(id){
  const i = byId(id), razlog = val("op_razlog"); if(!i || !i.prijava) return;
  if(!razlog){ greskaPolja("op_razlog", "Napiši zašto se prijava odbacuje."); return; }
  let st = "";
  if(await radnja(async () => { st = await rpc("odbaci_prijavu", {p_id: i.prijava.id, p_razlog: razlog}); }, null))
    toast(i.naziv + ": prijava je odbačena. " + (st === "KARANTENA" ? "Komad ostaje u karanteni zbog druge prijave."
      : "Stanje: " + (STATUS_NAZIV[st] || st || "").toLowerCase() + "."), "ok");
}
/* Komplet iz karantene: skupni pregled sigurnosne opreme u njemu, pa natrag na karticu kompleta. */
function pregledajSadrzaj(kid){
  const k = byId(kid); if(!k) return;
  const a = nepregledaniSadrzaj(k).filter(x => zaSkupniPregled(x) && uOruzarstvu(x));
  if(!a.length){ toast("Sigurnosnu opremu iz kompleta koja je u karanteni ili na servisu pregledaj na njezinoj kartici.", "warn"); return; }
  skupniPregledForm(a.map(x => x.id), kid);
}
function potvrdiRashod(id){
  const i = byId(id);
  potvrdi("Rashod opreme", (i ? i.naziv + " (" + id + ")" : id) + " trajno se povlači iz uporabe i više se ne može zadužiti. Oznaka se ne koristi ponovno.",
    "Rashoduj", () => setStatus(id, "RASHODOVANO"), true);
}
/* Provjera kompleta po komadu (korak 59): kvačica ili skeniranje za svaki komad sadržaja; ništa nije unaprijed označeno.
   Što ostane neoznačeno, zapisuje se kao „fali“, a Zona 0 nije spremna dok se komplet ponovno ne provjeri potpun. */
let KPL = {id: "", ok: new Set(), nap: "", dj: []};
const IZVAN_UPORABE = ["KARANTENA", "NA PREGLEDU", "NA SERVISU"];
function provjeraKompletaForm(id, nastavi){
  const k = byId(id), dj = (DJECA[id] || []).slice().sort((a, b) => a.id.localeCompare(b.id));
  if(!k) return;
  if(!nastavi || KPL.id !== id) KPL = {id, ok: new Set(), nap: "", dj: []};
  KPL.dj = dj.map(x => x.id);   // što je na popisu: pri spremanju mora biti isto kao sadašnji sadržaj
  dj.forEach(x => { if(IZVAN_UPORABE.includes(x.status)) KPL.ok.delete(x.id); });
  list(`${glava(id, "Provjera kompleta")}
    <div class="sheet-b">
      <div class="note">${esc(k.naziv)}: označi ili skeniraj svaki komad koji je u kompletu. Što ostane neoznačeno, zapisuje se da fali.</div>
      <div class="kpl-l" id="kpl_l">${dj.map(x => { const van = IZVAN_UPORABE.includes(x.status);
        return `<label class="cb kpl-r"><input type="checkbox" value="${esc(x.id)}" ${KPL.ok.has(x.id) ? "checked" : ""} ${van ? "disabled" : ""}
          onchange="kplOznaci(this)"><span><b>${esc(x.naziv)}</b> <span class="mono">${esc(x.id)}</span>${van ? ` <span class="pill p-warn">${esc(STATUS_NAZIV[x.status])}, ne računa se</span>` : ""}</span></label>`; }).join("")}</div>
      <p class="hint" id="kpl_broj" aria-live="polite">${kplBroj(dj.length)}</p>
      <div class="acts"><button type="button" class="btn alt" onclick="kplNap();scanPrompt('komplet', ${js(id)})">Skeniraj sadržaj</button></div>
      <div class="frm"><div class="f full"><label for="kpl_nap">Napomena <span class="opc">(nije obavezno)</span></label>
        <input type="text" id="kpl_nap" maxlength="300" value="${esc(KPL.nap)}"></div></div>
      <div class="acts">
        <button class="btn" onclick="spremiProvjeruKompleta(${js(id)})">Spremi provjeru</button>
        <button class="btn alt" onclick="openItem(${js(id)})">Odustani</button></div>
    </div>`);
  if(nastavi && KPL.ok.size) LIST_STANJE = "\u0000";   // kvačice iz skeniranja su izmjene: zatvaranje pita
}
const kplBroj = n => `Označeno ${KPL.ok.size} od ${n}.`;
const kplNap = () => { if(el("kpl_nap")) KPL.nap = val("kpl_nap"); };
function kplOznaci(c){
  if(c.checked) KPL.ok.add(c.value); else KPL.ok.delete(c.value);
  const b = el("kpl_broj"); if(b) b.textContent = kplBroj((DJECA[KPL.id] || []).length);
}
function spremiProvjeruKompleta(id){
  kplNap();
  const sad = (DJECA[id] || []).map(x => x.id).sort();
  if(sad.join() !== KPL.dj.slice().sort().join()){
    toast("Sadržaj kompleta se promijenio. Provjeri popis ponovno.", "warn"); provjeraKompletaForm(id, true); return;
  }
  const k = byId(id), fali = sad.filter(x => !KPL.ok.has(x)), ima = sad.filter(x => KPL.ok.has(x));
  const poruka = (k ? k.naziv : id) + (fali.length ? ": zapisano da fali " + komada(fali.length) + "." : ": komplet je provjeren i potpun.");
  return radnja(() => rpc("provjeri_komplet", {p_oprema: id, p_nedostaje: fali, p_napomena: KPL.nap, p_prisutno: ima}), poruka);
}
