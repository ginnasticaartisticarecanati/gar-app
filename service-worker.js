
const CACHE = "gar-app-v4";

const FILES = [
  "./",
  "./index.html",
  "./styles.css",
  "./app.js",
  "./gestione.js",
  "./manifest.webmanifest",
  "./gar-logo.png",
  "./icon-192.png",
  "./icon-512.png",
  "./apple-touch-icon.png"
];

// INSTALLAZIONE DELLA NUOVA CACHE
self.addEventListener("install", event => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      await cache.addAll(FILES);
      await self.skipWaiting();
    })()
  );
});

// ELIMINA LE VECCHIE VERSIONI DELLA CACHE
self.addEventListener("activate", event => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();

      await Promise.all(
        keys
          .filter(key => key !== CACHE)
          .map(key => caches.delete(key))
      );

      await self.clients.claim();
    })()
  );
});

// GESTIONE DELLE RICHIESTE
self.addEventListener("fetch", event => {
  const request = event.request;

  if (request.method !== "GET") return;

  const url = new URL(request.url);

  if (url.origin !== self.location.origin) return;

  // API e pagina amministrativa: mai usare la cache.
  if (
    url.pathname.startsWith("/api/") ||
    url.pathname === "/gestione" ||
    url.pathname === "/gestione/"
  ) {
    event.respondWith(
      fetch(request, { cache: "no-store" })
    );
    return;
  }

  // File pubblici: utilizza la nuova cache.
  event.respondWith(
    (async () => {
      const cached = await caches.match(request);

      if (cached) return cached;

      return fetch(request);
    })()
  );
});
