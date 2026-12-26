// app/api/admin/ilova-kurs/test/[id]/route.js
// Admin uchun bitta kurs testining batafsil natijalari, savollar statistikasi va UTF-8 CSV eksporti.
import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { checkAdminAuth } from '@/lib/admin-auth'
import { csvYasa, reytingTartibla, testHolatiniHisobla } from '@/lib/ilova-kurs'
import { testDarsRaqaminiAjrat } from '@/lib/ilova-video'
import { sanaVaqt } from '@/lib/sana'

export const dynamic = 'force-dynamic'

export async function GET(request, context) {
  try {
    const { isAdmin, huquq } = await checkAdminAuth('foydalanuvchilar')
    if (!isAdmin || !huquq?.foydalanuvchilar) {
      return NextResponse.json({ error: "Ruxsat yo'q" }, { status: 403 })
    }

    const { id } = await context.params

    const test = await prisma.kursMavzuTest.findUnique({
      where: { id },
      include: {
        kurs: { select: { id: true, nomi: true, slug: true } },
      },
    })
    if (!test) {
      return NextResponse.json({ error: 'Test topilmadi' }, { status: 404 })
    }

    const [urinishlar, jamiBirinchiSoni, mukofotlar] = await Promise.all([
      prisma.kursMavzuUrinish.findMany({
        where: { testId: id, holat: 'yakunlandi', urinishRaqami: 1 },
        take: 1000,
        select: {
          id: true,
          testId: true,
          userId: true,
          urinishRaqami: true,
          savolTartibi: true,
          javoblar: true,
          holat: true,
          ball: true,
          jamiSavollar: true,
          foiz: true,
          sarflanganSoniya: true,
          yakunlandiXP: true,
          boshlanganVaqt: true,
          yakunlanganVaqt: true,
          user: {
            select: {
              id: true,
              username: true,
              fullName: true,
              email: true,
              role: true,
              telegramUlanish: { select: { username: true } },
            },
          },
        },
        orderBy: [{ ball: 'desc' }, { sarflanganSoniya: 'asc' }, { yakunlanganVaqt: 'asc' }],
      }),
      typeof prisma.kursMavzuUrinish.count === 'function'
        ? prisma.kursMavzuUrinish.count({ where: { testId: id, holat: 'yakunlandi', urinishRaqami: 1 } })
        : Promise.resolve(null),
      prisma.kursTopMukofot.findMany({
        where: { testId: id },
        include: {
          user: { select: { id: true, username: true, fullName: true } },
        },
        orderBy: [{ orin: 'asc' }, { olinganVaqt: 'desc' }],
      }),
    ])

    const xomBirinchi = urinishlar.filter((u) => u.urinishRaqami === 1)
    const talabaBirinchi = reytingTartibla(
      xomBirinchi.filter((u) => u.user?.role !== 'admin' && u.user?.role !== 'superadmin'),
    )
    const adminBirinchi = xomBirinchi.filter(
      (u) => u.user?.role === 'admin' || u.user?.role === 'superadmin',
    )
    const birinchiUrinishlar = [...talabaBirinchi, ...adminBirinchi]
    const mukofotMap = new Map(mukofotlar.map((m) => [m.userId, m]))

    const url = new URL(request.url)
    if (url.searchParams.get('format') === 'csv') {
      const ustunlar = [
        "O'rin",
        "Ism-familiya",
        'Username',
        'Telegram',
        'Ball',
        'Jami savollar',
        'Foiz (%)',
        'Sarflangan vaqt (s)',
        'Yakunlash XP',
        '24s TOP-5 o‘rni',
        '24s TOP-5 XP',
        'Yakunlangan vaqt (Toshkent)',
      ]
      let orinCounter = 0
      const qatorlar = birinchiUrinishlar.map((u) => {
        const adminmi = u.user?.role === 'admin' || u.user?.role === 'superadmin'
        if (!adminmi) orinCounter += 1
        const m = mukofotMap.get(u.userId)
        return [
          adminmi ? 'Admin' : orinCounter,
          u.user?.fullName || u.user?.username || '',
          u.user?.username || '',
          u.user?.telegramUlanish?.username ? `@${u.user.telegramUlanish.username}` : '',
          u.ball,
          u.jamiSavollar,
          u.foiz,
          u.sarflanganSoniya ?? '',
          u.yakunlandiXP,
          m ? m.orin : '',
          m ? m.xp : 0,
          sanaVaqt(u.yakunlanganVaqt),
        ]
      })

      const csv = csvYasa(ustunlar, qatorlar)
      return new NextResponse(csv, {
        status: 200,
        headers: {
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': `attachment; filename="${test.slug}-natijalar.csv"`,
        },
      })
    }

    // Savollar kesimidagi aniqlik statistikasi (faqat 1-urinishlar; bankli testlarni ham qamrab oladi)
    const asosiySavollar = Array.isArray(test.savollar) ? test.savollar : []
    let savollar = asosiySavollar
    if ((test.savolBankDanSoni || 0) > 0 || asosiySavollar.length === 0) {
      const darsRaqam = (Number.isInteger(test.darsRaqam) ? test.darsRaqam : testDarsRaqaminiAjrat(test)) || 0
      const bankSavollar =
        typeof prisma.kursSavolBank?.findMany === 'function'
          ? await prisma.kursSavolBank.findMany({
              where: { kursId: test.kursId, darsRaqam, faol: true },
              orderBy: { createdAt: 'asc' },
              take: 500,
              select: { id: true, matn: true, togriId: true },
            })
          : []
      const korilgan = new Set()
      savollar = []
      for (const s of [...asosiySavollar, ...bankSavollar]) {
        if (!s?.id || korilgan.has(s.id)) continue
        korilgan.add(s.id)
        savollar.push(s)
      }
    }
    const savolStat = savollar.map((s, idx) => {
      let togriSoni = 0
      let jamiJavob = 0
      for (const u of birinchiUrinishlar) {
        if (u.user?.role === 'admin' || u.user?.role === 'superadmin') continue
        if (Array.isArray(u.savolTartibi) && u.savolTartibi.length > 0 && !u.savolTartibi.includes(s.id)) continue
        jamiJavob += 1
        if (u.javoblar && u.javoblar[s.id] === s.togriId) {
          togriSoni += 1
        }
      }
      return {
        tartib: idx + 1,
        id: s.id,
        matn: s.matn,
        togriSoni,
        jamiJavob,
        foiz: jamiJavob > 0 ? Math.round((togriSoni / jamiJavob) * 100) : 0,
      }
    })

    return NextResponse.json({
      success: true,
      test: {
        ...test,
        haqiqiyHolat: testHolatiniHisobla(test),
      },
      birinchiUrinishlar: birinchiUrinishlar.map((u) => ({
        ...u,
        mukofot: mukofotMap.get(u.userId) || null,
      })),
      barchaUrinishSoni: jamiBirinchiSoni ?? urinishlar.length,
      mukofotlar,
      savolStat,
    })
  } catch (e) {
    console.error('[admin ilova-kurs test]', e)
    return NextResponse.json({ error: 'Test natijalarini yuklashda xatolik' }, { status: 500 })
  }
}
