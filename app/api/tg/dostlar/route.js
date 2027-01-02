// app/api/tg/dostlar/route.js
// Telegram Mini App (/tg) Do‘stlar API: ro‘yxat, qidiruv, so‘rov yuborish, qabul/rad/bekor va o‘chirish.
import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { ilovaSessiyaOl } from '@/lib/ilova-sessiya'
import { tezlikOshdimiDb } from '@/lib/tezlik-cheklov'
import { TG_API_HEADERS } from '@/games/server-handlers'
import {
  dostQidir,
  dostSorovJavob,
  dostSorovYubor,
  dostlarRoyxatiOl,
  dostniOchir,
} from '@/games/dostlar'

export const dynamic = 'force-dynamic'

const GET_TEZLIK = [{ soni: 40, oynaMs: 60_000, xabar: 'Juda ko‘p so‘rov, biroz kuting' }]
const POST_TEZLIK = [{ soni: 30, oynaMs: 60_000, xabar: 'Juda tez amal bajarildi, biroz kuting' }]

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
    const userId = tek.user.id

    const cheklov = await tezlikOshdimiDb(`tg-dostlar-get:${userId}`, GET_TEZLIK, prisma).catch(() => null)
    if (cheklov) {
      return NextResponse.json({ error: cheklov }, { status: 429, headers: TG_API_HEADERS })
    }

    const q = new URL(request.url).searchParams.get('q')
    if (q !== null) {
      const natijalar = await dostQidir(userId, q)
      return NextResponse.json({ ok: true, natijalar }, { headers: TG_API_HEADERS })
    }

    const malumot = await dostlarRoyxatiOl(userId)
    return NextResponse.json({ ok: true, ...malumot }, { headers: TG_API_HEADERS })
  } catch (err) {
    console.error('[TG dostlar GET]', err?.message)
    return NextResponse.json({ error: 'Do‘stlar yuklanmadi' }, { status: 500, headers: TG_API_HEADERS })
  }
}

export async function POST(request) {
  try {
    const tek = await authTekshir(request)
    if (!tek.ok) return tek.javob
    const userId = tek.user.id

    const cheklov = await tezlikOshdimiDb(`tg-dostlar-post:${userId}`, POST_TEZLIK, prisma).catch(() => null)
    if (cheklov) {
      return NextResponse.json({ error: cheklov }, { status: 429, headers: TG_API_HEADERS })
    }

    const body = await request.json().catch(() => null)
    const action = String(body?.action || '').trim().toLowerCase()
    let natija

    if (action === 'yubor') {
      natija = await dostSorovYubor(userId, body?.targetUserId || body?.userId)
    } else if (action === 'qabul' || action === 'rad' || action === 'bekor') {
      natija = await dostSorovJavob(userId, body?.sorovId, action)
    } else if (action === 'ochir') {
      natija = await dostniOchir(userId, body?.targetUserId || body?.userId)
    } else {
      return NextResponse.json({ error: 'Noma’lum amal' }, { status: 400, headers: TG_API_HEADERS })
    }

    if (!natija.ok) {
      return NextResponse.json(
        { error: natija.error || 'Amal bajarilmadi' },
        { status: natija.status || 400, headers: TG_API_HEADERS },
      )
    }

    const malumot = await dostlarRoyxatiOl(userId)
    return NextResponse.json({ ok: true, ...natija, ...malumot }, { headers: TG_API_HEADERS })
  } catch (err) {
    console.error('[TG dostlar POST]', err?.message)
    return NextResponse.json({ error: 'Do‘stlar amalida xatolik' }, { status: 500, headers: TG_API_HEADERS })
  }
}
