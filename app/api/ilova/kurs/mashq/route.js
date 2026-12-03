// app/api/ilova/kurs/mashq/route.js
// "Xatolar ustida ishlash" va "Saqlangan savollar (yulduzcha)" mashqlari uchun API.
import { NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/app/api/auth/[...nextauth]/route'
import { prisma } from '@/lib/prisma'
import { ILOVA_ROBOTS_SARLAVHA } from '@/lib/ilova-kurs'
import { kursAzolikHolati } from '@/lib/ilova-kurs-reyting'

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
      return NextResponse.json({ error: 'Kurs a’zoligi topilmadi' }, { status: 403, headers: ILOVA_ROBOTS_SARLAVHA })
    }

    const url = new URL(request.url)
    const turi = url.searchParams.get('turi') === 'saqlangan' ? 'saqlangan' : 'xatolar'
    const kursIds = azolik.biriktirilganKurslar.map((k) => k.id)

    const [barchaUrinishlar, belgilar] = await Promise.all([
      prisma.kursMavzuUrinish.findMany({
        where: { userId, test: { kursId: { in: kursIds } } },
        select: { testId: true, holat: true },
      }),
      prisma.ilovaSavolBelgi.findMany({
        where: { userId },
        select: { testId: true, savolId: true, turi: true },
        orderBy: { createdAt: 'desc' },
      }),
    ])

    // MUHIM XAVFSIZLIK: faqat kamida 1 marta YAKUNLANGAN va hozir davom etmayotgan
    // test savollarining to'g'ri javobi/izohi mashq ekraniga beriladi!
    const jarayonTestIds = new Set(
      barchaUrinishlar.filter((u) => u.holat === 'jarayonda').map((u) => u.testId),
    )
    const yakunlanganTestIds = new Set(
      barchaUrinishlar.filter((u) => u.holat === 'yakunlandi').map((u) => u.testId),
    )
    const ruxsatTestmi = (tId) =>
      azolik.adminmi || (yakunlanganTestIds.has(tId) && !jarayonTestIds.has(tId))

    const saqlanganSet = new Set(
      belgilar.filter((b) => b.turi === 'saqlangan').map((b) => `${b.testId}:${b.savolId}`),
    )
    const xatoSet = new Set(
      belgilar.filter((b) => b.turi === 'xato').map((b) => `${b.testId}:${b.savolId}`),
    )

    if (turi === 'saqlangan') {
      const saqTestIds = [
        ...new Set(
          belgilar
            .filter((b) => b.turi === 'saqlangan' && ruxsatTestmi(b.testId))
            .map((b) => b.testId),
        ),
      ]
      if (saqTestIds.length === 0) {
        return NextResponse.json({ success: true, turi, savollar: [] }, { headers: ILOVA_ROBOTS_SARLAVHA })
      }

      const testlar = await prisma.kursMavzuTest.findMany({
        where: {
          id: { in: saqTestIds },
          kursId: { in: kursIds },
          ...(azolik.adminmi ? {} : { holat: { not: 'qoralama' } }),
        },
        select: { id: true, nomi: true, mavzuNomi: true, izohKorsat: true, savollar: true },
      })

      const savollar = []
      for (const t of testlar) {
        if (!ruxsatTestmi(t.id)) continue
        const list = Array.isArray(t.savollar) ? t.savollar : []
        for (const s of list) {
          if (saqlanganSet.has(`${t.id}:${s.id}`)) {
            savollar.push({
              testId: t.id,
              testNomi: t.nomi,
              mavzuNomi: t.mavzuNomi,
              id: s.id,
              matn: s.matn,
              rasmUrl: s.rasmUrl || null,
              variantlar: s.variantlar,
              togriId: s.togriId,
              izoh: t.izohKorsat ? s.izoh || null : null,
              saqlangan: true,
            })
          }
        }
      }
      return NextResponse.json({ success: true, turi, savollar }, { headers: ILOVA_ROBOTS_SARLAVHA })
    }

    // "xatolar" — hal qilinmagan xato savollar (`turi === 'xato'`)
    const xatoTestIds = [
      ...new Set(
        belgilar
          .filter((b) => b.turi === 'xato' && ruxsatTestmi(b.testId))
          .map((b) => b.testId),
      ),
    ]
    if (xatoTestIds.length === 0) {
      return NextResponse.json({ success: true, turi, savollar: [] }, { headers: ILOVA_ROBOTS_SARLAVHA })
    }

    const testlar = await prisma.kursMavzuTest.findMany({
      where: {
        id: { in: xatoTestIds },
        kursId: { in: kursIds },
        ...(azolik.adminmi ? {} : { holat: { not: 'qoralama' } }),
      },
      select: { id: true, nomi: true, mavzuNomi: true, izohKorsat: true, savollar: true },
    })

    const xatolar = []
    for (const t of testlar) {
      if (!ruxsatTestmi(t.id)) continue
      const list = Array.isArray(t.savollar) ? t.savollar : []
      for (const s of list) {
        const kalit = `${t.id}:${s.id}`
        if (xatoSet.has(kalit)) {
          xatolar.push({
            testId: t.id,
            testNomi: t.nomi,
            mavzuNomi: t.mavzuNomi,
            id: s.id,
            matn: s.matn,
            rasmUrl: s.rasmUrl || null,
            variantlar: s.variantlar,
            togriId: s.togriId,
            izoh: t.izohKorsat ? s.izoh || null : null,
            saqlangan: saqlanganSet.has(kalit),
          })
        }
      }
    }

    return NextResponse.json({ success: true, turi, savollar: xatolar }, { headers: ILOVA_ROBOTS_SARLAVHA })
  } catch (e) {
    console.error('[ilova mashq GET]', e)
    return NextResponse.json({ error: 'Server xatosi' }, { status: 500, headers: ILOVA_ROBOTS_SARLAVHA })
  }
}

