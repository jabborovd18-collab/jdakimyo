// test/ilova-kurs-v3-regressiya.test.js
// AUDIT_HISOBOTI_V2 dagi barcha 33 ta qayta tekshiruv va regressiya bandlari uchun haqiqiy runtime testlar
import { register } from 'node:module'
import { describe, test, beforeEach, afterEach } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'

// Ikkinchi bosqich (pullik kurslar) regressiya sinovlari; amaldagi 1-bosqich test/ilova-kurs-bepul-bosqich.test.js da sukut holatda tekshiriladi.
process.env.ILOVA_BEPUL_BOSQICH = 'false'
register('./helpers/ilova-loader-hooks.mjs', import.meta.url)

const { mockState, resetMocks } = await import('./helpers/mocks/state.mjs')
const { yaratSorovLimitMock } = await import('./helpers/in-memory-sorov-limit.mjs')

const sinovRoute = await import('@/app/api/ilova/kurs/sinov/route')
const duelRoute = await import('@/app/api/ilova/kurs/duel/route')
const tolovRoute = await import('@/app/api/ilova/kurs/tolov/route')
const webhookRoute = await import('@/app/api/ilova/kurs/tolov/webhook/route')
const adminKursRoute = await import('@/app/api/admin/ilova-kurs/route')
const adminTestIdRoute = await import('@/app/api/admin/ilova-kurs/test/[id]/route')
const adminSavolBankRoute = await import('@/app/api/admin/ilova-kurs/savol-bank/route')
const testRoute = await import('@/app/api/ilova/kurs/test/route')
const authRoute = await import('@/app/api/ilova/kurs/auth/route')
const masalaRoute = await import('@/app/api/ilova/kurs/masala/route')
const adminMasalaRoute = await import('@/app/api/admin/ilova-kurs/masala/route')
const { tolovniBekorQil } = await import('@/lib/ilova-tolov')
const { testOzlashtirishHolati } = await import('@/lib/ilova-kurs')
const { xavfsizPublicHavola } = await import('@/lib/xavfsiz')
const { top5MukofotlarniHisobla } = await import('@/lib/ilova-kurs-reyting')
const { daftarRasmlariniTekshir } = await import('@/lib/ilova-masala-v1')

function makeJsonReq(url, body, method = 'POST', extraHeaders = {}) {
  return new Request(url, {
    method,
    headers: { 'content-type': 'application/json', ...extraHeaders },
    body: method === 'GET' ? undefined : JSON.stringify(body),
  })
}

