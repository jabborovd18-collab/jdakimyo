// app/api/ilova/kurs/reyting/route.js
// /ilova/kurs ichidagi filtrlanadigan TOP-5 mavzu reytingi va umumiy kurs XP reytingi.
import { NextResponse } from 'next/server'
import { ilovaSessiyaOl } from '@/lib/ilova-sessiya'
import { prisma } from '@/lib/prisma'
import { ILOVA_ROBOTS_SARLAVHA } from '@/lib/ilova-kurs'
import {
  BEPUL_YOPILGAN_XABARLAR,
  bepulOchiqTestlarniAjrat,
  bepulTestlarniTartibla,
  ilovaFaqatBepulBosqichmi,
} from '@/lib/ilova-bepul'
import {
  kursAzolikHolati,
  kursTestReytinginiOl,
  kursUmumiyReytinginiOl,
} from '@/lib/ilova-kurs-reyting'
import { reytingQatoriniTozala } from '@/lib/maxfiylik'

export const dynamic = 'force-dynamic'

function userReytingniTozala(user, menmi) {
  const toza = reytingQatoriniTozala(user, { menmi })
  return {
    fullName: toza.ism,
    avatar: toza.avatar,
    profilId: toza.profilId,
    maxfiy: toza.maxfiy,
    profilOchiq: toza.profilOchiq,
  }
}

function bepulReytingniTozala(mavzuReyting, viewerId) {
  if (!mavzuReyting) {
    return { top5: [], joriyOrin: null, jamiIshtirokchilar: 0, mukofotOlganlar: [] }
  }
  const tozaQator = (q) => {
    const menmi = Boolean(viewerId && q.userId === viewerId)
    const u = userReytingniTozala(q.user, menmi)
    return {
      orin: q.orin,
      urinishId: q.urinishId,
      ...(menmi ? { userId: q.userId } : {}),
      menmi,
      profilId: u.profilId,
      maxfiy: u.maxfiy,
      profilOchiq: u.profilOchiq,
      user: u,
      ball: q.ball,
      jamiSavollar: q.jamiSavollar,
      foiz: q.foiz,
      sarflanganSoniya: q.sarflanganSoniya,
      yakunlanganVaqt: q.yakunlanganVaqt,
    }
  }
  return {
    top5: (mavzuReyting.top5 || []).map(tozaQator),
    joriyOrin: mavzuReyting.joriyOrin ? tozaQator(mavzuReyting.joriyOrin) : null,
    jamiIshtirokchilar: mavzuReyting.jamiIshtirokchilar || 0,
    mukofotOlganlar: [],
  }
}

function kursReytingniTozala(mavzuReyting, umumiyReyting, viewerId) {
  const tozaMavzuQator = (q) => {
    const menmi = Boolean(viewerId && q.userId === viewerId)
    const u = userReytingniTozala(q.user, menmi)
    return {
      ...q,
      ...(menmi ? {} : { userId: null }),
      menmi,
      profilId: u.profilId,
      maxfiy: u.maxfiy,
      profilOchiq: u.profilOchiq,
      user: u,
    }
  }
  const tozaMukofot = (m) => {
    const menmi = Boolean(viewerId && m.userId === viewerId)
    const u = userReytingniTozala(m.user, menmi)
    return {
      ...m,
      ...(menmi ? {} : { userId: null }),
      menmi,
      profilId: u.profilId,
      maxfiy: u.maxfiy,
      profilOchiq: u.profilOchiq,
      user: u,
    }
  }
  const tozaUmumiy = (q) => {
    const menmi = Boolean(viewerId && q.userId === viewerId)
    const u = userReytingniTozala(q.user, menmi)
    return {
      ...q,
      ...(menmi ? {} : { userId: null }),
      menmi,
      profilId: u.profilId,
      maxfiy: u.maxfiy,
      profilOchiq: u.profilOchiq,
      user: u,
    }
  }
  const mavzuToza = mavzuReyting
    ? (() => {
        const { oltinchiNomzod: _omitted, ...qolgan } = mavzuReyting
        return {
          ...qolgan,
          top5: (mavzuReyting.top5 || []).map(tozaMavzuQator),
          joriyOrin: mavzuReyting.joriyOrin ? tozaMavzuQator(mavzuReyting.joriyOrin) : null,
          mukofotOlganlar: (mavzuReyting.mukofotOlganlar || []).map(tozaMukofot),
        }
      })()
    : { top5: [], joriyOrin: null, jamiIshtirokchilar: 0, mukofotOlganlar: [] }
  return {
    mavzuReyting: mavzuToza,
    umumiyReyting: (umumiyReyting || []).map(tozaUmumiy),
  }
}

