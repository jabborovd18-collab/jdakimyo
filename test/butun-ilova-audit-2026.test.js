// test/butun-ilova-audit-2026.test.js
// To'liq veb-ilova auditi (1–4 to'lqin) va Admin «Mobil ilova» regressiya testlari.
import { register } from 'node:module'
import { describe, test, beforeEach, afterEach } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { encode } from 'next-auth/jwt'
import crypto from 'node:crypto'

process.env.NEXTAUTH_SECRET = process.env.NEXTAUTH_SECRET || 'audit-test-maxfiy-kalit-2026-uz'
register('./helpers/ilova-loader-hooks.mjs', import.meta.url)

const { mockState, resetMocks } = await import('./helpers/mocks/state.mjs')
const { yaratSorovLimitMock } = await import('./helpers/in-memory-sorov-limit.mjs')

const mobileAuth = await import('@/lib/mobile-auth')
const { doskaApiRuxsatmi } = await import('@/lib/doska-himoya')
const { kursDaraxtiniTuz } = await import('@/lib/ilova-daraxt')
const { redoxTokenYarat } = await import('@/lib/ilova-redox')
const { ilovaKatalogKeshOl, ilovaKatalogKeshTozala } = await import('@/lib/ilova-holat-kesh')
const { BARCHA_ELEMENTLAR, ERUVCHANLIK_ANIONLAR, ERUVCHANLIK_JADVALI } = await import('@/lib/kimyo-vosita-baza')

const adminTolovRoute = await import('@/app/api/admin/ilova-kurs/tolov/route')
const adminQurilmalarRoute = await import('@/app/api/admin/ilova-kurs/qurilmalar/route')
const adminIlovaKursRoute = await import('@/app/api/admin/ilova-kurs/route')
const audioRoute = await import('@/app/api/ilova/kurs/audio/route')
const redoxRoute = await import('@/app/api/ilova/kurs/arena-redox/route')
const cwRoute = await import('@/app/api/ilova/kurs/arena-krossvord/route')
const pazlRoute = await import('@/app/api/ilova/kurs/arena-pazl/route')
const webhookRoute = await import('@/app/api/ilova/kurs/tolov/webhook/route')
const { pazlTokenYarat } = await import('@/lib/ilova-pazl')
const { krossvordEtalonOl } = await import('@/lib/ilova-krossvord')

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '..')

function jsonReq(url, body, headers = {}) {
  return new Request(url, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      host: 'www.jdakimyo.uz',
      origin: 'https://www.jdakimyo.uz',
      ...headers,
    },
    body: JSON.stringify(body),
  })
}

