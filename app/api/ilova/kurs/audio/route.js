// app/api/ilova/kurs/audio/route.js
// O'quvchilar uchun himoyalangan audio kitob oqimi (R2 signed URL yoki Range proxy) va tinglash progressi API.
import { NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/app/api/auth/[...nextauth]/route'
import { prisma } from '@/lib/prisma'
import { ILOVA_ROBOTS_SARLAVHA } from '@/lib/ilova-kurs'
import { kursAzolikHolati } from '@/lib/ilova-kurs-reyting'
import { r2ImzolanganHavola, r2KonfigOl } from '@/lib/ilova-video'

export const dynamic = 'force-dynamic'

function tinglashXulosasi(audio, tinglash) {
  const jami = Math.max(Number(audio?.davomiylikSoniya) || 0, Number(tinglash?.jamiSoniya) || 0)
  const oxirgi = Math.max(0, Number(tinglash?.oxirgiSoniya) || 0)
  const foiz = tinglash?.tinglandi
    ? 100
    : jami > 0
      ? Math.min(99, Math.round((oxirgi / jami) * 100))
      : 0
  return {
    oxirgiSoniya: oxirgi,
    jamiSoniya: jami,
    foiz,
    tinglandi: Boolean(tinglash?.tinglandi),
  }
}

export async function GET(request) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Kirish talab qilinadi' }, { status: 401, headers: ILOVA_ROBOTS_SARLAVHA })
    }

    const dbUser = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: { id: true, role: true, isBanned: true },
    })
    if (!dbUser || dbUser.isBanned) {
      return NextResponse.json({ error: 'Kirish cheklangan' }, { status: 403, headers: ILOVA_ROBOTS_SARLAVHA })
    }

    const url = new URL(request.url)
    const audioId = (url.searchParams.get('audioId') || '').trim()
    const stream = url.searchParams.get('stream') === '1'
    if (!audioId) {
      return NextResponse.json({ error: 'Audio ID ko‘rsatilmagan' }, { status: 400, headers: ILOVA_ROBOTS_SARLAVHA })
    }

    const [audio, azolik] = await Promise.all([
      prisma.kursAudio.findUnique({
        where: { id: audioId },
        include: { kurs: { select: { id: true, nomi: true, faol: true } } },
      }),
      kursAzolikHolati(dbUser.id, dbUser.role),
    ])

    if (!audio || !audio.kurs?.faol) {
      return NextResponse.json({ error: 'Audio bob topilmadi' }, { status: 404, headers: ILOVA_ROBOTS_SARLAVHA })
    }
    if (!azolik.adminmi && audio.holat !== 'faol') {
      return NextResponse.json({ error: 'Bu audio bob hozir yopiq' }, { status: 403, headers: ILOVA_ROBOTS_SARLAVHA })
    }

    const ruxsatKurs = azolik.biriktirilganKurslar.find((k) => k.id === audio.kursId)
    if (!azolik.adminmi && !ruxsatKurs) {
      return NextResponse.json({ error: 'Bu kursga obunangiz yo‘q' }, { status: 403, headers: ILOVA_ROBOTS_SARLAVHA })
    }
    if (
      !azolik.adminmi &&
      ruxsatKurs?.sinovDarsChegarasi != null &&
      audio.darsRaqam > Number(ruxsatKurs.sinovDarsChegarasi)
    ) {
      return NextResponse.json(
        { error: `3 kunlik sinovda faqat 1–${ruxsatKurs.sinovDarsChegarasi}-boblar ochiq.` },
        { status: 403, headers: ILOVA_ROBOTS_SARLAVHA },
      )
    }

    if (stream) {
      if (audio.manbaTuri === 'r2' && audio.r2Kalit && r2KonfigOl().tayyor) {
        const signed = r2ImzolanganHavola({ method: 'GET', kalit: audio.r2Kalit, muddatSoniya: 1200 })
        return NextResponse.redirect(signed, { status: 302, headers: ILOVA_ROBOTS_SARLAVHA })
      }
      const manbaUrl = audio.audioUrl
      if (!manbaUrl) {
        return NextResponse.json({ error: 'Audio fayl manzili topilmadi' }, { status: 404 })
      }

      const rangeHeader = request.headers.get('range')
      const upstreamHeaders = {}
      if (rangeHeader) upstreamHeaders.Range = rangeHeader

      const controller = new AbortController()
      const timer = setTimeout(() => controller.abort(), 25000)
      let upstream
      try {
        upstream = await fetch(manbaUrl, {
          headers: upstreamHeaders,
          cache: 'no-store',
          signal: controller.signal,
        })
      } catch (err) {
        if (err?.name === 'AbortError') {
          return NextResponse.json(
            { error: 'Audio yuklash vaqti tugadi. Qayta urinib ko‘ring.' },
            { status: 504, headers: ILOVA_ROBOTS_SARLAVHA },
          )
        }
        throw err
      } finally {
        clearTimeout(timer)
      }
      if (!upstream.ok && upstream.status !== 206) {
        return NextResponse.json({ error: 'Audio faylni oqib bo‘lmadi' }, { status: 502 })
      }

      const resHeaders = {
        'Content-Type': upstream.headers.get('content-type') || 'audio/mpeg',
        'Accept-Ranges': upstream.headers.get('accept-ranges') || 'bytes',
        'Content-Disposition': 'inline',
        'X-Content-Type-Options': 'nosniff',
        ...ILOVA_ROBOTS_SARLAVHA,
      }
      const len = upstream.headers.get('content-length')
      const contentRange = upstream.headers.get('content-range')
      if (len) resHeaders['Content-Length'] = len
      if (contentRange) resHeaders['Content-Range'] = contentRange

      return new NextResponse(upstream.body, {
        status: upstream.status === 206 ? 206 : 200,
        headers: resHeaders,
      })
    }

    let playUrl = `/api/ilova/kurs/audio?audioId=${encodeURIComponent(audio.id)}&stream=1`
    if (audio.manbaTuri === 'r2' && audio.r2Kalit && r2KonfigOl().tayyor) {
      playUrl = r2ImzolanganHavola({ method: 'GET', kalit: audio.r2Kalit, muddatSoniya: 1200 })
    }

    const tinglash = await prisma.kursAudioTinglash.findUnique({
      where: { audioId_userId: { audioId: audio.id, userId: dbUser.id } },
    })

    return NextResponse.json(
      {
        success: true,
        url: playUrl,
        audio: {
          id: audio.id,
          kursId: audio.kursId,
          darsRaqam: audio.darsRaqam,
          nomi: audio.nomi,
          tavsif: audio.tavsif,
          muqovaUrl: audio.muqovaUrl,
          davomiylikSoniya: audio.davomiylikSoniya,
          tinglash: tinglashXulosasi(audio, tinglash),
        },
      },
      { headers: ILOVA_ROBOTS_SARLAVHA },
    )
  } catch (e) {
    console.error('[ilova audio GET]', e)
    return NextResponse.json({ error: 'Server xatosi' }, { status: 500, headers: ILOVA_ROBOTS_SARLAVHA })
  }
}

