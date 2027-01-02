// app/api/tg/quest/route.js
// Kunlik topshiriq mukofotini idempotent qabul qilish endpointi.
import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { ilovaSessiyaOl } from '@/lib/ilova-sessiya'
import { tezlikOshdimiDb } from '@/lib/tezlik-cheklov'
import { TG_API_HEADERS } from '@/games/server-handlers'
import { kunlikTopshiriqOl } from '@/games/progress'

export const dynamic = 'force-dynamic'

export async function POST(request) {
  try {
    const session = await ilovaSessiyaOl(request)
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Avval tizimga kiring' }, { status: 401, headers: TG_API_HEADERS })
    }
    const user = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: { id: true, isBanned: true },
    })
    if (!user || user.isBanned) {
      return NextResponse.json({ error: 'Kirish cheklangan' }, { status: 403, headers: TG_API_HEADERS })
    }

    const cheklov = await tezlikOshdimiDb(
      `tg-quest:${user.id}`,
      [{ soni: 20, oynaMs: 60_000, xabar: 'Juda tez urinish, biroz kuting' }],
      prisma,
    )
    if (cheklov) {
      return NextResponse.json({ error: cheklov }, { status: 429, headers: TG_API_HEADERS })
    }

    const body = await request.json().catch(() => null)
    const topshiriqId = String(body?.topshiriqId || '').trim()
    const natija = await kunlikTopshiriqOl(user.id, topshiriqId)
    if (!natija.ok) {
      return NextResponse.json(
        { error: natija.error || 'Mukofot berilmadi' },
        { status: natija.status || 400, headers: TG_API_HEADERS },
      )
    }

    return NextResponse.json(natija, { headers: TG_API_HEADERS })
  } catch (err) {
    console.error('[TG quest POST]', err?.message)
    return NextResponse.json({ error: 'Server xatosi' }, { status: 500, headers: TG_API_HEADERS })
  }
}
