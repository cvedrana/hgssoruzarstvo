"use strict";
/* Dežurstva: datum, naziv, sudionici, trošak i je li plaćeno. Vodi ih tko vodi i blagajnu (smijeBlagajnu).
   Trošak je u eurima (dvije decimale). Datum plaćanja upisuje baza kad se dežurstvo označi plaćenim. */

let DZ = {godina: "", status: "", html: ""};
const dzEur = x => Number(x || 0).toLocaleString("hr-HR", {minimumFractionDigits: 2, maximumFractionDigits: 2}) + " €";
const dzGodine = () => [...new Set([TODAY.getFullYear(), ...BLAG.dez.map(d => Number(String(d.datum).slice(0, 4)))])].sort((a, b) => b - a);
function dzPopis(){
  const g = String(DZ.godina || TODAY.getFullYear());
  return BLAG.dez.filter(d => String(d.datum).startsWith(g) && (!DZ.status || (DZ.status === "placeno") === !!d.placeno));
}
function vDezurstva(){
  if(BLAG.greskaDz) return `<div class="card"><h2>Dežurstva</h2>
    <div class="note w">Dežurstva se nisu učitala. Provjeri vezu ili javi oružaru da baza možda treba ažuriranje.</div>
    <div class="acts"><button class="btn alt" onclick="rucnoOsvjezi()">Pokušaj ponovno</button></div></div>`;
  const red = dzPopis(), g = String(DZ.godina || TODAY.getFullYear());
  const ukupno = red.reduce((a, d) => a + Number(d.trosak || 0), 0), placeno = red.filter(d => d.placeno).reduce((a, d) => a + Number(d.trosak || 0), 0);
  const neplacenih = red.filter(d => !d.placeno).length;
  return `<div class="kpis noprint">
    <div class="kpi"><div class="lab">Dežurstva ${esc(g)}.</div><div class="val">${red.length}</div><div class="foot">ukupno ${dzEur(ukupno)}</div></div>
    <div class="kpi g"><div class="lab">Plaćeno</div><div class="val">${dzEur(placeno)}</div><div class="foot">${brojRijec(red.length - neplacenih, "dežurstvo", "dežurstva", "dežurstava")}</div></div>
    <div class="kpi ${neplacenih ? "a" : ""}"><div class="lab">Čeka plaćanje</div><div class="val">${dzEur(ukupno - placeno)}</div><div class="foot">${neplacenih ? brojRijec(neplacenih, "dežurstvo", "dežurstva", "dežurstava") : "sve je plaćeno"}</div></div>
  </div>
  <div class="card tbl noprint">
    <div class="ch"><div><h2>Dežurstva</h2>
      <p class="sub">Dodir na dežurstvo otvara izmjenu. Datum plaćanja upisuje se sam kad se dežurstvo označi plaćenim.</p></div>
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        <button class="btn sm" onclick="dzForm()">Dodaj dežurstvo</button>
        <button class="btn alt sm" onclick="dzIzvoz()">Izvoz u tablicu</button>
        <button class="btn alt sm" onclick="dzIspis()" ${red.length ? "" : "disabled"}>Ispiši</button></div></div>
    <div class="frm">
      <div class="f"><label for="dz_god">Godina</label><select id="dz_god" onchange="DZ.godina=this.value;DZ.html='';render()">
        ${dzGodine().map(x => `<option value="${x}" ${String(x) === g ? "selected" : ""}>${x}.</option>`).join("")}</select></div>
      <div class="f"><label for="dz_st">Plaćanje</label><select id="dz_st" onchange="DZ.status=this.value;DZ.html='';render()">
        <option value="" ${!DZ.status ? "selected" : ""}>Sva</option>
        <option value="neplaceno" ${DZ.status === "neplaceno" ? "selected" : ""}>Čekaju plaćanje</option>
        <option value="placeno" ${DZ.status === "placeno" ? "selected" : ""}>Plaćena</option></select></div>
    </div>
    ${red.length ? `<table><thead><tr><th>Datum</th><th>Naziv</th><th>Sudionici</th><th class="num">Trošak</th><th>Plaćeno</th><th></th></tr></thead><tbody>
      ${red.map(d => `<tr class="click" onclick="dzForm(${Number(d.id)})"><td>${fmt(d.datum)}</td>
        <td class="tname">${esc(d.naziv)}${d.napomena ? `<div class="tsub">${esc(d.napomena)}</div>` : ""}</td>
        <td class="tsub">${esc(d.sudionici || "")}</td><td class="num">${dzEur(d.trosak)}</td>
        <td>${d.placeno ? `<span class="pill p-ok">${d.placeno_dana ? fmt(d.placeno_dana) : "plaćeno"}</span>` : `<span class="pill p-warn">čeka</span>`}</td>
        <td style="text-align:right">${d.placeno ? "" : `<button class="btn sm alt" onclick="event.stopPropagation();dzPlaceno(${Number(d.id)})">Plaćeno</button>`}</td></tr>`).join("")}
      </tbody><tfoot><tr><td>Ukupno</td><td></td><td></td><td class="num">${dzEur(ukupno)}</td><td></td><td></td></tr></tfoot></table>`
      : `<p class="hint">${BLAG.dez.length ? "Nema dežurstava za ovaj odabir." : "Još nema upisanih dežurstava."}</p>`}
  </div>
  <div id="dz_izv">${DZ.html}</div>`;
}
/* Ispis dežurstava za odabranu godinu i plaćanje (korak 63), na istom listu kao ostali izvještaji. */
function dzIspis(){
  const red = dzPopis(), g = String(DZ.godina || TODAY.getFullYear()), ukupno = red.reduce((a, d) => a + Number(d.trosak || 0), 0);
  const placeno = red.filter(d => d.placeno).reduce((a, d) => a + Number(d.trosak || 0), 0);
  const tijelo = `<table class="izv-t"><thead><tr><th>Datum</th><th>Naziv</th><th>Sudionici</th><th class="num">Trošak</th><th>Plaćeno</th></tr></thead><tbody>
    ${red.map(d => `<tr><td>${fmt(d.datum)}</td><td>${esc(d.naziv)}${d.napomena ? " · " + esc(d.napomena) : ""}</td><td>${esc(d.sudionici || "")}</td>
      <td class="num">${dzEur(d.trosak)}</td><td>${d.placeno ? (d.placeno_dana ? fmt(d.placeno_dana) : "plaćeno") : "čeka"}</td></tr>`).join("")}
    </tbody><tfoot><tr><td>Ukupno</td><td></td><td></td><td class="num">${dzEur(ukupno)}</td><td></td></tr></tfoot></table>
    <p class="izv-zbroj">${brojRijec(red.length, "dežurstvo", "dežurstva", "dežurstava")}. Plaćeno ${dzEur(placeno)}, čeka plaćanje ${dzEur(ukupno - placeno)}.</p>`;
  const podnaslov = g + "." + (DZ.status === "placeno" ? " · plaćena" : DZ.status === "neplaceno" ? " · čekaju plaćanje" : "");
  DZ.html = izvList("Dežurstva", podnaslov, tijelo);
  render();
  setTimeout(() => window.print(), 300);
}
function dzForm(id){
  const d = id ? BLAG.dez.find(x => x.id === Number(id)) : null;
  if(id && !d){ toast("Dežurstvo nije pronađeno.", "warn"); return; }
  const trosak = d ? Number(d.trosak || 0).toLocaleString("hr-HR", {minimumFractionDigits: 2}) : "";
  list(`${glava("Dežurstvo", d ? d.naziv : "Novo dežurstvo")}
    <div class="sheet-b">
      <div class="frm">
        <div class="f"><label for="dz_dat">Datum</label><input type="date" id="dz_dat" value="${esc(d ? d.datum : iso(0))}"></div>
        <div class="f"><label for="dz_tr">Trošak (€)</label><input type="text" inputmode="decimal" id="dz_tr" value="${esc(trosak)}" placeholder="npr. 120,00"></div>
        <div class="f full"><label for="dz_naz">Naziv</label><input type="text" id="dz_naz" maxlength="200" value="${esc(d ? d.naziv : "")}" placeholder="npr. Dežurstvo na utrci, Ivanščica"></div>
        <div class="f full"><label for="dz_sud">Sudionici <span class="opc">(neobavezno)</span></label>
          <input type="text" id="dz_sud" maxlength="500" value="${esc(d ? d.sudionici : "")}" placeholder="imena, odvojena zarezom"></div>
        <div class="f full"><label for="dz_nap">Napomena <span class="opc">(nije obavezna)</span></label>
          <input type="text" id="dz_nap" maxlength="500" value="${esc(d ? d.napomena : "")}"></div>
        <div class="f full"><label class="cb"><input type="checkbox" id="dz_pl" ${d && d.placeno ? "checked" : ""} onchange="el('dz_pld_f').style.display=this.checked?'':'none'"><span>Plaćeno</span></label></div>
        <div class="f" id="dz_pld_f" style="${d && d.placeno ? "" : "display:none"}"><label for="dz_pld">Datum plaćanja</label>
          <input type="date" id="dz_pld" value="${esc(d && d.placeno_dana ? d.placeno_dana : iso(0))}" max="${iso(0)}"></div>
      </div>
      <div class="acts"><button class="btn" onclick="dzSpremi(${d ? Number(d.id) : "null"})">${d ? "Spremi" : "Dodaj dežurstvo"}</button>
        <button class="btn alt" onclick="closeSheet()">Odustani</button>
        ${d ? `<button class="btn alt" onclick="dzObrisi(${Number(d.id)})">Obriši</button>` : ""}</div>
    </div>`);
}
function dzSpremi(id){
  DZ.html = "";   // ispisani list više ne odgovara popisu
  // isti upis iznosa kao u blagajni: "0.500" i "12,5,3" se odbijaju; prazno je 0 €
  const c = val("dz_tr") ? iznosUCentima(val("dz_tr"), true) : 0, tr = isNaN(c) ? NaN : c / 100, pl = !!(el("dz_pl") && el("dz_pl").checked);
  const p = {datum: val("dz_dat"), naziv: val("dz_naz"), sudionici: val("dz_sud"), napomena: val("dz_nap"), placeno: pl,
    placeno_dana: pl ? (val("dz_pld") || null) : null, trosak: isFinite(tr) ? Math.round(tr * 100) / 100 : NaN};
  if(!p.datum){ greskaPolja("dz_dat", "Upiši datum dežurstva."); return; }
  if(!p.naziv){ greskaPolja("dz_naz", "Upiši naziv dežurstva."); return; }
  if(!isFinite(p.trosak) || p.trosak < 0 || p.trosak > 99999999){ greskaPolja("dz_tr", "Trošak upiši u eurima, npr. 120,00 (ili 0)."); return; }
  if(p.placeno_dana && p.placeno_dana > iso(0)){ greskaPolja("dz_pld", "Datum plaćanja ne može biti u budućnosti."); return; }
  return radnja(() => id ? izmijeni("dezurstva", "id", id, p) : upisi("dezurstva", [p]),
    id ? "Dežurstvo je spremljeno." : "Dežurstvo je dodano.");
}
function dzPlaceno(id){
  DZ.html = "";
  // greškom označeno plaćeno vraća se jednim dodirom (datum plaćanja briše baza)
  const vrati = () => radnja(() => izmijeni("dezurstva", "id", id, {placeno: false}), "Plaćanje je poništeno.", true);
  return radnja(() => izmijeni("dezurstva", "id", id, {placeno: true}), "Označeno kao plaćeno.", false, vrati);
}
function dzIzvoz(){
  const g = String(DZ.godina || TODAY.getFullYear());
  preuzmiTablicu("dezurstva-" + g, "Dežurstva " + g, [
    {n: "Datum", t: "d"}, {n: "Naziv", w: 34}, {n: "Sudionici", w: 34}, {n: "Trošak", t: "e"}, {n: "Plaćeno", w: 10},
    {n: "Datum plaćanja", t: "d"}, {n: "Napomena", w: 30}, {n: "Tko", w: 20}],
    dzPopis().map(d => [d.datum, d.naziv, d.sudionici || "", Number(d.trosak || 0), d.placeno ? "da" : "ne", d.placeno_dana, d.napomena || "", d.upisao || ""]));
}
/* Dežurstvo upisano dvaput ili greškom briše se uz potvrdu (dnevnik bilježi brisanje). */
function dzObrisi(id){
  const d = BLAG.dez.find(x => x.id === Number(id)); if(!d) return;
  potvrdi("Brisanje dežurstva", d.naziv + ", " + fmt(d.datum) + ", briše se s popisa i iz zbroja.", "Obriši dežurstvo",
    () => radnja(() => obrisi("dezurstva", Number(id)), "Dežurstvo je obrisano."), true);
}
