const CACHE_PREFIX = "voleycat-pwa-";
const CACHE_NAME = CACHE_PREFIX + "v1";
const COURT = "/pista";
const OFFLINE = "/offline.html";
const LOGO = "/img/voleycat-logo.svg";

async function cacheCourt(cache, response) {
  if (!response.ok || response.redirected || !response.headers.get("content-type")?.includes("text/html")) {
    throw new Error("No se pudo guardar la pista rápida.");
  }

  const html = await response.clone().text();
  const assets = [...new Set(
    Array.from(html.matchAll(/\b(?:src|href)="(\/_next\/static\/[^"]+)"/g), (match) => match[1]),
  )];
  await Promise.all(assets.map(async (asset) => {
    if (!(await cache.match(asset))) await cache.add(asset);
  }));
  await cache.put(COURT, response);
}

self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    await cache.addAll([OFFLINE, LOGO]);
    await cacheCourt(cache, await fetch(COURT, { cache: "reload", credentials: "omit" }));
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys
      .filter((key) => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME)
      .map((key) => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;

  if (request.mode === "navigate") {
    const network = fetch(request);
    if (url.pathname === COURT && !url.search) {
      // Solo se guarda el documento público, junto con sus dependencias.
      event.waitUntil(network.then((response) =>
        caches.open(CACHE_NAME).then((cache) => cacheCourt(cache, response.clone())),
      ).catch(() => undefined));
    }

    event.respondWith(network.catch(async () => {
      const cache = await caches.open(CACHE_NAME);
      return (await cache.match(url.pathname === COURT ? COURT : OFFLINE)) ?? Response.error();
    }));
    return;
  }

  if (url.pathname.startsWith("/_next/static/") || url.pathname === LOGO) {
    event.respondWith(caches.open(CACHE_NAME).then(async (cache) => {
      return (await cache.match(request)) ?? fetch(request);
    }));
  }
});
