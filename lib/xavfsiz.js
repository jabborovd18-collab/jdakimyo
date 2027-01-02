// lib/xavfsiz.js
//
// Kriptografik va kirish-tekshiruv yordamchilari.
//
// Barcha maxfiy kalit taqqoslashlari, tasodifiy kodlar va yuklangan
// fayllarning haqiqiy bayt sarlavhasi (magic bytes) tekshiruvi shu yerda
// jamlanadi — shunda loyihada zaif `Math.random()` yoki `===` qolmaydi.
import crypto from 'node:crypto'
import dns from 'node:dns/promises'
import net from 'node:net'

/**
 * Ikki satrni vaqt bo'yicha doimiy tarzda (constant-time) solishtiradi.
 *
 * SHA-256 orqali bir xil uzunlikdagi xeshlarga o'tkazib `timingSafeEqual`
 * chaqiriladi, shuning uchun satr uzunligi har xil bo'lganda ham erta
 * qaytish (timing oracle) yuz bermaydi.
 *
 * Muhim: chaqiruvchi bo'sh kalit (`!expected`) ni alohida rad etishi kerak.
 */
export function vaqtBoyichaTeng(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false
  const hA = crypto.createHash('sha256').update(a, 'utf8').digest()
  const hB = crypto.createHash('sha256').update(b, 'utf8').digest()
  return crypto.timingSafeEqual(hA, hB)
}

/**
 * CSPRNG (`crypto.randomInt`) orqali belgilangan alifbodan tasodifiy kod tuzadi.
 */
export function tasodifiyKod(alifbo, uzunlik) {
  if (typeof alifbo !== 'string' || alifbo.length === 0) {
    throw new Error("Alifbo bo'sh bo'lishi mumkin emas")
  }
  if (!Number.isInteger(uzunlik) || uzunlik < 1) {
    throw new Error("Uzunlik musbat butun son bo'lishi kerak")
  }
  let natija = ''
  for (let i = 0; i < uzunlik; i++) {
    natija += alifbo[crypto.randomInt(0, alifbo.length)]
  }
  return natija
}

/**
 * CSPRNG orqali `[min, maxExclusive)` oraliqda tasodifiy butun son qaytaradi.
 */
export function tasodifiySon(min, maxExclusive) {
  return crypto.randomInt(min, maxExclusive)
}

/**
 * Kriptografik tasodifiy hex satr yaratadi (masalan, xona egasi tokeni).
 */
export function tasodifiyBelgilar(baytlar = 24) {
  return crypto.randomBytes(baytlar).toString('hex')
}

function bufferGaOtkaz(manba) {
  if (!manba) return null
  if (Buffer.isBuffer(manba)) return manba
  if (manba instanceof ArrayBuffer) return Buffer.from(manba)
  if (ArrayBuffer.isView(manba)) {
    return Buffer.from(manba.buffer, manba.byteOffset, manba.byteLength)
  }
  return null
}

/**
 * Yuklangan rasmning haqiqiy MIME turini sehrli baytlar (magic bytes)
 * bo'yicha aniqlaydi. Brauzer yuborgan `file.type` ga ishonib bo'lmaydi.
 *
 * @returns {'image/jpeg'|'image/png'|'image/gif'|'image/webp'|null}
 */
export function rasmSehrliBaytTuri(manba) {
  const buf = bufferGaOtkaz(manba)
  if (!buf || buf.length < 4) return null

  // JPEG: FF D8 FF
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return 'image/jpeg'
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buf.length >= 8 &&
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return 'image/png'
  }

  // GIF: GIF87a yoki GIF89a
  if (buf.length >= 6) {
    const sig = buf.subarray(0, 6).toString('ascii')
    if (sig === 'GIF87a' || sig === 'GIF89a') {
      return 'image/gif'
    }
  }

  // WebP: RIFF....WEBP
  if (
    buf.length >= 12 &&
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'image/webp'
  }

  return null
}

/**
 * Yuklangan PDF faylning haqiqiy `%PDF-` sarlavhasini tekshiradi.
 */
export function pdfSehrliBaytmi(manba) {
  const buf = bufferGaOtkaz(manba)
  if (!buf || buf.length < 5) return false
  return buf.subarray(0, 5).toString('ascii') === '%PDF-'
}

