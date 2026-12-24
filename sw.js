// «عند قدمي يسوع» — Service Worker
// يخزّن هيكل التطبيق فقط (HTML/CSS/JS/أيقونات) ليفتح عند ضعف الإنترنت.
// لا يخزّن أبداً: ردود Supabase (Auth/REST/Realtime/Functions) أو أي طلب
// خارج النطاق أو غير GET أو يحمل ترويسة Authorization.
const CACHE = "ajf-shell-v5";
const SHELL = [
  "./",
  "./index.html",
  "./styles.css",
  "./app.js",
  "./manifest.webmanifest",
  "./icon.png",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/icon-maskable-512.png",
  "./icons/apple-touch-icon.png",
];

self.addEventListener("install", (e) => {
  e.waitUntil(
    caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;                       // لا نلمس الكتابات
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;        // Supabase وكل الخارجي: شبكة فقط
  if (req.headers.has("authorization")) return;           // أي طلب مصادق: شبكة فقط
  if (/\/(auth|rest|realtime|functions|storage)\//.test(url.pathname)) return;

  // التنقّل: شبكة أولاً، وعند الانقطاع نعرض هيكل التطبيق المخزّن
  if (req.mode === "navigate") {
    e.respondWith(
      fetch(req).catch(() => caches.match("./index.html", { ignoreSearch: true }))
    );
    return;
  }

  // ملفات الهيكل الثابتة: كاش أولاً مع تحديث خلفي
  e.respondWith(
    caches.match(req, { ignoreSearch: true }).then((hit) => {
      const net = fetch(req)
        .then((res) => {
          if (res.ok && res.type === "basic") {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(req, copy));
          }
          return res;
        })
        .catch(() => hit);
      return hit || net;
    })
  );
});

self.addEventListener("push", (e) => {
  let d = { title: "عند قدمي يسوع", body: "عندك إشعار جديد" };
  try { d = { ...d, ...e.data.json() }; } catch {}
  e.waitUntil(self.registration.showNotification(d.title, {
    body: d.body, icon: "./icons/icon-192.png", badge: "./icons/icon-192.png",
    dir: "rtl", lang: "ar", data: { url: "./" },
    tag: d.notification_id ? "ajf-" + d.notification_id : "ajf-general",
    renotify: true,
  }));
});
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  e.waitUntil(clients.matchAll({ type: "window", includeUncontrolled: true }).then((cs) => {
    for (const c of cs) if ("focus" in c) return c.focus();
    return clients.openWindow("./");
  }));
});
