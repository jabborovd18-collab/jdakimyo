// app/api/ilova/kurs/audio/route.js
// O'quvchilar uchun himoyalangan audio kitob oqimi (R2 signed URL yoki Range proxy) va tinglash progressi API.
import { NextResponse } from 'next/server'
import { ilovaSessiyaOl } from '@/lib/ilova-sessiya'
import { prisma } from '@/lib/prisma'
import { ILOVA_ROBOTS_SARLAVHA } from '@/lib/ilova-kurs'
import {
  BEPUL_YOPILGAN_XABARLAR,
  bepulAudioRootNodeOl,
  bepulAudioRuxsatlimi,
  ilovaFaqatBepulBosqichmi,
} from '@/lib/ilova-bepul'
import { kursAzolikHolati } from '@/lib/ilova-kurs-reyting'
import { r2ImzolanganHavola, r2KonfigOl } from '@/lib/ilova-video'
import { xavfsizTashqiHttpsTekshir } from '@/lib/xavfsiz'
import { trackActivity, updateStreak } from '@/lib/streak'
import { isAdminRole } from '@/lib/roles'
import { tezlikOshdimiDb } from '@/lib/tezlik-cheklov'
import {
  AUDIO_TUGADI_ULUSH,
  AUDIO_XP_MIN_HAQIQIY_ULUSH,
  AUDIO_XP_TEZ_ULUSH,
  audioAniqDavomiylik,
  audioBobXpHisobla,
} from '@/lib/ilova-audio'

export const dynamic = 'force-dynamic'

const AUDIO_POST_TEZLIK = [
  { soni: 35, oynaMs: 60_000, xabar: 'Audio saqlash so‘rovlari juda ko‘paydi, biroz kuting.' },
]

const AUDIO_VAQT_BYUDJET_MS = 10 * 60 * 1000
const AUDIO_VAQT_BYUDJET_MAX_SONIYA = 1300 // 10 daqiqada max ~2x tezlikda 1300s global foydalanuvchi byudjeti

async function audioGlobalByudjetKes(userId, ruxsatDelta, hozirMs) {
  if (ruxsatDelta <= 0) return 0
  let model = null
  try {
    const m = prisma.sorovLimit
    if (m && typeof m.findUnique === 'function' && typeof m.upsert === 'function') model = m
  } catch {}
  if (!model) {
    return ruxsatDelta
  }
  const kalit = `audio_vaqt_byudjet:${userId}`
  try {
    const joriy = await model.findUnique({ where: { kalit } })
    const oynaBoshiMs = joriy?.oynaBoshi ? new Date(joriy.oynaBoshi).getTime() : 0
    if (!joriy || hozirMs - oynaBoshiMs >= AUDIO_VAQT_BYUDJET_MS) {
      const qisqargan = Math.min(ruxsatDelta, AUDIO_VAQT_BYUDJET_MAX_SONIYA)
      await model.upsert({
        where: { kalit },
        create: { kalit, soni: qisqargan, oynaBoshi: new Date(hozirMs) },
        update: { soni: qisqargan, oynaBoshi: new Date(hozirMs) },
      })
      return qisqargan
    }
    const qolgan = Math.max(0, AUDIO_VAQT_BYUDJET_MAX_SONIYA - (Number(joriy.soni) || 0))
    const qisqargan = Math.min(ruxsatDelta, qolgan)
    if (qisqargan > 0) {
      if (typeof model.updateMany === 'function') {
        await model.updateMany({
          where: { kalit, soni: joriy.soni },
          data: { soni: { increment: qisqargan } },
        })
      } else if (typeof model.update === 'function') {
        await model.update({
          where: { kalit },
          data: { soni: (Number(joriy.soni) || 0) + qisqargan },
        })
      }
    }
    return qisqargan
  } catch {
    return ruxsatDelta
  }
}

const audioSyncNavbatMap = new Map()

function ixtiyoriyMetodOl(obyekt, metod) {
  if (!obyekt) return null
  try {
    const fn = obyekt[metod]
    return typeof fn === 'function' ? fn.bind(obyekt) : null
  } catch {
    return null
  }
}

async function audioQulfiBilan(kalit, vazifa) {
  const oldingi = audioSyncNavbatMap.get(kalit) || Promise.resolve()
  let yakunla
  const joriy = new Promise((resolve) => {
    yakunla = resolve
  })
  const zanjir = oldingi.then(() => joriy)
  audioSyncNavbatMap.set(kalit, zanjir)
  try {
    await oldingi
    return await vazifa()
  } finally {
    yakunla()
    if (audioSyncNavbatMap.get(kalit) === zanjir) {
      audioSyncNavbatMap.delete(kalit)
    }
  }
}

