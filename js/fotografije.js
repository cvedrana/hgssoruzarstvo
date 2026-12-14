"use strict";
/* Fotografije uz zadužnicu (Storage). */

/* ---------- fotografije uz zadužnicu ---------- */
// Kad oružar nije na stanici, član slika što uzima ili vraća. Slika se smanji na mobitelu
// (najviše 1280 px) i ide u privatnu mapu člana u Storageu; vide je on i oružari.
let SLIKE_Z = {}, KOS_SL = [], POV_SL = [], POV_F = {}, POV_K = "", DOD_SL = [], DOD_Z = "";
const SLIKE_URL = {};
async function smanjiSliku(f, max, q){
  max = max || 1280; q = q || 0.72;
  const u = URL.createObjectURL(f);
  try{
    const im = await new Promise((ok, ne) => { const x = new Image(); x.onload = () => ok(x); x.onerror = () => ne(new Error("Fotografiju nije moguće pročitati.")); x.src = u; });
    const k = Math.min(1, max / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(im.naturalWidth * k)); c.height = Math.max(1, Math.round(im.naturalHeight * k));
    c.getContext("2d").drawImage(im, 0, 0, c.width, c.height);
    return await new Promise((ok, ne) => c.toBlob(b => b ? ok(b) : ne(new Error("Fotografiju nije moguće spremiti.")), "image/jpeg", q));
  }finally{ URL.revokeObjectURL(u); }
}
async function uzmiSliku(inp, cilj){
  const f = inp.files && inp.files[0]; inp.value = "";
  if(!f) return;
  if(cilj.length >= 3){ toast("Najviše tri fotografije.", "warn"); return; }
  try{ const b = await smanjiSliku(f); cilj.push({blob: b, url: URL.createObjectURL(b)}); }
  catch(e){ toast(e.message, "bad"); }
}
// Spremljena fotografija izlazi iz popisa (korak 73): kad prijenos napola uspije, u popisu ostaju samo nespremljene,
// pa ponovni pokušaj ne šalje iste fotografije dvaput. e.spremljeno kaže koliko ih je ipak spremljeno.
// Izlazi baš ta fotografija (ne prva u popisu): član je za vrijeme slanja možda maknuo neku drugu.
async function posaljiSlike(z, vrsta, slike){
  let spremljeno = 0;
  try{
    while(slike.length){
      const s = slike[0];
      await posaljiSliku(z, vrsta, s, spremljeno);
      const i = slike.indexOf(s); if(i >= 0) slike.splice(i, 1);
      spremljeno++;
    }
  }catch(e){
    e.spremljeno = spremljeno;
    if(spremljeno && !e.mreza) e.message = "Dio fotografija je spremljen, a ostale nisu. Pošalji ih ponovno.";
    throw e;
  }
}
async function posaljiSliku(z, vrsta, slika, n){
  const put = JA.id + "/" + z + "/" + vrsta.toLowerCase() + "-" + Date.now() + "-" + n + ".jpg";
  // fotografija na slabom signalu smije putovati dulje, ali ne beskonačno (inače gumb ostaje zaključan)
  const {r} = await dohvatiNaVrijeme(BAZA + "/storage/v1/object/zaduznice/" + put, {method: "POST",
    headers: {"apikey": KLJUC, "Authorization": "Bearer " + await token(), "Content-Type": "image/jpeg"}, body: slika.blob}, true, CEKANJE.slanje);
  if(!r.ok) throw new Error("Fotografija nije spremljena. Pokušaj ponovno.");
  try{ await rest("zaduznice_slike", {method: "POST", headers: {"Prefer": "return=minimal"}, body: {zaduznica: z, vrsta, put}}); }
  catch(e){   // zapis nije upisan: datoteka se briše, da ne ostane bez zapisa (bez veze zapis je možda ipak upisan)
    if(!e.mreza) dohvatiNaVrijeme(BAZA + "/storage/v1/object/zaduznice/" + put, {method: "DELETE",
      headers: {"apikey": KLJUC, "Authorization": "Bearer " + await token()}}, true).catch(() => {});
    throw e;
  }
}
const slikeIzbor = (a, dodaj, makni) => `<div class="slizb">${a.map((x, n) => `<span class="slizb-i"><img src="${x.url}" alt="Fotografija ${n + 1}">
    <button type="button" onclick="${makni}(${n})" aria-label="Makni fotografiju">&times;</button></span>`).join("")}
  ${a.length < 3 ? `<button type="button" class="btn alt sm" onclick="stanicaSnima();this.nextElementSibling.click()">${a.length ? "Još jedna" : "Dodaj fotografiju"}</button>
    <input type="file" accept="image/*" onchange="${dodaj}(this)" hidden>` : ""}</div>`;
