// lib/ilova-tolov.js
// Karta + noyob dumli summa orqali to'lov yaratish, chek skrinshotini o'qish
// va Superadmin Telegram botiga 1-klik tasdiqlash tugmalari bilan yuborish.
import { randomInt } from 'node:crypto'
import { prisma } from './prisma'
import { isAdminRole } from './roles'
import { telegramRasmYubor, telegramYubor, tgHimoyala, tugmalarBilanYubor } from './telegram'
import { xabarYubor } from './bildirishnoma'

export function tranzaksiyaKodYarat() {
  return `JDA-${Date.now().toString(36).toUpperCase()}-${randomInt(1000, 9999)}`
}

/**
 * Bir xil kutilayotgan to'lovlar bilan to'qnashmaydigan noyob dumli summa (+11..+99) tanlaydi.
 */
export async function noyobSummaTop(asosiySumma) {
  const baza = Math.max(1000, Math.floor(Number(asosiySumma) || 0))
  const kecha = new Date(Date.now() - 24 * 60 * 60 * 1000)

  const faollar = await prisma.tolov.findMany({
    where: {
      holat: 'kutilmoqda',
      summa: baza,
      createdAt: { gte: kecha },
    },
    select: { noyobSumma: true },
  })
  const bandlar = new Set(faollar.map((t) => t.noyobSumma))

  for (let i = 0; i < 40; i += 1) {
    const dum = randomInt(11, 99)
    const nomzod = baza + dum
    if (!bandlar.has(nomzod)) return nomzod
  }
  return baza + randomInt(100, 999)
}

/**
 * Serverdagi Gemini Vision yordamida to'lov cheki rasmidan summa, karta va vaqtni ajratadi.
 * Eslatma: O'quvchiga hech qachon "AI" so'zi chiqmaydi — faqat administrator tekshiruvi uchun yordamchi.
 */
export async function chekSkrinshotiniOqi({ buffer, mimeType = 'image/jpeg', kutilganSumma = 0, kartaRaqam = '' }) {
  const apiKey = process.env.GEMINI_API_KEY || process.env.GEMINI_API_KEY_2
  if (!apiKey || !buffer?.length) return null

  const oxirgi4 = String(kartaRaqam || '').replace(/\D/g, '').slice(-4)
  const prompt = `O'zbekiston bank o'tkazma (Click/Payme/Uzum/Humo/Uzcard) cheki skrinshotini o'qi va FAQAT JSON qaytar:
{
  "aniqlanganSumma": number | null,
  "kartaOxiri": string | null,
  "sanaVaqt": string | null,
  "tranzaksiyaId": string | null,
  "holat": "muvaffaqiyatli" | "noaniq" | "xato",
  "summaMos": boolean,
  "qisqaIzoh": string
}
Kutilayotgan summa: ${kutilganSumma} so'm. Qabul qiluvchi karta oxirgi 4 raqami: ${oxirgi4 || 'noma’lum'}.
Agar summa ${kutilganSumma} bilan aniq mos kelsa summaMos = true qil.`

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 14000)

  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          contents: [
            {
              parts: [
                { text: prompt },
                {
                  inline_data: {
                    mime_type: mimeType,
                    data: buffer.toString('base64'),
                  },
                },
              ],
            },
          ],
          generationConfig: {
            temperature: 0.1,
            maxOutputTokens: 400,
            responseMimeType: 'application/json',
          },
        }),
      },
    )
    if (!res.ok) return null
    const data = await res.json().catch(() => null)
    const matn = data?.candidates?.[0]?.content?.parts?.[0]?.text || ''
    if (!matn) return null
    return JSON.parse(matn)
  } catch {
    return null
  } finally {
    clearTimeout(timer)
  }
}

/**
 * Chek yuklanganda Telegram ulangan barcha superadminlarga 1-klik tasdiqlash xabari yuboradi.
 */
