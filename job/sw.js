// Service worker: offline e app khola ar notification dekhano
const WORKER_URL = "https://job.cloudbackup.workers.dev";
const CACHE = "jobs-v5"; // file bodlale v2, v3 korun
const SHELL = ["./", "manifest.webmanifest", "icon-192.png", "icon-512.png"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith("jobs-") && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener("fetch", e => {
  const { request } = e;
  const url = new URL(request.url);
  // font ar recruiter logo offline e o dekhabe
  const font = /^fonts\.(googleapis|gstatic)\.com$/.test(url.hostname) ||
    (url.hostname === "alljobs.teletalk.com.bd" && url.pathname.startsWith("/media/recruiter/organization/logo/"));
  // job data page nijei localStorage e rakhe
  if (request.method !== "GET" || (url.origin !== location.origin && !font)) return;

  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const key = request.mode === "navigate" ? "./" : request;
    if (font) {
      const hit = await cache.match(key);
      if (hit) return hit;
    }
    try {
      const res = await fetch(request);
      if (res.ok || res.type === "opaque") await cache.put(key, res.clone());
      return res;
    } catch (err) {
      const hit = await cache.match(key);
      if (hit) return hit;
      throw err;
    }
  })());
});

self.addEventListener("push", e => {
  e.waitUntil((async () => {
    let title = "নতুন সরকারি চাকরি", body = "নতুন সার্কুলার এসেছে। দেখতে চাপ দিন।";
    try {
      const { latest } = await (await fetch(WORKER_URL + "/latest", { cache: "no-store" })).json();
      if (latest) {
        title = latest.count.toLocaleString("bn-BD") + "টি নতুন সরকারি চাকরি";
        body = latest.orgs.join(", ");
      }
    } catch (err) {
      console.error(err);
    }
    await self.registration.showNotification(title, { body, icon: "icon-192.png", badge: "badge.png", tag: "new-jobs", renotify: true });
  })());
});

self.addEventListener("notificationclick", e => {
  e.notification.close();
  e.waitUntil((async () => {
    const target = new URL("./?filter=new", self.registration.scope).href;
    const [open] = await clients.matchAll({ type: "window" });
    if (open) {
      await open.focus();
      return open.navigate(target);
    }
    return clients.openWindow(target);
  })());
});
