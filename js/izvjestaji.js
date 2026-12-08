"use strict";
/* Izvještaji za ispis i PDF: zaduženja u razdoblju, inventar i vrijednost opreme.
   PDF se sprema iz ispisa preglednika (Ispiši, Spremi kao PDF), bez biblioteka. Na papiru vrijede svijetle boje. */
let IZV = {vrsta: "zaduzenja", od: "", do: "", clan: "", html: ""};
const IZV_VRSTE = {zaduzenja: "Zaduženja u razdoblju", inventar: "Inventar", vrijednost: "Vrijednost opreme"};
const IZV_ZNAK = `<svg class="izv-znak" viewBox="0 0 64 48" aria-hidden="true"><path d="M32 2l5 8h-10z" fill="#8A6510"/>
  <rect x="3" y="13" width="58" height="32" rx="8" fill="none" stroke="#2B7250" stroke-width="3.5"/>
  <text x="32" y="35.5" text-anchor="middle" font-family="Signika, Arial, sans-serif" font-weight="600" font-size="17" fill="#2B7250">HGSS</text></svg>`;

function vIzvjestaji(){
  const od = IZV.od || isoLok(new Date(TODAY.getFullYear(), 0, 1)), doDana = IZV.do || iso(0);
  return `<div class="card noprint">
    <h2>Izvještaji</h2>
    <p class="sub">Za godišnji izvještaj, primopredaju i inventuru. Izvještaj se ispisuje na A4 ili sprema kao PDF iz ispisa preglednika.</p>
    <div class="frm">
      <div class="f"><label for="iz_vrsta">Izvještaj</label><select id="iz_vrsta" onchange="IZV.vrsta=this.value;IZV.html='';render()">
        ${Object.entries(IZV_VRSTE).map(([k, n]) => `<option value="${k}" ${IZV.vrsta === k ? "selected" : ""}>${n}</option>`).join("")}</select></div>
      ${IZV.vrsta === "zaduzenja" ? `
      <div class="f"><label for="iz_od">Od</label><input type="date" id="iz_od" value="${esc(od)}"></div>
      <div class="f"><label for="iz_do">Do</label><input type="date" id="iz_do" value="${esc(doDana)}"></div>
      <div class="f"><label for="iz_clan">Član</label><select id="iz_clan"><option value="">Svi</option>
        ${CL.slice().sort((a, b) => a.ime.localeCompare(b.ime, "hr")).map(c => `<option value="${esc(c.id)}" ${IZV.clan === c.id ? "selected" : ""}>${esc(c.ime)}</option>`).join("")}</select></div>` : ""}
    </div>
    <div class="acts" style="margin-top:12px"><button class="btn" onclick="napraviIzvjestaj()">Prikaži</button>
      ${IZV.html ? `<button class="btn alt" onclick="window.print()">Ispiši ili spremi PDF</button>` : ""}</div>
  </div>
  <div id="izv">${IZV.html}</div>`;
}

/* Zajednički list: znak, stanica, naslov, tko je izradio i kada, tablica. */
function izvList(naslov, podnaslov, tijelo){
  const sada = new Date().toLocaleString("hr-HR", {day: "numeric", month: "numeric", year: "numeric", hour: "2-digit", minute: "2-digit"});
  return `<div class="izvjestaj">
    <div class="izv-glava">${IZV_ZNAK}<div><div class="izv-org">HGSS Stanica Zlatar Bistrica · Oružarstvo</div>
      <h2>${esc(naslov)}</h2>
      <div class="izv-meta">${podnaslov ? esc(podnaslov) + " · " : ""}${esc(rod(JA, "Izradio"))}: ${esc(JA ? JA.ime : "")} · ${esc(sada)}</div></div></div>
    <div class="izv-sirina">${tijelo}</div>
    <div class="izv-dno">Izvještaj iz aplikacije Oružarstvo Zlatar Bistrica.</div>
  </div>`;
}

