import { register } from 'node:module'
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import vm from 'node:vm'
import { fileURLToPath } from 'node:url'

register('./helpers/ilova-loader-hooks.mjs', import.meta.url)

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '..')

test('K05: manifest.webmanifest eski ikonka identifikatorini (/ilova/kurs) saqlab start_url va scope ni /ilova ga o‘tkazadi', () => {
  const raw = fs.readFileSync(path.join(ROOT, 'public/ilova/kurs/manifest.webmanifest'), 'utf8')
  const manifest = JSON.parse(raw)

  assert.equal(manifest.id, '/ilova/kurs', 'Eski o‘rnatilgan PWA ikonkasi ikkilanmasligi uchun id=/ilova/kurs bo‘lishi shart')
  assert.equal(manifest.start_url, '/ilova')
  assert.equal(manifest.scope, '/ilova')
  assert.equal(manifest.display, 'standalone')
  assert.equal(manifest.name, 'JDA Kimyo')
  assert.equal(manifest.short_name, 'JDA Kimyo')
  assert.ok(Array.isArray(manifest.icons) && manifest.icons.length === 3)

  for (const icon of manifest.icons) {
    const cleanRel = String(icon.src || '').split('?')[0].replace(/^\/+/, '')
    assert.equal(fs.existsSync(path.join(ROOT, 'public', cleanRel)), true, `Ikonka mavjud bo‘lishi shart: ${icon.src}`)
  }

  const ilovaLayout = fs.readFileSync(path.join(ROOT, 'app/ilova/layout.js'), 'utf8')
  const nextConfig = fs.readFileSync(path.join(ROOT, 'next.config.mjs'), 'utf8')
  assert.match(ilovaLayout, /manifest:\s*'\/ilova\/kurs\/manifest\.webmanifest\?v=jda-safe1'/)
  assert.match(nextConfig, /Service-Worker-Allowed/)
})

