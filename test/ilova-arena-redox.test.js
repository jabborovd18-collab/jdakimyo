// test/ilova-arena-redox.test.js
// RedOX Arena (300+ DB bazali, 2-bosqichli server verifikatsiyasi, kompleks [] formulalar,
// javob sizdirmaslik va LP himoyasi) avtomatik testlari.
import { register } from 'node:module'
import { describe, test, beforeEach } from 'node:test'
import assert from 'node:assert/strict'

process.env.NEXTAUTH_SECRET = process.env.NEXTAUTH_SECRET || 'jda-test-secret-0123456789abcdef'
register('./helpers/ilova-loader-hooks.mjs', import.meta.url)

const { mockState, resetMocks } = await import('./helpers/mocks/state.mjs')
const redoxRoute = await import('@/app/api/ilova/kurs/arena-redox/route')
const lpRoute = await import('@/app/api/ilova/kurs/arena-lp/route')
const rxLib = await import('@/lib/ilova-redox')
const { default: arenaHtml } = await import('@/app/ilova/kurs/arenaOyinlar')

function reqJson(url, body = null, method = 'POST') {
  return new Request(url, {
    method,
    headers: body !== null ? { 'content-type': 'application/json' } : {},
    ...(body !== null ? { body: JSON.stringify(body) } : {}),
  })
}

