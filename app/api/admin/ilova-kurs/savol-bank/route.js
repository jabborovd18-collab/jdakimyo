// app/api/admin/ilova-kurs/savol-bank/route.js
// Har bir dars uchun savollar bankini (KursSavolBank) boshqarish: har urinishda tasodifiy to'plam tuzish uchun.
import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { checkAdminAuth } from '@/lib/admin-auth'
import { savollarniNormallashtir } from '@/lib/ilova-kurs'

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

    const savollar = await prisma.kursSavolBank.findMany({
      where: {
        ...(kursId ? { kursId } : {}),
        ...(darsRaqam !== null && darsRaqam !== '' ? { darsRaqam: parseInt(darsRaqam, 10) || 0 } : {}),
      },
      orderBy: [{ darsRaqam: 'asc' }, { createdAt: 'desc' }],
      include: { kurs: { select: { id: true, nomi: true } } },
    })
    return NextResponse.json({ success: true, savollar })
  } catch (e) {
    console.error('[admin savol-bank GET]', e)
    return NextResponse.json({ error: 'Server xatosi' }, { status: 500 })
  }
}

export async function POST(request) {
  try {
    const { isAdmin, huquq } = await checkAdminAuth('kontent')
    if (!isAdmin || !huquq) {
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
      return NextResponse.json({ success: true, qoshildi: res.count })
    }

    if (amal === 'ochir' && body.id) {
      await prisma.kursSavolBank.delete({ where: { id: String(body.id) } })
      return NextResponse.json({ success: true })
    }

    return NextResponse.json({ error: 'Noma’lum amal' }, { status: 400 })
  } catch (e) {
    console.error('[admin savol-bank POST]', e)
    return NextResponse.json({ error: 'Server xatosi' }, { status: 500 })
  }
}