test('K05: public/ilova-sw.js VM sandbox — v4 keshlar, /ilova oflayn sahifa, push va notificationclick scope himoyasi', async () => {
  const swCode = fs.readFileSync(path.join(ROOT, 'public/ilova-sw.js'), 'utf8')

  function swYukle(clientsList) {
    const listeners = {}
    const notifications = []
    const focused = []
    const posted = []
    const opened = []
    const deletedCaches = []

    const sandbox = {
      URL,
      Request,
      Response,
      Promise,
      self: {
        location: { origin: 'https://www.jdakimyo.uz' },
        registration: {
          scope: 'https://www.jdakimyo.uz/ilova',
          showNotification: async (title, options) => notifications.push({ title, options }),
        },
        skipWaiting: async () => {},
        clients: {
          claim: async () => {},
          matchAll: async () =>
            clientsList.map((url) => ({
              url,
              focus: async () => {
                focused.push(url)
                return {
                  postMessage: (msg) => posted.push({ url, msg }),
                }
              },
            })),
          openWindow: async (u) => opened.push(u),
        },
        addEventListener: (ev, fn) => {
          listeners[ev] = fn
        },
      },
      caches: {
        keys: async () => ['jda-ilova-old', 'jda-ilova-static-v4', 'jda-ilova-runtime-v4'],
        delete: async (k) => {
          deletedCaches.push(k)
          return true
        },
        open: async () => ({
          addAll: async () => {},
          match: async () => null,
          put: async () => {},
          keys: async () => [],
          delete: async () => true,
        }),
      },
      fetch: async () => {
        throw new Error('offline')
      },
    }

    vm.runInNewContext(swCode, sandbox)
    return { listeners, notifications, focused, posted, opened, deletedCaches }
  }

  // 1) Activate v4 keshlarni saqlaydi, eskisini tozalaydi
  {
    const { listeners, deletedCaches } = swYukle([])
    let wait = null
    listeners.activate({ waitUntil: (p) => (wait = p) })
    await wait
    assert.deepEqual(deletedCaches, ['jda-ilova-old'])
  }

  // 2) Oflayn HTML qayta urinish tugmasi /ilova ga yo‘naltiradi
  {
    const { listeners } = swYukle([])
    let respPromise = null
    listeners.fetch({
      request: { method: 'GET', mode: 'navigate', url: 'https://www.jdakimyo.uz/ilova/testlar' },
      respondWith: (p) => (respPromise = p),
    })
    const resp = await respPromise
    assert.equal(resp.status, 503)
    const html = await resp.text()
    assert.match(html, /href="\/ilova"/)
    assert.doesNotMatch(html, /href="\/ilova\/kurs"/)
  }

  // 3) Push default URL /ilova
  {
    const { listeners, notifications } = swYukle([])
    let wait = null
    listeners.push({
      data: { json: () => ({ title: 'Sinov', body: 'Salom' }) },
      waitUntil: (p) => (wait = p),
    })
    await wait
    assert.equal(notifications[0]?.options?.data?.url, '/ilova')
  }

  // 4) notificationclick: /admin, /, /ilovalar va /ilova/qr/* ga tegmaydi; /ilova/testlar ni fokuslab postMessage yuboradi
  {
    const { listeners, focused, posted, opened } = swYukle([
      'https://www.jdakimyo.uz/admin/ilova-kurs',
      'https://www.jdakimyo.uz/',
      'https://www.jdakimyo.uz/ilovalar',
      'https://www.jdakimyo.uz/ilova/qr/tok1234567890',
      'https://www.jdakimyo.uz/ilova/testlar',
    ])
    let wait = null
    listeners.notificationclick({
      notification: { close: () => {}, data: { url: '/ilova/duel?duel=AB12CD' } },
      waitUntil: (p) => (wait = p),
    })
    await wait
    assert.deepEqual(focused, ['https://www.jdakimyo.uz/ilova/testlar'])
    assert.equal(posted.length, 1)
    assert.equal(posted[0].url, 'https://www.jdakimyo.uz/ilova/testlar')
    assert.equal(posted[0].msg?.turi, 'ilova_bildirishnoma_och')
    assert.equal(posted[0].msg?.url, '/ilova/duel?duel=AB12CD')
    assert.equal(opened.length, 0)
  }

  // 5) Eski /ilova/kurs oynasi ochiq bo‘lsa ham yangi /ilova/profil bildirishnomasi unga postMessage yuboradi
  {
    const { listeners, focused, posted } = swYukle(['https://www.jdakimyo.uz/ilova/kurs'])
    let wait = null
    listeners.notificationclick({
      notification: { close: () => {}, data: { url: '/ilova/profil' } },
      waitUntil: (p) => (wait = p),
    })
    await wait
    assert.deepEqual(focused, ['https://www.jdakimyo.uz/ilova/kurs'])
    assert.equal(posted[0]?.msg?.url, '/ilova/profil')
  }

  // 6) Faqat /admin va QR oynalari ochiq bo‘lsa, ularni buzmasdan openWindow chaqiradi; tashqi URL ni /ilova ga tushiradi
  {
    const { listeners, focused, opened } = swYukle([
      'https://www.jdakimyo.uz/admin/ilova-kurs',
      'https://www.jdakimyo.uz/ilova/qr/tok1234567890',
    ])
    let wait = null
    listeners.notificationclick({
      notification: { close: () => {}, data: { url: 'https://evil.uz/phish' } },
      waitUntil: (p) => (wait = p),
    })
    await wait
    assert.equal(focused.length, 0)
    assert.deepEqual(opened, ['https://www.jdakimyo.uz/ilova'])
  }
})

