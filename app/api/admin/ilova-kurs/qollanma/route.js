// app/api/admin/ilova-kurs/qollanma/route.js
// Admin paneldan dars PDF qo'llanmalarini (yuklab olishsiz ilova viewer uchun) yuklash va boshqarish.
import { NextResponse } from 'next/server'
import { del, put } from '@vercel/blob'
import { PDFDocument } from 'pdf-lib'
import { prisma } from '@/lib/prisma'
import { checkAdminAuth } from '@/lib/admin-auth'
import { r2ImzolanganHavola, r2KonfigOl, r2ObyektniOchir } from '@/lib/ilova-video'
import { adminCsrfTekshir } from '@/lib/xavfsiz'
import { ilovaKatalogKeshTozala } from '@/lib/ilova-holat-kesh'

export const dynamic = 'force-dynamic'

const MAX_PDF_BYTES = 20 * 1024 * 1024

function pdfSehrliBaytmi(buf) {
  return buf && buf.length >= 5 && buf[0] === 0x25 && buf[1] === 0x50 && buf[2] === 0x44 && buf[3] === 0x46 && buf[4] === 0x2d
}

async function pdfXavfsizYuklash({ kalit, baytlar }) {
  const r2 = r2KonfigOl()
  if (r2.tayyor) {
    const putUrl = r2ImzolanganHavola({
      method: 'PUT',
      kalit,
      muddatSoniya: 300,
      konfig: r2,
      contentType: 'application/pdf',
      contentLength: baytlar.length,
    })
    const res = await fetch(putUrl, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Length': String(baytlar.length),
      },
      body: baytlar,
      signal: AbortSignal.timeout(25000),
    })
    if (res.ok) {
      return { r2Kalit: kalit, faylUrl: `r2://${kalit}` }
    }
  }
  const blob = await put(kalit, baytlar, {
    access: 'public',
    addRandomSuffix: true,
    contentType: 'application/pdf',
  })
  return { r2Kalit: null, faylUrl: blob.url }
}

export async function GET(request) {
  try {
    const { isAdmin, huquq } = await checkAdminAuth('kontent')
    if (!isAdmin || !huquq) {
      return NextResponse.json({ error: "Ruxsat yo'q" }, { status: 403 })
    }
    const url = new URL(request.url)
    const kursId = (url.searchParams.get('kursId') || '').trim()

    const qollanmalar = await prisma.kursQollanma.findMany({
      where: kursId ? { kursId } : undefined,
      orderBy: [{ darsRaqam: 'asc' }, { tartib: 'asc' }, { createdAt: 'desc' }],
      include: {
        kurs: { select: { id: true, nomi: true } },
        _count: { select: { oqishlar: true } },
      },
    })
    return NextResponse.json({ success: true, qollanmalar })
  } catch (e) {
    console.error('[admin qollanma GET]', e)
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

    const contentType = request.headers.get('content-type') || ''

    if (contentType.includes('multipart/form-data')) {
      const fd = await request.formData()
      const file = fd.get('file')
      const kursId = String(fd.get('kursId') || '').trim()
      const darsRaqam = Math.max(0, Math.min(999, parseInt(fd.get('darsRaqam') || '0', 10) || 0))
      const nomi = String(fd.get('nomi') || '').trim()
      const tavsif = String(fd.get('tavsif') || '').trim() || null
      const minOqishSoniya = Math.max(15, Math.min(3600, parseInt(fd.get('minOqishSoniya') || '120', 10) || 120))
      const majburiy = String(fd.get('majburiy') ?? 'true') !== 'false'

      if (!kursId || !nomi || !file || typeof file === 'string') {
        return NextResponse.json({ error: 'Kurs, nomi va PDF fayl majburiy.' }, { status: 400 })
      }
      const kurs = await prisma.kurs.findUnique({ where: { id: kursId }, select: { id: true, slug: true } })
      if (!kurs) {
        return NextResponse.json({ error: 'Tanlangan kurs topilmadi.' }, { status: 404 })
      }
      if (file.size <= 0 || file.size > MAX_PDF_BYTES) {
        return NextResponse.json({ error: 'PDF hajmi 20 MB dan oshmasligi kerak.' }, { status: 400 })
      }

      const baytlar = Buffer.from(await file.arrayBuffer())
      if (!pdfSehrliBaytmi(baytlar)) {
        return NextResponse.json({ error: 'Fayl haqiqiy PDF formatida emas.' }, { status: 400 })
      }

      let betlarSoni = 1
      try {
        const doc = await PDFDocument.load(baytlar, { ignoreEncryption: true })
        betlarSoni = Math.max(1, doc.getPageCount())
      } catch {}

      const tozaSlug = (kurs.slug || 'kurs').replace(/[^a-z0-9_-]/gi, '').slice(0, 40) || 'kurs'
      const { r2Kalit, faylUrl } = await pdfXavfsizYuklash({
        kalit: `ilova-kurs/qollanmalar/${tozaSlug}_d${darsRaqam}_${Date.now()}.pdf`,
        baytlar,
      })

      const yaratilgan = await prisma.kursQollanma.create({
        data: {
          kursId,
          darsRaqam,
          nomi,
          tavsif,
          faylUrl,
          r2Kalit,
          betlarSoni,
          minOqishSoniya,
          majburiy,
          holat: 'faol',
          tartib: darsRaqam,
        },
      })
      ilovaKatalogKeshTozala()
      return NextResponse.json({ success: true, qollanma: yaratilgan })
    }

    const body = await request.json().catch(() => ({}))
    const { amal } = body

    if (amal === 'ochir' && body.id) {
      const id = String(body.id)
      const eski = await prisma.kursQollanma.findUnique({
        where: { id },
        select: { id: true, faylUrl: true, r2Kalit: true },
      })
      if (!eski) return NextResponse.json({ error: 'Qo‘llanma topilmadi' }, { status: 404 })
      await prisma.kursQollanma.delete({ where: { id } })
      ilovaKatalogKeshTozala()
      if (eski.r2Kalit) {
        await r2ObyektniOchir(eski.r2Kalit).catch(() => {})
      } else if (eski.faylUrl && !eski.faylUrl.startsWith('r2://')) {
        await del(eski.faylUrl).catch(() => {})
      }
      await prisma.auditLog
        .create({
          data: { adminId: user.id, action: 'QOLLANMA_OCHIRILDI', targetType: 'KursQollanma', targetId: id },
        })
        .catch(() => {})
      return NextResponse.json({ success: true })
    }

    if (amal === 'holat' && body.id) {
      const yangi = ['qoralama', 'faol', 'yopiq'].includes(body.holat) ? body.holat : 'faol'
      const q = await prisma.kursQollanma.update({
        where: { id: String(body.id) },
        data: { holat: yangi },
      })
      ilovaKatalogKeshTozala()
      return NextResponse.json({ success: true, qollanma: q })
    }

    return NextResponse.json({ error: 'Noma’lum amal' }, { status: 400 })
  } catch (e) {
    if (e?.code === 'P2025') {
      return NextResponse.json({ error: 'Qo‘llanma topilmadi' }, { status: 404 })
    }
    console.error('[admin qollanma POST]', e)
    return NextResponse.json({ error: 'Qo‘llanmani saqlashda xatolik' }, { status: 500 })
  }
}
