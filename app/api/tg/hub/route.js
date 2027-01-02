// app/api/tg/hub/route.js
// Telegram Mini App Hub: foydalanuvchi profili, Arena LP/Liga, barcha faol o‘yinlar,
// har bir o‘yindagi qisqa natija va umumiy Top-20 reyting.
// Optimallashtirilgan: dublikat DB so‘rovlarisiz yagona parallel paket!
import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { ilovaSessiyaOl } from '@/lib/ilova-sessiya'
import { isAdminRole } from '@/lib/roles'
import { arenaProfilFormatla } from '@/lib/ilova-arena-lp'
import { tozala } from '@/lib/maxfiylik'
import { TG_API_HEADERS } from '@/games/server-handlers'
import { faolOyinlar } from '@/games/registry'
import { foydalanuvchiOyinQisqaHolatlari, umumiyArenaReytingOl } from '@/games/reyting'
import { kunlikTopshiriqlarHolati, yutuqlarHolatiOl } from '@/games/progress'
import { referalniTasdiqlaAgarTayyor, referalStatistikaOl } from '@/games/referal'
import { oxirgiBellashuvlarOl } from '@/games/bellashuv'
import { dostlarRoyxatiOl } from '@/games/dostlar'

export const dynamic = 'force-dynamic'

export async function GET(request) {
  try {
    const session = await ilovaSessiyaOl(request)
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Avval tizimga kiring' }, { status: 401, headers: TG_API_HEADERS })
    }
    const userId = session.user.id
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        userId: true,
        username: true,
        fullName: true,
        avatar: true,
        role: true,
        isBanned: true,
        privacySettings: true,
      },
    })
    if (!user || user.isBanned) {
      return NextResponse.json({ error: 'Kirish cheklangan' }, { status: 403, headers: TG_API_HEADERS })
    }

    const adminmi = isAdminRole(user.role)

    // Yagona parallel DB paket (ortiqcha ketma-ket kutishsiz!)
    const [
      pendingRef,
      profilRowInitial,
      row2048,
      lpGuruhlar,
      modulHolatlar,
      reyting,
      kunlik,
      referal,
      bellashuvlar,
      dostlar,
    ] = await Promise.all([
      prisma.ilovaArenaReferal.findUnique({
        where: { taklifQilingan: userId },
        select: { holat: true },
      }),
      prisma.ilovaArenaProfil.findUnique({ where: { userId } }),
      prisma.ilovaArena2048.findUnique({
        where: { userId },
        select: { engYuqoriElement: true, engYuqoriBall: true, engYuqoriBosqich: true },
      }),
      prisma.ilovaArenaLpJurnal.groupBy({
        by: ['oyin'],
        where: { userId },
        _sum: { miqdor: true },
        _count: { _all: true },
      }),
      prisma.ilovaArenaOyinHolat.findMany({
        where: { userId },
        select: { oyinSlug: true, engYuqoriBall: true, daraja: true, oynalganSoni: true, galabaSoni: true },
      }),
      umumiyArenaReytingOl({ userId, adminmi, tur: 'jami', limit: 20 }),
      kunlikTopshiriqlarHolati(userId),
      referalStatistikaOl(userId, user.userId),
      oxirgiBellashuvlarOl(userId),
      dostlarRoyxatiOl(userId),
    ])

    let profilRow = profilRowInitial
    if (pendingRef?.holat === 'kutilmoqda') {
      const refNat = await referalniTasdiqlaAgarTayyor(userId).catch(() => null)
      if (refNat?.ok) {
        profilRow = await prisma.ilovaArenaProfil.findUnique({ where: { userId } })
      }
    }

    const [qisqaHolatlar, yutuqlar] = await Promise.all([
      foydalanuvchiOyinQisqaHolatlari(userId, { row2048, lpGuruhlar, modulHolatlar }),
      yutuqlarHolatiOl(userId, {
        profilRow,
        row2048,
        modulHolatlar,
        lpOyinlar: lpGuruhlar,
        refTasdiqlangan: referal?.tasdiqlanganSoni ?? 0,
      }),
    ])

    return NextResponse.json(
      {
        ok: true,
        user: {
          id: user.id,
          userId: user.userId,
          username: user.username,
          fullName: user.fullName || user.username,
          avatar: user.avatar || null,
          role: user.role,
        },
        arenaProfil: arenaProfilFormatla(profilRow),
        oyinlar: faolOyinlar(),
        qisqaHolatlar,
        reyting,
        kunlik,
        yutuqlar,
        referal,
        bellashuvlar,
        dostlar,
        maxfiylik: (() => {
          const m = tozala(user.privacySettings)
          return {
            reyting: m.reyting,
            profil: m.profil,
            oyinNatijalar: m.oyinNatijalar,
            yutuqlar: m.yutuqlar,
          }
        })(),
      },
      { headers: TG_API_HEADERS },
    )
  } catch (err) {
    console.error('[TG hub GET]', err?.message)
    return NextResponse.json({ error: 'Hub yuklanmadi' }, { status: 500, headers: TG_API_HEADERS })
  }
}
