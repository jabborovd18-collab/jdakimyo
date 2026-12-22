// app/api/bot/tanga/route.js
//
// Python bot (quiz xizmati) uchun tanga hisobi.
//
// NEGA BOT SAYTGA MUROJAAT QILADI, TESKARISI EMAS. Tanga saytning
// bazasida yashaydi va uni missiya, sandiq, sovg'a ham o'zgartiradi.
// Bot o'z nusxasini yuritganda ikkita haqiqat paydo bo'lardi va ular
// albatta ajralib ketardi. Shu sababli bot faqat so'raydi, yechishni
// esa sayt bajaradi.
//
// NEGA CHAT ID BO'YICHA. Bot foydalanuvchini faqat Telegram chatId
// orqali biladi. Bog'lanish `TelegramUlanish` jadvalida.
import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { vaqtBoyichaTeng } from '@/lib/xavfsiz'
import { labniOl, taqiqKuchdami } from '@/lib/laboratoriya'
import {
  ilmiyNarxOraligi,
  quizNarxi,
  taqdimotNarxi,
  TANGA_SAVOLGA,
  TANGA_SLAYDGA,
  TANGA_TOPISH,
} from '@/lib/bot-tanga'

/**
 * Narxni xizmat turiga qarab hisoblaydi.
 *
 * Bot faqat "nechta va qanday" deb aytadi, summani hisoblash esa shu
 * yerda — iqtisodiy qoida bir joyda tursin.
 */
function narxHisobla(tana) {
  if (tana.xizmat === 'taqdimot') {
    const ilmiy = Boolean(tana.ilmiy)
    return {
      narx: taqdimotNarxi(tana.slaydlar, Boolean(tana.ikkiFormat), ilmiy),
      birlikNarxi: TANGA_SLAYDGA,
      // Slayd soni oldindan noma'lum bo'lgan rejimda bot foydalanuvchiga
      // oraliq ko'rsatadi; aniq summa mazmun tayyor bo'lgach yechiladi.
      oraliq: ilmiy ? ilmiyNarxOraligi(Boolean(tana.ikkiFormat)) : null,
    }
  }
  return { narx: quizNarxi(tana.savollar), birlikNarxi: TANGA_SAVOLGA, oraliq: null }
}

/** Ko'prik kaliti — webhook uzatishida ishlatiladigan kalitning o'zi */
function kalitTogrimi(request) {
  const kutilgan = String(process.env.BOT_KOPRUK_SIR || '').trim()
  if (!kutilgan) return false
  const kelgan = String(request.headers.get('x-bridge-secret') || '').trim()
  return vaqtBoyichaTeng(kelgan, kutilgan)
}

async function foydalanuvchiniTop(chatId) {
  const ulangan = await prisma.telegramUlanish.findUnique({
    where: { chatId: String(chatId) },
    select: {
      userId: true,
      user: {
        select: {
          coins: true,
          isBanned: true,
          emailVerified: true,
          spendBlockedUntil: true,
          spendBlockedReason: true,
        },
      },
    },
  })
  return ulangan
}

export async function POST(request) {
  if (!kalitTogrimi(request)) {
    return NextResponse.json({ ok: false, xato: 'kalit' }, { status: 401 })
  }

  const tana = await request.json().catch(() => null)
  if (!tana?.chatId) {
    return NextResponse.json({ ok: false, xato: 'chatId yo\'q' }, { status: 400 })
  }

  const ulangan = await foydalanuvchiniTop(tana.chatId)
  if (!ulangan) {
    return NextResponse.json({ ok: false, sabab: 'ulanmagan' })
  }
  if (ulangan.user.isBanned) {
    return NextResponse.json({ ok: false, sabab: 'bloklangan' })
  }
  if (!ulangan.user.emailVerified) {
    return NextResponse.json({ ok: false, sabab: 'email-tasdiqlanmagan' })
  }

  const { narx, birlikNarxi, oraliq } = narxHisobla(tana)

  // ── Holat: narx va balansni bilish (hech narsa o'zgarmaydi) ──
  if (tana.amal === 'holat') {
    return NextResponse.json({
      ok: true,
      coins: ulangan.user.coins,
      narx,
      savolNarxi: birlikNarxi,
      oraliq,
      yetadi: ulangan.user.coins >= narx,
      topishYollari: TANGA_TOPISH,
    })
  }

  // ── Yechish ──
  if (tana.amal === 'yech') {
    const taqiq = taqiqKuchdami(ulangan.user)
    if (taqiq) {
      return NextResponse.json(
        { ok: false, sabab: 'xarid-taqiqlangan', gacha: taqiq.gacha },
        { status: 403 },
      )
    }
    if (narx <= 0) {
      return NextResponse.json({ ok: false, sabab: 'miqdor yo\'q' }, { status: 400 })
    }

    // ATOMAR YECHISH + LEDGER JURNALI bitta tranzaksiyada:
    // ikki parallel qurilma balansni manfiyga tushira olmaydi va har bir sarf LabTransaction da saqlanadi.
    const txNatija = await prisma.$transaction(async (tx) => {
      const natija = await tx.user.updateMany({
        where: { id: ulangan.userId, coins: { gte: narx } },
        data: { coins: { decrement: narx } },
      })
      if (natija.count === 0) return { ok: false }

      const lab = await labniOl(ulangan.userId, tx)
      await tx.labTransaction.create({
        data: {
          labId: lab.id,
          turi: 'xarid',
          valyuta: 'coins',
          miqdor: -narx,
          izoh: tana.xizmat === 'taqdimot'
            ? `Telegram bot taqdimot (${tana.slaydlar} slayd)`
            : `Telegram bot quiz (${tana.savollar} savol)`,
        },
      })
      const yangi = await tx.user.findUnique({
        where: { id: ulangan.userId },
        select: { coins: true },
      })
      return { ok: true, coins: yangi?.coins ?? 0 }
    })

    if (!txNatija.ok) {
      return NextResponse.json({
        ok: false,
        sabab: 'yetarli-emas',
        coins: ulangan.user.coins,
        narx,
        topishYollari: TANGA_TOPISH,
      })
    }

    return NextResponse.json({ ok: true, coins: txNatija.coins, narx })
  }

  return NextResponse.json({ ok: false, xato: 'noma\'lum amal' }, { status: 400 })
}
