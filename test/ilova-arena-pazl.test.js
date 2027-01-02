// test/ilova-arena-pazl.test.js
// Kimyoviy pazl (50 ta rasm: 3x3, 5x5, 7x7) server verifikatsiyasi, HMAC token,
// Yordam limiti, minimal vaqt himoyasi, bulut sinxronizatsiyasi va UI regressiya testlari.
import { register } from 'node:module'
import { describe, test, beforeEach } from 'node:test'
import assert from 'node:assert/strict'

process.env.NEXTAUTH_SECRET = process.env.NEXTAUTH_SECRET || 'jda-test-secret-0123456789abcdef'
register('./helpers/ilova-loader-hooks.mjs', import.meta.url)

const { mockState, resetMocks } = await import('./helpers/mocks/state.mjs')
const pazlRoute = await import('@/app/api/ilova/kurs/arena-pazl/route')
const lpRoute = await import('@/app/api/ilova/kurs/arena-lp/route')
const pazlLib = await import('@/lib/ilova-pazl')
const { tezlikJurnaliniTozala } = await import('@/lib/tezlik-cheklov')
const { default: arenaHtml } = await import('@/app/ilova/kurs/arenaOyinlar')

function reqJson(url, body = null, method = 'POST') {
  return new Request(url, {
    method,
    headers: body !== null ? { 'content-type': 'application/json' } : {},
    ...(body !== null ? { body: JSON.stringify(body) } : {}),
  })
}

function createPazlPrisma() {
  const users = new Map([
    ['u1', { id: 'u1', username: 'ali', fullName: 'Ali', role: 'bakalavr', isBanned: false }],
  ])
  const profils = new Map()
  const jurnals = []

  const tx = {
    user: {
      findUnique: async ({ where }) => users.get(where.id) || null,
    },
    ilovaArenaProfil: {
      findUnique: async ({ where }) => profils.get(where.userId) || null,
      upsert: async ({ where, create, update }) => {
        const cur = profils.get(where.userId)
        if (!cur) {
          const row = { id: 'p_' + where.userId, ...create }
          profils.set(where.userId, row)
          return row
        }
        const next = { ...cur, ...update }
        if (update?.jamiLp?.increment) next.jamiLp = (cur.jamiLp || 0) + update.jamiLp.increment
        if (update?.mavsumLp?.increment) next.mavsumLp = (cur.mavsumLp || 0) + update.mavsumLp.increment
        if (update?.kunlikLp?.increment) next.kunlikLp = (cur.kunlikLp || 0) + update.kunlikLp.increment
        profils.set(where.userId, next)
        return next
      },
      update: async ({ where, data }) => {
        const cur = profils.get(where.userId)
        const next = { ...cur, ...data }
        if (data?.jamiLp?.increment) next.jamiLp = (cur.jamiLp || 0) + data.jamiLp.increment
        if (data?.mavsumLp?.increment) next.mavsumLp = (cur.mavsumLp || 0) + data.mavsumLp.increment
        if (data?.kunlikLp?.increment) next.kunlikLp = (cur.kunlikLp || 0) + data.kunlikLp.increment
        profils.set(where.userId, next)
        return next
      },
    },
    ilovaArenaLpJurnal: {
      findUnique: async ({ where }) => jurnals.find((j) => j.noyobKalit === where.noyobKalit) || null,
      findMany: async ({ where }) =>
        jurnals.filter((j) => (!where?.userId || j.userId === where.userId) && (!where?.oyin || j.oyin === where.oyin)),
      count: async ({ where }) =>
        jurnals.filter(
          (j) =>
            (!where?.userId || j.userId === where.userId) &&
            (!where?.oyin || j.oyin === where.oyin) &&
            (!where?.yaratilganAt?.gte || j.yaratilganAt >= where.yaratilganAt.gte),
        ).length,
      create: async ({ data }) => {
        if (data.noyobKalit && jurnals.some((j) => j.noyobKalit === data.noyobKalit)) {
          const err = new Error('Unique constraint')
          err.code = 'P2002'
          throw err
        }
        const row = { id: 'j_' + (jurnals.length + 1), yaratilganAt: new Date(), ...data }
        jurnals.push(row)
        return row
      },
    },
    $transaction: async (fn) => fn(tx),
  }

  return { tx, profils, jurnals }
}

