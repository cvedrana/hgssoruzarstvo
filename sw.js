// Service worker Oružarstva: samo obavijesti na mobitel. Ništa ne sprema za rad bez mreže.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", e => e.waitUntil(self.clients.claim()));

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
