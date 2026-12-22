// app/api/telegram/ulash/route.js
//
// Telegram bilan bog'lanishni saytdan boshqarish: holatni ko'rish,
// bog'lash kodini olish va ulanishni uzish.
import { NextResponse } from 'next/server'
import { ilovaSessiyaOl } from '@/lib/ilova-sessiya'
import { prisma } from '@/lib/prisma'
import { telegramSozlanganmi, telegramYubor } from '@/lib/telegram'
import { xabarYubor } from '@/lib/bildirishnoma'
import { soravchiIp, chekloqniTekshir, urinishniQayd, kutishMatni } from '@/lib/ip-cheklov'
import { tezlikOshdimiDb } from '@/lib/tezlik-cheklov'
import { profilLogYoz } from '@/lib/profil-log'
import { tasodifiyKod } from '@/lib/xavfsiz'

/** Kod necha daqiqa amal qiladi */
const AMAL_DAQIQA = 10

/**
 * Chalkashadigan belgilar (0/O, 1/I/L) ATAYLAB olib tashlangan:
 * kodni odam ekrandan o'qib telefonga ko'chiradi.
 */
const ALIFBO = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'

function kodYarat() {
  return tasodifiyKod(ALIFBO, 8)
}

/** Bot manzili — deep link uchun */
function botNomi() {
  return (process.env.TELEGRAM_BOT_USERNAME || '').replace(/^@/, '')
}

// GET — holat
export async function GET(request) {
  try {
    const session = await ilovaSessiyaOl(request)
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const [ulanish, hisob] = await Promise.all([
      prisma.telegramUlanish.findUnique({
        where: { userId: session.user.id },
        select: { username: true, xabarlar: true, bogladi: true },
      }),
      prisma.user.findUnique({
        where: { id: session.user.id },
        select: { email: true, parolOrnatilgan: true },
      }),
    ])
    const faqatTelegramHisob = Boolean(
      hisob && !hisob.parolOrnatilgan && String(hisob.email || '').endsWith('@telegram.jdakimyo.uz')
    )

    return NextResponse.json({
      success: true,
      // Sozlanmagan bo'lsa UI bo'limni umuman ko'rsatmaydi — ishlamaydigan
      // tugmani chizib qo'yish eng chalg'ituvchi variant
      ishlaydi: telegramSozlanganmi() && Boolean(botNomi()),
      bot: botNomi() || null,
      ulangan: Boolean(ulanish),
      ulanish: ulanish || null,
      parolOrnatilgan: Boolean(hisob?.parolOrnatilgan),
      faqatTelegramHisob,
    })
  } catch (error) {
    console.error('[Telegram ulash GET]', error)
    return NextResponse.json({ error: 'Xatolik' }, { status: 500 })
  }
}