describe('lib/ilova-pazl HMAC token, yordam limiti va minimal vaqt', () => {
  test('Token imzosi, userId izolyatsiyasi, minimal vaqt va Yordam limiti to‘g‘ri tekshiriladi', () => {
    const t0 = 1_700_000_000_000
    const tok = pazlLib.pazlTokenYarat({ userId: 'u1', rasm: 7, olcham: 5, boshlanganAt: t0 })

    // Boshqa foydalanuvchi rad etiladi
    assert.equal(pazlLib.pazlYakunTekshir({ token: tok, userId: 'u2', yordamSoni: 0, yurishlar: 25, hozir: t0 + 25_000 }).ok, false)

    // Soxta o'zgartirilgan token rad etiladi
    assert.equal(pazlLib.pazlYakunTekshir({ token: tok + 'x', userId: 'u1', yordamSoni: 0, yurishlar: 25, hozir: t0 + 25_000 }).ok, false)

    // 5x5 uchun < 15s (masalan 4s) rad etiladi
    assert.equal(pazlLib.pazlYakunTekshir({ token: tok, userId: 'u1', yordamSoni: 0, yurishlar: 25, hozir: t0 + 4_000 }).ok, false)

    // 5x5 uchun yordamSoni > 3 (masalan 4) rad etiladi
    assert.equal(pazlLib.pazlYakunTekshir({ token: tok, userId: 'u1', yordamSoni: 4, yurishlar: 25, hozir: t0 + 25_000 }).ok, false)

    // yurishlar yo'q yoki kam bo'lsa rad etiladi
    assert.equal(pazlLib.pazlYakunTekshir({ token: tok, userId: 'u1', yordamSoni: 0, hozir: t0 + 25_000 }).ok, false)
    assert.equal(pazlLib.pazlYakunTekshir({ token: tok, userId: 'u1', yordamSoni: 0, yurishlar: 1, hozir: t0 + 25_000 }).ok, false)

    // To'g'ri vaqt (>=15s, <=300s+10s), yurishlar (>=12) va yordam (<=3) o'tadi
    const ok = pazlLib.pazlYakunTekshir({ token: tok, userId: 'u1', yordamSoni: 3, yurishlar: 25, hozir: t0 + 20_000 })
    assert.equal(ok.ok, true)
    assert.equal(ok.rasm, 7)
    assert.equal(ok.olcham, 5)

    // Maksimal vaqt chegarasidan oshsa (5x5: 300s + 10s = 310s -> 315s) yutqazdi=true bilan rad etiladi
    const expired = pazlLib.pazlYakunTekshir({ token: tok, userId: 'u1', yordamSoni: 0, yurishlar: 25, hozir: t0 + 315_000 })
    assert.equal(expired.ok, false)
    assert.equal(expired.yutqazdi, true)
  })

  test('arenaOyinlar.js da Pazl bulut sinxronizatsiyasi, taymer, Yordam limiti va yorug‘ rejim qoidalari bor', () => {
    assert.equal(arenaHtml.includes('jda-pazl-load'), true)
    assert.equal(arenaHtml.includes('jda-pazl-start'), true)
    assert.equal(arenaHtml.includes('jda-pazl-finish'), true)
    assert.equal(arenaHtml.includes('jHintLimit'), true)
    assert.equal(arenaHtml.includes('pzTimeLimit'), true)
    assert.equal(arenaHtml.includes('function pzLose()'), true)
    assert.equal(arenaHtml.includes('.sun .jig .cover small'), true)
    assert.equal(arenaHtml.includes("oyin:'pazl'"), false)
    assert.equal(arenaHtml.includes('s.shade'), false, 'Pazl soyasi (42% orqa rasm) olib tashlangan bo‘lishi kerak')
    assert.equal(arenaHtml.includes('jToggleEdges'), true)
    assert.equal(arenaHtml.includes('s.peeks'), true)
    assert.equal(arenaHtml.includes('−5 soniya jarima'), true)
  })

  test('Adolatli farq LP (3×3=1, 5×5=2, 7×7=3) va xato jarimasi (−5s) serverda tekshiriladi', async () => {
    assert.equal(pazlLib.pazlOlchamLpOl(3), 1)
    assert.equal(pazlLib.pazlOlchamLpOl(5), 2)
    assert.equal(pazlLib.pazlOlchamLpOl(7), 3)

    // xatoSoni jarimasi bilan 3x3 muddati (120s + 10s = 130s) oshsa -> yutqazdi
    const t0 = 1_700_000_000_000
    const tok = pazlLib.pazlTokenYarat({ userId: 'u1', rasm: 11, olcham: 3, boshlanganAt: t0 })
    const penalized = pazlLib.pazlYakunTekshir({ token: tok, userId: 'u1', yordamSoni: 0, yurishlar: 9, xatoSoni: 10, hozir: t0 + 90_000 })
    assert.equal(penalized.ok, false)
    assert.equal(penalized.yutqazdi, true)

    // 3x3 -> +1 LP, keyin xuddi shu rasm 5x5 -> +1 LP (farq), keyin 7x7 -> +1 LP (farq), jami 3 LP
    resetMocks()
    tezlikJurnaliniTozala()
    const db2 = createPazlPrisma()
    mockState.prisma = db2.tx
    mockState.session = { user: { id: 'u1', role: 'bakalavr' } }

    const t3 = pazlLib.pazlTokenYarat({ userId: 'u1', rasm: 2, olcham: 3, boshlanganAt: Date.now() - 12_000 })
    const r3 = await (await pazlRoute.POST(reqJson('http://localhost/api/ilova/kurs/arena-pazl', { action: 'yakunla', token: t3, yordamSoni: 0, yurishlar: 9, xatoSoni: 0 }))).json()
    assert.equal(r3.qoshildi, 1)
    assert.equal(r3.arenaProfil.jamiLp, 1)

    const t5 = pazlLib.pazlTokenYarat({ userId: 'u1', rasm: 2, olcham: 5, boshlanganAt: Date.now() - 20_000 })
    const r5 = await (await pazlRoute.POST(reqJson('http://localhost/api/ilova/kurs/arena-pazl', { action: 'yakunla', token: t5, yordamSoni: 0, yurishlar: 25, xatoSoni: 0 }))).json()
    assert.equal(r5.qoshildi, 1)
    assert.equal(r5.arenaProfil.jamiLp, 2)

    const t7 = pazlLib.pazlTokenYarat({ userId: 'u1', rasm: 2, olcham: 7, boshlanganAt: Date.now() - 40_000 })
    const r7 = await (await pazlRoute.POST(reqJson('http://localhost/api/ilova/kurs/arena-pazl', { action: 'yakunla', token: t7, yordamSoni: 0, yurishlar: 49, xatoSoni: 0 }))).json()
    assert.equal(r7.qoshildi, 1)
    assert.equal(r7.arenaProfil.jamiLp, 3)

    // 7x7 dan keyin yana 3x3 -> 0 LP (dublikat)
    const t3dup = pazlLib.pazlTokenYarat({ userId: 'u1', rasm: 2, olcham: 3, boshlanganAt: Date.now() - 12_000 })
    const r3dup = await (await pazlRoute.POST(reqJson('http://localhost/api/ilova/kurs/arena-pazl', { action: 'yakunla', token: t3dup, yordamSoni: 0, yurishlar: 9, xatoSoni: 0 }))).json()
    assert.equal(r3dup.qoshildi, 0)
    assert.equal(r3dup.dublikat, true)
  })
})

