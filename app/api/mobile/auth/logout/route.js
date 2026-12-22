// app/api/mobile/auth/logout/route.js
// 30 kunlik Mobil Bearer JWT tokenlarini serverdan darhol bekor qilish (O'RTA #4).
// `sessiyaVersiya` ni oshirish orqali barcha eski Bearer tokenlar yaroqsizga aylanadi.
import { NextResponse } from 'next/server'
import { getAuthUser } from '@/lib/api-auth'
import { prisma } from '@/lib/prisma'
import { profilLogYoz } from '@/lib/profil-log'

export { OPTIONS } from '@/lib/cors'

export async function POST(request) {
  try {
    const user = await getAuthUser(request)
    if (!user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    await prisma.user.update({
      where: { id: user.id },
      data: { sessiyaVersiya: { increment: 1 } },
    })

    await profilLogYoz({
      userId: user.id,
      toifa: 'xavfsizlik',
      amal: 'MOBIL_CHIQISH',
      sarlavha: 'Mobil sessiyalar bekor qilindi',
      holat: 'muvaffaqiyat',
      request,
    })

    return NextResponse.json({ success: true, message: 'Barcha mobil sessiyalar yakunlandi.' })
  } catch (error) {
    console.error('[mobile auth logout]', error)
    return NextResponse.json({ error: 'Chiqishda xatolik yuz berdi' }, { status: 500 })
  }
}