export async function superadminlargaTolovYubor({ tolov, user, kurs }) {
  const adminlar = await prisma.user.findMany({
    where: { role: 'superadmin', telegramUlanish: { isNot: null } },
    select: { telegramUlanish: { select: { chatId: true } } },
  })
  const chatIdlar = adminlar.map((a) => a.telegramUlanish?.chatId).filter(Boolean)
  if (chatIdlar.length === 0) return { yuborildi: 0 }

  const t = tolov.aiTahlil && typeof tolov.aiTahlil === 'object' ? tolov.aiTahlil : null
  const tekshirMatn = t
    ? `\n🔍 Chek tahlili: ${t.aniqlanganSumma ? `${Number(t.aniqlanganSumma).toLocaleString('uz-UZ')} so‘m` : 'o‘qilmadi'} ${t.summaMos ? '✅ (Summa mos)' : '⚠️ (Tekshiring)'}${t.qisqaIzoh ? ` — ${tgHimoyala(t.qisqaIzoh)}` : ''}`
    : ''

  const xabarMatn =
    `💳 <b>Yangi to‘lov cheki keldi</b>\n\n` +
    `👤 O‘quvchi: <b>${tgHimoyala(user.fullName || user.username)}</b> (@${tgHimoyala(user.username)})\n` +
    `📚 Kurs: <b>${tgHimoyala(kurs.nomi)}</b>\n` +
    `💰 Noyob summa: <b>${Number(tolov.noyobSumma).toLocaleString('uz-UZ')} so‘m</b> (asosiy: ${Number(tolov.summa).toLocaleString('uz-UZ')})\n` +
    `🆔 Kod: <code>${tgHimoyala(tolov.tranzaksiyaId)}</code>` +
    tekshirMatn

  const tugmalar = [
    [
      { matn: '✅ Tasdiqlash', qiymat: `sayt:tolov:ok:${tolov.id}` },
      { matn: '❌ Rad etish', qiymat: `sayt:tolov:rad:${tolov.id}` },
    ],
  ]

  let yuborildi = 0
  for (const chatId of chatIdlar) {
    if (tolov.chekRasmUrl) {
      await telegramRasmYubor(chatId, tolov.chekRasmUrl, xabarMatn.slice(0, 1000))
    }
    const res = await tugmalarBilanYubor(chatId, xabarMatn, tugmalar)
    if (res?.ok) yuborildi += 1
  }
  return { yuborildi }
}

/**
 * To'lovni atomar ravishda tasdiqlaydi yoki rad etadi va kurs a'zoligini ochadi.
 */
