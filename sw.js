/* Recipe Library PWA service worker: cache the app shell for offline use.
   Recipe data itself lives in IndexedDB, never in this cache. */
const CACHE = "recipe-library-shell-v2";
const SHELL = [
  ".",
  "index.html",
  "manifest.webmanifest",
  "icons/icon-180.png",
  "icons/icon-192.png",
  "icons/icon-512.png"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(SHELL)).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  // Only handle same-origin GETs (the app shell). Recipe cover images from
  // CDNs and everything else go straight to the network; imported embedded
  // images are data URLs and need no fetching at all.
  if (event.request.method !== "GET" || url.origin !== self.location.origin) return;
  // recipes.json must always come fresh from the network (the app stores it
  // in IndexedDB itself); never serve a stale cached copy.
  if (url.pathname.endsWith("/recipes.json")) return;
  event.respondWith(
    caches.match(event.request, { ignoreSearch: true }).then((cached) => {
      const network = fetch(event.request).then((res) => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((cache) => cache.put(event.request, copy));
        }
        return res;
      }).catch(() => cached);
      // Stale-while-revalidate: instant offline shell, updates in background.
      return cached || network;
    })
  );
});
