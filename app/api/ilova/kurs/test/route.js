// app/api/ilova/kurs/test/route.js
// Kurs testini boshlash, javoblarni saqlash, serverda yakunlash (+20 XP) va tahlilni olish.
import { NextResponse, after } from 'next/server'
import { ilovaSessiyaOl } from '@/lib/ilova-sessiya'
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
  kursZanjiriniYukle,
  top5MukofotlarniHisobla,
} from '@/lib/ilova-kurs-reyting'
import { testDarsRaqaminiAjrat, testUchunMajburiyVideolar } from '@/lib/ilova-video'
import { ketmaKetOtdiHisobla, savolBankidanTanla } from '@/lib/ilova-zanjir'
import { top5danTushdiBildir } from '@/lib/ilova-bildirishnoma'

export const dynamic = 'force-dynamic'

async function birlashganSavollar(test, { savolIds = null } = {}) {
  const asosiy = Array.isArray(test?.savollar) ? test.savollar : []
  const darsRaqam = testDarsRaqaminiAjrat(test) || 0
  const kerakliIds = Array.isArray(savolIds)
    ? savolIds.map((id) => String(id || '').trim()).filter(Boolean)
    : []
  if ((test?.savolBankDanSoni || 0) <= 0 && asosiy.length > 0 && kerakliIds.length === 0) {
    return { asosiy, bank: [], jami: asosiy }
  }
  const bankWhere =
    kerakliIds.length > 0
      ? {
          kursId: test.kursId,
          OR: [{ darsRaqam, faol: true }, { id: { in: kerakliIds } }],
        }
      : { kursId: test.kursId, darsRaqam, faol: true }
  const bank = prisma.kursSavolBank?.findMany
    ? await prisma.kursSavolBank.findMany({
        where: bankWhere,
        orderBy: { createdAt: 'asc' },
      })
    : []
  const korilgan = new Set()
  const jami = []
  for (const s of [...asosiy, ...bank]) {
    if (!s?.id || korilgan.has(s.id)) continue
    korilgan.add(s.id)
    jami.push(s)
  }
  return { asosiy, bank, jami }
}

function urinishXpTuriniAniqla(urinish) {
  const xp = Number(urinish?.yakunlandiXP) || 0
  if (xp <= 0) return null
  return Number(urinish?.urinishRaqami) === 1 ? 'birinchi' : 'ozlashtirish'
}

async function kalitChekloviQolla({ baho, test, kurs, userId, adminmi }) {
  const kerakli = Math.max(1, Number(kurs?.quizKetmaKetSoni) || 3)
  const otishFoiz = Number(kurs?.otishFoiz) || 80
  if (adminmi || !kurs?.ketmaKet) {
    return {
      ...baho,
      kalitYopiq: false,
      joriyKetmaKet: 0,
      maxKetmaKet: 0,
      kerakliKetmaKet: kerakli,
      otishFoiz,
      kalitMaslahat: null,
    }
  }
  const tugaganlar = await prisma.kursMavzuUrinish.findMany({
    where: { testId: test.id, userId },
    select: { urinishRaqami: true, holat: true, foiz: true, yakunlanganVaqt: true, boshlanganVaqt: true },
  })
  const seriya = ketmaKetOtdiHisobla(
    tugaganlar.map((u) => ({ ...u, vaqtDaqiqa: test.vaqtDaqiqa || 20 })),
    otishFoiz,
  )
  const kalitYopiq = seriya.maxKetmaKet < kerakli
  const xatoRaqamlar = Array.isArray(baho.tahlil)
    ? baho.tahlil
        .map((t, idx) => (!t.togri ? idx + 1 : null))
        .filter((n) => n !== null)
    : []
  const kalitMaslahat = kalitYopiq
    ? {
        xatoSoni: xatoRaqamlar.length,
        xatoRaqamlar: xatoRaqamlar.slice(0, 15),
        mavzuNomi: test.mavzuNomi || test.nomi || '',
        xabar:
          xatoRaqamlar.length > 0
            ? `${test.mavzuNomi || 'Ushbu mavzu'} bo‘yicha ${xatoRaqamlar.length} ta savolda (${xatoRaqamlar.slice(0, 6).join(', ')}-savollar) xato ketdi. Mavzuni takrorlab qayta urinib ko‘ring (${seriya.joriyKetmaKet}/${kerakli}).`
            : `To‘liq kalitlarni ochish uchun ${otishFoiz}%+ natijani ketma-ket ${kerakli} marta bajaring (${seriya.joriyKetmaKet}/${kerakli}).`,
      }
    : null
  return {
    ...baho,
    kalitYopiq,
    joriyKetmaKet: seriya.joriyKetmaKet,
    maxKetmaKet: seriya.maxKetmaKet,
    kerakliKetmaKet: kerakli,
    otishFoiz,
    kalitMaslahat,
    tahlil: kalitYopiq ? [] : baho.tahlil,
  }
}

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