function faolOvozniTanla(audio, { ovozId = '', diktorSlug = '' } = {}) {
  const ovozlar = Array.isArray(audio?.ovozlar) ? audio.ovozlar : []
  if (ovozlar.length === 0) return null
  if (ovozId) {
    const top = ovozlar.find((o) => o.id === ovozId)
    if (top) return top
  }
  if (diktorSlug) {
    const toza = diktorSlug.toLowerCase()
    const top = ovozlar.find((o) => String(o.diktorSlug || '').toLowerCase() === toza)
    if (top) return top
  }
  return ovozlar.find((o) => o.standart) || ovozlar[0] || null
}

function ovozQisqa(o) {
  if (!o) return null
  return {
    id: o.id,
    diktorSlug: o.diktorSlug,
    diktorNomi: o.diktorNomi,
    diktorTavsif: o.diktorTavsif || null,
    davomiylikSoniya: o.davomiylikSoniya || null,
    standart: Boolean(o.standart),
    tartib: o.tartib || 0,
  }
}

function tinglashXulosasi(audio, tinglash, ovoz = null) {
  const jami = audioAniqDavomiylik(audio, ovoz, tinglash)
  const xomOxirgi = Math.max(0, Number(tinglash?.oxirgiSoniya) || 0)
  const oxirgi = jami > 0 ? Math.min(xomOxirgi, jami) : xomOxirgi
  const foiz = tinglash?.tinglandi
    ? 100
    : jami > 0
      ? Math.min(99, Math.round((oxirgi / jami) * 100))
      : 0
  return {
    oxirgiSoniya: oxirgi,
    jamiSoniya: jami,
    haqiqiySoniya: Math.max(0, Number(tinglash?.haqiqiySoniya) || 0),
    foiz,
    tinglandi: Boolean(tinglash?.tinglandi),
    xpBerildi: Boolean(tinglash?.xpBerildi),
    olinganXp: Math.max(0, Number(tinglash?.olinganXp) || 0),
    oxirgiDiktorSlug: tinglash?.oxirgiDiktorSlug || null,
    oxirgiTinglanganAt: tinglash?.oxirgiTinglanganAt || null,
  }
}

