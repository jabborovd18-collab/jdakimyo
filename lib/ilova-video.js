// lib/ilova-video.js
// Cloudflare R2 (S3 SigV4 imzolangan havolalar — kutubxonasiz, 0 KB qo'shimcha paket)
// va 5 TB Google Drive arxiv/import yordamchilari.
import { createHash, createHmac, createSign, randomBytes } from 'node:crypto'

export const VIDEO_RUXSAT_MIME = new Set([
  'video/mp4',
  'video/webm',
  'video/quicktime',
])

export const MAX_R2_VIDEO_BYTES = 500 * 1024 * 1024 // 500 MB (brauzer -> R2 to'g'ridan-to'g'ri)
export const MAX_DRIVE_KOCHIRISH_BYTES = 35 * 1024 * 1024 // 35 MB (Vercel funksiya vaqti uchun xavfsiz chegara)
export const VIDEO_HAVOLA_MUDDATI = 3 * 60 * 60 // 3 soat (uzun darslar va kompyuterda pauza qilib davom ettirishda uzilmasligi uchun)
export const VIDEO_TUGALLASH_FOIZ = 0.92
export const MAX_PLAYBACK_TEZLIK = 2.0
export const DEFAULT_DRIVE_DAVOMIYLIK_SONIYA = 180 // Drive preview uchun server minimal tayanch muddati (3 daq)

/**
 * Test nomi, slugi, mavzusi yoki tartibidan dars raqamini (masalan: "17-dars testi" -> 17) ajratadi.
 */
export function testDarsRaqaminiAjrat(test) {
  if (!test || typeof test !== 'object') return null
  if (test.darsRaqam !== null && test.darsRaqam !== undefined && test.darsRaqam !== '') {
    const aniqDars = Number(test.darsRaqam)
    if (Number.isInteger(aniqDars) && aniqDars > 0 && aniqDars <= 999) return aniqDars
  }
  for (const maydon of [test.nomi, test.slug, test.mavzuNomi]) {
    if (typeof maydon !== 'string') continue
    const m = maydon.match(/(?:^|[-_\s])(\d{1,3})\s*[-–—_]?\s*dars(?=$|[^a-z0-9]|ning|da|ga|dan|ni|lar|lik)/i)
    if (m) {
      const raqam = parseInt(m[1], 10)
      if (Number.isInteger(raqam) && raqam > 0 && raqam <= 999) return raqam
    }
  }
  const tartib = Number(test.tartib)
  if (Number.isInteger(tartib) && tartib > 0 && tartib <= 999) return tartib
  return null
}

/**
 * Videoda haqiqiy ijro manbasi (R2 kalit yoki Drive ID) va faol holat borligini tekshiradi.
 */
export function videoIjroMumkinmi(v) {
  if (!v || v.holat !== 'faol') return false
  if (v.manbaTuri === 'gdrive') return Boolean(v.driveFileId || v.driveHavola)
  if (v.manbaTuri === 'r2') return Boolean(v.r2Kalit)
  return false
}

/**
 * Testni yechishdan oldin ko'rilishi shart bo'lgan videolarni aniqlaydi:
 * 1) Testga qo'lda biriktirilgan faol majburiyVideoId (R2 yoki Drive)
 * 2) Shu dars raqamiga mos barcha faol "dars" (nazariy dars) videolari (avtomatik qulf!)
 */
export function testUchunMajburiyVideolar(test, kursVideolari = []) {
  if (!test || !Array.isArray(kursVideolari) || kursVideolari.length === 0) return []
  const kerakli = []
  const korilganIds = new Set()

  const qosh = (v) => {
    if (!v || !v.id || korilganIds.has(v.id)) return
    if (v.kursId && test.kursId && v.kursId !== test.kursId) return
    if (v.holat !== 'faol') return
    if ((v.r2Kalit !== undefined || v.driveFileId !== undefined) && !videoIjroMumkinmi(v)) return
    korilganIds.add(v.id)
    kerakli.push(v)
  }

  if (test.majburiyVideoId) {
    const bogliq =
      kursVideolari.find((v) => v.id === test.majburiyVideoId) ||
      (test.majburiyVideo?.id === test.majburiyVideoId ? test.majburiyVideo : null)
    qosh(bogliq)
  }

  const darsRaqam = testDarsRaqaminiAjrat(test)
  if (darsRaqam) {
    for (const v of kursVideolari) {
      if (v.bolim === 'dars' && Number(v.darsRaqam) === darsRaqam) {
        qosh(v)
      }
    }
  }

  return kerakli
}

