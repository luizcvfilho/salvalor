const CACHE = "balsave-offline-ade02762c6162ca2e5977b8739d16d2488c1dbdd9465244efb6888136f112fb5";
const OFFLINE = "/offline.html";

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.add(new Request(OFFLINE, { credentials: "omit", cache: "reload" }))));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(caches.keys().then((keys) => Promise.all(
    keys.filter((key) => key.startsWith("balsave-offline-") && key !== CACHE).map((key) => caches.delete(key)),
  )).then(() => self.clients.claim()));
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (new URL(request.url).origin !== self.location.origin) return;
  if (request.method === "GET" && request.mode === "navigate") {
    event.respondWith(fetch(request).catch(async () => (await caches.open(CACHE)).match(OFFLINE) || Response.error()));
  } else if (request.destination === "" && !new URL(request.url).pathname.startsWith("/_next/")) {
    event.respondWith(fetch(request).catch(async (error) => {
      const client = await self.clients.get(event.clientId);
      client?.postMessage({ type: "balsave-network-error" });
      throw error;
    }));
  }
});