export async function POST(request) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Avval tizimga kiring' }, { status: 401, headers: ILOVA_ROBOTS_SARLAVHA })
    }

    const userId = session.user.id
    const tana = await request.json().catch(() => ({}))
    const amal = tana?.amal
    const testId = String(tana?.testId || '').trim()
    const savolId = String(tana?.savolId || '').trim()

    if (!testId || !savolId) {
      return NextResponse.json({ error: 'Test va savol ID kerak' }, { status: 400, headers: ILOVA_ROBOTS_SARLAVHA })
    }

    const [dbUser, azolik] = await Promise.all([
      prisma.user.findUnique({ where: { id: userId }, select: { isBanned: true } }),
      kursAzolikHolati(userId, session.user.role),
    ])
    if (!dbUser || dbUser.isBanned) {
      return NextResponse.json({ error: 'Kirish cheklangan' }, { status: 403, headers: ILOVA_ROBOTS_SARLAVHA })
    }
    if (!azolik.kirishRuxsati) {
      return NextResponse.json({ error: 'Ruxsat yo‘q' }, { status: 403, headers: ILOVA_ROBOTS_SARLAVHA })
    }

    const test = await prisma.kursMavzuTest.findUnique({
      where: { id: testId },
      select: { id: true, kursId: true, savollar: true },
    })
    if (!test || (!azolik.adminmi && !azolik.biriktirilganKurslar.some((k) => k.id === test.kursId))) {
      return NextResponse.json({ error: 'Test topilmadi' }, { status: 404, headers: ILOVA_ROBOTS_SARLAVHA })
    }

    const savollar = Array.isArray(test.savollar) ? test.savollar : []
    if (!savollar.some((s) => s && s.id === savolId)) {
      return NextResponse.json({ error: 'Savol topilmadi' }, { status: 404, headers: ILOVA_ROBOTS_SARLAVHA })
    }

    if (!azolik.adminmi) {
      const urinishBor = await prisma.kursMavzuUrinish.findFirst({
        where: { testId, userId },
        select: { id: true },
      })
      if (!urinishBor) {
        return NextResponse.json(
          { error: 'Avval testni boshlang' },
          { status: 403, headers: ILOVA_ROBOTS_SARLAVHA },
        )
      }
    }

    if (amal === 'belgila') {
      const mavjud = await prisma.ilovaSavolBelgi.findUnique({
        where: {
          userId_testId_savolId_turi: { userId, testId, savolId, turi: 'saqlangan' },
        },
        select: { id: true },
      })
      if (mavjud) {
        await prisma.ilovaSavolBelgi.delete({ where: { id: mavjud.id } })
        return NextResponse.json({ success: true, saqlangan: false }, { headers: ILOVA_ROBOTS_SARLAVHA })
      }
      await prisma.ilovaSavolBelgi.create({
        data: { userId, testId, savolId, turi: 'saqlangan' },
      })
      return NextResponse.json({ success: true, saqlangan: true }, { headers: ILOVA_ROBOTS_SARLAVHA })
    }

    if (amal === 'xato_hal') {
      await prisma.ilovaSavolBelgi.deleteMany({
        where: { userId, testId, savolId, turi: 'xato' },
      })
      return NextResponse.json({ success: true }, { headers: ILOVA_ROBOTS_SARLAVHA })
    }

    return NextResponse.json({ error: 'Noma’lum amal' }, { status: 400, headers: ILOVA_ROBOTS_SARLAVHA })
  } catch (e) {
    console.error('[ilova mashq POST]', e)
    return NextResponse.json({ error: 'Server xatosi' }, { status: 500, headers: ILOVA_ROBOTS_SARLAVHA })
  }
}
