// test/ilova-arena-sirli.test.js
// Sirli element (60 ta element, 3 pog'onali server ishoralari, javob sizdirmaslik,
// HMAC token, +1 LP, 12/daqiqa cheklov va bulut sinxronizatsiyasi) avtomatik testlari.
import { register } from 'node:module'
import { describe, test, beforeEach } from 'node:test'
import assert from 'node:assert/strict'

process.env.NEXTAUTH_SECRET = process.env.NEXTAUTH_SECRET || 'jda-test-secret-0123456789abcdef'
register('./helpers/ilova-loader-hooks.mjs', import.meta.url)

const { mockState, resetMocks } = await import('./helpers/mocks/state.mjs')
const sirliRoute = await import('@/app/api/ilova/kurs/arena-sirli/route')
const lpRoute = await import('@/app/api/ilova/kurs/arena-lp/route')
const sirliLib = await import('@/lib/ilova-sirli-element')
const { tezlikJurnaliniTozala } = await import('@/lib/tezlik-cheklov')
const { default: arenaHtml } = await import('@/app/ilova/kurs/arenaOyinlar')

function reqJson(url, body = null, method = 'POST') {
  return new Request(url, {
    method,
    headers: body !== null ? { 'content-type': 'application/json' } : {},
    ...(body !== null ? { body: JSON.stringify(body) } : {}),
  })
}

