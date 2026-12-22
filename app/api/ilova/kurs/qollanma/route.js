// app/api/ilova/kurs/qollanma/route.js
// Himoyalangan PDF qo'llanma oqimi (yuklab olishsiz) va bet-ma-bet faol o'qish vaqtini hisoblash.
import { NextResponse } from 'next/server'
import { ilovaSessiyaOl } from '@/lib/ilova-sessiya'
import { prisma } from '@/lib/prisma'
import { ILOVA_ROBOTS_SARLAVHA } from '@/lib/ilova-kurs'
import { BEPUL_YOPILGAN_XABARLAR, ilovaFaqatBepulBosqichmi } from '@/lib/ilova-bepul'
import { kursAzolikHolati, kursZanjiriniYukle } from '@/lib/ilova-kurs-reyting'
import { r2ImzolanganHavola, r2KonfigOl } from '@/lib/ilova-video'
import { xavfsizTashqiHttpsTekshir } from '@/lib/xavfsiz'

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
    const session = await ilovaSessiyaOl(request)
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Kirish talab qilinadi' }, { status: 401, headers: ILOVA_ROBOTS_SARLAVHA })
    }
    if (ilovaFaqatBepulBosqichmi()) {
      return NextResponse.json({ error: BEPUL_YOPILGAN_XABARLAR.qollanma }, { status: 403, headers: ILOVA_ROBOTS_SARLAVHA })
    }

    const url = new URL(request.url)
    const id = (url.searchParams.get('id') || '').trim()
    const stream = url.searchParams.get('stream') === '1'
    if (!id) {
      return NextResponse.json({ error: 'Qo‘llanma ID ko‘rsatilmagan' }, { status: 400, headers: ILOVA_ROBOTS_SARLAVHA })
    }

    const [dbUser, qollanma] = await Promise.all([
      prisma.user.findUnique({ where: { id: session.user.id }, select: { id: true, role: true, isBanned: true } }),
      prisma.kursQollanma.findUnique({ where: { id } }),
    ])

    if (!dbUser || dbUser.isBanned) {
      return NextResponse.json({ error: 'Hisobingiz bloklangan' }, { status: 403, headers: ILOVA_ROBOTS_SARLAVHA })
    }
    const azolik = await kursAzolikHolati(dbUser.id, dbUser.role || session.user.role)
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

    if (!azolik.adminmi && qollanma.darsRaqam > 0) {
      const zanjir = await kursZanjiriniYukle({
        kurs: ruxsatKurs,
        userId: dbUser.id,
        adminmi: false,
        sinovDarsChegarasi: ruxsatKurs?.sinovDarsChegarasi ?? null,
      })
      const dars =
        zanjir.find((d) => Array.isArray(d.qollanmalar) && d.qollanmalar.some((q) => q.id === qollanma.id)) ||
        zanjir.find((d) => Number(d.darsRaqam) === Number(qollanma.darsRaqam))
      if (dars && !dars.ochiq) {
        return NextResponse.json(
          { error: 'Bu qo‘llanma oldingi dars tugallanmaguncha yopiq.' },
          { status: 403, headers: ILOVA_ROBOTS_SARLAVHA },
        )
      }
    }

    if (stream) {
      let manbaUrl = qollanma.faylUrl
      const r2Kalit = qollanma.r2Kalit || (typeof manbaUrl === 'string' && manbaUrl.startsWith('r2://') ? manbaUrl.slice(5) : null)
      if (r2Kalit && r2KonfigOl().tayyor) {
        manbaUrl = r2ImzolanganHavola({ method: 'GET', kalit: r2Kalit, muddatSoniya: 300 })
      } else if (manbaUrl) {
        const tek = await xavfsizTashqiHttpsTekshir(manbaUrl)
        if (!tek.ok) {
          return NextResponse.json({ error: 'PDF fayl manzili xavfsiz emas' }, { status: 400, headers: ILOVA_ROBOTS_SARLAVHA })
        }
        manbaUrl = tek.url
      }
      if (!manbaUrl) {
        return NextResponse.json({ error: 'PDF fayl manzili topilmadi' }, { status: 404, headers: ILOVA_ROBOTS_SARLAVHA })
      }

      const pdfCtrl = new AbortController()
      const pdfTimer = setTimeout(() => pdfCtrl.abort(), 25000)
      const reqRange = request.headers.get('range') || ''
      try {
        const pdfRes = await fetch(manbaUrl, {
          cache: 'no-store',
          redirect: 'error',
          signal: pdfCtrl.signal,
          ...(reqRange ? { headers: { Range: reqRange } } : {}),
        })
        if (!pdfRes.ok && pdfRes.status !== 206) {
          return NextResponse.json({ error: 'PDF faylni yuklab bo‘lmadi' }, { status: 502, headers: ILOVA_ROBOTS_SARLAVHA })
        }

        const baseHeaders = {
          'Content-Type': 'application/pdf',
          'Content-Disposition': 'inline',
          'Accept-Ranges': 'bytes',
          'X-Content-Type-Options': 'nosniff',
          ...ILOVA_ROBOTS_SARLAVHA,
        }

        if (pdfRes.status === 206) {
          const contentRange = pdfRes.headers.get('content-range')
          const contentLength = pdfRes.headers.get('content-length')
          return new NextResponse(pdfRes.body, {
            status: 206,
            headers: {
              ...baseHeaders,
              ...(contentRange ? { 'Content-Range': contentRange } : {}),
              ...(contentLength ? { 'Content-Length': contentLength } : {}),
            },
          })
        }

        const clNum = Number(pdfRes.headers.get('content-length')) || 0
        if (reqRange && /^bytes=\d*-\d*$/i.test(reqRange) && clNum <= 4 * 1024 * 1024) {
          const buf = Buffer.from(await pdfRes.arrayBuffer())
          const total = buf.length
          const m = reqRange.match(/^bytes=(\d*)-(\d*)$/i)
          let start = m?.[1] ? parseInt(m[1], 10) : 0
          let end = m?.[2] ? Math.min(total - 1, parseInt(m[2], 10)) : total - 1
          if (!m?.[1] && m?.[2]) {
            const suffix = parseInt(m[2], 10)
            start = Math.max(0, total - suffix)
            end = total - 1
          }
          if (start >= total || start > end) {
            return new NextResponse(null, {
              status: 416,
              headers: { ...baseHeaders, 'Content-Range': `bytes */${total}` },
            })
          }
          const slice = buf.subarray(start, end + 1)
          return new NextResponse(slice, {
            status: 206,
            headers: {
              ...baseHeaders,
              'Content-Range': `bytes ${start}-${end}/${total}`,
              'Content-Length': String(slice.length),
            },
          })
        }

        const contentLength = pdfRes.headers.get('content-length')
        return new NextResponse(pdfRes.body, {
          status: 200,
          headers: {
            ...baseHeaders,
            ...(contentLength ? { 'Content-Length': contentLength } : {}),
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
    const session = await ilovaSessiyaOl(request)
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Kirish talab qilinadi' }, { status: 401, headers: ILOVA_ROBOTS_SARLAVHA })
    }
    if (ilovaFaqatBepulBosqichmi()) {
      return NextResponse.json({ error: BEPUL_YOPILGAN_XABARLAR.qollanma }, { status: 403, headers: ILOVA_ROBOTS_SARLAVHA })
    }

    const body = await request.json().catch(() => ({}))
    const qollanmaId = String(body.qollanmaId || '').trim()
    const kirish = Boolean(body.kirish)
    const bet = Math.max(1, Math.min(2000, Math.floor(Number(body.oxirgiBet) || 1)))

    if (!qollanmaId) {
      return NextResponse.json({ error: 'Qo‘llanma ID kerak' }, { status: 400, headers: ILOVA_ROBOTS_SARLAVHA })
    }

    const [dbUser, qollanma] = await Promise.all([
      prisma.user.findUnique({ where: { id: session.user.id }, select: { id: true, role: true, isBanned: true } }),
      prisma.kursQollanma.findUnique({ where: { id: qollanmaId } }),
    ])
    if (!dbUser || dbUser.isBanned) {
      return NextResponse.json({ error: 'Hisobingiz bloklangan' }, { status: 403, headers: ILOVA_ROBOTS_SARLAVHA })
    }
    const azolik = await kursAzolikHolati(dbUser.id, dbUser.role || session.user.role)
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

    if (!azolik.adminmi && qollanma.darsRaqam > 0) {
      const zanjir = await kursZanjiriniYukle({
        kurs: ruxsatKurs,
        userId: dbUser.id,
        adminmi: false,
        sinovDarsChegarasi: ruxsatKurs?.sinovDarsChegarasi ?? null,
      })
      const dars =
        zanjir.find((d) => Array.isArray(d.qollanmalar) && d.qollanmalar.some((q) => q.id === qollanma.id)) ||
        zanjir.find((d) => Number(d.darsRaqam) === Number(qollanma.darsRaqam))
      if (dars && !dars.ochiq) {
        return NextResponse.json(
          { error: 'Bu qo‘llanma oldingi dars tugallanmaguncha yopiq.' },
          { status: 403, headers: ILOVA_ROBOTS_SARLAVHA },
        )
      }
    }

    // Betlar soni FAQAT admin yuklashida aniqlanadi — mijoz qiymati global jadvalga hech qachon yozilmaydi!
    const jamiBet = Math.max(1, Number(qollanma.betlarSoni) || 1)

    const hozir = new Date()
    const saqlangan = await prisma.$transaction(async (tx) => {
      if (typeof tx.$queryRaw === 'function') {
        await tx.$queryRaw`
          SELECT "id" FROM "KursQollanmaOqish"
          WHERE "qollanmaId" = ${qollanma.id} AND "userId" = ${session.user.id}
          FOR UPDATE
        `
      }
      const avvalgi = await tx.kursQollanmaOqish.findUnique({
        where: { qollanmaId_userId: { qollanmaId: qollanma.id, userId: session.user.id } },
      })

      const oxirgiMs = avvalgi?.oxirgiHeartbeatAt ? new Date(avvalgi.oxirgiHeartbeatAt).getTime() : 0
      const deltaReal = oxirgiMs ? Math.max(0, Math.round((hozir.getTime() - oxirgiMs) / 1000)) : 0
      const deltaWall = kirish || deltaReal < 3 ? 0 : Math.min(18, deltaReal)
      const yangiSoniya = (avvalgi?.yigilganSoniya || 0) + deltaWall

      const eskiBetlar = Array.isArray(avvalgi?.korilganBetlar) ? avvalgi.korilganBetlar : []
      const betSet = new Set(eskiBetlar.map((n) => Number(n)).filter((n) => n >= 1 && n <= jamiBet))
      if (bet <= jamiBet) betSet.add(bet)
      const yangiBetlar = [...betSet].sort((a, b) => a - b)

      const minSoniya = Math.max(15, Number(qollanma.minOqishSoniya) || 120)
      const oldinTugagan = Boolean(avvalgi?.tugallandi)
      const yangiTugallandi = oldinTugagan || (yangiSoniya >= minSoniya && yangiBetlar.length >= jamiBet)

      if (!avvalgi) {
        const yozuvData = {
          qollanmaId: qollanma.id,
          userId: session.user.id,
          oxirgiBet: Math.min(bet, jamiBet),
          korilganBetlar: yangiBetlar,
          yigilganSoniya: yangiSoniya,
          tugallandi: yangiTugallandi,
          oxirgiHeartbeatAt: hozir,
          tugallanganAt: yangiTugallandi ? hozir : null,
        }
        const yozuv =
          typeof tx.kursQollanmaOqish.upsert === 'function'
            ? await tx.kursQollanmaOqish.upsert({
                where: { qollanmaId_userId: { qollanmaId: qollanma.id, userId: session.user.id } },
                create: yozuvData,
                update: {
                  oxirgiBet: Math.min(bet, jamiBet),
                  korilganBetlar: yangiBetlar,
                  oxirgiHeartbeatAt: hozir,
                },
              })
            : await tx.kursQollanmaOqish.create({ data: yozuvData })
        return { yozuv, yangiBetlar, oldinTugagan, yangiTugallandi }
      }

      await tx.kursQollanmaOqish.updateMany({
        where: {
          qollanmaId: qollanma.id,
          userId: session.user.id,
          oxirgiHeartbeatAt: avvalgi.oxirgiHeartbeatAt,
        },
        data: {
          oxirgiBet: Math.min(bet, jamiBet),
          korilganBetlar: yangiBetlar,
          yigilganSoniya: yangiSoniya,
          tugallandi: yangiTugallandi,
          oxirgiHeartbeatAt: hozir,
          ...(yangiTugallandi && !oldinTugagan ? { tugallanganAt: hozir } : {}),
        },
      })
      const yozuv = {
        ...avvalgi,
        oxirgiBet: Math.min(bet, jamiBet),
        korilganBetlar: yangiBetlar,
        yigilganSoniya: yangiSoniya,
        tugallandi: yangiTugallandi,
      }
      return { yozuv, yangiBetlar, oldinTugagan, yangiTugallandi }
    })

    return NextResponse.json(
      {
        success: true,
        yangiTugallandi: saqlangan.yangiTugallandi && !saqlangan.oldinTugagan,
        oqish: {
          oxirgiBet: saqlangan.yozuv.oxirgiBet,
          korilganBetlar: saqlangan.yangiBetlar,
          yigilganSoniya: saqlangan.yozuv.yigilganSoniya,
          foiz: oqishFoizi(saqlangan.yozuv, { ...qollanma, betlarSoni: jamiBet }),
          tugallandi: saqlangan.yozuv.tugallandi,
        },
      },
      { headers: ILOVA_ROBOTS_SARLAVHA },
    )
  } catch (e) {
    console.error('[ilova qollanma POST]', e)
    return NextResponse.json({ error: 'O‘qish holatini saqlab bo‘lmadi' }, { status: 500, headers: ILOVA_ROBOTS_SARLAVHA })
  }
}
