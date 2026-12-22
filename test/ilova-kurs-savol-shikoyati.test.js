// test/ilova-kurs-savol-shikoyati.test.js
// Test savollariga shikoyat yuborish va admin boshqaruvi API larining runtime testlari.
import { register } from 'node:module'
import { describe, test, beforeEach } from 'node:test'
import assert from 'node:assert/strict'

// Ikkinchi bosqich (pullik kurslar) regressiya sinovlari; amaldagi 1-bosqich test/ilova-kurs-bepul-bosqich.test.js da sukut holatda tekshiriladi.
process.env.ILOVA_BEPUL_BOSQICH = 'false'
register('./helpers/ilova-loader-hooks.mjs', import.meta.url)

const { mockState, resetMocks } = await import('./helpers/mocks/state.mjs')
const shikoyatRoute = await import('@/app/api/ilova/kurs/savol-shikoyati/route')
const adminShikoyatRoute = await import('@/app/api/admin/ilova-kurs/savol-shikoyati/route')
const helperMod = await import('@/lib/ilova-savol-shikoyati')

function jsonReq(url, body, method = 'POST', extraHeaders = {}) {
  return new Request(url, {
    method,
    headers: { 'content-type': 'application/json', ...extraHeaders },
    body: method === 'GET' ? undefined : JSON.stringify(body),
  })
}

function asosiyPrisma(overrides = {}) {
  return {
    user: {
      findUnique: async () => ({ id: 'u1', role: 'bakalavr', isBanned: false }),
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
          kurs: { id: 'k1', otaId: null, slug: 'kimyo', nomi: 'Kimyo', faol: true },
        },
      ],
    },
    kurs: {
      findMany: async () => [{ id: 'k1', otaId: null, slug: 'kimyo', nomi: 'Kimyo', faol: true }],
    },
    kursVideo: { findMany: async () => [] },
    kursVideoKorish: { findMany: async () => [] },
    kursQollanma: { findMany: async () => [] },
    kursQollanmaOqish: { findMany: async () => [] },
    kursMavzuTest: {
      findUnique: async () => ({
        id: 't1',
        kursId: 'k1',
        slug: '1-dars',
        nomi: '1-dars testi',
        darsRaqam: 1,
        savollar: [
          {
            id: 's1',
            matn: 'Suv formulasi nima?',
            variantlar: [
              { id: 'v1', matn: 'H2O' },
              { id: 'v2', matn: 'CO2' },
            ],
            togriId: 'v1',
          },
        ],
      }),
      findMany: async () => [],
    },
    kursMavzuUrinish: {
      findUnique: async () => ({ id: 'ur1', userId: 'u1', testId: 't1', savolTartibi: ['s1'] }),
      findMany: async () => [],
    },
    kursSavolBank: { findFirst: async () => null, findMany: async () => [] },
    kursMasalaToplam: { findMany: async () => [] },
    kursMasalaTopshiriq: { findMany: async () => [] },
    ilovaSavolShikoyat: {
      findFirst: async () => null,
      count: async () => 0,
      create: async ({ data }) => ({ id: 'sh1', holat: 'yangi', createdAt: new Date(), ...data }),
    },
    ...overrides,
  }
}