/**
 * Video ko'rish progressini server vaqti (wall-clock) bilan tekshirib yangilaydi.
 * Konsoldan `video.currentTime = 1200` yozib birdan tugatishni bloklaydi!
 */
export function videoProgressHisobla({
  avvalgi = null,
  yangiJoriySoniya = 0,
  jamiSoniya = 0,
  deltaWallSoniya = 0,
  tugadiBosildi = false,
} = {}) {
  const eskiMax = Math.max(0, Math.floor(Number(avvalgi?.maxSoniya) || 0))
  const eskiYigilgan = Math.max(0, Math.floor(Number(avvalgi?.yigilganSoniya) || 0))
  const eskiJami = Math.max(0, Math.floor(Number(avvalgi?.jamiSoniya) || 0))
  const oldinTugagan = Boolean(avvalgi?.tugallandi)

  const jami = Math.max(eskiJami, Math.min(36000, Math.floor(Number(jamiSoniya) || 0)))
  if (jami <= 0) {
    return {
      maxSoniya: eskiMax,
      yigilganSoniya: eskiYigilgan,
      jamiSoniya: 0,
      foiz: 0,
      tugallandi: oldinTugagan,
    }
  }

  const rawJoriy = Math.max(0, Math.min(jami, Math.floor(Number(yangiJoriySoniya) || 0)))
  // Bitta heartbeat oralig'ida kamida 4 soniya real wall-clock o'tishi majburiy (sub-4s spam 0)
  const xavfsizWall = Math.max(0, Math.min(35, Number(deltaWallSoniya) || 0))
  const ruxsatOsish =
    xavfsizWall < 4
      ? 0
      : Math.ceil(xavfsizWall * MAX_PLAYBACK_TEZLIK) + 2

  const yangiMax = oldinTugagan
    ? Math.max(eskiMax, rawJoriy)
    : Math.max(eskiMax, Math.min(rawJoriy, eskiMax + ruxsatOsish))

  // Pauzada turganda (yangiMax oshmasa va tugallangan bo'lmasa) yigilganSoniya ko'paymaydi!
  const haqiqiySiljish = yangiMax > eskiMax
  const realStep = xavfsizWall >= 4 && haqiqiySiljish ? Math.floor(xavfsizWall) : 0
  const yangiYigilgan = Math.min(jami, eskiYigilgan + Math.max(0, realStep))

  const yetarliJoy =
    yangiMax >= Math.floor(jami * VIDEO_TUGALLASH_FOIZ) ||
    (Boolean(tugadiBosildi) && yangiMax >= Math.floor(jami * 0.85))
  const minimalRealVaqt = Math.max(4, Math.floor((jami * 0.85) / MAX_PLAYBACK_TEZLIK))
  const yetarliVaqt = yangiYigilgan >= minimalRealVaqt

  const tugallandi = oldinTugagan || (yetarliJoy && yetarliVaqt)
  const foiz = tugallandi ? 100 : Math.min(99, Math.round((yangiMax / jami) * 100))

  return {
    maxSoniya: yangiMax,
    yigilganSoniya: yangiYigilgan,
    jamiSoniya: jami,
    foiz,
    tugallandi,
  }
}

