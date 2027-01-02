// test/ilova-arena-krossvord.test.js
// Barcha 34 ta Kimyoviy krossvord geometriyasi, savol tozaligi, klient-server etalon mosligi
// hamda /api/ilova/kurs/arena-krossvord server verifikatsiyasi va bulut sinxronizatsiyasi testlari.
import { register } from 'node:module'
import { describe, test, beforeEach } from 'node:test'
import assert from 'node:assert/strict'

process.env.NEXTAUTH_SECRET = process.env.NEXTAUTH_SECRET || 'jda-test-secret-0123456789abcdef'
register('./helpers/ilova-loader-hooks.mjs', import.meta.url)

const { mockState, resetMocks } = await import('./helpers/mocks/state.mjs')
const cwRoute = await import('@/app/api/ilova/kurs/arena-krossvord/route')
const lpRoute = await import('@/app/api/ilova/kurs/arena-lp/route')
const cwLib = await import('@/lib/ilova-krossvord')
const { tezlikJurnaliniTozala } = await import('@/lib/tezlik-cheklov')
const { SINF_KROSSVORDLAR } = await import('@/app/ilova/kurs/arenaKrossvordlar')
const { default: arenaHtml } = await import('@/app/ilova/kurs/arenaOyinlar')

function reqJson(url, body = null, method = 'POST') {
  return new Request(url, {
    method,
    headers: body !== null ? { 'content-type': 'application/json' } : {},
    ...(body !== null ? { body: JSON.stringify(body) } : {}),
  })
}

