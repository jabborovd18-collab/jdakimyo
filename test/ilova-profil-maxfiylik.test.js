// test/ilova-profil-maxfiylik.test.js
// Profil xavfsizligi, maxfiylik (reyting/profil qulfi) va tashqi profil kartasi testlari.
import { register } from 'node:module'
import { describe, test, beforeEach } from 'node:test'
import assert from 'node:assert/strict'

register('./helpers/ilova-loader-hooks.mjs', import.meta.url)

const { mockState, resetMocks } = await import('./helpers/mocks/state.mjs')
const maxfiylik = await import('@/lib/maxfiylik')
const profilRoute = await import('@/app/api/ilova/kurs/profil/route')
const tashqiProfilRoute = await import('@/app/api/ilova/kurs/profil/[kod]/route')
const arenaLpRoute = await import('@/app/api/ilova/kurs/arena-lp/route')
const audioReytingRoute = await import('@/app/api/ilova/kurs/audio/reyting/route')
const { default: arenaHtml } = await import('@/app/ilova/kurs/arenaOyinlar')

function reqJson(url, body = null, method = 'GET') {
  return new Request(url, {
    method,
    headers: body !== null ? { 'content-type': 'application/json' } : {},
    ...(body !== null ? { body: JSON.stringify(body) } : {}),
  })
}

function createPrivacyPrisma() {
  const users = new Map([
    [
      'u_viewer',
      {
        id: 'u_viewer',
        userId: 'JDA-1001',
        username: 'viewer',
        fullName: 'Alisher Navoiy',
        email: 'viewer@secret.test',
        avatar: '/v.png',
        university: 'TDTU',
        bio: 'Kimyo',
        level: 4,
        currentStreak: 3,
        longestStreak: 7,
        role: 'bakalavr',
        isBanned: false,
        privacySettings: { profil: 'hamma', reyting: 'hamma', dostlar: 'dostlar' },
      },
    ],
    [
      'u_open',
      {
        id: 'u_open',
        userId: 'JDA-1002',
        username: 'open_user',
        fullName: 'Dilshod Karimov',
        email: 'dilshod@secret.test',
        telegram: '@dilshod_private',
        avatar: '/d.png',
        university: 'O‘zMU',
        bio: 'Olimpiada ishtirokchisi',
        level: 8,
        currentStreak: 12,
        longestStreak: 20,
        role: 'bakalavr',
        isBanned: false,
        privacySettings: { profil: 'hamma', reyting: 'hamma' },
      },
    ],
    [
      'u_locked_rank',
      {
        id: 'u_locked_rank',
        userId: 'JDA-1003',
        username: 'secret_rank',
        fullName: 'Sirli Talaba',
        email: 'sirli@secret.test',
        avatar: '/s.png',
        university: 'TATU',
        bio: 'Maxfiy bio',
        level: 9,
        currentStreak: 5,
        longestStreak: 10,
        role: 'bakalavr',
        isBanned: false,
        privacySettings: { profil: 'hamma', reyting: 'hech-kim' },
      },
    ],
    [
      'u_locked_prof',
      {
        id: 'u_locked_prof',
        userId: 'JDA-1004',
        username: 'locked_prof',
        fullName: 'Nodira Saidova',
        email: 'nodira@secret.test',
        avatar: '/n.png',
        university: 'TIQXMMI',
        bio: 'Yopiq profil',
        level: 6,
        currentStreak: 4,
        longestStreak: 9,
        role: 'bakalavr',
        isBanned: false,
        privacySettings: { profil: 'hech-kim', reyting: 'hamma' },
      },
    ],
    [
      'u_admin',
      {
        id: 'u_admin',
        userId: 'JDA-9999',
        username: 'superadmin',
        fullName: 'Admin',
        role: 'admin',
        isBanned: false,
        privacySettings: { profil: 'hamma', reyting: 'hamma' },
      },
    ],
  ])

  const blocks = new Set()
  const logs = []

  const arenaProfils = new Map([
    [
      'u_open',
      {
        userId: 'u_open',
        jamiLp: 42,
        mavsumLp: 42,
        kunlikLp: 5,
        kunlikSana: '2026-12-17',
        rekord2048: { engYuqoriBall: 2048, engYuqoriElement: 11 },
        oyinlarBoyicha: { redox: { soni: 12 }, krossvord: { soni: 5 }, pazl: { soni: 8 }, 'sirli-element': { soni: 15 } },
        user: users.get('u_open'),
      },
    ],
    [
      'u_locked_rank',
      {
        userId: 'u_locked_rank',
        jamiLp: 99,
        mavsumLp: 99,
        kunlikLp: 10,
        kunlikSana: '2026-12-17',
        rekord2048: { engYuqoriBall: 4096, engYuqoriElement: 12 },
        oyinlarBoyicha: {},
        user: users.get('u_locked_rank'),
      },
    ],
  ])

  const prisma = {
    user: {
      findUnique: async ({ where }) => {
        if (where.id) return users.get(where.id) || null
        if (where.userId) return [...users.values()].find((u) => u.userId === where.userId) || null
        if (where.username) return [...users.values()].find((u) => u.username === where.username) || null
        return null
      },
      findFirst: async ({ where }) => {
        const or = where?.OR || []
        for (const u of users.values()) {
          if (or.some((c) => (c.userId && u.userId === c.userId) || (c.username && u.username === c.username))) {
            return u
          }
        }
        return null
      },
      findMany: async ({ where }) => {
        const ids = where?.id?.in || null
        return [...users.values()].filter((u) => (!ids || ids.includes(u.id)) && !u.isBanned)
      },
      update: async ({ where, data }) => {
        const cur = users.get(where.id)
        if (!cur) throw new Error('Not found')
        const next = { ...cur, ...data }
        users.set(where.id, next)
        return next
      },
    },
    userBlock: {
      findUnique: async ({ where }) => {
        const k = where?.blockerId_blockedId
        if (k && blocks.has(`${k.blockerId}:${k.blockedId}`)) return { id: 'blk_1' }
        return null
      },
      findFirst: async ({ where }) => {
        const pairs = where?.OR || []
        for (const p of pairs) {
          if (blocks.has(`${p.blockerId}:${p.blockedId}`)) return { id: 'blk_1' }
        }
        return null
      },
    },
    friendship: {
      findFirst: async () => null,
    },
    ilovaArenaLpJurnal: {
      findMany: async () => [],
      groupBy: async () => [],
    },
    ilovaArena2048: {
      findUnique: async ({ where }) =>
        where?.userId === 'u_open'
          ? { engYuqoriBall: 2048, engYuqoriElement: 11, jamiOyinlar: 4 }
          : null,
    },
    profileActivityLog: {
      create: async ({ data }) => {
        logs.push(data)
        return { id: 'log_' + logs.length, ...data }
      },
    },
    ilovaArenaProfil: {
      findUnique: async ({ where }) => arenaProfils.get(where.userId) || null,
      findMany: async () => [...arenaProfils.values()].sort((a, b) => b.jamiLp - a.jamiLp),
      count: async () => 0,
    },
    kursMavzuUrinish: {
      count: async ({ where }) => (where?.userId === 'u_open' ? 14 : 0),
    },
    kursAudioTinglash: {
      count: async ({ where }) => (where?.userId === 'u_open' ? 6 : 0),
      aggregate: async () => ({ _sum: { olinganXp: 0, tinglanganSoniya: 0 }, _count: { _all: 0 } }),
      groupBy: async () => [
        { userId: 'u_locked_rank', _sum: { olinganXp: 300, tinglanganSoniya: 1200 }, _count: { id: 10, _all: 10 } },
        { userId: 'u_open', _sum: { olinganXp: 150, tinglanganSoniya: 600 }, _count: { id: 5, _all: 5 } },
      ],
    },
    $queryRaw: async () => [{ soni: 1 }],
  }

  return { prisma, users, blocks, logs }
}

