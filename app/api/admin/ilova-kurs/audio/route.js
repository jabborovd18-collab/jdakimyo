// app/api/admin/ilova-kurs/audio/route.js
// Admin paneldan Audio Kitoblar (R2 Direct Upload, Vercel Blob yoki tashqi URL) boblari boshqaruvi.
import { NextResponse } from 'next/server'
import { del, put } from '@vercel/blob'
import { prisma } from '@/lib/prisma'
import { checkAdminAuth } from '@/lib/admin-auth'
import { r2AudioKalitYasa, r2ImzolanganHavola, r2KonfigOl, r2ObyektniOchir } from '@/lib/ilova-video'
import { ilovaKatalogKeshTozala } from '@/lib/ilova-holat-kesh'
import { adminCsrfTekshir, audioSehrliBaytTuri, xavfsizTashqiHttpsTekshir } from '@/lib/xavfsiz'

function darsRaqamXavfsiz(raw) {
  if (raw === null || raw === undefined || String(raw).trim() === '') return 1
  const n = Number(raw)
  return Number.isInteger(n) && n >= 0 && n <= 999 ? n : 1
}

function ovozSeriyalashtir(o) {
  if (!o) return o
  return { ...o, hajmBayt: o.hajmBayt != null ? Number(o.hajmBayt) : null }
}

function audioSeriyalashtir(a) {
  if (!a) return a
  return {
    ...a,
    hajmBayt: a.hajmBayt != null ? Number(a.hajmBayt) : null,
    ...(Array.isArray(a.ovozlar) ? { ovozlar: a.ovozlar.map(ovozSeriyalashtir) } : {}),
  }
}

function tozaDiktorSlug(raw) {
  return String(raw || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48)
}

export const dynamic = 'force-dynamic'

const MAX_BLOB_AUDIO_BYTES = 35 * 1024 * 1024
const MAX_R2_AUDIO_BYTES = 200 * 1024 * 1024

const AUDIO_MIME_EXT = {
  'audio/mpeg': 'mp3',
  'audio/mp3': 'mp3',
  'audio/mp4': 'm4a',
  'audio/x-m4a': 'm4a',
  'audio/aac': 'aac',
  'audio/wav': 'wav',
  'audio/x-wav': 'wav',
  'audio/ogg': 'ogg',
  'audio/webm': 'webm',
}