export async function GET(request) {
  try {
    const session = await ilovaSessiyaOl(request)
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Kirish talab qilinadi' }, { status: 401, headers: ILOVA_ROBOTS_SARLAVHA })
    }

    const dbUser = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: { id: true, role: true, isBanned: true },
    })
    if (!dbUser || dbUser.isBanned) {
      return NextResponse.json({ error: 'Kirish cheklangan' }, { status: 403, headers: ILOVA_ROBOTS_SARLAVHA })
    }

    const url = new URL(request.url)
    const audioId = (url.searchParams.get('audioId') || '').trim()
    const ovozId = (url.searchParams.get('ovozId') || '').trim()
    const diktorSlug = (url.searchParams.get('diktorSlug') || '').trim()
    const stream = url.searchParams.get('stream') === '1'
    const pdfOqim = url.searchParams.get('pdf') === '1'
    if (!audioId) {
      return NextResponse.json({ error: 'Audio ID ko‘rsatilmagan' }, { status: 400, headers: ILOVA_ROBOTS_SARLAVHA })
    }

    const bepulBosqich = ilovaFaqatBepulBosqichmi()
    const [audio, azolik, bepulAudioRoot] = await Promise.all([
      prisma.kursAudio.findUnique({
        where: { id: audioId },
        include: {
          kurs: { select: { id: true, nomi: true, faol: true } },
          ovozlar: { orderBy: [{ standart: 'desc' }, { tartib: 'asc' }, { createdAt: 'asc' }] },
        },
      }),
      bepulBosqich ? Promise.resolve(null) : kursAzolikHolati(dbUser.id, dbUser.role),
      bepulBosqich ? bepulAudioRootNodeOl(prisma, { ochiq: true }) : Promise.resolve(null),
    ])

    if (!audio || !audio.kurs?.faol) {
      return NextResponse.json({ error: 'Audio bob topilmadi' }, { status: 404, headers: ILOVA_ROBOTS_SARLAVHA })
    }
    if (bepulBosqich) {
      if (!bepulAudioRuxsatlimi(audio)) {
        return NextResponse.json({ error: BEPUL_YOPILGAN_XABARLAR.audio }, { status: 403, headers: ILOVA_ROBOTS_SARLAVHA })
      }
    } else {
      if (!azolik.adminmi && audio.holat !== 'faol') {
        return NextResponse.json({ error: 'Bu audio bob hozir yopiq' }, { status: 403, headers: ILOVA_ROBOTS_SARLAVHA })
      }

      const ruxsatKurs = azolik.biriktirilganKurslar.find((k) => k.id === audio.kursId)
      if (!azolik.adminmi && !ruxsatKurs) {
        return NextResponse.json({ error: 'Bu kursga obunangiz yo‘q' }, { status: 403, headers: ILOVA_ROBOTS_SARLAVHA })
      }
      if (
        !azolik.adminmi &&
        ruxsatKurs?.sinovDarsChegarasi != null &&
        audio.darsRaqam > Number(ruxsatKurs.sinovDarsChegarasi)
      ) {
        return NextResponse.json(
          { error: `3 kunlik sinovda faqat 1–${ruxsatKurs.sinovDarsChegarasi}-boblar ochiq.` },
          { status: 403, headers: ILOVA_ROBOTS_SARLAVHA },
        )
      }
    }

    // Himoyalangan bob PDF oqimi (IlovaQollanmaPleyer canvas viewer uchun)
    if (pdfOqim) {
      if (!audio.pdfKalit || !r2KonfigOl().tayyor) {
        return NextResponse.json({ error: 'Bu bob uchun PDF matn hali biriktirilmagan' }, { status: 404, headers: ILOVA_ROBOTS_SARLAVHA })
      }
      const signedPdf = r2ImzolanganHavola({ method: 'GET', kalit: audio.pdfKalit, muddatSoniya: 3600 })
      const reqRange = request.headers.get('range')
      const pdfHeaders = reqRange ? { Range: reqRange } : {}
      const pdfController = new AbortController()
      const pdfTimer = setTimeout(() => pdfController.abort(), 25000)
      let pdfRes
      try {
        pdfRes = await fetch(signedPdf, {
          headers: pdfHeaders,
          cache: 'no-store',
          signal: pdfController.signal,
        })
      } catch (err) {
        if (err?.name === 'AbortError') {
          return NextResponse.json({ error: 'PDF yuklash vaqti tugadi. Qayta urinib ko‘ring.' }, { status: 504, headers: ILOVA_ROBOTS_SARLAVHA })
        }
        return NextResponse.json({ error: 'PDF faylni yuklab bo‘lmadi' }, { status: 502, headers: ILOVA_ROBOTS_SARLAVHA })
      } finally {
        clearTimeout(pdfTimer)
      }
      if (!pdfRes.ok && pdfRes.status !== 206) {
        return NextResponse.json({ error: 'PDF faylni yuklab bo‘lmadi' }, { status: 502, headers: ILOVA_ROBOTS_SARLAVHA })
      }
      const rawPdfCt = String(pdfRes.headers.get('content-type') || '').toLowerCase().split(';')[0].trim()
      if (rawPdfCt && rawPdfCt !== 'application/pdf' && rawPdfCt !== 'application/octet-stream') {
        return NextResponse.json({ error: 'PDF fayl turi ruxsat etilmagan' }, { status: 502, headers: ILOVA_ROBOTS_SARLAVHA })
      }
      const baseHeaders = {
        'Content-Type': 'application/pdf',
        'Content-Disposition': 'inline',
        'Accept-Ranges': 'bytes',
        'X-Content-Type-Options': 'nosniff',
        'Cache-Control': 'private, max-age=300',
        ...ILOVA_ROBOTS_SARLAVHA,
      }
      const cl = pdfRes.headers.get('content-length')
      const cr = pdfRes.headers.get('content-range')
      if (cl) baseHeaders['Content-Length'] = cl
      if (cr) baseHeaders['Content-Range'] = cr
      return new NextResponse(pdfRes.body, {
        status: pdfRes.status === 206 ? 206 : 200,
        headers: baseHeaders,
      })
    }

    const faolOvoz = faolOvozniTanla(audio, { ovozId, diktorSlug })
    const effManbaTuri = faolOvoz?.manbaTuri || audio.manbaTuri
    const effR2Kalit = faolOvoz?.r2Kalit || audio.r2Kalit
    const effAudioUrl = faolOvoz?.audioUrl || audio.audioUrl
    const effDavomiylik = faolOvoz?.davomiylikSoniya || audio.davomiylikSoniya

    if (stream) {
      if (effManbaTuri === 'r2' && effR2Kalit && r2KonfigOl().tayyor) {
        const signed = r2ImzolanganHavola({ method: 'GET', kalit: effR2Kalit, muddatSoniya: 14400 })
        return NextResponse.redirect(signed, { status: 302, headers: ILOVA_ROBOTS_SARLAVHA })
      }
      const xomUrl = effAudioUrl
      if (!xomUrl) {
        return NextResponse.json({ error: 'Audio fayl manzili topilmadi' }, { status: 404, headers: ILOVA_ROBOTS_SARLAVHA })
      }
      const xavfsiz = await xavfsizTashqiHttpsTekshir(xomUrl)
      if (!xavfsiz.ok) {
        return NextResponse.json({ error: 'Audio manzili xavfsizlik tekshiruvidan o‘tmadi' }, { status: 400, headers: ILOVA_ROBOTS_SARLAVHA })
      }
      const manbaUrl = xavfsiz.url

      const rangeHeader = request.headers.get('range')
      const upstreamHeaders = {}
      if (rangeHeader) upstreamHeaders.Range = rangeHeader

      const controller = new AbortController()
      const timer = setTimeout(() => controller.abort(), 25000)
      let upstream
      try {
        upstream = await fetch(manbaUrl, {
          headers: upstreamHeaders,
          cache: 'no-store',
          redirect: 'error',
          signal: controller.signal,
        })
      } catch (err) {
        if (err?.name === 'AbortError') {
          return NextResponse.json(
            { error: 'Audio yuklash vaqti tugadi. Qayta urinib ko‘ring.' },
            { status: 504, headers: ILOVA_ROBOTS_SARLAVHA },
          )
        }
        return NextResponse.json(
          { error: 'Audio manzili xavfsiz emas yoki qayta yo‘naltirildi.' },
          { status: 502, headers: ILOVA_ROBOTS_SARLAVHA },
        )
      } finally {
        clearTimeout(timer)
      }
      if (!upstream.ok && upstream.status !== 206) {
        return NextResponse.json({ error: 'Audio faylni oqib bo‘lmadi' }, { status: 502, headers: ILOVA_ROBOTS_SARLAVHA })
      }

      const rawUpstreamCt = String(upstream.headers.get('content-type') || '').toLowerCase()
      const cleanUpstreamCt = rawUpstreamCt.split(';')[0].trim()
      if (cleanUpstreamCt && !cleanUpstreamCt.startsWith('audio/') && cleanUpstreamCt !== 'application/octet-stream') {
        return NextResponse.json({ error: 'Audio fayl turi ruxsat etilmagan.' }, { status: 502, headers: ILOVA_ROBOTS_SARLAVHA })
      }

      const resHeaders = {
        'Content-Type': cleanUpstreamCt.startsWith('audio/') ? cleanUpstreamCt : 'audio/mpeg',
        'Accept-Ranges': upstream.headers.get('accept-ranges') || 'bytes',
        'Content-Disposition': 'inline',
        'X-Content-Type-Options': 'nosniff',
        ...ILOVA_ROBOTS_SARLAVHA,
      }
      const len = upstream.headers.get('content-length')
      const contentRange = upstream.headers.get('content-range')
      if (len) resHeaders['Content-Length'] = len
      if (contentRange) resHeaders['Content-Range'] = contentRange

      return new NextResponse(upstream.body, {
        status: upstream.status === 206 ? 206 : 200,
        headers: resHeaders,
      })
    }

    const r2Tayyor = r2KonfigOl().tayyor
    const ovozQoshimcha = faolOvoz ? `&diktorSlug=${encodeURIComponent(faolOvoz.diktorSlug)}` : ''
    let playUrl = `/api/ilova/kurs/audio?audioId=${encodeURIComponent(audio.id)}${ovozQoshimcha}&stream=1`
    if (effManbaTuri === 'r2' && effR2Kalit && r2Tayyor) {
      playUrl = r2ImzolanganHavola({ method: 'GET', kalit: effR2Kalit, muddatSoniya: 14400 })
    }

    // Shu bobdagi barcha diktorlar uchun tayyor imzolangan havolalar (diktor almashtirish va 10s namuna mobilda 1 bosishda sinxron ishlashi uchun)
    const ovozManbalar = {}
    for (const ov of audio.ovozlar || []) {
      const slug = String(ov.diktorSlug || '').trim()
      if (!slug) continue
      if (ov.manbaTuri === 'r2' && ov.r2Kalit && r2Tayyor) {
        ovozManbalar[slug] = r2ImzolanganHavola({ method: 'GET', kalit: ov.r2Kalit, muddatSoniya: 14400 })
      } else {
        ovozManbalar[slug] = `/api/ilova/kurs/audio?audioId=${encodeURIComponent(audio.id)}&diktorSlug=${encodeURIComponent(slug)}&stream=1`
      }
    }

    const tinglash = await prisma.kursAudioTinglash.findUnique({
      where: { audioId_userId: { audioId: audio.id, userId: dbUser.id } },
    })

    return NextResponse.json(
      {
        success: true,
        url: playUrl,
        ovozManbalar,
        audio: {
          id: audio.id,
          kursId: bepulBosqich ? bepulAudioRoot?.id || audio.kursId : audio.kursId,
          darsRaqam: audio.darsRaqam,
          nomi: audio.nomi,
          tavsif: audio.tavsif,
          muqovaUrl: audio.muqovaUrl,
          davomiylikSoniya: effDavomiylik,
          pdfBor: Boolean(audio.pdfKalit),
          pdfBetlar: Number(audio.pdfBetlar) || 0,
          faolOvoz: ovozQisqa(faolOvoz),
          ovozlar: (audio.ovozlar || []).map(ovozQisqa),
          tinglash: tinglashXulosasi(audio, tinglash, faolOvoz),
        },
      },
      { headers: ILOVA_ROBOTS_SARLAVHA },
    )
  } catch (e) {
    console.error('[ilova audio GET]', e)
    return NextResponse.json({ error: 'Server xatosi' }, { status: 500, headers: ILOVA_ROBOTS_SARLAVHA })
  }
}

