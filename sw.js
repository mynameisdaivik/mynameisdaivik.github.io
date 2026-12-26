const prefix = "recipes-" + self.registration.scope + "-",
  version = prefix + "1";
const shell = [
  "./",
  "index.html",
  "styles.css",
  "model.js",
  "app.js",
  "manifest.webmanifest",
  ...["180", "192", "512", "maskable"].map((n) => "icons/" + n + ".png"),
].map((s) => new URL(s, self.registration.scope).href);
self.oninstall = (e) =>
  e.waitUntil(
    caches
      .open(version)
      .then((c) =>
        c.addAll(shell.map((url) => new Request(url, { cache: "reload" }))),
      ),
  );
self.onactivate = (e) =>
  e.waitUntil(
    Promise.all([
      clients.claim(),
      caches
        .keys()
        .then((keys) =>
          Promise.all(
            keys
              .filter((k) => k.startsWith(prefix) && k !== version)
              .map((k) => caches.delete(k)),
          ),
        ),
    ]),
  );
self.onfetch = (e) => {
  const url = new URL(e.request.url);
  url.search = "";
  if (e.request.method === "GET" && shell.includes(url.href))
    e.respondWith(
      caches
        .open(version)
        .then((c) => c.match(url.href))
        .then((r) => r || fetch(e.request)),
    );
};