function audioSehrliBaytMosmi(buf) {
  if (!buf || buf.length < 12) return false
  // ID3 tag (MP3) yoki MPEG frame sync (0xFF 0xE0..0xFF)
  if (buf[0] === 0x49 && buf[1] === 0x44 && buf[2] === 0x33) return true
  if (buf[0] === 0xff && (buf[1] & 0xe0) === 0xe0) return true
  // OggS (OGG)
  if (buf[0] === 0x4f && buf[1] === 0x67 && buf[2] === 0x67 && buf[3] === 0x53) return true
  // RIFF....WAVE (WAV)
  if (
    buf[0] === 0x52 && buf[1] === 0x49 && buf[2] === 0x46 && buf[3] === 0x46 &&
    buf[8] === 0x57 && buf[9] === 0x41 && buf[10] === 0x56 && buf[11] === 0x45
  ) return true
  // MP4/M4A ftyp box
  if (buf[4] === 0x66 && buf[5] === 0x74 && buf[6] === 0x79 && buf[7] === 0x70) return true
  // WebM EBML header
  if (buf[0] === 0x1a && buf[1] === 0x45 && buf[2] === 0xdf && buf[3] === 0xa3) return true
  // ADTS AAC sync (0xFF 0xF0/F1/F8/F9)
  if (buf[0] === 0xff && (buf[1] & 0xf6) === 0xf0) return true
  return false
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
    const kursId = (url.searchParams.get('kursId') || '').trim()

    const audiolar = await prisma.kursAudio.findMany({
      where: kursId ? { kursId } : {},
      include: {
        kurs: { select: { id: true, nomi: true, slug: true } },
        ovozlar: { orderBy: [{ standart: 'desc' }, { tartib: 'asc' }, { createdAt: 'asc' }] },
        _count: { select: { tinglashlar: { where: { tinglandi: true } } } },
      },
      orderBy: [{ darsRaqam: 'asc' }, { tartib: 'asc' }, { createdAt: 'desc' }],
    })

    const r2 = r2KonfigOl()
    return NextResponse.json({
      success: true,
      audiolar: audiolar.map(audioSeriyalashtir),
      konfig: { r2Tayyor: r2.tayyor, r2Bucket: r2.bucket },
    })
  } catch (e) {
    console.error('[admin ilova audio GET]', e)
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

    const ct = request.headers.get('content-type') || ''

    // 1. Multipart audio faylni Vercel Blob ga yuklash
    if (ct.includes('multipart/form-data')) {
      const fd = await request.formData()
      const kursId = String(fd.get('kursId') || '').trim()
      const nomi = String(fd.get('nomi') || '').trim()
      const tavsif = String(fd.get('tavsif') || '').trim() || null
      const darsRaqam = darsRaqamXavfsiz(fd.get('darsRaqam'))
      const davomiylikSoniya = parseInt(fd.get('davomiylikSoniya') || '0', 10) || null
      const bepul = fd.get('bepul') === 'true' || fd.get('bepul') === '1'
      const file = fd.get('file')

      if (!kursId || !nomi || !file || typeof file === 'string') {
        return NextResponse.json({ error: 'Kurs, bob nomi va audio faylni tanlang.' }, { status: 400 })
      }
      const kurs = await prisma.kurs.findUnique({ where: { id: kursId }, select: { id: true, slug: true } })
      if (!kurs) {
        return NextResponse.json({ error: 'Tanlangan kurs topilmadi.' }, { status: 404 })
      }
      const tozaSlug = (kurs.slug || 'kurs').replace(/[^a-z0-9_-]/gi, '').slice(0, 40) || 'kurs'
      const mime = String(file.type || '').toLowerCase()
      const ext = AUDIO_MIME_EXT[mime] || (/\.(mp3|m4a|wav|ogg|aac|webm)$/i.test(file.name || '') ? file.name.split('.').pop().toLowerCase() : null)
      if (!ext) {
        return NextResponse.json({ error: 'Faqat MP3, M4A, WAV, OGG yoki AAC audio yuklang.' }, { status: 400 })
      }
      if (file.size <= 0 || file.size > MAX_BLOB_AUDIO_BYTES) {
        return NextResponse.json({ error: 'Audio fayl hajmi 35 MB dan oshmasligi kerak (kattaroq fayl uchun R2 ishlating).' }, { status: 400 })
      }

      const buf = Buffer.from(await file.arrayBuffer())
      const aniqlanganMime = audioSehrliBaytTuri(buf)
      if (!aniqlanganMime || !audioSehrliBaytMosmi(buf)) {
        return NextResponse.json({ error: 'Fayl tarkibi haqiqiy audio (MP3/M4A/WAV/OGG/AAC) emas.' }, { status: 400 })
      }
      const haqiqiyExt = AUDIO_MIME_EXT[aniqlanganMime] || ext
      const blob = await put(`ilova-kurs/audiolar/${tozaSlug}_b${darsRaqam}_${Date.now()}.${haqiqiyExt}`, buf, {
        access: 'public',
        addRandomSuffix: true,
        contentType: aniqlanganMime,
      })

      const audio = await prisma.kursAudio.create({
        data: {
          kursId,
          darsRaqam,
          nomi,
          tavsif,
          manbaTuri: 'blob',
          audioUrl: blob.url,
          davomiylikSoniya,
          hajmBayt: buf.length,
          bepul,
          holat: 'faol',
          tartib: darsRaqam,
        },
      })
      ilovaKatalogKeshTozala()
      return NextResponse.json({ success: true, audio: audioSeriyalashtir(audio) })
    }

    const body = await request.json().catch(() => ({}))
    const { amal } = body

    // 2. R2 presigned URL tayyorlash (katta audio darsliklar uchun)
    if (amal === 'yuklash_tayyorla') {
      const r2 = r2KonfigOl()
      if (!r2.tayyor) {
        return NextResponse.json({ error: 'Cloudflare R2 sozlanmagan. Blob orqali (≤ 35 MB) yuklang.' }, { status: 503 })
      }
      const contentType = String(body.contentType || 'audio/mpeg').toLowerCase()
      if (!AUDIO_MIME_EXT[contentType]) {
        return NextResponse.json({ error: 'Noto‘g‘ri audio formati.' }, { status: 400 })
      }
      const hajmBayt = Number(body.hajmBayt) || 0
      if (hajmBayt <= 0 || hajmBayt > MAX_R2_AUDIO_BYTES) {
        return NextResponse.json({ error: 'Hajm 200 MB dan oshmasligi kerak.' }, { status: 400 })
      }
      const kurs = await prisma.kurs.findUnique({
        where: { id: String(body.kursId || '') },
        select: { slug: true },
      })
      if (!kurs) return NextResponse.json({ error: 'Kurs topilmadi' }, { status: 404 })
      const kalit = r2AudioKalitYasa({
        kursSlug: kurs.slug,
        darsRaqam: body.darsRaqam || 0,
        faylNomi: body.faylNomi || 'audio.mp3',
        extMajburiy: AUDIO_MIME_EXT[contentType],
      })
      const yuklashUrl = r2ImzolanganHavola({
        method: 'PUT',
        kalit,
        muddatSoniya: 900,
        contentType,
        contentLength: hajmBayt,
      })
      return NextResponse.json({ success: true, r2Kalit: kalit, yuklashUrl })
    }

    // 3. R2 yoki tashqi HTTPS URL saqlash
    if (amal === 'yarat') {
      const kursId = String(body.kursId || '').trim()
      const nomi = String(body.nomi || '').trim()
      if (!kursId || !nomi) {
        return NextResponse.json({ error: 'Kurs va bob nomi kerak' }, { status: 400 })
      }
      const kurs = await prisma.kurs.findUnique({ where: { id: kursId }, select: { id: true } })
      if (!kurs) {
        return NextResponse.json({ error: 'Tanlangan kurs topilmadi.' }, { status: 404 })
      }
      const manbaTuri = body.manbaTuri === 'r2' ? 'r2' : 'url'
      const r2Kalit = manbaTuri === 'r2' ? tozaR2Kalit(body.r2Kalit) : null
      let audioUrl = null
      if (manbaTuri === 'url') {
        const tek = await xavfsizTashqiHttpsTekshir(body.audioUrl)
        if (!tek.ok) {
          return NextResponse.json({ error: tek.xato || 'To‘g‘ri tashqi HTTPS audio havola kiriting' }, { status: 400 })
        }
        audioUrl = tek.url
      }

      if (manbaTuri === 'r2' && !r2Kalit) {
        return NextResponse.json({ error: 'Yaroqli R2 kaliti kerak' }, { status: 400 })
      }

      const darsRaqam = darsRaqamXavfsiz(body.darsRaqam)
      const audio = await prisma.kursAudio.create({
        data: {
          kursId,
          darsRaqam,
          nomi,
          tavsif: body.tavsif ? String(body.tavsif).trim().slice(0, 2000) : null,
          manbaTuri,
          r2Kalit,
          audioUrl,
          davomiylikSoniya: Number(body.davomiylikSoniya) > 0 ? Math.floor(Number(body.davomiylikSoniya)) : null,
          hajmBayt: Number(body.hajmBayt) > 0 ? Math.floor(Number(body.hajmBayt)) : null,
          bepul: body.bepul === true,
          holat: body.holat === 'qoralama' ? 'qoralama' : 'faol',
          tartib: darsRaqam,
        },
      })
      ilovaKatalogKeshTozala()
      return NextResponse.json({ success: true, audio: audioSeriyalashtir(audio) })
    }

    if (amal === 'holat' && body.id) {
      const holat = ['faol', 'qoralama', 'yopiq'].includes(body.holat) ? body.holat : 'faol'
      await prisma.kursAudio.update({ where: { id: String(body.id) }, data: { holat } })
      ilovaKatalogKeshTozala()
      return NextResponse.json({ success: true })
    }

    if (amal === 'bepul' && body.id) {
      const id = String(body.id).trim()
      const bepul = body.bepul === true
      const audio = await prisma.kursAudio.update({ where: { id }, data: { bepul } })
      ilovaKatalogKeshTozala()
      await prisma.auditLog
        .create({
          data: {
            adminId: user.id,
            action: bepul ? 'AUDIO_BEPUL_YOQILDI' : 'AUDIO_BEPUL_OCHIRILDI',
            targetType: 'KursAudio',
            targetId: id,
          },
        })
        .catch(() => {})
      return NextResponse.json({ success: true, audio: audioSeriyalashtir(audio) })
    }

    if (amal === 'tahrir' && body.id) {
      const id = String(body.id).trim()
      const nomi = String(body.nomi || '').trim().slice(0, 160)
      if (!nomi) {
        return NextResponse.json({ error: 'Audio bob nomi bo‘sh bo‘lmasin.' }, { status: 400 })
      }
      const darsRaqam = darsRaqamXavfsiz(body.darsRaqam)
      const davom =
        body.davomiylikSoniya === '' || body.davomiylikSoniya === null
          ? null
          : body.davomiylikSoniya !== undefined && Number.isFinite(Number(body.davomiylikSoniya))
            ? Math.max(0, Math.round(Number(body.davomiylikSoniya)))
            : undefined
      const audio = await prisma.kursAudio.update({
        where: { id },
        data: {
          nomi,
          darsRaqam,
          tartib: darsRaqam,
          ...(davom !== undefined ? { davomiylikSoniya: davom } : {}),
          ...(body.tavsif !== undefined ? { tavsif: String(body.tavsif || '').trim().slice(0, 2000) || null } : {}),
          ...(body.bepul !== undefined ? { bepul: body.bepul === true } : {}),
        },
      })
      ilovaKatalogKeshTozala()
      return NextResponse.json({ success: true, audio: audioSeriyalashtir(audio) })
    }

    if (amal === 'ovoz_saqla' && body.audioId) {
      const audioId = String(body.audioId).trim()
      const diktorNomi = String(body.diktorNomi || '').trim().slice(0, 80)
      const diktorSlug = tozaDiktorSlug(body.diktorSlug || diktorNomi)
      if (!diktorNomi || !diktorSlug) {
        return NextResponse.json({ error: 'Diktor nomi va slug kerak' }, { status: 400 })
      }
      const audio = await prisma.kursAudio.findUnique({ where: { id: audioId }, select: { id: true } })
      if (!audio) return NextResponse.json({ error: 'Audio bob topilmadi' }, { status: 404 })

      const manbaTuri = body.manbaTuri === 'r2' ? 'r2' : body.manbaTuri === 'blob' ? 'blob' : 'url'
      const r2Kalit = manbaTuri === 'r2' ? tozaR2Kalit(body.r2Kalit) : null
      let audioUrl = null
      if (manbaTuri === 'url' || manbaTuri === 'blob') {
        const tek = await xavfsizTashqiHttpsTekshir(body.audioUrl)
        if (!tek.ok) {
          return NextResponse.json({ error: tek.xato || 'To‘g‘ri tashqi HTTPS audio havola kiriting' }, { status: 400 })
        }
        audioUrl = tek.url
      }
      if (manbaTuri === 'r2' && !r2Kalit) {
        return NextResponse.json({ error: 'Yaroqli R2 kaliti kerak' }, { status: 400 })
      }

      const standart = Boolean(body.standart)
      const tartib = Number.isFinite(Number(body.tartib)) ? Math.max(0, Math.floor(Number(body.tartib))) : 0
      const davomiylikSoniya = Number(body.davomiylikSoniya) > 0 ? Math.floor(Number(body.davomiylikSoniya)) : null
      const hajmBayt = Number(body.hajmBayt) > 0 ? BigInt(Math.floor(Number(body.hajmBayt))) : null
      const diktorTavsif = body.diktorTavsif ? String(body.diktorTavsif).trim().slice(0, 160) : null

      const eskiOvoz = await prisma.kursAudioOvoz.findUnique({
        where: { audioId_diktorSlug: { audioId, diktorSlug } },
      })
      const ovoz = await prisma.$transaction(async (tx) => {
        if (standart) {
          await tx.kursAudioOvoz.updateMany({ where: { audioId, standart: true }, data: { standart: false } })
        }
        const saqlangan = await tx.kursAudioOvoz.upsert({
          where: { audioId_diktorSlug: { audioId, diktorSlug } },
          create: {
            audioId,
            diktorSlug,
            diktorNomi,
            diktorTavsif,
            manbaTuri,
            r2Kalit,
            audioUrl,
            davomiylikSoniya,
            hajmBayt,
            standart,
            tartib,
          },
          update: {
            diktorNomi,
            diktorTavsif,
            manbaTuri,
            r2Kalit,
            audioUrl,
            davomiylikSoniya,
            hajmBayt,
            standart,
            tartib,
          },
        })
        if (standart) {
          await tx.kursAudio.update({
            where: { id: audioId },
            data: { manbaTuri, r2Kalit, audioUrl, davomiylikSoniya, hajmBayt },
          })
        }
        return saqlangan
      })
      ilovaKatalogKeshTozala()
      if (eskiOvoz?.manbaTuri === 'r2' && eskiOvoz.r2Kalit && eskiOvoz.r2Kalit !== r2Kalit) {
        const [aCount, oCount] = await Promise.all([
          prisma.kursAudio.count({ where: { r2Kalit: eskiOvoz.r2Kalit } }),
          prisma.kursAudioOvoz.count({ where: { r2Kalit: eskiOvoz.r2Kalit } }),
        ])
        if (aCount + oCount === 0) await r2ObyektniOchir(eskiOvoz.r2Kalit).catch(() => {})
      }
      return NextResponse.json({ success: true, ovoz: ovozSeriyalashtir(ovoz) })
    }

    if (amal === 'pdf_presign') {
      if (!r2KonfigOl().tayyor) {
        return NextResponse.json({ error: 'R2 sozlanmagan' }, { status: 400 })
      }
      const audioId = String(body.audioId || '').trim()
      const hajmBayt = Number(body.hajmBayt) || 0
      if (!audioId || hajmBayt <= 0 || hajmBayt > 35 * 1024 * 1024) {
        return NextResponse.json({ error: 'PDF hajmi 35 MB dan oshmasligi kerak' }, { status: 400 })
      }
      const audio = await prisma.kursAudio.findUnique({ where: { id: audioId }, select: { id: true, kursId: true } })
      if (!audio) return NextResponse.json({ error: 'Audio bob topilmadi' }, { status: 404 })
      const kalit = `ilova-kurs/audio-pdf/${audio.kursId}/${audio.id}_${Date.now()}.pdf`
      const yuklashUrl = r2ImzolanganHavola({
        method: 'PUT',
        kalit,
        muddatSoniya: 900,
        contentType: 'application/pdf',
        contentLength: hajmBayt,
      })
      return NextResponse.json({ success: true, pdfKalit: kalit, yuklashUrl })
    }

    if (amal === 'pdf_saqla' && body.audioId) {
      const audioId = String(body.audioId).trim()
      const pdfKalit = tozaR2Kalit(body.pdfKalit)
      if (!pdfKalit || !pdfKalit.endsWith('.pdf')) {
        return NextResponse.json({ error: 'Yaroqli PDF R2 kaliti kerak' }, { status: 400 })
      }
      const pdfBetlar = Math.max(1, Math.min(500, Math.floor(Number(body.pdfBetlar) || 1)))
      const eski = await prisma.kursAudio.findUnique({ where: { id: audioId }, select: { id: true, pdfKalit: true } })
      if (!eski) return NextResponse.json({ error: 'Audio bob topilmadi' }, { status: 404 })
      const yangi = await prisma.kursAudio.update({
        where: { id: audioId },
        data: { pdfKalit, pdfBetlar },
      })
      ilovaKatalogKeshTozala()
      if (eski.pdfKalit && eski.pdfKalit !== pdfKalit) {
        await r2ObyektniOchir(eski.pdfKalit).catch(() => {})
      }
      return NextResponse.json({ success: true, audio: audioSeriyalashtir(yangi) })
    }

    if (amal === 'pdf_ochir' && body.audioId) {
      const audioId = String(body.audioId).trim()
      const eski = await prisma.kursAudio.findUnique({ where: { id: audioId }, select: { id: true, pdfKalit: true } })
      if (!eski) return NextResponse.json({ error: 'Audio bob topilmadi' }, { status: 404 })
      await prisma.kursAudio.update({ where: { id: audioId }, data: { pdfKalit: null, pdfBetlar: 0 } })
      ilovaKatalogKeshTozala()
      if (eski.pdfKalit) await r2ObyektniOchir(eski.pdfKalit).catch(() => {})
      return NextResponse.json({ success: true })
    }

    if (amal === 'ovoz_ochir' && body.ovozId) {
      const eskiOvoz = await prisma.kursAudioOvoz.findUnique({ where: { id: String(body.ovozId) } })
      if (!eskiOvoz) return NextResponse.json({ error: 'Diktor ovozi topilmadi' }, { status: 404 })
      try {
        await prisma.$transaction(async (tx) => {
          await tx.kursAudioOvoz.delete({ where: { id: eskiOvoz.id } })
          if (eskiOvoz.standart) {
            const keyingiAsosiy = await tx.kursAudioOvoz.findFirst({
              where: { audioId: eskiOvoz.audioId },
              orderBy: [{ tartib: 'asc' }, { createdAt: 'asc' }],
            })
            if (keyingiAsosiy) {
              await tx.kursAudioOvoz.update({ where: { id: keyingiAsosiy.id }, data: { standart: true } })
              await tx.kursAudio.update({
                where: { id: eskiOvoz.audioId },
                data: {
                  manbaTuri: keyingiAsosiy.manbaTuri,
                  r2Kalit: keyingiAsosiy.r2Kalit,
                  audioUrl: keyingiAsosiy.audioUrl,
                  davomiylikSoniya: keyingiAsosiy.davomiylikSoniya,
                  hajmBayt: keyingiAsosiy.hajmBayt,
                },
              })
            }
          }
        })
      } catch (err) {
        if (err?.code === 'P2025') {
          return NextResponse.json({ error: 'Diktor ovozi allaqachon o‘chirilgan' }, { status: 404 })
        }
        throw err
      }
      ilovaKatalogKeshTozala()

      if (eskiOvoz.manbaTuri === 'r2' && eskiOvoz.r2Kalit) {
        const [aCount, oCount] = await Promise.all([
          prisma.kursAudio.count({ where: { r2Kalit: eskiOvoz.r2Kalit } }),
          prisma.kursAudioOvoz.count({ where: { r2Kalit: eskiOvoz.r2Kalit } }),
        ])
        if (aCount + oCount === 0) await r2ObyektniOchir(eskiOvoz.r2Kalit).catch(() => {})
      } else if (eskiOvoz.manbaTuri === 'blob' && eskiOvoz.audioUrl) {
        await del(eskiOvoz.audioUrl).catch(() => {})
      }
      return NextResponse.json({ success: true })
    }

    if (amal === 'ochir' && body.id) {
      const eski = await prisma.kursAudio.findUnique({
        where: { id: String(body.id) },
        include: { ovozlar: true },
      })
      if (!eski) return NextResponse.json({ error: 'Audio topilmadi' }, { status: 404 })
      const r2Kalitlar = new Set()
      const blobUrllar = new Set()
      if (eski.manbaTuri === 'r2' && eski.r2Kalit) r2Kalitlar.add(eski.r2Kalit)
      if (eski.pdfKalit) r2Kalitlar.add(eski.pdfKalit)
      if (eski.manbaTuri === 'blob' && eski.audioUrl) blobUrllar.add(eski.audioUrl)
      for (const o of eski.ovozlar || []) {
        if (o.manbaTuri === 'r2' && o.r2Kalit) r2Kalitlar.add(o.r2Kalit)
        if (o.manbaTuri === 'blob' && o.audioUrl) blobUrllar.add(o.audioUrl)
      }
      await prisma.kursAudio.delete({ where: { id: eski.id } })
      ilovaKatalogKeshTozala()
      for (const kalit of r2Kalitlar) {
        const [aCount, oCount] = await Promise.all([
          prisma.kursAudio.count({ where: { r2Kalit: kalit } }),
          prisma.kursAudioOvoz.count({ where: { r2Kalit: kalit } }),
        ])
        if (aCount + oCount === 0) await r2ObyektniOchir(kalit).catch(() => {})
      }
      for (const u of blobUrllar) {
        await del(u).catch(() => {})
      }
      await prisma.auditLog
        .create({
          data: { adminId: user.id, action: 'AUDIO_OCHIRILDI', targetType: 'KursAudio', targetId: eski.id },
        })
        .catch(() => {})
      return NextResponse.json({ success: true })
    }

    return NextResponse.json({ error: 'Noma’lum amal' }, { status: 400 })
  } catch (e) {
    if (e?.code === 'P2025') {
      return NextResponse.json({ error: 'Audio bob topilmadi' }, { status: 404 })
    }
    console.error('[admin ilova audio POST]', e)
    return NextResponse.json({ error: 'Server xatosi' }, { status: 500 })
  }
}
