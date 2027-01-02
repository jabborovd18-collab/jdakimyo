// app/api/tg/auth/route.js
// Telegram Mini App (/tg) uchun initData HMAC-SHA256 orqali avtomatik kirish
// va faqat o‘yinlar/arena API’lariga cheklangan Bearer token berish.
import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { issueTmaToken } from '@/lib/mobile-auth'
import { ilovaSessiyaOl } from '@/lib/ilova-sessiya'
import { arenaProfilFormatla } from '@/lib/ilova-arena-lp'
import { TG_API_HEADERS } from '@/games/server-handlers'
import { tezlikOshdimiDb } from '@/lib/tezlik-cheklov'
import { soravchiIp } from '@/lib/ip-cheklov'
import { tgFoydalanuvchiniTopYokiYarat, tgInitDataTekshir } from '@/lib/tg-miniapp-auth'
import { referalBogla } from '@/games/referal'

export const dynamic = 'force-dynamic'

export async function POST(request) {
  try {
    const ip = soravchiIp(request) || 'unknown'
    const tez = await tezlikOshdimiDb(
      `tg-auth:${ip}`,
      [{ soni: 30, oynaMs: 60_000, xabar: 'Juda ko‘p kirish urinishi. Biroz kuting.' }],
      prisma,
    )
    if (tez) {
      return NextResponse.json({ error: tez }, { status: 429, headers: TG_API_HEADERS })
    }

    const body = await request.json().catch(() => null)
    const initData = typeof body?.initData === 'string' ? body.initData : ''
    const tek = tgInitDataTekshir(initData)
    if (!tek.ok) {
      return NextResponse.json(
        { error: tek.error || 'Telegram orqali kirish tasdiqlanmadi' },
        { status: 401, headers: TG_API_HEADERS },
      )
    }

    // X-Forwarded-For soxtalashtirishga qarshi Telegram ID bo‘yicha ikkilamchi limit
    const uidTez = await tezlikOshdimiDb(
      `tg-auth-uid:${tek.tgUser.id}`,
      [{ soni: 25, oynaMs: 60_000, xabar: 'Juda ko‘p kirish urinishi. Biroz kuting.' }],
      prisma,
    )
    if (uidTez) {
      return NextResponse.json({ error: uidTez }, { status: 429, headers: TG_API_HEADERS })
    }

    const topildi = await tgFoydalanuvchiniTopYokiYarat(tek.tgUser)
    if (!topildi.ok) {
      const xabar = topildi.sabab === 'bloklangan' ? 'Ushbu hisob bloklangan.' : 'Hisobga kirib bo‘lmadi.'
      return NextResponse.json({ error: xabar }, { status: 403, headers: TG_API_HEADERS })
    }

    const user = topildi.user
    const startParam = String(tek.startParam || '').trim()
    if (topildi.yangi && startParam.startsWith('ref_')) {
      const refKod = startParam.slice('ref_'.length).trim()
      await referalBogla({ taklifQiluvchiKod: refKod, yangiUserId: user.id, yangiHisobmi: true }).catch(() => {})
    } else if (topildi.yangi && typeof body?.refKod === 'string' && body.refKod.trim()) {
      await referalBogla({ taklifQiluvchiKod: body.refKod.trim(), yangiUserId: user.id, yangiHisobmi: true }).catch(() => {})
    }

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
      { headers: TG_API_HEADERS },
    )
  } catch (err) {
    console.error('[TG auth POST]', err?.message)
    return NextResponse.json(
      { error: 'Kirishda ichki xatolik yuz berdi' },
      { status: 500, headers: TG_API_HEADERS },
    )
  }
}

export async function GET(request) {
  try {
    const session = await ilovaSessiyaOl(request)
    if (!session?.user?.id) {
      return NextResponse.json(
        { ok: false, error: 'Avtorizatsiya talab qilinadi' },
        { status: 401, headers: TG_API_HEADERS },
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
      return NextResponse.json({ ok: false, error: 'Kirish cheklangan' }, { status: 403, headers: TG_API_HEADERS })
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
      { headers: TG_API_HEADERS },
    )
  } catch (err) {
    console.error('[TG auth GET]', err?.message)
    return NextResponse.json({ ok: false, error: 'Server xatosi' }, { status: 500, headers: TG_API_HEADERS })
  }
}
