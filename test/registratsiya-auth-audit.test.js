// test/registratsiya-auth-audit.test.js
// Bosqich 2.15: Registratsiya va autentifikatsiya chuqur auditi (36 ta topilma) regressiya testlari
import test, { describe } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  BAND_USERNAMELAR,
  PAROL_MAX,
  PAROL_MIN,
  emailniTekshir,
  korinmasBelgilarniTozala,
  parolniTekshir,
  tozaIsmTekshir,
  usernameTekshir,
} from '../lib/auth-tekshiruv.js'
import {
  cookieOl,
  mijozKalitMosmi,
  mijozKalitXesh,
  mijozKalitYarat,
} from '../lib/auth-mijoz-kalit.js'
import { doskaApiRuxsatmi } from '../lib/doska-himoya.js'
import {
  hisobniBogla,
  parolIzi,
  sessiyaYangilaTokenTekshir,
  sessiyaYangilaTokenYarat,
  sessiyaYaroqlimi,
} from '../lib/auth-sessiya.js'
import { keshdanProfilniOl, profilKeshniSaqla, profilKeshniTozala, sessiondanZahiraProfil } from '../lib/profil-kesh.js'
import { parolTiklashXati, tasdiqXati } from '../lib/pochta.js'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const oqi = (nisbiy) => fs.readFileSync(path.join(ROOT, nisbiy), 'utf8')

