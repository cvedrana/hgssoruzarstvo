"use strict";
/* Članovi, dnevnik i vrijednost opreme. */

/* ---------- članovi ---------- */
function vClanovi(){
  const poC = {}; aktivna().forEach(l => { poC[l.clanId] = (poC[l.clanId] || 0) + 1; });
  return `<div class="card tbl">
    <div class="ch"><div><h2>Članovi</h2>
      <p class="sub">U aplikaciju ulazi samo onaj tko je na ovom popisu, i to adresom e-pošte koja je ovdje upisana. Dodir na člana otvara njegov karton.</p></div>
      <button class="btn sm" onclick="clanForm()">Dodaj člana</button></div>
    <table><thead><tr><th>Ime</th><th>E-pošta</th><th>Uloga</th><th class="num">Zaduženo</th><th>Status</th><th></th></tr></thead><tbody>
    ${CL.map(c => `<tr class="click" onclick="clanKarton('${esc(c.id)}')"><td class="tname">${esc(c.ime)}</td><td>${esc(c.email)}</td>
      <td>${ULOGE[c.uloga] || "član"}</td><td class="num">${poC[c.id] || 0}</td>
      <td><span class="pill ${!c.aktivan ? "p-mute" : c.user_id ? "p-ok" : "p-info"}">${!c.aktivan ? "Isključen" : c.user_id ? "Aktivan" : "Još bez prijave"}</span></td>
      <td style="text-align:right"><button class="btn sm alt" onclick="event.stopPropagation();clanForm('${esc(c.id)}')">Uredi</button></td></tr>`).join("")}
    </tbody></table>
  </div>
  <div class="card tbl">
    <h2>Dnevnik</h2>
    <p class="sub">Zadnjih 50 promjena: tko, kada i što.</p>
    <div id="dn"><button class="btn alt" onclick="prikaziDnevnik()">Prikaži dnevnik</button></div>
  </div>`;
}
function clanForm(id){
  const c = id ? CL.find(x => x.id === id) : null;
  list(`${glava("", c ? "Uredi člana" : "Novi član")}
    <div class="sheet-b"><div class="frm">
      <div class="f full"><label for="c_ime">Ime i prezime</label><input type="text" id="c_ime" value="${esc(c ? c.ime : "")}"></div>
      <div class="f full"><label for="c_email">E-pošta</label><input type="email" id="c_email" value="${esc(c ? c.email : "")}" autocapitalize="off" spellcheck="false">
        <div class="hint">${c && c.user_id ? "Član se već prijavljivao. Ako promijeniš adresu, mora se prijaviti novom." : "S ovom adresom se član prijavljuje."}</div></div>
      <div class="f full"><label for="c_uloga">Uloga</label><select id="c_uloga">
        <option value="clan" ${c && c.uloga !== "clan" ? "" : "selected"}>Član</option>
        <option value="oruzar" ${c && c.uloga === "oruzar" ? "selected" : ""}>Oružar, puna prava</option>
        <option value="procelnik" ${c && c.uloga === "procelnik" ? "selected" : ""}>Pročelnik, puna prava</option></select></div>
      <div class="f"><label for="c_spol">Spol</label><select id="c_spol">
        <option value="" ${c && c.spol ? "" : "selected"}>Nije upisan</option>
        <option value="M" ${c && c.spol === "M" ? "selected" : ""}>Muški</option>
        <option value="Z" ${c && c.spol === "Z" ? "selected" : ""}>Ženski</option></select>
        <div class="hint">Aplikacija prema tome piše uzeo ili uzela.</div></div>
      <div class="f"><label for="c_akt">Pristup</label><select id="c_akt">
        <option value="da" ${!c || c.aktivan ? "selected" : ""}>Uključen</option>
        <option value="ne" ${c && !c.aktivan ? "selected" : ""}>Isključen</option></select></div>
      <div class="f full"><label for="c_loz">${c ? "Nova lozinka" : "Početna lozinka"}</label><input type="text" id="c_loz" autocomplete="off" autocapitalize="off" spellcheck="false">
        <div class="hint">${c ? "Ostavi prazno ako je ne mijenjaš." : "Najmanje 10 znakova."} Javi je članu. Poslije je može promijeniti u izborniku.
          Bez lozinke član se prijavljuje poveznicom iz e-pošte.</div></div>
    </div>
    <div class="acts">
      <button class="btn" onclick="spremiClana(${c ? "'" + esc(c.id) + "'" : "null"})">Spremi</button>
      <button class="btn alt" onclick="closeSheet()">Odustani</button></div></div>`);
}
function spremiClana(id){
  const p = {ime: val("c_ime"), email: val("c_email").toLowerCase(), uloga: val("c_uloga"), aktivan: val("c_akt") === "da", spol: val("c_spol") || null};
  const loz = el("c_loz") ? el("c_loz").value.trim() : "";
  if(!p.ime || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(p.email)){ toast("Upiši ime i ispravnu adresu e-pošte.", "warn"); return; }
  if(loz && loz.length < 10){ toast("Lozinka mora imati najmanje 10 znakova.", "warn"); return; }
  const stari = id ? CL.find(x => x.id === id) : null;
  if(stari && stari.email !== p.email) p.user_id = null;
  if(!id && CL.some(c => c.email === p.email)){ toast("Član s tom adresom već postoji.", "warn"); return; }
  return radnja(async () => {
    /* S lozinkom: Edge Function otvara račun preko Admin API-ja i upisuje člana; ako upis ne uspije, račun se briše. */
    if(loz || !id) return funkcija("clanovi", {clan: Object.assign({id, email_promijenjen: !!(stari && stari.email !== p.email)}, p), lozinka: loz});
    await izmijeni("clanovi", "id", id, p);
  }, id ? "Spremljeno." + (loz ? " Lozinka je postavljena." : "")
        : p.ime + " je na popisu." + (loz ? " Javi " + (p.spol === "Z" ? "joj" : p.spol === "M" ? "mu" : "mu/joj") + " lozinku." : " Prijavljuje se poveznicom iz e-pošte."));
}
async function prikaziDnevnik(){
  const dn = el("dn"); dn.innerHTML = `<div class="empty">Učitavam...</div>`;
  const nazivi = {oprema: "oprema", zaduzenja: "zaduženje", pregledi: "pregled", dogadaji: "događaj", potrosno: "potrošno",
    rokovi: "rok", clanovi: "član", zone: "zona", kategorije: "kategorija", mjesta: "mjesto"};
  try{
    const r = await rest("dnevnik?select=kad,tko_ime,tablica,radnja,redak,novo&order=id.desc&limit=50") || [];
    dn.innerHTML = r.length ? `<table><thead><tr><th>Kada</th><th>Tko</th><th>Što</th><th>Stavka</th></tr></thead><tbody>
      ${r.map(x => { const n = x.novo || {};
        const stavka = x.tablica === "zaduzenja" ? (n.oprema_id + " · " + n.clan_ime + " · " + String(n.status || "").toLowerCase())
          : x.tablica === "clanovi" ? n.ime : (x.tablica === "pregledi" || x.tablica === "dogadaji") ? n.oprema_id : (x.redak || n.kod || "");
        return `<tr><td>${esc(new Date(x.kad).toLocaleString("hr-HR", {dateStyle: "short", timeStyle: "short"}))}</td>
        <td class="tname">${esc(x.tko_ime || "sustav")}</td>
        <td>${esc((x.radnja === "INSERT" ? "novo: " : "izmjena: ") + (nazivi[x.tablica] || x.tablica))}</td>
        <td class="tsub">${esc(stavka || "-")}</td></tr>`; }).join("")}</tbody></table>` : `<div class="empty">Dnevnik je prazan.</div>`;
    ukrasi();
  }catch(e){ dn.innerHTML = ""; greska(e); }
}

