// app/api/admin/ilova-kurs/qollanma/route.js
// Admin paneldan dars PDF qo'llanmalarini (yuklab olishsiz ilova viewer uchun) yuklash va boshqarish.
import { NextResponse } from 'next/server'
import { put } from '@vercel/blob'
import { PDFDocument } from 'pdf-lib'
import { prisma } from '@/lib/prisma'
import { checkAdminAuth } from '@/lib/admin-auth'

export const dynamic = 'force-dynamic'

const MAX_PDF_BYTES = 20 * 1024 * 1024

function pdfSehrliBaytmi(buf) {
  return buf && buf.length >= 5 && buf[0] === 0x25 && buf[1] === 0x50 && buf[2] === 0x44 && buf[3] === 0x46 && buf[4] === 0x2d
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
    const { isAdmin, huquq } = await checkAdminAuth('kontent')
    if (!isAdmin || !huquq) {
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

      const blob = await put(`ilova-kurs/qollanmalar/${kursId}_d${darsRaqam}_${Date.now()}.pdf`, baytlar, {
        access: 'public',
        addRandomSuffix: true,
        contentType: 'application/pdf',
      })

      const yaratilgan = await prisma.kursQollanma.create({
        data: {
          kursId,
          darsRaqam,
          nomi,
          tavsif,
          faylUrl: blob.url,
          betlarSoni,
          minOqishSoniya,
          majburiy,
          holat: 'faol',
          tartib: darsRaqam,
        },
      })
      return NextResponse.json({ success: true, qollanma: yaratilgan })
    }

    const body = await request.json().catch(() => ({}))
    const { amal } = body

    if (amal === 'ochir' && body.id) {
      await prisma.kursQollanma.delete({ where: { id: String(body.id) } })
      return NextResponse.json({ success: true })
    }

    if (amal === 'holat' && body.id) {
      const yangi = ['qoralama', 'faol', 'yopiq'].includes(body.holat) ? body.holat : 'faol'
      const q = await prisma.kursQollanma.update({
        where: { id: String(body.id) },
        data: { holat: yangi },
      })
      return NextResponse.json({ success: true, qollanma: q })
    }

    return NextResponse.json({ error: 'Noma’lum amal' }, { status: 400 })
  } catch (e) {
    console.error('[admin qollanma POST]', e)
    return NextResponse.json({ error: 'Qo‘llanmani saqlashda xatolik' }, { status: 500 })
  }
}
