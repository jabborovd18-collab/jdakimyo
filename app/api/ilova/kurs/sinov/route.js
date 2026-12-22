// app/api/ilova/kurs/sinov/route.js
// Telegram bog'langan yangi foydalanuvchilar uchun 3 kunlik bepul sinov (Kimyo 0 dan 1-chorak, 1..3-darslar).
import { NextResponse } from 'next/server'
import { ilovaSessiyaOl } from '@/lib/ilova-sessiya'
import { prisma } from '@/lib/prisma'
import { ILOVA_ROBOTS_SARLAVHA } from '@/lib/ilova-kurs'
import { BEPUL_YOPILGAN_XABARLAR, ilovaFaqatBepulBosqichmi } from '@/lib/ilova-bepul'
import { sinovHuquqiniTekshir, sinovKursiniAniqla, yettiKategoriyaTaminla } from '@/lib/ilova-daraxt'
import { telegramYubor, tgHimoyala } from '@/lib/telegram'

export const dynamic = 'force-dynamic'

const sinovNavbatMap = new Map()

async function sinovQulfiBilan(kalit, vazifa) {
  const oldingi = sinovNavbatMap.get(kalit) || Promise.resolve()
  let yakunla
  const joriy = new Promise((resolve) => {
    yakunla = resolve
  })
  const zanjir = oldingi.then(() => joriy)
  sinovNavbatMap.set(kalit, zanjir)
  try {
    await oldingi
    return await vazifa()
  } finally {
    yakunla()
    if (sinovNavbatMap.get(kalit) === zanjir) {
      sinovNavbatMap.delete(kalit)
    }
  }
}

