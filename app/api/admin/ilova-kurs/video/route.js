// app/api/admin/ilova-kurs/video/route.js
// Admin paneldan /ilova/kurs videolari (Cloudflare R2 Direct Upload + 5 TB Google Drive import/arxiv)
import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { checkAdminAuth } from '@/lib/admin-auth'
import { adminCsrfTekshir, xavfsizPublicHavola } from '@/lib/xavfsiz'
import { ilovaKatalogKeshTozala } from '@/lib/ilova-holat-kesh'
import {
  MAX_DRIVE_KOCHIRISH_BYTES,
  MAX_R2_VIDEO_BYTES,
  VIDEO_RUXSAT_MIME,
  driveFileIdAjrat,
  driveKonfigOl,
  driveVideolarRoyxati,
  googleDriveTokenOl,
  r2ImzolanganHavola,
  r2KalitYasa,
  r2KonfigOl,
  r2ObyektniOchir,
} from '@/lib/ilova-video'

export const dynamic = 'force-dynamic'

function videoSeriyalashtir(v) {
  if (!v) return v
  return { ...v, hajmBayt: v.hajmBayt != null ? Number(v.hajmBayt) : null }
}

function xavfsizPoster(qiymat) {
  return xavfsizPublicHavola(qiymat, { maxLen: 1000, ruxsatHttp: false })
}

function tozaR2Kalit(qiymat) {
  if (typeof qiymat !== 'string') return null
  const s = qiymat.trim().replace(/^\/+/, '').slice(0, 400)
  if (!s || s.includes('..') || !s.startsWith('ilova-kurs/')) return null
  return s
}

export async function GET(request) {
  try {
    const { isAdmin, huquq } = await checkAdminAuth('kontent')
    if (!isAdmin || !huquq) {
      return NextResponse.json({ error: "Ruxsat yo'q" }, { status: 403 })
    }

    const url = new URL(request.url)
    const driveMode = url.searchParams.get('drive') === '1'
    if (driveMode) {
      const qidir = url.searchParams.get('qidir') || ''
      const folderId = url.searchParams.get('folderId') || null
      const natija = await driveVideolarRoyxati({ qidir, folderId })
      return NextResponse.json({ success: natija.ok, ...natija })
    }

    const kursId = (url.searchParams.get('kursId') || '').trim()
    const videolar = await prisma.kursVideo.findMany({
      where: kursId ? { kursId } : {},
      include: {
        kurs: { select: { id: true, nomi: true, slug: true } },
        _count: { select: { korishlar: { where: { tugallandi: true } } } },
      },
      orderBy: [{ darsRaqam: 'asc' }, { turRaqami: 'asc' }, { tartib: 'asc' }, { createdAt: 'desc' }],
    })

    const r2 = r2KonfigOl()
    const drive = driveKonfigOl()

    return NextResponse.json({
      success: true,
      videolar: videolar.map(videoSeriyalashtir),
      konfig: {
        r2Tayyor: r2.tayyor,
        r2Bucket: r2.bucket,
        driveTayyor: drive.tayyor,
        driveFolderId: drive.folderId,
      },
    })
  } catch (e) {
    console.error('[admin ilova video GET]', e)
    return NextResponse.json({ error: 'Server xatosi' }, { status: 500 })
  }
}

