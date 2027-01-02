// lib/ilova-tolov.js
// Karta + noyob dumli summa orqali to'lov yaratish, chek skrinshotini o'qish
// va Superadmin Telegram botiga 1-klik tasdiqlash tugmalari bilan yuborish.
import { randomInt } from 'node:crypto'
import { prisma } from './prisma'
import { huquqiBormi } from './roles.js'
import { r2ImzolanganHavola, r2KonfigOl } from './ilova-video.js'
import { telegramRasmYubor, telegramYubor, tgHimoyala, tugmalarBilanYubor } from './telegram.js'
import { xabarYubor } from './bildirishnoma.js'

const ICHKI_IZOH_RE = /^(?:\[ichki\]|ichki\s*:)/i
const TIZIM_IZOH_RE = /\b(?:payme|click|canceltransaction|tashqitranzaksiya|webhook|qoralama\s+muddati)\b/i

export function ichkiAdminIzohmi(izoh, holat = '') {
  if (holat === 'bekor') return true
  const s = String(izoh || '').trim()
  if (!s) return false
  return ICHKI_IZOH_RE.test(s) || TIZIM_IZOH_RE.test(s)
}

/**
 * O'quvchi API javobi uchun to'lov yozuvini xavfsiz formatlaydi:
 * ichki admin/tizim izohlarini yashiradi, rad sababini va keyingi amalni aniq beradi.
 */
export function oquvchiTolovFormatla(tolov) {
  if (!tolov) return null
  const chekBor = Boolean(tolov.chekRasmUrl)
  const ichki = ichkiAdminIzohmi(tolov.adminIzoh, tolov.holat)
  const tozaIzoh = !ichki && tolov.adminIzoh ? String(tolov.adminIzoh).trim() : null
  const oquvchiSabab =
    tolov.holat === 'rad_etildi'
      ? tozaIzoh ||
        'To‘lov cheki tasdiqlanmadi. O‘tkazma summasi va karta raqamini tekshirib, yangi chek yuklang.'
      : null
  const keyingiAmal =
    tolov.holat === 'tasdiqlandi'
      ? 'kursni_ochish'
      : tolov.holat === 'kutilmoqda'
        ? chekBor
          ? 'tasdiq_kutish'
          : 'chek_yuklash'
        : tolov.holat === 'rad_etildi'
          ? 'qayta_urinish'
          : 'yangi_buyurtma'

  return {
    ...tolov,
    chekRasmUrl: chekRasmImzola(tolov.chekRasmUrl),
    chekYuklangan: chekBor,
    adminIzoh: tozaIzoh,
    oquvchiSabab,
    keyingiAmal,
    qaytaTopshirishMumkin: tolov.holat === 'rad_etildi' || tolov.holat === 'bekor',
  }
}

export function chekRasmImzola(url) {
  if (typeof url !== 'string') return url || null
  if (!url.startsWith('r2://')) return url
  const kalit = url.slice(5)
  if (!kalit || !r2KonfigOl().tayyor) return null
  try {
    return r2ImzolanganHavola({ method: 'GET', kalit, muddatSoniya: 900 })
  } catch {
    return null
  }
}

export function tranzaksiyaKodYarat() {
  return `JDA-${Date.now().toString(36).toUpperCase()}-${randomInt(1000, 9999)}`
}

/**
 * Bir xil kutilayotgan to'lovlar bilan to'qnashmaydigan noyob dumli summa (+11..+99) tanlaydi.
 */
