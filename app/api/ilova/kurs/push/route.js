// app/api/ilova/kurs/push/route.js
// Faqat faol kurs obunachilari uchun Web Push obunasini ulash, kreativ eslatma sozlamasi
// va telefonda sinov bildirishnomasi yuborish API.
import { NextResponse } from 'next/server'
import { ilovaSessiyaOl } from '@/lib/ilova-sessiya'
import { prisma } from '@/lib/prisma'
import { ILOVA_ROBOTS_SARLAVHA } from '@/lib/ilova-kurs'
import { ilovaFaqatBepulBosqichmi } from '@/lib/ilova-bepul'
import { isAdminRole } from '@/lib/roles'
import { telegramSozlanganmi } from '@/lib/telegram'
import { xavfsizPushEndpointmi } from '@/lib/xavfsiz'
import { tezlikOshdimiDb } from '@/lib/tezlik-cheklov'
import { doskaBloklaJavob } from '@/lib/doska-himoya'
import {
  kreativEslatmaYoqilganmi,
  kursOquvchisigaTelefongaYubor,
  obunachiFaolmi,
  pushKonfigOl,
} from '@/lib/ilova-bildirishnoma'

export const dynamic = 'force-dynamic'

function xavfsizEndpointmi(url) {
  return xavfsizPushEndpointmi(url)
}

const PUSH_SINOV_TEZLIK = [
  { soni: 3, oynaMs: 60_000, xabar: 'Sinov xabarini juda tez bosingiz — 1 daqiqa kuting.' },
  { soni: 10, oynaMs: 3_600_000, xabar: 'Soatlik sinov bildirishnomasi chekloviga yetdingiz.' },
]

async function foydalanuvchiVaObunaTekshir(userId) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      role: true,
      fullName: true,
      username: true,
      currentStreak: true,
      isBanned: true,
      notificationSettings: true,
      telegramUlanish: {
        select: { chatId: true, username: true, xabarlar: true },
      },
      kursAzoliklar: {
        where: { holat: 'faol' },
        select: {
          holat: true,
          manba: true,
          tugashAt: true,
          kurs: { select: { faol: true } },
        },
      },
      _count: {
        select: { ilovaPushObunalar: { where: { faol: true } } },
      },
    },
  })
  if (!user || user.isBanned) return null
  const adminmi = isAdminRole(user.role)
  const obunachimi = ilovaFaqatBepulBosqichmi()
    ? false
    : adminmi || obunachiFaolmi(user.kursAzoliklar)
  return { user, adminmi, obunachimi }
}

export async function GET(request) {
  try {
    const session = await ilovaSessiyaOl(request)
    if (!session?.user?.id) {
      return NextResponse.json(
        { error: 'Avval tizimga kiring' },
        { status: 401, headers: ILOVA_ROBOTS_SARLAVHA },
      )
    }
    const doskaXato = doskaBloklaJavob(session, 'Elektron doskada push sozlamalari yopiq')
    if (doskaXato) return doskaXato

    const holat = await foydalanuvchiVaObunaTekshir(session.user.id)
    if (!holat) {
      return NextResponse.json(
        { error: 'Hisobingiz faol emas' },
        { status: 403, headers: ILOVA_ROBOTS_SARLAVHA },
      )
    }

    const konfig = pushKonfigOl()
    const pushObunaSoni = holat.user._count?.ilovaPushObunalar || 0
    const telegramUlangan = Boolean(holat.user.telegramUlanish?.chatId)
    const telegramXabarlar = Boolean(telegramUlangan && holat.user.telegramUlanish?.xabarlar)
    const pushFaol = Boolean(konfig.sozlangan && pushObunaSoni > 0)
    const tgKanalFaol = Boolean(telegramSozlanganmi() && telegramXabarlar)
    const sinovYuborishMumkin = Boolean(holat.obunachimi && (pushFaol || tgKanalFaol))

    return NextResponse.json(
      {
        obunachimi: holat.obunachimi,
        pushSozlangan: konfig.sozlangan,
        publicKey: konfig.publicKey,
        obunaSoni: pushObunaSoni,
        pushObunaSoni,
        telegramUlangan,
        telegramXabarlar,
        sinovYuborishMumkin,
        ilovaKreativEslatma: kreativEslatmaYoqilganmi(holat.user),
        ilovaTestEslatma: holat.user?.notificationSettings?.ilovaTestEslatma !== false,
      },
      { headers: ILOVA_ROBOTS_SARLAVHA },
    )
  } catch (e) {
    console.error('[ilova push GET]', e)
    return NextResponse.json(
      { error: 'Push holatini olishda xatolik' },
      { status: 500, headers: ILOVA_ROBOTS_SARLAVHA },
    )
  }
}