describe('Butun ilova auditi 2026 — Xavfsizlik, Admin Mobil, Anti-cheat va Kimyo', () => {
  const oldEnv = { ...process.env }

  beforeEach(() => {
    resetMocks()
    process.env.NEXTAUTH_SECRET = 'audit-test-maxfiy-kalit-2026-uz'
    process.env.ILOVA_BEPUL_BOSQICH = 'false'
  })

  afterEach(() => {
    process.env = { ...oldEnv }
  })

  test('K1: Mobile Bearer token tokTuri=mobil talab qiladi, doska yoki tokTuri yo‘q tokenni rad etadi', async () => {
    const user = { id: 'u1', userId: 'U1', username: 'ali', role: 'student', fullName: 'Ali', password: 'h', sessiyaVersiya: 1 }
    const togriTok = await mobileAuth.issueMobileToken(user)
    const ok = await mobileAuth.readBearerToken(
      new Request('https://www.jdakimyo.uz/api/ilova/kurs/holat', {
        headers: { authorization: `Bearer ${togriTok}` },
      }),
    )
    assert.equal(ok?.sub, 'u1')
    assert.equal(ok?.tokTuri, 'mobil')

    const mobilSecret = crypto.createHmac('sha256', process.env.NEXTAUTH_SECRET).update('jda-mobile-bearer-v1').digest('hex')
    const tokTuriYoq = await encode({ secret: mobilSecret, token: { sub: 'u1' } })
    assert.equal(
      await mobileAuth.readBearerToken(new Request('https://www.jdakimyo.uz/x', { headers: { authorization: `Bearer ${tokTuriYoq}` } })),
      null,
    )

    const doskaTok = await encode({
      secret: mobilSecret,
      token: { sub: 'u1', tokTuri: 'mobil', doskaTugaydi: Date.now() + 60_000 },
    })
    assert.equal(
      await mobileAuth.readBearerToken(new Request('https://www.jdakimyo.uz/x', { headers: { authorization: `Bearer ${doskaTok}` } })),
      null,
    )

    const cookieTok = await encode({
      secret: process.env.NEXTAUTH_SECRET,
      token: { sub: 'u1', tokTuri: 'mobil' },
    })
    assert.equal(
      await mobileAuth.readBearerToken(new Request('https://www.jdakimyo.uz/x', { headers: { authorization: `Bearer ${cookieTok}` } })),
      null,
    )
  })

  test('K2: Admin tolov GET BigInt maydonlarini Number ga o‘giradi va kutilayotganlarni take:200 bilan cheklaydi', async () => {
    mockState.session = { user: { id: 'adm-1', role: 'superadmin' } }
    const calls = []
    mockState.prisma = {
      user: { findUnique: async () => ({ id: 'adm-1', role: 'superadmin', isBanned: false }) },
      tolov: {
        findMany: async (args) => {
          calls.push(args)
          if (args.where?.holat === 'kutilmoqda') {
            return [
              {
                id: 't1',
                holat: 'kutilmoqda',
                chekRasmUrl: null,
                yaratilganMs: 1735000000000n,
                bajarilganMs: null,
                bekorMs: null,
                createdAt: new Date(),
                user: { id: 'u1', username: 'ali', fullName: 'Ali', email: 'a@b.uz' },
                kurs: { id: 'k1', nomi: 'Kurs', slug: 'kurs', obunaKun: 30 },
              },
            ]
          }
          return []
        },
      },
    }

    const r = await adminTolovRoute.GET()
    const d = await r.json()
    assert.equal(r.status, 200)
    assert.equal(d.success, true)
    assert.equal(d.tolovlar[0].yaratilganMs, 1735000000000)
    assert.equal(d.tolovlar[0].bajarilganMs, null)
    const kutilCall = calls.find((c) => c.where?.holat === 'kutilmoqda')
    assert.equal(kutilCall?.take, 200)
  })

  test('Admin Mobil ilova: qurilmalar GET RBAC (403) va P2021 fallback Push/QR ga o‘tadi', async () => {
    mockState.session = { user: { id: 'mod-1', role: 'moderator' } }
    mockState.prisma = {
      user: { findUnique: async () => ({ id: 'mod-1', role: 'moderator', isBanned: false }) },
    }
    const r403 = await adminQurilmalarRoute.GET(new Request('https://www.jdakimyo.uz/api/admin/ilova-kurs/qurilmalar'))
    assert.equal(r403.status, 403)
    assert.match((await r403.json()).error, /huquq/i)

    mockState.session = { user: { id: 'adm-1', role: 'superadmin' } }
    mockState.prisma = {
      user: { findUnique: async () => ({ id: 'adm-1', role: 'superadmin', isBanned: false }) },
      ilovaQurilma: {
        findMany: async () => {
          const err = new Error('Table missing')
          err.code = 'P2021'
          throw err
        },
      },
      ilovaPushObuna: {
        findMany: async () => [
          {
            userId: 'u1',
            userAgent: 'Mozilla/5.0 (Linux; Android 14)',
            updatedAt: new Date(),
            createdAt: new Date(),
            user: {
              id: 'u1',
              userId: 'U1',
              username: 'ali',
              fullName: 'Ali Valiyev',
              role: 'student',
              isBanned: false,
              lastActive: new Date(),
              telegramUlanish: { username: 'ali_tg' },
            },
          },
        ],
      },
      ilovaKirishKod: {
        findMany: async () => [],
      },
    }
    const r200 = await adminQurilmalarRoute.GET(
      new Request('https://www.jdakimyo.uz/api/admin/ilova-kurs/qurilmalar?platforma=mobil_jami'),
    )
    const d = await r200.json()
    assert.equal(r200.status, 200)
    assert.equal(d.qurilmaJadvalTayyor, false)
    assert.equal(d.stats.mobil_jami, 1)
    assert.equal(d.rows[0].username, 'ali')
    assert.equal(d.rows[0].pushFaol, true)
  })

  test('K4: Audio POST server davomiylikSoniya = 0 bo‘lganda XP bermaydi', async () => {
    mockState.session = { user: { id: 'u1', role: 'student' } }
    let xpQoshildi = false
    mockState.prisma = {
      user: {
        findUnique: async () => ({ id: 'u1', role: 'student', isBanned: false }),
        update: async () => {
          xpQoshildi = true
          return { id: 'u1' }
        },
      },
      kurs: {
        findMany: async () => [
          { id: 'k-1', slug: 'audio-kitoblar', nomi: 'Audio', turkumTuri: 'audio', faol: true, otaId: null, tartib: 1 },
        ],
      },
      kursAudio: {
        findUnique: async () => ({
          id: 'aud-1',
          kursId: 'k-1',
          nomi: '1-bob',
          darsRaqam: 1,
          davomiylikSoniya: 0,
          holat: 'faol',
          ovozlar: [],
          kurs: { id: 'k-1', faol: true },
        }),
      },
      kursAzolik: {
        findFirst: async () => ({ id: 'az-1', holat: 'faol', tugashAt: null }),
        findMany: async () => [{ id: 'az-1', kursId: 'k-1', holat: 'faol', tugashAt: null, manba: 'tolov' }],
      },
      kursAudioTinglash: {
        findUnique: async () => ({
          id: 'pr-1',
          audioId: 'aud-1',
          userId: 'u1',
          oxirgiSoniya: 0,
          jamiSoniya: 0,
          haqiqiySoniya: 0,
          tinglandi: false,
          xpBerildi: false,
          oxirgiTinglanganAt: new Date(Date.now() - 120_000),
          updatedAt: new Date(Date.now() - 120_000),
        }),
        create: async ({ data }) => data,
        updateMany: async () => ({ count: 1 }),
        upsert: async ({ create }) => create,
      },
      ...yaratSorovLimitMock(),
      $transaction: async (fn) => fn(mockState.prisma),
    }

    const r = await audioRoute.POST(
      jsonReq('https://www.jdakimyo.uz/api/ilova/kurs/audio', {
        audioId: 'aud-1',
        oxirgiSoniya: 120,
        jamiSoniya: 120,
        tugadi: true,
      }),
    )
    const d = await r.json()
    assert.equal(r.status, 200)
    assert.equal(Boolean(d.xpBerildiHozir || d.berilganXp), false)
    assert.equal(xpQoshildi, false)
  })

  test('K5: RedOX POST rxToken yo‘q bo‘lsa 400 qaytaradi va SorovLimit orqali 3 xato replayni bloklaydi', async () => {
    mockState.session = { user: { id: 'u1', role: 'student' } }
    const row = {
      id: 'rx-1',
      tartib: 1,
      daraja: 1,
      faol: true,
      left: ['Fe', 'O2'],
      right: ['Fe2O3'],
      koeffitsiyentlar: [4, 3, 2],
      oksidlovchi: 'O2',
      qaytaruvchi: 'Fe',
      turi: 'birikish',
      tahlilKerak: false,
    }
    mockState.prisma = {
      user: { findUnique: async () => ({ id: 'u1', role: 'student', isBanned: false }) },
      ilovaArenaRedox: { findUnique: async () => row },
      ilovaArenaLpJurnal: { findUnique: async () => null, count: async () => 0 },
      ilovaArenaProfil: { findUnique: async () => null },
      ...yaratSorovLimitMock(),
    }

    const rMissing = await redoxRoute.POST(
      jsonReq('https://www.jdakimyo.uz/api/ilova/kurs/arena-redox', {
        action: 'tekshir',
        id: 'rx-1',
        koeffitsiyentlar: [4, 3, 2],
        bosqich: 1,
      }),
    )
    assert.equal(rMissing.status, 400)

    const token = redoxTokenYarat({ userId: 'u1', reaksiyaId: 'rx-1', xatoSoni: 0 })
    for (let i = 1; i <= 3; i++) {
      const rx = await redoxRoute.POST(
        jsonReq('https://www.jdakimyo.uz/api/ilova/kurs/arena-redox', {
          action: 'tekshir',
          id: 'rx-1',
          rxToken: token,
          koeffitsiyentlar: [1, 1, 1],
          bosqich: 1,
        }),
      )
      const dx = await rx.json()
      assert.equal(rx.status, 200)
      assert.equal(dx.togri, false)
      assert.equal(dx.qolganJon, Math.max(0, 3 - i))
    }

    const rReplay = await redoxRoute.POST(
      jsonReq('https://www.jdakimyo.uz/api/ilova/kurs/arena-redox', {
        action: 'tekshir',
        id: 'rx-1',
        rxToken: token,
        koeffitsiyentlar: [4, 3, 2],
        bosqich: 1,
      }),
    )
    const dReplay = await rReplay.json()
    assert.equal(dReplay.togri, false)
    assert.equal(dReplay.yutqazdi, true)
    assert.equal(dReplay.qolganJon, 0)
  })

  test('J1: kurs_saqla pullik kurs tuzilmasida moderatorni bloklaydi, siklik ota-bolani rad etadi va kursDaraxtiniTuz sikldan omon qoladi', async () => {
    mockState.session = { user: { id: 'mod-1', role: 'moderator' } }
    mockState.prisma = {
      user: { findUnique: async () => ({ id: 'mod-1', role: 'moderator', isBanned: false }) },
      kurs: {
        findUnique: async ({ where }) => {
          if (where.id === 'k-a') return { id: 'k-a', narxSom: 150000, obunaKun: 30, otaId: null, turkumTuri: 'nazariy' }
          if (where.id === 'k-b') return { id: 'k-b', otaId: 'k-a' }
          return null
        },
      },
    }

    const r403 = await adminIlovaKursRoute.POST(
      jsonReq('https://www.jdakimyo.uz/api/admin/ilova-kurs', {
        turi: 'kurs_saqla',
        id: 'k-a',
        nomi: 'Test kurs',
        otaId: 'k-b',
        turkumTuri: 'quiz',
      }),
    )
    assert.equal(r403.status, 403)
    assert.match((await r403.json()).error, /moliya|pullik/i)

    mockState.session = { user: { id: 'adm-1', role: 'superadmin' } }
    mockState.prisma.user.findUnique = async () => ({ id: 'adm-1', role: 'superadmin', isBanned: false })
    const rCycle = await adminIlovaKursRoute.POST(
      jsonReq('https://www.jdakimyo.uz/api/admin/ilova-kurs', {
        turi: 'kurs_saqla',
        id: 'k-a',
        nomi: 'Test kurs',
        otaId: 'k-b',
        narxSom: 150000,
      }),
    )
    assert.equal(rCycle.status, 400)

    const daraxt = kursDaraxtiniTuz({
      kurslar: [
        { id: 'A', slug: 'a', nomi: 'A', otaId: 'B', turkumTuri: 'nazariy', tartib: 1 },
        { id: 'B', slug: 'b', nomi: 'B', otaId: 'A', turkumTuri: 'nazariy', tartib: 2 },
      ],
      azoliklar: [],
    })
    assert.equal(daraxt.tekisRoyxat.length, 2)
  })

  test('Doska himoya va hikoyalar PUT: xotira/milliy-sertifikat yopiq, storyMatn/storyUserId olib tashlangan', () => {
    assert.equal(doskaApiRuxsatmi('/api/masala/xotira', 'GET'), false)
    assert.equal(doskaApiRuxsatmi('/api/masala/xotira', 'PUT'), false)
    assert.equal(doskaApiRuxsatmi('/api/milliy-sertifikat/saqlash', 'POST'), false)
    assert.equal(doskaApiRuxsatmi('/api/milliy-sertifikat/boshlash', 'POST'), false)
    assert.equal(doskaApiRuxsatmi('/api/milliy-sertifikat/yakunlash', 'POST'), false)

    const hikoyaSrc = fs.readFileSync(path.join(ROOT, 'app/api/profil/hikoyalar/route.js'), 'utf8')
    assert.match(hikoyaSrc, /const \{ storyMatn: _sm, storyUserId: _su, \.\.\.tozaNatija \} = natija/)
    assert.match(hikoyaSrc, /\.\.\.tozaNatija/)
    assert.doesNotMatch(hikoyaSrc, /return NextResponse\.json\(\{[\s\S]{0,80}\.\.\.natija\b/)
  })

  test('Kimyo vosita baza: He=s, Marganes/Hassiy/Nihoniy va eruvchanlik jadvali tuzatilgan', () => {
    const byZ = new Map(BARCHA_ELEMENTLAR.map((e) => [e.z, e]))
    assert.equal(byZ.get(2)?.blok, 's')
    assert.equal(byZ.get(25)?.nomUz, 'Marganes')
    assert.equal(byZ.get(108)?.nomUz, 'Hassiy')
    assert.equal(byZ.get(113)?.nomUz, 'Nihoniy')

    const findCell = (kation, anion) => {
      const col = ERUVCHANLIK_ANIONLAR.indexOf(anion)
      const row = ERUVCHANLIK_JADVALI.find(([k]) => k === kation)
      assert.ok(col >= 0 && row, `Topilmadi: ${kation} + ${anion}`)
      return row[1][col]
    }
    assert.equal(findCell('H⁺', 'OH⁻'), '—')
    assert.equal(findCell('Ca²⁺', 'S²⁻'), '—')
    assert.equal(findCell('Mg²⁺', 'S²⁻'), '—')
    assert.equal(findCell('Fe³⁺', 'CH₃COO⁻'), '—')
    assert.equal(findCell('Cu²⁺', 'CO₃²⁻'), '—')
    assert.equal(findCell('Al³⁺', 'CH₃COO⁻'), 'E')
  })

  test('Qayta audit 2026: SorovLimit strict mock, migration dedup, $queryRaw, kesh TOCTOU, cwToken/yurishlar, Click fail-closed va doska', async () => {
    // 1. SorovLimit strict mock rejects non-existent `tugash` column
    const strictSl = yaratSorovLimitMock().sorovLimit
    await assert.rejects(
      () => strictSl.upsert({ where: { kalit: 'k' }, create: { kalit: 'k', soni: 1, tugash: new Date() }, update: { soni: 1 } }),
      /Unknown argument `tugash`/,
    )
    const audioSrc = fs.readFileSync(path.join(ROOT, 'app/api/ilova/kurs/audio/route.js'), 'utf8')
    const redoxSrc = fs.readFileSync(path.join(ROOT, 'app/api/ilova/kurs/arena-redox/route.js'), 'utf8')
    assert.doesNotMatch(audioSrc, /\.tugash\b|tugash:/)
    assert.doesNotMatch(redoxSrc, /\.tugash\b|tugash:/)

    // 2. Migration dedup UPDATEs appear before both partial unique indexes + exact Prisma index name
    const migSql = fs.readFileSync(
      path.join(ROOT, 'prisma/migrations/20261226120000_audit_va_ilova_qurilma/migration.sql'),
      'utf8',
    )
    const dedupUrinish = migSql.indexOf('WITH dup_urinish AS')
    const uniqUrinish = migSql.indexOf('CREATE UNIQUE INDEX IF NOT EXISTS "KursMavzuUrinish_jarayonda_unique"')
    const dedupTolov = migSql.indexOf('WITH dup_tolov AS')
    const uniqTolov = migSql.indexOf('CREATE UNIQUE INDEX IF NOT EXISTS "Tolov_faol_chekHash_key"')
    assert.ok(dedupUrinish >= 0 && dedupUrinish < uniqUrinish)
    assert.ok(dedupTolov >= 0 && dedupTolov < uniqTolov)
    assert.match(migSql, /KursMavzuUrinish_testId_holat_urinishRaqami_foiz_ball_sarfl_idx/)

    // 3. No $executeRaw for SELECT in test/route.js or tolov/route.js
    const testSrc = fs.readFileSync(path.join(ROOT, 'app/api/ilova/kurs/test/route.js'), 'utf8')
    const tolovSrc = fs.readFileSync(path.join(ROOT, 'app/api/ilova/kurs/tolov/route.js'), 'utf8')
    assert.doesNotMatch(testSrc, /\$executeRaw`SELECT/)
    assert.doesNotMatch(tolovSrc, /\$executeRaw`SELECT/)

    // 4. ilova-holat-kesh prevents stale in-flight write after invalidation
    const prevNodeEnv = process.env.NODE_ENV
    process.env.NODE_ENV = 'production'
    try {
      ilovaKatalogKeshTozala()
      let resolveOld
      const oldP = ilovaKatalogKeshOl(() => new Promise((r) => { resolveOld = r }))
      ilovaKatalogKeshTozala()
      const freshVal = await ilovaKatalogKeshOl(async () => ({ v: 'yangi' }))
      resolveOld({ v: 'eski' })
      await oldP
      const afterVal = await ilovaKatalogKeshOl(async () => ({ v: 'boshqa' }))
      assert.deepEqual(freshVal, { v: 'yangi' })
      assert.deepEqual(afterVal, { v: 'yangi' })
    } finally {
      process.env.NODE_ENV = prevNodeEnv
    }

    // 5. Krossvord rejects missing cwToken (400), Pazl rejects missing yurishlar (400)
    mockState.session = { user: { id: 'u1', role: 'student' } }
    mockState.prisma = {
      user: { findUnique: async () => ({ id: 'u1', role: 'student', isBanned: false }) },
      ...yaratSorovLimitMock(),
    }
    const et0 = krossvordEtalonOl(0)
    const cwNoTok = await cwRoute.POST(
      jsonReq('https://www.jdakimyo.uz/api/ilova/kurs/arena-krossvord', { k: 0, javoblar: et0.sozlar, hints: 0 }),
    )
    assert.equal(cwNoTok.status, 400)

    const pzTok = pazlTokenYarat({ userId: 'u1', rasm: 0, olcham: 3, boshlanganAt: Date.now() - 10_000 })
    const pzNoMoves = await pazlRoute.POST(
      jsonReq('https://www.jdakimyo.uz/api/ilova/kurs/arena-pazl', { action: 'yakunla', token: pzTok, yordamSoni: 0 }),
    )
    assert.equal(pzNoMoves.status, 400)

    // 6. Click webhook fail-closed when CLICK_SERVICE_ID missing (-8) and does not cancel on action:0 with error<0
    process.env.CLICK_SECRET_KEY = 'clk-test-secret'
    delete process.env.CLICK_SERVICE_ID
    const rNoSvc = await webhookRoute.POST(
      new Request('https://www.jdakimyo.uz/api/ilova/kurs/tolov/webhook', {
        method: 'POST',
        headers: { 'content-type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          click_trans_id: '1',
          service_id: '99',
          merchant_trans_id: 'JDA-1',
          amount: '10000',
          action: '0',
          error: '0',
          sign_time: '2026-12-26 12:00:00',
          sign_string: 'deadbeef',
        }).toString(),
      }),
    )
    assert.equal((await rNoSvc.json()).error, -8)

    process.env.CLICK_SERVICE_ID = '99'
    let bekorQilindi = false
    const signTime = '2026-12-26 12:00:00'
    const prepErrSign = crypto
      .createHash('md5')
      .update(`299clk-test-secretJDA-PREP10000.000${signTime}`)
      .digest('hex')
    mockState.prisma = {
      tolov: {
        findUnique: async () => ({
          id: 't-prep',
          userId: 'u1',
          kursId: 'k1',
          noyobSumma: 10000,
          tranzaksiyaId: 'JDA-PREP',
          clickPrepareId: 77,
          holat: 'kutilmoqda',
          tashqiTranzaksiyaId: null,
        }),
        update: async () => { bekorQilindi = true; return {} },
        updateMany: async () => { bekorQilindi = true; return { count: 1 } },
      },
      ...yaratSorovLimitMock(),
    }
    const rPrepErr = await webhookRoute.POST(
      new Request('https://www.jdakimyo.uz/api/ilova/kurs/tolov/webhook', {
        method: 'POST',
        headers: { 'content-type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          click_trans_id: '2',
          service_id: '99',
          merchant_trans_id: 'JDA-PREP',
          amount: '10000.00',
          action: '0',
          error: '-5017',
          sign_time: signTime,
          sign_string: prepErrSign,
        }).toString(),
      }),
    )
    assert.equal((await rPrepErr.json()).error, -9)
    assert.equal(bekorQilindi, false)

    // 7. Doska expanded deny list
    assert.equal(doskaApiRuxsatmi('/api/milliy-sertifikat/natija', 'GET'), false)
    assert.equal(doskaApiRuxsatmi('/api/testlar/yozma/1', 'GET'), false)
    assert.equal(doskaApiRuxsatmi('/api/testlar/yozma/1', 'POST'), false)
    assert.equal(doskaApiRuxsatmi('/api/quiz/submit', 'POST'), false)
    assert.equal(doskaApiRuxsatmi('/api/masala/yech', 'POST'), false)
    assert.equal(doskaApiRuxsatmi('/api/masala/pdf', 'POST'), false)
  })
})