test('K05: useIlovaKursHolat va ilova-push-client /ilova scope da ishlaydi hamda eski /ilova/kurs push obunasini qo‘llaydi', () => {
  const holatHook = fs.readFileSync(path.join(ROOT, 'app/ilova/kurs/useIlovaKursHolat.js'), 'utf8')
  const pushClient = fs.readFileSync(path.join(ROOT, 'lib/ilova-push-client.js'), 'utf8')

  assert.match(holatHook, /navigator\.serviceWorker\.register\('\/ilova-sw\.js',\s*\{\s*scope:\s*'\/ilova'\s*\}\)/)
  assert.match(holatHook, /new URL\(event\.data\.url \|\| '\/ilova',\s*window\.location\.origin\)/)
  assert.match(pushClient, /register\('\/ilova-sw\.js',\s*\{\s*scope:\s*'\/ilova'\s*\}\)/)
  assert.match(pushClient, /const SW_QIDIRUV_SCOPELAR = \['\/ilova',\s*'\/ilova\/',\s*'\/ilova\/kurs',\s*'\/ilova\/kurs\/'\]/)
  assert.match(pushClient, /if \(faolReg\?\.active && sub\?\.endpoint\)/)
})

test('K05 audit: manifest network-first (oflaynda kesh zaxirasi) va eski /ilova/kurs SW dan yangi /ilova SW ga push migratsiyasi', async () => {
  // 1) Manifest network-first VM testi
  const swCode = fs.readFileSync(path.join(ROOT, 'public/ilova-sw.js'), 'utf8')
  const cachedManifest = new Response(JSON.stringify({ start_url: '/ilova/kurs', scope: '/ilova/kurs' }), { status: 200 })
  const freshManifest = new Response(JSON.stringify({ id: '/ilova/kurs', start_url: '/ilova', scope: '/ilova' }), { status: 200 })
  let online = true
  const listeners = {}
  const cachePuts = []
  vm.runInNewContext(swCode, {
    URL,
    Request,
    Response,
    Promise,
    self: {
      location: { origin: 'https://www.jdakimyo.uz' },
      addEventListener: (ev, fn) => {
        listeners[ev] = fn
      },
      skipWaiting: () => {},
      clients: { claim: async () => {} },
    },
    caches: {
      open: async () => ({
        match: async () => cachedManifest.clone(),
        put: async (req) => cachePuts.push(req.url),
        addAll: async () => {},
        keys: async () => [],
        delete: async () => true,
      }),
      keys: async () => [],
      delete: async () => true,
    },
    fetch: async () => {
      if (!online) throw new Error('offline')
      return freshManifest.clone()
    },
  })

  // Onlayn paytda eskirgan kesh emas, yangi tarmoq manifesti qaytadi
  let respP = null
  const waits = []
  listeners.fetch({
    request: { method: 'GET', mode: 'cors', url: 'https://www.jdakimyo.uz/ilova/kurs/manifest.webmanifest?v=jda-safe1' },
    respondWith: (p) => (respP = p),
    waitUntil: (p) => waits.push(p),
  })
  const onlaynData = await (await respP).json()
  await Promise.all(waits)
  assert.equal(onlaynData.scope, '/ilova')
  assert.equal(onlaynData.start_url, '/ilova')
  assert.equal(cachePuts.length, 1)

  // Oflayn paytda keshdan zaxira qaytadi
  online = false
  respP = null
  listeners.fetch({
    request: { method: 'GET', mode: 'cors', url: 'https://www.jdakimyo.uz/ilova/kurs/manifest.webmanifest?v=jda-safe1' },
    respondWith: (p) => (respP = p),
    waitUntil: () => {},
  })
  const oflaynResp = await respP
  assert.equal(oflaynResp.status, 200)

  // 2) Eski /ilova/kurs SW ready bo‘lib turganida yangi /ilova SW installing -> pushgaUlan aynan /ilova ga ulanadi va eski dublikatni tozalaydi
  const pushClient = await import('../lib/ilova-push-client.js')
  const oldWin = globalThis.window
  const oldNav = globalThis.navigator
  const oldFetch = globalThis.fetch
  const oldLs = globalThis.localStorage
  try {
    let oldSubUnsubbed = false
    const deletedEndpoints = []
    let newRegSubscribed = false
    let oldRegSubscribed = false

    const oldSub = {
      endpoint: 'https://fcm.googleapis.com/fcm/send/eski-kurs-ep',
      async unsubscribe() {
        oldSubUnsubbed = true
        return true
      },
    }
    const oldReg = {
      scope: 'https://www.jdakimyo.uz/ilova/kurs',
      active: { state: 'activated' },
      pushManager: {
        async getSubscription() {
          return oldSubUnsubbed ? null : oldSub
        },
        async subscribe() {
          oldRegSubscribed = true
          return oldSub
        },
      },
    }

    const newSub = {
      endpoint: 'https://fcm.googleapis.com/fcm/send/yangi-ilova-ep',
      options: { applicationServerKey: new Uint8Array([7, 8, 9]).buffer },
      toJSON: () => ({ endpoint: 'https://fcm.googleapis.com/fcm/send/yangi-ilova-ep', keys: { p256dh: 'p', auth: 'a' } }),
    }
    const installingWorker = {
      state: 'installing',
      _listeners: [],
      addEventListener(ev, fn) {
        if (ev === 'statechange') this._listeners.push(fn)
      },
    }
    const newReg = {
      scope: 'https://www.jdakimyo.uz/ilova',
      active: null,
      installing: installingWorker,
      pushManager: {
        async getSubscription() {
          return newRegSubscribed ? newSub : null
        },
        async subscribe() {
          newRegSubscribed = true
          return newSub
        },
      },
    }

    globalThis.localStorage = { getItem: () => null, setItem: () => {}, removeItem: () => {} }
    globalThis.window = {
      PushManager: {},
      Notification: { permission: 'granted', requestPermission: async () => 'granted' },
      atob: (s) => Buffer.from(s, 'base64').toString('binary'),
    }
    Object.defineProperty(globalThis, 'navigator', {
      configurable: true,
      value: {
        userAgent: 'Chrome/130',
        serviceWorker: {
          // Eski /ilova/kurs SW allaqachon ready!
          ready: Promise.resolve(oldReg),
          async getRegistration(scope) {
            if (scope.startsWith('/ilova/kurs')) return oldReg
            return newReg
          },
          async register() {
            setTimeout(() => {
              installingWorker.state = 'activated'
              newReg.active = installingWorker
              for (const fn of installingWorker._listeners) fn()
            }, 15)
            return newReg
          },
        },
      },
    })
    const keyB64 = Buffer.from(new Uint8Array([7, 8, 9])).toString('base64url')
    globalThis.fetch = async (_url, opts = {}) => {
      if (opts.method === 'DELETE') {
        const body = JSON.parse(opts.body || '{}')
        if (body.endpoint) deletedEndpoints.push(body.endpoint)
        return new Response(JSON.stringify({ success: true }), { status: 200 })
      }
      if (opts.method === 'POST') {
        return new Response(JSON.stringify({ success: true, obunaSoni: 1 }), { status: 200 })
      }
      return new Response(JSON.stringify({ obunachimi: true, publicKey: keyB64 }), { status: 200 })
    }

    const res = await pushClient.pushgaUlan({ sessiz: true })
    assert.equal(res.ok, true)
    assert.equal(newRegSubscribed, true, 'Yangi /ilova SW da subscribe bajarilishi shart')
    assert.equal(oldRegSubscribed, false, 'Eski /ilova/kurs SW ga qayta subscribe qilinmasligi shart')
    assert.equal(oldSubUnsubbed, true, 'Yangi obuna saqlangach eski dublikat obuna bekor qilinishi shart')
    assert.deepEqual(deletedEndpoints, ['https://fcm.googleapis.com/fcm/send/eski-kurs-ep'])
  } finally {
    globalThis.window = oldWin
    Object.defineProperty(globalThis, 'navigator', { configurable: true, value: oldNav })
    globalThis.fetch = oldFetch
    globalThis.localStorage = oldLs
  }
})