/* ---------- vrijednost opreme ---------- */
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
    <div class="kpi g"><div class="lab">Procjena sadašnje vrijednosti</div><div class="val">${eur(sad)}</div><div class="foot">ravnomjerni otpis kroz ${g} godina</div></div>
    <div class="kpi ${bez ? "a" : ""}"><div class="lab">Bez upisane cijene</div><div class="val">${bez}</div><div class="foot">${bez ? "upiši barem procjenu" : "sve ima cijenu"}</div></div>
  </div>
  <div class="card tbl">
    <div class="ch"><div><h2>Vrijednost po kategorijama</h2>
      <p class="sub">Za izvještaj udruge. Sadašnja vrijednost je procjena: nabavna cijena umanjuje se ravnomjerno od datuma nabave.
        Kad nema datuma nabave, računa se od datuma proizvodnje.${bezDatuma ? " " + komada(bezDatuma) + " nema nijedan datum, pa se vodi po nabavnoj cijeni." : ""}
        Knjigovodstveni otpis odredi s knjigovođom.</p></div>
      <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
        <select onchange="spremiAmortizaciju(this.value)" aria-label="Otpis kroz koliko godina">
          ${[3, 4, 5, 7, 10].map(x => `<option value="${x}" ${x === g ? "selected" : ""}>Otpis kroz ${x} godina</option>`).join("")}</select>
        <button class="btn alt sm" onclick="izvozVrijednosti()">Izvoz u tablicu</button></div></div>
    ${red.length ? `<table><thead><tr><th>Kategorija</th><th class="num">Komada</th><th class="num">Nabavna vrijednost</th><th class="num">Sadašnja vrijednost</th></tr></thead><tbody>
      ${red.map(([k, v]) => `<tr class="click" onclick="filt={q:'',zona:'',kat:'${esc(k)}',status:'',dost:false};go('oprema')">
        <td class="tname">${esc(KAT[k] || k)}</td><td class="num">${v.n}</td><td class="num">${eur(v.nab)}</td><td class="num">${eur(v.sad)}</td></tr>`).join("")}
      </tbody><tfoot><tr><td>Ukupno</td><td class="num">${ziva.length}</td><td class="num">${eur(nab)}</td><td class="num">${eur(sad)}</td></tr></tfoot></table>`
      : `<div class="empty">Još nema upisane opreme.</div>`}
  </div>`;
}
function spremiAmortizaciju(v){
  const n = Number(v) || 5;
  return radnja(() => izmijeni("postavke", "kljuc", "amortizacija_godina", {vrijednost: n}), "Otpis se računa kroz " + n + " godina.");
}
function izvozVrijednosti(){
  const red = [["oznaka", "naziv", "kategorija", "datum nabave", "nabavna cijena", "procjena sadašnje vrijednosti", "status"]];
  S.items.filter(i => i.status !== "RASHODOVANO").forEach(i => red.push([i.id, i.naziv, KAT[i.kat] || i.kat, i.nabava || i.datProiz || "",
    String(i.vrijednost).replace(".", ","), String(Math.round(sadVrijednost(i) * 100) / 100).replace(".", ","), STATUS_NAZIV[i.status] || i.status]));
  preuzmi("oruzarstvo-vrijednost-" + iso(0) + ".csv", red);
}