describe('/api/ilova/kurs/arena-pazl API va anti-cheat', () => {
  let db

  beforeEach(() => {
    resetMocks()
    tezlikJurnaliniTozala()
    db = createPazlPrisma()
    mockState.prisma = db.tx
    mockState.session = { user: { id: 'u1', role: 'bakalavr' } }
  })

  test('To‘g‘ridan-to‘g‘ri /api/ilova/kurs/arena-lp da pazl LP olish yopilgan (400)', async () => {
    const res = await lpRoute.POST(
      reqJson('http://localhost/api/ilova/kurs/arena-lp', { oyin: 'pazl', kalit: 0 }),
    )
    assert.equal(res.status, 400)
  })

  test('boshlash -> yakunla: juda tez topshirish rad etiladi, real vaqtda +1 LP, dublikatda 0 LP va GET sinxron', async () => {
    const startRes = await pazlRoute.POST(
      reqJson('http://localhost/api/ilova/kurs/arena-pazl', { action: 'boshlash', rasm: 4, olcham: 3 }),
    )
    assert.equal(startRes.status, 200)
    const sd = await startRes.json()
    assert.equal(sd.yordamLimit, 2)
    assert.equal(sd.vaqtLimitSoniya, 120)
    assert.ok(sd.token)

    // Vaqti o'tgan (3x3: > 120s + 10s) token -> 400 va yutqazdi=true
    const lateTok = pazlLib.pazlTokenYarat({ userId: 'u1', rasm: 4, olcham: 3, boshlanganAt: Date.now() - 140_000 })
    const lateRes = await pazlRoute.POST(
      reqJson('http://localhost/api/ilova/kurs/arena-pazl', { action: 'yakunla', token: lateTok, yordamSoni: 0, yurishlar: 9 }),
    )
    assert.equal(lateRes.status, 400)
    const lateData = await lateRes.json()
    assert.equal(lateData.yutqazdi, true)

    // Darhol (<5s) yakunlash -> 400
    const fast = await pazlRoute.POST(
      reqJson('http://localhost/api/ilova/kurs/arena-pazl', { action: 'yakunla', token: sd.token, yordamSoni: 0, yurishlar: 9 }),
    )
    assert.equal(fast.status, 400)

    // yurishlar yo'q -> 400
    const validTok = pazlLib.pazlTokenYarat({ userId: 'u1', rasm: 4, olcham: 3, boshlanganAt: Date.now() - 10_000 })
    const noMoves = await pazlRoute.POST(
      reqJson('http://localhost/api/ilova/kurs/arena-pazl', { action: 'yakunla', token: validTok, yordamSoni: 0 }),
    )
    assert.equal(noMoves.status, 400)

    // 10s oldin boshlangan haqiqiy imzoli token + yurishlar -> +1 LP
    const okRes = await pazlRoute.POST(
      reqJson('http://localhost/api/ilova/kurs/arena-pazl', { action: 'yakunla', token: validTok, yordamSoni: 2, yurishlar: 9 }),
    )
    assert.equal(okRes.status, 200)
    const okData = await okRes.json()
    assert.equal(okData.qoshildi, 1)
    assert.equal(okData.dublikat, false)
    assert.equal(okData.arenaProfil.jamiLp, 1)

    // Dublikat -> 0 LP
    const dupRes = await pazlRoute.POST(
      reqJson('http://localhost/api/ilova/kurs/arena-pazl', { action: 'yakunla', token: validTok, yordamSoni: 0, yurishlar: 9 }),
    )
    const dupData = await dupRes.json()
    assert.equal(dupData.qoshildi, 0)
    assert.equal(dupData.dublikat, true)

    // GET bulut sinxronizatsiyasi yechilganlar=[4] qaytaradi
    const getRes = await pazlRoute.GET(reqJson('http://localhost/api/ilova/kurs/arena-pazl', null, 'GET'))
    assert.equal(getRes.status, 200)
    const getData = await getRes.json()
    assert.deepEqual(getData.yechilganlar, [4])
  })

  test('1 daqiqada 6 tadan ko‘p yangi pazl topshirish 429 bilan cheklanadi', async () => {
    for (let r = 0; r < 6; r++) {
      const tok = pazlLib.pazlTokenYarat({ userId: 'u1', rasm: r, olcham: 3, boshlanganAt: Date.now() - 12_000 })
      const res = await pazlRoute.POST(
        reqJson('http://localhost/api/ilova/kurs/arena-pazl', { action: 'yakunla', token: tok, yordamSoni: 0, yurishlar: 9 }),
      )
      assert.equal(res.status, 200)
    }
    const tok7 = pazlLib.pazlTokenYarat({ userId: 'u1', rasm: 6, olcham: 3, boshlanganAt: Date.now() - 12_000 })
    const r7 = await pazlRoute.POST(
      reqJson('http://localhost/api/ilova/kurs/arena-pazl', { action: 'yakunla', token: tok7, yordamSoni: 0, yurishlar: 9 }),
    )
    assert.equal(r7.status, 429)
  })

  test('Kunlik 8 ta yangi pazl LP limitiga yetganda 429 qaytaradi', async () => {
    const oldin10Daq = new Date(Date.now() - 10 * 60_000)
    for (let r = 0; r < 8; r++) {
      db.jurnals.push({
        id: `pday_${r}`,
        userId: 'u1',
        oyin: 'pazl',
        noyobKalit: `u1:pazl:${r}`,
        yaratilganAt: oldin10Daq,
      })
    }
    const tok8 = pazlLib.pazlTokenYarat({ userId: 'u1', rasm: 8, olcham: 3, boshlanganAt: Date.now() - 12_000 })
    const r9 = await pazlRoute.POST(
      reqJson('http://localhost/api/ilova/kurs/arena-pazl', { action: 'yakunla', token: tok8, yordamSoni: 0, yurishlar: 9 }),
    )
    assert.equal(r9.status, 429)
  })
})