function slikeZad(z, clanId){
  const a = (z && SLIKE_Z[z]) || [], c = clanPo(clanId);
  if(!a.length) return "";
  return `<div class="zsl">${a.map(x => `<button class="zsl-i" onclick="pogledajSliku(${js(x.put)})" aria-label="${x.vrsta === "VRACENO" ? "Fotografija vraćene opreme" : "Fotografija preuzete opreme"}, ${danMj(x.dodano)}"><img data-put="${esc(x.put)}" alt=""><span>${rod(c, x.vrsta === "VRACENO" ? "vratio" : "uzeo")} ${danMj(x.dodano)}</span></button>`).join("")}</div>`;
}
/* Fotografije sa svih zadužnica u popisu, npr. sve što je trenutno kod jednog člana. */
const slikeClana = (a, clanId) => [...new Set(a.map(l => l.z).filter(Boolean))].map(z => slikeZad(z, clanId)).join("");
// Slike iz spremišta (zadužnice, a od koraka 60 i proizvodi): <img data-put="…" data-kanta="…"> dobiva potpisanu poveznicu.
async function popuniSlikeZad(){
  const im = [...document.querySelectorAll("img[data-put]:not([src])")];
  if(!im.length) return;
  const sad = Date.now(), kanta = i => i.dataset.kanta || "zaduznice", kljuc = i => kanta(i) + ":" + i.dataset.put;
  for(const k of [...new Set(im.map(kanta))]){
    const treba = [...new Set(im.filter(i => kanta(i) === k).map(i => i.dataset.put))].filter(p => !(SLIKE_URL[k + ":" + p] && SLIKE_URL[k + ":" + p].do > sad));
    if(!treba.length) continue;
    try{
      const {r, tekst} = await dohvatiNaVrijeme(BAZA + "/storage/v1/object/sign/" + k, {method: "POST",
        headers: {"apikey": KLJUC, "Authorization": "Bearer " + await token(), "Content-Type": "application/json"},
        body: JSON.stringify({expiresIn: 3600, paths: treba})}, false);
      // slika koje nema (npr. nakon obnove iz kopije, koja nema datoteke) pamti se 5 minuta, da se ne traži pri svakom crtanju
      ((r.ok && procitajJson(r, tekst, false)) || []).forEach(x => { SLIKE_URL[k + ":" + x.path] = x.signedURL
        ? {url: BAZA + "/storage/v1" + x.signedURL, do: sad + 3500e3} : {url: "", do: sad + 300e3}; });
    }catch(e){ continue; }
  }
  im.forEach(i => { const u = SLIKE_URL[kljuc(i)]; if(u && u.url) i.src = u.url; });
}

