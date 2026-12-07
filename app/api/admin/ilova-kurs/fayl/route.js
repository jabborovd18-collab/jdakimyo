// app/api/admin/ilova-kurs/fayl/route.js
// Admin paneldan test rasmi yoki axborot markazi rasm/PDF faylini Vercel Blob ga yuklash.
import { NextResponse } from 'next/server'
import { put } from '@vercel/blob'
import { checkAdminAuth } from '@/lib/admin-auth'
import { adminCsrfTekshir, rasmSehrliBaytTuri } from '@/lib/xavfsiz'

const MAX_RASM_BYTES = 5 * 1024 * 1024
const MAX_PDF_BYTES = 15 * 1024 * 1024

const RASM_TURLAR = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
}

function pdfSehrliBaytmi(buf) {
  return (
    buf &&
    buf.length >= 5 &&
    buf[0] === 0x25 &&
    buf[1] === 0x50 &&
    buf[2] === 0x44 &&
    buf[3] === 0x46 &&
    buf[4] === 0x2d
  )
}

export async function POST(request) {
  try {
    if (!adminCsrfTekshir(request)) {
      return NextResponse.json({ error: 'Noto‘g‘ri Origin sarlavhasi' }, { status: 403 })
    }
    const { isAdmin, huquq } = await checkAdminAuth('kontent')
    if (!isAdmin || !huquq) {
      return NextResponse.json({ error: "Ruxsat yo'q" }, { status: 403 })
    }

    const formData = await request.formData()
    const file = formData.get('file')
    if (!file || typeof file === 'string') {
      return NextResponse.json({ error: 'Fayl tanlanmagan' }, { status: 400 })
    }

    const isPdf = file.type === 'application/pdf'
    const ext = isPdf ? 'pdf' : RASM_TURLAR[file.type]

    if (!ext) {
      return NextResponse.json(
        { error: 'Faqat JPG, PNG, WEBP, GIF rasm yoki PDF fayl yuklash mumkin.' },
        { status: 400 },
      )
    }

    const limit = isPdf ? MAX_PDF_BYTES : MAX_RASM_BYTES
    if (file.size <= 0 || file.size > limit) {
      return NextResponse.json(
        { error: `Fayl hajmi ${Math.round(limit / 1024 / 1024)} MB dan oshmasligi kerak.` },
        { status: 400 },
      )
    }

    // Soxta MIME turidan himoya: haqiqiy bayt sarlavhasini tekshiramiz
    const baytlar = Buffer.from(await file.arrayBuffer())
    let haqiqiyContentType = 'application/pdf'
    let haqiqiyExt = 'pdf'

    if (isPdf) {
      if (!pdfSehrliBaytmi(baytlar)) {
        return NextResponse.json({ error: 'Fayl haqiqiy PDF formatida emas.' }, { status: 400 })
      }
    } else {
      const rasmMime = rasmSehrliBaytTuri(baytlar)
      const rasmExt = rasmMime ? RASM_TURLAR[rasmMime] : null
      if (!rasmExt) {
        return NextResponse.json({ error: 'Fayl haqiqiy rasm formatida emas.' }, { status: 400 })
      }
      haqiqiyContentType = rasmMime
      haqiqiyExt = rasmExt
    }

    const blob = await put(`ilova-kurs/${Date.now()}.${haqiqiyExt}`, baytlar, {
      access: 'public',
      addRandomSuffix: true,
      contentType: haqiqiyContentType,
    })

    return NextResponse.json({
      success: true,
      url: blob.url,
      nomi: file.name || `fayl.${ext}`,
      turi: isPdf ? 'pdf' : 'rasm',
      olchamKb: Math.max(1, Math.round(file.size / 1024)),
    })
  } catch (e) {
    console.error('[admin ilova-kurs fayl]', e)
    return NextResponse.json({ error: 'Fayl yuklashda xatolik yuz berdi' }, { status: 500 })
  }
}
