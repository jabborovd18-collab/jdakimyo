// app/api/admin/ilova-kurs/route.js
// Admin panel uchun JDA Kimyo (/ilova/kurs) boshqaruv API:
// kurslar, o'quvchi a'zoliklari, deploysiz testlar, e'lonlar va reklama sozlamalari.
import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { checkAdminAuth } from '@/lib/admin-auth'
import { ilovaKatalogKeshTozala, ilovaSozlamaKeshTozala } from '@/lib/ilova-holat-kesh'
import {
  SUKUT_REKLAMA,
  savollarniNormallashtir,
  slugYasa,
  testHolatiniHisobla,
  testOzlashtirishHolati,
} from '@/lib/ilova-kurs'
import { bepulTestTurimi, testTuriniTekshir } from '@/lib/ilova-bepul'
import { top5MukofotlarniHisobla } from '@/lib/ilova-kurs-reyting'
import { yettiKategoriyaTaminla } from '@/lib/ilova-daraxt'
import { testDarsRaqaminiAjrat } from '@/lib/ilova-video'
import { toshkentSanaParsla } from '@/lib/sana'
import { adminCsrfTekshir, xavfsizPublicHavola } from '@/lib/xavfsiz'
import { xabarYubor } from '@/lib/bildirishnoma'
import { telegramYubor, tgHimoyala } from '@/lib/telegram'

export const dynamic = 'force-dynamic'

async function testTayyorliginiTekshir(testlar) {
  const bankli = testlar.filter(t => t.savolBankDanSoni > 0)
  const sonlar = new Map()
  if (bankli.length) {
    const guruhlar = await prisma.kursSavolBank.groupBy({
      by: ['kursId', 'darsRaqam'],
      where: { faol: true, kursId: { in: [...new Set(bankli.map(t => t.kursId))] } },
      _count: { _all: true },
    })
    for (const g of guruhlar) sonlar.set(g.kursId + ':' + g.darsRaqam, g._count._all)
  }
  for (const t of testlar) {
    if (t.savolBankDanSoni > 0) {
      const dars = (Number.isInteger(t.darsRaqam) ? t.darsRaqam : testDarsRaqaminiAjrat(t)) || 0
      const bor = sonlar.get(t.kursId + ':' + dars) || 0
      const kerak = bepulTestTurimi(t) ? 1 : t.savolBankDanSoni
      if (bor < kerak) return NextResponse.json({
        error: '«' + t.nomi + '» uchun bankda ' + bor + ' ta faol savol bor. Kamida ' + kerak + ' ta kerak. Dars raqami va savollar sonini tekshiring.',
      }, { status: 400 })
    } else if (!Array.isArray(t.savollar) || !t.savollar.length) {
      return NextResponse.json({ error: '«' + t.nomi + '» testiga avval savol qo‘shing.' }, { status: 400 })
    }
  }
}

function ixtiyoriyMetodOl(obyekt, metod) {
  if (!obyekt) return null
  try {
    const fn = obyekt[metod]
    return typeof fn === 'function' ? fn.bind(obyekt) : null
  } catch {
    return null
  }
}

function xavfsizHavola(qiymat, maxLen = 1000) {
  return xavfsizPublicHavola(qiymat, { maxLen, ruxsatHttp: false })
}

function tuzilmaBirXilmi(eskiSavollar, yangiSavollar) {
  if (!Array.isArray(eskiSavollar) || eskiSavollar.length !== yangiSavollar.length) {
    return false
  }
  for (let i = 0; i < eskiSavollar.length; i += 1) {
    const e = eskiSavollar[i]
    const y = yangiSavollar[i]
    if (e.id !== y.id || e.togriId !== y.togriId) return false
    if (!Array.isArray(e.variantlar) || e.variantlar.length !== y.variantlar.length) return false
    for (let j = 0; j < e.variantlar.length; j += 1) {
      if (e.variantlar[j].id !== y.variantlar[j].id) return false
    }
  }
  return true
}

