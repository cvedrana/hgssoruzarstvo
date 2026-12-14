"use strict";
/* Članovi, dnevnik i vrijednost opreme. */

/* ---------- članovi ---------- */
function vClanovi(){
  const poC = {}; aktivna().forEach(l => { poC[l.clanId] = (poC[l.clanId] || 0) + 1; });
  return `<div class="card tbl">
    <div class="ch"><div><h2>Članovi</h2>
      <p class="sub">U aplikaciju ulazi samo onaj tko je na ovom popisu, i to adresom e-pošte koja je ovdje upisana. Dodir na člana otvara njegov karton.</p></div>
      ${naStanici() ? "" : `<button class="btn sm" onclick="clanForm()">Dodaj člana</button>`}</div>
    <table><thead><tr><th>Ime</th><th>E-pošta</th><th>Uloga</th><th class="num">Zaduženo</th><th>Status</th><th></th></tr></thead><tbody>
    ${CL.map(c => `<tr class="click" onclick="clanKarton(${js(c.id)})"><td class="tname">${esc(c.ime)}</td><td>${esc(c.email)}</td>
      <td>${ULOGE[c.uloga] || "član"}${c.blagajna && c.uloga !== "procelnik" ? " · blagajna" : ""}</td><td class="num">${poC[c.id] || 0}</td>
      <td><span class="pill ${!c.aktivan ? "p-mute" : c.user_id ? "p-ok" : "p-info"}">${!c.aktivan ? "Isključen" : c.user_id ? "Aktivan" : "Još bez prijave"}</span></td>
      <td style="text-align:right">${naStanici() ? "" : `<button class="btn sm alt" onclick="event.stopPropagation();clanForm(${js(c.id)})">Uredi</button>`}</td></tr>`).join("")}
    </tbody></table>
  </div>
  <div class="card tbl">
    <h2>Dnevnik</h2>
    <p class="sub">Svaki unos, izmjena i brisanje: tko, kada i što. Brisanja i postavke bilježe se od 8. 12. 2026.</p>
    <div class="frm">
      <div class="f"><label for="dn_tko">Tko</label><select id="dn_tko"><option value="">Svi</option>
        ${CL.slice().sort((a, b) => a.ime.localeCompare(b.ime, "hr")).map(c => `<option value="${esc(c.id)}" ${DN.vrijednosti.tko === c.id ? "selected" : ""}>${esc(c.ime)}</option>`).join("")}
        <option value="-" ${DN.vrijednosti.tko === "-" ? "selected" : ""}>Sustav</option></select></div>
      <div class="f"><label for="dn_sto">Što</label><select id="dn_sto"><option value="">Sve</option>
        ${Object.entries(DN_VRSTE).filter(([k]) => smijeBlagajnu() || !["blagajna", "blagajna_popisi", "dezurstva"].includes(k))
          .map(([k, n]) => `<option value="${esc(k)}" ${DN.vrijednosti.sto === k ? "selected" : ""}>${esc(n)}</option>`).join("")}</select></div>
      <div class="f"><label for="dn_od">Od</label><input type="date" id="dn_od" value="${esc(DN.vrijednosti.od || "")}"></div>
      <div class="f"><label for="dn_do">Do</label><input type="date" id="dn_do" value="${esc(DN.vrijednosti.do || "")}"></div>
    </div>
    <div class="acts" style="margin-top:12px"><button class="btn alt" onclick="prikaziDnevnik()">Prikaži dnevnik</button>
      <button class="btn alt" onclick="preuzmiDnevnik()">Preuzmi za Excel</button></div>
    <div id="dn">${DN.html}</div>
  </div>`;
}
function clanForm(id){
  const c = id ? CL.find(x => x.id === id) : null;
  // kao u bazi (clanovi_prije): račun admina i člana koji vodi blagajnu (e-pošta, pristup) mijenja samo admin,
  // a e-poštu i ulogu drugog oružara samo admin ili taj oružar
  const tudji = !!c && !(JA && c.id === JA.id) && !jeProcelnik();
  // račun tableta u stanici mijenja samo admin (korak 40)
  const zakEmail = tudji && (c.uloga === "procelnik" || c.uloga === "oruzar" || c.uloga === "stanica" || c.blagajna),
        zakPristup = tudji && (c.uloga === "procelnik" || c.uloga === "stanica" || c.blagajna),
        zakUloga = tudji && (c.uloga === "procelnik" || c.uloga === "oruzar" || c.uloga === "stanica");
  list(`${glava("", c ? "Uredi člana" : "Novi član")}
    <div class="sheet-b"><div class="frm">
      <div class="f full"><label for="c_ime">Ime i prezime</label><input type="text" id="c_ime" value="${esc(c ? c.ime : "")}"></div>
      <div class="f full"><label for="c_email">E-pošta</label><input type="email" id="c_email" value="${esc(c ? c.email : "")}" autocapitalize="off" spellcheck="false" ${zakEmail ? "disabled" : ""} ${c && JA && c.id === JA.id ? `oninput="const n = this.value.trim().toLowerCase() !== ${js(c.email)}; el('c_loz_f').style.display = n ? '' : 'none'; el('c_loz_uputa').style.display = n ? 'none' : ''; if(!n) el('c_loz').value = ''"` : ""}>
        <div class="hint">${zakEmail ? "Adresu ovog računa mijenja admin." : c && c.user_id ? "Član se već prijavljivao. Ako promijeniš adresu, mora se prijaviti novom." : "S ovom adresom se član prijavljuje."}</div></div>
      <div class="f full"><label for="c_uloga">Uloga</label><select id="c_uloga" ${zakUloga ? "disabled" : ""}>
        <option value="clan" ${c && c.uloga !== "clan" ? "" : "selected"}>Član</option>
        <option value="oruzar" ${c && c.uloga === "oruzar" ? "selected" : ""}>Oružar, puna prava</option>
        <option value="procelnik" ${c && c.uloga === "procelnik" ? "selected" : ""}>Admin, puna prava</option>
        ${jeProcelnik() || (c && c.uloga === "stanica") ? `<option value="stanica" ${c && c.uloga === "stanica" ? "selected" : ""}>Tablet u stanici: pregled, član se prijavi PIN-om</option>` : ""}</select></div>
      <div class="f"><label for="c_spol">Spol</label><select id="c_spol">
        <option value="" ${c && c.spol ? "" : "selected"}>${c ? "Nije upisan" : "Odaberi…"}</option>
        <option value="M" ${c && c.spol === "M" ? "selected" : ""}>Muški</option>
        <option value="Z" ${c && c.spol === "Z" ? "selected" : ""}>Ženski</option></select>
        <div class="hint">Aplikacija prema tome piše uzeo ili uzela.</div></div>
      ${jeProcelnik() && c ? `<div class="f full"><label class="cb"><input type="checkbox" id="c_blag" ${c.blagajna ? "checked" : ""} ${c.mora_promijeniti_lozinku && !c.blagajna ? "disabled" : ""}>
        <span>Vodi blagajnu i dežurstva<small>${c.mora_promijeniti_lozinku && !c.blagajna
          ? "Pravo se daje kad član postavi svoju lozinku (početnu lozinku zna i onaj tko ju je postavio)."
          : "Admin ih vodi uvijek. Ovo pravo daje samo admin. Kad ga dobije, član se mora ponovno prijaviti."}</small></span></label></div>` : ""}
      <div class="f"><label for="c_akt">Pristup</label><select id="c_akt" ${zakPristup ? "disabled" : ""}>
        <option value="da" ${!c || c.aktivan ? "selected" : ""}>Uključen</option>
        <option value="ne" ${c && !c.aktivan ? "selected" : ""}>Isključen</option></select></div>
      ${c && JA && c.id === JA.id ? `<div class="f full" id="c_loz_uputa"><div class="hint">Svoju lozinku mijenjaš u izborniku: Promijeni lozinku.
          Ako mijenjaš adresu, ovdje joj možeš postaviti lozinku.</div></div>
        <div class="f full" id="c_loz_f" style="display:none"><label for="c_loz">Lozinka za novu adresu</label><input type="text" id="c_loz" autocomplete="off" autocapitalize="off" spellcheck="false">
          <div class="hint">Najmanje 10 znakova. Bez nje se novom adresom prijavljuješ poveznicom iz e-pošte.</div></div>`
        : c && c.blagajna && !jeProcelnik() ? `<div class="f full"><div class="hint">Lozinku članu koji vodi blagajnu postavlja admin.</div></div>`
        : `<div class="f full"><label for="c_loz">${c ? "Nova lozinka" : "Početna lozinka"}</label><input type="text" id="c_loz" autocomplete="off" autocapitalize="off" spellcheck="false">
        <div class="hint">${c ? "Ostavi prazno ako je ne mijenjaš." : "Najmanje 10 znakova."} Javi je članu. Pri sljedećoj prijavi postavit će svoju.
          Bez lozinke član se prijavljuje poveznicom iz e-pošte.</div></div>`}
    </div>
    <div class="acts">
      <button class="btn" onclick="spremiClana(${c ? js(c.id) : "null"})">Spremi</button>
      <button class="btn alt" onclick="closeSheet()">Odustani</button></div></div>`);
}
function spremiClana(id){
  const p = {ime: val("c_ime"), email: val("c_email").toLowerCase(), uloga: val("c_uloga"), aktivan: val("c_akt") === "da", spol: val("c_spol") || null};
  if(el("c_blag")) p.blagajna = el("c_blag").checked;   // polje vidi samo admin; baza to i provjerava
  const loz = el("c_loz") ? el("c_loz").value.trim() : "";
  if(!p.ime){ greskaPolja("c_ime", "Upiši ime i prezime."); return; }
  if(!id && !p.spol && p.uloga !== "stanica"){ greskaPolja("c_spol", "Odaberi spol. Prema njemu aplikacija piše uzeo ili uzela."); return; }
  if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(p.email)){ greskaPolja("c_email", "Upiši ispravnu adresu e-pošte."); return; }
  if(loz && loz.length < 10){ greskaPolja("c_loz", "Lozinka mora imati najmanje 10 znakova."); return; }
  const stari = id ? CL.find(x => x.id === id) : null;
  if(stari && stari.email !== p.email) p.user_id = null;
  if(!id && CL.some(c => c.email === p.email)){ greskaPolja("c_email", "Član s tom adresom već postoji."); return; }
  return radnja(async () => {
    /* S lozinkom: Edge Function otvara račun preko Admin API-ja i upisuje člana; ako upis ne uspije, račun se briše. */
    if(loz || !id || (stari && stari.email !== p.email)) return funkcija("clanovi", {clan: Object.assign({id, email_promijenjen: !!(stari && stari.email !== p.email)}, p), lozinka: loz});
    await izmijeni("clanovi", "id", id, p);
  }, id ? "Spremljeno." + (loz ? " Lozinka je postavljena." : "")
        : p.ime + " je na popisu." + (loz ? " Javi " + (p.spol === "Z" ? "joj" : p.spol === "M" ? "mu" : "mu/joj") + " lozinku." : " Prijavljuje se poveznicom iz e-pošte."));
}
/* ---------- dnevnik ---------- */
const DN_VRSTE = {oprema: "oprema", zaduzenja: "zaduženje", pregledi: "pregled", dogadaji: "događaj", potrosno: "potrošno",
  rokovi: "rok", clanovi: "član", zone: "zona", kategorije: "kategorija", mjesta: "mjesto", vrste: "vrsta spašavanja",
  roba_artikli: "artikl robe", roba_zaliha: "zaliha robe", roba_izdano: "izdana roba", roba_zahtjevi: "zahtjev za robu",
  nabava_plan: "nabava", postavke: "postavka", zaduznice_slike: "fotografija uz zadužnicu",
  blagajna: "blagajna", blagajna_popisi: "popis gotovine", dezurstva: "dežurstvo", pinovi: "PIN za tablet"};
