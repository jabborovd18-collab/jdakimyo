// app/api/ilova/kurs/elon/tasdiq/route.js
// Axborot markazidagi e'lonni "Tanishdim" deb tasdiqlash.
import { NextResponse } from 'next/server'
import { ilovaSessiyaOl } from '@/lib/ilova-sessiya'
import { prisma } from '@/lib/prisma'
import { ILOVA_ROBOTS_SARLAVHA } from '@/lib/ilova-kurs'
import { BEPUL_YOPILGAN_XABARLAR, ilovaFaqatBepulBosqichmi } from '@/lib/ilova-bepul'
import { kursAzolikHolati } from '@/lib/ilova-kurs-reyting'

export async function POST(request) {
  try {
    const session = await ilovaSessiyaOl(request)
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Avval tizimga kiring' }, { status: 401, headers: ILOVA_ROBOTS_SARLAVHA })
    }

    const dbUser = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: { id: true, role: true, isBanned: true },
    })
    if (!dbUser || dbUser.isBanned) {
      return NextResponse.json({ error: 'Hisobingiz faol emas' }, { status: 403, headers: ILOVA_ROBOTS_SARLAVHA })
    }

    const { elonId } = await request.json().catch(() => ({}))
    if (!elonId) {
      return NextResponse.json({ error: "E'lon ID kerak" }, { status: 400, headers: ILOVA_ROBOTS_SARLAVHA })
    }

    const bepulBosqich = ilovaFaqatBepulBosqichmi()
    const [azolik, elon] = await Promise.all([
      bepulBosqich ? Promise.resolve(null) : kursAzolikHolati(dbUser.id, dbUser.role || session.user.role),
      prisma.kursElon.findUnique({ where: { id: String(elonId) }, select: { id: true, kursId: true, faol: true } }),
    ])

    if (!elon || !elon.faol) {
      return NextResponse.json({ error: "E'lon topilmadi" }, { status: 404, headers: ILOVA_ROBOTS_SARLAVHA })
    }

    if (elon.kursId && ilovaFaqatBepulBosqichmi()) {
      return NextResponse.json({ error: BEPUL_YOPILGAN_XABARLAR.kurs }, { status: 403, headers: ILOVA_ROBOTS_SARLAVHA })
    }

    if (
      elon.kursId &&
      !azolik.adminmi &&
      (!azolik.kirishRuxsati || !azolik.biriktirilganKurslar.some((k) => k.id === elon.kursId))
    ) {
      return NextResponse.json({ error: 'Bu e’lon boshqa kurs uchun' }, { status: 403, headers: ILOVA_ROBOTS_SARLAVHA })
    }

    try {
      await prisma.kursElonTasdiq.upsert({
        where: { elonId_userId: { elonId: elon.id, userId: session.user.id } },
        create: { elonId: elon.id, userId: session.user.id },
        update: {},
      })
    } catch (err) {
      if (err?.code !== 'P2002') throw err
    }

    return NextResponse.json({ success: true }, { headers: ILOVA_ROBOTS_SARLAVHA })
  } catch (e) {
    console.error('[ilova elon tasdiq]', e)
    return NextResponse.json({ error: 'Server xatosi' }, { status: 500, headers: ILOVA_ROBOTS_SARLAVHA })
  }
}
