// app/api/tg/reyting/route.js
// Yagona reyting API: umumiy LP yoki istalgan o‘yin slug’i bo‘yicha (jami / shu oy).
import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { ilovaSessiyaOl } from '@/lib/ilova-sessiya'
import { isAdminRole } from '@/lib/roles'
import { ILOVA_ROBOTS_SARLAVHA } from '@/lib/ilova-kurs'
import { oyinBoyichaReytingOl, umumiyArenaReytingOl } from '@/games/reyting'

export const dynamic = 'force-dynamic'

export async function GET(request) {
  try {
    const session = await ilovaSessiyaOl(request)
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Avval tizimga kiring' }, { status: 401, headers: ILOVA_ROBOTS_SARLAVHA })
    }
    const userId = session.user.id
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, role: true, isBanned: true },
    })
    if (!user || user.isBanned) {
      return NextResponse.json({ error: 'Kirish cheklangan' }, { status: 403, headers: ILOVA_ROBOTS_SARLAVHA })
    }

    const { searchParams } = new URL(request.url)
    const oyin = String(searchParams.get('oyin') || 'umumiy').trim().toLowerCase()
    const tur = searchParams.get('tur') === 'mavsum' ? 'mavsum' : 'jami'
    const limit = Math.max(1, Math.min(50, Math.floor(Number(searchParams.get('limit')) || 20)))
    const adminmi = isAdminRole(user.role)

    const natija =
      oyin === 'umumiy' || !oyin
        ? await umumiyArenaReytingOl({ userId, adminmi, tur, limit })
        : await oyinBoyichaReytingOl({ oyinSlug: oyin, userId, adminmi, tur, limit })

    return NextResponse.json({ ok: true, ...natija }, { headers: ILOVA_ROBOTS_SARLAVHA })
  } catch (err) {
    console.error('[TG reyting GET]', err?.message)
    return NextResponse.json({ error: 'Reyting yuklanmadi' }, { status: 500, headers: ILOVA_ROBOTS_SARLAVHA })
  }
}
