// app/api/ilova/kurs/qollanma/route.js
// Himoyalangan PDF qo'llanma oqimi (yuklab olishsiz) va bet-ma-bet faol o'qish vaqtini hisoblash.
import { NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/app/api/auth/[...nextauth]/route'
import { prisma } from '@/lib/prisma'
import { ILOVA_ROBOTS_SARLAVHA } from '@/lib/ilova-kurs'
import { kursAzolikHolati } from '@/lib/ilova-kurs-reyting'
import { r2ImzolanganHavola, r2KonfigOl } from '@/lib/ilova-video'

export const dynamic = 'force-dynamic'

function oqishFoizi(oqish, qollanma) {
  const minSoniya = Math.max(15, Number(qollanma?.minOqishSoniya) || 120)
  const jamiBet = Math.max(1, Number(qollanma?.betlarSoni) || 1)
  const betlar = Array.isArray(oqish?.korilganBetlar) ? oqish.korilganBetlar : []
  if (oqish?.tugallandi) return 100
  const vaqtNisbat = Math.min(1, (Number(oqish?.yigilganSoniya) || 0) / minSoniya)
  const betNisbat = Math.min(1, betlar.length / jamiBet)
  return Math.min(99, Math.round((vaqtNisbat * 0.65 + betNisbat * 0.35) * 100))
}

export async function GET(request) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Kirish talab qilinadi' }, { status: 401, headers: ILOVA_ROBOTS_SARLAVHA })
    }

    const url = new URL(request.url)
    const id = (url.searchParams.get('id') || '').trim()
    const stream = url.searchParams.get('stream') === '1'
    if (!id) {
      return NextResponse.json({ error: 'Qo‘llanma ID ko‘rsatilmagan' }, { status: 400, headers: ILOVA_ROBOTS_SARLAVHA })
    }

    const [dbUser, qollanma, azolik] = await Promise.all([
      prisma.user.findUnique({ where: { id: session.user.id }, select: { id: true, isBanned: true } }),
      prisma.kursQollanma.findUnique({ where: { id } }),
      kursAzolikHolati(session.user.id, session.user.role),
    ])

    if (!dbUser || dbUser.isBanned) {
      return NextResponse.json({ error: 'Hisobingiz bloklangan' }, { status: 403, headers: ILOVA_ROBOTS_SARLAVHA })
    }
    if (!qollanma) {
      return NextResponse.json({ error: 'Qo‘llanma topilmadi' }, { status: 404, headers: ILOVA_ROBOTS_SARLAVHA })
    }
    if (!azolik.adminmi && qollanma.holat !== 'faol') {
      return NextResponse.json({ error: 'Bu qo‘llanma hozir yopiq' }, { status: 403, headers: ILOVA_ROBOTS_SARLAVHA })
    }

    const ruxsatKurs = azolik.biriktirilganKurslar.find((k) => k.id === qollanma.kursId)
    if (!azolik.adminmi && !ruxsatKurs) {
      return NextResponse.json({ error: 'Bu kursga obunangiz yo‘q' }, { status: 403, headers: ILOVA_ROBOTS_SARLAVHA })
    }
    if (
      !azolik.adminmi &&
      ruxsatKurs?.sinovDarsChegarasi != null &&
      qollanma.darsRaqam > Number(ruxsatKurs.sinovDarsChegarasi)
    ) {
      return NextResponse.json(
        { error: `3 kunlik sinovda faqat 1–${ruxsatKurs.sinovDarsChegarasi}-darslar ochiq.` },
        { status: 403, headers: ILOVA_ROBOTS_SARLAVHA },
      )
    }

    if (stream) {
      let manbaUrl = qollanma.faylUrl
      if (qollanma.r2Kalit && r2KonfigOl().tayyor) {
        manbaUrl = r2ImzolanganHavola({ method: 'GET', kalit: qollanma.r2Kalit, muddatSoniya: 300 })
      }
      if (!manbaUrl) {
        return NextResponse.json({ error: 'PDF fayl manzili topilmadi' }, { status: 404 })
      }

      const pdfCtrl = new AbortController()
      const pdfTimer = setTimeout(() => pdfCtrl.abort(), 25000)
      try {
        const pdfRes = await fetch(manbaUrl, { cache: 'no-store', signal: pdfCtrl.signal })
        if (!pdfRes.ok) {
          return NextResponse.json({ error: 'PDF faylni yuklab bo‘lmadi' }, { status: 502, headers: ILOVA_ROBOTS_SARLAVHA })
        }
        const bytes = await pdfRes.arrayBuffer()
        return new NextResponse(bytes, {
          status: 200,
          headers: {
            'Content-Type': 'application/pdf',
            'Content-Disposition': 'inline',
            'X-Content-Type-Options': 'nosniff',
            ...ILOVA_ROBOTS_SARLAVHA,
          },
        })
      } catch {
        return NextResponse.json(
          { error: 'Internet sekinligi sababli PDF yuklanmadi — qayta urinib ko‘ring.' },
          { status: 504, headers: ILOVA_ROBOTS_SARLAVHA },
        )
      } finally {
        clearTimeout(pdfTimer)
      }
    }

    const oqish = await prisma.kursQollanmaOqish.findUnique({
      where: { qollanmaId_userId: { qollanmaId: qollanma.id, userId: session.user.id } },
    })

    return NextResponse.json(
      {
        success: true,
        qollanma: {
          id: qollanma.id,
          kursId: qollanma.kursId,
          darsRaqam: qollanma.darsRaqam,
          nomi: qollanma.nomi,
          tavsif: qollanma.tavsif,
          betlarSoni: qollanma.betlarSoni,
          minOqishSoniya: qollanma.minOqishSoniya,
          majburiy: qollanma.majburiy,
          oqish: {
            oxirgiBet: oqish?.oxirgiBet || 1,
            korilganBetlar: Array.isArray(oqish?.korilganBetlar) ? oqish.korilganBetlar : [],
            yigilganSoniya: oqish?.yigilganSoniya || 0,
            foiz: oqishFoizi(oqish, qollanma),
            tugallandi: Boolean(oqish?.tugallandi),
          },
        },
        streamUrl: `/api/ilova/kurs/qollanma?id=${encodeURIComponent(qollanma.id)}&stream=1`,
      },
      { headers: ILOVA_ROBOTS_SARLAVHA },
    )
  } catch (e) {
    console.error('[ilova qollanma GET]', e)
    return NextResponse.json({ error: 'Qo‘llanmani ochishda xatolik' }, { status: 500, headers: ILOVA_ROBOTS_SARLAVHA })
  }
}

