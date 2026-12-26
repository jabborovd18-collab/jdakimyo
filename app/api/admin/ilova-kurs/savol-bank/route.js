// app/api/admin/ilova-kurs/savol-bank/route.js
// Har bir dars uchun savollar bankini (KursSavolBank) boshqarish: har urinishda tasodifiy to'plam tuzish uchun.
import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { checkAdminAuth } from '@/lib/admin-auth'
import { savollarniNormallashtir } from '@/lib/ilova-kurs'
import { adminCsrfTekshir } from '@/lib/xavfsiz'
import { ilovaKatalogKeshTozala } from '@/lib/ilova-holat-kesh'

export const dynamic = 'force-dynamic'

export async function GET(request) {
  try {
    const { isAdmin, huquq } = await checkAdminAuth('kontent')
    if (!isAdmin || !huquq) {
      return NextResponse.json({ error: "Ruxsat yo'q" }, { status: 403 })
    }
    const url = new URL(request.url)
    const kursId = (url.searchParams.get('kursId') || '').trim()
    const darsRaqam = url.searchParams.get('darsRaqam')
    const q = (url.searchParams.get('q') || '').trim().slice(0, 120)
    const sahifa = Math.max(1, parseInt(url.searchParams.get('page') || '1', 10) || 1)
    const limit = Math.min(200, Math.max(10, parseInt(url.searchParams.get('limit') || '100', 10) || 100))

    const where = {
      faol: true,
      ...(kursId ? { kursId } : {}),
      ...(darsRaqam !== null && darsRaqam !== '' ? { darsRaqam: parseInt(darsRaqam, 10) || 0 } : {}),
    }
    if (q) {
      const raqamQ = /^\d+$/.test(q) ? parseInt(q, 10) : null
      where.OR = [
        { matn: { contains: q, mode: 'insensitive' } },
        ...(raqamQ !== null ? [{ darsRaqam: raqamQ }] : []),
      ]
    }

    const [savollar, jami] = await Promise.all([
      prisma.kursSavolBank.findMany({
        where,
        orderBy: [{ darsRaqam: 'asc' }, { createdAt: 'desc' }],
        skip: (sahifa - 1) * limit,
        take: limit,
        include: { kurs: { select: { id: true, nomi: true } } },
      }),
      (async () => {
        try {
          return typeof prisma.kursSavolBank?.count === 'function'
            ? await prisma.kursSavolBank.count({ where })
            : null
        } catch (err) {
          if (String(err?.message || '').includes('aniqlanmagan')) return null
          throw err
        }
      })(),
    ])
    const jamiSoni = typeof jami === 'number' ? jami : savollar.length
    const sahifalar = Math.max(1, Math.ceil(jamiSoni / limit))
    return NextResponse.json({ success: true, savollar, jami: jamiSoni, sahifa, sahifalar, limit })
  } catch (e) {
    console.error('[admin savol-bank GET]', e)
    return NextResponse.json({ error: 'Server xatosi' }, { status: 500 })
  }
}

export async function POST(request) {
  try {
    if (!adminCsrfTekshir(request)) {
      return NextResponse.json({ error: 'Noto‘g‘ri Origin sarlavhasi' }, { status: 403 })
    }
    const { isAdmin, huquq, user } = await checkAdminAuth('kontent')
    if (!isAdmin || !huquq || !user) {
      return NextResponse.json({ error: "Ruxsat yo'q" }, { status: 403 })
    }

    const body = await request.json().catch(() => ({}))
    const amal = body.amal

    if (amal === 'import') {
      const kursId = String(body.kursId || '').trim()
      const darsRaqam = Math.max(0, Math.min(999, parseInt(body.darsRaqam ?? '0', 10) || 0))
      const qiyinlik = ['oson', 'orta', 'qiyin'].includes(body.qiyinlik) ? body.qiyinlik : 'orta'
      if (!kursId) {
        return NextResponse.json({ error: 'Kursni tanlang' }, { status: 400 })
      }
      const tek = savollarniNormallashtir(body.savollar)
      if (!tek.ok) {
        return NextResponse.json({ error: tek.xato }, { status: 400 })
      }
      const res = await prisma.kursSavolBank.createMany({
        data: tek.savollar.map((s) => ({
          kursId,
          darsRaqam,
          matn: s.matn,
          rasmUrl: s.rasmUrl || null,
          variantlar: s.variantlar,
          togriId: s.togriId,
          izoh: s.izoh || null,
          qiyinlik,
          faol: true,
        })),
      })
      ilovaKatalogKeshTozala()
      return NextResponse.json({ success: true, qoshildi: res.count })
    }

    if (amal === 'tahrir' && body.id) {
      const id = String(body.id).trim()
      const tek = savollarniNormallashtir([body.savol || body])
      if (!tek.ok) {
        return NextResponse.json({ error: tek.xato }, { status: 400 })
      }
      const s = tek.savollar[0]
      const qiyinlik = ['oson', 'orta', 'qiyin'].includes(body.qiyinlik) ? body.qiyinlik : undefined
      const darsRaqam =
        body.darsRaqam !== undefined && body.darsRaqam !== null && String(body.darsRaqam).trim() !== ''
          ? Math.max(0, Math.min(999, parseInt(body.darsRaqam, 10) || 0))
          : undefined
      const yangi = await prisma.kursSavolBank.update({
        where: { id },
        data: {
          matn: s.matn,
          rasmUrl: s.rasmUrl || null,
          variantlar: s.variantlar,
          togriId: s.togriId,
          izoh: s.izoh || null,
          ...(qiyinlik ? { qiyinlik } : {}),
          ...(darsRaqam !== undefined ? { darsRaqam } : {}),
        },
      })
      ilovaKatalogKeshTozala()
      return NextResponse.json({ success: true, savol: yangi })
    }

    if (amal === 'ochir' && body.id) {
      const id = String(body.id)
      await prisma.kursSavolBank.update({
        where: { id },
        data: { faol: false },
      })
      await prisma.auditLog
        .create({
          data: {
            adminId: user.id,
            action: 'SAVOL_BANK_OCHIRILDI',
            targetType: 'KursSavolBank',
            targetId: id,
          },
        })
        .catch(() => {})
      ilovaKatalogKeshTozala()
      return NextResponse.json({ success: true })
    }

    return NextResponse.json({ error: 'Noma’lum amal' }, { status: 400 })
  } catch (e) {
    if (e?.code === 'P2025') {
      return NextResponse.json({ error: 'Savol topilmadi' }, { status: 404 })
    }
    console.error('[admin savol-bank POST]', e)
    return NextResponse.json({ error: 'Server xatosi' }, { status: 500 })
  }
}
