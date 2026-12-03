// app/api/admin/ilova-kurs/tolov/route.js
// Admin paneldan barcha chekli to'lovlarni ko'rish va tasdiqlash / rad etish.
import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { checkAdminAuth } from '@/lib/admin-auth'
import { tolovniQarorQil } from '@/lib/ilova-tolov'

export const dynamic = 'force-dynamic'

export async function GET() {
  try {
    const { isAdmin, huquq } = await checkAdminAuth('kontent')
    if (!isAdmin || !huquq) {
      return NextResponse.json({ error: "Ruxsat yo'q" }, { status: 403 })
    }

    const tolovlar = await prisma.tolov.findMany({
      orderBy: [{ holat: 'asc' }, { createdAt: 'desc' }],
      take: 100,
      include: {
        user: { select: { id: true, username: true, fullName: true, email: true } },
        kurs: { select: { id: true, nomi: true, slug: true, obunaKun: true } },
      },
    })
    return NextResponse.json({ success: true, tolovlar })
  } catch (e) {
    console.error('[admin tolov GET]', e)
    return NextResponse.json({ error: 'Server xatosi' }, { status: 500 })
  }
}

export async function POST(request) {
  try {
    const { isAdmin, huquq, user } = await checkAdminAuth('kontent')
    if (!isAdmin || !huquq || !user) {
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

    return NextResponse.json({ success: true, holat: natija.yangiHolat })
  } catch (e) {
    console.error('[admin tolov POST]', e)
    return NextResponse.json({ error: 'Server xatosi' }, { status: 500 })
  }
}
