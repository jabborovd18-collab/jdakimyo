// test/ilova-kurs-anticheat.test.js
// Haqiqiy runtime/marshrut testlari: Anti-cheat va TOP-5 reyting himoyasi (K-18, K-19, K1, K2, K7, J13, P1, P2)
import { register } from 'node:module'
import { describe, test, beforeEach } from 'node:test'
import assert from 'node:assert/strict'

// Ikkinchi bosqich (pullik kurslar) regressiya sinovlari; amaldagi 1-bosqich test/ilova-kurs-bepul-bosqich.test.js da sukut holatda tekshiriladi.
process.env.ILOVA_BEPUL_BOSQICH = 'false'
register('./helpers/ilova-loader-hooks.mjs', import.meta.url)

const { mockState, resetMocks } = await import('./helpers/mocks/state.mjs')
const videoMod = await import('@/lib/ilova-video')
const kursMod = await import('@/lib/ilova-kurs')
const masalaLib = await import('@/lib/ilova-masala-v1')
const testRoute = await import('@/app/api/ilova/kurs/test/route')
const duelRoute = await import('@/app/api/ilova/kurs/duel/route')
const masalaRoute = await import('@/app/api/ilova/kurs/masala/route')

function jsonReq(url, body) {
  return new Request(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  })
}

