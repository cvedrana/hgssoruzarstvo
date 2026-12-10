"use strict";
/* Naljepnice s QR kodom. */

/* ---------- naljepnice ---------- */
const qrSadrzaj = id => ADRESA + "#o=" + id;
/* Adresa na github.io je privremena (korak 31 plana): prije većeg ispisa bolja je vlastita domena. Stare naljepnice i tada
   rade, jer GitHub Pages s github.io preusmjerava na vlastitu domenu. */
const privremenaAdresa = (host = location.hostname) => /\.github\.io$/i.test(host);
const qrMjesta = k => ADRESA + "#m=" + encodeURIComponent(k);
let labSel = null, labMod = "oprema";
function labList(){
  let l = S.items.filter(i => i.status !== "RASHODOVANO");
  if(filt.zona) l = l.filter(i => i.zona === filt.zona);
  if(filt.kat) l = l.filter(i => i.kat === filt.kat);
  return l.sort((a, b) => a.id.localeCompare(b.id, "hr"));
}
/* Oznaku dobiva i mjesto: regal ili zid, te svaka polica, kuka ili ladica koja je upisana uz opremu. */
function labMjesta(){
  const out = [];
  MJ.filter(m => !filt.zona || m.zona === filt.zona).forEach(m => {
    const z = zonaOd(m.zona);
    out.push({k: m.id, n: m.n, s: z ? z.id + " · " + z.n : m.zona, v: m.id});
    [...new Set(S.items.filter(i => i.mjId === m.id && i.mjesto && !i.komplet && i.status !== "RASHODOVANO").map(i => i.mjesto))]
      .sort((a, b) => a.localeCompare(b, "hr")).forEach(dt => out.push({k: m.id + "~" + dt, n: dt, s: m.n, v: m.id}));
  });
  return out;
}
function vNaljepnice(){
  const mjesta = labMod === "mjesta";
  const l = mjesta ? labMjesta() : labList(), kljuc = x => mjesta ? x.k : x.id;
  if(labSel === null) labSel = new Set(l.map(kljuc));
  const sel = l.filter(x => labSel.has(kljuc(x)));
  const listovi = Math.ceil(sel.length / 21) || 0;
  return `
  <div class="card noprint tbl">
    <h2>Naljepnice</h2>
    <p class="sub">QR vodi ravno na karticu opreme ili na popis onoga što živi na polici, i kad se skenira običnom kamerom mobitela.
      List je 3 stupca × 7 redaka, 63,5 × 38,1 mm (Avery L7160 i slični).</p>
    <p class="sub">Adresa u QR kodu: <b>${esc(ADRESA.replace(/^https?:\/\//, ""))}</b>.${privremenaAdresa() ? ` To je privremena adresa: prije većeg ispisa
      dobro je prijeći na vlastitu domenu. Već ispisane naljepnice i tada rade, jer GitHub preusmjerava na novu adresu.` : ""}</p>
    <div class="bar">
      <div class="seg" role="group" aria-label="Vrsta naljepnica">
        <button class="${mjesta ? "" : "on"}" onclick="labMod='oprema';labSel=null;render()">Oprema</button>
        <button class="${mjesta ? "on" : ""}" onclick="labMod='mjesta';labSel=null;render()">Mjesta</button></div>
      <select onchange="filt.zona=this.value;labSel=null;render()" aria-label="Zona">${zoneOpcije(filt.zona, "Sve zone")}</select>
      ${mjesta ? "" : `<select onchange="filt.kat=this.value;labSel=null;render()" aria-label="Kategorija"><option value="">Sve kategorije</option>
        ${Object.entries(KAT).map(([c, n]) => `<option value="${esc(c)}" ${filt.kat === c ? "selected" : ""}>${esc(n)}</option>`).join("")}</select>`}
      <button class="btn alt sm" onclick="labAll(true)">Označi sve</button>
      <button class="btn alt sm" onclick="labAll(false)">Odznači sve</button>
      <span style="flex:1"></span>
      <button class="btn" onclick="window.print()" ${sel.length ? "" : "disabled"}>Ispiši (${sel.length})</button>
    </div>
    <div class="note">Označeno <b>${sel.length}</b> od ${l.length}, to je <b>${listovi}</b> ${brojRijec(listovi, "list", "lista", "listova").replace(/^\d+ /, "")} papira.
      ${mjesta ? "Naljepnicu mjesta zalijepi na policu, kuku ili ladicu. Tako oznaku ima i sitna oprema na koju naljepnica ne može."
        : "Prije pravog ispisa pusti jedan list na običnom papiru i prisloni ga na samoljepljivi, da provjeriš poravnanje."}</div>
    ${l.length ? `<table><thead><tr><th style="width:34px"></th><th>Oznaka</th><th>Naziv</th><th>${mjesta ? "Pripada" : "Mjesto"}</th>${mjesta ? "" : "<th>Gdje se lijepi</th>"}</tr></thead><tbody>
      ${l.map(x => { const k = kljuc(x);
        return `<tr class="click" onclick="labTog(${js(k)})">
        <td class="sel" onclick="event.stopPropagation()"><label class="sel-l"><input type="checkbox" ${labSel.has(k) ? "checked" : ""} onclick="labTog(${js(k)})" aria-label="Označi"></label></td>
        <td class="mono">${esc(mjesta ? x.v : x.id)}</td><td class="tname">${esc(mjesta ? x.n : x.naziv)}</td>
        <td class="tsub">${esc(mjesta ? x.s : gdjeTekst(x, 1))}</td>
        ${mjesta ? "" : `<td class="tsub">${esc(kamoLijepiti(x))}</td>`}</tr>`; }).join("")}
      </tbody></table>` : `<div class="empty">Nema ničega za zadane filtre.</div>`}
  </div>
  <div class="printsheet">${sel.map(x => mjesta ? `
    <div class="plab">
      <div class="plab-qr">${qr(qrMjesta(x.k), "qrl")}</div>
      <div class="plab-t">
        <div class="plab-id">${esc(x.n)}</div>
        <div class="plab-n">${esc(x.s)}</div>
        <div class="plab-m">${esc(x.v)}</div>
        <div class="plab-s">Oružarstvo Zlatar Bistrica</div>
      </div>
    </div>` : `
    <div class="plab">
      <div class="plab-qr">${qr(qrSadrzaj(x.id), "qrl")}</div>
      <div class="plab-t">
        <div class="plab-id">${esc(x.id)}</div>
        <div class="plab-n">${esc(x.naziv)}</div>
        <div class="plab-m">${esc(gdjeTekst(x, 1))}</div>
        <div class="plab-s">Oružarstvo Zlatar Bistrica</div>
      </div>
    </div>`).join("")}</div>`;
}
function kamoLijepiti(i){
  const k = i.kat;
  if(k === "UZE") return "Bužir ili ušivena traka na oba kraja";
  if(["KAR", "KOL", "OSI", "SID"].includes(k)) return "Naljepnica ne drži: gravura, a QR na kuku (Mjesta)";
  if(k === "KAC") return "Iznutra, ne izvana";
  if(["TRA", "POJ"].includes(k)) return "Na našivenu etiketu, uz oznaku proizvođača";
  if(["VOD", "ODJ"].includes(k)) return "Našivena traka s oznakom i veličinom";
  if(["PPO", "KAM", "ALA", "ELE", "KOM", "RAS", "KPL"].includes(k)) return "Izvana na torbu ili kofer";
  return "Izvana, čitljivo s tri metra";
}
function labTog(id){ if(labSel.has(id)) labSel.delete(id); else labSel.add(id); render(); }
function labAll(on){
  const l = labMod === "mjesta" ? labMjesta().map(x => x.k) : labList().map(i => i.id);
  labSel = on ? new Set(l) : new Set(); render();
}
