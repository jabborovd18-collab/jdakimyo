// app/api/ilova/kurs/masala/route.js
// Bosqich 3 (v1): O'quvchi uchun himoyalangan masalalar PDF oqimi, daftar rasmlarini
// yuklab 5 rangli matritsada tekshirish, 1..10 namuna videosiga yo'naltirish va
// ogohlantirishdan keyin aynan o'sha masalaning daftar yechimini ochish API.
import crypto from 'node:crypto'
import { NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { put } from '@vercel/blob'
import { authOptions } from '@/app/api/auth/[...nextauth]/route'
import { prisma } from '@/lib/prisma'
import { ILOVA_ROBOTS_SARLAVHA } from '@/lib/ilova-kurs'
import { kursAzolikHolati, kursZanjiriniYukle } from '@/lib/ilova-kurs-reyting'
import { rasmSehrliBaytTuri } from '@/lib/xavfsiz'
import { tezlikOshdimi } from '@/lib/tezlik-cheklov'
import {
  daftarRasmlariniTekshir,
  MASALA_RANG,
  usulVaqtKodlariniNormallashtir,
} from '@/lib/ilova-masala-v1'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

const MASALA_TEZLIK_QOIDASI = [
  { soni: 4, oynaMs: 60_000, xabar: 'Juda tez yuklayapsiz — 1 daqiqa kuting.' },
  { soni: 30, oynaMs: 3_600_000, xabar: 'Soatlik tekshiruv chegarasiga yetdingiz — birozdan keyin urinib ko‘ring.' },
]
const QAYTA_YECHISH_TEZLIK = [
  { soni: 6, oynaMs: 60_000, xabar: 'Qayta boshlash juda tez bosildi — biroz kuting.' },
]
const TEKSHIRUV_COOLDOWN_MS = 7000

const MAX_RASMLAR = 6
const MAX_RASM_BYTES = 6 * 1024 * 1024
const MIN_RASM_BYTES = 1024
const MIME_EXT = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
}

function savollarKalitXeshi(masalalar = []) {
  const canonical = (Array.isArray(masalalar) ? masalalar : [])
    .slice()
    .sort((a, b) => Number(a.raqam) - Number(b.raqam))
    .map((s) => ({
      r: Number(s.raqam),
      k: String(s.togriKalit || ''),
      m: Array.isArray(s.muqobilKalitlar) ? s.muqobilKalitlar : [],
    }))
  return crypto.createHash('sha256').update(JSON.stringify(canonical)).digest('hex').slice(0, 16)
}

async function blobgaYuklash({ kalit, buffer, mime }) {
  for (let urinish = 0; urinish < 2; urinish += 1) {
    try {
      const blob = await put(kalit, buffer, {
        access: 'public',
        addRandomSuffix: true,
        contentType: mime,
      })
      return blob.url
    } catch (e) {
      if (urinish === 0) {
        await new Promise((r) => setTimeout(r, 800))
        continue
      }
      throw e
    }
  }
  throw new Error('Blob yuklashda xatolik')
}

async function namunaVideoXaritasiOl(kursId, darsRaqam, usulVaqtKodlari = []) {
  const videolar = await prisma.kursVideo.findMany({
    where: {
      kursId,
      holat: 'faol',
      bolim: 'usul',
    },
    select: { id: true, darsRaqam: true, turRaqami: true, nomi: true, manbaTuri: true },
    orderBy: [{ darsRaqam: 'desc' }, { turRaqami: 'asc' }, { tartib: 'asc' }],
  })
  const darsVideolari = videolar.filter((v) => Number(v.darsRaqam) === Number(darsRaqam))
  // Bitta uzun masala videosi yuklanganda (turRaqami = 0 yoki darsda yagona usul videosi) barcha 1..10 usullar shu videoga bog'lanadi
  const umumiyDarsVideo =
    darsVideolari.find((v) => v.turRaqami === 0) ||
    (darsVideolari.length === 1 ? darsVideolari[0] : darsVideolari.find((v) => v.turRaqami === 1) || null)

  const turVideoMap = new Map()
  for (const v of darsVideolari) {
    if (v.turRaqami > 0 && !turVideoMap.has(v.turRaqami)) {
      turVideoMap.set(v.turRaqami, v)
    }
  }
  for (const v of videolar) {
    if (v.turRaqami > 0 && !turVideoMap.has(v.turRaqami)) {
      turVideoMap.set(v.turRaqami, v)
    }
  }

  const vaqtMap = new Map(
    usulVaqtKodlariniNormallashtir(usulVaqtKodlari).map((u) => [u.usulRaqami, u]),
  )

  return {
    olish(usulRaqami) {
      const raq = Number(usulRaqami) || 1
      const aniqDarsKlipsi = darsVideolari.find((v) => Number(v.turRaqami) === raq)
      const video = aniqDarsKlipsi || umumiyDarsVideo || turVideoMap.get(raq) || null
      if (!video) return null
      const vaqt = vaqtMap.get(raq) || null
      return {
        id: video.id,
        nomi: video.nomi,
        turRaqami: video.turRaqami,
        manbaTuri: video.manbaTuri,
        startSec: vaqt?.startSec ?? null,
        endSec: vaqt?.endSec ?? null,
        usulNomi: vaqt?.nom || null,
      }
    },
  }
}