// POST — yangi bog'lash kodi
export async function POST(request) {
  try {
    const session = await ilovaSessiyaOl(request)
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }
    if (session.user.doskaTugaydi) {
      return NextResponse.json(
        { error: "Elektron doskada Telegram sozlamalarini o'zgartirib bo'lmaydi" },
        { status: 403 }
      )
    }

    const ip = soravchiIp(request)
    const tez = await tezlikOshdimiDb(
      `tg-ulash-post:${session.user.id}:${ip || 'unknown'}`,
      [{ soni: 10, oynaMs: 60_000, xabar: "Juda ko'p so'rov. Bir daqiqadan keyin urinib ko'ring." }],
      prisma
    )
    if (tez) {
      return NextResponse.json({ error: tez }, { status: 429 })
    }

    if (!telegramSozlanganmi() || !botNomi()) {
      return NextResponse.json(
        { error: 'Telegram boti hali sozlanmagan' },
        { status: 503 }
      )
    }

    // K-1 Pre-Account-Takeover himoyasi: tasdiqlanmagan email hisobiga Telegram
    // ulash taqiqlanadi (aks holda begona odam birovning emailiga o'z Telegramini
    // oldindan ulab, haqiqiy egasi Google/OTP kirgach ham ichkarida qolardi).
    const hisob = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: { emailVerified: true, isBanned: true },
    })
    if (!hisob || hisob.isBanned) {
      return NextResponse.json({ error: 'Hisobingiz faol emas' }, { status: 403 })
    }
    if (!hisob.emailVerified) {
      return NextResponse.json(
        { error: 'Telegram ulashdan oldin email manzilingizni tasdiqlang.' },
        { status: 403 }
      )
    }

    const mavjud = await prisma.telegramUlanish.findUnique({
      where: { userId: session.user.id },
    })
    if (mavjud) {
      return NextResponse.json(
        { error: 'Hisobingiz allaqachon Telegramga ulangan' },
        { status: 400 }
      )
    }

    const amalQiladi = new Date(Date.now() + AMAL_DAQIQA * 60 * 1000)

    // Har so'rovda ESKI kod almashtiriladi; tasodifiy P2002 to'qnashuvida qayta yaratamiz.
    let kod = null
    for (let urinish = 0; urinish < 5; urinish += 1) {
      const nomzod = kodYarat()
      try {
        await prisma.telegramKod.upsert({
          where: { userId: session.user.id },
          create: { userId: session.user.id, kod: nomzod, amalQiladi },
          update: { kod: nomzod, amalQiladi },
        })
        kod = nomzod
        break
      } catch (err) {
        if (err?.code === 'P2002' && urinish < 4) continue
        throw err
      }
    }
    if (!kod) {
      return NextResponse.json({ error: 'Kod yaratib bo‘lmadi. Qayta urinib ko‘ring.' }, { status: 500 })
    }

    return NextResponse.json({
      success: true,
      kod,
      daqiqa: AMAL_DAQIQA,
      // Deep link: odam bosadi, Telegram ochiladi va kod o'zi yuboriladi.
      // Kodni qo'lda ko'chirish kerak emas — eng ko'p xato shu yerda
      // bo'ladi.
      havola: `https://t.me/${botNomi()}?start=${kod}`,
    })
  } catch (error) {
    console.error('[Telegram ulash POST]', error)
    return NextResponse.json({ error: 'Xatolik' }, { status: 500 })
  }
}

/**
 * PUT — BOTDAN olingan kodni qabul qilish (ikkinchi usul).
 *
 * Birinchi usul: sayt kod beradi → botga yuboriladi.
 * Ikkinchi usul: bot kod beradi → shu yerga kiritiladi.
 *
 * Ikkalasi ham kerak, chunki odam ishni qayerdan boshlagani oldindan
 * ma'lum emas: kimdir saytda o'tiradi, kimdir Telegramda.
 */
