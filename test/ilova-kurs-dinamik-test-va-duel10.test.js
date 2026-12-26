import { register } from 'node:module'
import { describe, test, beforeEach, afterEach } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

register('./helpers/ilova-loader-hooks.mjs', import.meta.url)

const { mockState, resetMocks } = await import('./helpers/mocks/state.mjs')
const { DUEL_SAVOL_SONI, duelSavollariniTanla, reytingTartibla } = await import('@/lib/ilova-kurs')
const {
  DINAMIK_SAVOL_TANLOVLARI,
  dinamikSavolSoniniNormalla,
  dinamikSavolVariantlari,
  savolBankidanTanla,
  urinishVaqtDaqiqaOl,
} = await import('@/lib/ilova-zanjir')
const testRoute = await import('@/app/api/ilova/kurs/test/route')
const holatRoute = await import('@/app/api/ilova/kurs/holat/route')
const mashqRoute = await import('@/app/api/ilova/kurs/mashq/route')
const {
  bepulDuelGuruhlariniYukle,
  bepulDuelSavollariniYukleVaTanla,
  bepulOchiqTestlarniAjrat,
  bepulTestlarniTartibla,
} = await import('@/lib/ilova-bepul')
const { kursTestReytinginiOl } = await import('@/lib/ilova-kurs-reyting')

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '..')

function bankSavollarYasa(soni = 50, prefiks = 'q') {
  return Array.from({ length: soni }, (_, i) => ({
    id: `${prefiks}_${i + 1}`,
    matn: `${i + 1}-savol matni`,
    rasmUrl: null,
    variantlar: [
      { id: 'a', matn: 'A' },
      { id: 'b', matn: 'B' },
      { id: 'c', matn: 'C' },
      { id: 'd', matn: 'D' },
    ],
    togriId: 'a',
    izoh: 'Izoh',
  }))
}

