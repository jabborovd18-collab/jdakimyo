// public/ilova-sw.js
// JDA Kimyo PWA Service Worker:
// ikonka, manifest hamda /_next/static/* (JS/CSS/KaTeX shriftlari) ni keshlaydi;
// /api/* va jonli HTML sahifalar hech qachon keshlanmaydi.
const CACHE_NAME = 'jda-ilova-static-v2'
const STATIC_ASSETS = [
  '/ilova/kurs/icon-192.png',
  '/ilova/kurs/icon-512.png',
  '/ilova/kurs/apple-touch-icon.png',
  '/ilova/kurs/manifest.webmanifest',
]

function keshlanadiganAssetmi(pathname) {
  if (STATIC_ASSETS.includes(pathname)) return true
  if (pathname.startsWith('/_next/static/')) return true
  return false
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(STATIC_ASSETS)).catch(() => {}),
  )
  self.skipWaiting()
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))),
      )
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (event) => {
  const req = event.request
  if (req.method !== 'GET') return
  const url = new URL(req.url)
  if (url.origin !== self.location.origin) return

  // API, auth va HTML navigatsiya hech qachon keshlanmaydi
  if (url.pathname.startsWith('/api/') || req.mode === 'navigate') {
    return
  }

  if (keshlanadiganAssetmi(url.pathname)) {
    event.respondWith(
      caches.open(CACHE_NAME).then(async (cache) => {
        const cached = await cache.match(req)
        if (cached) return cached
        const res = await fetch(req)
        if (res && res.status === 200) {
          cache.put(req, res.clone()).catch(() => {})
        }
        return res
      }),
    )
  }
})
