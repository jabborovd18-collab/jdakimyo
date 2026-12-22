// lib/ip-cheklov.js
//
// IP bo'yicha tezlik cheklovi — hisob ochish, kirish va tasdiqlash
// xatini qayta yuborish uchun.
//
// NEGA KERAK EDI. Hisob bo'yicha to'siq bor edi (`lib/credentials.js`),
// lekin IP bo'yicha yo'q. Ya'ni bitta kompyuterdan:
//   - istalgancha yangi hisob ochish mumkin edi va HAR BIRI xat
//     yuborardi — Resend kvotasini yoqib yuborishning eng oson yo'li;
//   - ko'p hisobni ketma-ket sinash mumkin edi: har biriga besh
//     urinish, to'silgach keyingisiga o'tish.
//
// NEGA UPSTASH/REDIS EMAS. Yangi tashqi xizmat, yangi kalit, yangi
// to'lov va nosozlikning yangi manbai. Bu yerdagi yuk kichik (kuniga
// bir necha yuz so'rov), Postgres uni sezmaydi ham.
//
// CHEKLOV ANIQ EMAS va shunday bo'lishi kerak. Bir vaqtda kelgan ikki
// so'rov ikkalasi ham o'tib ketishi mumkin (o'qish va yozish orasida
// tranzaksiya yo'q). Bu muhim emas: maqsad yuzlab so'rovni to'sish,
// bittasini ham qo'ymaslik emas. Tranzaksiya qo'ysak, har login uchun
// qulf olardik.
import { isIP } from 'node:net'
import { randomBytes } from 'node:crypto'
import { prisma } from './prisma'

/**
 * CHEGARALAR MAKTABNI HISOBGA OLADI.
 *
 * Bitta maktab yoki universitetning butun sinfi tashqaridan BITTA IP
 * bo'lib ko'rinadi (NAT). Chegara tor bo'lsa, 30 kishilik guruh birga
 * ro'yxatdan o'tganda oxirgilari to'silib qolardi — ya'ni himoya
 * haqiqiy foydalanuvchini yo'qotardi. Shuning uchun raqamlar keng
 * olingan: maqsad — bitta skript yuzlab hisob ochishini to'sish,
 * sinfni emas.
 *
 * `oyna` — soniyada. Oyna to'lgach sanoq o'zi noldan boshlanadi.
 */
const QOIDALAR = {
  // Hisob yaratish. Ikki oyna: qisqasi to'p-to'p urinishni, uzuni
  // kun davomida sekin yig'ishni to'sadi.
  royxat: [
    { nom: 'soat', oyna: 60 * 60, chegara: 25 },
    { nom: 'kun', oyna: 24 * 60 * 60, chegara: 60 },
  ],
  // Ro'yxatdan o'tishda dublikat email/username enumeratsiyasini cheklash
  royxat_tekshir: [
    { nom: 'chorak', oyna: 15 * 60, chegara: 30 },
  ],
  // Parol tiklash / o'rnatish kodi so'rovlari
  parol_tiklash: [
    { nom: 'soat', oyna: 60 * 60, chegara: 10 },
  ],
  // FAQAT MUVAFFAQIYATSIZ urinishlar sanaladi. Muvaffaqiyatli kirish
  // sanoqqa tegmaydi — aks holda ertalab birga kirgan sinf o'zi
  // o'zini to'sib qo'yardi.
  kirish: [
    { nom: 'chorak', oyna: 15 * 60, chegara: 40 },
  ],
  // Tasdiqlash kodini qayta yuborish. Har biri haqiqiy xat, ya'ni
  // to'g'ridan-to'g'ri Resend kvotasi.
  kod: [
    { nom: 'soat', oyna: 60 * 60, chegara: 15 },
  ],
  // Botdan olingan ulanish kodini kiritish. Kod olti belgi va ikki
  // daqiqa yashaydi — taxmin qilish deyarli imkonsiz, LEKIN himoya
  // shu yerda bo'lishi kerak: kodning o'zida urinishlarni sanab
  // bo'lmaydi, chunki noto'g'ri kod bo'yicha hech qanday yozuv
  // topilmaydi va sanaydigan joy yo'q.
  tgkod: [
    { nom: 'chorak', oyna: 15 * 60, chegara: 20 },
  ],
  // Elektron doskada login QR yaratish: auditoriya yangilab turishi
  // mumkin, lekin avtomatik baza to'ldirishni to'xtatamiz.
  doskaqr: [
    { nom: 'daqiqa', oyna: 60, chegara: 25 },
    { nom: 'soat', oyna: 60 * 60, chegara: 120 },
  ],
  // Ustoz yopiq test kodi (brute-force ni cheklaydi).
  ustozkod: [
    { nom: 'chorak', oyna: 15 * 60, chegara: 15 },
  ],
  // 1-chorak yakuniy nazorati kirish kodi: bitta IP'dan 10 daqiqada ko'pi bilan 10 ta xato urinish.
  nazoratkod: [
    { nom: 'ondaqiqa', oyna: 10 * 60, chegara: 10 },
  ],
  // /ilova/kurs pochta OTP kodi va Telegram kirish tokeni yaratish cheklovlari (maktab NAT hisobga olingan).
  ilova_email: [
    { nom: 'soat', oyna: 60 * 60, chegara: 40 },
  ],
  ilova_tg: [
    { nom: 'chorak', oyna: 15 * 60, chegara: 80 },
  ],
  ilova_qr: [
    { nom: 'daqiqa', oyna: 60, chegara: 20 },
    { nom: 'soat', oyna: 60 * 60, chegara: 80 },
  ],
  ilova_qr_tasdiq: [
    { nom: 'chorak', oyna: 15 * 60, chegara: 10 },
  ],
}

