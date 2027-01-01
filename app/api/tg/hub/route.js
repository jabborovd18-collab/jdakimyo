// app/api/tg/hub/route.js
// Telegram Mini App Hub: foydalanuvchi profili, Arena LP/Liga, barcha faol o‘yinlar,
// har bir o‘yindagi qisqa natija va umumiy Top-20 reyting.
import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { ilovaSessiyaOl } from '@/lib/ilova-sessiya'
import { isAdminRole } from '@/lib/roles'
import { arenaProfilFormatla } from '@/lib/ilova-arena-lp'
import { ILOVA_ROBOTS_SARLAVHA } from '@/lib/ilova-kurs'
import { faolOyinlar } from '@/games/registry'
import { foydalanuvchiOyinQisqaHolatlari, umumiyArenaReytingOl } from '@/games/reyting'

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
      select: { id: true, userId: true, username: true, fullName: true, avatar: true, role: true, isBanned: true },
    })
    if (!user || user.isBanned) {
      return NextResponse.json({ error: 'Kirish cheklangan' }, { status: 403, headers: ILOVA_ROBOTS_SARLAVHA })
    }

    const adminmi = isAdminRole(user.role)
    const [profilRow, qisqaHolatlar, reyting] = await Promise.all([
      prisma.ilovaArenaProfil.findUnique({ where: { userId } }),
      foydalanuvchiOyinQisqaHolatlari(userId),
      umumiyArenaReytingOl({ userId, adminmi, tur: 'jami', limit: 20 }),
    ])

    return NextResponse.json(
      {
        ok: true,
        user: {
          id: user.id,
          userId: user.userId,
          username: user.username,
          fullName: user.fullName || user.username,
          avatar: user.avatar || null,
          role: user.role,
        },
        arenaProfil: arenaProfilFormatla(profilRow),
        oyinlar: faolOyinlar(),
        qisqaHolatlar,
        reyting,
      },
      { headers: ILOVA_ROBOTS_SARLAVHA },
    )
  } catch (err) {
    console.error('[TG hub GET]', err?.message)
    return NextResponse.json({ error: 'Hub yuklanmadi' }, { status: 500, headers: ILOVA_ROBOTS_SARLAVHA })
  }
}
