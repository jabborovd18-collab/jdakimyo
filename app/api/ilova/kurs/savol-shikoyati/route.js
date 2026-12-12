// app/api/ilova/kurs/savol-shikoyati/route.js
// Test savolidagi xatolik haqida o'quvchi xabarini (IlovaSavolShikoyat) qabul qilish.
import { NextResponse } from 'next/server'
import { ilovaSessiyaOl } from '@/lib/ilova-sessiya'
import { prisma } from '@/lib/prisma'
import { isAdminRole } from '@/lib/roles'
import { ILOVA_ROBOTS_SARLAVHA } from '@/lib/ilova-kurs'
import { kursAzolikHolati } from '@/lib/ilova-kurs-reyting'
import { testDarsRaqaminiAjrat } from '@/lib/ilova-video'
import {
  savolMatniniAjrat,
  shikoyatKiritishniTekshir,
} from '@/lib/ilova-savol-shikoyati'

export const dynamic = 'force-dynamic'

const SPAM_OYNA_MS = 10 * 60 * 1000
const SPAM_MAX_SONI = 15

export async function POST(request) {
  try {
    const session = await ilovaSessiyaOl(request)
    if (!session?.user?.id) {
      return NextResponse.json(
        { error: 'Avval tizimga kiring' },
        { status: 401, headers: ILOVA_ROBOTS_SARLAVHA },
      )
    }

    const userId = session.user.id
    const dbUser = await prisma.user.findUnique({
      where: { id: userId },
      select: { role: true, isBanned: true },
    })
    if (!dbUser || dbUser.isBanned) {
      return NextResponse.json(
        { error: 'Kirish cheklangan' },
        { status: 403, headers: ILOVA_ROBOTS_SARLAVHA },
      )
    }

    const azolik = await kursAzolikHolati(userId, dbUser.role || session.user.role)
    if (!azolik.kirishRuxsati) {
      return NextResponse.json(
        { error: 'Kurs a’zoligi topilmadi' },
        { status: 403, headers: ILOVA_ROBOTS_SARLAVHA },
      )
    }

    const tana = await request.json().catch(() => null)
    const tek = shikoyatKiritishniTekshir(tana)
    if (!tek.ok) {
      return NextResponse.json(
        { error: tek.xato },
        { status: 400, headers: ILOVA_ROBOTS_SARLAVHA },
      )
    }
    const { testId, urinishId, savolId, sabab, izoh } = tek.qiymat

    const test = await prisma.kursMavzuTest.findUnique({
      where: { id: testId },
      select: {
        id: true,
        kursId: true,
        slug: true,
        nomi: true,
        mavzuNomi: true,
        darsRaqam: true,
        tartib: true,
        savollar: true,
      },
    })
    if (!test) {
      return NextResponse.json(
        { error: 'Test topilmadi' },
        { status: 404, headers: ILOVA_ROBOTS_SARLAVHA },
      )
    }

    const adminmi = isAdminRole(dbUser.role || session.user.role)
    const ruxsatKursIds = new Set(azolik.biriktirilganKurslar.map((k) => k.id))
    if (!adminmi && !ruxsatKursIds.has(test.kursId)) {
      return NextResponse.json(
        { error: 'Bu testga kirish ruxsatingiz yo‘q' },
        { status: 403, headers: ILOVA_ROBOTS_SARLAVHA },
      )
    }

    let urinishSavolIds = null
    if (urinishId) {
      const urinish = await prisma.kursMavzuUrinish.findUnique({
        where: { id: urinishId },
        select: { id: true, userId: true, testId: true, savolTartibi: true },
      })
      if (!urinish || urinish.userId !== userId || urinish.testId !== testId) {
        return NextResponse.json(
          { error: 'Test urinishi topilmadi' },
          { status: 403, headers: ILOVA_ROBOTS_SARLAVHA },
        )
      }
      if (Array.isArray(urinish.savolTartibi)) {
        urinishSavolIds = new Set(urinish.savolTartibi.map((id) => String(id)))
      }
    }

    const testSavollar = Array.isArray(test.savollar) ? test.savollar : []
    let topilganSavol = testSavollar.find((s) => String(s?.id || '') === savolId) || null

    if (!topilganSavol && prisma.kursSavolBank?.findFirst) {
      const darsRaqam = testDarsRaqaminiAjrat(test) || 0
      topilganSavol = await prisma.kursSavolBank.findFirst({
        where: { id: savolId, kursId: test.kursId, darsRaqam },
        select: { id: true, matn: true },
      })
      if (!topilganSavol) {
        topilganSavol = await prisma.kursSavolBank.findFirst({
          where: { id: savolId, kursId: test.kursId },
          select: { id: true, matn: true },
        })
      }
    }

    const urinishdaBormi = urinishSavolIds ? urinishSavolIds.has(savolId) : false
    if (!topilganSavol && !urinishdaBormi) {
      return NextResponse.json(
        { error: 'Savol ushbu testda topilmadi' },
        { status: 404, headers: ILOVA_ROBOTS_SARLAVHA },
      )
    }

    const mavjudOchiq = await prisma.ilovaSavolShikoyat.findFirst({
      where: { userId, testId, savolId, holat: 'yangi' },
      select: { id: true, holat: true },
    })
    if (mavjudOchiq) {
      return NextResponse.json(
        {
          success: true,
          allaqachon: true,
          shikoyat: mavjudOchiq,
          message: 'Bu savol bo‘yicha xabaringiz allaqachon qabul qilingan.',
        },
        { headers: ILOVA_ROBOTS_SARLAVHA },
      )
    }

    const chegaraVaqti = new Date(Date.now() - SPAM_OYNA_MS)
    const oxirgiSoni = await prisma.ilovaSavolShikoyat.count({
      where: { userId, createdAt: { gte: chegaraVaqti } },
    })
    if (oxirgiSoni >= SPAM_MAX_SONI) {
      return NextResponse.json(
        { error: 'Juda ko‘p xabar yuborildi. Biroz kutib qayta urinib ko‘ring.' },
        { status: 429, headers: ILOVA_ROBOTS_SARLAVHA },
      )
    }

    const yaratilgan = await prisma.ilovaSavolShikoyat.create({
      data: {
        userId,
        testId,
        urinishId,
        savolId,
        sabab,
        izoh,
        savolMatn: savolMatniniAjrat(topilganSavol),
      },
      select: { id: true, holat: true, createdAt: true },
    })

    return NextResponse.json(
      {
        success: true,
        allaqachon: false,
        shikoyat: yaratilgan,
        message: 'Xabaringiz yuborildi. Ustozlar tez orada tekshiradi.',
      },
      { headers: ILOVA_ROBOTS_SARLAVHA },
    )
  } catch (e) {
    console.error('[ilova/kurs savol-shikoyati POST]', e)
    return NextResponse.json(
      { error: 'Xabarni saqlashda xatolik yuz berdi' },
      { status: 500, headers: ILOVA_ROBOTS_SARLAVHA },
    )
  }
}