function createSirliPrisma() {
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

describe('lib/ilova-sirli-element 60 ta element kimyoviy yaxlitligi va xavfsizligi', () => {
  test('60 ta noyob element: elektron qobiq yig‘indisi Z ga teng, ishoralarda javob va kirill yo‘q', () => {
    assert.equal(sirliLib.SIRLI_ELEMENTLAR.length, 60)
    const seen = new Set()
    for (const el of sirliLib.SIRLI_ELEMENTLAR) {
      assert.equal(seen.has(el.z), false, `Takroriy Z=${el.z}`)
      seen.add(el.z)
      const qobiqSum = el.qobiq.reduce((a, b) => a + b, 0)
      assert.equal(qobiqSum, el.z, `Z=${el.z} (${el.belgi}) elektron qobiq yig‘indisi noto‘g‘ri`)
      for (const txt of [el.ishora1, el.ishora2, el.ishora3]) {
        assert.equal(txt.toLowerCase().includes(el.nom.toLowerCase()), false, `Z=${el.z} ishorada nom oshkor`)
        assert.equal(new RegExp(`\\b${el.belgi}\\b`).test(txt), false, `Z=${el.z} ishorada belgi oshkor`)
        assert.equal(/[А-Яа-яЁёЎўҚқҒғҲҳ]/.test(txt), false, `Z=${el.z} da kirill bor`)
        assert.equal(/o'|g'|O'|G'/.test(txt), false, `Z=${el.z} da noto‘g‘ri tutuq belgisi`)
      }
    }
  })

  test('arenaOyinlar.js da eski 32 talik ochiq cluesS yo‘q va server ko‘prigi ulangan', () => {
    assert.equal(arenaHtml.includes('cluesS'), false)
    assert.equal(arenaHtml.includes('jda-sirli-savol'), true)
    assert.equal(arenaHtml.includes('jda-sirli-ishora'), true)
    assert.equal(arenaHtml.includes('jda-sirli-tekshir'), true)
    assert.equal(arenaHtml.includes("oyin:'sirli-element'"), false)
    assert.equal(arenaHtml.includes('Marafon'), true)
    assert.equal(arenaHtml.includes('lives:isMar?3:0'), false)
    assert.equal(arenaHtml.includes('lives:3,pos:0'), true)
    assert.equal(arenaHtml.includes('3 ta jon tugadi'), true)
  })
})

describe('/api/ilova/kurs/arena-sirli 3 pog‘onali ishora, verifikatsiya va LP', () => {
  let db

  beforeEach(() => {
    resetMocks()
    tezlikJurnaliniTozala()
    db = createSirliPrisma()
    mockState.prisma = db.tx
    mockState.session = { user: { id: 'u1', role: 'bakalavr' } }
  })

  test('To‘g‘ridan-to‘g‘ri /api/ilova/kurs/arena-lp da sirli-element yopilgan (400)', async () => {
    const res = await lpRoute.POST(
      reqJson('http://localhost/api/ilova/kurs/arena-lp', { oyin: 'sirli-element', kalit: 1 }),
    )
    assert.equal(res.status, 400)
  })

  test('savol -> ishora (1->2->3) -> tekshir: javob klientga sizmaydi, to‘g‘ri javobda +1 LP va GET pasport sinxron', async () => {
    const sRes = await sirliRoute.POST(
      reqJson('http://localhost/api/ilova/kurs/arena-sirli', { action: 'savol', faqatZlar: [79] }),
    )
    assert.equal(sRes.status, 200)
    const sd = await sRes.json()
    assert.equal(sd.ishoraSoni, 1)
    assert.equal(sd.ball, 30)
    assert.equal(sd.ishoralar.length, 1)
    assert.equal(sd.variantlar.length, 4)
    assert.equal(sd.javob, undefined)
    assert.equal(sd.z, undefined)

    // 2-ishorani ochish -> ball 20 ga tushadi
    const h2Res = await sirliRoute.POST(
      reqJson('http://localhost/api/ilova/kurs/arena-sirli', { action: 'ishora', token: sd.token }),
    )
    const h2 = await h2Res.json()
    assert.equal(h2.ishoraSoni, 2)
    assert.equal(h2.ball, 20)
    assert.equal(h2.ishoralar.length, 2)

    // Xato variant -> togri=false, 0 ball, 0 LP
    const wrongOpt = sd.variantlar.find((v) => v.z !== 79).z
    const badRes = await sirliRoute.POST(
      reqJson('http://localhost/api/ilova/kurs/arena-sirli', { action: 'tekshir', token: h2.token, tanlovZ: wrongOpt }),
    )
    const bad = await badRes.json()
    assert.equal(bad.togri, false)
    assert.equal(bad.ball, 0)
    assert.equal(bad.qoshildi, 0)

    // To'g'ri variant (79 = Au) -> +20 ball + 1 LP
    const okRes = await sirliRoute.POST(
      reqJson('http://localhost/api/ilova/kurs/arena-sirli', { action: 'tekshir', token: h2.token, tanlovZ: 79 }),
    )
    const ok = await okRes.json()
    assert.equal(ok.togri, true)
    assert.equal(ok.ball, 20)
    assert.equal(ok.qoshildi, 1)
    assert.equal(ok.javob.belgi, 'Au')
    assert.equal(ok.arenaProfil.jamiLp, 1)

    // Dublikat -> 0 LP
    const dupRes = await sirliRoute.POST(
      reqJson('http://localhost/api/ilova/kurs/arena-sirli', { action: 'tekshir', token: h2.token, tanlovZ: 79 }),
    )
    const dup = await dupRes.json()
    assert.equal(dup.qoshildi, 0)
    assert.equal(dup.dublikat, true)

    // GET bulut sinxronizatsiyasi: ochilganlar=[79], pasportlar[79] to'liq
    const getRes = await sirliRoute.GET(reqJson('http://localhost/api/ilova/kurs/arena-sirli', null, 'GET'))
    const gd = await getRes.json()
    assert.equal(gd.jamiElement, 60)
    assert.deepEqual(gd.ochilganlar, [79])
    assert.equal(gd.pasportlar[79].belgi, 'Au')
  })

  test('1 daqiqada 12 tadan ko‘p yangi element ochish 429 bilan cheklanadi', async () => {
    const zlar = sirliLib.SIRLI_ELEMENTLAR.slice(0, 13).map((e) => e.z)
    for (let i = 0; i < 12; i++) {
      const z = zlar[i]
      const tok = sirliLib.sirliTokenYarat({ userId: 'u1', z, opts: [z, 79, 80, 82].slice(0, 4) })
      const opts = [z, ...sirliLib.SIRLI_ELEMENTLAR.filter((e) => e.z !== z).slice(0, 3).map((e) => e.z)]
      const validTok = sirliLib.sirliTokenYarat({ userId: 'u1', z, opts })
      assert.ok(tok)
      const r = await sirliRoute.POST(
        reqJson('http://localhost/api/ilova/kurs/arena-sirli', { action: 'tekshir', token: validTok, tanlovZ: z }),
      )
      assert.equal(r.status, 200)
    }
    const z13 = zlar[12]
    const opts13 = [z13, ...sirliLib.SIRLI_ELEMENTLAR.filter((e) => e.z !== z13).slice(0, 3).map((e) => e.z)]
    const tok13 = sirliLib.sirliTokenYarat({ userId: 'u1', z: z13, opts: opts13 })
    const r13 = await sirliRoute.POST(
      reqJson('http://localhost/api/ilova/kurs/arena-sirli', { action: 'tekshir', token: tok13, tanlovZ: z13 }),
    )
    assert.equal(r13.status, 429)
  })
})
