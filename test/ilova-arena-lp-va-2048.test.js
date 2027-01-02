// test/ilova-arena-lp-va-2048.test.js
// Elementlar 2048 matematik/algoritmik tekshiruvlari, klient-server bit-for-bit mosligi,
// deterministik server replay anti-cheat va umumiy Arena LP (Liga Points) tizimi testlari.
import { register } from 'node:module'
import { describe, test, beforeEach } from 'node:test'
import assert from 'node:assert/strict'

register('./helpers/ilova-loader-hooks.mjs', import.meta.url)

const { mockState, resetMocks } = await import('./helpers/mocks/state.mjs')
const arena2048Route = await import('@/app/api/ilova/kurs/arena-2048/route')
const arenaLpRoute = await import('@/app/api/ilova/kurs/arena-lp/route')
const lib2048 = await import('@/lib/ilova-2048')
const libLp = await import('@/lib/ilova-arena-lp')
const { default: arenaHtml } = await import('@/app/ilova/kurs/arenaOyinlar')

function reqJson(url, body = null, method = 'POST') {
  return new Request(url, {
    method,
    headers: body !== null ? { 'content-type': 'application/json' } : {},
    ...(body !== null ? { body: JSON.stringify(body) } : {}),
  })
}

function createInMemoryArenaPrisma() {
  const users = new Map([
    ['u1', { id: 'u1', username: 'ali', fullName: 'Ali Valiyev', avatar: null, role: 'bakalavr', isBanned: false }],
    ['u2', { id: 'u2', username: 'vali', fullName: 'Vali Aliyev', avatar: null, role: 'bakalavr', isBanned: false }],
    ['adm', { id: 'adm', username: 'admin', fullName: 'Admin', avatar: null, role: 'admin', isBanned: false }],
    ['mod', { id: 'mod', username: 'moder', fullName: 'Moderator', avatar: null, role: 'moderator', isBanned: false }],
    ['ban', { id: 'ban', username: 'banned', fullName: 'Banned', avatar: null, role: 'bakalavr', isBanned: true }],
  ])
  const profils = new Map()
  const games2048 = new Map()
  const jurnals = []

  const tx = {
    user: {
      findUnique: async ({ where }) => users.get(where.id) || null,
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
      create: async ({ data }) => {
        const row = { id: 'p_' + data.userId, createdAt: new Date(), updatedAt: new Date(), ...data }
        profils.set(data.userId, row)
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
      findMany: async ({ where }) => {
        let arr = [...profils.values()].map((p) => ({ ...p, user: users.get(p.userId) }))
        if (where?.jamiLp?.gt !== undefined) arr = arr.filter((p) => p.jamiLp > where.jamiLp.gt)
        if (where?.user?.isBanned === false) arr = arr.filter((p) => p.user && !p.user.isBanned)
        if (where?.user?.role?.notIn) arr = arr.filter((p) => !where.user.role.notIn.includes(p.user.role))
        arr.sort((a, b) => b.jamiLp - a.jamiLp)
        return arr
      },
      count: async ({ where }) => {
        let arr = [...profils.values()].map((p) => ({ ...p, user: users.get(p.userId) }))
        if (where?.jamiLp?.gt !== undefined) arr = arr.filter((p) => p.jamiLp > where.jamiLp.gt)
        if (where?.user?.isBanned === false) arr = arr.filter((p) => p.user && !p.user.isBanned)
        if (where?.user?.role?.notIn) arr = arr.filter((p) => !where.user.role.notIn.includes(p.user.role))
        return arr.length
      },
    },
    ilovaArena2048: {
      findUnique: async ({ where }) => games2048.get(where.userId) || null,
      upsert: async ({ where, create, update }) => {
        const cur = games2048.get(where.userId)
        if (!cur) {
          const row = {
            id: 'g_' + where.userId,
            engYuqoriBall: 0,
            engYuqoriElement: 1,
            engYuqoriBosqich: 0,
            engKamYurishOg: null,
            jamiTasdiqlanganYurish: 0,
            shubahliUrinish: 0,
            ...create,
          }
          games2048.set(where.userId, row)
          return row
        }
        const next = { ...cur, ...update }
        games2048.set(where.userId, next)
        return next
      },
      update: async ({ where, data }) => {
        const cur = games2048.get(where.userId)
        const next = { ...cur }
        for (const [k, v] of Object.entries(data)) {
          if (v && typeof v === 'object' && typeof v.increment === 'number') {
            next[k] = (next[k] || 0) + v.increment
          } else {
            next[k] = v
          }
        }
        games2048.set(where.userId, next)
        return next
      },
      findMany: async ({ where }) => {
        let arr = [...games2048.values()].map((g) => ({ ...g, user: users.get(g.userId) }))
        if (where?.engYuqoriBall?.gt !== undefined) arr = arr.filter((g) => g.engYuqoriBall > where.engYuqoriBall.gt)
        if (where?.user?.isBanned === false) arr = arr.filter((g) => g.user && !g.user.isBanned)
        if (where?.user?.role?.notIn) arr = arr.filter((g) => !where.user.role.notIn.includes(g.user.role))
        arr.sort((a, b) => b.engYuqoriElement - a.engYuqoriElement || b.engYuqoriBall - a.engYuqoriBall)
        return arr
      },
    },
    ilovaArenaLpJurnal: {
      findUnique: async ({ where }) => jurnals.find((j) => j.noyobKalit === where.noyobKalit) || null,
      count: async ({ where }) => {
        return jurnals.filter((j) => {
          if (where?.userId && j.userId !== where.userId) return false
          if (where?.oyin?.not && j.oyin === where.oyin.not) return false
          if (where?.yaratilganAt?.gte && j.yaratilganAt < where.yaratilganAt.gte) return false
          return true
        }).length
      },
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
      findMany: async ({ where }) => jurnals.filter((j) => j.userId === where.userId).slice(-15).reverse(),
      groupBy: async ({ where }) => {
        const map = new Map()
        for (const j of jurnals) {
          if (j.userId !== where.userId) continue
          const cur = map.get(j.oyin) || { oyin: j.oyin, _sum: { miqdor: 0 }, _count: { _all: 0 } }
          cur._sum.miqdor += j.miqdor
          cur._count._all += 1
          map.set(j.oyin, cur)
        }
        return [...map.values()]
      },
    },
    $transaction: async (fn) => fn(tx),
  }

  return { tx, profils, games2048, jurnals }
}

describe('Elementlar 2048 matematika va anti-cheat dvigateli', () => {
  test('M2: bosqich oshganda quyi kataklar qat’iy monoton ko‘tariladi (kuchsiz kuchlidan o‘tmaydi)', () => {
    for (let k = 1; k <= 25; k++) {
      const prevFl = lib2048.floorOf2048(k - 1)
      const fl = lib2048.floorOf2048(k)
      const b = lib2048.base2048(k)
      let prevPromoted = -1
      for (let n = prevFl; n < fl; n++) {
        const p = lib2048.promoteTile2048(n, k)
        assert.ok(p >= fl, `k=${k}, n=${n}: promoted ${p} < floor ${fl}`)
        assert.ok(p < b, `k=${k}, n=${n}: promoted ${p} >= base ${b}`)
        assert.ok(p >= prevPromoted, `k=${k}: non-monotonic ${n}->${p} < ${prevPromoted}`)
        prevPromoted = p
      }
    }
  })

  test('M3: 20-bosqich (Og = 118) balli Fl (114) dan yuqori va Lv (116) tekin tushmaydi', () => {
    const flMax = lib2048.award2048(113, 18) // Nh + Nh -> Fl
    const ogMax = lib2048.award2048(117, 19) // Ts + Ts -> Og
    assert.equal(flMax, 19456)
    assert.equal(ogMax, 20480)
    assert.ok(ogMax > flMax, 'Og (118) birlashishi Fl (114) dan ko‘p ball berishi shart')

    // 20-bosqichda spawn hech qachon 116 (Lv) bermaydi
    const st20 = { level: 19, goal: 118, peak: 117 }
    for (let i = 0; i < 100; i++) {
      const v = lib2048.spawnValue2048(st20, i / 100, false)
      assert.ok(v <= 115, `Og bosqichida spawn ${v} <= 115 (Mc) bo‘lishi kerak`)
    }
  })

  test('M4: aralashtirish (x) olib tashlangan, yurish qolmasa gameOver bo‘ladi va undo+redo deterministik', () => {
    const s0 = lib2048.boshlangichHolat2048(424242)
    // 1. Surish -> undo -> xuddi shu surish = 100% bir xil doska
    const r1 = lib2048.amalQolla2048(s0, { t: 'm', d: 0 })
    assert.equal(r1.ok, true)
    assert.equal(r1.changed, true)
    const u1 = lib2048.amalQolla2048(r1.state, { t: 'u' })
    assert.equal(u1.ok, true)
    const r2 = lib2048.amalQolla2048(u1.state, { t: 'm', d: 0 })
    assert.deepEqual(r2.state.b, r1.state.b)
    assert.equal(r2.state.score, r1.state.score)

    // 2. Aralashtirish (x) butunlay rad etiladi
    const mx = lib2048.amalQolla2048(r1.state, { t: 'x' })
    assert.equal(mx.ok, false)

    // 3. Yurish va qo'shni jufti qolmagan 4x4 doskada darhol gameOver=true (katak o'chirilmaydi, undo yopiq)
    const deadlock = lib2048.boshlangichHolat2048(999)
    // 4x4 taxtada 8-qo'shnilikda ham bir xil son yonma-yon tushmaydigan shaxmat panjarasi (1..4)
    const pattern = Array.from({ length: 16 }, (_, idx) => {
      const r = Math.floor(idx / 4)
      const c = idx % 4
      return (r % 2) * 2 + (c % 2) + 1
    })
    deadlock.b = pattern.slice()
    deadlock.peak = Math.max(...deadlock.b)
    assert.equal(lib2048.canMove2048(deadlock.b), false)
    const checked = lib2048.holatniTekshir2048(deadlock)
    assert.equal(checked.gameOver, true)
    assert.equal(checked.b.includes(0), false)
    assert.equal(lib2048.amalQolla2048(checked, { t: 'm', d: 0 }).ok, false)
    assert.equal(lib2048.amalQolla2048(checked, { t: 'u' }).ok, false)

    // 4. Eski 6x6 (36 katak) saqlangan holat crash qilmasdan null qaytadi
    const legacy36 = { ...deadlock, v: 2, b: Array(36).fill(1), peak: 1 }
    assert.equal(lib2048.holatniTekshir2048(legacy36), null)

    // 5. Undo limiti: sessiya boshida undoLeft=3, 3 marta qaytarishdan keyin rad etiladi
    let st = lib2048.boshlangichHolat2048(12345)
    assert.equal(st.undoLeft, 3)
    for (let k = 0; k < 3; k++) {
      const mv = lib2048.amalQolla2048(st, { t: 'm', d: k % 4 })
      assert.equal(mv.ok, true)
      const un = lib2048.amalQolla2048(mv.state, { t: 'u' })
      assert.equal(un.ok, true)
      st = un.state
      assert.equal(st.undoLeft, 2 - k)
    }
    const mv4 = lib2048.amalQolla2048(st, { t: 'm', d: 0 })
    assert.equal(mv4.ok, true)
    const un4 = lib2048.amalQolla2048(mv4.state, { t: 'u' })
    assert.equal(un4.ok, false)

    // 6. Diagonal tap-merge ishlaydi, lekin tekin zanjir (+1 extra) berilmaydi
    const diag = lib2048.boshlangichHolat2048(321)
    diag.b.fill(0)
    diag.b[0] = 2 // He
    diag.b[5] = 2 // diagonal He
    diag.b[6] = 3 // agar zanjir bo'lganda Li + Li -> Be bo'lardi
    diag.peak = 3
    const dRes = lib2048.amalQolla2048(diag, { t: 'p', j: 0, i: 5 })
    assert.equal(dRes.ok, true)
    assert.equal(dRes.state.b[0], 0)
    assert.equal(dRes.state.b[5], 3) // faqat 1 marta birlashdi
    assert.equal(dRes.state.b[6], 3) // 6-katak tekin yutilmadi

    // UI da Aralashtirish va mixLake yo'q, lakeOver va canMoveLake bor
    assert.equal(arenaHtml.includes('mixLake('), false)
    assert.equal(arenaHtml.includes('Aralashtirish'), false)
    assert.equal(arenaHtml.includes('function lakeOver()'), true)
    assert.equal(arenaHtml.includes('function canMoveLake('), true)
    assert.equal(arenaHtml.includes('4 × 4'), true)
  })

  test('Bosqich ochilganda prev=null bo‘ladi (undo bilan qayta LP olish imkonsiz)', () => {
    const s = lib2048.boshlangichHolat2048(777)
    s.b.fill(0)
    s.b[0] = 5 // B
    s.b[1] = 5 // B -> C (goal = 6)
    s.peak = 5
    const r = lib2048.amalQolla2048(s, { t: 'p', j: 0, i: 1 })
    assert.equal(r.ok, true)
    assert.ok(r.cleared)
    assert.equal(r.cleared.bosqichRaqam, 1)
    assert.equal(r.cleared.achievedZ, 6)
    assert.equal(r.state.level, 1)
    assert.equal(r.state.prev, null)
    const u = lib2048.amalQolla2048(r.state, { t: 'u' })
    assert.equal(u.ok, false)
  })

  test('Qadrli LP formulasi: 1 LP oddiy bosqich, 5/3 LP Og, takroriy+stuck = 0 LP', () => {
    assert.equal(lib2048.bosqichLpHisobla({ clearedLevel: 0, stageStuck: 0, ilkMarta: true }), 1)
    assert.equal(lib2048.bosqichLpHisobla({ clearedLevel: 18, stageStuck: 1, ilkMarta: true }), 1)
    assert.equal(lib2048.bosqichLpHisobla({ clearedLevel: 19, stageStuck: 0, ilkMarta: true }), 5)
    assert.equal(lib2048.bosqichLpHisobla({ clearedLevel: 19, stageStuck: 1, ilkMarta: true }), 3)
    assert.equal(lib2048.bosqichLpHisobla({ clearedLevel: 0, stageStuck: 0, ilkMarta: false }), 1)
    assert.equal(lib2048.bosqichLpHisobla({ clearedLevel: 0, stageStuck: 1, ilkMarta: false }), 0)
  })

  test('Klient (arenaOyinlar.js) va Server (lib/ilova-2048.js) 100% bit-for-bit bir xil ishlaydi', () => {
    const s1 = arenaHtml.indexOf('const target=k=>')
    const s2 = arenaHtml.indexOf('const bigRows=')
    assert.ok(s1 > 0 && s2 > s1)
    const lakeChunk = arenaHtml.slice(s1, s2)
    // Klient funksiyalarini izolyatsiyada tekshirish uchun minimal shim
    const harness = new Function(`
      const signs = Array.from({length:118}, (_,i)=>'E'+(i+1));
      const titles = Array.from({length:118}, (_,i)=>'El'+(i+1));
      const z = n => (n-1)%118 + 1, sign = n => signs[z(n)-1], titleOf = n => titles[z(n)-1];
      const worlds = ['W0','W1','W2','W3'];
      const pref = {};
      const a = { dataset: {}, style: { setProperty(){} } };
      const arenaStorage = {};
      const window = { parent: { postMessage(){}, location: { origin: 'http://localhost' } } };
      const $ = () => ({ innerHTML: '' });
      const stone = () => '', icon = () => '', btn = () => '', modal = () => '', shore = () => '', start = () => '', loseBadgeX = '';
      const classicBack = () => {}, classicIntro = () => {}, classicHelp = () => {};
      let id = 0, l = 0, view = 'game', s = null, move = null, drawM = () => {}, merge = null, back = null, intro = null, help = null;
      ${lakeChunk}
      drawM = () => {};
      return {
        init(seed) { s = freshLake(seed); return snap(); },
        moveDir(d) { move(d); return snap(); },
        tapPair(j, i) { s.sel = j; tapLake(i); return snap(); },
        undo() { rewind(); return snap(); },
        getState() { return snap(); },
      };
    `)()

    const seed = 987654321
    let srv = lib2048.boshlangichHolat2048(seed)
    let cli = harness.init(seed)
    assert.deepEqual(cli.b, srv.b)

    for (let step = 0; step < 220; step++) {
      if (srv.gameOver) break
      let action
      if (step % 37 === 36 && srv.prev) {
        action = { t: 'u' }
        cli = harness.undo()
      } else if (step % 5 === 0) {
        // Juft topishga urinish
        let pair = null
        for (let j = 0; j < 16 && !pair; j++) {
          if (!srv.b[j]) continue
          const ms = lib2048.mates2048(srv.b, j)
          if (ms.length) pair = [j, ms[0]]
        }
        if (pair) {
          action = { t: 'p', j: pair[0], i: pair[1] }
          cli = harness.tapPair(pair[0], pair[1])
        } else {
          const d = step % 4
          action = { t: 'm', d }
          cli = harness.moveDir(d)
        }
      } else {
        const d = (step * 7 + 1) % 4
        action = { t: 'm', d }
        cli = harness.moveDir(d)
      }

      const res = lib2048.amalQolla2048(srv, action)
      assert.equal(res.ok, true, `step ${step} action ${JSON.stringify(action)} failed: ${res.xato}`)
      srv = res.state

      assert.deepEqual(cli.b, srv.b, `step ${step} doska farq qildi`)
      assert.equal(cli.score, srv.score, `step ${step} ball farq qildi`)
      assert.equal(cli.level, srv.level, `step ${step} bosqich farq qildi`)
      assert.equal(cli.goal, srv.goal, `step ${step} maqsad farq qildi`)
      assert.equal(cli.peak, srv.peak, `step ${step} peak farq qildi`)
      assert.equal(cli.turn, srv.turn, `step ${step} turn farq qildi`)
      assert.equal(cli.mix, srv.mix, `step ${step} mix farq qildi`)
      assert.equal(cli.mixUsed, srv.mixUsed, `step ${step} mixUsed farq qildi`)
      assert.equal(cli.stageTurns, srv.stageTurns, `step ${step} stageTurns farq qildi`)
      assert.equal(cli.stageStuck, srv.stageStuck, `step ${step} stageStuck farq qildi`)
      assert.equal(cli.undoLeft, srv.undoLeft, `step ${step} undoLeft farq qildi`)
      assert.equal(Boolean(cli.gameOver), Boolean(srv.gameOver), `step ${step} gameOver farq qildi`)
    }
  })
})

describe('Arena LP yadrosi va /api/ilova/kurs/arena-lp + arena-2048 API', () => {
  let db

  beforeEach(() => {
    resetMocks()
    db = createInMemoryArenaPrisma()
    mockState.prisma = db.tx
    mockState.session = { user: { id: 'u1', role: 'bakalavr' } }
  })

  test('Liga darajalari (7 bosqich) va o‘yin identifikator tekshiruvlari to‘g‘ri ishlaydi', () => {
    assert.equal(libLp.ARENA_LIGALAR.length, 7)
    assert.equal(libLp.ligaHisobla(0).kod, 'bronza')
    assert.equal(libLp.ligaHisobla(99).kod, 'bronza')
    assert.equal(libLp.ligaHisobla(100).kod, 'kumush')
    assert.equal(libLp.ligaHisobla(300).kod, 'oltin')
    assert.equal(libLp.ligaHisobla(750).kod, 'platina')
    assert.equal(libLp.ligaHisobla(1500).kod, 'olmos')
    assert.equal(libLp.ligaHisobla(3000).kod, 'zumrad')
    assert.equal(libLp.ligaHisobla(6000).kod, 'alximik')

    assert.equal(libLp.arenaOyinKalitiniTekshir('pazl', 0).ok, true)
    assert.equal(libLp.arenaOyinKalitiniTekshir('pazl', 50).ok, false)
    assert.equal(libLp.arenaOyinKalitiniTekshir('redox', 8).ok, true)
    assert.equal(libLp.arenaOyinKalitiniTekshir('redox', 9).ok, false)
    assert.equal(libLp.arenaOyinKalitiniTekshir('krossvord', 33).ok, true)
    assert.equal(libLp.arenaOyinKalitiniTekshir('krossvord', 34).ok, false)
    assert.equal(libLp.arenaOyinKalitiniTekshir('sirli-element', 6).ok, true)
    assert.equal(libLp.arenaOyinKalitiniTekshir('sirli-element', 118).ok, false)
  })

  test('arenaLpQosh: idempotentlik + kunlik 10 LP takroriy chegara + ilk ochilish cheklovsiz', async () => {
    const hozir = new Date('2026-12-17T10:00:00Z')
    // 1. Ilk marta noyob yutuq -> +1 LP, dublikat -> 0 LP
    const a1 = await libLp.arenaLpQosh(db.tx, {
      userId: 'u1', oyin: 'krossvord', sabab: 'oyin_yakun', miqdor: 1, noyobKalit: 'u1:krossvord:0', hozir,
    })
    assert.equal(a1.qoshildi, 1)
    assert.equal(a1.profil.jamiLp, 1)

    const a2 = await libLp.arenaLpQosh(db.tx, {
      userId: 'u1', oyin: 'krossvord', sabab: 'oyin_yakun', miqdor: 1, noyobKalit: 'u1:krossvord:0', hozir,
    })
    assert.equal(a2.qoshildi, 0)
    assert.equal(a2.dublikat, true)

    // 2. Takroriy LP kuniga 10 LP bilan cheklanadi
    for (let i = 0; i < 12; i++) {
      const r = await libLp.arenaLpQosh(db.tx, {
        userId: 'u1', oyin: '2048', sabab: 'bosqich_takror', miqdor: 1, takroriy: true, hozir,
      })
      if (i < 10) assert.equal(r.qoshildi, 1)
      else {
        assert.equal(r.qoshildi, 0)
        assert.equal(r.limitgaYetdi, true)
      }
    }
    const p = await db.tx.ilovaArenaProfil.findUnique({ where: { userId: 'u1' } })
    assert.equal(p.jamiLp, 11) // 1 noyob + 10 takroriy

    // 3. Ertangi kun Toshkent vaqti bilan kunlik chegara yangilanadi
    const ertaga = new Date('2026-12-18T10:00:00Z')
    const rNext = await libLp.arenaLpQosh(db.tx, {
      userId: 'u1', oyin: '2048', sabab: 'bosqich_takror', miqdor: 1, takroriy: true, hozir: ertaga,
    })
    assert.equal(rNext.qoshildi, 1)
    assert.equal(rNext.profil.jamiLp, 12)
  })

  test('POST /api/ilova/kurs/arena-lp: barcha 5 ta o‘yin to‘g‘ridan-to‘g‘ri POST ni rad etadi (400), GET adminni chiqarib tashlaydi', async () => {
    for (const oyin of ['2048', 'pazl', 'redox', 'krossvord', 'sirli-element']) {
      const r = await arenaLpRoute.POST(reqJson('http://localhost/api/ilova/kurs/arena-lp', { oyin, kalit: 1 }))
      assert.equal(r.status, 400, `${oyin} to‘g‘ridan-to‘g‘ri /arena-lp da yopiq bo‘lishi kerak`)
    }

    // u1 va admin ga arenaLpQosh orqali LP qo'shamiz — admin Top reytingga kirmaydi
    await libLp.arenaLpQosh(db.tx, {
      userId: 'u1', oyin: 'sirli-element', sabab: 'oyin_yakun', miqdor: 1, noyobKalit: 'u1:sirli-element:1',
    })
    await libLp.arenaLpQosh(db.tx, {
      userId: 'adm', oyin: 'sirli-element', sabab: 'oyin_yakun', miqdor: 1, noyobKalit: 'adm:sirli-element:6',
    })

    mockState.session = { user: { id: 'u1', role: 'bakalavr' } }
    const g = await arenaLpRoute.GET(reqJson('http://localhost/api/ilova/kurs/arena-lp', null, 'GET'))
    assert.equal(g.status, 200)
    const gd = await g.json()
    assert.equal(gd.arenaProfil.jamiLp, 1)
    assert.equal(gd.topLp.length, 1)
    assert.equal(gd.topLp[0].userId, 'u1')
    assert.equal(gd.meningOrnim, 1)
  })

  test('POST /api/ilova/kurs/arena-2048: boshlash + haqiqiy replay sinxron + soxta amal rad etilishi', async () => {
    const startRes = await arena2048Route.POST(
      reqJson('http://localhost/api/ilova/kurs/arena-2048', { action: 'boshlash' }),
    )
    assert.equal(startRes.status, 200)
    const startData = await startRes.json()
    assert.ok(startData.sessiyaId)
    assert.equal(startData.joriyHolat.b.length, 16)

    // Haqiqiy 2 ta yurish: H+H birlashadi (5, 6 -> He)
    const syncRes = await arena2048Route.POST(
      reqJson('http://localhost/api/ilova/kurs/arena-2048', {
        action: 'sinxron',
        sessiyaId: startData.sessiyaId,
        amallar: [{ t: 'p', j: 5, i: 6 }, { t: 'm', d: 0 }],
      }),
    )
    assert.equal(syncRes.status, 200)
    const syncData = await syncRes.json()
    assert.equal(syncData.ok, true)
    assert.ok(syncData.joriyHolat.score >= 2)
    assert.equal(syncData.rekord.engYuqoriBall, syncData.joriyHolat.score)

    // Soxta juftlik amali -> 400 + shubahliUrinish oshadi + server haqiqiy holatni qaytaradi
    const fakeRes = await arena2048Route.POST(
      reqJson('http://localhost/api/ilova/kurs/arena-2048', {
        action: 'sinxron',
        sessiyaId: startData.sessiyaId,
        amallar: [{ t: 'p', j: 0, i: 15 }],
      }),
    )
    assert.equal(fakeRes.status, 400)
    const fakeData = await fakeRes.json()
    assert.equal(fakeData.qaytaYuklashKerak, true)
    const dbRow = db.games2048.get('u1')
    assert.equal(dbRow.shubahliUrinish, 1)

    // Eskirgan sessiyaId -> 409
    const staleRes = await arena2048Route.POST(
      reqJson('http://localhost/api/ilova/kurs/arena-2048', {
        action: 'sinxron',
        sessiyaId: 'eskirgan-id',
        amallar: [{ t: 'm', d: 0 }],
      }),
    )
    assert.equal(staleRes.status, 409)
  })

  test('P2-1, P2-2, P2-4, P2-6 regressiya: moderator reytingga kirmaydi, DB rate-limit 429, boshlash spam 429', async () => {
    assert.equal(lib2048.MIN_YURISH_VAQT_MS, 45)

    // P2-6: 0-yurishli sessiyada ketma-ket boshlash -> 429
    const s1 = await arena2048Route.POST(reqJson('http://localhost/api/ilova/kurs/arena-2048', { action: 'boshlash' }))
    assert.equal(s1.status, 200)
    const s2 = await arena2048Route.POST(reqJson('http://localhost/api/ilova/kurs/arena-2048', { action: 'boshlash' }))
    assert.equal(s2.status, 429)

    // P2-1: moderator ko'p LP olsa ham Top-20 va meningOrnim ga kirmaydi
    await libLp.arenaLpQosh(db.tx, {
      userId: 'mod', oyin: 'sirli-element', sabab: 'oyin_yakun', miqdor: 5, noyobKalit: 'mod:sirli-element:1',
    })
    await libLp.arenaLpQosh(db.tx, {
      userId: 'u2', oyin: 'sirli-element', sabab: 'oyin_yakun', miqdor: 2, noyobKalit: 'u2:sirli-element:1',
    })
    mockState.session = { user: { id: 'u2', role: 'bakalavr' } }
    const g = await arenaLpRoute.GET(reqJson('http://localhost/api/ilova/kurs/arena-lp', null, 'GET'))
    const gd = await g.json()
    assert.ok(!gd.topLp.some((x) => x.userId === 'mod'), 'Moderator Top-20 LP reytingida bo‘lmasligi kerak')
    assert.equal(gd.meningOrnim, 1)
  })

  test('2048 va Arena mobil tezlik optimizatsiyalari: GPU blur off, in-place DOM, zero reflow, delayed persist', () => {
    assert.match(arenaHtml, /@media\(pointer:coarse\)\{[^}]*backdrop-filter:none/)
    assert.match(arenaHtml, /\.shore \.matrix\{contain:layout style paint\}/)
    assert.match(arenaHtml, /@keyframes bloomFast/)
    assert.match(arenaHtml, /\.lake\[data-shifted="1"\]:before\{filter:hue-rotate\(var\(--shift,0deg\)\)\}/)
    assert.match(arenaHtml, /data-l2048="1"/)
    assert.match(arenaHtml, /dxStep=c1\.x-c0\.x/)
    assert.match(arenaHtml, /translate3d\(/)
    assert.match(arenaHtml, /persistLakeNow/)
    assert.match(arenaHtml, /scheduleLakePersist/)
    assert.doesNotMatch(arenaHtml, /offsetWidth/)
    assert.doesNotMatch(arenaHtml, /for\(let \[i,j\] of travel\)\{[^}]*getBoundingClientRect\(\)/)
  })

  test('2048 haftalik/oylik ball: joriy davr sessiyasi yangilaydi, eski hafta sessiyasi carry-over qilmaydi', async () => {
    const startRes = await arena2048Route.POST(reqJson('http://localhost/api/ilova/kurs/arena-2048', { action: 'boshlash' }))
    assert.equal(startRes.status, 200)
    const startData = await startRes.json()
    const joriyHafta = libLp.haftaKodOl()
    const joriyMavsum = libLp.mavsumKodOl()
    assert.equal(db.games2048.get('u1').sessiyaHaftaKod, joriyHafta)
    assert.equal(db.games2048.get('u1').sessiyaMavsumKod, joriyMavsum)

    // 1) Joriy haftada boshlangan sessiyada sinxron -> haftaBall/mavsumBall yangilanadi
    const syncRes = await arena2048Route.POST(
      reqJson('http://localhost/api/ilova/kurs/arena-2048', {
        action: 'sinxron',
        sessiyaId: startData.sessiyaId,
        amallar: [{ t: 'p', j: 5, i: 6 }],
      }),
    )
    assert.equal(syncRes.status, 200)
    const syncData = await syncRes.json()
    assert.ok(syncData.joriyHolat.score >= 2)
    assert.equal(syncData.rekord.haftaBall, syncData.joriyHolat.score)
    assert.equal(syncData.rekord.mavsumBall, syncData.joriyHolat.score)

    // 2) Eski haftada boshlangan sessiyani simulyatsiya qilamiz -> haftaBall 0 dan o‘smaydi (cross-period carry-over himoyasi)
    const row = db.games2048.get('u1')
    db.games2048.set('u1', {
      ...row,
      sessiyaHaftaKod: '2020-W01',
      sessiyaMavsumKod: '2020-01',
      haftaKod: '',
      haftaBall: 0,
      mavsumKod: '',
      mavsumBall: 0,
      oxirgiYurishAt: new Date(Date.now() - 10_000),
    })
    const carryRes = await arena2048Route.POST(
      reqJson('http://localhost/api/ilova/kurs/arena-2048', {
        action: 'sinxron',
        sessiyaId: startData.sessiyaId,
        amallar: [{ t: 'm', d: 0 }],
      }),
    )
    assert.equal(carryRes.status, 200)
    const carryData = await carryRes.json()
    assert.equal(carryData.rekord.haftaBall, 0, 'Eski haftada boshlangan sessiya yangi hafta reytingiga kirmasligi kerak')
    assert.equal(carryData.rekord.mavsumBall, 0, 'Eski oyda boshlangan sessiya yangi oy reytingiga kirmasligi kerak')
    assert.ok(carryData.rekord.engYuqoriBall >= syncData.joriyHolat.score)
  })
})
