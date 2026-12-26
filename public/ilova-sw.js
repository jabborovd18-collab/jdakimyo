// public/ilova-sw.js
// JDA Kimyo PWA Service Worker:
// STATIC_CACHE (statik ilova ikonka/manifestlar) va RUNTIME_CACHE (LRU 80 ta asset) alohida saqlanadi;
// /api/* va jonli HTML sahifalar hech qachon keshlanmaydi.
const STATIC_CACHE = 'jda-ilova-static-v4'
const RUNTIME_CACHE = 'jda-ilova-runtime-v4'
const SHELL_CACHE = 'jda-ilova-shell-v4'
const STATIC_ASSETS = [
  '/ilova/kurs/icon-192.png',
  '/ilova/kurs/icon-512.png',
  '/ilova/kurs/icon-maskable-512.png',
  '/ilova/kurs/apple-touch-icon.png',
  '/ilova/kurs/manifest.webmanifest',
]

function statikAssetmi(pathname) {
  return STATIC_ASSETS.includes(pathname)
}

function manifestAssetmi(pathname) {
  return pathname === '/ilova/kurs/manifest.webmanifest'
}

function runtimeAssetmi(pathname) {
  return pathname.startsWith('/_next/static/')
}

function ilovaYolimi(pathname) {
  return pathname === '/ilova' || pathname.startsWith('/ilova/')
}

function ilovaQrYolimi(pathname) {
  return pathname.startsWith('/ilova/qr/') || pathname.startsWith('/ilova/kurs/qr/')
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(STATIC_CACHE).then((cache) => cache.addAll(STATIC_ASSETS)).catch(() => {}),
  )
  self.skipWaiting()
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter(
              (k) =>
                k !== STATIC_CACHE &&
                k !== RUNTIME_CACHE &&
                k !== SHELL_CACHE &&
                !k.startsWith('jda-audio-offline-'),
            )
            .map((k) => caches.delete(k)),
        ),
      )
      .then(() => self.clients.claim())
      .catch(() => {}),
  )
})

const MAX_RUNTIME_CACHE_ENTRIES = 80
const OFFLINE_HTML =
  '<!doctype html><html lang="uz"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Oflayn — JDA Kimyo</title><style>body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#090f1e;color:#f1f5f9;font-family:system-ui,sans-serif;padding:24px;text-align:center}.k{max-width:360px;padding:28px;border-radius:20px;background:#0f172a;border:1px solid rgba(148,163,184,.22)}a{display:inline-block;margin-top:16px;padding:12px 22px;border-radius:14px;background:#0ea5e9;color:#082f49;font-weight:700;text-decoration:none}</style></head><body><div class="k"><h1>Internet uzildi</h1><p>Tarmoqqa qayta ulanib sahifani yangilang.</p><a href="/ilova">Qayta urinish</a></div></body></html>'

async function runtimeKeshniChegarala(cache) {
  try {
    const keys = await cache.keys()
    if (keys.length <= MAX_RUNTIME_CACHE_ENTRIES) return
    const ortiqcha = keys.length - MAX_RUNTIME_CACHE_ENTRIES
    await Promise.all(keys.slice(0, ortiqcha).map((k) => cache.delete(k).catch(() => {})))
  } catch {}
}

async function lruYangila(cache, req, res) {
  try {
    await cache.delete(req).catch(() => {})
    await cache.put(req, res).catch(() => {})
    await runtimeKeshniChegarala(cache)
  } catch {}
}