async function masalaRuxsatTekshir({ toplam, azolik, userId }) {
  if (!toplam) {
    return NextResponse.json({ error: 'Masalalar to‘plami topilmadi' }, { status: 404, headers: ILOVA_ROBOTS_SARLAVHA })
  }
  if (!azolik.adminmi && toplam.holat !== 'faol') {
    return NextResponse.json({ error: 'Bu to‘plam hozir yopiq' }, { status: 403, headers: ILOVA_ROBOTS_SARLAVHA })
  }
  const ruxsatKurs = azolik.biriktirilganKurslar.find((k) => k.id === toplam.kursId)
  if (!azolik.adminmi && !ruxsatKurs) {
    return NextResponse.json({ error: 'Bu kursga obunangiz yo‘q' }, { status: 403, headers: ILOVA_ROBOTS_SARLAVHA })
  }
  if (
    !azolik.adminmi &&
    ruxsatKurs?.sinovDarsChegarasi != null &&
    toplam.darsRaqam > Number(ruxsatKurs.sinovDarsChegarasi)
  ) {
    return NextResponse.json(
      { error: `3 kunlik sinovda faqat 1–${ruxsatKurs.sinovDarsChegarasi}-darslar ochiq.` },
      { status: 403, headers: ILOVA_ROBOTS_SARLAVHA },
    )
  }
  if (!azolik.adminmi && ruxsatKurs?.ketmaKet && toplam.darsRaqam > 0) {
    const zanjir = await kursZanjiriniYukle({
      kurs: ruxsatKurs,
      userId,
      sinovDarsChegarasi: ruxsatKurs.sinovDarsChegarasi ?? null,
      adminmi: false,
    })
    const dars = zanjir.find((d) => d.masalalar?.some((m) => m.id === toplam.id))
    if (dars && !dars.ochiq) {
      return NextResponse.json(
        { error: 'Bu to‘plamni ochish uchun avval oldingi darslarni yakunlang.' },
        { status: 403, headers: ILOVA_ROBOTS_SARLAVHA },
      )
    }
    if (dars && dars.bosqich1 && !dars.bosqich1.tugadi && toplam.majburiy) {
      return NextResponse.json(
        { error: 'Avval shu dars videosi va nazariy PDF qo‘llanmasini yakunlang.' },
        { status: 403, headers: ILOVA_ROBOTS_SARLAVHA },
      )
    }
  }
  return null
}