const DN_RADNJE = {INSERT: "novo", UPDATE: "izmjena", DELETE: "brisanje"};
const DN_KORAK = 100;
/* Stanje prikaza ostaje i kad se kartica ponovno nacrta (npr. nakon povratka u aplikaciju). */
let DN = {redovi: [], filt: "", vrijednosti: {}, html: "", zahtjev: 0, kraj: true};
const datumOk = s => !s || /^\d{4}-\d{2}-\d{2}$/.test(s);
/* Upit prema filtrima. Datumi su dani po lokalnom vremenu, pa se pretvaraju u trenutke. */
function dnFiltri(){
  const v = {tko: val("dn_tko"), sto: val("dn_sto"), od: val("dn_od"), do: val("dn_do")};
  if(!datumOk(v.od) || !datumOk(v.do)) throw new Error("Datum nije ispravan. Upiši dan, mjesec i godinu.");
  const q = [];
  if(v.tko === "-") q.push("tko=is.null"); else if(v.tko) q.push("tko=eq." + encodeURIComponent(v.tko));
  if(v.sto) q.push("tablica=eq." + encodeURIComponent(v.sto));
  if(v.od) q.push("kad=gte." + encodeURIComponent(new Date(v.od + "T00:00:00").toISOString()));
  if(v.do){ const x = new Date(v.do + "T00:00:00"); x.setDate(x.getDate() + 1); q.push("kad=lt." + encodeURIComponent(x.toISOString())); }
  return {q: q.join("&"), v};
}
/* Stranice po ključu (zapisi stariji od zadnjeg prikazanog), da novi zapisi ne pomaknu sljedeću stranicu. */
const dnUpit = (f, prije, n) => "dnevnik?select=id,kad,tko_ime,tablica,radnja,redak,novo,staro&order=id.desc&limit=" + n
  + (prije ? "&id=lt." + Number(prije) : "") + (f ? "&" + f : "");
