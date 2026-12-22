// test/ilova-kurs-xavfsizlik.test.js
// Haqiqiy runtime/marshrut testlari: Xavfsizlik, RBAC, IDOR, SSRF, XSS, Vandalizm (K-13..K-17, K3, J7, P7)
import { register } from 'node:module'
import { describe, test, beforeEach } from 'node:test'
import assert from 'node:assert/strict'

// Ikkinchi bosqich (pullik kurslar) regressiya sinovlari; amaldagi 1-bosqich test/ilova-kurs-bepul-bosqich.test.js da sukut holatda tekshiriladi.
process.env.ILOVA_BEPUL_BOSQICH = 'false'
register('./helpers/ilova-loader-hooks.mjs', import.meta.url)

const { mockState, resetMocks } = await import('./helpers/mocks/state.mjs')
const { yaratSorovLimitMock } = await import('./helpers/in-memory-sorov-limit.mjs')
const qollanmaRoute = await import('@/app/api/ilova/kurs/qollanma/route')
const audioRoute = await import('@/app/api/ilova/kurs/audio/route')
const adminTolovRoute = await import('@/app/api/admin/ilova-kurs/tolov/route')
const adminBildirishnomaRoute = await import('@/app/api/admin/ilova-kurs/bildirishnoma/route')
const adminIlovaRoute = await import('@/app/api/admin/ilova-kurs/route')
const pushRoute = await import('@/app/api/ilova/kurs/push/route')
const adminAudioRoute = await import('@/app/api/admin/ilova-kurs/audio/route')
const duelRoute = await import('@/app/api/ilova/kurs/duel/route')
const ilovaTolovMod = await import('@/lib/ilova-tolov')
const kursAuthMod = await import('@/lib/ilova-kurs-auth')
const daraxtMod = await import('@/lib/ilova-daraxt')
const kursMod = await import('@/lib/ilova-kurs')

function jsonReq(url, body, method = 'POST', extraHeaders = {}) {
  return new Request(url, {
    method,
    headers: { 'content-type': 'application/json', ...extraHeaders },
    body: method === 'GET' ? undefined : JSON.stringify(body),
  })
}