export async function PUT(request) {
  try {
    const session = await ilovaSessiyaOl(request)
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }
    if (session.user.doskaTugaydi) {
      return NextResponse.json(
        { error: "Elektron doskada Telegram ulanishini o'zgartirib bo'lmaydi" },
        { status: 403 }
      )
    }

    const hisob = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: { emailVerified: true, isBanned: true },
    })
    if (!hisob || hisob.isBanned) {
      return NextResponse.json({ error: 'Hisobingiz faol emas' }, { status: 403 })
    }
    if (!hisob.emailVerified) {
      return NextResponse.json(
        { error: 'Telegram ulashdan oldin email manzilingizni tasdiqlang.' },
        { status: 403 }
      )
    }

    const { kod, tasdiqlandi = false } = await request.json().catch(() => ({}))
    const tozaKod = String(kod || '').trim().toUpperCase()

    if (!tozaKod || !/^[A-Z0-9]{6,10}$/.test(tozaKod)) {
      return NextResponse.json({ error: 'Kod formati noto‘g‘ri. Botdan olingan kodni kiriting.' }, { status: 400 })
    }

    // Taxmin qilishdan himoya IP darajasida: noto'g'ri kod bo'yicha
    // hech qanday yozuv topilmaydi, ya'ni urinishni kodning o'zida
    // sanab bo'lmaydi.
    const ip = soravchiIp(request)
    const cheklov = await chekloqniTekshir('tgkod', ip)
    if (!cheklov.ok) {
      return NextResponse.json(
        { error: `Juda ko'p urinish. ${kutishMatni(cheklov.kutish)} dan keyin qayta urining.` },
        { status: 429 }
      )
    }
    await urinishniQayd('tgkod', ip)

    const mavjud = await prisma.telegramUlanish.findUnique({
      where: { userId: session.user.id },
    })
    if (mavjud) {
      return NextResponse.json(
        { error: 'Hisobingiz allaqachon Telegramga ulangan' },
        { status: 400 }
      )
    }

    const yozuv = await prisma.telegramBotKod.findUnique({ where: { kod: tozaKod } })

    // XATO SABABI AJRATILDI. Avval "noto'g'ri yoki muddati tugagan"
    // degan yagona xabar chiqardi — enumeratsiyadan qo'rqib. Amalda
    // bu foydalanuvchini boshi berk ko'chaga olib borardi: kod
    // kuyganini bilmay, o'sha kodni qayta-qayta kiritaverardi.
    //
    // Bu yerda enumeratsiya xavfi yo'q: kodni tekshirish uchun uni
    // BILISH kerak, ya'ni "bunday kod bor" degan ma'lumot faqat
    // kodning egasiga qaytadi.
    if (!yozuv) {
      return NextResponse.json(
        { error: 'Bunday kod yo\'q. Botdagi kodni tekshirib qayta kiriting.' },
        { status: 400 }
      )
    }

    if (yozuv.amalQiladi < new Date()) {
      return NextResponse.json(
        {
          error: 'Kod muddati tugagan. Botga /kod yozib yangisini oling.',
          muddatiTugagan: true,
        },
        { status: 400 }
      )
    }

    // O'sha Telegram hisobi boshqa foydalanuvchiga ulangan bo'lishi
    // mumkin — `chatId` yagona bo'lishi shart
    const bandmi = await prisma.telegramUlanish.findUnique({
      where: { chatId: yozuv.chatId },
    })
    if (bandmi) {
      return NextResponse.json(
        { error: 'Bu Telegram hisobi boshqa foydalanuvchiga ulangan' },
        { status: 400 }
      )
    }

    // Fishingga qarshi 2-bosqichli tasdiq: avval kod egasining Telegram @username
    // va maskalangan ID sini ko'rsatamiz, foydalanuvchi tasdiqlagach ulaymiz.
    if (tasdiqlandi !== true) {
      const chatSatr = String(yozuv.chatId || '')
      const maskChatId = chatSatr.length > 4 ? `***${chatSatr.slice(-4)}` : '***'
      return NextResponse.json({
        success: true,
        tasdiqKerak: true,
        tgUsername: yozuv.username || null,
        maskChatId,
      })
    }

    // Kod ISHLATILDI — darhol o'chiriladi. Bir martalik bo'lmasa,
    // kodni ko'rib qolgan odam keyin ham ishlatib qolardi.
    await prisma.$transaction([
      prisma.telegramUlanish.create({
        data: {
          userId: session.user.id,
          chatId: yozuv.chatId,
          username: yozuv.username,
        },
      }),
      prisma.telegramBotKod.delete({ where: { id: yozuv.id } }),
      // Boshqa yo'nalishdagi kod ham keraksiz bo'lib qoldi
      prisma.telegramKod.deleteMany({ where: { userId: session.user.id } }),
    ])

    // Ulanganini botda ham tasdiqlaymiz: odam saytda tugma bosdi,
    // natijani Telegramda ko'rishi kerak
    telegramYubor(
      yozuv.chatId,
      '✅ Ulandi.\n\nEndi saytdagi bildirishnomalar shu yerga ham keladi.',
      { klaviatura: true }
    ).catch(() => {})

    await profilLogYoz({
      userId: session.user.id,
      toifa: 'xavfsizlik',
      amal: 'TELEGRAM_ULANDI',
      sarlavha: 'Telegram bot ulandi',
      tafsilot: yozuv.username ? `@${yozuv.username}` : null,
      holat: 'muvaffaqiyat',
      request,
    })

    return NextResponse.json({
      success: true,
      message: yozuv.username ? `✓ Telegram ulandi (@${yozuv.username})` : '✓ Telegram ulandi',
    })
  } catch (error) {
    if (error?.code === 'P2002') {
      return NextResponse.json(
        { error: 'Bu Telegram hisobi yoki profil allaqachon ulangan' },
        { status: 409 }
      )
    }
    if (error?.code === 'P2025') {
      return NextResponse.json(
        { error: 'Kod allaqachon ishlatilgan. Botdan yangi kod oling.' },
        { status: 409 }
      )
    }
    console.error('[Telegram ulash PUT]', error)
    return NextResponse.json({ error: 'Xatolik' }, { status: 500 })
  }
}