/* ---------- fotografija proizvoda (korak 60) ---------- */
// Jedna fotografija za sve komade istog naziva, proizvođača i modela. Stiže uz ostale podatke (stanje(), slp).
let SLP = new Map();
const kljucProizvoda = i => [i.naziv, i.proiz, i.model].map(x => String(x || "").trim().toLowerCase()).join("|");
const slikaProizvoda = i => (i && SLP.get(kljucProizvoda(i))) || null;
async function postaviSlikuProizvoda(id, inp){
  const f = inp.files && inp.files[0]; inp.value = "";
  const i = byId(id); if(!f || !i) return;
  return radnja(async () => {
    const b = await smanjiSliku(f, 1000, 0.8), put = noviUuid() + ".jpg";
    let r;
    try{
      ({r} = await dohvatiNaVrijeme(BAZA + "/storage/v1/object/proizvodi/" + put, {method: "POST",
        headers: {"apikey": KLJUC, "Authorization": "Bearer " + await token(), "Content-Type": "image/jpeg"}, body: b}, true, CEKANJE.slanje));
    }catch(e){ r = null; }
    if(!r || !r.ok) throw new Error("Fotografija nije spremljena. Pokušaj ponovno.");
    let stara;
    try{ stara = await rpc("postavi_sliku_proizvoda", {p_naziv: i.naziv, p_proiz: i.proiz || "", p_model: i.model || "", p_put: put}); }
    catch(e){ if(!e.mreza) obrisiSlikuProizvoda(put); throw e; }   // bez veze je možda ipak upisana, pa ostaje
    if(stara) obrisiSlikuProizvoda(stara);
    SLP.set(kljucProizvoda(i), put);
  }, "Fotografija proizvoda je spremljena. Vidi se na svim komadima istog proizvoda.", true).then(ok => { if(ok) openItem(id); });
}
function makniSlikuProizvoda(id){
  const i = byId(id); if(!i) return;
  return radnja(async () => {
    const stara = await rpc("postavi_sliku_proizvoda", {p_naziv: i.naziv, p_proiz: i.proiz || "", p_model: i.model || "", p_put: null});
    if(stara) obrisiSlikuProizvoda(stara);
    SLP.delete(kljucProizvoda(i));
  }, "Fotografija proizvoda je maknuta.", true).then(ok => { if(ok) openItem(id); });
}
async function obrisiSlikuProizvoda(put){
  try{ await dohvatiNaVrijeme(BAZA + "/storage/v1/object/proizvodi/" + put, {method: "DELETE", headers: {"apikey": KLJUC, "Authorization": "Bearer " + await token()}}, true); }catch(e){}
}
function pogledajSlikuProizvoda(id){
  const i = byId(id), sl = slikaProizvoda(i); if(!sl) return;
  list(`${glava(id, i.naziv)}<div class="sheet-b"><img class="zsl-v" data-kanta="proizvodi" data-put="${esc(sl)}" alt="Fotografija proizvoda ${esc(i.naziv)}">
    <div class="acts"><button class="btn alt" onclick="openItem(${js(id)})">Natrag</button></div></div>`);
}
function pogledajSliku(put){
  list(`${glava("", "Fotografija uz zadužnicu")}<div class="sheet-b"><img class="zsl-v" data-put="${esc(put)}" alt="Fotografija uz zadužnicu"></div>`);
}
/* ---------- dokument uz pregled i servis (korak 58) ---------- */
// Jedan PDF (do 10 MB) ili fotografija (smanji se na 2000 px) u privatnom spremištu „dokumenti“, pod oznakom komada.
const dokumentPolje = idp => `<div class="f full"><label for="${idp}">Dokument <span class="opc">(nije obavezno)</span></label>
  <input type="file" id="${idp}" accept="application/pdf,image/*"><div class="hint">Zapisnik, servisni izvještaj ili certifikat: PDF ili fotografija.</div></div>`;
const noviUuid = () => crypto.randomUUID ? crypto.randomUUID()
  : ([1e7] + -1e3 + -4e3 + -8e3 + -1e11).replace(/[018]/g, c => (c ^ crypto.getRandomValues(new Uint8Array(1))[0] & 15 >> c / 4).toString(16));
/* Prilog već prenesen za ovaj obrazac (korak 65): ponovno slanje istog obrasca koristi istu datoteku, ne prenosi novu. */
const PRILOZI = new Map();
const prilogKljuc = (kanta, f) => [LIST_KLJUC, kanta, f.name, f.size, f.lastModified].join("|");
async function posaljiDokument(oprema, f){
  if(!f) return null;
  if(PRILOZI.has(prilogKljuc("dokumenti", f))) return PRILOZI.get(prilogKljuc("dokumenti", f));
  const pdf = f.type === "application/pdf" || /\.pdf$/i.test(f.name);
  if(pdf && f.size > 10485760) throw new Error("PDF je veći od 10 MB. Smanji ga ili ga fotografiraj.");
  const tijelo = pdf ? f : await smanjiSliku(f, 2000, 0.8), ime = noviUuid() + (pdf ? ".pdf" : ".jpg"), put = oprema + "/" + ime;
  let r;
  try{
    ({r} = await dohvatiNaVrijeme(BAZA + "/storage/v1/object/dokumenti/" + encodeURIComponent(oprema) + "/" + ime, {method: "POST",
      headers: {"apikey": KLJUC, "Authorization": "Bearer " + await token(), "Content-Type": pdf ? "application/pdf" : "image/jpeg"}, body: tijelo},
      true, CEKANJE.slanje));
  }catch(e){ r = null; }   // pregled ili servis još nije upisan, pa „možda je spremljeno“ ne vrijedi
  if(!r || !r.ok) throw new Error("Dokument nije spremljen. Pregled ili servis nije upisan. Pokušaj ponovno.");
  PRILOZI.set(prilogKljuc("dokumenti", f), put);
  return put;
}
/* Upis s dokumentom: prvo dokument, pa upis. Ako upis ne prođe (a nije pitanje veze, kad je možda ipak upisan),
   dokument se briše, da u spremištu ne ostaju datoteke bez zapisa. */
