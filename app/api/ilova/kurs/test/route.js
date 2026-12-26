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
  BEPUL_YOPILGAN_XABARLAR,
  bepulOchiqTestlarniAjrat,
  bepulTestTurimi,
  ilovaFaqatBepulBosqichmi,
} from '@/lib/ilova-bepul'
import {
  kursAzolikHolati,
  kursTestReytinginiOl,
  kursZanjiriniYukle,
  top5MukofotlarniHisobla,
} from '@/lib/ilova-kurs-reyting'
import { testDarsRaqaminiAjrat, testUchunMajburiyVideolar } from '@/lib/ilova-video'
import {
  dinamikSavolSoniniNormalla,
  ketmaKetOtdiHisobla,
  savolBankidanTanla,
  urinishVaqtDaqiqaOl,
} from '@/lib/ilova-zanjir'
import { top5danTushdiBildir } from '@/lib/ilova-bildirishnoma'
import { reytingQatoriniTozala } from '@/lib/maxfiylik'

export const dynamic = 'force-dynamic'

function testReytinginiTozala(xomReyting, viewerId, { mukofotsiz = false } = {}) {
  if (!xomReyting) {
    return { top5: [], joriyOrin: null, jamiIshtirokchilar: 0, mukofotOlganlar: [] }
  }
  const userTozala = (u, menmi) => {
    const t = reytingQatoriniTozala(u, { menmi })
    return {
      fullName: t.ism,
      avatar: t.avatar,
      profilId: t.profilId,
      maxfiy: t.maxfiy,
      profilOchiq: t.profilOchiq,
    }
  }
  const qatorTozala = (q) => {
    const menmi = Boolean(viewerId && q.userId === viewerId)
    const u = userTozala(q.user, menmi)
    if (mukofotsiz) {
      return {
        orin: q.orin,
        urinishId: q.urinishId,
        ...(menmi ? { userId: q.userId } : {}),
        menmi,
        profilId: u.profilId,
        maxfiy: u.maxfiy,
        profilOchiq: u.profilOchiq,
        user: u,
        ball: q.ball,
        jamiSavollar: q.jamiSavollar,
        foiz: q.foiz,
        sarflanganSoniya: q.sarflanganSoniya,
        yakunlanganVaqt: q.yakunlanganVaqt,
      }
    }
    return {
      ...q,
      ...(menmi ? {} : { userId: null }),
      menmi,
      profilId: u.profilId,
      maxfiy: u.maxfiy,
      profilOchiq: u.profilOchiq,
      user: u,
    }
  }
  const joriyTozala = (j) => {
    if (!j) return null
    if (!mukofotsiz) return qatorTozala(j)
    return {
      orin: j.orin,
      urinishId: j.urinishId,
      userId: j.userId,
      ball: j.ball,
      jamiSavollar: j.jamiSavollar,
      foiz: j.foiz,
      sarflanganSoniya: j.sarflanganSoniya,
    }
  }
  const { oltinchiNomzod: _omitted, ...qolgan } = xomReyting
  return {
    ...(mukofotsiz ? {} : qolgan),
    top5: (xomReyting.top5 || []).map(qatorTozala),
    joriyOrin: joriyTozala(xomReyting.joriyOrin),
    jamiIshtirokchilar: xomReyting.jamiIshtirokchilar || 0,
    mukofotOlganlar: mukofotsiz
      ? []
      : (xomReyting.mukofotOlganlar || []).map((m) => {
          const menmi = Boolean(viewerId && m.userId === viewerId)
          const u = userTozala(m.user, menmi)
          return {
            ...m,
            ...(menmi ? {} : { userId: null }),
            menmi,
            profilId: u.profilId,
            maxfiy: u.maxfiy,
            profilOchiq: u.profilOchiq,
            user: u,
          }
        }),
  }
}

