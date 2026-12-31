self.addEventListener("install", (e) =>
  e.waitUntil(
    (async () => {
      let c = await caches.open("atlas-shell"),
        r = await fetch("/"),
        html = await r.clone().text();
      await c.put("/", r);
      await c.addAll([
        "/logo.svg",
        "/manifest.webmanifest",
        ...Array.from(
          html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g),
          (m) => m[1],
        ),
      ]);
      await self.skipWaiting();
    })(),
  ),
);
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", (e) => {
  let u = new URL(e.request.url);
  if (
    u.origin !== location.origin ||
    u.pathname.startsWith("/api/") ||
    e.request.method !== "GET"
  )
    return;
  e.respondWith(
    (async () => {
      let c = await caches.open("atlas-shell");
      try {
        let r = await fetch(e.request);
        if (r.ok) await c.put(e.request, r.clone());
        return r;
      } catch {
        return (await c.match(e.request)) || Response.error();
      }
    })(),
  );
});