async function sDokumentom(oprema, f, upis){
  const put = await posaljiDokument(oprema, f);
  try{ return await upis(put); }
  catch(e){
    if(put && !e.mreza){ for(const [k, v] of PRILOZI) if(v === put) PRILOZI.delete(k); }
    if(put && !e.mreza) dohvatiNaVrijeme(BAZA + "/storage/v1/object/dokumenti/" + put.split("/").map(encodeURIComponent).join("/"), {method: "DELETE",
      headers: {"apikey": KLJUC, "Authorization": "Bearer " + await token()}}, true).catch(() => {});
    throw e;
  }
}
async function otvoriDokument(put){
  const w = window.open("", "_blank");   // prozor se otvara odmah, inače ga preglednik blokira
  try{
    const {r, tekst} = await dohvatiNaVrijeme(BAZA + "/storage/v1/object/sign/dokumenti/" + put.split("/").map(encodeURIComponent).join("/"), {method: "POST",
      headers: {"apikey": KLJUC, "Authorization": "Bearer " + await token(), "Content-Type": "application/json"},
      body: JSON.stringify({expiresIn: 600})}, false);
    const x = r.ok && procitajJson(r, tekst, false);
    if(!x || !x.signedURL) throw new Error("Dokument se ne može otvoriti.");
    const url = BAZA + "/storage/v1" + x.signedURL;
    if(w) w.location = url; else location.href = url;
  }catch(e){ if(w) w.close(); toast(e.message || "Dokument se ne može otvoriti.", "bad"); }
}

/* ---------- račun uz blagajnu (korak 61) ---------- */
// Fotografija računa uz trošak ili obračun predujma: smanji se na 1600 px i ide u privatno spremište „racuni“.
const racunPolje = idp => `<div class="f full"><label for="${idp}">Fotografija računa <span class="opc">(nije obavezna)</span></label>
  <input type="file" id="${idp}" accept="image/*"></div>`;
async function sRacunom(f, upis){
  if(!f) return upis(null);
  const pk = prilogKljuc("racuni", f);
  let put = PRILOZI.get(pk);
  const url = () => BAZA + "/storage/v1/object/racuni/" + put;
  if(!put){
    const b = await smanjiSliku(f, 1600, 0.8); put = noviUuid() + ".jpg";
    let r;
    try{ ({r} = await dohvatiNaVrijeme(url(), {method: "POST", headers: {"apikey": KLJUC, "Authorization": "Bearer " + await token(), "Content-Type": "image/jpeg"}, body: b}, true, CEKANJE.slanje)); }
    catch(e){ r = null; }
    if(!r || !r.ok) throw new Error("Fotografija računa nije spremljena. Upis u blagajnu nije napravljen. Pokušaj ponovno.");
    PRILOZI.set(pk, put);
  }
  try{ return await upis(put); }
  catch(e){   // upis nije prošao: račun bez upisa se briše (bez veze je upis možda ipak prošao, pa ostaje)
    if(!e.mreza){ PRILOZI.delete(pk); dohvatiNaVrijeme(url(), {method: "DELETE", headers: {"apikey": KLJUC, "Authorization": "Bearer " + await token()}}, true).catch(() => {}); }
    throw e;
  }
}
function pogledajRacun(put){
  list(`${glava("Blagajna", "Račun")}<div class="sheet-b"><img class="zsl-v" data-kanta="racuni" data-put="${esc(put)}" alt="Fotografija računa">
    <div class="acts"><button class="btn alt" onclick="closeSheet()">Zatvori</button></div></div>`);
}

async function kosSlika(inp){ kosPolja(); await uzmiSliku(inp, KOS_SL); otvoriZaduznicu(); }
function kosMakniSliku(n){ kosPolja(); KOS_SL.splice(n, 1); otvoriZaduznicu(); }

