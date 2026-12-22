// lib/auth-mijoz-kalit.js
//
// QR va Telegram kirish oqimlari uchun brauzer bog'lanishi (Channel Binding).
//
// NEGA KERAK: QR kod ichidagi `token` ochiq ekranda (yoki Telegram havolasida)
// ko'rinadi. Agar faqat `token` sessiyaga almashsa, ekrandan skanerlagan begona
// odam tokenni o'z qurilmasida almashtirib sessiyani o'g'irlashi mumkin.
// Shu sababli so'rovchi brauzerga alohida `HttpOnly` maxfiy cookie beriladi
// va bazada faqat uning SHA-256 xeshi saqlanadi.
import { createHash, randomBytes } from 'node:crypto'
import { vaqtBoyichaTeng } from './xavfsiz.js'

export const DOSKA_KALIT_COOKIE = 'jda_doska_kalit'
export const ILOVA_KALIT_COOKIE = 'jda_ilova_kalit'

/** SHA-256 base64url xesh */
export function mijozKalitXesh(kalit) {
  if (typeof kalit !== 'string' || !kalit.trim()) return null
  return createHash('sha256').update(kalit.trim()).digest('base64url')
}

/** Yangi 24-baytli maxfiy kalit va uning bazaga yoziladigan xeshi */
export function mijozKalitYarat() {
  const kalit = randomBytes(24).toString('base64url')
  return { kalit, xesh: mijozKalitXesh(kalit) }
}

/**
 * Request (Web API) yoki NextAuth authorize `req` obyektidan cookie qiymatini o'qiydi.
 */
export function cookieOl(reqOrRequest, nom) {
  if (!reqOrRequest || !nom) return null
  let header = ''
  if (typeof reqOrRequest.headers?.get === 'function') {
    header = reqOrRequest.headers.get('cookie') || ''
  } else if (typeof reqOrRequest.headers?.cookie === 'string') {
    header = reqOrRequest.headers.cookie
  } else if (typeof reqOrRequest.cookies?.get === 'function') {
    const val = reqOrRequest.cookies.get(nom)?.value
    if (val) return val
  }
  if (!header) return null

  const qismlar = header.split(';')
  for (const q of qismlar) {
    const idx = q.indexOf('=')
    if (idx === -1) continue
    const k = q.slice(0, idx).trim()
    if (k === nom) {
      try {
        return decodeURIComponent(q.slice(idx + 1).trim())
      } catch {
        return q.slice(idx + 1).trim()
      }
    }
  }
  return null
}

/**
 * Bazadagi `mijozXesh` bilan taqdim etilgan `kalit` mosligini tekshiradi.
 * Eski/migratsiyadan avvalgi yozuvlarda `saqlanganXesh` null bo'lishi mumkin.
 */
export function mijozKalitMosmi(saqlanganXesh, kalit) {
  if (!saqlanganXesh) return true
  const kirganXesh = mijozKalitXesh(kalit)
  if (!kirganXesh) return false
  return vaqtBoyichaTeng(saqlanganXesh, kirganXesh)
}

/** NextResponse.cookies.set uchun standart xavfsiz parametrlar */
export function mijozCookieParametrlari(maxAgeSec = 600) {
  return {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: maxAgeSec,
  }
}
