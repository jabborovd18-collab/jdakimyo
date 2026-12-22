// test/ilova-kurs-bepul-bosqich.test.js
// JDA Kimyo 1-bosqich (faqat bepul bo'limlar), 4 ta kirish oqimi va Admin panel moslashuvi avtomatik testlari.
import { register } from 'node:module'
import { describe, test, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import bcrypt from 'bcryptjs'

register('./helpers/ilova-loader-hooks.mjs', import.meta.url)

const { mockState, resetMocks } = await import('./helpers/mocks/state.mjs')
const { yaratSorovLimitMock } = await import('./helpers/in-memory-sorov-limit.mjs')
const holatRoute = await import('@/app/api/ilova/kurs/holat/route')
const testRoute = await import('@/app/api/ilova/kurs/test/route')
const mashqRoute = await import('@/app/api/ilova/kurs/mashq/route')
const savolShikoyatRoute = await import('@/app/api/ilova/kurs/savol-shikoyati/route')
const duelRoute = await import('@/app/api/ilova/kurs/duel/route')
const reytingRoute = await import('@/app/api/ilova/kurs/reyting/route')
const audioRoute = await import('@/app/api/ilova/kurs/audio/route')
const sinovRoute = await import('@/app/api/ilova/kurs/sinov/route')
const tolovRoute = await import('@/app/api/ilova/kurs/tolov/route')
const tolovWebhookRoute = await import('@/app/api/ilova/kurs/tolov/webhook/route')
const videoRoute = await import('@/app/api/ilova/kurs/video/route')
const qollanmaRoute = await import('@/app/api/ilova/kurs/qollanma/route')
const masalaRoute = await import('@/app/api/ilova/kurs/masala/route')
const elonTasdiqRoute = await import('@/app/api/ilova/kurs/elon/tasdiq/route')
const authRoute = await import('@/app/api/ilova/kurs/auth/route')
const adminIlovaRoute = await import('@/app/api/admin/ilova-kurs/route')
const adminAudioRoute = await import('@/app/api/admin/ilova-kurs/audio/route')
const adminTahlilRoute = await import('@/app/api/admin/ilova-kurs/tahlil/route')
const adminMasalaRoute = await import('@/app/api/admin/ilova-kurs/masala/route')
const kursAuthMod = await import('@/lib/ilova-kurs-auth')
const credentialsMod = await import('@/lib/credentials')
const bepulMod = await import('@/lib/ilova-bepul')
const reytingLib = await import('@/lib/ilova-kurs-reyting')
const cronErtalabRoute = await import('@/app/api/cron/ertalab/route')
const cronYangiKunRoute = await import('@/app/api/cron/yangi-kun/route')
const cronIlovaKechkiRoute = await import('@/app/api/cron/ilova-kechki/route')
const telegramWebhookRoute = await import('@/app/api/telegram/webhook/route')

function reqJson(url, body = null, method = 'POST', headers = {}) {
  return new Request(url, {
    method,
    headers: {
      ...(body !== null ? { 'content-type': 'application/json' } : {}),
      ...headers,
    },
    body: body !== null ? JSON.stringify(body) : undefined,
  })
}

function beshSavol(prefiks = 's', soni = 5) {
  return Array.from({ length: soni }, (_, idx) => ({
    id: `${prefiks}_q${idx + 1}`,
    matn: `${idx + 1}-kimyo savoli`,
    variantlar: [
      { id: 'a', matn: 'A javob' },
      { id: 'b', matn: 'B javob' },
      { id: 'c', matn: 'C javob' },
      { id: 'd', matn: 'D javob' },
    ],
    togriId: 'a',
    izoh: 'To‘g‘ri yechim izohi',
  }))
}

function bazaYarat() {
  const kurslar = [
    { id: 'k_pullik', otaId: null, slug: 'kimyo-0-dan', nomi: 'Kimyo 0 dan', turkumTuri: 'nazariy', faol: true, ketmaKet: true, narxSom: 250000 },
    { id: 'k_quiz', otaId: null, slug: 'quiz-testlar', nomi: 'Quiz testlar', turkumTuri: 'quiz', faol: true, ketmaKet: false, narxSom: 0 },
    { id: 'k_audio_root', otaId: null, slug: 'audio-kitoblar', nomi: 'Audio kitoblar', turkumTuri: 'audio', faol: true, ketmaKet: false, narxSom: 0 },
    { id: 'k_audio_7', otaId: 'k_audio_root', slug: '7-sinf-audio-kitobi', nomi: '7-sinf audio kitobi', turkumTuri: 'audio', faol: true, ketmaKet: false, narxSom: 0 },
  ]
  const testlar = [
    {
      id: 't_kurs_eski',
      kursId: 'k_pullik',
      slug: '1-dars-testi',
      nomi: '1-dars kurs testi',
      mavzuNomi: 'Modda va xossalari',
      testTuri: 'kurs',
      sinf: null,
      darsRaqam: 1,
      holat: 'faol',
      majburiyVideoId: null,
      vaqtDaqiqa: 20,
      urinishXp: 20,
      aralashtir: false,
      izohKorsat: true,
      savollarSoni: 5,
      savolBankDanSoni: 0,
      savollar: beshSavol('kurs'),
      kurs: kurslar[0],
    },
    {
      id: 't_sinf_7',
      kursId: 'k_quiz',
      slug: '7-sinf-atom',
      nomi: 'Atom tuzilishi',
      mavzuNomi: '7-sinf 1-bob',
      testTuri: 'sinf',
      sinf: 7,
      darsRaqam: 0,
      holat: 'faol',
      majburiyVideoId: null,
      vaqtDaqiqa: 20,
      urinishXp: 20,
      aralashtir: false,
      izohKorsat: true,
      savollarSoni: 5,
      savolBankDanSoni: 0,
      savollar: beshSavol('s7'),
      kurs: kurslar[1],
    },
    {
      id: 't_abit',
      kursId: 'k_quiz',
      slug: 'abit-oksidlanish',
      nomi: 'Oksidlanish-qaytarilish',
      mavzuNomi: 'Abituriyent',
      testTuri: 'abituriyent',
      sinf: null,
      darsRaqam: 0,
      holat: 'faol',
      majburiyVideoId: null,
      vaqtDaqiqa: 25,
      urinishXp: 20,
      aralashtir: false,
      izohKorsat: true,
      savollarSoni: 5,
      savolBankDanSoni: 0,
      savollar: beshSavol('abit'),
      kurs: kurslar[1],
    },
    {
      id: 't_sinf_xato_video',
      kursId: 'k_pullik',
      slug: 'video-qulfli-sinf',
      nomi: 'Videoga bog‘langan test',
      mavzuNomi: 'Yopiq qolishi kerak',
      testTuri: 'sinf',
      sinf: 8,
      darsRaqam: 1,
      holat: 'faol',
      majburiyVideoId: 'vid_1',
      vaqtDaqiqa: 20,
      urinishXp: 20,
      savollarSoni: 5,
      savollar: beshSavol('vid'),
      kurs: kurslar[0],
    },
  ]
  const audiolar = [
    {
      id: 'aud_yopiq',
      kursId: 'k_audio_7',
      darsRaqam: 1,
      nomi: '1-bob (yopiq)',
      bepul: false,
      holat: 'faol',
      manbaTuri: 'r2',
      r2Kalit: 'ilova-kurs/audiolar/bob1.mp3',
      davomiylikSoniya: 300,
      kurs: kurslar[3],
      ovozlar: [],
    },
    {
      id: 'aud_bepul',
      kursId: 'k_audio_7',
      darsRaqam: 2,
      nomi: '2-bob (bepul tanlangan)',
      bepul: true,
      holat: 'faol',
      manbaTuri: 'r2',
      r2Kalit: 'ilova-kurs/audiolar/bob2_asosiy.mp3',
      davomiylikSoniya: 420,
      kurs: kurslar[3],
      ovozlar: [
        {
          id: 'ov_1',
          audioId: 'aud_bepul',
          diktorSlug: 'asosiy',
          diktorNomi: 'Asosiy',
          manbaTuri: 'r2',
          r2Kalit: 'ilova-kurs/audiolar/bob2_asosiy.mp3',
          davomiylikSoniya: 420,
          standart: true,
          tartib: 0,
        },
        {
          id: 'ov_2',
          audioId: 'aud_bepul',
          diktorSlug: 'jasur',
          diktorNomi: 'Jasur',
          manbaTuri: 'r2',
          r2Kalit: 'ilova-kurs/audiolar/bob2_jasur.mp3',
          davomiylikSoniya: 415,
          standart: false,
          tartib: 1,
        },
      ],
    },
  ]

  return { kurslar, testlar, audiolar }
}

describe('JDA Kimyo 1-bosqich (faqat bepul bo‘limlar) — to‘liq ruxsat, kirish va admin sinovlari', () => {
  beforeEach(() => {
    delete process.env.ILOVA_BEPUL_BOSQICH
    resetMocks()
  })

  test('Sukut bo‘yicha 1-bosqich yoqilgan va mehmon hech qanday o‘quv kontentini olmaydi (401)', async () => {
    assert.equal(bepulMod.ilovaFaqatBepulBosqichmi(), true)
    mockState.session = null
    mockState.prisma = {
      ilovaSozlama: {
        findUnique: async () => ({
          id: 'asosiy',
          sarlavha: 'JDA Kimyo',
          tolovKartaRaqam: '8600123412341234',
          tolovKartaEgasi: 'Karta Egasi',
        }),
      },
      kurs: { findMany: async () => [{ id: 'k_pullik', nomi: 'Pullik kurs' }] },
    }

    const rHolat = await holatRoute.GET(new Request('http://localhost/api/ilova/kurs/holat'))
    assert.equal(rHolat.status, 200)
    const dHolat = await rHolat.json()
    assert.equal(dHolat.authenticated, false)
    assert.equal(dHolat.kirishRuxsati, false)
    assert.deepEqual(dHolat.faolKurslar, [])
    assert.equal(dHolat.sozlama.tolovKartaRaqam, null)

    const yopiqSorovlar = [
      testRoute.POST(reqJson('http://localhost/api/ilova/kurs/test', { amal: 'boshlash', testId: 't_sinf_7' })),
      mashqRoute.GET(new Request('http://localhost/api/ilova/kurs/mashq?turi=xatolar')),
      duelRoute.GET(new Request('http://localhost/api/ilova/kurs/duel')),
      reytingRoute.GET(new Request('http://localhost/api/ilova/kurs/reyting?testId=t_sinf_7')),
      audioRoute.GET(new Request('http://localhost/api/ilova/kurs/audio?audioId=aud_bepul&stream=1')),
      audioRoute.POST(reqJson('http://localhost/api/ilova/kurs/audio', { audioId: 'aud_bepul', oxirgiSoniya: 12 })),
      sinovRoute.POST(reqJson('http://localhost/api/ilova/kurs/sinov', {})),
      tolovRoute.GET(new Request('http://localhost/api/ilova/kurs/tolov')),
      tolovRoute.POST(reqJson('http://localhost/api/ilova/kurs/tolov', { kursId: 'k_pullik' })),
      videoRoute.GET(new Request('http://localhost/api/ilova/kurs/video')),
      qollanmaRoute.GET(new Request('http://localhost/api/ilova/kurs/qollanma?id=q1')),
      masalaRoute.GET(new Request('http://localhost/api/ilova/kurs/masala?toplamId=m1')),
    ]
    const javoblar = await Promise.all(yopiqSorovlar)
    for (const r of javoblar) {
      assert.equal(r.status, 401)
    }
  })

  test('Yangi bepul foydalanuvchi, eski pullik obunachi, faol sinov va admin: pullik kurslar yopiq, eski XP saqlanadi, faqat bepul kontent qaytadi', async () => {
    const { kurslar, testlar, audiolar } = bazaYarat()
    let sinovYozildi = false
    let tolovYozildi = false

    for (const rolHolat of [
      { id: 'u_bepul', role: 'bakalavr', totalPoints: 0 },
      { id: 'u_obunachi', role: 'bakalavr', totalPoints: 640 },
      { id: 'u_sinov', role: 'abituriyent', totalPoints: 120 },
      { id: 'u_admin', role: 'superadmin', totalPoints: 950 },
    ]) {
      mockState.session = { user: { id: rolHolat.id, role: rolHolat.role } }
      mockState.prisma = {
        ilovaSozlama: {
          findUnique: async () => ({ id: 'asosiy', tolovKartaRaqam: '8600999988887777' }),
        },
        user: {
          findUnique: async () => ({
            id: rolHolat.id,
            userId: '100200300',
            username: rolHolat.id,
            fullName: 'Sinov Foydalanuvchi',
            role: rolHolat.role,
            isBanned: false,
            totalPoints: rolHolat.totalPoints,
            experience: rolHolat.totalPoints,
            level: 3,
            currentStreak: 4,
            telegramUlanish: { chatId: '777888', username: 'tg_user', xabarlar: true },
            _count: { certificates: 0, achievements: 0, ilovaPushObunalar: 0 },
          }),
          updateMany: async () => {
            sinovYozildi = true
            return { count: 1 }
          },
        },
        kurs: {
          createMany: async () => ({ count: 0 }),
          findMany: async ({ where } = {}) => {
            if (where?.turkumTuri === 'audio') return kurslar.filter((k) => k.turkumTuri === 'audio')
            return kurslar
          },
          create: async ({ data }) => ({ id: data.slug, ...data }),
          update: async ({ data }) => data,
        },
        kursElon: {
          findMany: async ({ where }) => {
            assert.equal(where.kursId, null)
            return []
          },
          findUnique: async ({ where }) =>
            where.id === 'el_kurs'
              ? { id: 'el_kurs', kursId: 'k_pullik', faol: true }
              : { id: 'el_global', kursId: null, faol: true },
        },
        kursElonTasdiq: { upsert: async () => ({}) },
        kursMavzuTest: {
          findMany: async () =>
            testlar.filter(
              (t) => t.holat === 'faol' && ['sinf', 'abituriyent'].includes(t.testTuri) && t.majburiyVideoId === null,
            ),
        },
        kursMavzuUrinish: { findMany: async () => [] },
        ilovaSavolBelgi: { findMany: async () => [] },
        kursAudio: {
          findMany: async () => audiolar.filter((a) => a.holat === 'faol' && a.bepul === true),
        },
        kursAudioTinglash: { findMany: async () => [] },
        kursVideo: { findMany: async () => [] },
        kursQollanma: { findMany: async () => [] },
        kursMasalaToplam: { findMany: async () => [] },
        tolov: {
          create: async () => {
            tolovYozildi = true
            return {}
          },
        },
      }

      const rHolat = await holatRoute.GET(new Request('http://localhost/api/ilova/kurs/holat'))
      assert.equal(rHolat.status, 200)
      const h = await rHolat.json()
      assert.equal(h.authenticated, true)
      assert.equal(h.kirishRuxsati, true)
      assert.equal(h.obunaliRuxsat, false)
      assert.equal(h.user.totalPoints, rolHolat.totalPoints)
      assert.deepEqual(h.biriktirilganKurslar, [])
      assert.deepEqual(h.faolKurslar, [])
      assert.deepEqual(h.videolar, [])
      assert.deepEqual(h.qollanmalar, [])
      assert.deepEqual(h.masalaToplamlar, [])
      assert.equal(h.sinovHuquqi, null)
      assert.deepEqual(
        h.testlar.map((t) => t.id),
        ['t_sinf_7', 't_abit'],
      )
      assert.equal(h.kursDaraxti.length, 1)
      assert.equal(h.kursDaraxti[0].turkumTuri, 'audio')
      assert.equal(h.audiolar.length, 1)
      assert.equal(h.audiolar[0].id, 'aud_bepul')
      assert.equal(h.audiolar[0].qulflangan, false)
      assert.equal(h.audiolar[0].kursId, h.kursDaraxti[0].id)

      // Yangi 3 kunlik sinov: bazaga yozilmaydi va Telegram xabari ketmaydi
      const rSinov = await sinovRoute.POST(reqJson('http://localhost/api/ilova/kurs/sinov', {}))
      assert.equal(rSinov.status, 403)
      assert.equal(sinovYozildi, false)
      assert.equal(mockState.sentTelegram.length, 0)

      // Pullik kurs savdosi, video, PDF, daftar tekshiruvi va kurs e'loni hamma uchun 403
      assert.equal((await tolovRoute.GET(new Request('http://localhost/api/ilova/kurs/tolov'))).status, 403)
      assert.equal((await tolovRoute.POST(reqJson('http://localhost/api/ilova/kurs/tolov', { kursId: 'k_pullik' }))).status, 403)
      assert.equal(tolovYozildi, false)
      assert.equal((await videoRoute.GET(new Request('http://localhost/api/ilova/kurs/video'))).status, 403)
      assert.equal((await qollanmaRoute.GET(new Request('http://localhost/api/ilova/kurs/qollanma?id=q1'))).status, 403)
      assert.equal((await masalaRoute.GET(new Request('http://localhost/api/ilova/kurs/masala?toplamId=m1'))).status, 403)
      assert.equal((await masalaRoute.POST(reqJson('http://localhost/api/ilova/kurs/masala', { amal: 'qayta_yechish', toplamId: 'm1' }))).status, 403)
      assert.equal((await elonTasdiqRoute.POST(reqJson('http://localhost/api/ilova/kurs/elon/tasdiq', { elonId: 'el_kurs' }))).status, 403)
      assert.equal((await elonTasdiqRoute.POST(reqJson('http://localhost/api/ilova/kurs/elon/tasdiq', { elonId: 'el_global' }))).status, 200)
    }
  })

  test('Sinf va abituriyent testlari: yechish, takroriy yakunlashda XP dublikatsizligi, mashq, shikoyat va reyting; kurs testi 403', async () => {
    const { testlar } = bazaYarat()
    let userXp = 100
    const urinishlar = []
    const belgilar = []

    const txObj = {
      kursMavzuUrinish: {
        create: async ({ data }) => {
          const y = { id: `ur_${urinishlar.length + 1}`, holat: 'jarayonda', boshlanganVaqt: new Date(), ...data }
          urinishlar.push(y)
          return y
        },
        findFirst: async ({ where }) =>
          urinishlar.find(
            (u) =>
              (!where.testId || u.testId === where.testId) &&
              (!where.userId || u.userId === where.userId) &&
              (!where.holat || u.holat === where.holat) &&
              (!where.foiz?.gte || (u.foiz || 0) >= where.foiz.gte),
          ) || null,
        findUnique: async ({ where }) => urinishlar.find((u) => u.id === where.id) || null,
        updateMany: async ({ where, data }) => {
          const top = urinishlar.find((u) => u.id === where.id && (!where.holat || u.holat === where.holat))
          if (!top) return { count: 0 }
          Object.assign(top, data)
          return { count: 1 }
        },
      },
      kursMavzuTest: {
        update: async () => ({}),
      },
      user: {
        update: async ({ data }) => {
          userXp += data.totalPoints?.increment || 0
          return { id: 'u1', totalPoints: userXp }
        },
      },
    }

    mockState.session = { user: { id: 'u1', role: 'bakalavr' } }
    mockState.prisma = {
      $transaction: async (fn) => fn(txObj),
      user: {
        findUnique: async () => ({ id: 'u1', role: 'bakalavr', isBanned: false, totalPoints: userXp }),
        update: txObj.user.update,
      },
      kurs: {
        findMany: async () => [],
        findUnique: async ({ where }) => ({ id: where.id, faol: true, ketmaKet: false }),
      },
      kursMavzuTest: {
        findUnique: async ({ where }) => testlar.find((t) => t.id === where.id) || null,
        findMany: async ({ where }) =>
          testlar.filter((t) => {
            if (where?.id?.in && !where.id.in.includes(t.id)) return false
            if (where?.holat && t.holat !== where.holat) return false
            if (where?.testTuri?.in && !where.testTuri.in.includes(t.testTuri)) return false
            if (where?.majburiyVideoId === null && t.majburiyVideoId !== null) return false
            return true
          }),
        update: async () => ({}),
      },
      kursMavzuUrinish: {
        ...txObj.kursMavzuUrinish,
        findUnique: async ({ where, include }) => {
          const u = urinishlar.find((x) => x.id === where.id)
          if (!u) return null
          if (include?.test) {
            const t = testlar.find((x) => x.id === u.testId)
            return { ...u, test: t }
          }
          return u
        },
        findMany: async ({ where }) =>
          urinishlar
            .filter((u) => {
              if (where?.testId && u.testId !== where.testId) return false
              if (where?.userId && u.userId !== where.userId) return false
              if (where?.holat && u.holat !== where.holat) return false
              if (where?.urinishRaqami && u.urinishRaqami !== where.urinishRaqami) return false
              return true
            })
            .map((u) => ({
              ...u,
              user: { id: 'u1', username: 'talaba1', fullName: 'Talaba Bir', role: 'bakalavr', isBanned: false },
              test: testlar.find((t) => t.id === u.testId),
            })),
      },
      kursTopMukofot: { findMany: async () => [] },
      kursSavolBank: { findMany: async () => [], findFirst: async () => null },
      kursVideo: { findMany: async () => [] },
      kursQollanma: { findMany: async () => [] },
      kursMasalaToplam: { findMany: async () => [] },
      ilovaSavolBelgi: {
        findMany: async () => belgilar,
        findUnique: async ({ where }) => {
          const k = where.userId_testId_savolId_turi
          return belgilar.find((b) => b.testId === k.testId && b.savolId === k.savolId && b.turi === k.turi) || null
        },
        create: async ({ data }) => {
          const y = { id: `b_${belgilar.length + 1}`, ...data }
          belgilar.push(y)
          return y
        },
        createMany: async ({ data }) => {
          for (const d of data) belgilar.push({ id: `b_${belgilar.length + 1}`, ...d })
          return { count: data.length }
        },
        deleteMany: async ({ where }) => {
          for (let i = belgilar.length - 1; i >= 0; i -= 1) {
            const b = belgilar[i]
            if (b.testId === where.testId && b.turi === where.turi) {
              if (!where.savolId || b.savolId === where.savolId || where.savolId?.in?.includes(b.savolId)) {
                belgilar.splice(i, 1)
              }
            }
          }
          return { count: 1 }
        },
      },
      ilovaSavolShikoyat: {
        findFirst: async () => null,
        count: async () => 0,
        create: async ({ data }) => ({ id: 'sh_1', holat: 'yangi', createdAt: new Date(), ...data }),
      },
      dailyActivity: { upsert: async () => ({}) },
      userActivity: { upsert: async () => ({}) },
    }

    // 1. Yopiq kurs testi va videoga bog'langan test rad etiladi (403)
    const rKursTest = await testRoute.POST(reqJson('http://localhost/api/ilova/kurs/test', { amal: 'boshlash', testId: 't_kurs_eski' }))
    assert.equal(rKursTest.status, 403)
    const rVideoTest = await testRoute.POST(reqJson('http://localhost/api/ilova/kurs/test', { amal: 'boshlash', testId: 't_sinf_xato_video' }))
    assert.equal(rVideoTest.status, 403)

    // 2. 7-sinf bepul testini boshlash va yakunlash
    const rBoshla = await testRoute.POST(reqJson('http://localhost/api/ilova/kurs/test', { amal: 'boshlash', testId: 't_sinf_7' }))
    assert.equal(rBoshla.status, 200)
    const boshlaData = await rBoshla.json()
    assert.equal(boshlaData.test.testTuri, 'sinf')
    assert.equal(boshlaData.test.sinf, 7)

    const javoblar = {
      s7_q1: 'a',
      s7_q2: 'a',
      s7_q3: 'a',
      s7_q4: 'a',
      s7_q5: 'b',
    }
    const rYakun1 = await testRoute.POST(
      reqJson('http://localhost/api/ilova/kurs/test', {
        amal: 'yakunlash',
        urinishId: boshlaData.urinish.id,
        javoblar,
      }),
    )
    assert.equal(rYakun1.status, 200)
    const yakun1 = await rYakun1.json()
    assert.equal(yakun1.baho.ball, 4)
    assert.equal(yakun1.baho.kalitYopiq, false)
    assert.equal(yakun1.baho.tahlil.length, 5)
    assert.equal(yakun1.berilganXp, 20)
    assert.equal(userXp, 120)

    // Sekin tarmoq tufayli ikkinchi marta yakunlash kelsa XP qayta qo'shilmaydi
    const rYakun2 = await testRoute.POST(
      reqJson('http://localhost/api/ilova/kurs/test', {
        amal: 'yakunlash',
        urinishId: boshlaData.urinish.id,
        javoblar,
      }),
    )
    assert.equal(rYakun2.status, 200)
    const yakun2 = await rYakun2.json()
    assert.equal(yakun2.yangiYakunlandimi, false)
    assert.equal(yakun2.berilganXp, 0)
    assert.equal(userXp, 120)

    // 3. Mashq va savol shikoyati: bepul test uchun ruxsat, kurs testi uchun 403
    const rMashqKurs = await mashqRoute.POST(
      reqJson('http://localhost/api/ilova/kurs/mashq', { amal: 'belgila', testId: 't_kurs_eski', savolId: 'kurs_q1' }),
    )
    assert.equal(rMashqKurs.status, 403)

    const rMashqBepul = await mashqRoute.POST(
      reqJson('http://localhost/api/ilova/kurs/mashq', { amal: 'belgila', testId: 't_sinf_7', savolId: 's7_q5' }),
    )
    assert.equal(rMashqBepul.status, 200)

    const rXatolar = await mashqRoute.GET(new Request('http://localhost/api/ilova/kurs/mashq?turi=xatolar'))
    assert.equal(rXatolar.status, 200)
    const dXatolar = await rXatolar.json()
    assert.equal(dXatolar.savollar.length, 1)
    assert.equal(dXatolar.savollar[0].id, 's7_q5')

    const rShikoyatKurs = await savolShikoyatRoute.POST(
      reqJson('http://localhost/api/ilova/kurs/savol-shikoyati', {
        testId: 't_kurs_eski',
        savolId: 'kurs_q1',
        sabab: 'formula',
      }),
    )
    assert.equal(rShikoyatKurs.status, 403)

    const rShikoyatBepul = await savolShikoyatRoute.POST(
      reqJson('http://localhost/api/ilova/kurs/savol-shikoyati', {
        testId: 't_sinf_7',
        urinishId: boshlaData.urinish.id,
        savolId: 's7_q1',
        sabab: 'formula',
      }),
    )
    assert.equal(rShikoyatBepul.status, 200)

    // 4. Reyting: ochiq test uchun TOP-5 qaytadi (mukofot va'dasisiz), kurs testi uchun 403
    const rReytingKurs = await reytingRoute.GET(new Request('http://localhost/api/ilova/kurs/reyting?testId=t_kurs_eski'))
    assert.equal(rReytingKurs.status, 403)

    const rReytingBepul = await reytingRoute.GET(new Request('http://localhost/api/ilova/kurs/reyting?testId=t_sinf_7'))
    assert.equal(rReytingBepul.status, 200)
    const dReyting = await rReytingBepul.json()
    assert.equal(dReyting.tanlanganTest.id, 't_sinf_7')
    assert.equal(dReyting.mavzuReyting.top5.length, 1)
    assert.equal(dReyting.mavzuReyting.top5[0].kutilayotganXp, undefined)
    assert.deepEqual(dReyting.umumiyReyting, [])
  })

  test('Duel: kurslar[] da id/nomi/testTuri va duel.kursId mosligi, yopiq guruhlar va bloklangan raqib rad etilishi', async () => {
    const { kurslar, testlar } = bazaYarat()
    const guruhKurslar = [...kurslar]
    const duellar = [
      {
        id: 'd_eski_pullik',
        kod: 'PAID99',
        kursId: 'k_pullik',
        turi: 'kod',
        holat: 'kutmoqda',
        birinchiUserId: 'u2',
        ikkinchiUserId: null,
        savollar: beshSavol('kurs').map((s) => ({ ...s, testId: 't_kurs_eski' })),
        savolSoni: 5,
        harSavolSoniya: 45,
        joriyIndeks: 0,
        birinchiBall: 0,
        ikkinchiBall: 0,
        createdAt: new Date(),
        kurs: kurslar[0],
        birinchiUser: { id: 'u2', username: 'ikkinchi', isBanned: false },
      },
    ]

    mockState.session = { user: { id: 'u1', role: 'bakalavr' } }
    mockState.prisma = {
      $transaction: async (fn) => fn(mockState.prisma),
      $queryRaw: async () => [],
      ...yaratSorovLimitMock(),
      user: {
        findUnique: async ({ where }) => ({ id: where.id, role: 'bakalavr', isBanned: where.id === 'u_banned' }),
      },
      kurs: {
        findUnique: async ({ where }) => guruhKurslar.find((k) => k.slug === where.slug || k.id === where.id) || null,
        findMany: async () => guruhKurslar,
        create: async ({ data }) => {
          const yangi = { id: `gk_${data.slug}`, ...data }
          guruhKurslar.push(yangi)
          return yangi
        },
      },
      kursMavzuTest: {
        findMany: async () =>
          testlar
            .filter(
              (t) => t.holat === 'faol' && ['sinf', 'abituriyent'].includes(t.testTuri) && t.majburiyVideoId === null,
            )
            .map((t) => ({ ...t, savollar: beshSavol(t.id, 10), savollarSoni: 10 })),
      },
      kursSavolBank: { findMany: async () => [] },
      kursVideo: { findMany: async () => [] },
      kursQollanma: { findMany: async () => [] },
      kursMasalaToplam: { findMany: async () => [] },
      kursDuel: {
        findFirst: async ({ where }) => {
          return (
            duellar.find((d) => {
              if (where?.kursId?.in && !where.kursId.in.includes(d.kursId)) return false
              if (where?.holat && typeof where.holat === 'string' && d.holat !== where.holat) return false
              return d.birinchiUserId === 'u1' || d.ikkinchiUserId === 'u1'
            }) || null
          )
        },
        findMany: async ({ where }) => {
          return duellar.filter((d) => {
            if (where?.holat && d.holat !== where.holat) return false
            if (where?.kursId?.in && !where.kursId.in.includes(d.kursId)) return false
            if (where?.kursId && typeof where.kursId === 'string' && d.kursId !== where.kursId) return false
            return true
          })
        },
        findUnique: async ({ where }) =>
          duellar.find((d) => (where.id && d.id === where.id) || (where.kod && d.kod === where.kod)) || null,
        count: async ({ where }) =>
          duellar.filter(
            (d) =>
              d.holat === where.holat &&
              d.golibUserId === where.golibUserId &&
              (!where.kursId?.in || where.kursId.in.includes(d.kursId)),
          ).length,
        updateMany: async ({ where, data }) => {
          let count = 0
          for (const d of duellar) {
            if (where.id && d.id !== where.id) continue
            if (where.birinchiUserId && d.birinchiUserId !== where.birinchiUserId) continue
            if (where.holat && d.holat !== where.holat) continue
            Object.assign(d, data)
            count += 1
          }
          return { count }
        },
        create: async ({ data }) => {
          const k = guruhKurslar.find((x) => x.id === data.kursId)
          const y = {
            id: `duel_${duellar.length + 1}`,
            createdAt: new Date(),
            joriyIndeks: 0,
            birinchiBall: 0,
            ikkinchiBall: 0,
            birinchiSoniya: 0,
            ikkinchiSoniya: 0,
            kurs: k,
            birinchiUser: { id: data.birinchiUserId, username: 'u1', isBanned: false },
            ikkinchiUser: null,
            ...data,
          }
          duellar.push(y)
          return y
        },
      },
    }

    const rLobby = await duelRoute.GET(new Request('http://localhost/api/ilova/kurs/duel'))
    assert.equal(rLobby.status, 200)
    const lobby = await rLobby.json()
    assert.equal(lobby.kurslar.length, 2)
    assert.deepEqual(
      lobby.kurslar.map((k) => ({ nomi: k.nomi, testTuri: k.testTuri })),
      [
        { nomi: '7-sinf testlari', testTuri: 'sinf' },
        { nomi: 'Abituriyent testlari', testTuri: 'abituriyent' },
      ],
    )

    // Yopiq pullik kurs dueli kod orqali ham, kursId orqali ham ochilmaydi (403)
    const rYopiqYarat = await duelRoute.POST(
      reqJson('http://localhost/api/ilova/kurs/duel', { amal: 'yaratish', kursId: 'k_pullik' }),
    )
    assert.equal(rYopiqYarat.status, 403)

    const rYopiqKod = await duelRoute.POST(
      reqJson('http://localhost/api/ilova/kurs/duel', { amal: 'qoshilish', kod: 'PAID99' }),
    )
    assert.equal(rYopiqKod.status, 403)

    // Ochiq guruh uchun kod yaratish va ikkinchi bepul foydalanuvchi qo'shilishi
    const sinfGuruhId = lobby.kurslar[0].id
    const rYarat = await duelRoute.POST(
      reqJson('http://localhost/api/ilova/kurs/duel', { amal: 'yaratish', kursId: sinfGuruhId }),
    )
    assert.equal(rYarat.status, 200)
    const yaratData = await rYarat.json()
    assert.equal(yaratData.duel.kursId, sinfGuruhId)
    assert.equal(yaratData.duel.testTuri, 'sinf')

    mockState.session = { user: { id: 'u2', role: 'abituriyent' } }
    const rQoshil = await duelRoute.POST(
      reqJson('http://localhost/api/ilova/kurs/duel', { amal: 'qoshilish', kod: yaratData.duel.kod }),
    )
    assert.equal(rQoshil.status, 200)
    const qoshilData = await rQoshil.json()
    assert.equal(qoshilData.duel.holat, 'jarayonda')
    assert.equal(qoshilData.duel.kursId, sinfGuruhId)
  })

  test('Audiokitoblar: bepul=false bob barcha (shu jumladan admin va eski obunachi) uchun 403; bepul=true bob va barcha diktor ovozlari ochiq', async () => {
    const { kurslar, audiolar } = bazaYarat()
    const oldR2 = {
      id: process.env.R2_ACCOUNT_ID,
      ak: process.env.R2_ACCESS_KEY_ID,
      sk: process.env.R2_SECRET_ACCESS_KEY,
      b: process.env.R2_BUCKET_NAME,
    }
    process.env.R2_ACCOUNT_ID = 'acc123'
    process.env.R2_ACCESS_KEY_ID = 'key123'
    process.env.R2_SECRET_ACCESS_KEY = 'secret123'
    process.env.R2_BUCKET_NAME = 'jda-audio'

    try {
      let saqlanganTinglash = null
      mockState.session = { user: { id: 'u_admin', role: 'superadmin' } }
      mockState.prisma = {
        user: { findUnique: async () => ({ id: 'u_admin', role: 'superadmin', isBanned: false }) },
        kurs: { findMany: async () => kurslar.filter((k) => k.turkumTuri === 'audio') },
        kursAudio: {
          findUnique: async ({ where }) => audiolar.find((a) => a.id === where.id) || null,
        },
        kursAudioTinglash: {
          findUnique: async () => saqlanganTinglash,
          upsert: async ({ create, update }) => {
            saqlanganTinglash = saqlanganTinglash ? { ...saqlanganTinglash, ...update } : create
            return saqlanganTinglash
          },
        },
      }

      // Yopiq bob: meta, stream va progress POST ham 403
      assert.equal((await audioRoute.GET(new Request('http://localhost/api/ilova/kurs/audio?audioId=aud_yopiq'))).status, 403)
      assert.equal((await audioRoute.GET(new Request('http://localhost/api/ilova/kurs/audio?audioId=aud_yopiq&stream=1'))).status, 403)
      assert.equal((await audioRoute.POST(reqJson('http://localhost/api/ilova/kurs/audio', { audioId: 'aud_yopiq', oxirgiSoniya: 30 }))).status, 403)

      // Ochiq bob (bepul=true): oddiy obunasiz foydalanuvchi uchun ham meta, diktor ovozi stream va progress 200/302
      mockState.session = { user: { id: 'u_free', role: 'bakalavr' } }
      mockState.prisma.user.findUnique = async () => ({ id: 'u_free', role: 'bakalavr', isBanned: false })

      const rMeta = await audioRoute.GET(new Request('http://localhost/api/ilova/kurs/audio?audioId=aud_bepul&diktorSlug=jasur'))
      assert.equal(rMeta.status, 200)
      const meta = await rMeta.json()
      assert.equal(meta.audio.kursId, 'k_audio_root')
      assert.equal(meta.audio.faolOvoz.diktorSlug, 'jasur')
      assert.equal(meta.audio.ovozlar.length, 2)

      const rStream = await audioRoute.GET(new Request('http://localhost/api/ilova/kurs/audio?audioId=aud_bepul&diktorSlug=jasur&stream=1'))
      assert.equal(rStream.status, 302)
      assert.ok(String(rStream.headers.get('location') || '').includes('bob2_jasur.mp3'))

      const rProg = await audioRoute.POST(
        reqJson('http://localhost/api/ilova/kurs/audio', {
          audioId: 'aud_bepul',
          oxirgiSoniya: 125,
          jamiSoniya: 415,
          diktorSlug: 'jasur',
        }),
      )
      assert.equal(rProg.status, 200)
      const prog = await rProg.json()
      assert.equal(prog.tinglash.oxirgiSoniya, 125)
      assert.equal(prog.tinglash.oxirgiDiktorSlug, 'jasur')
    } finally {
      for (const [k, envName] of [
        ['id', 'R2_ACCOUNT_ID'],
        ['ak', 'R2_ACCESS_KEY_ID'],
        ['sk', 'R2_SECRET_ACCESS_KEY'],
        ['b', 'R2_BUCKET_NAME'],
      ]) {
        if (oldR2[k] === undefined) delete process.env[envName]
        else process.env[envName] = oldR2[k]
      }
    }
  })

  test('Kirish oqimlari: Telegram (yangi, ulangan va qayta ulangan sintetik hisob dublikatsiz), Parol, Pochta 5-urinish blok va QR/6-xonali kod', async () => {
    // 1. Telegram: avval tg_555666@telegram.jdakimyo.uz ochilib, keyin uzilgan hisobga qayta kirganda dublikat User yaratilmaydi!
    let yaratilganUserSoni = 0
    let boglanganUlanish = null
    const kodMap = new Map([
      [
        'tg_tok_1',
        {
          id: 'k_tg_1',
          token: 'tg_tok_1_123456',
          turi: 'telegram',
          holat: 'kutilmoqda',
          tugashVaqti: new Date(Date.now() + 60_000),
        },
      ],
    ])
    const mavjudSyntheticUser = {
      id: 'u_eski_tg',
      userId: '555666777',
      username: 'eski_tg_talaba',
      fullName: 'Eski Talaba',
      email: 'tg_555666@telegram.jdakimyo.uz',
      isBanned: false,
      emailVerified: new Date('2026-05-01T00:00:00Z'),
      telegramUlanish: null,
    }

    const tgTx = {
      ilovaKirishKod: {
        updateMany: async ({ where, data }) => {
          const k = kodMap.get('tg_tok_1')
          if (k.id !== where.id || k.holat !== where.holat) return { count: 0 }
          Object.assign(k, data)
          return { count: 1 }
        },
        update: async ({ data }) => {
          const k = kodMap.get('tg_tok_1')
          Object.assign(k, data)
          return k
        },
      },
      telegramUlanish: {
        findUnique: async () => null,
        upsert: async ({ create }) => {
          boglanganUlanish = create
          return create
        },
        create: async ({ data }) => {
          boglanganUlanish = data
          return data
        },
      },
      user: {
        findUnique: async ({ where }) => (where.email === mavjudSyntheticUser.email ? mavjudSyntheticUser : null),
        create: async () => {
          yaratilganUserSoni += 1
          return { id: 'u_dublikat' }
        },
      },
    }

    mockState.prisma = {
      $transaction: async (fn) => fn(tgTx),
      ilovaKirishKod: {
        findUnique: async ({ where }) => (where.token === 'tg_tok_1_123456' ? kodMap.get('tg_tok_1') : null),
      },
    }

    await kursAuthMod.ilovaTelegramTasdiqla({
      chatId: 555666,
      token: 'tg_tok_1_123456',
      username: 'yangilangan_tg',
      ism: 'Eski Talaba',
    })
    assert.equal(yaratilganUserSoni, 0, 'Eski Telegram hisobi dublikat qilib qayta ochilmasligi shart!')
    assert.equal(kodMap.get('tg_tok_1').holat, 'tasdiqlangan')
    assert.equal(kodMap.get('tg_tok_1').userId, 'u_eski_tg')
    assert.equal(boglanganUlanish.chatId, '555666')

    // 2. Parol bilan kirish (verifyCredentials)
    const parolHash = await bcrypt.hash('Kimyo2026!', 10)
    const parolUser = {
      id: 'u_parol',
      userId: '888999111',
      username: 'kimyogar',
      email: 'kimyogar@example.com',
      password: parolHash,
      isBanned: false,
      kirishXatolari: 0,
      kirishTaqiqUntil: null,
    }
    mockState.prisma = {
      ...yaratSorovLimitMock(),
      kirishUrinishi: { count: async () => 0, create: async () => ({}) },
      profilLog: { create: async () => ({}) },
      user: {
        findMany: async () => [parolUser],
        update: async ({ data }) => Object.assign(parolUser, data),
      },
    }
    const tasdiqParolUser = await credentialsMod.verifyCredentials('kimyogar', 'Kimyo2026!', '127.0.0.1')
    assert.equal(tasdiqParolUser.id, 'u_parol')
    await assert.rejects(() => credentialsMod.verifyCredentials('kimyogar', 'XatoParol', '127.0.0.1'))

    // 3. Pochta OTP: 5 ta xato urinishdan keyin kod bekor bo'ladi va to'g'ri kod ham o'tmaydi
    const emailKodYozuv = {
      id: 'ek_1',
      token: 'email_tok_1234567890',
      kod: '741852',
      turi: 'email',
      holat: 'kutilmoqda',
      urinish: 0,
      userId: 'u_parol',
      tugashVaqti: new Date(Date.now() + 60_000),
    }
    mockState.prisma = {
      $transaction: async (fn) => fn(mockState.prisma),
      ...yaratSorovLimitMock(),
      ilovaKirishKod: {
        updateMany: async ({ where, data }) => {
          if (where.token && where.token !== emailKodYozuv.token) return { count: 0 }
          if (where.holat && emailKodYozuv.holat !== where.holat) return { count: 0 }
          if (where.urinish?.lt !== undefined && !(emailKodYozuv.urinish < where.urinish.lt)) return { count: 0 }
          if (where.urinish?.gte !== undefined && !(emailKodYozuv.urinish >= where.urinish.gte)) return { count: 0 }
          if (data.urinish?.increment) emailKodYozuv.urinish += data.urinish.increment
          if (data.holat) emailKodYozuv.holat = data.holat
          return { count: 1 }
        },
        findUnique: async ({ where }) => (where.token === emailKodYozuv.token ? emailKodYozuv : null),
      },
    }
    for (let i = 0; i < 5; i += 1) {
      const rXato = await authRoute.POST(
        reqJson('http://localhost/api/ilova/kurs/auth', {
          amal: 'email_kod_tekshir',
          token: emailKodYozuv.token,
          kod: '000000',
        }),
      )
      assert.equal(rXato.status, 400)
    }
    assert.equal(emailKodYozuv.holat, 'bekor')
    const rKeyinTogri = await authRoute.POST(
      reqJson('http://localhost/api/ilova/kurs/auth', {
        amal: 'email_kod_tekshir',
        token: emailKodYozuv.token,
        kod: '741852',
      }),
    )
    assert.equal(rKeyinTogri.status, 400)

    // 4. QR va 6-xonali kod: doska sessiyasiga 403, haqiqiy telefon sessiyasiga 200 va bir martalik almashish
    let qrYozuv = null
    mockState.prisma = {
      $transaction: async (fn) => fn(mockState.prisma),
      ...yaratSorovLimitMock(),
      kirishUrinishi: { count: async () => 0, create: async () => ({}) },
      user: {
        findUnique: async ({ where }) => ({
          id: where.id,
          userId: '888999111',
          username: 'kimyogar',
          email: 'kimyogar@example.com',
          fullName: 'Kimyogar',
          role: 'bakalavr',
          isBanned: false,
        }),
      },
      ilovaKirishKod: {
        findFirst: async ({ where }) => {
          if (!qrYozuv) return null
          if (where.kod && qrYozuv.kod !== where.kod) return null
          if (where.token && qrYozuv.token !== where.token) return null
          return qrYozuv
        },
        findUnique: async ({ where }) => (qrYozuv && qrYozuv.token === where.token ? qrYozuv : null),
        create: async ({ data }) => {
          qrYozuv = { id: 'qr_1', createdAt: new Date(), ...data }
          return qrYozuv
        },
        updateMany: async ({ where, data }) => {
          if (!qrYozuv) return { count: 0 }
          if (where.token && qrYozuv.token !== where.token) return { count: 0 }
          if (where.id && qrYozuv.id !== where.id) return { count: 0 }
          if (where.holat && qrYozuv.holat !== where.holat) return { count: 0 }
          Object.assign(qrYozuv, data)
          return { count: 1 }
        },
      },
    }

    const rQrBoshla = await authRoute.POST(reqJson('http://localhost/api/ilova/kurs/auth', { amal: 'qr_boshla' }))
    assert.equal(rQrBoshla.status, 200)
    const dQr = await rQrBoshla.json()

    // Elektron doska vaqtinchalik sessiyasidan QR tasdiqlash rad etiladi (403)
    mockState.session = { user: { id: 'u_parol', role: 'oqituvchi', doskaTugaydi: Date.now() + 60_000 } }
    const rDoskaRad = await authRoute.POST(
      reqJson('http://localhost/api/ilova/kurs/auth', { amal: 'qr_kod_tasdiqla', kod: dQr.kod }),
    )
    assert.equal(rDoskaRad.status, 403)

    // Oddiy telefon sessiyasi 6-xonali kodni tasdiqlaydi va token faqat 1 marta almashadi
    mockState.session = { user: { id: 'u_parol', role: 'bakalavr' } }
    const rQrTasdiq = await authRoute.POST(
      reqJson('http://localhost/api/ilova/kurs/auth', { amal: 'qr_kod_tasdiqla', kod: dQr.kod }),
    )
    assert.equal(rQrTasdiq.status, 200)

    const setCookie = rQrBoshla.headers.get('set-cookie') || ''
    const cookieMatch = setCookie.match(/jda_ilova_kalit=([^;]+)/)
    const mijozKalit = cookieMatch ? decodeURIComponent(cookieMatch[1]) : null
    assert.ok(mijozKalit, 'qr_boshla HttpOnly channel-binding cookie berishi shart')

    // K-3: Begona qurilma (cookie siz) tokenni almashtira olmaydi
    const almashBegona = await kursAuthMod.ilovaTokenniAlmashtir(dQr.token)
    assert.equal(almashBegona, null)

    const almash1 = await kursAuthMod.ilovaTokenniAlmashtir(dQr.token, mijozKalit)
    assert.equal(almash1?.id, 'u_parol')
    const almash2 = await kursAuthMod.ilovaTokenniAlmashtir(dQr.token, mijozKalit)
    assert.equal(almash2, null)
  })

  test('Admin panel: testTuri/sinf validatsiyasi, audio bepul bayrog‘i hamda P1 tahlil va RBAC himoyasi', async () => {
    let saqlanganTest = null
    let yangilanganAudio = null

    mockState.session = { user: { id: 'adm_1', role: 'superadmin' } }
    mockState.prisma = {
      user: {
        findUnique: async () => ({ id: 'adm_1', role: 'superadmin', isBanned: false }),
        count: async () => 1,
        findMany: async () => [
          {
            id: 'tal_1',
            userId: '123123123',
            username: 'bepul_talaba',
            fullName: 'Bepul Talaba',
            email: 'tg_9090@telegram.jdakimyo.uz',
            lastActive: null,
            telegramUlanish: { username: 'bepul_tg', chatId: '9090' },
            accounts: [],
            kursUrinishlar: [],
            audioTinglashlar: [],
            _count: {
              kursAzoliklar: 0,
              kursUrinishlar: 3,
              videoKorishlar: 0,
              audioTinglashlar: 2,
              duellarBirinchi: 1,
              duellarIkkinchi: 2,
              ilovaSavolShikoyatlar: 1,
              masalaTopshiriqlar: 0,
            },
          },
        ],
      },
      kurs: {
        findUnique: async () => ({ id: 'k_quiz', slug: 'quiz-testlar', faol: true }),
      },
      kursMavzuTest: {
        findUnique: async () => null,
        create: async ({ data }) => {
          saqlanganTest = { id: 't_new', ...data }
          return saqlanganTest
        },
      },
      kursAudio: {
        update: async ({ where, data }) => {
          yangilanganAudio = { id: where.id, ...data }
          return yangilanganAudio
        },
      },
      auditLog: { create: async () => ({}) },
    }

    const adminHeaders = { origin: 'http://localhost', host: 'localhost' }

    // Sinf raqamisiz "sinf" testi 400 bilan rad etiladi
    const rSinfXato = await adminIlovaRoute.POST(
      reqJson(
        'http://localhost/api/admin/ilova-kurs',
        {
          turi: 'test_saqla',
          kursId: 'k_quiz',
          nomi: '8-sinf nazorat',
          testTuri: 'sinf',
          sinf: null,
          savollar: beshSavol('adm'),
        },
        'POST',
        adminHeaders,
      ),
    )
    assert.equal(rSinfXato.status, 400)

    // To'g'ri sinf testi saqlanganda majburiyVideoId va darsRaqam avto tozalanadi
    const rSinfOk = await adminIlovaRoute.POST(
      reqJson(
        'http://localhost/api/admin/ilova-kurs',
        {
          turi: 'test_saqla',
          kursId: 'k_quiz',
          nomi: '8-sinf nazorat',
          testTuri: 'sinf',
          sinf: 8,
          darsRaqam: 5,
          majburiyVideoId: 'eski_vid',
          holat: 'faol',
          savollar: beshSavol('adm'),
        },
        'POST',
        adminHeaders,
      ),
    )
    assert.equal(rSinfOk.status, 200)
    assert.equal(saqlanganTest.testTuri, 'sinf')
    assert.equal(saqlanganTest.sinf, 8)
    assert.equal(saqlanganTest.darsRaqam, 0)
    assert.equal(saqlanganTest.majburiyVideoId, null)

    // Audio bobni bepul deb belgilash
    const rAudioBepul = await adminAudioRoute.POST(
      reqJson('http://localhost/api/admin/ilova-kurs/audio', { amal: 'bepul', id: 'aud_1', bepul: true }, 'POST', adminHeaders),
    )
    assert.equal(rAudioBepul.status, 200)
    assert.equal(yangilanganAudio.bepul, true)

    // P1 Tahlil: bepul foydalanuvchi ko'rinadi, kirishUsuli = 'Telegram', yo'q oxirgiFaollikAt 0 emas, null qaytadi!
    const rTahlil = await adminTahlilRoute.GET(new Request('http://localhost/api/admin/ilova-kurs/tahlil?tur=bepul'))
    assert.equal(rTahlil.status, 200)
    const dTahlil = await rTahlil.json()
    assert.equal(dTahlil.rows.length, 1)
    assert.equal(dTahlil.rows[0].kirishUsuli, 'Telegram')
    assert.equal(dTahlil.rows[0].oxirgiFaollikAt, null)
    assert.equal(dTahlil.rows[0].duelSoni, 3)
    assert.equal(dTahlil.rows[0].audioSoni, 2)
    assert.equal(dTahlil.rows[0].shikoyatSoni, 1)

    // Moderator (huquq.foydalanuvchilar = false) o'quvchilar tahlili va masala jurnalini ko'ra olmaydi (403)
    mockState.session = { user: { id: 'mod_1', role: 'moderator' } }
    mockState.prisma.user.findUnique = async () => ({ id: 'mod_1', role: 'moderator', isBanned: false })
    assert.equal((await adminTahlilRoute.GET(new Request('http://localhost/api/admin/ilova-kurs/tahlil'))).status, 403)
    assert.equal((await adminMasalaRoute.GET(new Request('http://localhost/api/admin/ilova-kurs/masala?jurnal=1'))).status, 403)
  })

  test('K00/K01 audit tuzatishlari: tahlil Prisma maydonlari, cron 1-bosqich himoyasi, duel polling/yopiq guruh va darsRaqam=0 savol banki', async () => {
    // 1. Admin tahlil faqat real Prisma schema maydonlarini so'raydi va bo'sh duelSoni ni 0 emas null qaytaradi
    mockState.session = { user: { id: 'adm_1', role: 'superadmin' } }
    let tahlilListSelect = null
    let tahlilBepulWhere = null
    let tahlilDetailSelect = null
    mockState.prisma = {
      user: {
        findUnique: async () => ({ id: 'adm_1', role: 'superadmin', isBanned: false }),
        count: async ({ where }) => {
          if (where?.kursAzoliklar?.none) tahlilBepulWhere = where
          return 1
        },
        findMany: async ({ select }) => {
          tahlilListSelect = select
          return [
            {
              id: 'u_no_duel',
              userId: '555666777',
              username: 'noduel',
              fullName: 'No Duel',
              email: 'noduel@example.com',
              lastActive: '2026-12-15T10:00:00.000Z',
              telegramUlanish: null,
              accounts: [],
              kursUrinishlar: [],
              audioTinglashlar: [],
              _count: {
                kursAzoliklar: 0,
                kursUrinishlar: 1,
                videoKorishlar: 0,
              },
            },
          ]
        },
        findFirst: async ({ select }) => {
          tahlilDetailSelect = select
          return {
            id: 'u_no_duel',
            userId: '555666777',
            username: 'noduel',
            fullName: 'No Duel',
            email: 'noduel@example.com',
            lastActive: '2026-12-15T10:00:00.000Z',
            telegramUlanish: null,
            accounts: [],
            kursAzoliklar: [],
            kursUrinishlar: [],
            duellarBirinchi: [{ kurs: { nomi: '7-sinf' }, birinchiBall: 4, ikkinchiBall: 2, golibUserId: 'u_no_duel', yakunlanganAt: '2026-12-15T11:00:00.000Z' }],
            duellarIkkinchi: [],
            audioTinglashlar: [],
            ilovaSavolShikoyatlar: [],
            masalaTopshiriqlar: [],
            videoKorishlar: [],
            qollanmaOqishlar: [],
          }
        },
      },
    }
    const rTahlilList = await adminTahlilRoute.GET(new Request('http://localhost/api/admin/ilova-kurs/tahlil?tur=bepul'))
    assert.equal(rTahlilList.status, 200)
    const dTahlilList = await rTahlilList.json()
    assert.equal(tahlilListSelect.lastActive, true)
    assert.equal(tahlilListSelect.lastActiveDate, undefined)
    assert.ok(tahlilListSelect._count.select.duellarBirinchi)
    assert.ok(tahlilListSelect._count.select.duellarIkkinchi)
    assert.equal(tahlilListSelect._count.select.birinchiDuellar, undefined)
    assert.ok(tahlilBepulWhere.OR.some((x) => Boolean(x.duellarBirinchi)))
    assert.ok(tahlilBepulWhere.OR.some((x) => Boolean(x.duellarIkkinchi)))
    assert.equal(dTahlilList.rows[0].duelSoni, null)
    assert.equal(dTahlilList.rows[0].audioSoni, null)
    assert.equal(dTahlilList.rows[0].shikoyatSoni, null)
    assert.equal(dTahlilList.rows[0].oxirgiFaollikAt, '2026-12-15T10:00:00.000Z')

    const rTahlilDetail = await adminTahlilRoute.GET(new Request('http://localhost/api/admin/ilova-kurs/tahlil?uid=u_no_duel'))
    assert.equal(rTahlilDetail.status, 200)
    const dTahlilDetail = await rTahlilDetail.json()
    assert.ok(tahlilDetailSelect.duellarBirinchi)
    assert.ok(tahlilDetailSelect.duellarIkkinchi)
    assert.equal(tahlilDetailSelect.birinchiDuellar, undefined)
    assert.equal(dTahlilDetail.duellar.length, 1)
    assert.equal(dTahlilDetail.oxirgiFaollikAt, '2026-12-15T11:00:00.000Z')

    // 2. Cron 1-bosqich himoyasi va top5MukofotlarniHisobla testTuri='kurs' filtri
    const prevCronSecret = process.env.CRON_SECRET
    process.env.CRON_SECRET = 'test-cron-secret-k01'
    let top5Where = null
    mockState.prisma = {
      kursMavzuUrinish: {
        findMany: async ({ where }) => {
          top5Where = where
          return []
        },
      },
    }
    try {
      await reytingLib.top5MukofotlarniHisobla({ majburiy: true })
      assert.deepEqual(top5Where?.test, { testTuri: 'kurs' })

      const cronHeaders = { authorization: 'Bearer test-cron-secret-k01' }
      const rKechki = await cronIlovaKechkiRoute.GET(new Request('http://localhost/api/cron/ilova-kechki', { headers: cronHeaders }))
      assert.equal(rKechki.status, 200)
      const dKechki = await rKechki.json()
      assert.equal(dKechki.otkazildi, 'bepul_bosqich')
      assert.equal(dKechki.yuborildi, 0)

      const rYangiKun = await cronYangiKunRoute.GET(new Request('http://localhost/api/cron/yangi-kun', { headers: cronHeaders }))
      assert.equal(rYangiKun.status, 200)
      const dYangiKun = await rYangiKun.json()
      assert.equal(dYangiKun.ilovaTop5?.otkazildi, 'bepul_bosqich')

      const rErtalab = await cronErtalabRoute.GET(new Request('http://localhost/api/cron/ertalab', { headers: cronHeaders }))
      assert.equal(rErtalab.status, 200)
      const dErtalab = await rErtalab.json()
      assert.equal(dErtalab.ilovaTop5?.otkazildi, 'bepul_bosqich')
      assert.equal(dErtalab.ilovaErtalabPush?.otkazildi, 'bepul_bosqich')
    } finally {
      if (prevCronSecret === undefined) delete process.env.CRON_SECRET
      else process.env.CRON_SECRET = prevCronSecret
    }

    // 3. Duel: faol bepul duel jang paytida katalog bo'shab qolsa ham 403 bermaydi,
    // polling/javob/bekor katalog JSON'ini tortmaydi va muddat tugamaganda $transaction ochmaydi
    let katalogOqishSoni = 0
    let txSoni = 0
    const faolDuel = {
      id: 'd_faol_bepul',
      kod: 'FREE77',
      kursId: 'gk_bepul-duel-sinf-7',
      turi: 'kod',
      holat: 'jarayonda',
      birinchiUserId: 'u1',
      ikkinchiUserId: 'u2',
      savollar: beshSavol('s7').map((s) => ({ ...s, testId: 't_sinf_7' })),
      savolSoni: 5,
      harSavolSoniya: 45,
      joriyIndeks: 0,
      birinchiBall: 0,
      ikkinchiBall: 0,
      birinchiSoniya: 0,
      ikkinchiSoniya: 0,
      birinchiJavoblar: {},
      ikkinchiJavoblar: {},
      savolBoshlandiAt: new Date(),
      createdAt: new Date(),
      kurs: { id: 'gk_bepul-duel-sinf-7', slug: 'bepul-duel-sinf-7', turkumTuri: 'bepul_duel', nomi: '7-sinf testlari', ketmaKet: false },
      birinchiUser: { id: 'u1', username: 'u1', role: 'bakalavr' },
      ikkinchiUser: { id: 'u2', username: 'u2', role: 'bakalavr' },
    }
    mockState.session = { user: { id: 'u1', role: 'bakalavr' } }
    mockState.prisma = {
      $transaction: async (fn) => {
        txSoni += 1
        return fn(mockState.prisma)
      },
      $queryRaw: async () => [],
      ...yaratSorovLimitMock(),
      user: { findUnique: async () => ({ id: 'u1', role: 'bakalavr', isBanned: false }) },
      kursMavzuTest: {
        findMany: async () => {
          katalogOqishSoni += 1
          return [] // katalog bo'shab qolgan holat
        },
      },
      kursDuel: {
        findUnique: async ({ where }) => (where.id === faolDuel.id || where.kod === faolDuel.kod ? faolDuel : null),
        update: async ({ data }) => {
          Object.assign(faolDuel, data)
          return faolDuel
        },
        updateMany: async ({ data }) => {
          Object.assign(faolDuel, data)
          return { count: 1 }
        },
      },
    }

    const rPoll = await duelRoute.GET(new Request('http://localhost/api/ilova/kurs/duel?id=d_faol_bepul'))
    assert.equal(rPoll.status, 200)
    assert.equal(katalogOqishSoni, 0)
    assert.equal(txSoni, 0) // muddat tugamagan -> FOR UPDATE tranzaksiya ochilmadi!

    const rJavob = await duelRoute.POST(
      reqJson('http://localhost/api/ilova/kurs/duel', { amal: 'javob', duelId: 'd_faol_bepul', indeks: 0, varId: 'a' }),
    )
    assert.equal(rJavob.status, 200)
    assert.equal(katalogOqishSoni, 0)
    assert.equal(txSoni, 1) // faqat javob yozish tranzaksiyasi, siljitish fast-path qildi

    const rBekor = await duelRoute.POST(
      reqJson('http://localhost/api/ilova/kurs/duel', { amal: 'bekor', duelId: 'd_faol_bepul' }),
    )
    assert.equal(rBekor.status, 200)
    assert.equal(katalogOqishSoni, 0)

    // 4. Bepul test (darsRaqam: 0, tartib: 3, savolBankDanSoni: 5) savol bankini darsRaqam=0 bo'yicha o'qiydi (tartib=3 emas!)
    let soralganBankDars = null
    mockState.session = { user: { id: 'u1', role: 'bakalavr' } }
    mockState.prisma = {
      $transaction: async (fn) => fn(mockState.prisma),
      user: { findUnique: async () => ({ id: 'u1', role: 'bakalavr', isBanned: false }) },
      kursMavzuTest: {
        findUnique: async () => ({
          id: 't_bank_0',
          kursId: 'k_quiz',
          slug: 'bepul-bank-test',
          nomi: '7-sinf bank testi',
          mavzuNomi: 'Atom',
          testTuri: 'sinf',
          sinf: 7,
          darsRaqam: 0,
          tartib: 3,
          holat: 'faol',
          majburiyVideoId: null,
          vaqtDaqiqa: 15,
          urinishXp: 20,
          aralashtir: false,
          izohKorsat: true,
          savollarSoni: 0,
          savolBankDanSoni: 5,
          savollar: [],
          kurs: { id: 'k_quiz', nomi: 'Quiz testlar', faol: true, ketmaKet: false },
        }),
        update: async () => ({}),
      },
      kursSavolBank: {
        findMany: async ({ where }) => {
          soralganBankDars = where.darsRaqam
          return beshSavol('bk')
        },
      },
      kursMavzuUrinish: {
        findFirst: async () => null,
        create: async ({ data }) => ({ id: 'ur_bank_1', boshlanganVaqt: new Date(), ...data }),
      },
    }
    const rBankBoshla = await testRoute.POST(
      reqJson('http://localhost/api/ilova/kurs/test', { amal: 'boshlash', testId: 't_bank_0' }),
    )
    assert.equal(rBankBoshla.status, 200)
    assert.equal(soralganBankDars, 0)
  })

  test('2-bosqich backend tuzatishlari: holat cold-start/bosh katalog, auth maktab NAT, audio kop-nusxali poyga va cron IlovaKirishKod tozalash', async () => {
    // 1. holat: bo'sh katalogda kurs.createMany va pullik urinish/belgi/audio tinglash jadvallari chaqirilmaydi
    let kursCreateManySoni = 0
    let urinishSorovSoni = 0
    let belgiSorovSoni = 0
    let tinglashSorovSoni = 0
    mockState.session = { user: { id: 'u_empty', role: 'bakalavr' } }
    mockState.prisma = {
      ilovaSozlama: { findUnique: async () => ({ id: 'asosiy' }) },
      user: {
        findUnique: async () => ({
          id: 'u_empty',
          userId: '101010101',
          username: 'empty_u',
          fullName: 'Empty User',
          role: 'bakalavr',
          isBanned: false,
          totalPoints: 0,
          experience: 0,
          level: 1,
          currentStreak: 0,
          telegramUlanish: null,
          _count: { certificates: 0, achievements: 0, ilovaPushObunalar: 0 },
        }),
      },
      kurs: {
        createMany: async () => {
          kursCreateManySoni += 1
          return { count: 0 }
        },
        findMany: async () => [{ id: 'k_audio_root', otaId: null, slug: 'audio-kitoblar', nomi: 'Audio', turkumTuri: 'audio', faol: true }],
      },
      kursElon: { findMany: async () => [] },
      kursMavzuTest: { findMany: async () => [] },
      kursAudio: { findMany: async () => [] },
      kursMavzuUrinish: {
        findMany: async () => {
          urinishSorovSoni += 1
          return []
        },
      },
      ilovaSavolBelgi: {
        findMany: async () => {
          belgiSorovSoni += 1
          return []
        },
      },
      kursAudioTinglash: {
        findMany: async () => {
          tinglashSorovSoni += 1
          return []
        },
      },
    }
    const rEmptyHolat = await holatRoute.GET(new Request('http://localhost/api/ilova/kurs/holat'))
    assert.equal(rEmptyHolat.status, 200)
    assert.equal(kursCreateManySoni, 0)
    assert.equal(urinishSorovSoni, 0)
    assert.equal(belgiSorovSoni, 0)
    assert.equal(tinglashSorovSoni, 0)

    // 2. auth GET: bitta maktab NAT IP ortidan 5 ta token x 30 marta (150 > eski 120) hammasi 200;
    // bitta token 61-marta urinsa 429 bilan to'siladi
    mockState.prisma = {
      ilovaKirishKod: {
        findFirst: async () => ({ holat: 'kutilmoqda', tugashVaqti: new Date(Date.now() + 60_000), tgUsername: null, tgIsm: null }),
      },
    }
    const natIp = '203.0.113.77'
    for (let t = 0; t < 5; t += 1) {
      const tok = `maktab_token_${t}_abcdef1234`
      for (let i = 0; i < 30; i += 1) {
        const res = await authRoute.GET(
          new Request(`http://localhost/api/ilova/kurs/auth?token=${tok}`, {
            headers: { 'x-vercel-forwarded-for': natIp },
          }),
        )
        assert.equal(res.status, 200)
      }
    }
    const spamTok = 'spam_token_single_abcdef1234'
    let spamBlocked = false
    for (let i = 0; i < 65; i += 1) {
      const res = await authRoute.GET(
        new Request(`http://localhost/api/ilova/kurs/auth?token=${spamTok}`, {
          headers: { 'x-vercel-forwarded-for': '203.0.113.78' },
        }),
      )
      if (res.status === 429) {
        spamBlocked = true
        break
      }
    }
    assert.equal(spamBlocked, true)

    // 3. audio POST: boshqa serverless nusxa yangiroq vaqt yozgan bo'lsa (updateMany count=0), eskirganSorov: true qaytadi
    mockState.session = { user: { id: 'u_aud', role: 'bakalavr' } }
    const hozirMs = Date.now()
    let readCall = 0
    mockState.prisma = {
      user: { findUnique: async () => ({ id: 'u_aud', role: 'bakalavr', isBanned: false }) },
      kursAudio: {
        findUnique: async () => ({
          id: 'aud_race',
          kursId: 'k_audio_7',
          bepul: true,
          holat: 'faol',
          davomiylikSoniya: 300,
          kurs: { faol: true },
          ovozlar: [],
        }),
      },
      kursAudioTinglash: {
        findUnique: async () => {
          readCall += 1
          return readCall === 1
            ? { audioId: 'aud_race', userId: 'u_aud', oxirgiSoniya: 40, jamiSoniya: 300, tinglandi: false, oxirgiTinglanganAt: new Date(hozirMs - 5000) }
            : { audioId: 'aud_race', userId: 'u_aud', oxirgiSoniya: 180, jamiSoniya: 300, tinglandi: false, oxirgiTinglanganAt: new Date(hozirMs - 500) }
        },
        updateMany: async () => ({ count: 0 }),
      },
    }
    const rAudioRace = await audioRoute.POST(
      reqJson('http://localhost/api/ilova/kurs/audio', {
        audioId: 'aud_race',
        oxirgiSoniya: 65,
        hodisaVaqtiMs: hozirMs - 2000,
      }),
    )
    assert.equal(rAudioRace.status, 200)
    const dAudioRace = await rAudioRace.json()
    assert.equal(dAudioRace.eskirganSorov, true)
    assert.equal(dAudioRace.tinglash.oxirgiSoniya, 180)

    // 4. cron/yangi-kun: muddati 24 soatdan ko'p o'tgan IlovaKirishKod yozuvlarini tozalaydi
    const prevCronSecret = process.env.CRON_SECRET
    process.env.CRON_SECRET = 'test-cron-secret-k01-r2'
    let deleteWhere = null
    mockState.prisma = {
      ilovaKirishKod: {
        deleteMany: async ({ where }) => {
          deleteWhere = where
          return { count: 14 }
        },
      },
    }
    try {
      const rCron = await cronYangiKunRoute.GET(
        new Request('http://localhost/api/cron/yangi-kun', {
          headers: { authorization: 'Bearer test-cron-secret-k01-r2' },
        }),
      )
      assert.equal(rCron.status, 200)
      const dCron = await rCron.json()
      assert.equal(dCron.ilovaKirishKodTozalandi, 14)
      assert.ok(deleteWhere?.tugashVaqti?.lt instanceof Date)
      const farqMs = Date.now() - deleteWhere.tugashVaqti.lt.getTime()
      assert.ok(farqMs >= 23 * 3600 * 1000 && farqMs <= 25 * 3600 * 1000)
    } finally {
      if (prevCronSecret === undefined) delete process.env.CRON_SECRET
      else process.env.CRON_SECRET = prevCronSecret
    }
  })

  test('K01 audio old=null poygasi: ikki mustaqil server nusxasida kechikkan 21s yozuv 24s ni ustidan yozmaydi', async () => {
    // Ikki alohida modul nusxasi (har birida mustaqil audioSyncNavbatMap — xuddi 2 ta Vercel serverless nusxasidek)
    const audioRouteNusxaA = await import(new URL('../app/api/ilova/kurs/audio/route.js?nusxa=a', import.meta.url).href)
    const audioRouteNusxaB = await import(new URL('../app/api/ilova/kurs/audio/route.js?nusxa=b', import.meta.url).href)

    const yaratPoygaBaza = ({ kechiktirSoniya }) => {
      let yozuv = null
      let birinchiOqishSoni = 0
      let ikkalaOqdiResolve
      const ikkalaOqdi = new Promise((resolve) => {
        ikkalaOqdiResolve = resolve
      })
      let birinchiYozdiResolve
      const birinchiYozdi = new Promise((resolve) => {
        birinchiYozdiResolve = resolve
      })
      let upsertSoni = 0
      let p2002Soni = 0

      const prismaMock = {
        user: { findUnique: async () => ({ id: 'u_race_null', role: 'bakalavr', isBanned: false }) },
        kursAudio: {
          findUnique: async () => ({
            id: 'aud_race_null',
            kursId: 'k_audio_7',
            bepul: true,
            holat: 'faol',
            davomiylikSoniya: 600,
            kurs: { faol: true },
            ovozlar: [],
          }),
        },
        kursAudioTinglash: {
          findUnique: async () => {
            if (!yozuv && birinchiOqishSoni < 2) {
              birinchiOqishSoni += 1
              if (birinchiOqishSoni === 2) ikkalaOqdiResolve()
              await ikkalaOqdi
              return null
            }
            return yozuv ? { ...yozuv } : null
          },
          create: async ({ data }) => {
            if (data.oxirgiSoniya === kechiktirSoniya) {
              await birinchiYozdi
            }
            if (yozuv) {
              p2002Soni += 1
              throw Object.assign(new Error('Unique constraint failed on the fields: (`audioId`,`userId`)'), {
                code: 'P2002',
              })
            }
            yozuv = { id: 'kat_race_1', ...data }
            birinchiYozdiResolve()
            return { ...yozuv }
          },
          updateMany: async ({ where, data }) => {
            if (!yozuv) return { count: 0 }
            const lteVaqt = where?.oxirgiTinglanganAt?.lte
            if (lteVaqt && new Date(yozuv.oxirgiTinglanganAt).getTime() > new Date(lteVaqt).getTime()) {
              return { count: 0 }
            }
            yozuv = { ...yozuv, ...data }
            return { count: 1 }
          },
          upsert: async ({ create, update }) => {
            upsertSoni += 1
            yozuv = yozuv ? { ...yozuv, ...update } : { id: 'kat_upsert', ...create }
            return { ...yozuv }
          },
        },
      }

      return {
        prismaMock,
        holatOl: () => ({ yozuv, upsertSoni, p2002Soni }),
      }
    }

    mockState.session = { user: { id: 'u_race_null', role: 'bakalavr' } }
    const t0 = Date.now() - 10_000

    // 1-holat: ikkala nusxa old=null o'qiydi; 24s (t0+4000) birinchi create qiladi, kechikkan 21s (t0+1000) keyin keladi
    const baza1 = yaratPoygaBaza({ kechiktirSoniya: 21 })
    mockState.prisma = baza1.prismaMock

    const [res24, res21] = await Promise.all([
      audioRouteNusxaA.POST(
        reqJson('http://localhost/api/ilova/kurs/audio', {
          audioId: 'aud_race_null',
          oxirgiSoniya: 24,
          jamiSoniya: 600,
          hodisaVaqtiMs: t0 + 4000,
        }),
      ),
      audioRouteNusxaB.POST(
        reqJson('http://localhost/api/ilova/kurs/audio', {
          audioId: 'aud_race_null',
          oxirgiSoniya: 21,
          jamiSoniya: 600,
          hodisaVaqtiMs: t0 + 1000,
        }),
      ),
    ])

    assert.equal(res24.status, 200)
    assert.equal(res21.status, 200)
    const d24 = await res24.json()
    const d21 = await res21.json()

    assert.equal(d24.tinglash.oxirgiSoniya, 24)
    assert.equal(d24.eskirganSorov, undefined)
    assert.equal(d21.eskirganSorov, true)
    assert.equal(d21.tinglash.oxirgiSoniya, 24)
    assert.equal(d21.yangiTinglandi, false)

    const h1 = baza1.holatOl()
    assert.equal(h1.upsertSoni, 0, 'create mavjud bo‘lganda shartsiz upsert ishlatilmasligi kerak')
    assert.equal(h1.p2002Soni, 1)
    assert.equal(h1.yozuv?.oxirgiSoniya, 24, 'Yakuniy bazadagi holat 24 soniya bo‘lib qolishi shart')

    // 2-holat (teskari tartib): ikkala nusxa old=null o'qiydi; 21s (t0+1000) birinchi create qiladi, yangiroq 24s (t0+4000) P2002 dan keyin 24s ga yangilaydi
    const baza2 = yaratPoygaBaza({ kechiktirSoniya: 24 })
    mockState.prisma = baza2.prismaMock

    const [res21Oldin, res24Keyin] = await Promise.all([
      audioRouteNusxaA.POST(
        reqJson('http://localhost/api/ilova/kurs/audio', {
          audioId: 'aud_race_null',
          oxirgiSoniya: 21,
          jamiSoniya: 600,
          hodisaVaqtiMs: t0 + 1000,
        }),
      ),
      audioRouteNusxaB.POST(
        reqJson('http://localhost/api/ilova/kurs/audio', {
          audioId: 'aud_race_null',
          oxirgiSoniya: 24,
          jamiSoniya: 600,
          hodisaVaqtiMs: t0 + 4000,
        }),
      ),
    ])

    assert.equal(res21Oldin.status, 200)
    assert.equal(res24Keyin.status, 200)
    const d24Keyin = await res24Keyin.json()
    assert.equal(d24Keyin.eskirganSorov, undefined)
    assert.equal(d24Keyin.tinglash.oxirgiSoniya, 24)

    const h2 = baza2.holatOl()
    assert.equal(h2.upsertSoni, 0)
    assert.equal(h2.p2002Soni, 1)
    assert.equal(h2.yozuv?.oxirgiSoniya, 24)
  })

  test('Chuqur audit 7 ta tuzatish: duel muddati/parallel xona, mashq P2025, shikoyat dublikat/bank, webhook 1-bosqich, auth NAT kvota, audio diktor davomiyligi, tahlil duel faolligi', async () => {
    // 1. Duel qoshilish: 10 daqiqadan oshgan kutmoqda xonaga kirish 404 bilan rad etiladi va bekor qilinadi;
    // yangi xonaga qo'shilganda esa o'quvchining o'z eski kutmoqda xonasi yopiladi.
    mockState.session = { user: { id: 'u_join2', role: 'bakalavr' } }
    const guruhKurs = { id: 'k_duel_8', slug: 'bepul-duel-sinf-8', nomi: '8-sinf testlari', faol: true, turkumTuri: 'bepul_duel' }
    const ochiqSinfTest = {
      id: 't_d8',
      kursId: 'k_quiz',
      slug: 't-d8',
      nomi: '8-sinf',
      mavzuNomi: 'Oksidlar',
      testTuri: 'sinf',
      sinf: 8,
      tartib: 1,
      darsRaqam: 0,
      holat: 'faol',
      boshlanishVaqti: null,
      tugashVaqti: null,
      majburiyVideoId: null,
      savolBankDanSoni: 0,
      savollar: beshSavol('d8', 10),
      kurs: { id: 'k_quiz', faol: true, ketmaKet: false },
    }
    const duelSavollar = beshSavol('d8', 10).map((s) => ({ ...s, testId: 't_d8', sourceTestId: 't_d8' }))
    const eskiXona = {
      id: 'duel_eski',
      kod: 'ESKI88',
      kursId: 'k_duel_8',
      holat: 'kutmoqda',
      birinchiUserId: 'u_host1',
      ikkinchiUserId: null,
      savollar: duelSavollar,
      createdAt: new Date(Date.now() - 15 * 60 * 1000),
      birinchiUser: { id: 'u_host1', isBanned: false },
    }
    const yangiXona = {
      id: 'duel_yangi',
      kod: 'YANG88',
      kursId: 'k_duel_8',
      turi: 'kod',
      holat: 'kutmoqda',
      birinchiUserId: 'u_host1',
      ikkinchiUserId: null,
      savollar: duelSavollar,
      savolSoni: 5,
      harSavolSoniya: 45,
      joriyIndeks: 0,
      birinchiBall: 0,
      ikkinchiBall: 0,
      birinchiSoniya: 0,
      ikkinchiSoniya: 0,
      birinchiJavoblar: {},
      ikkinchiJavoblar: {},
      createdAt: new Date(Date.now() - 30 * 1000),
      savolBoshlandiAt: null,
      kurs: guruhKurs,
      birinchiUser: { id: 'u_host1', username: 'host1', fullName: 'Host', isBanned: false, role: 'bakalavr' },
      ikkinchiUser: null,
    }
    const duelUpdateCalls = []
    mockState.prisma = {
      ...yaratSorovLimitMock(),
      user: { findUnique: async () => ({ id: 'u_join2', role: 'bakalavr', isBanned: false }) },
      kursMavzuTest: { findMany: async () => [ochiqSinfTest] },
      kurs: { findMany: async () => [guruhKurs] },
      kursDuel: {
        findFirst: async () => null,
        findUnique: async ({ where }) => {
          if (where.kod === 'ESKI88') return eskiXona
          if (where.kod === 'YANG88' || where.id === 'duel_yangi') return yangiXona
          return null
        },
        updateMany: async ({ where, data }) => {
          duelUpdateCalls.push({ where, data })
          if (where.id === 'duel_yangi' && where.holat === 'kutmoqda') {
            yangiXona.holat = 'jarayonda'
            yangiXona.ikkinchiUserId = data.ikkinchiUserId
            yangiXona.savolBoshlandiAt = data.savolBoshlandiAt
            return { count: 1 }
          }
          return { count: 1 }
        },
      },
    }

    const rEski = await duelRoute.POST(
      reqJson('http://localhost/api/ilova/kurs/duel', { amal: 'qoshilish', kod: 'ESKI88' }),
    )
    assert.equal(rEski.status, 404)
    assert.ok(duelUpdateCalls.some((c) => c.where?.id === 'duel_eski' && c.data?.holat === 'bekor'))

    const rYangi = await duelRoute.POST(
      reqJson('http://localhost/api/ilova/kurs/duel', { amal: 'qoshilish', kod: 'YANG88' }),
    )
    assert.equal(rYangi.status, 200)
    assert.ok(
      duelUpdateCalls.some(
        (c) =>
          c.where?.birinchiUserId === 'u_join2' &&
          c.where?.holat === 'kutmoqda' &&
          c.where?.id?.not === 'duel_yangi' &&
          c.data?.holat === 'bekor',
      ),
      'Yangi duelga qo‘shilgach o‘quvchining o‘z eski kutmoqda xonasi yopilishi shart',
    )

    // 2. Mashq: POST belgila delete P2025 da 500 bermaydi va GET 1-bosqichda faqat bepul test belgilarini so'raydi
    mockState.session = { user: { id: 'u_m1', role: 'bakalavr' } }
    let belgiGetWhere = null
    mockState.prisma = {
      user: { findUnique: async () => ({ id: 'u_m1', role: 'bakalavr', isBanned: false }) },
      kursMavzuTest: { findUnique: async () => ochiqSinfTest },
      kursMavzuUrinish: {
        findFirst: async () => ({ id: 'ur_m1' }),
        findMany: async () => [],
      },
      ilovaSavolBelgi: {
        findUnique: async () => ({ id: 'b_race' }),
        delete: async () => {
          throw Object.assign(new Error('Record to delete does not exist'), { code: 'P2025' })
        },
        findMany: async ({ where }) => {
          belgiGetWhere = where
          return []
        },
      },
    }
    const rBelgiP2025 = await mashqRoute.POST(
      reqJson('http://localhost/api/ilova/kurs/mashq', {
        amal: 'belgila',
        testId: 't_d8',
        savolId: 'd8_q1',
      }),
    )
    assert.equal(rBelgiP2025.status, 200)
    assert.equal((await rBelgiP2025.json()).saqlangan, false)

    const rMashqGet = await mashqRoute.GET(new Request('http://localhost/api/ilova/kurs/mashq?turi=saqlangan'))
    assert.equal(rMashqGet.status, 200)
    assert.deepEqual(belgiGetWhere?.test?.testTuri?.in, ['sinf', 'abituriyent'])

    // 3. Savol shikoyati: parallel qayta urinishda faqat 1 ta yozuv yaratiladi; bankli bo'lmagan testda begona bank savoli 404 beradi
    mockState.session = { user: { id: 'u_sh1', role: 'bakalavr' } }
    let shikoyatRow = null
    let shikoyatCreateSoni = 0
    let lockSoni = 0
    let txChain = Promise.resolve()
    mockState.prisma = {
      user: { findUnique: async () => ({ id: 'u_sh1', role: 'bakalavr', isBanned: false }) },
      kursMavzuTest: { findUnique: async () => ochiqSinfTest },
      kursSavolBank: {
        findFirst: async () => ({ id: 'pullik_bank_q9', matn: 'Yopiq pullik dars savoli' }),
      },
      $transaction: async (fn) => {
        const old = txChain
        let rel
        txChain = old.then(() => new Promise((r) => { rel = r }))
        await old
        try {
          return await fn({
            $queryRaw: async () => {
              lockSoni += 1
              return [{ id: 'u_sh1' }]
            },
            ilovaSavolShikoyat: {
              findFirst: async () => shikoyatRow,
              count: async () => (shikoyatRow ? 1 : 0),
              create: async ({ data }) => {
                shikoyatCreateSoni += 1
                shikoyatRow = { id: 'sh_dedup_1', holat: 'yangi', createdAt: new Date(), ...data }
                return shikoyatRow
              },
            },
          })
        } finally {
          rel()
        }
      },
    }
    const rBegonaBank = await savolShikoyatRoute.POST(
      reqJson('http://localhost/api/ilova/kurs/savol-shikoyati', {
        testId: 't_d8',
        savolId: 'pullik_bank_q9',
        sabab: 'matn',
      }),
    )
    assert.equal(rBegonaBank.status, 404, 'savolBankDanSoni=0 testga urinishId siz begona bank savoli bog‘lanmasligi shart')

    const [rSh1, rSh2] = await Promise.all([
      savolShikoyatRoute.POST(
        reqJson('http://localhost/api/ilova/kurs/savol-shikoyati', { testId: 't_d8', savolId: 'd8_q1', sabab: 'matn' }),
      ),
      savolShikoyatRoute.POST(
        reqJson('http://localhost/api/ilova/kurs/savol-shikoyati', { testId: 't_d8', savolId: 'd8_q1', sabab: 'matn' }),
      ),
    ])
    assert.equal(rSh1.status, 200)
    assert.equal(rSh2.status, 200)
    const dSh1 = await rSh1.json()
    const dSh2 = await rSh2.json()
    assert.equal(shikoyatCreateSoni, 1, 'Parallel qayta urinishda faqat 1 ta shikoyat yozilishi shart')
    assert.equal(lockSoni, 2)
    assert.equal([dSh1.allaqachon, dSh2.allaqachon].filter(Boolean).length, 1)

    // 4. Tolov webhook: 1-bosqichda kalitlar bor bo'lsa ham 503 bilan yopiq
    const prevPayme = process.env.PAYME_MERCHANT_KEY
    process.env.PAYME_MERCHANT_KEY = 'test-payme-secret'
    try {
      const rWebhook = await tolovWebhookRoute.POST(
        reqJson('http://localhost/api/ilova/kurs/tolov/webhook', { method: 'CheckPerformTransaction', params: {} }),
      )
      assert.equal(rWebhook.status, 503)
      assert.equal((await rWebhook.json()).sabab, 'bepul_bosqich')
    } finally {
      if (prevPayme === undefined) delete process.env.PAYME_MERCHANT_KEY
      else process.env.PAYME_MERCHANT_KEY = prevPayme
    }

    // 5. Auth: email/royxat forma xatosida IP kvota (sorovLimit.upsert/update) sarflanmaydi
    let ipQaydSoni = 0
    mockState.prisma = {
      sorovLimit: {
        findUnique: async () => null,
        upsert: async () => {
          ipQaydSoni += 1
          return {}
        },
        update: async () => {
          ipQaydSoni += 1
          return {}
        },
      },
    }
    const rBadEmail = await authRoute.POST(
      reqJson(
        'http://localhost/api/ilova/kurs/auth',
        { amal: 'email_kod_yubor', email: 'not-an-email' },
        'POST',
        { 'x-vercel-forwarded-for': '203.0.113.99' },
      ),
    )
    assert.equal(rBadEmail.status, 400)
    const rBadReg = await authRoute.POST(
      reqJson(
        'http://localhost/api/ilova/kurs/auth',
        { amal: 'royxat', fullName: 'A', username: 'x', email: 'bad', password: '123' },
        'POST',
        { 'x-vercel-forwarded-for': '203.0.113.99' },
      ),
    )
    assert.equal(rBadReg.status, 400)
    assert.equal(ipQaydSoni, 0, 'Validatsiya xatosi maktab NAT IP kvotasini yeb qo‘ymasligi shart')

    // 6. Holat: ko'p diktorli audioda bob davomiyligi null bo'lsa faol diktor davomiyligi (420s -> 50%) olinadi
    mockState.session = { user: { id: 'u_h_aud', role: 'bakalavr' } }
    mockState.prisma = {
      ilovaSozlama: { findUnique: async () => null },
      user: {
        findUnique: async () => ({
          id: 'u_h_aud',
          userId: '101010101',
          username: 'auduser',
          fullName: 'Audio User',
          email: 'aud@example.com',
          role: 'bakalavr',
          isBanned: false,
          experience: 0,
          totalPoints: 0,
          level: 1,
          currentStreak: 0,
          longestStreak: 0,
          createdAt: new Date(),
          telegramUlanish: null,
          _count: { certificates: 0, achievements: 0, ilovaPushObunalar: 0 },
        }),
      },
      kursElon: { findMany: async () => [] },
      kursMavzuTest: { findMany: async () => [] },
      kursAudio: {
        findMany: async () => [
          {
            id: 'aud_multi',
            kursId: 'k_aud_root',
            darsRaqam: 1,
            nomi: 'Atom tuzilishi',
            tavsif: null,
            muqovaUrl: null,
            davomiylikSoniya: null,
            bepul: true,
            holat: 'faol',
            tartib: 1,
            kurs: { id: 'k_aud_root', nomi: 'Audio kitoblar', faol: true },
            ovozlar: [
              { id: 'ov_1', diktorSlug: 'ali', diktorNomi: 'Ali', davomiylikSoniya: 300, standart: true, tartib: 1 },
              { id: 'ov_2', diktorSlug: 'madina', diktorNomi: 'Madina', davomiylikSoniya: 420, standart: false, tartib: 2 },
            ],
          },
        ],
      },
      kursAudioTinglash: {
        findMany: async () => [
          { audioId: 'aud_multi', userId: 'u_h_aud', oxirgiSoniya: 210, jamiSoniya: 0, tinglandi: false, oxirgiDiktorSlug: 'madina' },
        ],
      },
      kurs: {
        findMany: async () => [{ id: 'k_aud_root', otaId: null, slug: 'audio-kitoblar', nomi: 'Audio kitoblar', turkumTuri: 'audio' }],
      },
    }
    const rHolatAud = await holatRoute.GET(new Request('http://localhost/api/ilova/kurs/holat'))
    assert.equal(rHolatAud.status, 200)
    const dHolatAud = await rHolatAud.json()
    assert.equal(dHolatAud.audiolar[0].davomiylikSoniya, 420)
    assert.equal(dHolatAud.audiolar[0].tinglash.jamiSoniya, 420)
    assert.equal(dHolatAud.audiolar[0].tinglash.foiz, 50)

    // 7. Admin tahlil ro'yxati: faqat duel o'ynagan bepul o'quvchining oxirgiFaollikAt i dueldan olinadi
    mockState.session = { user: { id: 'adm_1', role: 'superadmin' } }
    const duelSanaIso = '2026-12-15T14:30:00.000Z'
    let listSelect = null
    mockState.prisma = {
      user: {
        findUnique: async () => ({ id: 'adm_1', role: 'superadmin', isBanned: false }),
        count: async () => 1,
        findMany: async ({ select }) => {
          listSelect = select
          return [
            {
              id: 'u_duel_only',
              userId: '202020202',
              username: 'duelchi',
              fullName: 'Duelchi',
              email: 'duelchi@example.com',
              lastActive: null,
              telegramUlanish: null,
              accounts: [],
              kursUrinishlar: [],
              audioTinglashlar: [],
              duellarBirinchi: [{ yakunlanganAt: new Date(duelSanaIso) }],
              duellarIkkinchi: [],
              _count: {
                kursAzoliklar: 0,
                kursUrinishlar: 0,
                videoKorishlar: 0,
                audioTinglashlar: 0,
                duellarBirinchi: 2,
                duellarIkkinchi: 0,
                ilovaSavolShikoyatlar: 0,
                masalaTopshiriqlar: 0,
              },
            },
          ]
        },
      },
    }
    const rTahlilDuel = await adminTahlilRoute.GET(new Request('http://localhost/api/admin/ilova-kurs/tahlil?tur=bepul'))
    assert.equal(rTahlilDuel.status, 200)
    const dTahlilDuel = await rTahlilDuel.json()
    assert.ok(listSelect?.duellarBirinchi && listSelect?.duellarIkkinchi)
    assert.equal(dTahlilDuel.rows[0].duelSoni, 2)
    assert.equal(dTahlilDuel.rows[0].oxirgiFaollikAt, duelSanaIso)
  })

  test('Qayta audit 4 ta tuzatish: reytingdan moderatorni chiqarish, admin audio blob/P2025, TG 1-klik isBanned/1-bosqich, test javoblar limiti', async () => {
    // 1. kursTestReytinginiOl moderator rolini ham o'quvchi TOP-5 dan chiqaradi
    let reytingNotIn = null
    mockState.prisma = {
      kursMavzuUrinish: {
        findMany: async ({ where }) => {
          reytingNotIn = where?.user?.role?.notIn || null
          return []
        },
      },
    }
    await reytingLib.kursTestReytinginiOl({ testId: 't_mod', joriyUserId: 'u1', mukofotsiz: true })
    assert.deepEqual(reytingNotIn, ['admin', 'superadmin', 'moderator'])

    // 2. Admin audio: ovoz_saqla manbaTuri='blob' audioUrl siz 400 beradi; yo'q ID da P2025 -> 404
    mockState.session = { user: { id: 'adm_1', role: 'superadmin' } }
    const adminHeaders = { origin: 'http://localhost', host: 'localhost' }
    mockState.prisma = {
      user: { findUnique: async () => ({ id: 'adm_1', role: 'superadmin', isBanned: false }) },
      kursAudio: {
        findUnique: async () => ({ id: 'aud_1' }),
        update: async () => {
          throw Object.assign(new Error('Record not found'), { code: 'P2025' })
        },
      },
    }
    const rBlobNull = await adminAudioRoute.POST(
      reqJson(
        'http://localhost/api/admin/ilova-kurs/audio',
        { amal: 'ovoz_saqla', audioId: 'aud_1', diktorNomi: 'Ali', manbaTuri: 'blob', audioUrl: '' },
        'POST',
        adminHeaders,
      ),
    )
    assert.equal(rBlobNull.status, 400)

    const rAudio404 = await adminAudioRoute.POST(
      reqJson(
        'http://localhost/api/admin/ilova-kurs/audio',
        { amal: 'bepul', id: 'aud_yoq', bepul: true },
        'POST',
        adminHeaders,
      ),
    )
    assert.equal(rAudio404.status, 404)

    // 3. Telegram webhook sayt:tolov: 1-bosqichda tasdiqlash va bloklangan admin to'siladi
    const prevTgTok = process.env.TELEGRAM_BOT_TOKEN
    const prevTgSir = process.env.TELEGRAM_WEBHOOK_SIR
    process.env.TELEGRAM_BOT_TOKEN = 'test-bot-tok'
    process.env.TELEGRAM_WEBHOOK_SIR = 'test-tg-secret-123'
    let tolovQarorChaqirildi = false
    try {
      mockState.prisma = {
        telegramUlanish: {
          findUnique: async ({ where }) => {
            if (where.chatId === '9001') return { user: { id: 'adm_faol', role: 'superadmin', isBanned: false } }
            if (where.chatId === '9002') return { user: { id: 'adm_ban', role: 'superadmin', isBanned: true } }
            return null
          },
        },
        $transaction: async () => {
          tolovQarorChaqirildi = true
          return { ok: false }
        },
      }
      const rTgBepul = await telegramWebhookRoute.POST(
        reqJson(
          'http://localhost/api/telegram/webhook',
          {
            callback_query: {
              id: 'cb_1',
              from: { id: 9001 },
              message: { chat: { id: 9001, type: 'private' }, message_id: 10 },
              data: 'sayt:tolov:ok:tol_1',
            },
          },
          'POST',
          { 'x-telegram-bot-api-secret-token': 'test-tg-secret-123' },
        ),
      )
      assert.equal(rTgBepul.status, 200)

      const rTgBan = await telegramWebhookRoute.POST(
        reqJson(
          'http://localhost/api/telegram/webhook',
          {
            callback_query: {
              id: 'cb_2',
              from: { id: 9002 },
              message: { chat: { id: 9002, type: 'private' }, message_id: 11 },
              data: 'sayt:tolov:rad:tol_1',
            },
          },
          'POST',
          { 'x-telegram-bot-api-secret-token': 'test-tg-secret-123' },
        ),
      )
      assert.equal(rTgBan.status, 200)
      assert.equal(tolovQarorChaqirildi, false, '1-bosqichda yoki bloklangan adminda tolovniQarorQil ishlamasligi shart')
    } finally {
      if (prevTgTok === undefined) delete process.env.TELEGRAM_BOT_TOKEN
      else process.env.TELEGRAM_BOT_TOKEN = prevTgTok
      if (prevTgSir === undefined) delete process.env.TELEGRAM_WEBHOOK_SIR
      else process.env.TELEGRAM_WEBHOOK_SIR = prevTgSir
    }

    // 4. Test POST saqlash: javoblar JSON obyekti 300 ta kalit bilan chegaralanadi
    mockState.session = { user: { id: 'u_cap', role: 'bakalavr' } }
    let saqlanganJavoblar = null
    mockState.prisma = {
      user: { findUnique: async () => ({ id: 'u_cap', role: 'bakalavr', isBanned: false }) },
      kursMavzuUrinish: {
        findUnique: async () => ({
          id: 'ur_cap',
          userId: 'u_cap',
          testId: 't_cap',
          holat: 'jarayonda',
          boshlanganVaqt: new Date(),
          javoblar: {},
          test: {
            id: 't_cap',
            kursId: 'k_quiz',
            testTuri: 'sinf',
            sinf: 8,
            darsRaqam: 0,
            holat: 'faol',
            majburiyVideoId: null,
            vaqtDaqiqa: 20,
            kurs: { id: 'k_quiz', faol: true, ketmaKet: false },
          },
        }),
        updateMany: async ({ data }) => {
          saqlanganJavoblar = data.javoblar
          return { count: 1 }
        },
      },
    }
    const kopJavoblar = {}
    for (let i = 0; i < 400; i += 1) {
      kopJavoblar[`q_${i}`] = 'a'
    }
    const rCap = await testRoute.POST(
      reqJson('http://localhost/api/ilova/kurs/test', {
        amal: 'saqlash',
        urinishId: 'ur_cap',
        javoblar: kopJavoblar,
      }),
    )
    assert.equal(rCap.status, 200)
    assert.equal(Object.keys(saqlanganJavoblar || {}).length, 300)
  })

  test('Audit A: bepulAudiolarniTartibla 7->8->9->10 sinf tartibida guruhlaydi, moderator/count filtri va P2002 seed himoyasi ishlaydi', async () => {
    const { bepulAudiolarniTartibla } = await import('../lib/ilova-bepul.js')
    const { yettiKategoriyaTaminla } = await import('../lib/ilova-daraxt.js')
    const fs = await import('node:fs')
    const path = await import('node:path')
    const { fileURLToPath } = await import('node:url')
    const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

    // 1. 10-sinf, 8-sinf, 7-sinf, 9-sinf aralash kelganda aniq maktab tartibida (7 -> 8 -> 9 -> 10) guruhlanadi
    const aralash = [
      { id: 'a10_1', darsRaqam: 1, tartib: 1, kurs: { id: 'k10', nomi: '10-sinf audio kitobi', tartib: 0 } },
      { id: 'a8_2', darsRaqam: 2, tartib: 2, kurs: { id: 'k8', nomi: '8-sinf audio kitobi', tartib: 0 } },
      { id: 'a7_1', darsRaqam: 1, tartib: 1, kurs: { id: 'k7', nomi: '7-sinf audio kitobi', tartib: 0 } },
      { id: 'a9_1', darsRaqam: 1, tartib: 1, kurs: { id: 'k9', nomi: '9-sinf audio kitobi', tartib: 0 } },
      { id: 'a8_1', darsRaqam: 1, tartib: 1, kurs: { id: 'k8', nomi: '8-sinf audio kitobi', tartib: 0 } },
      { id: 'a7_2', darsRaqam: 2, tartib: 2, kurs: { id: 'k7', nomi: '7-sinf audio kitobi', tartib: 0 } },
    ]
    const tartibli = bepulAudiolarniTartibla(aralash)
    assert.deepEqual(
      tartibli.map((x) => x.id),
      ['a7_1', 'a7_2', 'a8_1', 'a8_2', 'a9_1', 'a10_1'],
      'Audioboblar 7 -> 8 -> 9 -> 10 sinf va ichki bob tartibida chiqishi shart',
    )

    // 2. yettiKategoriyaTaminla bo‘sh bazada parallel P2002 xatosida yiqilmaydi
    mockState.prisma = {
      kurs: {
        createMany: async () => ({ count: 0 }),
        findMany: async () => [
          { id: 'k_kimyo0', slug: 'kimyo-0-dan', otaId: null, narxSom: 0 },
          { id: 'k_org', slug: 'organik-kimyo-0-dan', otaId: null, narxSom: 0 },
        ],
        create: async () => {
          const e = new Error('Unique constraint failed')
          e.code = 'P2002'
          throw e
        },
        update: async () => ({}),
      },
    }
    await assert.doesNotReject(() => yettiKategoriyaTaminla({ majburiy: true }))

    // 3. Moderator filtri (admin + holat 2-bosqich) va Stage 1 _count filtri joyida
    const adminSrc = fs.readFileSync(path.join(root, 'app/api/admin/ilova-kurs/route.js'), 'utf8')
    const holatSrc = fs.readFileSync(path.join(root, 'app/api/ilova/kurs/holat/route.js'), 'utf8')
    assert.equal(/notIn:\s*\['admin',\s*'superadmin'\]/.test(adminSrc), false, 'Admin route da moderator ham chiqarilishi shart')
    assert.equal(/notIn:\s*\['admin',\s*'superadmin'\]/.test(holatSrc), false, 'Holat route da moderator ham chiqarilishi shart')
    assert.match(holatSrc, /haqiqiyKursId:\s*a\.kursId/)
  })
})
