import { describe, test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { register } from 'node:module'

register('./helpers/ilova-loader-hooks.mjs', import.meta.url)

const ROOT = path.resolve(import.meta.dirname, '..')
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8')

describe('Red-Team xavfsizlik tuzatishlari regressiya testlari', () => {
  test('F-01: /api/tg/oyin/[slug] case-sensitivity bypass va klient noyobKalit/statistika hujumini bloklaydi', () => {
    const src = read('app/api/tg/oyin/[slug]/route.js')
    assert.match(src, /oyin\.slug !== slug/)
    assert.match(src, /MAXSUS_STATIK_OYINLAR/)
    assert.match(src, /'formula-sprint'/)
    assert.match(src, /'kimyo-haqiqat'/)
    assert.match(src, /takroriy:\s*true/)
    assert.doesNotMatch(src, /takroriy:\s*!\(/)
    assert.match(src, /statTozala/)
    assert.match(src, /MAX_STAT_BAYT/)
  })

  test('F-02: Bellashuv LP fermasiga qarshi kunlik limit, raqib limiti va min to‘g‘ri javob mavjud', () => {
    const src = read('games/bellashuv.js')
    assert.match(src, /BELLASHUV_KUNLIK_BONUS_LIMIT = 3/)
    assert.match(src, /BELLASHUV_MIN_TOGRI = 3/)
    assert.match(src, /bugungiBonusSoni < BELLASHUV_KUNLIK_BONUS_LIMIT/)
    assert.match(src, /chal_win:\$\{kunKalit\}:\$\{golibId\}:vs:\$\{maglubId\}/)
  })

  test('F-10: Payme/Click tolovniBekorQil select blokida manba, aiTahlil, bajarilganMs, updatedAt, createdAt bor', () => {
    const src = read('lib/ilova-tolov.js')
    const fn = src.slice(src.indexOf('export async function tolovniBekorQil'))
    assert.match(fn, /manba:\s*true/)
    assert.match(fn, /aiTahlil:\s*true/)
    assert.match(fn, /bajarilganMs:\s*true/)
    assert.match(fn, /updatedAt:\s*true/)
    assert.match(fn, /createdAt:\s*true/)
  })

  test('F-03 / F-04 / F-05 / F-08 / F-09 / F-14: Imtihon taymerlari, Kalloid, Kimyo-0-dan orakul va FOR UPDATE himoyalari', () => {
    const msStart = read('app/api/milliy-sertifikat/boshlash/route.js')
    assert.match(msStart, /imtihonBoshlanish\.findUnique/)
    const msEnd = read('lib/milliy-sertifikat-yakunlash.js')
    assert.match(msEnd, /pg_advisory_xact_lock/)
    assert.match(msEnd, /oldingiSoni > 0/)

    const ustozQuiz = read('app/api/testlar/ustoz/[id]/route.js')
    assert.match(ustozQuiz, /imtihonBoshlanish\.findUnique/)
    assert.match(ustozQuiz, /dbElapsed/)

    const kalloidQr = read('app/api/oyinlar/kalloid-kimyo-amaliy/qr/route.js')
    assert.match(kalloidQr, /KALLOID_GRACE_SONIYA/)
    assert.match(kalloidQr, /tezlikOshdimiDb/)
    const kalloidStat = read('app/api/oyinlar/kalloid-kimyo-amaliy/statistika/route.js')
    assert.match(kalloidStat, /isAdminRole\(ruxsat\.user\.role\)/)
    const kalloidSrv = read('lib/oyinlar/kalloid-amaliy-server.js')
    assert.match(kalloidSrv, /isBanned:\s*true/)

    const k0 = read('app/api/testlar/kimyo-0-dan/route.js')
    assert.match(k0, /xatolar:\s*\[\]/)

    const yozma = read('app/api/testlar/yozma/[id]/route.js')
    assert.match(yozma, /korilganSavollar/)
    assert.match(yozma, /256 \* 1024/)

    const sprint = read('app/api/tg/oyin/formula-sprint/route.js')
    const haqiqat = read('app/api/tg/oyin/kimyo-haqiqat/route.js')
    assert.match(sprint, /FOR UPDATE/)
    assert.match(haqiqat, /FOR UPDATE/)
  })

  test('Maxfiylik zanjiri, UserBlock, Ustoz PII, Admin CSRF, XSS va Config himoyalari', () => {
    const search = read('app/api/users/search/route.js')
    assert.match(search, /if \(!profilOchiq\) return null/)

    const block = read('app/api/chat/bloklash/route.js')
    assert.match(block, /tx\.friendship\.deleteMany/)
    assert.match(block, /tx\.friendRequest\.deleteMany/)
    assert.match(block, /tx\.follow\.deleteMany/)
    assert.doesNotMatch(block, /\$\{odam\.username\}/)

    const chatId = read('app/api/chat/[id]/route.js')
    assert.doesNotMatch(chatId, /^\s*blok,\s*$/m)
    assert.match(chatId, /tezlikOshdimiDb/)

    const follow = read('app/api/follow/route.js')
    assert.match(follow, /korinadimi\(tozala\(targetUser\.privacySettings\), 'profil'/)

    const dostlar = read('games/dostlar.js')
    assert.match(dostlar, /tozala\(u\.privacySettings\)\.profil === 'hamma'/)
    assert.match(dostlar, /tozala\(target\.privacySettings\)\.profil === 'hech-kim'/)

    const postlar = read('app/api/profil/postlar/route.js')
    assert.match(postlar, /userBlock\.findMany/)

    const sovga = read('lib/sovga.js')
    assert.match(sovga, /userBlock\.findFirst/)
    assert.match(sovga, /yuboruvchi\.isBanned/)

    const talaba = read('app/api/ustoz/talaba/route.js')
    assert.match(talaba, /ts\.holat === 'faol'/)
    assert.match(talaba, /notIn:\s*\['admin', 'superadmin'\]/)

    const fayl = read('app/api/ustoz/fayl/route.js')
    assert.match(fayl, /decodeURIComponent/)
    assert.match(fayl, /path\.posix\.normalize/)
    assert.match(fayl, /tezlikOshdimiDb/)

    const proxy = read('proxy.js')
    assert.match(proxy, /adminCsrfTekshir/)
    assert.match(proxy, /\/api\/admin\//)

    const adminUsers = read('app/api/admin/users/route.js')
    assert.match(adminUsers, /parolOrnatilgan:\s*true/)
    assert.match(adminUsers, /sessiyaVersiya:\s*\{\s*increment:\s*1\s*\}/)

    const ld = read('lib/tuzilgan-malumot.js')
    assert.match(ld, /replace\(\/<\/g,\s*'\\\\u003c'\)/)

    const cfg = read('next.config.mjs')
    assert.match(cfg, /poweredByHeader:\s*false/)
    assert.match(cfg, /source:\s*'\/tg\/:path\*'/)
    assert.match(cfg, /\(\?!tg\(\?:\/\|\$\)\)/)
    assert.match(cfg, /\.\*\\\\\.vercel\\\\\.app/)

    const sprintLocks = (read('app/api/tg/oyin/formula-sprint/route.js').match(/FOR UPDATE/g) || []).length
    const haqiqatLocks = (read('app/api/tg/oyin/kimyo-haqiqat/route.js').match(/FOR UPDATE/g) || []).length
    assert.ok(sprintLocks >= 2, `formula-sprint da javob+yakunla FOR UPDATE soni kam: ${sprintLocks}`)
    assert.ok(haqiqatLocks >= 2, `kimyo-haqiqat da javob+yakunla FOR UPDATE soni kam: ${haqiqatLocks}`)

    const tgAuth = read('app/api/tg/auth/route.js')
    assert.match(tgAuth, /soravchiIp/)

    const avatar = read('app/api/avatar/upload/route.js')
    assert.match(avatar, /tezlikOshdimiDb/)

    const xotira = read('app/api/masala/xotira/route.js')
    assert.match(xotira, /tezlikOshdimiDb/)
  })

  test('Wave 3 (funktsional): tezlikOshdimiDb baza xatosida fail-open emas, xotira fallback bilan cheklaydi', async () => {
    const { tezlikOshdimiDb } = await import('../lib/tezlik-cheklov.js')
    const brokenDb = {
      $queryRaw: async () => {
        throw new Error('DB connection dropped')
      },
    }
    const kalit = `rt_wave3_fallback_${Date.now()}`
    const qoida = [{ soni: 2, oynaMs: 60_000, xabar: 'LIMIT_OSHDI' }]

    assert.equal(await tezlikOshdimiDb(kalit, qoida, brokenDb), null)
    assert.equal(await tezlikOshdimiDb(kalit, qoida, brokenDb), null)
    assert.equal(await tezlikOshdimiDb(kalit, qoida, brokenDb), 'LIMIT_OSHDI')
  })

  test('Wave 3 (funktsional): ipShaxsiymi IPv6 fe80::/10 link-local oraliqni to‘liq bloklaydi', async () => {
    const { ipShaxsiymi } = await import('../lib/xavfsiz.js')
    assert.equal(ipShaxsiymi('fe80::1'), true)
    assert.equal(ipShaxsiymi('fe90::1'), true)
    assert.equal(ipShaxsiymi('febf::1'), true)
    assert.equal(ipShaxsiymi('2001:4860:4860::8888'), false)
  })

  test('Wave 3: Telegram webhook guruh admini, timeoutlar, parol-tiklash cooldown va DOM XSS', () => {
    const arenaHtml = read('app/ilova/kurs/arenaOyinlar.js')
    assert.match(arenaHtml, /modal\('Xatolik',escC\(msg\.error\|\|'Savolni yuklab bo‘lmadi/)
    assert.match(arenaHtml, /modal\('Xatolik',escC\(msg\.error\|\|'Tenglamani yuklab bo‘lmadi/)

    const tg = read('lib/telegram.js')
    assert.match(tg, /export async function guruhAdminmi/)
    const wh = read('app/api/telegram/webhook/route.js')
    assert.match(wh, /await guruhAdminmi\(/)

    const pt = read('lib/parol-tiklash.js')
    const cooldownIdx = pt.indexOf('parol-tiklash-email:')
    const lookupIdx = pt.indexOf('prisma.user.findFirst')
    assert.ok(cooldownIdx > 0 && lookupIdx > cooldownIdx, 'per-email cooldown DB qidiruvidan oldin bo‘lishi kerak')
    assert.match(pt, /maxWait:\s*10_000/)

    assert.match(read('lib/pochta.js'), /AbortSignal\.timeout\(10_000\)/)
    assert.match(read('app/api/ovoz/route.js'), /AbortSignal\.timeout\(8_000\)/)

    const nazHolat = read('app/api/nazorat/holat/route.js')
    const nazYakun = read('app/api/nazorat/yakunlash/route.js')
    assert.match(nazHolat, /await tezlikOshdimiDb\(/)
    assert.doesNotMatch(nazHolat, /\btezlikOshdimi\(/)
    assert.match(nazYakun, /await tezlikOshdimiDb\(/)
    assert.match(nazYakun, /maxWait:\s*10_000/)
  })

  test('Wave 3: Pazl/Krossvord kunlik burst limiti, Yozma taymer, Doska/Video/Auth/Ustoz/Hamkor/Admin himoyalari', () => {
    const pazl = read('app/api/ilova/kurs/arena-pazl/route.js')
    const cw = read('app/api/ilova/kurs/arena-krossvord/route.js')
    assert.match(pazl, /PAZL_KUNLIK_MAX = 8/)
    assert.match(pazl, /maxWait:\s*10_000/)
    assert.match(cw, /CW_KUNLIK_MAX = 8/)
    assert.match(cw, /maxWait:\s*10_000/)

    const yozma = read('app/api/testlar/yozma/[id]/route.js')
    assert.match(yozma, /imtihonBoshlanish\.upsert/)
    assert.match(yozma, /imtihonBoshlanish\.findUnique/)
    assert.match(yozma, /imtihonBoshlanish\.deleteMany/)

    assert.match(read('app/api/doska/jang/route.js'), /doska_jang_join:/)
    assert.match(read('app/api/video/track/route.js'), /doskaBloklaJavob/)
    assert.match(read('app/api/auth/change-password/route.js'), /isBanned/)

    const ochiqDars = read('app/api/ustoz/ochiq-dars/route.js')
    assert.match(ochiqDars, /isAdminRole\(/)
    assert.doesNotMatch(ochiqDars, /x-forwarded-host/)

    const qidiruv = read('app/api/ustoz/talaba/qidiruv/route.js')
    assert.match(qidiruv, /notIn:\s*\['admin', 'superadmin'/)
    assert.match(qidiruv, /tezlikOshdimiDb/)
    assert.match(qidiruv, /isBanned/)

    const obuna = read('app/api/kanallar/[slug]/obuna/route.js')
    assert.match(obuna, /createMany\(/)
    assert.match(obuna, /skipDuplicates:\s*true/)
    assert.match(obuna, /yaratildi\.count === 1/)

    const friendsReq = read('app/api/friends/request/route.js')
    assert.match(friendsReq, /friends_req:/)
    assert.match(friendsReq, /korinadimi\(maxfiylikTozala\(receiver\.privacySettings\)/)

    assert.match(read('app/api/profil/ustozlarim/route.js'), /ustozlarim_post:/)
    assert.match(read('app/api/profil/export/route.js'), /profil_export:/)
    assert.match(read('app/api/sertifikat/[certId]/route.js'), /sertifikat_verify:/)

    assert.match(read('app/api/hamkor/kanal/route.js'), /xavfsizPublicHavola/)
    assert.match(read('app/api/hamkor/postlar/route.js'), /15_000/)
    assert.match(read('app/api/hamkor/postlar/route.js'), /xavfsizPublicHavola/)
    assert.match(read('app/api/ustoz-profil/route.js'), /xavfsizPublicHavola/)
    assert.match(read('app/api/ustoz-profil/route.js'), /32_768/)
    assert.match(read('app/api/admin/ilova-kurs/masala/route.js'), /fullName:\s*'O‘quvchi'/)
    assert.match(read('app/api/admin/ilova-kurs/masala/route.js'), /username:\s*null/)
    assert.match(read('app/api/admin/quizzes/route.js'), /Math\.min\(100,/)
    assert.match(read('app/api/admin/mavsumiyhamkor/route.js'), /xavfsizPublicHavola/)
  })

  test('Wave 3: Ommaviy, mobil, ijtimoiy va hamkor API larida 500 javobda xom error.message sizib chiqmaydi', () => {
    const cleanRoutes = [
      'app/api/quotes/route.js',
      'app/api/quiz/bank/route.js',
      'app/api/mobile/certificates/route.js',
      'app/api/mobile/home/route.js',
      'app/api/mobile/quiz/categories/route.js',
      'app/api/mobile/quiz/questions/route.js',
      'app/api/mobile/reactions/route.js',
      'app/api/mobile/reactions/[id]/route.js',
      'app/api/kanallar/route.js',
      'app/api/kanallar/[slug]/route.js',
      'app/api/kanallar/[slug]/obuna/route.js',
      'app/api/hamkorlik/[slug]/route.js',
      'app/api/testlar/yozma/route.js',
      'app/api/testlar/yozma/[id]/route.js',
      'app/api/ustoz/fayl/route.js',
      'app/api/video/track/route.js',
      'app/api/sertifikat/[certId]/route.js',
      'app/api/admin/quizzes/route.js',
      'app/api/admin/mavsumiyhamkor/route.js',
    ]
    for (const rel of cleanRoutes) {
      const src = read(rel)
      assert.doesNotMatch(
        src,
        /error\.message/,
        `${rel} ichida xom error.message qolgan`,
      )
    }

    // hamkor/* faqat KanalXatosi (4xx) uchun error.message qaytaradi, 500 bloklarida esa 'Server xatosi'
    for (const rel of [
      'app/api/hamkor/kanal/route.js',
      'app/api/hamkor/postlar/route.js',
      'app/api/hamkor/videolar/route.js',
    ]) {
      const src = read(rel)
      assert.doesNotMatch(
        src,
        /error:\s*error\.message[^}\n]*\}\s*,\s*\{\s*status:\s*500/,
        `${rel} 500 javobida xom error.message qolgan`,
      )
    }
  })
})
