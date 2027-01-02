// proxy.js (Next.js 16)
//
// Elektron doska sessiyasi (`doskaTugaydi`) uchun yagona markaziy API to'sig'i.
// Faqat NextAuth sessiya cookie'si mavjud bo'lgan `/api/*` so'rovlarida tokenni
// tekshiradi (kirmagan so'rovlarga nol yuklama) va doska sessiyasini qat'iy
// allowlist tashqarisidagi shaxsiy/admin/ijtimoiy endpointlarga kiritmaydi.
import { NextResponse } from 'next/server'
import { getToken } from 'next-auth/jwt'
import { doskaApiRuxsatmi } from '@/lib/doska-himoya'
import { authMaxfiyKaliti } from '@/lib/auth-maxfiy-kalit'
import { adminCsrfTekshir } from '@/lib/xavfsiz'

export async function proxy(request) {
  const { pathname } = request.nextUrl
  if (!pathname.startsWith('/api/')) {
    return NextResponse.next()
  }

  // Markaziy fail-closed CSRF himoyasi: barcha state-changing /api/admin/* so‘rovlariga
  const method = String(request.method || 'GET').toUpperCase()
  if (
    pathname.startsWith('/api/admin/') &&
    method !== 'GET' &&
    method !== 'HEAD' &&
    method !== 'OPTIONS' &&
    !adminCsrfTekshir(request)
  ) {
    return NextResponse.json(
      { error: 'CSRF tekshiruvi muvaffaqiyatsiz' },
      { status: 403 },
    )
  }

  // Kirmagan foydalanuvchilar uchun JWT dekod qilmaymiz (nol yuklama)
  const cookieHeader = request.headers.get('cookie') || ''
  if (!cookieHeader.includes('next-auth.session-token')) {
    return NextResponse.next()
  }

  try {
    const token = await getToken({
      req: request,
      secret: authMaxfiyKaliti(),
    })

    if (token?.doskaTugaydi && !doskaApiRuxsatmi(pathname, request.method)) {
      return NextResponse.json(
        { error: 'Elektron doska rejimida bu amalga ruxsat yo‘q' },
        { status: 403 },
      )
    }
  } catch {
    // Token buzuq bo'lsa handler o'zining standart 401 tekshiruvini bajaradi
  }

  return NextResponse.next()
}

export const config = {
  matcher: ['/api/:path*'],
}