function createRedoxPrisma() {
  const users = new Map([
    ['u1', { id: 'u1', username: 'ali', fullName: 'Ali', role: 'bakalavr', isBanned: false }],
  ])
  const equations = [
    {
      id: 'eq1',
      tartib: 1,
      daraja: 1,
      tenglama: '4Fe + 3O2 -> 2Fe2O3',
      left: ['Fe', 'O2'],
      right: ['Fe2O3'],
      answer: [4, 3, 2],
      oksidlovchi: 'O2',
      qaytaruvchi: 'Fe',
      turi: 'molekulalararo',
      faol: true,
    },
    {
      id: 'eq220',
      tartib: 220,
      daraja: 3,
      tenglama: '5K4[Fe(CN)6] + KMnO4 + 4H2SO4 -> 5K3[Fe(CN)6] + MnSO4 + 3K2SO4 + 4H2O',
      left: ['K4[Fe(CN)6]', 'KMnO4', 'H2SO4'],
      right: ['K3[Fe(CN)6]', 'MnSO4', 'K2SO4', 'H2O'],
      answer: [5, 1, 4, 5, 1, 3, 4],
      oksidlovchi: 'KMnO4',
      qaytaruvchi: 'K4[Fe(CN)6]',
      turi: 'molekulalararo',
      faol: true,
    },
  ]
  const profils = new Map()
  const jurnals = []

  const tx = {
    user: { findUnique: async ({ where }) => users.get(where.id) || null },
    ilovaArenaRedox: {
      findMany: async ({ where }) =>
        equations.filter((e) => (where?.faol === undefined || e.faol === where.faol) && (where?.daraja === undefined || e.daraja === where.daraja)),
      findUnique: async ({ where }) => equations.find((e) => e.id === where.id) || null,
    },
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

describe('lib/ilova-redox formula parseri, balans va xavfsizlik', () => {
  test('Kompleks [] va () qavslarni to‘g‘ri hisoblaydi', () => {
    assert.deepEqual(rxLib.formulaAtomlari('K4[Fe(CN)6]'), { K: 4, Fe: 1, C: 6, N: 6 })
    assert.deepEqual(rxLib.formulaAtomlari('Na2[Zn(OH)4]'), { Na: 2, Zn: 1, O: 4, H: 4 })
    assert.deepEqual(rxLib.formulaAtomlari('Fe2(SO4)3'), { Fe: 2, S: 3, O: 12 })
  })

  test('Balans va EKUB=1 tekshiruvi: xatoda element yoki bo‘luvchini fosh qilmaydi', () => {
    const ok = rxLib.redoxBalansTekshir(
      ['K4[Fe(CN)6]', 'KMnO4', 'H2SO4'],
      ['K3[Fe(CN)6]', 'MnSO4', 'K2SO4', 'H2O'],
      [5, 1, 4, 5, 1, 3, 4],
    )
    assert.equal(ok.ok, true)

    // 2x karrali koeffitsiyent -> EKUB=2 -> rad etiladi, bo'luvchini aytmaydi
    const mul2 = rxLib.redoxBalansTekshir(['Fe', 'O2'], ['Fe2O3'], [8, 6, 4])
    assert.equal(mul2.ok, false)
    assert.equal(mul2.xabar, 'Reaksiya tenglashmagan.')

    // Noto'g'ri balans -> qaysi element xatoligini aytmaydi
    const bad = rxLib.redoxBalansTekshir(['Fe', 'O2'], ['Fe2O3'], [2, 3, 2])
    assert.equal(bad.ok, false)
    assert.equal(bad.xabar, 'Reaksiya tenglashmagan.')
  })

  test('arenaOyinlar.js da Atomlar hisobi, rxList va ochiq answer yo‘q', () => {
    assert.equal(arenaHtml.includes('Atomlar hisobi'), false)
    assert.equal(arenaHtml.includes('rxList('), false)
    assert.equal(arenaHtml.includes('Reaksiyalar ro‘yxati'), false)
    assert.equal(arenaHtml.includes('const reactions=[{"id":"rx1"'), false)
    assert.equal(arenaHtml.includes('pref.reaction'), false)
    assert.equal(arenaHtml.includes("icon('reset'"), false)
    assert.equal(arenaHtml.includes('rxReqSeq'), true)
    assert.equal(arenaHtml.includes('nextcoef'), true)
    assert.equal(arenaHtml.includes('Qayta yechildi'), true)
    assert.equal(arenaHtml.includes("addEventListener('wheel'"), true)
    assert.equal(arenaHtml.includes('overscroll-behavior:none'), true)

    // Barcha icon('...') chaqiruvlari paths obyektida mavjud bo'lishi shart (0 ta <path d="undefined">)
    const pathKeys = new Set()
    const pm = arenaHtml.match(/const paths=\{([^}]+)\}/)
    if (pm) for (const m of pm[1].matchAll(/([a-zA-Z0-9_]+):/g)) pathKeys.add(m[1])
    for (const m of arenaHtml.matchAll(/paths\.([a-zA-Z0-9_]+)\s*=/g)) pathKeys.add(m[1])
    const missingIcons = [...arenaHtml.matchAll(/icon\(['"]([a-zA-Z0-9_]+)['"]/g)]
      .map((m) => m[1])
      .filter((k) => !pathKeys.has(k))
    assert.deepEqual(missingIcons, [])
  })
})

describe('/api/ilova/kurs/arena-redox 2-bosqichli verifikatsiya va LP himoyasi', () => {
  let db

  beforeEach(() => {
    resetMocks()
    rxLib.redoxKeshTozala()
    db = createRedoxPrisma()
    mockState.prisma = db.tx
    mockState.session = { user: { id: 'u1', role: 'bakalavr' } }
  })

  test('To‘g‘ridan-to‘g‘ri /api/ilova/kurs/arena-lp da redox LP olish yopilgan (400)', async () => {
    const res = await lpRoute.POST(
      reqJson('http://localhost/api/ilova/kurs/arena-lp', { oyin: 'redox', kalit: 0 }),
    )
    assert.equal(res.status, 400)
  })

  test('Oddiy (1-daraja): javobsiz tenglama keladi, 1-bosqich to‘g‘ri bo‘lsa darhol +1 LP beradi', async () => {
    const nextRes = await redoxRoute.POST(
      reqJson('http://localhost/api/ilova/kurs/arena-redox', { action: 'keyingi', daraja: 1 }),
    )
    assert.equal(nextRes.status, 200)
    const nextData = await nextRes.json()
    assert.equal(nextData.reaksiya.id, 'eq1')
    assert.equal(nextData.reaksiya.tahlilKerak, false)
    assert.equal(nextData.reaksiya.answer, undefined)
    assert.equal(nextData.reaksiya.oksidlovchi, undefined)

    const okRes = await redoxRoute.POST(
      reqJson('http://localhost/api/ilova/kurs/arena-redox', {
        action: 'tekshir',
        id: 'eq1',
        rxToken: nextData.reaksiya.rxToken,
        koeffitsiyentlar: [4, 3, 2],
        bosqich: 1,
      }),
    )
    const okData = await okRes.json()
    assert.equal(okData.togri, true)
    assert.equal(okData.yakunlandi, true)
    assert.equal(okData.qoshildi, 1)
    assert.equal(okData.arenaProfil.jamiLp, 1)

    // rxTokensiz tekshiruv rad etiladi (400)
    const noTokRes = await redoxRoute.POST(
      reqJson('http://localhost/api/ilova/kurs/arena-redox', {
        action: 'tekshir',
        id: 'eq1',
        koeffitsiyentlar: [4, 3, 2],
        bosqich: 1,
      }),
    )
    assert.equal(noTokRes.status, 400)
  })

  test('Murakkab (3-daraja): 1-bosqich -> 2-bosqich (tahlil), 1-bosqichni aylanib o‘tib bo‘lmaydi', async () => {
    const start220 = await redoxRoute.POST(
      reqJson('http://localhost/api/ilova/kurs/arena-redox', { action: 'keyingi', daraja: 3 }),
    )
    const tok220 = (await start220.json()).reaksiya.rxToken

    // 1-bosqich to'g'ri -> 2-bosqichga o'tadi, hali LP bermaydi va javobni fosh qilmaydi
    const st1 = await redoxRoute.POST(
      reqJson('http://localhost/api/ilova/kurs/arena-redox', {
        action: 'tekshir',
        id: 'eq220',
        rxToken: tok220,
        koeffitsiyentlar: [5, 1, 4, 5, 1, 3, 4],
        bosqich: 1,
      }),
    )
    const d1 = await st1.json()
    assert.equal(d1.togri, true)
    assert.equal(d1.yakunlandi, false)
    assert.equal(d1.keyingiBosqich, 2)
    assert.equal(d1.xulosa, undefined)

    // 1-bosqich xato koeffitsiyent bilan bosqich=2 yuborish (aylanib o'tish urinishi) -> rad!
    const bypass = await redoxRoute.POST(
      reqJson('http://localhost/api/ilova/kurs/arena-redox', {
        action: 'tekshir',
        id: 'eq220',
        rxToken: d1.rxToken,
        koeffitsiyentlar: [1, 1, 1, 1, 1, 1, 1],
        bosqich: 2,
        oksidlovchi: 'KMnO4',
        qaytaruvchi: 'K4[Fe(CN)6]',
        turi: 'molekulalararo',
      }),
    )
    const dBypass = await bypass.json()
    assert.equal(dBypass.togri, false)
    assert.equal(dBypass.bosqich, 1)

    // 2-bosqich xato tahlil -> rad, 0 LP
    const bad2 = await redoxRoute.POST(
      reqJson('http://localhost/api/ilova/kurs/arena-redox', {
        action: 'tekshir',
        id: 'eq220',
        rxToken: dBypass.rxToken,
        koeffitsiyentlar: [5, 1, 4, 5, 1, 3, 4],
        bosqich: 2,
        oksidlovchi: 'KMnO4',
        qaytaruvchi: 'K4[Fe(CN)6]',
        turi: 'disprop',
      }),
    )
    const dBad2 = await bad2.json()
    assert.equal(dBad2.togri, false)
    assert.equal(dBad2.bosqich, 2)
    assert.equal(dBad2.xabar, 'Tahlil noto‘g‘ri, qayta tekshiring.')

    // 2-bosqich to'g'ri -> +1 LP + xulosa + dublikatda 0 LP
    const ok2 = await redoxRoute.POST(
      reqJson('http://localhost/api/ilova/kurs/arena-redox', {
        action: 'tekshir',
        id: 'eq220',
        rxToken: dBad2.rxToken,
        koeffitsiyentlar: [5, 1, 4, 5, 1, 3, 4],
        bosqich: 2,
        oksidlovchi: 'KMnO4',
        qaytaruvchi: 'K4[Fe(CN)6]',
        turi: 'molekulalararo',
      }),
    )
    const dOk2 = await ok2.json()
    assert.equal(dOk2.togri, true)
    assert.equal(dOk2.yakunlandi, true)
    assert.equal(dOk2.qoshildi, 1)
    assert.equal(dOk2.yechilganSoni[3], 1)
    assert.equal(dOk2.xulosa.turiNomi, 'Molekulalararo')

    const dup = await redoxRoute.POST(
      reqJson('http://localhost/api/ilova/kurs/arena-redox', {
        action: 'tekshir',
        id: 'eq220',
        rxToken: dBad2.rxToken,
        koeffitsiyentlar: [5, 1, 4, 5, 1, 3, 4],
        bosqich: 2,
        oksidlovchi: 'KMnO4',
        qaytaruvchi: 'K4[Fe(CN)6]',
        turi: 'molekulalararo',
      }),
    )
    const dDup = await dup.json()
    assert.equal(dDup.qoshildi, 0)
    assert.equal(dDup.dublikat, true)
  })

  test('Daraja tenglamalari 5 daqiqalik keshdan olinadi (takroriy keyingi so‘rovida DB qayta o‘qilmaydi)', async () => {
    let findManySoni = 0
    const origFindMany = db.tx.ilovaArenaRedox.findMany
    db.tx.ilovaArenaRedox.findMany = async (...args) => {
      findManySoni++
      return origFindMany(...args)
    }
    const r1 = await redoxRoute.POST(
      reqJson('http://localhost/api/ilova/kurs/arena-redox', { action: 'keyingi', daraja: 1 }),
    )
    const r2 = await redoxRoute.POST(
      reqJson('http://localhost/api/ilova/kurs/arena-redox', { action: 'keyingi', daraja: 1 }),
    )
    assert.equal(r1.status, 200)
    assert.equal(r2.status, 200)
    assert.equal(findManySoni, 1)
  })

  test('3 ta jon (♥♥♥) qoidasi: 3 marta xato -> yutqazdi=true va 4-urinish to‘g‘ri bo‘lsa ham bloklanadi', async () => {
    const startRes = await redoxRoute.POST(
      reqJson('http://localhost/api/ilova/kurs/arena-redox', { action: 'keyingi', daraja: 1 }),
    )
    const sd = await startRes.json()
    assert.ok(sd.reaksiya.rxToken)
    assert.equal(sd.reaksiya.qolganJon, 3)

    let tok = sd.reaksiya.rxToken
    for (let u = 1; u <= 3; u++) {
      const r = await redoxRoute.POST(
        reqJson('http://localhost/api/ilova/kurs/arena-redox', {
          action: 'tekshir',
          id: 'eq1',
          rxToken: tok,
          koeffitsiyentlar: [1, 1, 1],
          bosqich: 1,
        }),
      )
      const d = await r.json()
      assert.equal(d.ok, true)
      assert.equal(d.togri, false)
      assert.equal(d.qolganJon, 3 - u)
      assert.equal(d.yutqazdi, u === 3)
      tok = d.rxToken
    }

    // 3 ta jon tugagach to'g'ri javob yuborilsa ham qabul qilinmaydi (0 LP)
    const afterLose = await redoxRoute.POST(
      reqJson('http://localhost/api/ilova/kurs/arena-redox', {
        action: 'tekshir',
        id: 'eq1',
        rxToken: tok,
        koeffitsiyentlar: [4, 3, 2],
        bosqich: 1,
      }),
    )
    const al = await afterLose.json()
    assert.equal(al.togri, false)
    assert.equal(al.yutqazdi, true)
    assert.equal(al.qolganJon, 0)
    assert.equal(db.jurnals.length, 0)

    // UI da rxLose va heartsHtml mavjud
    assert.equal(arenaHtml.includes('function rxLose('), true)
    assert.equal(arenaHtml.includes('heartsHtml('), true)
  })
})