/**
 * Audio faylning haqiqiy MIME turini sehrli baytlar bo'yicha aniqlaydi (foydalanuvchi yuborgan file.type ga ishonmaydi).
 * @returns {'audio/mpeg'|'audio/mp4'|'audio/wav'|'audio/ogg'|'audio/webm'|null}
 */
export function audioSehrliBaytTuri(manba) {
  const buf = bufferGaOtkaz(manba)
  if (!buf || buf.length < 12) return null

  if (buf.subarray(0, 3).toString('ascii') === 'ID3') return 'audio/mpeg'
  if (buf[0] === 0xff && (buf[1] & 0xe0) === 0xe0) return 'audio/mpeg'
  if (buf.subarray(0, 4).toString('ascii') === 'OggS') return 'audio/ogg'
  if (buf.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'WAVE') return 'audio/wav'
  if (buf.subarray(4, 8).toString('ascii') === 'ftyp') return 'audio/mp4'
  if (buf[0] === 0x1a && buf[1] === 0x45 && buf[2] === 0xdf && buf[3] === 0xa3) return 'audio/webm'
  return null
}

/**
 * Brauzerga <a href> / <img src> sifatida beriladigan xavfsiz havola tekshiruvi.
 * Faqat bitta '/' bilan boshlanadigan ichki yo'l (lekin '//' emas!) yoki https:// (ixtiyoriy http://) qabul qilinadi.
 */
export function xavfsizPublicHavola(qiymat, { maxLen = 1000, ruxsatHttp = false } = {}) {
  if (typeof qiymat !== 'string') return null
  const s = qiymat.trim()
  if (!s || s.length > maxLen) return null
  if (/[\u0000-\u001f\u007f]/.test(s)) return null
  if (s.startsWith('/')) {
    if (s.startsWith('//') || s.startsWith('/\\')) return null
    return s
  }
  try {
    const u = new URL(s)
    if (u.username || u.password) return null
    if (u.protocol === 'https:') return u.href
    if (ruxsatHttp && u.protocol === 'http:') return u.href
    return null
  } catch {
    return null
  }
}

const PUSH_ALLOWED_HOST_RE = [
  /^fcm\.googleapis\.com$/i,
  /^android\.googleapis\.com$/i,
  /^updates\.push\.services\.mozilla\.com$/i,
  /^push\.services\.mozilla\.com$/i,
  /^(?:[a-z0-9-]+\.)?push\.apple\.com$/i,
  /^[a-z0-9-]+\.notify\.windows\.com$/i,
]

export function xavfsizPushEndpointmi(rawUrl) {
  if (typeof rawUrl !== 'string') return false
  const s = rawUrl.trim()
  if (s.length < 16 || s.length > 2000) return false
  try {
    const u = new URL(s)
    if (u.protocol !== 'https:') return false
    if (u.username || u.password) return false
    if (u.port && u.port !== '443') return false
    return PUSH_ALLOWED_HOST_RE.some((re) => re.test(u.hostname))
  } catch {
    return false
  }
}

export function ipShaxsiymi(ipRaw) {
  const ip = String(ipRaw || '').trim().toLowerCase()
  const v = net.isIP(ip)
  if (v === 4) {
    const [a, b] = ip.split('.').map(Number)
    if (a === 0 || a === 10 || a === 127) return true
    if (a === 169 && b === 254) return true
    if (a === 172 && b >= 16 && b <= 31) return true
    if (a === 192 && b === 168) return true
    if (a === 100 && b >= 64 && b <= 127) return true
    if (a >= 224) return true
    return false
  }
  if (v === 6) {
    if (ip === '::' || ip === '::1') return true
    if (ip.startsWith('fc') || ip.startsWith('fd') || /^fe[89ab][0-9a-f]:/.test(ip)) return true
    if (ip.startsWith('::ffff:')) return ipShaxsiymi(ip.slice(7))
    return false
  }
  return true
}

const RUXSAT_MEDIA_SUFIKSLAR = [
  '.r2.cloudflarestorage.com',
  '.r2.dev',
  '.public.blob.vercel-storage.com',
  '.blob.vercel-storage.com',
]

