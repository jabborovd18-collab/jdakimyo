// app/api/ilova/kurs/test/route.js
// Kurs testini boshlash, javoblarni saqlash, serverda yakunlash (+20 XP) va tahlilni olish.
import { NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/app/api/auth/[...nextauth]/route'
import { prisma } from '@/lib/prisma'
import { isAdminRole } from '@/lib/roles'
import { trackActivity } from '@/lib/streak'
import {
  ILOVA_ROBOTS_SARLAVHA,
  OZLASHTIRISH_BONUS_XP,
  OZLASHTIRISH_FOIZ,
  mijozUchunSavollar,
  qolganSoniyalar,
  testHolatiniHisobla,
  urinishTartibiniYarat,
  urinishniBahola,
} from '@/lib/ilova-kurs'
import {
  kursAzolikHolati,
  kursTestReytinginiOl,
  top5MukofotlarniHisobla,
} from '@/lib/ilova-kurs-reyting'
import { testUchunMajburiyVideolar } from '@/lib/ilova-video'

export const dynamic = 'force-dynamic'

function tozaJavoblar(xom) {
  if (!xom || typeof xom !== 'object' || Array.isArray(xom)) return {}
  const natija = {}
  for (const [k, v] of Object.entries(xom)) {
    if (typeof k === 'string' && typeof v === 'string' && k.length <= 40 && v.length <= 20) {
      natija[k] = v
    }
  }
  return natija
}

async function urinishniYakunlaVaBahola({ urinish, test, userRole, yangiJavoblar = null }) {
  const savollar = Array.isArray(test.savollar) ? test.savollar : []
  const javoblar = yangiJavoblar ? tozaJavoblar(yangiJavoblar) : tozaJavoblar(urinish.javoblar)
  const { sarflanganSoniya } = qolganSoniyalar({
    boshlanganVaqt: urinish.boshlanganVaqt,
    vaqtDaqiqa: test.vaqtDaqiqa,
  })

  const baho = urinishniBahola({
    savollar,
    savolTartibi: urinish.savolTartibi,
    variantTartibi: urinish.variantTartibi,
    javoblar,
    izohKorsat: test.izohKorsat,
  })

  const adminmi = isAdminRole(userRole)

  const yakunVaqt = new Date()
  const yakun = await prisma.$transaction(
    async (tx) => {
      let beriladiganXp = 0
      let xpTuri = null

      if (!adminmi) {
        if (urinish.urinishRaqami === 1) {
          beriladiganXp = Math.max(0, Number(test.urinishXp) || 20)
          xpTuri = 'birinchi'
        } else if (baho.foiz >= OZLASHTIRISH_FOIZ) {
          // Avval >= 80% ga chiqmagan bo'lsa, 1 martalik +10 XP "O'zlashtirish bonusi" beriladi
          const avvalgi80 = await tx.kursMavzuUrinish.findFirst({
            where: {
              testId: test.id,
              userId: urinish.userId,
              holat: 'yakunlandi',
              foiz: { gte: OZLASHTIRISH_FOIZ },
            },
            select: { id: true },
          })
          if (!avvalgi80) {
            beriladiganXp = OZLASHTIRISH_BONUS_XP
            xpTuri = 'ozlashtirish'
          }
        }
      }

      const claimed = await tx.kursMavzuUrinish.updateMany({
        where: { id: urinish.id, holat: 'jarayonda' },
        data: {
          javoblar,
          holat: 'yakunlandi',
          ball: baho.ball,
          jamiSavollar: baho.jamiSavollar,
          foiz: baho.foiz,
          sarflanganSoniya,
          yakunlandiXP: beriladiganXp,
          yakunlanganVaqt: yakunVaqt,
        },
      })

      if (claimed.count !== 1) {
        const mavjud = await tx.kursMavzuUrinish.findUnique({ where: { id: urinish.id } })
        return { urinish: mavjud, yangiYakunlandimi: false, berilganXp: 0, xpTuri: null }
      }

      if (beriladiganXp > 0) {
        await tx.user.update({
          where: { id: urinish.userId },
          data: {
            experience: { increment: beriladiganXp },
            totalPoints: { increment: beriladiganXp },
          },
        })
      }

      return {
        urinish: {
          ...urinish,
          javoblar,
          holat: 'yakunlandi',
          ball: baho.ball,
          jamiSavollar: baho.jamiSavollar,
          foiz: baho.foiz,
          sarflanganSoniya,
          yakunlandiXP: beriladiganXp,
          yakunlanganVaqt: yakunVaqt,
        },
        yangiYakunlandimi: true,
        berilganXp: beriladiganXp,
        xpTuri,
      }
    },
    { maxWait: 10000, timeout: 15000 },
  )

  if (yakun.yangiYakunlandimi) {
    // "Xatolar ustida ishlash" ro'yxatini tranzaksiyadan tashqarida parallel sinxronlaymiz (tez + qulfsiz)
    const xatoIdlar = baho.tahlil.filter((t) => !t.togri).map((t) => t.id)
    const togriIdlar = baho.tahlil.filter((t) => t.togri).map((t) => t.id)
    const belgiAmallar = []

    if (togriIdlar.length > 0) {
      belgiAmallar.push(
        prisma.ilovaSavolBelgi.deleteMany({
          where: {
            userId: urinish.userId,
            testId: test.id,
            savolId: { in: togriIdlar },
            turi: 'xato',
          },
        }),
      )
    }
    if (xatoIdlar.length > 0) {
      belgiAmallar.push(
        prisma.ilovaSavolBelgi.createMany({
          data: xatoIdlar.map((savolId) => ({
            userId: urinish.userId,
            testId: test.id,
            savolId,
            turi: 'xato',
          })),
          skipDuplicates: true,
        }),
      )
    }
    if (yakun.berilganXp > 0) {
      belgiAmallar.push(trackActivity(urinish.userId, 'quiz', yakun.berilganXp).catch(() => {}))
    }
    if (belgiAmallar.length > 0) {
      await Promise.allSettled(belgiAmallar)
    }
  }

  await top5MukofotlarniHisobla({ testId: test.id })
  const reyting = await kursTestReytinginiOl({ testId: test.id, joriyUserId: urinish.userId })

  return {
    yakunlandi: true,
    urinish: yakun.urinish,
    baho,
    berilganXp: yakun.berilganXp,
    xpTuri: yakun.xpTuri,
    reyting,
  }
}

export async function POST(request) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Avval tizimga kiring' }, { status: 401, headers: ILOVA_ROBOTS_SARLAVHA })
    }

    const userId = session.user.id
    const userRole = session.user.role
    const tana = await request.json()
    const amal = tana?.amal

    const azolik = await kursAzolikHolati(userId, userRole)
    if (!azolik.kirishRuxsati) {
      return NextResponse.json({ error: 'Kurs a’zoligi topilmadi' }, { status: 403, headers: ILOVA_ROBOTS_SARLAVHA })
    }

    if (amal === 'boshlash') {
      const testId = String(tana.testId || '').trim()
      const test = await prisma.kursMavzuTest.findUnique({
        where: { id: testId },
        include: {
          kurs: { select: { id: true, nomi: true, faol: true } },
          majburiyVideo: {
            select: {
              id: true,
              kursId: true,
              darsRaqam: true,
              bolim: true,
              nomi: true,
              holat: true,
              manbaTuri: true,
              r2Kalit: true,
              driveFileId: true,
            },
          },
        },
      })

      if (!test || !test.kurs?.faol) {
        return NextResponse.json({ error: 'Test topilmadi' }, { status: 404, headers: ILOVA_ROBOTS_SARLAVHA })
      }
      if (!azolik.adminmi && !azolik.biriktirilganKurslar.some((k) => k.id === test.kursId)) {
        return NextResponse.json({ error: 'Siz bu kurs a’zosi emassiz' }, { status: 403, headers: ILOVA_ROBOTS_SARLAVHA })
      }

      const hol = testHolatiniHisobla(test)
      if (!hol.ochiq && !azolik.adminmi) {
        return NextResponse.json(
          { error: hol.sabab || 'Test hozir yopiq' },
          { status: 403, headers: ILOVA_ROBOTS_SARLAVHA },
        )
      }

      if (!azolik.adminmi) {
        const kursVideolari = await prisma.kursVideo.findMany({
          where: { kursId: test.kursId, holat: 'faol' },
          orderBy: [{ darsRaqam: 'asc' }, { turRaqami: 'asc' }, { tartib: 'asc' }],
          select: {
            id: true,
            kursId: true,
            darsRaqam: true,
            bolim: true,
            nomi: true,
            holat: true,
            manbaTuri: true,
            r2Kalit: true,
            driveFileId: true,
          },
        })
        const majVideolar = testUchunMajburiyVideolar(test, kursVideolari)
        if (majVideolar.length > 0) {
          const tugaganlar = await prisma.kursVideoKorish.findMany({
            where: {
              userId,
              videoId: { in: majVideolar.map((v) => v.id) },
              tugallandi: true,
            },
            select: { videoId: true },
          })
          const tugaganSet = new Set(tugaganlar.map((k) => k.videoId))
          const kutilayotgan = majVideolar.find((v) => !tugaganSet.has(v.id))
          if (kutilayotgan) {
            return NextResponse.json(
              {
                error: `Testni yechish uchun avval "${kutilayotgan.nomi}" nazariy videosini oxirigacha ko‘ring.`,
                majburiyVideoId: kutilayotgan.id,
              },
              { status: 403, headers: ILOVA_ROBOTS_SARLAVHA },
            )
          }
        }
      }

      const savollar = Array.isArray(test.savollar) ? test.savollar : []
      if (savollar.length === 0) {
        return NextResponse.json({ error: 'Test savollari bo‘sh' }, { status: 400, headers: ILOVA_ROBOTS_SARLAVHA })
      }

      // Jarayondagi urinish bormi?
      let urinish = await prisma.kursMavzuUrinish.findFirst({
        where: { testId: test.id, userId, holat: 'jarayonda' },
        orderBy: { urinishRaqami: 'desc' },
      })

      if (urinish) {
        const vaqt = qolganSoniyalar({
          boshlanganVaqt: urinish.boshlanganVaqt,
          vaqtDaqiqa: test.vaqtDaqiqa,
        })
        if (vaqt.muddatTugadimi) {
          const yakun = await urinishniYakunlaVaBahola({ urinish, test, userRole })
          return NextResponse.json(
            {
              avtoYakunlandi: true,
              ...yakun,
            },
            { headers: ILOVA_ROBOTS_SARLAVHA },
          )
        }
      } else {
        const oxirgi = await prisma.kursMavzuUrinish.findFirst({
          where: { testId: test.id, userId },
          orderBy: { urinishRaqami: 'desc' },
          select: { urinishRaqami: true },
        })
        const yangiRaqam = (oxirgi?.urinishRaqami || 0) + 1
        const { savolTartibi, variantTartibi } = urinishTartibiniYarat(savollar, test.aralashtir)

        try {
          urinish = await prisma.$transaction(async (tx) => {
            const created = await tx.kursMavzuUrinish.create({
              data: {
                testId: test.id,
                userId,
                urinishRaqami: yangiRaqam,
                savolTartibi,
                variantTartibi,
                javoblar: {},
                jamiSavollar: savollar.length,
              },
            })
            // Admin ko'rigi test savollarini qulflab qo'ymasin
            if (!test.qulfSavollar && !azolik.adminmi) {
              await tx.kursMavzuTest.update({
                where: { id: test.id },
                data: { qulfSavollar: true },
              })
            }
            return created
          })
        } catch (err) {
          if (err?.code === 'P2002') {
            urinish = await prisma.kursMavzuUrinish.findFirst({
              where: { testId: test.id, userId, holat: 'jarayonda' },
              orderBy: { urinishRaqami: 'desc' },
            })
          }
          if (!urinish) throw err
        }
      }

      const vaqt = qolganSoniyalar({
        boshlanganVaqt: urinish.boshlanganVaqt,
        vaqtDaqiqa: test.vaqtDaqiqa,
      })

      return NextResponse.json(
        {
          success: true,
          test: {
            id: test.id,
            nomi: test.nomi,
            mavzuNomi: test.mavzuNomi,
            kursNomi: test.kurs.nomi,
            vaqtDaqiqa: test.vaqtDaqiqa,
            urinishXp: test.urinishXp,
          },
          urinish: {
            id: urinish.id,
            urinishRaqami: urinish.urinishRaqami,
            javoblar: urinish.javoblar || {},
            boshlanganVaqt: urinish.boshlanganVaqt,
            qolganSoniya: vaqt.qolganSoniya,
          },
          savollar: mijozUchunSavollar(savollar, urinish.savolTartibi, urinish.variantTartibi),
        },
        { headers: ILOVA_ROBOTS_SARLAVHA },
      )
    }

    if (amal === 'saqlash' || amal === 'yakunlash' || amal === 'tahlil') {
      const urinishId = String(tana.urinishId || '').trim()
      const urinish = await prisma.kursMavzuUrinish.findUnique({
        where: { id: urinishId },
        include: { test: true },
      })

      if (!urinish || urinish.userId !== userId) {
        return NextResponse.json({ error: 'Urinish topilmadi' }, { status: 404, headers: ILOVA_ROBOTS_SARLAVHA })
      }

      const test = urinish.test
      if (amal === 'tahlil') {
        if (urinish.holat !== 'yakunlandi') {
          return NextResponse.json({ error: 'Test hali yakunlanmagan' }, { status: 400, headers: ILOVA_ROBOTS_SARLAVHA })
        }
        const baho = urinishniBahola({
          savollar: Array.isArray(test.savollar) ? test.savollar : [],
          savolTartibi: urinish.savolTartibi,
          variantTartibi: urinish.variantTartibi,
          javoblar: urinish.javoblar || {},
          izohKorsat: test.izohKorsat,
        })
        const reyting = await kursTestReytinginiOl({ testId: test.id, joriyUserId: userId })
        return NextResponse.json(
          {
            success: true,
            urinish,
            baho,
            berilganXp: urinish.yakunlandiXP,
            reyting,
          },
          { headers: ILOVA_ROBOTS_SARLAVHA },
        )
      }

      if (urinish.holat !== 'jarayonda') {
        const baho = urinishniBahola({
          savollar: Array.isArray(test.savollar) ? test.savollar : [],
          savolTartibi: urinish.savolTartibi,
          variantTartibi: urinish.variantTartibi,
          javoblar: urinish.javoblar || {},
          izohKorsat: test.izohKorsat,
        })
        const reyting = await kursTestReytinginiOl({ testId: test.id, joriyUserId: userId })
        return NextResponse.json(
          { yakunlandi: true, urinish, baho, berilganXp: 0, reyting },
          { headers: ILOVA_ROBOTS_SARLAVHA },
        )
      }

      const vaqt = qolganSoniyalar({
        boshlanganVaqt: urinish.boshlanganVaqt,
        vaqtDaqiqa: test.vaqtDaqiqa,
      })

      if (amal === 'yakunlash' || vaqt.muddatTugadimi) {
        const natija = await urinishniYakunlaVaBahola({
          urinish,
          test,
          userRole,
          yangiJavoblar: tana.javoblar,
        })
        return NextResponse.json(natija, { headers: ILOVA_ROBOTS_SARLAVHA })
      }

      const toza = tozaJavoblar(tana.javoblar)
      await prisma.kursMavzuUrinish.updateMany({
        where: { id: urinish.id, holat: 'jarayonda' },
        data: { javoblar: toza },
      })

      return NextResponse.json(
        { success: true, qolganSoniya: vaqt.qolganSoniya },
        { headers: ILOVA_ROBOTS_SARLAVHA },
      )
    }

    return NextResponse.json({ error: 'Noma’lum amal' }, { status: 400, headers: ILOVA_ROBOTS_SARLAVHA })
  } catch (e) {
    console.error('[ilova test POST]', e)
    return NextResponse.json({ error: 'Server xatosi' }, { status: 500, headers: ILOVA_ROBOTS_SARLAVHA })
  }
}
