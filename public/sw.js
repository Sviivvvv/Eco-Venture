const DEV = new URL(self.location).search.includes("dev");
const CACHE = "eco-venture-v1";
const APP_SHELL = ["/", "/index.html", "/storage/icons/site.webmanifest"]; // keep your manifest path

self.addEventListener("install", (e) => {
  if (DEV) return self.skipWaiting(); // no precache in dev
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(APP_SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
  );
  self.clients.claim();
});

async function networkFirst(req) {
  const cache = await caches.open(CACHE);
  try {
    const res = await fetch(req);
    if (!DEV) cache.put(req, res.clone());
    return res;
  } catch {
    const cached = await cache.match(req);
    if (cached) return cached;
    throw new Error("offline");
  }
}

async function staleWhileRevalidate(req) {
  if (DEV) return fetch(req); // no SW caching in dev for static assets
  const cache = await caches.open(CACHE);
  const cached = await cache.match(req);
  const p = fetch(req).then((res) => { cache.put(req, res.clone()); return res; }).catch(() => cached);
  return cached || p;
}

self.addEventListener("fetch", (e) => {
  const { request } = e;
  if (request.method !== "GET") return;
  const url = new URL(request.url);

  // SPA navigations
  if (request.mode === "navigate") {
    if (DEV) { e.respondWith(fetch(request).catch(() => caches.match("/index.html"))); return; }
    e.respondWith(
      fetch(request)
        .then((res) => { caches.open(CACHE).then((c) => c.put("/index.html", res.clone())); return res; })
        .catch(() => caches.match("/index.html"))
    );
    return;
  }

  // API GETs → network first
  if (url.pathname.startsWith("/api/")) {
    e.respondWith(networkFirst(request));
    return;
  }

  // static & uploaded images → stale-while-revalidate
  if (
    url.pathname.startsWith("/assets/") ||
    url.pathname.startsWith("/storage/") ||
    /\.(png|jpg|jpeg|gif|webp|svg)$/i.test(url.pathname)
  ) {
    e.respondWith(staleWhileRevalidate(request));
  }

  if (url.pathname.startsWith('/socket.io/')) return;
});
