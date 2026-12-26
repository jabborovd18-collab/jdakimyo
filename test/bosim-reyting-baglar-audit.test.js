// test/bosim-reyting-baglar-audit.test.js
// Kuchli bosim, Reyting/LP/Maxfiylik va Kutilmagan baglar auditi regressiya testlari.
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'

process.env.NEXTAUTH_SECRET = process.env.NEXTAUTH_SECRET || 'jda-test-secret-0123456789abcdef'

import { sirliTokenYarat, sirliTokenTekshir } from '../lib/ilova-sirli-element.js'
import { prismaUlanishManzili } from '../lib/prisma-manzil.js'
import { kimyoMatnniLatexga } from '../lib/kimyo-matn-format.js'
import { arenaLpQosh } from '../lib/ilova-arena-lp.js'
import { toshkentUtcKun } from '../lib/faoliyat.js'
import { xavfsizHref, xavfsizHttpUrl, xavfsizHavolaRoyxatiTekshir } from '../lib/xavfsiz-havola.js'
import { quizNarxi, taqdimotNarxi } from '../lib/bot-tanga.js'
import { oflaynKalit } from '../lib/ilova-audio-kesh.js'

const ROOT = process.cwd()
const oqi = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8')

describe('Bosim, Reyting va Kutilmagan baglar auditi — regressiya', () => {
  it('Sirli element tokeni AES-256-GCM bilan shifrlanadi (atob bilan javob o‘qilmaydi)', () => {
    const token = sirliTokenYarat({ userId: 'u-1', z: 79, opts: [79, 47, 29, 26], ishoraSoni: 1 })
    assert.ok(token.startsWith('v3.'), 'v3 shifrlangan format bo‘lishi kerak')
    const parts = token.split('.')
    assert.equal(parts.length, 4)
    // Hech bir bo'lakda ochiq JSON/javob yo'q
    for (const p of parts.slice(1)) {
      const dec = Buffer.from(p, 'base64url').toString('utf8')
      assert.equal(dec.includes('"z":79'), false)
      assert.equal(dec.includes('u-1'), false)
    }
    const ok = sirliTokenTekshir(token, 'u-1')
    assert.equal(ok.ok, true)
    assert.equal(ok.z, 79)
    assert.ok(ok.rid && ok.rid.length >= 6)
    // Boshqa foydalanuvchi rad etiladi
    assert.equal(sirliTokenTekshir(token, 'u-2').ok, false)
    // Eski shifrlanmagan v2 token rad etiladi
    assert.equal(sirliTokenTekshir('eyJ1IjoidS0xIn0.fake', 'u-1').ok, false)
  })

  it('arenaLpQosh createMany(skipDuplicates) ishlatadi va !takroriy kunlikLp ni ustidan yozmaydi', async () => {
    let createManyCalled = 0
    let updateData = null
    const tx = {
      ilovaArenaProfil: {
        upsert: async () => ({
          id: 'p1',
          userId: 'u1',
          jamiLp: 5,
          mavsumLp: 5,
          mavsumKod: '2026-12',
          ligaKod: 'bronza',
          kunlikLp: 7,
          kunlikSana: '2026-12-20',
        }),
        update: async ({ data }) => {
          updateData = data
          return {
            id: 'p1',
            userId: 'u1',
            jamiLp: 6,
            mavsumLp: 6,
            mavsumKod: '2026-12',
            ligaKod: 'bronza',
            kunlikLp: 7,
            kunlikSana: '2026-12-20',
          }
        },
      },
      ilovaArenaLpJurnal: {
        findUnique: async () => null,
        createMany: async () => {
          createManyCalled += 1
          return { count: 1 }
        },
      },
    }
    const res = await arenaLpQosh(tx, {
      userId: 'u1',
      oyin: 'redox',
      sabab: 'oyin_yakun',
      miqdor: 1,
      takroriy: false,
      noyobKalit: 'u1:redox:r1',
      hozir: new Date('2026-12-20T09:00:00Z'),
    })
    assert.equal(createManyCalled, 1)
    assert.equal(res.qoshildi, 1)
    assert.equal('kunlikLp' in updateData, false, '!takroriy bugungi kunlikLp ni ustidan yozmasligi kerak')
  })

  it('prismaUlanishManzili production muhitda ham connection_limit qo‘yadi', () => {
    const prodUrl = prismaUlanishManzili('postgresql://u:p@ep-test.aws.neon.tech/neondb?sslmode=require', {
      isDev: false,
    })
    const parsed = new URL(prodUrl)
    assert.equal(parsed.searchParams.get('connection_limit'), '5')
    assert.equal(parsed.searchParams.get('pool_timeout'), '30')
  })

  it('missiyaKuni Toshkent (UTC+5) kalendar sanasini ishlatadi (UTC 19:00 = Toshkent 00:00)', () => {
    const yarimTunToshkent = new Date('2026-12-20T19:00:00Z') // 2026-12-21 00:00 Tashkent
    assert.equal(toshkentUtcKun(yarimTunToshkent).toISOString().slice(0, 10), '2026-12-21')
    const missionsSrc = oqi('lib/missions.js')
    assert.match(missionsSrc, /export function missiyaKuni\(hozir = new Date\(\)\)\s*\{\s*return toshkentUtcKun\(hozir\)/)
    assert.match(missionsSrc, /totalPoints:\s*\{\s*increment:\s*mission\.xpReward\s*\}/)
    assert.match(missionsSrc, /FOR UPDATE/)
  })

  it('Unicode indeksli organik formulalar yirtilmasdan to‘liq \\ce{...} bo‘lib formatlanadi', () => {
    assert.equal(kimyoMatnniLatexga('CH₂=CH–CH₃'), '$\\ce{CH2=CH-CH3}$')
    assert.equal(kimyoMatnniLatexga('CH₃–CH=CH–CH₃'), '$\\ce{CH3-CH=CH-CH3}$')
    assert.equal(kimyoMatnniLatexga('C₆H₅–CH=CH₂'), '$\\ce{C6H5-CH=CH2}$')
    assert.equal(kimyoMatnniLatexga('CH₂=CH–Cl'), '$\\ce{CH2=CH-Cl}$')
  })

  it('Maxfiylik, cron, rate-limit va mijoz himoyalari kodda saqlangan', () => {
    const reyting = oqi('app/api/ilova/kurs/reyting/route.js')
    assert.match(reyting, /oltinchiNomzod:\s*_omitted/)

    const xatchop = oqi('app/api/ilova/kurs/audio/xatchop/route.js')
    assert.equal(xatchop.includes('cheklov?.oshdi'), false)
    assert.match(xatchop, /if\s*\(cheklov\)/)

    const audio = oqi('app/api/ilova/kurs/audio/route.js')
    assert.equal(audio.includes('hozirMs - 300_000'), false)
    assert.match(audio, /hozirMs - 15_000/)
    assert.match(audio, /mavjud\?\.updatedAt/)
    assert.match(audio, /!isAdminRole\(dbUser\.role\)/)

    const profil = oqi('app/api/ilova/kurs/profil/route.js')
    assert.match(profil, /Elektron doskada profilni tahrirlab bo‘lmaydi/)

    const yangiKun = oqi('app/api/cron/yangi-kun/route.js')
    assert.match(yangiKun, /haftalikniTozala/)
    assert.match(yangiKun, /oylikniTozala/)
    assert.match(yangiKun, /eskiSorovLimitlarniTozala/)

    const testEkran = oqi('app/ilova/kurs/IlovaTestEkrani.jsx')
    assert.match(testEkran, /pagehide/)
    assert.match(testEkran, /avtoYakunXato/)
    assert.match(testEkran, /data\?\.yakunlandi && data\?\.baho/)

    const duelEkran = oqi('app/ilova/kurs/IlovaDuelJangEkrani.jsx')
    assert.match(duelEkran, /el\.complete && el\.naturalWidth > 0/)
    assert.match(duelEkran, /!variant\.matn && rasm === 'kutish'/)

    const boyitilgan = oqi('components/BoyitilganMatn.jsx')
    assert.equal(/\(\?<[=!]/.test(boyitilgan), false, 'BoyitilganMatn.jsx da iOS Safari < 16.4 ni qulatuvchi lookbehind regex bo‘lmasligi kerak')
    assert.match(boyitilgan, /inlineBolaklargaAjrat/)

    const kimyoFormat = oqi('lib/kimyo-matn-format.js')
    assert.equal(/\(\?<[=!]/.test(kimyoFormat), false, 'kimyo-matn-format.js da lookbehind regex bo‘lmasligi kerak')

    const schema = oqi('prisma/schema.prisma')
    assert.match(schema, /@@index\(\[isBanned, role, stars\(sort: Desc\), totalPoints\(sort: Desc\), id\]\)/)
    assert.match(schema, /@@index\(\[userId, oyin, yaratilganAt\(sort: Desc\)\]\)/)
    assert.match(schema, /model KursAudioTinglash[\s\S]*updatedAt\s+DateTime/)
    assert.match(schema, /model Certificate[\s\S]*userId\s+String\?[\s\S]*onDelete:\s*SetNull/)
    assert.match(schema, /model AuditLog[\s\S]*adminId\s+String\?[\s\S]*onDelete:\s*SetNull/)
  })

  it('Bosqich 2.14: XSS URL filtri, bot tanga chegarasi, SW oflayn audio va xavfsizlik tuzatishlari', () => {
    // Stored XSS himoyasi
    assert.equal(xavfsizHref('javascript:alert(1)'), '')
    assert.equal(xavfsizHref('data:text/html,<script>alert(1)</script>'), '')
    assert.equal(xavfsizHref('//evil.com/x'), '')
    assert.equal(xavfsizHref('/profil/123'), '/profil/123')
    assert.equal(xavfsizHttpUrl('https://example.com/a.pdf'), 'https://example.com/a.pdf')
    assert.equal(xavfsizHttpUrl('/relative'), '')
    assert.equal(xavfsizHavolaRoyxatiTekshir([{ url: 'javascript:alert(1)' }]).ok, false)
    assert.equal(xavfsizHavolaRoyxatiTekshir([{ url: 'https://blob.vercel-storage.com/a.pdf', name: 'a.pdf' }]).ok, true)

    // Bot tanga validatsiyasi (NaN, manfiy, kasr va cheksiz sonlar rad etiladi)
    assert.equal(quizNarxi(-5), 0)
    assert.equal(quizNarxi(1.5), 0)
    assert.equal(quizNarxi(99999), 0)
    assert.equal(quizNarxi(10), 20)
    assert.equal(taqdimotNarxi(Infinity), 0)
    assert.equal(taqdimotNarxi(10), 40)

    // Audio oflayn kalit normalizatsiyasi
    assert.equal(oflaynKalit('a1', ''), 'a1:standart')
    assert.equal(oflaynKalit('a1', 'Aziza'), 'a1:aziza')

    // Service Worker oflayn audiokitob keshini o'chirmaydi va ignoreSearch ishlatadi
    const sw = oqi('public/ilova-sw.js')
    assert.match(sw, /!k\.startsWith\('jda-audio-offline-'\)/)
    assert.match(sw, /ignoreSearch:\s*true/)

    // Parol xeshi sizishi, self-enroll IDOR, repititor backdoor va cron idempotentlik yopilgan
    const ustozTalaba = oqi('app/api/ustoz/talaba/route.js')
    assert.equal(ustozTalaba.includes('student: true'), false)
    assert.match(ustozTalaba, /SAFE_STUDENT_SELECT/)

    const ustozlarim = oqi('app/api/profil/ustozlarim/route.js')
    assert.match(ustozlarim, /talaba_sorov/)

    const repititor = oqi('app/api/repititorlar/route.js')
    assert.equal(repititor.includes('343229943'), false)

    const cronIsh = oqi('lib/cron-ishlar.js')
    assert.match(cronIsh, /cronBirMartaQulf/)
    assert.match(cronIsh, /muddatiOtganQatorlarniTozala/)

    const ghWorkflow = oqi('.github/workflows/ilova-kechki-eslatma.yml')
    assert.match(ghWorkflow, /exit 1/)

    const ilovaLayout = oqi('app/ilova/layout.js')
    assert.match(ilovaLayout, /--font-dm-sans/)
    assert.match(ilovaLayout, /--font-syne/)
    assert.equal(ilovaLayout.includes('--font-inter'), false)

    const nextCfg = oqi('next.config.mjs')
    assert.match(nextCfg, /Content-Security-Policy/)
    assert.match(nextCfg, /Strict-Transport-Security/)
  })
})
