"use strict";
/* Skeniranje naljepnica. */

/* ---------- skeniranje ----------
   QR na naljepnici je poveznica na ovu stranicu, pa ga čita i obična kamera mobitela.
   Skeniranje unutar aplikacije koristi čitač ugrađen u preglednik (BarcodeDetector) gdje postoji, a drugdje (iPhone)
   biblioteku jsQR iz js/vanjsko (Apache-2.0), koja se učita tek kad zatreba (korak 54). */
const SK = {stream: null, raf: 0};
const imaCitac = () => !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
function ucitajJsQR(){
  if(window.jsQR) return Promise.resolve();
  return new Promise((ok, ne) => {
    const s = document.createElement("script"); s.src = "js/vanjsko/jsQR.js";
    s.onload = () => ok(); s.onerror = () => ne(new Error("Čitač kodova se nije učitao."));
    document.head.appendChild(s);
  });
}
/* Čitač: funkcija koja iz slike s kamere vraća tekst QR koda ili null. */
async function citacKodova(){
  if("BarcodeDetector" in window){
    try{ const d = new BarcodeDetector({formats: ["qr_code"]}); return async v => { const r = await d.detect(v); return r && r.length ? r[0].rawValue : null; }; }
    catch(e){ /* nema QR formata: jsQR */ }
  }
  await ucitajJsQR();
  const c = document.createElement("canvas"), x = c.getContext("2d", {willReadFrequently: true});
  return async v => {
    const w = v.videoWidth || v.width, h = v.videoHeight || v.height; if(!w || !h) return null;
    const m = Math.min(1, 640 / Math.max(w, h)); c.width = Math.round(w * m); c.height = Math.round(h * m);
    x.drawImage(v, 0, 0, c.width, c.height);
    const k = jsQR(x.getImageData(0, 0, c.width, c.height).data, c.width, c.height, {inversionAttempts: "dontInvert"});
    return k ? k.data : null;
  };
}
function ocistiKod(t){
  t = String(t || "").trim();
  const m = t.match(/#o=([A-Za-z0-9-]+)/) || t.match(/^HGSSZB:([A-Za-z0-9-]+)$/i);
  return (m ? m[1] : t).toUpperCase();
}
/* Vraća "o:OZNAKA" za komad ili "m:MJESTO" za policu, kuku ili regal. */
function procitajKod(t){
  t = String(t || "").trim();
  const m = t.match(/#m=([^&\s]+)/);
  if(m){ try{ return "m:" + decodeURIComponent(m[1]); }catch(e){ return "m:" + m[1]; } }
  const k = ocistiKod(t);
  return mjOd(k) ? "m:" + k : "o:" + k;
}
function postojiKod(c){
  if(c.startsWith("m:")) return !!mjOd(c.slice(2).split("~")[0].toUpperCase());
  const v = c.slice(2);
  return !!(byId(v) || S.cons.find(x => x.id === v) || S.rokovi.find(x => x.id === v));
}
/* Skeniranje: "otvori" otvara karticu komada ili police, a u nizu ("kos" zadužnica, "pregled" dan pregleda,
   "povrat" povrat jedne zadužnice) kamera ostaje otvorena: svaki komad se doda, isti kod se ne broji dvaput,
   a "Gotovo" vraća u obrazac. Okrugli gumb odmah pali kameru gdje preglednik ima čitač QR koda. */
const NIZ_NACIN = {otvori: "Otvori komad", kos: "Na zadužnicu", pregled: "Dan pregleda", povrat: "Povrat", vracam: "Vraćam", komplet: "Komplet"};
let NIZ = {nacin: "otvori", k: "", povrat: new Set(), zadnji: "", zadnjeU: 0, lista: []};
function scanPrompt(nacin, k){
  NIZ = {nacin: NIZ_NACIN[nacin] ? nacin : "otvori", k: k || "", povrat: new Set(), zadnji: "", zadnjeU: 0, lista: []};
  // član skenira i ono što vraća (korak 48): „Gotovo“ otvara Javi povrat s tim komadima
  const nacini = ["povrat", "komplet"].includes(NIZ.nacin) ? [] : ["otvori", "kos"].concat(jeOruzar() ? ["pregled"] : jeStanica() ? [] : ["vracam"]);
  list(`${glava("QR", NIZ.nacin === "povrat" ? "Povrat: skeniraj vraćeno" : NIZ.nacin === "komplet" ? "Komplet: skeniraj sadržaj" : "Skeniraj ili upiši oznaku")}
    <div class="sheet-b">
      ${nacini.length ? `<div class="seg sk-nacin" role="group" aria-label="Što skeniraš">${nacini.map(n =>
        `<button type="button" class="${NIZ.nacin === n ? "on" : ""}" aria-pressed="${NIZ.nacin === n}" onclick="nizNacin(this, '${n}')">${NIZ_NACIN[n]}</button>`).join("")}</div>` : ""}
      <div class="skkam" id="sk_kam" style="display:none"><video id="sk_v" playsinline muted></video>
        <div class="sk-okvir"></div><div class="sk-tx">Usmjeri kameru na naljepnicu</div></div>
      ${imaCitac() ? `<button class="btn wide" id="sk_gumb" onclick="pokreniKameru()">${IKONE.scan}Skeniraj kamerom</button><div class="ili">ili upiši ručno</div>`
      : `<div class="note">Naljepnicu možeš skenirati i običnom kamerom mobitela: QR otvara karticu opreme ili popis s police. Ovdje oznaku upiši ručno.</div>`}
      <div class="sk-niz" id="sk_niz" aria-live="polite"></div>
      <div class="frm"><div class="f full"><label for="sk_kod">Oznaka opreme${NIZ.nacin === "otvori" ? " ili mjesta" : ""}</label>
        <input type="text" id="sk_kod" placeholder="npr. ZB-UZE-001" autocomplete="off" autocapitalize="characters" spellcheck="false"></div></div>
      <div class="acts">
        <button class="btn bez-mreze${NIZ.nacin === "otvori" ? "" : " alt"}" id="sk_otvori" onclick="otvoriKod()">${NIZ.nacin === "otvori" ? "Otvori" : "Dodaj"}</button>
        <button class="btn bez-mreze" id="sk_gotovo" onclick="nizGotovo()" ${NIZ.nacin === "otvori" ? "hidden" : ""}>Gotovo</button>
        <button class="btn alt" onclick="closeSheet()">Odustani</button></div>
    </div>`);
  nizPrikaz();
  const e = el("sk_kod");
  if(e) e.onkeydown = ev => { if(ev.key === "Enter"){ ev.preventDefault(); otvoriKod(); } };
  // na mobitelu i tabletu okrugli gumb odmah pali kameru; na računalu (često bez kamere, ili s USB čitačem) čeka upis
  if(imaCitac() && matchMedia("(pointer: coarse)").matches) pokreniKameru(); else if(e) e.focus();
}
function nizNacin(b, n){
  NIZ.nacin = n; NIZ.lista = [];
  b.parentNode.querySelectorAll("button").forEach(x => { x.classList.toggle("on", x === b); x.setAttribute("aria-pressed", String(x === b)); });
  const o = el("sk_otvori"), g = el("sk_gotovo");
  if(o){ o.textContent = n === "otvori" ? "Otvori" : "Dodaj"; o.classList.toggle("alt", n !== "otvori"); }
  if(g) g.hidden = n === "otvori";
  nizPrikaz();
}
function otvoriKod(){
  const v = val("sk_kod"); if(!v) return;
  const c = procitajKod(v);
  if(!postojiKod(c)){ greskaPolja("sk_kod", "Oznaka " + c.slice(2) + " nije u inventaru."); return; }
  if(NIZ.nacin === "otvori"){ otvoriOdrediste(c); return; }
  nizKod(c); el("sk_kod").value = ""; el("sk_kod").focus();
}
/* Jedan skenirani komad u nizu. Vraća true ako je dodan. */
function nizKod(c){
  const javi = (t, v) => { NIZ.lista.unshift({t, v: v || "ok"}); NIZ.lista = NIZ.lista.slice(0, 6); nizPrikaz(); if(v === "warn") toast(t, "warn", 2200); };
  if(!c.startsWith("o:")){ javi("U nizu se skeniraju komadi, ne police.", "warn"); return false; }
  const i = byId(c.slice(2));
  if(!i){ javi("Oznaka " + c.slice(2) + " nije u inventaru.", "warn"); return false; }
  if(NIZ.nacin === "kos"){
    if(KOS.includes(i.id)){ javi(i.id + " je već na zadužnici.", "warn"); return false; }
    const z = zapreka(i); if(z){ javi(i.id + ": " + z.toLowerCase() + ".", "warn"); return false; }
    kosDodaj([i.id]); kosTraka(); javi(i.id + " " + i.naziv);
  }else if(NIZ.nacin === "pregled"){
    if(!zaSkupniPregled(i)){ javi(i.id + (i.psa ? " se pregledava na svojoj kartici (" + gdjeJe(i) + ")." : " nije sigurnosna oprema."), "warn"); return false; }
    if(PREG_SEL.has(i.id)){ javi(i.id + " je već označen.", "warn"); return false; }
    PREG_SEL.add(i.id); javi(i.id + " " + i.naziv);
  }else if(NIZ.nacin === "vracam"){
    // svoje zaduženje za taj komad, ili za komplet u kojem je
    const l = aktivna().find(x => moja(x) && (x.opr === i.id || (i.komplet && x.opr === i.komplet)));
    if(!l){ javi(i.id + " nije zadužen na tebe.", "warn"); return false; }
    if(l.javljen){ javi(i.id + ": povrat je već javljen.", "warn"); return false; }
    if(NIZ.povrat.has(l.id)){ javi(i.id + " je već označen.", "warn"); return false; }
    NIZ.povrat.add(l.id); javi(i.id + " " + i.naziv);
  }else if(NIZ.nacin === "komplet"){
    // provjera kompleta (korak 59): skenirani komad označava se na popisu sadržaja
    if(i.komplet !== NIZ.k){ javi(i.id + " nije u ovom kompletu.", "warn"); return false; }
    if(KPL.ok.has(i.id)){ javi(i.id + " je već označen.", "warn"); return false; }
    if(IZVAN_UPORABE.includes(i.status)){ javi(i.id + " je izvan uporabe (" + (STATUS_NAZIV[i.status] || i.status).toLowerCase() + "), pa se ne računa kao prisutan.", "warn"); return false; }
    KPL.ok.add(i.id); javi(i.id + " " + i.naziv);
  }else if(NIZ.nacin === "povrat"){
    const g = ZADREG[NIZ.k], l = g && g.a.find(x => x.status === "AKTIVNO" && x.opr === i.id);
    if(!l){ javi(i.id + " nije na ovoj zadužnici.", "warn"); return false; }
    if(NIZ.povrat.has(l.id)){ javi(i.id + " je već označen kao vraćen.", "warn"); return false; }
    NIZ.povrat.add(l.id); javi(i.id + " " + i.naziv);
  }
  if(navigator.vibrate) navigator.vibrate(40);
  // član koji skenira na tabletu je aktivan, ali samo kad je komad stvarno dodan: kamera uperena u istu naljepnicu
  // (isti kod se ponovno čita svake 2,5 s) ne drži člana prijavljenim
  if(naStanici()) NA_STANICI.zadnje = Date.now();
  return true;
}
/* Brojač i zadnjih nekoliko skeniranih ispod kamere. */
function nizPrikaz(){
  const e = el("sk_niz"); if(!e) return;
  if(NIZ.nacin === "otvori"){ e.innerHTML = ""; return; }
  const n = NIZ.nacin === "kos" ? KOS.length : NIZ.nacin === "pregled" ? PREG_SEL.size : NIZ.nacin === "komplet" ? KPL.ok.size : NIZ.povrat.size;   // povrat i vracam
  const od = NIZ.nacin === "povrat" && ZADREG[NIZ.k] ? " od " + ZADREG[NIZ.k].a.filter(x => x.status === "AKTIVNO").length
    : NIZ.nacin === "komplet" ? " od " + (DJECA[NIZ.k] || []).length : "";
  const rijec = {kos: "na zadužnici", pregled: "za pregled", povrat: "vraćeno", vracam: "za povrat", komplet: "označeno"}[NIZ.nacin];
  e.innerHTML = `<div class="sk-broj"><b>${komada(n)}${od}</b> ${rijec}</div>
    ${NIZ.lista.length ? `<ul>${NIZ.lista.map(x => `<li class="${x.v === "warn" ? "w" : ""}">${esc(x.t)}</li>`).join("")}</ul>` : `<p class="hint" style="margin:0">Skeniraj komad po komad, kamera ostaje otvorena.</p>`}`;
}
function nizGotovo(){
  const n = NIZ.nacin;
  if(n === "kos"){ if(KOS.length) otvoriZaduznicu(); else closeSheet(); return; }
  if(n === "pregled"){ closeSheet(); PREG_FILT = "sve"; go("pregledi"); if(PREG_SEL.size) skupniPregledForm(); return; }
  if(n === "povrat") povratZad(NIZ.k, NIZ.povrat);
  if(n === "komplet"){ provjeraKompletaForm(NIZ.k, true); return; }
  if(n === "vracam"){ if(NIZ.povrat.size) javiPovratKomad([...NIZ.povrat]); else closeSheet(); }
}
async function pokreniKameru(){
  const g = el("sk_gumb"), kam = el("sk_kam"), v = el("sk_v");
  if(!v) return;
  // kamera je u lokalnoj varijabli dok se pali: skener zatvoren i odmah ponovno otvoren pokreće drugu, a SK.stream
  // smije pripasti samo onoj koja još ima svoj prikaz
  let citaj, tok;
  try{
    citaj = await citacKodova();
    tok = await navigator.mediaDevices.getUserMedia({video: {facingMode: {ideal: "environment"}}, audio: false});
  }catch(e){
    toast(e && e.name === "NotAllowedError"
      ? "Pristup kameri nije dopušten. Dopusti kameru u pregledniku ili upiši oznaku ručno."
      : "Kamera nije dostupna na ovom uređaju. Upiši oznaku ručno.", "warn");
    const polje = el("sk_kod"); if(polje) polje.focus();
    return;
  }
  // list je zatvoren (Natrag, Esc) ili je kamera za isti prikaz već upaljena: ugasi ovu odmah, da ne snima i ne otvara komade
  if(el("sk_v") !== v || !el("ov").classList.contains("on") || SK.stream){ tok.getTracks().forEach(t => t.stop()); return; }
  SK.stream = tok;
  v.srcObject = tok;
  try{ await v.play(); }catch(e){}
  kam.style.display = "block"; if(g) g.style.display = "none";
  let zadnje = 0, pauzaDo = 0;
  const korak = async t => {
    if(SK.stream !== tok) return;
    if(t - zadnje > 180 && t > pauzaDo && v.readyState >= 2){
      zadnje = t;
      try{
        const tekst = await citaj(v);
        if(tekst){
          const c = procitajKod(tekst);
          if(!postojiKod(c)){ toast("Ovaj kod nije naljepnica iz oružarstva.", "warn", 2500); pauzaDo = t + 2500; }
          else if(NIZ.nacin === "otvori"){ if(navigator.vibrate) navigator.vibrate(40); otvoriOdrediste(c); return; }
          else if(c !== NIZ.zadnji || t - NIZ.zadnjeU > 2500){ NIZ.zadnji = c; NIZ.zadnjeU = t; nizKod(c); pauzaDo = t + 700; }   // isti kod ne broji se dvaput
        }
      }catch(e){}
    }
    if(SK.stream === tok) SK.raf = requestAnimationFrame(korak);
  };
  SK.raf = requestAnimationFrame(korak);
}
function ugasiKameru(){
  if(SK.raf) cancelAnimationFrame(SK.raf); SK.raf = 0;
  if(SK.stream){ try{ SK.stream.getTracks().forEach(t => t.stop()); }catch(e){} SK.stream = null; }
}
