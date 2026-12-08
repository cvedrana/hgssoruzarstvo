"use strict";
/* Skeniranje naljepnica. */

/* ---------- skeniranje ----------
   QR na naljepnici je poveznica na ovu stranicu, pa ga čita i obična kamera mobitela.
   Skeniranje unutar aplikacije koristi čitač ugrađen u preglednik (BarcodeDetector) gdje postoji. */
const SK = {stream: null, raf: 0};
const imaCitac = () => ("BarcodeDetector" in window) && !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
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
function scanPrompt(){
  list(`${glava("QR", "Skeniraj ili upiši oznaku")}
    <div class="sheet-b">
      <div class="skkam" id="sk_kam" style="display:none"><video id="sk_v" playsinline muted></video>
        <div class="sk-okvir"></div><div class="sk-tx">Usmjeri kameru na naljepnicu</div></div>
      ${imaCitac() ? `<button class="btn wide" id="sk_gumb" onclick="pokreniKameru()">${IKONE.scan}Skeniraj kamerom</button><div class="ili">ili upiši ručno</div>`
      : `<div class="note">Naljepnicu možeš skenirati i običnom kamerom mobitela: QR otvara karticu opreme ili popis s police. Ovdje oznaku upiši ručno.</div>`}
      <div class="frm"><div class="f full"><label for="sk_kod">Oznaka opreme ili mjesta</label>
        <input type="text" id="sk_kod" placeholder="npr. ZB-UZE-001" autocomplete="off" autocapitalize="characters" spellcheck="false"></div></div>
      <div class="acts">
        <button class="btn" onclick="otvoriKod()">Otvori</button>
        <button class="btn alt" onclick="closeSheet()">Odustani</button></div>
    </div>`);
  const e = el("sk_kod");
  if(e){ if(!imaCitac()) e.focus(); e.onkeydown = ev => { if(ev.key === "Enter"){ ev.preventDefault(); otvoriKod(); } }; }
}
function otvoriKod(){
  const v = val("sk_kod"); if(!v) return;
  const c = procitajKod(v);
  if(!postojiKod(c)){ toast("Oznaka " + c.slice(2) + " nije u inventaru.", "bad"); return; }
  otvoriOdrediste(c);
}
async function pokreniKameru(){
  const g = el("sk_gumb"), kam = el("sk_kam"), v = el("sk_v");
  if(!v) return;
  let det;
  try{
    det = new BarcodeDetector({formats: ["qr_code"]});
    SK.stream = await navigator.mediaDevices.getUserMedia({video: {facingMode: {ideal: "environment"}}, audio: false});
  }catch(e){
    SK.stream = null;
    toast(e && e.name === "NotAllowedError"
      ? "Pristup kameri nije dopušten. Dopusti kameru u pregledniku ili upiši oznaku ručno."
      : "Kamera nije dostupna na ovom uređaju. Upiši oznaku ručno.", "warn");
    return;
  }
  v.srcObject = SK.stream;
  try{ await v.play(); }catch(e){}
  kam.style.display = "block"; if(g) g.style.display = "none";
  let zadnje = 0, pauzaDo = 0;
  const korak = async t => {
    if(!SK.stream) return;
    if(t - zadnje > 180 && t > pauzaDo && v.readyState >= 2){
      zadnje = t;
      try{
        const r = await det.detect(v);
        if(r && r.length){
          const c = procitajKod(r[0].rawValue);
          if(postojiKod(c)){ if(navigator.vibrate) navigator.vibrate(40); otvoriOdrediste(c); return; }
          toast("Ovaj kod nije naljepnica iz oružarstva.", "warn", 2500); pauzaDo = t + 2500;
        }
      }catch(e){}
    }
    if(SK.stream) SK.raf = requestAnimationFrame(korak);
  };
  SK.raf = requestAnimationFrame(korak);
}
function ugasiKameru(){
  if(SK.raf) cancelAnimationFrame(SK.raf); SK.raf = 0;
  if(SK.stream){ try{ SK.stream.getTracks().forEach(t => t.stop()); }catch(e){} SK.stream = null; }
}