async function urinishniYakunlaVaBahola({ urinish, test, kurs = null, userRole, yangiJavoblar = null }) {
  const { jami: savollar } = await birlashganSavollar(test, { savolIds: urinish.savolTartibi })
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
          const bazaviyXp =
            test.urinishXp != null && Number.isFinite(Number(test.urinishXp))
              ? Math.max(0, Number(test.urinishXp))
              : 20
          beriladiganXp = baho.ball >= 1 ? bazaviyXp : 0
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
        return {
          urinish: mavjud,
          yangiYakunlandimi: false,
          berilganXp: 0,
          yangiBerilganXp: 0,
          olinganXp: mavjud?.yakunlandiXP || 0,
          xpTuri: urinishXpTuriniAniqla(mavjud),
        }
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
        yangiBerilganXp: beriladiganXp,
        olinganXp: beriladiganXp,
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

  if (
    yakun.yangiYakunlandimi &&
    urinish.urinishRaqami === 1 &&
    reyting?.joriyOrin?.orin <= 5 &&
    reyting?.oltinchiNomzod?.userId &&
    reyting.oltinchiNomzod.userId !== urinish.userId
  ) {
    const xabarIsh = () =>
      top5danTushdiBildir({
        oltinchiNomzod: reyting.oltinchiNomzod,
        testId: test.id,
        testNomi: test.nomi || test.mavzuNomi || '',
      })
    try {
      after(() => xabarIsh().catch(() => {}))
    } catch {
      Promise.resolve().then(xabarIsh).catch(() => {})
    }
  }
  const kursObj =
    kurs ||
    (await prisma.kurs.findUnique({
      where: { id: test.kursId },
      select: { ketmaKet: true, otishFoiz: true, quizKetmaKetSoni: true },
    }))
  const tayyorBaho = await kalitChekloviQolla({
    baho,
    test,
    kurs: kursObj,
    userId: urinish.userId,
    adminmi,
  })

  return {
    yakunlandi: true,
    yangiYakunlandimi: yakun.yangiYakunlandimi,
    urinish: yakun.urinish,
    baho: tayyorBaho,
    berilganXp: yakun.berilganXp,
    yangiBerilganXp: yakun.yangiBerilganXp,
    olinganXp: yakun.olinganXp,
    xpTuri: yakun.xpTuri,
    reyting,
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

    const dbUser = await prisma.user.findUnique({ where: { id: userId }, select: { id: true, role: true, isBanned: true } })
    const userRole = dbUser?.role || session.user.role
    const azolik = await kursAzolikHolati(userId, userRole)
    if (!dbUser || dbUser.isBanned) {
      return NextResponse.json({ error: 'Hisobingiz bloklangan' }, { status: 403, headers: ILOVA_ROBOTS_SARLAVHA })
    }
    if (!azolik.kirishRuxsati) {
      return NextResponse.json({ error: 'Kurs a’zoligi topilmadi' }, { status: 403, headers: ILOVA_ROBOTS_SARLAVHA })
    }

    if (amal === 'boshlash') {
      const testId = String(tana.testId || '').trim()
      const test = await prisma.kursMavzuTest.findUnique({
        where: { id: testId },
        include: {
          kurs: { select: { id: true, nomi: true, faol: true, ketmaKet: true, otishFoiz: true, quizKetmaKetSoni: true } },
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
      const ruxsatKurs = azolik.biriktirilganKurslar.find((k) => k.id === test.kursId)
      if (!azolik.adminmi && !ruxsatKurs) {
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
        const darsRaqam = testDarsRaqaminiAjrat(test)
        if (
          ruxsatKurs?.sinovDarsChegarasi != null &&
          darsRaqam != null &&
          darsRaqam > Number(ruxsatKurs.sinovDarsChegarasi)
        ) {
          return NextResponse.json(
            { error: `3 kunlik bepul sinovda faqat 1–${ruxsatKurs.sinovDarsChegarasi}-darslar ochiq.` },
            { status: 403, headers: ILOVA_ROBOTS_SARLAVHA },
          )
        }

        const zanjir = await kursZanjiriniYukle({
          kurs: test.kurs,
          userId,
          sinovDarsChegarasi: ruxsatKurs?.sinovDarsChegarasi ?? null,
          adminmi: false,
        })
        const zanjirVideolar = []
        for (const d of zanjir) {
          for (const v of d.videolar || []) zanjirVideolar.push({ ...v, kursId: test.kursId, darsRaqam: d.darsRaqam })
        }
        const kursVideolari = zanjirVideolar
        const tugaganSet = new Set(zanjirVideolar.filter((v) => v.tugallandi).map((v) => v.id))

        const majVideolar = testUchunMajburiyVideolar(test, kursVideolari)
        if (majVideolar.length > 0) {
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

        const joriyDars = zanjir.find((d) => d.testlar.some((dt) => dt.id === test.id))
        if (joriyDars) {
          if (!joriyDars.ochiq) {
            return NextResponse.json(
              { error: 'Oldingi dars yoki masala bosqichini to‘liq yakunlang.' },
              { status: 403, headers: ILOVA_ROBOTS_SARLAVHA },
            )
          }
          if (!joriyDars.bosqich1.videoTugadi) {
            return NextResponse.json(
              { error: 'Testni ochish uchun avval ushbu darsning majburiy videosini to‘liq ko‘ring.' },
              { status: 403, headers: ILOVA_ROBOTS_SARLAVHA },
            )
          }
          if (!joriyDars.bosqich1.pdfTugadi) {
            return NextResponse.json(
              { error: 'Testni ochish uchun avval ushbu darsning PDF qo‘llanmasini to‘liq o‘qib chiqing.' },
              { status: 403, headers: ILOVA_ROBOTS_SARLAVHA },
            )
          }
        }
      }

      const { asosiy, bank, jami } = await birlashganSavollar(test)
      const tanlashManba =
        test.savolBankDanSoni > 0 && bank.length > 0
          ? savolBankidanTanla({ savollar: bank, soni: test.savolBankDanSoni, aralashtir: test.aralashtir })
          : asosiy
      if (tanlashManba.length === 0) {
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
          const yakun = await urinishniYakunlaVaBahola({ urinish, test, kurs: test.kurs, userRole })
          return NextResponse.json(
            {
              avtoYakunlandi: true,
              test: { id: test.id, nomi: test.nomi, mavzuNomi: test.mavzuNomi },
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
        const { savolTartibi, variantTartibi } = urinishTartibiniYarat(tanlashManba, test.aralashtir)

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
                jamiSavollar: tanlashManba.length,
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
      const mavjudIdSet = new Set(jami.map((s) => s?.id).filter(Boolean))
      const yakuniyJami =
        Array.isArray(urinish.savolTartibi) && urinish.savolTartibi.some((id) => !mavjudIdSet.has(id))
          ? (await birlashganSavollar(test, { savolIds: urinish.savolTartibi })).jami
          : jami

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
          savollar: mijozUchunSavollar(yakuniyJami, urinish.savolTartibi, urinish.variantTartibi),
        },
        { headers: ILOVA_ROBOTS_SARLAVHA },
      )
    }

    if (amal === 'saqlash' || amal === 'yakunlash' || amal === 'tahlil') {
      const urinishId = String(tana.urinishId || '').trim()
      const urinish = await prisma.kursMavzuUrinish.findUnique({
        where: { id: urinishId },
        include: {
          test: {
            include: {
              kurs: { select: { ketmaKet: true, otishFoiz: true, quizKetmaKetSoni: true } },
            },
          },
        },
      })

      if (!urinish || urinish.userId !== userId) {
        return NextResponse.json({ error: 'Urinish topilmadi' }, { status: 404, headers: ILOVA_ROBOTS_SARLAVHA })
      }

      const test = urinish.test
      if (!azolik.adminmi && !azolik.biriktirilganKurslar.some((k) => k.id === test.kursId)) {
        return NextResponse.json(
          { error: 'Ushbu kursga a’zoligingiz tugagan yoki faol emas.' },
          { status: 403, headers: ILOVA_ROBOTS_SARLAVHA },
        )
      }
      if (amal === 'tahlil') {
        if (urinish.holat !== 'yakunlandi') {
          return NextResponse.json({ error: 'Test hali yakunlanmagan' }, { status: 400, headers: ILOVA_ROBOTS_SARLAVHA })
        }
        const { jami: tahlilSavollar } = await birlashganSavollar(test, { savolIds: urinish.savolTartibi })
        const bahoRaw = urinishniBahola({
          savollar: tahlilSavollar,
          savolTartibi: urinish.savolTartibi,
          variantTartibi: urinish.variantTartibi,
          javoblar: urinish.javoblar || {},
          izohKorsat: test.izohKorsat,
        })
        const baho = await kalitChekloviQolla({
          baho: bahoRaw,
          test,
          kurs: test.kurs,
          userId,
          adminmi: azolik.adminmi,
        })
        const reyting = await kursTestReytinginiOl({ testId: test.id, joriyUserId: userId })
        return NextResponse.json(
          {
            success: true,
            yangiYakunlandimi: false,
            urinish,
            baho,
            berilganXp: urinish.yakunlandiXP || 0,
            yangiBerilganXp: 0,
            olinganXp: urinish.yakunlandiXP || 0,
            xpTuri: urinishXpTuriniAniqla(urinish),
            reyting,
          },
          { headers: ILOVA_ROBOTS_SARLAVHA },
        )
      }

      if (urinish.holat !== 'jarayonda') {
        const { jami: tahlilSavollar } = await birlashganSavollar(test, { savolIds: urinish.savolTartibi })
        const bahoRaw = urinishniBahola({
          savollar: tahlilSavollar,
          savolTartibi: urinish.savolTartibi,
          variantTartibi: urinish.variantTartibi,
          javoblar: urinish.javoblar || {},
          izohKorsat: test.izohKorsat,
        })
        const baho = await kalitChekloviQolla({
          baho: bahoRaw,
          test,
          kurs: test.kurs,
          userId,
          adminmi: azolik.adminmi,
        })
        const reyting = await kursTestReytinginiOl({ testId: test.id, joriyUserId: userId })
        return NextResponse.json(
          {
            yakunlandi: true,
            yangiYakunlandimi: false,
            urinish,
            baho,
            berilganXp: 0,
            yangiBerilganXp: 0,
            olinganXp: urinish.yakunlandiXP || 0,
            xpTuri: urinishXpTuriniAniqla(urinish),
            reyting,
          },
          { headers: ILOVA_ROBOTS_SARLAVHA },
        )
      }

      const vaqt = qolganSoniyalar({
        boshlanganVaqt: urinish.boshlanganVaqt,
        vaqtDaqiqa: test.vaqtDaqiqa,
      })
      const otganMs = Date.now() - new Date(urinish.boshlanganVaqt).getTime()
      const tarmoqZaxiraMs = 15_000
      const qattiqMuddatTugadi = otganMs > vaqt.jamiSoniya * 1000 + tarmoqZaxiraMs

      if (amal === 'yakunlash' || vaqt.muddatTugadimi) {
        // Muddat 15 soniyadan ortiq o'tgan bo'lsa (yoki muddat tugagach "saqlash" kelsa),
        // tana.javoblar mutlaqo e'tiborsiz qoldiriladi — faqat muddat ichida saqlangan urinish.javoblar baholanadi!
        const yangiJavoblarRuxsatmi =
          amal === 'yakunlash' && !qattiqMuddatTugadi ? tana.javoblar : null
        const natija = await urinishniYakunlaVaBahola({
          urinish,
          test,
          kurs: test.kurs,
          userRole,
          yangiJavoblar: yangiJavoblarRuxsatmi,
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
