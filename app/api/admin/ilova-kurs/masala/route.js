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
import { adminRasmKorishHavolasi, omborRasminiYuklabOl, savollarKalitXeshi } from '@/lib/ilova-masala-ombor'
import {
  daftarRasmlariniTekshir,
  foydalanuvchiMatniniTozala,
  kalitdanSonVaBirlik,
  MASALA_RANG,
  matritsaJamla,
  usulVaqtKodlariniNormallashtir,
} from '@/lib/ilova-masala-v1'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

const MAX_PDF_BYTES = 25 * 1024 * 1024
const ADMIN_LOCK_TTL_MS = 65_000

function tozaAdminMeta(meta) {
  if (!meta || typeof meta !== 'object') return {}
  const nusxa = { ...meta }
  delete nusxa.navbatRasmlar
  return nusxa
}

async function adminTopshiriqQulfOl(top) {
  if (
    top?.tekshiruvBoshlandiAt &&
    Date.now() - new Date(top.tekshiruvBoshlandiAt).getTime() < ADMIN_LOCK_TTL_MS
  ) {
    return null
  }
  const adminLock = new Date()
  const lockCutoff = new Date(Date.now() - ADMIN_LOCK_TTL_MS)
  const lock = await prisma.kursMasalaTopshiriq.updateMany({
    where: {
      id: top.id,
      OR: [{ tekshiruvBoshlandiAt: null }, { tekshiruvBoshlandiAt: { lt: lockCutoff } }],
    },
    data: { tekshiruvBoshlandiAt: adminLock },
  })
  return lock.count === 1 ? adminLock : null
}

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
    const topshiriqId = (url.searchParams.get('topshiriqId') || '').trim()
    const holatFiltr = (url.searchParams.get('holatFiltr') || 'tekshirilmoqda').trim()

    if (topshiriqId) {
      const top = await prisma.kursMasalaTopshiriq.findUnique({
        where: { id: topshiriqId },
        include: {
          user: { select: { id: true, username: true, fullName: true, email: true } },
          natijalar: { orderBy: { raqam: 'asc' } },
          toplam: {
            include: {
              kurs: { select: { id: true, nomi: true } },
              masalalar: { orderBy: { raqam: 'asc' } },
            },
          },
        },
      })
      if (!top) {
        return NextResponse.json({ error: 'Topshiriq topilmadi' }, { status: 404 })
      }
      const meta = top.providerMeta && typeof top.providerMeta === 'object' ? top.providerMeta : {}
      const xomRasmlar = Array.isArray(top.rasmUrllar) ? top.rasmUrllar : []
      const korishRasmlar = xomRasmlar.map((u) => adminRasmKorishHavolasi(u)).filter(Boolean)
      const navbatSoni = Number(meta.navbatRasmSoni) || 0
      const xomNavbat =
        navbatSoni > 0
          ? xomRasmlar.slice(-navbatSoni)
          : Array.isArray(meta.navbatRasmlar)
            ? meta.navbatRasmlar
            : []
      const navbatKorishRasmlar = xomNavbat.map((u) => adminRasmKorishHavolasi(u)).filter(Boolean)

      return NextResponse.json({
        success: true,
        topshiriq: {
          id: top.id,
          toplamId: top.toplamId,
          userId: top.userId,
          user: top.user
            ? {
                ...top.user,
                email: huquq.foydalanuvchilar ? top.user.email : null,
              }
            : null,
          toplam: top.toplam,
          holat: top.holat,
          otdi: top.otdi,
          avvalOtdi: top.avvalOtdi,
          yashilSoni: top.yashilSoni,
          binafshaSoni: top.binafshaSoni,
          kulrangSoni: top.kulrangSoni,
          sariqSoni: top.sariqSoni,
          qizilSoni: top.qizilSoni,
          updatedAt: top.updatedAt,
          korishRasmlar,
          navbatKorishRasmlar,
          navbatSababi: meta.navbatSababi || null,
          navbatVaqt: meta.navbatVaqt || null,
          tekshiruvUsuli: meta.tekshiruvUsuli || meta.visionProvayder || null,
          visionModel: meta.visionModel || null,
          natijalar: top.natijalar || [],
        },
      })
    }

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

    let navbatTopshiriqlar = []
    let kutilayotganSoni = 0
    try {
      const whereTop = {
        ...(kursId ? { toplam: { kursId } } : {}),
        ...(holatFiltr === 'tekshirilmoqda'
          ? { holat: 'tekshirilmoqda' }
          : holatFiltr === 'tekshirildi'
            ? { holat: 'tekshirildi' }
            : { holat: { in: ['tekshirilmoqda', 'tekshirildi'] } }),
      }
      const [royxat, kutSoni] = await Promise.all([
        prisma.kursMasalaTopshiriq.findMany({
          where: whereTop,
          orderBy: [{ updatedAt: 'desc' }],
          take: 50,
          select: {
            id: true,
            toplamId: true,
            userId: true,
            holat: true,
            otdi: true,
            yashilSoni: true,
            binafshaSoni: true,
            kulrangSoni: true,
            sariqSoni: true,
            qizilSoni: true,
            providerMeta: true,
            updatedAt: true,
            user: { select: { id: true, username: true, fullName: true, email: true } },
            toplam: {
              select: {
                id: true,
                nomi: true,
                darsRaqam: true,
                masalaSoni: true,
                yashilMin: true,
                binafshaMax: true,
                kurs: { select: { id: true, nomi: true } },
              },
            },
          },
        }),
        prisma.kursMasalaTopshiriq.count({ where: { holat: 'tekshirilmoqda' } }),
      ])
      kutilayotganSoni = kutSoni
      navbatTopshiriqlar = royxat.map((t) => {
        const meta = t.providerMeta && typeof t.providerMeta === 'object' ? t.providerMeta : {}
        const rasmSoni =
          Number(meta.rasmSoni) || (Array.isArray(t.rasmUrllar) ? t.rasmUrllar.length : 0)
        return {
          id: t.id,
          toplamId: t.toplamId,
          userId: t.userId,
          user: t.user
            ? {
                ...t.user,
                email: huquq.foydalanuvchilar ? t.user.email : null,
              }
            : null,
          toplam: t.toplam,
          holat: t.holat,
          otdi: t.otdi,
          yashilSoni: t.yashilSoni,
          binafshaSoni: t.binafshaSoni,
          kulrangSoni: t.kulrangSoni,
          sariqSoni: t.sariqSoni,
          qizilSoni: t.qizilSoni,
          rasmSoni,
          navbatSababi: meta.navbatSababi || null,
          navbatVaqt: meta.navbatVaqt || null,
          tekshiruvUsuli: meta.tekshiruvUsuli || meta.visionProvayder || null,
          updatedAt: t.updatedAt,
        }
      })
    } catch {
      // Minimal test mocklarida topshiriq jadvali bo'lmasa ro'yxat bo'sh qaytadi
    }

    return NextResponse.json({
      success: true,
      toplamlar,
      navbatTopshiriqlar,
      kutilayotganSoni,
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

    if (amal === 'topshiriq_qayta_tekshir' && body.topshiriqId) {
      const topshiriqId = String(body.topshiriqId).trim()
      const provayder = ['auto', 'anthropic', 'claude', 'gemini'].includes(String(body.provayder || 'auto'))
        ? String(body.provayder || 'auto')
        : 'auto'

      const top = await prisma.kursMasalaTopshiriq.findUnique({
        where: { id: topshiriqId },
        include: {
          natijalar: { orderBy: { raqam: 'asc' } },
          toplam: { include: { masalalar: { orderBy: { raqam: 'asc' } } } },
        },
      })
      if (!top || !top.toplam) {
        return NextResponse.json({ error: 'Topshiriq topilmadi' }, { status: 404 })
      }
      if (!top.toplam.masalalar || top.toplam.masalalar.length === 0) {
        return NextResponse.json(
          { error: 'Avval ushbu masala to‘plamiga javob kalitlarini kiriting va saqlang.' },
          { status: 400 },
        )
      }

      const adminLock = await adminTopshiriqQulfOl(top)
      if (!adminLock) {
        return NextResponse.json(
          { error: 'Ushbu daftar hozir tekshirilmoqda — bir necha soniya kuting.' },
          { status: 409 },
        )
      }

      try {
        const eskiMeta = tozaAdminMeta(top.providerMeta)
        const barchaRasmUrllar = Array.isArray(top.rasmUrllar) ? top.rasmUrllar : []
        const navbatSoni = Number(eskiMeta.navbatRasmSoni) || 0
        const navbatSlice =
          navbatSoni > 0
            ? barchaRasmUrllar.slice(-navbatSoni)
            : Array.isArray(top.providerMeta?.navbatRasmlar)
              ? top.providerMeta.navbatRasmlar
              : []
        const joriySavollarHash = savollarKalitXeshi(top.toplam.masalalar)
        const kalitlarOzgarganmi = Boolean(
          eskiMeta.savollarHash && eskiMeta.savollarHash !== joriySavollarHash,
        )
        const nomzodUrllar =
          !body.barchaBetlar && !kalitlarOzgarganmi && navbatSlice.length > 0
            ? navbatSlice.slice(-6)
            : barchaRasmUrllar.slice(-6)

        if (nomzodUrllar.length === 0) {
          return NextResponse.json(
            { error: 'Ushbu topshiriqda saqlangan daftar rasmlari yo‘q — qo‘lda baholang.' },
            { status: 400 },
          )
        }

        const yuklanganRasmlar = (await Promise.all(nomzodUrllar.map((u) => omborRasminiYuklabOl(u)))).filter(Boolean)
        if (yuklanganRasmlar.length === 0) {
          return NextResponse.json(
            { error: 'Saqlangan daftar rasmlarini ombordan o‘qib bo‘lmadi — qo‘lda baholang.' },
            { status: 400 },
          )
        }

        // Agar admin kalitlarni yangilagan bo'lsa, eski kalit bo'yicha yozilgan YASHIL baholar ushlab turilmaydi (faqat yechimKorildi qoladi)
        const mosOldingiNatijalar = kalitlarOzgarganmi
          ? (top.natijalar || [])
              .filter((n) => n.yechimKorildi)
              .map((n) => ({ raqam: n.raqam, rang: MASALA_RANG.QIZIL, yechimKorildi: true }))
          : top.natijalar || []

        const nat = await daftarRasmlariniTekshir({
          rasmlar: yuklanganRasmlar,
          savollar: top.toplam.masalalar,
          toplam: top.toplam,
          oldingiNatijalar: mosOldingiNatijalar,
          afzalProvayder: provayder,
          qatIyProvayder: provayder !== 'auto',
        })

        if (!nat.ok) {
          const yangiSabab = String(nat.texnikSabab || nat.xato || 'Tekshiruv muvaffaqiyatsiz tugadi').slice(0, 400)
          await prisma.kursMasalaTopshiriq.updateMany({
            where: { id: top.id, tekshiruvBoshlandiAt: adminLock },
            data: {
              tekshiruvBoshlandiAt: null,
              providerMeta: {
                ...eskiMeta,
                rasmSoni: barchaRasmUrllar.length,
                navbatSababi: yangiSabab,
                oxirgiAdminUrinishVaqt: new Date().toISOString(),
              },
            },
          })
          return NextResponse.json(
            { error: yangiSabab, xatoTuri: nat.xatoTuri || null },
            { status: nat.xatoTuri === 'tarmoq' ? 503 : 422 },
          )
        }

        const korilganMap = new Map(
          (top.natijalar || []).filter((n) => n.yechimKorildi).map((n) => [n.raqam, n.yechimKorilganAt]),
        )
        const yakuniyNatijalar = nat.natijalar.map((item) => {
          const korildi = Boolean(item.yechimKorildi || korilganMap.has(item.raqam))
          const mosRang = korildi && item.rang === MASALA_RANG.YASHIL ? MASALA_RANG.BINAFSHA : item.rang
          return {
            ...item,
            rang: mosRang,
            maydaXato: foydalanuvchiMatniniTozala(item.maydaXato, null),
            tavsif: foydalanuvchiMatniniTozala(item.tavsif, null),
            yechimKorildi: korildi,
          }
        })
        const yakuniyJami = matritsaJamla(yakuniyNatijalar, top.toplam)
        const avvalOtdi = Boolean(top.otdi || top.avvalOtdi || eskiMeta.avvalOtdi || yakuniyJami.otdi)
        const birlashganHashlar = Array.from(
          new Set([
            ...(Array.isArray(eskiMeta.yuklanganHashlar) ? eskiMeta.yuklanganHashlar : []),
            ...(Array.isArray(eskiMeta.navbatHashlar) ? eskiMeta.navbatHashlar : []),
          ]),
        ).slice(-40)

        let yangilangan
        try {
          yangilangan = await prisma.$transaction(async (tx) => {
            const cas = await tx.kursMasalaTopshiriq.updateMany({
              where: { id: top.id, tekshiruvBoshlandiAt: adminLock },
              data: {
                ...yakuniyJami,
                ...(avvalOtdi ? { avvalOtdi: true } : {}),
                holat: 'tekshirildi',
                tekshiruvBoshlandiAt: null,
                providerMeta: {
                  ...eskiMeta,
                  ...nat.providerMeta,
                  savollarHash: joriySavollarHash,
                  rasmSoni: barchaRasmUrllar.length,
                  avvalOtdi,
                  yuklanganHashlar: birlashganHashlar,
                  navbatda: false,
                  navbatSababi: null,
                  navbatVaqt: null,
                  navbatRasmSoni: 0,
                  navbatHashlar: [],
                  tekshiruvUsuli: 'admin_qayta_ai',
                  qaytaTekshirganAdminId: user.id,
                },
              },
            })
            if (cas.count !== 1) {
              const err = new Error('ADMIN_LOCK_LOST')
              err.code = 'LOCK_LOST'
              throw err
            }
            const uTop = await tx.kursMasalaTopshiriq.findUnique({ where: { id: top.id } })
            await tx.kursMasalaNatija.deleteMany({ where: { topshiriqId: top.id } })
            if (yakuniyNatijalar.length > 0) {
              await tx.kursMasalaNatija.createMany({
                data: yakuniyNatijalar.map((item) => ({
                  topshiriqId: top.id,
                  raqam: item.raqam,
                  haqiqiyRaqam: item.haqiqiyRaqam,
                  rang: item.rang,
                  oqilganYechim: item.oqilganYechim,
                  oqilganKalit: item.oqilganKalit,
                  raqamAlmashgan: item.raqamAlmashgan,
                  maydaXato: item.maydaXato,
                  tavsif: item.tavsif,
                  yechimKorildi: item.yechimKorildi,
                  yechimKorilganAt: korilganMap.get(item.raqam) || (item.yechimKorildi ? new Date() : null),
                })),
              })
            }
            return uTop
          })
        } catch (txErr) {
          if (txErr?.code === 'LOCK_LOST') {
            return NextResponse.json(
              { error: 'Ushbu daftar boshqa tekshiruv tomonidan yangilandi.' },
              { status: 409 },
            )
          }
          throw txErr
        }

        await prisma.auditLog
          .create({
            data: {
              adminId: user.id,
              action: 'MASALA_QAYTA_TEKSHIRILDI',
              targetType: 'KursMasalaTopshiriq',
              targetId: top.id,
            },
          })
          .catch(() => {})

        return NextResponse.json({
          success: true,
          topshiriq: yangilangan,
          jami: yakuniyJami,
          natijalar: yakuniyNatijalar,
        })
      } finally {
        await prisma.kursMasalaTopshiriq
          .updateMany({
            where: { id: top.id, tekshiruvBoshlandiAt: adminLock },
            data: { tekshiruvBoshlandiAt: null },
          })
          .catch(() => {})
      }
    }

    if (amal === 'topshiriq_qolda_bahola' && body.topshiriqId) {
      const topshiriqId = String(body.topshiriqId).trim()
      const kiruvchiBaholar = Array.isArray(body.baholar) ? body.baholar : []
      if (kiruvchiBaholar.length === 0) {
        return NextResponse.json({ error: 'Baholar ro‘yxati yuborilmadi' }, { status: 400 })
      }

      const top = await prisma.kursMasalaTopshiriq.findUnique({
        where: { id: topshiriqId },
        include: {
          natijalar: { orderBy: { raqam: 'asc' } },
          toplam: { include: { masalalar: { orderBy: { raqam: 'asc' } } } },
        },
      })
      if (!top || !top.toplam) {
        return NextResponse.json({ error: 'Topshiriq topilmadi' }, { status: 404 })
      }

      const adminLock = await adminTopshiriqQulfOl(top)
      if (!adminLock) {
        return NextResponse.json(
          { error: 'Ushbu daftar hozir tekshirilmoqda — bir necha soniya kuting.' },
          { status: 409 },
        )
      }

      try {
        const ruxsatRanglar = new Set([
          MASALA_RANG.YASHIL,
          MASALA_RANG.BINAFSHA,
          MASALA_RANG.KULRANG,
          MASALA_RANG.SARIQ,
          MASALA_RANG.QIZIL,
        ])
        const kiruvchiMap = new Map()
        for (const b of kiruvchiBaholar) {
          const raq = Math.floor(Number(b?.raqam) || 0)
          if (raq <= 0) continue
          const rang = ruxsatRanglar.has(b?.rang) ? b.rang : MASALA_RANG.QIZIL
          kiruvchiMap.set(raq, {
            rang,
            maydaXato: foydalanuvchiMatniniTozala(b?.maydaXato, null),
            tavsif: foydalanuvchiMatniniTozala(b?.tavsif, null),
          })
        }

        const jamiSoni = Math.max(
          1,
          top.toplam.masalalar?.length || Number(top.toplam.masalaSoni) || kiruvchiMap.size || 30,
        )
        const raqamlarRoyxati =
          top.toplam.masalalar?.length > 0
            ? top.toplam.masalalar.map((s) => Number(s.raqam))
            : Array.from({ length: jamiSoni }, (_, i) => i + 1)

        const eskiNatMap = new Map((top.natijalar || []).map((n) => [Number(n.raqam), n]))
        const defaultTavsif = {
          [MASALA_RANG.YASHIL]: 'Ustoz tomonidan tekshirildi: yechim va javob to‘liq to‘g‘ri!',
          [MASALA_RANG.BINAFSHA]: 'Ustoz tomonidan tekshirildi: javob bor, yechim qadamlari to‘liq emas.',
          [MASALA_RANG.KULRANG]: 'Ustoz tomonidan tekshirildi: yechim yo‘li to‘g‘ri, yakuniy hisobda kichik xato bor.',
          [MASALA_RANG.SARIQ]: 'Ustoz tomonidan tekshirildi: yechim usulida xatolik mavjud — namuna videosini ko‘ring.',
          [MASALA_RANG.QIZIL]: 'Ushbu masala daftarda yechilmagan.',
        }

        const yakuniyNatijalar = raqamlarRoyxati.map((raqam) => {
          const eski = eskiNatMap.get(raqam)
          const tanlov = kiruvchiMap.get(raqam)
          const korildi = Boolean(eski?.yechimKorildi)
          const xomRang = tanlov ? tanlov.rang : eski?.rang || MASALA_RANG.QIZIL
          const mosRang = korildi && xomRang === MASALA_RANG.YASHIL ? MASALA_RANG.BINAFSHA : xomRang
          return {
            raqam,
            haqiqiyRaqam: raqam,
            rang: mosRang,
            oqilganYechim: eski?.oqilganYechim || null,
            oqilganKalit: eski?.oqilganKalit || null,
            raqamAlmashgan: Boolean(eski?.raqamAlmashgan),
            maydaXato: tanlov ? tanlov.maydaXato : foydalanuvchiMatniniTozala(eski?.maydaXato, null),
            tavsif:
              (tanlov && tanlov.tavsif) ||
              (tanlov && tanlov.maydaXato) ||
              defaultTavsif[mosRang] ||
              defaultTavsif[MASALA_RANG.QIZIL],
            yechimKorildi: korildi,
            yechimKorilganAt: eski?.yechimKorilganAt || (korildi ? new Date() : null),
          }
        })

        const yakuniyJami = matritsaJamla(yakuniyNatijalar, top.toplam)
        const eskiMeta = tozaAdminMeta(top.providerMeta)
        const avvalOtdi = Boolean(top.otdi || top.avvalOtdi || eskiMeta.avvalOtdi || yakuniyJami.otdi)
        const joriySavollarHash = savollarKalitXeshi(top.toplam.masalalar || [])
        const birlashganHashlar = Array.from(
          new Set([
            ...(Array.isArray(eskiMeta.yuklanganHashlar) ? eskiMeta.yuklanganHashlar : []),
            ...(Array.isArray(eskiMeta.navbatHashlar) ? eskiMeta.navbatHashlar : []),
          ]),
        ).slice(-40)
        const barchaRasmSoni = Array.isArray(top.rasmUrllar) ? top.rasmUrllar.length : Number(eskiMeta.rasmSoni) || 0

        let yangilangan
        try {
          yangilangan = await prisma.$transaction(async (tx) => {
            const cas = await tx.kursMasalaTopshiriq.updateMany({
              where: { id: top.id, tekshiruvBoshlandiAt: adminLock },
              data: {
                ...yakuniyJami,
                ...(avvalOtdi ? { avvalOtdi: true } : {}),
                holat: 'tekshirildi',
                tekshiruvBoshlandiAt: null,
                providerMeta: {
                  ...eskiMeta,
                  savollarHash: joriySavollarHash,
                  rasmSoni: barchaRasmSoni,
                  avvalOtdi,
                  yuklanganHashlar: birlashganHashlar,
                  navbatda: false,
                  navbatSababi: null,
                  navbatVaqt: null,
                  navbatRasmSoni: 0,
                  navbatHashlar: [],
                  tekshiruvUsuli: 'admin_qolda',
                  tekshirganAdminId: user.id,
                  tekshirilganVaqt: new Date().toISOString(),
                },
              },
            })
            if (cas.count !== 1) {
              const err = new Error('ADMIN_LOCK_LOST')
              err.code = 'LOCK_LOST'
              throw err
            }
            const uTop = await tx.kursMasalaTopshiriq.findUnique({ where: { id: top.id } })
            await tx.kursMasalaNatija.deleteMany({ where: { topshiriqId: top.id } })
            if (yakuniyNatijalar.length > 0) {
              await tx.kursMasalaNatija.createMany({
                data: yakuniyNatijalar.map((item) => ({
                  topshiriqId: top.id,
                  raqam: item.raqam,
                  haqiqiyRaqam: item.haqiqiyRaqam,
                  rang: item.rang,
                  oqilganYechim: item.oqilganYechim,
                  oqilganKalit: item.oqilganKalit,
                  raqamAlmashgan: item.raqamAlmashgan,
                  maydaXato: item.maydaXato,
                  tavsif: item.tavsif,
                  yechimKorildi: item.yechimKorildi,
                  yechimKorilganAt: item.yechimKorilganAt,
                })),
              })
            }
            return uTop
          })
        } catch (txErr) {
          if (txErr?.code === 'LOCK_LOST') {
            return NextResponse.json(
              { error: 'Ushbu daftar boshqa tekshiruv tomonidan yangilandi.' },
              { status: 409 },
            )
          }
          throw txErr
        }

        await prisma.auditLog
          .create({
            data: {
              adminId: user.id,
              action: 'MASALA_QOLDA_BAHOLANDI',
              targetType: 'KursMasalaTopshiriq',
              targetId: top.id,
            },
          })
          .catch(() => {})

        return NextResponse.json({
          success: true,
          topshiriq: yangilangan,
          jami: yakuniyJami,
        })
      } finally {
        await prisma.kursMasalaTopshiriq
          .updateMany({
            where: { id: top.id, tekshiruvBoshlandiAt: adminLock },
            data: { tekshiruvBoshlandiAt: null },
          })
          .catch(() => {})
      }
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
