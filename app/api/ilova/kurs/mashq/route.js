// app/api/ilova/kurs/mashq/route.js
// "Xatolar ustida ishlash" va "Saqlangan savollar (yulduzcha)" mashqlari uchun API.
import { NextResponse } from 'next/server'
import { ilovaSessiyaOl } from '@/lib/ilova-sessiya'
import { prisma } from '@/lib/prisma'
import { ILOVA_ROBOTS_SARLAVHA } from '@/lib/ilova-kurs'
import { kursAzolikHolati } from '@/lib/ilova-kurs-reyting'
import { testDarsRaqaminiAjrat } from '@/lib/ilova-video'
import { ketmaKetOtdiHisobla } from '@/lib/ilova-zanjir'

export const dynamic = 'force-dynamic'

async function testBirlashganSavollariMap(testlar = []) {
  const map = new Map()
  const kerakliKursIds = [...new Set(testlar.map((t) => t.kursId).filter(Boolean))]
  const banklar =
    kerakliKursIds.length > 0
      ? await prisma.kursSavolBank.findMany({
          where: { kursId: { in: kerakliKursIds }, faol: true },
          orderBy: { createdAt: 'asc' },
        })
      : []

  const bankByKursDars = new Map()
  for (const b of banklar) {
    const k = `${b.kursId}:${b.darsRaqam}`
    if (!bankByKursDars.has(k)) bankByKursDars.set(k, [])
    bankByKursDars.get(k).push(b)
  }

  for (const t of testlar) {
    const asosiy = Array.isArray(t.savollar) ? t.savollar : []
    const r = testDarsRaqaminiAjrat(t) || 0
    const bank = bankByKursDars.get(`${t.kursId}:${r}`) || []
    const korilgan = new Set()
    const jami = []
    for (const s of [...asosiy, ...bank]) {
      if (!s?.id || korilgan.has(s.id)) continue
      korilgan.add(s.id)
      jami.push(s)
    }
    map.set(t.id, jami)
  }
  return map
}

