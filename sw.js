/* طاولة — service worker v6
   التغيير المهم: الصفحة بتتجاب من الشبكة الأول (عشان أي تحديث يظهر على طول)،
   والكاش بيبقى للاستخدام من غير إنترنت. والتحميل وقت التثبيت بيتخطى كاش المتصفح. */
const VERSION = 'tawla-v6';
const ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icon-192.png',
  './icon-512.png',
  './icon-maskable-192.png',
  './icon-maskable-512.png'
];

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const c = await caches.open(VERSION);
    for (const a of ASSETS) {
      try {
        const res = await fetch(new Request(a, { cache: 'reload' }));
        if (res && res.ok) await c.put(a, res);
      } catch (err) {}
    }
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;

  const isDoc = req.mode === 'navigate' || (req.headers.get('accept') || '').indexOf('text/html') >= 0;

  e.respondWith((async () => {
    const cache = await caches.open(VERSION);

    // الصفحة نفسها: الشبكة الأول، والكاش لو مفيش نت
    if (isDoc) {
      try {
        const res = await fetch(new Request(req.url, { cache: 'reload', credentials: 'same-origin' }));
        if (res && res.ok) { cache.put(req, res.clone()); return res; }
        return res;
      } catch (err) {
        const hit = await cache.match(req, { ignoreSearch: true }) || await cache.match('./index.html');
        if (hit) return hit;
        throw err;
      }
    }

    // باقي الملفات: كاش أولًا مع تحديث في الخلفية
    const hit = await cache.match(req, { ignoreSearch: true });
    if (hit) {
      fetch(req).then((res) => {
        if (res && res.ok) cache.put(req, res.clone());
      }).catch(() => {});
      return hit;
    }
    try {
      const res = await fetch(req);
      if (res && res.ok) cache.put(req, res.clone());
      return res;
    } catch (err) {
      const fallback = await cache.match('./index.html');
      if (fallback) return fallback;
      throw err;
    }
  })());
});