export async function POST(request) {
  try {
    if (!adminCsrfTekshir(request)) {
      return NextResponse.json({ error: 'Noto‘g‘ri Origin sarlavhasi' }, { status: 403 })
    }
    const { isAdmin, huquq, user } = await checkAdminAuth('kontent')
    if (!isAdmin || !huquq || !user) {
      return NextResponse.json({ error: "Ruxsat yo'q" }, { status: 403 })
    }

    const tana = await request.json().catch(() => ({}))
    const amal = tana?.amal

    if (amal === 'yuklash_tayyorla') {
      const r2 = r2KonfigOl()
      if (!r2.tayyor) {
        return NextResponse.json(
          {
            error:
              'Cloudflare R2 kalitlari (.env: R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY) hali kiritilmagan.',
          },
          { status: 503 },
        )
      }

      const contentType = String(tana.contentType || 'video/mp4').toLowerCase()
      if (!VIDEO_RUXSAT_MIME.has(contentType)) {
        return NextResponse.json(
          { error: 'Faqat MP4, WebM yoki MOV video fayl yuklash mumkin.' },
          { status: 400 },
        )
      }

      const hajmBayt = Number(tana.hajmBayt) || 0
      if (hajmBayt <= 0 || hajmBayt > MAX_R2_VIDEO_BYTES) {
        return NextResponse.json(
          { error: `Video hajmi ${Math.round(MAX_R2_VIDEO_BYTES / 1024 / 1024)} MB dan oshmasligi kerak.` },
          { status: 400 },
        )
      }

      const kursId = String(tana.kursId || '').trim()
      const kurs = kursId
        ? await prisma.kurs.findUnique({ where: { id: kursId }, select: { slug: true } })
        : null
      if (!kurs) {
        return NextResponse.json({ error: 'Tanlangan kurs topilmadi.' }, { status: 404 })
      }

      const kalit = r2KalitYasa({
        kursSlug: kurs.slug || 'kurs',
        darsRaqam: tana.darsRaqam,
        turRaqami: tana.turRaqami,
        faylNomi: tana.faylNomi || 'video.mp4',
      })

      const uploadUrl = r2ImzolanganHavola({
        method: 'PUT',
        kalit,
        muddatSoniya: 900,
        konfig: r2,
        contentType,
        contentLength: hajmBayt,
      })

      return NextResponse.json({
        success: true,
        url: uploadUrl,
        kalit,
        method: 'PUT',
        muddatSoniya: 900,
      })
    }

    if (amal === 'drive_dan_tort') {
      const r2 = r2KonfigOl()
      if (!r2.tayyor) {
        return NextResponse.json(
          { error: 'R2 kalitlari sozlanmagan. Avval Cloudflare R2 kalitlarini kiriting.' },
          { status: 503 },
        )
      }

      const fileId = driveFileIdAjrat(tana.driveHavola || tana.driveFileId || '')
      if (!fileId) {
        return NextResponse.json({ error: 'Google Drive fayl havolasi yoki ID si noto‘g‘ri.' }, { status: 400 })
      }

      const token = await googleDriveTokenOl()
      if (!token) {
        return NextResponse.json(
          {
            error:
              'Google Drive Service Account (GOOGLE_DRIVE_SERVICE_ACCOUNT_JSON) ulanmagan. Faylni kompyuterdan R2 ga yuklang yoki Google Drive rejimini tanlang.',
          },
          { status: 503 },
        )
      }

      const metaRes = await fetch(
        `https://www.googleapis.com/drive/v3/files/${fileId}?supportsAllDrives=true&fields=id,name,size,mimeType,videoMediaMetadata`,
        {
          headers: { Authorization: `Bearer ${token}` },
          signal: AbortSignal.timeout(12000),
        },
      )
      if (!metaRes.ok) {
        return NextResponse.json(
          { error: `Google Drive fayli topilmadi yoki ruxsat yo‘q (${metaRes.status}).` },
          { status: 400 },
        )
      }
      const meta = await metaRes.json()
      if (!String(meta.mimeType || '').toLowerCase().startsWith('video/')) {
        return NextResponse.json({ error: 'Tanlangan Drive fayli video formatida emas.' }, { status: 400 })
      }
      const hajm = Number(meta.size) || 0
      if (hajm > MAX_DRIVE_KOCHIRISH_BYTES) {
        return NextResponse.json(
          {
            error: `Fayl ${Math.round(hajm / 1024 / 1024)} MB (>35 MB). Katta videoni kompyuterdan to‘g‘ridan-to‘g‘ri R2 ga yuklang (timeout bo‘lmaydi).`,
          },
          { status: 413 },
        )
      }

      const dlRes = await fetch(`https://www.googleapis.com/drive/v3/files/${fileId}?alt=media&supportsAllDrives=true`, {
        headers: { Authorization: `Bearer ${token}` },
        signal: AbortSignal.timeout(35000),
      })
      if (!dlRes.ok) {
        return NextResponse.json({ error: 'Drive dan videoni yuklab olishda xatolik.' }, { status: 502 })
      }
      const buf = Buffer.from(await dlRes.arrayBuffer())
      if (buf.length > MAX_DRIVE_KOCHIRISH_BYTES) {
        return NextResponse.json({ error: 'Video 35 MB chegaradan katta.' }, { status: 413 })
      }

      const kursId = String(tana.kursId || '').trim()
      const kurs = kursId
        ? await prisma.kurs.findUnique({ where: { id: kursId }, select: { slug: true } })
        : null
      if (!kurs) {
        return NextResponse.json({ error: 'Tanlangan kurs topilmadi.' }, { status: 404 })
      }
      const kalit = r2KalitYasa({
        kursSlug: kurs.slug || 'kurs',
        darsRaqam: tana.darsRaqam,
        turRaqami: tana.turRaqami,
        faylNomi: meta.name || 'drive.mp4',
      })
      const putUrl = r2ImzolanganHavola({
        method: 'PUT',
        kalit,
        muddatSoniya: 300,
        konfig: r2,
        contentType: meta.mimeType || 'video/mp4',
        contentLength: buf.length,
      })
      const putRes = await fetch(putUrl, {
        method: 'PUT',
        headers: {
          'Content-Type': meta.mimeType || 'video/mp4',
          'Content-Length': String(buf.length),
        },
        body: buf,
        signal: AbortSignal.timeout(35000),
      })
      if (!putRes.ok) {
        return NextResponse.json({ error: `R2 ga saqlashda xatolik (${putRes.status}).` }, { status: 502 })
      }

      return NextResponse.json({
        success: true,
        kalit,
        driveFileId: fileId,
        hajmBayt: buf.length,
        davomiylikSoniya: meta.videoMediaMetadata?.durationMillis
          ? Math.round(Number(meta.videoMediaMetadata.durationMillis) / 1000)
          : null,
        tavsiyaNomi: meta.name?.replace(/\.[^.]+$/, '') || '',
      })
    }

    if (amal === 'saqla') {
      const kursId = String(tana.kursId || '').trim()
      const nomi = String(tana.nomi || '').trim().slice(0, 180)
      if (!kursId || nomi.length < 2) {
        return NextResponse.json({ error: 'Kurs va video nomi majburiy.' }, { status: 400 })
      }
      const kursBor = await prisma.kurs.findUnique({ where: { id: kursId }, select: { id: true } })
      if (!kursBor) {
        return NextResponse.json({ error: 'Tanlangan kurs topilmadi.' }, { status: 404 })
      }

      const manbaTuri = tana.manbaTuri === 'gdrive' ? 'gdrive' : 'r2'
      const r2Kalit = tozaR2Kalit(tana.r2Kalit)
      const driveFileId = driveFileIdAjrat(tana.driveFileId || tana.driveHavola || '')

      if (manbaTuri === 'r2' && !r2Kalit) {
        return NextResponse.json({ error: 'R2 video fayli yuklanmagan.' }, { status: 400 })
      }
      if (manbaTuri === 'gdrive' && !driveFileId) {
        return NextResponse.json({ error: 'Google Drive fayl havolasi yoki ID si kerak.' }, { status: 400 })
      }

      const bolim = ['dars', 'usul', 'masala'].includes(tana.bolim) ? tana.bolim : 'usul'
      const holat = ['qoralama', 'faol', 'yopiq'].includes(tana.holat) ? tana.holat : 'qoralama'
      const darsRaqam = Math.max(0, Math.min(999, parseInt(tana.darsRaqam, 10) || 0))
      const turRaqami = Math.max(0, Math.min(999, parseInt(tana.turRaqami, 10) || 0))
      const tartib = parseInt(tana.tartib, 10) || 0
      const davomiylikSoniya = tana.davomiylikSoniya
        ? Math.max(1, Math.min(36000, parseInt(tana.davomiylikSoniya, 10) || 0))
        : null
      const hajmBayt = tana.hajmBayt ? Math.max(1, Math.min(MAX_R2_VIDEO_BYTES, Number(tana.hajmBayt) || 0)) : null

      const data = {
        kursId,
        darsRaqam,
        turRaqami,
        bolim,
        nomi,
        tavsif: tana.tavsif ? String(tana.tavsif).trim().slice(0, 2000) : null,
        manbaTuri,
        r2Kalit,
        driveFileId,
        posterUrl: xavfsizPoster(tana.posterUrl),
        davomiylikSoniya,
        hajmBayt,
        holat,
        majburiyKorish: bolim === 'dars' ? true : Boolean(tana.majburiyKorish),
        tartib,
      }

      let video
      if (tana.id) {
        const eski = await prisma.kursVideo.findUnique({
          where: { id: String(tana.id) },
          select: { id: true, r2Kalit: true },
        })
        if (!eski) {
          return NextResponse.json({ error: 'Tahrirlanayotgan video topilmadi.' }, { status: 404 })
        }
        video = await prisma.kursVideo.update({ where: { id: eski.id }, data })
        if (eski.r2Kalit && eski.r2Kalit !== r2Kalit) {
          const boshqaBor = await prisma.kursVideo.count({ where: { r2Kalit: eski.r2Kalit } })
          if (boshqaBor === 0) await r2ObyektniOchir(eski.r2Kalit).catch(() => {})
        }
      } else {
        video = await prisma.kursVideo.create({ data })
      }
      ilovaKatalogKeshTozala()

      return NextResponse.json({ success: true, video: videoSeriyalashtir(video) })
    }

    if (amal === 'holat') {
      const id = String(tana.id || '').trim()
      const holat = ['qoralama', 'faol', 'yopiq'].includes(tana.holat) ? tana.holat : null
      if (!id || !holat) {
        return NextResponse.json({ error: 'Noto‘g‘ri video holati.' }, { status: 400 })
      }
      const video = await prisma.kursVideo.update({ where: { id }, data: { holat } })
      ilovaKatalogKeshTozala()
      return NextResponse.json({ success: true, video: videoSeriyalashtir(video) })
    }

    if (amal === 'ommaviy_holat') {
      const holat = ['qoralama', 'faol', 'yopiq'].includes(tana.holat) ? tana.holat : null
      const kursId = tana.kursId ? String(tana.kursId).trim() : null
      if (!holat) return NextResponse.json({ error: 'Noto‘g‘ri holat' }, { status: 400 })
      const res = await prisma.kursVideo.updateMany({
        where: kursId ? { kursId } : {},
        data: { holat },
      })
      ilovaKatalogKeshTozala()
      await prisma.auditLog
        .create({
          data: {
            adminId: user.id,
            action: 'VIDEOLAR_OMMAVIY_HOLAT',
            targetType: 'KursVideo',
            targetId: kursId || 'barchasi',
            details: JSON.stringify({ holat, soni: res.count }),
          },
        })
        .catch(() => {})
      return NextResponse.json({ success: true, yangilandiSoni: res.count, holat })
    }

    if (amal === 'ochir') {
      const id = String(tana.id || '').trim()
      if (!id) return NextResponse.json({ error: 'Video ID kerak' }, { status: 400 })
      const mavjud = await prisma.kursVideo.findUnique({
        where: { id },
        select: { id: true, r2Kalit: true },
      })
      if (!mavjud) return NextResponse.json({ error: 'Video topilmadi' }, { status: 404 })
      await prisma.kursVideo.delete({ where: { id } })
      ilovaKatalogKeshTozala()
      if (mavjud.r2Kalit) {
        const boshqaBor = await prisma.kursVideo.count({ where: { r2Kalit: mavjud.r2Kalit } })
        if (boshqaBor === 0) await r2ObyektniOchir(mavjud.r2Kalit).catch(() => {})
      }
      await prisma.auditLog
        .create({
          data: {
            adminId: user.id,
            action: 'VIDEO_OCHIRILDI',
            targetType: 'KursVideo',
            targetId: id,
          },
        })
        .catch(() => {})
      return NextResponse.json({ success: true })
    }

    return NextResponse.json({ error: 'Noma’lum amal' }, { status: 400 })
  } catch (e) {
    if (e?.code === 'P2025') {
      return NextResponse.json({ error: 'Video topilmadi' }, { status: 404 })
    }
    console.error('[admin ilova video POST]', e)
    return NextResponse.json({ error: 'Server xatosi' }, { status: 500 })
  }
}
