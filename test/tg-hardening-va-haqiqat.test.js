import { describe, test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { register } from 'node:module'

register(new URL('./helpers/ilova-loader-hooks.mjs', import.meta.url))

const {
  HAQIQAT_FAKTLAR,
  HAQIQAT_JON_SONI,
  HAQIQAT_SAVOL_SONI,
  haqiqatRaundYasa,
  haqiqatKlientSavollari,
  haqiqatComboMulti,
  haqiqatSavolMuddatiMs,
  haqiqatBallHisobla,
} = await import('../games/kimyo-haqiqat/faktlar.js')

const { sprintBallHisobla, sprintRaundSavollarYasa } = await import('../games/formula-sprint/savollar.js')
const { BELLASHUV_BONUS_LP, BELLASHUV_OYINLAR, bellashuvKodiYaroqlimi, bellashuvFormatla } = await import('@/games/bellashuv')
const { TG_API_HEADERS } = await import('@/games/server-handlers')
const { reytingQatoriniTozala } = await import('../lib/maxfiylik.js')
const { saytniki } = await import('../lib/telegram-kopruk.js')

const ROOT = path.resolve(import.meta.dirname, '..')

function walkFiles(dir, exts = ['.js', '.jsx']) {
  const out = []
  if (!fs.existsSync(dir)) return out
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) out.push(...walkFiles(full, exts))
    else if (exts.some((ext) => entry.name.endsWith(ext))) out.push(full)
  }
  return out
}

describe('Kimyo Haqiqat (7-o‘yin) faktlar banki va server hisobi', () => {
  test('160 ta kimyoviy fakt unikal, muvozanatli (80 true / 80 false) va indekslarga ega', () => {
    assert.equal(HAQIQAT_FAKTLAR.length, 160)
    assert.equal(HAQIQAT_JON_SONI, 3)
    assert.equal(HAQIQAT_SAVOL_SONI, 30)

    const ids = new Set()
    const matnlar = new Set()
    let trueCount = 0
    let falseCount = 0
    let chemSub = 0
    for (const f of HAQIQAT_FAKTLAR) {
      assert.ok(!ids.has(f.id), `Dublikat id: ${f.id}`)
      ids.add(f.id)
      assert.ok(!matnlar.has(f.matn), `Dublikat fakt matni: ${f.id}`)
      matnlar.add(f.matn)
      assert.ok(['anorganik', 'organik', 'umumiy', 'reaksiya'].includes(f.tur), `Xato tur: ${f.tur}`)
      assert.equal(typeof f.togri, 'boolean')
      if (f.togri) trueCount += 1
      else falseCount += 1
      assert.ok(f.matn.length >= 16, `Qisqa fakt: ${f.id}`)
      assert.ok(f.izoh.length >= 8, `Qisqa izoh: ${f.id}`)
      if (/[₀-₉⁰-⁹⁺⁻ₙ₂₃₄]/.test(f.matn)) chemSub += 1
    }
    assert.equal(trueCount, 80)
    assert.equal(falseCount, 80)
    assert.ok(chemSub >= 80, 'Faktlarda Unicode kimyoviy indekslar keng bo‘lishi kerak')
  })

  test('deterministik shuffle, javobni yashirish, 3 jon chegarasi va dinamik taymer', () => {
    const r1 = haqiqatRaundYasa(123456, 30)
    const r2 = haqiqatRaundYasa(123456, 30)
    const r3 = haqiqatRaundYasa(654321, 30)
    assert.deepEqual(r1, r2)
    assert.notDeepEqual(r1.map((x) => x.id), r3.map((x) => x.id))

    const klient = haqiqatKlientSavollari(r1)
    assert.equal(klient.length, 30)
    for (const k of klient) {
      assert.equal('togri' in k, false, 'Klientga togri maydoni sizmasligi shart!')
      assert.equal('izoh' in k, false, 'Klientga izoh maydoni sizmasligi shart!')
    }

    assert.equal(haqiqatSavolMuddatiMs(0), 8000)
    assert.ok(haqiqatSavolMuddatiMs(10) < 8000)
    assert.equal(haqiqatSavolMuddatiMs(50), 4500)
    assert.equal(haqiqatComboMulti(2), 1)
    assert.equal(haqiqatComboMulti(3), 2)
    assert.equal(haqiqatComboMulti(6), 3)
    assert.equal(haqiqatComboMulti(10), 5)

    // 3 ta xato/timeout dan keyin jon 0 bo‘ladi va keyingi javoblar HISOBLANMAYDI
    const javoblar = [
      { idx: 0, tanlov: r1[0].togri, serverVaqtMs: 1200 }, // +15
      { idx: 1, tanlov: !r1[1].togri, serverVaqtMs: 1200 }, // jon=2
      { idx: 2, tanlov: null, serverVaqtMs: 9000 }, // timeout jon=1
      { idx: 3, tanlov: !r1[3].togri, serverVaqtMs: 1200 }, // jon=0
      { idx: 4, tanlov: r1[4].togri, serverVaqtMs: 500 }, // e'tiborsiz!
    ]
    const h = haqiqatBallHisobla(javoblar, r1)
    assert.equal(h.jon, 0)
    assert.equal(h.togriSoni, 1)
    assert.equal(h.xatoSoni, 3)
    assert.equal(h.ball, 15)
    assert.equal(h.lpMiqdor, 0)
  })
})

