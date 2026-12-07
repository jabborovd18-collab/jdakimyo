// test/ilova-kurs-bearer.test.js
// Android APK uchun Authorization: Bearer <token> ko'prigi hamda
// /api/ilova/kurs/auth (amal: 'mobil_token_ol') xavfsizlik va regressiya testlari.
import { describe, test, beforeEach, afterEach } from 'node:test'
import assert from 'node:assert/strict'
import { register } from 'node:module'

register(new URL('./helpers/ilova-loader-hooks.mjs', import.meta.url))

const { mockState, resetMocks } = await import('./helpers/mocks/state.mjs')
const { issueMobileToken } = await import('@/lib/mobile-auth')
const { ilovaSessiyaOl } = await import('@/lib/ilova-sessiya')
const authRoute = await import('@/app/api/ilova/kurs/auth/route')
const elonTasdiqRoute = await import('@/app/api/ilova/kurs/elon/tasdiq/route')

function makeReq(url, { method = 'POST', body = null, headers = {} } = {}) {
  return new Request(url, {
    method,
    headers: { 'content-type': 'application/json', ...headers },
    body: method === 'GET' ? undefined : JSON.stringify(body),
  })
}

describe('JDA Kimyo Ilova — Android APK Bearer Auth ko‘prigi', () => {
  const oldSecret = process.env.NEXTAUTH_SECRET

  beforeEach(() => {
    process.env.NEXTAUTH_SECRET = 'jda-kimyo-test-secret-key-32-bytes-minimum-2026'
    resetMocks()
  })

  afterEach(() => {
    if (oldSecret === undefined) delete process.env.NEXTAUTH_SECRET
    else process.env.NEXTAUTH_SECRET = oldSecret
  })

  test('ilovaSessiyaOl: haqiqiy Bearer tokenni o‘qiydi va bloklangan/paroli o‘zgargan hisobni rad etadi', async () => {
    const dbUser = {
      id: 'u-apk-1',
      userId: '100200300',
      username: 'kimyogar_apk',
      role: 'bakalavr',
      fullName: 'Ali Valiyev',
      password: '$2a$10$hashBirinchiParol1234567890',
      isBanned: false,
      emailVerified: new Date('2026-01-01T00:00:00Z'),
    }

    const token = await issueMobileToken(dbUser)
    mockState.prisma = {
      user: {
        findUnique: async () => ({ ...dbUser }),
      },
    }

    // 1. Haqiqiy Bearer token -> source='mobile'
    const reqOk = makeReq('https://www.jdakimyo.uz/api/ilova/kurs/holat', {
      method: 'GET',
      headers: { authorization: `Bearer ${token}` },
    })
    const sess = await ilovaSessiyaOl(reqOk)
    assert.equal(sess?.user?.id, 'u-apk-1')
    assert.equal(sess?.source, 'mobile')

    // 2. Bloklangan foydalanuvchi -> null
    dbUser.isBanned = true
    assert.equal(await ilovaSessiyaOl(reqOk), null)
    dbUser.isBanned = false

    // 3. Parol o'zgarsa eski token darhol bekor qilinadi -> null
    dbUser.password = '$2a$10$boshqaYangiParolXeshi987654'
    assert.equal(await ilovaSessiyaOl(reqOk), null)

    // 4. Soxta token -> null (cookie bo'lmasa)
    const reqBad = makeReq('https://www.jdakimyo.uz/api/ilova/kurs/holat', {
      method: 'GET',
      headers: { authorization: 'Bearer yaroqsiz.soxta.token' },
    })
    assert.equal(await ilovaSessiyaOl(reqBad), null)
  })

  test('POST /api/ilova/kurs/auth (mobil_token_ol): bir martalik kodni Bearer JWT ga almashtiradi va qayta ishlatishni bloklaydi', async () => {
    let kodHolati = 'tasdiqlangan'
    const userRow = {
      id: 'u-tg-77',
      userId: '777888999',
      username: 'tg_kimyo',
      email: 'tg_77@telegram.jdakimyo.uz',
      fullName: 'Aziza Karimova',
      avatar: null,
      role: 'bakalavr',
      isTeacher: false,
      isVerified: true,
      isBanned: false,
      password: '$2a$10$tgAvtoParolXeshi123456789012',
      emailVerified: new Date('2026-01-01T00:00:00Z'),
    }

    const tx = {
      ilovaKirishKod: {
        updateMany: async ({ where, data }) => {
          if (where.token === 'abcdef1234567890' && kodHolati === 'tasdiqlangan') {
            kodHolati = data.holat
            return { count: 1 }
          }
          return { count: 0 }
        },
        findUnique: async () => ({ userId: userRow.id }),
      },
      user: {
        findUnique: async () => ({ ...userRow }),
      },
    }

    mockState.prisma = {
      $transaction: async (fn) => fn(tx),
      user: {
        findUnique: async () => ({ ...userRow }),
      },
    }

    // 1-urinish: muvaffaqiyatli Bearer token qaytadi
    const res1 = await authRoute.POST(
      makeReq('https://www.jdakimyo.uz/api/ilova/kurs/auth', {
        body: { amal: 'mobil_token_ol', token: 'abcdef1234567890' },
      }),
    )
    assert.equal(res1.status, 200)
    const data1 = await res1.json()
    assert.equal(data1.success, true)
    assert.ok(typeof data1.token === 'string' && data1.token.length > 20)
    assert.equal(data1.user.username, 'tg_kimyo')

    // Olingan Bearer token ilovaSessiyaOl orqali haqiqiy ishlaydi
    const reqAuth = makeReq('https://www.jdakimyo.uz/api/ilova/kurs/holat', {
      method: 'GET',
      headers: { authorization: `Bearer ${data1.token}` },
    })
    const sess = await ilovaSessiyaOl(reqAuth)
    assert.equal(sess?.user?.id, 'u-tg-77')
    assert.equal(sess?.source, 'mobile')

    // 2-urinish (replay): bir martalik kod allaqachon 'ishlatilgan' -> 401
    const res2 = await authRoute.POST(
      makeReq('https://www.jdakimyo.uz/api/ilova/kurs/auth', {
        body: { amal: 'mobil_token_ol', token: 'abcdef1234567890' },
      }),
    )
    assert.equal(res2.status, 401)
  })

  test('H-01 / M-01: email_kod_tekshir tasdiqlanmagan hisob parolini rotatsiya qiladi va bir xil xato qaytaradi', async () => {
    let yangilanganData = null
    mockState.prisma = {
      ilovaKirishKod: {
        updateMany: async ({ where }) => {
          if (where.token === 'nomalum-token') return { count: 0 }
          return { count: 1 }
        },
        findUnique: async ({ where }) => {
          if (where.token === 'haqiqiy-token') {
            return {
              id: 'k1',
              kod: '654321',
              urinish: 1,
              email: 'ega@example.com',
              userId: 'u-unverified',
              holat: 'kutilmoqda',
              tugashVaqti: new Date(Date.now() + 60_000),
            }
          }
          return null
        },
      },
      user: {
        findUnique: async ({ where }) => {
          if (where.id === 'u-unverified') return { emailVerified: null }
          return null
        },
        updateMany: async ({ where, data }) => {
          if (where.id === 'u-unverified' && where.emailVerified === null) {
            yangilanganData = data
          }
          return { count: 1 }
        },
      },
    }

    // M-01: noma'lum token va noto'g'ri kod bir xil xato matnini beradi (anti-enumeration)
    const rNomalum = await authRoute.POST(
      makeReq('https://www.jdakimyo.uz/api/ilova/kurs/auth', {
        body: { amal: 'email_kod_tekshir', token: 'nomalum-token', kod: '111111' },
      }),
    )
    const rNotogri = await authRoute.POST(
      makeReq('https://www.jdakimyo.uz/api/ilova/kurs/auth', {
        body: { amal: 'email_kod_tekshir', token: 'haqiqiy-token', kod: '000000' },
      }),
    )
    assert.equal(rNomalum.status, 400)
    assert.equal(rNotogri.status, 400)
    assert.equal((await rNomalum.json()).error, (await rNotogri.json()).error)

    // H-01: to'g'ri OTP da emailVerified + yangi tasodifiy bcrypt password yoziladi
    const rOk = await authRoute.POST(
      makeReq('https://www.jdakimyo.uz/api/ilova/kurs/auth', {
        body: { amal: 'email_kod_tekshir', token: 'haqiqiy-token', kod: '654321' },
      }),
    )
    assert.equal(rOk.status, 200)
    assert.ok(yangilanganData?.emailVerified instanceof Date)
    assert.ok(typeof yangilanganData?.password === 'string' && yangilanganData.password.startsWith('$2'))
  })

  test('M-03: obunasiz foydalanuvchi global e’lonni (kursId: null) tasdiqlay oladi', async () => {
    mockState.session = { user: { id: 'u-free', role: 'bakalavr' } }
    let tasdiqlandi = false
    mockState.prisma = {
      user: { findUnique: async () => ({ id: 'u-free', role: 'bakalavr', isBanned: false }) },
      kurs: { findMany: async () => [] },
      kursAzolik: { findMany: async () => [] },
      kursElon: { findUnique: async () => ({ id: 'el-global', kursId: null, faol: true }) },
      kursElonTasdiq: {
        upsert: async () => {
          tasdiqlandi = true
          return {}
        },
      },
    }

    const res = await elonTasdiqRoute.POST(
      makeReq('https://www.jdakimyo.uz/api/ilova/kurs/elon/tasdiq', {
        body: { elonId: 'el-global' },
      }),
    )
    assert.equal(res.status, 200)
    assert.equal(tasdiqlandi, true)
  })
})
