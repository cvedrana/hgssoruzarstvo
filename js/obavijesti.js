"use strict";
/* Obavijesti na mobitel (Web Push). */

/* ---------- obavijesti na mobitel (Web Push) ----------
   Rade na Androidu i na iPhoneu (iOS 16.4 i noviji) kad je aplikacija dodana na početni zaslon.
   Uređaj daje pretplatu, baza je pamti, a obavijesti šalje Edge Function "obavijesti". */
const OBAV = {podrzano: false, ios: false, samostalno: false, dozvola: "default", pretplata: null, provjereno: false};
const VAPID = (window.ORUZARNA && window.ORUZARNA.VAPID_JAVNI) || "";
const OBAV_K = "oruzarna_obavijesti_ne_v1";
function obavStanje(){
  const u = navigator.userAgent;
  OBAV.ios = /iPhone|iPad|iPod/.test(u) || (/Macintosh/.test(u) && navigator.maxTouchPoints > 1);
  OBAV.samostalno = !!(window.matchMedia && matchMedia("(display-mode: standalone)").matches) || navigator.standalone === true;
  OBAV.podrzano = !!VAPID && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
  OBAV.dozvola = "Notification" in window ? Notification.permission : "default";
}
const b64uBajtovi = x => { x = x.replace(/-/g, "+").replace(/_/g, "/"); while(x.length % 4) x += "="; const r = atob(x); return Uint8Array.from(r, c => c.charCodeAt(0)); };
function opisUredaja(){
  const u = navigator.userAgent;
  const os = /iPhone/.test(u) ? "iPhone" : (/iPad/.test(u) || (/Macintosh/.test(u) && navigator.maxTouchPoints > 1)) ? "iPad" : /Android/.test(u) ? "Android" : /Windows/.test(u) ? "Windows" : /Mac/.test(u) ? "Mac" : "uređaj";
  const pr = /Edg\//.test(u) ? "Edge" : /Firefox\//.test(u) ? "Firefox" : /Chrome\//.test(u) ? "Chrome" : /Safari\//.test(u) ? "Safari" : "";
  return os + (pr ? ", " + pr : "");
}
async function obavSpremi(sub){
  const j = sub.toJSON();
  await rpc("spremi_pretplatu", {p_endpoint: j.endpoint, p_p256dh: j.keys.p256dh, p_auth: j.keys.auth, p_uredaj: opisUredaja()});
}
async function obavPokreni(){
  obavStanje();
  if(!("serviceWorker" in navigator)) return;
  try{
    const reg = await navigator.serviceWorker.register("sw.js");
    navigator.serviceWorker.addEventListener("message", e => {
      if(e.data && "t" in e.data) osvjezi().then(() => { if(e.data.t) otvoriOdrediste("t:" + e.data.t); }).catch(() => {});
    });
    if(OBAV.podrzano) OBAV.pretplata = await reg.pushManager.getSubscription();
    // uređaj već ima pretplatu: osvježi je u bazi (na uređaju se mogao prijaviti drugi član)
    // (ne na tabletu u stanici: obavijesti člana koji tamo radi ne idu na tablet)
    if(OBAV.pretplata && JA && !jeStanica() && !naStanici()) obavSpremi(OBAV.pretplata).catch(() => {});
  }catch(e){}
  OBAV.provjereno = true;
  if(JA && TAB === "ploca") render();
}
async function ukljuciObavijesti(){
  obavStanje();
  if(!OBAV.podrzano){ obavUpute(); return; }
  try{
    const d = await Notification.requestPermission();   // odmah na dodir, iPhone to traži
    OBAV.dozvola = d;
    if(d !== "granted"){ toast(d === "denied" ? "Obavijesti su zabranjene u postavkama. Uključi ih tamo pa pokušaj ponovno." : "Obavijesti nisu uključene.", "warn"); return; }
    const reg = await navigator.serviceWorker.ready;
    const sub = (await reg.pushManager.getSubscription()) || await reg.pushManager.subscribe({userVisibleOnly: true, applicationServerKey: b64uBajtovi(VAPID)});
    await obavSpremi(sub);
    OBAV.pretplata = sub;
    closeSheet(); render();
    toast("Obavijesti su uključene na ovom uređaju.", "ok");
  }catch(e){ greska(e); }
}
async function iskljuciObavijesti(){
  try{
    const sub = OBAV.pretplata;
    if(sub){ await rpc("makni_pretplatu", {p_endpoint: sub.endpoint}).catch(() => {}); await sub.unsubscribe(); }
    OBAV.pretplata = null; closeSheet(); render();
    toast("Obavijesti su isključene na ovom uređaju.", "ok");
  }catch(e){ greska(e); }
}
async function probnaObavijest(){
  try{
    const ok = await rpc("probna_obavijest");
    toast(ok ? "Probna obavijest je poslana. Stiže za nekoliko sekundi." : "Ovaj račun još nema uređaj s uključenim obavijestima.", ok ? "ok" : "warn");
  }catch(e){ greska(e); }
}
async function podsjeti(clan){
  try{
    const ok = await rpc("podsjeti", {p_clan: clan});
    toast(ok ? "Podsjetnik je poslan na mobitel." : "Član još nema uključene obavijesti, pa podsjetnik nije poslan.", ok ? "ok" : "warn");
  }catch(e){ greska(e); }
}
function obavUpute(){
  obavStanje();
  const t = OBAV.ios && !OBAV.samostalno
    ? `<p>Na iPhoneu obavijesti rade kad je aplikacija na početnom zaslonu.</p>
       <ol class="upute"><li>U Safariju dodirni <b>Dijeli</b> (kvadrat sa strelicom prema gore).</li>
         <li>Odaberi <b>Dodaj na početni zaslon</b>.</li>
         <li>Otvori Oružarstvo s početnog zaslona i ondje uključi obavijesti.</li></ol>`
    : !VAPID ? `<p>Obavijesti još nisu postavljene na poslužitelju.</p>`
    : `<p>Ovaj preglednik ne podržava obavijesti. Na Androidu otvori aplikaciju u Chromeu. Na iPhoneu je otvori u Safariju i dodaj na početni zaslon.</p>`;
  list(`${glava("", "Obavijesti na mobitel")}<div class="sheet-b">${t}<div class="acts"><button class="btn alt" onclick="closeSheet()">U redu</button></div></div>`);
}
const obavMoze = () => OBAV.podrzano && !(OBAV.ios && !OBAV.samostalno);
const obavSto = () => jeOruzar()
  ? "Stižu kad netko pošalje zadužnicu, javi povrat ili zatraži robu" + (jeProcelnik() ? ", i kad stigne zahtjev za nabavu" : "") + "."
  : "Stižu kad je zadužnica odobrena, dan prije roka povrata i kad oprema kasni.";