function createCwPrisma() {
  const users = new Map([
    ['u1', { id: 'u1', username: 'ali', fullName: 'Ali', role: 'bakalavr', isBanned: false }],
  ])
  const profils = new Map()
  const jurnals = []

  const tx = {
    user: { findUnique: async ({ where }) => users.get(where.id) || null },
    ilovaArenaProfil: {
      findUnique: async ({ where }) => profils.get(where.userId) || null,
      upsert: async ({ where, create }) => {
        const cur = profils.get(where.userId)
        if (cur) return cur
        const row = { id: 'p_' + where.userId, createdAt: new Date(), updatedAt: new Date(), ...create }
        profils.set(where.userId, row)
        return row
      },
      update: async ({ where, data }) => {
        const cur = profils.get(where.userId)
        const next = { ...cur, updatedAt: new Date() }
        for (const [k, v] of Object.entries(data)) {
          if (v && typeof v === 'object' && typeof v.increment === 'number') {
            next[k] = (next[k] || 0) + v.increment
          } else {
            next[k] = v
          }
        }
        profils.set(where.userId, next)
        return next
      },
    },
    ilovaArenaLpJurnal: {
      findUnique: async ({ where }) => jurnals.find((j) => j.noyobKalit === where.noyobKalit) || null,
      findMany: async ({ where }) =>
        jurnals.filter((j) => j.userId === where.userId && (!where.oyin || j.oyin === where.oyin)),
      count: async ({ where }) =>
        jurnals.filter((j) => {
          if (where?.userId && j.userId !== where.userId) return false
          if (where?.oyin && typeof where.oyin === 'string' && j.oyin !== where.oyin) return false
          if (where?.yaratilganAt?.gte && j.yaratilganAt < where.yaratilganAt.gte) return false
          return true
        }).length,
      create: async ({ data }) => {
        if (data.noyobKalit && jurnals.some((j) => j.noyobKalit === data.noyobKalit)) {
          const err = new Error('Unique')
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

describe('Krossvord bazasi (34 ta krossvord) va klient-server etalon mosligi', () => {
  test('Barcha 34 ta krossvordda klient va server etalon so‘zlari 100% mos, 0 ta kesishma xato', () => {
    const script = arenaHtml.slice(arenaHtml.indexOf('<script>') + 8, arenaHtml.lastIndexOf('</script>'))
    const words = new Function('return ' + script.match(/const words=(\{[\s\S]*?\})\n/)[1])()
    const sets = new Function('return ' + script.match(/const sets=(\[[\s\S]*?\])\n/)[1])()
    const bigRows = new Function('return ' + script.match(/const bigRows=(\[[\s\S]*?\])\n/)[1])()

    const clientBooks = [
      bigRows,
      ...sets.map(([v, ...h]) => {
        const x = Math.max(...h.map((a) => a[2]))
        return [[x, 0, 1, v, words[v]], ...h.map(([y, w, j]) => [x - j, y, 0, w, words[w]])]
      }),
      ...SINF_KROSSVORDLAR.map((c) => c.rows),
    ]

    assert.equal(clientBooks.length, cwLib.KROSSVORD_SONI)
    assert.equal(cwLib.KROSSVORD_SONI, 34)

    for (let k = 0; k < clientBooks.length; k++) {
      const rows = clientBooks[k]
      const etalon = cwLib.krossvordEtalonOl(k)
      assert.ok(etalon)
      assert.deepEqual(
        rows.map((r) => r[3]),
        etalon.sozlar,
        `Krossvord #${k} da klient va server so‘zlari mos emas`,
      )

      // Geometrik kesishma va sof [A-Z] tekshiruvi
      const sol = new Map()
      for (const [x, y, dir, ans, clue] of rows) {
        assert.match(ans, /^[A-Z]+$/, `Krossvord #${k}: yaroqsiz harf ${ans}`)
        assert.ok(typeof clue === 'string' && clue.trim().length >= 6)
        for (let j = 0; j < ans.length; j++) {
          const key = `${x + (dir ? 0 : j)},${y + (dir ? j : 0)}`
          if (sol.has(key)) assert.equal(sol.get(key), ans[j], `Kesishma xato #${k} @${key}`)
          sol.set(key, ans[j])
        }
      }
    }
  })

  test('Tuzatilgan 4 ta savolda (OKTAN, VINILXLORID, STIROL, KOKS) javob oshkor qilinmagan', () => {
    const tekshiriladigan = new Set(['OKTAN', 'VINILXLORID', 'STIROL', 'KOKS'])
    let topildi = 0
    for (const c of SINF_KROSSVORDLAR) {
      for (const [, , , ans, clue] of c.rows) {
        if (!tekshiriladigan.has(ans)) continue
        topildi++
        const normClue = clue.toLowerCase().replace(/[‘’'`]/g, '')
        assert.ok(!normClue.includes(ans.toLowerCase()), `${ans} savolida javob oshkor qilingan: ${clue}`)
      }
    }
    assert.ok(topildi >= 4)
  })

  test('arenaOyinlar.js da Krossvord 3 ta tekshirish joni (♥♥♥) va cwLose() oynasi bor', () => {
    assert.equal(arenaHtml.includes('function cwLose()'), true)
    assert.equal(arenaHtml.includes('id="cwLives"'), true)
    assert.equal(arenaHtml.includes('3 ta tekshirish joni tugadi'), true)
  })
})

describe('/api/ilova/kurs/arena-krossvord server verifikatsiyasi va bulut sinxronizatsiyasi', () => {
  let db

  beforeEach(() => {
    resetMocks()
    tezlikJurnaliniTozala()
    db = createCwPrisma()
    mockState.prisma = db.tx
    mockState.session = { user: { id: 'u1', role: 'bakalavr' } }
  })

  test('To‘g‘ridan-to‘g‘ri /api/ilova/kurs/arena-lp da krossvord LP olish yopilgan (400)', async () => {
    const res = await lpRoute.POST(
      reqJson('http://localhost/api/ilova/kurs/arena-lp', { oyin: 'krossvord', kalit: 0 }),
    )
    assert.equal(res.status, 400)
  })

  test('Xato javob va noqonuniy hints rad etiladi; to‘g‘ri javob +1 LP beradi va GET da sinxronlanadi', async () => {
    const et0 = cwLib.krossvordEtalonOl(0)
    // Xato javob -> 400
    const badRes = await cwRoute.POST(
      reqJson('http://localhost/api/ilova/kurs/arena-krossvord', {
        k: 0,
        javoblar: et0.sozlar.map(() => 'NOTOGRI'),
        hints: 0,
      }),
    )
    assert.equal(badRes.status, 400)

    // Yordam soni > 3 -> 400
    const badHint = await cwRoute.POST(
      reqJson('http://localhost/api/ilova/kurs/arena-krossvord', {
        k: 0,
        javoblar: et0.sozlar,
        hints: 4,
      }),
    )
    assert.equal(badHint.status, 400)

    // cwToken yo'q -> 400
    const noTokRes = await cwRoute.POST(
      reqJson('http://localhost/api/ilova/kurs/arena-krossvord', {
        k: 0,
        javoblar: et0.sozlar,
        hints: 0,
      }),
    )
    assert.equal(noTokRes.status, 400)

    // To'g'ri javob + valid cwToken -> 200 + 1 LP
    const validTok = cwLib.krossvordTokenYarat({ userId: 'u1', k: 0, boshlanganAt: Date.now() - 15_000 })
    const okRes = await cwRoute.POST(
      reqJson('http://localhost/api/ilova/kurs/arena-krossvord', {
        k: 0,
        javoblar: et0.sozlar,
        hints: 1,
        cwToken: validTok,
      }),
    )
    assert.equal(okRes.status, 200)
    const okData = await okRes.json()
    assert.equal(okData.qoshildi, 1)
    assert.equal(okData.arenaProfil.jamiLp, 1)

    // Qayta yuborish -> dublikat, 0 LP
    const dupTok = cwLib.krossvordTokenYarat({ userId: 'u1', k: 0, boshlanganAt: Date.now() - 15_000 })
    const dupRes = await cwRoute.POST(
      reqJson('http://localhost/api/ilova/kurs/arena-krossvord', {
        k: 0,
        javoblar: et0.sozlar,
        hints: 0,
        cwToken: dupTok,
      }),
    )
    assert.equal(dupRes.status, 200)
    const dupData = await dupRes.json()
    assert.equal(dupData.qoshildi, 0)
    assert.equal(dupData.dublikat, true)

    // GET yechilganlar ro'yxatini qaytaradi
    const getRes = await cwRoute.GET(reqJson('http://localhost/api/ilova/kurs/arena-krossvord', null, 'GET'))
    assert.equal(getRes.status, 200)
    const getData = await getRes.json()
    assert.deepEqual(getData.yechilganlar, [0])
    assert.equal(getData.arenaProfil.jamiLp, 1)
  })

  test('1 daqiqada 6 tadan ko‘p yangi krossvord topshirish 429 bilan cheklanadi', async () => {
    for (let k = 0; k < 6; k++) {
      const et = cwLib.krossvordEtalonOl(k)
      const tok = cwLib.krossvordTokenYarat({ userId: 'u1', k, boshlanganAt: Date.now() - 15_000 })
      const r = await cwRoute.POST(
        reqJson('http://localhost/api/ilova/kurs/arena-krossvord', { k, javoblar: et.sozlar, hints: 0, cwToken: tok }),
      )
      assert.equal(r.status, 200)
    }
    const et6 = cwLib.krossvordEtalonOl(6)
    const tok6 = cwLib.krossvordTokenYarat({ userId: 'u1', k: 6, boshlanganAt: Date.now() - 15_000 })
    const r7 = await cwRoute.POST(
      reqJson('http://localhost/api/ilova/kurs/arena-krossvord', { k: 6, javoblar: et6.sozlar, hints: 0, cwToken: tok6 }),
    )
    assert.equal(r7.status, 429)
  })

  test('Kunlik 8 ta yangi krossvord LP limitiga yetganda 429 qaytaradi', async () => {
    const oldin10Daq = new Date(Date.now() - 10 * 60_000)
    for (let k = 0; k < 8; k++) {
      db.jurnals.push({
        id: `day_${k}`,
        userId: 'u1',
        oyin: 'krossvord',
        noyobKalit: `u1:krossvord:${k}`,
        yaratilganAt: oldin10Daq,
      })
    }
    const et8 = cwLib.krossvordEtalonOl(8)
    const tok8 = cwLib.krossvordTokenYarat({ userId: 'u1', k: 8, boshlanganAt: Date.now() - 15_000 })
    const r9 = await cwRoute.POST(
      reqJson('http://localhost/api/ilova/kurs/arena-krossvord', { k: 8, javoblar: et8.sozlar, hints: 0, cwToken: tok8 }),
    )
    assert.equal(r9.status, 429)
  })
})
