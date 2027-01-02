// games/server-handlers.js
// Kelajakdagi modulli o'yinlar uchun server-side validatsiya, imzoli sessiya tokenlari
// (anti-cheat replay + minimal real vaqt tekshiruvi) va LP qoidalari reestri.
import crypto from 'node:crypto'
import { authMaxfiyKaliti } from '@/lib/auth-maxfiy-kalit'
import { vaqtBoyichaTeng } from '@/lib/xavfsiz'

export const TG_API_HEADERS = {
  'X-Robots-Tag': 'noindex, nofollow, noarchive',
  'Cache-Control': 'no-store, private, max-age=0',
}

export const OYIN_SERVER_QOIDALARI = {
  // Misol:
  // 'formula-sprint': {
  //   maxBall: 5000,
  //   minVaqtMs: 5000,
  //   maxVaqtMs: 300_000,
  //   lpHisobla: ({ ball, galaba }) => (galaba && ball >= 50 ? 1 : 0),
  //   tekshir: (body) => ({ ok: true, ball: Number(body.ball) }),
  // },
}

const STANDART_QOIDA = {
  maxBall: 100000,
  minVaqtMs: 3000,
  maxVaqtMs: 3_600_000,
  lpHisobla: ({ galaba = false }) => (galaba ? 1 : 0),
  tekshir: (body) => {
    const ball = Number(body?.ball)
    if (!Number.isFinite(ball) || ball < 0) {
      return { ok: false, error: 'Ball noto‘g‘ri' }
    }
    if (ball > 100000) {
      return { ok: false, error: 'Ball chegaradan oshdi' }
    }
    return { ok: true, ball: Math.floor(ball) }
  },
}

export function oyinQoidasiniOl(slug) {
  const toza = String(slug || '').trim().toLowerCase()
  const maxsus = Object.prototype.hasOwnProperty.call(OYIN_SERVER_QOIDALARI, toza)
    ? OYIN_SERVER_QOIDALARI[toza]
    : null
  return {
    ...STANDART_QOIDA,
    ...(maxsus || {}),
  }
}

function sessiyaSirKaliti() {
  return crypto
    .createHmac('sha256', authMaxfiyKaliti())
    .update('jda-tg-oyin-sessiya-v1')
    .digest()
}

/**
 * Serverda boshlangan modulli o‘yin sessiyasi uchun HMAC-SHA256 imzoli token yaratadi.
 */
export function oyinSessiyaTokenYarat({ userId, oyinSlug, sessiyaId, seed, boshlandiAt = Date.now() }) {
  const yuk = Buffer.from(
    JSON.stringify({
      u: String(userId),
      g: String(oyinSlug),
      s: String(sessiyaId),
      r: Number(seed) || 1,
      t: Number(boshlandiAt) || Date.now(),
    }),
    'utf8',
  ).toString('base64url')
  const imzo = crypto.createHmac('sha256', sessiyaSirKaliti()).update(yuk).digest('base64url')
  return `${yuk}.${imzo}`
}

/**
 * Modulli o‘yin sessiya tokenini tekshiradi:
 * - Imzo haqiqiy bo‘lishi shart (timing-safe)
 * - Foydalanuvchi va o‘yin slug’i mos kelishi shart
 * - Minimal va maksimal real vaqt chegaralari tekshiriladi
 */
export function oyinSessiyaTokenTekshir(
  token,
  {
    userId,
    oyinSlug,
    minVaqtMs = STANDART_QOIDA.minVaqtMs,
    maxVaqtMs = STANDART_QOIDA.maxVaqtMs,
    hozirMs = Date.now(),
  } = {},
) {
  if (typeof token !== 'string' || !token.includes('.')) {
    return { ok: false, error: 'O‘yin sessiyasi tokeni topilmadi' }
  }
  const qismlar = token.split('.')
  if (qismlar.length !== 2) {
    return { ok: false, error: 'O‘yin sessiyasi tokeni yaroqsiz' }
  }
  const [yuk, kelganImzo] = qismlar
  if (!yuk || !kelganImzo) {
    return { ok: false, error: 'O‘yin sessiyasi tokeni yaroqsiz' }
  }
  const kutilganImzo = crypto.createHmac('sha256', sessiyaSirKaliti()).update(yuk).digest('base64url')
  if (!vaqtBoyichaTeng(kelganImzo, kutilganImzo)) {
    return { ok: false, error: 'O‘yin sessiyasi imzosi mos kelmadi' }
  }

  let data = null
  try {
    data = JSON.parse(Buffer.from(yuk, 'base64url').toString('utf8'))
  } catch {
    return { ok: false, error: 'O‘yin sessiyasi o‘qilmadi' }
  }
  if (!data || data.u !== String(userId) || data.g !== String(oyinSlug) || !data.s) {
    return { ok: false, error: 'O‘yin sessiyasi boshqa hisob yoki o‘yinga tegishli' }
  }
  const boshlandiAt = Number(data.t)
  if (!Number.isFinite(boshlandiAt) || boshlandiAt <= 0 || boshlandiAt > hozirMs + 10_000) {
    return { ok: false, error: 'O‘yin boshlanish vaqti noto‘g‘ri' }
  }
  const otganMs = hozirMs - boshlandiAt
  if (otganMs < minVaqtMs) {
    return { ok: false, error: 'O‘yin juda tez yakunlandi — qayta urinib ko‘ring' }
  }
  if (otganMs > maxVaqtMs) {
    return { ok: false, error: 'O‘yin sessiyasi muddati tugagan — qayta boshlang' }
  }

  return {
    ok: true,
    sessiyaId: String(data.s),
    seed: Number(data.r) || 1,
    boshlandiAt,
    otganMs,
  }
}
