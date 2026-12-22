// app/api/ilova/kurs/audio/xatchop/route.js
// Audio kitoblarda kerakli nuqtani belgilash (Xatcho'p / Bookmark) API: GET, POST, PATCH, DELETE.
import { NextResponse } from 'next/server'
import { ilovaSessiyaOl } from '@/lib/ilova-sessiya'
import { prisma } from '@/lib/prisma'
import { ILOVA_ROBOTS_SARLAVHA } from '@/lib/ilova-kurs'
import { BEPUL_YOPILGAN_XABARLAR, bepulAudioRuxsatlimi, ilovaFaqatBepulBosqichmi } from '@/lib/ilova-bepul'
import { kursAzolikHolati } from '@/lib/ilova-kurs-reyting'
import { tezlikOshdimiDb } from '@/lib/tezlik-cheklov'

export const dynamic = 'force-dynamic'

const MAX_XATCHOP_HAR_BOBDA = 30
const XATCHOP_TEZLIK = [{ soni: 25, oynaMs: 60_000, xabar: 'Juda tez belgilayapsiz — biroz kuting.' }]

async function foydalanuvchiTekshir(request) {
  const session = await ilovaSessiyaOl(request)
  if (!session?.user?.id) {
    return { error: NextResponse.json({ error: 'Kirish talab qilinadi' }, { status: 401, headers: ILOVA_ROBOTS_SARLAVHA }) }
  }
  const dbUser = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { id: true, role: true, isBanned: true },
  })
  if (!dbUser || dbUser.isBanned) {
    return { error: NextResponse.json({ error: 'Kirish cheklangan' }, { status: 403, headers: ILOVA_ROBOTS_SARLAVHA }) }
  }
  return { user: dbUser }
}

async function audioRuxsatTekshir(audioId, dbUser) {
  const bepulBosqich = ilovaFaqatBepulBosqichmi()
  const [audio, azolik] = await Promise.all([
    prisma.kursAudio.findUnique({
      where: { id: audioId },
      include: {
        kurs: { select: { id: true, nomi: true, faol: true } },
        ovozlar: { select: { diktorSlug: true, davomiylikSoniya: true, standart: true } },
      },
    }),
    bepulBosqich ? Promise.resolve(null) : kursAzolikHolati(dbUser.id, dbUser.role),
  ])
  if (!audio || !audio.kurs?.faol) {
    return { error: NextResponse.json({ error: 'Audio bob topilmadi' }, { status: 404, headers: ILOVA_ROBOTS_SARLAVHA }) }
  }
  if (bepulBosqich) {
    if (!bepulAudioRuxsatlimi(audio)) {
      return { error: NextResponse.json({ error: BEPUL_YOPILGAN_XABARLAR.audio }, { status: 403, headers: ILOVA_ROBOTS_SARLAVHA }) }
    }
  } else if (!azolik.adminmi) {
    if (audio.holat !== 'faol') {
      return { error: NextResponse.json({ error: 'Bu audio bob hozir yopiq' }, { status: 403, headers: ILOVA_ROBOTS_SARLAVHA }) }
    }
    const ruxsatKurs = azolik.biriktirilganKurslar.find((k) => k.id === audio.kursId)
    if (!ruxsatKurs) {
      return { error: NextResponse.json({ error: 'Ruxsat yo‘q' }, { status: 403, headers: ILOVA_ROBOTS_SARLAVHA }) }
    }
    if (ruxsatKurs.sinovDarsChegarasi != null && audio.darsRaqam > Number(ruxsatKurs.sinovDarsChegarasi)) {
      return { error: NextResponse.json({ error: 'Sinov chegarasidan tashqarida' }, { status: 403, headers: ILOVA_ROBOTS_SARLAVHA }) }
    }
  }
  return { audio }
}

function xatchopFormat(x) {
  return {
    id: x.id,
    audioId: x.audioId,
    soniya: x.soniya,
    ulush: Number(x.ulush) || 0,
    diktorSlug: x.diktorSlug || null,
    eslatma: x.eslatma || '',
    createdAt: x.createdAt,
    ...(x.audio
      ? {
          audioNomi: x.audio.nomi,
          darsRaqam: x.audio.darsRaqam,
          kursNomi: x.audio.kurs?.nomi || '',
        }
      : {}),
  }
}