describe('Batch 1D — Anti-cheat va Reyting himoyasi (Red -> Green)', () => {
  beforeEach(() => {
    resetMocks()
  })

  test('K-18 (Video): deltaWallSoniya=0 da maxSoniya o‘smaydi va 1 soatlik video 40% dan tez tugamaydi', () => {
    const p1 = videoMod.videoProgressHisobla({
      avvalgi: { maxSoniya: 10, yigilganSoniya: 10, jamiSoniya: 3600, tugallandi: false },
      yangiJoriySoniya: 3600,
      jamiSoniya: 3600,
      deltaWallSoniya: 0,
      tugadiBosildi: true,
    })
    assert.equal(p1.maxSoniya, 10, 'deltaWall=0 da maxSoniya +4s ga oshmasligi shart!')
    assert.equal(p1.yigilganSoniya, 10, 'deltaWall=0 da yigilganSoniya oshmasligi shart!')
    assert.equal(p1.tugallandi, false)

    // 10 soniyalik wall vaqtida 2x tezlikda ham yigilganSoniya <= 10s (real devor vaqti!)
    const p2 = videoMod.videoProgressHisobla({
      avvalgi: { maxSoniya: 10, yigilganSoniya: 10, jamiSoniya: 100, tugallandi: false },
      yangiJoriySoniya: 30,
      jamiSoniya: 100,
      deltaWallSoniya: 10,
      tugadiBosildi: false,
    })
    assert.ok(p2.yigilganSoniya <= 20, `yigilganSoniya real devor vaqtidan oshmasligi shart (oldi: ${p2.yigilganSoniya})`)
  })

  test('K-18 / K1 (Test timer): muddat tugagandan keyin yakunlash tana.javoblar ni emas bazadagi javoblarni baholaydi', async () => {
    mockState.session = { user: { id: 'u1', role: 'bakalavr' } }
    const boshlangan = new Date(Date.now() - 10 * 60_000) // 10 daqiqa oldin (5 daqiqalik test allaqachon tugagan!)
    let saqlanganJavoblar = null

    mockState.prisma = {
      user: { findUnique: async () => ({ id: 'u1', role: 'bakalavr', isBanned: false }) },
      kursAzolik: {
        findMany: async () => [
          { id: 'a1', kursId: 'k1', holat: 'faol', manba: 'tolov', tugashAt: null, sinovDarsChegarasi: null, kurs: { id: 'k1', otaId: null, slug: 'k1', nomi: 'K1', faol: true } },
        ],
      },
      kurs: {
        findMany: async () => [{ id: 'k1', otaId: null, slug: 'k1', nomi: 'K1', faol: true, ketmaKet: false, otishFoiz: 80, quizKetmaKetSoni: 3 }],
        create: async ({ data }) => ({ id: data.slug, ...data }),
        update: async ({ data }) => data,
      },
      kursMavzuTest: {
        findUnique: async () => ({
          id: 'test1',
          kursId: 'k1',
          nomi: '1-dars',
          vaqtDaqiqa: 5,
          holat: 'faol',
          izohKorsat: true,
          urinishXp: 20,
          savolBankDanSoni: 0,
          savollar: [
            { id: 'q1', matn: 'S1', variantlar: [{ id: 'a', matn: 'A' }, { id: 'b', matn: 'B' }], togriId: 'a' },
          ],
          kurs: { id: 'k1', faol: true, ketmaKet: false, otishFoiz: 80, quizKetmaKetSoni: 3 },
        }),
        findMany: async () => [],
      },
      kursSavolBank: { findMany: async () => [] },
      kursMavzuUrinish: {
        findUnique: async () => ({
          id: 'ur1',
          testId: 'test1',
          userId: 'u1',
          urinishRaqami: 1,
          savolTartibi: ['q1'],
          variantTartibi: { q1: ['a', 'b'] },
          javoblar: {}, // Vaqt ichida hech narsa saqlanmagan!
          holat: 'jarayonda',
          boshlanganVaqt: boshlangan,
          test: {
            id: 'test1',
            kursId: 'k1',
            nomi: '1-dars',
            vaqtDaqiqa: 5,
            holat: 'faol',
            izohKorsat: true,
            urinishXp: 20,
            savolBankDanSoni: 0,
            savollar: [
              { id: 'q1', matn: 'S1', variantlar: [{ id: 'a', matn: 'A' }, { id: 'b', matn: 'B' }], togriId: 'a' },
            ],
            kurs: { id: 'k1', faol: true, ketmaKet: false, otishFoiz: 80, quizKetmaKetSoni: 3 },
          },
        }),
        findMany: async () => [],
        findFirst: async () => null,
        updateMany: async ({ data }) => {
          saqlanganJavoblar = data.javoblar
          return { count: 1 }
        },
      },
      userUpdateCount: 0,
      ilovaSavolBelgi: { createMany: async () => ({ count: 0 }) },
      kursTopMukofot: { findMany: async () => [] },
      ilovaEslatmaLog: { findUnique: async () => null, create: async () => ({}) },
    }

    const res = await testRoute.POST(
      jsonReq('http://localhost/api/ilova/kurs/test', {
        amal: 'yakunlash',
        urinishId: 'ur1',
        javoblar: { q1: 'a' }, // Muddatdan keyin ko'chirilgan to'g'ri javob
      }),
    )
    const data = await res.json()
    assert.equal(res.status, 200)
    assert.deepEqual(saqlanganJavoblar, {}, 'Muddatdan keyingi tana.javoblar qabul qilinmasligi shart!')
    assert.equal(data.baho.ball, 0, 'Muddatdan keyingi javob 0 ball bolishi shart!')
  })

  test('K-18 / K2 / J13 (Duel): Kalit qulfi yopiq test savollari tahlilda togriId bermaydi, kechikkan javob va taslim XP bermaydi', async () => {
    mockState.session = { user: { id: 'u1', role: 'bakalavr' } }
    const xonaYakun = {
      id: 'd-done',
      kod: '112233',
      kursId: 'k1',
      turi: 'kod',
      holat: 'yakunlandi',
      birinchiUserId: 'u1',
      ikkinchiUserId: 'u2',
      savollar: [{ id: 'dq_0', sourceTestId: 't-locked', testId: 't-locked', matn: 'S', variantlar: [], togriId: 'a', izoh: 'Sir' }],
      savolSoni: 1,
      harSavolSoniya: 45,
      birinchiJavoblar: { 0: { varId: 'a', togri: true, soniya: 5 } },
      ikkinchiJavoblar: {},
      birinchiBall: 1,
      ikkinchiBall: 0,
      birinchiSoniya: 5,
      ikkinchiSoniya: 0,
      joriyIndeks: 0,
      savolBoshlandiAt: new Date(Date.now() - 60_000),
      boshlanganAt: new Date(Date.now() - 60_000),
      yakunlanganAt: new Date(),
      birinchiUser: { id: 'u1', username: 'u1', fullName: 'U1', avatar: null },
      ikkinchiUser: { id: 'u2', username: 'u2', fullName: 'U2', avatar: null },
      kurs: { id: 'k1', nomi: 'K1', ketmaKet: true, otishFoiz: 80, quizKetmaKetSoni: 3 },
    }
    let bekorXp = -1
    let kechJavobSaqlandi = false
    const liveDuel = {
      ...xonaYakun,
      id: 'd-live',
      holat: 'jarayonda',
      birinchiBall: 1,
      birinchiJavoblar: {},
      savolBoshlandiAt: new Date(Date.now() - 60_000), // 45s muddat allaqachon tugagan!
      yakunlanganAt: null,
    }

    mockState.prisma = {
      user: {
        findUnique: async () => ({ id: 'u1', role: 'bakalavr', isBanned: false }),
        update: async () => ({}),
      },
      kursAzolik: {
        findMany: async () => [
          { id: 'a1', kursId: 'k1', holat: 'faol', manba: 'tolov', tugashAt: null, sinovDarsChegarasi: null, kurs: { id: 'k1', otaId: null, slug: 'k1', nomi: 'K1', faol: true } },
        ],
      },
      kurs: {
        findMany: async () => [{ id: 'k1', otaId: null, slug: 'k1', nomi: 'K1', faol: true, ketmaKet: true, otishFoiz: 80, quizKetmaKetSoni: 3 }],
        create: async ({ data }) => ({ id: data.slug, ...data }),
        update: async ({ data }) => data,
      },
      kursDuel: {
        findUnique: async ({ where }) => {
          if (where.id === 'd-done') return { ...xonaYakun }
          if (where.id === 'd-live') return { ...liveDuel }
          return null
        },
        findMany: async () => [],
        update: async ({ data }) => {
          if (data.birinchiJavoblar) kechJavobSaqlandi = true
          Object.assign(liveDuel, data)
          return { ...liveDuel }
        },
        updateMany: async ({ where, data }) => {
          if (where?.holat && liveDuel.holat !== where.holat) return { count: 0 }
          bekorXp = data.berilganXp
          Object.assign(liveDuel, data)
          return { count: 1 }
        },
      },
      kursMavzuUrinish: { findMany: async () => [] }, // u1 kalit qulfidan o'tmagan!
      $queryRaw: async () => [],
    }

    // 1. Tahlil kalit qulfi yopiq testda togriId/izohni yashirishi shart!
    const getRes = await duelRoute.GET(new Request('http://localhost/api/ilova/kurs/duel?id=d-done'))
    const getData = await getRes.json()
    assert.equal(getData.duel.tahlil[0].togriId, null, 'Kalit qulfi yopiq test savoli duel tahlilida togriId ni bermasligi shart!')

    // 2. 45s muddat o'tgan savolga javob qabul qilinmasligi shart
    const lateAns = await duelRoute.POST(
      jsonReq('http://localhost/api/ilova/kurs/duel', { amal: 'javob', duelId: 'd-live', indeks: 0, varId: 'a' }),
    )
    assert.equal(lateAns.status, 409, '45 soniya muddat otgandan keyin javob rad etilishi shart')
    assert.equal(kechJavobSaqlandi, false)

    // 3. Taslim bo'lishda (bekor) XP berilmasligi shart
    await duelRoute.POST(
      jsonReq('http://localhost/api/ilova/kurs/duel', { amal: 'bekor', duelId: 'd-live' }),
    )
    assert.equal(bekorXp, 0, 'Duel taslim bolishda XP bermasligi shart!')
  })

  test('K-18 / K7 (Masala yechim_och): yuklamasdan yechim ochilmaydi va yechimKorildi yashilga/otdi ga kirmaydi', async () => {
    mockState.session = { user: { id: 'u1', role: 'bakalavr' } }
    mockState.prisma = {
      user: { findUnique: async () => ({ id: 'u1', role: 'bakalavr', isBanned: false }) },
      kursAzolik: {
        findMany: async () => [
          { id: 'a1', kursId: 'k1', holat: 'faol', manba: 'tolov', tugashAt: null, sinovDarsChegarasi: null, kurs: { id: 'k1', otaId: null, slug: 'k1', nomi: 'K1', faol: true } },
        ],
      },
      kurs: {
        findMany: async () => [{ id: 'k1', otaId: null, slug: 'k1', nomi: 'K1', faol: true, ketmaKet: false }],
        create: async ({ data }) => ({ id: data.slug, ...data }),
        update: async ({ data }) => data,
      },
      kursMasalaToplam: {
        findUnique: async () => ({ id: 'top1', kursId: 'k1', darsRaqam: 1, holat: 'faol', masalaSoni: 1 }),
      },
      kursMasalaSavol: {
        findUnique: async () => ({ toplamId: 'top1', raqam: 1, daftarYechimMatn: 'Siri' }),
      },
      kursMasalaTopshiriq: {
        findUnique: async () => null, // Hali daftar yuklamagan!
      },
      kursVideo: { findMany: async () => [] },
      kursQollanma: { findMany: async () => [] },
      kursMavzuTest: { findMany: async () => [] },
    }

    const r = await masalaRoute.POST(
      jsonReq('http://localhost/api/ilova/kurs/masala', { amal: 'yechim_och', toplamId: 'top1', raqam: 1 }),
    )
    assert.equal(r.status, 403, 'Hali daftar yuklab urinmagan oquvchi yechimni ocha olmasligi shart!')

    // matritsaJamla yechimKorildi=true masalani otdi/yashilSoni ga kiritmasligi shart
    const jami = masalaLib.matritsaJamla(
      [{ raqam: 1, rang: masalaLib.MASALA_RANG.YASHIL, yechimKorildi: true }],
      { yashilMin: 1, binafshaMax: 1 },
    )
    assert.equal(jami.yashilSoni, 0, 'Yechimi korilgan masala yashilSoni ga kirmasligi shart!')
    assert.equal(jami.otdi, false, 'Yechimi korilgan masala otdi ga hissa qoshmasligi shart!')
  })

  test('K-19 / P2 (TOP-5 va 0% XP): 0 ball (yoki <60%) TOP-5 ga kirmaydi va 0% ga urinishXp bermaydi', async () => {
    // 1. Real testRoute.POST yakunlash orqali 0% urinishda urinishXp (20) BERILMASLIGINI tekshirish
    mockState.session = { user: { id: 'u-zero', role: 'bakalavr' } }
    let xpQoshilganmi = false
    mockState.prisma = {
      user: {
        findUnique: async () => ({ id: 'u-zero', role: 'bakalavr', isBanned: false }),
        update: async () => {
          xpQoshilganmi = true
          return {}
        },
      },
      kursAzolik: {
        findMany: async () => [
          { id: 'a1', kursId: 'k1', holat: 'faol', manba: 'tolov', tugashAt: null, sinovDarsChegarasi: null, kurs: { id: 'k1', otaId: null, slug: 'k1', nomi: 'K1', faol: true } },
        ],
      },
      kurs: {
        findMany: async () => [{ id: 'k1', otaId: null, slug: 'k1', nomi: 'K1', faol: true, ketmaKet: false, otishFoiz: 80, quizKetmaKetSoni: 3 }],
        create: async ({ data }) => ({ id: data.slug, ...data }),
        update: async ({ data }) => data,
      },
      kursMavzuTest: {
        findUnique: async () => ({
          id: 't1',
          kursId: 'k1',
          nomi: '1-dars',
          vaqtDaqiqa: 10,
          holat: 'faol',
          izohKorsat: true,
          urinishXp: 20,
          savolBankDanSoni: 0,
          savollar: [{ id: 'q1', matn: 'S1', variantlar: [{ id: 'a', matn: 'A' }, { id: 'b', matn: 'B' }], togriId: 'a' }],
          kurs: { id: 'k1', faol: true, ketmaKet: false, otishFoiz: 80, quizKetmaKetSoni: 3 },
        }),
        findMany: async () => [],
      },
      kursSavolBank: { findMany: async () => [] },
      kursMavzuUrinish: {
        findUnique: async () => ({
          id: 'ur-zero',
          testId: 't1',
          userId: 'u-zero',
          urinishRaqami: 1,
          savolTartibi: ['q1'],
          variantTartibi: { q1: ['a', 'b'] },
          javoblar: {},
          holat: 'jarayonda',
          boshlanganVaqt: new Date(Date.now() - 10_000),
          test: {
            id: 't1',
            kursId: 'k1',
            nomi: '1-dars',
            vaqtDaqiqa: 10,
            holat: 'faol',
            izohKorsat: true,
            urinishXp: 20,
            savolBankDanSoni: 0,
            savollar: [{ id: 'q1', matn: 'S1', variantlar: [{ id: 'a', matn: 'A' }, { id: 'b', matn: 'B' }], togriId: 'a' }],
            kurs: { id: 'k1', faol: true, ketmaKet: false, otishFoiz: 80, quizKetmaKetSoni: 3 },
          },
        }),
        findMany: async () => [],
        findFirst: async () => null,
        updateMany: async () => ({ count: 1 }),
      },
      ilovaSavolBelgi: { createMany: async () => ({ count: 0 }) },
      kursTopMukofot: { findMany: async () => [] },
      ilovaEslatmaLog: { findUnique: async () => null, create: async () => ({}) },
    }
    const zeroRes = await testRoute.POST(
      jsonReq('http://localhost/api/ilova/kurs/test', {
        amal: 'yakunlash',
        urinishId: 'ur-zero',
        javoblar: { q1: 'b' }, // noto'g'ri -> 0%
      }),
    )
    assert.equal(zeroRes.status, 200)
    const zeroData = await zeroRes.json()
    assert.equal(zeroData.baho.foiz, 0)
    assert.equal(zeroData.berilganXp, 0, '0% natijaga urinishXp (20 XP) BERILMASLIGI shart!')
    assert.equal(xpQoshilganmi, false, '0% natijada user.experience yangilanmasligi shart!')

    // 2. TOP-5 reyting kesimi tekshiruvi
    const t0 = new Date('2026-12-01T10:00:00Z')
    const now = new Date('2026-12-02T12:00:00Z')
    const kesim = kursMod.top5KesimHisobla({
      urinishlar: [
        { id: 'u-zero', testId: 't1', userId: 'user0', holat: 'yakunlandi', urinishRaqami: 1, ball: 0, foiz: 0, sarflanganSoniya: 10, yakunlanganVaqt: t0 },
        { id: 'u-ban', testId: 't1', userId: 'userBan', holat: 'yakunlandi', urinishRaqami: 1, ball: 10, foiz: 100, sarflanganSoniya: 10, yakunlanganVaqt: t0, user: { isBanned: true } },
        { id: 'u-ok', testId: 't1', userId: 'userOk', holat: 'yakunlandi', urinishRaqami: 1, ball: 8, foiz: 80, sarflanganSoniya: 30, yakunlanganVaqt: t0, user: { isBanned: false } },
      ],
      testId: 't1',
      hozir: now,
    })

    assert.equal(kesim.find((x) => x.userId === 'user0'), undefined, '0 ball olgan TOP-5 mukofotiga kirmasligi shart!')
    assert.equal(kesim.find((x) => x.userId === 'userBan'), undefined, 'Ban qilingan foydalanuvchi TOP-5 ga kirmasligi shart!')
    assert.equal(kesim.find((x) => x.userId === 'userOk')?.xp, 100)
  })
})