function dnStavka(x){
  const o = x.novo || x.staro || {};
  if(x.tablica === "zaduzenja") return [o.oprema_id, o.clan_ime, String(o.status || "").toLowerCase()].filter(Boolean).join(" · ");
  if(x.tablica === "clanovi") return o.ime;
  if(x.tablica === "pinovi"){ const c = clanPo(x.redak); return c ? c.ime : "član"; }   // korak 69: bez PIN-a, samo čiji
  if(x.tablica === "pregledi" || x.tablica === "dogadaji") return o.oprema_id;
  if(/^roba_(zaliha|izdano|zahtjevi)$/.test(x.tablica)){ const a = artOd(o.artikl);
    return [a ? a.n : "artikl " + o.artikl, o.velicina ? velNaziv(o.velicina) : ""].filter(Boolean).join(", "); }
  if(x.tablica === "roba_artikli" || x.tablica === "nabava_plan") return o.naziv;
  if(x.tablica === "zaduznice_slike") return "fotografija, " + String(o.vrsta || "").toLowerCase();
  return x.redak || o.kod || o.naziv || "";
}
/* Što se promijenilo, npr. "status: AKTIVNO → VRACENO". Velika polja (tlocrt, fotografije) se preskaču. */
function dnPromjene(x){
  if(x.radnja !== "UPDATE" || !x.staro || !x.novo) return "";
  const kratko = v => { const t = v == null || v === "" ? "prazno" : typeof v === "object" ? JSON.stringify(v) : String(v); return t.length > 40 ? t.slice(0, 39) + "…" : t; };
  return Object.keys(x.novo).filter(k => k !== "status_od" && JSON.stringify(x.staro[k]) !== JSON.stringify(x.novo[k]) && JSON.stringify(x.novo[k] || "").length < 2000)
    .slice(0, 5).map(k => k + ": " + kratko(x.staro[k]) + " → " + kratko(x.novo[k])).join(", ");
}
const dnKada = x => new Date(x.kad).toLocaleString("hr-HR", {dateStyle: "short", timeStyle: "short"});
const dnSto = x => (DN_RADNJE[x.radnja] || x.radnja) + ": " + (DN_VRSTE[x.tablica] || x.tablica);
function dnTablica(){
  if(!DN.redovi.length) return `<div class="empty">Za ove filtre u dnevniku nema ništa.</div>`;
  return `<p class="hint">Prikazano: ${DN.redovi.length}.</p>
    <table><thead><tr><th>Kada</th><th>Tko</th><th>Što</th><th>Stavka</th></tr></thead><tbody>
    ${DN.redovi.map(x => { const p = dnPromjene(x);
      return `<tr><td>${esc(dnKada(x))}</td><td class="tname">${esc(x.tko_ime || "sustav")}</td><td>${esc(dnSto(x))}</td>
      <td class="tsub">${esc(dnStavka(x) || "-")}${p ? `<br><span class="hint">${esc(p)}</span>` : ""}</td></tr>`; }).join("")}</tbody></table>
    ${DN.kraj ? "" : `<div class="acts" style="margin-top:12px"><button class="btn alt" onclick="this.disabled=true;prikaziDnevnik(true)">Učitaj još</button></div>`}`;
}
async function prikaziDnevnik(jos){
  const br = ++DN.zahtjev;
  try{
    if(!jos){ const f = dnFiltri(); Object.assign(DN, {redovi: [], filt: f.q, vrijednosti: f.v, kraj: true, html: ""});
      if(el("dn")) el("dn").innerHTML = `<div class="empty">Učitavam...</div>`; }
    const zadnji = jos && DN.redovi.length ? DN.redovi[DN.redovi.length - 1].id : 0;
    const r = await rest(dnUpit(DN.filt, zadnji, DN_KORAK)) || [];
    if(br !== DN.zahtjev) return;   // u međuvremenu je pokrenut novi upit
    DN.redovi = DN.redovi.concat(r); DN.kraj = r.length < DN_KORAK; DN.html = dnTablica();
    if(el("dn")){ el("dn").innerHTML = DN.html; ukrasi(); }
  }catch(e){ if(br === DN.zahtjev && !jos && el("dn")) el("dn").innerHTML = ""; greska(e); }
}
/* Cijeli dnevnik za odabrane filtre, kao tablica koju Excel otvara s hrvatskim slovima. */
async function preuzmiDnevnik(){
  try{
    const f = dnFiltri(); let sve = [], zadnji = 0;
    for(;;){
      const r = await rest(dnUpit(f.q, zadnji, 1000)) || [];
      sve = sve.concat(r);
      if(r.length < 1000) break;
      zadnji = r[r.length - 1].id;
    }
    if(!sve.length){ toast("Za ove filtre u dnevniku nema ništa.", "warn"); return; }
    preuzmiTablicu("oruzarstvo-dnevnik-" + iso(0), "Dnevnik",
      [{n: "Kada", t: "dt"}, {n: "Tko", t: "t", w: 22}, {n: "Što", t: "t", w: 26}, {n: "Stavka", t: "t", w: 34}, {n: "Promjene", t: "t", w: 60}],
      sve.map(x => [x.kad, x.tko_ime || "sustav", dnSto(x), dnStavka(x), dnPromjene(x)]));
  }catch(e){ greska(e); }
}

