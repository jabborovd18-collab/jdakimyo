// test/ilova-kurs-p0.test.js
// Haqiqiy runtime/marshrut testlari: P0 (K-01..K-08, K4, K5, K6, J12, J14) regressiya to'plami.
import { register } from 'node:module'
import { describe, test, beforeEach, afterEach } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'

// Ikkinchi bosqich (pullik kurslar) regressiya sinovlari; amaldagi 1-bosqich test/ilova-kurs-bepul-bosqich.test.js da sukut holatda tekshiriladi.
process.env.ILOVA_BEPUL_BOSQICH = 'false'
register('./helpers/ilova-loader-hooks.mjs', import.meta.url)

const { mockState, resetMocks } = await import('./helpers/mocks/state.mjs')
const { yaratSorovLimitMock } = await import('./helpers/in-memory-sorov-limit.mjs')

const bildirishnomaMod = await import('@/lib/ilova-bildirishnoma')
const masalaRoute = await import('@/app/api/ilova/kurs/masala/route')
const duelRoute = await import('@/app/api/ilova/kurs/duel/route')
const sinovRoute = await import('@/app/api/ilova/kurs/sinov/route')
const webhookRoute = await import('@/app/api/ilova/kurs/tolov/webhook/route')
const ilovaTolovMod = await import('@/lib/ilova-tolov')
const pushClientMod = await import('@/lib/ilova-push-client')

function jsonReq(url, body, headers = {}) {
  return new Request(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...headers },
    body: JSON.stringify(body),
  })
}

