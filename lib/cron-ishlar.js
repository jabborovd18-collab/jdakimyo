// lib/cron-ishlar.js
//
// Cron bajaradigan ishlar — HAR BIRI ALOHIDA FUNKSIYA.
//
// NEGA YIG'ILDI. Vercel'ning Hobby tarifida atigi IKKITA cron
// bo'ladi, loyihada esa beshta yozilgan edi. Ortiqchalari jimgina
// ro'yxatga olinmaydi: hech qanday xato chiqmaydi, shunchaki
// ishlamaydi. Qaysi biri qolgani ham noma'lum.
//
// Shuning uchun ishlar marshrutlardan ajratildi va endi ikkita
// "dispetcher" cron ularni kerakli kunda chaqiradi. Eski
// marshrutlar ham qoldi — ular shu funksiyalarni chaqiradi, ya'ni
// mantiq bir joyda. Ularni qo'lda ham chaqirish mumkin.
import { prisma } from './prisma'
import { kunlikMissiyalar, missiyaYozuvi, missiyaKuni } from './missions'
import { vaqtBoyichaTeng } from './xavfsiz'
import { SAQLASH_KUNI } from './chat'
import { toshkentSanaKaliti } from './faoliyat'

/**
 * Cron ishlarini qayta urinishda (retry) 2 marta bajarilishidan himoyalaydi.
 * `SorovLimit.kalit` UNIQUE cheklovi orqali atomar qulf oladi:
 * true -> birinchi marta ishlamoqda, false -> bu davrda allaqachon bajarilgan.
 */
export async function cronBirMartaQulf(kalit) {
  if (!kalit || typeof prisma.sorovLimit?.create !== 'function') return true
  try {
    await prisma.sorovLimit.create({
      data: { kalit, oynaBoshi: new Date(), soni: 1 },
    })
    return true
  } catch (err) {
    if (err?.code === 'P2002') return false
    throw err
  }
}

export function toshkentHaftaKaliti(sana = new Date()) {
  const uz = new Date(sana.getTime() + 5 * 60 * 60 * 1000)
  const y = uz.getUTCFullYear()
  const yilBoshi = new Date(Date.UTC(y, 0, 1))
  const kunRaqami = Math.floor((uz.getTime() - yilBoshi.getTime()) / 86400000)
  const hafta = Math.ceil((kunRaqami + yilBoshi.getUTCDay() + 1) / 7)
  return `${y}-W${String(hafta).padStart(2, '0')}`
}

export function toshkentOyKaliti(sana = new Date()) {
  return toshkentSanaKaliti(sana).slice(0, 7)
}

/** Bugungi uchta missiyani yaratadi (allaqachon bo'lsa tegmaydi) */
export async function missiyalarniYarat() {
  const bugun = missiyaKuni()

  // Uchlik sanadan kelib chiqadi — cron va sahifa mustaqil chaqirilsa
  // ham bir xil missiyalarni beradi.
  const natija = await prisma.mission.createMany({
    data: kunlikMissiyalar(bugun).map((shablon) => missiyaYozuvi(shablon, bugun)),
    skipDuplicates: true,
  })

  return { yaratildi: natija.count }
}

/** Haftalik yulduzlarni nolga qaytaradi (idempotent — haftada faqat 1 marta) */
export async function haftalikniTozala(sana = new Date()) {
  const ruxsat = await cronBirMartaQulf(`cron:weekly-reset:${toshkentHaftaKaliti(sana)}`)
  if (!ruxsat) return { tozalandi: 0, otkazildi: 'allaqachon_bajarilgan' }
  const natija = await prisma.user.updateMany({
    where: { weeklyStars: { gt: 0 } },
    data: { weeklyStars: 0 },
  })
  return { tozalandi: natija.count }
}

/** Oylik yulduzlarni nolga qaytaradi (idempotent — oyda faqat 1 marta) */
export async function oylikniTozala(sana = new Date()) {
  const ruxsat = await cronBirMartaQulf(`cron:monthly-reset:${toshkentOyKaliti(sana)}`)
  if (!ruxsat) return { tozalandi: 0, otkazildi: 'allaqachon_bajarilgan' }
  const natija = await prisma.user.updateMany({
    where: { monthlyStars: { gt: 0 } },
    data: { monthlyStars: 0 },
  })
  return { tozalandi: natija.count }
}

