// app/api/tg/reyting/route.js
// Yagona reyting API: umumiy LP yoki istalgan o‘yin slug’i bo‘yicha (jami / shu oy).
import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { ilovaSessiyaOl } from '@/lib/ilova-sessiya'
import { tezlikOshdimiDb } from '@/lib/tezlik-cheklov'
import { isAdminRole } from '@/lib/roles'
import { TG_API_HEADERS } from '@/games/server-handlers'
import { oyinBoyichaReytingOl, umumiyArenaReytingOl } from '@/games/reyting'

export const dynamic = 'force-dynamic'

export async function GET(request) {
  try {
    const session = await ilovaSessiyaOl(request)
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Avval tizimga kiring' }, { status: 401, headers: TG_API_HEADERS })
    }
    const userId = session.user.id
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, role: true, isBanned: true },
    })
    if (!user || user.isBanned) {
      return NextResponse.json({ error: 'Kirish cheklangan' }, { status: 403, headers: TG_API_HEADERS })
    }

    const cheklov = await tezlikOshdimiDb(
      `tg-reyting:${user.id}`,
      [{ soni: 60, oynaMs: 60_000, xabar: 'Juda tez so‘rov yuborildi, biroz kuting' }],
      prisma,
    )
    if (cheklov) {
      return NextResponse.json({ error: cheklov }, { status: 429, headers: TG_API_HEADERS })
    }

    const { searchParams } = new URL(request.url)
    const oyin = String(searchParams.get('oyin') || 'umumiy').trim().toLowerCase()
    const rawTur = searchParams.get('tur')
    const tur = rawTur === 'haftalik' ? 'haftalik' : rawTur === 'mavsum' ? 'mavsum' : 'jami'
    const doira = searchParams.get('doira') === 'dostlar' ? 'dostlar' : 'barcha'
    const limit = Math.max(1, Math.min(50, Math.floor(Number(searchParams.get('limit')) || 20)))
    const adminmi = isAdminRole(user.role)

    const natija =
      oyin === 'umumiy' || !oyin
        ? await umumiyArenaReytingOl({ userId, adminmi, tur, doira, limit })
        : await oyinBoyichaReytingOl({ oyinSlug: oyin, userId, adminmi, tur, doira, limit })

    return NextResponse.json({ ok: true, ...natija }, { headers: TG_API_HEADERS })
  } catch (err) {
    console.error('[TG reyting GET]', err?.message)
    return NextResponse.json({ error: 'Reyting yuklanmadi' }, { status: 500, headers: TG_API_HEADERS })
  }
}