export async function GET(request) {
  try {
    const session = await ilovaSessiyaOl(request)
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Avval tizimga kiring' }, { status: 401, headers: ILOVA_ROBOTS_SARLAVHA })
    }

    const userId = session.user.id
    const dbUser = await prisma.user.findUnique({ where: { id: userId }, select: { role: true, isBanned: true } })
    if (!dbUser || dbUser.isBanned) {
      return NextResponse.json({ error: 'Kirish cheklangan' }, { status: 403, headers: ILOVA_ROBOTS_SARLAVHA })
    }
    const azolik = await kursAzolikHolati(userId, dbUser.role || session.user.role)
    if (!azolik.kirishRuxsati) {
      return NextResponse.json({ error: 'Kurs a’zoligi topilmadi' }, { status: 403, headers: ILOVA_ROBOTS_SARLAVHA })
    }

    const url = new URL(request.url)
    const turi = url.searchParams.get('turi') === 'saqlangan' ? 'saqlangan' : 'xatolar'
    const kursIds = azolik.biriktirilganKurslar.map((k) => k.id)

    const [barchaUrinishlar, belgilar] = await Promise.all([
      prisma.kursMavzuUrinish.findMany({
        where: { userId, test: { kursId: { in: kursIds } } },
        select: {
          testId: true,
          holat: true,
          foiz: true,
          boshlanganVaqt: true,
          yakunlanganVaqt: true,
        },
      }),
      prisma.ilovaSavolBelgi.findMany({
        where: { userId },
        select: { testId: true, savolId: true, turi: true },
        orderBy: { createdAt: 'desc' },
      }),
    ])

    // MUHIM XAVFSIZLIK: faqat kamida 1 marta YAKUNLANGAN, hozir davom etmayotgan
    // va ketma-ket 3x80% kalit qulfidan o'tgan test savollari mashq ekraniga beriladi!
    const jarayonTestIds = new Set(
      barchaUrinishlar.filter((u) => u.holat === 'jarayonda').map((u) => u.testId),
    )
    const urinishByTest = new Map()
    for (const u of barchaUrinishlar) {
      if (u.holat !== 'yakunlandi') continue
      if (!urinishByTest.has(u.testId)) urinishByTest.set(u.testId, [])
      urinishByTest.get(u.testId).push(u)
    }
    const yakunlanganTestIds = new Set(urinishByTest.keys())
    const ruxsatTestmi = (tId) =>
      azolik.adminmi || (yakunlanganTestIds.has(tId) && !jarayonTestIds.has(tId))
    const kalitOchiqmi = (t) => {
      if (azolik.adminmi) return true
      if (!t?.kurs?.ketmaKet) return true
      const otishFoiz = Number(t.kurs?.otishFoiz) || 80
      const kerakli = Math.max(1, Number(t.kurs?.quizKetmaKetSoni) || 3)
      const seriya = ketmaKetOtdiHisobla(urinishByTest.get(t.id) || [], otishFoiz)
      return seriya.maxKetmaKet >= kerakli
    }

    const saqlanganSet = new Set(
      belgilar.filter((b) => b.turi === 'saqlangan').map((b) => `${b.testId}:${b.savolId}`),
    )
    const xatoSet = new Set(
      belgilar.filter((b) => b.turi === 'xato').map((b) => `${b.testId}:${b.savolId}`),
    )

    if (turi === 'saqlangan') {
      const saqTestIds = [
        ...new Set(
          belgilar
            .filter((b) => b.turi === 'saqlangan' && ruxsatTestmi(b.testId))
            .map((b) => b.testId),
        ),
      ]
      if (saqTestIds.length === 0) {
        return NextResponse.json({ success: true, turi, savollar: [] }, { headers: ILOVA_ROBOTS_SARLAVHA })
      }

      const testlar = await prisma.kursMavzuTest.findMany({
        where: {
          id: { in: saqTestIds },
          kursId: { in: kursIds },
          ...(azolik.adminmi ? {} : { holat: { not: 'qoralama' } }),
        },
        select: {
          id: true,
          kursId: true,
          slug: true,
          nomi: true,
          mavzuNomi: true,
          darsRaqam: true,
          tartib: true,
          izohKorsat: true,
          savollar: true,
          kurs: { select: { ketmaKet: true, otishFoiz: true, quizKetmaKetSoni: true } },
        },
      })

      const savollarMap = await testBirlashganSavollariMap(testlar)
      const savollar = []
      let qulflanganTestSoni = 0
      for (const t of testlar) {
        if (!ruxsatTestmi(t.id)) continue
        if (!kalitOchiqmi(t)) {
          qulflanganTestSoni += 1
          continue
        }
        const list = savollarMap.get(t.id) || []
        for (const s of list) {
          if (saqlanganSet.has(`${t.id}:${s.id}`)) {
            savollar.push({
              testId: t.id,
              testNomi: t.nomi,
              mavzuNomi: t.mavzuNomi,
              id: s.id,
              matn: s.matn,
              rasmUrl: s.rasmUrl || null,
              variantlar: Array.isArray(s.variantlar)
                ? s.variantlar.map((v) => ({ ...v, rasmUrl: v?.rasmUrl || null }))
                : [],
              togriId: s.togriId,
              izoh: t.izohKorsat ? s.izoh || null : null,
              saqlangan: true,
            })
          }
        }
      }
      return NextResponse.json(
        { success: true, turi, savollar, qulflanganTestSoni },
        { headers: ILOVA_ROBOTS_SARLAVHA },
      )
    }

    // "xatolar" — hal qilinmagan xato savollar (`turi === 'xato'`)
    const xatoTestIds = [
      ...new Set(
        belgilar
          .filter((b) => b.turi === 'xato' && ruxsatTestmi(b.testId))
          .map((b) => b.testId),
      ),
    ]
    if (xatoTestIds.length === 0) {
      return NextResponse.json({ success: true, turi, savollar: [] }, { headers: ILOVA_ROBOTS_SARLAVHA })
    }

    const testlar = await prisma.kursMavzuTest.findMany({
      where: {
        id: { in: xatoTestIds },
        kursId: { in: kursIds },
        ...(azolik.adminmi ? {} : { holat: { not: 'qoralama' } }),
      },
      select: {
        id: true,
        kursId: true,
        slug: true,
        nomi: true,
        mavzuNomi: true,
        tartib: true,
        izohKorsat: true,
        savollar: true,
        kurs: { select: { ketmaKet: true, otishFoiz: true, quizKetmaKetSoni: true } },
      },
    })

    const savollarMap = await testBirlashganSavollariMap(testlar)
    const xatolar = []
    let qulflanganTestSoni = 0
    for (const t of testlar) {
      if (!ruxsatTestmi(t.id)) continue
      if (!kalitOchiqmi(t)) {
        qulflanganTestSoni += 1
        continue
      }
      const list = savollarMap.get(t.id) || []
      for (const s of list) {
        const kalit = `${t.id}:${s.id}`
        if (xatoSet.has(kalit)) {
          xatolar.push({
            testId: t.id,
            testNomi: t.nomi,
            mavzuNomi: t.mavzuNomi,
            id: s.id,
            matn: s.matn,
            rasmUrl: s.rasmUrl || null,
            variantlar: Array.isArray(s.variantlar)
              ? s.variantlar.map((v) => ({ ...v, rasmUrl: v?.rasmUrl || null }))
              : [],
            togriId: s.togriId,
            izoh: t.izohKorsat ? s.izoh || null : null,
            saqlangan: saqlanganSet.has(kalit),
          })
        }
      }
    }

    return NextResponse.json(
      { success: true, turi, savollar: xatolar, qulflanganTestSoni },
      { headers: ILOVA_ROBOTS_SARLAVHA },
    )
  } catch (e) {
    console.error('[ilova mashq GET]', e)
    return NextResponse.json({ error: 'Server xatosi' }, { status: 500, headers: ILOVA_ROBOTS_SARLAVHA })
  }
}