export async function GET(request) {
  try {
    const { isAdmin, huquq } = await checkAdminAuth('kontent')
    if (!isAdmin || !huquq) {
      return NextResponse.json({ error: "Ruxsat yo'q" }, { status: 403 })
    }

    const url = new URL(request.url)
    const rejim = url.searchParams.get('royxat')
    if (['azolar', 'tanlash', 'talaba'].includes(rejim)) {
      if (!huquq.foydalanuvchilar) return NextResponse.json({ error: 'Ruxsat yo‘q' }, { status: 403 })
      const q = (url.searchParams.get('q') || '').trim().replace(/^@/, '').slice(0, 100)
      const kursId = url.searchParams.get('kurs') || ''
      const matn = { contains: q, mode: 'insensitive' }
      const izlash = [
        { userId: { equals: q, mode: 'insensitive' } }, { username: matn }, { fullName: matn },
        { email: matn }, { telegramUlanish: { username: matn } },
      ]
      const shaxs = { id: true, userId: true, username: true, fullName: true,
        telegramUlanish: { select: { username: true } } }
      const headers = { 'Cache-Control': 'private, no-store' }
      if (rejim === 'talaba') {
        if (q.length < 2) return NextResponse.json({ error: 'Kamida ikki belgi kiriting.' }, { status: 400 })
        const odamlar = await prisma.user.findMany({
          where: { isBanned: false, OR: izlash },
          select: { ...shaxs, kursAzoliklar: { select: {
            kursId: true, holat: true, manba: true, tugashAt: true, updatedAt: true,
          } } },
          take: 21, orderBy: [{ fullName: 'asc' }, { id: 'asc' }],
        })
        return NextResponse.json({ odamlar: odamlar.slice(0, 20), kop: odamlar.length > 20 }, { headers })
      }
      if (rejim === 'tanlash') {
        if (!kursId || q.length < 2) return NextResponse.json({ error: 'Kursni tanlang va kamida ikki belgi kiriting.' }, { status: 400 })
        const odamlar = await prisma.user.findMany({
          where: { isBanned: false, OR: izlash },
          select: { ...shaxs, kursAzoliklar: { where: { kursId }, select: {
            id: true, holat: true, manba: true, tugashAt: true, updatedAt: true,
          } } },
          take: 21, orderBy: [{ fullName: 'asc' }, { id: 'asc' }],
        })
        return NextResponse.json({ odamlar: odamlar.slice(0, 20), kop: odamlar.length > 20 }, { headers })
      }
      const hozir = new Date()
      const hafta = new Date(hozir.getTime() + 7 * 86400000)
      const asos = {
        ...(kursId ? { kursId } : {}),
        ...(q ? { OR: [{ user: { OR: izlash } }, { kurs: { nomi: matn } }] } : {}),
      }
      const faol = { holat: 'faol', OR: [{ tugashAt: null }, { tugashAt: { gt: hozir } }] }
      const filtrlar = {
        jami: {}, faol, sinov: { ...faol, manba: 'trial' },
        yaqin: { holat: 'faol', tugashAt: { gt: hozir, lte: hafta } },
        tugagan: { holat: 'faol', tugashAt: { lte: hozir } }, nofaol: { holat: 'nofaol' },
      }
      const tanlov = url.searchParams.get('holat')
      const holat = Object.hasOwn(filtrlar, tanlov) ? tanlov : 'jami'
      const sonlar = Object.fromEntries(await Promise.all(Object.entries(filtrlar).map(async ([k, f]) =>
        [k, await prisma.kursAzolik.count({ where: { AND: [asos, f] } })])))
      const limit = 20
      const sahifalar = Math.max(1, Math.ceil(sonlar[holat] / limit))
      const sahifa = Math.min(sahifalar, Math.max(1, parseInt(url.searchParams.get('page'), 10) || 1))
      const azolar = await prisma.kursAzolik.findMany({
        where: { AND: [asos, filtrlar[holat]] },
        orderBy: [holat === 'yaqin' ? { tugashAt: 'asc' } : { updatedAt: 'desc' }, { id: 'asc' }],
        skip: (sahifa - 1) * limit, take: limit,
        select: { id: true, kursId: true, holat: true, manba: true, tugashAt: true, updatedAt: true,
          izoh: true, user: { select: shaxs }, kurs: { select: { nomi: true, faol: true } } },
      })
      return NextResponse.json({ azolar, sonlar, sahifa, sahifalar, hozir }, { headers })
    }

    await yettiKategoriyaTaminla()

    // Foydalanuvchi qidirish (faqat foydalanuvchilar huquqi bilan — moderatorga yopiq)
    const qidir = (url.searchParams.get('qidir') || '').trim()
    if (qidir.length >= 2) {
      if (!huquq.foydalanuvchilar) {
        return NextResponse.json({ error: 'Foydalanuvchilar ro‘yxatiga ruxsat yo‘q' }, { status: 403 })
      }
      const foydalanuvchilar = await prisma.user.findMany({
        where: {
          isBanned: false,
          OR: [
            { username: { contains: qidir, mode: 'insensitive' } },
            { fullName: { contains: qidir, mode: 'insensitive' } },
            { email: { contains: qidir, mode: 'insensitive' } },
            { telegramUlanish: { username: { contains: qidir.replace(/^@/, ''), mode: 'insensitive' } } },
          ],
        },
        select: {
          id: true,
          username: true,
          fullName: true,
          email: true,
          avatar: true,
          role: true,
          totalPoints: true,
          telegramUlanish: { select: { username: true } },
          kursAzoliklar: {
            where: {
              holat: 'faol',
              manba: { not: 'trial' },
              OR: [{ tugashAt: null }, { tugashAt: { gt: new Date() } }],
            },
            select: { kursId: true, manba: true, tugashAt: true },
          },
        },
        take: 20,
        orderBy: { createdAt: 'desc' },
      })
      return NextResponse.json({ success: true, foydalanuvchilar })
    }

    // Bitta e'lonni kimlar "Tanishdim" bosganini ko'rish (studentlar ro'yxati bo'lgani uchun foydalanuvchilar huquqi shart)
    const elonId = (url.searchParams.get('elonId') || '').trim()
    if (elonId) {
      if (!huquq.foydalanuvchilar) {
        return NextResponse.json({ error: "Ruxsat yo'q" }, { status: 403 })
      }
      const elon = await prisma.kursElon.findUnique({
        where: { id: elonId },
        include: {
          kurs: { select: { id: true, nomi: true } },
          tasdiqlar: {
            include: {
              user: { select: { id: true, username: true, fullName: true, avatar: true } },
            },
            orderBy: { tanishdiAt: 'desc' },
          },
        },
      })
      if (!elon) {
        return NextResponse.json({ error: "E'lon topilmadi" }, { status: 404 })
      }

      const tasdiqlaganIds = new Set(elon.tasdiqlar.map((t) => t.userId))
      const maqsadAzolar = await prisma.kursAzolik.findMany({
        where: {
          holat: 'faol',
          ...(elon.kursId ? { kursId: elon.kursId } : { kurs: { faol: true } }),
        },
        select: {
          user: { select: { id: true, username: true, fullName: true, avatar: true } },
        },
        distinct: ['userId'],
      })

      const kormaganlar = maqsadAzolar
        .map((a) => a.user)
        .filter((u) => u && !tasdiqlaganIds.has(u.id))

      return NextResponse.json({
        success: true,
        elon: {
          id: elon.id,
          sarlavha: elon.sarlavha,
          kursNomi: elon.kurs?.nomi || 'Hammaga',
        },
        tasdiqlar: elon.tasdiqlar,
        kormaganlar,
      })
    }

    const hozir = new Date()
    const azoPage = Math.max(1, Number.parseInt(url.searchParams.get('page') || '1', 10) || 1)
    const azoLimit = Math.min(200, Math.max(10, Number.parseInt(url.searchParams.get('limit') || '50', 10) || 50))
    const azoQidir = (url.searchParams.get('azoQidir') || '').trim()
    const azoKursId = (url.searchParams.get('azoKursId') || '').trim()
    const azoWhere = {
      ...(azoKursId ? { kursId: azoKursId } : {}),
      ...(azoQidir
        ? {
            OR: [
              { user: { fullName: { contains: azoQidir, mode: 'insensitive' } } },
              { user: { username: { contains: azoQidir, mode: 'insensitive' } } },
              { user: { email: { contains: azoQidir, mode: 'insensitive' } } },
              { kurs: { nomi: { contains: azoQidir, mode: 'insensitive' } } },
            ],
          }
        : {}),
    }

    const [
      sozlamaDb,
      kurslar,
      azoliklar,
      azolikJamiSoni,
      faolAzolarCountList,
      birinchiUrinishCount,
      testlar,
      elonlar,
      yakunlanganSum,
      topMukofotSum,
      duelSum,
      kutilayotganTolovlarSoni,
      yangiShikoyatlarSoni,
      kutilayotganMasalalarSoni,
    ] = await Promise.all([
      prisma.ilovaSozlama.findUnique({ where: { id: 'asosiy' } }),
      prisma.kurs.findMany({
        where: { turkumTuri: { not: 'bepul_duel' } },
        orderBy: [{ tartib: 'asc' }, { createdAt: 'asc' }],
        include: {
          _count: {
            select: {
              azoliklar: { where: { holat: 'faol' } },
              testlar: true,
              elonlar: true,
            },
          },
        },
      }),
      huquq.foydalanuvchilar && url.searchParams.get('ixcham') !== '1'
        ? prisma.kursAzolik.findMany({
            where: azoWhere,
            orderBy: { createdAt: 'desc' },
            skip: (azoPage - 1) * azoLimit,
            take: azoLimit,
            include: {
              kurs: { select: { id: true, nomi: true, slug: true, rang: true } },
              user: {
                select: {
                  id: true,
                  username: true,
                  fullName: true,
                  email: true,
                  avatar: true,
                  totalPoints: true,
                  telegramUlanish: { select: { username: true } },
                },
              },
            },
          })
        : Promise.resolve([]),
      huquq.foydalanuvchilar && url.searchParams.get('ixcham') !== '1' ? prisma.kursAzolik.count({ where: azoWhere }) : Promise.resolve(0),
      prisma.kursAzolik.findMany({
        where: {
          holat: 'faol',
          OR: [{ tugashAt: null }, { tugashAt: { gt: hozir } }],
        },
        select: {
          kursId: true,
          userId: true,
          user: { select: { telegramUlanish: { select: { chatId: true } } } },
        },
      }),
      prisma.kursMavzuUrinish.count({
        where: {
          holat: 'yakunlandi',
          urinishRaqami: 1,
          user: { role: { notIn: ['admin', 'superadmin', 'moderator'] }, isBanned: false },
        },
      }),
      prisma.kursMavzuTest.findMany({
        orderBy: [{ tartib: 'asc' }, { createdAt: 'desc' }],
        include: {
          kurs: { select: { id: true, nomi: true, slug: true } },
          majburiyVideo: { select: { id: true, nomi: true, holat: true, manbaTuri: true } },
          _count: {
            select: {
              urinishlar: { where: { holat: 'yakunlandi', urinishRaqami: 1 } },
              topMukofotlar: true,
            },
          },
        },
      }),
      prisma.kursElon.findMany({
        orderBy: [{ pin: 'desc' }, { createdAt: 'desc' }],
        take: 100,
        include: {
          kurs: { select: { id: true, nomi: true } },
          _count: { select: { tasdiqlar: true } },
        },
      }),
      prisma.kursMavzuUrinish.aggregate({
        where: { holat: 'yakunlandi' },
        _sum: { yakunlandiXP: true },
      }),
      prisma.kursTopMukofot.aggregate({
        _sum: { xp: true },
        _count: { id: true },
      }),
      prisma.kursDuel.aggregate({
        where: { holat: 'yakunlandi' },
        _sum: { berilganXp: true },
      }),
      huquq.pul ? prisma.tolov.count({ where: { holat: 'kutilmoqda' } }) : Promise.resolve(0),
      prisma.ilovaSavolShikoyat?.count
        ? prisma.ilovaSavolShikoyat.count({ where: { holat: 'yangi' } })
        : Promise.resolve(0),
      (async () => {
        try {
          return await prisma.kursMasalaTopshiriq.count({ where: { holat: 'tekshirilmoqda' } })
        } catch {
          return 0
        }
      })(),
    ])

    // Ketma-ket 3+ marta 80% dan past olgan (hali >=80% ga chiqmagan) o'quvchilar ro'yxati
    const barchaTugaganUrinishlar = huquq.foydalanuvchilar
      ? await prisma.kursMavzuUrinish.findMany({
          where: {
            holat: 'yakunlandi',
            user: { role: { notIn: ['admin', 'superadmin', 'moderator'] }, isBanned: false },
          },
          orderBy: { yakunlanganVaqt: 'desc' },
          take: 2500,
          select: {
            testId: true,
            userId: true,
            urinishRaqami: true,
            holat: true,
            foiz: true,
            user: { select: { id: true, username: true, fullName: true } },
          },
        })
      : []

    const juftlikMap = new Map()
    for (const u of barchaTugaganUrinishlar) {
      const k = `${u.testId}:${u.userId}`
      if (!juftlikMap.has(k)) juftlikMap.set(k, { user: u.user, testId: u.testId, list: [] })
      juftlikMap.get(k).list.push(u)
    }

    const faolAzolikJuft = new Set(faolAzolarCountList.map((a) => `${a.kursId}:${a.userId}`))
    const kursLookup = new Map(kurslar.map((k) => [k.id, k]))
    const testLookup = new Map(testlar.map((t) => [t.id, t]))
    const qizilOgohlantirishlar = []
    for (const item of juftlikMap.values()) {
      const t = testLookup.get(item.testId)
      const kObj = t ? kursLookup.get(t.kursId) : null
      const hol = testOzlashtirishHolati(item.list, {
        ketmaKet: Boolean(kObj?.ketmaKet),
        otishFoiz: Number(kObj?.otishFoiz) || 80,
        kerakliSoni: Number(kObj?.quizKetmaKetSoni) || 3,
      })
      if (hol.qizil) {
        if (t && faolAzolikJuft.has(`${t.kursId}:${item.user?.id}`)) {
          qizilOgohlantirishlar.push({
            userId: item.user?.id,
            user: item.user,
            username: item.user?.username,
            fullName: item.user?.fullName,
            testId: t.id,
            testNomi: t.nomi,
            mavzuNomi: t.mavzuNomi,
            kursNomi: t.kurs?.nomi || '',
            urinishSoni: hol.urinishSoni,
            engYaxshiFoiz: hol.engYaxshiFoiz,
            oxirgiFoiz: hol.oxirgiFoiz,
          })
        }
      }
    }
    qizilOgohlantirishlar.sort((a, b) => b.urinishSoni - a.urinishSoni)

    const unikalTalabaIds = new Set(faolAzolarCountList.map((a) => a.userId))
    const tgUlanganIds = new Set(
      faolAzolarCountList.filter((a) => a.user?.telegramUlanish?.chatId).map((a) => a.userId),
    )

    const xavfsizSozlama = sozlamaDb || { id: 'asosiy', ...SUKUT_REKLAMA, tgAloqaUrl: '' }
    if (!huquq.pul) {
      xavfsizSozlama.tolovKartaRaqam = null
      xavfsizSozlama.tolovKartaEgasi = null
      xavfsizSozlama.tolovIzoh = null
    }

    return NextResponse.json({
      success: true,
      adminHuquq: huquq,
      sozlama: xavfsizSozlama,
      kurslar,
      azoliklar,
      azolikSahifa: { page: azoPage, limit: azoLimit, jami: azolikJamiSoni },
      testlar: testlar.map((t) => ({
        ...t,
        haqiqiyHolat: testHolatiniHisobla(t),
      })),
      elonlar,
      qizilOgohlantirishlar,
      statistika: {
        faolKurslarSoni: kurslar.filter((k) => k.faol).length,
        jamiTalabalarSoni: unikalTalabaIds.size,
        tgUlanganSoni: tgUlanganIds.size,
        yechilganTestSoni: birinchiUrinishCount,
        qizilSoni: qizilOgohlantirishlar.length,
        topMukofotSoni: topMukofotSum._count.id || 0,
        kutilayotganTolovlarSoni,
        yangiShikoyatlarSoni,
        kutilayotganMasalalarSoni,
        tarqatilganXp:
          (yakunlanganSum._sum.yakunlandiXP || 0) +
          (topMukofotSum._sum.xp || 0) +
          (duelSum._sum.berilganXp || 0),
      },
    })
  } catch (e) {
    console.error('[admin ilova-kurs GET]', e)
    return NextResponse.json({ error: "Ma'lumotlarni yuklashda xatolik" }, { status: 500 })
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
    const turi = tana?.turi

    if (turi === 'sozlama_saqla') {
      if (!huquq.sozlamalar && !huquq.pul) {
        return NextResponse.json({ error: 'Sozlamalarni o‘zgartirishga ruxsatingiz yo‘q.' }, { status: 403 })
      }
      const reklamaSarlavha = String(tana.reklamaSarlavha || '').trim().slice(0, 140) || SUKUT_REKLAMA.reklamaSarlavha
      const reklamaMatn = String(tana.reklamaMatn || '').trim().slice(0, 3000) || null
      const tgAloqaUrl = xavfsizHavola(tana.tgAloqaUrl, 500)
      const tgAloqaMatn = String(tana.tgAloqaMatn || '').trim().slice(0, 80) || SUKUT_REKLAMA.tgAloqaMatn
      const sinovKun = Math.max(1, Math.min(30, parseInt(String(tana.sinovKun ?? 3), 10) || 3))
      const sinovDarsSoni = Math.max(1, Math.min(20, parseInt(String(tana.sinovDarsSoni ?? 3), 10) || 3))
      const afzalliklar = Array.isArray(tana.afzalliklar)
        ? tana.afzalliklar.map((x) => String(x || '').trim()).filter(Boolean).slice(0, 8)
        : SUKUT_REKLAMA.afzalliklar

      const kartaOzgarishBormi =
        tana.tolovKartaRaqam !== undefined || tana.tolovKartaEgasi !== undefined || tana.tolovIzoh !== undefined
      if (kartaOzgarishBormi && !huquq.pul) {
        return NextResponse.json({ error: 'Karta ma’lumotlarini faqat moliya huquqli admin o‘zgartira oladi.' }, { status: 403 })
      }
      const pulMaydonlari = huquq.pul
        ? {
            tolovKartaRaqam: String(tana.tolovKartaRaqam || '').trim().slice(0, 40) || null,
            tolovKartaEgasi: String(tana.tolovKartaEgasi || '').trim().slice(0, 120) || null,
            tolovIzoh: String(tana.tolovIzoh || '').trim().slice(0, 1000) || null,
          }
        : {}

      const sozlama = await prisma.ilovaSozlama.upsert({
        where: { id: 'asosiy' },
        create: {
          id: 'asosiy',
          reklamaSarlavha,
          reklamaMatn,
          afzalliklar,
          tgAloqaUrl,
          tgAloqaMatn,
          ...pulMaydonlari,
          sinovKun,
          sinovDarsSoni,
        },
        update: {
          reklamaSarlavha,
          reklamaMatn,
          afzalliklar,
          tgAloqaUrl,
          tgAloqaMatn,
          ...pulMaydonlari,
          sinovKun,
          sinovDarsSoni,
        },
      })
      await prisma.auditLog
        .create({
          data: {
            adminId: user.id,
            action: 'ILOVA_SOZLAMA_YANGILANDI',
            targetType: 'IlovaSozlama',
            targetId: 'asosiy',
            details: JSON.stringify({ kartaOzgarish: Boolean(huquq.pul && kartaOzgarishBormi) }),
          },
        })
        .catch(() => {})
      ilovaSozlamaKeshTozala()
      return NextResponse.json({ success: true, sozlama })
    }

    if (turi === 'kurs_saqla') {
      const nomi = String(tana.nomi || '').trim().slice(0, 120)
      if (nomi.length < 2) {
        return NextResponse.json({ error: 'Kurs nomi kamida 2 ta belgi bo‘lsin.' }, { status: 400 })
      }
      const qisqaNomi = String(tana.qisqaNomi || '').trim().slice(0, 40) || null
      const tavsif = String(tana.tavsif || '').trim().slice(0, 2000) || null
      const reklamaMatn = String(tana.reklamaMatn || '').trim().slice(0, 2000) || null
      const tgAloqa = String(tana.tgAloqa || '').trim().slice(0, 300) || null
      const rang = ['blue', 'emerald', 'amber', 'purple', 'rose'].includes(tana.rang) ? tana.rang : 'blue'
      const otaId = tana.otaId ? String(tana.otaId).trim() : null
      const turkumTuri = ['nazariy', 'quiz', 'masala', 'elementlar', 'reaksiyalar', 'audio'].includes(tana.turkumTuri)
        ? tana.turkumTuri
        : 'nazariy'
      const ketmaKet = tana.ketmaKet !== false
      const otishFoiz = Math.max(50, Math.min(100, parseInt(String(tana.otishFoiz ?? 80), 10) || 80))
      const quizKetmaKetSoni = Math.max(1, Math.min(10, parseInt(String(tana.quizKetmaKetSoni ?? 3), 10) || 3))
      const narxSom = Math.max(0, parseInt(String(tana.narxSom ?? 0), 10) || 0)
      const obunaKun = Math.max(0, parseInt(String(tana.obunaKun ?? 30), 10) || 0)
      const faol = tana.faol !== false
      const tartib = Number.isFinite(Number(tana.tartib)) ? Number(tana.tartib) : 0

      if (tana.id) {
        const eskiKurs = await prisma.kurs.findUnique({
          where: { id: String(tana.id) },
          select: { id: true, narxSom: true, obunaKun: true, otaId: true, turkumTuri: true },
        })
        if (!eskiKurs) {
          return NextResponse.json({ error: 'Kurs topilmadi' }, { status: 404 })
        }
        const yangiOtaId = otaId && otaId !== String(tana.id) ? otaId : null
        const moliyaOzgardi =
          (tana.narxSom !== undefined && narxSom !== eskiKurs.narxSom) ||
          (tana.obunaKun !== undefined && obunaKun !== eskiKurs.obunaKun)
        const tuzilmaOzgardi =
          (tana.otaId !== undefined && yangiOtaId !== (eskiKurs.otaId || null)) ||
          (tana.turkumTuri !== undefined && turkumTuri !== (eskiKurs.turkumTuri || 'nazariy'))
        if ((moliyaOzgardi || (tuzilmaOzgardi && (eskiKurs.narxSom > 0 || narxSom > 0))) && !huquq.pul) {
          return NextResponse.json(
            { error: 'Pullik kurs narxi, obuna muddati yoki tuzilmasini faqat moliya huquqli admin o‘zgartira oladi.' },
            { status: 403 },
          )
        }
        // Ko'p tugunli ota-bola siklini (A -> B -> A) oldini olish
        if (yangiOtaId) {
          const korilgan = new Set([String(tana.id)])
          let tekId = yangiOtaId
          for (let q = 0; q < 20 && tekId; q += 1) {
            if (korilgan.has(tekId)) {
              return NextResponse.json({ error: 'Kurs daraxtida siklik bog‘lanish yaratib bo‘lmaydi.' }, { status: 400 })
            }
            korilgan.add(tekId)
            const ota = await prisma.kurs.findUnique({ where: { id: tekId }, select: { otaId: true } })
            if (!ota) break
            tekId = ota.otaId || null
          }
        }
        const kurs = await prisma.kurs.update({
          where: { id: String(tana.id) },
          data: {
            nomi,
            qisqaNomi,
            tavsif,
            reklamaMatn,
            tgAloqa,
            rang,
            otaId: yangiOtaId,
            turkumTuri,
            ketmaKet,
            otishFoiz,
            quizKetmaKetSoni,
            ...(huquq.pul ? { narxSom, obunaKun } : {}),
            faol,
            tartib,
          },
        })
        ilovaKatalogKeshTozala()
        return NextResponse.json({ success: true, kurs })
      }

      if (!huquq.pul && (narxSom > 0 || (tana.obunaKun !== undefined && obunaKun !== 30))) {
        return NextResponse.json(
          { error: 'Pullik kurs narxini faqat moliya huquqli admin belgilay oladi.' },
          { status: 403 },
        )
      }

      let slug = slugYasa(tana.slug || nomi, 'kurs')
      const bor = await prisma.kurs.findUnique({ where: { slug }, select: { id: true } })
      if (bor) slug = `${slug}-${Date.now().toString(36).slice(-4)}`

      const kurs = await prisma.kurs.create({
        data: {
          slug,
          nomi,
          qisqaNomi,
          tavsif,
          reklamaMatn,
          tgAloqa,
          rang,
          otaId,
          turkumTuri,
          ketmaKet,
          otishFoiz,
          quizKetmaKetSoni,
          narxSom: huquq.pul ? narxSom : 0,
          obunaKun: huquq.pul ? obunaKun : 30,
          faol,
          tartib,
        },
      })
      ilovaKatalogKeshTozala()
      return NextResponse.json({ success: true, kurs })
    }

    if (turi === 'kurs_ochir') {
      if (!huquq.pul) {
        return NextResponse.json(
          { error: 'Kursni o‘chirish faqat moliya huquqli (superadmin) admin uchun ruxsat etiladi.' },
          { status: 403 },
        )
      }
      if (!tana.id) return NextResponse.json({ error: 'Kurs ID kerak' }, { status: 400 })
      const delId = String(tana.id)
      try {
        await prisma.kurs.delete({ where: { id: delId } })
      } catch (delErr) {
        if (delErr?.code === 'P2003') {
          return NextResponse.json(
            { error: 'Bu kursga bog‘langan to‘lov yoki ichki yozuvlar bor — o‘chirish o‘rniga nofaol qiling.' },
            { status: 409 },
          )
        }
        throw delErr
      }
      ilovaKatalogKeshTozala()
      await prisma.auditLog
        .create({
          data: {
            adminId: user.id,
            action: 'KURS_OCHIRILDI',
            targetType: 'Kurs',
            targetId: delId,
          },
        })
        .catch(() => {})
      return NextResponse.json({ success: true })
    }

    if (turi === 'azo_qosh') {
      if (!huquq.foydalanuvchilar) {
        return NextResponse.json({ error: 'A’zolik berishga ruxsatingiz yo‘q.' }, { status: 403 })
      }
      const kursId = String(tana.kursId || '').trim()
      const userId = String(tana.userId || '').trim()
      if (!kursId || !userId) {
        return NextResponse.json({ error: 'Kurs va o‘quvchini tanlang' }, { status: 400 })
      }
      const kurs = await prisma.kurs.findUnique({
        where: { id: kursId },
        select: { id: true, nomi: true, obunaKun: true, faol: true, otaId: true },
      })
      if (!kurs) {
        return NextResponse.json({ error: 'Kurs topilmadi' }, { status: 404 })
      }
      const kiruvchiKun = tana.obunaKun ?? tana.kun
      const boshqaruv = tana.kutilgan !== undefined
      if (boshqaruv) {
        const talaba = await prisma.user.findUnique({ where: { id: userId }, select: { isBanned: true } })
        if (!kurs.faol || !talaba || talaba.isBanned) {
          return NextResponse.json({ error: 'Kurs yoki hisob faol emas.' }, { status: 400 })
        }
        if (!Number.isInteger(kiruvchiKun) || kiruvchiKun < 0 || kiruvchiKun > 3650) {
          return NextResponse.json({ error: 'Obuna muddatini tekshiring.' }, { status: 400 })
        }
      }

      const kun =
        kiruvchiKun !== undefined && kiruvchiKun !== null && Number.isFinite(Number(kiruvchiKun))
          ? Math.max(0, Math.min(3650, Math.floor(Number(kiruvchiKun))))
          : Math.max(0, Number(kurs.obunaKun) || 0)
      const hozir = new Date()
      let boshlanish = hozir
      const juft = { kursId_userId: { kursId, userId } }
      const mavjud = boshqaruv || tana.uzaytir === true
        ? await prisma.kursAzolik.findUnique({ where: juft }) : null
      const faol = mavjud?.holat === 'faol' && mavjud.manba !== 'trial' &&
        (!mavjud.tugashAt || new Date(mavjud.tugashAt) > hozir)
      const ziddiyat = () => NextResponse.json({ error: 'A’zolik o‘zgargan. Ro‘yxatni yangilab tekshiring.' }, { status: 409 })
      if (boshqaruv) {
        if ((mavjud ? mavjud.updatedAt.toISOString() : null) !== tana.kutilgan) return ziddiyat()
        if (faol && (tana.uzaytir !== true || !mavjud.tugashAt)) return ziddiyat()
        if (mavjud?.holat === 'nofaol' && (!mavjud.tugashAt || new Date(mavjud.tugashAt) > hozir)) {
          return NextResponse.json({ error: 'Avvalgi obuna saqlangan. A’zolar ro‘yxatidan davom ettiring.' }, { status: 409 })
        }
      }
      // Tasdiqlash oynasi ochiq turganda ota kurs faollashgan bo‘lishi mumkin.
      if (boshqaruv && !faol && kurs.otaId) {
        let id = kurs.otaId
        const korilgan = new Set([kursId])
        while (id && !korilgan.has(id) && korilgan.size < 10) {
          korilgan.add(id)
          const ota = await prisma.kurs.findUnique({ where: { id }, select: { faol: true, otaId: true } })
          if (!ota?.faol) break
          const a = await prisma.kursAzolik.findUnique({
            where: { kursId_userId: { kursId: id, userId } },
            select: { holat: true, manba: true, tugashAt: true },
          })
          if (a?.holat === 'faol' && a.manba !== 'trial' && (!a.tugashAt || new Date(a.tugashAt) > hozir)) {
            return NextResponse.json({ error: 'Bu bo‘lim asosiy kurs orqali ochiq.' }, { status: 409 })
          }
          id = ota.otaId
        }
      }
      if (faol && tana.uzaytir === true && mavjud.tugashAt) boshlanish = new Date(mavjud.tugashAt)
      const tugashAt = kun > 0 ? new Date(boshlanish.getTime() + kun * 86400000) : null
      const izoh = String(tana.izoh || '').trim().slice(0, 200) || null
      const yangilash = { holat: 'faol', manba: 'admin', tugashAt, sinovDarsChegarasi: null,
        qoshganAdminId: user.id, ...(izoh !== null ? { izoh } : {}) }
      const yaratish = { kursId, userId, ...yangilash, izoh }
      let azolik
      try {
        // Bir vaqtda ikki admin tasdiqlasa, ikkinchisi muddatni takror uzaytirmasin.
        if (!boshqaruv) {
          azolik = await prisma.kursAzolik.upsert({ where: juft, create: yaratish, update: yangilash })
        } else if (mavjud) {
          azolik = await prisma.kursAzolik.update({
            where: { id: mavjud.id, updatedAt: mavjud.updatedAt },
            // Bir millisekund ichidagi ikkinchi tasdiq ham eski nusxa bo‘lishi kerak.
            data: { ...yangilash, updatedAt: new Date(Math.max(Date.now(), mavjud.updatedAt.getTime() + 1)) },
          })
        } else {
          azolik = await prisma.kursAzolik.create({ data: yaratish })
        }
      } catch (e) {
        if (e.code === 'P2002' || e.code === 'P2025') return ziddiyat()
        throw e
      }

      // O'quvchi qo'lda kursga qo'shilgach, chek yuklanmagan eski kutilayotgan qoralama buyurtmalarini yopamiz
      const tolovUpdateMany = ixtiyoriyMetodOl(prisma.tolov, 'updateMany')
      if (tolovUpdateMany) {
        await tolovUpdateMany({
          where: { userId, kursId, holat: 'kutilmoqda', chekRasmUrl: null },
          data: {
            holat: 'bekor',
            adminIzoh: '[ichki] Admin tomonidan kursga qo‘lda qo‘shilgani sababli qoralama yopildi',
          },
        }).catch(() => {})
      }

      if (tana.xabarYuborma !== true) {
        const kursNomi = kurs.nomi || 'Kurs'
        await xabarYubor(userId, {
          turi: 'muvaffaqiyat',
          sarlavha: `Kurs ochildi: ${kursNomi}`,
          matn:
            kun > 0
              ? `Ustoz tomonidan "${kursNomi}" kursiga ${kun} kunlik ruxsat ochildi. Darslarni boshlashingiz mumkin!`
              : `Ustoz tomonidan "${kursNomi}" kursiga doimiy ruxsat ochildi. Darslarni boshlashingiz mumkin!`,
          havola: '/ilova',
          icon: '🎓',
        }).catch(() => {})

        const userFindUnique = ixtiyoriyMetodOl(prisma.user, 'findUnique')
        if (userFindUnique) {
          const talaba = await userFindUnique({
            where: { id: userId },
            select: { telegramUlanish: { select: { chatId: true } } },
          }).catch(() => null)
          if (talaba?.telegramUlanish?.chatId) {
            await telegramYubor(
              talaba.telegramUlanish.chatId,
              `✅ <b>Kursingiz ochildi!</b>\n\n📚 Kurs: <b>${tgHimoyala(kursNomi)}</b>\n${kun > 0 ? `⏳ Muddat: <b>${kun} kun</b>` : '🔓 Muddat: <b>Cheksiz</b>'}\nIlovaga kirib darslarni boshlashingiz mumkin.`,
              { havola: { matn: '📱 Ilovani ochish', url: 'https://www.jdakimyo.uz/ilova' } },
            ).catch(() => {})
          }
        }
      }

      await prisma.auditLog
        .create({
          data: {
            adminId: user.id,
            action: 'AZOLIK_QOSHILDI',
            targetType: 'KursAzolik',
            targetId: azolik.id,
            details: JSON.stringify({ kursId, userId, kun }),
          },
        })
        .catch(() => {})
      return NextResponse.json({ success: true, azolik })
    }

    if (turi === 'azo_holat') {
      if (!huquq.foydalanuvchilar) {
        return NextResponse.json({ error: 'A’zolik holatini o‘zgartirishga ruxsatingiz yo‘q.' }, { status: 403 })
      }
      const id = String(tana.id || '').trim()
      if (!id) return NextResponse.json({ error: 'A’zolik ID kerak' }, { status: 400 })
      if (tana.amal !== 'ochir' && !['faol', 'nofaol'].includes(tana.holat)) {
        return NextResponse.json({ error: 'A’zolik holatini tanlang.' }, { status: 400 })
      }
      const shart = { id }
      if (tana.kutilgan !== undefined) {
        const sana = new Date(tana.kutilgan)
        if (!Number.isFinite(sana.getTime())) return NextResponse.json({ error: 'Sana xato' }, { status: 400 })
        shart.updatedAt = sana
      }
      if (tana.amal === 'ochir') {
        await prisma.kursAzolik.delete({ where: shart })
      } else {
        const holat = tana.holat === 'nofaol' ? 'nofaol' : 'faol'
        const yangiData = { holat }
        if (shart.updatedAt) yangiData.updatedAt = new Date(Math.max(Date.now(), shart.updatedAt.getTime() + 1))
        if (holat === 'faol') {
          const azolikFindUnique = ixtiyoriyMetodOl(prisma.kursAzolik, 'findUnique')
          const mavjud = azolikFindUnique
            ? await azolikFindUnique({
                where: { id },
                include: { kurs: { select: { obunaKun: true, faol: true } }, user: { select: { isBanned: true } } },
              })
            : null
          if (shart.updatedAt && (!mavjud?.kurs?.faol || mavjud.user?.isBanned || mavjud.holat !== 'nofaol' ||
            (mavjud.tugashAt && new Date(mavjud.tugashAt) <= new Date()))) {
            return NextResponse.json({ error: 'Obunani davom ettirib bo‘lmaydi. Holat va muddatni qayta tekshiring.' }, { status: 409 })
          }
          if (!shart.updatedAt && mavjud?.tugashAt && new Date(mavjud.tugashAt).getTime() <= Date.now()) {
            const kun = Math.max(0, Number(mavjud.kurs?.obunaKun) || 30)
            yangiData.tugashAt = kun > 0 ? new Date(Date.now() + kun * 86400000) : null
            if (mavjud.manba === 'trial') {
              yangiData.manba = 'admin'
              yangiData.sinovDarsChegarasi = null
            }
          }
        }
        await prisma.kursAzolik.update({ where: shart, data: yangiData })
      }
      await prisma.auditLog
        .create({
          data: {
            adminId: user.id,
            action: tana.amal === 'ochir' ? 'AZOLIK_OCHIRILDI' : 'AZOLIK_HOLAT',
            targetType: 'KursAzolik',
            targetId: id,
          },
        })
        .catch(() => {})
      return NextResponse.json({ success: true })
    }

    if (turi === 'test_saqla') {
      const turTek = testTuriniTekshir({ testTuri: tana.testTuri, sinf: tana.sinf })
      if (!turTek.ok) {
        return NextResponse.json({ error: turTek.xato }, { status: 400 })
      }
      const { testTuri, sinf } = turTek
      const bepulTestmi = testTuri === 'sinf' || testTuri === 'abituriyent'

      let kursId = String(tana.kursId || '').trim()
      if (bepulTestmi && !tana.id && !kursId) {
        const quizKurs = await prisma.kurs.findUnique({ where: { slug: 'quiz-testlar' }, select: { id: true } })
        if (quizKurs?.id) kursId = quizKurs.id
      }
      const nomi = String(tana.nomi || '').trim().slice(0, 140)
      const mavzuNomi = String(tana.mavzuNomi || '').trim().slice(0, 140) || nomi
      if (!kursId || nomi.length < 2) {
        return NextResponse.json({ error: 'Kurs va test nomini kiriting.' }, { status: 400 })
      }

      const savolBankDanSoni = Math.max(0, Math.min(200, Number.parseInt(String(tana.savolBankDanSoni ?? 0), 10) || 0))
      const xomSavollar = Array.isArray(tana.savollar) ? tana.savollar : []
      let norm = { ok: true, savollar: [] }
      if (savolBankDanSoni <= 0 || xomSavollar.length > 0) {
        norm = savollarniNormallashtir(tana.savollar)
        if (!norm.ok) {
          return NextResponse.json({ error: norm.xato }, { status: 400 })
        }
      }
      const vaqtDaqiqa = Math.max(1, Math.min(240, Number.parseInt(String(tana.vaqtDaqiqa ?? 20), 10) || 20))
      const holat = ['qoralama', 'faol', 'yopiq'].includes(tana.holat) ? tana.holat : 'qoralama'
      const boshlanishVaqti = tana.boshlanishVaqti ? toshkentSanaParsla(tana.boshlanishVaqti) : null
      const tugashVaqti = tana.tugashVaqti ? toshkentSanaParsla(tana.tugashVaqti) : null
      if (boshlanishVaqti && tugashVaqti && tugashVaqti <= boshlanishVaqti) {
        return NextResponse.json(
          { error: 'Tugash vaqti boshlanish vaqtidan keyin bo‘lishi kerak.' },
          { status: 400 },
        )
      }

      const tavsif = String(tana.tavsif || '').trim().slice(0, 1500) || null
      const aralashtir = tana.aralashtir !== false
      const izohKorsat = tana.izohKorsat !== false
      const darsRaqam = bepulTestmi
        ? 0
        : Math.max(0, Math.min(999, Number.parseInt(String(tana.darsRaqam ?? 0), 10) || 0))
      const tartib = Number.isFinite(Number(tana.tartib)) ? Number(tana.tartib) : 0
      if (holat === 'faol') {
        const xato = await testTayyorliginiTekshir([{ kursId, nomi, mavzuNomi, darsRaqam, savolBankDanSoni, savollar: norm.savollar }])
        if (xato) return xato
      }
      let majburiyVideoId = !bepulTestmi && tana.majburiyVideoId ? String(tana.majburiyVideoId).trim() : null
      if (majburiyVideoId) {
        const vid = await prisma.kursVideo.findFirst({
          where: { id: majburiyVideoId, kursId },
          select: { id: true },
        })
        if (!vid) {
          return NextResponse.json({ error: 'Tanlangan majburiy video ushbu kursda topilmadi.' }, { status: 400 })
        }
      }

      if (tana.id) {
        const mavjud = await prisma.kursMavzuTest.findUnique({
          where: { id: String(tana.id) },
          include: { _count: { select: { urinishlar: true } } },
        })
        if (!mavjud) {
          return NextResponse.json({ error: 'Test topilmadi' }, { status: 404 })
        }
        const qulflangan = mavjud.qulfSavollar || mavjud._count.urinishlar > 0
        if (
          qulflangan &&
          (!tuzilmaBirXilmi(mavjud.savollar, norm.savollar) ||
            mavjud.kursId !== kursId ||
            Number(mavjud.savolBankDanSoni || 0) !== savolBankDanSoni)
        ) {
          return NextResponse.json(
            {
              error:
                "Bu testni o'quvchilar yechishni boshlagan: kurs, savol banki soni, savollar soni, ID lari yoki to'g'ri javob kalitini o'zgartirib bo'lmaydi (faqat matn/izoh imlosini tuzatish mumkin).",
            },
            { status: 409 },
          )
        }

        const test = await prisma.kursMavzuTest.update({
          where: { id: mavjud.id },
          data: {
            kursId,
            darsRaqam,
            nomi,
            mavzuNomi,
            tavsif,
            testTuri,
            sinf,
            savollar: norm.savollar,
            savollarSoni: norm.savollar.length,
            savolBankDanSoni,
            vaqtDaqiqa,
            holat,
            boshlanishVaqti,
            tugashVaqti,
            aralashtir,
            izohKorsat,
            majburiyVideoId,
            tartib,
          },
        })
        ilovaKatalogKeshTozala()
      return NextResponse.json({ success: true, test })
      }

      let slug = slugYasa(`${mavzuNomi}-${nomi}`, 'test')
      const bor = await prisma.kursMavzuTest.findUnique({ where: { slug }, select: { id: true } })
      if (bor) slug = `${slug}-${Date.now().toString(36).slice(-4)}`

      const test = await prisma.kursMavzuTest.create({
        data: {
          kursId,
          darsRaqam,
          slug,
          nomi,
          mavzuNomi,
          tavsif,
          testTuri,
          sinf,
          savollar: norm.savollar,
          savollarSoni: norm.savollar.length,
          savolBankDanSoni,
          vaqtDaqiqa,
          holat,
          boshlanishVaqti,
          tugashVaqti,
          aralashtir,
          izohKorsat,
          majburiyVideoId,
          tartib,
        },
      })
      ilovaKatalogKeshTozala()
      return NextResponse.json({ success: true, test })
    }

    if (turi === 'test_holat') {
      const id = String(tana.id || '').trim()
      const holat = ['qoralama', 'faol', 'yopiq'].includes(tana.holat) ? tana.holat : null
      if (!id || !holat) {
        return NextResponse.json({ error: 'Noto‘g‘ri holat' }, { status: 400 })
      }
      if (holat === 'faol') {
        const mavjud = await prisma.kursMavzuTest.findUnique({ where: { id } })
        if (!mavjud) return NextResponse.json({ error: 'Test topilmadi' }, { status: 404 })
        const xato = await testTayyorliginiTekshir([mavjud])
        if (xato) return xato
      }
      const test = await prisma.kursMavzuTest.update({
        where: { id },
        data: { holat },
      })
      ilovaKatalogKeshTozala()
      return NextResponse.json({ success: true, test })
    }

    if (turi === 'testlar_ommaviy_holat') {
      const holat = ['qoralama', 'faol', 'yopiq'].includes(tana.holat) ? tana.holat : null
      const kursId = tana.kursId ? String(tana.kursId).trim() : null
      if (!holat) {
        return NextResponse.json({ error: 'Noto‘g‘ri holat' }, { status: 400 })
      }
      const ids = Array.isArray(tana.ids) ? [...new Set(tana.ids.filter(id => typeof id === 'string' && id))] : []
      if (!ids.length) return NextResponse.json({ error: 'Testlar ro‘yxatini yangilang.' }, { status: 400 })
      const where = { id: { in: ids }, ...(kursId ? { kursId } : {}), ...(holat === 'faol' ? { holat: 'qoralama' } : holat === 'qoralama' ? { holat: 'faol' } : {}) }
      if (holat === 'faol') {
        const tanlangan = await prisma.kursMavzuTest.findMany({ where })
        if (tanlangan.length !== ids.length) return NextResponse.json({ error: 'Testlar o‘zgardi. Ro‘yxatni yangilang.' }, { status: 409 })
        const xato = await testTayyorliginiTekshir(tanlangan)
        if (xato) return xato
      }
      const res = await prisma.kursMavzuTest.updateMany({
        where,
        data: { holat },
      })
      await prisma.auditLog
        .create({
          data: {
            adminId: user.id,
            action: 'TESTLAR_OMMAVIY_HOLAT',
            targetType: 'KursMavzuTest',
            targetId: kursId || 'barchasi',
            details: JSON.stringify({ holat, soni: res.count }),
          },
        })
        .catch(() => {})
      ilovaKatalogKeshTozala()
      return NextResponse.json({ success: true, yangilandiSoni: res.count, holat })
    }

    if (turi === 'test_ochir') {
      const id = String(tana.id || '').trim()
      if (!id) return NextResponse.json({ error: 'Test ID kerak' }, { status: 400 })
      const urinishSoni = await prisma.kursMavzuUrinish.count({ where: { testId: id } })
      if (urinishSoni > 0 && !tana.tasdiqOchirish) {
        return NextResponse.json(
          { error: `Bu testda ${urinishSoni} ta urinish bor. O‘chirish uchun tasdiqlang.` },
          { status: 409 },
        )
      }
      await prisma.kursMavzuTest.delete({ where: { id } })
      ilovaKatalogKeshTozala()
      await prisma.auditLog
        .create({
          data: {
            adminId: user.id,
            action: 'TEST_OCHIRILDI',
            targetType: 'KursMavzuTest',
            targetId: id,
          },
        })
        .catch(() => {})
      return NextResponse.json({ success: true })
    }

    if (turi === 'elon_saqla') {
      const sarlavha = String(tana.sarlavha || '').trim().slice(0, 160)
      const matn = String(tana.matn || '').trim().slice(0, 6000)
      if (sarlavha.length < 2 || matn.length < 2) {
        return NextResponse.json({ error: 'Sarlavha va e’lon matni majburiy.' }, { status: 400 })
      }
      const kursId = tana.kursId ? String(tana.kursId).trim() : null
      const elonTuri = ['elon', 'dars', 'material', 'ogohlantirish'].includes(tana.turiElon)
        ? tana.turiElon
        : 'elon'
      const data = {
        kursId: kursId || null,
        sarlavha,
        matn,
        turi: elonTuri,
        rasmUrl: xavfsizHavola(tana.rasmUrl),
        faylUrl: xavfsizHavola(tana.faylUrl),
        faylNomi: String(tana.faylNomi || '').trim().slice(0, 160) || null,
        havola: xavfsizHavola(tana.havola),
        havolaMatn: String(tana.havolaMatn || '').trim().slice(0, 80) || null,
        pin: Boolean(tana.pin),
        faol: tana.faol !== false,
        muallifId: user.id,
      }

      const elon = tana.id
        ? await prisma.kursElon.update({ where: { id: String(tana.id) }, data })
        : await prisma.kursElon.create({ data })

      return NextResponse.json({ success: true, elon })
    }

    if (turi === 'elon_ochir') {
      const id = String(tana.id || '').trim()
      if (!id) return NextResponse.json({ error: "E'lon ID kerak" }, { status: 400 })
      await prisma.kursElon.delete({ where: { id } })
      await prisma.auditLog
        .create({
          data: {
            adminId: user.id,
            action: 'ELON_OCHIRILDI',
            targetType: 'KursElon',
            targetId: id,
          },
        })
        .catch(() => {})
      return NextResponse.json({ success: true })
    }

    return NextResponse.json({ error: 'Noma’lum amal' }, { status: 400 })
  } catch (e) {
    if (e.code === 'P2002') return NextResponse.json({ error: 'Bunday noyob qiymat (slug) allaqachon mavjud.' }, { status: 409 })
    if (e.code === 'P2025') return NextResponse.json({ error: 'Ma’lumot o‘zgardi. Ro‘yxatni yangilang.' }, { status: 409 })
    console.error('[admin ilova-kurs POST]', e)
    return NextResponse.json({ error: 'Server xatosi' }, { status: 500 })
  }
}
