// app/api/ilova/kurs/reyting/route.js
// /ilova/kurs ichidagi filtrlanadigan TOP-5 mavzu reytingi va umumiy kurs XP reytingi.
import { NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/app/api/auth/[...nextauth]/route'
import { prisma } from '@/lib/prisma'
import { ILOVA_ROBOTS_SARLAVHA } from '@/lib/ilova-kurs'
import {
  kursAzolikHolati,
  kursTestReytinginiOl,
  kursUmumiyReytinginiOl,
} from '@/lib/ilova-kurs-reyting'

export const dynamic = 'force-dynamic'

export async function GET(request) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Avval tizimga kiring' }, { status: 401, headers: ILOVA_ROBOTS_SARLAVHA })
    }

    const userId = session.user.id
    const [dbUser, azolik] = await Promise.all([
      prisma.user.findUnique({ where: { id: userId }, select: { isBanned: true } }),
      kursAzolikHolati(userId, session.user.role),
    ])
    if (!dbUser || dbUser.isBanned) {
      return NextResponse.json({ error: 'Kirish cheklangan' }, { status: 403, headers: ILOVA_ROBOTS_SARLAVHA })
    }
    if (!azolik.kirishRuxsati) {
      return NextResponse.json({ error: 'Kurs a’zoligi yo‘q' }, { status: 403, headers: ILOVA_ROBOTS_SARLAVHA })
    }

    const url = new URL(request.url)
    const reytingKurslar = azolik.biriktirilganKurslar.filter((k) => k.manba !== 'kurs_azo')
    const allowedKursIds = reytingKurslar.map((k) => k.id)
    const xomKursId = url.searchParams.get('kursId')?.trim() || ''
    const kursId = xomKursId && allowedKursIds.includes(xomKursId) ? xomKursId : null

    const testlar = await prisma.kursMavzuTest.findMany({
      where: {
        kursId: kursId ? kursId : { in: allowedKursIds },
        ...(azolik.adminmi ? {} : { holat: { not: 'qoralama' } }),
      },
      orderBy: [{ tartib: 'asc' }, { createdAt: 'desc' }],
      select: {
        id: true,
        kursId: true,
        nomi: true,
        mavzuNomi: true,
        kurs: { select: { id: true, nomi: true } },
      },
    })

    const xomTestId = url.searchParams.get('testId')?.trim() || ''
    const tanlanganTest =
      testlar.find((t) => t.id === xomTestId) || testlar[0] || null

    const [mavzuReyting, umumiyReyting] = await Promise.all([
      tanlanganTest
        ? kursTestReytinginiOl({ testId: tanlanganTest.id, joriyUserId: userId })
        : Promise.resolve({ top5: [], joriyOrin: null, jamiIshtirokchilar: 0, mukofotOlganlar: [] }),
      kursUmumiyReytinginiOl({ kursId, kursIds: allowedKursIds, limit: 50 }),
    ])

    return NextResponse.json(
      {
        success: true,
        kurslar: reytingKurslar,
        testlar,
        tanlanganTest,
        mavzuReyting,
        umumiyReyting,
      },
      { headers: ILOVA_ROBOTS_SARLAVHA },
    )
  } catch (e) {
    console.error('[ilova reyting GET]', e)
    return NextResponse.json({ error: 'Server xatosi' }, { status: 500, headers: ILOVA_ROBOTS_SARLAVHA })
  }
}
