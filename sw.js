// Service worker Oružarstva: obavijesti na mobitel i sama aplikacija za rad bez signala.
// Podatke ne sprema: to radi aplikacija (zadnje učitano stanje, vidi js/stanje.js).
// VERZIJU pri objavi upisuje .github/workflows/objava.yml. Dok piše "dev", ništa se ne sprema,
// da lokalni razvoj uvijek dobiva svježe datoteke.
const VERZIJA = "dev";
const SPREMNIK = "oruzarstvo-" + VERZIJA;

// Popis datoteka čita se iz index.html i fonts.css, pa ga ne treba ručno održavati.
async function datotekeAplikacije(){
  // čitač kodova za iPhone (js/vanjsko/jsQR.js) učitava se tek kad zatreba, pa ga index.html ne navodi
  const popis = new Set(["./", "config.js", "manifest.webmanifest", "fonts/fonts.css", "js/vanjsko/jsQR.js"]);
  const html = await (await fetch("./", {cache: "no-store"})).text();
  for(const m of html.matchAll(/(?:src|href)="([^"#:]+)"/g)) popis.add(m[1]);
  const css = await (await fetch("fonts/fonts.css", {cache: "no-store"})).text();
  for(const m of css.matchAll(/url\(["']?([^"')]+)["']?\)/g)) popis.add("fonts/" + m[1]);
  return [...popis];
}
self.addEventListener("install", e => {
  if(VERZIJA === "dev"){ self.skipWaiting(); return; }
  e.waitUntil(caches.open(SPREMNIK).then(async c => c.addAll(await datotekeAplikacije())).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => e.waitUntil((async () => {
  for(const k of await caches.keys()) if(k.startsWith("oruzarstvo-") && k !== SPREMNIK) await caches.delete(k);
  await self.clients.claim();
})()));

// Stranica: s mreže, ali ne dulje od 3 s. Kad mreža zapne (jedna crtica signala na terenu), aplikacija se otvara iz
// spremnika ove verzije, kao i bez mreže; kad mreža radi, stiže svježa stranica, pa i nova verzija nakon objave.
const ROK_MREZE = 3000;
function mrezaIliSpremnik(r){
  return new Promise(gotovo => {
    let poslano = false;
    const posalji = x => { if(x && !poslano){ poslano = true; gotovo(x); } };
    // istekao rok: spremljena stranica, ako je ima (inače se dalje čeka mreža)
    const sat = setTimeout(() => caches.match("./").then(posalji), ROK_MREZE);
    // greška poslužitelja (npr. 503) nije svježa stranica: tada spremljena, ako je ima
    fetch(r).then(odg => { clearTimeout(sat); if(odg.status >= 500) caches.match("./").then(x => posalji(x || odg)); else posalji(odg); })
      .catch(() => { clearTimeout(sat); caches.match("./").then(x => posalji(x || Response.error())); });
  });
}

// Samo GET na vlastitu adresu; Supabase (podaci, prijava, fotografije) uvijek ide izravno na mrežu.
self.addEventListener("fetch", e => {
  const r = e.request, u = new URL(r.url);
  if(VERZIJA === "dev" || r.method !== "GET" || u.origin !== self.location.origin) return;
  if(r.mode === "navigate"){ e.respondWith(mrezaIliSpremnik(r)); return; }
  // Ostalo iz spremnika ove verzije, a što u njemu nema, s mreže. Datoteke bez oznake verzije (config.js, fonts.css,
  // manifest) mijenjaju se samo objavom, a objava donosi novi service worker s novim spremnikom; da idu prvo na mrežu,
  // stranica bi na slabom signalu opet čekala.
  e.respondWith(caches.match(r, {ignoreSearch: !u.searchParams.has("v")}).then(x => x || fetch(r)));
});

self.addEventListener("push", e => {
  let d = {};
  try{ d = e.data ? e.data.json() : {}; }catch(x){ d = {tekst: e.data ? e.data.text() : ""}; }
  e.waitUntil(self.registration.showNotification(d.naslov || "Oružarstvo", {
    body: d.tekst || "", lang: "hr", tag: d.oznaka || undefined, renotify: !!d.oznaka,
    icon: "ikone/ikona-192.png", badge: "ikone/znak-96.png", data: {t: d.url || ""}}));
});

// Dodir na obavijest otvara aplikaciju na pravoj kartici (Početna, Zadužnice, Roba, Nabava).
self.addEventListener("notificationclick", e => {
  e.notification.close();
  const t = (e.notification.data && e.notification.data.t) || "";
  e.waitUntil((async () => {
    const prozori = await self.clients.matchAll({type: "window", includeUncontrolled: true});
    for(const p of prozori){
      if(p.url.startsWith(self.registration.scope)){ await p.focus(); p.postMessage({t}); return; }
    }
    await self.clients.openWindow(new URL(t ? "./#t=" + encodeURIComponent(t) : "./", self.registration.scope).href);
  })());
});