describe('lib/maxfiylik reytingQatoriniTozala qoidalari', () => {
  test('standart holat ochiq, reyting qulflansa Maxfiy o‘quvchi va profilId=null qaytadi', () => {
    const ochiq = maxfiylik.reytingQatoriniTozala({
      userId: 'JDA-1',
      fullName: 'Aziza Karimova',
      username: 'aziza',
      avatar: '/a.png',
      privacySettings: null,
    })
    assert.equal(ochiq.ism, 'Aziza Karimova')
    assert.equal(ochiq.avatar, '/a.png')
    assert.equal(ochiq.profilId, 'JDA-1')
    assert.equal(ochiq.maxfiy, false)
    assert.equal(ochiq.profilOchiq, true)

    const yopiqReyting = maxfiylik.reytingQatoriniTozala({
      userId: 'JDA-2',
      fullName: 'Aziza Karimova',
      username: 'aziza',
      avatar: '/a.png',
      privacySettings: { reyting: 'hech-kim', profil: 'hamma' },
    })
    assert.equal(yopiqReyting.ism, 'Maxfiy o‘quvchi')
    assert.equal(yopiqReyting.avatar, null)
    assert.equal(yopiqReyting.profilId, null)
    assert.equal(yopiqReyting.maxfiy, true)
    assert.equal(yopiqReyting.profilOchiq, false)

    const yopiqProfil = maxfiylik.reytingQatoriniTozala({
      userId: 'JDA-3',
      fullName: 'Sardor',
      username: 'sardor',
      avatar: '/s.png',
      privacySettings: { reyting: 'hamma', profil: 'hech-kim' },
    })
    assert.equal(yopiqProfil.ism, 'Sardor')
    assert.equal(yopiqProfil.profilId, null)
    assert.equal(yopiqProfil.maxfiy, false)
    assert.equal(yopiqProfil.profilOchiq, false)

    const yopiqDostlar = maxfiylik.reytingQatoriniTozala({
      id: 'cuid_secret_99',
      userId: 'JDA-4',
      fullName: 'Faqat Dostlar',
      avatar: '/f.png',
      privacySettings: { reyting: 'dostlar', profil: 'hamma' },
    })
    assert.equal(yopiqDostlar.ism, 'Maxfiy o‘quvchi')
    assert.equal(yopiqDostlar.profilId, null)
    assert.equal(yopiqDostlar.maxfiy, true)

    const cuidSizmaydi = maxfiylik.reytingQatoriniTozala({
      id: 'cuid_ichki_123',
      userId: null,
      fullName: 'Eski Akkaunt',
      privacySettings: { reyting: 'hamma', profil: 'hamma' },
    })
    assert.equal(cuidSizmaydi.profilId, null)

    const ozim = maxfiylik.reytingQatoriniTozala(
      {
        userId: 'JDA-2',
        fullName: 'Aziza Karimova',
        avatar: '/a.png',
        privacySettings: { reyting: 'hech-kim', profil: 'hech-kim' },
      },
      { menmi: true },
    )
    assert.equal(ozim.ism, 'Aziza Karimova')
    assert.equal(ozim.profilId, 'JDA-2')
    assert.equal(ozim.maxfiy, false)
  })
})