// DELETE — ulanishni uzish
export async function DELETE(request) {
  try {
    const session = await ilovaSessiyaOl(request)
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }
    if (session.user.doskaTugaydi) {
      return NextResponse.json(
        { error: "Elektron doskada Telegram ulanishini uzib bo'lmaydi" },
        { status: 403 }
      )
    }

    const ip = soravchiIp(request)
    const tez = await tezlikOshdimiDb(
      `tg-ulash-del:${session.user.id}:${ip || 'unknown'}`,
      [{ soni: 10, oynaMs: 60_000, xabar: "Juda ko'p so'rov. Biroz kuting." }],
      prisma
    )
    if (tez) {
      return NextResponse.json({ error: tez }, { status: 429 })
    }

    // Chat id si kerak: o'sha chatning kutib turgan bot kodi ham
    // keraksiz bo'lib qoladi
    const ulangan = await prisma.telegramUlanish.findUnique({
      where: { userId: session.user.id },
      select: { chatId: true },
    })

    // `deleteMany` — yozuv bo'lmasa ham xato bermaydi, ya'ni ikki marta
    // bosilgan tugma 500 qaytarmaydi
    const ochirildi = await prisma.telegramUlanish.deleteMany({
      where: { userId: session.user.id },
    })
    await prisma.telegramKod.deleteMany({ where: { userId: session.user.id } })
    if (ulangan) {
      // FAQAT SHU CHATNIKI. `deleteMany({})` yozilsa butun saytdagi
      // kutib turgan kodlar o'chib ketardi.
      await prisma.telegramBotKod
        .deleteMany({ where: { chatId: ulangan.chatId } })
        .catch(() => {})
    }
    // Kutilayotgan/tasdiqlangan Telegram ilova kirish tokenlarini darhol bekor qilamiz
    await prisma.ilovaKirishKod
      .updateMany({
        where: {
          turi: 'telegram',
          holat: { in: ['kutilmoqda', 'jarayonda', 'tasdiqlangan'] },
          OR: [{ userId: session.user.id }, ...(ulangan ? [{ chatId: ulangan.chatId }] : [])],
        },
        data: { holat: 'bekor' },
      })
      .catch(() => {})

    // Uzilish izsiz qolmasin — botdagi /uzish bilan bir xil sabab
    if (ochirildi.count > 0) {
      xabarYubor(session.user.id, {
        turi: 'tizim',
        icon: '✈️',
        sarlavha: 'Telegram ulanishi uzildi',
        matn: 'Bu saytdagi Sozlamalar orqali bajarildi.',
        havola: '/profil/telegram',
      }).catch(() => {})

      await profilLogYoz({
        userId: session.user.id,
        toifa: 'xavfsizlik',
        amal: 'TELEGRAM_UZILDI',
        sarlavha: 'Telegram ulanishi uzildi',
        holat: 'ogohlantirish',
        request,
      })
    }

    return NextResponse.json({ success: true, message: 'Telegram uzildi' })
  } catch (error) {
    console.error('[Telegram ulash DELETE]', error)
    return NextResponse.json({ error: 'Xatolik' }, { status: 500 })
  }
}
