// app/api/admin/ilova-kurs/route.js
// Admin panel uchun JDA Kimyo (/ilova/kurs) boshqaruv API:
// kurslar, o'quvchi a'zoliklari, deploysiz testlar, e'lonlar va reklama sozlamalari.
import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { checkAdminAuth } from '@/lib/admin-auth'
import {
  SUKUT_REKLAMA,
  savollarniNormallashtir,
  slugYasa,
  testHolatiniHisobla,
  testOzlashtirishHolati,
} from '@/lib/ilova-kurs'
import { top5MukofotlarniHisobla } from '@/lib/ilova-kurs-reyting'
import { yettiKategoriyaTaminla } from '@/lib/ilova-daraxt'
import { toshkentSanaParsla } from '@/lib/sana'
import { adminCsrfTekshir, xavfsizPublicHavola } from '@/lib/xavfsiz'
import { xabarYubor } from '@/lib/bildirishnoma'
import { telegramYubor, tgHimoyala } from '@/lib/telegram'

export const dynamic = 'force-dynamic'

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

    await yettiKategoriyaTaminla()
    const url = new URL(request.url)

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
      huquq.foydalanuvchilar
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
      huquq.foydalanuvchilar ? prisma.kursAzolik.count({ where: azoWhere }) : Promise.resolve(0),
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
          user: { role: { notIn: ['admin', 'superadmin'] }, isBanned: false },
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
            user: { role: { notIn: ['admin', 'superadmin'] }, isBanned: false },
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
          select: { id: true, narxSom: true, obunaKun: true },
        })
        if (!eskiKurs) {
          return NextResponse.json({ error: 'Kurs topilmadi' }, { status: 404 })
        }
        const moliyaOzgardi =
          (tana.narxSom !== undefined && narxSom !== eskiKurs.narxSom) ||
          (tana.obunaKun !== undefined && obunaKun !== eskiKurs.obunaKun)
        if (moliyaOzgardi && !huquq.pul) {
          return NextResponse.json(
            { error: 'Kurs narxi va obuna muddatini faqat moliya huquqli admin o‘zgartira oladi.' },
            { status: 403 },
          )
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
            otaId: otaId && otaId !== String(tana.id) ? otaId : null,
            turkumTuri,
            ketmaKet,
            otishFoiz,
            quizKetmaKetSoni,
            ...(huquq.pul ? { narxSom, obunaKun } : {}),
            faol,
            tartib,
          },
        })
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
      await prisma.kurs.delete({ where: { id: delId } })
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
        select: { id: true, nomi: true, obunaKun: true },
      })
      if (!kurs) {
        return NextResponse.json({ error: 'Kurs topilmadi' }, { status: 404 })
      }
      const kiruvchiKun = tana.obunaKun ?? tana.kun
      const kun =
        kiruvchiKun !== undefined && kiruvchiKun !== null && Number.isFinite(Number(kiruvchiKun))
          ? Math.max(0, Math.min(3650, Math.floor(Number(kiruvchiKun))))
          : Math.max(0, Number(kurs.obunaKun) || 0)
      const hozir = new Date()
      let boshlanish = hozir
      if (tana.uzaytir === true) {
        const azolikFindUnique = ixtiyoriyMetodOl(prisma.kursAzolik, 'findUnique')
        const mavjud = azolikFindUnique
          ? await azolikFindUnique({ where: { kursId_userId: { kursId, userId } } })
          : null
        if (
          mavjud &&
          mavjud.holat === 'faol' &&
          mavjud.manba !== 'trial' &&
          mavjud.tugashAt &&
          new Date(mavjud.tugashAt).getTime() > hozir.getTime()
        ) {
          boshlanish = new Date(mavjud.tugashAt)
        }
      }
      const tugashAt = kun > 0 ? new Date(boshlanish.getTime() + kun * 86400000) : null
      const izoh = String(tana.izoh || '').trim().slice(0, 200) || null
      const azolik = await prisma.kursAzolik.upsert({
        where: { kursId_userId: { kursId, userId } },
        create: {
          kursId,
          userId,
          holat: 'faol',
          manba: 'admin',
          tugashAt,
          sinovDarsChegarasi: null,
          qoshganAdminId: user.id,
          izoh,
        },
        update: {
          holat: 'faol',
          manba: 'admin',
          tugashAt,
          sinovDarsChegarasi: null,
          qoshganAdminId: user.id,
          ...(izoh !== null ? { izoh } : {}),
        },
      })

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
          havola: '/ilova/kurs',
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
              { havola: { matn: '📱 Ilovani ochish', url: 'https://www.jdakimyo.uz/ilova/kurs' } },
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
      if (tana.amal === 'ochir') {
        await prisma.kursAzolik.delete({ where: { id } })
      } else {
        const holat = tana.holat === 'nofaol' ? 'nofaol' : 'faol'
        const yangiData = { holat }
        if (holat === 'faol') {
          const azolikFindUnique = ixtiyoriyMetodOl(prisma.kursAzolik, 'findUnique')
          const mavjud = azolikFindUnique
            ? await azolikFindUnique({
                where: { id },
                include: { kurs: { select: { obunaKun: true } } },
              }).catch(() => null)
            : null
          if (mavjud?.tugashAt && new Date(mavjud.tugashAt).getTime() <= Date.now()) {
            const kun = Math.max(0, Number(mavjud.kurs?.obunaKun) || 30)
            yangiData.tugashAt = kun > 0 ? new Date(Date.now() + kun * 86400000) : null
            if (mavjud.manba === 'trial') {
              yangiData.manba = 'admin'
              yangiData.sinovDarsChegarasi = null
            }
          }
        }
        await prisma.kursAzolik.update({ where: { id }, data: yangiData })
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
      const kursId = String(tana.kursId || '').trim()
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
      const darsRaqam = Math.max(0, Math.min(999, Number.parseInt(String(tana.darsRaqam ?? 0), 10) || 0))
      const tartib = Number.isFinite(Number(tana.tartib)) ? Number(tana.tartib) : 0
      let majburiyVideoId = tana.majburiyVideoId ? String(tana.majburiyVideoId).trim() : null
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
      return NextResponse.json({ success: true, test })
    }

    if (turi === 'test_holat') {
      const id = String(tana.id || '').trim()
      const holat = ['qoralama', 'faol', 'yopiq'].includes(tana.holat) ? tana.holat : null
      if (!id || !holat) {
        return NextResponse.json({ error: 'Noto‘g‘ri holat' }, { status: 400 })
      }
      const test = await prisma.kursMavzuTest.update({
        where: { id },
        data: { holat },
      })
      return NextResponse.json({ success: true, test })
    }

    if (turi === 'testlar_ommaviy_holat') {
      const holat = ['qoralama', 'faol', 'yopiq'].includes(tana.holat) ? tana.holat : null
      const kursId = tana.kursId ? String(tana.kursId).trim() : null
      if (!holat) {
        return NextResponse.json({ error: 'Noto‘g‘ri holat' }, { status: 400 })
      }
      const res = await prisma.kursMavzuTest.updateMany({
        where: kursId ? { kursId } : {},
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
    console.error('[admin ilova-kurs POST]', e)
    return NextResponse.json({ error: 'Server xatosi' }, { status: 500 })
  }
}