export async function POST(request) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Kirish talab qilinadi' }, { status: 401, headers: ILOVA_ROBOTS_SARLAVHA })
    }

    const dbUser = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: { id: true, role: true, isBanned: true },
    })
    if (!dbUser || dbUser.isBanned) {
      return NextResponse.json({ error: 'Kirish cheklangan' }, { status: 403, headers: ILOVA_ROBOTS_SARLAVHA })
    }

    const body = await request.json().catch(() => ({}))
    const audioId = String(body.audioId || '').trim()
    if (!audioId) {
      return NextResponse.json({ error: 'Audio ID kerak' }, { status: 400, headers: ILOVA_ROBOTS_SARLAVHA })
    }

    const [audio, azolik] = await Promise.all([
      prisma.kursAudio.findUnique({
        where: { id: audioId },
        include: { kurs: { select: { faol: true } } },
      }),
      kursAzolikHolati(dbUser.id, dbUser.role),
    ])
    if (!audio || !audio.kurs?.faol) {
      return NextResponse.json({ error: 'Audio topilmadi' }, { status: 404, headers: ILOVA_ROBOTS_SARLAVHA })
    }
    if (!azolik.adminmi && audio.holat !== 'faol') {
      return NextResponse.json({ error: 'Bu audio bob hozir yopiq' }, { status: 403, headers: ILOVA_ROBOTS_SARLAVHA })
    }
    const ruxsatKurs = azolik.biriktirilganKurslar.find((k) => k.id === audio.kursId)
    if (!azolik.adminmi && !ruxsatKurs) {
      return NextResponse.json({ error: 'Ruxsat yo‘q' }, { status: 403, headers: ILOVA_ROBOTS_SARLAVHA })
    }
    if (
      !azolik.adminmi &&
      ruxsatKurs?.sinovDarsChegarasi != null &&
      audio.darsRaqam > Number(ruxsatKurs.sinovDarsChegarasi)
    ) {
      return NextResponse.json({ error: 'Sinov chegarasidan tashqarida' }, { status: 403, headers: ILOVA_ROBOTS_SARLAVHA })
    }

    const xomJoriy = Math.max(0, Math.floor(Number(body.oxirgiSoniya) || 0))
    const jami = Math.max(Number(audio.davomiylikSoniya) || 0, Math.floor(Number(body.jamiSoniya) || 0))
    const joriy = jami > 0 ? Math.min(xomJoriy, jami) : Math.min(xomJoriy, 36000)

    if (jami > 0 && !audio.davomiylikSoniya) {
      await prisma.kursAudio
        .update({ where: { id: audio.id }, data: { davomiylikSoniya: jami } })
        .catch(() => {})
    }

    const old = await prisma.kursAudioTinglash.findUnique({
      where: { audioId_userId: { audioId: audio.id, userId: dbUser.id } },
    })

    const tugadi = Boolean(old?.tinglandi) || (jami > 0 && joriy >= Math.floor(jami * 0.9))

    const saqlangan = await prisma.kursAudioTinglash.upsert({
      where: { audioId_userId: { audioId: audio.id, userId: dbUser.id } },
      create: {
        audioId: audio.id,
        userId: dbUser.id,
        oxirgiSoniya: joriy,
        jamiSoniya: jami,
        tinglandi: tugadi,
      },
      update: {
        oxirgiSoniya: joriy,
        jamiSoniya: Math.max(old?.jamiSoniya || 0, jami),
        tinglandi: tugadi,
        oxirgiTinglanganAt: new Date(),
      },
    })

    return NextResponse.json(
      {
        success: true,
        tinglash: tinglashXulosasi(audio, saqlangan),
        yangiTinglandi: !old?.tinglandi && saqlangan.tinglandi,
      },
      { headers: ILOVA_ROBOTS_SARLAVHA },
    )
  } catch (e) {
    console.error('[ilova audio POST]', e)
    return NextResponse.json({ error: 'Saqlashda xatolik' }, { status: 500, headers: ILOVA_ROBOTS_SARLAVHA })
  }
}
