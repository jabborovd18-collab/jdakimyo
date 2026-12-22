// app/api/ilova/kurs/video/route.js
// Yopiq kurs a'zolari uchun tasdiqlangan videolar ro'yxati, 20 daqiqalik R2 Signed URL
// hamda server vaqti (wall-clock) bilan ko'rish progressini anti-cheat qayd etish API.
import { NextResponse } from 'next/server'
import { ilovaSessiyaOl } from '@/lib/ilova-sessiya'
import { prisma } from '@/lib/prisma'
import { ILOVA_ROBOTS_SARLAVHA } from '@/lib/ilova-kurs'
import { BEPUL_YOPILGAN_XABARLAR, ilovaFaqatBepulBosqichmi } from '@/lib/ilova-bepul'
import { kursAzolikHolati, kursZanjiriniYukle } from '@/lib/ilova-kurs-reyting'
import {
  DEFAULT_DRIVE_DAVOMIYLIK_SONIYA,
  VIDEO_HAVOLA_MUDDATI,
  drivePreviewUrl,
  r2ImzolanganHavola,
  r2KonfigOl,
  videoProgressHisobla,
} from '@/lib/ilova-video'

export const dynamic = 'force-dynamic'

async function videoRuxsatTekshir({ video, azolik, userId }) {
  if (!video || !video.kurs?.faol) {
    return NextResponse.json({ error: 'Video topilmadi' }, { status: 404, headers: ILOVA_ROBOTS_SARLAVHA })
  }
  const ruxsatKurs = azolik.biriktirilganKurslar.find((k) => k.id === video.kursId)
  if (!azolik.adminmi && !ruxsatKurs) {
    return NextResponse.json({ error: 'Siz bu kurs a’zosi emassiz' }, { status: 403, headers: ILOVA_ROBOTS_SARLAVHA })
  }
  if (
    !azolik.adminmi &&
    ruxsatKurs?.sinovDarsChegarasi != null &&
    Number(video.darsRaqam) > Number(ruxsatKurs.sinovDarsChegarasi)
  ) {
    return NextResponse.json(
      { error: `3 kunlik sinovda faqat 1–${ruxsatKurs.sinovDarsChegarasi}-darslar ochiq.` },
      { status: 403, headers: ILOVA_ROBOTS_SARLAVHA },
    )
  }
  if (!azolik.adminmi && video.holat !== 'faol') {
    return NextResponse.json(
      { error: video.holat === 'qoralama' ? 'Video topilmadi' : 'Bu video vaqtincha yopilgan' },
      { status: video.holat === 'qoralama' ? 404 : 403, headers: ILOVA_ROBOTS_SARLAVHA },
    )
  }
  if (!azolik.adminmi && ruxsatKurs?.ketmaKet && Number(video.darsRaqam) > 0) {
    const zanjir = await kursZanjiriniYukle({
      kurs: ruxsatKurs,
      userId,
      sinovDarsChegarasi: ruxsatKurs.sinovDarsChegarasi ?? null,
      adminmi: false,
    })
    const dars = zanjir.find((d) => d.videolar?.some((v) => v.id === video.id))
    if (dars && !dars.ochiq) {
      return NextResponse.json(
        { error: 'Bu videoni ochish uchun avval oldingi darslarni yakunlang.' },
        { status: 403, headers: ILOVA_ROBOTS_SARLAVHA },
      )
    }
  }
  return null
}

function korishXulosasi(v, k) {
  const tayanchJami = v.manbaTuri === 'gdrive' ? DEFAULT_DRIVE_DAVOMIYLIK_SONIYA : 0
  if (!k) {
    return {
      maxSoniya: 0,
      jamiSoniya: Math.max(v.davomiylikSoniya || 0, tayanchJami),
      foiz: 0,
      tugallandi: false,
      oxirgiHeartbeatAt: null,
    }
  }
  const jami = Math.max(v.davomiylikSoniya || 0, k.jamiSoniya || 0, tayanchJami)
  const foiz = k.tugallandi ? 100 : jami > 0 ? Math.min(99, Math.round((k.maxSoniya / jami) * 100)) : 0
  return {
    maxSoniya: k.maxSoniya || 0,
    jamiSoniya: jami,
    foiz,
    tugallandi: Boolean(k.tugallandi),
    oxirgiHeartbeatAt: k.oxirgiHeartbeatAt ? new Date(k.oxirgiHeartbeatAt).toISOString() : null,
  }
}