describe('/api/ilova/kurs/profil PUT va /api/ilova/kurs/profil/[kod] GET', () => {
  let db

  beforeEach(() => {
    resetMocks()
    db = createPrivacyPrisma()
    mockState.prisma = db.prisma
    mockState.session = { user: { id: 'u_viewer', role: 'bakalavr' } }
  })

  test('PUT /api/ilova/kurs/profil boshqa maxfiylik kalitlarini buzmay reyting va profilni saqlaydi, xato qiymatda 400 qaytaradi', async () => {
    const bad1 = await profilRoute.PUT(
      reqJson('http://localhost/api/ilova/kurs/profil', { reyting: 'notogri' }, 'PUT'),
    )
    assert.equal(bad1.status, 400)
    const bad2 = await profilRoute.PUT(
      reqJson('http://localhost/api/ilova/kurs/profil', {}, 'PUT'),
    )
    assert.equal(bad2.status, 400)

    const res = await profilRoute.PUT(
      reqJson('http://localhost/api/ilova/kurs/profil', { reyting: 'hech-kim', profil: 'hech-kim' }, 'PUT'),
    )
    assert.equal(res.status, 200)
    const body = await res.json()
    assert.equal(body.success, true)
    assert.equal(body.maxfiylik.reyting, 'hech-kim')
    assert.equal(body.maxfiylik.profil, 'hech-kim')
    assert.equal(body.maxfiylik.dostlar, 'dostlar')
  })

  test('GET /api/ilova/kurs/profil/[kod] autentifikatsiyasiz 401, ochiq profilda PIIsiz vitrina qaytaradi', async () => {
    mockState.session = null
    const unauth = await tashqiProfilRoute.GET(
      reqJson('http://localhost/api/ilova/kurs/profil/JDA-1002'),
      { params: Promise.resolve({ kod: 'JDA-1002' }) },
    )
    assert.equal(unauth.status, 401)

    mockState.session = { user: { id: 'u_viewer', role: 'bakalavr' } }
    const res = await tashqiProfilRoute.GET(
      reqJson('http://localhost/api/ilova/kurs/profil/JDA-1002'),
      { params: Promise.resolve({ kod: 'JDA-1002' }) },
    )
    assert.equal(res.status, 200)
    const body = await res.json()
    assert.equal(body.ok, true)
    assert.equal(body.maxfiy, false)
    assert.equal(body.profil.ism, 'Dilshod Karimov')
    assert.equal(body.profil.arena.jamiLp, 42)
    assert.equal(body.profil.stat.yechilganTestlar, 14)
    assert.equal(body.profil.stat.audioBoblar, 6)
    const raw = JSON.stringify(body)
    assert.equal(raw.includes('dilshod@secret.test'), false)
    assert.equal(raw.includes('@dilshod_private'), false)
  })

  test('GET /api/ilova/kurs/profil/[kod] qulflangan profilda PII sizdirmaydi, admin va blokda 404 qaytaradi', async () => {
    for (const kod of ['JDA-1003', 'JDA-1004']) {
      const res = await tashqiProfilRoute.GET(
        reqJson(`http://localhost/api/ilova/kurs/profil/${kod}`),
        { params: Promise.resolve({ kod }) },
      )
      assert.equal(res.status, 200)
      const body = await res.json()
      assert.equal(body.maxfiy, true)
      assert.equal(body.profil.ism, 'Maxfiy o‘quvchi')
      assert.equal(body.profil.avatar, null)
      assert.equal(body.profil.username, undefined)
      assert.equal(body.profil.arena, undefined)
    }

    const adminRes = await tashqiProfilRoute.GET(
      reqJson('http://localhost/api/ilova/kurs/profil/JDA-9999'),
      { params: Promise.resolve({ kod: 'JDA-9999' }) },
    )
    assert.equal(adminRes.status, 404)

    db.blocks.add('u_open:u_viewer')
    const blockedRes = await tashqiProfilRoute.GET(
      reqJson('http://localhost/api/ilova/kurs/profil/JDA-1002'),
      { params: Promise.resolve({ kod: 'JDA-1002' }) },
    )
    assert.equal(blockedRes.status, 404)

    // Ikki tomonlama blok: viewer targetni bloklagan bo'lsa ham 404
    db.blocks.clear()
    db.blocks.add('u_viewer:u_open')
    const reverseBlocked = await tashqiProfilRoute.GET(
      reqJson('http://localhost/api/ilova/kurs/profil/JDA-1002'),
      { params: Promise.resolve({ kod: 'JDA-1002' }) },
    )
    assert.equal(reverseBlocked.status, 404)
    db.blocks.clear()

    // Ichki cuid orqali qidiruv rad etiladi (404)
    const byCuid = await tashqiProfilRoute.GET(
      reqJson('http://localhost/api/ilova/kurs/profil/u_open'),
      { params: Promise.resolve({ kod: 'u_open' }) },
    )
    assert.equal(byCuid.status, 404)

    // Daqiqalik tezlik cheklovi (30+) -> 429
    db.prisma.$queryRaw = async () => [{ soni: 31 }]
    const limited = await tashqiProfilRoute.GET(
      reqJson('http://localhost/api/ilova/kurs/profil/JDA-1002'),
      { params: Promise.resolve({ kod: 'JDA-1002' }) },
    )
    assert.equal(limited.status, 429)
  })
})

