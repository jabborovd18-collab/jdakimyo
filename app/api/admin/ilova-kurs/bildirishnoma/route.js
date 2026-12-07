// app/api/admin/ilova-kurs/bildirishnoma/route.js
// Admin paneldan FAQAT kurs obunachilariga telefonga kreativ bildirishnoma yuborish va statistikani ko'rish.
import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { checkAdminAuth } from '@/lib/admin-auth'
import { adminCsrfTekshir } from '@/lib/xavfsiz'
import {
  KREATIV_SHABLONLAR,
  faolKursObunachiWhere,
  kursObunachilarigaKreativTarqat,
  pushKonfigOl,
} from '@/lib/ilova-bildirishnoma'
import { telegramSozlanganmi } from '@/lib/telegram'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

export async function GET() {
  try {
    const { isAdmin, huquq } = await checkAdminAuth('bot')
    if (!isAdmin || !huquq?.bot) {
      return NextResponse.json({ error: "Ruxsat yo'q" }, { status: 403 })
    }

    const hozir = new Date()
    const obunachiWhere = faolKursObunachiWhere(hozir)

    const [
      faolObunachilarSoni,
      pullikObunachilarSoni,
      pushObunalarSoni,
      tgUlanganObunachilarSoni,
      oxirgiLoglar,
    ] = await Promise.all([
      prisma.user.count({ where: obunachiWhere }),
      prisma.user.count({ where: faolKursObunachiWhere(hozir, { faqatPullik: true }) }),
      prisma.ilovaPushObuna.count({ where: { faol: true, user: obunachiWhere } }),
      prisma.user.count({
        where: {
          ...obunachiWhere,
          telegramUlanish: { is: { xabarlar: true } },
        },
      }),
      prisma.ilovaEslatmaLog.findMany({
        orderBy: { createdAt: 'desc' },
        take: 25,
        select: {
          id: true,
          kunKaliti: true,
          sabab: true,
          shablonKod: true,
          sarlavha: true,
          matn: true,
          kanallar: true,
          pushYuborildi: true,
          tgYuborildi: true,
          createdAt: true,
          user: { select: { username: true, fullName: true } },
        },
      }),
    ])

    return NextResponse.json({
      success: true,
      konfig: {
        pushSozlangan: pushKonfigOl().sozlangan,
        telegramSozlangan: telegramSozlanganmi(),
      },
      stat: {
        faolObunachilarSoni,
        pullikObunachilarSoni,
        pushObunalarSoni,
        tgUlanganObunachilarSoni,
      },
      shablonlar: KREATIV_SHABLONLAR,
      oxirgiLoglar,
    })
  } catch (e) {
    console.error('[admin ilova bildirishnoma GET]', e)
    return NextResponse.json({ error: 'Server xatosi' }, { status: 500 })
  }
}

export async function POST(request) {
  try {
    if (!adminCsrfTekshir(request)) {
      return NextResponse.json({ error: 'Noto‘g‘ri Origin sarlavhasi' }, { status: 403 })
    }
    const { isAdmin, huquq, user } = await checkAdminAuth('bot')
    if (!isAdmin || !huquq?.bot || !user) {
      return NextResponse.json({ error: "Ruxsat yo'q" }, { status: 403 })
    }

    const tana = await request.json().catch(() => ({}))
    const maqsad = ['bugun_kirmagan', 'barcha', 'qizil_mavzu'].includes(tana?.maqsad)
      ? tana.maqsad
      : 'bugun_kirmagan'
    const faqatPullik = Boolean(tana?.faqatPullik)
    const maxsusSarlavha = String(tana?.sarlavha || '').trim().slice(0, 120)
    const maxsusMatn = String(tana?.matn || '').trim().slice(0, 500)
    const maxsusSabab = String(tana?.sabab || '').trim().slice(0, 40)
    const quruqSinov = Boolean(tana?.quruqSinov)

    if ((maxsusSarlavha && !maxsusMatn) || (!maxsusSarlavha && maxsusMatn)) {
      return NextResponse.json(
        { error: 'Maxsus xabar uchun sarlavha va matnning ikkalasini ham kiriting (yoki bo‘sh qoldiring).' },
        { status: 400 },
      )
    }

    const natija = await kursObunachilarigaKreativTarqat({
      vaqtTuri: 'admin',
      maqsad,
      faqatPullik,
      maxsusSarlavha,
      maxsusMatn,
      maxsusSabab,
      quruqSinov,
    })

    if (!quruqSinov) {
      await prisma.auditLog
        .create({
          data: {
            adminId: user.id,
            action: 'BILDIRISHNOMA_TARQATILDI',
            targetType: 'IlovaEslatmaLog',
            targetId: maqsad,
            details: JSON.stringify({ faqatPullik, maxsusSabab }),
          },
        })
        .catch(() => {})
    }

    return NextResponse.json({ success: true, ...natija })
  } catch (e) {
    console.error('[admin ilova bildirishnoma POST]', e)
    return NextResponse.json({ error: e.message || 'Yuborishda xatolik' }, { status: 500 })
  }
}