/**
 * So'rov kelgan IP.
 *
 * SARLAVHALAR TARTIBI MUHIM. `x-forwarded-for` ni MIJOZNING O'ZI ham
 * yubora oladi — u shunchaki oddiy HTTP sarlavhasi. Agar birinchi
 * bo'lib shuni o'qisak, skript har so'rovda boshqa soxta IP yozib,
 * butun cheklovni bir qatorda aylanib o'tardi. Shuning uchun avval
 * Vercel o'zi qo'yadigan va mijoz almashtira olmaydigan sarlavhalarga
 * qaraymiz, `x-forwarded-for` esa eng oxirgi chora.
 *
 * (Loyihaning boshqa joylarida — qaydnoma, maqola statistikasi —
 * to'g'ridan-to'g'ri `x-forwarded-for` o'qiladi. U yerda IP faqat
 * ma'lumot uchun, bu yerda esa himoya asosi.)
 *
 * Manba har xil bo'lishi mumkin: App Router'da `Request`, NextAuth
 * `authorize(credentials, req)` da esa `headers` oddiy obyekt.
 *
 * @returns {string|null} topilmasa null
 */
function ipniNormallashtir(xom) {
  if (!xom) return null
  let s = String(xom).trim()
  if (!s || s.length > 64) return null
  if (s.startsWith('[') && s.includes(']')) {
    s = s.slice(1, s.indexOf(']'))
  } else if (/^\d+\.\d+\.\d+\.\d+:\d+$/.test(s)) {
    s = s.slice(0, s.lastIndexOf(':'))
  }
  if (s.startsWith('::ffff:')) {
    const v4 = s.slice(7)
    if (isIP(v4) === 4) return v4
  }
  return isIP(s) ? s : null
}

export function soravchiIp(manba) {
  const h = manba?.headers || manba
  if (!h) return null

  const olish = typeof h.get === 'function'
    ? (nom) => h.get(nom)
    : (nom) => h[nom] || h[nom.toLowerCase()]

  // Vercel muhitida x-vercel-forwarded-for platforma tomonidan qo'yiladi va soxtalashtirib bo'lmaydi.
  // Boshqa muhitlarda x-real-ip, keyin x-forwarded-for olinadi; har bir qiymat net.isIP() bilan tekshiriladi.
  const sarlavhalar = process.env.VERCEL
    ? ['x-vercel-forwarded-for', 'x-real-ip', 'x-forwarded-for']
    : ['x-real-ip', 'x-forwarded-for', 'x-vercel-forwarded-for']

  for (const nom of sarlavhalar) {
    const qiymat = olish(nom)
    if (!qiymat) continue
    const qismlar = String(qiymat).split(',').map((q) => q.trim()).filter(Boolean)
    // x-forwarded-for da proxy qo'shgan oxirgi ishonchli nuqta yoki birinchi yaroqli IP
    const nomzodlar = nom === 'x-forwarded-for' && process.env.VERCEL ? [...qismlar].reverse() : qismlar
    for (const q of nomzodlar) {
      const toza = ipniNormallashtir(q)
      if (toza) return toza
    }
  }

  return null
}

/**
 * Chegaradan oshganmi — SANOQQA TEGMAYDI.
 *
 * Tekshirish va qayd qilish ataylab ajratilgan: login'da faqat xato
 * urinish sanaladi, ro'yxatdan o'tishda esa faqat haqiqatan hisob
 * yaratilgani. Bitta funksiya bo'lsa, forma xatosi ham kvotani
 * yeb qo'yardi.
 *
 * @param {'royxat'|'kirish'|'kod'} amal
 * @param {string|null} ip
 * @returns {Promise<{ok: true} | {ok: false, kutish: number}>} kutish — soniyada
 */
