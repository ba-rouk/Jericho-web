const CACHE_NAME = "jericho-public-v1";
const OFFLINE_URL = "/offline";
const PUBLIC_PATHS = new Set(["/", "/gallery", "/events", "/offline"]);
const PRIVATE_PREFIXES = ["/member", "/members", "/portal", "/dashboard", "/account", "/auth", "/api", "/messages"];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll([OFFLINE_URL, "/"])).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (event) => {
  event.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || PRIVATE_PREFIXES.some((prefix) => url.pathname.startsWith(prefix))) return;
  if (request.mode === "navigate" && PUBLIC_PATHS.has(url.pathname)) {
    event.respondWith(fetch(request).then((response) => {
      if (response.ok && response.type === "basic") {
        const copy = response.clone();
        caches.open(CACHE_NAME).then((cache) => cache.put(url.pathname, copy));
      }
      return response;
    }).catch(async () => (await caches.match(url.pathname)) || (await caches.match(OFFLINE_URL))));
  }
});
self.addEventListener("push", (event) => {
  let payload = {};
  try { payload = event.data ? event.data.json() : {}; }
  catch { payload = { body: event.data ? event.data.text() : "You have a new choir update." }; }
  event.waitUntil(self.registration.showNotification(payload.title || "Jericho Breakers", {
    body: payload.body || "You have a new update from your choir community.",
    icon: "/brand/jericho-crest.svg", badge: "/brand/jericho-crest.svg",
    data: { url: payload.url || "/" }, tag: payload.tag || "jericho-update"
  }));
});
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const target = new URL(event.notification.data?.url || "/", self.location.origin).href;
  event.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clients) => {
    const existing = clients.find((client) => client.url === target);
    if (existing && "focus" in existing) return existing.focus();
    return self.clients.openWindow(target);
  }));
});