// lib/mobile-auth.js
// Mobil ilova uchun token-autentifikatsiya.
//
// Nega alohida? NextAuth brauzerda HTTP-only cookie sessiyasi bilan ishlaydi —
// React Native'da bu qulay emas. Shuning uchun mobil ilova login qilganda
// token oladi, uni expo-secure-store'da saqlaydi va har so'rovda
// "Authorization: Bearer <token>" sarlavhasida yuboradi.
//
// Token formati — NextAuth'ning O'Z formati (next-auth/jwt encode/decode),
// brauzer sessiyasi bilan bir xil markaziy kalitda. Ya'ni yangi kutubxona
// ham, ikkinchi maxfiy kalit ham kerak emas.
import crypto from 'crypto'
import { encode, decode } from 'next-auth/jwt'
import { authMaxfiyKaliti } from '@/lib/auth-maxfiy-kalit'
import { parolIzi } from '@/lib/auth-sessiya'

// Mobil Bearer tokenlar uchun domen bilan ajratilgan kalit (doska yoki veb cookie tokenlari bilan almashmaydi)
function mobilKalit() {
  return crypto
    .createHmac('sha256', authMaxfiyKaliti())
    .update('jda-mobile-bearer-v1')
    .digest('hex')
}

// Mobil qurilmada tez-tez qayta login qilish noqulay — 30 kun.
// Eslatma: bloklangan hisob token muddati tugashini kutmaydi, chunki
// getAuthUser() har so'rovda bazadan isBanned'ni qayta tekshiradi.
export const MOBILE_TOKEN_MAX_AGE = 60 * 60 * 24 * 30

// Telegram Mini App (/tg) uchun alohida domen bilan ajratilgan kalit
// va qisqa muddatli (7 kun) faqat o‘yinlar API’lariga cheklangan Bearer token.
function tmaKalit() {
  return crypto
    .createHmac('sha256', authMaxfiyKaliti())
    .update('jda-tma-bearer-v1')
    .digest('hex')
}

export const TMA_TOKEN_MAX_AGE = 60 * 60 * 24 * 7

/** Login muvaffaqiyatli bo'lgach, mobil ilovaga beriladigan token */
export async function issueMobileToken(user) {
  return await encode({
    secret: mobilKalit(),
    maxAge: MOBILE_TOKEN_MAX_AGE,
    token: {
      sub: user.id,
      tokTuri: 'mobil',
      userId: user.userId,
      username: user.username,
      role: user.role,
      fullName: user.fullName,
      parolIzi: parolIzi(user.password),
      sessiyaVersiya: typeof user.sessiyaVersiya === 'number' ? user.sessiyaVersiya : 1,
    },
  })
}

/** Telegram Mini App initData tasdiqlangach beriladigan cheklangan token */
export async function issueTmaToken(user) {
  return await encode({
    secret: tmaKalit(),
    maxAge: TMA_TOKEN_MAX_AGE,
    token: {
      sub: user.id,
      tokTuri: 'tma',
      userId: user.userId,
      username: user.username,
      role: user.role,
      fullName: user.fullName,
      parolIzi: parolIzi(user.password),
      sessiyaVersiya: typeof user.sessiyaVersiya === 'number' ? user.sessiyaVersiya : 1,
    },
  })
}

/**
 * So'rovdagi Bearer tokenni o'qib, ichidagi ma'lumotni qaytaradi.
 * Token yo'q, yaroqsiz yoki mobil tokenga tegishli bo'lmasa — null (xato tashlamaydi).
 */
export async function readBearerToken(request) {
  const header = request.headers.get('authorization') || ''
  if (!header.toLowerCase().startsWith('bearer ')) return null

  const token = header.slice(7).trim()
  if (!token) return null

  try {
    const payload = await decode({ token, secret: mobilKalit() })
    if (!payload?.sub) return null
    if (payload.tokTuri !== 'mobil') return null
    if (payload.doskaTugaydi || payload.doskaSessiyaId) return null
    return payload
  } catch {
    // Yaroqsiz yoki muddati o'tgan token
    return null
  }
}

/**
 * Telegram Mini App (TMA) Bearer tokenini o'qiydi.
 * Oddiy mobil token yoki veb cookie tokenlari bilan almashmaydi.
 */
export async function readTmaToken(request) {
  const header = request?.headers?.get('authorization') || ''
  if (!header.toLowerCase().startsWith('bearer ')) return null

  const token = header.slice(7).trim()
  if (!token) return null

  try {
    const payload = await decode({ token, secret: tmaKalit() })
    if (!payload?.sub) return null
    if (payload.tokTuri !== 'tma') return null
    if (payload.doskaTugaydi || payload.doskaSessiyaId) return null
    return payload
  } catch {
    return null
  }
}