export async function chekloqniTekshir(amal, ip) {
  const qoidalar = QOIDALAR[amal]

  // IP topilmasa cheklamaymiz. Vercel'da bu sarlavha doim bor;
  // yo'qolsa hammani bitta "nomalum" chelakka solish butun saytni
  // to'sib qo'yardi — ochiq qolgani xavfsizroq.
  if (!ip || !qoidalar) return { ok: true }

  const endi = Date.now()

  for (const qoida of qoidalar) {
    const yozuv = await prisma.sorovLimit
      .findUnique({ where: { kalit: kalitYasa(amal, qoida.nom, ip) } })
      .catch(() => null)

    if (!yozuv) continue

    // Oyna eskirgan — bu qoida bo'yicha sanoq allaqachon nolga teng
    const otgan = (endi - yozuv.oynaBoshi.getTime()) / 1000
    if (otgan >= qoida.oyna) continue

    if (yozuv.soni >= qoida.chegara) {
      return { ok: false, kutish: Math.ceil(qoida.oyna - otgan) }
    }
  }

  return { ok: true }
}

/**
 * Urinishni sanaydi. Chegarani tekshirmaydi — buni qiluvchi
 * `chekloqniTekshir` bilan oldindan tekshiradi.
 */
export async function urinishniQayd(amal, ip) {
  const qoidalar = QOIDALAR[amal]
  if (!ip || !qoidalar) return

  const endi = new Date()

  for (const qoida of qoidalar) {
    const kalit = kalitYasa(amal, qoida.nom, ip)

    try {
      // Atomar UPSERT: parallel so'rovlar oyna reseti paytida hisoblagichni
      // bir-birining ustidan 1 ga tushirib yubormasligi uchun (YUQORI #9).
      if (typeof prisma.$executeRaw === 'function' && typeof prisma.$connect === 'function') {
        const yangiId = `rl_${randomBytes(12).toString('hex')}`
        const chegaraVaqt = new Date(endi.getTime() - qoida.oyna * 1000)
        await prisma.$executeRaw`
          INSERT INTO "SorovLimit" ("id", "kalit", "soni", "oynaBoshi", "yangilandi")
          VALUES (${yangiId}, ${kalit}, 1, ${endi}, ${endi})
          ON CONFLICT ("kalit") DO UPDATE
          SET
            "soni" = CASE
              WHEN "SorovLimit"."oynaBoshi" <= ${chegaraVaqt} THEN 1
              ELSE "SorovLimit"."soni" + 1
            END,
            "oynaBoshi" = CASE
              WHEN "SorovLimit"."oynaBoshi" <= ${chegaraVaqt} THEN ${endi}
              ELSE "SorovLimit"."oynaBoshi"
            END,
            "yangilandi" = ${endi}
        `
        continue
      }

      const yozuv = await prisma.sorovLimit.findUnique({ where: { kalit } })
      const eskirgan =
        !yozuv || (endi - yozuv.oynaBoshi.getTime()) / 1000 >= qoida.oyna

      if (eskirgan) {
        await prisma.sorovLimit.upsert({
          where: { kalit },
          create: { kalit, soni: 1, oynaBoshi: endi },
          update: { soni: 1, oynaBoshi: endi },
        })
      } else {
        await prisma.sorovLimit.update({
          where: { kalit },
          data: { soni: { increment: 1 } },
        })
      }
    } catch {
      // Sanay olmasak kirishni yoki ro'yxatdan o'tishni to'xtatmaymiz:
      // baza xatosi butun saytni yopib qo'ymasin
    }
  }

  await eskiniTozala()
}

/** `royxat:soat:1.2.3.4` */
function kalitYasa(amal, oynaNomi, ip) {
  return `${amal}:${oynaNomi}:${ip}`
}

/**
 * Eski yozuvlarni o'chiradi.
 *
 * Alohida cron qo'shilmadi: bu yana bitta eskiradigan joy bo'lardi va
 * `vercel.json` da allaqachon to'rtta cron bor. Tozalash arzon, shuning
 * uchun uni qayd qilish paytida yuz martadan bir marta bajaramiz —
 * jadval o'sib ketishi uchun bu yetarli.
 *
 * Eng uzun oyna bir kun, shuning uchun ikki kundan eski yozuv
 * hech kimga kerak emas.
 */
async function eskiniTozala() {
  if (Math.random() >= 0.01) return

  await prisma.sorovLimit
    .deleteMany({
      where: { yangilandi: { lt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000) } },
    })
    .catch(() => {})
}

/**
 * Kutish vaqtini odam o'qiydigan matnga aylantiradi.
 * Soniyada aytish ("847 soniyadan keyin") tushunarsiz.
 */
export function kutishMatni(soniya) {
  if (soniya < 60) return `${soniya} soniya`
  const daqiqa = Math.ceil(soniya / 60)
  if (daqiqa < 60) return `${daqiqa} daqiqa`
  return `${Math.ceil(daqiqa / 60)} soat`
}