function hostRuxsatAllowlistdami(host, qoshimcha = []) {
  const h = String(host || '').toLowerCase()
  if (!h) return false
  if (RUXSAT_MEDIA_SUFIKSLAR.some((s) => h.endsWith(s) || h === s.slice(1))) return true
  const envRaw = `${process.env.MEDIA_ALLOWED_HOSTS || ''},${process.env.AUDIO_ALLOWED_HOSTS || ''}`
  const envHosts = envRaw
    .split(',')
    .map((x) => x.trim().toLowerCase())
    .filter(Boolean)
  for (const rux of [...envHosts, ...qoshimcha]) {
    const clean = String(rux || '').trim().toLowerCase()
    if (!clean) continue
    if (clean.startsWith('*.') && h.endsWith(clean.slice(1))) return true
    if (h === clean) return true
  }
  return false
}

/**
 * Server proksi (audio, qollanma PDF, masala PDF) dan oldin SSRF va DNS rebinding ni bloklaydi:
 * faqat ruxsat etilgan tashqi HTTPS domenlar, ichki/metadata/localhost IP lari taqiqlanadi.
 */
export async function xavfsizTashqiHttpsTekshir(rawUrl, { qoshimchaHostlar = [] } = {}) {
  if (typeof rawUrl !== 'string') return { ok: false, xato: 'URL kerak' }
  const s = rawUrl.trim()
  let u
  try {
    u = new URL(s)
  } catch {
    return { ok: false, xato: 'Noto‘g‘ri URL' }
  }
  if (u.protocol !== 'https:' || u.username || u.password) {
    return { ok: false, xato: 'Faqat parolsiz HTTPS manzilga ruxsat beriladi' }
  }
  const host = u.hostname.toLowerCase()
  if (
    !host ||
    host === 'localhost' ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host.endsWith('.localhost')
  ) {
    return { ok: false, xato: 'Ichki tarmoq manzili taqiqlangan' }
  }
  if (net.isIP(host)) {
    return { ok: false, xato: 'IP manzil o‘rniga ruxsat etilgan domen kiriting' }
  }
  if (!hostRuxsatAllowlistdami(host, qoshimchaHostlar)) {
    return { ok: false, xato: 'Bu tashqi domen xavfsizlik allowlist ro‘yxatida yo‘q' }
  }
  let records = null
  for (let ur = 0; ur < 3; ur += 1) {
    try {
      records = await dns.lookup(host, { all: true })
      if (records && records.length > 0) break
    } catch {
      if (ur < 2) {
        await new Promise((r) => setTimeout(r, ur === 0 ? 120 : 300))
        continue
      }
    }
  }
  if (!records || records.length === 0) {
    try {
      const [v4, v6] = await Promise.all([
        dns.resolve4(host).catch(() => []),
        dns.resolve6(host).catch(() => []),
      ])
      records = [
        ...v4.map((address) => ({ address, family: 4 })),
        ...v6.map((address) => ({ address, family: 6 })),
      ]
    } catch {
      return { ok: false, xato: 'DNS tekshiruvida xatolik' }
    }
  }
  if (!records || records.length === 0) return { ok: false, xato: 'DNS tekshiruvida xatolik' }
  if (records.some((r) => ipShaxsiymi(r.address))) {
    return { ok: false, xato: 'Ichki IP ga yo‘naltirilgan domen taqiqlangan' }
  }
  return { ok: true, url: u.href }
}

/**
 * Admin POST amallari uchun fail-closed CSRF himoyasi:
 * Origin, Referer yoki Sec-Fetch-Site === 'same-origin' va Host mosligi majburiy.
 */
export function adminCsrfTekshir(request) {
  const host = (
    request?.headers?.get?.('x-forwarded-host') ||
    request?.headers?.get?.('host') ||
    ''
  ).toLowerCase()
  if (!host) return false

  const origin = request?.headers?.get?.('origin')
  if (origin) {
    try {
      return new URL(origin).host.toLowerCase() === host
    } catch {
      return false
    }
  }

  const referer = request?.headers?.get?.('referer')
  if (referer) {
    try {
      return new URL(referer).host.toLowerCase() === host
    } catch {
      return false
    }
  }

  const secFetchSite = String(request?.headers?.get?.('sec-fetch-site') || '').toLowerCase()
  return secFetchSite === 'same-origin'
}
