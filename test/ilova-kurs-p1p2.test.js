import { describe, test, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { register } from 'node:module'

// Ikkinchi bosqich (pullik kurslar) regressiya sinovlari; amaldagi 1-bosqich test/ilova-kurs-bepul-bosqich.test.js da sukut holatda tekshiriladi.
process.env.ILOVA_BEPUL_BOSQICH = 'false'
register(new URL('./helpers/ilova-loader-hooks.mjs', import.meta.url))

const { mockState, resetMocks } = await import('./helpers/mocks/state.mjs')
const { yaratSorovLimitMock } = await import('./helpers/in-memory-sorov-limit.mjs')
const adminKursRoute = await import('../app/api/admin/ilova-kurs/route.js')
const tolovRoute = await import('../app/api/ilova/kurs/tolov/route.js')
const authRoute = await import('../app/api/ilova/kurs/auth/route.js')
const holatRoute = await import('../app/api/ilova/kurs/holat/route.js')
const masalaRoute = await import('../app/api/ilova/kurs/masala/route.js')
const savolBankRoute = await import('../app/api/admin/ilova-kurs/savol-bank/route.js')
const { ilovaFetch } = await import('../lib/ilova-fetch.js')
const { r2AudioKalitYasa, r2KalitYasa } = await import('../lib/ilova-video.js')
const { darsZanjiriniHisobla, ketmaKetOtdiHisobla } = await import('../lib/ilova-zanjir.js')
const { matnniToldir } = await import('../lib/ilova-kreativ-eslatma.js')
const { savollarniNormallashtir } = await import('../lib/ilova-kurs.js')

function makeReq(url, { method = 'GET', body = null, headers = {}, formData = null } = {}) {
  return {
    url,
    method,
    headers: new Headers(headers),
    async json() {
      return body
    },
    async formData() {
      return formData
    },
  }
}

describe('JDA Kimyo Ilova — P1/P2 haqiqiy runtime va zanjir testlari', () => {
  beforeEach(() => {
    resetMocks()
  })

  test('ilovaFetch chaqiruvchi signal orqali abort qilinadi (P-05)', async () => {
    const controller = new AbortController()
    controller.abort()
    await assert.rejects(
      () => ilovaFetch('https://example.com/api', { signal: controller.signal, timeoutMs: 5000 }),
      (err) => err && (err.name === 'AbortError' || /abort/i.test(String(err.message))),
    )
  })

  test('r2AudioKalitYasa audio kengaytmani saqlaydi, r2KalitYasa video kengaytmani (J-06)', () => {
    const mp3 = r2AudioKalitYasa({ kursSlug: 'audio-kitob', darsRaqam: 4, faylNomi: 'bob4.mp3' })
    const m4a = r2AudioKalitYasa({ kursSlug: 'audio-kitob', darsRaqam: 5, faylNomi: 'bob5.m4a' })
    const vid = r2KalitYasa({ kursSlug: 'kimyo', darsRaqam: 2, turRaqami: 1, faylNomi: 'dars.webm' })
    assert.ok(mp3.startsWith('ilova-kurs/audiolar/audio-kitob/b4_') && mp3.endsWith('.mp3'))
    assert.ok(m4a.endsWith('.m4a'))
    assert.ok(vid.startsWith('ilova-kurs/videolar/kimyo/d2_u1_') && vid.endsWith('.webm'))
  })

  test('darsZanjiriniHisobla: muddati o‘tgan test zanjirni bloklamaydi, 2-chorak trial nisbiy chegarasi ishlaydi (J-01)', () => {
    const otgan = new Date(Date.now() - 3600_000)
    const zanjir = darsZanjiriniHisobla({
      kurs: { id: 'ch2', ketmaKet: true, otishFoiz: 80, quizKetmaKetSoni: 3 },
      videolar: [
        { id: 'v16', kursId: 'ch2', darsRaqam: 16, bolim: 'dars', nomi: '16-dars', majburiyKorish: true },
        { id: 'v17', kursId: 'ch2', darsRaqam: 17, bolim: 'dars', nomi: '17-dars', majburiyKorish: true },
        { id: 'v19', kursId: 'ch2', darsRaqam: 19, bolim: 'dars', nomi: '19-dars', majburiyKorish: true },
      ],
      testlar: [
        { id: 't16', kursId: 'ch2', darsRaqam: 16, nomi: '16-dars testi', tugashVaqti: otgan },
      ],
      videoKorishMap: {
        v16: { tugallandi: true, foiz: 100 },
        v17: { tugallandi: true, foiz: 100 },
      },
      sinovDarsChegarasi: 2,
      adminmi: false,
    })
    assert.equal(zanjir[0].ochiq, true)
    assert.equal(zanjir[1].ochiq, true, 'Muddati tugagan test keyingi darsni abadiy yopib qo‘ymasligi kerak')
    assert.equal(zanjir[2].ochiq, false)
    assert.equal(zanjir[2].qulfSababi, 'sinov_chegara')
  })

  test('ketmaKetOtdiHisobla jarayondagi eskirgan urinishni seriyani buzuvchi deb hisoblaydi (P-07)', () => {
    const seriya = ketmaKetOtdiHisobla(
      [
        { holat: 'yakunlandi', foiz: 90, yakunlanganVaqt: '2026-12-01T01:00:00Z' },
        { holat: 'yakunlandi', foiz: 85, yakunlanganVaqt: '2026-12-01T02:00:00Z' },
        { holat: 'jarayonda', foiz: 0, boshlanganVaqt: '2026-12-01T03:00:00Z' },
        { holat: 'yakunlandi', foiz: 95, yakunlanganVaqt: '2026-12-01T04:00:00Z' },
      ],
      80,
    )
    assert.equal(seriya.joriyKetmaKet, 1)
    assert.equal(seriya.maxKetmaKet, 2)
  })

  test('matnniToldir callback replacer $& va $100 belgilarini buzmaydi (J-07)', () => {
    const matn = matnniToldir('Salom, {ism}! Bonus {mavzu} uchun.', { ism: '$100$', mavzu: '$& reaksiyalar' })
    assert.equal(matn, 'Salom, $100$! Bonus $& reaksiyalar uchun.')
  })

  test('savollarniNormallashtir bir xil variant ID larni noyoblashtiradi (P-06)', () => {
    const res = savollarniNormallashtir([
      {
        savol: 'Test savol',
        variantlar: [
          { id: 'a', matn: 'Bir' },
          { id: 'a', matn: 'Ikki' },
          { id: 'a2', matn: 'Uch' },
        ],
        togriId: 'a',
      },
    ])
    assert.equal(res.ok, true)
    const ids = res.savollar[0].variantlar.map((v) => v.id)
    assert.equal(new Set(ids).size, 3)
  })

  test('Tolov cheki bitta tolovga maksimal 2 marta yuklanadi (J19)', async () => {
    mockState.session = { user: { id: 'u1', role: 'student' } }
    mockState.prisma = {
      user: { findUnique: async () => ({ id: 'u1', username: 'ali', fullName: 'Ali', role: 'student', isBanned: false }) },
      tolov: {
        findUnique: async () => ({
          id: 'tol1',
          userId: 'u1',
          kursId: 'k1',
          summa: 150000,
          noyobSumma: 150012,
          tranzaksiyaId: 'JDA-12',
          chekRasmUrl: 'https://blob/old.png',
          holat: 'kutilmoqda',
          aiTahlil: { yuklashSoni: 2 },
          kurs: { id: 'k1', nomi: 'Kimyo 1' },
        }),
      },
      ...yaratSorovLimitMock(),
    }
    const fakePng = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d])
    const file = new File([fakePng], 'chek.png', { type: 'image/png' })
    const fd = new FormData()
    fd.append('tolovId', 'tol1')
    fd.append('file', file)

    const res = await tolovRoute.POST(
      makeReq('https://www.jdakimyo.uz/api/ilova/kurs/tolov', {
        method: 'POST',
        headers: { 'content-type': 'multipart/form-data; boundary=x' },
        formData: fd,
      }),
    )
    assert.equal(res.status, 429)
  })

  test('Auth route: @telegram.jdakimyo.uz ga email kod yubormaydi va QR qurilmani saqlaydi (P-02, P8)', async () => {
    const store = []
    mockState.prisma = {
      sorovLimit: { findUnique: async () => null, upsert: async () => ({}), update: async () => ({}), deleteMany: async () => ({ count: 0 }) },
      ilovaKirishKod: {
        findFirst: async ({ where }) => {
          if (where?.token) return store.find((s) => s.token === where.token) || null
          return null
        },
        create: async ({ data }) => {
          store.push(data)
          return data
        },
      },
    }

    const blockRes = await authRoute.POST(
      makeReq('https://www.jdakimyo.uz/api/ilova/kurs/auth', {
        method: 'POST',
        body: { amal: 'email_kod_yubor', email: 'tg_99@telegram.jdakimyo.uz' },
      }),
    )
    assert.equal(blockRes.status, 400)

    const qrRes = await authRoute.POST(
      makeReq('https://www.jdakimyo.uz/api/ilova/kurs/auth', {
        method: 'POST',
        headers: { 'user-agent': 'Mozilla/5.0 (Windows NT 10.0) Chrome/124.0', 'x-forwarded-for': '185.10.20.30' },
        body: { amal: 'qr_boshla' },
      }),
    )
    assert.equal(qrRes.status, 200)
    const qrData = await qrRes.json()
    assert.ok(qrData.token)

    const pollRes = await authRoute.GET(
      makeReq(`https://www.jdakimyo.uz/api/ilova/kurs/auth?token=${qrData.token}`),
    )
    assert.equal(pollRes.status, 200)
    const pollData = await pollRes.json()
    assert.equal(pollData.holat, 'kutilmoqda')
    assert.ok(String(pollData.qurilma || '').includes('Chrome (Windows)'))
  })

  test('Holat API BigInt hajmBayt ni JSON xatosiz Number ga seriyalaydi (J-06)', async () => {
    const k1 = { id: 'k1', slug: 'kimyo-0-dan', nomi: 'Kimyo', faol: true, turkumTuri: 'nazariy', ketmaKet: true, otishFoiz: 80, quizKetmaKetSoni: 3, obunaKun: 30, tartib: 1 }
    mockState.session = { user: { id: 'u1', role: 'student' } }
    mockState.prisma = {
      user: {
        findUnique: async () => ({
          id: 'u1',
          username: 'ali',
          fullName: 'Ali',
          role: 'student',
          isBanned: false,
          ilovaSinovBoshlandiAt: null,
          telegramUlanish: null,
        }),
      },
      kurs: { findMany: async () => [k1] },
      kursAzolik: {
        findMany: async () => [{ id: 'ka1', kursId: 'k1', userId: 'u1', holat: 'faol', manba: 'payme', tugashAt: new Date(Date.now() + 86400000), kurs: k1 }],
        findFirst: async () => ({ id: 'ka1', kursId: 'k1', userId: 'u1', holat: 'faol', manba: 'payme', tugashAt: new Date(Date.now() + 86400000), kurs: k1 }),
      },
      ilovaSozlama: { findUnique: async () => ({ id: 'asosiy', sinovKun: 3, sinovDarsSoni: 3 }) },
      kursElon: { findMany: async () => [] },
      kursMavzuTest: { findMany: async () => [] },
      kursMavzuUrinish: { findMany: async () => [] },
      kursTopMukofot: { findMany: async () => [] },
      ilovaSavolBelgi: { findMany: async () => [] },
      kursVideo: {
        findMany: async () => [
          {
            id: 'v1',
            kursId: 'k1',
            darsRaqam: 1,
            turRaqami: 1,
            bolim: 'dars',
            nomi: '1-dars',
            manbaTuri: 'r2',
            hajmBayt: BigInt(125000000),
            davomiylikSoniya: 600,
            holat: 'faol',
            majburiyKorish: true,
            kurs: { id: 'k1', nomi: 'Kimyo' },
          },
        ],
      },
      kursVideoKorish: { findMany: async () => [] },
      kursQollanma: { findMany: async () => [] },
      kursQollanmaOqish: { findMany: async () => [] },
      kursMasalaToplam: { findMany: async () => [] },
      kursMasalaTopshiriq: { findMany: async () => [] },
      kursAudio: { findMany: async () => [] },
      kursAudioTinglash: { findMany: async () => [] },
      kursDuel: {
        aggregate: async () => ({ _sum: { berilganXp: 0 }, _count: { id: 0 } }),
        count: async () => 0,
        findMany: async () => [],
      },
    }

    const res = await holatRoute.GET()
    assert.equal(res.status, 200)
    const body = await res.json()
    assert.equal(body.videolar[0].hajmBayt, 125000000)
    assert.equal(typeof body.videolar[0].hajmBayt, 'number')
    assert.equal(body.meningKursReyting?.orin, 1)
  })

  test('Masala parallel tekshiruv locki ikkinchi sorovga 409 beradi (J-04)', async () => {
    const k1 = { id: 'k1', slug: 'kimyo-0-dan', nomi: 'Kimyo', faol: true, turkumTuri: 'nazariy', ketmaKet: false, obunaKun: 30 }
    mockState.session = { user: { id: 'u1', role: 'student' } }
    mockState.prisma = {
      user: { findUnique: async () => ({ id: 'u1', username: 'ali', fullName: 'Ali', role: 'student', isBanned: false }) },
      kurs: { findMany: async () => [k1] },
      kursAzolik: { findMany: async () => [{ id: 'ka1', kursId: 'k1', userId: 'u1', holat: 'faol', manba: 'payme', tugashAt: null, kurs: k1 }] },
      ilovaSozlama: { findUnique: async () => ({ id: 'asosiy' }) },
      kursMasalaToplam: {
        findUnique: async () => ({
          id: 'mt1',
          kursId: 'k1',
          darsRaqam: 1,
          nomi: '1-toplam',
          holat: 'faol',
          majburiy: false,
          kurs: { id: 'k1', faol: true, ketmaKet: false },
          masalalar: [{ id: 's1', raqam: 1, togriKalit: '10 g' }],
        }),
      },
      kursMasalaTopshiriq: {
        findUnique: async () => ({
          id: 'top1',
          toplamId: 'mt1',
          userId: 'u1',
          holat: 'kutilmoqda',
          tekshiruvBoshlandiAt: new Date(),
          providerMeta: {},
          natijalar: [],
        }),
        updateMany: async () => ({ count: 0 }), // lock allaqachon band!
      },
      ...yaratSorovLimitMock(),
    }

    const bigPng = Buffer.alloc(12000, 0)
    bigPng[0] = 0x89; bigPng[1] = 0x50; bigPng[2] = 0x4e; bigPng[3] = 0x47
    bigPng[4] = 0x0d; bigPng[5] = 0x0a; bigPng[6] = 0x1a; bigPng[7] = 0x0a
    const file = new File([bigPng], 'daftar.png', { type: 'image/png' })
    const fd = new FormData()
    fd.append('toplamId', 'mt1')
    fd.append('files', file)

    const res = await masalaRoute.POST(
      makeReq('https://www.jdakimyo.uz/api/ilova/kurs/masala', {
        method: 'POST',
        headers: { 'content-type': 'multipart/form-data; boundary=y' },
        formData: fd,
      }),
    )
    assert.equal(res.status, 409)
  })

  test('Testni faollashtirishda dars bankini tekshirish va ommaviy ochishni qoralamalar bilan cheklash', async () => {
    mockState.session = { user: { id: 'admin1', role: 'superadmin' } }
    const t = { id: 't1', nomi: '7-dars', darsRaqam: 7, kursId: 'k1', savollar: [], savolBankDanSoni: 20 }
    let son = 19
    let yozuv
    mockState.prisma = {
      user: { findUnique: async () => ({ id: 'admin1', role: 'superadmin', isBanned: false }) },
      kursMavzuTest: {
        findUnique: async () => t, findMany: async () => [t],
        updateMany: async ({ where }) => { yozuv = where; return { count: 1 } },
      },
      kursSavolBank: { groupBy: async ({ where }) => {
        assert.equal(where.faol, true)
        return [{ kursId: 'k1', darsRaqam: 7, _count: { _all: son } }]
      } },
      auditLog: { create: async () => ({}) },
    }
    const yubor = body => adminKursRoute.POST(makeReq('https://www.jdakimyo.uz/api/admin/ilova-kurs', {
      method: 'POST', headers: { origin: 'https://www.jdakimyo.uz', host: 'www.jdakimyo.uz' },
      body: { holat: 'faol', ...body },
    }))
    const guruh = { turi: 'testlar_ommaviy_holat', ids: ['t1'] }
    assert.equal((await yubor({ ...t, turi: 'test_saqla' })).status, 400)
    assert.equal((await yubor({ turi: 'test_holat', id: 't1' })).status, 400)
    assert.equal((await yubor(guruh)).status, 400)
    assert.equal(yozuv, undefined)
    son = 20
    assert.equal((await yubor(guruh)).status, 200)
    assert.deepEqual(yozuv, { id: { in: ['t1'] }, holat: 'qoralama' })
    assert.equal((await yubor({ ...guruh, holat: 'qoralama' })).status, 200)
    assert.deepEqual(yozuv, { id: { in: ['t1'] }, holat: 'faol' })
  })

  test('Admin test_saqla darsRaqam saqlaydi va savol-bank ochirish soft-delete (faol: false) ishlatadi (J-10, J11)', async () => {
    let savedBank = { id: 'sb1', kursId: 'k1', darsRaqam: 1, matn: 'Test', faol: true }
    mockState.session = { user: { id: 'admin1', role: 'superadmin' } }
    mockState.prisma = {
      user: { findUnique: async () => ({ id: 'admin1', role: 'superadmin', isBanned: false }) },
      kursMavzuTest: {
        findUnique: async () => null,
        create: async ({ data }) => ({ id: 't_new', ...data }),
      },
      kursSavolBank: {
        update: async ({ data }) => {
          savedBank = { ...savedBank, ...data }
          return savedBank
        },
      },
      auditLog: { create: async () => ({}) },
    }

    const createRes = await adminKursRoute.POST(
      makeReq('https://www.jdakimyo.uz/api/admin/ilova-kurs', {
        method: 'POST',
        headers: { origin: 'https://www.jdakimyo.uz', host: 'www.jdakimyo.uz' },
        body: {
          turi: 'test_saqla',
          kursId: 'k1',
          darsRaqam: 7,
          nomi: '7-dars testi',
          savollar: [{ matn: 'CO2 massasi?', variantlar: ['44', '28', '16', '32'], togri: 'A' }],
        },
      }),
    )
    assert.equal(createRes.status, 200)
    const createdData = await createRes.json()
    assert.equal(createdData.test.darsRaqam, 7)

    const delRes = await savolBankRoute.POST(
      makeReq('https://www.jdakimyo.uz/api/admin/ilova-kurs/savol-bank', {
        method: 'POST',
        headers: { origin: 'https://www.jdakimyo.uz', host: 'www.jdakimyo.uz' },
        body: { amal: 'ochir', id: 'sb1' },
      }),
    )
    assert.equal(delRes.status, 200)
    assert.equal(savedBank.faol, false)
  })
})
