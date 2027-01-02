import { NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import bcrypt from 'bcryptjs'
import { authOptions } from '../[...nextauth]/route'
import { prisma } from '@/lib/prisma'
import { profilLogYoz } from '@/lib/profil-log'
import { tezlikOshdimiDb } from '@/lib/tezlik-cheklov'
import { parolniTekshir } from '@/lib/auth-tekshiruv'
import { parolIzi, sessiyaYangilaTokenYarat } from '@/lib/auth-sessiya'

export async function POST(request) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Kirish talab qilinadi' }, { status: 401 })
    }
    if (session.user.doskaTugaydi) {
      return NextResponse.json(
        { error: "Elektron doskada parolni o'zgartirib bo'lmaydi" },
        { status: 403 }
      )
    }

    const cheklov = await tezlikOshdimiDb(`auth_parol_ozgartir:${session.user.id}`, [
      { soni: 5, oynaMs: 15 * 60 * 1000, xabar: 'Parol o‘zgartirish urinishlari ko‘paydi. 15 daqiqa kuting.' },
      { soni: 12, oynaMs: 24 * 60 * 60 * 1000, xabar: 'Kunlik parol o‘zgartirish limiti tugadi.' },
    ]).catch(() => null)
    if (cheklov) {
      return NextResponse.json({ error: cheklov }, { status: 429 })
    }

    const body = await request.json().catch(() => null)
    const { currentPassword, newPassword } = body || {}
    if (typeof currentPassword !== 'string' || typeof newPassword !== 'string') {
      return NextResponse.json({ error: "Parol ma'lumotlari noto'g'ri" }, { status: 400 })
    }
    const parolTek = parolniTekshir(newPassword)
    if (!parolTek.ok) {
      return NextResponse.json({ error: parolTek.xato }, { status: 400 })
    }
    if (currentPassword === newPassword) {
      return NextResponse.json({ error: 'Yangi parol avvalgi paroldan farq qilishi kerak' }, { status: 400 })
    }

    const user = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: { password: true, parolOrnatilgan: true, isBanned: true }
    })
    if (!user) {
      return NextResponse.json({ error: 'Foydalanuvchi topilmadi' }, { status: 404 })
    }
    if (user.isBanned) {
      return NextResponse.json({ error: 'Hisobingiz bloklangan' }, { status: 403 })
    }
    if (user.parolOrnatilgan === false) {
      return NextResponse.json(
        { error: 'Hisobingizga hali parol o‘rnatilmagan. «Parolni tiklash / o‘rnatish» orqali birinchi parolni qo‘ying.' },
        { status: 400 }
      )
    }
    if (!(await bcrypt.compare(currentPassword, user.password))) {
      await profilLogYoz({
        userId: session.user.id,
        toifa: 'xavfsizlik',
        amal: 'PAROL_XATO_URINISH',
        sarlavha: "Parol o'zgartirishda xato joriy parol",
        holat: 'ogohlantirish',
        request,
      })
      return NextResponse.json({ error: "Joriy parol noto'g'ri" }, { status: 400 })
    }

    const yangiHash = await bcrypt.hash(newPassword, 12)
    const yangilangan = await prisma.user.update({
      where: { id: session.user.id },
      data: {
        password: yangiHash,
        parolOrnatilgan: true,
        sessiyaVersiya: { increment: 1 },
      },
      select: { sessiyaVersiya: true },
    })

    await profilLogYoz({
      userId: session.user.id,
      toifa: 'xavfsizlik',
      amal: 'PAROL_OZGARDI',
      sarlavha: "Hisob paroli o'zgartirildi",
      holat: 'muvaffaqiyat',
      request,
    })

    // Joriy brauzer sessiyasi uzilib qolmasligi uchun 60s imzolangan yangilash tokeni
    // qaytaramiz — boshqa barcha qurilmalar esa avtomatik chiqarib yuboriladi (YUQORI #7).
    const sessiyaYangilaToken = sessiyaYangilaTokenYarat({
      userId: session.user.id,
      iz: parolIzi(yangiHash),
      versiya: yangilangan.sessiyaVersiya,
    })

    return NextResponse.json({
      success: true,
      message: "Parol muvaffaqiyatli o'zgartirildi",
      sessiyaYangilaToken,
    })
  } catch (error) {
    console.error('[Change password]', error)
    return NextResponse.json({ error: "Parolni o'zgartirib bo'lmadi" }, { status: 500 })
  }
}
