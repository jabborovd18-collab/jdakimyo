// app/api/admin/telegram/hisobot/route.js
// Bot statistikasi — to‘g‘ridan-to‘g‘ri Neon PostgreSQL bazasidan olinadi.
import { NextResponse } from 'next/server'
import { checkAdminAuth } from '@/lib/admin-auth'
import { prisma } from '@/lib/prisma'

export const dynamic = 'force-dynamic'

export async function GET() {
  const { isSuperAdmin } = await checkAdminAuth()
  if (!isSuperAdmin) {
    return NextResponse.json({ error: 'Ruxsat yo‘q' }, { status: 403 })
  }

  try {
    const [ulanganlar, xabarlarYoqilgan, bloklangan, faolGuruhlar, arenaOyinchilar] =
      await Promise.all([
        prisma.telegramUlanish.count(),
        prisma.telegramUlanish.count({ where: { xabarlar: true } }),
        prisma.telegramUlanish.count({ where: { xabarlar: false } }),
        prisma.telegramGuruh.count({ where: { faol: true } }),
        prisma.ilovaArenaProfil.count({ where: { jamiLp: { gt: 0 } } }),
      ])

    return NextResponse.json({
      success: true,
      hisobot: {
        ulanganlar,
        xabarlarYoqilgan,
        bloklangan,
        faolGuruhlar,
        arenaOyinchilar,
      },
    })
  } catch (err) {
    console.error('[Admin Telegram hisobot]', err?.message)
    return NextResponse.json({ success: false, error: 'Statistika yuklanmadi' }, { status: 500 })
  }
}