/** 24 soatdan eski SorovLimit rate-limit qatorlarini tozalaydi (cron:* qulflari 40 kun saqlanadi) */
export async function eskiSorovLimitlarniTozala() {
  if (typeof prisma.sorovLimit?.deleteMany !== 'function') return { tozalandi: 0 }
  const chegara24 = new Date(Date.now() - 24 * 60 * 60 * 1000)
  const chegara40k = new Date(Date.now() - 40 * 24 * 60 * 60 * 1000)
  const natija = await prisma.sorovLimit.deleteMany({
    where: {
      OR: [
        { NOT: { kalit: { startsWith: 'cron:' } }, yangilandi: { lt: chegara24 } },
        { kalit: { startsWith: 'cron:' }, yangilandi: { lt: chegara40k } },
      ],
    },
  })
  return { tozalandi: natija.count }
}

/** Muddati o'tgan vaqtinchalik sessiya, kod va 24 soatlik hikoya qatorlarini tozalaydi */
export async function muddatiOtganQatorlarniTozala() {
  const chegara = new Date(Date.now() - 24 * 60 * 60 * 1000)
  const natija = {}
  const ishlar = [
    [
      'doskaSessiya',
      () =>
        prisma.doskaSessiya?.deleteMany?.({
          where: {
            OR: [
              { tugaydi: { lt: chegara } },
              { tugaydi: null, amalQiladi: { lt: chegara } },
            ],
          },
        }),
    ],
    ['emailTasdiq', () => prisma.emailTasdiq?.deleteMany?.({ where: { amalQiladi: { lt: chegara } } })],
    ['parolTiklashKod', () => prisma.parolTiklashKod?.deleteMany?.({ where: { amalQiladi: { lt: chegara } } })],
    ['telegramKod', () => prisma.telegramKod?.deleteMany?.({ where: { amalQiladi: { lt: chegara } } })],
    ['telegramBotKod', () => prisma.telegramBotKod?.deleteMany?.({ where: { amalQiladi: { lt: chegara } } })],
    ['ilovaKirishKod', () => prisma.ilovaKirishKod?.deleteMany?.({ where: { tugashVaqti: { lt: chegara } } })],
    ['profileStory', () => prisma.profileStory?.deleteMany?.({ where: { expiresAt: { lt: chegara } } })],
  ]
  for (const [nom, fn] of ishlar) {
    try {
      const res = await fn()
      if (res && typeof res.count === 'number') natija[nom] = res.count
    } catch {}
  }
  return natija
}

/**
 * Eski chat xabarlarini o'chiradi.
 *
 * Shikoyat ochiq turgan suhbatlar TEGILMAYDI: dalil o'chib ketsa,
 * admin qaror qabul qila olmaydi.
 */
export async function chatniTozala() {
  const chegara = new Date(Date.now() - SAQLASH_KUNI * 24 * 60 * 60 * 1000)

  const ochiqShikoyatlar = await prisma.chatReport.findMany({
    where: { holat: { in: ['yangi', 'korildi'] } },
    select: { conversationId: true },
  })
  const tegilmaydi = [...new Set(ochiqShikoyatlar.map((s) => s.conversationId))]

  const xabarlar = await prisma.message.deleteMany({
    where: {
      createdAt: { lt: chegara },
      ...(tegilmaydi.length ? { conversationId: { notIn: tegilmaydi } } : {}),
    },
  })

  const suhbatlar = await prisma.conversation.deleteMany({
    where: { xabarlar: { none: {} }, createdAt: { lt: chegara } },
  })

  return {
    ochirilganXabar: xabarlar.count,
    ochirilganSuhbat: suhbatlar.count,
    saqlanganSuhbat: tegilmaydi.length,
  }
}

/**
 * Toshkent vaqtidagi hafta kuni (0 — yakshanba, 1 — dushanba).
 *
 * UTC bo'yicha olinsa, dushanba ishlari yakshanba kechqurun
 * bajarilardi: cron UTC 19:00 da ishlaydi va Toshkentda bu
 * allaqachon ertangi kun.
 */
export function toshkentHaftaKuni(sana = new Date()) {
  return new Date(sana.getTime() + 5 * 60 * 60 * 1000).getUTCDay()
}

/** Toshkent vaqtidagi oy kuni (1..31) */
export function toshkentSanaKuni(sana = new Date()) {
  return new Date(sana.getTime() + 5 * 60 * 60 * 1000).getUTCDate()
}

/** Cron so'rovining haqiqiyligini tekshiradi */
export function cronRuxsati(request) {
  const sir = process.env.CRON_SECRET
  if (!sir) return false
  const kelgan = request.headers.get('authorization') || ''
  return vaqtBoyichaTeng(kelgan, `Bearer ${sir}`)
}
