// app/api/ilova/kurs/masala/route.js
// Bosqich 3 (v1): O'quvchi uchun himoyalangan masalalar PDF oqimi, daftar rasmlarini
// yuklab 5 rangli matritsada tekshirish, 1..10 namuna videosiga yo'naltirish va
// ogohlantirishdan keyin aynan o'sha masalaning daftar yechimini ochish API.
import { masalaQadamlar, masalaQayd, bahoTafsiloti, etirozYoz, etirozHolatlari } from '@/lib/ilova-masala-jurnal'
import crypto from 'node:crypto'
import { NextResponse } from 'next/server'
import { ilovaSessiyaOl } from '@/lib/ilova-sessiya'
import { prisma } from '@/lib/prisma'
import { ILOVA_ROBOTS_SARLAVHA } from '@/lib/ilova-kurs'
import { BEPUL_YOPILGAN_XABARLAR, ilovaFaqatBepulBosqichmi } from '@/lib/ilova-bepul'
import { kursAzolikHolati, kursZanjiriniYukle } from '@/lib/ilova-kurs-reyting'
import { rasmSehrliBaytTuri, xavfsizTashqiHttpsTekshir } from '@/lib/xavfsiz'
import { tezlikOshdimiDb } from '@/lib/tezlik-cheklov'
import { r2ImzolanganHavola, r2KonfigOl } from '@/lib/ilova-video'
import { omborRasminiYuklabOl, rasmOmborigaSaqla, kalitMos, savollarKalitXeshi } from '@/lib/ilova-masala-ombor'
import {
  daftarRasmlariniTekshir,
  foydalanuvchiMatniniTozala,
  MASALA_RANG,
  matritsaJamla,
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
// maxDuration (60s) dan biroz katta qulf muddati: ishlab turgan so'rov ustiga 2-so'rov tushib ketmaydi
const LOCK_TTL_MS = 65_000
const VISION_DEADLINE_MS = 40_000

const MAX_RASMLAR = 6
// Vercel Serverless Function qat'iy so'rov tanasi limiti = 4.5 MB; multipart sarlavhalar uchun zaxira bilan 4 MB
const MAX_RASM_BYTES = 4 * 1024 * 1024
const MAX_JAMI_BYTES = 4 * 1024 * 1024
const MAX_SOROV_CONTENT_LENGTH = Math.floor(4.4 * 1024 * 1024)
const MIN_RASM_BYTES = 1024
const MIME_EXT = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
}

function ixtiyoriyMetodOl(model, metodNomi) {
  try {
    const fn = model?.[metodNomi]
    return typeof fn === 'function' ? fn : null
  } catch {
    return null
  }
}

function kalitEskirgan(top, hash) {
  return Boolean(top && top.holat !== 'kutilmoqda' && top.providerMeta?.savollarHash &&
    !kalitMos(top.providerMeta.savollarHash, hash) &&
    [top.yashilSoni, top.binafshaSoni, top.sariqSoni, top.kulrangSoni].some(n => n > 0))
}

function kalitHaqidaJavob() {
  return NextResponse.json({ kod: 'KALIT', error: 'Javoblar yangilandi. Ustozdan daftaringizni qayta tekshirishni so‘rang.' },
    { status: 409, headers: ILOVA_ROBOTS_SARLAVHA })
}

function ommaviyTopshiriq(topshiriq) {
  if (!topshiriq) return null
  return {
    id: topshiriq.id,
    rasmUrllar: Array.isArray(topshiriq.rasmUrllar)
      ? topshiriq.rasmUrllar.map((_, idx) => `sahifa-${idx + 1}`)
      : [],
    yashilSoni: topshiriq.yashilSoni ?? 0,
    binafshaSoni: topshiriq.binafshaSoni ?? 0,
    kulrangSoni: topshiriq.kulrangSoni ?? 0,
    sariqSoni: topshiriq.sariqSoni ?? 0,
    qizilSoni: topshiriq.qizilSoni ?? 0,
    otdi: Boolean(topshiriq.otdi),
    holat: topshiriq.holat,
    updatedAt: topshiriq.updatedAt,
    ustozKorigi: topshiriq.holat === 'tekshirilmoqda' && Boolean(Object.keys(topshiriq.providerMeta?.farqlar || {}).length),
    sorovId: topshiriq.providerMeta?.sorovId || null,
    qaytaBetlar: topshiriq.providerMeta?.qaytaBetlar || [],
    band: Boolean(topshiriq.tekshiruvBoshlandiAt && Date.now() - new Date(topshiriq.tekshiruvBoshlandiAt).getTime() < LOCK_TTL_MS),
  }
}

function tozaMetaObyekti(meta) {
  if (!meta || typeof meta !== 'object') return {}
  const nusxa = { ...meta }
  delete nusxa.navbatRasmlar
  return nusxa
}