describe('Xavfsizlik, Server-Authoritative Sprint, Bellashuv va Maxfiylik', () => {
  test('Formula Sprint serverVaqtMs ni klient vaqtMs dan ustun qo‘yadi', () => {
    const savollar = sprintRaundSavollarYasa(42, 5)
    const h = sprintBallHisobla(
      [
        { idx: 0, tanlov: savollar[0].togriIdx, serverVaqtMs: 4500, vaqtMs: 500 }, // sekin server vaqti -> bonus yo‘q!
        { idx: 1, tanlov: savollar[1].togriIdx, serverVaqtMs: 1800, vaqtMs: 9000 }, // tez server vaqti -> +5 bonus!
      ],
      savollar,
    )
    assert.equal(h.ball, 10 + 15)
  })

  test('Bellashuv qoidalari: kod formati, o‘z-o‘zi chaqirish va muddati o‘tgan holat', () => {
    assert.equal(BELLASHUV_BONUS_LP, 2)
    assert.ok(BELLASHUV_OYINLAR.has('formula-sprint'))
    assert.ok(BELLASHUV_OYINLAR.has('kimyo-haqiqat'))
    assert.equal(bellashuvKodiYaroqlimi('ABCD2345'), true)
    assert.equal(bellashuvKodiYaroqlimi('bad!'), false)

    const row = {
      kod: 'ABCD2345',
      oyinSlug: 'formula-sprint',
      yaratuvchiId: 'u1',
      yaratuvchiBall: 120,
      yaratuvchiTogri: 8,
      raqibId: null,
      raqibBall: null,
      raqibTogri: null,
      golibId: null,
      holat: 'ochiq',
      yaratilganAt: new Date('2027-01-01T00:00:00Z'),
      tugaydiAt: new Date('2027-01-03T00:00:00Z'),
      yaratuvchi: { id: 'u1', userId: '111', username: 'ali', fullName: 'Ali Valiyev', avatar: null, privacySettings: { reyting: 'hamma', profil: 'hamma' } },
      raqib: null,
    }
    const selfView = bellashuvFormatla(row, 'u1', new Date('2027-01-01T12:00:00Z'))
    assert.equal(selfView.oynashMumkinmi, false)
    assert.equal(selfView.ozimnikimi, true)

    const oppView = bellashuvFormatla(row, 'u2', new Date('2027-01-01T12:00:00Z'))
    assert.equal(oppView.oynashMumkinmi, true)

    const expView = bellashuvFormatla(row, 'u2', new Date('2027-01-05T00:00:00Z'))
    assert.equal(expView.holat, 'muddati_otdi')
    assert.equal(expView.oynashMumkinmi, false)
  })

  test('Maxfiylik: yopiq o‘quvchining ismi/avatar/ID si begonalarga sizmaydi', () => {
    const privateUser = {
      id: 'secret-id',
      userId: '999000111',
      username: 'maxfiy_user',
      fullName: 'Sirli Ism',
      avatar: 'https://example.com/a.jpg',
      privacySettings: { reyting: 'hech-kim', profil: 'hech-kim' },
    }
    const forStranger = reytingQatoriniTozala(privateUser, { menmi: false })
    assert.equal(forStranger.maxfiy, true)
    assert.equal(forStranger.ism, 'Maxfiy o‘quvchi')
    assert.equal(forStranger.avatar, null)
    assert.equal(forStranger.profilId, null)

    const forOwner = reytingQatoriniTozala(privateUser, { menmi: true })
    assert.equal(forOwner.maxfiy, false)
    assert.equal(forOwner.ism, 'Sirli Ism')
  })

  test('Barcha /api/tg/** endpointlar TG_API_HEADERS (no-store) ishlatadi va bot /rekord ulangan', () => {
    assert.match(TG_API_HEADERS['Cache-Control'], /no-store/)
    assert.match(TG_API_HEADERS['X-Robots-Tag'], /noindex/)
    assert.equal(saytniki('/rekord'), true)

    const apiFiles = walkFiles(path.join(ROOT, 'app', 'api', 'tg'), ['.js'])
    assert.ok(apiFiles.length >= 8)
    for (const f of apiFiles) {
      const src = fs.readFileSync(f, 'utf8')
      assert.match(src, /TG_API_HEADERS/, `${path.relative(ROOT, f)} da TG_API_HEADERS yo‘q!`)
    }

    const webhook = fs.readFileSync(path.join(ROOT, 'app', 'api', 'telegram', 'webhook', 'route.js'), 'utf8')
    assert.match(webhook, /case '\/rekord':/)
    assert.match(webhook, /start=arena/)
    assert.match(webhook, /chal_/)
  })

  test('app/tg va games UI fayllarida oddiy emoji mutlaqo yo‘q', () => {
    const emojiRe = /[\u{1F300}-\u{1FAFF}\u2600-\u27BF]/u
    const files = [
      ...walkFiles(path.join(ROOT, 'app', 'tg')),
      ...walkFiles(path.join(ROOT, 'games')),
    ]
    const hits = []
    for (const f of files) {
      const lines = fs.readFileSync(f, 'utf8').split(/\r?\n/)
      for (let i = 0; i < lines.length; i += 1) {
        if (emojiRe.test(lines[i])) hits.push(`${path.relative(ROOT, f)}:${i + 1}`)
      }
    }
    assert.deepEqual(hits, [], `Emoji topildi: ${hits.join(', ')}`)
  })

  test('Modulli o‘yinlar uchun fonRasm fayllari public/ ichida mavjud va GameShell ga ulangan', async () => {
    const { ARENA_OYIN_REESTRI } = await import('@/games/registry')
    const modullar = ARENA_OYIN_REESTRI.filter((o) => o.faol !== false && o.adapter === 'module')
    assert.ok(modullar.length >= 2)
    for (const o of modullar) {
      assert.equal(typeof o.fonRasm, 'string', `${o.slug} da fonRasm yo‘q`)
      assert.ok(o.fonRasm.startsWith('/'), `${o.slug} fonRasm / bilan boshlanishi kerak`)
      const absPath = path.join(ROOT, 'public', ...o.fonRasm.split('/').filter(Boolean))
      assert.ok(fs.existsSync(absPath), `${o.slug} fonRasm fayli topilmadi: ${absPath}`)
    }
    const shellSrc = fs.readFileSync(path.join(ROOT, 'games', '_sdk', 'GameShell.jsx'), 'utf8')
    assert.match(shellSrc, /fonRasm/)
    assert.match(shellSrc, /tg-game-bg/)
    const routeSrc = fs.readFileSync(path.join(ROOT, 'app', 'tg', 'oyin', '[slug]', 'page.js'), 'utf8')
    assert.match(routeSrc, /fonRasm=\{oyin\.fonRasm\}/)
  })

  test('Kimyo banklari (Formula Sprint & Kimyo Haqiqat): imlo, dublikat variant va xato atamalar yo‘q', async () => {
    const { SPRINT_SAVOLLAR } = await import('../games/formula-sprint/savollar.js')
    const badWords = /\b(Erima|birbirining|KCNS|Alabaster)\b|mis idish/
    for (const q of SPRINT_SAVOLLAR) {
      assert.equal(new Set(q.variantlar).size, q.variantlar.length, `Dublikat variant: ${q.id}`)
      assert.ok(q.savol.includes('  ') === false, `Qo‘sh bo‘shliq: ${q.id}`)
      assert.ok(q.izoh.includes('  ') === false, `Qo‘sh bo‘shliq izoh: ${q.id}`)
      assert.equal(badWords.test(q.savol) || badWords.test(q.izoh) || q.variantlar.some((v) => badWords.test(v)), false, `Xato atama: ${q.id}`)
      assert.equal(/'/.test(q.savol) || /'/.test(q.izoh), false, `Oddiy apostrof: ${q.id}`)
    }
    for (const f of HAQIQAT_FAKTLAR) {
      assert.ok(f.matn.includes('  ') === false, `Qo‘sh bo‘shliq: ${f.id}`)
      assert.ok(f.izoh.includes('  ') === false, `Qo‘sh bo‘shliq izoh: ${f.id}`)
      assert.equal(badWords.test(f.matn) || badWords.test(f.izoh), false, `Xato atama: ${f.id}`)
      assert.equal(/'/.test(f.matn) || /'/.test(f.izoh), false, `Oddiy apostrof: ${f.id}`)
      assert.equal(/"/.test(f.matn) || /"/.test(f.izoh), false, `ASCII qo‘shtirnoq: ${f.id}`)
    }
  })

  test('toshkentHaftaChegarasi UTC+5 Yakshanba/Dushanba chegarasini aniq hisoblaydi', async () => {
    const { toshkentHaftaChegarasi } = await import('@/games/reyting')
    // 2027-01-03 23:59 Toshkent = 2027-01-03T18:59:00Z (Yakshanba)
    const yakshanba = toshkentHaftaChegarasi(new Date('2027-01-03T18:59:00Z'))
    // 2027-01-04 00:01 Toshkent = 2027-01-03T19:01:00Z (Dushanba)
    const dushanba = toshkentHaftaChegarasi(new Date('2027-01-03T19:01:00Z'))
    assert.match(yakshanba.haftaKod, /^\d{4}-W\d{2}$/)
    assert.match(dushanba.haftaKod, /^\d{4}-W\d{2}$/)
    assert.notEqual(yakshanba.haftaKod, dushanba.haftaKod, 'Yakshanba 23:59 va Dushanba 00:01 turli haftalarda bo‘lishi kerak')
    assert.equal(dushanba.tugashi.getTime() - dushanba.boshi.getTime(), 7 * 24 * 60 * 60 * 1000)
    assert.equal(dushanba.boshi.toISOString(), '2027-01-03T19:00:00.000Z')
  })

  test('Reyting API 3 ta davrni (jami, haftalik, mavsum) qo‘llab-quvvatlaydi', () => {
    const src = fs.readFileSync(path.join(ROOT, 'app', 'api', 'tg', 'reyting', 'route.js'), 'utf8')
    assert.match(src, /haftalik/)
    assert.match(src, /mavsum/)
    assert.match(src, /jami/)
  })

  test('SVG audit: TgIkonlar.jsx to‘liq eksport qiladi, <text> ishlatmaydi va Profil tabi to‘g‘ri ikondan foydalanadi', () => {
    const ikonSrc = fs.readFileSync(path.join(ROOT, 'games', '_sdk', 'TgIkonlar.jsx'), 'utf8')
    for (const name of ['TgProfilIkon', 'TgOyinIkon', 'TgKubokIkon', 'TgMedalIkon', 'TgTemaIkon', 'TgBellashuvIkon', 'TgKalendarIkon', 'TgKozIkon']) {
      assert.match(ikonSrc, new RegExp(`export function ${name}\\b`), `${name} eksport qilinmagan`)
    }
    assert.equal(/<text\b/.test(ikonSrc), false, 'SVG ikonlarda <text> ishlatilmasligi kerak')

    const pageSrc = fs.readFileSync(path.join(ROOT, 'app', 'tg', 'page.js'), 'utf8')
    assert.match(pageSrc, /<TgProfilIkon\b/)
    assert.match(pageSrc, /<TgOyinIkon\b/)
    assert.match(pageSrc, /<TgKubokIkon\b/)
    assert.match(pageSrc, /<TgTemaIkon\b/)
    assert.match(pageSrc, /tur=\{t\.id\}/)
  })

  test('Maxfiylik boshqaruvlari, soft-hyphen yo‘qligi va sof o‘zbekcha «Umumiy» iborasi', async () => {
    const { BOLIMLAR, ODDIY_MAXFIYLIK, tozala } = await import('../lib/maxfiylik.js')
    const oyinBolim = BOLIMLAR.find((b) => b.kalit === 'oyinNatijalar')
    assert.ok(oyinBolim, 'oyinNatijalar BOLIMLAR da bo‘lishi shart')
    assert.ok(oyinBolim.ikon && !oyinBolim.icon)
    assert.equal(ODDIY_MAXFIYLIK.oyinNatijalar, 'hamma')
    assert.equal(tozala({}).oyinNatijalar, 'hamma')

    const maxfApi = fs.readFileSync(path.join(ROOT, 'app', 'api', 'tg', 'maxfiylik', 'route.js'), 'utf8')
    assert.match(maxfApi, /TG_API_HEADERS/)
    assert.match(maxfApi, /tezlikOshdimiDb/)
    assert.match(maxfApi, /RUXSAT_KALITLAR = \['reyting', 'profil', 'oyinNatijalar', 'yutuqlar'\]/)

    const profApi = fs.readFileSync(path.join(ROOT, 'app', 'api', 'tg', 'profil', '[userId]', 'route.js'), 'utf8')
    assert.match(profApi, /oyinNatijalar/)
    assert.match(profApi, /korinish/)
    assert.match(profApi, /tezlikOshdimiDb/)

    // «Obshiy» so‘zi hech qayerda qolmasin
    const files = [
      ...walkFiles(path.join(ROOT, 'app', 'tg')),
      ...walkFiles(path.join(ROOT, 'games')),
    ]
    const obshiyHits = []
    for (const f of files) {
      if (/\bobshiy\b/i.test(fs.readFileSync(f, 'utf8'))) obshiyHits.push(path.relative(ROOT, f))
    }
    assert.deepEqual(obshiyHits, [], `«Obshiy» so‘zi topildi: ${obshiyHits.join(', ')}`)
  })

  test('3-darajali maxfiylik: «dostlar» darajasi begonaga yopiq, do‘stga ochiq', () => {
    const friendsOnlyUser = {
      id: 'u_f',
      userId: '555666777',
      username: 'dost_user',
      fullName: 'Madina Karimova',
      avatar: 'https://example.com/m.jpg',
      privacySettings: { reyting: 'dostlar', profil: 'dostlar' },
    }
    const stranger = reytingQatoriniTozala(friendsOnlyUser, { menmi: false, dost: false })
    assert.equal(stranger.maxfiy, true)
    assert.equal(stranger.ism, 'Maxfiy o‘quvchi')
    assert.equal(stranger.profilOchiq, false)
    assert.equal(stranger.profilId, null)

    const friend = reytingQatoriniTozala(friendsOnlyUser, { menmi: false, dost: true })
    assert.equal(friend.maxfiy, false)
    assert.equal(friend.ism, 'Madina Karimova')
    assert.equal(friend.profilOchiq, true)
    assert.equal(friend.profilId, '555666777')

    const rankOpenProfFriends = {
      ...friendsOnlyUser,
      privacySettings: { reyting: 'hamma', profil: 'dostlar' },
    }
    const s2 = reytingQatoriniTozala(rankOpenProfFriends, { menmi: false, dost: false })
    assert.equal(s2.maxfiy, false)
    assert.equal(s2.profilOchiq, false)
    const f2 = reytingQatoriniTozala(rankOpenProfFriends, { menmi: false, dost: true })
    assert.equal(f2.maxfiy, false)
    assert.equal(f2.profilOchiq, true)
  })

  test('Smart Anti-Repeat: ko‘rilgan savollar va faktlar keyingi raundda chetlab o‘tiladi', async () => {
    const { SPRINT_SAVOLLAR } = await import('../games/formula-sprint/savollar.js')
    // Bo‘sh tarix bilan deterministik
    const a1 = sprintRaundSavollarYasa(777, 25, [])
    const a2 = sprintRaundSavollarYasa(777, 25)
    assert.deepEqual(a1.map((x) => x.id), a2.map((x) => x.id))

    // 60 ta ko‘rilgan ID berilganda birinchi 25 ta savolning barchasi yangi bo‘lishi kerak
    const seenSprint = SPRINT_SAVOLLAR.slice(0, 60).map((q) => q.id)
    const seenSprintSet = new Set(seenSprint)
    const freshSprint = sprintRaundSavollarYasa(777, 25, seenSprint)
    assert.equal(freshSprint.length, 25)
    for (const q of freshSprint) {
      assert.equal(seenSprintSet.has(q.id), false, `Ko‘rilgan sprint savoli tushib qoldi: ${q.id}`)
    }

    const b1 = haqiqatRaundYasa(888, 30, [])
    const b2 = haqiqatRaundYasa(888, 30)
    assert.deepEqual(b1.map((x) => x.id), b2.map((x) => x.id))

    const seenHaq = HAQIQAT_FAKTLAR.slice(0, 60).map((f) => f.id)
    const seenHaqSet = new Set(seenHaq)
    const freshHaq = haqiqatRaundYasa(888, 30, seenHaq)
    assert.equal(freshHaq.length, 30)
    for (const f of freshHaq) {
      assert.equal(seenHaqSet.has(f.id), false, `Ko‘rilgan fakt tushib qoldi: ${f.id}`)
    }
  })

  test('Haftalik LP ustunlari va Do‘stlar API/yadrosi xavfsiz ulangan', async () => {
    const lp = await import('../lib/ilova-arena-lp.js')
    const now = new Date('2027-01-04T06:00:00Z')
    const hKod = lp.haftaKodOl(now)
    assert.equal(hKod, lp.toshkentHaftaChegarasi(now).haftaKod)

    const prof = lp.arenaProfilFormatla({ jamiLp: 40, mavsumLp: 20, mavsumKod: '2027-01', haftaLp: 12, haftaKod: hKod }, now)
    assert.equal(prof.haftaLp, 12)
    assert.equal(prof.haftaKod, hKod)
    const staleProf = lp.arenaProfilFormatla({ jamiLp: 40, haftaLp: 12, haftaKod: '2026-W01' }, now)
    assert.equal(staleProf.haftaLp, 0)

    const dostApi = fs.readFileSync(path.join(ROOT, 'app', 'api', 'tg', 'dostlar', 'route.js'), 'utf8')
    assert.match(dostApi, /TG_API_HEADERS/)
    assert.match(dostApi, /tezlikOshdimiDb/)

    const dostCore = fs.readFileSync(path.join(ROOT, 'games', 'dostlar.js'), 'utf8')
    assert.match(dostCore, /userBlock/)
    assert.match(dostCore, /tartibJuft/)
    assert.match(dostCore, /referalDostQil/)
  })

  test('2048 reytingi barcha 3 davrda (jami, haftalik, mavsum) haqiqiy ball ishlatadi', () => {
    const reytingSrc = fs.readFileSync(path.join(ROOT, 'games', 'reyting.js'), 'utf8')
    assert.match(reytingSrc, /haftaBall/)
    assert.match(reytingSrc, /mavsumBall/)
    assert.match(reytingSrc, /haftaElement/)
    assert.match(reytingSrc, /mavsumElement/)
    const arena2048Src = fs.readFileSync(path.join(ROOT, 'app', 'api', 'ilova', 'kurs', 'arena-2048', 'route.js'), 'utf8')
    assert.match(arena2048Src, /sessiyaHaftaKod/)
    assert.match(arena2048Src, /sessiyaMavsumKod/)
  })
})