/* ---------- vrijednost opreme ---------- */
let VR = {od: "", do: ""};   // razdoblje za otpis; prazno = od 1. siječnja do danas
const vrRazdoblje = () => ({od: VR.od || isoLok(new Date(TODAY.getFullYear(), 0, 1)), do: VR.do || iso(0)});
function vVrijednost(){
  const ziva = S.items.filter(i => i.status !== "RASHODOVANO"), g = Number(POST.amortizacija_godina) || 5;
  const poKat = {}; let nab = 0, sad = 0, bez = 0, bezDatuma = 0;
  ziva.forEach(i => { const k = poKat[i.kat] = poKat[i.kat] || {n: 0, nab: 0, sad: 0};
    const s = sadVrijednost(i); k.n++; k.nab += i.vrijednost; k.sad += s; nab += i.vrijednost; sad += s;
    if(!i.vrijednost) bez++; else if(!(i.nabava || i.datProiz || i.prvaUp)) bezDatuma++; });
  const red = Object.entries(poKat).sort((a, b) => b[1].nab - a[1].nab);
  return `
  <div class="kpis">
    <div class="kpi"><div class="lab">Nabavna vrijednost</div><div class="val">${eur(nab)}</div><div class="foot">${komada(ziva.length)} u uporabi</div></div>
    <div class="kpi g"><div class="lab">Procjena sadašnje vrijednosti</div><div class="val">${eur(sad)}</div><div class="foot">ravnomjerni otpis kroz ${brojRijec(g, "godinu", "godine", "godina")}${ziva.some(i => i.otpisGod) ? ", uz iznimke po komadu" : ""}</div></div>
    <div class="kpi ${bez ? "a" : ""}"><div class="lab">Bez upisane cijene</div><div class="val">${bez}</div><div class="foot">${bez ? "upiši barem procjenu" : "sve ima cijenu"}</div></div>
  </div>
  <div class="card tbl">
    <div class="ch"><div><h2>Vrijednost po kategorijama</h2>
      <p class="sub">Za izvještaj udruge. Sadašnja vrijednost je procjena: nabavna cijena umanjuje se ravnomjerno od datuma nabave.
        Kad nema datuma nabave, računa se od datuma proizvodnje.${bezDatuma ? " " + komada(bezDatuma) + " nema nijedan datum, pa se vodi po nabavnoj cijeni." : ""}
        Knjigovodstveni otpis odredi s knjigovođom.</p></div>
      <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
        <select onchange="spremiAmortizaciju(this.value)" aria-label="Otpis kroz koliko godina">
          ${[3, 4, 5, 7, 10].map(x => `<option value="${x}" ${x === g ? "selected" : ""}>Otpis kroz ${brojRijec(x, "godinu", "godine", "godina")}</option>`).join("")}</select>
        <button class="btn alt sm" onclick="izvozVrijednosti()">Izvoz u tablicu</button></div></div>
    ${red.length ? `<table><thead><tr><th>Kategorija</th><th class="num">Komada</th><th class="num">Nabavna vrijednost</th><th class="num">Sadašnja vrijednost</th></tr></thead><tbody>
      ${red.map(([k, v]) => `<tr class="click" onclick="filt={q:'',zona:'',kat:${js(k)},status:'',dost:false};go('oprema')">
        <td class="tname">${esc(KAT[k] || k)}</td><td class="num">${v.n}</td><td class="num">${eur(v.nab)}</td><td class="num">${eur(v.sad)}</td></tr>`).join("")}
      </tbody><tfoot><tr><td>Ukupno</td><td class="num">${ziva.length}</td><td class="num">${eur(nab)}</td><td class="num">${eur(sad)}</td></tr></tfoot></table>`
      : `<div class="empty">Još nema upisane opreme.</div>`}
  </div>
  ${vOtpisRazdoblja(ziva)}`;
}
/* Otpis za bilo koje razdoblje, npr. godinu za izvještaj udruge: početak + nabavljeno - otpis = kraj. */
function vOtpisRazdoblja(ziva){
  const {od, do: doDana} = vrRazdoblje(), dobro = datumOk(od) && datumOk(doDana) && od <= doDana;
  const nula = () => ({pocetak: 0, kupljeno: 0, otpis: 0, kraj: 0}), poKat = {}, uk = nula();
  if(dobro) ziva.forEach(i => { const o = otpisURazdoblju(i, od, doDana), k = poKat[i.kat] = poKat[i.kat] || nula();
    for(const x in o){ k[x] += o[x]; uk[x] += o[x]; } });
  const red = Object.entries(poKat).filter(([, v]) => v.pocetak || v.kupljeno || v.kraj).sort((a, b) => b[1].pocetak + b[1].kupljeno - a[1].pocetak - a[1].kupljeno);
  const stupci = v => `<td class="num">${eur(v.pocetak)}</td><td class="num">${eur(v.kupljeno)}</td><td class="num">${eur(v.otpis)}</td><td class="num">${eur(v.kraj)}</td>`;
  return `<div class="card tbl" id="vr_razdoblje">
    <h2>Otpis u razdoblju</h2>
    <p class="sub">Vrijednost na početku razdoblja, nabavljeno u njemu, otpis i vrijednost na kraju. Za godišnji izvještaj udruge odaberi cijelu godinu.</p>
    <div class="frm" style="margin-bottom:12px">
      <div class="f"><label for="vr_od">Od</label><input type="date" id="vr_od" value="${esc(od)}" onchange="VR.od=this.value;render()"></div>
      <div class="f"><label for="vr_do">Do</label><input type="date" id="vr_do" value="${esc(doDana)}" onchange="VR.do=this.value;render()"></div>
    </div>
    ${!dobro ? `<div class="note w">Upiši oba datuma, a datum Od neka bude prije datuma Do.</div>`
      : red.length ? `<table><thead><tr><th>Kategorija</th><th class="num">Na početku</th><th class="num">Nabavljeno</th><th class="num">Otpis</th><th class="num">Na kraju</th></tr></thead><tbody>
      ${red.map(([k, v]) => `<tr><td class="tname">${esc(KAT[k] || k)}</td>${stupci(v)}</tr>`).join("")}
      </tbody><tfoot><tr><td>Ukupno</td>${stupci(uk)}</tr></tfoot></table>`
      : `<div class="empty">U ovom razdoblju nema opreme s upisanom cijenom.</div>`}
  </div>`;
}
function spremiAmortizaciju(v){
  const n = Number(v) || 5;
  return radnja(() => izmijeni("postavke", "kljuc", "amortizacija_godina", {vrijednost: n}), "Otpis se računa kroz " + brojRijec(n, "godinu", "godine", "godina") + ".");
}
function izvozVrijednosti(){
  const {od, do: doDana} = vrRazdoblje(), raz = datumOk(od) && datumOk(doDana) && od <= doDana;
  const kn = x => Math.round(x * 100) / 100;
  const stupci = [["Oznaka", "t", 13], ["Naziv", "t", 34], ["Kategorija", "t"], ["Dobavljač", "t"], ["Broj računa", "t"], ["Broj narudžbe", "t"],
    ["Datum nabave", "d"], ["Nabavna cijena", "e"], ["Otpis godina", "n", 9], ["Procjena sadašnje vrijednosti", "e", 16], ["Status", "t", 13]]
    .concat(raz ? [["Vrijednost " + fmt(od), "e", 16], ["Nabavljeno u razdoblju", "e", 16], ["Otpis u razdoblju", "e", 16], ["Vrijednost " + fmt(doDana), "e", 16]] : [])
    .map(([n, t, w]) => ({n, t, w}));
  const red = S.items.filter(i => i.status !== "RASHODOVANO").map(i => { const o = raz ? otpisURazdoblju(i, od, doDana) : null;
    return [i.id, i.naziv, KAT[i.kat] || i.kat, i.dobavljac, i.racun, i.narudzba, datumNabave(i) || "", kn(i.vrijednost), otpisGodina(i),
      kn(sadVrijednost(i)), STATUS_NAZIV[i.status] || i.status].concat(o ? [kn(o.pocetak), kn(o.kupljeno), kn(o.otpis), kn(o.kraj)] : []); });
  preuzmiTablicu("oruzarstvo-vrijednost-" + iso(0), "Vrijednost", stupci, red);
}
