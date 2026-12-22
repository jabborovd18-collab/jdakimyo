// app/api/ilova/kurs/savol-shikoyati/route.js
// Test savolidagi xatolik haqida o'quvchi xabarini (IlovaSavolShikoyat) qabul qilish.
import { NextResponse } from 'next/server'
import { ilovaSessiyaOl } from '@/lib/ilova-sessiya'
import { prisma } from '@/lib/prisma'
import { isAdminRole } from '@/lib/roles'
import { ILOVA_ROBOTS_SARLAVHA } from '@/lib/ilova-kurs'
import {
  BEPUL_YOPILGAN_XABARLAR,
  bepulOchiqTestlarniAjrat,
  ilovaFaqatBepulBosqichmi,
} from '@/lib/ilova-bepul'
import { kursAzolikHolati } from '@/lib/ilova-kurs-reyting'
import { testDarsRaqaminiAjrat } from '@/lib/ilova-video'
import {
  savolMatniniAjrat,
  shikoyatKiritishniTekshir,
} from '@/lib/ilova-savol-shikoyati'

export const dynamic = 'force-dynamic'

const SPAM_OYNA_MS = 10 * 60 * 1000
const SPAM_MAX_SONI = 15
const shikoyatNavbatMap = new Map()

function ixtiyoriyMetodOl(obyekt, metod) {
  if (!obyekt) return null
  try {
    const fn = obyekt[metod]
    return typeof fn === 'function' ? fn.bind(obyekt) : null
  } catch {
    return null
  }
}