function s3Encode(str) {
  return encodeURIComponent(String(str)).replace(
    /[!'()*]/g,
    (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`,
  )
}

function s3CanonicalPath(bucket, kalit) {
  const tozaKalit = String(kalit || '').replace(/^\/+/, '')
  const qismlar = [bucket, ...tozaKalit.split('/').filter(Boolean)]
  return '/' + qismlar.map(s3Encode).join('/')
}

function sha256Hex(data) {
  return createHash('sha256').update(data).digest('hex')
}

function hmacRaw(key, msg) {
  return createHmac('sha256', key).update(msg).digest()
}

function hmacHex(key, msg) {
  return createHmac('sha256', key).update(msg).digest('hex')
}

export function r2KonfigOl() {
  const accountId = String(process.env.R2_ACCOUNT_ID || '').trim()
  const accessKeyId = String(process.env.R2_ACCESS_KEY_ID || '').trim()
  const secretAccessKey = String(process.env.R2_SECRET_ACCESS_KEY || '').trim()
  const bucket = String(process.env.R2_BUCKET || 'jda-kurs-videolar').trim()
  return {
    tayyor: Boolean(accountId && accessKeyId && secretAccessKey && bucket),
    accountId,
    accessKeyId,
    secretAccessKey,
    bucket,
    host: accountId ? `${accountId}.r2.cloudflarestorage.com` : '',
    region: 'auto',
  }
}

export function r2KalitYasa({ kursSlug = 'kurs', darsRaqam = 0, turRaqami = 0, faylNomi = 'video.mp4' } = {}) {
  const tozaSlug = String(kursSlug || 'kurs')
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40) || 'kurs'
  const extMatch = String(faylNomi || '').toLowerCase().match(/\.(mp4|webm|mov)$/)
  const ext = extMatch ? extMatch[1] : 'mp4'
  const dars = Math.max(0, Math.min(999, Number(darsRaqam) || 0))
  const tur = Math.max(0, Math.min(999, Number(turRaqami) || 0))
  const tasodif = randomBytes(3).toString('hex')
  return `ilova-kurs/videolar/${tozaSlug}/d${dars}_u${tur}_${Date.now().toString(36)}_${tasodif}.${ext}`
}

export function r2AudioKalitYasa({ kursSlug = 'kurs', darsRaqam = 0, faylNomi = 'audio.mp3', extMajburiy = null } = {}) {
  const tozaSlug = String(kursSlug || 'kurs')
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40) || 'kurs'
  const extMatch = String(faylNomi || '').toLowerCase().match(/\.(mp3|m4a|wav|ogg|aac|webm)$/)
  const ext = extMajburiy || (extMatch ? extMatch[1] : 'mp3')
  const dars = Math.max(0, Math.min(999, Number(darsRaqam) || 0))
  const tasodif = randomBytes(3).toString('hex')
  return `ilova-kurs/audiolar/${tozaSlug}/b${dars}_${Date.now().toString(36)}_${tasodif}.${ext}`
}

/**
 * Cloudflare R2 uchun AWS4-HMAC-SHA256 presigned URL (PUT yuklash yoki GET ko'rish).
 */
export function r2ImzolanganHavola({
  method = 'GET',
  kalit,
  muddatSoniya = VIDEO_HAVOLA_MUDDATI,
  konfig = r2KonfigOl(),
  now = new Date(),
  contentType = null,
  contentLength = null,
} = {}) {
  if (!konfig.tayyor) {
    throw new Error('Cloudflare R2 kalitlari (.env: R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY) sozlanmagan.')
  }
  if (!kalit || typeof kalit !== 'string') {
    throw new Error('R2 obyekt kaliti bo‘sh.')
  }

  const m = String(method).toUpperCase()
  const expires = Math.max(60, Math.min(7 * 24 * 3600, Math.floor(Number(muddatSoniya) || 1200)))
  const iso = now.toISOString().replace(/[:-]|\.\d{3}/g, '')
  const dateStamp = iso.slice(0, 8)
  const region = konfig.region || 'auto'
  const scope = `${dateStamp}/${region}/s3/aws4_request`
  const canonicalUri = s3CanonicalPath(konfig.bucket, kalit)

  const headerPairs = [['host', konfig.host]]
  if (m === 'PUT') {
    if (Number.isFinite(Number(contentLength)) && Number(contentLength) > 0) {
      headerPairs.push(['content-length', String(Math.floor(Number(contentLength)))])
    }
    if (contentType && typeof contentType === 'string') {
      headerPairs.push(['content-type', contentType.trim().toLowerCase()])
    }
  }
  headerPairs.sort((a, b) => a[0].localeCompare(b[0]))
  const signedHeaders = headerPairs.map(([k]) => k).join(';')
  const canonicalHeaders = headerPairs.map(([k, v]) => `${k}:${v}\n`).join('')

  const query = [
    ['X-Amz-Algorithm', 'AWS4-HMAC-SHA256'],
    ['X-Amz-Credential', `${konfig.accessKeyId}/${scope}`],
    ['X-Amz-Date', iso],
    ['X-Amz-Expires', String(expires)],
    ['X-Amz-SignedHeaders', signedHeaders],
  ]
  query.sort((a, b) => a[0].localeCompare(b[0]))
  const canonicalQuery = query.map(([k, v]) => `${s3Encode(k)}=${s3Encode(v)}`).join('&')

  const canonicalReq = [
    m,
    canonicalUri,
    canonicalQuery,
    canonicalHeaders,
    signedHeaders,
    'UNSIGNED-PAYLOAD',
  ].join('\n')

  const stringToSign = [
    'AWS4-HMAC-SHA256',
    iso,
    scope,
    sha256Hex(canonicalReq),
  ].join('\n')

  const kDate = hmacRaw(`AWS4${konfig.secretAccessKey}`, dateStamp)
  const kRegion = hmacRaw(kDate, region)
  const kService = hmacRaw(kRegion, 's3')
  const kSigning = hmacRaw(kService, 'aws4_request')
  const signature = hmacHex(kSigning, stringToSign)

  return `https://${konfig.host}${canonicalUri}?${canonicalQuery}&X-Amz-Signature=${signature}`
}

function r2AuthSarlavha({ method, kalit, konfig, now = new Date() }) {
  const m = String(method).toUpperCase()
  const iso = now.toISOString().replace(/[:-]|\.\d{3}/g, '')
  const dateStamp = iso.slice(0, 8)
  const region = konfig.region || 'auto'
  const scope = `${dateStamp}/${region}/s3/aws4_request`
  const canonicalUri = s3CanonicalPath(konfig.bucket, kalit)
  const canonicalHeaders = `host:${konfig.host}\nx-amz-content-sha256:UNSIGNED-PAYLOAD\nx-amz-date:${iso}\n`
  const signedHeaders = 'host;x-amz-content-sha256;x-amz-date'
  const canonicalReq = [m, canonicalUri, '', canonicalHeaders, signedHeaders, 'UNSIGNED-PAYLOAD'].join('\n')
  const stringToSign = ['AWS4-HMAC-SHA256', iso, scope, sha256Hex(canonicalReq)].join('\n')

  const kDate = hmacRaw(`AWS4${konfig.secretAccessKey}`, dateStamp)
  const kRegion = hmacRaw(kDate, region)
  const kService = hmacRaw(kRegion, 's3')
  const kSigning = hmacRaw(kService, 'aws4_request')
  const signature = hmacHex(kSigning, stringToSign)

  return {
    url: `https://${konfig.host}${canonicalUri}`,
    headers: {
      'x-amz-date': iso,
      'x-amz-content-sha256': 'UNSIGNED-PAYLOAD',
      Authorization: `AWS4-HMAC-SHA256 Credential=${konfig.accessKeyId}/${scope}, SignedHeaders=${signedHeaders}, Signature=${signature}`,
    },
  }
}

export async function r2ObyektniOchir(kalit) {
  const konfig = r2KonfigOl()
  if (!konfig.tayyor || !kalit) return { ok: false, otkazib: true }
  const { url, headers } = r2AuthSarlavha({ method: 'DELETE', kalit, konfig })
  const res = await fetch(url, { method: 'DELETE', headers, signal: AbortSignal.timeout(12000) })
  return { ok: res.ok || res.status === 204 || res.status === 404, status: res.status }
}

// =============================================================================
// 5 TB GOOGLE DRIVE ARXIV VA IMPORT YORDAMCHILARI
// =============================================================================

export function driveFileIdAjrat(kirish) {
  if (typeof kirish !== 'string') return null
  const s = kirish.trim()
  if (!s) return null

  const mPath = s.match(/\/file\/d\/([a-zA-Z0-9_-]{15,80})/)
  if (mPath) return mPath[1]

  const mParam = s.match(/[?&]id=([a-zA-Z0-9_-]{15,80})/)
  if (mParam) return mParam[1]

  if (/^[a-zA-Z0-9_-]{15,80}$/.test(s)) return s
  return null
}

export function drivePreviewUrl(fileId) {
  const id = driveFileIdAjrat(fileId)
  return id ? `https://drive.google.com/file/d/${id}/preview` : null
}

export function driveKonfigOl() {
  const raw = String(process.env.GOOGLE_DRIVE_SERVICE_ACCOUNT_JSON || '').trim()
  const folderId = String(process.env.GOOGLE_DRIVE_FOLDER_ID || '').trim() || null
  if (!raw) return { tayyor: false, folderId, creds: null }
  try {
    const parsed = JSON.parse(raw.startsWith('{') ? raw : Buffer.from(raw, 'base64').toString('utf8'))
    if (parsed?.client_email && parsed?.private_key) {
      return { tayyor: true, folderId, creds: parsed }
    }
  } catch {}
  return { tayyor: false, folderId, creds: null }
}

function base64Url(input) {
  return Buffer.from(input).toString('base64url')
}

let _driveTokenCache = { token: null, tugashMs: 0 }

export async function googleDriveTokenOl() {
  const cfg = driveKonfigOl()
  if (!cfg.tayyor) return null
  if (_driveTokenCache.token && Date.now() < _driveTokenCache.tugashMs) {
    return _driveTokenCache.token
  }
  const hozir = Math.floor(Date.now() / 1000)
  const header = base64Url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }))
  const claim = base64Url(
    JSON.stringify({
      iss: cfg.creds.client_email,
      scope: 'https://www.googleapis.com/auth/drive.readonly',
      aud: 'https://oauth2.googleapis.com/token',
      exp: hozir + 3600,
      iat: hozir,
    }),
  )
  const signer = createSign('RSA-SHA256')
  signer.update(`${header}.${claim}`)
  const sig = signer.sign(cfg.creds.private_key, 'base64url')
  const assertion = `${header}.${claim}.${sig}`

  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion,
    }),
    signal: AbortSignal.timeout(12000),
  })
  if (!res.ok) return null
  const data = await res.json().catch(() => null)
  const token = data?.access_token || null
  if (token) {
    const ttlMs = Math.max(60_000, Math.min(55 * 60_000, ((Number(data?.expires_in) || 3600) - 300) * 1000))
    _driveTokenCache = { token, tugashMs: Date.now() + ttlMs }
  }
  return token
}

