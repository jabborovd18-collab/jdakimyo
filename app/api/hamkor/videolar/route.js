// app/api/hamkor/videolar/route.js
//
// Kanal video darsliklari.
//
// Video fayl saqlanmaydi — tashqi havola (YouTube va hokazo) yoziladi.
// Video hosting alohida katta ish va uni sayt o'z zimmasiga olishi shart
// emas; kanalning vazifasi darsni TOPILADIGAN qilish.
import { NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '../../auth/[...nextauth]/route'
import { prisma } from '@/lib/prisma'
import { isPartnerRole } from '@/lib/roles'
import { KanalXatosi, kanalimniOl, sorovdanKanalId } from '@/lib/kanal'
import { xavfsizHttpUrl } from '@/lib/xavfsiz-havola'
import { doskaBloklaJavob } from '@/lib/doska-himoya'

/**
 * @param {Request} [request] Tanlangan kanalni aniqlash uchun
 * @param {object} [body] POST/PUT tanasi (unda `kanalId` bo'lishi mumkin)
 */
async function kanalTekshir(request = null, body = null) {
  const session = await getServerSession(authOptions)
  if (!session?.user) {
    return { xato: NextResponse.json({ error: 'Tizimga kirmagansiz' }, { status: 401 }) }
  }
  const doskaXato = doskaBloklaJavob(session, 'Elektron doskada hamkor videolari yopiq')
  if (doskaXato) return { xato: doskaXato }
  if (!isPartnerRole(session.user.role)) {
    return { xato: NextResponse.json({ error: 'Hamkor huquqi kerak' }, { status: 403 }) }
  }
  try {
    const kanalId = request ? sorovdanKanalId(request, body) : null
    return { kanal: await kanalimniOl(session.user.id, kanalId) }
  } catch (e) {
    const status = e instanceof KanalXatosi ? e.status : 500
    const xabar = e instanceof KanalXatosi ? e.message : 'Server xatosi'
    return { xato: NextResponse.json({ error: xabar }, { status }) }
  }
}

export async function GET(request) {
  const { kanal, xato } = await kanalTekshir(request)
  if (xato) return xato

  const videolar = await prisma.channelVideo.findMany({
    where: { channelId: kanal.id },
    orderBy: [{ tartib: 'asc' }, { createdAt: 'desc' }],
  })

  return NextResponse.json({ success: true, videolar })
}

export async function POST(request) {
  const tana = await request.json().catch(() => ({}))
  const { kanal, xato } = await kanalTekshir(request, tana)
  if (xato) return xato

  try {
    const { sarlavha, tavsif, videoUrl, thumbnail, tartib, nashr } = tana

    if (!sarlavha?.trim() || !videoUrl?.trim()) {
      return NextResponse.json({ error: 'Sarlavha va video havolasi majburiy' }, { status: 400 })
    }
    const tozaVideoUrl = xavfsizHttpUrl(videoUrl)
    if (!tozaVideoUrl) {
      return NextResponse.json({ error: 'Havola http:// yoki https:// bilan boshlanishi kerak' }, { status: 400 })
    }
    const tozaThumb = thumbnail?.trim() ? xavfsizHttpUrl(thumbnail) : null
    if (thumbnail?.trim() && !tozaThumb) {
      return NextResponse.json({ error: 'Muqova rasmi http:// yoki https:// havola bo‘lishi kerak' }, { status: 400 })
    }

    const video = await prisma.channelVideo.create({
      data: {
        channelId: kanal.id,
        sarlavha: sarlavha.trim().slice(0, 200),
        tavsif: tavsif?.trim() || null,
        videoUrl: tozaVideoUrl,
        thumbnail: tozaThumb,
        tartib: Number.isInteger(tartib) ? tartib : 0,
        nashr: nashr !== false,
      },
    })

    return NextResponse.json({ success: true, video, message: '✓ Video qo\'shildi' })
  } catch (error) {
    console.error('[Hamkor videolar POST]', error)
    return NextResponse.json({ error: 'Server xatosi' }, { status: 500 })
  }
}

export async function PUT(request) {
  const tana = await request.json().catch(() => ({}))
  const { kanal, xato } = await kanalTekshir(request, tana)
  if (xato) return xato

  try {
    const { id, sarlavha, tavsif, videoUrl, thumbnail, tartib, nashr } = tana
    if (!id) return NextResponse.json({ error: 'id majburiy' }, { status: 400 })

    const mavjud = await prisma.channelVideo.findFirst({ where: { id, channelId: kanal.id } })
    if (!mavjud) return NextResponse.json({ error: 'Video topilmadi' }, { status: 404 })

    let tozaVideoUrl = null
    if (videoUrl !== undefined && String(videoUrl).trim()) {
      tozaVideoUrl = xavfsizHttpUrl(videoUrl)
      if (!tozaVideoUrl) {
        return NextResponse.json({ error: 'Havola http:// yoki https:// bilan boshlanishi kerak' }, { status: 400 })
      }
    }
    let tozaThumb
    if (thumbnail !== undefined) {
      if (String(thumbnail || '').trim()) {
        tozaThumb = xavfsizHttpUrl(thumbnail)
        if (!tozaThumb) {
          return NextResponse.json({ error: 'Muqova rasmi http:// yoki https:// havola bo‘lishi kerak' }, { status: 400 })
        }
      } else {
        tozaThumb = null
      }
    }

    const video = await prisma.channelVideo.update({
      where: { id },
      data: {
        ...(sarlavha?.trim() ? { sarlavha: sarlavha.trim().slice(0, 200) } : {}),
        ...(tavsif !== undefined ? { tavsif: tavsif?.trim() || null } : {}),
        ...(tozaVideoUrl ? { videoUrl: tozaVideoUrl } : {}),
        ...(tozaThumb !== undefined ? { thumbnail: tozaThumb } : {}),
        ...(Number.isInteger(tartib) ? { tartib } : {}),
        ...(nashr !== undefined ? { nashr: Boolean(nashr) } : {}),
      },
    })

    return NextResponse.json({ success: true, video, message: '✓ Video yangilandi' })
  } catch (error) {
    console.error('[Hamkor videolar PUT]', error)
    return NextResponse.json({ error: 'Server xatosi' }, { status: 500 })
  }
}

export async function DELETE(request) {
  const { kanal, xato } = await kanalTekshir(request)
  if (xato) return xato

  try {
    const { searchParams } = new URL(request.url)
    const id = searchParams.get('id')
    if (!id) return NextResponse.json({ error: 'id majburiy' }, { status: 400 })

    const ochirildi = await prisma.channelVideo.deleteMany({ where: { id, channelId: kanal.id } })
    if (ochirildi.count === 0) {
      return NextResponse.json({ error: 'Video topilmadi' }, { status: 404 })
    }

    return NextResponse.json({ success: true, message: '✓ Video o\'chirildi' })
  } catch (error) {
    console.error('[Hamkor videolar DELETE]', error)
    return NextResponse.json({ error: 'Server xatosi' }, { status: 500 })
  }
}