async function shikoyatQulfiBilan(kalit, vazifa) {
  const oldingi = shikoyatNavbatMap.get(kalit) || Promise.resolve()
  let yakunla
  const joriy = new Promise((resolve) => {
    yakunla = resolve
  })
  const zanjir = oldingi.then(() => joriy)
  shikoyatNavbatMap.set(kalit, zanjir)
  try {
    await oldingi
    return await vazifa()
  } finally {
    yakunla()
    if (shikoyatNavbatMap.get(kalit) === zanjir) {
      shikoyatNavbatMap.delete(kalit)
    }
  }
}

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

    const bepulBosqich = ilovaFaqatBepulBosqichmi()
    const azolik = bepulBosqich ? null : await kursAzolikHolati(userId, dbUser.role || session.user.role)
    if (!bepulBosqich && !azolik.kirishRuxsati) {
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
        testTuri: true,
        sinf: true,
        holat: true,
        majburiyVideoId: true,
        darsRaqam: true,
        tartib: true,
        savolBankDanSoni: true,
        savollar: true,
        kurs: { select: { id: true, faol: true, ketmaKet: true, turkumTuri: true } },
      },
    })
    if (!test) {
      return NextResponse.json(
        { error: 'Test topilmadi' },
        { status: 404, headers: ILOVA_ROBOTS_SARLAVHA },
      )
    }

    if (bepulBosqich) {
      const ochiq = await bepulOchiqTestlarniAjrat([test], prisma)
      if (!ochiq.length) {
        return NextResponse.json(
          { error: BEPUL_YOPILGAN_XABARLAR.test },
          { status: 403, headers: ILOVA_ROBOTS_SARLAVHA },
        )
      }
    } else {
      const adminmi = isAdminRole(dbUser.role || session.user.role)
      const ruxsatKursIds = new Set(azolik.biriktirilganKurslar.map((k) => k.id))
      if (!adminmi && !ruxsatKursIds.has(test.kursId)) {
        return NextResponse.json(
          { error: 'Bu testga kirish ruxsatingiz yo‘q' },
          { status: 403, headers: ILOVA_ROBOTS_SARLAVHA },
        )
      }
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
    const urinishdaBormi = urinishSavolIds ? urinishSavolIds.has(savolId) : false
    let topilganSavol = testSavollar.find((s) => String(s?.id || '') === savolId) || null

    const bankFindFirst = ixtiyoriyMetodOl(prisma.kursSavolBank, 'findFirst')
    const bankdanQidirishMumkin =
      (test.savolBankDanSoni || 0) > 0 || testSavollar.length === 0 || urinishdaBormi
    if (!topilganSavol && bankFindFirst && bankdanQidirishMumkin) {
      const darsRaqam = (Number.isInteger(test.darsRaqam) ? test.darsRaqam : testDarsRaqaminiAjrat(test)) || 0
      topilganSavol = await bankFindFirst({
        where: { id: savolId, kursId: test.kursId, darsRaqam },
        select: { id: true, matn: true },
      })
      // Nega faqat urinishdaBormi paytda kengaytirish: boshqa yopiq pullik dars savol bankiga
      // urinishId siz shikoyat bog'lab bo'lmasligi uchun.
      if (!topilganSavol && urinishdaBormi) {
        topilganSavol = await bankFindFirst({
          where: { id: savolId, kursId: test.kursId },
          select: { id: true, matn: true },
        })
      }
    }

    if (!topilganSavol && !urinishdaBormi) {
      return NextResponse.json(
        { error: 'Savol ushbu testda topilmadi' },
        { status: 404, headers: ILOVA_ROBOTS_SARLAVHA },
      )
    }

    const saqlashVazifa = async (db) => {
      // Nega User qatorini FOR UPDATE qilish: IlovaSavolShikoyat da (userId, testId, savolId, holat='yangi')
      // qisman noyob indeksi yo'q; ko'p nusxali serverless muhitda qayta urinish dublikat yozmasin.
      const queryRaw = ixtiyoriyMetodOl(db, '$queryRaw')
      if (queryRaw) {
        await queryRaw`SELECT "id" FROM "User" WHERE "id" = ${userId} FOR UPDATE`
      }
      const shikoyatModel = ixtiyoriyMetodOl(db?.ilovaSavolShikoyat, 'findFirst')
        ? db.ilovaSavolShikoyat
        : prisma.ilovaSavolShikoyat
      const mavjudOchiq = await shikoyatModel.findFirst({
        where: { userId, testId, savolId, holat: 'yangi' },
        select: { id: true, holat: true },
      })
      if (mavjudOchiq) {
        return { holat: 'allaqachon', shikoyat: mavjudOchiq }
      }

      const chegaraVaqti = new Date(Date.now() - SPAM_OYNA_MS)
      const oxirgiSoni = await shikoyatModel.count({
        where: { userId, createdAt: { gte: chegaraVaqti } },
      })
      if (oxirgiSoni >= SPAM_MAX_SONI) {
        return { holat: 'spam' }
      }

      const yaratilgan = await shikoyatModel.create({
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
      return { holat: 'yangi', shikoyat: yaratilgan }
    }

    const txFn = ixtiyoriyMetodOl(prisma, '$transaction')
    const natija = await shikoyatQulfiBilan(`${userId}:${testId}:${savolId}`, () =>
      txFn ? txFn((tx) => saqlashVazifa(tx), { maxWait: 10000, timeout: 15000 }) : saqlashVazifa(prisma),
    )

    if (natija.holat === 'allaqachon') {
      return NextResponse.json(
        {
          success: true,
          allaqachon: true,
          shikoyat: natija.shikoyat,
          message: 'Bu savol bo‘yicha xabaringiz allaqachon qabul qilingan.',
        },
        { headers: ILOVA_ROBOTS_SARLAVHA },
      )
    }

    if (natija.holat === 'spam') {
      return NextResponse.json(
        { error: 'Juda ko‘p xabar yuborildi. Biroz kutib qayta urinib ko‘ring.' },
        { status: 429, headers: ILOVA_ROBOTS_SARLAVHA },
      )
    }

    return NextResponse.json(
      {
        success: true,
        allaqachon: false,
        shikoyat: natija.shikoyat,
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
