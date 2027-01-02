import { describe, test, beforeEach, afterEach } from 'node:test'
import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { register } from 'node:module'

register(new URL('./helpers/ilova-loader-hooks.mjs', import.meta.url))

const { mockState, resetMocks } = await import('./helpers/mocks/state.mjs')
const { tgInitDataTekshir } = await import('@/lib/tg-miniapp-auth')
const { tmaApiRuxsatmi, getAuthUser } = await import('@/lib/api-auth')
const { issueTmaToken, readTmaToken } = await import('@/lib/mobile-auth')
const { ARENA_OYIN_REESTRI, faolOyinlar, oyinTop, oyinSluglarRoyxati, OYIN_KATEGORIYALAR } = await import('../games/registry.js')
const { oyinQoidasiniOl, oyinSessiyaTokenYarat, oyinSessiyaTokenTekshir } = await import('@/games/server-handlers')
const { saytniki } = await import('../lib/telegram-kopruk.js')

const ROOT = path.resolve(import.meta.dirname, '..')

function signInitData(fields, botToken) {
  const params = new URLSearchParams()
  for (const [k, v] of Object.entries(fields)) {
    params.set(k, String(v))
  }
  const dataCheckString = [...params.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => `${k}=${v}`)
    .join('\n')
  const secretKey = crypto.createHmac('sha256', 'WebAppData').update(botToken).digest()
  const hash = crypto.createHmac('sha256', secretKey).update(dataCheckString).digest('hex')
  params.set('hash', hash)
  return params.toString()
}