export async function POST(request) {
  try {
    const session = await ilovaSessiyaOl(request)
    if (!session?.user?.id) {
      return NextResponse.json(
        { error: 'Avval tizimga kiring' },
        { status: 401, headers: ILOVA_ROBOTS_SARLAVHA },
      )
    }
    const doskaXato = doskaBloklaJavob(session, 'Elektron doskada push sozlamalari yopiq')
    if (doskaXato) return doskaXato

    const holat = await foydalanuvchiVaObunaTekshir(session.user.id)
    if (!holat) {
      return NextResponse.json(
        { error: 'Hisobingiz faol emas' },
        { status: 403, headers: ILOVA_ROBOTS_SARLAVHA },
      )
    }

    if (!holat.obunachimi) {
      return NextResponse.json(
        { error: 'Telefon bildirishnomalari faqat faol kurs obunachilari uchun ishlaydi.' },
        { status: 403, headers: ILOVA_ROBOTS_SARLAVHA },
      )
    }

    const tana = await request.json().catch(() => ({}))
    const amal = String(tana?.amal || 'obuna').trim()

    if (amal === 'sozlama') {
      const eskiSoz =
        holat.user.notificationSettings && typeof holat.user.notificationSettings === 'object'
          ? holat.user.notificationSettings
          : {}
      const yangiSoz = { ...eskiSoz }
      if (tana?.ilovaKreativEslatma !== undefined) {
        yangiSoz.ilovaKreativEslatma = Boolean(tana.ilovaKreativEslatma)
      }
      if (tana?.ilovaTestEslatma !== undefined) {
        yangiSoz.ilovaTestEslatma = Boolean(tana.ilovaTestEslatma)
      }
      await prisma.user.update({
        where: { id: holat.user.id },
        data: { notificationSettings: yangiSoz },
      })
      return NextResponse.json(
        {
          success: true,
          ilovaKreativEslatma: yangiSoz.ilovaKreativEslatma !== false,
          ilovaTestEslatma: yangiSoz.ilovaTestEslatma !== false,
        },
        { headers: ILOVA_ROBOTS_SARLAVHA },
      )
    }

    if (amal === 'sinov') {
      const cheklov = await tezlikOshdimiDb(`push-sinov:${holat.user.id}`, PUSH_SINOV_TEZLIK, prisma)
      if (cheklov) {
        return NextResponse.json({ error: cheklov }, { status: 429, headers: ILOVA_ROBOTS_SARLAVHA })
      }
      const natija = await kursOquvchisigaTelefongaYubor(holat.user.id, {
        sabab: 'sinov_turtki',
        shablonKod: 'sinov_turtki',
        sarlavha: 'Sinov xabari',
        matn: 'JDA Kimyo bildirishnomasi sizga yetib keldi.',
        havola: '/ilova/profil',
        tugma: 'Profilni ochish',
        unikalKalit: null,
      })
      if (!natija.ok) {
        return NextResponse.json(
          {
            error:
              natija.sabab === 'kanal_yoq'
                ? 'Avval telefonda bildirishnomaga ruxsat bering yoki Telegramni ulang.'
                : 'Sinov bildirishnomasini yuborib bo‘lmadi.',
          },
          { status: 400, headers: ILOVA_ROBOTS_SARLAVHA },
        )
      }
      return NextResponse.json({ success: true, ...natija }, { headers: ILOVA_ROBOTS_SARLAVHA })
    }

    // Default: brauzer PushSubscription ni saqlash
    const pushCheklov = await tezlikOshdimiDb(`ilova_push_sub:${holat.user.id}`, [
      { soni: 15, oynaMs: 60_000, xabar: 'Juda ko‘p push obuna so‘rovi — biroz kuting.' },
    ]).catch(() => null)
    if (pushCheklov) {
      return NextResponse.json({ error: pushCheklov }, { status: 429, headers: ILOVA_ROBOTS_SARLAVHA })
    }

    const sub = tana?.subscription || tana
    const endpoint = String(sub?.endpoint || '').trim()
    const p256dh = String(sub?.keys?.p256dh || '').trim()
    const auth = String(sub?.keys?.auth || '').trim()

    if (!xavfsizEndpointmi(endpoint) || p256dh.length < 16 || auth.length < 8) {
      return NextResponse.json(
        { error: 'Noto‘g‘ri Push obuna ma’lumoti.' },
        { status: 400, headers: ILOVA_ROBOTS_SARLAVHA },
      )
    }

    const ua = String(request.headers.get('user-agent') || '').slice(0, 260) || null

    // Bitta foydalanuvchi uchun ko'pi 5 ta faol qurilma obunasini saqlaymiz (Push/Cron DoS oldini olish)
    await prisma.ilovaPushObuna.upsert({
      where: { endpoint },
      create: {
        userId: holat.user.id,
        endpoint,
        p256dh,
        auth,
        userAgent: ua,
        faol: true,
        xatoSoni: 0,
      },
      update: {
        userId: holat.user.id,
        p256dh,
        auth,
        userAgent: ua,
        faol: true,
        xatoSoni: 0,
      },
    })

    const faollar = await prisma.ilovaPushObuna.findMany({
      where: { userId: holat.user.id, faol: true },
      orderBy: { updatedAt: 'desc' },
      select: { id: true },
    })
    if (faollar.length > 5) {
      const eskirganIds = faollar.slice(5).map((x) => x.id)
      await prisma.ilovaPushObuna
        .deleteMany({ where: { id: { in: eskirganIds }, userId: holat.user.id } })
        .catch(() => {})
    }

    const obunaSoni = Math.min(5, faollar.length)

    return NextResponse.json(
      { success: true, obunaSoni },
      { headers: ILOVA_ROBOTS_SARLAVHA },
    )
  } catch (e) {
    console.error('[ilova push POST]', e)
    return NextResponse.json(
      { error: 'Push obunasini saqlashda xatolik' },
      { status: 500, headers: ILOVA_ROBOTS_SARLAVHA },
    )
  }
}

