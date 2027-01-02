// app/api/tg/maxfiylik/route.js
// Telegram Mini App (/tg) uchun Arena maxfiylik sozlamalari (reyting, profil, oyinNatijalar, yutuqlar).
// Saytning qolgan maxfiylik bo‘limlariga (quiz, msNatijalar, dostlar va h.k.) tegmaydi!
import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { ilovaSessiyaOl } from '@/lib/ilova-sessiya'
import { tezlikOshdimiDb } from '@/lib/tezlik-cheklov'
import { tozala } from '@/lib/maxfiylik'
import { TG_API_HEADERS } from '@/games/server-handlers'

export const dynamic = 'force-dynamic'

const RUXSAT_KALITLAR = ['reyting', 'profil', 'oyinNatijalar', 'yutuqlar']
const RUXSAT_DARAJALAR = new Set(['hamma', 'dostlar', 'hech-kim'])

function arenaMaxfiylik(raw) {
  const m = tozala(raw)
  return {
    reyting: m.reyting,
    profil: m.profil,
    oyinNatijalar: m.oyinNatijalar,
    yutuqlar: m.yutuqlar,
  }
}

export async function GET(request) {
  try {
    const session = await ilovaSessiyaOl(request)
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Avval tizimga kiring' }, { status: 401, headers: TG_API_HEADERS })
    }
    const user = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: { id: true, isBanned: true, privacySettings: true },
    })
    if (!user || user.isBanned) {
      return NextResponse.json({ error: 'Kirish cheklangan' }, { status: 403, headers: TG_API_HEADERS })
    }
    return NextResponse.json({ ok: true, sozlama: arenaMaxfiylik(user.privacySettings) }, { headers: TG_API_HEADERS })
  } catch (err) {
    console.error('[TG maxfiylik GET]', err?.message)
    return NextResponse.json({ error: 'Maxfiylik yuklanmadi' }, { status: 500, headers: TG_API_HEADERS })
  }
}

export async function PUT(request) {
  try {
    const session = await ilovaSessiyaOl(request)
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Avval tizimga kiring' }, { status: 401, headers: TG_API_HEADERS })
    }
    const userId = session.user.id
    const cheklov = await tezlikOshdimiDb(
      `tg-maxfiylik:${userId}`,
      [{ soni: 25, oynaMs: 60_000, xabar: 'Juda tez o‘zgartirildi, biroz kuting' }],
      prisma,
    ).catch(() => null)
    if (cheklov) {
      return NextResponse.json({ error: cheklov }, { status: 429, headers: TG_API_HEADERS })
    }

    const body = await request.json().catch(() => null)
    const kelgan = body?.sozlama && typeof body.sozlama === 'object' ? body.sozlama : body
    if (!kelgan || typeof kelgan !== 'object') {
      return NextResponse.json({ error: 'So‘rov noto‘g‘ri' }, { status: 400, headers: TG_API_HEADERS })
    }

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, isBanned: true, privacySettings: true },
    })
    if (!user || user.isBanned) {
      return NextResponse.json({ error: 'Kirish cheklangan' }, { status: 403, headers: TG_API_HEADERS })
    }

    const joriy = tozala(user.privacySettings)
    const yangi = { ...joriy }
    let ozgardimi = false
    for (const kalit of RUXSAT_KALITLAR) {
      if (kelgan[kalit] === undefined) continue
      const qiymat = String(kelgan[kalit])
      if (!RUXSAT_DARAJALAR.has(qiymat)) {
        return NextResponse.json({ error: `Noto‘g‘ri maxfiylik darajasi: ${kalit}` }, { status: 400, headers: TG_API_HEADERS })
      }
      yangi[kalit] = qiymat
      ozgardimi = true
    }

    if (!ozgardimi) {
      return NextResponse.json({ ok: true, sozlama: arenaMaxfiylik(joriy) }, { headers: TG_API_HEADERS })
    }

    await prisma.user.update({
      where: { id: userId },
      data: { privacySettings: yangi },
    })

    return NextResponse.json({ ok: true, sozlama: arenaMaxfiylik(yangi) }, { headers: TG_API_HEADERS })
  } catch (err) {
    console.error('[TG maxfiylik PUT]', err?.message)
    return NextResponse.json({ error: 'Maxfiylik saqlanmadi' }, { status: 500, headers: TG_API_HEADERS })
  }
}
