// lib/ilova-pazl.js
// Kimyoviy pazl (50 ta rasm: 3x3, 5x5, 7x7) server verifikatori:
// - HMAC-SHA256 imzoli sessiya tokeni (soxta to'g'ridan-to'g'ri LP talabini yopadi)
// - O'lchamga mos Yordam limiti (9 ta -> 2, 25 ta -> 3, 49 ta -> 5)
// - Minimal real yig'ish vaqti tekshiruvi (bot / skriptlardan himoya)
// - Qurilmalararo bulut sinxronizatsiyasi uchun yechilgan rasmlar ro'yxati
import crypto from 'node:crypto'
import { authMaxfiyKaliti } from './auth-maxfiy-kalit.js'

export const PAZL_RASM_SONI = 50 // 0..49
export const PAZL_OLCHAMLAR = [3, 5, 7]

export const PAZL_OLCHAM_LP = {
  3: 1,
  5: 2,
  7: 3,
}

export const PAZL_XATO_JARIMA_MS = 5_000
export const PAZL_NAMUNA_LIMIT = 3

export function pazlOlchamLpOl(olcham) {
  return PAZL_OLCHAM_LP[Number(olcham)] || 1
}

export function pazlYulduzHisobla({ olcham, otganMs, xatoSoni = 0, yordamSoni = 0 }) {
  const maxMs = PAZL_MAX_VAQT_MS[Number(olcham)] || 300_000
  const effMs = Math.max(0, Number(otganMs) || 0) + Math.max(0, Number(xatoSoni) || 0) * PAZL_XATO_JARIMA_MS
  if (xatoSoni <= 1 && yordamSoni === 0 && effMs <= maxMs * 0.45) return 3
  if (xatoSoni <= 4 && effMs <= maxMs * 0.75) return 2
  return 1
}

export const PAZL_YORDAM_LIMIT = {
  3: 2,
  5: 3,
  7: 5,
}

export const PAZL_MIN_VAQT_MS = {
  3: 5_000,
  5: 15_000,
  7: 35_000,
}

export const PAZL_MIN_YURISH = {
  3: 4,
  5: 12,
  7: 24,
}

// Har bir o'lcham uchun qat'iy vaqt chegarasi (vaqt tugasa yutqazish!)
export const PAZL_MAX_VAQT_MS = {
  3: 120_000, // 2 daqiqa
  5: 300_000, // 5 daqiqa
  7: 600_000, // 10 daqiqa
}

// Tarmoq kechikishi uchun yumshoq zaxira (10 soniya)
export const PAZL_TARMOQ_KECHIKISH_MS = 10_000

// 7 kunlik token yoshi (yakun tekshiruvida PAZL_MAX_VAQT_MS ustun turadi)
export const PAZL_MAX_TOKEN_YOSH_MS = 7 * 24 * 60 * 60 * 1000

function maxfiyKalitOl() {
  return authMaxfiyKaliti()
}

function hmacImzola(matn) {
  return crypto
    .createHmac('sha256', maxfiyKalitOl())
    .update(`jda-pazl-v1:${matn}`)
    .digest('base64url')
}

export function pazlParamTekshir(rasm, olcham) {
  const r = Number(rasm)
  const n = Number(olcham)
  if (!Number.isInteger(r) || r < 0 || r >= PAZL_RASM_SONI) {
    return { ok: false, xato: 'Rasm raqami noto‘g‘ri' }
  }
  if (!PAZL_OLCHAMLAR.includes(n)) {
    return { ok: false, xato: 'Pazl o‘lchami 3, 5 yoki 7 bo‘lishi kerak' }
  }
  return { ok: true, rasm: r, olcham: n }
}

export function pazlTokenYarat({
  userId,
  rasm,
  olcham,
  boshlanganAt = Date.now(),
  rid = crypto.randomBytes(8).toString('base64url'),
}) {
  const payload = Buffer.from(
    JSON.stringify({ u: String(userId), r: Number(rasm), n: Number(olcham), t: Number(boshlanganAt), rid: String(rid) }),
    'utf8',
  ).toString('base64url')
  const sig = hmacImzola(payload)
  return `${payload}.${sig}`
}