export async function GET(request) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Kirish talab qilinadi' }, { status: 401, headers: ILOVA_ROBOTS_SARLAVHA })
    }

    const url = new URL(request.url)
    const toplamId = (url.searchParams.get('toplamId') || '').trim()
    const stream = url.searchParams.get('stream') === '1'
    if (!toplamId) {
      return NextResponse.json({ error: 'To‘plam ID ko‘rsatilmagan' }, { status: 400, headers: ILOVA_ROBOTS_SARLAVHA })
    }

    const [dbUser, toplam, azolik] = await Promise.all([
      prisma.user.findUnique({ where: { id: session.user.id }, select: { id: true, isBanned: true } }),
      prisma.kursMasalaToplam.findUnique({
        where: { id: toplamId },
        include: {
          masalalar: { orderBy: { raqam: 'asc' } },
        },
      }),
      kursAzolikHolati(session.user.id, session.user.role),
    ])

    if (!dbUser || dbUser.isBanned) {
      return NextResponse.json({ error: 'Hisobingiz bloklangan' }, { status: 403, headers: ILOVA_ROBOTS_SARLAVHA })
    }

    const ruxsatXato = await masalaRuxsatTekshir({ toplam, azolik, userId: session.user.id })
    if (ruxsatXato) return ruxsatXato

    if (stream) {
      if (!toplam.pdfUrl) {
        return NextResponse.json({ error: 'PDF fayl yuklanmagan' }, { status: 404, headers: ILOVA_ROBOTS_SARLAVHA })
      }
      const pdfCtrl = new AbortController()
      const pdfTimer = setTimeout(() => pdfCtrl.abort(), 25000)
      try {
        const pdfRes = await fetch(toplam.pdfUrl, { cache: 'no-store', signal: pdfCtrl.signal })
        if (!pdfRes.ok) {
          return NextResponse.json({ error: 'PDF faylni yuklab bo‘lmadi' }, { status: 502, headers: ILOVA_ROBOTS_SARLAVHA })
        }
        const bytes = await pdfRes.arrayBuffer()
        return new NextResponse(bytes, {
          status: 200,
          headers: {
            'Content-Type': 'application/pdf',
            'Content-Disposition': 'inline',
            'X-Content-Type-Options': 'nosniff',
            ...ILOVA_ROBOTS_SARLAVHA,
          },
        })
      } catch {
        return NextResponse.json(
          { error: 'Internet sekinligi sababli PDF yuklanmadi — qayta urinib ko‘ring.' },
          { status: 504, headers: ILOVA_ROBOTS_SARLAVHA },
        )
      } finally {
        clearTimeout(pdfTimer)
      }
    }

    const [topshiriq, videoMap] = await Promise.all([
      prisma.kursMasalaTopshiriq.findUnique({
        where: { toplamId_userId: { toplamId: toplam.id, userId: session.user.id } },
        include: { natijalar: { orderBy: { raqam: 'asc' } } },
      }),
      namunaVideoXaritasiOl(toplam.kursId, toplam.darsRaqam, toplam.usulVaqtKodlari),
    ])

    const natijaByRaqam = new Map((topshiriq?.natijalar || []).map((n) => [n.raqam, n]))

    const masalalarRoyxati = toplam.masalalar.map((s) => {
      const n = natijaByRaqam.get(s.raqam)
      const video = videoMap.olish(s.usulRaqami)
      const yechimKorildi = Boolean(n?.yechimKorildi)
      const daftarYechimiBor = Boolean(s.daftarYechimRasmUrl || s.daftarYechimMatn)
      return {
        raqam: s.raqam,
        usulRaqami: s.usulRaqami,
        namunaVideo: video,
        namunaMasalasi: s.namunaMasalasi || null,
        rang: n?.rang || MASALA_RANG.QIZIL,
        raqamAlmashgan: Boolean(n?.raqamAlmashgan),
        oqilganYechim: n?.oqilganYechim || null,
        oqilganKalit: n?.oqilganKalit || null,
        maydaXato: n?.maydaXato || null,
        tavsif: n?.tavsif || null,
        yechimKorildi,
        daftarYechimiBor,
        // Etalon yechim faqat ogohlantirish tasdiqlangandan keyin (yechimKorildi) yuboriladi!
        daftarYechimRasmUrl: yechimKorildi || azolik.adminmi ? s.daftarYechimRasmUrl : null,
        daftarYechimMatn: yechimKorildi || azolik.adminmi ? s.daftarYechimMatn : null,
      }
    })

    return NextResponse.json(
      {
        success: true,
        toplam: {
          id: toplam.id,
          kursId: toplam.kursId,
          darsRaqam: toplam.darsRaqam,
          nomi: toplam.nomi,
          tavsif: toplam.tavsif,
          pdfBor: Boolean(toplam.pdfUrl),
          pdfBetlar: toplam.pdfBetlar,
          masalaSoni: toplam.masalaSoni,
          yashilMin: toplam.yashilMin,
          binafshaMax: toplam.binafshaMax,
          kulrangMax: toplam.kulrangMax,
          sariqMax: toplam.sariqMax,
          qizilMax: toplam.qizilMax,
        },
        topshiriq: topshiriq
          ? {
              id: topshiriq.id,
              rasmUrllar: Array.isArray(topshiriq.rasmUrllar) ? topshiriq.rasmUrllar : [],
              yashilSoni: topshiriq.yashilSoni,
              binafshaSoni: topshiriq.binafshaSoni,
              kulrangSoni: topshiriq.kulrangSoni,
              sariqSoni: topshiriq.sariqSoni,
              qizilSoni: topshiriq.qizilSoni,
              otdi: topshiriq.otdi,
              holat: topshiriq.holat,
              updatedAt: topshiriq.updatedAt,
            }
          : null,
        masalalar: masalalarRoyxati,
      },
      { headers: ILOVA_ROBOTS_SARLAVHA },
    )
  } catch (e) {
    console.error('[ilova masala GET]', e)
    return NextResponse.json({ error: 'Ma’lumotlarni yuklashda xatolik' }, { status: 500, headers: ILOVA_ROBOTS_SARLAVHA })
  }
}

