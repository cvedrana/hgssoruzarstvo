"use strict";
/* Izvoz u Excel (.xlsx) bez biblioteka: jedan list, naslovi stupaca podebljani i zamrznuti, s filtrom.
   Datumi i iznosi su pravi datumi i brojevi, pa Excel, LibreOffice i Google tablice odmah računaju i slažu,
   bez uvoza i bez pitanja o kodnoj stranici. Datoteka je ZIP s nekoliko XML-ova (spremljeno bez sažimanja).
   Stupac: {n: naslov, t: "t" tekst | "d" datum | "dt" datum i vrijeme | "n" broj | "e" iznos u eurima, w: širina}. */

const XLSX_TIP = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
const xmlEsc = s => String(s).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F￾￿]/g, "")
  .replace(/[&<>"]/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;"}[c]));
const xlsxStupac = k => { let s = ""; for(k++; k > 0; k = Math.floor((k - 1) / 26)) s = String.fromCharCode(65 + (k - 1) % 26) + s; return s; };
/* Excel broji dane od 30. 12. 1899.; "2026-12-08", a s vremenom bilo što što Date razumije (prikaz u lokalnom vremenu). */
function xlsxDatum(v, sVremenom){
  if(!v) return null;
  if(!sVremenom){
    const m = String(v).match(/^(\d{4})-(\d{2})-(\d{2})/);
    return m ? (Date.UTC(+m[1], +m[2] - 1, +m[3]) - Date.UTC(1899, 11, 30)) / 864e5 : null;
  }
  const t = new Date(v); if(isNaN(t)) return null;
  return (Date.UTC(t.getFullYear(), t.getMonth(), t.getDate(), t.getHours(), t.getMinutes(), t.getSeconds()) - Date.UTC(1899, 11, 30)) / 864e5;
}
function xlsxList(stupci, redovi){
  const stil = {d: 2, dt: 3, e: 4, n: 0, t: 0};
  const celija = (v, st, ref) => {
    const t = st.t || "t";
    if(v == null || v === "") return "";
    if(t === "d" || t === "dt"){ const x = xlsxDatum(v, t === "dt"); if(x != null) return `<c r="${ref}" s="${stil[t]}"><v>${x}</v></c>`; }
    if(t === "n" || t === "e"){ const x = typeof v === "number" ? v : Number(String(v).replace(",", ".")); if(isFinite(x)) return `<c r="${ref}" s="${stil[t]}"><v>${x}</v></c>`; }
    let s = String(v);
    if(s.length > 32767){ s = s.slice(0, 32767); if(/[\uD800-\uDBFF]$/.test(s)) s = s.slice(0, -1); }   // Excel: najviše 32 767 znakova
    s = s.replace(/_x([0-9A-Fa-f]{4})_/g, "_x005F_x$1_");   // Excel bi "_x0020_" pročitao kao razmak
    return `<c r="${ref}" t="inlineStr"><is><t xml:space="preserve">${xmlEsc(s)}</t></is></c>`;
  };
  const glava = `<row r="1">${stupci.map((st, k) => `<c r="${xlsxStupac(k)}1" t="inlineStr" s="1"><is><t>${xmlEsc(st.n)}</t></is></c>`).join("")}</row>`;
  const tijelo = redovi.map((r, i) => `<row r="${i + 2}">${stupci.map((st, k) => celija(r[k], st, xlsxStupac(k) + (i + 2))).join("")}</row>`).join("");
  const zadnji = xlsxStupac(Math.max(0, stupci.length - 1)) + (redovi.length + 1);
  const sirina = st => st.w || (st.t === "d" ? 12 : st.t === "dt" ? 17 : st.t === "e" ? 14 : st.t === "n" ? 10 : 18);
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><dimension ref="A1:${zadnji}"/>
<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>
<cols>${stupci.map((st, k) => `<col min="${k + 1}" max="${k + 1}" width="${sirina(st)}" customWidth="1"/>`).join("")}</cols>
<sheetData>${glava}${tijelo}</sheetData><autoFilter ref="A1:${zadnji}"/></worksheet>`;
}
const XLSX_STILOVI = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
<numFmts count="3"><numFmt numFmtId="164" formatCode="d\\.m\\.yyyy\\."/><numFmt numFmtId="165" formatCode="d\\.m\\.yyyy\\.\\ hh:mm"/><numFmt numFmtId="166" formatCode="#,##0.00\\ &quot;€&quot;"/></numFmts>
<fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts>
<fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills>
<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>
<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
<cellXfs count="5"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/>
<xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="165" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>
<xf numFmtId="166" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs>
<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;

/* ZIP bez sažimanja: lokalna zaglavlja, središnji imenik i završni zapis. CRC-32 iz tablice. */
const ZIP_CRC = (() => {
  const t = new Uint32Array(256);
  for(let n = 0; n < 256; n++){ let c = n; for(let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; }
  return t;
})();
function zipCrc(b){ let c = 0xFFFFFFFF; for(let i = 0; i < b.length; i++) c = ZIP_CRC[(c ^ b[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
function zipPolja(duljina, polja){
  const v = new DataView(new ArrayBuffer(duljina));
  polja.forEach(([o, x, s]) => s === 4 ? v.setUint32(o, x, true) : v.setUint16(o, x, true));
  return new Uint8Array(v.buffer);
}
function zipSpremi(datoteke){
  const enc = new TextEncoder(), dijelovi = [], imenik = [];
  let pomak = 0;
  for(const [ime, sadrzaj] of datoteke){
    const n = enc.encode(ime), d = enc.encode(sadrzaj), crc = zipCrc(d);
    // 0x0800: nazivi u UTF-8; 0x21 = 1. 1. 1980. (datum nije bitan)
    dijelovi.push(zipPolja(30, [[0, 0x04034b50, 4], [4, 20, 2], [6, 0x0800, 2], [8, 0, 2], [10, 0, 2], [12, 0x21, 2],
      [14, crc, 4], [18, d.length, 4], [22, d.length, 4], [26, n.length, 2], [28, 0, 2]]), n, d);
    imenik.push(zipPolja(46, [[0, 0x02014b50, 4], [4, 20, 2], [6, 20, 2], [8, 0x0800, 2], [10, 0, 2], [12, 0, 2], [14, 0x21, 2],
      [16, crc, 4], [20, d.length, 4], [24, d.length, 4], [28, n.length, 2], [30, 0, 2], [32, 0, 2], [34, 0, 2], [36, 0, 2],
      [38, 0, 4], [42, pomak, 4]]), n);
    pomak += 30 + n.length + d.length;
  }
  const velImenika = imenik.reduce((a, b) => a + b.length, 0);
  const sve = [...dijelovi, ...imenik, zipPolja(22, [[0, 0x06054b50, 4], [4, 0, 2], [6, 0, 2], [8, datoteke.length, 2],
    [10, datoteke.length, 2], [12, velImenika, 4], [16, pomak, 4], [20, 0, 2]])];
  const out = new Uint8Array(sve.reduce((a, b) => a + b.length, 0));
  let p = 0; for(const b of sve){ out.set(b, p); p += b.length; }
  return out;
}
/* Cijela radna knjiga s jednim listom, kao bajtovi (zasebno, da se može provjeriti u testu). */
function xlsxBajtovi(naziv, stupci, redovi){
  const list = xmlEsc(String(naziv).replace(/[\\/?*[\]:]/g, " ").slice(0, 31) || "List");
  const R = "http://schemas.openxmlformats.org/officeDocument/2006/relationships", P = "http://schemas.openxmlformats.org/package/2006/relationships";
  const filtar = `'${list.replace(/'/g, "''")}'!$A$1:$${xlsxStupac(Math.max(0, stupci.length - 1))}$${redovi.length + 1}`;
  return zipSpremi([
    ["[Content_Types].xml", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
<Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>`],
    ["_rels/.rels", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="${P}"><Relationship Id="rId1" Type="${R}/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ["xl/workbook.xml", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="${R}"><sheets><sheet name="${list}" sheetId="1" r:id="rId1"/></sheets>
<definedNames><definedName name="_xlnm._FilterDatabase" localSheetId="0" hidden="1">${filtar}</definedName></definedNames></workbook>`],
    ["xl/_rels/workbook.xml.rels", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="${P}"><Relationship Id="rId1" Type="${R}/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${R}/styles" Target="styles.xml"/></Relationships>`],
    ["xl/styles.xml", XLSX_STILOVI],
    ["xl/worksheets/sheet1.xml", xlsxList(stupci, redovi)]]);
}
function preuzmiTablicu(ime, naziv, stupci, redovi){
  const a = document.createElement("a"), u = URL.createObjectURL(new Blob([xlsxBajtovi(naziv, stupci, redovi)], {type: XLSX_TIP}));
  a.href = u; a.download = ime.replace(/\.(csv|xlsx)$/i, "") + ".xlsx"; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(u), 2000);
}
