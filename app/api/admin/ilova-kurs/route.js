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

export const dynamic = 'force-dynamic'

function xavfsizHavola(qiymat, maxLen = 1000) {
  if (typeof qiymat !== 'string') return null
  const s = qiymat.trim().slice(0, maxLen)
  if (!s) return null
  if (s.startsWith('/') || /^https?:\/\//i.test(s)) return s
  return null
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

    // Foydalanuvchi qidirish (kursga qo'shish uchun)
    const qidir = (url.searchParams.get('qidir') || '').trim()
    if (qidir.length >= 2) {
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
          kursAzoliklar: { where: { holat: 'faol' }, select: { kursId: true } },
        },
        take: 20,
        orderBy: { createdAt: 'desc' },
      })
      return NextResponse.json({ success: true, foydalanuvchilar })
    }

    // Bitta e'lonni kimlar "Tanishdim" bosganini ko'rish
    const elonId = (url.searchParams.get('elonId') || '').trim()
    if (elonId) {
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

    await top5MukofotlarniHisobla()

    const [sozlamaDb, kurslar, azoliklar, testlar, elonlar, yakunlanganSum, topMukofotSum, duelSum] =
      await Promise.all([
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
        prisma.kursAzolik.findMany({
          orderBy: { createdAt: 'desc' },
          take: 300,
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
      ])

    // Ketma-ket 3+ marta 80% dan past olgan (hali >=80% ga chiqmagan) o'quvchilar ro'yxati
    const barchaTugaganUrinishlar = await prisma.kursMavzuUrinish.findMany({
      where: {
        holat: 'yakunlandi',
        user: { role: { notIn: ['admin', 'superadmin'] }, isBanned: false },
      },
      select: {
        testId: true,
        userId: true,
        urinishRaqami: true,
        holat: true,
        foiz: true,
        user: { select: { id: true, username: true, fullName: true } },
      },
    })

    const juftlikMap = new Map()
    for (const u of barchaTugaganUrinishlar) {
      const k = `${u.testId}:${u.userId}`
      if (!juftlikMap.has(k)) juftlikMap.set(k, { user: u.user, testId: u.testId, list: [] })
      juftlikMap.get(k).list.push(u)
    }

    const faolAzolar = azoliklar.filter((a) => a.holat === 'faol')
    const faolAzolikJuft = new Set(faolAzolar.map((a) => `${a.kursId}:${a.userId}`))
    const testLookup = new Map(testlar.map((t) => [t.id, t]))
    const qizilOgohlantirishlar = []
    for (const item of juftlikMap.values()) {
      const hol = testOzlashtirishHolati(item.list)
      if (hol.qizil) {
        const t = testLookup.get(item.testId)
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

    const birinchiSoni = barchaTugaganUrinishlar.filter((u) => u.urinishRaqami === 1).length
    const unikalTalabaIds = new Set(faolAzolar.map((a) => a.userId))
    const tgUlanganIds = new Set(
      faolAzolar.filter((a) => a.user?.telegramUlanish).map((a) => a.userId),
    )

    return NextResponse.json({
      success: true,
      sozlama: sozlamaDb || { id: 'asosiy', ...SUKUT_REKLAMA, tgAloqaUrl: '' },
      kurslar,
      azoliklar,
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
        yechilganTestSoni: birinchiSoni,
        qizilSoni: qizilOgohlantirishlar.length,
        topMukofotSoni: topMukofotSum._count.id || 0,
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
    const { isAdmin, huquq, user } = await checkAdminAuth('kontent')
    if (!isAdmin || !huquq) {
      return NextResponse.json({ error: "Ruxsat yo'q" }, { status: 403 })
    }

    const tana = await request.json().catch(() => ({}))
    const turi = tana?.turi

    if (turi === 'sozlama_saqla') {
      const reklamaSarlavha = String(tana.reklamaSarlavha || '').trim().slice(0, 140) || SUKUT_REKLAMA.reklamaSarlavha
      const reklamaMatn = String(tana.reklamaMatn || '').trim().slice(0, 3000) || null
      const tgAloqaUrl = xavfsizHavola(tana.tgAloqaUrl, 500)
      const tgAloqaMatn = String(tana.tgAloqaMatn || '').trim().slice(0, 80) || SUKUT_REKLAMA.tgAloqaMatn
      const tolovKartaRaqam = String(tana.tolovKartaRaqam || '').trim().slice(0, 40) || null
      const tolovKartaEgasi = String(tana.tolovKartaEgasi || '').trim().slice(0, 120) || null
      const tolovIzoh = String(tana.tolovIzoh || '').trim().slice(0, 1000) || null
      const sinovKun = Math.max(1, Math.min(30, parseInt(String(tana.sinovKun ?? 3), 10) || 3))
      const sinovDarsSoni = Math.max(1, Math.min(20, parseInt(String(tana.sinovDarsSoni ?? 3), 10) || 3))
      const afzalliklar = Array.isArray(tana.afzalliklar)
        ? tana.afzalliklar.map((x) => String(x || '').trim()).filter(Boolean).slice(0, 8)
        : SUKUT_REKLAMA.afzalliklar

      const sozlama = await prisma.ilovaSozlama.upsert({
        where: { id: 'asosiy' },
        create: {
          id: 'asosiy',
          reklamaSarlavha,
          reklamaMatn,
          afzalliklar,
          tgAloqaUrl,
          tgAloqaMatn,
          tolovKartaRaqam,
          tolovKartaEgasi,
          tolovIzoh,
          sinovKun,
          sinovDarsSoni,
        },
        update: {
          reklamaSarlavha,
          reklamaMatn,
          afzalliklar,
          tgAloqaUrl,
          tgAloqaMatn,
          tolovKartaRaqam,
          tolovKartaEgasi,
          tolovIzoh,
          sinovKun,
          sinovDarsSoni,
        },
      })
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
            narxSom,
            obunaKun,
            faol,
            tartib,
          },
        })
        return NextResponse.json({ success: true, kurs })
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
          narxSom,
          obunaKun,
          faol,
          tartib,
        },
      })
      return NextResponse.json({ success: true, kurs })
    }

    if (turi === 'kurs_ochir') {
      if (!tana.id) return NextResponse.json({ error: 'Kurs ID kerak' }, { status: 400 })
      await prisma.kurs.delete({ where: { id: String(tana.id) } })
      return NextResponse.json({ success: true })
    }

    if (turi === 'azo_qosh') {
      const kursId = String(tana.kursId || '').trim()
      const userId = String(tana.userId || '').trim()
      if (!kursId || !userId) {
        return NextResponse.json({ error: 'Kurs va o‘quvchini tanlang' }, { status: 400 })
      }
      const kurs = await prisma.kurs.findUnique({
        where: { id: kursId },
        select: { id: true, obunaKun: true },
      })
      if (!kurs) {
        return NextResponse.json({ error: 'Kurs topilmadi' }, { status: 404 })
      }
      const kun = Math.max(0, Number(kurs.obunaKun) || 0)
      const tugashAt = kun > 0 ? new Date(Date.now() + kun * 86400000) : null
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
      return NextResponse.json({ success: true, azolik })
    }

    if (turi === 'azo_holat') {
      const id = String(tana.id || '').trim()
      if (!id) return NextResponse.json({ error: 'A’zolik ID kerak' }, { status: 400 })
      if (tana.amal === 'ochir') {
        await prisma.kursAzolik.delete({ where: { id } })
      } else {
        const holat = tana.holat === 'nofaol' ? 'nofaol' : 'faol'
        await prisma.kursAzolik.update({ where: { id }, data: { holat } })
      }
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
        if (qulflangan && !tuzilmaBirXilmi(mavjud.savollar, norm.savollar)) {
          return NextResponse.json(
            {
              error:
                "Bu testni o'quvchilar yechishni boshlagan: savollar soni, ID lari yoki to'g'ri javob kalitini o'zgartirib bo'lmaydi (faqat matn/izoh imlosini tuzatish mumkin).",
            },
            { status: 409 },
          )
        }

        const test = await prisma.kursMavzuTest.update({
          where: { id: mavjud.id },
          data: {
            kursId,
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
      return NextResponse.json({ success: true })
    }

    return NextResponse.json({ error: 'Noma’lum amal' }, { status: 400 })
  } catch (e) {
    console.error('[admin ilova-kurs POST]', e)
    return NextResponse.json({ error: 'Server xatosi' }, { status: 500 })
  }
}
