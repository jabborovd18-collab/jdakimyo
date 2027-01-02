// Xotiradagi tezlik cheklovi — bazaga yozilmaydigan yo'llar uchun.
//
// NEGA ALOHIDA MODUL. Forum uchun cheklov `lib/forum.js` dagi
// `tezlikChekloviOshdimi` da — u `forumPost` qatorlarini sanaydi, chunki
// postlar baza jadvalida yotadi. AI yechimi va TTS so'rovlari esa hech
// qayerga yozilmaydi: ularni sanash uchun yangi jadval va migratsiya
// kerak bo'lardi. Shuning uchun bu yerda xotira ishlatiladi.
//
// CHEKLOVINI BILIB TURING. Vercel'da har bir funksiya nusxasi o'z
// xotirasiga ega — nusxa ko'paysa, amaldagi chegara ham shuncha marta
// ko'payadi. Bu qat'iy kafolat emas. Maqsadi: bitta odam sikl yozib
// Gemini kalitini bir kechada quritib qo'ymasin. Qat'iy kafolat kerak
// bo'lsa Redis yoki baza jadvali kerak bo'ladi.

import { randomUUID } from 'node:crypto'
import { prisma } from './prisma'

const jurnal = new Map()

// Xotira cheksiz o'smasin: eskirgan kalitlarni kamida 60s da bir marta tozalaymiz
// va qat'iy maksimal sig'imni saqlaymiz (O(N^2) CPU tiqilishi va OOM oldini olish).
const TOZALASH_CHEGARASI = 500
const MAX_JURNAL_HAJMI = 2000
const TOZALASH_INTERVAL_MS = 60_000
let oxirgiTozalashMs = 0

function eskilarniTozala(hozir) {
  oxirgiTozalashMs = hozir
  for (const [kalit, vaqtlar] of jurnal) {
    // Eng katta oyna 1 soat — undan eski yozuv hech kimga kerak emas
    const tirik = vaqtlar.filter((v) => hozir - v < 3_600_000)
    if (tirik.length === 0) jurnal.delete(kalit)
    else jurnal.set(kalit, tirik)
  }
  while (jurnal.size >= MAX_JURNAL_HAJMI) {
    const engEski = jurnal.keys().next().value
    if (engEski === undefined) break
    jurnal.delete(engEski)
  }
}

/**
 * Cheklov oshgan bo'lsa xato matnini, aks holda `null` qaytaradi.
 *
 * Bir kalit uchun bir necha oyna berish mumkin (daqiqalik + soatlik):
 * qisqa oyna to'satdan portlashni, uzun oyna kun bo'yi sekin so'rishni
 * to'xtatadi.
 *
 * @param {string} kalit — odatda `masala:${userId}`
 * @param {Array<{soni: number, oynaMs: number, xabar: string}>} qoidalar
 */
export function tezlikOshdimi(kalit, qoidalar) {
  const hozir = Date.now()

  if (
    jurnal.size > TOZALASH_CHEGARASI &&
    (hozir - oxirgiTozalashMs >= TOZALASH_INTERVAL_MS || jurnal.size >= MAX_JURNAL_HAJMI)
  ) {
    eskilarniTozala(hozir)
  }

  const engUzunOyna = Math.max(...qoidalar.map((q) => q.oynaMs))
  const vaqtlar = (jurnal.get(kalit) || []).filter((v) => hozir - v < engUzunOyna)

  for (const qoida of qoidalar) {
    const sanoq = vaqtlar.filter((v) => hozir - v < qoida.oynaMs).length
    if (sanoq >= qoida.soni) {
      // Yozib qo'ymaymiz: rad etilgan so'rov chegarani yana surib
      // yubormasligi kerak, aks holda tez-tez urinish jazoni cho'zardi.
      jurnal.set(kalit, vaqtlar)
      return qoida.xabar
    }
  }

  vaqtlar.push(hozir)
  jurnal.set(kalit, vaqtlar)
  return null
}

/**
 * Ko'p nusxali (Vercel Serverless) muhit uchun Prisma `SorovLimit` jadvaliga
 * tayanadigan atomar tezlik cheklovi.
 *
 * @param {string} kalit
 * @param {Array<{soni: number, oynaMs: number, xabar: string}>} qoidalar
 * @param {any} [db]
 * @returns {Promise<string | null>}
 */