function obavijestiForm(){
  obavStanje();
  const ima = !!OBAV.pretplata;
  list(`${glava("", "Obavijesti na mobitel")}<div class="sheet-b">
    <p>${ima ? "Ovaj uređaj dobiva obavijesti." : "Ovaj uređaj još ne dobiva obavijesti."}</p>
    <p class="sub">${obavSto()}</p>
    ${obavMoze() && OBAV.dozvola === "denied" ? `<div class="note d">Obavijesti su zabranjene u postavkama preglednika. Uključi ih tamo, pa se vrati ovamo.</div>` : ""}
    <div class="acts">${ima ? `<button class="btn" onclick="probnaObavijest()">Pošalji probnu obavijest</button><button class="btn alt" onclick="iskljuciObavijesti()">Isključi na ovom uređaju</button>`
      : obavMoze() ? `<button class="btn" onclick="ukljuciObavijesti()">Uključi obavijesti</button>` : `<button class="btn bez-mreze" onclick="obavUpute()">Kako uključiti</button>`}
      <button class="btn alt" onclick="closeSheet()">Zatvori</button></div></div>`);
}
function obavNeSad(){ try{ localStorage.setItem(OBAV_K, String(Date.now())); }catch(e){} render(); }
// Kartica na Početnoj dok uređaj nema obavijesti. "Ne sad" je skriva na 30 dana.
function karticaObavijesti(){
  if(jeStanica() || naStanici()) return "";   // tablet u stanici ne prima obavijesti
  if(!OBAV.provjereno || OBAV.pretplata || KAO_CLAN || !(OBAV.podrzano || OBAV.ios)) return "";
  let ne = 0; try{ ne = Number(localStorage.getItem(OBAV_K) || 0); }catch(e){}
  if(ne && Date.now() - ne < 30 * 864e5) return "";
  return `<div class="card obav"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.94 1.94 0 0 0 3.4 0"/></svg>
    <div><h2>Obavijesti na mobitel</h2><p>${obavSto()}${OBAV.ios && !OBAV.samostalno ? " Na iPhoneu prvo dodaj aplikaciju na početni zaslon." : ""}</p>
      <div class="zad-a"><button class="btn sm" onclick="${obavMoze() ? "ukljuciObavijesti()" : "obavUpute()"}">${obavMoze() ? "Uključi" : "Kako uključiti"}</button>
        <button class="btn sm alt" onclick="obavNeSad()">Ne sad</button></div></div></div>`;
}