export async function tolovniQarorQil({
  tolovId,
  adminUserId = null,
  adminRole = 'superadmin',
  qaror = 'tasdiqlash', // 'tasdiqlash' | 'rad'
  izoh = '',
}) {
  if (!isAdminRole(adminRole)) {
    return { ok: false, xato: 'Ruxsat yo‘q' }
  }

  const yangiHolat = qaror === 'tasdiqlash' ? 'tasdiqlandi' : 'rad_etildi'
  const hozir = new Date()

  const natija = await prisma.$transaction(async (tx) => {
    const tolov = await tx.tolov.findUnique({
      where: { id: tolovId },
      include: {
        kurs: { select: { id: true, nomi: true, obunaKun: true } },
        user: {
          select: {
            id: true,
            username: true,
            fullName: true,
            telegramUlanish: { select: { chatId: true } },
          },
        },
      },
    })
    if (!tolov) return { ok: false, xato: 'To‘lov topilmadi' }
    if (tolov.holat !== 'kutilmoqda') {
      return {
        ok: false,
        allaqachon: true,
        holat: tolov.holat,
        xato: `Bu to‘lov allaqachon "${tolov.holat}" holatiga o‘tkazilgan.`,
      }
    }

    const claimed = await tx.tolov.updateMany({
      where: { id: tolovId, holat: 'kutilmoqda' },
      data: {
        holat: yangiHolat,
        tasdiqlaganAdminId: adminUserId,
        adminIzoh: izoh ? String(izoh).slice(0, 300) : null,
        tasdiqlanganAt: hozir,
      },
    })
    if (claimed.count !== 1) {
      return { ok: false, xato: 'To‘lov parallel ravishda qayta ishlandi.' }
    }

    if (qaror === 'tasdiqlash') {
      const kun = Math.max(0, Number(tolov.kurs?.obunaKun) || 30)
      const mavjud = await tx.kursAzolik.findUnique({
        where: { kursId_userId: { kursId: tolov.kursId, userId: tolov.userId } },
      })

      let boshlanish = hozir
      if (
        mavjud &&
        mavjud.holat === 'faol' &&
        mavjud.manba !== 'trial' &&
        mavjud.tugashAt &&
        new Date(mavjud.tugashAt).getTime() > hozir.getTime()
      ) {
        boshlanish = new Date(mavjud.tugashAt)
      }
      const tugashAt = kun > 0 ? new Date(boshlanish.getTime() + kun * 86400000) : null

      await tx.kursAzolik.upsert({
        where: { kursId_userId: { kursId: tolov.kursId, userId: tolov.userId } },
        create: {
          kursId: tolov.kursId,
          userId: tolov.userId,
          holat: 'faol',
          manba: tolov.manba === 'karta_chek' ? 'karta_chek' : tolov.manba,
          tugashAt,
          sinovDarsChegarasi: null,
          qoshganAdminId: adminUserId,
          izoh: `To‘lov #${tolov.tranzaksiyaId}`,
        },
        update: {
          holat: 'faol',
          manba: tolov.manba === 'karta_chek' ? 'karta_chek' : tolov.manba,
          tugashAt,
          sinovDarsChegarasi: null,
          qoshganAdminId: adminUserId,
          izoh: `To‘lov #${tolov.tranzaksiyaId}`,
        },
      })
    }

    return { ok: true, yangiHolat, tolov }
  })

  if (!natija.ok) return natija

  const { tolov } = natija
  if (qaror === 'tasdiqlash') {
    await xabarYubor(tolov.userId, {
      turi: 'muvaffaqiyat',
      sarlavha: `Kurs ochildi: ${tolov.kurs.nomi}`,
      matn: `${Number(tolov.noyobSumma).toLocaleString('uz-UZ')} so‘m to‘lovingiz tasdiqlandi. Endi barcha darslardan foydalanishingiz mumkin!`,
      havola: '/ilova/kurs',
      icon: '🎓',
    }).catch(() => {})

    if (tolov.user?.telegramUlanish?.chatId) {
      await telegramYubor(
        tolov.user.telegramUlanish.chatId,
        `✅ <b>To‘lovingiz tasdiqlandi!</b>\n\n📚 Kurs: <b>${tgHimoyala(tolov.kurs.nomi)}</b>\nBarcha darslar ochildi. Ilovaga qaytib o‘qishni davom ettirishingiz mumkin.`,
        { havola: { matn: '📱 Ilovani ochish', url: 'https://www.jdakimyo.uz/ilova/kurs' } },
      ).catch(() => {})
    }
  } else {
    if (tolov.user?.telegramUlanish?.chatId) {
      await telegramYubor(
        tolov.user.telegramUlanish.chatId,
        `❌ <b>To‘lov tasdiqlanmadi</b>\n\n📚 Kurs: <b>${tgHimoyala(tolov.kurs.nomi)}</b>\n🆔 Kod: <code>${tgHimoyala(tolov.tranzaksiyaId)}</code>${izoh ? `\nSabab: ${tgHimoyala(izoh)}` : '\nAgar xatolik bo‘lsa, ilova orqali qayta urinib ko‘ring yoki admin bilan bog‘laning.'}`,
      ).catch(() => {})
    }
  }

  return natija
}
