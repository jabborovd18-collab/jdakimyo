// app/api/admin/ilova-kurs/savol-shikoyati/route.js
// Admin va moderatorlar uchun /ilova/kurs test savollari shikoyatlarini ko'rish va yopish API.
import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { checkAdminAuth } from '@/lib/admin-auth'
import { adminCsrfTekshir } from '@/lib/xavfsiz'
import {
  SHIKOYAT_HOLATLARI,
  sababNominiOl,
} from '@/lib/ilova-savol-shikoyati'

export const dynamic = 'force-dynamic'

export async function GET(request) {
  try {
    const { isAdmin, huquq } = await checkAdminAuth('kontent')
    if (!isAdmin || !huquq) {
      return NextResponse.json({ error: "Ruxsat yo'q" }, { status: 403 })
    }

    const url = new URL(request.url)
    const holatParam = (url.searchParams.get('holat') || 'yangi').trim()
    const kursId = (url.searchParams.get('kursId') || '').trim()

    const where = {
      ...(holatParam !== 'barchasi' && SHIKOYAT_HOLATLARI.includes(holatParam)
        ? { holat: holatParam }
        : {}),
      ...(kursId ? { test: { kursId } } : {}),
    }

    const [xomShikoyatlar, guruhSanoq] = await Promise.all([
      prisma.ilovaSavolShikoyat.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }],
        take: 150,
        include: {
          test: {
            select: {
              id: true,
              kursId: true,
              nomi: true,
              mavzuNomi: true,
              darsRaqam: true,
              savollar: true,
              kurs: { select: { id: true, nomi: true } },
            },
          },
          user: huquq.foydalanuvchilar
            ? {
                select: {
                  id: true,
                  username: true,
                  fullName: true,
                  telegramUlanish: { select: { username: true } },
                },
              }
            : false,
        },
      }),
      prisma.ilovaSavolShikoyat.groupBy({
        by: ['holat'],
        ...(kursId ? { where: { test: { kursId } } } : {}),
        _count: { _all: true },
      }),
    ])

    // Savol bankidagi savollar bilan ham boyitish (savolBankDanSoni > 0 bo'lgan testlar uchun)
    const testdaYoqSavolIds = []
    for (const s of xomShikoyatlar) {
      const royxat = Array.isArray(s.test?.savollar) ? s.test.savollar : []
      if (!royxat.some((q) => String(q?.id || '') === s.savolId)) {
        testdaYoqSavolIds.push(s.savolId)
      }
    }

    const bankSavollar =
      testdaYoqSavolIds.length > 0 && prisma.kursSavolBank?.findMany
        ? await prisma.kursSavolBank.findMany({
            where: { id: { in: [...new Set(testdaYoqSavolIds)] } },
            select: {
              id: true,
              matn: true,
              rasmUrl: true,
              variantlar: true,
              togriId: true,
              izoh: true,
              darsRaqam: true,
            },
          })
        : []
    const bankMap = new Map(bankSavollar.map((b) => [b.id, b]))

    const sanoq = { yangi: 0, tuzatildi: 0, rad_etildi: 0, jami: 0 }
    for (const row of guruhSanoq) {
      const c = Number(row._count?._all ?? row._count ?? 0)
      if (row.holat in sanoq) sanoq[row.holat] = c
      sanoq.jami += c
    }

    const shikoyatlar = xomShikoyatlar.map((s) => {
      const testSavollar = Array.isArray(s.test?.savollar) ? s.test.savollar : []
      const testIndex = testSavollar.findIndex((q) => String(q?.id || '') === s.savolId)
      const testSavol = testIndex >= 0 ? testSavollar[testIndex] : null
      const bankSavol = !testSavol ? bankMap.get(s.savolId) || null : null
      const aktivSavol = testSavol || bankSavol

      return {
        id: s.id,
        testId: s.testId,
        urinishId: s.urinishId,
        savolId: s.savolId,
        sabab: s.sabab,
        sababNomi: sababNominiOl(s.sabab),
        izoh: s.izoh,
        savolMatn: s.savolMatn,
        holat: s.holat,
        adminIzoh: s.adminIzoh,
        korilganAt: s.korilganAt,
        createdAt: s.createdAt,
        test: s.test
          ? {
              id: s.test.id,
              kursId: s.test.kursId,
              nomi: s.test.nomi,
              mavzuNomi: s.test.mavzuNomi,
              darsRaqam: s.test.darsRaqam,
              kursNomi: s.test.kurs?.nomi || '',
            }
          : null,
        manba: testSavol ? 'test' : bankSavol ? 'savol_bank' : 'topilmadi',
        savolRaqam: testIndex >= 0 ? testIndex + 1 : null,
        savol: aktivSavol
          ? {
              id: aktivSavol.id,
              matn: aktivSavol.matn,
              rasmUrl: aktivSavol.rasmUrl || null,
              variantlar: Array.isArray(aktivSavol.variantlar) ? aktivSavol.variantlar : [],
              togriId: aktivSavol.togriId || null,
              izoh: aktivSavol.izoh || null,
            }
          : null,
        yuboruvchi:
          huquq.foydalanuvchilar && s.user
            ? {
                id: s.user.id,
                username: s.user.username,
                fullName: s.user.fullName,
                tgUsername: s.user.telegramUlanish?.username || null,
              }
            : null,
      }
    })

    return NextResponse.json({ success: true, shikoyatlar, sanoq })
  } catch (e) {
    console.error('[admin ilova-kurs savol-shikoyati GET]', e)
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

    const tana = await request.json().catch(() => ({}))
    const amal = tana?.amal

    if (amal === 'holat') {
      const id = typeof tana.id === 'string' ? tana.id.trim() : ''
      const yangiHolat = typeof tana.holat === 'string' ? tana.holat.trim() : ''
      const adminIzoh = typeof tana.adminIzoh === 'string' ? tana.adminIzoh.trim().slice(0, 600) : null
      const birgaYopish = Boolean(tana.birgaYopish)

      if (!id || !SHIKOYAT_HOLATLARI.includes(yangiHolat)) {
        return NextResponse.json({ error: 'Shikoyat ID va holat noto‘g‘ri' }, { status: 400 })
      }

      const joriy = await prisma.ilovaSavolShikoyat.findUnique({
        where: { id },
        select: { id: true, testId: true, savolId: true },
      })
      if (!joriy) {
        return NextResponse.json({ error: 'Shikoyat topilmadi' }, { status: 404 })
      }

      const korilgan = yangiHolat === 'yangi' ? null : new Date()
      const korilganById = yangiHolat === 'yangi' ? null : user.id

      if (birgaYopish && yangiHolat !== 'yangi') {
        await prisma.ilovaSavolShikoyat.updateMany({
          where: { testId: joriy.testId, savolId: joriy.savolId, holat: 'yangi' },
          data: {
            holat: yangiHolat,
            ...(adminIzoh !== null ? { adminIzoh } : {}),
            korilganById,
            korilganAt: korilgan,
          },
        })
      }

      const yangilangan = await prisma.ilovaSavolShikoyat.update({
        where: { id },
        data: {
          holat: yangiHolat,
          ...(adminIzoh !== null ? { adminIzoh } : {}),
          korilganById,
          korilganAt: korilgan,
        },
        select: { id: true, holat: true, adminIzoh: true, korilganAt: true },
      })

      if (prisma.auditLog?.create) {
        await prisma.auditLog
          .create({
            data: {
              adminId: user.id,
              action: `ilovaSavolShikoyat:${yangiHolat}`,
              targetType: 'IlovaSavolShikoyat',
              targetId: id,
              details: JSON.stringify({ testId: joriy.testId, savolId: joriy.savolId, birgaYopish }),
            },
          })
          .catch(() => {})
      }

      return NextResponse.json({ success: true, shikoyat: yangilangan })
    }

    if (amal === 'ochir') {
      const id = typeof tana.id === 'string' ? tana.id.trim() : ''
      if (!id) {
        return NextResponse.json({ error: 'Shikoyat ID majburiy' }, { status: 400 })
      }
      await prisma.ilovaSavolShikoyat.delete({ where: { id } })
      return NextResponse.json({ success: true })
    }

    return NextResponse.json({ error: 'Noma’lum amal' }, { status: 400 })
  } catch (e) {
    if (e?.code === 'P2025') {
      return NextResponse.json({ error: 'Shikoyat topilmadi' }, { status: 404 })
    }
    console.error('[admin ilova-kurs savol-shikoyati POST]', e)
    return NextResponse.json({ error: 'Server xatosi' }, { status: 500 })
  }
}