let IZV_BROJ = 0;   // svaki pritisak na Prikaži ima svoj broj; prikazuje se samo zadnji
async function napraviIzvjestaj(){
  const vrsta = IZV.vrsta, broj = ++IZV_BROJ;
  try{
    if(vrsta === "zaduzenja") await izvZaduzenja(broj);
    else{
      // inventar i vrijednost računaju se iz podataka u aplikaciji, pa se prvo osvježe; ako to ne uspije,
      // izvještaj piše od kada su podaci (istekla prijava vodi na prijavu)
      IZV.staro = 0;
      try{ await ucitaj(); }
      catch(e){ if(e && e.odjava) throw e; IZV.staro = ZADNJE_UCITANO; toast("Podaci se nisu osvježili. Izvještaj je od zadnjeg učitavanja.", "warn"); }
      if(IZV.vrsta !== vrsta || broj !== IZV_BROJ) return;   // u međuvremenu je odabran drugi izvještaj
      if(vrsta === "inventar") izvInventar(); else izvVrijednost();
    }
    if(IZV.vrsta !== vrsta || broj !== IZV_BROJ) return;
    render();
    const e = el("izv"); if(e) e.scrollIntoView({behavior: "smooth", block: "start"});
  }catch(e){ greska(e); }
}

/* Na izvještaju piše od kada su podaci: danas, ili bez veze zadnji spremljeni na uređaju. */
const izvVrijeme = t => new Date(t).toLocaleString("hr-HR", {day: "numeric", month: "numeric", year: "numeric", hour: "2-digit", minute: "2-digit"});
const izvStanje = () => BEZ_VEZE ? "izrađeno bez internetske veze, podaci od " + izvVrijeme(BEZ_VEZE)
  : IZV.staro ? "podaci od " + izvVrijeme(IZV.staro) : "stanje na dan " + fmt(iso(0));

/* Tko je što imao u razdoblju: zaduženja koja su počela prije kraja razdoblja i nisu vraćena prije njegova početka.
   Skupine su po članu (ne po imenu upisanom na zaduženju), s njegovim sadašnjim imenom. */
async function izvZaduzenja(broj){
  const od = val("iz_od"), doDana = val("iz_do"), clan = val("iz_clan");
  if(!od || !doDana || !datumOk(od) || !datumOk(doDana)) throw new Error("Upiši oba datuma.");
  if(od > doDana) throw new Error("Datum Od mora biti prije datuma Do.");
  Object.assign(IZV, {od, do: doDana, clan});
  const r = await sve("zaduzenja", "select=id,oprema_id,clan_id,clan_ime,status,od,rok,vrat,trajno,stanje_povrat&status=in.(AKTIVNO,VRACENO)"
    + "&od=lte." + doDana + "&or=(vrat.is.null,vrat.gte." + od + ")&order=od,oprema_id,id" + (clan ? "&clan_id=eq." + encodeURIComponent(clan) : ""));
  if(IZV.vrsta !== "zaduzenja" || (broj && broj !== IZV_BROJ)) return;   // u međuvremenu je odabran drugi izvještaj ili novi zahtjev
  const poClanu = new Map();
  r.forEach(z => {
    if(!poClanu.has(z.clan_id)) poClanu.set(z.clan_id, {ime: (CL.find(c => c.id === z.clan_id) || {}).ime || z.clan_ime, a: []});
    poClanu.get(z.clan_id).a.push(z);
  });
  const grupe = [...poClanu.values()].sort((x, y) => x.ime.localeCompare(y.ime, "hr"));
  const naziv = id => (byId(id) || {}).naziv || "";
  const kodClana = r.filter(z => !z.vrat || z.vrat > doDana).length;   // nije vraćeno do kraja razdoblja
  const tijelo = r.length ? `<table class="izv-t"><thead><tr><th>Oznaka</th><th>Naziv</th><th>Izdano</th><th>Rok</th><th>Vraćeno</th><th>Stanje</th></tr></thead><tbody>
    ${grupe.map(({ime, a}) => `<tr class="izv-sk"><td colspan="6">${esc(ime)} · ${komada(a.length)}</td></tr>
      ${a.map(z => `<tr><td class="mono">${esc(z.oprema_id)}</td><td>${esc(naziv(z.oprema_id))}</td><td>${fmt(z.od)}</td>
        <td>${z.trajno ? "trajno" : fmt(z.rok)}</td><td>${z.vrat ? fmt(z.vrat) : "kod člana"}</td>
        <td>${esc(z.stanje_povrat ? (NALAZ_NAZIV[z.stanje_povrat] || z.stanje_povrat) : "")}</td></tr>`).join("")}`).join("")}
    </tbody></table>
    <p class="izv-zbroj">Ukupno: ${brojRijec(r.length, "zaduženje", "zaduženja", "zaduženja")}, ${brojRijec(grupe.length, "član", "člana", "članova")}. Na kraju razdoblja kod članova: ${komada(kodClana)}.</p>`
    : `<p class="izv-zbroj">U ovom razdoblju nema zaduženja.</p>`;
  const tko = clan ? (CL.find(c => c.id === clan) || {}).ime : "";
  IZV.html = izvList("Zaduženja od " + fmt(od) + " do " + fmt(doDana), tko || "svi članovi", tijelo);
}

