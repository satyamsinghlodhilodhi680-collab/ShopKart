const CACHE_PREFIX = "shopkart-static-";
const CACHE_NAME = `${CACHE_PREFIX}v2`;
const PRECACHE_URLS = ["/offline.html", "/shopkart-app.svg", "/favicon.svg"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_URLS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME)
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname === "/api" || url.pathname.startsWith("/api/")) return;

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request).catch(async () => {
        const offlinePage = await caches.match("/offline.html");
        return (
          offlinePage ||
          new Response("You are offline.", {
            status: 503,
            headers: { "Content-Type": "text/plain; charset=utf-8" },
          })
        );
      })
    );
    return;
  }

  const isBuiltAsset =
    url.pathname.startsWith("/assets/") ||
    url.pathname === "/favicon.svg" ||
    url.pathname === "/shopkart-app.svg";
  if (
    !isBuiltAsset ||
    !["script", "style", "image", "font"].includes(request.destination)
  ) {
    return;
  }

  event.respondWith(
    caches.open(CACHE_NAME).then(async (cache) => {
      const cached = await cache.match(request);
      if (cached) return cached;

      const response = await fetch(request);
      const cacheControl = response.headers.get("Cache-Control") || "";
      const contentType = response.headers.get("Content-Type") || "";
      const allowedContentType = {
        script: /javascript|ecmascript/i,
        style: /^text\/css\b/i,
        image: /^image\//i,
        font: /^(font\/|application\/font-)/i,
      }[request.destination];
      if (
        response.ok &&
        response.type === "basic" &&
        allowedContentType.test(contentType) &&
        !cacheControl.toLowerCase().includes("no-store")
      ) {
        await cache.put(request, response.clone());
      }
      return response;
    })
  );
});