async function birlashganSavollar(test, { savolIds = null } = {}) {
  const asosiy = Array.isArray(test?.savollar) ? test.savollar : []
  // Nega Number.isInteger tekshiruvi: bepul testlarda darsRaqam ataylab 0 bo'ladi;
  // testDarsRaqaminiAjrat(test) ga tushsa tartib raqamini darsRaqam deb o'qib yuborardi.
  const darsRaqam = (Number.isInteger(test?.darsRaqam) ? test.darsRaqam : testDarsRaqaminiAjrat(test)) || 0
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
          id: { in: kerakliIds },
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
  const bepulmi = ilovaFaqatBepulBosqichmi() || bepulTestTurimi(test)
  const kerakli = Math.max(1, Number(kurs?.quizKetmaKetSoni) || 3)
  const otishFoiz = Number(kurs?.otishFoiz) || 80
  if (bepulmi || adminmi || !kurs?.ketmaKet) {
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
  let sanoq = 0
  for (const [k, v] of Object.entries(xom)) {
    if (sanoq >= 300) break
    if (typeof k === 'string' && typeof v === 'string' && k.length <= 40 && v.length <= 20) {
      natija[k] = v
      sanoq += 1
    }
  }
  return natija
}

async function urinishniYakunlaVaBahola({ urinish, test, kurs = null, userRole, yangiJavoblar = null }) {
  const { jami: savollar } = await birlashganSavollar(test, { savolIds: urinish.savolTartibi })
  const javoblar = yangiJavoblar ? tozaJavoblar(yangiJavoblar) : tozaJavoblar(urinish.javoblar)
  const { sarflanganSoniya } = qolganSoniyalar({
    boshlanganVaqt: urinish.boshlanganVaqt,
    vaqtDaqiqa: urinishVaqtDaqiqaOl(test, urinish),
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
          // Parallel yakunlashda ikki marta +10 XP berilmasligi uchun User qatorini qulflaymiz
          if (typeof tx.$queryRaw === 'function') {
            await tx.$queryRaw`SELECT "id" FROM "User" WHERE "id" = ${urinish.userId} FOR UPDATE`
          }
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

  const bepulmi = ilovaFaqatBepulBosqichmi() || bepulTestTurimi(test)
  if (!bepulmi) {
    // HTTP javobni to'sib qo'ymaslik uchun TOP-5 mukofot hisobini fon (after) da bajaramiz
    const top5Ish = () => top5MukofotlarniHisobla({ testId: test.id }).catch(() => {})
    try {
      after(top5Ish)
    } catch {
      top5Ish()
    }
  }
  const xomReyting = await kursTestReytinginiOl({
    testId: test.id,
    joriyUserId: urinish.userId,
    mukofotsiz: bepulmi,
  })
  const reyting = testReytinginiTozala(xomReyting, urinish.userId, { mukofotsiz: bepulmi })

  if (
    !bepulmi &&
    yakun.yangiYakunlandimi &&
    urinish.urinishRaqami === 1 &&
    xomReyting?.joriyOrin?.orin <= 5 &&
    xomReyting?.oltinchiNomzod?.userId &&
    xomReyting.oltinchiNomzod.userId !== urinish.userId
  ) {
    const xabarIsh = () =>
      top5danTushdiBildir({
        oltinchiNomzod: xomReyting.oltinchiNomzod,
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
    if (!dbUser || dbUser.isBanned) {
      return NextResponse.json({ error: 'Hisobingiz bloklangan' }, { status: 403, headers: ILOVA_ROBOTS_SARLAVHA })
    }
    const bepulBosqich = ilovaFaqatBepulBosqichmi()
    const azolik = bepulBosqich
      ? { adminmi: isAdminRole(userRole), kirishRuxsati: true, biriktirilganKurslar: [] }
      : await kursAzolikHolati(userId, userRole)
    if (!azolik.kirishRuxsati) {
      return NextResponse.json({ error: 'Kurs a’zoligi topilmadi' }, { status: 403, headers: ILOVA_ROBOTS_SARLAVHA })
    }

    if (amal === 'boshlash') {
      const testId = String(tana.testId || '').trim()
      const test = await prisma.kursMavzuTest.findUnique({
        where: { id: testId },
        include: {
          kurs: { select: { id: true, nomi: true, faol: true, ketmaKet: true, turkumTuri: true, otishFoiz: true, quizKetmaKetSoni: true } },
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
      if (bepulBosqich) {
        const ochiq = await bepulOchiqTestlarniAjrat([test], prisma)
        if (!ochiq.length) {
          return NextResponse.json({ error: BEPUL_YOPILGAN_XABARLAR.test }, { status: 403, headers: ILOVA_ROBOTS_SARLAVHA })
        }
        const hol = testHolatiniHisobla(test)
        if (!hol.ochiq) {
          return NextResponse.json(
            { error: hol.sabab || 'Test hozir yopiq' },
            { status: 403, headers: ILOVA_ROBOTS_SARLAVHA },
          )
        }
      } else {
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
      }

      const { asosiy, bank, jami } = await birlashganSavollar(test)

      // Jarayondagi urinishni tekshirish va yangi urinish yaratishni User qulfi ostida bajaramiz
      const boshlashNatija = await prisma.$transaction(async (tx) => {
        if (typeof tx.$queryRaw === 'function') {
          await tx.$queryRaw`SELECT "id" FROM "User" WHERE "id" = ${userId} FOR UPDATE`
        }
        const txUrinishModel = tx.kursMavzuUrinish || prisma.kursMavzuUrinish
        const txTestModel = tx.kursMavzuTest || prisma.kursMavzuTest
        const mavjud = await txUrinishModel.findFirst({
          where: { testId: test.id, userId, holat: 'jarayonda' },
          orderBy: { urinishRaqami: 'desc' },
        })
        if (mavjud) return { urinish: mavjud, mavjudEdi: true }

        const bepulDinamikManba =
          bepulTestTurimi(test) && ((Number(test.savolBankDanSoni) || 0) > 0 || jami.length >= 10)
            ? test.savolBankDanSoni > 0 && bank.length > 0
              ? bank
              : jami
            : null

        const bankIshlatiladimi = Boolean(bepulDinamikManba) || (test.savolBankDanSoni > 0 && bank.length > 0)
        let avvalgiUrinishlar = []
        let oxirgiRaqam = 0
        let findManyIshladi = false
        if (bankIshlatiladimi) {
          try {
            if (typeof txUrinishModel?.findMany === 'function') {
              const songgiUrinishlar = await txUrinishModel.findMany({
                where: { testId: test.id, userId },
                orderBy: { urinishRaqami: 'desc' },
                take: 80,
                select: { urinishRaqami: true, savolTartibi: true },
              })
              avvalgiUrinishlar = [...(songgiUrinishlar || [])].sort(
                (a, b) => (Number(a?.urinishRaqami) || 0) - (Number(b?.urinishRaqami) || 0),
              )
              findManyIshladi = true
              for (const u of avvalgiUrinishlar) {
                if ((Number(u?.urinishRaqami) || 0) > oxirgiRaqam) {
                  oxirgiRaqam = Number(u.urinishRaqami) || 0
                }
              }
            }
          } catch (err) {
            if (!String(err?.message || '').includes('aniqlanmagan')) throw err
          }
        }
        if (!findManyIshladi) {
          const oxirgi = await txUrinishModel.findFirst({
            where: { testId: test.id, userId },
            orderBy: { urinishRaqami: 'desc' },
            select: { urinishRaqami: true },
          })
          oxirgiRaqam = oxirgi?.urinishRaqami || 0
        }

        const tanlashManba = bepulDinamikManba
          ? savolBankidanTanla({
              savollar: bepulDinamikManba,
              soni: dinamikSavolSoniniNormalla({
                sorovSoni: tana.savolSoni,
                jamiBazaSoni: bepulDinamikManba.length,
                sukutSoni: test.savolBankDanSoni || 10,
              }),
              aralashtir: test.aralashtir,
              avvalgiUrinishlar,
            })
          : test.savolBankDanSoni > 0 && bank.length > 0
            ? savolBankidanTanla({
                savollar: bank,
                soni: test.savolBankDanSoni,
                aralashtir: test.aralashtir,
                avvalgiUrinishlar,
              })
            : asosiy

        if (!tanlashManba.length) {
          return { xato: 'Bu testga savollar hali qo‘shilmagan. Ustozga xabar bering.', status: 400 }
        }
        const yangiRaqam = oxirgiRaqam + 1
        const { savolTartibi, variantTartibi } = urinishTartibiniYarat(tanlashManba, test.aralashtir)
        const created = await txUrinishModel.create({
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
        if (!test.qulfSavollar && !azolik.adminmi) {
          await txTestModel.update({
            where: { id: test.id },
            data: { qulfSavollar: true },
          })
        }
        return { urinish: created, mavjudEdi: false }
      }).catch(async (err) => {
        if (err?.code === 'P2002') {
          const mavjud = await prisma.kursMavzuUrinish.findFirst({
            where: { testId: test.id, userId, holat: 'jarayonda' },
            orderBy: { urinishRaqami: 'desc' },
          })
          if (mavjud) return { urinish: mavjud, mavjudEdi: true }
        }
        throw err
      })

      if (boshlashNatija?.xato) {
        return NextResponse.json(
          { error: boshlashNatija.xato },
          { status: boshlashNatija.status || 400, headers: ILOVA_ROBOTS_SARLAVHA },
        )
      }

      let urinish = boshlashNatija.urinish
      if (boshlashNatija.mavjudEdi) {
        const vaqt = qolganSoniyalar({
          boshlanganVaqt: urinish.boshlanganVaqt,
          vaqtDaqiqa: urinishVaqtDaqiqaOl(test, urinish),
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
      }

      const effektivVaqtDaqiqa = urinishVaqtDaqiqaOl(test, urinish)
      const vaqt = qolganSoniyalar({
        boshlanganVaqt: urinish.boshlanganVaqt,
        vaqtDaqiqa: effektivVaqtDaqiqa,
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
            testTuri: test.testTuri || 'kurs',
            sinf: test.sinf ?? null,
            vaqtDaqiqa: effektivVaqtDaqiqa,
            urinishXp: test.urinishXp,
          },
          urinish: {
            id: urinish.id,
            urinishRaqami: urinish.urinishRaqami,
            jamiSavollar: urinish.jamiSavollar || (Array.isArray(urinish.savolTartibi) ? urinish.savolTartibi.length : 0),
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
              kurs: { select: { id: true, faol: true, ketmaKet: true, turkumTuri: true, otishFoiz: true, quizKetmaKetSoni: true } },
            },
          },
        },
      })

      if (!urinish || urinish.userId !== userId) {
        return NextResponse.json({ error: 'Urinish topilmadi' }, { status: 404, headers: ILOVA_ROBOTS_SARLAVHA })
      }

      const test = urinish.test
      if (bepulBosqich) {
        const ochiq = await bepulOchiqTestlarniAjrat([test], prisma)
        if (!ochiq.length) {
          return NextResponse.json(
            { error: BEPUL_YOPILGAN_XABARLAR.test },
            { status: 403, headers: ILOVA_ROBOTS_SARLAVHA },
          )
        }
      } else if (!azolik.adminmi && !azolik.biriktirilganKurslar.some((k) => k.id === test.kursId)) {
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
        const xomReyting = await kursTestReytinginiOl({
          testId: test.id,
          joriyUserId: userId,
          mukofotsiz: bepulBosqich || bepulTestTurimi(test),
        })
        const reyting = testReytinginiTozala(xomReyting, userId, {
          mukofotsiz: bepulBosqich || bepulTestTurimi(test),
        })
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
        const xomReyting = await kursTestReytinginiOl({
          testId: test.id,
          joriyUserId: userId,
          mukofotsiz: bepulBosqich || bepulTestTurimi(test),
        })
        const reyting = testReytinginiTozala(xomReyting, userId, {
          mukofotsiz: bepulBosqich || bepulTestTurimi(test),
        })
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
        vaqtDaqiqa: urinishVaqtDaqiqaOl(test, urinish),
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
      // Kechikkan yozuv yangiroq javobni almashtirmasin. Eski mijozlar uchun o‘qilgan nusxani solishtiramiz.
      const asos = tana.avvalgiJavoblar == null ? urinish.javoblar : tozaJavoblar(tana.avvalgiJavoblar)
      const yozuv = await prisma.kursMavzuUrinish.updateMany({
        where: { id: urinish.id, userId, holat: 'jarayonda', OR: [
          { javoblar: { equals: asos } },
          { javoblar: { equals: toza } },
        ] },
        data: { javoblar: toza },
      })
      if (!yozuv.count) {
        return NextResponse.json({ error: 'Javoblar boshqa oynada o‘zgardi yoki test yakunlandi.' },
          { status: 409, headers: ILOVA_ROBOTS_SARLAVHA })
      }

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
