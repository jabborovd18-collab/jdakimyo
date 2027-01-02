// app/api/tg/bellashuv/route.js
// Async «Do‘st bilan bellashuv» API endpointi (GET kod/ro‘yxat, POST yaratish).
import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { ilovaSessiyaOl } from '@/lib/ilova-sessiya'
import { tezlikOshdimiDb } from '@/lib/tezlik-cheklov'
import { TG_API_HEADERS } from '@/games/server-handlers'
import { bellashuvOl, bellashuvYarat, oxirgiBellashuvlarOl } from '@/games/bellashuv'

export const dynamic = 'force-dynamic'

async function authTekshir(request) {
  const session = await ilovaSessiyaOl(request)
  if (!session?.user?.id) {
    return { ok: false, javob: NextResponse.json({ error: 'Avval tizimga kiring' }, { status: 401, headers: TG_API_HEADERS }) }
  }
  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { id: true, isBanned: true },
  })
  if (!user || user.isBanned) {
    return { ok: false, javob: NextResponse.json({ error: 'Kirish cheklangan' }, { status: 403, headers: TG_API_HEADERS }) }
  }
  return { ok: true, user }
}

export async function GET(request) {
  try {
    const tek = await authTekshir(request)
    if (!tek.ok) return tek.javob

    const { searchParams } = new URL(request.url)
    const kod = searchParams.get('kod')
    if (kod) {
      const nat = await bellashuvOl(kod, tek.user.id)
      if (!nat.ok) {
        return NextResponse.json({ error: nat.error }, { status: nat.status || 400, headers: TG_API_HEADERS })
      }
      return NextResponse.json({ ok: true, bellashuv: nat.bellashuv }, { headers: TG_API_HEADERS })
    }

    const royxat = await oxirgiBellashuvlarOl(tek.user.id)
    return NextResponse.json({ ok: true, bellashuvlar: royxat }, { headers: TG_API_HEADERS })
  } catch (err) {
    console.error('[TG bellashuv GET]', err?.message)
    return NextResponse.json({ error: 'Bellashuv yuklanmadi' }, { status: 500, headers: TG_API_HEADERS })
  }
}

export async function POST(request) {
  try {
    const tek = await authTekshir(request)
    if (!tek.ok) return tek.javob

    const cheklov = await tezlikOshdimiDb(
      `tg-chal-create:${tek.user.id}`,
      [{ soni: 15, oynaMs: 60_000, xabar: 'Juda tez bellashuv yaratildi, biroz kuting' }],
      prisma,
    )
    if (cheklov) {
      return NextResponse.json({ error: cheklov }, { status: 429, headers: TG_API_HEADERS })
    }

    const body = await request.json().catch(() => null)
    const nat = await bellashuvYarat({
      userId: tek.user.id,
      oyinSlug: body?.oyinSlug,
      sessiyaId: body?.sessiyaId,
    })
    if (!nat.ok) {
      return NextResponse.json({ error: nat.error }, { status: nat.status || 400, headers: TG_API_HEADERS })
    }
    return NextResponse.json({ ok: true, bellashuv: nat.bellashuv, mavjud: Boolean(nat.mavjud) }, { headers: TG_API_HEADERS })
  } catch (err) {
    console.error('[TG bellashuv POST]', err?.message)
    return NextResponse.json({ error: 'Bellashuv yaratilmadi' }, { status: 500, headers: TG_API_HEADERS })
  }
}
