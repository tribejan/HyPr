/* HyPr Service Worker: speichert die App für die Offline-Nutzung.
   Nach Änderungen an der App die VERSION erhöhen, damit das iPhone die neue Version lädt. */
const VERSION = "hypr-v1";
const FILES = ["./", "index.html", "css/app.css", "js/plans.js", "js/charts.js", "js/app.js", "manifest.webmanifest",
  "icons/icon-180.png", "icons/icon-192.png", "icons/icon-512.png"];
self.addEventListener("install", e => { e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener("activate", e => { e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET") return;
  // Netzwerk zuerst (damit Updates ankommen), sonst Cache (offline im Gym)
  e.respondWith(fetch(e.request).then(r => { const copy = r.clone(); caches.open(VERSION).then(c => c.put(e.request, copy)); return r; }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