export async function driveVideolarRoyxati({ qidir = '', folderId = null } = {}) {
  const token = await googleDriveTokenOl()
  if (!token) return { ok: false, error: 'Google Drive Service Account ulanmagan', fayllar: [] }
  const cfg = driveKonfigOl()
  const targetFolder = folderId || cfg.folderId
  const shartlar = ["mimeType contains 'video/'", 'trashed = false']
  if (targetFolder && /^[a-zA-Z0-9_-]{10,80}$/.test(targetFolder)) {
    shartlar.push(`'${targetFolder}' in parents`)
  }
  const tozaQ = String(qidir || '').replace(/['\\]/g, '').trim().slice(0, 60)
  if (tozaQ) shartlar.push(`name contains '${tozaQ}'`)

  const params = new URLSearchParams({
    q: shartlar.join(' and '),
    fields: 'files(id,name,size,mimeType,modifiedTime,videoMediaMetadata)',
    orderBy: 'modifiedTime desc',
    pageSize: '40',
    supportsAllDrives: 'true',
    includeItemsFromAllDrives: 'true',
  })
  const res = await fetch(`https://www.googleapis.com/drive/v3/files?${params.toString()}`, {
    headers: { Authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(15000),
  })
  if (!res.ok) {
    return { ok: false, error: `Google Drive API xatosi (${res.status})`, fayllar: [] }
  }
  const data = await res.json().catch(() => ({}))
  const fayllar = (data.files || []).map((f) => ({
    id: f.id,
    nomi: f.name,
    hajmBayt: Number(f.size) || 0,
    mimeType: f.mimeType,
    davomiylikSoniya: f.videoMediaMetadata?.durationMillis
      ? Math.round(Number(f.videoMediaMetadata.durationMillis) / 1000)
      : null,
    yangilanganAt: f.modifiedTime || null,
  }))
  return { ok: true, fayllar }
}