export async function DELETE(request) {
  try {
    const session = await ilovaSessiyaOl(request)
    if (!session?.user?.id) {
      return NextResponse.json(
        { error: 'Avval tizimga kiring' },
        { status: 401, headers: ILOVA_ROBOTS_SARLAVHA },
      )
    }
    const doskaXato = doskaBloklaJavob(session, 'Elektron doskada push sozlamalari yopiq')
    if (doskaXato) return doskaXato
    const tana = await request.json().catch(() => ({}))
    const endpoint = String(tana?.endpoint || '').trim()

    await prisma.ilovaPushObuna.updateMany({
      where: {
        userId: session.user.id,
        ...(endpoint ? { endpoint } : {}),
      },
      data: { faol: false },
    })

    const obunaSoni = await prisma.ilovaPushObuna.count({
      where: { userId: session.user.id, faol: true },
    })
    return NextResponse.json(
      { success: true, obunaSoni, pushObunaSoni: obunaSoni },
      { headers: ILOVA_ROBOTS_SARLAVHA },
    )
  } catch (e) {
    console.error('[ilova push DELETE]', e)
    return NextResponse.json(
      { error: 'Push obunasini o‘chirishda xatolik' },
      { status: 500, headers: ILOVA_ROBOTS_SARLAVHA },
    )
  }
}