export async function tezlikOshdimiDb(kalit, qoidalar, db = prisma) {
  if (!kalit || !Array.isArray(qoidalar) || qoidalar.length === 0) return null
  const hozirMs = Date.now()
  const hozir = new Date(hozirMs)

  try {
    // Real PostgreSQL muhitida atomar UPSERT (poyga holatisiz)
    if (typeof db?.$queryRaw === 'function') {
      let realDbJavob = false
      for (let i = 0; i < qoidalar.length; i += 1) {
        const qoida = qoidalar[i]
        const oynaKalit = `${kalit}:w${i}`
        const chegaraSana = new Date(hozirMs - qoida.oynaMs)
        const qatorlar = await db.$queryRaw`
          INSERT INTO "SorovLimit" ("id", "kalit", "soni", "oynaBoshi", "yangilandi")
          VALUES (${randomUUID()}, ${oynaKalit}, 1, ${hozir}, ${hozir})
          ON CONFLICT ("kalit") DO UPDATE SET
            "soni" = CASE
              WHEN "SorovLimit"."oynaBoshi" <= ${chegaraSana} THEN 1
              ELSE LEAST("SorovLimit"."soni" + 1, ${qoida.soni + 1})
            END,
            "oynaBoshi" = CASE
              WHEN "SorovLimit"."oynaBoshi" <= ${chegaraSana} THEN ${hozir}
              ELSE "SorovLimit"."oynaBoshi"
            END,
            "yangilandi" = ${hozir}
          RETURNING "soni"
        `
        if (Array.isArray(qatorlar) && qatorlar.length > 0 && qatorlar[0]?.soni != null) {
          realDbJavob = true
          const yangiSoni = Number(qatorlar[0].soni)
          if (yangiSoni > qoida.soni) {
            return qoida.xabar
          }
        }
      }
      if (realDbJavob) return null
    }

    // Test/mock Prisma muhiti: $transaction orqali izchil tekshiruv
    const bajar = async (tx) => {
      const oynaYozuvlari = []
      for (let i = 0; i < qoidalar.length; i += 1) {
        const qoida = qoidalar[i]
        const oynaKalit = `${kalit}:w${i}`
        const yozuv = await tx.sorovLimit.findUnique({ where: { kalit: oynaKalit } })
        const boshMs = yozuv?.oynaBoshi ? new Date(yozuv.oynaBoshi).getTime() : 0
        const tirik = Boolean(yozuv && hozirMs - boshMs < qoida.oynaMs)
        if (tirik && yozuv.soni >= qoida.soni) {
          return qoida.xabar
        }
        oynaYozuvlari.push({ oynaKalit, tirik, yozuv })
      }

      for (const item of oynaYozuvlari) {
        if (!item.yozuv) {
          await tx.sorovLimit.upsert({
            where: { kalit: item.oynaKalit },
            create: { kalit: item.oynaKalit, soni: 1, oynaBoshi: hozir },
            update: { soni: 1, oynaBoshi: hozir },
          })
        } else if (!item.tirik) {
          await tx.sorovLimit.update({
            where: { kalit: item.oynaKalit },
            data: { soni: 1, oynaBoshi: hozir },
          })
        } else {
          await tx.sorovLimit.update({
            where: { kalit: item.oynaKalit },
            data: { soni: item.yozuv.soni + 1 },
          })
        }
      }
      return null
    }

    if (typeof db?.$transaction === 'function') {
      return await db.$transaction(bajar, { maxWait: 5_000, timeout: 10_000 })
    }
    return await bajar(db)
  } catch (err) {
    console.error('[tezlikOshdimiDb fallback]', err?.code || err?.message)
    return tezlikOshdimi(kalit, qoidalar)
  }
}

export function tezlikJurnaliniTozala() {
  jurnal.clear()
  oxirgiTozalashMs = 0
}

/** AI yechimi — qimmat, shuning uchun qattiq cheklov */
export const AI_QOIDASI = [
  { soni: 5, oynaMs: 60_000, xabar: 'Juda tez so\'rayapsiz — bir daqiqa kuting' },
  { soni: 40, oynaMs: 3_600_000, xabar: 'Soatlik cheklovga yetdingiz — keyinroq urinib ko\'ring' },
]

/** Ovoz (TTS) — arzonroq, lekin baribir tashqi xizmat */
export const OVOZ_QOIDASI = [
  { soni: 20, oynaMs: 60_000, xabar: 'Juda ko\'p ovoz so\'rovi — biroz kuting' },
  { soni: 200, oynaMs: 3_600_000, xabar: 'Soatlik ovoz cheklovi' },
]
