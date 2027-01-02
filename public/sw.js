// الشبكة أولًا للصفحات مع صفحة "بدون اتصال"، وتخزين ملفات البناء الثابتة.
// لا يخزّن صفحات المستخدم ولا طلبات النطاقات الأخرى.
const CACHE = 'sanae3y-v3'

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE)
      const page = await fetch('/offline', { cache: 'reload' })
      const html = await page.clone().text()
      await cache.put('/offline', page)
      const assets = [...html.matchAll(/(?:src|href)="(\/_next\/static\/[^"]+)"/g)].map((m) => m[1])
      await cache.addAll([...new Set(assets)])
      await self.skipWaiting()
    })(),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys()
      await Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))
      await self.clients.claim()
    })(),
  )
})

self.addEventListener('fetch', (event) => {
  const { request } = event
  const url = new URL(request.url)
  if (request.method !== 'GET' || url.origin !== self.location.origin) return

  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).catch(() => caches.match('/offline')))
  } else if (url.pathname.startsWith('/_next/static/')) {
    event.respondWith(
      caches.match(request).then(
        (hit) =>
          hit ??
          fetch(request).then((res) => {
            if (res.ok) {
              const copy = res.clone()
              event.waitUntil(caches.open(CACHE).then((c) => c.put(request, copy)))
            }
            return res
          }),
      ),
    )
  }
})

// الإشعار يصل دون محتوى؛ نجلب نصه بجلسة المستخدم
self.addEventListener('push', (event) => {
  event.waitUntil(
    (async () => {
      let notice = { body: 'عندك إشعار جديد', url: '/notifications' }
      try {
        const res = await fetch('/api/push/latest', { credentials: 'same-origin', cache: 'no-store' })
        if (res.ok) notice = await res.json()
      } catch {}
      await self.registration.showNotification('صنايعي', {
        body: notice.body, icon: '/icons/icon-192.png', lang: 'ar', dir: 'rtl',
        tag: notice.url, renotify: true, data: { url: notice.url },
      })
    })(),
  )
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const url = new URL(event.notification.data?.url ?? '/notifications', self.location.origin).href
  event.waitUntil(
    (async () => {
      const [open] = await self.clients.matchAll({ type: 'window' })
      if (!open) return self.clients.openWindow(url)
      await open.focus()
      return open.navigate(url).catch(() => self.clients.openWindow(url))
    })(),
  )
})