export async function GET(request) {
  try {
    const session = await ilovaSessiyaOl(request)
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Avval tizimga kiring' }, { status: 401, headers: ILOVA_ROBOTS_SARLAVHA })
    }

    const userId = session.user.id
    const dbUser = await prisma.user.findUnique({ where: { id: userId }, select: { role: true, isBanned: true } })
    if (!dbUser || dbUser.isBanned) {
      return NextResponse.json({ error: 'Kirish cheklangan' }, { status: 403, headers: ILOVA_ROBOTS_SARLAVHA })
    }

    const url = new URL(request.url)
    if (ilovaFaqatBepulBosqichmi()) {
      const xomTestlar = await prisma.kursMavzuTest.findMany({
        where: {
          holat: 'faol',
          testTuri: { in: ['sinf', 'abituriyent'] },
          majburiyVideoId: null,
        },
        orderBy: [{ sinf: 'asc' }, { tartib: 'asc' }, { createdAt: 'desc' }],
        select: {
          id: true,
          kursId: true,
          slug: true,
          nomi: true,
          mavzuNomi: true,
          testTuri: true,
          sinf: true,
          darsRaqam: true,
          tartib: true,
          holat: true,
          majburiyVideoId: true,
          kurs: { select: { id: true, faol: true, ketmaKet: true, turkumTuri: true } },
        },
      })
      const ochiqTestlar = bepulTestlarniTartibla(await bepulOchiqTestlarniAjrat(xomTestlar, prisma))
      const xomTestId = url.searchParams.get('testId')?.trim() || ''
      if (xomTestId && !ochiqTestlar.some((t) => t.id === xomTestId)) {
        return NextResponse.json({ error: BEPUL_YOPILGAN_XABARLAR.test }, { status: 403, headers: ILOVA_ROBOTS_SARLAVHA })
      }
      const tanlangan =
        (xomTestId ? ochiqTestlar.find((t) => t.id === xomTestId) : ochiqTestlar[0]) || null
      const tozaTestlar = ochiqTestlar.map((t) => ({
        id: t.id,
        nomi: t.nomi,
        mavzuNomi: t.mavzuNomi,
        testTuri: t.testTuri,
        sinf: t.sinf,
      }))
      const tanlanganTest = tanlangan
        ? {
            id: tanlangan.id,
            nomi: tanlangan.nomi,
            mavzuNomi: tanlangan.mavzuNomi,
            testTuri: tanlangan.testTuri,
            sinf: tanlangan.sinf,
          }
        : null
      const xomMavzu = tanlanganTest
        ? await kursTestReytinginiOl({ testId: tanlanganTest.id, joriyUserId: userId, mukofotsiz: true })
        : null
      return NextResponse.json(
        {
          success: true,
          kurslar: [],
          testlar: tozaTestlar,
          tanlanganTest,
          mavzuReyting: bepulReytingniTozala(xomMavzu, userId),
          umumiyReyting: [],
        },
        { headers: ILOVA_ROBOTS_SARLAVHA },
      )
    }

    const azolik = await kursAzolikHolati(userId, dbUser.role || session.user.role)
    if (!azolik.kirishRuxsati) {
      return NextResponse.json({ error: 'Kurs a’zoligi yo‘q' }, { status: 403, headers: ILOVA_ROBOTS_SARLAVHA })
    }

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

    const tozalangan = kursReytingniTozala(mavzuReyting, umumiyReyting, userId)

    return NextResponse.json(
      {
        success: true,
        kurslar: reytingKurslar,
        testlar,
        tanlanganTest,
        mavzuReyting: tozalangan.mavzuReyting,
        umumiyReyting: tozalangan.umumiyReyting,
      },
      { headers: ILOVA_ROBOTS_SARLAVHA },
    )
  } catch (e) {
    console.error('[ilova reyting GET]', e)
    return NextResponse.json({ error: 'Server xatosi' }, { status: 500, headers: ILOVA_ROBOTS_SARLAVHA })
  }
}