export async function noyobSummaTop(asosiySumma, db = prisma) {
  const baza = Math.max(1000, Math.floor(Number(asosiySumma) || 0))
  const kecha = new Date(Date.now() - 24 * 60 * 60 * 1000)

  const faollar = await db.tolov.findMany({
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

  const modellar = Array.from(
    new Set([process.env.GEMINI_CHEK_MODEL || 'gemini-3-flash-preview', 'gemini-flash-latest']),
  )

  for (const model of modellar) {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 14000)
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': apiKey,
          },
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
              maxOutputTokens: 800,
              responseMimeType: 'application/json',
              ...(!/pro/i.test(model) ? { thinkingConfig: { thinkingBudget: 0 } } : {}),
            },
          }),
        },
      )
      if (!res.ok) continue
      const data = await res.json().catch(() => null)
      const parts = data?.candidates?.[0]?.content?.parts || []
      const matn = parts
        .filter((p) => p?.text && !p.thought)
        .map((p) => p.text)
        .join('')
        .trim()
      if (!matn) continue
      const jsonMatch = matn.match(/\{[\s\S]*\}/)
      if (!jsonMatch) continue
      const parsed = JSON.parse(jsonMatch[0])
      const aniqlangan = Number(parsed?.aniqlanganSumma)
      // summaMos ni LLM ga ishonib qolmasdan deterministik tekshiramiz (J-05)
      const summaMos = Number.isFinite(aniqlangan) && Math.round(aniqlangan) === Math.round(Number(kutilganSumma) || 0)
      return { ...parsed, summaMos }
    } catch {
      // Keyingi zaxira modelga o'tamiz
    } finally {
      clearTimeout(timer)
    }
  }
  return null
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

  const kompaktIzoh =
    `💳 Yangi chek (${user.fullName || user.username})\n` +
    `📚 ${String(kurs.nomi || '').slice(0, 120)}\n` +
    `💰 ${Number(tolov.noyobSumma).toLocaleString('uz-UZ')} so‘m · #${tolov.tranzaksiyaId}`

  const imzolanganChek = chekRasmImzola(tolov.chekRasmUrl)
  let yuborildi = 0
  for (const chatId of chatIdlar) {
    if (imzolanganChek) {
      await telegramRasmYubor(chatId, imzolanganChek, tgHimoyala(kompaktIzoh).slice(0, 950))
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
  adminRole = '',
  qaror = 'tasdiqlash', // 'tasdiqlash' | 'rad'
  izoh = '',
  manbaOverride = null,
  tashqiTranzaksiyaId = undefined,
  tashqiHolat = undefined,
  bajarilganMs = undefined,
}) {
  if (!huquqiBormi(adminRole, 'pul')) {
    return { ok: false, xato: 'To‘lovni boshqarish huquqingiz yo‘q' }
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

    const yakuniyManba = manbaOverride || tolov.manba || 'karta_chek'
    const claimed = await tx.tolov.updateMany({
      where: { id: tolovId, holat: 'kutilmoqda' },
      data: {
        holat: yangiHolat,
        manba: yakuniyManba,
        ...(tashqiTranzaksiyaId !== undefined ? { tashqiTranzaksiyaId } : {}),
        ...(tashqiHolat !== undefined ? { tashqiHolat } : {}),
        ...(bajarilganMs !== undefined ? { bajarilganMs } : {}),
        tasdiqlaganAdminId: adminUserId,
        adminIzoh: izoh ? String(izoh).slice(0, 300) : null,
        tasdiqlanganAt: hozir,
      },
    })
    if (claimed.count !== 1) {
      return { ok: false, xato: 'To‘lov parallel ravishda qayta ishlandi.' }
    }

    if (qaror === 'tasdiqlash') {
      const rawKun = tolov.kurs?.obunaKun
      const kun = rawKun != null && Number.isFinite(Number(rawKun)) ? Math.max(0, Number(rawKun)) : 30
      if (typeof tx?.$queryRaw === 'function') {
        await tx.$queryRaw`
          SELECT "id" FROM "KursAzolik"
          WHERE "kursId" = ${tolov.kursId} AND "userId" = ${tolov.userId}
          FOR UPDATE
        `
      }
      const mavjud = await tx.kursAzolik.findUnique({
        where: { kursId_userId: { kursId: tolov.kursId, userId: tolov.userId } },
      })

      let tugashAt = null
      const mavjudUmrbodmi =
        mavjud && mavjud.holat === 'faol' && mavjud.manba !== 'trial' && mavjud.tugashAt === null
      if (!mavjudUmrbodmi && kun > 0) {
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
        tugashAt = new Date(boshlanish.getTime() + kun * 86400000)
      }

      await tx.kursAzolik.upsert({
        where: { kursId_userId: { kursId: tolov.kursId, userId: tolov.userId } },
        create: {
          kursId: tolov.kursId,
          userId: tolov.userId,
          holat: 'faol',
          manba: yakuniyManba === 'karta_chek' ? 'karta_chek' : yakuniyManba,
          tugashAt,
          sinovDarsChegarasi: null,
          qoshganAdminId: adminUserId,
          izoh: `To‘lov #${tolov.tranzaksiyaId}`,
        },
        update: {
          holat: 'faol',
          manba: yakuniyManba === 'karta_chek' ? 'karta_chek' : yakuniyManba,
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
      matn: `${Number(tolov.noyobSumma).toLocaleString('uz-UZ')} so‘m to‘lovingiz tasdiqlandi. Kursga kirish faollashdi.`,
      havola: '/ilova',
      icon: '🎓',
    }).catch(() => {})

    if (tolov.user?.telegramUlanish?.chatId) {
      await telegramYubor(
        tolov.user.telegramUlanish.chatId,
        `✅ <b>To‘lovingiz tasdiqlandi!</b>\n\n📚 Kurs: <b>${tgHimoyala(tolov.kurs.nomi)}</b>\nKursga kirish faollashdi. Ilovaga qaytib o‘qishni davom ettirishingiz mumkin.`,
        { havola: { matn: '📱 Ilovani ochish', url: 'https://www.jdakimyo.uz/ilova' } },
      ).catch(() => {})
    }
  } else {
    const ommaviySabab = !ichkiAdminIzohmi(izoh, 'rad_etildi') ? String(izoh || '').trim() : ''
    await xabarYubor(tolov.userId, {
      turi: 'ogohlantirish',
      sarlavha: `To‘lov rad etildi: ${tolov.kurs.nomi}`,
      matn: ommaviySabab
        ? `Sabab: ${ommaviySabab}. Ilovadan qayta urinib ko‘rishingiz mumkin.`
        : 'To‘lov cheki tasdiqlanmadi. Summa va karta raqamini tekshirib, yangi chek yuklang.',
      havola: '/ilova',
      icon: '⚠️',
    }).catch(() => {})

    if (tolov.user?.telegramUlanish?.chatId) {
      await telegramYubor(
        tolov.user.telegramUlanish.chatId,
        `❌ <b>To‘lov tasdiqlanmadi</b>\n\n📚 Kurs: <b>${tgHimoyala(tolov.kurs.nomi)}</b>\n🆔 Kod: <code>${tgHimoyala(tolov.tranzaksiyaId)}</code>${ommaviySabab ? `\nSabab: ${tgHimoyala(ommaviySabab)}` : '\nAgar xatolik bo‘lsa, ilova orqali yangi chek yuklang yoki admin bilan bog‘laning.'}`,
      ).catch(() => {})
    }
  }

  return natija
}

/**
 * Payme CancelTransaction yoki Click qaytarishda tasdiqlangan to'lov va ochilgan obunani bekor qiladi.
 */
function ixtiyoriyMetodOl(obyekt, metod) {
  if (!obyekt) return null
  try {
    const fn = obyekt[metod]
    return typeof fn === 'function' ? fn.bind(obyekt) : null
  } catch {
    return null
  }
}

export async function tolovniBekorQil({ tolovId, izoh = 'Bekor qilindi', tashqiHolat = null, bekorSabab = null }) {
  const hozir = new Date()
  const bekorMs = BigInt(hozir.getTime())

  return prisma.$transaction(async (tx) => {
    const tolov = await tx.tolov.findUnique({
      where: { id: tolovId },
      select: {
        id: true,
        kursId: true,
        userId: true,
        tranzaksiyaId: true,
        holat: true,
        manba: true,
        aiTahlil: true,
        bajarilganMs: true,
        updatedAt: true,
        createdAt: true,
        kurs: { select: { obunaKun: true } },
      },
    })
    if (!tolov) return { ok: false, xato: 'To‘lov topilmadi' }
    if (tolov.holat === 'bekor') return { ok: true, tolov, allaqachon: true }

    const avvalTasdiqlangan = tolov.holat === 'tasdiqlandi'
    const updateData = {
      holat: 'bekor',
      ...(tashqiHolat != null ? { tashqiHolat } : {}),
      ...(bekorSabab != null ? { bekorSabab } : {}),
      bekorMs,
      adminIzoh: izoh ? String(izoh).slice(0, 300) : null,
    }

    let yangi = null
    const tolovUpdateMany = ixtiyoriyMetodOl(tx.tolov, 'updateMany')
    if (tolovUpdateMany) {
      const otdi = await tolovUpdateMany({
        where: { id: tolovId, holat: tolov.holat },
        data: updateData,
      })
      if (otdi.count !== 1) {
        const mavjud = await tx.tolov.findUnique({ where: { id: tolovId } })
        return { ok: true, tolov: mavjud || tolov, allaqachon: true }
      }
      yangi = { ...tolov, ...updateData }
    } else {
      yangi = await tx.tolov.update({
        where: { id: tolovId },
        data: updateData,
      })
    }

    // Faqat avval tasdiqlangan to'lov bekor qilinsa obuna muddatini qaytarib olamiz
    // (yangilanishda azolik.izoh boshqa to'lov raqamiga o'tib ketgan bo'lsa ham kunni ayiramiz!)
    if (avvalTasdiqlangan) {
      if (typeof tx?.$queryRaw === 'function') {
        await tx.$queryRaw`SELECT "id" FROM "KursAzolik" WHERE "kursId" = ${tolov.kursId} AND "userId" = ${tolov.userId} FOR UPDATE`
      }
      const azolik = await tx.kursAzolik.findUnique({
        where: { kursId_userId: { kursId: tolov.kursId, userId: tolov.userId } },
        select: { id: true, holat: true, manba: true, tugashAt: true, izoh: true },
      })
      const tolovFindFirst = ixtiyoriyMetodOl(tx.tolov, 'findFirst')
      const azolikUpdateMany = ixtiyoriyMetodOl(tx.kursAzolik, 'updateMany')
      const shlyuzTolovmi = tolov.manba === 'payme' || tolov.manba === 'click'
      if (azolik && azolik.manba !== 'trial' && (azolik.manba !== 'admin' || shlyuzTolovmi)) {
        const metaKun = Number(tolov.aiTahlil?.berilganKun)
        const rawKun = Number.isInteger(metaKun) && metaKun > 0 ? metaKun : tolov.kurs?.obunaKun
        const kun = rawKun != null && Number.isFinite(Number(rawKun)) ? Math.max(0, Number(rawKun)) : 30
        if (kun > 0 && tolovFindFirst) {
          const tolovTasdiqMs = tolov.bajarilganMs != null ? Number(tolov.bajarilganMs) : (tolov.updatedAt ? new Date(tolov.updatedAt).getTime() : 0)
          if (tolovTasdiqMs > 0 && hozir.getTime() - tolovTasdiqMs >= kun * 86400000) {
            const yangiroqTasdiq = await tolovFindFirst({
              where: {
                userId: tolov.userId,
                kursId: tolov.kursId,
                id: { not: tolovId },
                holat: 'tasdiqlandi',
                createdAt: { gt: tolov.createdAt || new Date(tolovTasdiqMs) },
              },
              select: { id: true },
            })
            if (yangiroqTasdiq) {
              return { ok: true, tolov: yangi }
            }
          }
        }
        if (azolik.tugashAt === null) {
          // Umrbod obuna (obunaKun === 0): boshqa tasdiqlangan to'lov bo'lmasa bekor qilamiz
          if (kun === 0 && tolovFindFirst) {
            const boshqaTasdiq = await tolovFindFirst({
              where: {
                userId: tolov.userId,
                kursId: tolov.kursId,
                id: { not: tolovId },
                holat: 'tasdiqlandi',
              },
              select: { id: true },
            })
            if (!boshqaTasdiq) {
              await tx.kursAzolik.update({
                where: { id: azolik.id },
                data: { holat: 'nofaol', izoh: `Bekor qilindi (#${tolov.tranzaksiyaId})` },
              })
            }
          }
          return { ok: true, tolov: yangi }
        }
        if (azolik.tugashAt && kun > 0) {
          const qolganTugash = new Date(new Date(azolik.tugashAt).getTime() - kun * 86400000)
          if (qolganTugash.getTime() > hozir.getTime()) {
            await tx.kursAzolik.update({
              where: { id: azolik.id },
              data: {
                holat: 'faol',
                tugashAt: qolganTugash,
                izoh: `Qisman bekor (#${tolov.tranzaksiyaId})`,
              },
            })
            return { ok: true, tolov: yangi }
          }
        }
        await tx.kursAzolik.update({
          where: { id: azolik.id },
          data: { holat: 'nofaol', izoh: `Bekor qilindi (#${tolov.tranzaksiyaId})` },
        })
      } else if (!azolik && azolikUpdateMany) {
        await azolikUpdateMany({
          where: {
            kursId: tolov.kursId,
            userId: tolov.userId,
            manba: { notIn: ['trial', 'admin'] },
            tugashAt: { not: null },
            izoh: `To‘lov #${tolov.tranzaksiyaId}`,
          },
          data: { holat: 'nofaol', izoh: `Bekor qilindi (#${tolov.tranzaksiyaId})` },
        })
      }
    }

    return { ok: true, tolov: yangi }
  })
}