describe('V3 Audit — Qayta ochilgan xatolar va integratsiya himoyasi', () => {
  const oldEnv = { ...process.env }
  const origFetch = globalThis.fetch

  beforeEach(() => {
    resetMocks()
  })

  afterEach(() => {
    process.env = { ...oldEnv }
    globalThis.fetch = origFetch
  })

  test('sinov/route.js: P2002 da 409 beradi va faol pullik obunada sinov kuymaydi', async () => {
    mockState.session = { user: { id: 'u-trial', role: 'bakalavr' } }
    let userUpdatedOnPaid = false

    mockState.prisma = {
      user: {
        findUnique: async () => ({
          id: 'u-trial',
          username: 'trial1',
          role: 'bakalavr',
          isBanned: false,
          ilovaSinovBoshlandiAt: null,
          ilovaSinovTgChatId: null,
          telegramUlanish: { chatId: '777888', username: 'trial1' },
        }),
        findFirst: async () => null,
        updateMany: async () => {
          userUpdatedOnPaid = true
          return { count: 1 }
        },
      },
      kurs: {
        findMany: async () => [],
        findFirst: async () => ({ id: 'k1', otaId: 'cat1', slug: 'kimyo-1', nomi: 'Kimyo 1', faol: true }),
        findUnique: async () => ({ id: 'k1', otaId: 'cat1', slug: 'kimyo-1', nomi: 'Kimyo 1', faol: true }),
        createMany: async () => ({ count: 0 }),
        updateMany: async () => ({ count: 0 }),
        create: async () => ({ id: 'cat1' }),
        update: async () => ({ id: 'cat1' }),
      },
      ilovaSozlama: { findUnique: async () => ({ id: 'asosiy', sinovKun: 3, sinovDarsSoni: 3 }) },
      kursAzolik: {
        findFirst: async () => ({
          id: 'paid-1',
          kursId: 'k1',
          holat: 'faol',
          manba: 'payme',
          tugashAt: new Date(Date.now() + 86400_000),
        }),
      },
    }

    const rPaid = await sinovRoute.POST(makeJsonReq('http://localhost/api/ilova/kurs/sinov', { kursId: 'k1' }))
    assert.equal(rPaid.status, 409)
    assert.equal(userUpdatedOnPaid, false, 'Faol pullik obunasi bor oquvchining trial bayrogi kuymasligi shart!')

    // Endi pullik obuna yo'q, lekin kursAzolik.upsert ichida P2002 unikal xatosi yuz berdi -> 409!
    mockState.prisma.kursAzolik.findFirst = async () => null
    mockState.prisma.kursAzolik.upsert = async () => {
      const err = new Error('Unique constraint')
      err.code = 'P2002'
      throw err
    }
    const rP2002 = await sinovRoute.POST(makeJsonReq('http://localhost/api/ilova/kurs/sinov', { kursId: 'k1' }))
    assert.equal(rP2002.status, 409, 'P2002 sinovda 500 emas 409 berishi shart')
  })

  test('duel/route.js: 3x80% ketmaKet select ishlaydi, 6-belgili kod P2002 retry qiladi va bekor kutmoqda atomik', async () => {
    mockState.session = { user: { id: 'u1', role: 'bakalavr' } }
    const xonaYakun = {
      id: 'd-ketmaket',
      kod: 'A7K9M2',
      kursId: 'k1',
      turi: 'kod',
      holat: 'yakunlandi',
      birinchiUserId: 'u1',
      ikkinchiUserId: 'u2',
      savollar: [{ id: 'dq_0', sourceTestId: 't-ket', testId: 't-ket', matn: 'S1', variantlar: [], togriId: 'a', izoh: 'Izoh' }],
      savolSoni: 1,
      harSavolSoniya: 45,
      birinchiJavoblar: {},
      ikkinchiJavoblar: {},
      birinchiBall: 1,
      ikkinchiBall: 0,
      birinchiSoniya: 5,
      ikkinchiSoniya: 10,
      joriyIndeks: 0,
      savolBoshlandiAt: new Date(Date.now() - 10_000),
      boshlanganAt: new Date(Date.now() - 20_000),
      yakunlanganAt: new Date(),
      birinchiUser: { id: 'u1', username: 'u1', fullName: 'U1', avatar: null },
      ikkinchiUser: { id: 'u2', username: 'u2', fullName: 'U2', avatar: null },
      kurs: { id: 'k1', nomi: 'K1', ketmaKet: true, otishFoiz: 80, quizKetmaKetSoni: 3 },
    }

    let urinishlar = [
      { testId: 't-ket', foiz: 90, yakunlanganVaqt: new Date('2026-12-01T01:00:00Z') },
      { testId: 't-ket', foiz: 85, yakunlanganVaqt: new Date('2026-12-01T02:00:00Z') },
      { testId: 't-ket', foiz: 70, yakunlanganVaqt: new Date('2026-12-01T03:00:00Z') },
    ]
    let yaratUrinish = 0
    let yaratilganKod = ''
    let bekorWhereHolat = null

    mockState.prisma = {
      user: { findUnique: async () => ({ id: 'u1', role: 'bakalavr', isBanned: false }) },
      kursAzolik: {
        findMany: async () => [
          { id: 'az1', kursId: 'k1', holat: 'faol', manba: 'tolov', tugashAt: null, sinovDarsChegarasi: null, kurs: { id: 'k1', otaId: null, slug: 'k1', nomi: 'K1', faol: true } },
        ],
      },
      kurs: {
        findMany: async () => [{ id: 'k1', otaId: null, slug: 'k1', nomi: 'K1', faol: true, ketmaKet: true, otishFoiz: 80, quizKetmaKetSoni: 3 }],
      },
      kursDuel: {
        findFirst: async () => null,
        findMany: async () => [],
        findUnique: async ({ where }) => {
          if (where.id === 'd-ketmaket') return { ...xonaYakun }
          if (where.id === 'd-created') {
            return {
              ...xonaYakun,
              id: 'd-created',
              kod: yaratilganKod,
              holat: 'kutmoqda',
              ikkinchiUserId: null,
              ikkinchiUser: null,
            }
          }
          if (where.id === 'd-kut') {
            return { ...xonaYakun, id: 'd-kut', holat: 'kutmoqda', ikkinchiUserId: null }
          }
          return null
        },
        updateMany: async ({ where }) => {
          if (where?.id === 'd-kut') {
            bekorWhereHolat = where.holat
            return { count: 0 } // raqib allaqachon kirgan race!
          }
          return { count: 1 }
        },
        create: async ({ data }) => {
          yaratUrinish += 1
          if (yaratUrinish === 1) {
            const e = new Error('Unique kod collision')
            e.code = 'P2002'
            throw e
          }
          yaratilganKod = data.kod
          return { id: 'd-created', ...data }
        },
      },
      kursMavzuTest: {
        findMany: async () => [
          {
            id: 't-ket',
            kursId: 'k1',
            slug: 't-ket',
            nomi: '1-dars',
            mavzuNomi: '1-dars',
            tartib: 1,
            holat: 'faol',
            boshlanishVaqti: null,
            tugashVaqti: null,
            majburiyVideoId: null,
            savolBankDanSoni: 0,
            savollar: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => ({
              id: `q${n}`,
              matn: `Savol ${n}`,
              variantlar: [{ id: 'a', matn: 'A' }, { id: 'b', matn: 'B' }],
              togriId: 'a',
            })),
          },
        ],
      },
      kursVideo: { findMany: async () => [] },
      kursVideoKorish: { findMany: async () => [] },
      kursQollanma: { findMany: async () => [] },
      kursQollanmaOqish: { findMany: async () => [] },
      kursMasalaToplam: { findMany: async () => [] },
      kursMasalaTopshiriq: { findMany: async () => [] },
      kursSavolBank: { findMany: async () => [] },
      kursMavzuUrinish: { findMany: async () => urinishlar },
      ...yaratSorovLimitMock(),
    }

    // 1. 2/3 urinishda kalit yopiq
    const r2of3 = await duelRoute.GET(makeJsonReq('http://localhost/api/ilova/kurs/duel?id=d-ketmaket', null, 'GET'))
    const d2of3 = await r2of3.json()
    assert.equal(d2of3.duel.tahlil[0].togriId, null, '2/3 ketma-ketda duel kaliti yopiq qolishi shart')

    // 2. Ketma-ket 3 ta >=80% bo'lganda kalit ochiladi!
    urinishlar = [
      { testId: 't-ket', foiz: 70, yakunlanganVaqt: new Date('2026-12-01T01:00:00Z') },
      { testId: 't-ket', foiz: 80, yakunlanganVaqt: new Date('2026-12-01T02:00:00Z') },
      { testId: 't-ket', foiz: 85, yakunlanganVaqt: new Date('2026-12-01T03:00:00Z') },
      { testId: 't-ket', foiz: 95, yakunlanganVaqt: new Date('2026-12-01T04:00:00Z') },
    ]
    const r3of3 = await duelRoute.GET(makeJsonReq('http://localhost/api/ilova/kurs/duel?id=d-ketmaket', null, 'GET'))
    const d3of3 = await r3of3.json()
    assert.equal(d3of3.duel.tahlil[0].togriId, 'a', '3x80% ketma-ketdan keyin duel kaliti ochilishi shart!')

    // 3. Yaratish 6-belgili kod + P2002 retry
    const rCreate = await duelRoute.POST(makeJsonReq('http://localhost/api/ilova/kurs/duel', { amal: 'yaratish', kursId: 'k1' }))
    assert.equal(rCreate.status, 200)
    assert.equal(yaratUrinish, 2, 'P2002 kod toqnashuvida qayta urinish qilishi shart')
    assert.match(yaratilganKod, /^[A-Z0-9]{6}$/, 'Duel kodi 6 belgili alifbo-raqamli bolishi shart')

    // 4. kutmoqda holatidagi bekor shartli holat:'kutmoqda' bilan ishlaydi
    await duelRoute.POST(makeJsonReq('http://localhost/api/ilova/kurs/duel', { amal: 'bekor', duelId: 'd-kut' }))
    assert.equal(bekorWhereHolat, 'kutmoqda')
  })

  test('tolov + webhook: SHA-256 chekHash 409, Click Prepare (-4 dublikat) va Payme CheckPerformTransaction/GetStatement', async () => {
    process.env.PAYME_MERCHANT_KEY = 'payme-secret'
    process.env.CLICK_SECRET_KEY = 'click-secret'
    process.env.CLICK_SERVICE_ID = '99'
    mockState.session = { user: { id: 'u1', role: 'bakalavr' } }

    mockState.prisma = {
      user: { findUnique: async () => ({ id: 'u1', username: 'u1', fullName: 'Ali', isBanned: false }) },
      tolov: {
        findUnique: async () => ({
          id: 'tol1',
          userId: 'u1',
          kursId: 'k1',
          summa: 100000,
          noyobSumma: 100015,
          tranzaksiyaId: 'JDA-DUP-1',
          chekRasmUrl: null,
          holat: 'kutilmoqda',
          aiTahlil: null,
          kurs: { id: 'k1', nomi: 'Kimyo' },
        }),
        findFirst: async ({ where }) => (where?.chekHash ? { id: 'tol-other' } : null),
      },
      ...yaratSorovLimitMock(),
    }

    const fakePng = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x01, 0x02, 0x03, 0x04])
    const fd = new FormData()
    fd.append('tolovId', 'tol1')
    fd.append('file', new File([fakePng], 'chek.png', { type: 'image/png' }))
    const dupRes = await tolovRoute.POST({
      url: 'http://localhost/api/ilova/kurs/tolov',
      method: 'POST',
      headers: new Headers({ 'content-type': 'multipart/form-data; boundary=z' }),
      formData: async () => fd,
    })
    assert.equal(dupRes.status, 409, 'Bir xil SHA-256 chekHash boshqa tolovda 409 berishi shart')

    // Click Prepare -> integer merchant_prepare_id & tasdiqlandi -> -4
    const clickPrep = (tolovHolat) => {
      let prepareIdSaqlandi = null
      mockState.prisma = {
        tolov: {
          findUnique: async () => ({
            id: 'tol-click',
            userId: 'u1',
            kursId: 'k1',
            summa: 100000,
            noyobSumma: 100000,
            tranzaksiyaId: 'JDA-CLK-1',
            clickPrepareId: 1001,
            holat: tolovHolat,
            tashqiTranzaksiyaId: null,
            tashqiHolat: null,
            yaratilganMs: null,
            bajarilganMs: null,
            bekorMs: null,
            kurs: { id: 'k1', nomi: 'Kimyo', obunaKun: 30 },
            user: { id: 'u1', username: 'u1', fullName: 'Ali', telegramUlanish: null },
          }),
          update: async ({ data }) => {
            prepareIdSaqlandi = data?.aiTahlil?.clickPrepareId
            return {}
          },
          updateMany: async () => ({ count: 1 }),
        },
        ...yaratSorovLimitMock(),
      }
      const signTime = '2026-12-04 12:00:00'
      // Click prepare imzosi: click_trans_id + service_id + secret + merchant_trans_id + amount + action + sign_time
      const realSign = createHash('md5')
        .update(`55599click-secretJDA-CLK-1100000.000${signTime}`)
        .digest('hex')
      return {
        req: new Request('http://localhost/api/ilova/kurs/tolov/webhook', {
          method: 'POST',
          headers: { 'content-type': 'application/x-www-form-urlencoded' },
          body: new URLSearchParams({
            click_trans_id: '555',
            service_id: '99',
            click_paydoc_id: '88',
            merchant_trans_id: 'JDA-CLK-1',
            amount: '100000.00',
            action: '0',
            error: '0',
            error_note: 'Ok',
            sign_time: signTime,
            sign_string: realSign,
          }).toString(),
        }),
        getPrep: () => prepareIdSaqlandi,
      }
    }

    const prepOk = clickPrep('kutilmoqda')
    const resPrep = await webhookRoute.POST(prepOk.req)
    const jsonPrep = await resPrep.json()
    assert.equal(jsonPrep.error, 0)
    assert.equal(Number.isInteger(Number(jsonPrep.merchant_prepare_id)), true, 'Click merchant_prepare_id butun son bolishi shart')
    assert.ok(Number(jsonPrep.merchant_prepare_id) > 0)

    const prepPaid = clickPrep('tasdiqlandi')
    const resPaid = await webhookRoute.POST(prepPaid.req)
    const jsonPaid = await resPaid.json()
    assert.equal(jsonPaid.error, -4, 'Allaqachon tasdiqlangan tolovda Click Prepare -4 qaytarishi shart')

    // Payme CheckPerformTransaction va GetStatement (Basic Auth)
    const authHeader = `Basic ${Buffer.from('Paycom:payme-secret').toString('base64')}`
    mockState.prisma = {
      tolov: {
        findUnique: async () => ({
          id: 'tol-pm',
          summa: 100000,
          noyobSumma: 100000,
          tranzaksiyaId: 'JDA-PM-1',
          holat: 'kutilmoqda',
          tashqiTranzaksiyaId: null,
        }),
        findMany: async () => [],
      },
    }
    const pmCheck = await webhookRoute.POST(
      makeJsonReq(
        'http://localhost/api/ilova/kurs/tolov/webhook',
        { id: 1, method: 'CheckPerformTransaction', params: { amount: 10000000, account: { order_id: 'JDA-PM-1' } } },
        'POST',
        { authorization: authHeader },
      ),
    )
    const pmCheckJson = await pmCheck.json()
    assert.equal(pmCheckJson.result?.allow, true)

    const pmStmt = await webhookRoute.POST(
      makeJsonReq(
        'http://localhost/api/ilova/kurs/tolov/webhook',
        { id: 2, method: 'GetStatement', params: { from: Date.now() - 60000, to: Date.now() } },
        'POST',
        { authorization: authHeader },
      ),
    )
    const pmStmtJson = await pmStmt.json()
    assert.ok(Array.isArray(pmStmtJson.result?.transactions))
  })

  test('J-07: <60% / 0 ball 1-urinishlar 24 soat otgach mukofotTekshirildi: true qilib yopiladi', async () => {
    let belgilanganIds = null
    mockState.prisma = {
      kursMavzuTest: {
        findMany: async () => [{ id: 't-low', nomi: 'Test 1' }],
      },
      kursMavzuUrinish: {
        findMany: async () => [
          {
            id: 'ur-low',
            testId: 't-low',
            userId: 'u-low',
            urinishRaqami: 1,
            holat: 'yakunlandi',
            ball: 0,
            foiz: 0,
            sarflanganSoniya: 10,
            mukofotTekshirildi: false,
            yakunlanganVaqt: new Date(Date.now() - 25 * 3600_000),
            user: { isBanned: false, role: 'bakalavr' },
          },
        ],
        updateMany: async ({ where }) => {
          belgilanganIds = where?.id?.in || where?.testId
          return { count: 1 }
        },
      },
      kursTopMukofot: {
        findMany: async () => [],
      },
    }
    await top5MukofotlarniHisobla({ testId: 't-low' })
    assert.ok(belgilanganIds, '0 ball / <60% 24h otgan urinish mukofotTekshirildi: true deb yopilishi shart')
  })

  test('Admin RBAC, savol-bank faol:true, xavfsizPublicHavola XSS va gemini-2.5-pro thinkingBudget', async () => {
    // 1. Moderator 403 checks
    mockState.session = { user: { id: 'mod1', role: 'moderator' } }
    mockState.prisma = {
      user: { findUnique: async () => ({ id: 'mod1', role: 'moderator', isBanned: false }) },
      kurs: { findMany: async () => [] },
    }
    const headers = { origin: 'http://localhost', host: 'localhost' }

    const rKursOchir = await adminKursRoute.POST(
      makeJsonReq('http://localhost/api/admin/ilova-kurs', { turi: 'kurs_ochir', id: 'k1' }, 'POST', headers),
    )
    assert.equal(rKursOchir.status, 403, 'Moderator kurs_ochir qilolmasligi shart')

    const rAzo = await adminKursRoute.POST(
      makeJsonReq('http://localhost/api/admin/ilova-kurs', { turi: 'azo_qosh', userId: 'u1', kursId: 'k1', kun: 30 }, 'POST', headers),
    )
    assert.equal(rAzo.status, 403, 'Moderator bepul/pullik obuna bera olmasligi shart')

    const rTestId = await adminTestIdRoute.GET(makeJsonReq('http://localhost/api/admin/ilova-kurs/test/t1', null, 'GET'), {
      params: Promise.resolve({ id: 't1' }),
    })
    assert.equal(rTestId.status, 403, 'Moderator test/[id] natijalarini kora olmasligi shart')

    // 2. Superadmin savol-bank GET faol: true filtri
    mockState.session = { user: { id: 'sup1', role: 'superadmin' } }
    mockState.prisma.user.findUnique = async () => ({ id: 'sup1', role: 'superadmin', isBanned: false })
    let capturedWhere = null
    mockState.prisma.kursSavolBank = {
      findMany: async ({ where }) => {
        capturedWhere = where
        return []
      },
    }
    const rBankGet = await adminSavolBankRoute.GET(makeJsonReq('http://localhost/api/admin/ilova-kurs/savol-bank', null, 'GET'))
    assert.equal(rBankGet.status, 200)
    assert.equal(capturedWhere?.faol, true, 'savol-bank GET faqat faol:true savollarni qaytarishi shart')

    // 3. XSS URL sanitizer
    assert.equal(xavfsizPublicHavola('javascript:alert(1)'), null)
    assert.equal(xavfsizPublicHavola('//evil.com/a.png'), null)
    assert.equal(xavfsizPublicHavola('https://t.me/jda_kimyo'), 'https://t.me/jda_kimyo')

    // 4. gemini-2.5-pro thinkingBudget: 0 yubormasligi shart!
    process.env.GEMINI_API_KEY = 'fake-gemini-key'
    process.env.GEMINI_MASALA_MODEL = 'gemini-2.5-pro'
    let capturedGeminiBody = null
    const oldFetch = globalThis.fetch
    globalThis.fetch = async (url, init) => {
      capturedGeminiBody = JSON.parse(init.body)
      return new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      rasmSifati: 'yaroqli',
                      masalalar: [{ yozilganRaqam: 1, mosRaqam: 1, hisobKalit: '10 g', yakuniyKalit: '10 g', yechimBor: true, yechimQadamlari: 'm = 10 g' }],
                    }),
                  },
                ],
              },
            },
          ],
        }),
        { status: 200 },
      )
    }
    try {
      await daftarRasmlariniTekshir({
        rasmlar: [{ buffer: Buffer.from('abc'), mimeType: 'image/png' }],
        savollar: [{ raqam: 1, togriKalit: '10 g' }],
        afzalProvayder: 'gemini',
        qatIyProvayder: true,
      })
    } finally {
      globalThis.fetch = oldFetch
    }
    assert.ok(capturedGeminiBody?.generationConfig)
    assert.equal(
      capturedGeminiBody.generationConfig.thinkingConfig,
      undefined,
      'gemini-2.5-pro ga thinkingBudget: 0 yuborilmasligi shart!',
    )
  })

  test('public/ilova-sw.js: VM sandbox orqali SW keshlash, 1x fetch on miss va scope nazorati', async () => {
    const swCode = readFileSync(new URL('../public/ilova-sw.js', import.meta.url), 'utf8')
    const listeners = {}
    const deletedCaches = []
    const cacheWrites = []
    const openedCacheNames = []
    let fetchCount = 0
    const focusedUrls = []
    const openedWindows = []

    const sandbox = {
      URL,
      Request,
      Response,
      Promise,
      self: {
        location: { origin: 'https://www.jdakimyo.uz' },
        registration: { scope: 'https://www.jdakimyo.uz/ilova/kurs' },
        skipWaiting: async () => {},
        clients: {
          claim: async () => {},
          matchAll: async () => [
            { url: 'https://www.jdakimyo.uz/admin/ilova-kurs', focus: async (c) => { focusedUrls.push('/admin/ilova-kurs'); return c } },
            { url: 'https://www.jdakimyo.uz/ilova/kurs?tab=markaz', focus: async () => { focusedUrls.push('/ilova/kurs'); return { postMessage: () => {} } } },
          ],
          openWindow: async (u) => openedWindows.push(u),
        },
        addEventListener: (ev, fn) => {
          listeners[ev] = fn
        },
      },
      caches: {
        keys: async () => ['jda-ilova-v1-old', 'jda-ilova-static-v4', 'jda-ilova-runtime-v4'],
        delete: async (k) => {
          deletedCaches.push(k)
          return true
        },
        open: async (name) => {
          openedCacheNames.push(name)
          return {
            addAll: async () => {},
            match: async () => null,
            put: async (req, _res) => cacheWrites.push(typeof req === 'string' ? req : req.url),
            keys: async () => [],
            delete: async () => true,
          }
        },
        match: async () => null,
      },
      fetch: async () => {
        fetchCount += 1
        return new Response('ok', { status: 200 })
      },
    }
    vm.runInNewContext(swCode, sandbox)
    assert.equal(typeof listeners.install, 'function')
    assert.equal(typeof listeners.activate, 'function')
    assert.equal(typeof listeners.fetch, 'function')
    assert.equal(typeof listeners.notificationclick, 'function')

    let waitPromise = null
    listeners.activate({ waitUntil: (p) => (waitPromise = p) })
    await waitPromise
    assert.ok(deletedCaches.includes('jda-ilova-v1-old'), 'Eski noma’lum keshlar tozalanishi shart')
    assert.ok(!deletedCaches.includes('jda-ilova-static-v4') && !deletedCaches.includes('jda-ilova-runtime-v4'))

    // /api/ sorovi SW tomonidan keshlanmasligi shart
    let apiRespond = null
    listeners.fetch({
      request: { method: 'GET', url: 'https://www.jdakimyo.uz/api/ilova/kurs/holat', destination: '', mode: 'cors' },
      respondWith: (p) => (apiRespond = p),
    })
    assert.equal(apiRespond, null, 'API sorovlari SW tomonidan ushlab qolinmasligi shart')

    // S-06: Cache-miss static asset faqat 1 marta fetch chaqiradi (SWR duplicate yo'q)
    let staticRespond = null
    const waits = []
    listeners.fetch({
      request: { method: 'GET', url: 'https://www.jdakimyo.uz/ilova/kurs/icon-192.png', destination: 'image', mode: 'cors' },
      respondWith: (p) => (staticRespond = p),
      waitUntil: (p) => waits.push(p),
    })
    await staticRespond
    await Promise.all(waits)
    assert.equal(fetchCount, 1, 'Cache-miss da faqat 1 ta fetch bajarilishi shart!')
    assert.ok(openedCacheNames.includes('jda-ilova-static-v4'))

    // notificationclick faqat /ilova/kurs ni fokuslaydi, /admin/ilova-kurs ga tegmaydi
    let clickWait = null
    listeners.notificationclick({
      notification: { close: () => {}, data: { url: '/ilova/kurs?tab=testlar' } },
      waitUntil: (p) => (clickWait = p),
    })
    await clickWait
    assert.deepEqual(focusedUrls, ['/ilova/kurs'])
    assert.equal(openedWindows.length, 0)
  })

  test('V4 Audit: S-02, S-03, S-04, K-03, K-05, P-02 runtime himoyasi', async () => {
    process.env.CLICK_SECRET_KEY = 'click-secret'
    process.env.CLICK_SERVICE_ID = '99'
    process.env.PAYME_MERCHANT_KEY = 'payme-secret'

    // 1. S-02: Expired jarayonda urinish testOzlashtirishHolati seriyasini uzadi
    const pastStart = new Date(Date.now() - 25 * 60_000)
    const st = testOzlashtirishHolati(
      [
        { urinishRaqami: 1, holat: 'yakunlandi', foiz: 90 },
        { urinishRaqami: 2, holat: 'jarayonda', boshlanganVaqt: pastStart, vaqtDaqiqa: 20 },
        { urinishRaqami: 3, holat: 'yakunlandi', foiz: 85 },
      ],
      { ketmaKet: true, otishFoiz: 80, kerakliSoni: 3 },
    )
    assert.equal(st.joriyKetmaKet, 1, 'Muddati tugagan jarayonda urinish seriyani 1 ga tushirishi shart')

    // 2. S-03: masala/route.js da yechimKorilganAt (bazada yoq yechimKorildiAt EMAS)
    const masalaSrc = readFileSync(new URL('../app/api/ilova/kurs/masala/route.js', import.meta.url), 'utf8')
    const schemaSrc = readFileSync(new URL('../prisma/schema.prisma', import.meta.url), 'utf8')
    assert.ok(!masalaSrc.includes('yechimKorildiAt'), 'masala/route.js da yechimKorildiAt qolmasligi shart!')
    assert.ok(schemaSrc.includes('yechimKorilganAt') && masalaSrc.includes('yechimKorilganAt'))

    // 3. S-04: Majburiy video ko‘rilmagan bo‘lsa test/route.js 403 qaytaradi
    mockState.session = { user: { id: 'u1', role: 'bakalavr' } }
    mockState.prisma = {
      user: { findUnique: async () => ({ id: 'u1', role: 'bakalavr', isBanned: false, ilovaSinovBoshlandiAt: null }) },
      kurs: {
        findMany: async () => [
          {
            id: 'k1',
            slug: 'kimyo-1',
            nomi: 'K1',
            otaId: null,
            ketmaKet: true,
            otishFoiz: 80,
            quizKetmaKetSoni: 3,
            faol: true,
            _count: { testlar: 1, videolar: 1, qollanmalar: 0 },
          },
        ],
        createMany: async () => ({ count: 0 }),
        updateMany: async () => ({ count: 0 }),
        create: async () => ({ id: 'c1' }),
        update: async () => ({ id: 'c1' }),
      },
      ilovaSozlama: { findUnique: async () => ({ sinovKun: 3, sinovDarsSoni: 3 }) },
      kursAzolik: {
        findMany: async () => [{ kursId: 'k1', holat: 'faol', manba: 'payme', tugashAt: null, sinovDarsChegarasi: null }],
        findFirst: async () => ({ id: 'az1', kursId: 'k1', userId: 'u1', holat: 'faol', manba: 'payme', tugashAt: null }),
      },
      kursMavzuTest: {
        findUnique: async () => ({
          id: 't1',
          kursId: 'k1',
          slug: '1-dars',
          nomi: '1-dars testi',
          holat: 'faol',
          darsRaqam: 1,
          tartib: 1,
          vaqtDaqiqa: 20,
          savolBankDanSoni: 0,
          majburiyVideoId: 'v1',
          savollar: [{ id: 'q1', matn: 'S?', variantlar: [{ id: 'a', matn: 'A' }], togriId: 'a' }],
          kurs: { id: 'k1', nomi: 'K1', ketmaKet: true, otishFoiz: 80, quizKetmaKetSoni: 3, faol: true },
        }),
        findMany: async () => [{ id: 't1', kursId: 'k1', slug: '1-dars', nomi: '1-dars testi', holat: 'faol', darsRaqam: 1, tartib: 1, majburiyVideoId: 'v1', savolBankDanSoni: 0 }],
      },
      kursVideo: { findMany: async () => [{ id: 'v1', kursId: 'k1', darsRaqam: 1, bolim: 'dars', nomi: 'Dars 1', holat: 'faol' }] },
      kursVideoKorish: { findMany: async () => [] },
      kursMavzuUrinish: { findFirst: async () => null, findMany: async () => [] },
      kursQollanma: { findMany: async () => [] },
      kursQollanmaOqish: { findMany: async () => [] },
      kursMasalaToplam: { findMany: async () => [] },
      kursMasalaTopshiriq: { findMany: async () => [] },
      kursSavolBank: { findMany: async () => [] },
    }
    const rVidLock = await testRoute.POST(makeJsonReq('http://localhost/api/ilova/kurs/test', { amal: 'boshlash', testId: 't1' }))
    assert.equal(rVidLock.status, 403, 'Majburiy video tugallanmagan test 403 berishi shart!')

    // 4. K-03: tolovniBekorQil uzaytirilgan pullik obunada faqat obunaKun ni ayiradi & Click action=1 tasdiqlanganida -4
    const kelajak60Kun = new Date(Date.now() + 60 * 86400_000)
    let yangiTugashAt = null
    let yangiHolat = null
    mockState.prisma = {
      tolov: {
        findUnique: async () => ({
          id: 'tol-ext',
          kursId: 'k1',
          userId: 'u1',
          tranzaksiyaId: 'JDA-EXT-1',
          holat: 'tasdiqlandi',
          kurs: { obunaKun: 30 },
        }),
        update: async () => ({ id: 'tol-ext', holat: 'bekor' }),
      },
      kursAzolik: {
        findUnique: async () => ({
          id: 'az1',
          holat: 'faol',
          manba: 'payme',
          tugashAt: kelajak60Kun,
          izoh: 'To‘lov #JDA-EXT-1',
        }),
        update: async ({ data }) => {
          yangiTugashAt = data.tugashAt
          yangiHolat = data.holat
          return {}
        },
      },
    }
    await tolovniBekorQil({ tolovId: 'tol-ext' })
    assert.equal(yangiHolat, 'faol', 'Avvalgi pullik kunlar qolgan bolsa obuna nofaol bolmasligi shart!')
    const qolganKun = Math.round((yangiTugashAt.getTime() - Date.now()) / 86400_000)
    assert.ok(qolganKun >= 29 && qolganKun <= 31, `Faqat 30 kun ayrilishi kerak edi, qoldi=${qolganKun}`)

    // Click parallel Complete -> -4 Already paid, Click Cancel (error < 0 -> -9) va Payme CheckTransaction / parallel PerformTransaction
    const clkCompleteSignTime = '2026-12-05 10:00:00'
    const clkCompleteSign = createHash('md5')
      .update(`77799click-secretJDA-CLK-DONE1001100000.001${clkCompleteSignTime}`)
      .digest('hex')
    mockState.prisma = {
      tolov: {
        findUnique: async () => ({
          id: 'tol-done',
          userId: 'u1',
          kursId: 'k1',
          summa: 100000,
          noyobSumma: 100000,
          tranzaksiyaId: 'JDA-CLK-DONE',
          clickPrepareId: 1001,
          holat: 'tasdiqlandi',
          tashqiHolat: 2,
          yaratilganMs: BigInt(1700000000000),
          bajarilganMs: BigInt(1700000005000),
          bekorMs: null,
          bekorSabab: null,
        }),
      },
      ...yaratSorovLimitMock(),
    }
    const rClkDup = await webhookRoute.POST(
      new Request('http://localhost/api/ilova/kurs/tolov/webhook', {
        method: 'POST',
        headers: { 'content-type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          click_trans_id: '777',
          service_id: '99',
          click_paydoc_id: '88',
          merchant_trans_id: 'JDA-CLK-DONE',
          merchant_prepare_id: '1001',
          amount: '100000.00',
          action: '1',
          error: '0',
          sign_time: clkCompleteSignTime,
          sign_string: clkCompleteSign,
        }).toString(),
      }),
    )
    assert.equal((await rClkDup.json()).error, -4, 'Parallel Click Complete -4 Already paid qaytarishi shart!')

    // Click Cancel (error < 0) -> -9 va tolovni bekor qiladi
    let clickBekorHolat = null
    const clkCancelSign = createHash('md5')
      .update(`77899click-secretJDA-CLK-WAIT1002100000.001${clkCompleteSignTime}`)
      .digest('hex')
    mockState.prisma = {
      tolov: {
        findUnique: async () => ({
          id: 'tol-clk-wait',
          userId: 'u1',
          kursId: 'k1',
          summa: 100000,
          noyobSumma: 100000,
          tranzaksiyaId: 'JDA-CLK-WAIT',
          clickPrepareId: 1002,
          holat: 'kutilmoqda',
          kurs: { obunaKun: 30 },
        }),
        update: async ({ data }) => {
          clickBekorHolat = data.holat
          return { id: 'tol-clk-wait', holat: data.holat }
        },
      },
      kursAzolik: { findUnique: async () => null, updateMany: async () => ({ count: 0 }) },
      ...yaratSorovLimitMock(),
    }
    const rClkCancel = await webhookRoute.POST(
      new Request('http://localhost/api/ilova/kurs/tolov/webhook', {
        method: 'POST',
        headers: { 'content-type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          click_trans_id: '778',
          service_id: '99',
          click_paydoc_id: '89',
          merchant_trans_id: 'JDA-CLK-WAIT',
          merchant_prepare_id: '1002',
          amount: '100000.00',
          action: '1',
          error: '-5017',
          sign_time: clkCompleteSignTime,
          sign_string: clkCancelSign,
        }).toString(),
      }),
    )
    assert.equal((await rClkCancel.json()).error, -9, 'Click Cancel error<0 da -9 qaytarishi shart!')
    assert.equal(clickBekorHolat, 'bekor')

    // Payme CheckTransaction (Basic Paycom:<PAYME_MERCHANT_KEY>)
    const paymeAuth = `Basic ${Buffer.from('Paycom:payme-secret').toString('base64')}`
    mockState.prisma = {
      tolov: {
        findUnique: async () => ({
          id: 'tol-done',
          tashqiTranzaksiyaId: 'pm-tx-1',
          holat: 'tasdiqlandi',
          tashqiHolat: 2,
          yaratilganMs: BigInt(1700000000000),
          bajarilganMs: BigInt(1700000005000),
          bekorMs: null,
          bekorSabab: null,
        }),
      },
      ...yaratSorovLimitMock(),
    }
    const rPmCheck = await webhookRoute.POST(
      makeJsonReq(
        'http://localhost/api/ilova/kurs/tolov/webhook',
        { id: 101, method: 'CheckTransaction', params: { id: 'pm-tx-1' } },
        'POST',
        { authorization: paymeAuth },
      ),
    )
    const jPmCheck = await rPmCheck.json()
    assert.equal(jPmCheck.result.state, 2)
    assert.equal(jPmCheck.result.perform_time, 1700000005000)

    // V4-P2: Payme parallel PerformTransaction poygasida idempotent state: 2 qaytaradi & umrbod obuna bekor bo'lmaydi
    let pmTopCount = 0
    mockState.prisma = {
      tolov: {
        findUnique: async () => {
          pmTopCount += 1
          if (pmTopCount <= 2) {
            return {
              id: 'tol-race',
              userId: 'u1',
              kursId: 'k1',
              tranzaksiyaId: 'JDA-RACE',
              tashqiTranzaksiyaId: 'pm-race-1',
              holat: 'kutilmoqda',
              tashqiHolat: 1,
              yaratilganMs: BigInt(Date.now() - 1000),
              bajarilganMs: null,
              kurs: { id: 'k1', nomi: 'K1', obunaKun: 30 },
              user: { id: 'u1', username: 'u1', fullName: 'Ali', telegramUlanish: null },
            }
          }
          return {
            id: 'tol-race',
            holat: 'tasdiqlandi',
            tashqiHolat: 2,
            bajarilganMs: BigInt(1700000009000),
          }
        },
        updateMany: async () => ({ count: 0 }),
      },
      ...yaratSorovLimitMock(),
    }
    const rPmRace = await webhookRoute.POST(
      makeJsonReq(
        'http://localhost/api/ilova/kurs/tolov/webhook',
        { id: 102, method: 'PerformTransaction', params: { id: 'pm-race-1' } },
        'POST',
        { authorization: paymeAuth },
      ),
    )
    const jPmRace = await rPmRace.json()
    assert.equal(jPmRace.result?.state, 2, 'Parallel PerformTransaction poygasida idempotent state: 2 qaytishi shart!')

    let umrbodBekorUrinildi = false
    mockState.prisma = {
      tolov: {
        findUnique: async () => ({
          id: 'tol-life',
          kursId: 'k1',
          userId: 'u1',
          tranzaksiyaId: 'JDA-LIFE',
          holat: 'tasdiqlandi',
          kurs: { obunaKun: 30 },
        }),
        update: async () => ({ id: 'tol-life', holat: 'bekor' }),
      },
      kursAzolik: {
        findUnique: async () => ({
          id: 'az-life',
          holat: 'faol',
          manba: 'payme',
          tugashAt: null,
          izoh: 'To‘lov #JDA-LIFE',
        }),
        update: async () => {
          umrbodBekorUrinildi = true
          return {}
        },
      },
    }
    await tolovniBekorQil({ tolovId: 'tol-life' })
    assert.equal(umrbodBekorUrinildi, false, 'tugashAt === null bolgan umrbod obuna bekor qilinmasligi shart!')

    // 5. K-05 & V4-J9: sinov cross-course HAQIQATDAN $transaction ichida pullik_bor & muddati o'tgan azolik upsert=200
    mockState.session = { user: { id: 'u-exp', role: 'bakalavr' } }
    let crossCourseUserUpdated = false
    let txEntered = false
    const crossMock = {
      user: {
        findUnique: async () => ({
          id: 'u-exp',
          username: 'exp1',
          role: 'bakalavr',
          isBanned: false,
          ilovaSinovBoshlandiAt: null,
          ilovaSinovTgChatId: null,
          telegramUlanish: { chatId: '999000', username: 'exp1' },
        }),
        findFirst: async () => null,
        updateMany: async () => {
          crossCourseUserUpdated = true
          return { count: 1 }
        },
      },
      kurs: {
        findMany: async () => [],
        findFirst: async () => ({ id: 'k-target', otaId: 'c1', slug: 'kimyo-target', nomi: 'Target', faol: true }),
        findUnique: async () => ({ id: 'k-target', otaId: 'c1', slug: 'kimyo-target', nomi: 'Target', faol: true }),
        createMany: async () => ({ count: 0 }),
        updateMany: async () => ({ count: 0 }),
        create: async () => ({ id: 'c1' }),
        update: async () => ({ id: 'c1' }),
      },
      ilovaSozlama: { findUnique: async () => ({ id: 'asosiy', sinovKun: 3, sinovDarsSoni: 3 }) },
      kursAzolik: {
        findFirst: async ({ where }) => {
          // Tashqaridagi sinovHuquqiniTekshir (!where?.kurs) null qaytaradi; faqat $transaction ichidagi where.kurs bor chaqiruv paid-other topadi
          if (where?.manba?.not === 'trial' && where?.kurs) {
            return { id: 'paid-other', kursId: 'k-other', holat: 'faol', manba: 'payme' }
          }
          return null
        },
      },
      $transaction: async (fn) => {
        txEntered = true
        return fn(crossMock)
      },
    }
    mockState.prisma = crossMock
    const rSinovCross = await sinovRoute.POST(makeJsonReq('http://localhost/api/ilova/kurs/sinov', { kursId: 'k-target' }))
    assert.equal(txEntered, true, 'Cross-course tekshiruv $transaction ichigacha kirishi shart!')
    assert.equal(rSinovCross.status, 409, 'Boshqa kursda pullik obuna bolsa sinov 409 berishi shart!')
    assert.equal(crossCourseUserUpdated, false, 'Pullik obunali userda trial kuymasligi shart!')

    let upsertQilindi = false
    mockState.prisma = {
      user: {
        findUnique: async () => ({
          id: 'u-exp',
          username: 'exp1',
          role: 'bakalavr',
          isBanned: false,
          ilovaSinovBoshlandiAt: null,
          ilovaSinovTgChatId: null,
          telegramUlanish: { chatId: '999000', username: 'exp1' },
        }),
        findFirst: async () => null,
        updateMany: async () => ({ count: 1 }),
      },
      kurs: {
        findMany: async () => [],
        findFirst: async () => ({ id: 'k1', otaId: 'c1', slug: 'kimyo-1', nomi: 'Kimyo 1', faol: true }),
        findUnique: async () => ({ id: 'k1', otaId: 'c1', slug: 'kimyo-1', nomi: 'Kimyo 1', faol: true }),
        createMany: async () => ({ count: 0 }),
        updateMany: async () => ({ count: 0 }),
        create: async () => ({ id: 'c1' }),
        update: async () => ({ id: 'c1' }),
      },
      ilovaSozlama: { findUnique: async () => ({ id: 'asosiy', sinovKun: 3, sinovDarsSoni: 3 }) },
      kursAzolik: {
        findFirst: async ({ where }) => {
          // Muddati tugagan eski trial qatori faol pullik sifatida hisoblanmaydi
          if (where?.manba?.not === 'trial') return null
          return { id: 'az-expired', kursId: 'k1', userId: 'u-exp', holat: 'muddati_tugadi', manba: 'trial', tugashAt: new Date(Date.now() - 86400_000) }
        },
        upsert: async () => {
          upsertQilindi = true
          return { id: 'az-new', tugashAt: new Date(Date.now() + 3 * 86400_000) }
        },
      },
    }
    const rSinovOk = await sinovRoute.POST(makeJsonReq('http://localhost/api/ilova/kurs/sinov', { kursId: 'k1' }))
    assert.equal(rSinovOk.status, 200)
    assert.equal(upsertQilindi, true)

    // 6. V4-J1 / P-02: Yoq va mavjud emailda bir xil kalitlar va xabar (account enumeration yoq)
    process.env.RESEND_API_KEY = 're_test_key'
    process.env.POCHTA_FROM = 'noreply@jdakimyo.uz'
    globalThis.fetch = async () => new Response(JSON.stringify({ id: 'email-1' }), { status: 200 })
    mockState.session = null
    mockState.prisma = {
      user: { findFirst: async () => null, findUnique: async () => null },
      sorovLimit: {
        deleteMany: async () => ({ count: 0 }),
        upsert: async () => ({ urinishSoni: 1, oynaBoshi: new Date() }),
      },
    }
    const rFakeOtp = await authRoute.POST(
      makeJsonReq('http://localhost/api/ilova/kurs/auth', { amal: 'email_kod_yubor', email: 'yoq-odam@example.com' }),
    )
    assert.equal(rFakeOtp.status, 200)
    const jFake = await rFakeOtp.json()
    assert.match(String(jFake.token || ''), /^[0-9a-f]{32}$/, 'yoq emailga 32-hex fake token qaytishi shart!')

    mockState.prisma = {
      user: {
        findFirst: async () => ({ id: 'u-real', fullName: 'Ali', username: 'ali', email: 'bor@example.com', isBanned: false }),
        findUnique: async () => null,
      },
      ilovaKirishKod: {
        updateMany: async () => ({ count: 0 }),
        create: async ({ data }) => ({ id: 'ik-1', ...data }),
      },
      sorovLimit: {
        deleteMany: async () => ({ count: 0 }),
        upsert: async () => ({ urinishSoni: 1, oynaBoshi: new Date() }),
      },
    }
    const rRealOtp = await authRoute.POST(
      makeJsonReq('http://localhost/api/ilova/kurs/auth', { amal: 'email_kod_yubor', email: 'bor@example.com' }),
    )
    assert.equal(rRealOtp.status, 200)
    const jReal = await rRealOtp.json()
    assert.deepEqual(Object.keys(jFake).sort(), Object.keys(jReal).sort(), 'Mavjud va yoq email javob kalitlari bir xil bolishi shart!')
    assert.equal(jFake.xabar, jReal.xabar, 'Mavjud va yoq email xabar matni bir xil bolishi shart!')

    // 7. V4-J9: duel/route.js 2-o'yinchi majburiy video ko'rilmaganda 403, ko'rilgach 200
    mockState.session = { user: { id: 'u2', role: 'bakalavr' } }
    let u2VideoKorilgan = false
    let duelUlandi = false
    const xonaKutmoqda = {
      id: 'd-vlock',
      kod: 'VLOCK2',
      kursId: 'k1',
      turi: 'kod',
      holat: 'kutmoqda',
      birinchiUserId: 'u1',
      ikkinchiUserId: null,
      savollar: [{ id: 'dq1', sourceTestId: 't-vid', testId: 't-vid', matn: 'S1', variantlar: [{ id: 'a', matn: 'A' }], togriId: 'a' }],
      savolSoni: 1,
      harSavolSoniya: 45,
      birinchiJavoblar: {},
      ikkinchiJavoblar: {},
      kurs: { id: 'k1', nomi: 'K1', ketmaKet: false, otishFoiz: 80, quizKetmaKetSoni: 3 },
      birinchiUser: { id: 'u1', username: 'u1', fullName: 'U1' },
      ikkinchiUser: { id: 'u2', username: 'u2', fullName: 'U2' },
    }
    mockState.prisma = {
      user: { findUnique: async () => ({ id: 'u2', role: 'bakalavr', isBanned: false }) },
      kurs: {
        findMany: async () => [{ id: 'k1', slug: 'kimyo-1', nomi: 'K1', ketmaKet: false, otishFoiz: 80, quizKetmaKetSoni: 3 }],
      },
      kursAzolik: {
        findMany: async () => [{
          id: 'az2',
          kursId: 'k1',
          userId: 'u2',
          holat: 'faol',
          manba: 'payme',
          tugashAt: null,
          sinovDarsChegarasi: null,
          kurs: { id: 'k1', slug: 'kimyo-1', nomi: 'K1', faol: true, otaId: 'cat1', ketmaKet: false, otishFoiz: 80, quizKetmaKetSoni: 3 },
        }],
      },
      kursDuel: {
        findFirst: async () => null,
        findUnique: async () => ({
          ...xonaKutmoqda,
          holat: duelUlandi ? 'jarayonda' : 'kutmoqda',
          ikkinchiUserId: duelUlandi ? 'u2' : null,
        }),
        updateMany: async () => {
          duelUlandi = true
          return { count: 1 }
        },
      },
      kursMavzuTest: {
        findMany: async () => [{ id: 't-vid', kursId: 'k1', slug: 'dars-1', nomi: '1-dars', tartib: 1, darsRaqam: 1, majburiyVideoId: 'v-maj', testTuri: 'oddiy' }],
      },
      kursVideo: {
        findMany: async () => [{ id: 'v-maj', kursId: 'k1', darsRaqam: 1, bolim: 'usul', nomi: 'Video 1', holat: 'faol', majburiyKorish: true }],
      },
      kursVideoKorish: {
        findMany: async () => (u2VideoKorilgan ? [{ videoId: 'v-maj', tugallandi: true }] : []),
      },
      kursMavzuUrinish: { findMany: async () => [] },
      kursQollanma: { findMany: async () => [] },
      kursQollanmaOqish: { findMany: async () => [] },
      kursMasalaToplam: { findMany: async () => [] },
      kursMasalaTopshiriq: { findMany: async () => [] },
      kursReyting: { findUnique: async () => ({ ochko: 0 }) },
      ...yaratSorovLimitMock(),
    }
    const rDuelLock = await duelRoute.POST(makeJsonReq('http://localhost/api/ilova/kurs/duel', { amal: 'qoshilish', kod: 'VLOCK2' }))
    assert.equal(rDuelLock.status, 403, '2-oyinchi majburiy videoni kormagan bolsa duelga kira olmasligi shart!')
    u2VideoKorilgan = true
    const rDuelOpen = await duelRoute.POST(makeJsonReq('http://localhost/api/ilova/kurs/duel', { amal: 'qoshilish', kod: 'VLOCK2' }))
    assert.equal(rDuelOpen.status, 200, 'Majburiy video tugallangach 2-oyinchi duelga kira olishi shart!')

    // 8. V4-J9: masala/route.js yechim_och yechimKorilganAt ustunini yozadi (yechimKorildiAt EMAS)
    mockState.session = { user: { id: 'u1', role: 'bakalavr' } }
    let natijaUpsertArg = null
    mockState.prisma = {
      $transaction: async fn => fn(mockState.prisma),
      user: { findUnique: async () => ({ id: 'u1', role: 'bakalavr', isBanned: false }) },
      kurs: { findMany: async () => [{ id: 'k1', slug: 'k1', nomi: 'K1', ketmaKet: false, otishFoiz: 80, quizKetmaKetSoni: 3 }] },
      kursAzolik: {
        findMany: async () => [{
          id: 'az1',
          kursId: 'k1',
          userId: 'u1',
          holat: 'faol',
          manba: 'payme',
          tugashAt: null,
          kurs: { id: 'k1', slug: 'k1', nomi: 'K1', faol: true, otaId: 'cat1', ketmaKet: false, otishFoiz: 80, quizKetmaKetSoni: 3 },
        }],
      },
      kursMasalaToplam: { findUnique: async () => ({ id: 'top1', kursId: 'k1', darsRaqam: 1, masalaSoni: 30, holat: 'faol' }) },
      kursMasalaSavol: {
        findUnique: async () => ({ id: 'sav1', toplamId: 'top1', raqam: 1, daftarYechimRasmUrl: '/r.png', daftarYechimMatn: 'Yechim', namunaMasalasi: null }),
      },
      kursMasalaTopshiriq: {
        findUnique: async () => ({ id: 'td1', holat: 'tekshirildi', providerMeta: { urinishlar: { 1: 3 } }, natijalar: [{ rang: 'xato_yechilgan', yechimKorildi: false }] }),
        update: async () => ({ id: 'td1', toplamId: 'top1', userId: 'u1' }),
      },
      kursMasalaNatija: {
        upsert: async (args) => {
          natijaUpsertArg = args
          return { id: 'mn1' }
        },
      },
      kursMavzuTest: { findMany: async () => [] },
      kursMavzuUrinish: { findMany: async () => [] },
      kursVideo: { findMany: async () => [] },
      kursVideoKorish: { findMany: async () => [] },
      kursQollanma: { findMany: async () => [] },
      kursQollanmaOqish: { findMany: async () => [] },
    }
    const rYechim = await masalaRoute.POST(makeJsonReq('http://localhost/api/ilova/kurs/masala', { amal: 'yechim_och', toplamId: 'top1', raqam: 1 }))
    assert.equal(rYechim.status, 200)
    assert.ok(natijaUpsertArg?.create?.yechimKorilganAt instanceof Date, 'yechimKorilganAt Date yozilishi shart!')
    assert.ok(natijaUpsertArg?.update?.yechimKorilganAt instanceof Date)
    assert.equal(natijaUpsertArg?.create?.yechimKorildiAt, undefined)
    assert.equal(natijaUpsertArg?.update?.yechimKorildiAt, undefined)

    // 9. V4-J9: Service Worker RUNTIME_CACHE 80 ta LRU cheklovi runtime VM testi
    const swSrc = readFileSync('public/ilova-sw.js', 'utf8')
    const storeMap = new Map()
    const makeStore = (name) => {
      if (!storeMap.has(name)) storeMap.set(name, new Map())
      const m = storeMap.get(name)
      return {
        keys: async () => [...m.keys()],
        match: async (req) => m.get(req.url) || null,
        put: async (req, res) => { m.set(req.url, res) },
        delete: async (req) => m.delete(typeof req === 'string' ? req : req.url),
        addAll: async () => {},
      }
    }
    const listeners = {}
    class MockRes {
      constructor(body, init = {}) { this.body = body; this.status = init.status ?? 200 }
      clone() { return new MockRes(this.body, { status: this.status }) }
    }
    vm.runInNewContext(swSrc, {
      self: {
        location: { origin: 'https://jdakimyo.uz' },
        addEventListener: (ev, fn) => { listeners[ev] = fn },
        skipWaiting: () => {},
        clients: { claim: () => Promise.resolve() },
      },
      caches: { open: async (name) => makeStore(name), keys: async () => [], delete: async () => true },
      fetch: async () => new MockRes('ok', { status: 200 }),
      Response: MockRes,
      URL,
      Promise,
    })
    const swFetch = async (url) => {
      const waitList = []
      let respPromise = null
      listeners.fetch({
        request: { method: 'GET', mode: 'no-cors', url },
        respondWith: (p) => { respPromise = p },
        waitUntil: (p) => { waitList.push(p) },
      })
      await respPromise
      await Promise.all(waitList)
    }
    // Avval 80 ta asset keshlanadi
    for (let i = 0; i < 80; i += 1) {
      await swFetch(`https://jdakimyo.uz/_next/static/chunk-${i}.js`)
    }
    // chunk-0.js ga cache-hit: LRU bo'lgani uchun ro'yxat oxiriga (MRU) ko'chishi shart
    await swFetch('https://jdakimyo.uz/_next/static/chunk-0.js')
    // Yana 5 ta yangi asset kelganda chunk-0.js emas, chunk-1..chunk-5 ochirilishi shart
    for (let i = 80; i < 85; i += 1) {
      await swFetch(`https://jdakimyo.uz/_next/static/chunk-${i}.js`)
    }
    const rtKeys = [...storeMap.get('jda-ilova-runtime-v4').keys()]
    assert.equal(rtKeys.length, 80, `RUNTIME_CACHE 80 tadan oshmasligi shart, hozir=${rtKeys.length}`)
    assert.equal(rtKeys.includes('https://jdakimyo.uz/_next/static/chunk-0.js'), true, 'Cache-hit qilingan chunk-0.js LRU yangilanishi tufayli saqlanishi shart!')
    assert.equal(rtKeys.includes('https://jdakimyo.uz/_next/static/chunk-1.js'), false, 'Eng eski LRU kalit chunk-1.js ochirilishi shart!')
    assert.equal(rtKeys.includes('https://jdakimyo.uz/_next/static/chunk-84.js'), true)

    // 10. V4-P1: admin/ilova-kurs/masala POST binafshaMax=0 ni saqlab qoladi
    mockState.session = { user: { id: 'admin1', role: 'superadmin' } }
    let saqlanganBinafsha = null
    mockState.prisma = {
      user: { findUnique: async () => ({ id: 'admin1', role: 'superadmin', isBanned: false }) },
      kurs: { findUnique: async () => ({ id: 'k1', slug: 'kimyo-1' }) },
      kursMasalaToplam: {
        create: async ({ data }) => {
          saqlanganBinafsha = data.binafshaMax
          return { id: 'top-zero', ...data }
        },
      },
    }
    const fdZero = new FormData()
    fdZero.set('kursId', 'k1')
    fdZero.set('nomi', '0 binafsha test')
    fdZero.set('binafshaMax', '0')
    const rAdminMasala = await adminMasalaRoute.POST(
      new Request('http://localhost/api/admin/ilova-kurs/masala', {
        method: 'POST',
        headers: { origin: 'http://localhost', host: 'localhost' },
        body: fdZero,
      }),
    )
    assert.equal(rAdminMasala.status, 200)
    assert.equal(saqlanganBinafsha, 0, 'binafshaMax=0 saqlanishi shart (4 ga tushmasin)!')
  })
})
