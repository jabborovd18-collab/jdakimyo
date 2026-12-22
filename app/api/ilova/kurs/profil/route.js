// app/api/ilova/kurs/profil/route.js
// /ilova/kurs ichidan kurs o'quvchisining qisqa profil ma'lumotlarini tahrirlash
// (ism-familiya, o'qish joyi/maktab va kurs maqsadi).
import { NextResponse } from 'next/server'
import { ilovaSessiyaOl } from '@/lib/ilova-sessiya'
import { prisma } from '@/lib/prisma'
import { ILOVA_ROBOTS_SARLAVHA } from '@/lib/ilova-kurs'
import { ODDIY_MAXFIYLIK, tozala } from '@/lib/maxfiylik'
import { profilLogYoz } from '@/lib/profil-log'
import { tezlikOshdimiDb } from '@/lib/tezlik-cheklov'

const PROFIL_SAQLASH_TEZLIK = [
  { soni: 20, oynaMs: 60_000, xabar: 'Juda tez saqlayapsiz — biroz kuting.' },
]

export async function POST(request) {
  try {
    const session = await ilovaSessiyaOl(request)
    if (!session?.user?.id) {
      return NextResponse.json(
        { error: 'Avval tizimga kiring' },
        { status: 401, headers: ILOVA_ROBOTS_SARLAVHA },
      )
    }
    if (session.user.doskaTugaydi) {
      return NextResponse.json(
        { error: 'Elektron doskada profilni tahrirlab bo‘lmaydi' },
        { status: 403, headers: ILOVA_ROBOTS_SARLAVHA },
      )
    }

    const cheklov = await tezlikOshdimiDb(`ilova_profil_post:${session.user.id}`, PROFIL_SAQLASH_TEZLIK).catch(() => null)
    if (cheklov) {
      return NextResponse.json({ error: cheklov }, { status: 429, headers: ILOVA_ROBOTS_SARLAVHA })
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

export async function PUT(request) {
  try {
    const session = await ilovaSessiyaOl(request)
    if (!session?.user?.id) {
      return NextResponse.json(
        { error: 'Avval tizimga kiring' },
        { status: 401, headers: ILOVA_ROBOTS_SARLAVHA },
      )
    }
    if (session.user.doskaTugaydi) {
      return NextResponse.json(
        { error: 'Elektron doskada maxfiylikni o‘zgartirib bo‘lmaydi' },
        { status: 403, headers: ILOVA_ROBOTS_SARLAVHA },
      )
    }
    const cheklov = await tezlikOshdimiDb(`ilova_profil_put:${session.user.id}`, PROFIL_SAQLASH_TEZLIK).catch(() => null)
    if (cheklov) {
      return NextResponse.json({ error: cheklov }, { status: 429, headers: ILOVA_ROBOTS_SARLAVHA })
    }

    const dbUser = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: { id: true, isBanned: true, privacySettings: true },
    })
    if (!dbUser || dbUser.isBanned) {
      return NextResponse.json(
        { error: 'Hisobingiz faol emas' },
        { status: 403, headers: ILOVA_ROBOTS_SARLAVHA },
      )
    }

    const tana = await request.json().catch(() => ({}))
    const RUXSAT_DARAJALAR = new Set(['hamma', 'dostlar', 'hech-kim'])
    const qisman = {}
    if (tana?.reyting !== undefined) {
      if (typeof tana.reyting !== 'string' || !RUXSAT_DARAJALAR.has(tana.reyting)) {
        return NextResponse.json(
          { error: 'Reyting maxfiylik qiymati noto‘g‘ri' },
          { status: 400, headers: ILOVA_ROBOTS_SARLAVHA },
        )
      }
      qisman.reyting = tana.reyting
    }
    if (tana?.profil !== undefined) {
      if (typeof tana.profil !== 'string' || !RUXSAT_DARAJALAR.has(tana.profil)) {
        return NextResponse.json(
          { error: 'Profil maxfiylik qiymati noto‘g‘ri' },
          { status: 400, headers: ILOVA_ROBOTS_SARLAVHA },
        )
      }
      qisman.profil = tana.profil
    }
    if (Object.keys(qisman).length === 0) {
      return NextResponse.json(
        { error: 'Yangilanadigan maxfiylik maydoni ko‘rsatilmagan' },
        { status: 400, headers: ILOVA_ROBOTS_SARLAVHA },
      )
    }

    const joriy = tozala(dbUser.privacySettings || ODDIY_MAXFIYLIK)
    const yangi = tozala({ ...joriy, ...qisman })

    await prisma.user.update({
      where: { id: session.user.id },
      data: { privacySettings: yangi },
    })

    await profilLogYoz({
      userId: session.user.id,
      toifa: 'maxfiylik',
      amal: 'ILOVA_MAXFIYLIK_YANGILANDI',
      sarlavha: 'Ilova maxfiylik sozlamasi yangilandi',
      tafsilot: `reyting: ${yangi.reyting}, profil: ${yangi.profil}`,
      holat: 'muvaffaqiyat',
      request,
    }).catch(() => {})

    return NextResponse.json(
      { success: true, maxfiylik: yangi },
      { headers: ILOVA_ROBOTS_SARLAVHA },
    )
  } catch (e) {
    console.error('[ilova profil PUT]', e)
    return NextResponse.json(
      { error: 'Maxfiylik sozlamasini saqlab bo‘lmadi' },
      { status: 500, headers: ILOVA_ROBOTS_SARLAVHA },
    )
  }
}
