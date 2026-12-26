// lib/ilova-qurilma.js
// Mobil ilova (Android ilova, Android PWA, iOS PWA, mobil/kompyuter web) foydalanuvchilarini qayd etish.
// Muhim: IlovaQurilma migratsiyasi bazaga qo'llanmagan bo'lsa ham P2021/P2022 da jim o'tadi.

const THROTTLE_MS = 10 * 60 * 1000 // 10 daqiqa
const MAX_CACHE = 5000
const _oxirgiYozish = new Map()

export const PLATFORMA_YORLIQLAR = {
  android_app: 'Android ilova',
  android_pwa: 'Android PWA',
  ios_pwa: 'iOS PWA',
  mobile_web: 'Mobil brauzer',
  desktop_web: 'Kompyuter',
}

const RUXSAT_PLATFORMALAR = new Set(Object.keys(PLATFORMA_YORLIQLAR))

function qurilmaNominiAjrat(ua) {
  const s = String(ua || '')
  if (!s) return null
  if (/iPhone/i.test(s)) return 'iPhone'
  if (/iPad/i.test(s)) return 'iPad'
  const androidModel = s.match(/Android\s+[\d.]+;\s*([^;)]+?)(?:\s+Build\/|[;)])/i)
  if (androidModel?.[1]) {
    const model = androidModel[1].trim().slice(0, 48)
    if (model && model !== 'K') return model
  }
  if (/Android/i.test(s)) return 'Android'
  if (/Windows NT/i.test(s)) return 'Windows'
  if (/Macintosh|Mac OS X/i.test(s)) return 'Mac'
  if (/Linux/i.test(s)) return 'Linux'
  return null
}

export function platformaniAniqlash({ header = '', userAgent = '', source = '' } = {}) {
  const ua = String(userAgent || '').slice(0, 320)
  const h = String(header || '').trim().toLowerCase()
  const src = String(source || '').trim().toLowerCase()

  if (src === 'mobile' || src === 'bearer' || /JDAKimyoApp|okhttp/i.test(ua)) {
    return {
      platforma: 'android_app',
      standalone: true,
      qurilmaNomi: qurilmaNominiAjrat(ua) || 'Android ilova',
      userAgent: ua || null,
    }
  }

  if (RUXSAT_PLATFORMALAR.has(h) && h !== 'android_app') {
    return {
      platforma: h,
      standalone: h === 'android_pwa' || h === 'ios_pwa',
      qurilmaNomi: qurilmaNominiAjrat(ua),
      userAgent: ua || null,
    }
  }

  const isIos = /iPhone|iPad|iPod/i.test(ua)
  const isAndroid = /Android/i.test(ua)
  const isMobile = isIos || isAndroid || /Mobile/i.test(ua)
  return {
    platforma: isMobile ? 'mobile_web' : 'desktop_web',
    standalone: false,
    qurilmaNomi: qurilmaNominiAjrat(ua),
    userAgent: ua || null,
  }
}

export function qurilmaThrottleTozala() {
  _oxirgiYozish.clear()
}

export async function qurilmaniQaydEt({ prisma, userId, request, source = '' } = {}) {
  let keshKalit = ''
  try {
    if (!prisma?.ilovaQurilma?.upsert || !userId || !request) return false
    const header = request.headers?.get?.('x-ilova-platforma') || ''
    const userAgent = request.headers?.get?.('user-agent') || ''
    const malumot = platformaniAniqlash({ header, userAgent, source })
    keshKalit = `${userId}:${malumot.platforma}`
    const hozir = Date.now()
    const oxirgi = _oxirgiYozish.get(keshKalit) || 0
    if (hozir - oxirgi < THROTTLE_MS) return false

    if (_oxirgiYozish.size >= MAX_CACHE) {
      for (const [k, t] of _oxirgiYozish.entries()) {
        if (hozir - t >= THROTTLE_MS) _oxirgiYozish.delete(k)
        if (_oxirgiYozish.size < MAX_CACHE * 0.8) break
      }
      if (_oxirgiYozish.size >= MAX_CACHE) {
        const birinchi = _oxirgiYozish.keys().next().value
        if (birinchi) _oxirgiYozish.delete(birinchi)
      }
    }
    _oxirgiYozish.set(keshKalit, hozir)

    await prisma.ilovaQurilma.upsert({
      where: { userId_platforma: { userId, platforma: malumot.platforma } },
      create: {
        userId,
        platforma: malumot.platforma,
        qurilmaNomi: malumot.qurilmaNomi,
        userAgent: malumot.userAgent,
        standalone: malumot.standalone,
        kirishSoni: 1,
        oxirgiKirishAt: new Date(hozir),
      },
      update: {
        qurilmaNomi: malumot.qurilmaNomi,
        userAgent: malumot.userAgent,
        standalone: malumot.standalone,
        kirishSoni: { increment: 1 },
        oxirgiKirishAt: new Date(hozir),
      },
    })
    return true
  } catch (err) {
    // Jadval hali migratsiya qilinmagan (P2021) yoki mock muhit — asosiy so'rovni yiqitmaymiz
    if (keshKalit && err?.code !== 'P2021' && err?.code !== 'P2022') {
      _oxirgiYozish.delete(keshKalit)
    }
    return false
  }
}
