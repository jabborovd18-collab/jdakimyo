// app/api/admin/ilova-kurs/masala/route.js
// Admin panel uchun v1 Masala to'plamlari (1 ta umumiy PDF + 1..30 kalitlar, 1..10 usul raqami,
// tayyor daftar yechimlari) hamda Claude Haiku / Gemini / DeepSeek model sinov (elaklash) API.
import { NextResponse } from 'next/server'
import { del, put } from '@vercel/blob'
import { PDFDocument } from 'pdf-lib'
import { prisma } from '@/lib/prisma'
import { checkAdminAuth } from '@/lib/admin-auth'
import { r2ImzolanganHavola, r2KonfigOl, r2ObyektniOchir } from '@/lib/ilova-video'
import { adminCsrfTekshir, rasmSehrliBaytTuri, xavfsizPublicHavola } from '@/lib/xavfsiz'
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

async function masalaPdfSaqla({ kalit, buf }) {
  const r2 = r2KonfigOl()
  if (r2.tayyor) {
    const putUrl = r2ImzolanganHavola({
      method: 'PUT',
      kalit,
      muddatSoniya: 300,
      konfig: r2,
      contentType: 'application/pdf',
      contentLength: buf.length,
    })
    const res = await fetch(putUrl, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Length': String(buf.length),
      },
      body: buf,
      signal: AbortSignal.timeout(25000),
    })
    if (res.ok) return `r2://${kalit}`
  }
  const blob = await put(kalit, buf, {
    access: 'public',
    addRandomSuffix: true,
    contentType: 'application/pdf',
  })
  return blob.url
}

