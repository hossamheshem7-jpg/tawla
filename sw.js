/* طاولة — الإصدار ١٠
   كاش جديد كل إصدار: الاسم هنا لازم يتغيّر مع كل نسخة عشان مفيش كاش قديم يفضل شغال. */
const CACHE = 'tawla-v10-2026-12-27';
const SHELL = ['./', './index.html', './manifest.webmanifest', './icon-192.png'];

self.addEventListener('install', function (e) {
  e.waitUntil((async function () {
    const c = await caches.open(CACHE);
    // كل ملف لوحده: لو واحد مش موجود (زي الأيقونة) التثبيت ما يفشلش
    await Promise.all(SHELL.map(function (u) {
      return c.add(new Request(u, { cache: 'reload' })).catch(function () {});
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', function (e) {
  e.waitUntil((async function () {
    const keys = await caches.keys();
    await Promise.all(keys.map(function (k) {
      return k === CACHE ? null : caches.delete(k);
    }));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', function (e) {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // صفحات: من الشبكة الأول (عشان التحديث يبان على طول)، والكاش لو مفيش نت
  if (req.mode === 'navigate' || (req.headers.get('accept') || '').indexOf('text/html') >= 0) {
    e.respondWith((async function () {
      try {
        const fresh = await fetch(req);
        const c = await caches.open(CACHE);
        c.put('./index.html', fresh.clone()).catch(function () {});
        return fresh;
      } catch (err) {
        const c = await caches.open(CACHE);
        return (await c.match(req)) || (await c.match('./index.html')) || (await c.match('./')) || Response.error();
      }
    })());
    return;
  }

  // باقي الملفات: من الكاش الأول وبيتحدّث في الخلفية
  e.respondWith((async function () {
    const c = await caches.open(CACHE);
    const hit = await c.match(req);
    if (hit) {
      fetch(req).then(function (res) {
        if (res && res.ok) c.put(req, res.clone()).catch(function () {});
      }).catch(function () {});
      return hit;
    }
    try {
      const res = await fetch(req);
      if (res && res.ok) c.put(req, res.clone()).catch(function () {});
      return res;
    } catch (err) {
      return Response.error();
    }
  })());
});