async function navbatgaSaqlaVaJavobBer({
  toplam,
  userId,
  hozirLock,
  joriyTopshiriq,
  oldingiMeta = {},
  savollarHash = '',
  sorovId,
  yangiRasmlar = [],
  korik = null,
  texnikSabab = 'Tekshiruvchi xizmat vaqtincha javob bermadi',
}) {
  const eskiNavbatHashSet = new Set(Array.isArray(oldingiMeta.navbatHashlar) ? oldingiMeta.navbatHashlar : [])
  const yuklanadiganlar = yangiRasmlar.filter((r) => !eskiNavbatHashSet.has(r.hash))
  const hozirMs = Date.now()
  const yangiUrllar = await Promise.all(
    yuklanadiganlar.map((r, i) =>
      rasmOmborigaSaqla({
        kalit: `ilova-kurs/daftarlar/${userId}_${hozirMs}_q${i}.${r.ext}`,
        buffer: r.buffer,
        mime: r.mimeType,
        zaxiraInline: true,
      }),
    ),
  )

  const eskiRasmlar = Array.isArray(joriyTopshiriq?.rasmUrllar) ? joriyTopshiriq.rasmUrllar : []
  const birlashganRasmlar = [...eskiRasmlar, ...yangiUrllar].slice(-20)
  const eskiNavbatSoni =
    Number(oldingiMeta.navbatRasmSoni) ||
    (Array.isArray(oldingiMeta.navbatRasmlar) ? oldingiMeta.navbatRasmlar.length : 0)
  const navbatRasmSoni = Math.min(
    birlashganRasmlar.length,
    Math.min(12, Math.max(1, eskiNavbatSoni + yangiUrllar.length)),
  )
  const navbatHashlar = Array.from(
    new Set([...eskiNavbatHashSet, ...yangiRasmlar.map((r) => r.hash)]),
  ).slice(-300)
  const avvalOtdiQiymat = Boolean(
    joriyTopshiriq?.otdi || joriyTopshiriq?.avvalOtdi || oldingiMeta.avvalOtdi,
  )

  // providerMeta ichida rasm URL/base64 saqlanmaydi (/holat so'rovi yengil ishlashi uchun faqat sanoq saqlanadi)
  const navbatMeta = {
    ...tozaMetaObyekti(oldingiMeta),
    savollarHash,
    avvalOtdi: avvalOtdiQiymat,
    arxivQisqargan: Boolean(oldingiMeta.arxivQisqargan || eskiRasmlar.length + yangiUrllar.length > 20),
    rasmSoni: birlashganRasmlar.length,
    sorovId,
    qaytaBetlar: [],
    farqlar: korik?.farqlar || {},
    taklif: korik?.taklif || {},
    noaniqRaqamlar: korik?.noaniqRaqamlar || [],
    oxirgiBetlar: Object.fromEntries(Object.entries(korik?.masalaBetlari || {})
      .filter(([,bet]) => bet > 0 && bet <= navbatRasmSoni)
      .map(([n,bet]) => [n,birlashganRasmlar.length-navbatRasmSoni+Number(bet)])),
    navbatda: true,
    navbatSababi: String(texnikSabab || 'Tekshiruvchi xizmat vaqtincha javob bermadi').slice(0, 400),
    navbatVaqt: new Date().toISOString(),
    navbatRasmSoni,
    navbatHashlar,
  }

  const yangiMa = {
    rasmUrllar: birlashganRasmlar,
    ...(avvalOtdiQiymat ? { avvalOtdi: true } : {}),
    holat: 'tekshirilmoqda',
    tekshiruvBoshlandiAt: null,
    providerMeta: navbatMeta,
  }

  let saqlanganTop = null
  const topUpdateMany = ixtiyoriyMetodOl(prisma.kursMasalaTopshiriq, 'updateMany')
  const topFindUnique = ixtiyoriyMetodOl(prisma.kursMasalaTopshiriq, 'findUnique')
  if (topUpdateMany) {
    const cas = await topUpdateMany({
      where: {
        toplamId: toplam.id,
        userId,
        tekshiruvBoshlandiAt: hozirLock,
      },
      data: yangiMa,
    })
    if (cas.count !== 1) {
      return NextResponse.json(
        { error: 'Daftaringiz hozir tekshirilmoqda — bir necha soniya kuting.' },
        { status: 409, headers: ILOVA_ROBOTS_SARLAVHA },
      )
    }
    saqlanganTop =
      (topFindUnique &&
        (await topFindUnique({
          where: { toplamId_userId: { toplamId: toplam.id, userId } },
        }))) || {
        ...(joriyTopshiriq || {}),
        toplamId: toplam.id,
        userId,
        ...yangiMa,
        updatedAt: new Date(),
      }
  } else {
    saqlanganTop = await prisma.kursMasalaTopshiriq.upsert({
      where: { toplamId_userId: { toplamId: toplam.id, userId } },
      create: {
        toplamId: toplam.id,
        userId,
        qizilSoni: Math.max(1, toplam.masalalar?.length || toplam.masalaSoni || 30),
        ...yangiMa,
      },
      update: yangiMa,
    })
  }

  await masalaQayd(userId, toplam, 'Daftar navbatga olindi', { topshiriqId: saqlanganTop.id, soni: yangiUrllar.length })
  return NextResponse.json(
    {
      success: true,
      navbatda: true,
      topshiriq: ommaviyTopshiriq(saqlanganTop),
      natijalar: Array.isArray(joriyTopshiriq?.natijalar) ? joriyTopshiriq.natijalar : [],
      jami: null,
      ogohlantirishlar: [],
    },
    { headers: ILOVA_ROBOTS_SARLAVHA },
  )
}

