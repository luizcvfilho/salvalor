const CACHE = "salvalor-offline-3e7f025e10f3d8f2e348c913b94bdb1d3e59b1a9876e5e948aa6c3d8d68eba44";
const OFFLINE = "/offline.html";

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.add(new Request(OFFLINE, { credentials: "omit", cache: "reload" }))));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(caches.keys().then((keys) => Promise.all(
    keys.filter((key) => key.startsWith("salvalor-offline-") && key !== CACHE).map((key) => caches.delete(key)),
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
      client?.postMessage({ type: "salvalor-network-error" });
      throw error;
    }));
  }
});