self.addEventListener('fetch', (event) => {
  try {
    const req = event.request
    if (req.method !== 'GET') return
    const url = new URL(req.url)
    if (url.origin !== self.location.origin) return

    // API hech qachon keshlanmaydi
    if (url.pathname.startsWith('/api/')) {
      return
    }

    // HTML navigatsiya: /ilova uchun Network-First + SHELL_CACHE fallback (QR va API bundan mustasno)
    if (req.mode === 'navigate') {
      const shellRuxsat = ilovaYolimi(url.pathname) && !ilovaQrYolimi(url.pathname)
      event.respondWith(
        fetch(req)
          .then((res) => {
            if (shellRuxsat && res && res.status === 200 && (res.headers.get('content-type') || '').includes('text/html')) {
              const shellKey = url.pathname
              const cloned = res.clone()
              event.waitUntil(
                caches
                  .open(SHELL_CACHE)
                  .then((c) => c.put(shellKey, cloned))
                  .catch(() => {}),
              )
            }
            return res
          })
          .catch(async () => {
            if (shellRuxsat) {
              const cache = await caches.open(SHELL_CACHE).catch(() => null)
              const cached =
                (cache && (await cache.match(url.pathname))) ||
                (cache && (await cache.match('/ilova')))
              if (cached) return cached
            }
            return new Response(OFFLINE_HTML, {
              status: 503,
              headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' },
            })
          }),
      )
      return
    }

    // Manifest har doim tarmoqdan yangilanadi (eski WebAPK scope kechikmasligi uchun), oflaynda keshdan qaytadi
    if (manifestAssetmi(url.pathname)) {
      event.respondWith(
        caches.open(STATIC_CACHE).then(async (cache) => {
          try {
            const res = await fetch(req)
            if (res && res.status === 200) {
              event.waitUntil(cache.put(req, res.clone()).catch(() => {}))
            }
            return res
          } catch {
            const cached = await cache.match(req, { ignoreSearch: true })
            return cached || new Response('', { status: 504 })
          }
        }),
      )
      return
    }

    if (statikAssetmi(url.pathname)) {
      const normKey = url.pathname
      event.respondWith(
        caches
          .open(STATIC_CACHE)
          .then(async (cache) => {
            const cached = await cache.match(normKey)
            if (cached) {
              event.waitUntil(
                fetch(req)
                  .then((res) => (res && res.status === 200 ? cache.put(normKey, res.clone()) : undefined))
                  .catch(() => {}),
              )
              return cached
            }
            const res = await fetch(req)
            if (res && res.status === 200) {
              event.waitUntil(cache.put(normKey, res.clone()).catch(() => {}))
            }
            return res
          })
          .catch(() => fetch(req).catch(() => new Response('', { status: 504 }))),
      )
      return
    }

    if (runtimeAssetmi(url.pathname)) {
      event.respondWith(
        caches
          .open(RUNTIME_CACHE)
          .then(async (cache) => {
            const cached = await cache.match(req, { ignoreSearch: true })
            if (cached) {
              // LRU: qayta foydalanilgan kalitni ro'yxat oxiriga ko'chiramiz
              event.waitUntil(lruYangila(cache, req, cached.clone()))
              return cached
            }
            const res = await fetch(req)
            if (res && res.status === 200) {
              event.waitUntil(lruYangila(cache, req, res.clone()))
            }
            return res
          })
          .catch(() => fetch(req).catch(() => new Response('', { status: 504 }))),
      )
    }
  } catch {}
})

// Telefonga Web Push bildirishnomasi kelganda
self.addEventListener('push', (event) => {
  let data = {}
  try {
    data = event.data ? event.data.json() : {}
  } catch {
    data = { body: event.data ? event.data.text() : '' }
  }

  const title = data.title || 'JDA Kimyo Akademiyasi'
  const options = {
    body: data.body || 'Navbatdagi kimyo mashg‘ulotingizni boshlang.',
    icon: data.icon || '/ilova/kurs/icon-192.png',
    badge: data.badge || '/ilova/kurs/icon-192.png',
    image: data.image || undefined,
    tag: data.tag || 'jda-kurs-eslatma',
    renotify: true,
    vibrate: [140, 60, 180],
    data: { url: data.url || '/ilova' },
  }

  event.waitUntil(self.registration.showNotification(title, options))
})

// Bildirishnomani bosganda faqat /ilova oynasini fokuslash (admin, sayt va QR oynalariga tegmaslik)
self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const rawUrl = String(event.notification?.data?.url || '/ilova')
  let targetUrl = `${self.location.origin}/ilova`
  let targetPathname = '/ilova'
  try {
    const parsed = new URL(rawUrl, self.location.origin)
    if (parsed.origin === self.location.origin) {
      targetUrl = parsed.href
      targetPathname = parsed.pathname
    }
  } catch {}
  const sameOriginPath = targetUrl.slice(self.location.origin.length)

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windowClients) => {
      for (const client of windowClients) {
        try {
          const cu = new URL(client.url)
          if (
            cu.origin === self.location.origin &&
            ilovaYolimi(cu.pathname) &&
            !ilovaQrYolimi(cu.pathname) &&
            'focus' in client
          ) {
            return client.focus().then((c) => {
              if (c && 'postMessage' in c && ilovaYolimi(targetPathname)) {
                c.postMessage({ turi: 'ilova_bildirishnoma_och', url: sameOriginPath })
              }
              return c
            })
          }
        } catch {}
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl)
      }
      return undefined
    }),
  )
})