export async function GET(request) {
  try {
    const auth = await foydalanuvchiTekshir(request)
    if (auth.error) return auth.error

    const url = new URL(request.url)
    const audioId = (url.searchParams.get('audioId') || '').trim()

    const xatchoplar = await prisma.kursAudioXatchop.findMany({
      where: {
        userId: auth.user.id,
        ...(audioId ? { audioId } : {}),
      },
      include: {
        audio: {
          select: {
            id: true,
            nomi: true,
            darsRaqam: true,
            kurs: { select: { nomi: true } },
          },
        },
      },
      orderBy: audioId ? [{ soniya: 'asc' }, { createdAt: 'asc' }] : [{ createdAt: 'desc' }],
      take: audioId ? MAX_XATCHOP_HAR_BOBDA : 200,
    })

    return NextResponse.json(
      { xatchoplar: xatchoplar.map(xatchopFormat) },
      { headers: ILOVA_ROBOTS_SARLAVHA },
    )
  } catch (e) {
    console.error('[ilova audio xatchop GET]', e)
    return NextResponse.json({ error: 'Xatcho‘plarni yuklab bo‘lmadi' }, { status: 500, headers: ILOVA_ROBOTS_SARLAVHA })
  }
}

export async function POST(request) {
  try {
    const auth = await foydalanuvchiTekshir(request)
    if (auth.error) return auth.error

    const cheklov = await tezlikOshdimiDb(`audio_xatchop:${auth.user.id}`, XATCHOP_TEZLIK).catch(() => null)
    if (cheklov) {
      return NextResponse.json(
        { error: typeof cheklov === 'string' ? cheklov : 'Juda ko‘p so‘rov — biroz kuting.' },
        { status: 429, headers: ILOVA_ROBOTS_SARLAVHA },
      )
    }

    const body = await request.json().catch(() => ({}))
    const audioId = String(body.audioId || '').trim()
    if (!audioId) {
      return NextResponse.json({ error: 'Audio ID kerak' }, { status: 400, headers: ILOVA_ROBOTS_SARLAVHA })
    }

    const ruxsat = await audioRuxsatTekshir(audioId, auth.user)
    if (ruxsat.error) return ruxsat.error

    const mavjudSoni = await prisma.kursAudioXatchop.count({
      where: { userId: auth.user.id, audioId },
    })
    if (mavjudSoni >= MAX_XATCHOP_HAR_BOBDA) {
      return NextResponse.json(
        { error: `Har bir bobda eng ko‘pi ${MAX_XATCHOP_HAR_BOBDA} ta nuqta belgilash mumkin.` },
        { status: 400, headers: ILOVA_ROBOTS_SARLAVHA },
      )
    }

    const diktorSlug = String(body.diktorSlug || '').trim().slice(0, 64) || null
    const ovoz =
      (diktorSlug
        ? ruxsat.audio.ovozlar.find((o) => String(o.diktorSlug || '').toLowerCase() === diktorSlug.toLowerCase())
        : null) ||
      ruxsat.audio.ovozlar.find((o) => o.standart) ||
      ruxsat.audio.ovozlar[0] ||
      null

    const jami = Math.max(
      Number(ovoz?.davomiylikSoniya) || 0,
      Number(ruxsat.audio.davomiylikSoniya) || 0,
      Math.floor(Number(body.jamiSoniya) || 0),
    )
    const xomSoniya = Math.max(0, Math.floor(Number(body.soniya) || 0))
    const soniya = jami > 0 ? Math.min(xomSoniya, jami) : Math.min(xomSoniya, 36000)
    const ulush = jami > 0 ? Math.max(0, Math.min(1, Number((soniya / jami).toFixed(5)))) : 0
    const eslatma = String(body.eslatma || '').trim().slice(0, 180) || null

    // Ikki marta ketma-ket bosilganda ayni bir nuqtada (±2s) dublikat yaratmaslik
    const yaqinMavjud = await prisma.kursAudioXatchop.findFirst({
      where: {
        userId: auth.user.id,
        audioId,
        soniya: { gte: Math.max(0, soniya - 2), lte: soniya + 2 },
      },
      include: {
        audio: {
          select: {
            id: true,
            nomi: true,
            darsRaqam: true,
            kurs: { select: { nomi: true } },
          },
        },
      },
    })
    if (yaqinMavjud) {
      return NextResponse.json(
        { success: true, dublikat: true, xatchop: xatchopFormat(yaqinMavjud) },
        { headers: ILOVA_ROBOTS_SARLAVHA },
      )
    }

    const yangi = await prisma.kursAudioXatchop.create({
      data: {
        audioId,
        userId: auth.user.id,
        soniya,
        ulush,
        diktorSlug,
        eslatma,
      },
      include: {
        audio: {
          select: {
            id: true,
            nomi: true,
            darsRaqam: true,
            kurs: { select: { nomi: true } },
          },
        },
      },
    })

    return NextResponse.json(
      { success: true, xatchop: xatchopFormat(yangi) },
      { headers: ILOVA_ROBOTS_SARLAVHA },
    )
  } catch (e) {
    console.error('[ilova audio xatchop POST]', e)
    return NextResponse.json({ error: 'Nuqtani saqlab bo‘lmadi' }, { status: 500, headers: ILOVA_ROBOTS_SARLAVHA })
  }
}