export async function POST(request) {
  try {
    const session = await ilovaSessiyaOl(request)
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Avval tizimga kiring.' }, { status: 401, headers: ILOVA_ROBOTS_SARLAVHA })
    }

    if (ilovaFaqatBepulBosqichmi()) {
      return NextResponse.json(
        { error: BEPUL_YOPILGAN_XABARLAR.sinov, sabab: 'bepul_bosqich' },
        { status: 403, headers: ILOVA_ROBOTS_SARLAVHA },
      )
    }

    const body = typeof request?.json === 'function' ? await request.json().catch(() => ({})) : {}
    const soralganKursId = String(body?.kursId || '').trim()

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
      const pullikBormi = huquq.sabab === 'pullik_bor'
      const kursYoqmi = huquq.sabab === 'kurs_yoq'
      const xabar = pullikBormi
        ? 'Sizda allaqachon faol pullik obuna mavjud — bepul sinov yoqish shart emas.'
        : kursYoqmi
          ? 'Sinov kursi hozircha faol emas yoki sozlanmagan.'
          : huquq.sabab === 'tg_ulanmagan'
            ? '3 kunlik sinovni yoqish uchun avval Profil bo‘limidan Telegram botimizni ulang.'
            : huquq.sabab === 'tg_ishlatilgan' || huquq.sabab === 'ishlatilgan'
              ? 'Bepul 3 kunlik sinov davri har bir Telegram hisobi uchun faqat bir marta beriladi.'
              : huquq.sabab === 'admin'
                ? 'Administrator hisobida barcha darslar allaqachon ochiq.'
                : 'Sinovni yoqib bo‘lmadi.'
      return NextResponse.json(
        { error: xabar, sabab: huquq.sabab },
        { status: pullikBormi ? 409 : kursYoqmi ? 404 : 400, headers: ILOVA_ROBOTS_SARLAVHA },
      )
    }

    const { kurs: dastlabkiKurs } = await sinovKursiniAniqla(prisma)
    if (!dastlabkiKurs) {
      return NextResponse.json(
        { error: 'Sinov kursi hozircha sozlanmagan.', sabab: 'kurs_yoq' },
        { status: 404, headers: ILOVA_ROBOTS_SARLAVHA },
      )
    }

    // Boshqa kurs (masalan, Organik kimyo) yoki almashib qolgan kurs uchun bir martalik sinov sarflanmaydi!
    if (soralganKursId && soralganKursId !== dastlabkiKurs.id) {
      return NextResponse.json(
        {
          error: `Bepul sinov faqat "${dastlabkiKurs.nomi}" kursi uchun amal qiladi.`,
          sabab: 'kurs_mos_emas',
          kursId: dastlabkiKurs.id,
          kursNomi: dastlabkiKurs.nomi,
          kursSlug: dastlabkiKurs.slug,
        },
        { status: 409, headers: ILOVA_ROBOTS_SARLAVHA },
      )
    }

    const hozir = new Date()
    const tugashAt = new Date(hozir.getTime() + huquq.sinovKun * 86400000)
    const chatId = user.telegramUlanish.chatId

    const natija = await sinovQulfiBilan(`tg:${chatId}`, () =>
      prisma
        .$transaction(async (tx) => {
          // 0. Tranzaksiya ichida sinov kursini qayta tekshiramiz (taklifdan keyin o'chgan yoki almashgan bo'lsa sinov kuymasligi shart)
          const txKursInfo = await sinovKursiniAniqla(tx)
          const maqsadKurs = txKursInfo.tekshirildi ? txKursInfo.kurs : dastlabkiKurs
          if (!maqsadKurs) {
            return { ok: false, sabab: 'kurs_yoq' }
          }
          if (soralganKursId && soralganKursId !== maqsadKurs.id) {
            return { ok: false, sabab: 'kurs_mos_emas', maqsadKurs }
          }

          // 1. Avval bu Telegram chatId boshqa hisobda ishlatilmaganini tekshiramiz
          const tgBand = await tx.user.findFirst({
            where: { ilovaSinovTgChatId: chatId, id: { not: user.id } },
            select: { id: true },
          })
          if (tgBand) return { ok: false, sabab: 'tg_ishlatilgan' }

          // 2. Istalgan faol pullik obunasi borligini tekshiramiz — sinov kuymasligi shart!
          const pullikMavjud = await tx.kursAzolik.findFirst({
            where: {
              userId: user.id,
              holat: 'faol',
              manba: { not: 'trial' },
              OR: [{ tugashAt: null }, { tugashAt: { gt: hozir } }],
              kurs: { faol: true },
            },
            select: { id: true },
          })
          if (pullikMavjud) return { ok: false, sabab: 'pullik_bor' }

          const mavjudMaqsadAzolik = await tx.kursAzolik.findFirst({
            where: { kursId: maqsadKurs.id, userId: user.id },
            select: { id: true, manba: true, holat: true, tugashAt: true },
          })
          if (
            mavjudMaqsadAzolik &&
            mavjudMaqsadAzolik.manba !== 'trial' &&
            mavjudMaqsadAzolik.holat === 'faol' &&
            (!mavjudMaqsadAzolik.tugashAt || new Date(mavjudMaqsadAzolik.tugashAt) > hozir)
          ) {
            return { ok: false, sabab: 'pullik_bor' }
          }

          // 3. Faqat barcha tekshiruvlar o'tgandan keyingina sinov belgisini yozamiz (P2002 unikal himoya bilan)
          const claimed = await tx.user.updateMany({
            where: { id: user.id, ilovaSinovBoshlandiAt: null },
            data: {
              ilovaSinovBoshlandiAt: hozir,
              ilovaSinovTgChatId: chatId,
            },
          })
          if (claimed.count !== 1) return { ok: false, sabab: 'ishlatilgan' }

          // 4. Oldin muddati tugagan/nofaol qator bo'lsa ham P2002 500 bermasligi uchun upsert ishlatamiz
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
          return { ok: true, azolik, maqsadKurs }
        })
        .catch((err) => {
          if (err?.code === 'P2002') {
            return { ok: false, sabab: 'tg_ishlatilgan' }
          }
          throw err
        }),
    )

    if (!natija.ok) {
      if (natija.sabab === 'kurs_yoq') {
        return NextResponse.json(
          { error: 'Sinov kursi hozircha faol emas.', sabab: 'kurs_yoq' },
          { status: 404, headers: ILOVA_ROBOTS_SARLAVHA },
        )
      }
      if (natija.sabab === 'kurs_mos_emas') {
        return NextResponse.json(
          {
            error: 'Taklif etilgan sinov kursi yangilangan — sahifani yangilab qayta urinib ko‘ring.',
            sabab: 'kurs_mos_emas',
            kursId: natija.maqsadKurs?.id || null,
            kursNomi: natija.maqsadKurs?.nomi || null,
            kursSlug: natija.maqsadKurs?.slug || null,
          },
          { status: 409, headers: ILOVA_ROBOTS_SARLAVHA },
        )
      }
      const pullik = natija.sabab === 'pullik_bor'
      const tgIshlatilgan = natija.sabab === 'tg_ishlatilgan'
      return NextResponse.json(
        {
          error: pullik
            ? 'Sizda allaqachon faol pullik obuna mavjud.'
            : tgIshlatilgan
              ? 'Bepul sinov davri bu Telegram hisobida allaqachon ishlatilgan.'
              : 'Sinov davri allaqachon faollashtirilgan.',
          sabab: natija.sabab,
        },
        { status: 409, headers: ILOVA_ROBOTS_SARLAVHA },
      )
    }

    const maqsadKurs = natija.maqsadKurs || dastlabkiKurs

    await telegramYubor(
      chatId,
      `⏳ <b>${huquq.sinovKun} kunlik bepul sinov yoqildi!</b>\n\n` +
        `👤 ${tgHimoyala(user.fullName || user.username)}\n` +
        `📚 Bo‘lim: <b>${tgHimoyala(maqsadKurs.nomi)}</b>\n` +
        `🔓 Ochiq darslar: <b>1–${huquq.sinovDarsSoni}-darslar</b> (${huquq.sinovKun} kun davomida).`,
      { havola: { matn: '📱 Ilovani ochish', url: 'https://www.jdakimyo.uz/ilova' } },
    ).catch(() => {})

    return NextResponse.json(
      {
        success: true,
        kursId: maqsadKurs.id,
        kursNomi: maqsadKurs.nomi,
        kursSlug: maqsadKurs.slug,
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