function xavfsizVideoMeta(v, korish = null) {
  return {
    id: v.id,
    kursId: v.kursId,
    kursNomi: v.kurs?.nomi || '',
    darsRaqam: v.darsRaqam,
    turRaqami: v.turRaqami,
    bolim: v.bolim,
    nomi: v.nomi,
    tavsif: v.tavsif,
    manbaTuri: v.manbaTuri,
    posterUrl: v.posterUrl,
    davomiylikSoniya: v.davomiylikSoniya || (v.manbaTuri === 'gdrive' ? DEFAULT_DRIVE_DAVOMIYLIK_SONIYA : null),
    hajmBayt: v.hajmBayt != null ? Number(v.hajmBayt) : null,
    holat: v.holat,
    majburiyKorish: Boolean(v.majburiyKorish || v.bolim === 'dars'),
    korish: korishXulosasi(v, korish),
  }
}

export async function GET(request) {
  try {
    const session = await ilovaSessiyaOl(request)
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Avval tizimga kiring' }, { status: 401, headers: ILOVA_ROBOTS_SARLAVHA })
    }
    if (ilovaFaqatBepulBosqichmi()) {
      return NextResponse.json({ error: BEPUL_YOPILGAN_XABARLAR.video }, { status: 403, headers: ILOVA_ROBOTS_SARLAVHA })
    }

    const dbUser = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: { id: true, role: true, isBanned: true },
    })
    if (!dbUser || dbUser.isBanned) {
      return NextResponse.json({ error: 'Kirish cheklangan' }, { status: 403, headers: ILOVA_ROBOTS_SARLAVHA })
    }

    const azolik = await kursAzolikHolati(dbUser.id, dbUser.role)
    if (!azolik.kirishRuxsati) {
      return NextResponse.json({ error: 'Kurs a’zoligi topilmadi' }, { status: 403, headers: ILOVA_ROBOTS_SARLAVHA })
    }

    const url = new URL(request.url)
    const videoId = (url.searchParams.get('videoId') || '').trim()
    const biriktirilganIds = azolik.biriktirilganKurslar.map((k) => k.id)

    if (videoId) {
      const video = await prisma.kursVideo.findUnique({
        where: { id: videoId },
        include: { kurs: { select: { id: true, nomi: true, faol: true } } },
      })

      const ruxsatXato = await videoRuxsatTekshir({ video, azolik, userId: dbUser.id })
      if (ruxsatXato) return ruxsatXato

      // Ko'rish sessiyasini ochamiz/yangilaymiz (wall-clock boshlanish vaqti)
      const hozir = new Date()
      let korish
      try {
        korish = await prisma.kursVideoKorish.upsert({
          where: { videoId_userId: { videoId: video.id, userId: dbUser.id } },
          update: { oxirgiHeartbeatAt: hozir },
          create: {
            videoId: video.id,
            userId: dbUser.id,
            jamiSoniya: video.davomiylikSoniya || 0,
            boshlanganAt: hozir,
            oxirgiHeartbeatAt: hozir,
          },
        })
      } catch (err) {
        if (err?.code !== 'P2002') throw err
        korish = await prisma.kursVideoKorish.update({
          where: { videoId_userId: { videoId: video.id, userId: dbUser.id } },
          data: { oxirgiHeartbeatAt: hozir },
        })
      }

      if (video.manbaTuri === 'r2') {
        const r2 = r2KonfigOl()
        if (!r2.tayyor || !video.r2Kalit) {
          if (video.driveFileId) {
            return NextResponse.json(
              {
                success: true,
                manbaTuri: 'gdrive',
                url: drivePreviewUrl(video.driveFileId),
                video: xavfsizVideoMeta(video, korish),
              },
              { headers: ILOVA_ROBOTS_SARLAVHA },
            )
          }
          return NextResponse.json(
            { error: 'Video saqlash xizmati (R2) hali sozlanmagan' },
            { status: 503, headers: ILOVA_ROBOTS_SARLAVHA },
          )
        }

        const signedUrl = r2ImzolanganHavola({
          method: 'GET',
          kalit: video.r2Kalit,
          muddatSoniya: VIDEO_HAVOLA_MUDDATI,
          konfig: r2,
        })

        return NextResponse.json(
          {
            success: true,
            manbaTuri: 'r2',
            url: signedUrl,
            muddatSoniya: VIDEO_HAVOLA_MUDDATI,
            video: xavfsizVideoMeta(video, korish),
          },
          { headers: ILOVA_ROBOTS_SARLAVHA },
        )
      }

      const gdriveUrl = drivePreviewUrl(video.driveFileId)
      if (!gdriveUrl) {
        return NextResponse.json({ error: 'Google Drive havolasi topilmadi' }, { status: 404, headers: ILOVA_ROBOTS_SARLAVHA })
      }

      return NextResponse.json(
        {
          success: true,
          manbaTuri: 'gdrive',
          url: gdriveUrl,
          video: xavfsizVideoMeta(video, korish),
        },
        { headers: ILOVA_ROBOTS_SARLAVHA },
      )
    }

    const kursId = (url.searchParams.get('kursId') || '').trim()
    const darsRaqamParam = url.searchParams.get('darsRaqam')
    const turRaqamiParam = url.searchParams.get('turRaqami')
    const darsNum = darsRaqamParam !== null && darsRaqamParam !== '' ? Number(darsRaqamParam) : null
    const turNum = turRaqamiParam !== null && turRaqamiParam !== '' ? Number(turRaqamiParam) : null

    const [videolar, korishlar] = await Promise.all([
      prisma.kursVideo.findMany({
        where: {
          kursId: kursId && biriktirilganIds.includes(kursId) ? kursId : { in: biriktirilganIds },
          ...(azolik.adminmi ? {} : { holat: { not: 'qoralama' } }),
          ...(darsNum !== null && Number.isInteger(darsNum) && darsNum >= 0 ? { darsRaqam: darsNum } : {}),
          ...(turNum !== null && Number.isInteger(turNum) && turNum >= 0 ? { turRaqami: turNum } : {}),
        },
        include: { kurs: { select: { id: true, nomi: true } } },
        orderBy: [{ darsRaqam: 'asc' }, { turRaqami: 'asc' }, { tartib: 'asc' }, { createdAt: 'desc' }],
      }),
      prisma.kursVideoKorish.findMany({
        where: { userId: dbUser.id },
      }),
    ])
    const korishMap = new Map(korishlar.map((k) => [k.videoId, k]))
    const kursChegara = new Map(
      azolik.biriktirilganKurslar.map((k) => [k.id, k.sinovDarsChegarasi ?? null]),
    )
    const ruxsatVideolar = azolik.adminmi
      ? videolar
      : videolar.filter((v) => {
          const ch = kursChegara.get(v.kursId)
          return ch == null || Number(v.darsRaqam) <= Number(ch)
        })

    return NextResponse.json(
      {
        success: true,
        videolar: ruxsatVideolar.map((v) => xavfsizVideoMeta(v, korishMap.get(v.id))),
      },
      { headers: ILOVA_ROBOTS_SARLAVHA },
    )
  } catch (e) {
    console.error('[ilova video GET]', e)
    return NextResponse.json({ error: 'Server xatosi' }, { status: 500, headers: ILOVA_ROBOTS_SARLAVHA })
  }
}