export async function PATCH(request) {
  try {
    const auth = await foydalanuvchiTekshir(request)
    if (auth.error) return auth.error

    const body = await request.json().catch(() => ({}))
    const id = String(body.id || '').trim()
    if (!id) {
      return NextResponse.json({ error: 'Xatcho‘p ID kerak' }, { status: 400, headers: ILOVA_ROBOTS_SARLAVHA })
    }

    const eslatma = String(body.eslatma || '').trim().slice(0, 180) || null
    const yangilandi = await prisma.kursAudioXatchop.updateMany({
      where: { id, userId: auth.user.id },
      data: { eslatma },
    })
    if (yangilandi.count === 0) {
      return NextResponse.json({ error: 'Xatcho‘p topilmadi' }, { status: 404, headers: ILOVA_ROBOTS_SARLAVHA })
    }
    const yangilangan = await prisma.kursAudioXatchop.findUnique({
      where: { id },
      include: {
        audio: {
          select: {
            id: true,
            nomi: true,
            darsRaqam: true,
            kurs: { select: { nomi: true } },
          },
        },
      },
    })
    if (!yangilangan) {
      return NextResponse.json({ error: 'Xatcho‘p topilmadi' }, { status: 404, headers: ILOVA_ROBOTS_SARLAVHA })
    }

    return NextResponse.json(
      { success: true, xatchop: xatchopFormat(yangilangan) },
      { headers: ILOVA_ROBOTS_SARLAVHA },
    )
  } catch (e) {
    console.error('[ilova audio xatchop PATCH]', e)
    return NextResponse.json({ error: 'Eslatmani yangilab bo‘lmadi' }, { status: 500, headers: ILOVA_ROBOTS_SARLAVHA })
  }
}

export async function DELETE(request) {
  try {
    const auth = await foydalanuvchiTekshir(request)
    if (auth.error) return auth.error

    const url = new URL(request.url)
    const id = (url.searchParams.get('id') || '').trim()
    if (!id) {
      return NextResponse.json({ error: 'Xatcho‘p ID kerak' }, { status: 400, headers: ILOVA_ROBOTS_SARLAVHA })
    }

    const natija = await prisma.kursAudioXatchop.deleteMany({
      where: { id, userId: auth.user.id },
    })
    if (natija.count === 0) {
      return NextResponse.json({ error: 'Xatcho‘p topilmadi' }, { status: 404, headers: ILOVA_ROBOTS_SARLAVHA })
    }

    return NextResponse.json({ success: true }, { headers: ILOVA_ROBOTS_SARLAVHA })
  } catch (e) {
    console.error('[ilova audio xatchop DELETE]', e)
    return NextResponse.json({ error: 'O‘chirishda xatolik' }, { status: 500, headers: ILOVA_ROBOTS_SARLAVHA })
  }
}
