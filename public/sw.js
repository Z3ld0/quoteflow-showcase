/* Only public static resources enter this cache. Business data is network-only. */
const CACHE = "quoteflow-public-v1";
const PUBLIC = [
  "/offline.html",
  "/offline.css",
  "/icon.svg",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
];
self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(PUBLIC)));
  self.skipWaiting();
});
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.filter((key) => key.startsWith('quoteflow-public-') && key !== CACHE).map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});
self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;
  const isPublic =
    PUBLIC.includes(url.pathname) || url.pathname.startsWith("/_next/static/");
  if (isPublic) {
    event.respondWith(
      caches.open(CACHE).then(async (cache) => {
        const cached = await cache.match(request);
        if (cached) return cached;
        const response = await fetch(request);
        if (
          response.ok &&
          !response.headers.has("Set-Cookie") &&
          !response.headers.get("Cache-Control")?.includes("no-store")
        )
          await cache.put(request, response.clone());
        return response;
      }),
    );
    return;
  }
  if (request.mode === "navigate")
    event.respondWith(
      fetch(request).catch(() => caches.match("/offline.html")),
    );
});