async function masalaPdfOchir(pdfUrl) {
  if (!pdfUrl) return
  if (pdfUrl.startsWith('r2://')) {
    await r2ObyektniOchir(pdfUrl.slice(5)).catch(() => {})
  } else {
    await del(pdfUrl).catch(() => {})
  }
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
    if (!adminCsrfTekshir(request)) {
      return NextResponse.json({ error: 'Noto‘g‘ri Origin sarlavhasi' }, { status: 403 })
    }
    const { isAdmin, huquq, user } = await checkAdminAuth('kontent')
    if (!isAdmin || !huquq || !user) {
      return NextResponse.json({ error: "Ruxsat yo'q" }, { status: 403 })
    }

    const ct = request.headers.get('content-type') || ''

    if (ct.includes('multipart/form-data')) {
      const fd = await request.formData()
      const amal = String(fd.get('amal') || 'toplam_yarat')

      // Model elaklash sinovi (Claude Haiku vs Gemini + DeepSeek) — faqat aiSinash huquqi bilan
      if (amal === 'elak_sinov') {
        if (!huquq.aiSinash) {
          return NextResponse.json({ error: 'AI elaklash sinovi uchun huquq yo‘q.' }, { status: 403 })
        }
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
          if (f.size <= 0 || f.size > 6 * 1024 * 1024) {
            return NextResponse.json({ error: 'Har bir rasm 6 MB dan oshmasligi kerak.' }, { status: 400 })
          }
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
        const eskiToplam = await prisma.kursMasalaToplam.findUnique({
          where: { id: toplamId },
          select: { id: true, pdfUrl: true },
        })
        if (!eskiToplam) {
          return NextResponse.json({ error: 'Masalalar to‘plami topilmadi.' }, { status: 404 })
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
        const safeId = toplamId.replace(/[^a-z0-9_-]/gi, '').slice(0, 36) || 'toplam'
        const yangiPdfUrl = await masalaPdfSaqla({
          kalit: `ilova-kurs/masalalar/${safeId}_${Date.now()}.pdf`,
          buf,
        })
        const updated = await prisma.kursMasalaToplam.update({
          where: { id: toplamId },
          data: { pdfUrl: yangiPdfUrl, pdfBetlar },
        })
        if (eskiToplam.pdfUrl && eskiToplam.pdfUrl !== yangiPdfUrl) {
          await masalaPdfOchir(eskiToplam.pdfUrl)
        }
        return NextResponse.json({ success: true, toplam: updated })
      }

      // Yangi masalalar to'plami (PDF bilan yoki PDF siz) yaratish
      const kursId = String(fd.get('kursId') || '').trim()
      const nomi = String(fd.get('nomi') || '').trim()
      const darsRaqam = Math.max(0, Math.min(999, parseInt(fd.get('darsRaqam') || '0', 10) || 0))
      const masalaSoni = Math.max(1, Math.min(100, parseInt(fd.get('masalaSoni') || '30', 10) || 30))
      const yashilMin = Math.max(1, Math.min(masalaSoni, parseInt(fd.get('yashilMin') || '26', 10) || 26))
      const binafshaRaw = parseInt(fd.get('binafshaMax') ?? '4', 10)
      const binafshaMax = Math.max(0, Math.min(masalaSoni, Number.isFinite(binafshaRaw) ? binafshaRaw : 4))
      const majburiy = String(fd.get('majburiy') ?? 'true') !== 'false'
      const alohidaDars = String(fd.get('alohidaDars') || 'false') === 'true'
      const file = fd.get('file')

      if (!kursId || !nomi) {
        return NextResponse.json({ error: 'Kurs va to‘plam nomini kiriting.' }, { status: 400 })
      }
      const kurs = await prisma.kurs.findUnique({ where: { id: kursId }, select: { id: true, slug: true } })
      if (!kurs) {
        return NextResponse.json({ error: 'Tanlangan kurs topilmadi.' }, { status: 404 })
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
        const tozaSlug = (kurs.slug || 'kurs').replace(/[^a-z0-9_-]/gi, '').slice(0, 40) || 'kurs'
        pdfUrl = await masalaPdfSaqla({
          kalit: `ilova-kurs/masalalar/${tozaSlug}_d${darsRaqam}_${Date.now()}.pdf`,
          buf,
        })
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
      if (!toplamId) {
        return NextResponse.json({ error: 'To‘plam ID ko‘rsatilmagan.' }, { status: 400 })
      }
      if (royxat.length === 0 && body.toliqRoyxat === false) {
        return NextResponse.json({ error: 'Masalalar ro‘yxatini yuboring.' }, { status: 400 })
      }
      const toplamBor = await prisma.kursMasalaToplam.findUnique({
        where: { id: toplamId },
        select: { id: true },
      })
      if (!toplamBor) {
        return NextResponse.json({ error: 'Masalalar to‘plami topilmadi.' }, { status: 404 })
      }

      const saqlanganRaqamlar = []
      const amallar = []
      for (const m of royxat) {
        const raqam = Math.floor(Number(m.raqam) || 0)
        const togriKalit = String(m.togriKalit ?? '').trim()
        if (raqam <= 0 || !togriKalit) continue
        saqlanganRaqamlar.push(raqam)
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
              ruxsatXatoFoiz:
                m.ruxsatXatoFoiz !== undefined &&
                m.ruxsatXatoFoiz !== null &&
                m.ruxsatXatoFoiz !== '' &&
                Number.isFinite(Number(m.ruxsatXatoFoiz))
                  ? Math.max(0, Math.min(20, Number(m.ruxsatXatoFoiz)))
                  : 2,
              usulRaqami,
              namunaMasalasi: m.namunaMasalasi ? String(m.namunaMasalasi).trim().slice(0, 2000) : null,
              daftarYechimRasmUrl: xavfsizPublicHavola(m.daftarYechimRasmUrl),
              daftarYechimMatn: m.daftarYechimMatn ? String(m.daftarYechimMatn).trim().slice(0, 4000) : null,
            },
            update: {
              shartMatn: m.shartMatn ? String(m.shartMatn).trim().slice(0, 3000) : null,
              togriKalit,
              muqobilKalitlar,
              asosiySon: xomAsosiy,
              birlik: m.birlik ? String(m.birlik).trim() : ajr.birlik || null,
              ruxsatXatoFoiz:
                m.ruxsatXatoFoiz !== undefined &&
                m.ruxsatXatoFoiz !== null &&
                m.ruxsatXatoFoiz !== '' &&
                Number.isFinite(Number(m.ruxsatXatoFoiz))
                  ? Math.max(0, Math.min(20, Number(m.ruxsatXatoFoiz)))
                  : 2,
              usulRaqami,
              namunaMasalasi: m.namunaMasalasi ? String(m.namunaMasalasi).trim().slice(0, 2000) : null,
              ...(m.daftarYechimRasmUrl !== undefined ? { daftarYechimRasmUrl: xavfsizPublicHavola(m.daftarYechimRasmUrl) } : {}),
              ...(m.daftarYechimMatn !== undefined ? { daftarYechimMatn: m.daftarYechimMatn || null } : {}),
            },
          }),
        )
      }
      if (body.toliqRoyxat !== false) {
        amallar.push(
          prisma.kursMasalaSavol.deleteMany({
            where: {
              toplamId,
              ...(saqlanganRaqamlar.length > 0 ? { raqam: { notIn: saqlanganRaqamlar } } : {}),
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
      return NextResponse.json({ success: true, saqlandi: saqlanganRaqamlar.length })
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

      if (!hasUsullar && !hasYoriq) {
        return NextResponse.json({ error: 'Saqlash uchun ma’lumot yuboring.' }, { status: 400 })
      }
      const updated = await prisma.kursMasalaToplam.update({
        where: { id: toplamId },
        data: {
          ...(hasUsullar ? { usulVaqtKodlari: normUsullar || [] } : {}),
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
      const holat = body.holat !== undefined
        ? ['qoralama', 'faol', 'yopiq'].includes(String(body.holat))
          ? String(body.holat)
          : null
        : undefined
      if (holat === null) {
        return NextResponse.json({ error: 'Noto‘g‘ri holat qiymati.' }, { status: 400 })
      }
      const updated = await prisma.kursMasalaToplam.update({
        where: { id: String(body.id) },
        data: {
          ...(body.nomi && String(body.nomi).trim().length >= 2 ? { nomi: String(body.nomi).trim().slice(0, 140) } : {}),
          ...(body.darsRaqam !== undefined ? { darsRaqam: Math.max(0, Math.min(999, parseInt(body.darsRaqam, 10) || 0)) } : {}),
          ...(body.masalaSoni !== undefined ? { masalaSoni: Math.max(1, Math.min(100, parseInt(body.masalaSoni, 10) || 30)) } : {}),
          ...(body.yashilMin !== undefined ? { yashilMin: Math.max(1, Math.min(100, parseInt(body.yashilMin, 10) || 26)) } : {}),
          ...(body.binafshaMax !== undefined ? { binafshaMax: Math.max(0, Math.min(100, parseInt(body.binafshaMax, 10) || 0)) } : {}),
          ...(body.kulrangMax !== undefined ? { kulrangMax: Math.max(0, Math.min(100, parseInt(body.kulrangMax, 10) || 0)) } : {}),
          ...(body.sariqMax !== undefined ? { sariqMax: Math.max(0, Math.min(100, parseInt(body.sariqMax, 10) || 0)) } : {}),
          ...(body.qizilMax !== undefined ? { qizilMax: Math.max(0, Math.min(100, parseInt(body.qizilMax, 10) || 0)) } : {}),
          ...(body.alohidaDars !== undefined ? { alohidaDars: Boolean(body.alohidaDars) } : {}),
          ...(body.majburiy !== undefined ? { majburiy: Boolean(body.majburiy) } : {}),
          ...(holat ? { holat } : {}),
          ...(body.uslubYoriqnomasi !== undefined
            ? { uslubYoriqnomasi: String(body.uslubYoriqnomasi || '').trim().slice(0, 4000) || null }
            : {}),
        },
      })
      return NextResponse.json({ success: true, toplam: updated })
    }

    if (amal === 'pdf_ochir' && body.toplamId) {
      const id = String(body.toplamId)
      const eski = await prisma.kursMasalaToplam.findUnique({ where: { id }, select: { id: true, pdfUrl: true } })
      if (!eski) return NextResponse.json({ error: 'To‘plam topilmadi' }, { status: 404 })
      if (eski.pdfUrl) await masalaPdfOchir(eski.pdfUrl)
      const updated = await prisma.kursMasalaToplam.update({
        where: { id },
        data: { pdfUrl: null, pdfBetlar: 1 },
      })
      return NextResponse.json({ success: true, toplam: updated })
    }

    if (amal === 'ochir' && body.id) {
      const id = String(body.id)
      const eski = await prisma.kursMasalaToplam.findUnique({ where: { id }, select: { id: true, pdfUrl: true } })
      if (!eski) return NextResponse.json({ error: 'To‘plam topilmadi' }, { status: 404 })
      await prisma.kursMasalaToplam.delete({ where: { id } })
      if (eski.pdfUrl) await masalaPdfOchir(eski.pdfUrl)
      await prisma.auditLog
        .create({
          data: { adminId: user.id, action: 'MASALA_TOPLAM_OCHIRILDI', targetType: 'KursMasalaToplam', targetId: id },
        })
        .catch(() => {})
      return NextResponse.json({ success: true })
    }

    return NextResponse.json({ error: 'Noma’lum amal' }, { status: 400 })
  } catch (e) {
    console.error('[admin masala POST]', e)
    return NextResponse.json({ error: 'Server xatosi' }, { status: 500 })
  }
}