export async function POST(request) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Kirish talab qilinadi' }, { status: 401, headers: ILOVA_ROBOTS_SARLAVHA })
    }

    const userId = session.user.id
    const [dbUser, azolik] = await Promise.all([
      prisma.user.findUnique({ where: { id: userId }, select: { id: true, isBanned: true } }),
      kursAzolikHolati(userId, session.user.role),
    ])
    if (!dbUser || dbUser.isBanned) {
      return NextResponse.json({ error: 'Hisobingiz bloklangan' }, { status: 403, headers: ILOVA_ROBOTS_SARLAVHA })
    }
    const ct = request.headers.get('content-type') || ''

    // 1. Ogohlantirish tasdiqlangach aynan bitta masalaning daftar yechimini ochish
    if (!ct.includes('multipart/form-data')) {
      const body = await request.json().catch(() => ({}))
      if (body.amal === 'yechim_och') {
        const toplamId = String(body.toplamId || '').trim()
        const raqam = Math.floor(Number(body.raqam) || 0)
        if (!toplamId || raqam <= 0) {
          return NextResponse.json({ error: 'To‘plam va masala raqami kerak' }, { status: 400, headers: ILOVA_ROBOTS_SARLAVHA })
        }

        const [toplam, savol] = await Promise.all([
          prisma.kursMasalaToplam.findUnique({ where: { id: toplamId } }),
          prisma.kursMasalaSavol.findUnique({ where: { toplamId_raqam: { toplamId, raqam } } }),
        ])
        if (!savol) {
          return NextResponse.json({ error: 'Masala topilmadi' }, { status: 404, headers: ILOVA_ROBOTS_SARLAVHA })
        }
        const ruxsatXato = await masalaRuxsatTekshir({ toplam, azolik, userId })
        if (ruxsatXato) return ruxsatXato

        const topshiriq = await prisma.kursMasalaTopshiriq.upsert({
          where: { toplamId_userId: { toplamId, userId } },
          create: { toplamId, userId, qizilSoni: toplam.masalaSoni || 30 },
          update: {},
        })

        await prisma.kursMasalaNatija.upsert({
          where: { topshiriqId_raqam: { topshiriqId: topshiriq.id, raqam } },
          create: {
            topshiriqId: topshiriq.id,
            raqam,
            rang: MASALA_RANG.QIZIL,
            yechimKorildi: true,
            yechimKorilganAt: new Date(),
          },
          update: {
            yechimKorildi: true,
            yechimKorilganAt: new Date(),
          },
        })

        return NextResponse.json(
          {
            success: true,
            raqam,
            daftarYechimRasmUrl: savol.daftarYechimRasmUrl,
            daftarYechimMatn: savol.daftarYechimMatn,
            namunaMasalasi: savol.namunaMasalasi,
          },
          { headers: ILOVA_ROBOTS_SARLAVHA },
        )
      }

      // 1b. Masala darsini 0 dan qayta yechish (yangi urinish shu mavzu natijasini yangilaydi)
      if (body.amal === 'qayta_yechish') {
        if (!azolik.adminmi) {
          const chek = tezlikOshdimi(`masala-qayta:${userId}`, QAYTA_YECHISH_TEZLIK)
          if (chek.bloklandi) {
            return NextResponse.json({ error: chek.xabar }, { status: 429, headers: ILOVA_ROBOTS_SARLAVHA })
          }
        }
        const toplamId = String(body.toplamId || '').trim()
        if (!toplamId) {
          return NextResponse.json({ error: 'To‘plam ID kerak' }, { status: 400, headers: ILOVA_ROBOTS_SARLAVHA })
        }
        const toplam = await prisma.kursMasalaToplam.findUnique({
          where: { id: toplamId },
          include: { _count: { select: { masalalar: true } } },
        })
        const ruxsatXato = await masalaRuxsatTekshir({ toplam, azolik, userId })
        if (ruxsatXato) return ruxsatXato

        const mavjud = await prisma.kursMasalaTopshiriq.findUnique({
          where: { toplamId_userId: { toplamId, userId } },
        })
        const jamiMasala = Math.max(1, toplam._count?.masalalar || toplam.masalaSoni || 30)
        const tozalashKerak =
          mavjud &&
          (mavjud.holat === 'tekshirildi' ||
            mavjud.otdi ||
            (mavjud.yashilSoni || 0) > 0 ||
            (Array.isArray(mavjud.rasmUrllar) && mavjud.rasmUrllar.length > 0))
        if (tozalashKerak) {
          const eskiMeta =
            mavjud.providerMeta && typeof mavjud.providerMeta === 'object' ? mavjud.providerMeta : {}
          await prisma.$transaction([
            prisma.kursMasalaNatija.deleteMany({ where: { topshiriqId: mavjud.id } }),
            prisma.kursMasalaTopshiriq.update({
              where: { id: mavjud.id },
              data: {
                rasmUrllar: [],
                yashilSoni: 0,
                binafshaSoni: 0,
                kulrangSoni: 0,
                sariqSoni: 0,
                qizilSoni: jamiMasala,
                otdi: false,
                holat: 'kutilmoqda',
                providerMeta: {
                  ...eskiMeta,
                  avvalOtdi: Boolean(mavjud.otdi || eskiMeta.avvalOtdi),
                  yuklanganHashlar: [],
                  qaytaUrinishSoni: (Number(eskiMeta.qaytaUrinishSoni) || 0) + 1,
                  oxirgiQaytaBoshlanganAt: new Date().toISOString(),
                },
              },
            }),
          ])
        }

        return NextResponse.json({ success: true, qaytaBoshlandi: true }, { headers: ILOVA_ROBOTS_SARLAVHA })
      }

      return NextResponse.json({ error: 'Noma’lum amal' }, { status: 400, headers: ILOVA_ROBOTS_SARLAVHA })
    }

    // 2. Ko'p sahifali daftar rasmlarini yuklash va v1 tekshiruvidan o'tkazish
    const fd = await request.formData()
    const toplamId = String(fd.get('toplamId') || '').trim()
    const fayllar = fd.getAll('files').filter((f) => f && typeof f !== 'string')

    if (!toplamId || fayllar.length === 0) {
      return NextResponse.json({ error: 'Kamida bitta daftar rasmini tanlang.' }, { status: 400, headers: ILOVA_ROBOTS_SARLAVHA })
    }
    if (fayllar.length > MAX_RASMLAR) {
      return NextResponse.json({ error: `Bir yuklashda ko‘pi bilan ${MAX_RASMLAR} ta rasm yuboring.` }, { status: 400, headers: ILOVA_ROBOTS_SARLAVHA })
    }

    const toplam = await prisma.kursMasalaToplam.findUnique({
      where: { id: toplamId },
      include: { masalalar: { orderBy: { raqam: 'asc' } } },
    })
    const ruxsatXato = await masalaRuxsatTekshir({ toplam, azolik, userId })
    if (ruxsatXato) return ruxsatXato
    if (!toplam.masalalar || toplam.masalalar.length === 0) {
      return NextResponse.json({ error: 'Bu to‘plamga hali masala kalitlari kiritilmagan.' }, { status: 400, headers: ILOVA_ROBOTS_SARLAVHA })
    }

    const oldingiTopshiriq = await prisma.kursMasalaTopshiriq.findUnique({
      where: { toplamId_userId: { toplamId: toplam.id, userId } },
      include: { natijalar: true },
    })

    const savollarHash = savollarKalitXeshi(toplam.masalalar)
    const oldingiMeta =
      oldingiTopshiriq?.providerMeta && typeof oldingiTopshiriq.providerMeta === 'object'
        ? oldingiTopshiriq.providerMeta
        : {}
    const eskiSavollarHash = String(oldingiMeta.savollarHash || '')
    const eskiHashlarSet = new Set(
      eskiSavollarHash === savollarHash && Array.isArray(oldingiMeta.yuklanganHashlar)
        ? oldingiMeta.yuklanganHashlar
        : [],
    )

    const tekshirilganRasmlar = []
    const partiyaHashSet = new Set()
    let ichkiDublikatSoni = 0
    let avvalYuklanganSoni = 0

    for (let i = 0; i < fayllar.length; i += 1) {
      const f = fayllar[i]
      if (f.size < MIN_RASM_BYTES) {
        return NextResponse.json(
          { error: `${i + 1}-rasm juda kichik yoki bo‘sh fayl — aniq rasm yuklang.` },
          { status: 400, headers: ILOVA_ROBOTS_SARLAVHA },
        )
      }
      if (f.size > MAX_RASM_BYTES) {
        return NextResponse.json(
          { error: `${i + 1}-rasm hajmi 6 MB dan oshmasligi kerak.` },
          { status: 400, headers: ILOVA_ROBOTS_SARLAVHA },
        )
      }
      const buffer = Buffer.from(await f.arrayBuffer())
      const mime = rasmSehrliBaytTuri(buffer)
      const ext = mime ? MIME_EXT[mime] : null
      if (!ext) {
        return NextResponse.json(
          { error: `${i + 1}-fayl JPG, PNG yoki WEBP rasm emas (yoki fayl buzilgan).` },
          { status: 400, headers: ILOVA_ROBOTS_SARLAVHA },
        )
      }
      const hash = crypto.createHash('sha256').update(buffer).digest('hex').slice(0, 24)
      if (partiyaHashSet.has(hash)) {
        ichkiDublikatSoni += 1
        continue
      }
      partiyaHashSet.add(hash)
      if (eskiHashlarSet.has(hash)) {
        avvalYuklanganSoni += 1
        continue
      }
      tekshirilganRasmlar.push({ buffer, mimeType: mime, ext, hash })
    }

    if (tekshirilganRasmlar.length === 0) {
      return NextResponse.json(
        {
          error:
            avvalYuklanganSoni > 0
              ? 'Bu rasm(lar) avval tekshirilgan! Agar daftarga o‘zgartirish kiritgan bo‘lsangiz, yangi rasmga olib yuklang.'
              : 'Bir xil rasm qayta tanlangan — har xil sahifalarni yuklang.',
        },
        { status: 409, headers: ILOVA_ROBOTS_SARLAVHA },
      )
    }

    if (!azolik.adminmi) {
      const cheklovXabar = tezlikOshdimi(`masala:${userId}`, MASALA_TEZLIK_QOIDASI)
      if (cheklovXabar) {
        return NextResponse.json({ error: cheklovXabar }, { status: 429, headers: ILOVA_ROBOTS_SARLAVHA })
      }
      const oxirgiTekshiruvMs = Date.parse(String(oldingiMeta.tekshirilganVaqt || ''))
      if (Number.isFinite(oxirgiTekshiruvMs) && Date.now() - oxirgiTekshiruvMs < TEKSHIRUV_COOLDOWN_MS) {
        return NextResponse.json(
          { error: 'Oldingi tekshiruv hozirgina yakunlandi — 7 soniyadan keyin qayta yuboring.' },
          { status: 429, headers: ILOVA_ROBOTS_SARLAVHA },
        )
      }
    }

    const natija = await daftarRasmlariniTekshir({
      rasmlar: tekshirilganRasmlar.map((r) => ({ buffer: r.buffer, mimeType: r.mimeType })),
      savollar: toplam.masalalar,
      toplam,
      oldingiNatijalar: oldingiTopshiriq?.natijalar || [],
    })

    if (!natija.ok) {
      const status = natija.xatoTuri === 'tarmoq' ? 503 : 422
      return NextResponse.json({ error: natija.xato, xatoTuri: natija.xatoTuri || null }, { status, headers: ILOVA_ROBOTS_SARLAVHA })
    }

    // Faqat Haiku/dvigatel haqiqiy kimyo sahifasi deb qabul qilgan rasmlarnigina Blob ga yuklaymiz
    const qabulIndekslar = new Set(
      Array.isArray(natija.qabulQilinganBetIndekslari) && natija.qabulQilinganBetIndekslari.length > 0
        ? natija.qabulQilinganBetIndekslari
        : tekshirilganRasmlar.map((_, i) => i),
    )
    const saqlanadiganRasmlar = tekshirilganRasmlar.filter((_, idx) => qabulIndekslar.has(idx))
    const hozirMs = Date.now()
    const yuklanganUrllar = await Promise.all(
      saqlanadiganRasmlar.map((r, i) =>
        blobgaYuklash({
          kalit: `ilova-kurs/daftarlar/${userId}_${hozirMs}_${i}.${r.ext}`,
          buffer: r.buffer,
          mime: r.mimeType,
        }),
      ),
    )

    const ogohlantirishlar = [...(Array.isArray(natija.ogohlantirishlar) ? natija.ogohlantirishlar : [])]
    if (ichkiDublikatSoni > 0) {
      ogohlantirishlar.push(`${ichkiDublikatSoni} ta bir xil rasm avtomatik chetlab o‘tildi.`)
    }
    if (avvalYuklanganSoni > 0) {
      ogohlantirishlar.push(`${avvalYuklanganSoni} ta avval yuklangan rasm qayta tekshirilmadi.`)
    }

    const yangiHashlar = [
      ...(Array.isArray(oldingiMeta.yuklanganHashlar) ? oldingiMeta.yuklanganHashlar : []),
      ...saqlanadiganRasmlar.map((r) => r.hash),
    ]
    const unikalHashlar = Array.from(new Set(yangiHashlar)).slice(-40)
    const saqlashMeta = {
      ...natija.providerMeta,
      avvalOtdi: Boolean(oldingiTopshiriq?.otdi || oldingiMeta.avvalOtdi || natija.jami?.otdi),
      qaytaUrinishSoni: Number(oldingiMeta.qaytaUrinishSoni) || 0,
      savollarHash,
      yuklanganHashlar: unikalHashlar,
    }

    const eskiRasmlar = Array.isArray(oldingiTopshiriq?.rasmUrllar) ? oldingiTopshiriq.rasmUrllar : []
    const birlashganRasmlar = [...eskiRasmlar, ...yuklanganUrllar].slice(-20)

    const saqlangan = await prisma.$transaction(async (tx) => {
      const top = await tx.kursMasalaTopshiriq.upsert({
        where: { toplamId_userId: { toplamId: toplam.id, userId } },
        create: {
          toplamId: toplam.id,
          userId,
          rasmUrllar: birlashganRasmlar,
          ...natija.jami,
          holat: 'tekshirildi',
          providerMeta: saqlashMeta,
        },
        update: {
          rasmUrllar: birlashganRasmlar,
          ...natija.jami,
          holat: 'tekshirildi',
          providerMeta: saqlashMeta,
        },
      })

      for (const item of natija.natijalar) {
        await tx.kursMasalaNatija.upsert({
          where: { topshiriqId_raqam: { topshiriqId: top.id, raqam: item.raqam } },
          create: {
            topshiriqId: top.id,
            raqam: item.raqam,
            haqiqiyRaqam: item.haqiqiyRaqam,
            rang: item.rang,
            oqilganYechim: item.oqilganYechim,
            oqilganKalit: item.oqilganKalit,
            raqamAlmashgan: item.raqamAlmashgan,
            maydaXato: item.maydaXato,
            tavsif: item.tavsif,
          },
          update: {
            haqiqiyRaqam: item.haqiqiyRaqam,
            rang: item.rang,
            oqilganYechim: item.oqilganYechim,
            oqilganKalit: item.oqilganKalit,
            raqamAlmashgan: item.raqamAlmashgan,
            maydaXato: item.maydaXato,
            tavsif: item.tavsif,
          },
        })
      }

      return top
    })

    return NextResponse.json(
      {
        success: true,
        topshiriqId: saqlangan.id,
        jami: natija.jami,
        ogohlantirishlar,
      },
      { headers: ILOVA_ROBOTS_SARLAVHA },
    )
  } catch (e) {
    console.error('[ilova masala POST]', e)
    return NextResponse.json({ error: 'Daftarni tekshirishda xatolik yuz berdi' }, { status: 500, headers: ILOVA_ROBOTS_SARLAVHA })
  }
}