describe('2.1 — Dinamik 10/15/20 test mexanizmi va 10 talik 1v1 Duel', () => {
  const oldEnv = { ...process.env }

  beforeEach(() => {
    resetMocks()
    delete process.env.ILOVA_BEPUL_BOSQICH
  })

  afterEach(() => {
    process.env = { ...oldEnv }
  })

  test('dinamikSavolVariantlari, normallash va urinishVaqtDaqiqaOl barcha chegaralarda aniq ishlaydi', () => {
    assert.deepEqual(DINAMIK_SAVOL_TANLOVLARI, [10, 15, 20])
    assert.deepEqual(dinamikSavolVariantlari(0), [])
    assert.deepEqual(dinamikSavolVariantlari(7), [7])
    assert.deepEqual(dinamikSavolVariantlari(10), [10])
    assert.deepEqual(dinamikSavolVariantlari(14), [10])
    assert.deepEqual(dinamikSavolVariantlari(15), [10, 15])
    assert.deepEqual(dinamikSavolVariantlari(20), [10, 15, 20])
    assert.deepEqual(dinamikSavolVariantlari(491), [10, 15, 20])

    assert.equal(dinamikSavolSoniniNormalla({ sorovSoni: 20, jamiBazaSoni: 50 }), 20)
    assert.equal(dinamikSavolSoniniNormalla({ sorovSoni: 15, jamiBazaSoni: 50 }), 15)
    assert.equal(dinamikSavolSoniniNormalla({ sorovSoni: 12, jamiBazaSoni: 50 }), 10)
    assert.equal(dinamikSavolSoniniNormalla({ sorovSoni: 999, jamiBazaSoni: 50 }), 10)
    assert.equal(dinamikSavolSoniniNormalla({ sorovSoni: 20, jamiBazaSoni: 16 }), 10)
    assert.equal(dinamikSavolSoniniNormalla({ sorovSoni: 15, jamiBazaSoni: 7 }), 7)

    // Har savolga 1 daqiqa dinamik bepul testda; pullik kurs testida test.vaqtDaqiqa saqlanadi
    const bankSinf = { testTuri: 'sinf', savolBankDanSoni: 10, vaqtDaqiqa: 10 }
    assert.equal(urinishVaqtDaqiqaOl(bankSinf, { jamiSavollar: 10 }), 10)
    assert.equal(urinishVaqtDaqiqaOl(bankSinf, { jamiSavollar: 15 }), 15)
    assert.equal(urinishVaqtDaqiqaOl(bankSinf, { jamiSavollar: 20 }), 20)
    assert.equal(urinishVaqtDaqiqaOl(bankSinf, { jamiSavollar: 7 }), 7)

    const pullikKurs = { testTuri: 'kurs', savolBankDanSoni: 10, vaqtDaqiqa: 25 }
    assert.equal(urinishVaqtDaqiqaOl(pullikKurs, { jamiSavollar: 10 }), 25)
  })

  test('savolBankidanTanla 50 talik bankda takrorlanmasdan butun bankni aylantiradi', () => {
    const bank = bankSavollarYasa(50, 'chem')
    const urinishlar = []

    // 1-urinish: 20 ta yangi savol
    const u1 = savolBankidanTanla({ savollar: bank, soni: 20, aralashtir: true, avvalgiUrinishlar: urinishlar })
    const ids1 = u1.map((s) => s.id)
    assert.equal(new Set(ids1).size, 20)
    urinishlar.push({ savolTartibi: ids1 })

    // 2-urinish: 20 ta mutlaqo yangi savol (1-urinish bilan 0 ta kesishuv)
    const u2 = savolBankidanTanla({ savollar: bank, soni: 20, aralashtir: true, avvalgiUrinishlar: urinishlar })
    const ids2 = u2.map((s) => s.id)
    assert.equal(ids2.length, 20)
    assert.equal(ids2.filter((id) => ids1.includes(id)).length, 0)
    urinishlar.push({ savolTartibi: ids2 })

    // 3-urinish: qolgan 10 ta ko‘rilmagan savolning BARCHASI + 1-urinishdan 10 ta (2-urinishdan 0 ta!)
    const u3 = savolBankidanTanla({ savollar: bank, soni: 20, aralashtir: true, avvalgiUrinishlar: urinishlar })
    const ids3 = u3.map((s) => s.id)
    const jamiKorilgan = new Set([...ids1, ...ids2, ...ids3])
    assert.equal(jamiKorilgan.size, 50, '3 ta urinishda 50/50 savolning barchasi qamrab olinishi shart')
    assert.equal(ids3.filter((id) => ids2.includes(id)).length, 0, 'Yaqingina 2-urinishdagi savollar darhol qaytmasligi shart')
    urinishlar.push({ savolTartibi: ids3 })

    // 4-urinish: 2-siklda 3-urinish bilan 0 ta kesishuv (sanoq=1 qolgan 30 tadan 20 ta)
    const u4 = savolBankidanTanla({ savollar: bank, soni: 20, aralashtir: true, avvalgiUrinishlar: urinishlar })
    const ids4 = u4.map((s) => s.id)
    assert.equal(ids4.filter((id) => ids3.includes(id)).length, 0)
  })

  test('API /holat va /test: 10/15/20 tanlash, 1 daqiqa/savol taymer va takrorlanmaydigan savollar', async () => {
    const bank50 = bankSavollarYasa(50, 't7')
    const bank7 = bankSavollarYasa(7, 't7k')
    const urinishlarDb = []

    const test50 = {
      id: 'test-50',
      kursId: 'kurs-7',
      darsRaqam: 1,
      slug: '7-sinf-1',
      nomi: '1-turkum: Kirish',
      mavzuNomi: '7-sinf kimyo',
      tavsif: null,
      testTuri: 'sinf',
      sinf: 7,
      savollar: [],
      savollarSoni: 0,
      savolBankDanSoni: 10,
      vaqtDaqiqa: 10,
      holat: 'faol',
      boshlanishVaqti: null,
      tugashVaqti: null,
      aralashtir: true,
      izohKorsat: true,
      urinishXp: 20,
      tartib: 1,
      majburiyVideoId: null,
      qulfSavollar: false,
      kurs: { id: 'kurs-7', nomi: '7-sinf testlar', faol: true, ketmaKet: false, otishFoiz: 80, quizKetmaKetSoni: 1 },
      _count: { urinishlar: 0 },
    }
    const test7 = {
      ...test50,
      id: 'test-7',
      darsRaqam: 2,
      slug: '7-sinf-2',
      nomi: '2-turkum: Kichik',
      tartib: 2,
    }

    mockState.session = { user: { id: 'u-dyn', role: 'student' } }
    const prismaMock = {
      user: {
        findUnique: async () => ({
          id: 'u-dyn',
          username: 'student1',
          fullName: 'Talaba',
          role: 'student',
          isBanned: false,
          totalPoints: 0,
          experience: 0,
          level: 1,
          currentStreak: 0,
          telegramUlanish: null,
          _count: { ilovaPushObunalar: 0 },
        }),
        update: async () => ({}),
      },
      ilovaSozlama: { findUnique: async () => null },
      kursElon: { findMany: async () => [] },
      kursAudio: { findMany: async () => [] },
      kursAudioTinglash: { findMany: async () => [] },
      kurs: { findMany: async () => [], findFirst: async () => null, findUnique: async () => test50.kurs },
      kursVideo: { findMany: async () => [] },
      kursQollanma: { findMany: async () => [] },
      kursMasalaToplam: { findMany: async () => [] },
      ilovaSavolBelgi: { findMany: async () => [], deleteMany: async () => ({ count: 0 }), createMany: async () => ({ count: 0 }) },
      kursMavzuTest: {
        findMany: async () => [test50, test7],
        findUnique: async ({ where }) => (where.id === 'test-50' ? test50 : where.id === 'test-7' ? test7 : null),
        update: async () => ({}),
      },
      kursSavolBank: {
        groupBy: async () => [
          { kursId: 'kurs-7', darsRaqam: 1, _count: { _all: 50 } },
          { kursId: 'kurs-7', darsRaqam: 2, _count: { _all: 7 } },
        ],
        findMany: async ({ where }) => {
          const dr = where?.darsRaqam ?? where?.OR?.[0]?.darsRaqam
          return dr === 2 ? bank7 : bank50
        },
      },
      kursMavzuUrinish: {
        findMany: async ({ where } = {}) => {
          return urinishlarDb.filter(
            (u) => (!where?.testId || u.testId === where.testId || where.testId?.in?.includes(u.testId)) &&
              (!where?.userId || u.userId === where.userId),
          )
        },
        findFirst: async ({ where } = {}) => {
          const mos = urinishlarDb.filter(
            (u) =>
              (!where?.testId || u.testId === where.testId) &&
              (!where?.userId || u.userId === where.userId) &&
              (!where?.holat || u.holat === where.holat),
          )
          return mos.at(-1) || null
        },
        create: async ({ data }) => {
          const u = {
            id: `ur_${urinishlarDb.length + 1}`,
            ...data,
            holat: 'jarayonda',
            boshlanganVaqt: new Date(),
            yakunlanganVaqt: null,
          }
          urinishlarDb.push(u)
          return u
        },
      },
    }
    prismaMock.$transaction = async (fn) => fn(prismaMock)
    mockState.prisma = prismaMock

    // 1) GET /holat bankSavollarSoni va dinamikTanlovlar ni aniq qaytaradi
    const hRes = await holatRoute.GET(new Request('https://www.jdakimyo.uz/api/ilova/kurs/holat'))
    const hData = await hRes.json()
    const t50 = hData.testlar.find((t) => t.id === 'test-50')
    const t7 = hData.testlar.find((t) => t.id === 'test-7')
    assert.equal(t50.bankSavollarSoni, 50)
    assert.deepEqual(t50.dinamikTanlovlar, [10, 15, 20])
    assert.equal(t50.savollarSoni, 10)
    assert.equal(t50.vaqtDaqiqa, 10)
    assert.equal(t7.bankSavollarSoni, 7)
    assert.deepEqual(t7.dinamikTanlovlar, [7])
    assert.equal(t7.savollarSoni, 7)
    assert.equal(t7.vaqtDaqiqa, 7)

    // 2) POST /test boshlash savolSoni: 15 -> 15 ta savol va 15 daqiqa (900s)
    const r1 = await testRoute.POST(
      new Request('https://www.jdakimyo.uz/api/ilova/kurs/test', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ amal: 'boshlash', testId: 'test-50', savolSoni: 15 }),
      }),
    )
    const d1 = await r1.json()
    assert.equal(d1.success, true)
    assert.equal(d1.savollar.length, 15)
    assert.equal(d1.test.vaqtDaqiqa, 15)
    assert.equal(d1.urinish.jamiSavollar, 15)
    assert.ok(d1.urinish.qolganSoniya > 880 && d1.urinish.qolganSoniya <= 900)

    // 1-urinishni yakunlangan deb belgilab, 2-urinishni 20 ta savol bilan boshlaymiz
    urinishlarDb[0].holat = 'yakunlandi'
    const ids1 = new Set(d1.savollar.map((s) => s.id))

    const r2 = await testRoute.POST(
      new Request('https://www.jdakimyo.uz/api/ilova/kurs/test', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ amal: 'boshlash', testId: 'test-50', savolSoni: 20 }),
      }),
    )
    const d2 = await r2.json()
    assert.equal(d2.success, true)
    assert.equal(d2.savollar.length, 20)
    assert.equal(d2.test.vaqtDaqiqa, 20)
    assert.equal(d2.urinish.jamiSavollar, 20)
    assert.ok(d2.urinish.qolganSoniya > 1180 && d2.urinish.qolganSoniya <= 1200)
    const takror = d2.savollar.filter((s) => ids1.has(s.id))
    assert.equal(takror.length, 0, '2-urinishda 1-urinish savollari takrorlanmasligi shart!')
  })

  test('DUEL_SAVOL_SONI === 10 va UI/bildirishnoma matnlari 10 talikka moslangan', () => {
    assert.equal(DUEL_SAVOL_SONI, 10)
    const savollar = bankSavollarYasa(12, 'd')
    const tanlangan = duelSavollariniTanla([{ id: 't1', nomi: 'Atom', mavzuNomi: '1-mavzu', savollar }])
    assert.equal(tanlangan.length, 10)

    const duelBolim = fs.readFileSync(path.join(ROOT, 'app/ilova/kurs/IlovaDuelBolimi.jsx'), 'utf8')
    const duelJang = fs.readFileSync(path.join(ROOT, 'app/ilova/kurs/IlovaDuelJangEkrani.jsx'), 'utf8')
    const bildirish = fs.readFileSync(path.join(ROOT, 'lib/ilova-bildirishnoma.js'), 'utf8')
    assert.match(duelBolim, /10 ta savol · har biriga 45 soniya/)
    assert.match(duelJang, /duel\.savolSoni \|\| 10/)
    assert.match(bildirish, /\$\{DUEL_SAVOL_SONI\} ta savolda/)
  })

  test('Audit P1 #1: bepulDuelGuruhlariniYukle lobbyda groupBy ishlatadi va yaratishda faqat tanlangan sinf bankini yuklaydi', async () => {
    const bank7 = bankSavollarYasa(15, 's7').map((s) => ({ ...s, kursId: 'kurs-7', darsRaqam: 1, faol: true }))
    const bank9 = bankSavollarYasa(15, 's9').map((s) => ({ ...s, kursId: 'kurs-9', darsRaqam: 1, faol: true }))
    let bankFindManyChaqiruvlar = []
    let groupBySoni = 0

    const mockDb = {
      kursMavzuTest: {
        findMany: async () => [
          {
            id: 't7',
            kursId: 'kurs-7',
            slug: 'sinf-7-turkum-01',
            nomi: '7-sinf 1',
            mavzuNomi: '7-sinf',
            testTuri: 'sinf',
            sinf: 7,
            tartib: 1,
            darsRaqam: 1,
            holat: 'faol',
            boshlanishVaqti: null,
            tugashVaqti: null,
            majburiyVideoId: null,
            savolBankDanSoni: 10,
            savollar: [],
            kurs: { id: 'kurs-7', faol: true, ketmaKet: false },
          },
          {
            id: 't9',
            kursId: 'kurs-9',
            slug: 'sinf-9-turkum-01',
            nomi: '9-sinf 1',
            mavzuNomi: '9-sinf',
            testTuri: 'sinf',
            sinf: 9,
            tartib: 1,
            darsRaqam: 1,
            holat: 'faol',
            boshlanishVaqti: null,
            tugashVaqti: null,
            majburiyVideoId: null,
            savolBankDanSoni: 10,
            savollar: [],
            kurs: { id: 'kurs-9', faol: true, ketmaKet: false },
          },
        ],
      },
      kurs: {
        findMany: async () => [
          { id: 'dg-7', slug: 'bepul-duel-sinf-7', nomi: '7-sinf testlari', faol: true, turkumTuri: 'bepul_duel' },
          { id: 'dg-9', slug: 'bepul-duel-sinf-9', nomi: '9-sinf testlari', faol: true, turkumTuri: 'bepul_duel' },
        ],
      },
      kursVideo: { findMany: async () => [] },
      kursQollanma: { findMany: async () => [] },
      kursMasalaToplam: { findMany: async () => [] },
      kursSavolBank: {
        groupBy: async () => {
          groupBySoni += 1
          return [
            { kursId: 'kurs-7', darsRaqam: 1, _count: { _all: 15 } },
            { kursId: 'kurs-9', darsRaqam: 1, _count: { _all: 15 } },
          ]
        },
        findMany: async ({ where }) => {
          bankFindManyChaqiruvlar.push(where)
          const ids = new Set(where?.kursId?.in || [])
          return [...bank7, ...bank9].filter((b) => ids.has(b.kursId))
        },
      },
    }

    // Lobby bosqichi: faqat groupBy, findMany=0
    const res = await bepulDuelGuruhlariniYukle(mockDb)
    assert.equal(res.kurslar.length, 2)
    assert.equal(groupBySoni, 1)
    assert.equal(bankFindManyChaqiruvlar.length, 0)

    // Xona yaratish bosqichi: faqat tanlangan 9-sinf kursi banki yuklanadi
    const guruh9 = res.guruhById.get('dg-9')
    const savollar = await bepulDuelSavollariniYukleVaTanla(guruh9, mockDb, 10)
    assert.equal(savollar.length, 10)
    assert.equal(bankFindManyChaqiruvlar.length, 1)
    assert.deepEqual(bankFindManyChaqiruvlar[0].kursId.in, ['kurs-9'])
  })

  test('Audit P1 #2: mashq API 20 daqiqalik dinamik testni 12-daqiqada yopiq saqlaydi va faqat belgilangan savolIds ni yuklaydi', async () => {
    const bank = bankSavollarYasa(25, 'm').map((s) => ({ ...s, kursId: 'kurs-9', darsRaqam: 1, faol: true }))
    const testObj = {
      id: 't-sinf-9',
      kursId: 'kurs-9',
      slug: 'sinf-9-turkum-01',
      nomi: '9-sinf 1-turkum',
      mavzuNomi: '9-sinf',
      testTuri: 'sinf',
      sinf: 9,
      holat: 'faol',
      majburiyVideoId: null,
      darsRaqam: 1,
      tartib: 1,
      vaqtDaqiqa: 10,
      izohKorsat: true,
      savollar: [],
      savolBankDanSoni: 10,
      kurs: { id: 'kurs-9', faol: true, ketmaKet: false, otishFoiz: 80, quizKetmaKetSoni: 1 },
    }
    const urinishlar = [
      {
        testId: 't-sinf-9',
        holat: 'yakunlandi',
        foiz: 70,
        jamiSavollar: 10,
        boshlanganVaqt: new Date(Date.now() - 60 * 60 * 1000),
        yakunlanganVaqt: new Date(Date.now() - 55 * 60 * 1000),
        test: testObj,
      },
      {
        testId: 't-sinf-9',
        holat: 'jarayonda',
        foiz: 0,
        jamiSavollar: 20, // 20 savol = 20 daqiqa, bazada test.vaqtDaqiqa=10!
        boshlanganVaqt: new Date(Date.now() - 12 * 60 * 1000), // 12 daqiqa o'tgan -> hali faol!
        yakunlanganVaqt: null,
        test: testObj,
      },
    ]
    const bankWheres = []

    mockState.session = { user: { id: 'u-mashq', role: 'student' } }
    mockState.prisma.user = {
      findUnique: async () => ({ id: 'u-mashq', role: 'student', isBanned: false }),
    }
    mockState.prisma.kursMavzuUrinish = {
      findMany: async () => urinishlar,
    }
    mockState.prisma.ilovaSavolBelgi = {
      findMany: async () => [{ testId: 't-sinf-9', savolId: 'm_3', turi: 'xato' }],
    }
    mockState.prisma.kursMavzuTest = {
      findMany: async () => [testObj],
    }
    mockState.prisma.kurs = { findMany: async () => [testObj.kurs] }
    mockState.prisma.kursVideo = { findMany: async () => [] }
    mockState.prisma.kursQollanma = { findMany: async () => [] }
    mockState.prisma.kursMasalaToplam = { findMany: async () => [] }
    mockState.prisma.kursSavolBank = {
      findMany: async ({ where }) => {
        bankWheres.push(where)
        const idSet = where?.id?.in ? new Set(where.id.in) : null
        return bank.filter((b) => (!idSet || idSet.has(b.id)))
      },
    }

    // 1) 20-daqiqalik testning 12-daqiqasida mashq kalitlarni bermasligi shart
    const rJarayon = await mashqRoute.GET(new Request('https://www.jdakimyo.uz/api/ilova/kurs/mashq?turi=xatolar'))
    const dJarayon = await rJarayon.json()
    assert.equal(dJarayon.success, true)
    assert.equal(dJarayon.savollar.length, 0)
    assert.equal(bankWheres.length, 0)

    // 2) Jarayondagi test yakunlangach faqat belgilangan savolId ('m_3') indekslangan holda so'raladi
    urinishlar[1].holat = 'yakunlandi'
    const rTugadi = await mashqRoute.GET(new Request('https://www.jdakimyo.uz/api/ilova/kurs/mashq?turi=xatolar'))
    const dTugadi = await rTugadi.json()
    assert.equal(dTugadi.success, true)
    assert.equal(dTugadi.savollar.length, 1)
    assert.equal(dTugadi.savollar[0].id, 'm_3')
    assert.equal(bankWheres.length, 1)
    assert.deepEqual(bankWheres[0].id.in, ['m_3'])
  })

  test('Keng ko‘lamli audit P1-1..P1-5: sinf tartibi, 10/15/20 foiz reytingi, SQL CTE fast-path va admin <10 nashr himoyasi', async () => {
    // P1-1: bepulTestlarniTartibla 7->8->9->10 (1..10) -> Abituriyent tartibida saralaydi
    const aralash = [
      { id: 'a1', testTuri: 'abituriyent', sinf: null, tartib: 1 },
      { id: 's10-1', testTuri: 'sinf', sinf: 10, tartib: 1 },
      { id: 's7-2', testTuri: 'sinf', sinf: 7, tartib: 2 },
      { id: 's8-1', testTuri: 'sinf', sinf: 8, tartib: 1 },
      { id: 's7-1', testTuri: 'sinf', sinf: 7, tartib: 1 },
      { id: 's9-1', testTuri: 'sinf', sinf: 9, tartib: 1 },
    ]
    assert.deepEqual(
      bepulTestlarniTartibla(aralash).map((t) => t.id),
      ['s7-1', 's7-2', 's8-1', 's9-1', 's10-1', 'a1'],
    )

    // P1-2: 10/10 (100%) natija 12/20 (60%) dan ustun; teng 100% da 20/20 > 10/10
    const vaqt = new Date('2026-12-16T10:00:00Z')
    const tartibli = reytingTartibla([
      { id: 'u20-60', holat: 'yakunlandi', urinishRaqami: 1, ball: 12, jamiSavollar: 20, foiz: 60, sarflanganSoniya: 100, yakunlanganVaqt: vaqt },
      { id: 'u10-100', holat: 'yakunlandi', urinishRaqami: 1, ball: 10, jamiSavollar: 10, foiz: 100, sarflanganSoniya: 120, yakunlanganVaqt: vaqt },
      { id: 'u20-100', holat: 'yakunlandi', urinishRaqami: 1, ball: 20, jamiSavollar: 20, foiz: 100, sarflanganSoniya: 300, yakunlanganVaqt: vaqt },
      { id: 'u15-80', holat: 'yakunlandi', urinishRaqami: 1, ball: 12, jamiSavollar: 15, foiz: 80, sarflanganSoniya: 150, yakunlanganVaqt: vaqt },
    ])
    assert.deepEqual(
      tartibli.map((u) => u.id),
      ['u20-100', 'u10-100', 'u15-80', 'u20-60'],
    )

    // P1-3: kursTestReytinginiOl(mukofotsiz: true) SQL CTE javobi bo‘lsa findMany ni chaqirmasdan TOP-5 + joriyOrin qaytaradi
    let findManySoni = 0
    mockState.prisma.kursMavzuUrinish = {
      findMany: async () => {
        findManySoni += 1
        return []
      },
    }
    mockState.prisma.$queryRaw = async () => [
      {
        _ok: true,
        jami: 120,
        orin: 1,
        urinishId: 'ur-1',
        userId: 'u-1',
        ball: 20,
        jamiSavollar: 20,
        foiz: 100,
        sarflanganSoniya: 210,
        yakunlanganVaqt: vaqt,
        username: 'ali',
        fullName: 'Ali',
        avatar: null,
        role: 'student',
        experience: 500,
        totalPoints: 500,
        level: 3,
      },
      {
        _ok: true,
        jami: 120,
        orin: 14,
        urinishId: 'ur-14',
        userId: 'u-me',
        ball: 10,
        jamiSavollar: 10,
        foiz: 100,
        sarflanganSoniya: 340,
        yakunlanganVaqt: vaqt,
        username: 'men',
        fullName: 'Men',
        avatar: null,
        role: 'student',
        experience: 120,
        totalPoints: 120,
        level: 2,
      },
    ]
    const rey = await kursTestReytinginiOl({ testId: 't-sql', joriyUserId: 'u-me', mukofotsiz: true })
    assert.equal(findManySoni, 0)
    assert.equal(rey.jamiIshtirokchilar, 120)
    assert.equal(rey.top5.length, 1)
    assert.equal(rey.joriyOrin?.orin, 14)

    // P1-3b, P1-5, P1-6, P2-1, P2-2: frontend himoyalari statik tasdiq
    const holatHook = fs.readFileSync(path.join(ROOT, 'app/ilova/kurs/useIlovaKursHolat.js'), 'utf8')
    const reytingUi = fs.readFileSync(path.join(ROOT, 'app/ilova/kurs/IlovaReytingBolimi.jsx'), 'utf8')
    const audioUi = fs.readFileSync(path.join(ROOT, 'app/ilova/kurs/IlovaAudioBolimi.jsx'), 'utf8')
    const duelUi = fs.readFileSync(path.join(ROOT, 'app/ilova/kurs/IlovaDuelBolimi.jsx'), 'utf8')
    assert.match(holatHook, /if \(!FAQAT_BEPUL && data\.authenticated && data\.kirishRuxsati\)/)
    assert.match(reytingUi, /setYuklanmoqda\(true\); setTestId\(e\.target\.value\)/)
    assert.match(reytingUi, /joriyOrin\.orin > 5/)
    assert.match(audioUi, /manbaKeshRef/)
    assert.match(duelUi, /if \(d\?\.holat === 'jarayonda'\)/)
  })

  test('K06.2 chuqur audit P1-1..P1-3 va P2-1..P2-5: quiz fast-path (0 ortiqcha DB so‘rovi), ilovaFetch, audio yop/keepalive, duel xpXabar/kalitYopiq', async () => {
    // P1-2: turkumTuri='quiz' va ketmaKet=false bo'lgan sinf testida 4 ta ortiqcha DB so'rovi chaqirilmaydi
    let extraDbCalls = 0
    const strictMockDb = {
      kurs: { findMany: async () => { extraDbCalls += 1; return [] } },
      kursVideo: { findMany: async () => { extraDbCalls += 1; return [] } },
      kursQollanma: { findMany: async () => { extraDbCalls += 1; return [] } },
      kursMasalaToplam: { findMany: async () => { extraDbCalls += 1; return [] } },
    }
    const quizSinfTest = {
      id: 't-7-1',
      kursId: 'k-7',
      testTuri: 'sinf',
      sinf: 7,
      holat: 'faol',
      darsRaqam: 3,
      majburiyVideoId: null,
      kurs: { id: 'k-7', faol: true, ketmaKet: false, turkumTuri: 'quiz' },
    }
    const ochiqQuiz = await bepulOchiqTestlarniAjrat([quizSinfTest], strictMockDb)
    assert.equal(ochiqQuiz.length, 1)
    assert.equal(extraDbCalls, 0)

    // Nazariy/pullik kursdagi dars testida xavfsizlik tekshiruvi saqlanib qoladi
    const nazariyTest = {
      id: 't-naz',
      kursId: 'k-naz',
      testTuri: 'sinf',
      sinf: 8,
      holat: 'faol',
      darsRaqam: 2,
      majburiyVideoId: null,
      kurs: { id: 'k-naz', faol: true, ketmaKet: false, turkumTuri: 'nazariy' },
    }
    await bepulOchiqTestlarniAjrat([nazariyTest], strictMockDb)
    assert.equal(extraDbCalls, 4)

    // P1-1, P1-3, P2-1..P2-5 manba kodi tasdig'i
    const kursIlova = fs.readFileSync(path.join(ROOT, 'app/ilova/kurs/IlovaKursIlova.jsx'), 'utf8')
    const audioUi = fs.readFileSync(path.join(ROOT, 'app/ilova/kurs/IlovaAudioBolimi.jsx'), 'utf8')
    const duelRouteSrc = fs.readFileSync(path.join(ROOT, 'app/api/ilova/kurs/duel/route.js'), 'utf8')
    const duelJangUi = fs.readFileSync(path.join(ROOT, 'app/ilova/kurs/IlovaDuelJangEkrani.jsx'), 'utf8')

    assert.equal(/\bawait\s+fetch\s*\(/.test(kursIlova), false, 'IlovaKursIlova raw fetch ishlatmasligi kerak')
    assert.match(kursIlova, /ilovaFetch\('\/api\/ilova\/kurs\/test'/)
    assert.equal(/tgQaytish/.test(kursIlova), false, 'Telefon brauzeri ?tg= orqali o‘rnatish to‘sig‘ini chetlab o‘tmasligi kerak')
    assert.match(audioUi, /function yop\(\)\s*\{\s*yuklashTartibRef\.current \+= 1/)
    assert.match(audioUi, /keepalive/)
    assert.match(duelRouteSrc, /180 \* 1000/)
    assert.match(duelJangUi, /duel\.xpXabar \|\|/)
    assert.match(duelJangUi, /const kalitYopiq = Boolean\(t\.kalitYopiq \|\| !t\.togriId\)/)
  })

  test('K06.3 qayta chuqur audit P1-1..P1-2 va P2-1..P2-5: admin savol-bank sahifalash, audio onError kesh tozalash, mashq !s/Set va bank savolStat', async () => {
    const savolBankRoute = await import('@/app/api/admin/ilova-kurs/savol-bank/route')
    mockState.session = { user: { id: 'adm-1', role: 'superadmin' } }
    mockState.prisma.user = { findUnique: async () => ({ id: 'adm-1', role: 'superadmin', isBanned: false }) }
    let capturedArgs = null
    mockState.prisma.kursSavolBank = {
      findMany: async (args) => {
        capturedArgs = args
        return [{ id: 'sb-1', darsRaqam: 2, matn: 'Molyar massa', kurs: { id: 'k-7', nomi: '7-sinf' } }]
      },
      count: async () => 5300,
    }
    const r = await savolBankRoute.GET(
      new Request('https://www.jdakimyo.uz/api/admin/ilova-kurs/savol-bank?kursId=k-7&q=Molyar&page=2&limit=999'),
    )
    const d = await r.json()
    assert.equal(r.status, 200)
    assert.equal(d.success, true)
    assert.equal(d.jami, 5300)
    assert.equal(d.limit, 200)
    assert.equal(d.sahifa, 2)
    assert.equal(d.sahifalar, 27)
    assert.equal(capturedArgs.take, 200)
    assert.equal(capturedArgs.skip, 200)
    assert.equal(capturedArgs.where.faol, true)
    assert.equal(capturedArgs.where.kursId, 'k-7')
    assert.ok(Array.isArray(capturedArgs.where.OR))

    const audioUi = fs.readFileSync(path.join(ROOT, 'app/ilova/kurs/IlovaAudioBolimi.jsx'), 'utf8')
    const mashqUi = fs.readFileSync(path.join(ROOT, 'app/ilova/kurs/IlovaMashqEkrani.jsx'), 'utf8')
    const testUi = fs.readFileSync(path.join(ROOT, 'app/ilova/kurs/IlovaTestEkrani.jsx'), 'utf8')
    const shikoyatRoute = fs.readFileSync(path.join(ROOT, 'app/api/ilova/kurs/savol-shikoyati/route.js'), 'utf8')
    const adminTestIdRoute = fs.readFileSync(path.join(ROOT, 'app/api/admin/ilova-kurs/test/[id]/route.js'), 'utf8')

    assert.match(audioUi, /manbaKeshRef\.current\.delete/)
    assert.match(audioUi, /keshsiz: true/)
    assert.match(audioUi, /onPointerUp=\{\(e\) => scrubberYakunla\(e\.currentTarget\.value\)\}/)
    assert.match(audioUi, /const scrubberYakunla = [\s\S]*diktorSlug: faolOvoz\?\.diktorSlug/)
    assert.match(mashqUi, /kutilayotganSorovlarRef = useRef\(new Set\(\)\)/)
    assert.match(mashqUi, /savollar\.length === 0 \|\| !s/)
    assert.match(testUi, /try \{ oyna\.showModal\(\) \} catch \{\}/)
    assert.match(shikoyatRoute, /turkumTuri: true/)
    assert.match(adminTestIdRoute, /prisma\.kursSavolBank\?\.findMany/)
    assert.match(adminTestIdRoute, /!u\.savolTartibi\.includes\(s\.id\)/)
  })
})