describe('Batch 1C — Xavfsizlik, RBAC, Vandalizm, Auth, SSRF, IDOR (Red -> Green)', () => {
  beforeEach(() => {
    resetMocks()
  })

  test('K-13 / K3: O‘quvchi KursQollanma.betlarSoni va KursAudio.davomiylikSoniya ni global o‘zgartira olmaydi', async () => {
    mockState.session = { user: { id: 'u1', role: 'bakalavr' } }
    let qollanmaUpdated = false
    let audioUpdated = false

    mockState.prisma = {
      user: { findUnique: async () => ({ id: 'u1', role: 'bakalavr', isBanned: false }) },
      kursAzolik: {
        findMany: async () => [
          {
            id: 'a1',
            kursId: 'k1',
            holat: 'faol',
            manba: 'tolov',
            tugashAt: null,
            sinovDarsChegarasi: null,
            kurs: { id: 'k1', otaId: null, slug: 'kimyo', nomi: 'Kimyo', faol: true },
          },
        ],
      },
      kurs: {
        findMany: async () => [{ id: 'k1', otaId: null, slug: 'kimyo', nomi: 'Kimyo', faol: true, ketmaKet: false }],
        create: async ({ data }) => ({ id: data.slug, ...data }),
        update: async ({ data }) => data,
      },
      kursQollanma: {
        findUnique: async () => ({
          id: 'q1',
          kursId: 'k1',
          darsRaqam: 1,
          holat: 'faol',
          betlarSoni: 12,
          minOqishSoniya: 120,
          majburiy: true,
        }),
        findMany: async () => [],
        update: async () => {
          qollanmaUpdated = true
          return {}
        },
      },
      kursAudio: {
        findUnique: async () => ({
          id: 'aud1',
          kursId: 'k1',
          darsRaqam: 1,
          holat: 'faol',
          davomiylikSoniya: null,
          kurs: { faol: true },
        }),
        update: async () => {
          audioUpdated = true
          return {}
        },
      },
      kursAudioTinglash: {
        findUnique: async () => null,
        upsert: async ({ create }) => create,
      },
      kursVideo: { findMany: async () => [] },
      kursVideoKorish: { findMany: async () => [] },
      kursQollanmaOqish: {
        findUnique: async () => null,
        findMany: async () => [],
        upsert: async ({ create }) => create,
        create: async ({ data }) => data,
        updateMany: async () => ({ count: 1 }),
      },
      kursMavzuTest: { findMany: async () => [] },
      kursMavzuUrinish: { findMany: async () => [] },
      kursMasalaToplam: { findMany: async () => [] },
      kursMasalaTopshiriq: { findMany: async () => [] },
    }

    const rQ = await qollanmaRoute.POST(
      jsonReq('http://localhost/api/ilova/kurs/qollanma', {
        qollanmaId: 'q1',
        oxirgiBet: 2000,
        betlarSoni: 2000,
      }),
    )
    assert.equal(rQ.status, 200, 'qollanmaRoute.POST muvaffaqiyatli 200 qaytarishi shart!')
    assert.equal(qollanmaUpdated, false, 'Oquvchi KursQollanma.betlarSoni ni ozgartira olmasligi shart!')

    const rA = await audioRoute.POST(
      jsonReq('http://localhost/api/ilova/kurs/audio', {
        audioId: 'aud1',
        oxirgiSoniya: 5,
        jamiSoniya: 99999,
      }),
    )
    assert.equal(rA.status, 200, 'audioRoute.POST muvaffaqiyatli 200 qaytarishi shart!')
    assert.equal(audioUpdated, false, 'Oquvchi KursAudio.davomiylikSoniya ni ozgartira olmasligi shart!')
  })

  test('K-14: Moderator moliya, karta sozlama, a’zolik, bot va tolovniQarorQil ga kira olmaydi (403)', async () => {
    mockState.session = { user: { id: 'mod1', role: 'moderator' } }
    mockState.prisma = {
      user: { findUnique: async () => ({ id: 'mod1', role: 'moderator', isBanned: false }) },
      kurs: { findMany: async () => [], create: async ({ data }) => ({ id: data.slug, ...data }), update: async ({ data }) => data },
      tolov: { findMany: async () => [] },
      ilovaSozlama: { upsert: async () => ({}) },
      auditLog: { create: async () => ({}) },
    }

    const rTolovGet = await adminTolovRoute.GET(jsonReq('http://localhost/api/admin/ilova-kurs/tolov', null, 'GET'))
    assert.equal(rTolovGet.status, 403, 'Moderator tolov royxatini kora olmasligi shart')

    const rTolovPost = await adminTolovRoute.POST(jsonReq('http://localhost/api/admin/ilova-kurs/tolov', { tolovId: 't1', qaror: 'tasdiqlash' }))
    assert.equal(rTolovPost.status, 403, 'Moderator tolovni tasdiqlay olmasligi shart')

    const rBotPost = await adminBildirishnomaRoute.POST(
      jsonReq('http://localhost/api/admin/ilova-kurs/bildirishnoma', { maqsad: 'barcha' }, 'POST', {
        origin: 'http://localhost',
        host: 'localhost',
      }),
    )
    assert.equal(rBotPost.status, 403, 'Moderator ommaviy bildirishnoma yubora olmasligi shart')

    const rKarta = await adminIlovaRoute.POST(
      jsonReq(
        'http://localhost/api/admin/ilova-kurs',
        { turi: 'sozlama_saqla', tolovKartaRaqam: '8600999988887777' },
        'POST',
        { origin: 'http://localhost', host: 'localhost' },
      ),
    )
    assert.equal(rKarta.status, 403, 'Moderator karta raqamini ozgartira olmasligi shart')

    const failClosed = await ilovaTolovMod.tolovniQarorQil({ tolovId: 't1', adminRole: 'moderator' })
    assert.equal(failClosed.ok, false, 'tolovniQarorQil moderatorga rad etishi shart')
    const failOmitted = await ilovaTolovMod.tolovniQarorQil({ tolovId: 't1' })
    assert.equal(failOmitted.ok, false, 'adminRole berilmaganda fail-closed rad etishi shart')
  })

  test('K-15: @telegram.jdakimyo.uz bilan royxatdan otish taqiqlanadi va emailVerified null qoladi', async () => {
    let createdUserData = null
    mockState.prisma = {
      user: {
        findFirst: async () => null,
        findUnique: async () => null,
        create: async ({ data }) => {
          createdUserData = data
          return { id: 'u-new', ...data }
        },
      },
      ilovaKirishKod: {
        create: async () => ({ id: 'kod1' }),
      },
    }

    const tgTakeoverAttempt = await kursAuthMod.ilovaRoyxatdanOt({
      fullName: 'Xaker',
      username: 'xaker_tg1',
      email: 'tg_987654321@telegram.jdakimyo.uz',
      password: 'Password123!',
    })
    assert.equal(tgTakeoverAttempt.ok, false, '@telegram.jdakimyo.uz bilan royxat otmasligi shart!')

    const normalReg = await kursAuthMod.ilovaRoyxatdanOt({
      fullName: 'Oquvchi',
      username: 'oquvchi_1',
      email: 'oquvchi@example.com',
      password: 'Password123!',
    })
    assert.equal(normalReg.ok, true)
    assert.equal(createdUserData.emailVerified, null, 'Tasdiqlanmagan royxatda emailVerified null qolishi shart!')
  })

  test('K-16 / P7: Push SSRF (arbitrary HTTPS), audio SSRF (169.254.169.254) va //evil.com XSS bloklanadi', async () => {
    mockState.session = { user: { id: 'u1', role: 'superadmin' } }
    mockState.prisma = {
      user: {
        findUnique: async () => ({
          id: 'u1',
          role: 'superadmin',
          isBanned: false,
          kursAzoliklar: [],
          _count: { ilovaPushObunalar: 0 },
        }),
      },
      ilovaPushObuna: { upsert: async () => ({}), count: async () => 0 },
      kurs: { findUnique: async () => ({ id: 'k1', faol: true }) },
      kursAudio: { create: async () => ({ id: 'a1' }) },
    }

    const ssrfPush = await pushRoute.POST(
      jsonReq('http://localhost/api/ilova/kurs/push', {
        amal: 'obuna',
        subscription: {
          endpoint: 'https://evil-attacker.example.com/steal',
          keys: { p256dh: '12345678901234567890', auth: '1234567890' },
        },
      }),
    )
    assert.equal(ssrfPush.status, 400, 'Begona push endpoint SSRF bloklanishi shart')

    // Origin/Host bo'lmagan admin POST so'rovi fail-closed 403 CSRF berishi shart
    const csrfBlocked = await adminAudioRoute.POST(
      jsonReq('http://localhost/api/admin/ilova-kurs/audio', {
        amal: 'yarat',
        kursId: 'k1',
        nomi: 'CSRF Test',
        manbaTuri: 'url',
        audioUrl: 'https://cdn.example.com/a.mp3',
      }),
    )
    assert.equal(csrfBlocked.status, 403, 'Origin/Host yoq admin POST CSRF 403 berishi shart')

    const ssrfAudio = await adminAudioRoute.POST(
      jsonReq(
        'http://localhost/api/admin/ilova-kurs/audio',
        {
          amal: 'yarat',
          kursId: 'k1',
          nomi: 'SSRF Test',
          manbaTuri: 'url',
          audioUrl: 'http://169.254.169.254/latest/meta-data/',
        },
        'POST',
        { origin: 'http://localhost', host: 'localhost' },
      ),
    )
    assert.equal(ssrfAudio.status, 400, 'Ichki IP/metadata audioUrl bloklanishi shart')

    // //evil.com va javascript:url ham rad etiladi
    const normEvil = kursMod.savollarniNormallashtir([
      {
        savol: 'S1',
        rasmUrl: '//evil.com/x.png',
        variantlar: ['A', 'B'],
        togri: 'a',
      },
    ])
    assert.equal(normEvil.savollar[0].rasmUrl, null, 'Protokolsiz //evil.com havola rad etilishi shart')
  })

  test('K-17: Trial/Audio obunachisi quiz/masalani bepul ocholmaydi, qulflangan PDF 403 beradi va begona duel kodi 403 beradi', async () => {
    const kurslar = [
      { id: 'k-audio', slug: 'audio-kitob', nomi: 'Audio', turkumTuri: 'audio', otaId: null, tartib: 1, faol: true },
      { id: 'k-quiz', slug: 'quiz-testlar', nomi: 'Quizlar', turkumTuri: 'quiz', otaId: null, tartib: 2, faol: true },
      { id: 'k-masala', slug: 'masala-darslari', nomi: 'Masalalar', turkumTuri: 'masala', otaId: null, tartib: 3, faol: true },
    ]
    const daraxtAudio = daraxtMod.kursDaraxtiniTuz({
      kurslar,
      azoliklar: [{ id: 'az-aud', kursId: 'k-audio', holat: 'faol', manba: 'tolov', tugashAt: null, kurs: kurslar[0] }],
    })
    assert.equal(daraxtAudio.tekisRoyxat.find((k) => k.id === 'k-quiz')?.ochiq, false, 'Audio obunachiga quiz ochilmasligi shart')
    assert.equal(daraxtAudio.tekisRoyxat.find((k) => k.id === 'k-masala')?.ochiq, false, 'Audio obunachiga masala ochilmasligi shart')

    // Begona duel kodi (user k1 ga a'zo, duel k2 kursida)
    mockState.session = { user: { id: 'u1', role: 'bakalavr' } }
    mockState.prisma = {
      user: { findUnique: async () => ({ id: 'u1', role: 'bakalavr', isBanned: false }) },
      kursAzolik: {
        findMany: async () => [
          { id: 'a1', kursId: 'k1', holat: 'faol', manba: 'tolov', tugashAt: null, sinovDarsChegarasi: null, kurs: { id: 'k1', otaId: null, slug: 'k1', nomi: 'K1', faol: true } },
        ],
      },
      kurs: {
        findMany: async () => [{ id: 'k1', otaId: null, slug: 'k1', nomi: 'K1', faol: true, turkumTuri: 'nazariy', ketmaKet: true, otishFoiz: 80, quizKetmaKetSoni: 3 }],
        create: async ({ data }) => ({ id: data.slug, ...data }),
        update: async ({ data }) => data,
      },
      kursDuel: {
        findUnique: async () => ({
          id: 'duel-other',
          kursId: 'k2-boshqa',
          birinchiUserId: 'u9',
          ikkinchiUserId: null,
          holat: 'kutmoqda',
        }),
      },
      kursQollanma: {
        findUnique: async () => ({
          id: 'q-locked',
          kursId: 'k1',
          darsRaqam: 2,
          holat: 'faol',
          nomi: '2-dars konspekti',
          betlarSoni: 5,
          minOqishSoniya: 60,
          majburiy: true,
        }),
        findMany: async () => [
          { id: 'q-locked', kursId: 'k1', darsRaqam: 2, holat: 'faol', nomi: '2-dars konspekti', majburiy: true },
        ],
      },
      kursVideo: {
        findMany: async () => [
          { id: 'v1', kursId: 'k1', darsRaqam: 1, bolim: 'dars', holat: 'faol', nomi: '1-dars', majburiyKorish: true },
        ],
      },
      kursVideoKorish: { findMany: async () => [] },
      kursQollanmaOqish: { findMany: async () => [] },
      kursMavzuTest: { findMany: async () => [] },
      kursMavzuUrinish: { findMany: async () => [] },
      kursMasalaToplam: { findMany: async () => [] },
      kursMasalaTopshiriq: { findMany: async () => [] },
      ...yaratSorovLimitMock(),
    }
    const rDuel = await duelRoute.GET(jsonReq('http://localhost/api/ilova/kurs/duel?kod=1234', null, 'GET'))
    assert.equal(rDuel.status, 403, 'Obuna bolmagan kurs duel xonasini kora olmasligi shart')

    // Qulflangan dars PDF qollanmasi real GET/POST orqali 403 berishi shart (1-dars videosi tugallanmagan!)
    const rPdfGet = await qollanmaRoute.GET(jsonReq('http://localhost/api/ilova/kurs/qollanma?id=q-locked', null, 'GET'))
    assert.equal(rPdfGet.status, 403, 'Qulflangan dars PDF GET 403 qaytarishi shart')
    const rPdfPost = await qollanmaRoute.POST(
      jsonReq('http://localhost/api/ilova/kurs/qollanma', { qollanmaId: 'q-locked', oxirgiBet: 1 }),
    )
    assert.equal(rPdfPost.status, 403, 'Qulflangan dars PDF POST 403 qaytarishi shart')
  })
})