describe('Batch 1A — P0 server qulashi, webhook, sinov, push va model nomlari', () => {
  const oldEnv = { ...process.env }

  beforeEach(() => {
    resetMocks()
  })

  afterEach(() => {
    process.env = { ...oldEnv }
    globalThis.fetch = oldEnv._origFetch || globalThis.fetch
  })

  test('K-01 / K5 / P5: kursObunachilarigaKreativTarqat to‘g‘ri Prisma maydonlarini (oxirgiHeartbeatAt, updatedAt) so‘raydi', async () => {
    let capturedVideoWhere = null
    let capturedMasalaWhere = null

    mockState.prisma = {
      user: {
        findMany: async () => [
          {
            id: 'u1',
            username: 'ali',
            fullName: 'Ali',
            lastActive: new Date(Date.now() - 86400000),
            notificationSettings: {},
            kursAzoliklar: [{ kursId: 'k1', holat: 'faol', tugashAt: null, sinovDarsChegarasi: null }],
            ilovaPushObunalar: [{ id: 'p1', endpoint: 'https://fcm.googleapis.com/fcm/send/x', p256dh: 'a', auth: 'b' }],
            telegramUlanish: { chatId: '12345', xabarlar: true },
          },
        ],
      },
      kursMavzuUrinish: { findMany: async () => [] },
      kursVideoKorish: {
        findMany: async (args) => {
          capturedVideoWhere = args?.where
          return []
        },
      },
      kursMasalaTopshiriq: {
        findMany: async (args) => {
          capturedMasalaWhere = args?.where
          return []
        },
      },
      kursAudioTinglash: { findMany: async () => [] },
      kursQollanmaOqish: { findMany: async () => [] },
      ilovaEslatmaLog: {
        findMany: async () => [],
        create: async ({ data }) => ({ id: 'log1', ...data }),
        update: async () => ({}),
      },
      ilovaPushObuna: { updateMany: async () => ({ count: 1 }) },
    }

    process.env.VAPID_PUBLIC_KEY = 'pub'
    process.env.VAPID_PRIVATE_KEY = 'priv'

    await bildirishnomaMod.kursObunachilarigaKreativTarqat({
      vaqtTuri: 'kechki',
      maqsad: 'bugun_kirmagan',
    })

    assert.ok(capturedVideoWhere, 'kursVideoKorish.findMany chaqirilishi shart')
    assert.equal('oxirgiKorilganAt' in capturedVideoWhere, false, 'mavjud bolmagan oxirgiKorilganAt ishlatilmasligi shart')
    assert.ok(capturedVideoWhere.oxirgiHeartbeatAt, 'oxirgiHeartbeatAt ishlatilishi shart')

    assert.ok(capturedMasalaWhere, 'kursMasalaTopshiriq.findMany chaqirilishi shart')
    assert.ok(capturedMasalaWhere.updatedAt, 'masala faolligi updatedAt boyicha qaralishi shart')
  })

  test('K-02 / K4: masala qayta_yechish oddiy o‘quvchida 500 bermaydi va tezlik oshganda 429 qaytaradi', async () => {
    const uid = `u-qayta-${Date.now()}`
    mockState.session = { user: { id: uid } }

    let deleteCalled = false
    mockState.prisma = {
      user: {
        findUnique: async () => ({ id: uid, role: 'bakalavr', isBanned: false }),
      },
      kursAzolik: {
        findMany: async () => [
          {
            id: 'a1',
            kursId: 'k1',
            holat: 'faol',
            manba: 'tolov',
            tugashAt: null,
            sinovDarsChegarasi: null,
            kurs: { id: 'k1', otaId: null, nomi: 'Kimyo', slug: 'kimyo', faol: true },
          },
        ],
      },
      kurs: {
        findMany: async () => [{ id: 'k1', otaId: null, slug: 'k1', nomi: 'Kimyo', faol: true, ketmaKet: false }],
        create: async ({ data }) => ({ id: data.slug, ...data }),
        update: async ({ data }) => data,
      },
      kursMasalaToplam: {
        findUnique: async () => ({
          id: 'toplam1',
          kursId: 'k1',
          darsRaqam: 1,
          holat: 'faol',
          kurs: { id: 'k1', faol: true },
          _count: { masalalar: 5 },
        }),
      },
      kursMasalaTopshiriq: {
        findUnique: async () => ({ id: 'top1', toplamId: 'toplam1', userId: uid, holat: 'tekshirildi', otdi: false, yashilSoni: 1 }),
        update: async () => {
          deleteCalled = true
          return {}
        },
      },
      kursMasalaNatija: {
        updateMany: async () => ({ count: 0 }),
        deleteMany: async () => ({ count: 0 }),
      },
      kursVideo: { findMany: async () => [] },
      kursQollanma: { findMany: async () => [] },
      kursMavzuTest: { findMany: async () => [] },
      ...yaratSorovLimitMock(),
    }

    const res1 = await masalaRoute.POST(
      jsonReq('http://localhost/api/ilova/kurs/masala', { amal: 'qayta_yechish', toplamId: 'toplam1' }),
    )
    assert.equal(res1.status, 200, `Birinchi qayta_yechish 200 bolishi kerak, lekin ${res1.status} keldi`)
    assert.equal(deleteCalled, true)

    // Limit 6/min oshguncha yuboramiz -> 429 berishi shart
    let oxirgiStatus = 200
    for (let i = 0; i < 7; i += 1) {
      const r = await masalaRoute.POST(
        jsonReq('http://localhost/api/ilova/kurs/masala', { amal: 'qayta_yechish', toplamId: 'toplam1' }),
      )
      oxirgiStatus = r.status
      if (oxirgiStatus === 429) break
    }
    assert.equal(oxirgiStatus, 429, 'Tezlik cheklovi oshganda 429 qaytishi shart')
  })

  test('K-03 / J14: Payme PerformTransaction (faqat params.id bilan) va Click Complete (merchant_prepare_id bilan) ishlaydi', async () => {
    process.env.PAYME_MERCHANT_KEY = 'secret:key:with:colons'
    process.env.CLICK_SECRET_KEY = 'click-secret'
    process.env.CLICK_SERVICE_ID = '55'

    const tolovStore = {
      id: 'tol1',
      userId: 'u1',
      kursId: 'k1',
      summa: 90000,
      noyobSumma: 90042,
      tranzaksiyaId: 'JDA-ORD-1',
      holat: 'kutilmoqda',
      manba: 'payme',
      tashqiTranzaksiyaId: null,
      tashqiHolat: null,
      yaratilganMs: null,
      bajarilganMs: null,
      bekorMs: null,
      bekorSabab: null,
      kurs: { id: 'k1', nomi: 'Quizlar', obunaKun: 30 },
      user: { id: 'u1', username: 'u1', fullName: 'Ali', telegramUlanish: null },
    }

    let azolikOpened = false
    let azolikCancelled = false

    mockState.prisma = {
      tolov: {
        findUnique: async ({ where }) => {
          if (where.tranzaksiyaId === tolovStore.tranzaksiyaId) return { ...tolovStore }
          if (where.tashqiTranzaksiyaId && where.tashqiTranzaksiyaId === tolovStore.tashqiTranzaksiyaId) {
            return { ...tolovStore }
          }
          if (where.id === tolovStore.id) return { ...tolovStore }
          return null
        },
        findFirst: async ({ where }) => {
          if (where?.tashqiTranzaksiyaId && where.tashqiTranzaksiyaId === tolovStore.tashqiTranzaksiyaId) {
            return { ...tolovStore }
          }
          return null
        },
        update: async ({ data }) => {
          Object.assign(tolovStore, data)
          return { ...tolovStore }
        },
        updateMany: async ({ where, data }) => {
          if (where.holat && tolovStore.holat !== where.holat) return { count: 0 }
          Object.assign(tolovStore, data)
          return { count: 1 }
        },
      },
      kursAzolik: {
        findUnique: async () => null,
        upsert: async () => {
          azolikOpened = true
          return { id: 'az1' }
        },
        updateMany: async () => {
          azolikCancelled = true
          return { count: 1 }
        },
      },
    }

    // 1. Payme CreateTransaction (kalitda ':' bor holat ham ishlashi shart!)
    const authHeader = `Basic ${Buffer.from('Paycom:secret:key:with:colons').toString('base64')}`
    const createRes = await webhookRoute.POST(
      jsonReq(
        'http://localhost/api/ilova/kurs/tolov/webhook',
        {
          id: 101,
          method: 'CreateTransaction',
          params: { id: 'pm_tx_999', time: Date.now(), amount: 9004200, account: { order_id: 'JDA-ORD-1' } },
        },
        { authorization: authHeader },
      ),
    )
    const createJson = await createRes.json()
    assert.ok(createJson.result, `Payme CreateTransaction muvaffaqiyatli bolishi kerak: ${JSON.stringify(createJson)}`)
    assert.equal(createJson.result.state, 1)

    // 2. Payme PerformTransaction — faqat params.id keladi (order_id yo'q!)
    const perfRes = await webhookRoute.POST(
      jsonReq(
        'http://localhost/api/ilova/kurs/tolov/webhook',
        { id: 102, method: 'PerformTransaction', params: { id: 'pm_tx_999' } },
        { authorization: authHeader },
      ),
    )
    const perfJson = await perfRes.json()
    assert.ok(perfJson.result, `Payme PerformTransaction order_idsiz ishlashi shart: ${JSON.stringify(perfJson)}`)
    assert.equal(perfJson.result.state, 2)
    assert.equal(azolikOpened, true, 'Payme PerformTransaction obunani ochishi shart')

    // 3. Payme CancelTransaction — obunani ham bekor qilishi shart
    const cancelRes = await webhookRoute.POST(
      jsonReq(
        'http://localhost/api/ilova/kurs/tolov/webhook',
        { id: 103, method: 'CancelTransaction', params: { id: 'pm_tx_999', reason: 5 } },
        { authorization: authHeader },
      ),
    )
    const cancelJson = await cancelRes.json()
    assert.equal(cancelJson.result?.state, -2)
    assert.equal(azolikCancelled, true)

    // 4. Click action=1 (Complete) rasmiy MD5 imzosi bilan (merchant_prepare_id bilan!)
    tolovStore.holat = 'kutilmoqda'
    tolovStore.manba = 'click'
    tolovStore.tashqiTranzaksiyaId = null
    azolikOpened = false

    const clickTx = 'clk_888'
    const serviceId = '55'
    const merchantTransId = 'JDA-ORD-1'
    const merchantPrepareId = 'tol1'
    const amount = '90042'
    const action = '1'
    const signTime = '2026-12-04 20:00:00'
    const signString = createHash('md5')
      .update(`${clickTx}${serviceId}click-secret${merchantTransId}${merchantPrepareId}${amount}${action}${signTime}`)
      .digest('hex')

    const clickRes = await webhookRoute.POST(
      new Request('http://localhost/api/ilova/kurs/tolov/webhook', {
        method: 'POST',
        headers: { 'content-type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          click_trans_id: clickTx,
          service_id: serviceId,
          click_paydoc_id: '777',
          merchant_trans_id: merchantTransId,
          merchant_prepare_id: merchantPrepareId,
          amount,
          action,
          error: '0',
          error_note: 'Success',
          sign_time: signTime,
          sign_string: signString,
        }).toString(),
      }),
    )
    const clickJson = await clickRes.json()
    assert.equal(clickJson.error, 0, `Click Complete MD5 qabul qilinishi shart: ${JSON.stringify(clickJson)}`)
    assert.ok(clickJson.merchant_confirm_id, 'Click javobida merchant_confirm_id bolishi shart')
    assert.equal(azolikOpened, true)
  })

  test('K-04 / K05: PWA SW scope "/ilova" ga moslashgan va VAPID kaliti almashganda qayta obuna qiladi', async () => {
    let registeredScope = null
    let unsubscribed = false
    let subscribedNew = false

    const fakeOldSub = {
      endpoint: 'https://fcm.googleapis.com/fcm/send/old',
      options: { applicationServerKey: new Uint8Array([1, 2, 3]).buffer },
      toJSON: () => ({ endpoint: 'https://fcm.googleapis.com/fcm/send/new', keys: { p256dh: 'p', auth: 'a' } }),
      async unsubscribe() {
        unsubscribed = true
        return true
      },
    }
    const fakeNewSub = {
      endpoint: 'https://fcm.googleapis.com/fcm/send/new',
      options: { applicationServerKey: new Uint8Array([4, 5, 6]).buffer },
      toJSON: () => ({ endpoint: 'https://fcm.googleapis.com/fcm/send/new', keys: { p256dh: 'p', auth: 'a' } }),
    }
    const fakeReg = {
      active: { state: 'activated' },
      pushManager: {
        async getSubscription() {
          return unsubscribed ? null : fakeOldSub
        },
        async subscribe() {
          subscribedNew = true
          return fakeNewSub
        },
      },
    }

    const oldWin = globalThis.window
    const oldNav = globalThis.navigator
    const oldFetch = globalThis.fetch
    try {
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
            ready: Promise.resolve(fakeReg),
            async getRegistration(scope) {
              return scope === '/ilova' ? fakeReg : null
            },
            async register(_url, opts) {
              registeredScope = opts?.scope
              return fakeReg
            },
          },
        },
      })
      const newKeyB64 = Buffer.from(new Uint8Array([4, 5, 6])).toString('base64url')
      globalThis.fetch = async (url) => {
        if (String(url).includes('/api/ilova/kurs/push')) {
          return new Response(JSON.stringify({ obunachimi: true, publicKey: newKeyB64, ulangan: false }), { status: 200 })
        }
        return new Response('{}', { status: 200 })
      }

      const res = await pushClientMod.pushgaUlan({ sessiz: true })
      assert.equal(res.ok, true)
      assert.equal(registeredScope, '/ilova', 'SW scope trailing slashsiz /ilova bolishi shart')
      assert.equal(unsubscribed, true, 'VAPID kalit ozgarganda eski obuna bekor qilinishi shart')
      assert.equal(subscribedNew, true, 'Yangi VAPID kalit bilan qayta subscribe qilinishi shart')
    } finally {
      globalThis.window = oldWin
      Object.defineProperty(globalThis, 'navigator', { configurable: true, value: oldNav })
      globalThis.fetch = oldFetch
    }
  })

  test('K-05 / K6: Faol pullik obunasi bor o‘quvchida bepul sinov rad etiladi (409) va obuna buzilmaydi', async () => {
    mockState.session = { user: { id: 'u-paid' } }
    let upsertOrUpdateCalled = false
    const futureDate = new Date(Date.now() + 25 * 86400000)

    mockState.prisma = {
      kurs: {
        findUnique: async () => ({ id: 'kurs-1', slug: 'kimyo-0-dan-1-chorak', nomi: '1-chorak', otaId: 'kat-1' }),
        findMany: async () => [],
        findFirst: async () => ({ id: 'kurs-1', slug: 'kimyo-0-dan-1-chorak', nomi: '1-chorak', otaId: 'kat-1' }),
        create: async () => ({}),
        createMany: async () => ({ count: 0 }),
        updateMany: async () => ({ count: 0 }),
      },
      user: {
        findUnique: async () => ({
          id: 'u-paid',
          username: 'paiduser',
          fullName: 'Paid User',
          role: 'bakalavr',
          isBanned: false,
          ilovaSinovBoshlandiAt: null,
          ilovaSinovTgChatId: null,
          telegramUlanish: { chatId: 'tg999', username: 'paiduser' },
        }),
        findFirst: async () => null,
        updateMany: async () => ({ count: 1 }),
      },
      ilovaSozlama: { findUnique: async () => ({ id: 'asosiy', sinovKun: 3, sinovDarsSoni: 3 }) },
      kursAzolik: {
        findFirst: async () => ({
          id: 'az-paid',
          kursId: 'kurs-1',
          holat: 'faol',
          manba: 'tolov',
          tugashAt: futureDate,
          sinovDarsChegarasi: null,
        }),
        findMany: async () => [
          {
            id: 'az-paid',
            kursId: 'kurs-1',
            holat: 'faol',
            manba: 'tolov',
            tugashAt: futureDate,
            sinovDarsChegarasi: null,
          },
        ],
        upsert: async () => {
          upsertOrUpdateCalled = true
          return {}
        },
        update: async () => {
          upsertOrUpdateCalled = true
          return {}
        },
        create: async () => {
          upsertOrUpdateCalled = true
          return {}
        },
      },
    }

    const res = await sinovRoute.POST()
    assert.equal(res.status, 409, `Pullik obunachi sinovni bossa 409 qaytarishi shart, lekin ${res.status} qaytdi`)
    assert.equal(upsertOrUpdateCalled, false, 'Pullik obuna ustiga yozilmasligi shart')
  })

  test('K-06: chekSkrinshotiniOqi Gemini 2.5 thought qismini tashlab haqiqiy JSON ni o‘qiydi', async () => {
    process.env.GEMINI_API_KEY = 'test-key'
    const oldFetch = globalThis.fetch
    try {
      globalThis.fetch = async () =>
        new Response(
          JSON.stringify({
            candidates: [
              {
                content: {
                  parts: [
                    { thought: true, text: 'Let me analyze this receipt carefully...' },
                    { text: '{"aniqlanganSumma":150042,"kartaOxiri":"1234","sanaVaqt":"2026-12-04","tranzaksiyaId":"TX1","holat":"muvaffaqiyatli","summaMos":true,"qisqaIzoh":"Mos"}' },
                  ],
                },
              },
            ],
          }),
          { status: 200 },
        )

      const res = await ilovaTolovMod.chekSkrinshotiniOqi({
        buffer: Buffer.from('fakeimg'),
        kutilganSumma: 150042,
        kartaRaqam: '8600123412341234',
      })
      assert.ok(res, 'thought qismi bolsa ham natija null bolmasligi shart')
      assert.equal(res.aniqlanganSumma, 150042)
      assert.equal(res.summaMos, true)
    } finally {
      globalThis.fetch = oldFetch
    }
  })

  test('K-07 / J12: Duel navbat rejimida raqib kirganda 1-o‘yinchiga kod va birinchiUserId bilan xabar boradi', async () => {
    mockState.session = { user: { id: 'u2', fullName: 'Botir', username: 'botir' } }
    const fakeDuel = {
      id: 'duel1',
      kod: '654321',
      kursId: 'k1',
      turi: 'navbat',
      holat: 'jarayonda',
      birinchiUserId: 'u1',
      ikkinchiUserId: 'u2',
      savollar: [{ id: 't1_a', savol: 'S1', variantlar: [], togriId: 'a', darsRaqam: 1 }],
      savolSoni: 1,
      harSavolSoniya: 45,
      birinchiJavoblar: {},
      ikkinchiJavoblar: {},
      birinchiBall: 0,
      ikkinchiBall: 0,
      birinchiSoniya: 0,
      ikkinchiSoniya: 0,
      joriyIndeks: 0,
      savolBoshlandiAt: new Date(),
      boshlanganAt: new Date(),
      birinchiUser: { id: 'u1', username: 'ali', fullName: 'Ali', avatar: null },
      ikkinchiUser: { id: 'u2', username: 'botir', fullName: 'Botir', avatar: null },
      kurs: { id: 'k1', nomi: 'Quizlar', ketmaKet: false },
    }

    mockState.prisma = {
      user: {
        findUnique: async ({ where }) => {
          if (where.id === 'u2') return { id: 'u2', role: 'bakalavr', isBanned: false }
          return {
            id: 'u1',
            isBanned: false,
            notificationSettings: {},
            kursAzoliklar: [{ holat: 'faol', manba: 'tolov', tugashAt: null, kurs: { faol: true } }],
            ilovaPushObunalar: [{ id: 'p1', endpoint: 'https://fcm.googleapis.com/fcm/send/x', p256dh: 'p', auth: 'a' }],
            telegramUlanish: { chatId: '1111', xabarlar: true },
          }
        },
      },
      kursAzolik: {
        findMany: async () => [{ id: 'a2', kursId: 'k1', holat: 'faol', manba: 'tolov', tugashAt: null, sinovDarsChegarasi: null, kurs: { id: 'k1', otaId: null, slug: 'k', nomi: 'K', faol: true } }],
      },
      kurs: { findMany: async () => [{ id: 'k1', otaId: null, slug: 'k', nomi: 'K', faol: true, ketmaKet: false }] },
      kursDuel: {
        findFirst: async () => null,
        updateMany: async () => ({ count: 1 }),
        findMany: async (args) => {
          const row = { id: 'duel1', kod: '654321', birinchiUserId: 'u1', savollar: fakeDuel.savollar }
          if (!args?.select) return [row]
          const selected = {}
          for (const [k, v] of Object.entries(args.select)) {
            if (v && k in row) selected[k] = row[k]
          }
          return [selected]
        },
        findUnique: async () => fakeDuel,
      },
      kursMavzuTest: { findMany: async () => [{ id: 't1', tartib: 1, nomi: '1-dars', majburiyVideoId: null }] },
      ilovaEslatmaLog: {
        findUnique: async () => null,
        create: async ({ data }) => ({ id: 'log1', ...data }),
        update: async () => ({}),
      },
      ilovaPushObuna: { updateMany: async () => ({ count: 1 }) },
      ...yaratSorovLimitMock(),
    }

    process.env.VAPID_PUBLIC_KEY = 'pub'
    process.env.VAPID_PRIVATE_KEY = 'priv'

    const res = await duelRoute.POST(
      jsonReq('http://localhost/api/ilova/kurs/duel', { amal: 'navbat', kursId: 'k1' }),
    )
    assert.equal(res.status, 200)
    await new Promise((r) => setTimeout(r, 30))
    assert.ok(mockState.sentWebPush.length > 0 || mockState.sentTelegram.length > 0, 'Navbat raqib kirganda 1-oyinchiga bildirishnoma ketishi shart')
  })
})