describe('Telegram Mini App (/tg) arxitekturasi va xavfsizligi', () => {
  const oldSecret = process.env.NEXTAUTH_SECRET

  beforeEach(() => {
    process.env.NEXTAUTH_SECRET = 'jda-kimyo-tma-test-secret-key-32-bytes-minimum-2027'
    resetMocks()
  })

  afterEach(() => {
    if (oldSecret === undefined) delete process.env.NEXTAUTH_SECRET
    else process.env.NEXTAUTH_SECRET = oldSecret
  })

  test('tgInitDataTekshir: to‘g‘ri imzo, start_param, soxta imzo va muddati o‘tgan holatlar', () => {
    const botToken = '123456:TEST_TOKEN_SECRET_XYZ'
    const nowSec = 1800000000
    const userJson = JSON.stringify({ id: 777111222, first_name: 'Ali', username: 'ali_chem' })

    const valid = signInitData({ auth_date: nowSec - 10, user: userJson, start_param: 'oyin_2048' }, botToken)
    const res = tgInitDataTekshir(valid, botToken, { nowSec, maxAgeSec: 300 })
    assert.equal(res.ok, true)
    assert.equal(res.tgUser.id, '777111222')
    assert.equal(res.tgUser.username, 'ali_chem')
    assert.equal(res.startParam, 'oyin_2048')

    // Buzilgan imzo
    const tampered = valid.replace('ali_chem', 'evil_user')
    assert.equal(tgInitDataTekshir(tampered, botToken, { nowSec }).ok, false)

    // Muddati o‘tgan auth_date
    const expired = signInitData({ auth_date: nowSec - 600, user: userJson }, botToken)
    assert.equal(tgInitDataTekshir(expired, botToken, { nowSec, maxAgeSec: 300 }).ok, false)

    // Kelajakdagi auth_date
    const future = signInitData({ auth_date: nowSec + 300, user: userJson }, botToken)
    assert.equal(tgInitDataTekshir(future, botToken, { nowSec }).ok, false)
  })

  test('TMA tokeni domen bilan ajratilgan va faqat o‘yinlar/arena API larida amal qiladi', async () => {
    const dbUser = {
      id: 'u-tma-1',
      userId: '555666777',
      username: 'tma_player',
      role: 'bakalavr',
      fullName: 'Vali Kimyogar',
      password: '$2a$10$hashTmaParol1234567890',
      isBanned: false,
      emailVerified: new Date('2026-01-01T00:00:00Z'),
      sessiyaVersiya: 1,
    }
    const token = await issueTmaToken(dbUser)
    mockState.prisma = {
      user: {
        findUnique: async () => ({ ...dbUser }),
      },
    }

    const reqAllowed = new Request('https://www.jdakimyo.uz/api/tg/hub', {
      headers: { authorization: `Bearer ${token}` },
    })
    assert.ok(await readTmaToken(reqAllowed))
    const uOk = await getAuthUser(reqAllowed)
    assert.equal(uOk?.id, dbUser.id)
    assert.equal(uOk?.source, 'tma')

    const reqAdmin = new Request('https://www.jdakimyo.uz/api/admin/users', {
      headers: { authorization: `Bearer ${token}` },
    })
    assert.equal(tmaApiRuxsatmi(reqAdmin), false)
    assert.equal(await getAuthUser(reqAdmin), null)

    const req = (p) => ({ url: `https://www.jdakimyo.uz${p}` })
    assert.equal(tmaApiRuxsatmi(req('/api/tg/reyting?oyin=2048')), true)
    assert.equal(tmaApiRuxsatmi(req('/api/tg/oyin/formula-sprint')), true)
    assert.equal(tmaApiRuxsatmi(req('/api/ilova/kurs/arena-2048')), true)
    assert.equal(tmaApiRuxsatmi(req('/api/ilova/kurs/arena-lp')), true)
    assert.equal(tmaApiRuxsatmi(req('/api/ilova/kurs/profil/abc')), true)
    assert.equal(tmaApiRuxsatmi(req('/api/ustoz/dashboard')), false)
    assert.equal(tmaApiRuxsatmi(req('/api/ilova/kurs/tolov')), false)
    assert.equal(tmaApiRuxsatmi(req('/api/ilova/kurs/audio')), false)
    assert.equal(tmaApiRuxsatmi(req('/api/profil/export')), false)
  })

  test('games/registry: barcha 5 ta legacy o‘yin va unikal slug invariantlari', () => {
    const royxat = faolOyinlar()
    assert.ok(royxat.length >= 5)
    const sluglar = oyinSluglarRoyxati()
    assert.equal(new Set(sluglar).size, sluglar.length, 'Sluglar unikal bo‘lishi shart')

    const validKat = new Set(OYIN_KATEGORIYALAR.map((k) => k.id).filter((id) => id !== 'hammasi'))
    for (const o of ARENA_OYIN_REESTRI) {
      assert.ok(validKat.has(o.kategoriya), `${o.slug} kategoriyasi noto‘g‘ri`)
      assert.ok(o.muqova && o.nomi)
    }

    for (const s of ['2048', 'formula-sprint', 'kimyo-haqiqat', 'pazl', 'redox', 'krossvord', 'sirli-element']) {
      assert.ok(oyinTop(s), `${s} reestrda bo‘lishi shart`)
    }
    assert.equal(oyinTop('mavjud-emas'), null)

    const sprint = oyinTop('formula-sprint')
    assert.equal(sprint.adapter, 'module')
    assert.equal(sprint.reytingTuri, 'ball')
    assert.ok(fs.existsSync(path.join(ROOT, 'public', sprint.muqova)), `${sprint.muqova} mavjud bo‘lishi shart`)

    const haqiqat = oyinTop('kimyo-haqiqat')
    assert.equal(haqiqat.adapter, 'module')
    assert.equal(haqiqat.reytingTuri, 'ball')
    assert.ok(fs.existsSync(path.join(ROOT, 'public', haqiqat.muqova)), `${haqiqat.muqova} mavjud bo‘lishi shart`)

    const loadersJs = fs.readFileSync(path.join(ROOT, 'games/loaders.js'), 'utf8')
    assert.match(loadersJs, /'formula-sprint':\s*\(\)\s*=>\s*import\('\.\/formula-sprint\/Oyin'\)/)
    assert.match(loadersJs, /'kimyo-haqiqat':\s*\(\)\s*=>\s*import\('\.\/kimyo-haqiqat\/Oyin'\)/)

    const q = oyinQoidasiniOl('kelajakdagi-yangi-oyin')
    assert.equal(q.tekshir({ ball: 150 }).ok, true)
    assert.equal(q.tekshir({ ball: -5 }).ok, false)
    assert.equal(q.lpHisobla({ galaba: true }), 1)
  })

  test('Telegram bot integratsiyasi: /arena saytniki, web_app tugma va next.config CSP', () => {
    assert.equal(saytniki('/arena'), true)
    assert.equal(saytniki('/oyinlar'), true)
    assert.equal(saytniki('/oyin 2048'), true)
    assert.equal(saytniki('/noma_lum_buyruq'), false)

    const tgJs = fs.readFileSync(path.join(ROOT, 'lib/telegram.js'), 'utf8')
    assert.match(tgJs, /web_app:\s*\{\s*url:\s*TG_ARENA_URL\s*\}/)
    assert.match(tgJs, /https:\/\/www\.jdakimyo\.uz\/tg/)

    const nextCfg = fs.readFileSync(path.join(ROOT, 'next.config.mjs'), 'utf8')
    assert.match(nextCfg, /source:\s*'\/tg\/:path\*'/)
    assert.match(nextCfg, /https:\/\/\*\.telegram\.org/)
    assert.match(tgJs, /export function doimiyKlaviatura\(\{ shaxsiy = true \} = \{\}\)/)
    assert.match(tgJs, /const shaxsiy = !String\(chatId \|\| ''\)\.trim\(\)\.startsWith\('-'\)/)
  })

  test('oyinSessiyaToken: anti-cheat imzo, minimal vaqt va boshqa foydalanuvchi/o‘yin himoyasi', () => {
    const t0 = 1800000000000
    const token = oyinSessiyaTokenYarat({
      userId: 'u-1',
      oyinSlug: 'formula-sprint',
      sessiyaId: 'sess-abc',
      seed: 42,
      boshlandiAt: t0,
    })

    // Minimal vaqt o‘tmasdan topshirilsa -> rad etiladi
    assert.equal(
      oyinSessiyaTokenTekshir(token, { userId: 'u-1', oyinSlug: 'formula-sprint', minVaqtMs: 3000, hozirMs: t0 + 1000 }).ok,
      false,
    )
    // Normal vaqt o‘tgach -> qabul qilinadi
    const okRes = oyinSessiyaTokenTekshir(token, { userId: 'u-1', oyinSlug: 'formula-sprint', minVaqtMs: 3000, hozirMs: t0 + 5000 })
    assert.equal(okRes.ok, true)
    assert.equal(okRes.sessiyaId, 'sess-abc')
    // Boshqa foydalanuvchi yoki boshqa o‘yin -> rad etiladi
    assert.equal(
      oyinSessiyaTokenTekshir(token, { userId: 'u-2', oyinSlug: 'formula-sprint', minVaqtMs: 3000, hozirMs: t0 + 5000 }).ok,
      false,
    )
    assert.equal(
      oyinSessiyaTokenTekshir(token, { userId: 'u-1', oyinSlug: 'redox', minVaqtMs: 3000, hozirMs: t0 + 5000 }).ok,
      false,
    )
    // Buzilgan token -> rad etiladi
    assert.equal(
      oyinSessiyaTokenTekshir(token.slice(0, -2) + 'xx', { userId: 'u-1', oyinSlug: 'formula-sprint', minVaqtMs: 3000, hozirMs: t0 + 5000 }).ok,
      false,
    )
    // Muddati o‘tgan token -> rad etiladi
    assert.equal(
      oyinSessiyaTokenTekshir(token, { userId: 'u-1', oyinSlug: 'formula-sprint', maxVaqtMs: 60_000, hozirMs: t0 + 120_000 }).ok,
      false,
    )
  })

  test('Telegram bot tozalangan: faqat o‘yinlar va sayt bildirishnomalari (0 PDF/Prezentatsiya/Quiz/AI/Ko‘prik)', () => {
    const tgSrc = fs.readFileSync(path.join(ROOT, 'lib/telegram.js'), 'utf8')
    assert.match(tgSrc, /Kimyo O‘yinlari/)
    assert.match(tgSrc, /Xabarlar/)
    assert.match(tgSrc, /Hisobni ulash/)
    assert.match(tgSrc, /Holat/)
    assert.match(tgSrc, /Yordam/)
    assert.doesNotMatch(tgSrc, /BOT_TUGMALARI|aiKlaviatura|PDF yaratish|Prezentatsiya|Quiz yaratish|telegramOchir|telegramRasmBase64Yukla/)

    const wh = fs.readFileSync(path.join(ROOT, 'app/api/telegram/webhook/route.js'), 'utf8')
    assert.doesNotMatch(wh, /koprukka|BOT_ISHCHI_URL|telegram-ai-handler|Prezentatsiya|Quiz yaratish|PDF yaratish/)

    const kopruk = fs.readFileSync(path.join(ROOT, 'lib/telegram-kopruk.js'), 'utf8')
    assert.doesNotMatch(kopruk, /BOT_ISHCHI_URL|BOT_KOPRUK_SIR|koprukkaUzat|kopruTekshir/)

    const hisobot = fs.readFileSync(path.join(ROOT, 'app/api/admin/telegram/hisobot/route.js'), 'utf8')
    assert.doesNotMatch(hisobot, /BOT_ISHCHI_URL|BOT_KOPRUK_SIR/)
    assert.match(hisobot, /telegramUlanish\.count/)

    for (const dead of [
      'lib/telegram-ai-handler.js',
      'lib/telegram-yonaltirish.js',
      'lib/bot-tanga.js',
      'app/api/bot/tanga/route.js',
    ]) {
      assert.equal(fs.existsSync(path.join(ROOT, dead)), false, `${dead} o‘chirilgan bo‘lishi kerak`)
    }
  })
})