/* Član javlja povrat kad oružara nema. Oprema ostaje zadužena dok oružar ne zaprimi povrat. */
function javiPovratForm(k, nastavi){
  if(!nastavi){ POV_K = k; POV_F = {}; POV_SL = []; }
  const g = POV_K ? ZADREG[POV_K] : null;
  const a = (g ? g.a : aktivna().filter(moja)).filter(x => x.status === "AKTIVNO" && !x.javljen);
  if(!a.length){ toast("Nema opreme za koju treba javiti povrat.", "warn"); return; }
  list(`${glava("", "Javi povrat")}
    <div class="sheet-b">
      <div class="note">Označi što je vraćeno na mjesto. Oružar poslije pregleda opremu i potvrdi povrat.</div>
      <div class="lista" style="margin-bottom:14px">${a.map(x => { const it = byId(x.opr);
        return `<label class="cb"><input type="checkbox" class="jp_cb" value="${x.id}" ${(POV_F.ids ? POV_F.ids.includes(x.id) : !x.trajno) ? "checked" : ""}>
          <span>${esc(it ? it.naziv : x.opr)}<small><span class="mono">${esc(x.opr)}</span>${it ? " · mjesto: " + esc(gdjeTekst(it, 1)) : ""}</small></span></label>`; }).join("")}</div>
      <div class="frm">
        <div class="f full"><label for="jp_nap">Napomena <span class="opc">(nije obavezna)</span></label>
          <input type="text" id="jp_nap" maxlength="300" placeholder="npr. uže je mokro, suši se na zidu" value="${esc(POV_F.nap || "")}"></div>
        <div class="f full"><label>Fotografija <span class="opc">(nije obavezna)</span></label>${slikeIzbor(POV_SL, "povSlika", "povMakni")}
          <div class="hint">Slikaj opremu na mjestu. Oružar tako vidi što je vraćeno i prije nego što dođe.</div></div>
      </div>
      <div class="acts"><button class="btn" onclick="posaljiPovrat()">Javi povrat</button><button class="btn alt" onclick="closeSheet()">Odustani</button></div>
    </div>`);
}
/* Javi povrat za jedan komad, s njegove kartice ili nakon skeniranja (korak 48): označeni su samo ti komadi. */
function javiPovratKomad(ids){ POV_K = ""; POV_F = {ids: [].concat(ids)}; POV_SL = []; javiPovratForm("", 1); }
function povStanje(){ POV_F = {ids: [...document.querySelectorAll(".jp_cb")].filter(c => c.checked).map(c => Number(c.value)), nap: val("jp_nap")}; }
async function povSlika(inp){ povStanje(); await uzmiSliku(inp, POV_SL); javiPovratForm(POV_K, 1); }
function povMakni(n){ povStanje(); POV_SL.splice(n, 1); javiPovratForm(POV_K, 1); }
async function posaljiPovrat(){
  const ids = [...document.querySelectorAll(".jp_cb")].filter(c => c.checked).map(c => Number(c.value));
  if(!ids.length){ toast("Označi barem jedan komad.", "warn"); return; }
  const nap = val("jp_nap"), sl = POV_SL.slice(), z = (S.loans.find(l => l.id === ids[0]) || {}).z;
  let pr = "Povrat je javljen. Oružar će ga potvrditi.";
  const ok = await radnja(async () => {
    await rpc("javi_povrat", {p_ids: ids, p_napomena: nap});
    POV_SL = []; POV_F = {};
    if(sl.length && z){ try{ await posaljiSlike(z, "VRACENO", sl); }
      catch(e){ pr = e.spremljeno ? "Povrat je javljen, ali dio fotografija nije spremljen. Dodaj ih na kartici zadužnice." : "Povrat je javljen, ali fotografija nije spremljena."; } }
  });
  if(ok) toast(pr, pr.includes("nije") ? "warn" : "ok");
}
/* Fotografija naknadno, uz zadužnicu koja već postoji. */
function dodajSlikuForm(z, nastavi){
  if(!nastavi){ DOD_Z = z; DOD_SL = []; }
  list(`${glava("", "Fotografija uz zadužnicu")}<div class="sheet-b">
    <div class="frm"><div class="f full">${slikeIzbor(DOD_SL, "dodSlika", "dodMakni")}
      <div class="hint">Slikaj opremu koju uzimaš ili vraćaš.</div></div></div>
    <div class="acts"><button class="btn" onclick="spremiSlikeZad()" ${DOD_SL.length ? "" : "disabled"}>Spremi</button><button class="btn alt" onclick="closeSheet()">Odustani</button></div></div>`);
}
async function dodSlika(inp){ await uzmiSliku(inp, DOD_SL); dodajSlikuForm(DOD_Z, 1); }
function dodMakni(n){ DOD_SL.splice(n, 1); dodajSlikuForm(DOD_Z, 1); }
async function spremiSlikeZad(){
  const vr = S.loans.some(l => l.z === DOD_Z && l.javljen) ? "VRACENO" : "UZETO", n = DOD_SL.length;
  // spremljene izlaze iz DOD_SL (posaljiSlike), pa list nakon greške pokazuje samo one koje treba poslati ponovno
  if(await radnja(() => posaljiSlike(DOD_Z, vr, DOD_SL), "Fotografija je spremljena.")) DOD_SL = [];
  else if(DOD_SL.length < n && DOD_SL.length) dodajSlikuForm(DOD_Z, 1);
}
