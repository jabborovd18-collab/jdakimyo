// app/api/ilova/kurs/audio/route.js
// O'quvchilar uchun himoyalangan audio kitob oqimi (R2 signed URL yoki Range proxy) va tinglash progressi API.
import { NextResponse } from 'next/server'
import { ilovaSessiyaOl } from '@/lib/ilova-sessiya'
import { prisma } from '@/lib/prisma'
import { ILOVA_ROBOTS_SARLAVHA } from '@/lib/ilova-kurs'
import { kursAzolikHolati } from '@/lib/ilova-kurs-reyting'
import { r2ImzolanganHavola, r2KonfigOl } from '@/lib/ilova-video'
import { xavfsizTashqiHttpsTekshir } from '@/lib/xavfsiz'

export const dynamic = 'force-dynamic'

const audioSyncNavbatMap = new Map()

async function audioQulfiBilan(kalit, vazifa) {
  const oldingi = audioSyncNavbatMap.get(kalit) || Promise.resolve()
  let yakunla
  const joriy = new Promise((resolve) => {
    yakunla = resolve
  })
  const zanjir = oldingi.then(() => joriy)
  audioSyncNavbatMap.set(kalit, zanjir)
  try {
    await oldingi
    return await vazifa()
  } finally {
    yakunla()
    if (audioSyncNavbatMap.get(kalit) === zanjir) {
      audioSyncNavbatMap.delete(kalit)
    }
  }
}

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
    const session = await ilovaSessiyaOl(request)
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
      const xomUrl = audio.audioUrl
      if (!xomUrl) {
        return NextResponse.json({ error: 'Audio fayl manzili topilmadi' }, { status: 404, headers: ILOVA_ROBOTS_SARLAVHA })
      }
      const xavfsiz = await xavfsizTashqiHttpsTekshir(xomUrl)
      if (!xavfsiz.ok) {
        return NextResponse.json({ error: 'Audio manzili xavfsizlik tekshiruvidan o‘tmadi' }, { status: 400, headers: ILOVA_ROBOTS_SARLAVHA })
      }
      const manbaUrl = xavfsiz.url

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
          redirect: 'error',
          signal: controller.signal,
        })
      } catch (err) {
        if (err?.name === 'AbortError') {
          return NextResponse.json(
            { error: 'Audio yuklash vaqti tugadi. Qayta urinib ko‘ring.' },
            { status: 504, headers: ILOVA_ROBOTS_SARLAVHA },
          )
        }
        return NextResponse.json(
          { error: 'Audio manzili xavfsiz emas yoki qayta yo‘naltirildi.' },
          { status: 502, headers: ILOVA_ROBOTS_SARLAVHA },
        )
      } finally {
        clearTimeout(timer)
      }
      if (!upstream.ok && upstream.status !== 206) {
        return NextResponse.json({ error: 'Audio faylni oqib bo‘lmadi' }, { status: 502, headers: ILOVA_ROBOTS_SARLAVHA })
      }

      const rawUpstreamCt = String(upstream.headers.get('content-type') || '').toLowerCase()
      const cleanUpstreamCt = rawUpstreamCt.split(';')[0].trim()
      if (cleanUpstreamCt && !cleanUpstreamCt.startsWith('audio/') && cleanUpstreamCt !== 'application/octet-stream') {
        return NextResponse.json({ error: 'Audio fayl turi ruxsat etilmagan.' }, { status: 502, headers: ILOVA_ROBOTS_SARLAVHA })
      }

      const resHeaders = {
        'Content-Type': cleanUpstreamCt.startsWith('audio/') ? cleanUpstreamCt : 'audio/mpeg',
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
    const session = await ilovaSessiyaOl(request)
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
    const bazadagiJami = Number(audio.davomiylikSoniya) || 0
    const jami = bazadagiJami > 0 ? bazadagiJami : Math.max(0, Math.floor(Number(body.jamiSoniya) || 0))
    const joriy = jami > 0 ? Math.min(xomJoriy, jami) : Math.min(xomJoriy, 36000)
    // Talaba hech qachon global KursAudio jadvalini o'zgartira olmaydi (davomiylik faqat o'qituvchi/admin tomonidan o'rnatiladi).

    const hozirMs = Date.now()
    const xomHodisaMs = Number(body.hodisaVaqtiMs)
    const hodisaMsYaroqli =
      Number.isFinite(xomHodisaMs) && xomHodisaMs >= hozirMs - 300_000 && xomHodisaMs <= hozirMs + 5_000
    const hodisaSana = hodisaMsYaroqli ? new Date(Math.min(hozirMs, Math.floor(xomHodisaMs))) : new Date(hozirMs)
    const avtoHeartbeat = body.avtoHeartbeat === true

    const natija = await audioQulfiBilan(`${dbUser.id}:${audio.id}`, async () => {
      const old = await prisma.kursAudioTinglash.findUnique({
        where: { audioId_userId: { audioId: audio.id, userId: dbUser.id } },
      })

      const eskiVaqtMs = old?.oxirgiTinglanganAt ? new Date(old.oxirgiTinglanganAt).getTime() : 0
      // Tarmoqda ushlanib qolgan eski so'rov yangi pauza yoki ataylab siljitilgan vaqtni buzmasligi shart
      if (old && hodisaMsYaroqli && hodisaSana.getTime() < eskiVaqtMs) {
        return { saqlangan: old, old, eskirganSorov: true }
      }
      if (old && !hodisaMsYaroqli && avtoHeartbeat && hozirMs - eskiVaqtMs < 3000 && Number(old.oxirgiSoniya) > joriy) {
        return { saqlangan: old, old, eskirganSorov: true }
      }

      const tugadi = Boolean(old?.tinglandi) || (jami > 0 && joriy >= Math.floor(jami * 0.9))

      const saqlangan = await prisma.kursAudioTinglash.upsert({
        where: { audioId_userId: { audioId: audio.id, userId: dbUser.id } },
        create: {
          audioId: audio.id,
          userId: dbUser.id,
          oxirgiSoniya: joriy,
          jamiSoniya: jami,
          tinglandi: tugadi,
          oxirgiTinglanganAt: hodisaSana,
        },
        update: {
          oxirgiSoniya: joriy,
          jamiSoniya: Math.max(old?.jamiSoniya || 0, jami),
          tinglandi: tugadi,
          oxirgiTinglanganAt: new Date(Math.max(eskiVaqtMs, hodisaSana.getTime())),
        },
      })

      return { saqlangan, old, eskirganSorov: false }
    })

    return NextResponse.json(
      {
        success: true,
        ...(natija.eskirganSorov ? { eskirganSorov: true } : {}),
        tinglash: tinglashXulosasi(audio, natija.saqlangan),
        yangiTinglandi: !natija.eskirganSorov && !natija.old?.tinglandi && natija.saqlangan.tinglandi,
      },
      { headers: ILOVA_ROBOTS_SARLAVHA },
    )
  } catch (e) {
    console.error('[ilova audio POST]', e)
    return NextResponse.json({ error: 'Saqlashda xatolik' }, { status: 500, headers: ILOVA_ROBOTS_SARLAVHA })
  }
}