describe('Bosqich 2.15 — Registratsiya va Auth xavfsizligi regressiya testlari', () => {
  test('K-1: hisobniBogla tasdiqlanmagan hisobni egallaganda Telegram/Doska/Ilova/Push boglanishlarini tozalaydi', async () => {
    const ochirilganlar = []
    const hisob = { id: 'u-pre-ato', password: 'eski', emailVerified: null, sessiyaVersiya: 1 }
    const tx = {
      account: { upsert: async ({ create }) => create },
      user: {
        updateMany: async ({ where, data }) => {
          assert.equal(where.emailVerified, null)
          assert.equal(data.parolOrnatilgan, false)
          assert.deepEqual(data.sessiyaVersiya, { increment: 1 })
          Object.assign(hisob, { password: data.password, emailVerified: data.emailVerified })
          return { count: 1 }
        },
      },
      telegramUlanish: { deleteMany: async (q) => { ochirilganlar.push(['telegramUlanish', q.where.userId]) } },
      telegramKod: { deleteMany: async (q) => { ochirilganlar.push(['telegramKod', q.where.userId]) } },
      ilovaKirishKod: { deleteMany: async (q) => { ochirilganlar.push(['ilovaKirishKod', q.where.userId]) } },
      doskaSessiya: { deleteMany: async (q) => { ochirilganlar.push(['doskaSessiya', q.where.userId]) } },
      ilovaPushObuna: { deleteMany: async (q) => { ochirilganlar.push(['ilovaPushObuna', q.where.userId]) } },
      emailTasdiq: { deleteMany: async (q) => { ochirilganlar.push(['emailTasdiq', q.where.userId]) } },
    }
    const db = {
      user: { findUnique: async () => hisob },
      $transaction: (fn) => fn(tx),
    }

    await hisobniBogla(db, { userId: 'u-pre-ato', provider: 'google', providerAccountId: 'g-1', type: 'oauth' }, async () => 'yangi-hash')

    const jadvallar = ochirilganlar.map(([nom]) => nom)
    assert.ok(jadvallar.includes('telegramUlanish'))
    assert.ok(jadvallar.includes('doskaSessiya'))
    assert.ok(jadvallar.includes('ilovaKirishKod'))
    assert.ok(jadvallar.includes('ilovaPushObuna'))
  })

  test('K-3: mijozKalit channel-binding cookie yaratish, ajratish va tekshirish', () => {
    const { kalit, xesh } = mijozKalitYarat()
    assert.equal(xesh, mijozKalitXesh(kalit))
    assert.equal(mijozKalitMosmi(xesh, kalit), true)
    assert.equal(mijozKalitMosmi(xesh, 'begona-kalit'), false)
    assert.equal(mijozKalitMosmi(xesh, null), false)
    assert.equal(mijozKalitMosmi(null, null), true)

    const mockReq = { headers: { cookie: `a=1; jda_doska_kalit=${encodeURIComponent(kalit)}; b=2` } }
    assert.equal(cookieOl(mockReq, 'jda_doska_kalit'), kalit)
  })

  test('K-5: doskaApiRuxsatmi shaxsiy chat, IP loglar, hamkor, dostlar va parol oqimlarini bloklaydi', () => {
    assert.equal(doskaApiRuxsatmi('/api/chat', 'GET'), false)
    assert.equal(doskaApiRuxsatmi('/api/chat/abc', 'POST'), false)
    assert.equal(doskaApiRuxsatmi('/api/profil/loglar', 'GET'), false)
    assert.equal(doskaApiRuxsatmi('/api/hamkor/postlar', 'POST'), false)
    assert.equal(doskaApiRuxsatmi('/api/friends', 'DELETE'), false)
    assert.equal(doskaApiRuxsatmi('/api/auth/change-password', 'POST'), false)
    assert.equal(doskaApiRuxsatmi('/api/auth/parol-tiklash', 'POST'), false)
    assert.equal(doskaApiRuxsatmi('/api/doska', 'GET'), true)
    assert.equal(doskaApiRuxsatmi('/api/auth/session', 'GET'), true)
    assert.equal(doskaApiRuxsatmi('/api/reactions', 'GET'), true)
  })

  test('K-6 va PAST #3: keshdanProfilniOl(null) begona keshni qaytarmaydi va zahira profil emailVerified: true qilmaydi', () => {
    profilKeshniTozala()
    profilKeshniSaqla({ user: { id: 'u-A', username: 'anvar', email: 'anvar@test.uz' } }, { id: 'u-A' })
    assert.equal(keshdanProfilniOl(null), null)
    assert.equal(keshdanProfilniOl({ id: 'u-A' })?.user?.username, 'anvar')
    assert.equal(keshdanProfilniOl({ id: 'u-B', username: 'sardor' })?.user?.username, 'sardor')
    assert.equal(sessiondanZahiraProfil({ id: 'u-B', username: 'sardor' })?.user?.emailVerified, null)
    profilKeshniTozala()
  })

  test('Y-6 va Y-7: sessiyaVersiya va imzolangan sessiyaYangilaToken to‘g‘ri ishlaydi', () => {
    process.env.NEXTAUTH_SECRET = process.env.NEXTAUTH_SECRET || 'test-secret-jda-kimyo-2026-xavfsiz'
    const iz = parolIzi('hash-1')
    assert.equal(sessiyaYaroqlimi(iz, 1000, { password: 'hash-1', emailVerified: new Date(), sessiyaVersiya: 2 }, 1), false)
    assert.equal(sessiyaYaroqlimi(iz, 1000, { password: 'hash-1', emailVerified: new Date(), sessiyaVersiya: 2 }, 2), true)
    assert.equal(sessiyaYaroqlimi(undefined, 1000, { password: 'hash-1', emailVerified: null, sessiyaVersiya: 2 }), false)

    const token = sessiyaYangilaTokenYarat({ userId: 'u1', iz, versiya: 3 })
    assert.deepEqual(sessiyaYangilaTokenTekshir(token, 'u1'), { userId: 'u1', iz, versiya: 3 })
    assert.equal(sessiyaYangilaTokenTekshir(token, 'u2'), null)
    assert.equal(sessiyaYangilaTokenTekshir(`${token}tampered`, 'u1'), null)
  })

  test('Y-11, O-2 va PAST-1: yagona parol (8..72 bayt), reserved username va zero-width belgi filtri', () => {
    assert.equal(PAROL_MIN, 8)
    assert.equal(PAROL_MAX, 72)
    assert.equal(parolniTekshir('1234567').ok, false)
    assert.equal(parolniTekshir('        ').ok, false)
    assert.equal(parolniTekshir('a'.repeat(73)).ok, false)
    assert.equal(parolniTekshir('Ж'.repeat(37)).ok, false) // 74 UTF-8 bayt > 72
    assert.equal(parolniTekshir('Kimyo2026!').ok, true)

    assert.equal(BAND_USERNAMELAR.has('admin'), true)
    assert.equal(usernameTekshir('admin').ok, false)
    assert.equal(usernameTekshir('...').ok, false)
    assert.equal(usernameTekshir('___').ok, false)
    assert.equal(usernameTekshir('ali..val').ok, false)
    assert.equal(usernameTekshir('.ali').ok, false)
    assert.equal(usernameTekshir('Ali_07').ok, true)
    assert.equal(usernameTekshir('Ali_07').qiymat, 'ali_07')

    // Zero-width belgilar bir martalik pochta blokini aylanib o'tolmasligi shart
    assert.equal(korinmasBelgilarniTozala('a\u200bb\u202ec'), 'abc')
    assert.equal(emailniTekshir('test@yop\u200bmail.com').ok, false)
    assert.equal(emailniTekshir('x@telegram.\u200bjdakimyo.uz').ok, false)
    assert.equal(tozaIsmTekshir('\u200b\u202e ').ok, false)
  })

  test('K-2, O-1, PAST-2: Telegram 2-bosqichli tasdiq, Cron amalQiladi va pochta matnlari tasdiqlandi', () => {
    const webhookKod = oqi('app/api/telegram/webhook/route.js')
    assert.match(webhookKod, /ilovaTelegramTaklifYubor/)
    assert.match(webhookKod, /sayt:ilova_kirish:/)

    const cronKod = oqi('lib/cron-ishlar.js')
    assert.match(cronKod, /emailTasdiq\?\.deleteMany\?\.\(\{\s*where:\s*\{\s*amalQiladi:/)
    assert.match(cronKod, /parolTiklashKod\?\.deleteMany\?\.\(\{\s*where:\s*\{\s*amalQiladi:/)
    assert.match(cronKod, /tugaydi:\s*null,\s*amalQiladi:/)

    const tasdiq = tasdiqXati({ ism: 'Ali', kod: '123456' })
    assert.doesNotMatch(tasdiq.matn, /hech qanday hisob ochilmaydi/)
    const tiklash = parolTiklashXati({ ism: 'Ali', kod: '654321' })
    assert.match(tiklash.mavzu, /654321/)
    assert.match(tiklash.html, /654321/)

    const skanerKod = oqi('app/ilova/kurs/IlovaQrSkanerModal.jsx')
    assert.match(skanerKod, /tasdiq_kutish/)
    assert.match(skanerKod, /Ruxsat berish/)

    const proxyKod = oqi('proxy.js')
    assert.match(proxyKod, /doskaApiRuxsatmi/)
  })

  test('Telegram ulanish auditi (1..8): phishing pre-fill yo‘q, 2-bosqichli @username tasdiq, rate-limit va 8-belgili kod', () => {
    const sahifaKod = oqi('app/profil/telegram/page.js')
    assert.doesNotMatch(sahifaKod, /sp\?\.kod/)
    assert.doesNotMatch(sahifaKod, /boshlangichKod/)

    const ulashApi = oqi('app/api/telegram/ulash/route.js')
    assert.match(ulashApi, /tasdiqKerak:\s*true/)
    assert.match(ulashApi, /tasdiqlandi !== true/)
    assert.match(ulashApi, /faqatTelegramHisob/)
    assert.match(ulashApi, /ilovaKirishKod[\s\S]*?holat:\s*'bekor'/)

    const ulashUi = oqi('components/TelegramUlash.jsx')
    assert.match(ulashUi, /tasdiqKutilmoqda/)
    assert.match(ulashUi, /faqatTelegramHisob/)

    const webhookKod = oqi('app/api/telegram/webhook/route.js')
    assert.match(webhookKod, /tasodifiyKod\(ALIFBO,\s*8\)/)
    assert.match(webhookKod, /tg-webhook-kod:/)
    assert.match(webhookKod, /tg-webhook-bogla:/)
    assert.match(webhookKod, /chat\?\.type && chat\.type !== 'private'/)
    assert.match(webhookKod, /TELEGRAM_ULANDI/)
    assert.match(webhookKod, /TELEGRAM_UZILDI/)

    const profilModal = oqi('app/ilova/kurs/IlovaProfilModalVaTelegram.jsx')
    assert.match(profilModal, /href="\/profil\/telegram\?qaytish=ilova"[\s\S]*?user\.telegramUlanish\.username/)
  })
})