async function namunaVideoXaritasiOl(kursId, darsRaqam, usulVaqtKodlari = [], toplamNomi = '') {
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
  const isMaxsus = /maxsus/i.test(toplamNomi || '')
  const mosMaxsusmi = (v) => /maxsus/i.test(v.nomi || '') || Number(v.turRaqami) === 2
  const mosDarsVideolari = darsVideolari.filter((v) => mosMaxsusmi(v) === isMaxsus)
  const tanlovVideolar = mosDarsVideolari.length > 0 ? mosDarsVideolari : darsVideolari
  // Bitta uzun masala videosi yuklanganda (turRaqami = 0 yoki darsda yagona usul videosi) barcha 1..10 usullar shu videoga bog'lanadi
  const umumiyDarsVideo =
    tanlovVideolar.find((v) => v.turRaqami === 0) ||
    (tanlovVideolar.length === 1 ? tanlovVideolar[0] : tanlovVideolar.find((v) => v.turRaqami === 1) || tanlovVideolar[0] || null)

  const turVideoMap = new Map()
  for (const v of tanlovVideolar) {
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
      const aniqDarsKlipsi = tanlovVideolar.length > 1 ? tanlovVideolar.find((v) => Number(v.turRaqami) === raq) : null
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
    const session = await ilovaSessiyaOl(request)
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Kirish talab qilinadi' }, { status: 401, headers: ILOVA_ROBOTS_SARLAVHA })
    }
    if (ilovaFaqatBepulBosqichmi()) {
      return NextResponse.json({ error: BEPUL_YOPILGAN_XABARLAR.masala }, { status: 403, headers: ILOVA_ROBOTS_SARLAVHA })
    }

    const url = new URL(request.url)
    const toplamId = (url.searchParams.get('toplamId') || '').trim()
    const stream = url.searchParams.get('stream') === '1'
    if (!toplamId) {
      return NextResponse.json({ error: 'To‘plam ID ko‘rsatilmagan' }, { status: 400, headers: ILOVA_ROBOTS_SARLAVHA })
    }

    const [dbUser, toplam] = await Promise.all([
      prisma.user.findUnique({ where: { id: session.user.id }, select: { id: true, role: true, isBanned: true } }),
      prisma.kursMasalaToplam.findUnique({
        where: { id: toplamId },
        include: {
          masalalar: { orderBy: { raqam: 'asc' } },
        },
      }),
    ])

    if (!dbUser || dbUser.isBanned) {
      return NextResponse.json({ error: 'Hisobingiz bloklangan' }, { status: 403, headers: ILOVA_ROBOTS_SARLAVHA })
    }
    const azolik = await kursAzolikHolati(dbUser.id, dbUser.role || session.user.role)

    const ruxsatXato = await masalaRuxsatTekshir({ toplam, azolik, userId: dbUser.id })
    if (ruxsatXato) return ruxsatXato

    if (stream) {
      if (!toplam.pdfUrl) {
        return NextResponse.json({ error: 'PDF fayl yuklanmagan' }, { status: 404, headers: ILOVA_ROBOTS_SARLAVHA })
      }
      let manbaUrl = toplam.pdfUrl
      if (manbaUrl.startsWith('r2://')) {
        if (!r2KonfigOl().tayyor) {
          return NextResponse.json(
            { error: 'PDF fayl ombori vaqtincha sozlanmagan' },
            { status: 503, headers: ILOVA_ROBOTS_SARLAVHA },
          )
        }
        manbaUrl = r2ImzolanganHavola({ method: 'GET', kalit: manbaUrl.slice(5), muddatSoniya: 300 })
      } else {
        const tek = await xavfsizTashqiHttpsTekshir(manbaUrl)
        if (!tek.ok) {
          return NextResponse.json({ error: 'PDF fayl manzili xavfsiz emas' }, { status: 400, headers: ILOVA_ROBOTS_SARLAVHA })
        }
        manbaUrl = tek.url
      }
      const pdfCtrl = new AbortController()
      const pdfTimer = setTimeout(() => pdfCtrl.abort(), 25000)
      const reqRange = request.headers.get('range') || ''
      try {
        const pdfRes = await fetch(manbaUrl, {
          cache: 'no-store',
          redirect: 'error',
          signal: pdfCtrl.signal,
          ...(reqRange ? { headers: { Range: reqRange } } : {}),
        })
        if (!pdfRes.ok && pdfRes.status !== 206) {
          return NextResponse.json({ error: 'PDF faylni yuklab bo‘lmadi' }, { status: 502, headers: ILOVA_ROBOTS_SARLAVHA })
        }
        const baseHeaders = {
          'Content-Type': 'application/pdf',
          'Content-Disposition': 'inline',
          'Accept-Ranges': 'bytes',
          'X-Content-Type-Options': 'nosniff',
          ...ILOVA_ROBOTS_SARLAVHA,
        }
        if (pdfRes.status === 206) {
          const contentRange = pdfRes.headers.get('content-range')
          const contentLength = pdfRes.headers.get('content-length')
          return new NextResponse(pdfRes.body, {
            status: 206,
            headers: {
              ...baseHeaders,
              ...(contentRange ? { 'Content-Range': contentRange } : {}),
              ...(contentLength ? { 'Content-Length': contentLength } : {}),
            },
          })
        }
        const contentLength = pdfRes.headers.get('content-length')
        const clNum = Number(contentLength) || 0
        // Oddiy (Range yo'q) yoki 4MB dan katta fayllarda Node RAM ga buferlamasdan to'g'ridan-to'g'ri oqimlaymiz
        if (!reqRange || !/^bytes=\d*-\d*$/i.test(reqRange) || clNum > 4 * 1024 * 1024) {
          return new NextResponse(pdfRes.body, {
            status: 200,
            headers: {
              ...baseHeaders,
              ...(contentLength ? { 'Content-Length': contentLength } : {}),
            },
          })
        }
        const bytes = await pdfRes.arrayBuffer()
        const buf = Buffer.from(bytes)
        const total = buf.length
        const m = reqRange.match(/^bytes=(\d*)-(\d*)$/i)
        let start = m?.[1] ? parseInt(m[1], 10) : 0
        let end = m?.[2] ? Math.min(total - 1, parseInt(m[2], 10)) : total - 1
        if (!m?.[1] && m?.[2]) {
          const suffix = parseInt(m[2], 10)
          start = Math.max(0, total - suffix)
          end = total - 1
        }
        if (start >= total || start > end) {
          return new NextResponse(null, {
            status: 416,
            headers: { ...baseHeaders, 'Content-Range': `bytes */${total}` },
          })
        }
        const slice = buf.subarray(start, end + 1)
        return new NextResponse(slice, {
          status: 206,
          headers: {
            ...baseHeaders,
            'Content-Range': `bytes ${start}-${end}/${total}`,
            'Content-Length': String(slice.length),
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
      namunaVideoXaritasiOl(toplam.kursId, toplam.darsRaqam, toplam.usulVaqtKodlari, toplam.nomi),
    ])

    const natijaByRaqam = new Map((topshiriq?.natijalar || []).map((n) => [n.raqam, n]))

    const murojaatlar = await etirozHolatlari(session.user.id, topshiriq)
    const masalalarRoyxati = toplam.masalalar.map((s) => {
      const n = natijaByRaqam.get(s.raqam)
      const video = videoMap.olish(s.usulRaqami)
      const yechimKorildi = Boolean(n?.yechimKorildi || n?.yechimKorilganAt)
      const daftarYechimiBor = Boolean(s.daftarYechimRasmUrl || s.daftarYechimMatn)
      const effektRang = n
        ? n.yechimKorildi && n.rang === MASALA_RANG.YASHIL
          ? MASALA_RANG.BINAFSHA
          : n.rang
        : MASALA_RANG.QIZIL
      return {
        raqam: s.raqam,
        usulRaqami: s.usulRaqami,
        etirozHolati: murojaatlar.get(s.raqam) || null,
        urinishSoni: topshiriq?.providerMeta?.urinishlar?.[s.raqam] ?? (effektRang === MASALA_RANG.QIZIL ? 0 : 1),
        namunaVideo: video,
        namunaMasalasi: s.namunaMasalasi || null,
        rang: effektRang || MASALA_RANG.QIZIL,
        raqamAlmashgan: Boolean(n?.raqamAlmashgan),
        oqilganYechim: n?.oqilganYechim || null,
        oqilganKalit: n?.oqilganKalit || null,
        maydaXato: foydalanuvchiMatniniTozala(n?.maydaXato, null),
        tavsif: foydalanuvchiMatniniTozala(
          n?.tavsif,
          n ? 'Yechim tekshirildi.' : `${s.raqam}-masala daftar rasmlarida topilmadi.`,
        ),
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
        topshiriq: topshiriq ? {
          ...ommaviyTopshiriq(topshiriq),
          kalitEskirgan: kalitEskirgan(topshiriq, savollarKalitXeshi(toplam.masalalar)),
        } : null,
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
    const session = await ilovaSessiyaOl(request)
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Kirish talab qilinadi' }, { status: 401, headers: ILOVA_ROBOTS_SARLAVHA })
    }
    if (ilovaFaqatBepulBosqichmi()) {
      return NextResponse.json({ error: BEPUL_YOPILGAN_XABARLAR.masala }, { status: 403, headers: ILOVA_ROBOTS_SARLAVHA })
    }

    const userId = session.user.id
    const dbUser = await prisma.user.findUnique({ where: { id: userId }, select: { id: true, role: true, isBanned: true } })
    if (!dbUser || dbUser.isBanned) {
      return NextResponse.json({ error: 'Hisobingiz bloklangan' }, { status: 403, headers: ILOVA_ROBOTS_SARLAVHA })
    }
    const azolik = await kursAzolikHolati(userId, dbUser.role || session.user.role)
    const ct = request.headers.get('content-type') || ''

    // 1. Ogohlantirish tasdiqlangach aynan bitta masalaning daftar yechimini ochish
    if (!ct.includes('multipart/form-data')) {
      const body = await request.json().catch(() => ({}))
      if (body.amal === 'qadamlar' || body.amal === 'etiroz') {
        const toplamId = String(body.toplamId || '').trim()
        if (!toplamId || !ct.includes('application/json')) return NextResponse.json({ success: false }, { status: 400 })
        const toplam = await prisma.kursMasalaToplam.findUnique({ where: { id: toplamId } })
        const xato = await masalaRuxsatTekshir({ toplam, azolik, userId })
        if (xato) return xato
        const qadam = body.amal === 'qadamlar'
        const limit = await tezlikOshdimiDb('masala-' + body.amal + ':' + userId,
          [{ soni: qadam ? 40 : 10, oynaMs: 60000, xabar: 'Biroz kuting.' }], prisma)
        if (limit) return NextResponse.json({ success: false }, { status: 429 })
        if (qadam) {
          const success = await masalaQadamlar(userId, toplam, body.qatorlar)
          return NextResponse.json({ success }, { status: success ? 200 : 400 })
        }
        if (!Number.isSafeInteger(body.raqam) || body.raqam < 1) return NextResponse.json({ success: false }, { status: 400 })
        const top = await prisma.kursMasalaTopshiriq.findUnique({
          where: { toplamId_userId: { toplamId, userId } },
          select: { id: true, holat: true, providerMeta: true, natijalar: { where: { raqam: body.raqam } } },
        })
        if (!top || top.id !== body.topshiriqId || (top.providerMeta?.sorovId || null) !== (body.sorovId || null) ||
            top.natijalar?.[0]?.rang !== body.rang) return NextResponse.json({ success: false }, { status: 409 })
        const etiroz = await etirozYoz(userId, toplam, top, body.raqam, body.sabab)
        if (!etiroz) return NextResponse.json({ success: false }, { status: 400 })
        return NextResponse.json({ success: true, holat: etiroz.holat })
      }
      if (body.amal === 'yechim_och') {
        const toplamId = String(body.toplamId || '').trim()
        const raqam = Math.floor(Number(body.raqam) || 0)
        if (!toplamId || raqam <= 0) {
          return NextResponse.json({ error: 'To‘plam va masala raqami kerak' }, { status: 400, headers: ILOVA_ROBOTS_SARLAVHA })
        }

        const [toplam, savol, mavjudTopshiriq] = await Promise.all([
          prisma.kursMasalaToplam.findUnique({ where: { id: toplamId }, include: { masalalar: { orderBy: { raqam: 'asc' } } } }),
          prisma.kursMasalaSavol.findUnique({ where: { toplamId_raqam: { toplamId, raqam } } }),
          prisma.kursMasalaTopshiriq.findUnique({
            where: { toplamId_userId: { toplamId, userId } },
            select: {
              id: true,
              holat: true,
              providerMeta: true,
              yashilSoni: true,
              binafshaSoni: true,
              kulrangSoni: true,
              sariqSoni: true,
              qizilSoni: true,
              otdi: true,
              avvalOtdi: true,
              updatedAt: true,
              tekshiruvBoshlandiAt: true,
              natijalar: { where: { raqam }, select: { raqam: true, rang: true, yechimKorildi: true } },
            },
          }),
        ])
        if (!savol) {
          return NextResponse.json({ error: 'Masala topilmadi' }, { status: 404, headers: ILOVA_ROBOTS_SARLAVHA })
        }
        const ruxsatXato = await masalaRuxsatTekshir({ toplam, azolik, userId })
        if (ruxsatXato) return ruxsatXato

        if (
          mavjudTopshiriq?.tekshiruvBoshlandiAt &&
          Date.now() - new Date(mavjudTopshiriq.tekshiruvBoshlandiAt).getTime() < LOCK_TTL_MS
        ) {
          return NextResponse.json(
            { error: 'Daftaringiz hozir tekshirilmoqda — yakunlanishini kuting.' },
            { status: 409, headers: ILOVA_ROBOTS_SARLAVHA },
          )
        }

        if (kalitEskirgan(mavjudTopshiriq, savollarKalitXeshi(toplam.masalalar))) return kalitHaqidaJavob()
        const avvalgiNatija =
          mavjudTopshiriq?.natijalar?.find((x) => x.raqam == null || Number(x.raqam) === raqam) ||
          mavjudTopshiriq?.natijalar?.[0] ||
          null

        if (!azolik.adminmi) {
          if (mavjudTopshiriq?.holat === 'tekshirilmoqda') {
            return NextResponse.json(
              { error: 'Daftaringiz hozir tekshirilmoqda — xulosa chiqqach yechimni ko‘rishingiz mumkin.' },
              { status: 409, headers: ILOVA_ROBOTS_SARLAVHA },
            )
          }
          if (!mavjudTopshiriq || mavjudTopshiriq.holat !== 'tekshirildi') {
            return NextResponse.json(
              { error: 'Avval daftaringizdagi yechim rasmini yuklab tekshirtiring — tayyor yechim shundan keyin ochiladi.' },
              { status: 403, headers: ILOVA_ROBOTS_SARLAVHA },
            )
          }
          const urinibKorganmi =
            avvalgiNatija &&
            [MASALA_RANG.SARIQ, MASALA_RANG.KULRANG, MASALA_RANG.BINAFSHA, MASALA_RANG.YASHIL].includes(avvalgiNatija.rang)
          if (!urinibKorganmi && !avvalgiNatija?.yechimKorildi) {
            return NextResponse.json(
              { error: 'Bu masalani daftarga urinib yuklaganingizdan keyingina yechimni ochishingiz mumkin.' },
              { status: 403, headers: ILOVA_ROBOTS_SARLAVHA },
            )
          }
        }

        const mustaqil = avvalgiNatija?.rang === MASALA_RANG.YASHIL && !avvalgiNatija.yechimKorildi
        const soni = mavjudTopshiriq?.providerMeta?.urinishlar?.[raqam] ?? 1
        if (!azolik.adminmi && !mustaqil && !avvalgiNatija?.yechimKorildi && soni < 3) {
          return NextResponse.json({ error: 'Avval uch marta mustaqil urinib ko‘ring.', kod: 'URINISH' }, { status: 403 })
        }

        if (!savol.daftarYechimRasmUrl && !savol.daftarYechimMatn?.trim()) {
          return NextResponse.json({ error: 'Bu masala uchun tayyor yechim hali qo‘shilmagan.' }, { status: 404 })
        }

        // Hisoblagich va yechimni ko‘rish belgisi birgalikda saqlanadi.
        await prisma.$transaction(async tx => {
          const topshiriq = mavjudTopshiriq
            ? await tx.kursMasalaTopshiriq.update({
                where: {
                  id: mavjudTopshiriq.id,
                  updatedAt: mavjudTopshiriq.updatedAt,
                  tekshiruvBoshlandiAt: mavjudTopshiriq.tekshiruvBoshlandiAt ?? null,
                },
                data: { updatedAt: new Date(Math.max(Date.now(), Number(mavjudTopshiriq.updatedAt || 0) + 1)) },
              })
            : await tx.kursMasalaTopshiriq.create({ data: { toplamId, userId, qizilSoni: toplam.masalaSoni || 30 } })
          const korilganVaqt = new Date()
          await tx.kursMasalaNatija.upsert({
            where: { topshiriqId_raqam: { topshiriqId: topshiriq.id, raqam } },
            create: {
              topshiriqId: topshiriq.id,
              raqam,
              rang: MASALA_RANG.QIZIL,
              yechimKorildi: true,
              yechimKorilganAt: korilganVaqt,
            },
            update: {
              // Mustaqil bajarilgandan keyingi ko‘rish faqat vaqt bilan belgilanadi.
              yechimKorildi: !mustaqil,
              yechimKorilganAt: korilganVaqt,
            },
          })
        })

        await masalaQayd(userId, toplam, mustaqil ? 'Mustaqil javobni yechim bilan solishtirdi' : 'Tayyor yechim ochildi',
          { topshiriqId: mavjudTopshiriq?.id || null, raqam })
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
          const chekXato = await tezlikOshdimiDb(`masala-qayta:${userId}`, QAYTA_YECHISH_TEZLIK, prisma)
          if (chekXato) {
            return NextResponse.json({ error: chekXato }, { status: 429, headers: ILOVA_ROBOTS_SARLAVHA })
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
        if (
          mavjud?.tekshiruvBoshlandiAt &&
          Date.now() - new Date(mavjud.tekshiruvBoshlandiAt).getTime() < LOCK_TTL_MS
        ) {
          return NextResponse.json(
            { error: 'Daftaringiz hozir tekshirilmoqda — yakunlanishini kuting.' },
            { status: 409, headers: ILOVA_ROBOTS_SARLAVHA },
          )
        }
        const jamiMasala = Math.max(1, toplam._count?.masalalar || toplam.masalaSoni || 30)
        const tozalashKerak =
          mavjud &&
          (mavjud.holat === 'tekshirildi' ||
            mavjud.holat === 'tekshirilmoqda' ||
            mavjud.otdi ||
            (mavjud.yashilSoni || 0) > 0 ||
            (mavjud.binafshaSoni || 0) > 0 ||
            (mavjud.kulrangSoni || 0) > 0 ||
            (mavjud.sariqSoni || 0) > 0 ||
            (Array.isArray(mavjud.rasmUrllar) && mavjud.rasmUrllar.length > 0))
        if (tozalashKerak) {
          const eskiMeta = tozaMetaObyekti(mavjud.providerMeta)
          await prisma.$transaction([
            prisma.kursMasalaNatija.updateMany({
              where: { topshiriqId: mavjud.id, yechimKorilganAt: { not: null } },
              data: { yechimKorildi: true },
            }),
            prisma.kursMasalaNatija.deleteMany({
              where: { topshiriqId: mavjud.id, yechimKorildi: false },
            }),
            prisma.kursMasalaNatija.updateMany({
              where: { topshiriqId: mavjud.id, yechimKorildi: true },
              data: {
                rang: MASALA_RANG.QIZIL,
                oqilganYechim: null,
                oqilganKalit: null,
                raqamAlmashgan: false,
                maydaXato: null,
                tavsif: null,
              },
            }),
            prisma.kursMasalaTopshiriq.update({
              where: { id: mavjud.id, updatedAt: mavjud.updatedAt, tekshiruvBoshlandiAt: mavjud.tekshiruvBoshlandiAt ?? null },
              data: {
                rasmUrllar: [],
                yashilSoni: 0,
                binafshaSoni: 0,
                kulrangSoni: 0,
                sariqSoni: 0,
                qizilSoni: jamiMasala,
                otdi: false,
                tekshiruvBoshlandiAt: null,
                ...(mavjud.otdi || mavjud.avvalOtdi || eskiMeta.avvalOtdi ? { avvalOtdi: true } : {}),
                holat: 'kutilmoqda',
                providerMeta: {
                  ...eskiMeta,
                  avvalOtdi: Boolean(mavjud.otdi || mavjud.avvalOtdi || eskiMeta.avvalOtdi),
                  arxivQisqargan: false,
                  rasmSoni: 0,
                  urinishlar: {}, farqlar: {}, taklif: {}, noaniqRaqamlar: [], oxirgiBetlar: {},
                  tekshirilganVaqt: null,
                  savollarHash: null,
                  sorovId: null,
                  qaytaBetlar: [],
                  yuklanganHashlar: [],
                  navbatda: false,
                  navbatSababi: null,
                  navbatVaqt: null,
                  navbatRasmSoni: 0,
                  navbatHashlar: [],
                  qaytaUrinishSoni: (Number(eskiMeta.qaytaUrinishSoni) || 0) + 1,
                  oxirgiQaytaBoshlanganAt: new Date().toISOString(),
                },
              },
            }),
          ])
        }

        if (tozalashKerak) await masalaQayd(userId, toplam, 'Daftar noldan boshlandi', { topshiriqId: mavjud.id })
        return NextResponse.json({ success: true, qaytaBoshlandi: true }, { headers: ILOVA_ROBOTS_SARLAVHA })
      }

      return NextResponse.json({ error: 'Noma’lum amal' }, { status: 400, headers: ILOVA_ROBOTS_SARLAVHA })
    }

    // 2. Ko'p sahifali daftar rasmlarini yuklash va v1 tekshiruvidan o'tkazish
    const contentLen = Number(request.headers.get('content-length') || 0)
    if (Number.isFinite(contentLen) && contentLen > MAX_SOROV_CONTENT_LENGTH) {
      return NextResponse.json(
        { error: 'Yuklangan rasmlar umumiy hajmi 4 MB dan oshmasligi kerak. Sahifalarni bo‘lib yuboring.' },
        { status: 413, headers: ILOVA_ROBOTS_SARLAVHA },
      )
    }

    let fd
    try {
      fd = await request.formData()
    } catch {
      return NextResponse.json(
        { error: 'Yuklangan ma’lumot buzilgan yoki uzilib qoldi — rasmlarni qayta tanlab yuboring.' },
        { status: 400, headers: ILOVA_ROBOTS_SARLAVHA },
      )
    }
    const toplamId = String(fd.get('toplamId') || '').trim()
    const belgi = String(request.headers.get('x-daftar-id') || '')
    const sorovId = /^[a-f0-9-]{32,36}$/i.test(belgi) ? belgi : null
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
    const kalitlarTayyor = Array.isArray(toplam.masalalar) && toplam.masalalar.length > 0

    const partiyaRasmlar = []
    const partiyaHashSet = new Set()
    let ichkiDublikatSoni = 0
    let jamiBayt = 0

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
          { error: `${i + 1}-rasm hajmi 4 MB dan oshmasligi kerak.` },
          { status: 413, headers: ILOVA_ROBOTS_SARLAVHA },
        )
      }
      jamiBayt += f.size
      if (jamiBayt > MAX_JAMI_BYTES) {
        return NextResponse.json(
          { error: 'Yuklangan rasmlar umumiy hajmi 4 MB dan oshmasligi kerak. Sahifalarni bo‘lib yuboring.' },
          { status: 413, headers: ILOVA_ROBOTS_SARLAVHA },
        )
      }
      const buffer = Buffer.from(await f.arrayBuffer())
      if (buffer.length < MIN_RASM_BYTES) {
        return NextResponse.json(
          { error: `${i + 1}-rasm juda kichik yoki bo‘sh fayl — aniq rasm yuklang.` },
          { status: 400, headers: ILOVA_ROBOTS_SARLAVHA },
        )
      }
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
      partiyaRasmlar.push({ buffer, mimeType: mime, ext, hash, bet: i + 1 })
    }

    if (partiyaRasmlar.length === 0) {
      return NextResponse.json(
        { error: 'Bir xil rasm qayta tanlangan — har xil sahifalarni yuklang.' },
        { status: 409, headers: ILOVA_ROBOTS_SARLAVHA },
      )
    }

    const oldingiTopshiriq = await prisma.kursMasalaTopshiriq.findUnique({
      where: { toplamId_userId: { toplamId: toplam.id, userId } },
      include: { natijalar: true },
    })

    const savollarHash = savollarKalitXeshi(toplam.masalalar)
    const eskirganmi = (vaqt) =>
      !vaqt || Date.now() - new Date(vaqt).getTime() >= LOCK_TTL_MS

    // Faol qulf bo'lsa tezlik limitini kuydirmasdan darhol 409 qaytaramiz
    if (oldingiTopshiriq?.tekshiruvBoshlandiAt && !eskirganmi(oldingiTopshiriq.tekshiruvBoshlandiAt)) {
      return NextResponse.json(
        { error: 'Daftaringiz hozir tekshirilmoqda — bir necha soniya kuting.' },
        { status: 409, headers: ILOVA_ROBOTS_SARLAVHA },
      )
    }

    // Qulf olishdan oldingi tezkor dublikat va 7s cooldown tekshiruvi
    if (kalitEskirgan(oldingiTopshiriq, savollarHash)) return kalitHaqidaJavob()
    const dastlabkiMeta =
      oldingiTopshiriq?.providerMeta && typeof oldingiTopshiriq.providerMeta === 'object'
        ? oldingiTopshiriq.providerMeta
        : {}
    const dastlabkiHashSet = new Set(
      kalitMos(dastlabkiMeta.savollarHash, savollarHash) && Array.isArray(dastlabkiMeta.yuklanganHashlar)
        ? dastlabkiMeta.yuklanganHashlar
        : [],
    )
    if (partiyaRasmlar.every((r) => dastlabkiHashSet.has(r.hash))) {
      return NextResponse.json(
        {
          error:
            'Bu rasm(lar) avval tekshirilgan! Agar daftarga o‘zgartirish kiritgan bo‘lsangiz, yangi rasmga olib yuklang.',
        },
        { status: 409, headers: ILOVA_ROBOTS_SARLAVHA },
      )
    }
    if (!azolik.adminmi) {
      const oxirgiMs = Date.parse(String(dastlabkiMeta.tekshirilganVaqt || ''))
      if (Number.isFinite(oxirgiMs) && Date.now() - oxirgiMs < TEKSHIRUV_COOLDOWN_MS) {
        return NextResponse.json(
          { error: 'Oldingi tekshiruv hozirgina yakunlandi — 7 soniyadan keyin qayta yuboring.' },
          { status: 429, headers: ILOVA_ROBOTS_SARLAVHA },
        )
      }
    }

    // Atomik qulf olish (LOCK_TTL_MS = 65s > maxDuration = 60s). Parallel 2-so'rov tezlik kvotasini sarflamay 409 oladi.
    const lockCutoff = new Date(Date.now() - LOCK_TTL_MS)
    const hozirLock = new Date()
    let yaratilganTopshiriq = null
    if (oldingiTopshiriq) {
      const lock = await prisma.kursMasalaTopshiriq.updateMany({
        where: {
          id: oldingiTopshiriq.id,
          OR: [{ tekshiruvBoshlandiAt: null }, { tekshiruvBoshlandiAt: { lt: lockCutoff } }],
        },
        data: { tekshiruvBoshlandiAt: hozirLock },
      })
      if (lock.count !== 1) {
        return NextResponse.json(
          { error: 'Daftaringiz hozir tekshirilmoqda — bir necha soniya kuting.' },
          { status: 409, headers: ILOVA_ROBOTS_SARLAVHA },
        )
      }
    } else {
      try {
        yaratilganTopshiriq = await prisma.kursMasalaTopshiriq.create({
          data: {
            toplamId: toplam.id,
            userId,
            rasmUrllar: [],
            qizilSoni: Math.max(1, toplam.masalalar?.length || toplam.masalaSoni || 30),
            holat: 'kutilmoqda',
            tekshiruvBoshlandiAt: hozirLock,
          },
        })
      } catch (e) {
        if (e?.code === 'P2002') {
          return NextResponse.json(
            { error: 'Daftaringiz hozir tekshirilmoqda — bir necha soniya kuting.' },
            { status: 409, headers: ILOVA_ROBOTS_SARLAVHA },
          )
        }
        throw e
      }
    }

    try {
      // Qulf qo'lga kiritilgandan keyin eng yangi topshiriq holatini o'qiymiz (eskirgan qulf perexvatida natija yo'qolmasligi uchun)
      const joriyTopshiriq =
        (oldingiTopshiriq
          ? await prisma.kursMasalaTopshiriq
              .findUnique({
                where: { toplamId_userId: { toplamId: toplam.id, userId } },
                include: { natijalar: true },
              })
          : null) ||
        yaratilganTopshiriq

      if (!joriyTopshiriq) return NextResponse.json({ kod: 'YANGILANDI', error: 'Daftar holatini yangilang.' }, { status: 409 })
      const oldingiMeta =
        joriyTopshiriq?.providerMeta && typeof joriyTopshiriq.providerMeta === 'object'
          ? joriyTopshiriq.providerMeta
          : {}
      if (kalitEskirgan(joriyTopshiriq, savollarHash)) return kalitHaqidaJavob()
      const eskiSavollarHash = String(oldingiMeta.savollarHash || '')
      const eskiHashlarSet = new Set(
        kalitMos(eskiSavollarHash, savollarHash) && Array.isArray(oldingiMeta.yuklanganHashlar)
          ? oldingiMeta.yuklanganHashlar
          : [],
      )

      const navbatda = joriyTopshiriq?.holat === 'tekshirilmoqda'
      const navbatSoni = navbatda ? Number(oldingiMeta.navbatRasmSoni) || oldingiMeta.navbatRasmlar?.length || 0 : 0
      const navbatHash = new Set(navbatda && Array.isArray(oldingiMeta.navbatHashlar) ? oldingiMeta.navbatHashlar : [])
      const kutish = () => NextResponse.json({
        kod: 'NAVBAT', error: 'Oldingi sahifalar navbatda. Ularning natijasi chiqqach, yangi sahifalarni yuboring.',
      }, { status: 409, headers: ILOVA_ROBOTS_SARLAVHA })
      if (navbatda && Object.keys(oldingiMeta.farqlar || {}).length) return kutish()
      if (navbatda && (!navbatSoni || partiyaRasmlar.some(r => navbatHash.has(r.hash)))) return kutish()
      const tekshirilganRasmlar = []
      let avvalYuklanganSoni = 0
      for (const r of partiyaRasmlar) {
        if (eskiHashlarSet.has(r.hash)) {
          avvalYuklanganSoni += 1
          continue
        }
        tekshirilganRasmlar.push(r)
      }

      if (navbatSoni + tekshirilganRasmlar.length > MAX_RASMLAR) return kutish()
      if (tekshirilganRasmlar.length === 0) {
        return NextResponse.json(
          {
            error:
              'Bu rasm(lar) avval tekshirilgan! Agar daftarga o‘zgartirish kiritgan bo‘lsangiz, yangi rasmga olib yuklang.',
          },
          { status: 409, headers: ILOVA_ROBOTS_SARLAVHA },
        )
      }

      if (!azolik.adminmi) {
        const oxirgiTekshiruvMs = Date.parse(String(oldingiMeta.tekshirilganVaqt || ''))
        if (Number.isFinite(oxirgiTekshiruvMs) && Date.now() - oxirgiTekshiruvMs < TEKSHIRUV_COOLDOWN_MS) {
          return NextResponse.json(
            { error: 'Oldingi tekshiruv hozirgina yakunlandi — 7 soniyadan keyin qayta yuboring.' },
            { status: 429, headers: ILOVA_ROBOTS_SARLAVHA },
          )
        }
        const cheklovXabar = await tezlikOshdimiDb(`masala:${userId}`, MASALA_TEZLIK_QOIDASI, prisma)
        if (cheklovXabar) {
          return NextResponse.json({ error: cheklovXabar }, { status: 429, headers: ILOVA_ROBOTS_SARLAVHA })
        }
      }

      if (!kalitlarTayyor) {
        return await navbatgaSaqlaVaJavobBer({
          toplam,
          userId,
          hozirLock,
          joriyTopshiriq,
          oldingiMeta,
          savollarHash,
          sorovId,
          yangiRasmlar: tekshirilganRasmlar,
          texnikSabab: 'To‘plamga hali masala kalitlari kiritilmagan',
        })
      }

      // Avval navbatda (tekshirilmoqda) qolgan betlar bo'lsa, rasmUrllar oxiridan o'qib yangi betlar bilan birga tekshiramiz
      const mavjudRasmUrllar = Array.isArray(joriyTopshiriq?.rasmUrllar) ? joriyTopshiriq.rasmUrllar : []
      const eskiNavbatSoni =
        Number(oldingiMeta.navbatRasmSoni) ||
        (Array.isArray(oldingiMeta.navbatRasmlar) ? oldingiMeta.navbatRasmlar.length : 0)
      const xomNavbatUrllar =
        joriyTopshiriq?.holat === 'tekshirilmoqda' && eskiNavbatSoni > 0
          ? mavjudRasmUrllar.length > 0
            ? mavjudRasmUrllar.slice(-eskiNavbatSoni)
            : Array.isArray(oldingiMeta.navbatRasmlar)
              ? oldingiMeta.navbatRasmlar
              : []
          : []
      const oldingiNavbatUrllar = xomNavbatUrllar.slice(
        0,
        Math.max(0, MAX_RASMLAR - tekshirilganRasmlar.length),
      )
      const tiklanganNavbatRasmlar = (
        await Promise.all(oldingiNavbatUrllar.map((u) => omborRasminiYuklabOl(u)))
      ).filter(Boolean)

      // To‘liq tiklanmagan navbatni tekshirildi deb belgilash mumkin emas.
      if (tiklanganNavbatRasmlar.length !== navbatSoni) return kutish()
      const tekshiruvKiruvchi = [
        ...tiklanganNavbatRasmlar,
        ...tekshirilganRasmlar.map((r) => ({ buffer: r.buffer, mimeType: r.mimeType })),
      ]

      let natija
      try {
        natija = await daftarRasmlariniTekshir({
          rasmlar: tekshiruvKiruvchi,
          savollar: toplam.masalalar,
          toplam,
          oldingiNatijalar: joriyTopshiriq?.natijalar || [],
          solishtir: true,
          deadlineMs: Date.now() + VISION_DEADLINE_MS,
        })
      } catch (visionErr) {
        console.error('[ilova masala vision]', visionErr?.message || visionErr)
        natija = {
          ok: false,
          xatoTuri: 'tarmoq',
          texnikSabab: 'Tekshiruv dvigatelida kutilmagan uzilish yuz berdi',
        }
      }

      if (!natija.ok) {
        // Kutilmagan texnik / agent / tarmoq uzilishida o'quvchiga xato chiqarmasdan "tekshirilmoqda" navbatiga olamiz!
        if (natija.xatoTuri === 'korik' || natija.xatoTuri === 'raqam_zid' || natija.xatoTuri === 'tarmoq' || !natija.xatoTuri) {
          return await navbatgaSaqlaVaJavobBer({
            toplam,
            userId,
            hozirLock,
            joriyTopshiriq,
            oldingiMeta,
            savollarHash,
            sorovId,
            yangiRasmlar: tekshirilganRasmlar,
            korik: natija.xatoTuri === 'korik' ? natija.providerMeta : null,
            texnikSabab: natija.xatoTuri === 'raqam_zid' ? natija.xato : natija.texnikSabab || 'Tekshiruvchi xizmat javob qaytarmadi',
          })
        }
        const tozaXato = foydalanuvchiMatniniTozala(
          natija.xato,
          'Yuklangan daftar rasmini o‘qib bo‘lmadi — raqamlari va yozuvi aniq ko‘rinadigan sahifani tanlang.',
        )
        return NextResponse.json(
          { error: tozaXato, xatoTuri: natija.xatoTuri || null },
          { status: 422, headers: ILOVA_ROBOTS_SARLAVHA },
        )
      }

      // Faqat dvigatel haqiqiy kimyo sahifasi deb qabul qilgan yangi rasmlarnigina saqlaymiz
      const navbatOfset = tiklanganNavbatRasmlar.length
      const qabulSet =
        Array.isArray(natija.qabulQilinganBetIndekslari) && natija.qabulQilinganBetIndekslari.length > 0
          ? new Set(natija.qabulQilinganBetIndekslari)
          : new Set(tekshiruvKiruvchi.map((_, i) => i))
      if (tiklanganNavbatRasmlar.some((_, i) => !qabulSet.has(i))) return kutish()
      const qaytaBetlar = tekshirilganRasmlar.filter((_, i) => !qabulSet.has(navbatOfset + i)).map(r => r.bet)
      const saqlanadiganRasmlar = tekshirilganRasmlar.filter((_, idx) => qabulSet.has(navbatOfset + idx))
      const hozirMs = Date.now()
      const yuklanganUrllar = await Promise.all(
        saqlanadiganRasmlar.map((r, i) =>
          rasmOmborigaSaqla({
            kalit: `ilova-kurs/daftarlar/${userId}_${hozirMs}_${i}.${r.ext}`,
            buffer: r.buffer,
            mime: r.mimeType,
            zaxiraInline: true,
          }),
        ),
      )

      const ogohlantirishlar = (Array.isArray(natija.ogohlantirishlar) ? natija.ogohlantirishlar : [])
        .map((m) => foydalanuvchiMatniniTozala(m, null))
        .filter(Boolean)
      if (ichkiDublikatSoni > 0) {
        ogohlantirishlar.push(`${ichkiDublikatSoni} ta bir xil rasm avtomatik chetlab o‘tildi.`)
      }
      if (avvalYuklanganSoni > 0) {
        ogohlantirishlar.push(`${avvalYuklanganSoni} ta avval yuklangan rasm qayta tekshirilmadi.`)
      }

      const yangiHashlar = [
        ...(Array.isArray(oldingiMeta.yuklanganHashlar) ? oldingiMeta.yuklanganHashlar : []),
        ...(Array.isArray(oldingiMeta.navbatHashlar) ? oldingiMeta.navbatHashlar : []),
        ...saqlanadiganRasmlar.map((r) => r.hash),
      ]
      const unikalHashlar = Array.from(new Set(yangiHashlar)).slice(-300)
      const avvalOtdiQiymat = Boolean(
        joriyTopshiriq?.otdi || joriyTopshiriq?.avvalOtdi || oldingiMeta.avvalOtdi || natija.jami?.otdi,
      )
      const eskiRasmlar = Array.isArray(joriyTopshiriq?.rasmUrllar) ? joriyTopshiriq.rasmUrllar : []
      const birlashganRasmlar = [...eskiRasmlar, ...yuklanganUrllar].slice(-20)
      const urinishlar = { ...oldingiMeta.urinishlar }
      const uringan = new Set(natija.uringanRaqamlar)
      for (const item of natija.natijalar) {
        if (uringan.has(item.raqam) && item.rang !== MASALA_RANG.QIZIL) {
          const old = joriyTopshiriq?.natijalar?.find(n => n.raqam === item.raqam)
          urinishlar[item.raqam] = (urinishlar[item.raqam] ?? (old && old.rang !== MASALA_RANG.QIZIL ? 1 : 0)) + 1
        }
      }
      // Faqat joriy yuborishdagi aniq sahifalar. Rad etilgan suratlar arxivga kirmaydi.
      const betlar = tekshiruvKiruvchi.map((_,i) => i).filter(i => qabulSet.has(i))
      const oxirgiBetlar = {}
      for (const [raqam, bet] of Object.entries(natija.providerMeta?.masalaBetlari || {})) {
        const joy = betlar.indexOf(bet - 1)
        const arxivBet = birlashganRasmlar.length - betlar.length + joy + 1
        if (joy >= 0 && arxivBet > 0) oxirgiBetlar[raqam] = arxivBet
      }
      const saqlashMeta = {
        urinishlar,
        ...natija.providerMeta,
        oxirgiBetlar,
        sorovId,
        qaytaBetlar,
        avvalOtdi: avvalOtdiQiymat,
        arxivQisqargan: Boolean(oldingiMeta.arxivQisqargan || eskiRasmlar.length + yuklanganUrllar.length > 20),
        rasmSoni: birlashganRasmlar.length,
        qaytaUrinishSoni: Number(oldingiMeta.qaytaUrinishSoni) || 0,
        savollarHash,
        yuklanganHashlar: unikalHashlar,
        navbatda: false,
        navbatSababi: null,
        navbatVaqt: null,
        navbatRasmSoni: 0,
        navbatHashlar: [],
      }

      let saqlangan
      let yakuniyNatijalar = natija.natijalar
      let yakuniyJami = natija.jami
      try {
        saqlangan = await prisma.$transaction(
          async (tx) => {
            const mavjudTopId = joriyTopshiriq?.id || null
            const natijaFindMany = ixtiyoriyMetodOl(tx.kursMasalaNatija, 'findMany')
            const oldKorilgan =
              mavjudTopId && natijaFindMany
                ? await natijaFindMany({
                    where: { topshiriqId: mavjudTopId, yechimKorildi: true },
                    select: { raqam: true, yechimKorilganAt: true },
                  })
                : []
            const korilganVaqtMap = new Map(oldKorilgan.map((x) => [x.raqam, x.yechimKorilganAt]))

            yakuniyNatijalar = natija.natijalar.map((item) => {
              const korildi = Boolean(item.yechimKorildi || korilganVaqtMap.has(item.raqam))
              const mosRang =
                korildi && item.rang === MASALA_RANG.YASHIL ? MASALA_RANG.BINAFSHA : item.rang
              return {
                ...item,
                rang: mosRang,
                maydaXato: foydalanuvchiMatniniTozala(
                  mosRang !== item.rang
                    ? 'Tayyor daftar yechimi ochilgani sababli binafsha rangda hisoblandi.'
                    : item.maydaXato,
                  null,
                ),
                tavsif: foydalanuvchiMatniniTozala(
                  mosRang !== item.rang
                    ? 'Yechim va javob to‘g‘ri, biroq tayyor daftar yechimi ko‘rilgani uchun binafsha rang sifatida qayd etildi.'
                    : item.tavsif,
                  null,
                ),
                yechimKorildi: korildi,
              }
            })
            yakuniyJami = matritsaJamla(yakuniyNatijalar, toplam)
            const yakuniyAvvalOtdi = Boolean(
              joriyTopshiriq?.otdi || joriyTopshiriq?.avvalOtdi || oldingiMeta.avvalOtdi || yakuniyJami.otdi,
            )
            const yakuniyMeta = {
              // Faqat saqlangan urinishga tegishli qabul belgisi.
              ...saqlashMeta,
              avvalOtdi: yakuniyAvvalOtdi,
            }

            let top = null
            const topUpdateMany = ixtiyoriyMetodOl(tx.kursMasalaTopshiriq, 'updateMany')
            const topFindUnique = ixtiyoriyMetodOl(tx.kursMasalaTopshiriq, 'findUnique')
            if (topUpdateMany) {
              // CAS: faqat o'zimiz olgan hozirLock saqlanib turgan bo'lsagina natijani yozamiz
              const cas = await topUpdateMany({
                where: {
                  toplamId: toplam.id,
                  userId,
                  tekshiruvBoshlandiAt: hozirLock,
                },
                data: {
                  rasmUrllar: birlashganRasmlar,
                  ...yakuniyJami,
                  ...(yakuniyAvvalOtdi ? { avvalOtdi: true } : {}),
                  holat: 'tekshirildi',
                  tekshiruvBoshlandiAt: null,
                  providerMeta: yakuniyMeta,
                },
              })
              if (cas.count !== 1) {
                const lockErr = new Error('TEKSHIRUV_QULFI_ESKIRGAN')
                lockErr.code = 'LOCK_LOST'
                throw lockErr
              }
              top =
                (topFindUnique &&
                  (await topFindUnique({
                    where: { toplamId_userId: { toplamId: toplam.id, userId } },
                  }))) || {
                  ...(joriyTopshiriq || {}),
                  id: joriyTopshiriq?.id,
                  toplamId: toplam.id,
                  userId,
                  rasmUrllar: birlashganRasmlar,
                  ...yakuniyJami,
                  avvalOtdi: yakuniyAvvalOtdi,
                  holat: 'tekshirildi',
                  tekshiruvBoshlandiAt: null,
                  providerMeta: yakuniyMeta,
                  updatedAt: new Date(),
                }
            } else {
              top = await tx.kursMasalaTopshiriq.upsert({
                where: { toplamId_userId: { toplamId: toplam.id, userId } },
                create: {
                  toplamId: toplam.id,
                  userId,
                  rasmUrllar: birlashganRasmlar,
                  ...yakuniyJami,
                  avvalOtdi: yakuniyAvvalOtdi,
                  holat: 'tekshirildi',
                  tekshiruvBoshlandiAt: null,
                  providerMeta: yakuniyMeta,
                },
                update: {
                  rasmUrllar: birlashganRasmlar,
                  ...yakuniyJami,
                  ...(yakuniyAvvalOtdi ? { avvalOtdi: true } : {}),
                  holat: 'tekshirildi',
                  tekshiruvBoshlandiAt: null,
                  providerMeta: yakuniyMeta,
                },
              })
            }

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
                  yechimKorilganAt:
                    korilganVaqtMap.get(item.raqam) || joriyTopshiriq?.natijalar?.find(n => n.raqam === item.raqam)?.yechimKorilganAt || (item.yechimKorildi ? new Date() : null),
                })),
              })
            }

            return top
          },
          { maxWait: 8000, timeout: 12000 },
        )
      } catch (txErr) {
        if (txErr?.code === 'LOCK_LOST') {
          return NextResponse.json(
            { error: 'Daftaringiz yangi so‘rov orqali tekshirilmoqda — joriy natijani kuting.' },
            { status: 409, headers: ILOVA_ROBOTS_SARLAVHA },
          )
        }
        throw txErr
      }

      await masalaQayd(userId, toplam, 'Daftar tekshirildi', {
        topshiriqId: saqlangan.id, soni: saqlanadiganRasmlar.length, qaytaBetlar,
        ...bahoTafsiloti(yakuniyJami, yakuniyNatijalar),
      })
      return NextResponse.json(
        {
          success: true,
          topshiriq: ommaviyTopshiriq(saqlangan),
          natijalar: yakuniyNatijalar,
          jami: yakuniyJami,
          ogohlantirishlar,
        },
        { headers: ILOVA_ROBOTS_SARLAVHA },
      )
    } finally {
      // FAQAT ushbu so'rovga tegishli qulfni bo'shatamiz; yangi so'rov olgan qulfga tegmaymiz!
      await prisma.kursMasalaTopshiriq
        .updateMany({
          where: { toplamId: toplam.id, userId, tekshiruvBoshlandiAt: hozirLock },
          data: { tekshiruvBoshlandiAt: null },
        })
        .catch(() => {})
    }
  } catch (e) {
    if (e?.code === 'P2002' || e?.code === 'P2025' || e?.code === 'P2034') {
      return NextResponse.json({ kod: 'YANGILANDI', error: 'Daftar holati o‘zgardi. Natijani yangilang.' }, { status: 409, headers: ILOVA_ROBOTS_SARLAVHA })
    }
    console.error('[ilova masala POST]', e?.code || e?.name)
    return NextResponse.json({ error: 'Daftarni tekshirishda xatolik yuz berdi' }, { status: 500, headers: ILOVA_ROBOTS_SARLAVHA })
  }
}