/* Sva oprema koja nije rashodovana, po zonama. */
function izvInventar(){
  const red = z => { const k = ZONE.findIndex(x => x.id === z); return k < 0 ? ZONE.length : k; };   // zone redom kao na karti (Z0, Z1 ... Z10)
  const it = S.items.filter(i => i.status !== "RASHODOVANO").slice().sort((a, b) => red(a.zona) - red(b.zona) || a.id.localeCompare(b.id, "hr"));
  const poZoni = new Map();
  it.forEach(i => { if(!poZoni.has(i.zona)) poZoni.set(i.zona, []); poZoni.get(i.zona).push(i); });
  const poStanju = {}; it.forEach(i => { const n = STATUS_NAZIV[i.status] || i.status; poStanju[n] = (poStanju[n] || 0) + 1; });
  const tijelo = it.length ? `<table class="izv-t"><thead><tr><th>Oznaka</th><th>Naziv</th><th>Kategorija</th><th>Gdje</th><th>Stanje</th><th>Zadnji pregled</th></tr></thead><tbody>
    ${[...poZoni.entries()].map(([z, a]) => { const zo = zonaOd(z);
      return `<tr class="izv-sk"><td colspan="6">${esc(z)}${zo ? " · " + esc(zo.n) : ""} · ${komada(a.length)}</td></tr>
      ${a.map(i => `<tr><td class="mono">${esc(i.id)}</td><td>${esc(i.naziv)}</td><td>${esc(KAT[i.kat] || i.kat)}</td><td>${esc(gdjeTekst(i, 1))}</td>
        <td>${esc(STATUS_NAZIV[i.status] || i.status)}</td><td>${i.psa ? fmt(i.zadnjiPregled) : ""}</td></tr>`).join("")}`; }).join("")}
    </tbody></table>
    <p class="izv-zbroj">Ukupno: ${komada(it.length)}. ${Object.entries(poStanju).map(([n, k]) => n + ": " + k).join(", ")}.</p>`
    : `<p class="izv-zbroj">Inventar je prazan.</p>`;
  IZV.html = izvList("Inventar opreme", izvStanje(), tijelo);
}

/* Nabavna i sadašnja vrijednost po kategorijama (ravnomjerni otpis, kao na kartici Vrijednost). */
function izvVrijednost(){
  const ziva = S.items.filter(i => i.status !== "RASHODOVANO"), g = Number(POST.amortizacija_godina) || 5, poKat = {};
  let nab = 0, sad = 0;
  ziva.forEach(i => { const k = poKat[i.kat] = poKat[i.kat] || {n: 0, nab: 0, sad: 0}, s = sadVrijednost(i);
    k.n++; k.nab += i.vrijednost; k.sad += s; nab += i.vrijednost; sad += s; });
  const red = Object.entries(poKat).sort((a, b) => b[1].nab - a[1].nab);
  const tijelo = red.length ? `<table class="izv-t"><thead><tr><th>Kategorija</th><th class="num">Komada</th><th class="num">Nabavna vrijednost</th><th class="num">Sadašnja vrijednost</th></tr></thead><tbody>
    ${red.map(([k, v]) => `<tr><td>${esc(KAT[k] || k)}</td><td class="num">${v.n}</td><td class="num">${eur(v.nab)}</td><td class="num">${eur(v.sad)}</td></tr>`).join("")}
    </tbody><tfoot><tr><td>Ukupno</td><td class="num">${ziva.length}</td><td class="num">${eur(nab)}</td><td class="num">${eur(sad)}</td></tr></tfoot></table>
    <p class="izv-zbroj">Sadašnja vrijednost je procjena: ravnomjerni otpis kroz ${g} godina od datuma nabave, a bez njega od datuma proizvodnje.</p>`
    : `<p class="izv-zbroj">Još nema upisane opreme.</p>`;
  IZV.html = izvList("Vrijednost opreme", izvStanje(), tijelo);
}
