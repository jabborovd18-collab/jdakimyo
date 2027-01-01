// lib/api-auth.js
// API route'lar uchun yagona auth kirish nuqtasi.
//
// Ikkala mijozni ham qo'llab-quvvatlaydi:
//   • Veb sayt   — NextAuth cookie sessiyasi
//   • Mobil ilova — Authorization: Bearer <token>
//
// Foydalanish:
//   const user = await getAuthUser(request)
//   if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
import { getServerSession } from 'next-auth'
import { authOptions } from '@/app/api/auth/[...nextauth]/route'
import { readBearerToken, readTmaToken } from './mobile-auth'
import { prisma } from './prisma'
import { sessiyaYaroqlimi } from './auth-sessiya'

function mobilApiYolimi(request) {
  if (!request?.url) return false
  try {
    const pathname = new URL(request.url).pathname
    return pathname === '/api/mobile' || pathname.startsWith('/api/mobile/')
  } catch {
    return String(request.url).includes('/api/mobile/')
  }
}

/**
 * Telegram Mini App (TMA) tokeni faqat o‘yinlar va arena reyting/profil yo‘llarida amal qiladi.
 * Admin, ustoz, to‘lov va boshqa maxfiy endpointlarda qat’iyan rad etiladi.
 */
export function tmaApiRuxsatmi(request) {
  if (!request?.url) return false
  let pathname = ''
  try {
    pathname = new URL(request.url).pathname
  } catch {
    pathname = String(request.url).split('?')[0]
  }
  return (
    pathname === '/api/tg' ||
    pathname.startsWith('/api/tg/') ||
    pathname.startsWith('/api/ilova/kurs/arena-') ||
    pathname.startsWith('/api/ilova/kurs/profil/')
  )
}

/**
 * Joriy foydalanuvchini qaytaradi yoki null.
 * `/api/mobile/*` (`CORS: *`) yo'llarida faqat Authorization: Bearer qabul qilinadi
 * (veb cookie fallback yopiq — O'RTA #5).
 * @returns {Promise<{id:string,userId:string,username:string,role:string,fullName:string|null,source:'web'|'mobile'|'tma'}|null>}
 */
export async function getAuthUser(request) {
  // 1) Mobil token
  const payload = request ? await readBearerToken(request) : null
  if (payload) {
    if (payload.tokTuri !== 'mobil' || payload.doskaTugaydi || payload.doskaSessiyaId) return null
    // Token 30 kun yashaydi, shuning uchun bloklanish, rol o'zgarishi va
    // chiqish/parol rotatsiyasi (`sessiyaVersiya`) darhol kuchga kiradi.
    const user = await prisma.user.findUnique({
      where: { id: payload.sub },
      select: {
        id: true,
        userId: true,
        username: true,
        role: true,
        fullName: true,
        isBanned: true,
        password: true,
        emailVerified: true,
        sessiyaVersiya: true,
      },
    })

    if (!user || user.isBanned) return null
    if (!sessiyaYaroqlimi(payload.parolIzi, payload.iat, user, payload.sessiyaVersiya)) return null

    return {
      id: user.id,
      userId: user.userId,
      username: user.username,
      role: user.role,
      fullName: user.fullName,
      source: 'mobile',
    }
  }

  // 2) Telegram Mini App (TMA) cheklangan tokeni
  const tmaPayload = request ? await readTmaToken(request) : null
  if (tmaPayload) {
    if (!tmaApiRuxsatmi(request)) return null
    const user = await prisma.user.findUnique({
      where: { id: tmaPayload.sub },
      select: {
        id: true,
        userId: true,
        username: true,
        role: true,
        fullName: true,
        isBanned: true,
        password: true,
        emailVerified: true,
        sessiyaVersiya: true,
      },
    })

    if (!user || user.isBanned) return null
    if (!sessiyaYaroqlimi(tmaPayload.parolIzi, tmaPayload.iat, user, tmaPayload.sessiyaVersiya)) return null

    return {
      id: user.id,
      userId: user.userId,
      username: user.username,
      role: user.role,
      fullName: user.fullName,
      source: 'tma',
    }
  }

  // `/api/mobile/*` ochiq CORS ga ega: veb brauzer cookie'sini qabul qilmaymiz
  if (mobilApiYolimi(request)) {
    return null
  }

  // 3) Veb sessiya
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) return null

  return {
    id: session.user.id,
    userId: session.user.userId,
    username: session.user.username,
    role: session.user.role,
    fullName: session.user.fullName ?? null,
    doskaTugaydi: session.user.doskaTugaydi ?? null,
    source: 'web',
  }
}
