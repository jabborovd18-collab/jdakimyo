// app/api/admin/ilova-kurs/masala/route.js
// Admin panel uchun v1 Masala to'plamlari (1 ta umumiy PDF + 1..30 kalitlar, 1..10 usul raqami,
// tayyor daftar yechimlari) hamda Claude Haiku / Gemini / DeepSeek model sinov (elaklash) API.
import { NextResponse } from 'next/server'
import { put } from '@vercel/blob'
import { PDFDocument } from 'pdf-lib'
import { prisma } from '@/lib/prisma'
import { checkAdminAuth } from '@/lib/admin-auth'
import { rasmSehrliBaytTuri } from '@/lib/xavfsiz'
import {
  daftarRasmlariniTekshir,
  kalitdanSonVaBirlik,
  usulVaqtKodlariniNormallashtir,
} from '@/lib/ilova-masala-v1'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

const MAX_PDF_BYTES = 25 * 1024 * 1024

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
    const toplamId = (url.searchParams.get('toplamId') || '').trim()
    const kursId = (url.searchParams.get('kursId') || '').trim()

    if (toplamId) {
      const toplam = await prisma.kursMasalaToplam.findUnique({
        where: { id: toplamId },
        include: {
          masalalar: { orderBy: { raqam: 'asc' } },
          kurs: { select: { id: true, nomi: true } },
        },
      })
      if (!toplam) {
        return NextResponse.json({ error: 'To‘plam topilmadi' }, { status: 404 })
      }
      const usulVideolar = await prisma.kursVideo.findMany({
        where: { kursId: toplam.kursId, holat: 'faol', bolim: 'usul' },
        select: { id: true, turRaqami: true, darsRaqam: true, nomi: true },
        orderBy: [{ turRaqami: 'asc' }],
      })
      return NextResponse.json({ success: true, toplam, usulVideolar })
    }

    const toplamlar = await prisma.kursMasalaToplam.findMany({
      where: kursId ? { kursId } : undefined,
      orderBy: [{ darsRaqam: 'asc' }, { tartib: 'asc' }, { createdAt: 'desc' }],
      include: {
        kurs: { select: { id: true, nomi: true } },
        _count: { select: { masalalar: true, topshiriqlar: true } },
      },
    })

    return NextResponse.json({
      success: true,
      toplamlar,
      provayderlar: {
        claudeHaiku: Boolean(process.env.ANTHROPIC_API_KEY),
        gemini: Boolean(process.env.GEMINI_API_KEY || process.env.GEMINI_API_KEY_2),
        deepSeek: Boolean(process.env.DEEPSEEK_API_KEY),
      },
    })
  } catch (e) {
    console.error('[admin masala GET]', e)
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

    if (ct.includes('multipart/form-data')) {
      const fd = await request.formData()
      const amal = String(fd.get('amal') || 'toplam_yarat')

      // Model elaklash sinovi (Claude Haiku vs Gemini + DeepSeek)
      if (amal === 'elak_sinov') {
        const toplamId = String(fd.get('toplamId') || '').trim()
        const provayder = String(fd.get('provayder') || 'gemini')
        const fayllar = fd.getAll('files').filter((f) => f && typeof f !== 'string')
        if (!toplamId || fayllar.length === 0) {
          return NextResponse.json({ error: 'To‘plam va kamida bitta daftar rasmini tanlang.' }, { status: 400 })
        }
        const toplam = await prisma.kursMasalaToplam.findUnique({
          where: { id: toplamId },
          include: { masalalar: { orderBy: { raqam: 'asc' } } },
        })
        if (!toplam || toplam.masalalar.length === 0) {
          return NextResponse.json({ error: 'Bu to‘plamga hali masala kalitlari kiritilmagan.' }, { status: 400 })
        }

        const rasmlar = []
        for (const f of fayllar.slice(0, 6)) {
          const buf = Buffer.from(await f.arrayBuffer())
          const mime = rasmSehrliBaytTuri(buf)
          if (mime) rasmlar.push({ buffer: buf, mimeType: mime })
        }
        if (rasmlar.length === 0) {
          return NextResponse.json({ error: 'Haqiqiy rasm yuklang (JPG/PNG/WEBP).' }, { status: 400 })
        }

        const t0 = Date.now()
        const nat = await daftarRasmlariniTekshir({
          rasmlar,
          savollar: toplam.masalalar,
          toplam,
          afzalProvayder: provayder,
          qatIyProvayder: true,
        })
        return NextResponse.json({
          success: nat.ok,
          xato: nat.xato || null,
          ogohlantirishlar: nat.ogohlantirishlar || [],
          vaqtMs: Date.now() - t0,
          jami: nat.jami || null,
          natijalar: nat.natijalar || [],
          providerMeta: nat.providerMeta || null,
        })
      }

      // Mavjud to'plamning umumiy PDF faylini yuklash / almashtirish
      if (amal === 'pdf_yangila') {
        const toplamId = String(fd.get('toplamId') || '').trim()
        const file = fd.get('file')
        if (!toplamId || !file || typeof file === 'string' || file.size <= 0) {
          return NextResponse.json({ error: 'To‘plam ID va PDF fayl kerak.' }, { status: 400 })
        }
        if (file.size > MAX_PDF_BYTES) {
          return NextResponse.json({ error: 'PDF hajmi 25 MB dan oshmasligi kerak.' }, { status: 400 })
        }
        const buf = Buffer.from(await file.arrayBuffer())
        if (!pdfSehrliBaytmi(buf)) {
          return NextResponse.json({ error: 'Fayl haqiqiy PDF formatida emas.' }, { status: 400 })
        }
        let pdfBetlar = 1
        try {
          const doc = await PDFDocument.load(buf, { ignoreEncryption: true })
          pdfBetlar = Math.max(1, doc.getPageCount())
        } catch {}
        const blob = await put(`ilova-kurs/masalalar/${toplamId}_${Date.now()}.pdf`, buf, {
          access: 'public',
          addRandomSuffix: true,
          contentType: 'application/pdf',
        })
        const updated = await prisma.kursMasalaToplam.update({
          where: { id: toplamId },
          data: { pdfUrl: blob.url, pdfBetlar },
        })
        return NextResponse.json({ success: true, toplam: updated })
      }

      // Yangi masalalar to'plami (PDF bilan yoki PDF siz) yaratish
      const kursId = String(fd.get('kursId') || '').trim()
      const nomi = String(fd.get('nomi') || '').trim()
      const darsRaqam = Math.max(0, Math.min(999, parseInt(fd.get('darsRaqam') || '0', 10) || 0))
      const masalaSoni = Math.max(1, Math.min(100, parseInt(fd.get('masalaSoni') || '30', 10) || 30))
      const yashilMin = Math.max(1, Math.min(masalaSoni, parseInt(fd.get('yashilMin') || '26', 10) || 26))
      const binafshaMax = Math.max(0, Math.min(masalaSoni, parseInt(fd.get('binafshaMax') || '4', 10) || 4))
      const majburiy = String(fd.get('majburiy') ?? 'true') !== 'false'
      const alohidaDars = String(fd.get('alohidaDars') || 'false') === 'true'
      const file = fd.get('file')

      if (!kursId || !nomi) {
        return NextResponse.json({ error: 'Kurs va to‘plam nomini kiriting.' }, { status: 400 })
      }

      let pdfUrl = null
      let pdfBetlar = 1
      if (file && typeof file !== 'string' && file.size > 0) {
        if (file.size > MAX_PDF_BYTES) {
          return NextResponse.json({ error: 'PDF hajmi 25 MB dan oshmasligi kerak.' }, { status: 400 })
        }
        const buf = Buffer.from(await file.arrayBuffer())
        if (!pdfSehrliBaytmi(buf)) {
          return NextResponse.json({ error: 'Fayl haqiqiy PDF formatida emas.' }, { status: 400 })
        }
        try {
          const doc = await PDFDocument.load(buf, { ignoreEncryption: true })
          pdfBetlar = Math.max(1, doc.getPageCount())
        } catch {}
        const blob = await put(`ilova-kurs/masalalar/${kursId}_d${darsRaqam}_${Date.now()}.pdf`, buf, {
          access: 'public',
          addRandomSuffix: true,
          contentType: 'application/pdf',
        })
        pdfUrl = blob.url
      }

      const toplam = await prisma.kursMasalaToplam.create({
        data: {
          kursId,
          darsRaqam,
          alohidaDars,
          nomi,
          pdfUrl,
          pdfBetlar,
          masalaSoni,
          yashilMin,
          binafshaMax,
          majburiy,
          holat: 'faol',
          tartib: darsRaqam,
        },
      })
      return NextResponse.json({ success: true, toplam })
    }

    const body = await request.json().catch(() => ({}))
    const { amal } = body

    if (amal === 'savollar_saqla') {
      const toplamId = String(body.toplamId || '').trim()
      const royxat = Array.isArray(body.masalalar) ? body.masalalar : []
      if (!toplamId || royxat.length === 0) {
        return NextResponse.json({ error: 'To‘plam va masalalar ro‘yxatini yuboring.' }, { status: 400 })
      }
      const toplamBor = await prisma.kursMasalaToplam.findUnique({
        where: { id: toplamId },
        select: { id: true },
      })
      if (!toplamBor) {
        return NextResponse.json({ error: 'Masalalar to‘plami topilmadi.' }, { status: 404 })
      }

      const amallar = []
      for (const m of royxat) {
        const raqam = Math.floor(Number(m.raqam) || 0)
        const togriKalit = String(m.togriKalit ?? '').trim()
        if (raqam <= 0 || !togriKalit) continue
        const ajr = kalitdanSonVaBirlik(togriKalit)
        const usulRaqami = Math.max(1, Math.min(20, parseInt(m.usulRaqami ?? '1', 10) || 1))
        const xomAsosiy =
          m.asosiySon !== '' && m.asosiySon != null && Number.isFinite(Number(m.asosiySon))
            ? Number(m.asosiySon)
            : ajr.son
        const xomMuqobil = Array.isArray(m.muqobilKalitlar)
          ? m.muqobilKalitlar
          : typeof m.muqobilKalitlar === 'string'
            ? m.muqobilKalitlar.split(/[;\n]+/)
            : []
        const muqobilKalitlar = [
          ...new Set(xomMuqobil.map((x) => String(x || '').trim()).filter(Boolean)),
        ].slice(0, 12)
        amallar.push(
          prisma.kursMasalaSavol.upsert({
            where: { toplamId_raqam: { toplamId, raqam } },
            create: {
              toplamId,
              raqam,
              shartMatn: m.shartMatn ? String(m.shartMatn).trim().slice(0, 3000) : null,
              togriKalit,
              muqobilKalitlar,
              asosiySon: xomAsosiy,
              birlik: m.birlik ? String(m.birlik).trim() : ajr.birlik || null,
              ruxsatXatoFoiz: Number(m.ruxsatXatoFoiz) || 2,
              usulRaqami,
              namunaMasalasi: m.namunaMasalasi ? String(m.namunaMasalasi).trim().slice(0, 2000) : null,
              daftarYechimRasmUrl: m.daftarYechimRasmUrl ? String(m.daftarYechimRasmUrl).trim() : null,
              daftarYechimMatn: m.daftarYechimMatn ? String(m.daftarYechimMatn).trim().slice(0, 4000) : null,
            },
            update: {
              shartMatn: m.shartMatn ? String(m.shartMatn).trim().slice(0, 3000) : null,
              togriKalit,
              muqobilKalitlar,
              asosiySon: xomAsosiy,
              birlik: m.birlik ? String(m.birlik).trim() : ajr.birlik || null,
              ruxsatXatoFoiz: Number(m.ruxsatXatoFoiz) || 2,
              usulRaqami,
              namunaMasalasi: m.namunaMasalasi ? String(m.namunaMasalasi).trim().slice(0, 2000) : null,
              ...(m.daftarYechimRasmUrl !== undefined ? { daftarYechimRasmUrl: m.daftarYechimRasmUrl || null } : {}),
              ...(m.daftarYechimMatn !== undefined ? { daftarYechimMatn: m.daftarYechimMatn || null } : {}),
            },
          }),
        )
      }
      if (amallar.length > 0) {
        await prisma.$transaction(amallar)
      }
      if (body.usulVaqtKodlari !== undefined) {
        const normUsullar = usulVaqtKodlariniNormallashtir(body.usulVaqtKodlari)
        await prisma.kursMasalaToplam.update({
          where: { id: toplamId },
          data: { usulVaqtKodlari: normUsullar },
        })
      }
      return NextResponse.json({ success: true, saqlandi: amallar.length })
    }

    if (amal === 'usullar_saqla') {
      const toplamId = String(body.toplamId || '').trim()
      if (!toplamId) {
        return NextResponse.json({ error: 'To‘plam ID ko‘rsatilmagan.' }, { status: 400 })
      }
      const hasUsullar = body.usullar !== undefined || body.usulVaqtKodlari !== undefined
      const normUsullar = hasUsullar ? usulVaqtKodlariniNormallashtir(body.usullar ?? body.usulVaqtKodlari) : null
      const hasYoriq = body.uslubYoriqnomasi !== undefined
      const yoriqMatn = hasYoriq ? String(body.uslubYoriqnomasi || '').trim().slice(0, 4000) || null : undefined

      if (hasUsullar && normUsullar.length === 0 && !hasYoriq) {
        return NextResponse.json(
          { error: 'Kamida bitta usul vaqt kodi ({ usulRaqami, nom, startSec, endSec }) yoki ustoz metodikasini kiriting.' },
          { status: 400 },
        )
      }
      const updated = await prisma.kursMasalaToplam.update({
        where: { id: toplamId },
        data: {
          ...(normUsullar && normUsullar.length > 0 ? { usulVaqtKodlari: normUsullar } : {}),
          ...(hasYoriq ? { uslubYoriqnomasi: yoriqMatn } : {}),
        },
        select: { id: true, usulVaqtKodlari: true, uslubYoriqnomasi: true },
      })
      return NextResponse.json({
        success: true,
        saqlandi: normUsullar ? normUsullar.length : 0,
        usulVaqtKodlari: updated.usulVaqtKodlari,
        uslubYoriqnomasi: updated.uslubYoriqnomasi,
      })
    }

    if (amal === 'toplam_sozla' && body.id) {
      const updated = await prisma.kursMasalaToplam.update({
        where: { id: String(body.id) },
        data: {
          ...(body.alohidaDars !== undefined ? { alohidaDars: Boolean(body.alohidaDars) } : {}),
          ...(body.majburiy !== undefined ? { majburiy: Boolean(body.majburiy) } : {}),
          ...(body.holat ? { holat: String(body.holat) } : {}),
          ...(body.uslubYoriqnomasi !== undefined
            ? { uslubYoriqnomasi: String(body.uslubYoriqnomasi || '').trim().slice(0, 4000) || null }
            : {}),
        },
      })
      return NextResponse.json({ success: true, toplam: updated })
    }

    if (amal === 'ochir' && body.id) {
      await prisma.kursMasalaToplam.delete({ where: { id: String(body.id) } })
      return NextResponse.json({ success: true })
    }

    return NextResponse.json({ error: 'Noma’lum amal' }, { status: 400 })
  } catch (e) {
    console.error('[admin masala POST]', e)
    return NextResponse.json({ error: 'Server xatosi' }, { status: 500 })
  }
}