export async function POST(request) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Kirish talab qilinadi' }, { status: 401, headers: ILOVA_ROBOTS_SARLAVHA })
    }

    const body = await request.json().catch(() => ({}))
    const qollanmaId = String(body.qollanmaId || '').trim()
    const kirish = Boolean(body.kirish)
    const bet = Math.max(1, Math.min(2000, Math.floor(Number(body.oxirgiBet) || 1)))
    const jamiBetKirish = body.betlarSoni ? Math.max(1, Math.min(2000, Math.floor(Number(body.betlarSoni)))) : null

    if (!qollanmaId) {
      return NextResponse.json({ error: 'Qo‘llanma ID kerak' }, { status: 400, headers: ILOVA_ROBOTS_SARLAVHA })
    }

    const [dbUser, qollanma, azolik] = await Promise.all([
      prisma.user.findUnique({ where: { id: session.user.id }, select: { id: true, isBanned: true } }),
      prisma.kursQollanma.findUnique({ where: { id: qollanmaId } }),
      kursAzolikHolati(session.user.id, session.user.role),
    ])
    if (!dbUser || dbUser.isBanned) {
      return NextResponse.json({ error: 'Hisobingiz bloklangan' }, { status: 403, headers: ILOVA_ROBOTS_SARLAVHA })
    }
    if (!qollanma) {
      return NextResponse.json({ error: 'Qo‘llanma topilmadi' }, { status: 404, headers: ILOVA_ROBOTS_SARLAVHA })
    }
    if (!azolik.adminmi && qollanma.holat !== 'faol') {
      return NextResponse.json({ error: 'Bu qo‘llanma hozir yopiq' }, { status: 403, headers: ILOVA_ROBOTS_SARLAVHA })
    }
    const ruxsatKurs = azolik.biriktirilganKurslar.find((k) => k.id === qollanma.kursId)
    if (!azolik.adminmi && !ruxsatKurs) {
      return NextResponse.json({ error: 'Ruxsat yo‘q' }, { status: 403, headers: ILOVA_ROBOTS_SARLAVHA })
    }
    if (
      !azolik.adminmi &&
      ruxsatKurs?.sinovDarsChegarasi != null &&
      qollanma.darsRaqam > Number(ruxsatKurs.sinovDarsChegarasi)
    ) {
      return NextResponse.json(
        { error: `3 kunlik sinovda faqat 1–${ruxsatKurs.sinovDarsChegarasi}-darslar ochiq.` },
        { status: 403, headers: ILOVA_ROBOTS_SARLAVHA },
      )
    }

    // Agar haqiqiy betlar soni bazada hali 1 bo'lsa va PDF viewer aniqlagan bo'lsa yangilab qo'yamiz
    const jamiBet =
      jamiBetKirish && jamiBetKirish > qollanma.betlarSoni
        ? jamiBetKirish
        : Math.max(1, Number(qollanma.betlarSoni) || 1)
    if (jamiBet !== qollanma.betlarSoni) {
      await prisma.kursQollanma.update({
        where: { id: qollanma.id },
        data: { betlarSoni: jamiBet },
      }).catch(() => {})
    }

    const hozir = new Date()
    const avvalgi = await prisma.kursQollanmaOqish.findUnique({
      where: { qollanmaId_userId: { qollanmaId: qollanma.id, userId: session.user.id } },
    })

    const oxirgiMs = avvalgi?.oxirgiHeartbeatAt ? new Date(avvalgi.oxirgiHeartbeatAt).getTime() : 0
    const deltaWall = kirish
      ? 0
      : oxirgiMs
        ? Math.max(0, Math.min(18, Math.round((hozir.getTime() - oxirgiMs) / 1000)))
        : 0
    const yangiSoniya = (avvalgi?.yigilganSoniya || 0) + (deltaWall > 0 ? deltaWall : 0)

    const eskiBetlar = Array.isArray(avvalgi?.korilganBetlar) ? avvalgi.korilganBetlar : []
    const betSet = new Set(eskiBetlar.map((n) => Number(n)).filter((n) => n >= 1 && n <= jamiBet))
    if (bet <= jamiBet) betSet.add(bet)
    const yangiBetlar = [...betSet].sort((a, b) => a - b)

    const minSoniya = Math.max(15, Number(qollanma.minOqishSoniya) || 120)
    const oldinTugagan = Boolean(avvalgi?.tugallandi)
    const yangiTugallandi = oldinTugagan || (yangiSoniya >= minSoniya && yangiBetlar.length >= jamiBet)

    const saqlangan = await prisma.kursQollanmaOqish.upsert({
      where: { qollanmaId_userId: { qollanmaId: qollanma.id, userId: session.user.id } },
      create: {
        qollanmaId: qollanma.id,
        userId: session.user.id,
        oxirgiBet: Math.min(bet, jamiBet),
        korilganBetlar: yangiBetlar,
        yigilganSoniya: yangiSoniya,
        tugallandi: yangiTugallandi,
        oxirgiHeartbeatAt: hozir,
        tugallanganAt: yangiTugallandi ? hozir : null,
      },
      update: {
        oxirgiBet: Math.min(bet, jamiBet),
        korilganBetlar: yangiBetlar,
        yigilganSoniya: yangiSoniya,
        tugallandi: yangiTugallandi,
        oxirgiHeartbeatAt: hozir,
        ...(yangiTugallandi && !oldinTugagan ? { tugallanganAt: hozir } : {}),
      },
    })

    return NextResponse.json(
      {
        success: true,
        yangiTugallandi: yangiTugallandi && !oldinTugagan,
        oqish: {
          oxirgiBet: saqlangan.oxirgiBet,
          korilganBetlar: yangiBetlar,
          yigilganSoniya: saqlangan.yigilganSoniya,
          foiz: oqishFoizi(saqlangan, { ...qollanma, betlarSoni: jamiBet }),
          tugallandi: saqlangan.tugallandi,
        },
      },
      { headers: ILOVA_ROBOTS_SARLAVHA },
    )
  } catch (e) {
    console.error('[ilova qollanma POST]', e)
    return NextResponse.json({ error: 'O‘qish holatini saqlab bo‘lmadi' }, { status: 500, headers: ILOVA_ROBOTS_SARLAVHA })
  }
}