export async function POST(request) {
  try {
    const session = await ilovaSessiyaOl(request)
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Avval tizimga kiring' }, { status: 401, headers: ILOVA_ROBOTS_SARLAVHA })
    }
    if (ilovaFaqatBepulBosqichmi()) {
      return NextResponse.json({ error: BEPUL_YOPILGAN_XABARLAR.video }, { status: 403, headers: ILOVA_ROBOTS_SARLAVHA })
    }

    const dbUser = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: { id: true, role: true, isBanned: true },
    })
    if (!dbUser || dbUser.isBanned) {
      return NextResponse.json({ error: 'Kirish cheklangan' }, { status: 403, headers: ILOVA_ROBOTS_SARLAVHA })
    }

    const azolik = await kursAzolikHolati(dbUser.id, dbUser.role)
    if (!azolik.kirishRuxsati) {
      return NextResponse.json({ error: 'Kurs a’zoligi topilmadi' }, { status: 403, headers: ILOVA_ROBOTS_SARLAVHA })
    }

    const tana = await request.json().catch(() => ({}))
    const videoId = String(tana?.videoId || '').trim()
    if (!videoId) {
      return NextResponse.json({ error: 'Video ID kerak' }, { status: 400, headers: ILOVA_ROBOTS_SARLAVHA })
    }

    const video = await prisma.kursVideo.findUnique({
      where: { id: videoId },
      include: { kurs: { select: { id: true, faol: true } } },
    })
    const ruxsatXato = await videoRuxsatTekshir({ video, azolik, userId: dbUser.id })
    if (ruxsatXato) return ruxsatXato

    const { hisob, yangiTugallandi } = await prisma.$transaction(
      async (tx) => {
        if (typeof tx.$queryRaw === 'function') {
          await tx.$queryRaw`
            SELECT "id" FROM "KursVideoKorish"
            WHERE "videoId" = ${video.id} AND "userId" = ${dbUser.id}
            FOR UPDATE
          `
        }
        const avvalgi = await tx.kursVideoKorish.findUnique({
          where: { videoId_userId: { videoId: video.id, userId: dbUser.id } },
        })

        const hozir = new Date()
        const deltaWallSoniya = avvalgi?.oxirgiHeartbeatAt
          ? Math.max(0, (hozir.getTime() - new Date(avvalgi.oxirgiHeartbeatAt).getTime()) / 1000)
          : 0

        const jamiSoniya =
          video.davomiylikSoniya > 0
            ? video.davomiylikSoniya
            : Math.max(avvalgi?.jamiSoniya || 0, DEFAULT_DRIVE_DAVOMIYLIK_SONIYA)
        const h = videoProgressHisobla({
          avvalgi,
          yangiJoriySoniya: tana.joriySoniya,
          jamiSoniya,
          deltaWallSoniya,
          tugadiBosildi: Boolean(tana.tugadi),
        })

        const oldinTugagan = Boolean(avvalgi?.tugallandi)
        const yt = !oldinTugagan && h.tugallandi

        const yangiHeartbeatVaqt =
          deltaWallSoniya >= 4 || yt || !avvalgi?.oxirgiHeartbeatAt ? hozir : avvalgi.oxirgiHeartbeatAt

        await tx.kursVideoKorish.upsert({
          where: { videoId_userId: { videoId: video.id, userId: dbUser.id } },
          update: {
            maxSoniya: h.maxSoniya,
            yigilganSoniya: h.yigilganSoniya,
            jamiSoniya: h.jamiSoniya,
            tugallandi: h.tugallandi,
            oxirgiHeartbeatAt: yangiHeartbeatVaqt,
            tugallanganAt: yt ? hozir : avvalgi?.tugallanganAt || null,
          },
          create: {
            videoId: video.id,
            userId: dbUser.id,
            maxSoniya: h.maxSoniya,
            yigilganSoniya: h.yigilganSoniya,
            jamiSoniya: h.jamiSoniya,
            tugallandi: h.tugallandi,
            boshlanganAt: hozir,
            oxirgiHeartbeatAt: hozir,
            tugallanganAt: h.tugallandi ? hozir : null,
          },
        })

        return { hisob: h, yangiTugallandi: yt }
      },
      { maxWait: 10000, timeout: 15000 },
    )

    return NextResponse.json(
      {
        success: true,
        korish: {
          maxSoniya: hisob.maxSoniya,
          yigilganSoniya: hisob.yigilganSoniya,
          jamiSoniya: hisob.jamiSoniya,
          foiz: hisob.foiz,
          tugallandi: hisob.tugallandi,
        },
        yangiTugallandi,
      },
      { headers: ILOVA_ROBOTS_SARLAVHA },
    )
  } catch (e) {
    console.error('[ilova video POST]', e)
    return NextResponse.json({ error: 'Server xatosi' }, { status: 500, headers: ILOVA_ROBOTS_SARLAVHA })
  }
}
