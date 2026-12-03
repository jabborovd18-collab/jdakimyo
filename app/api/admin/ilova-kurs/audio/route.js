// app/api/admin/ilova-kurs/audio/route.js
// Admin paneldan Audio Kitoblar (R2 Direct Upload, Vercel Blob yoki tashqi URL) boblari boshqaruvi.
import { NextResponse } from 'next/server'
import { put } from '@vercel/blob'
import { prisma } from '@/lib/prisma'
import { checkAdminAuth } from '@/lib/admin-auth'
import { r2ImzolanganHavola, r2KalitYasa, r2KonfigOl, r2ObyektniOchir } from '@/lib/ilova-video'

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
        _count: { select: { tinglashlar: { where: { tinglandi: true } } } },
      },
      orderBy: [{ darsRaqam: 'asc' }, { tartib: 'asc' }, { createdAt: 'desc' }],
    })

    const r2 = r2KonfigOl()
    return NextResponse.json({
      success: true,
      audiolar,
      konfig: { r2Tayyor: r2.tayyor, r2Bucket: r2.bucket },
    })
  } catch (e) {
    console.error('[admin ilova audio GET]', e)
    return NextResponse.json({ error: 'Server xatosi' }, { status: 500 })
  }
}

export async function POST(request) {
  try {
    const { isAdmin, huquq } = await checkAdminAuth('kontent')
    if (!isAdmin || !huquq) {
      return NextResponse.json({ error: "Ruxsat yo'q" }, { status: 403 })
    }

    const ct = request.headers.get('content-type') || ''

    // 1. Multipart audio faylni Vercel Blob ga yuklash
    if (ct.includes('multipart/form-data')) {
      const fd = await request.formData()
      const kursId = String(fd.get('kursId') || '').trim()
      const nomi = String(fd.get('nomi') || '').trim()
      const tavsif = String(fd.get('tavsif') || '').trim() || null
      const darsRaqam = Math.max(0, Math.min(999, parseInt(fd.get('darsRaqam') || '1', 10) || 1))
      const davomiylikSoniya = parseInt(fd.get('davomiylikSoniya') || '0', 10) || null
      const file = fd.get('file')

      if (!kursId || !nomi || !file || typeof file === 'string') {
        return NextResponse.json({ error: 'Kurs, bob nomi va audio faylni tanlang.' }, { status: 400 })
      }
      const mime = String(file.type || '').toLowerCase()
      const ext = AUDIO_MIME_EXT[mime] || (/\.(mp3|m4a|wav|ogg|aac|webm)$/i.test(file.name || '') ? file.name.split('.').pop().toLowerCase() : null)
      if (!ext) {
        return NextResponse.json({ error: 'Faqat MP3, M4A, WAV, OGG yoki AAC audio yuklang.' }, { status: 400 })
      }
      if (file.size <= 0 || file.size > MAX_BLOB_AUDIO_BYTES) {
        return NextResponse.json({ error: 'Audio fayl hajmi 35 MB dan oshmasligi kerak (kattaroq fayl uchun R2 ishlating).' }, { status: 400 })
      }

      const buf = Buffer.from(await file.arrayBuffer())
      if (!audioSehrliBaytMosmi(buf)) {
        return NextResponse.json({ error: 'Fayl tarkibi haqiqiy audio (MP3/M4A/WAV/OGG/AAC) emas.' }, { status: 400 })
      }
      const blob = await put(`ilova-kurs/audiolar/${kursId}_b${darsRaqam}_${Date.now()}.${ext}`, buf, {
        access: 'public',
        addRandomSuffix: true,
        contentType: mime || 'audio/mpeg',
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
          holat: 'faol',
          tartib: darsRaqam,
        },
      })
      return NextResponse.json({ success: true, audio })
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
      const kalit = r2KalitYasa({
        kursSlug: `${kurs.slug}-audio`,
        darsRaqam: body.darsRaqam || 0,
        turRaqami: 0,
        faylNomi: body.faylNomi || 'audio.mp3',
      })
      const yuklashUrl = r2ImzolanganHavola({ method: 'PUT', kalit, muddatSoniya: 900, contentType })
      return NextResponse.json({ success: true, r2Kalit: kalit, yuklashUrl })
    }

    // 3. R2 yoki tashqi HTTPS URL saqlash
    if (amal === 'yarat') {
      const kursId = String(body.kursId || '').trim()
      const nomi = String(body.nomi || '').trim()
      if (!kursId || !nomi) {
        return NextResponse.json({ error: 'Kurs va bob nomi kerak' }, { status: 400 })
      }
      const manbaTuri = body.manbaTuri === 'r2' ? 'r2' : 'url'
      const r2Kalit = manbaTuri === 'r2' ? tozaR2Kalit(body.r2Kalit) : null
      const audioUrl = manbaTuri === 'url' && /^https?:\/\//i.test(String(body.audioUrl || '')) ? String(body.audioUrl).trim() : null

      if (manbaTuri === 'r2' && !r2Kalit) {
        return NextResponse.json({ error: 'Yaroqli R2 kaliti kerak' }, { status: 400 })
      }
      if (manbaTuri === 'url' && !audioUrl) {
        return NextResponse.json({ error: 'To‘g‘ri HTTPS audio havola kiriting' }, { status: 400 })
      }

      const darsRaqam = Math.max(0, Math.min(999, parseInt(body.darsRaqam || '1', 10) || 1))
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
          holat: body.holat === 'qoralama' ? 'qoralama' : 'faol',
          tartib: darsRaqam,
        },
      })
      return NextResponse.json({ success: true, audio })
    }

    if (amal === 'holat' && body.id) {
      const holat = ['faol', 'qoralama', 'yopiq'].includes(body.holat) ? body.holat : 'faol'
      await prisma.kursAudio.update({ where: { id: String(body.id) }, data: { holat } })
      return NextResponse.json({ success: true })
    }

    if (amal === 'ochir' && body.id) {
      const eski = await prisma.kursAudio.findUnique({ where: { id: String(body.id) } })
      if (!eski) return NextResponse.json({ error: 'Audio topilmadi' }, { status: 404 })
      if (eski.manbaTuri === 'r2' && eski.r2Kalit) {
        await r2ObyektniOchir(eski.r2Kalit).catch(() => {})
      }
      await prisma.kursAudio.delete({ where: { id: eski.id } })
      return NextResponse.json({ success: true })
    }

    return NextResponse.json({ error: 'Noma’lum amal' }, { status: 400 })
  } catch (e) {
    console.error('[admin ilova audio POST]', e)
    return NextResponse.json({ error: 'Server xatosi' }, { status: 500 })
  }
}