export async function POST(request) {
  try {
    const session = await ilovaSessiyaOl(request)
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Kirish talab qilinadi' }, { status: 401, headers: ILOVA_ROBOTS_SARLAVHA })
    }

    const dbUser = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: { id: true, role: true, isBanned: true },
    })
    if (!dbUser || dbUser.isBanned) {
      return NextResponse.json({ error: 'Kirish cheklangan' }, { status: 403, headers: ILOVA_ROBOTS_SARLAVHA })
    }

    const postCheklov = await tezlikOshdimiDb(`audio_post:${dbUser.id}`, AUDIO_POST_TEZLIK).catch(() => null)
    if (postCheklov) {
      return NextResponse.json({ error: postCheklov }, { status: 429, headers: ILOVA_ROBOTS_SARLAVHA })
    }

    const body = await request.json().catch(() => ({}))
    const audioId = String(body.audioId || '').trim()
    if (!audioId) {
      return NextResponse.json({ error: 'Audio ID kerak' }, { status: 400, headers: ILOVA_ROBOTS_SARLAVHA })
    }

    const bepulBosqich = ilovaFaqatBepulBosqichmi()
    const [audio, azolik] = await Promise.all([
      prisma.kursAudio.findUnique({
        where: { id: audioId },
        include: {
          kurs: { select: { faol: true } },
          ovozlar: { orderBy: [{ standart: 'desc' }, { tartib: 'asc' }, { createdAt: 'asc' }] },
        },
      }),
      bepulBosqich ? Promise.resolve(null) : kursAzolikHolati(dbUser.id, dbUser.role),
    ])
    if (!audio || !audio.kurs?.faol) {
      return NextResponse.json({ error: 'Audio topilmadi' }, { status: 404, headers: ILOVA_ROBOTS_SARLAVHA })
    }
    if (bepulBosqich) {
      if (!bepulAudioRuxsatlimi(audio)) {
        return NextResponse.json({ error: BEPUL_YOPILGAN_XABARLAR.audio }, { status: 403, headers: ILOVA_ROBOTS_SARLAVHA })
      }
    } else {
      if (!azolik.adminmi && audio.holat !== 'faol') {
        return NextResponse.json({ error: 'Bu audio bob hozir yopiq' }, { status: 403, headers: ILOVA_ROBOTS_SARLAVHA })
      }
      const ruxsatKurs = azolik.biriktirilganKurslar.find((k) => k.id === audio.kursId)
      if (!azolik.adminmi && !ruxsatKurs) {
        return NextResponse.json({ error: 'Ruxsat yo‘q' }, { status: 403, headers: ILOVA_ROBOTS_SARLAVHA })
      }
      if (
        !azolik.adminmi &&
        ruxsatKurs?.sinovDarsChegarasi != null &&
        audio.darsRaqam > Number(ruxsatKurs.sinovDarsChegarasi)
      ) {
        return NextResponse.json({ error: 'Sinov chegarasidan tashqarida' }, { status: 403, headers: ILOVA_ROBOTS_SARLAVHA })
      }
    }

    const xomDiktorSlug = String(body.diktorSlug || '').trim().slice(0, 64)
    const xomOvozId = String(body.ovozId || '').trim()
    const faolOvoz = faolOvozniTanla(audio, { ovozId: xomOvozId, diktorSlug: xomDiktorSlug })
    const saqlanadiganDiktor = faolOvoz?.diktorSlug || (xomDiktorSlug || null)

    const xomJoriy = Math.max(0, Math.floor(Number(body.oxirgiSoniya) || 0))
    const bazadagiJami = Number(faolOvoz?.davomiylikSoniya || audio.davomiylikSoniya) || 0
    const jami = bazadagiJami > 0 ? bazadagiJami : Math.max(0, Math.floor(Number(body.jamiSoniya) || 0))
    const joriy = jami > 0 ? Math.min(xomJoriy, jami) : Math.min(xomJoriy, 36000)
    // Qulflangan ekranda uzoq fonda tinglashni (10–20 daq) ham qabul qilamiz,
    // ammo server pastda har doim bazadagi oxirgiTinglanganAt vaqtiga nisbatan real vaqt bilan cheklaydi.
    const maxRuxsatXom = jami > 0 ? Math.min(jami, 3600) : 3600
    const xomDelta = Math.max(0, Math.min(maxRuxsatXom, Math.floor(Number(body.deltaSoniya) || 0)))
    // Talaba hech qachon global KursAudio jadvalini o'zgartira olmaydi (davomiylik faqat o'qituvchi/admin tomonidan o'rnatiladi).

    // Anti-cheat va tartib himoyasi:
    // - hodisaVaqtiMs FAQAT tor (±15s) tarmoq kechikish tartibini (eskirganSorov) aniqlash uchun ishlatiladi
    //   (-5 daqiqa orqaga surib 2 so'rovda XP farm qilish yopildi).
    // - Anti-cheat delta (otganRealSoniya) faqat server vaqti (updatedAt / hozirMs) bilan hisoblanadi.
    const hozirMs = Date.now()
    const xomHodisaMs = Number(body.hodisaVaqtiMs)
    const hodisaMsYaroqli =
      Number.isFinite(xomHodisaMs) && xomHodisaMs >= hozirMs - 15_000 && xomHodisaMs <= hozirMs + 5_000
    const hodisaSana = hodisaMsYaroqli ? new Date(Math.min(hozirMs, Math.floor(xomHodisaMs))) : new Date(hozirMs)
    const avtoHeartbeat = body.avtoHeartbeat === true

    const natija = await audioQulfiBilan(`${dbUser.id}:${audio.id}`, async () => {
      const tinglashUpdateMany = ixtiyoriyMetodOl(prisma.kursAudioTinglash, 'updateMany')
      const tinglashCreate = ixtiyoriyMetodOl(prisma.kursAudioTinglash, 'create')

      const mavjudYozuvniYangila = async (mavjud, qaytaUrinish = 0) => {
        const eskiVaqtMs = mavjud?.oxirgiTinglanganAt ? new Date(mavjud.oxirgiTinglanganAt).getTime() : 0
        // Tarmoqda ushlanib qolgan eski so'rov yangi pauza yoki siljitilgan vaqtni buzmasligi shart
        if (hodisaMsYaroqli && hodisaSana.getTime() < eskiVaqtMs) {
          return { saqlangan: mavjud, old: mavjud, eskirganSorov: true }
        }
        if (!hodisaMsYaroqli && avtoHeartbeat && hozirMs - eskiVaqtMs < 3000 && Number(mavjud.oxirgiSoniya) > joriy) {
          return { saqlangan: mavjud, old: mavjud, eskirganSorov: true }
        }

        // Anti-cheat: serverning real updatedAt (yoki oxirgiTinglanganAt) vaqtidan hozirMs gacha o'tgan soniya (max 1800s)
        const serverEskiMs = mavjud?.updatedAt ? new Date(mavjud.updatedAt).getTime() : eskiVaqtMs
        const otganRealSoniya = serverEskiMs > 0 ? Math.min(1800, Math.max(0, (hozirMs - serverEskiMs) / 1000)) : 15
        const maksimalRuxsat = otganRealSoniya < 1.5 ? 0 : Math.floor(otganRealSoniya * 2.15) + (otganRealSoniya >= 10 ? 2 : 0)
        const xomRuxsatDelta = xomDelta > 0 ? Math.min(xomDelta, maksimalRuxsat) : 0
        const ruxsatDelta = await audioGlobalByudjetKes(dbUser.id, xomRuxsatDelta, hozirMs)
        const yangiJami = Math.max(Number(mavjud.jamiSoniya) || 0, jami)
        const yangiHaqiqiySoniya = Math.min(
          yangiJami > 0 ? yangiJami : 36000,
          (Number(mavjud.haqiqiySoniya) || 0) + ruxsatDelta,
        )
        const tugadi =
          Boolean(mavjud.tinglandi) ||
          (yangiJami > 0 && joriy >= Math.floor(yangiJami * AUDIO_TUGADI_ULUSH))
        const yangiVaqt = new Date(Math.max(eskiVaqtMs, hodisaSana.getTime()))

        // Qat'iy CAS: aynan o'qilgan oxirgiTinglanganAt bilan solishtiramiz, ziddiyatda 1 marta qayta urinamiz
        if (tinglashUpdateMany) {
          const yangilandi = await tinglashUpdateMany({
            where: {
              audioId: audio.id,
              userId: dbUser.id,
              oxirgiTinglanganAt: mavjud.oxirgiTinglanganAt,
            },
            data: {
              oxirgiSoniya: joriy,
              jamiSoniya: yangiJami,
              haqiqiySoniya: yangiHaqiqiySoniya,
              tinglandi: tugadi,
              ...(saqlanadiganDiktor ? { oxirgiDiktorSlug: saqlanadiganDiktor } : {}),
              oxirgiTinglanganAt: yangiVaqt,
            },
          })
          if (yangilandi.count !== 1) {
            const engYangi = await prisma.kursAudioTinglash.findUnique({
              where: { audioId_userId: { audioId: audio.id, userId: dbUser.id } },
            })
            if (engYangi && qaytaUrinish < 1) {
              return mavjudYozuvniYangila(engYangi, qaytaUrinish + 1)
            }
            return { saqlangan: engYangi || mavjud, old: mavjud, eskirganSorov: true }
          }
          return {
            saqlangan: {
              ...mavjud,
              oxirgiSoniya: joriy,
              jamiSoniya: yangiJami,
              haqiqiySoniya: yangiHaqiqiySoniya,
              tinglandi: tugadi,
              oxirgiDiktorSlug: saqlanadiganDiktor || mavjud.oxirgiDiktorSlug || null,
              oxirgiTinglanganAt: yangiVaqt,
            },
            old: mavjud,
            eskirganSorov: false,
          }
        }

        const saqlangan = await prisma.kursAudioTinglash.upsert({
          where: { audioId_userId: { audioId: audio.id, userId: dbUser.id } },
          create: {
            audioId: audio.id,
            userId: dbUser.id,
            oxirgiSoniya: joriy,
            jamiSoniya: yangiJami,
            haqiqiySoniya: yangiHaqiqiySoniya,
            tinglandi: tugadi,
            ...(saqlanadiganDiktor ? { oxirgiDiktorSlug: saqlanadiganDiktor } : {}),
            oxirgiTinglanganAt: hodisaSana,
          },
          update: {
            oxirgiSoniya: joriy,
            jamiSoniya: yangiJami,
            haqiqiySoniya: yangiHaqiqiySoniya,
            tinglandi: tugadi,
            ...(saqlanadiganDiktor ? { oxirgiDiktorSlug: saqlanadiganDiktor } : {}),
            oxirgiTinglanganAt: yangiVaqt,
          },
        })

        return { saqlangan, old: mavjud, eskirganSorov: false }
      }

      const old = await prisma.kursAudioTinglash.findUnique({
        where: { audioId_userId: { audioId: audio.id, userId: dbUser.id } },
      })
      if (old) {
        return mavjudYozuvniYangila(old)
      }

      const tugadi = jami > 0 && joriy >= Math.floor(jami * AUDIO_TUGADI_ULUSH)
      const boshlangichHaqiqiy = Math.min(jami > 0 ? jami : 36000, Math.min(xomDelta, 15))
      const yangiYozuv = {
        audioId: audio.id,
        userId: dbUser.id,
        oxirgiSoniya: joriy,
        jamiSoniya: jami,
        haqiqiySoniya: boshlangichHaqiqiy,
        tinglandi: tugadi,
        ...(saqlanadiganDiktor ? { oxirgiDiktorSlug: saqlanadiganDiktor } : {}),
        oxirgiTinglanganAt: hodisaSana,
      }

      if (tinglashCreate) {
        try {
          const saqlangan = await tinglashCreate({ data: yangiYozuv })
          return { saqlangan, old: null, eskirganSorov: false }
        } catch (err) {
          if (err?.code !== 'P2002') throw err
          const joriyYozuv = await prisma.kursAudioTinglash.findUnique({
            where: { audioId_userId: { audioId: audio.id, userId: dbUser.id } },
          })
          if (joriyYozuv) {
            return mavjudYozuvniYangila(joriyYozuv)
          }
          throw err
        }
      }

      const saqlangan = await prisma.kursAudioTinglash.upsert({
        where: { audioId_userId: { audioId: audio.id, userId: dbUser.id } },
        create: yangiYozuv,
        update: {
          oxirgiSoniya: joriy,
          jamiSoniya: jami,
          haqiqiySoniya: boshlangichHaqiqiy,
          tinglandi: tugadi,
          ...(saqlanadiganDiktor ? { oxirgiDiktorSlug: saqlanadiganDiktor } : {}),
          oxirgiTinglanganAt: hodisaSana,
        },
      })

      return { saqlangan, old: null, eskirganSorov: false }
    })

    // Halol XP berish:
    // 1) Bob oxiriga yaqin yetib borgan bo'lishi SHART (tinglandi: >= 88%, yoki joriy >= 82%) — birinchi 30s ni 20 marta aylantirib XP olish yopildi.
    // 2) Haqiqiy eshitilgan vaqt ham yetarli bo'lishi SHART (>= 60% agar tugagan bo'lsa, >= 72% agar 82%+ nuqtada bo'lsa).
    let xpBerildiHozir = false
    let berilganXp = 0
    const s = natija.saqlangan
    // XP berish uchun mijoz yuborgan jamiSoniya emas, FAQAT serverdagi haqiqiy davomiylik (>= 60s) qabul qilinadi
    const xpJami = bazadagiJami
    const haqiqiy = Number(s?.haqiqiySoniya) || 0
    const oxirigaYaqin = Boolean(s?.tinglandi) || (xpJami >= 60 && Number(s?.oxirgiSoniya || 0) >= Math.floor(xpJami * 0.82))
    const xpHuquqiBor =
      !isAdminRole(dbUser.role) &&
      !natija.eskirganSorov &&
      s &&
      !s.xpBerildi &&
      xpJami >= 60 &&
      oxirigaYaqin &&
      ((Boolean(s.tinglandi) && haqiqiy >= Math.floor(xpJami * AUDIO_XP_TEZ_ULUSH)) ||
        haqiqiy >= Math.floor(xpJami * AUDIO_XP_MIN_HAQIQIY_ULUSH))

    if (xpHuquqiBor) {
      const hisobXp = audioBobXpHisobla(Number(audio.davomiylikSoniya) || xpJami)
      const xpNatija = await prisma.$transaction(async (tx) => {
        const belgilandi = await tx.kursAudioTinglash.updateMany({
          where: { audioId: audio.id, userId: dbUser.id, xpBerildi: false },
          data: {
            xpBerildi: true,
            olinganXp: hisobXp,
            xpBerilganAt: new Date(),
            tinglandi: true,
          },
        })
        if (belgilandi.count !== 1) return 0
        await tx.user.update({
          where: { id: dbUser.id },
          data: {
            experience: { increment: hisobXp },
            totalPoints: { increment: hisobXp },
          },
        })
        return hisobXp
      })

      if (xpNatija > 0) {
        xpBerildiHozir = true
        berilganXp = xpNatija
        s.xpBerildi = true
        s.olinganXp = xpNatija
        s.tinglandi = true
        await Promise.all([
          trackActivity(dbUser.id, 'video', xpNatija).catch(() => {}),
          updateStreak(dbUser.id).catch(() => {}),
        ])
      }
    }

    return NextResponse.json(
      {
        success: true,
        ...(natija.eskirganSorov ? { eskirganSorov: true } : {}),
        tinglash: tinglashXulosasi(audio, s, faolOvoz),
        yangiTinglandi: !natija.eskirganSorov && !natija.old?.tinglandi && Boolean(s?.tinglandi),
        xpBerildiHozir,
        berilganXp,
      },
      { headers: ILOVA_ROBOTS_SARLAVHA },
    )
  } catch (e) {
    console.error('[ilova audio POST]', e)
    return NextResponse.json({ error: 'Saqlashda xatolik' }, { status: 500, headers: ILOVA_ROBOTS_SARLAVHA })
  }
}