describe('Arena LP va Audio reytinglarda maxfiy foydalanuvchilar himoyasi', () => {
  beforeEach(() => {
    resetMocks()
    const db = createPrivacyPrisma()
    mockState.prisma = db.prisma
    mockState.session = { user: { id: 'u_viewer', role: 'bakalavr' } }
  })

  test('arena-lp va audio/reyting qulflangan o‘quvchini Maxfiy o‘quvchi qilib, non-owner userId/username ni olib tashlaydi', async () => {
    const resLp = await arenaLpRoute.GET(reqJson('http://localhost/api/ilova/kurs/arena-lp'))
    assert.equal(resLp.status, 200)
    const lp = await resLp.json()
    assert.equal(lp.topLp.length, 2)
    assert.equal(lp.topLp[0].ism, 'Maxfiy o‘quvchi')
    assert.equal(lp.topLp[0].profilId, null)
    assert.equal(lp.topLp[0].maxfiy, true)
    assert.equal(lp.topLp[0].userId, undefined)
    assert.equal(lp.topLp[1].ism, 'Dilshod Karimov')
    assert.equal(lp.topLp[1].profilId, 'JDA-1002')
    assert.equal(JSON.stringify(lp.topLp).includes('Sirli Talaba'), false)
    assert.equal(JSON.stringify(lp.topLp).includes('secret_rank'), false)

    const resAudio = await audioReytingRoute.GET(reqJson('http://localhost/api/ilova/kurs/audio/reyting'))
    assert.equal(resAudio.status, 200)
    const audio = await resAudio.json()
    assert.equal(audio.top10[0].ism, 'Maxfiy o‘quvchi')
    assert.equal(audio.top10[0].avatar, null)
    assert.equal(audio.top10[0].profilId, null)
    assert.equal(audio.top10[0].userId, undefined)
    assert.equal(audio.top10[1].ism, 'Dilshod Karimov')
    assert.equal(audio.top10[1].profilId, 'JDA-1002')
    assert.equal(JSON.stringify(audio.top10).includes('Sirli Talaba'), false)

    assert.equal(arenaHtml.includes('jda-open-profile'), true)
    assert.equal(arenaHtml.includes('data-profil'), true)
  })
})