describe('Ilova Savol Shikoyati API va tekshiruvlar', () => {
  beforeEach(() => {
    resetMocks()
  })

  test('shikoyatKiritishniTekshir kiritmalarni tekshiradi va tozalaydi', () => {
    assert.equal(helperMod.shikoyatKiritishniTekshir({ testId: '', savolId: 's1', sabab: 'matn' }).ok, false)
    assert.equal(helperMod.shikoyatKiritishniTekshir({ testId: 't1', savolId: 's1', sabab: 'boshqa' }).ok, false)
    const ok = helperMod.shikoyatKiritishniTekshir({
      testId: 't1',
      urinishId: 'ur1',
      savolId: 's1',
      sabab: 'formula',
      izoh: '  H2SO4 indeks xato  ',
    })
    assert.equal(ok.ok, true)
    assert.equal(ok.qiymat.izoh, 'H2SO4 indeks xato')
  })

  test('401/400/403/404 va IDOR himoyasi ishlaydi', async () => {
    const r401 = await shikoyatRoute.POST(
      jsonReq('http://localhost/api/ilova/kurs/savol-shikoyati', { testId: 't1', savolId: 's1', sabab: 'matn' }),
    )
    assert.equal(r401.status, 401)

    mockState.session = { user: { id: 'u1', role: 'bakalavr' } }
    mockState.prisma = asosiyPrisma()

    const r400 = await shikoyatRoute.POST(
      jsonReq('http://localhost/api/ilova/kurs/savol-shikoyati', { testId: 't1', savolId: 's1', sabab: 'noto_gri' }),
    )
    assert.equal(r400.status, 400)

    // Begona urinishId (IDOR)
    mockState.prisma = asosiyPrisma({
      kursMavzuUrinish: {
        findUnique: async () => ({ id: 'ur_begona', userId: 'u2', testId: 't1', savolTartibi: ['s1'] }),
        findMany: async () => [],
      },
    })
    const rIdor = await shikoyatRoute.POST(
      jsonReq('http://localhost/api/ilova/kurs/savol-shikoyati', {
        testId: 't1',
        urinishId: 'ur_begona',
        savolId: 's1',
        sabab: 'matn',
      }),
    )
    assert.equal(rIdor.status, 403)

    // Mavjud bo'lmagan savolId
    mockState.prisma = asosiyPrisma()
    const r404 = await shikoyatRoute.POST(
      jsonReq('http://localhost/api/ilova/kurs/savol-shikoyati', {
        testId: 't1',
        urinishId: 'ur1',
        savolId: 'savol_yoq',
        sabab: 'rasm',
      }),
    )
    assert.equal(r404.status, 404)
  })

  test('Yangi shikoyat saqlanadi, ochiq dublikat va spam chegarasi ishlaydi', async () => {
    mockState.session = { user: { id: 'u1', role: 'bakalavr' } }
    let yaratilganData = null
    mockState.prisma = asosiyPrisma({
      ilovaSavolShikoyat: {
        findFirst: async () => null,
        count: async () => 0,
        create: async ({ data }) => {
          yaratilganData = data
          return { id: 'sh1', holat: 'yangi', createdAt: new Date() }
        },
      },
    })

    const rOk = await shikoyatRoute.POST(
      jsonReq('http://localhost/api/ilova/kurs/savol-shikoyati', {
        testId: 't1',
        urinishId: 'ur1',
        savolId: 's1',
        sabab: 'javob_yoq',
        izoh: 'Variantlar orasida yo‘q',
      }),
    )
    const dOk = await rOk.json()
    assert.equal(rOk.status, 200)
    assert.equal(dOk.success, true)
    assert.equal(dOk.allaqachon, false)
    assert.equal(yaratilganData.savolMatn, 'Suv formulasi nima?')

    // Ochiq dublikat: qayta row yaratmaydi
    let createChaqirildi = false
    mockState.prisma = asosiyPrisma({
      ilovaSavolShikoyat: {
        findFirst: async () => ({ id: 'sh1', holat: 'yangi' }),
        count: async () => 1,
        create: async () => {
          createChaqirildi = true
          return {}
        },
      },
    })
    const rDup = await shikoyatRoute.POST(
      jsonReq('http://localhost/api/ilova/kurs/savol-shikoyati', {
        testId: 't1',
        urinishId: 'ur1',
        savolId: 's1',
        sabab: 'javob_yoq',
      }),
    )
    const dDup = await rDup.json()
    assert.equal(rDup.status, 200)
    assert.equal(dDup.allaqachon, true)
    assert.equal(createChaqirildi, false)

    // Spam limit >= 15
    mockState.prisma = asosiyPrisma({
      ilovaSavolShikoyat: {
        findFirst: async () => null,
        count: async () => 15,
        create: async () => ({}),
      },
    })
    const rSpam = await shikoyatRoute.POST(
      jsonReq('http://localhost/api/ilova/kurs/savol-shikoyati', {
        testId: 't1',
        urinishId: 'ur1',
        savolId: 's1',
        sabab: 'formula',
      }),
    )
    assert.equal(rSpam.status, 429)
  })

  test('Admin API RBAC, moderator PII yashirish, holat yopish va CSRF ishlaydi', async () => {
    // O'quvchi admin API ga kira olmaydi
    mockState.session = { user: { id: 'u1', role: 'bakalavr' } }
    mockState.prisma = {
      user: { findUnique: async () => ({ id: 'u1', role: 'bakalavr', isBanned: false }) },
    }
    const rStudent = await adminShikoyatRoute.GET(
      jsonReq('http://localhost/api/admin/ilova-kurs/savol-shikoyati', null, 'GET'),
    )
    assert.equal(rStudent.status, 403)

    // Moderator (kontent ruxsati bor, foydalanuvchilar ruxsati yo'q) -> yuboruvchi PII null bo'lishi shart
    mockState.session = { user: { id: 'mod1', role: 'moderator' } }
    let includeArg = null
    mockState.prisma = {
      user: { findUnique: async () => ({ id: 'mod1', role: 'moderator', isBanned: false }) },
      ilovaSavolShikoyat: {
        findMany: async ({ include }) => {
          includeArg = include
          return [
            {
              id: 'sh1',
              testId: 't1',
              urinishId: 'ur1',
              savolId: 's1',
              sabab: 'matn',
              izoh: 'Xato bor',
              savolMatn: 'Suv formulasi?',
              holat: 'yangi',
              adminIzoh: null,
              korilganAt: null,
              createdAt: new Date(),
              test: {
                id: 't1',
                kursId: 'k1',
                nomi: '1-dars',
                mavzuNomi: 'Mavzu',
                darsRaqam: 1,
                savollar: [{ id: 's1', matn: 'Suv formulasi?', variantlar: [], togriId: 'v1' }],
                kurs: { id: 'k1', nomi: 'Kimyo' },
              },
              user: include.user ? { id: 'u1', username: 'talaba' } : undefined,
            },
          ]
        },
        groupBy: async () => [{ holat: 'yangi', _count: { _all: 1 } }],
      },
      kursSavolBank: { findMany: async () => [] },
    }
    const rMod = await adminShikoyatRoute.GET(
      jsonReq('http://localhost/api/admin/ilova-kurs/savol-shikoyati', null, 'GET'),
    )
    const dMod = await rMod.json()
    assert.equal(rMod.status, 200)
    assert.equal(includeArg.user, false)
    assert.equal(dMod.shikoyatlar[0].yuboruvchi, null)
    assert.equal(dMod.shikoyatlar[0].savolRaqam, 1)

    // Admin CSRF tekshiruvi va holat yangilash
    mockState.session = { user: { id: 'adm1', role: 'admin' } }
    let birgaYopildi = false
    mockState.prisma = {
      user: { findUnique: async () => ({ id: 'adm1', role: 'admin', isBanned: false }) },
      ilovaSavolShikoyat: {
        findUnique: async () => ({ id: 'sh1', testId: 't1', savolId: 's1' }),
        updateMany: async () => {
          birgaYopildi = true
          return { count: 2 }
        },
        update: async ({ data }) => ({ id: 'sh1', ...data }),
      },
      auditLog: { create: async () => ({}) },
    }

    const rNoCsrf = await adminShikoyatRoute.POST(
      jsonReq('http://localhost/api/admin/ilova-kurs/savol-shikoyati', {
        amal: 'holat',
        id: 'sh1',
        holat: 'tuzatildi',
      }),
    )
    assert.equal(rNoCsrf.status, 403)

    const rAdminPost = await adminShikoyatRoute.POST(
      jsonReq(
        'http://localhost/api/admin/ilova-kurs/savol-shikoyati',
        { amal: 'holat', id: 'sh1', holat: 'tuzatildi', adminIzoh: 'Tuzatildi', birgaYopish: true },
        'POST',
        { origin: 'http://localhost', host: 'localhost' },
      ),
    )
    const dAdminPost = await rAdminPost.json()
    assert.equal(rAdminPost.status, 200)
    assert.equal(dAdminPost.shikoyat.holat, 'tuzatildi')
    assert.equal(birgaYopildi, true)
  })
})