export async function POST(request) {
  try {
    const session = await ilovaSessiyaOl(request)
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Avval tizimga kiring' }, { status: 401, headers: ILOVA_ROBOTS_SARLAVHA })
    }

    const userId = session.user.id
    const tana = await request.json().catch(() => ({}))
    const amal = tana?.amal
    const testId = String(tana?.testId || '').trim()
    const savolId = String(tana?.savolId || '').trim()

    if (!testId || !savolId) {
      return NextResponse.json({ error: 'Test va savol ID kerak' }, { status: 400, headers: ILOVA_ROBOTS_SARLAVHA })
    }

    const dbUser = await prisma.user.findUnique({ where: { id: userId }, select: { role: true, isBanned: true } })
    if (!dbUser || dbUser.isBanned) {
      return NextResponse.json({ error: 'Kirish cheklangan' }, { status: 403, headers: ILOVA_ROBOTS_SARLAVHA })
    }
    const azolik = await kursAzolikHolati(userId, dbUser.role || session.user.role)
    if (!azolik.kirishRuxsati) {
      return NextResponse.json({ error: 'Ruxsat yo‘q' }, { status: 403, headers: ILOVA_ROBOTS_SARLAVHA })
    }

    const test = await prisma.kursMavzuTest.findUnique({
      where: { id: testId },
      select: { id: true, kursId: true, nomi: true, slug: true, darsRaqam: true, tartib: true, mavzuNomi: true, savollar: true, savolBankDanSoni: true },
    })
    if (!test || (!azolik.adminmi && !azolik.biriktirilganKurslar.some((k) => k.id === test.kursId))) {
      return NextResponse.json({ error: 'Test topilmadi' }, { status: 404, headers: ILOVA_ROBOTS_SARLAVHA })
    }

    const savollarMap = await testBirlashganSavollariMap([test])
    const savollar = savollarMap.get(test.id) || []
    if (!savollar.some((s) => s && s.id === savolId)) {
      return NextResponse.json({ error: 'Savol topilmadi' }, { status: 404, headers: ILOVA_ROBOTS_SARLAVHA })
    }

    if (!azolik.adminmi) {
      const urinishBor = await prisma.kursMavzuUrinish.findFirst({
        where: { testId, userId },
        select: { id: true },
      })
      if (!urinishBor) {
        return NextResponse.json(
          { error: 'Avval testni boshlang' },
          { status: 403, headers: ILOVA_ROBOTS_SARLAVHA },
        )
      }
    }

    if (amal === 'belgila') {
      const mavjud = await prisma.ilovaSavolBelgi.findUnique({
        where: {
          userId_testId_savolId_turi: { userId, testId, savolId, turi: 'saqlangan' },
        },
        select: { id: true },
      })
      if (mavjud) {
        await prisma.ilovaSavolBelgi.delete({ where: { id: mavjud.id } })
        return NextResponse.json({ success: true, saqlangan: false }, { headers: ILOVA_ROBOTS_SARLAVHA })
      }
      try {
        await prisma.ilovaSavolBelgi.create({
          data: { userId, testId, savolId, turi: 'saqlangan' },
        })
      } catch (err) {
        if (err?.code !== 'P2002') throw err
      }
      return NextResponse.json({ success: true, saqlangan: true }, { headers: ILOVA_ROBOTS_SARLAVHA })
    }

    if (amal === 'xato_hal') {
      await prisma.ilovaSavolBelgi.deleteMany({
        where: { userId, testId, savolId, turi: 'xato' },
      })
      return NextResponse.json({ success: true }, { headers: ILOVA_ROBOTS_SARLAVHA })
    }

    return NextResponse.json({ error: 'Noma’lum amal' }, { status: 400, headers: ILOVA_ROBOTS_SARLAVHA })
  } catch (e) {
    console.error('[ilova mashq POST]', e)
    return NextResponse.json({ error: 'Server xatosi' }, { status: 500, headers: ILOVA_ROBOTS_SARLAVHA })
  }
}
