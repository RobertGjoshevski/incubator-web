const CACHE = "egg-cubator-11";
const SHELL = [
  "./",
  "./index.html",
  "./styles.css",
  "./i18n.js",
  "./app.js",
  "./config.js",
  "./manifest.webmanifest",
  "./icons/custom.svg",
  "./icons/app-192.png",
  "./icons/app-512.png",
  "./icons/chicken.png",
  "./icons/duck.png",
  "./icons/goose.png",
  "./icons/quail.png",
  "./icons/turkey.png",
  "./icons/muscovy.png",
  "./icons/guinea.png",
  "./icons/pheasant.png",
  "./icons/peafowl.png"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) =>
      Promise.all(SHELL.map((url) => cache.add(url).catch(() => null)))
    )
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key)))
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin || event.request.method !== "GET") return;
  event.respondWith(
    fetch(event.request)
      .then((response) => {
        const copy = response.clone();
        caches.open(CACHE).then((cache) => cache.put(event.request, copy));
        return response;
      })
      .catch(() => caches.match(event.request).then((cached) => cached || caches.match("./index.html")))
  );
});