export function pazlTokenTekshir(token, userId, hozir = Date.now()) {
  if (typeof token !== 'string' || !token.includes('.')) {
    return { ok: false, xato: 'Pazl sessiya tokeni yaroqsiz' }
  }
  const qismlar = token.split('.')
  if (qismlar.length !== 2 || !qismlar[0] || !qismlar[1]) {
    return { ok: false, xato: 'Pazl sessiya tokeni noto‘g‘ri' }
  }
  const [payload, sig] = qismlar
  const kutilgan = hmacImzola(payload)
  const a = Buffer.from(sig, 'utf8')
  const b = Buffer.from(kutilgan, 'utf8')
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return { ok: false, xato: 'Pazl sessiya imzosi noto‘g‘ri' }
  }

  let data
  try {
    data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'))
  } catch {
    return { ok: false, xato: 'Pazl token ma’lumoti buzilgan' }
  }

  if (String(data?.u || '') !== String(userId)) {
    return { ok: false, xato: 'Token boshqa foydalanuvchiga tegishli' }
  }
  const param = pazlParamTekshir(data?.r, data?.n)
  if (!param.ok) return param

  const boshlanganAt = Number(data?.t)
  if (!Number.isFinite(boshlanganAt) || boshlanganAt <= 0 || boshlanganAt > hozir + 30_000) {
    return { ok: false, xato: 'Token vaqti noto‘g‘ri' }
  }
  const otganMs = hozir - boshlanganAt
  if (otganMs > PAZL_MAX_TOKEN_YOSH_MS) {
    return { ok: false, xato: 'Pazl sessiyasi eskirgan, qayta boshlang' }
  }

  return {
    ok: true,
    rasm: param.rasm,
    olcham: param.olcham,
    boshlanganAt,
    otganMs,
    rid: typeof data?.rid === 'string' && data.rid ? data.rid : '',
  }
}

export function pazlYakunTekshir({ token, userId, yordamSoni = 0, yurishlar = null, xatoSoni = 0, hozir = Date.now() }) {
  const tek = pazlTokenTekshir(token, userId, hozir)
  if (!tek.ok) return tek

  const limit = PAZL_YORDAM_LIMIT[tek.olcham] ?? 3
  const y = Number(yordamSoni)
  if (!Number.isInteger(y) || y < 0 || y > limit) {
    return { ok: false, xato: `Yordam soni 0 dan ${limit} gacha bo‘lishi kerak` }
  }

  const xato = Number(xatoSoni ?? 0)
  if (!Number.isInteger(xato) || xato < 0 || xato > 300) {
    return { ok: false, xato: 'Xato soni noto‘g‘ri' }
  }

  const minYurish = PAZL_MIN_YURISH[tek.olcham] ?? 4
  const yr = yurishlar === null || yurishlar === undefined ? NaN : Number(yurishlar)
  if (!Number.isInteger(yr) || yr < minYurish) {
    return { ok: false, xato: 'Yurishlar soni yetarli emas, tekshiruvdan o‘tmadi' }
  }

  const minMs = PAZL_MIN_VAQT_MS[tek.olcham] ?? 5_000
  if (tek.otganMs < minMs) {
    return { ok: false, xato: 'Yig‘ish vaqti juda qisqa, tekshiruvdan o‘tmadi' }
  }

  const maxMs = PAZL_MAX_VAQT_MS[tek.olcham] ?? 300_000
  const effektivOtganMs = tek.otganMs + xato * PAZL_XATO_JARIMA_MS
  if (effektivOtganMs > maxMs + PAZL_TARMOQ_KECHIKISH_MS) {
    return { ok: false, yutqazdi: true, xato: 'Vaqt (xato jarimalari bilan) tugadi — pazl yutqazildi. Qayta boshlang.' }
  }

  const yulduz = pazlYulduzHisobla({
    olcham: tek.olcham,
    otganMs: tek.otganMs,
    xatoSoni: xato,
    yordamSoni: y,
  })

  return {
    ok: true,
    rasm: tek.rasm,
    olcham: tek.olcham,
    yordamSoni: y,
    xatoSoni: xato,
    yulduz,
    otganMs: tek.otganMs,
    effektivOtganMs,
    rid: tek.rid,
  }
}

function pazlRowRasmIdx(row) {
  let idx = NaN
  if (row?.meta && typeof row.meta === 'object' && row.meta.kalit !== undefined) {
    idx = Number(row.meta.kalit)
  }
  if (!Number.isInteger(idx) && typeof row?.noyobKalit === 'string') {
    const m = row.noyobKalit.match(/:pazl:(\d+)(?::(?:3|5|7))?$/)
    if (m) idx = Number(m[1])
  }
  return Number.isInteger(idx) && idx >= 0 && idx < PAZL_RASM_SONI ? idx : -1
}

export function pazlRasmOlinganLp(jurnalQatorlar = [], rasm) {
  const target = Number(rasm)
  let sum = 0
  for (const row of jurnalQatorlar) {
    if (pazlRowRasmIdx(row) === target) {
      sum += Math.max(0, Number(row?.miqdor) || 1)
    }
  }
  return Math.min(3, sum)
}

export function pazlYechilganlarAjrat(jurnalQatorlar = []) {
  const toplami = new Set()
  for (const row of jurnalQatorlar) {
    const idx = pazlRowRasmIdx(row)
    if (idx >= 0) toplami.add(idx)
  }
  return [...toplami].sort((a, b) => a - b)
}
