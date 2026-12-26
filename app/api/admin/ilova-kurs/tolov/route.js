// app/api/admin/ilova-kurs/tolov/route.js
// Admin paneldan barcha chekli to'lovlarni ko'rish va tasdiqlash / rad etish.
import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { checkAdminAuth } from '@/lib/admin-auth'
import { chekRasmImzola, tolovniQarorQil } from '@/lib/ilova-tolov'
import { adminCsrfTekshir } from '@/lib/xavfsiz'

export const dynamic = 'force-dynamic'

export async function GET() {
  try {
    const { isAdmin, huquq } = await checkAdminAuth('pul')
    if (!isAdmin || !huquq?.pul) {
      return NextResponse.json({ error: "Ruxsat yo'q" }, { status: 403 })
    }

    const includeBoglam = {
      user: { select: { id: true, username: true, fullName: true, email: true } },
      kurs: { select: { id: true, nomi: true, slug: true, obunaKun: true } },
    }
    // Alifbo tartibida 'bekor' < 'kutilmoqda' bo'lgani uchun kutilayotgan cheklarni alohida birinchi o'rinda olamiz
    const [kutilayotganlar, songgiBoshqalar] = await Promise.all([
      prisma.tolov.findMany({
        where: { holat: 'kutilmoqda' },
        orderBy: { createdAt: 'desc' },
        take: 200,
        include: includeBoglam,
      }),
      prisma.tolov.findMany({
        where: { holat: { not: 'kutilmoqda' } },
        orderBy: { createdAt: 'desc' },
        take: 100,
        include: includeBoglam,
      }),
    ])

    kutilayotganlar.sort((a, b) => {
      const aChek = a.chekRasmUrl ? 1 : 0
      const bChek = b.chekRasmUrl ? 1 : 0
      if (bChek !== aChek) return bChek - aChek
      return new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime()
    })

    const birlashganMap = new Map()
    for (const t of [...kutilayotganlar, ...songgiBoshqalar]) {
      if (t?.id && !birlashganMap.has(t.id)) birlashganMap.set(t.id, t)
    }

    return NextResponse.json({
      success: true,
      tolovlar: [...birlashganMap.values()].map((t) => ({
        ...t,
        yaratilganMs: t.yaratilganMs != null ? Number(t.yaratilganMs) : null,
        bajarilganMs: t.bajarilganMs != null ? Number(t.bajarilganMs) : null,
        bekorMs: t.bekorMs != null ? Number(t.bekorMs) : null,
        chekYuklangan: Boolean(t.chekRasmUrl),
        chekRasmUrl: chekRasmImzola(t.chekRasmUrl),
      })),
    })
  } catch (e) {
    console.error('[admin tolov GET]', e)
    return NextResponse.json({ error: 'Server xatosi' }, { status: 500 })
  }
}

export async function POST(request) {
  try {
    if (!adminCsrfTekshir(request)) {
      return NextResponse.json({ error: 'Noto‘g‘ri Origin sarlavhasi' }, { status: 403 })
    }
    const { isAdmin, huquq, user } = await checkAdminAuth('pul')
    if (!isAdmin || !huquq?.pul || !user) {
      return NextResponse.json({ error: "Ruxsat yo'q" }, { status: 403 })
    }

    const body = await request.json().catch(() => ({}))
    const tolovId = String(body.tolovId || '').trim()
    const qaror = body.qaror === 'rad' ? 'rad' : 'tasdiqlash'
    const izoh = String(body.izoh || '').trim()

    if (!tolovId) {
      return NextResponse.json({ error: 'To‘lov ID kerak' }, { status: 400 })
    }

    const natija = await tolovniQarorQil({
      tolovId,
      adminUserId: user.id || null,
      adminRole: user.role || '',
      qaror,
      izoh,
    })

    if (!natija.ok) {
      return NextResponse.json({ error: natija.xato || 'Amalni bajarib bo‘lmadi' }, { status: 400 })
    }

    await prisma.auditLog
      .create({
        data: {
          adminId: user.id,
          action: qaror === 'tasdiqlash' ? 'TOLOV_TASDIQLANDI' : 'TOLOV_RAD_ETILDI',
          targetType: 'Tolov',
          targetId: tolovId,
          details: izoh || null,
        },
      })
      .catch(() => {})

    return NextResponse.json({ success: true, holat: natija.yangiHolat })
  } catch (e) {
    console.error('[admin tolov POST]', e)
    return NextResponse.json({ error: 'Server xatosi' }, { status: 500 })
  }
}
