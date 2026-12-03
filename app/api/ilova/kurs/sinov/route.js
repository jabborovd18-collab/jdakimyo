// app/api/ilova/kurs/sinov/route.js
// Telegram bog'langan yangi foydalanuvchilar uchun 3 kunlik bepul sinov (Kimyo 0 dan 1-chorak, 1..3-darslar).
import { NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/app/api/auth/[...nextauth]/route'
import { prisma } from '@/lib/prisma'
import { ILOVA_ROBOTS_SARLAVHA } from '@/lib/ilova-kurs'
import { sinovHuquqiniTekshir, yettiKategoriyaTaminla } from '@/lib/ilova-daraxt'
import { telegramYubor, tgHimoyala } from '@/lib/telegram'

export const dynamic = 'force-dynamic'

export async function POST() {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Avval tizimga kiring.' }, { status: 401, headers: ILOVA_ROBOTS_SARLAVHA })
    }

    await yettiKategoriyaTaminla()

    const user = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: {
        id: true,
        username: true,
        fullName: true,
        role: true,
        isBanned: true,
        ilovaSinovBoshlandiAt: true,
        ilovaSinovTgChatId: true,
        telegramUlanish: { select: { chatId: true, username: true } },
      },
    })

    if (!user || user.isBanned) {
      return NextResponse.json({ error: 'Foydalanuvchi topilmadi.' }, { status: 403, headers: ILOVA_ROBOTS_SARLAVHA })
    }

    const huquq = await sinovHuquqiniTekshir(user)
    if (!huquq.mumkin) {
      const xabar =
        huquq.sabab === 'tg_ulanmagan'
          ? '3 kunlik sinovni yoqish uchun avval Profil bo‘limidan Telegram botimizni ulang.'
          : huquq.sabab === 'tg_ishlatilgan' || huquq.sabab === 'ishlatilgan'
            ? 'Bepul 3 kunlik sinov davri har bir Telegram hisobi uchun faqat bir marta beriladi.'
            : huquq.sabab === 'admin'
              ? 'Administrator hisobida barcha darslar allaqachon ochiq.'
              : 'Sinovni yoqib bo‘lmadi.'
      return NextResponse.json(
        { error: xabar, sabab: huquq.sabab },
        { status: 400, headers: ILOVA_ROBOTS_SARLAVHA },
      )
    }

    const maqsadKurs =
      (await prisma.kurs.findUnique({ where: { slug: 'kimyo-0-dan-1-chorak' } })) ||
      (await prisma.kurs.findFirst({
        where: { faol: true, ota: { slug: 'kimyo-0-dan' } },
        orderBy: { tartib: 'asc' },
      }))

    if (!maqsadKurs) {
      return NextResponse.json({ error: 'Sinov kursi hozircha sozlanmagan.' }, { status: 404, headers: ILOVA_ROBOTS_SARLAVHA })
    }

    const hozir = new Date()
    const tugashAt = new Date(hozir.getTime() + huquq.sinovKun * 86400000)
    const chatId = user.telegramUlanish.chatId

    const natija = await prisma.$transaction(async (tx) => {
      const claimed = await tx.user.updateMany({
        where: { id: user.id, ilovaSinovBoshlandiAt: null },
        data: {
          ilovaSinovBoshlandiAt: hozir,
          ilovaSinovTgChatId: chatId,
        },
      })
      if (claimed.count !== 1) return { ok: false }

      const azolik = await tx.kursAzolik.upsert({
        where: { kursId_userId: { kursId: maqsadKurs.id, userId: user.id } },
        create: {
          kursId: maqsadKurs.id,
          userId: user.id,
          holat: 'faol',
          manba: 'trial',
          tugashAt,
          sinovDarsChegarasi: huquq.sinovDarsSoni,
          izoh: `${huquq.sinovKun} kunlik bepul sinov`,
        },
        update: {
          holat: 'faol',
          manba: 'trial',
          tugashAt,
          sinovDarsChegarasi: huquq.sinovDarsSoni,
          izoh: `${huquq.sinovKun} kunlik bepul sinov`,
        },
      })
      return { ok: true, azolik }
    })

    if (!natija.ok) {
      return NextResponse.json(
        { error: 'Sinov davri allaqachon faollashtirilgan.' },
        { status: 409, headers: ILOVA_ROBOTS_SARLAVHA },
      )
    }

    await telegramYubor(
      chatId,
      `⏳ <b>${huquq.sinovKun} kunlik bepul sinov yoqildi!</b>\n\n` +
        `👤 ${tgHimoyala(user.fullName || user.username)}\n` +
        `📚 Bo‘lim: <b>${tgHimoyala(maqsadKurs.nomi)}</b>\n` +
        `🔓 Ochiq darslar: <b>1–${huquq.sinovDarsSoni}-darslar</b> (${huquq.sinovKun} kun davomida).`,
      { havola: { matn: '📱 Ilovani ochish', url: 'https://www.jdakimyo.uz/ilova/kurs' } },
    ).catch(() => {})

    return NextResponse.json(
      {
        success: true,
        kursId: maqsadKurs.id,
        kursNomi: maqsadKurs.nomi,
        tugashAt: tugashAt.toISOString(),
        sinovDarsChegarasi: huquq.sinovDarsSoni,
      },
      { headers: ILOVA_ROBOTS_SARLAVHA },
    )
  } catch (e) {
    console.error('[ilova sinov POST]', e)
    return NextResponse.json({ error: 'Sinovni yoqishda xatolik.' }, { status: 500, headers: ILOVA_ROBOTS_SARLAVHA })
  }
}
