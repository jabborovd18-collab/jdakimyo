// app/api/mobile/auth/login/route.js
// Mobil ilova uchun login. Veb saytdagi login bilan bir xil mantiq
// (lib/credentials.js), farqi — cookie o'rniga token qaytaradi.
import { NextResponse } from 'next/server'
import { verifyCredentials } from '@/lib/credentials'
import { issueMobileToken, MOBILE_TOKEN_MAX_AGE } from '@/lib/mobile-auth'
import { soravchiIp } from '@/lib/ip-cheklov'
import { authXatoMatni } from '@/lib/auth-tekshiruv'

// CORS preflight (sarlavhalar next.config.mjs da)
export { OPTIONS } from '@/lib/cors'

export async function POST(request) {
  try {
    const body = await request.json().catch(() => null)

    if (!body) {
      return NextResponse.json({ error: 'Noto\'g\'ri so\'rov' }, { status: 400 })
    }

    // Mobil ilova ham veb bilan bir xil IP cheklovini oladi: aks holda
    // to'siqni aylanib o'tish uchun shu endpoint yetarli bo'lardi.
    const user = await verifyCredentials(body.login, body.password, soravchiIp(request), {
      userAgent: request.headers.get('user-agent'),
      manba: 'mobil',
    })
    const token = await issueMobileToken(user)

    return NextResponse.json({
      success: true,
      token,
      expiresIn: MOBILE_TOKEN_MAX_AGE,
      user: {
        id: user.id,
        userId: user.userId,
        username: user.username,
        fullName: user.fullName,
        email: user.email,
        avatar: user.avatar,
        role: user.role,
        level_points: user.level_points,
        totalPoints: user.totalPoints,
        currentStreak: user.currentStreak,
      },
    })
  } catch (error) {
    // Ichki texnik xatolarni (Prisma, AUTH_SECRET va h.k.) mijozga ochib bermaymiz
    const xom = String(error?.message || '')
    const texnik = /(prisma|econnrefused|fetch failed|unexpected token|syntaxerror|invalid `prisma|p20\d{2}|stack|jwt|secret|oauth|sozlanmagan)/i.test(xom)
    if (texnik) {
      console.error('[mobile auth login]', error)
      return NextResponse.json({ error: 'Serverda vaqtinchalik xatolik yuz berdi.' }, { status: 500 })
    }
    const status = [400, 401, 403, 429].includes(error?.status) ? error.status : 401
    return NextResponse.json({ error: authXatoMatni(xom) }, { status })
  }
}
