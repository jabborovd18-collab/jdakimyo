// app/api/auth/parol-tiklash/route.js
// Email OTP orqali parolni tiklash va Google/Telegram hisoblari uchun
// birinchi parol o'rnatish endpointi.
import { NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '../[...nextauth]/route'
import { soravchiIp } from '@/lib/ip-cheklov'
import { parolTiklashBajar, parolTiklashKodiYubor } from '@/lib/parol-tiklash'

export async function POST(request) {
  try {
    const session = await getServerSession(authOptions)
    if (session?.user?.doskaTugaydi) {
      return NextResponse.json(
        { error: 'Elektron doskada parolni tiklab bo‘lmaydi.' },
        { status: 403 }
      )
    }

    const body = await request.json().catch(() => null)
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ error: 'So‘rov ma’lumotlari noto‘g‘ri.' }, { status: 400 })
    }

    const ip = soravchiIp(request)
    const amal = body.amal

    if (amal === 'kod_yubor') {
      const natija = await parolTiklashKodiYubor({ email: body.email, ip })
      if (!natija.ok) {
        return NextResponse.json({ error: natija.xato }, { status: natija.status || 400 })
      }
      return NextResponse.json({ success: true, message: natija.xabar })
    }

    if (amal === 'tikla') {
      const natija = await parolTiklashBajar({
        email: body.email,
        kod: body.kod,
        yangiParol: body.yangiParol,
        ip,
        request,
      })
      if (!natija.ok) {
        return NextResponse.json({ error: natija.xato }, { status: natija.status || 400 })
      }
      return NextResponse.json({ success: true, message: natija.xabar })
    }

    return NextResponse.json({ error: 'Noto‘g‘ri amal.' }, { status: 400 })
  } catch (error) {
    if (error?.message === 'KOD_ISHLATILGAN') {
      return NextResponse.json(
        { error: 'Kod allaqachon ishlatilgan. Yangi kod so‘rang.' },
        { status: 409 }
      )
    }
    console.error('[Parol tiklash POST]', error)
    return NextResponse.json({ error: 'Parolni tiklashda xatolik yuz berdi.' }, { status: 500 })
  }
}
