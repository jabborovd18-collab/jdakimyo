// app/api/ilova/kurs/profil/route.js
// /ilova/kurs ichidan kurs o'quvchisining qisqa profil ma'lumotlarini tahrirlash
// (ism-familiya, o'qish joyi/maktab va kurs maqsadi).
import { NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/app/api/auth/[...nextauth]/route'
import { prisma } from '@/lib/prisma'
import { ILOVA_ROBOTS_SARLAVHA } from '@/lib/ilova-kurs'

export async function POST(request) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json(
        { error: 'Avval tizimga kiring' },
        { status: 401, headers: ILOVA_ROBOTS_SARLAVHA },
      )
    }

    const dbUser = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: { id: true, isBanned: true },
    })
    if (!dbUser || dbUser.isBanned) {
      return NextResponse.json(
        { error: 'Hisobingiz faol emas' },
        { status: 403, headers: ILOVA_ROBOTS_SARLAVHA },
      )
    }

    const tana = await request.json().catch(() => ({}))
    const fullName = String(tana?.fullName || '').trim().slice(0, 80)
    const university = String(tana?.university || '').trim().slice(0, 120) || null
    const bio = String(tana?.bio || '').trim().slice(0, 240) || null

    if (fullName.length < 2) {
      return NextResponse.json(
        { error: 'Ism-familiya kamida 2 ta belgi bo‘lsin.' },
        { status: 400, headers: ILOVA_ROBOTS_SARLAVHA },
      )
    }

    const user = await prisma.user.update({
      where: { id: session.user.id },
      data: { fullName, university, bio },
      select: {
        id: true,
        fullName: true,
        username: true,
        university: true,
        bio: true,
      },
    })

    return NextResponse.json({ success: true, user }, { headers: ILOVA_ROBOTS_SARLAVHA })
  } catch (e) {
    console.error('[ilova profil POST]', e)
    return NextResponse.json(
      { error: 'Profilni saqlashda xatolik' },
      { status: 500, headers: ILOVA_ROBOTS_SARLAVHA },
    )
  }
}
