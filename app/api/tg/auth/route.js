// app/api/tg/auth/route.js
// Telegram Mini App (/tg) uchun initData HMAC-SHA256 orqali avtomatik kirish
// va faqat o‘yinlar/arena API’lariga cheklangan Bearer token berish.
import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { issueTmaToken } from '@/lib/mobile-auth'
import { ilovaSessiyaOl } from '@/lib/ilova-sessiya'
import { arenaProfilFormatla } from '@/lib/ilova-arena-lp'
import { ILOVA_ROBOTS_SARLAVHA } from '@/lib/ilova-kurs'
import { tezlikOshdimiDb } from '@/lib/tezlik-cheklov'
import { tgFoydalanuvchiniTopYokiYarat, tgInitDataTekshir } from '@/lib/tg-miniapp-auth'

export const dynamic = 'force-dynamic'

function ipOl(request) {
  const fwd = request.headers.get('x-forwarded-for') || ''
  return fwd.split(',')[0]?.trim() || request.headers.get('x-real-ip') || 'unknown'
}

export async function POST(request) {
  try {
    const ip = ipOl(request)
    const tez = await tezlikOshdimiDb(
      `tg-auth:${ip}`,
      [{ soni: 30, oynaMs: 60_000, xabar: 'Juda ko‘p kirish urinishi. Biroz kuting.' }],
      prisma,
    )
    if (tez) {
      return NextResponse.json({ error: tez }, { status: 429, headers: ILOVA_ROBOTS_SARLAVHA })
    }

    const body = await request.json().catch(() => null)
    const initData = typeof body?.initData === 'string' ? body.initData : ''
    const tek = tgInitDataTekshir(initData)
    if (!tek.ok) {
      return NextResponse.json(
        { error: tek.error || 'Telegram orqali kirish tasdiqlanmadi' },
        { status: 401, headers: ILOVA_ROBOTS_SARLAVHA },
      )
    }

    const topildi = await tgFoydalanuvchiniTopYokiYarat(tek.tgUser)
    if (!topildi.ok) {
      const xabar = topildi.sabab === 'bloklangan' ? 'Ushbu hisob bloklangan.' : 'Hisobga kirib bo‘lmadi.'
      return NextResponse.json({ error: xabar }, { status: 403, headers: ILOVA_ROBOTS_SARLAVHA })
    }

    const user = topildi.user
    const [token, profilRow] = await Promise.all([
      issueTmaToken(user),
      prisma.ilovaArenaProfil.findUnique({ where: { userId: user.id } }),
    ])

    return NextResponse.json(
      {
        ok: true,
        token,
        startParam: tek.startParam || '',
        yangi: Boolean(topildi.yangi),
        user: {
          id: user.id,
          userId: user.userId,
          username: user.username,
          fullName: user.fullName || user.username,
          avatar: user.avatar || null,
          role: user.role,
        },
        arenaProfil: arenaProfilFormatla(profilRow),
      },
      { headers: ILOVA_ROBOTS_SARLAVHA },
    )
  } catch (err) {
    console.error('[TG auth POST]', err?.message)
    return NextResponse.json(
      { error: 'Kirishda ichki xatolik yuz berdi' },
      { status: 500, headers: ILOVA_ROBOTS_SARLAVHA },
    )
  }
}

export async function GET(request) {
  try {
    const session = await ilovaSessiyaOl(request)
    if (!session?.user?.id) {
      return NextResponse.json(
        { ok: false, error: 'Avtorizatsiya talab qilinadi' },
        { status: 401, headers: ILOVA_ROBOTS_SARLAVHA },
      )
    }
    const [user, profilRow] = await Promise.all([
      prisma.user.findUnique({
        where: { id: session.user.id },
        select: { id: true, userId: true, username: true, fullName: true, avatar: true, role: true, isBanned: true },
      }),
      prisma.ilovaArenaProfil.findUnique({ where: { userId: session.user.id } }),
    ])
    if (!user || user.isBanned) {
      return NextResponse.json({ ok: false, error: 'Kirish cheklangan' }, { status: 403, headers: ILOVA_ROBOTS_SARLAVHA })
    }
    return NextResponse.json(
      {
        ok: true,
        source: session.source,
        user: {
          id: user.id,
          userId: user.userId,
          username: user.username,
          fullName: user.fullName || user.username,
          avatar: user.avatar || null,
          role: user.role,
        },
        arenaProfil: arenaProfilFormatla(profilRow),
      },
      { headers: ILOVA_ROBOTS_SARLAVHA },
    )
  } catch (err) {
    console.error('[TG auth GET]', err?.message)
    return NextResponse.json({ ok: false, error: 'Server xatosi' }, { status: 500, headers: ILOVA_ROBOTS_SARLAVHA })
  }
}
