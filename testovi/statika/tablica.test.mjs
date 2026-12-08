// Izvoz u Excel (js/tablica.js): ispravan ZIP s radnom knjigom, datumi i iznosi kao brojevi, naslovi podebljani,
// a tekst iz podataka ne može pokvariti XML.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { crc32 } from 'node:zlib';
import vm from 'node:vm';

const kontekst = vm.createContext({ TextEncoder });
vm.runInContext(readFileSync(new URL('../../js/tablica.js', import.meta.url), 'utf8') + '\nglobalThis.xlsxBajtovi = xlsxBajtovi;', kontekst);

// ZIP bez sažimanja: čita središnji imenik i provjerava svaku datoteku (CRC i lokalno zaglavlje)
function raspakiraj(b) {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength), dek = new TextDecoder();
  const kraj = b.length - 22;
  assert.equal(v.getUint32(kraj, true), 0x06054b50, 'završni zapis ZIP-a');
  const n = v.getUint16(kraj + 10, true); let p = v.getUint32(kraj + 16, true);
  const datoteke = {};
  for (let k = 0; k < n; k++) {
    assert.equal(v.getUint32(p, true), 0x02014b50, 'zapis središnjeg imenika');
    const crc = v.getUint32(p + 16, true), vel = v.getUint32(p + 20, true), dIme = v.getUint16(p + 28, true), lok = v.getUint32(p + 42, true);
    const ime = dek.decode(b.subarray(p + 46, p + 46 + dIme));
    assert.equal(v.getUint32(lok, true), 0x04034b50, 'lokalno zaglavlje ' + ime);
    const pocetak = lok + 30 + v.getUint16(lok + 26, true) + v.getUint16(lok + 28, true), sadrzaj = b.subarray(pocetak, pocetak + vel);
    assert.equal(crc32(sadrzaj) >>> 0, crc, 'CRC ' + ime);
    datoteke[ime] = dek.decode(sadrzaj);
    p += 46 + dIme + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
  }
  return datoteke;
}

test('izvoz je radna knjiga koju Excel otvara: datumi i iznosi su brojevi, naslovi podebljani', () => {
  const b = kontekst.xlsxBajtovi('Inventar', [{ n: 'Oznaka', t: 't' }, { n: 'Datum nabave', t: 'd' }, { n: 'Nabavna cijena', t: 'e' }, { n: 'Vijek', t: 'n' }],
    [['ZB-UZE-001', '2024-01-01', 180.5, 10], ['ZB-RAS-001', '', 0, '']]);
  const d = raspakiraj(b);
  assert.deepEqual(Object.keys(d).sort(), ['[Content_Types].xml', '_rels/.rels', 'xl/_rels/workbook.xml.rels', 'xl/styles.xml', 'xl/workbook.xml', 'xl/worksheets/sheet1.xml']);
  const list = d['xl/worksheets/sheet1.xml'];
  assert.match(list, /<c r="A1" t="inlineStr" s="1"><is><t>Oznaka<\/t>/, 'naslov je podebljan');
  assert.match(list, /<c r="B2" s="2"><v>45292<\/v><\/c>/, '1. 1. 2024. je Excelov dan 45292, s oblikom datuma');
  assert.match(list, /<c r="C2" s="4"><v>180.5<\/v><\/c>/, 'iznos je broj s oblikom u eurima');
  assert.match(list, /<c r="D2" s="0"><v>10<\/v><\/c>/, 'broj je broj');
  assert.doesNotMatch(list, /r="B3"/, 'prazan datum ostaje prazna ćelija');
  assert.match(list, /<pane ySplit="1"/, 'prvi red je zamrznut');
  assert.match(list, /<autoFilter ref="A1:D3"\/>/, 'filtar na naslovima');
  assert.match(d['xl/workbook.xml'], /<sheet name="Inventar"/);
  assert.match(d['xl/styles.xml'], /numFmtId="164" formatCode="dd\\\.mm\\\.yyyy\\\."/);
});

test('tekst iz podataka ostaje tekst: znakovi <, & i navodnici te hrvatska slova', () => {
  const d = raspakiraj(kontekst.xlsxBajtovi('Dnevnik', [{ n: 'Napomena', t: 't' }], [['<b>Uže & "kaciga"</b> čćđšž']]));
  assert.match(d['xl/worksheets/sheet1.xml'], /<t xml:space="preserve">&lt;b&gt;Uže &amp; &quot;kaciga&quot;&lt;\/b&gt; čćđšž<\/t>/);
});
