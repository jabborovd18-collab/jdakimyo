// app/api/ilova/kurs/duel/route.js
// Real vaqtdagi 1v1 Kurs Dueli server hakami va API:
// - 4 xonali kod / havola orqali chaqirish va tasodifiy kursdosh navbati
// - Kursdagi ochiq testlardan 5 ta savol, har savolga 45 soniya
// - Ball teng kelsa kamroq soniya sarflagan yutadi
// - G'olibga +15 XP (kuniga max 3 ta g'alabadan XP + bir xil raqibdan kuniga 1 marta XP)
import { NextResponse } from 'next/server'
import { randomInt } from 'node:crypto'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/app/api/auth/[...nextauth]/route'
import { prisma } from '@/lib/prisma'
import { isAdminRole } from '@/lib/roles'
import { trackActivity } from '@/lib/streak'
import { toshkentUtcKun } from '@/lib/faoliyat'
import {
  DUEL_SAVOL_SONI,
  DUEL_SAVOL_SONIYA,
  ILOVA_ROBOTS_SARLAVHA,
  duelGolibniAniqlash,
  duelSavollariniTanla,
  duelXpBerilsinmi,
  testHolatiniHisobla,
} from '@/lib/ilova-kurs'
import { kursAzolikHolati } from '@/lib/ilova-kurs-reyting'
import { testDarsRaqaminiAjrat, testUchunMajburiyVideolar } from '@/lib/ilova-video'

export const dynamic = 'force-dynamic'

const USER_DUEL_SELECT = {
  id: true,
  username: true,
  fullName: true,
  avatar: true,
  role: true,
}

async function noyobDuelKodi() {
  for (let i = 0; i < 15; i += 1) {
    const kod = String(randomInt(1000, 10000))
    const bor = await prisma.kursDuel.findUnique({ where: { kod }, select: { id: true } })
    if (!bor) return kod
  }
  return String(Date.now()).slice(-6)
}

async function ochiqKursSavollariniOl(kursId, userId = null, adminmi = false, sinovDarsChegarasi = null) {
  const [testlar, videolar, korishlar] = await Promise.all([
    prisma.kursMavzuTest.findMany({
      where: { kursId, holat: 'faol' },
      select: {
        id: true,
        kursId: true,
        slug: true,
        nomi: true,
        mavzuNomi: true,
        tartib: true,
        holat: true,
        boshlanishVaqti: true,
        tugashVaqti: true,
        majburiyVideoId: true,
        savollar: true,
      },
    }),
    !adminmi
      ? prisma.kursVideo.findMany({
          where: { kursId, holat: 'faol' },
          select: {
            id: true,
            kursId: true,
            darsRaqam: true,
            bolim: true,
            holat: true,
            manbaTuri: true,
            r2Kalit: true,
            driveFileId: true,
          },
        })
      : Promise.resolve([]),
    !adminmi && userId
      ? prisma.kursVideoKorish.findMany({
          where: { userId, tugallandi: true },
          select: { videoId: true },
        })
      : Promise.resolve([]),
  ])

  const tugaganSet = new Set(korishlar.map((k) => k.videoId))
  const ochiqlar = testlar.filter((t) => {
    if (!testHolatiniHisobla(t).ochiq) return false
    if (adminmi) return true
    if (sinovDarsChegarasi != null) {
      const darsR = testDarsRaqaminiAjrat(t)
      if (darsR != null && darsR > Number(sinovDarsChegarasi)) return false
    }
    const kerakli = testUchunMajburiyVideolar(t, videolar)
    return kerakli.every((v) => tugaganSet.has(v.id))
  })
  return duelSavollariniTanla(ochiqlar, DUEL_SAVOL_SONI)
}

async function sinovDuelXonasiRuxsatlimi(savollar = [], sinovDarsChegarasi = null) {
  if (sinovDarsChegarasi == null) return true
  const testIds = [...new Set((Array.isArray(savollar) ? savollar : []).map((s) => s?.testId).filter(Boolean))]
  if (testIds.length === 0) return true
  const testlar = await prisma.kursMavzuTest.findMany({
    where: { id: { in: testIds } },
    select: { id: true, slug: true, nomi: true, tartib: true },
  })
  const chegara = Number(sinovDarsChegarasi)
  return testlar.every((t) => {
    const darsR = testDarsRaqaminiAjrat(t)
    return darsR == null || darsR <= chegara
  })
}

function mijozDuelHolati(duel, joriyUserId) {
  const savollar = Array.isArray(duel.savollar) ? duel.savollar : []
  const menBirinchimi = duel.birinchiUserId === joriyUserId
  const bJavob = duel.birinchiJavoblar && typeof duel.birinchiJavoblar === 'object' ? duel.birinchiJavoblar : {}
  const iJavob = duel.ikkinchiJavoblar && typeof duel.ikkinchiJavoblar === 'object' ? duel.ikkinchiJavoblar : {}

  const hozirMs = Date.now()
  const boshMs = duel.savolBoshlandiAt ? new Date(duel.savolBoshlandiAt).getTime() : hozirMs
  const qolganSoniya =
    duel.holat === 'jarayonda'
      ? Math.max(0, Math.ceil((boshMs + duel.harSavolSoniya * 1000 - hozirMs) / 1000))
      : 0

  const idxKey = String(duel.joriyIndeks)
  const joriySavolXom = savollar[duel.joriyIndeks] || null
  const meningJoriyJavobim = menBirinchimi ? bJavob[idxKey] || null : iJavob[idxKey] || null
  const raqibJavobBerdi = Boolean(menBirinchimi ? iJavob[idxKey] : bJavob[idxKey])

  const kutishSoniya =
    duel.holat === 'kutmoqda'
      ? Math.max(0, Math.floor((hozirMs - new Date(duel.createdAt).getTime()) / 1000))
      : 0

  return {
    id: duel.id,
    kod: duel.kod,
    kursId: duel.kursId,
    kursNomi: duel.kurs?.nomi || '',
    turi: duel.turi,
    holat: duel.holat,
    savolSoni: duel.savolSoni,
    harSavolSoniya: duel.harSavolSoniya,
    joriyIndeks: duel.joriyIndeks,
    qolganSoniya,
    kutishSoniya,
    birinchiUser: duel.birinchiUser || null,
    ikkinchiUser: duel.ikkinchiUser || null,
    birinchiBall: duel.birinchiBall,
    ikkinchiBall: duel.ikkinchiBall,
    birinchiSoniya: Math.round((duel.birinchiSoniya || 0) * 10) / 10,
    ikkinchiSoniya: Math.round((duel.ikkinchiSoniya || 0) * 10) / 10,
    golibUserId: duel.golibUserId,
    berilganXp: duel.berilganXp,
    menBirinchimi,
    meningJoriyJavobim: meningJoriyJavobim ? meningJoriyJavobim.varId : null,
    raqibJavobBerdi,
    joriySavol:
      duel.holat === 'jarayonda' && joriySavolXom
        ? {
            indeks: duel.joriyIndeks,
            id: joriySavolXom.id,
            mavzuNomi: joriySavolXom.mavzuNomi,
            matn: joriySavolXom.matn,
            rasmUrl: joriySavolXom.rasmUrl,
            variantlar: joriySavolXom.variantlar,
          }
        : null,
    tahlil:
      duel.holat === 'yakunlandi'
        ? savollar.map((s, idx) => ({
            tartib: idx + 1,
            matn: s.matn,
            variantlar: s.variantlar,
            togriId: s.togriId,
            izoh: s.izoh,
            birinchiTanlov: bJavob[String(idx)]?.varId || null,
            ikkinchiTanlov: iJavob[String(idx)]?.varId || null,
          }))
        : null,
  }
}

async function duelniYakunlaAtomik(duelId, majburiyGolibId = null) {
  let mukofotOlganId = null
  let mukofotXp = 0

  await prisma.$transaction(async (tx) => {
    const d = await tx.kursDuel.findUnique({
      where: { id: duelId },
      include: {
        birinchiUser: { select: { id: true, role: true } },
        ikkinchiUser: { select: { id: true, role: true } },
      },
    })
    if (!d || d.holat !== 'jarayonda') return

    let golibUserId = null
    let maglubUserId = null
    if (majburiyGolibId) {
      golibUserId = majburiyGolibId
      maglubUserId = majburiyGolibId === d.birinchiUserId ? d.ikkinchiUserId : d.birinchiUserId
    } else {
      const nat = duelGolibniAniqlash({
        birinchiUserId: d.birinchiUserId,
        ikkinchiUserId: d.ikkinchiUserId,
        birinchiBall: d.birinchiBall,
        ikkinchiBall: d.ikkinchiBall,
        birinchiSoniya: d.birinchiSoniya,
        ikkinchiSoniya: d.ikkinchiSoniya,
      })
      golibUserId = nat.golibUserId
      maglubUserId = nat.maglubUserId
    }

    let berilganXp = 0
    if (golibUserId) {
      const golibUser = golibUserId === d.birinchiUserId ? d.birinchiUser : d.ikkinchiUser
      const golibBall = golibUserId === d.birinchiUserId ? d.birinchiBall : d.ikkinchiBall
      const adminmi = isAdminRole(golibUser?.role)

      if (!adminmi) {
        const kunBoshi = toshkentUtcKun()
        const bugungiXpDuellar = await tx.kursDuel.findMany({
          where: {
            golibUserId,
            berilganXp: { gt: 0 },
            yakunlanganAt: { gte: kunBoshi },
          },
          select: { birinchiUserId: true, ikkinchiUserId: true, berilganXp: true },
        })

        const tek = duelXpBerilsinmi({
          golibUserId,
          maglubUserId,
          golibBall,
          bugungiXpDuellar,
        })
        berilganXp = tek.xp
      }
    }

    const claimed = await tx.kursDuel.updateMany({
      where: { id: d.id, holat: 'jarayonda' },
      data: {
        holat: 'yakunlandi',
        golibUserId,
        berilganXp,
        yakunlanganAt: new Date(),
      },
    })

    if (claimed.count === 1 && golibUserId && berilganXp > 0) {
      await tx.user.update({
        where: { id: golibUserId },
        data: {
          experience: { increment: berilganXp },
          totalPoints: { increment: berilganXp },
        },
      })
      mukofotOlganId = golibUserId
      mukofotXp = berilganXp
    }
  }, { maxWait: 10000, timeout: 15000 })

  if (mukofotOlganId && mukofotXp > 0) {
    await trackActivity(mukofotOlganId, 'quiz', mukofotXp).catch(() => {})
  }
}

async function duelVaqtniSiljit(duelId) {
  let duel = await prisma.kursDuel.findUnique({ where: { id: duelId } })
  if (!duel) return null

  const hozirMs = Date.now()
  if (duel.holat === 'kutmoqda' && hozirMs - new Date(duel.createdAt).getTime() > 10 * 60 * 1000) {
    await prisma.kursDuel.updateMany({
      where: { id: duel.id, holat: 'kutmoqda' },
      data: { holat: 'bekor' },
    })
  } else if (duel.holat === 'jarayonda' && duel.savolBoshlandiAt) {
    // Agar ikkala o'quvchi ham chiqib ketgan bo'lsa, o'tib ketgan barcha 45s oynalarni bir yo'la siljitamiz
    for (let qadam = 0; qadam < duel.savolSoni; qadam += 1) {
      if (!duel || duel.holat !== 'jarayonda' || !duel.savolBoshlandiAt) break
      const boshMs = new Date(duel.savolBoshlandiAt).getTime()
      const muddatMs = boshMs + duel.harSavolSoniya * 1000
      if (Date.now() < muddatMs) break

      const idxKey = String(duel.joriyIndeks)
      const bJavob = { ...(duel.birinchiJavoblar || {}) }
      const iJavob = { ...(duel.ikkinchiJavoblar || {}) }
      let bSon = duel.birinchiSoniya || 0
      let iSon = duel.ikkinchiSoniya || 0

      if (!bJavob[idxKey]) {
        bJavob[idxKey] = { varId: null, togri: false, soniya: duel.harSavolSoniya }
        bSon += duel.harSavolSoniya
      }
      if (!iJavob[idxKey]) {
        iJavob[idxKey] = { varId: null, togri: false, soniya: duel.harSavolSoniya }
        iSon += duel.harSavolSoniya
      }

      if (duel.joriyIndeks + 1 >= duel.savolSoni) {
        await prisma.kursDuel.updateMany({
          where: { id: duel.id, holat: 'jarayonda', joriyIndeks: duel.joriyIndeks },
          data: {
            birinchiJavoblar: bJavob,
            ikkinchiJavoblar: iJavob,
            birinchiSoniya: bSon,
            ikkinchiSoniya: iSon,
          },
        })
        await duelniYakunlaAtomik(duel.id)
        break
      }

      const keyingiBoshAt = new Date(muddatMs)
      const otdi = await prisma.kursDuel.updateMany({
        where: { id: duel.id, holat: 'jarayonda', joriyIndeks: duel.joriyIndeks },
        data: {
          birinchiJavoblar: bJavob,
          ikkinchiJavoblar: iJavob,
          birinchiSoniya: bSon,
          ikkinchiSoniya: iSon,
          joriyIndeks: duel.joriyIndeks + 1,
          savolBoshlandiAt: keyingiBoshAt,
        },
      })
      if (otdi.count !== 1) break
      duel = await prisma.kursDuel.findUnique({ where: { id: duelId } })
    }
  }

  return prisma.kursDuel.findUnique({
    where: { id: duelId },
    include: {
      kurs: { select: { id: true, nomi: true } },
      birinchiUser: { select: USER_DUEL_SELECT },
      ikkinchiUser: { select: USER_DUEL_SELECT },
    },
  })
}

export async function GET(request) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Avval tizimga kiring' }, { status: 401, headers: ILOVA_ROBOTS_SARLAVHA })
    }

    const userId = session.user.id
    const [dbUser, azolik] = await Promise.all([
      prisma.user.findUnique({ where: { id: userId }, select: { isBanned: true } }),
      kursAzolikHolati(userId, session.user.role),
    ])
    if (!dbUser || dbUser.isBanned) {
      return NextResponse.json({ error: 'Kirish cheklangan' }, { status: 403, headers: ILOVA_ROBOTS_SARLAVHA })
    }
    if (!azolik.kirishRuxsati) {
      return NextResponse.json({ error: 'Kurs a’zoligi yo‘q' }, { status: 403, headers: ILOVA_ROBOTS_SARLAVHA })
    }

    const url = new URL(request.url)
    const id = url.searchParams.get('id')?.trim() || ''
    const kod = url.searchParams.get('kod')?.trim() || ''

    if (id || kod) {
      const top = id
        ? await prisma.kursDuel.findUnique({ where: { id }, select: { id: true, birinchiUserId: true, ikkinchiUserId: true, holat: true } })
        : await prisma.kursDuel.findUnique({ where: { kod }, select: { id: true, birinchiUserId: true, ikkinchiUserId: true, holat: true } })

      if (!top) {
        return NextResponse.json({ error: 'Duel xonasi topilmadi' }, { status: 404, headers: ILOVA_ROBOTS_SARLAVHA })
      }
      const ishtirokchi = top.birinchiUserId === userId || top.ikkinchiUserId === userId
      if (!ishtirokchi && top.holat !== 'kutmoqda') {
        return NextResponse.json({ error: 'Bu duel boshqa o‘quvchilar o‘rtasida' }, { status: 403, headers: ILOVA_ROBOTS_SARLAVHA })
      }

      const toliq = await duelVaqtniSiljit(top.id)
      return NextResponse.json(
        { success: true, duel: mijozDuelHolati(toliq, userId) },
        { headers: ILOVA_ROBOTS_SARLAVHA },
      )
    }

    // Lobby ma'lumotlari: faol xona + kunlik limit + oxirgi duellar
    const kunBoshi = toshkentUtcKun()
    const [faolDuel, oxirgiDuellar, bugungiXpSoni, jamiGalaba] = await Promise.all([
      prisma.kursDuel.findFirst({
        where: {
          holat: { in: ['kutmoqda', 'jarayonda'] },
          OR: [{ birinchiUserId: userId }, { ikkinchiUserId: userId }],
          createdAt: { gte: new Date(Date.now() - 10 * 60 * 1000) },
        },
        orderBy: { createdAt: 'desc' },
        select: { id: true },
      }),
      prisma.kursDuel.findMany({
        where: {
          holat: 'yakunlandi',
          OR: [{ birinchiUserId: userId }, { ikkinchiUserId: userId }],
        },
        orderBy: { yakunlanganAt: 'desc' },
        take: 10,
        include: {
          kurs: { select: { nomi: true } },
          birinchiUser: { select: USER_DUEL_SELECT },
          ikkinchiUser: { select: USER_DUEL_SELECT },
        },
      }),
      prisma.kursDuel.count({
        where: { golibUserId: userId, berilganXp: { gt: 0 }, yakunlanganAt: { gte: kunBoshi } },
      }),
      prisma.kursDuel.count({
        where: { holat: 'yakunlandi', golibUserId: userId },
      }),
    ])

    let aktivHolat = null
    if (faolDuel) {
      const yangilangan = await duelVaqtniSiljit(faolDuel.id)
      if (yangilangan && (yangilangan.holat === 'kutmoqda' || yangilangan.holat === 'jarayonda')) {
        aktivHolat = mijozDuelHolati(yangilangan, userId)
      }
    }

    const duelKurslar = azolik.biriktirilganKurslar.filter((k) => k.manba !== 'kurs_azo')

    return NextResponse.json(
      {
        success: true,
        kurslar: duelKurslar,
        aktivDuel: aktivHolat,
        statistika: {
          bugungiXpSoni,
          kunlikLimit: 3,
          jamiGalaba,
        },
        tarix: oxirgiDuellar.map((d) => ({
          id: d.id,
          kursNomi: d.kurs?.nomi || '',
          birinchiUser: d.birinchiUser,
          ikkinchiUser: d.ikkinchiUser,
          birinchiBall: d.birinchiBall,
          ikkinchiBall: d.ikkinchiBall,
          golibUserId: d.golibUserId,
          berilganXp: d.golibUserId === userId ? d.berilganXp : 0,
          yakunlanganAt: d.yakunlanganAt,
        })),
      },
      { headers: ILOVA_ROBOTS_SARLAVHA },
    )
  } catch (e) {
    console.error('[ilova duel GET]', e)
    return NextResponse.json({ error: 'Server xatosi' }, { status: 500, headers: ILOVA_ROBOTS_SARLAVHA })
  }
}

export async function POST(request) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Avval tizimga kiring' }, { status: 401, headers: ILOVA_ROBOTS_SARLAVHA })
    }

    const userId = session.user.id
    const [dbUser, azolik] = await Promise.all([
      prisma.user.findUnique({ where: { id: userId }, select: { isBanned: true } }),
      kursAzolikHolati(userId, session.user.role),
    ])
    if (!dbUser || dbUser.isBanned) {
      return NextResponse.json({ error: 'Kirish cheklangan' }, { status: 403, headers: ILOVA_ROBOTS_SARLAVHA })
    }
    if (!azolik.kirishRuxsati) {
      return NextResponse.json({ error: 'Kurs a’zoligi yo‘q' }, { status: 403, headers: ILOVA_ROBOTS_SARLAVHA })
    }

    const tana = await request.json().catch(() => ({}))
    const amal = tana?.amal
    const duelKurslar = azolik.biriktirilganKurslar.filter((k) => k.manba !== 'kurs_azo')
    const allowedKursIds = duelKurslar.map((k) => k.id)

    if (amal === 'navbat' || amal === 'yaratish') {
      // Agar o'quvchining hozir davom etayotgan jonli dueli bo'lsa, ikkinchi parallel duel ochtirmaymiz
      const joriyJarayon = await prisma.kursDuel.findFirst({
        where: {
          holat: 'jarayonda',
          OR: [{ birinchiUserId: userId }, { ikkinchiUserId: userId }],
          createdAt: { gte: new Date(Date.now() - 10 * 60 * 1000) },
        },
        select: { id: true },
      })
      if (joriyJarayon) {
        const toliqJoriy = await duelVaqtniSiljit(joriyJarayon.id)
        if (toliqJoriy && toliqJoriy.holat === 'jarayonda') {
          return NextResponse.json(
            { success: true, duel: mijozDuelHolati(toliqJoriy, userId) },
            { headers: ILOVA_ROBOTS_SARLAVHA },
          )
        }
      }

      const kursId = String(tana?.kursId || allowedKursIds[0] || '').trim()
      const ruxsatKurs = duelKurslar.find((k) => k.id === kursId)
      if (!kursId || (!azolik.adminmi && !ruxsatKurs)) {
        return NextResponse.json({ error: 'Kurs tanlanmagan' }, { status: 400, headers: ILOVA_ROBOTS_SARLAVHA })
      }

      // Avval eski kutilayotgan xonalarini yopib tozalaymiz
      await prisma.kursDuel.updateMany({
        where: { birinchiUserId: userId, holat: 'kutmoqda' },
        data: { holat: 'bekor' },
      })

      if (amal === 'navbat') {
        const nomzodlar = await prisma.kursDuel.findMany({
          where: {
            kursId,
            turi: 'navbat',
            holat: 'kutmoqda',
            ikkinchiUserId: null,
            birinchiUserId: { not: userId },
            createdAt: { gte: new Date(Date.now() - 45 * 1000) },
          },
          orderBy: { createdAt: 'asc' },
          take: 5,
          select: { id: true, savollar: true },
        })
        let nomzod = null
        for (const n of nomzodlar) {
          if (azolik.adminmi || (await sinovDuelXonasiRuxsatlimi(n.savollar, ruxsatKurs?.sinovDarsChegarasi))) {
            nomzod = n
            break
          }
        }

        if (nomzod) {
          const hozir = new Date()
          const ulandi = await prisma.kursDuel.updateMany({
            where: { id: nomzod.id, holat: 'kutmoqda', ikkinchiUserId: null },
            data: {
              ikkinchiUserId: userId,
              holat: 'jarayonda',
              boshlanganAt: hozir,
              savolBoshlandiAt: hozir,
            },
          })
          if (ulandi.count === 1) {
            const toliq = await duelVaqtniSiljit(nomzod.id)
            return NextResponse.json(
              { success: true, duel: mijozDuelHolati(toliq, userId) },
              { headers: ILOVA_ROBOTS_SARLAVHA },
            )
          }
        }
      }

      const savollar = await ochiqKursSavollariniOl(
        kursId,
        userId,
        azolik.adminmi,
        azolik.adminmi ? null : ruxsatKurs?.sinovDarsChegarasi ?? null,
      )
      if (savollar.length < DUEL_SAVOL_SONI) {
        return NextResponse.json(
          { error: `Duel uchun nazariy videosi ko‘rilgan ochiq testlarda kamida ${DUEL_SAVOL_SONI} ta savol bo‘lishi kerak.` },
          { status: 400, headers: ILOVA_ROBOTS_SARLAVHA },
        )
      }

      const kod = await noyobDuelKodi()
      const yangi = await prisma.kursDuel.create({
        data: {
          kod,
          kursId,
          turi: amal === 'navbat' ? 'navbat' : 'kod',
          holat: 'kutmoqda',
          birinchiUserId: userId,
          savollar,
          savolSoni: savollar.length,
          harSavolSoniya: DUEL_SAVOL_SONIYA,
        },
      })

      const toliq = await duelVaqtniSiljit(yangi.id)
      return NextResponse.json(
        { success: true, duel: mijozDuelHolati(toliq, userId) },
        { headers: ILOVA_ROBOTS_SARLAVHA },
      )
    }

    if (amal === 'qoshilish') {
      const joriyJarayon = await prisma.kursDuel.findFirst({
        where: {
          holat: 'jarayonda',
          OR: [{ birinchiUserId: userId }, { ikkinchiUserId: userId }],
          createdAt: { gte: new Date(Date.now() - 10 * 60 * 1000) },
        },
        select: { id: true },
      })
      if (joriyJarayon) {
        const toliqJoriy = await duelVaqtniSiljit(joriyJarayon.id)
        if (toliqJoriy && toliqJoriy.holat === 'jarayonda') {
          return NextResponse.json(
            { success: true, duel: mijozDuelHolati(toliqJoriy, userId) },
            { headers: ILOVA_ROBOTS_SARLAVHA },
          )
        }
      }

      const kod = String(tana?.kod || '').replace(/\D/g, '').trim()
      if (kod.length < 4) {
        return NextResponse.json({ error: '4 xonali duel kodini kiriting' }, { status: 400, headers: ILOVA_ROBOTS_SARLAVHA })
      }

      const xona = await prisma.kursDuel.findUnique({ where: { kod } })
      if (!xona || xona.holat !== 'kutmoqda') {
        return NextResponse.json(
          { error: 'Bunday faol duel xonasi topilmadi yoki boshlanib ketgan.' },
          { status: 404, headers: ILOVA_ROBOTS_SARLAVHA },
        )
      }
      if (xona.birinchiUserId === userId) {
        const toliq = await duelVaqtniSiljit(xona.id)
        return NextResponse.json(
          { success: true, duel: mijozDuelHolati(toliq, userId) },
          { headers: ILOVA_ROBOTS_SARLAVHA },
        )
      }
      const joinKurs = azolik.biriktirilganKurslar.find((k) => k.id === xona.kursId)
      if (!azolik.adminmi && !joinKurs) {
        return NextResponse.json(
          { error: 'Bu duel siz a’zo bo‘lmagan kurs uchun ochilgan.' },
          { status: 403, headers: ILOVA_ROBOTS_SARLAVHA },
        )
      }
      if (!azolik.adminmi && !(await sinovDuelXonasiRuxsatlimi(xona.savollar, joinKurs?.sinovDarsChegarasi))) {
        return NextResponse.json(
          { error: `Bu dueldagi savollar 3 kunlik sinov chegarasidan (1–${joinKurs?.sinovDarsChegarasi}-dars) tashqarida.` },
          { status: 403, headers: ILOVA_ROBOTS_SARLAVHA },
        )
      }

      const hozir = new Date()
      const ulandi = await prisma.kursDuel.updateMany({
        where: { id: xona.id, holat: 'kutmoqda', ikkinchiUserId: null },
        data: {
          ikkinchiUserId: userId,
          holat: 'jarayonda',
          boshlanganAt: hozir,
          savolBoshlandiAt: hozir,
        },
      })
      if (ulandi.count !== 1) {
        return NextResponse.json({ error: 'Xona to‘lib bo‘ldi' }, { status: 409, headers: ILOVA_ROBOTS_SARLAVHA })
      }

      const toliq = await duelVaqtniSiljit(xona.id)
      return NextResponse.json(
        { success: true, duel: mijozDuelHolati(toliq, userId) },
        { headers: ILOVA_ROBOTS_SARLAVHA },
      )
    }

    if (amal === 'javob') {
      const duelId = String(tana?.duelId || '').trim()
      const indeks = Number(tana?.indeks)
      const varId = typeof tana?.varId === 'string' ? tana.varId.trim() : ''

      if (!duelId || !Number.isInteger(indeks) || indeks < 0) {
        return NextResponse.json({ error: 'Noto‘g‘ri so‘rov' }, { status: 400, headers: ILOVA_ROBOTS_SARLAVHA })
      }

      // Ikki o'quvchi bir vaqtning o'zida (masalan 100ms farq bilan) javob bosganda
      // birining javobi ikkinchisini ustidan yozib yubormasligi uchun qatorni FOR UPDATE bilan qulflaymiz.
      let yakunlashKerak = false
      let xatoJavob = null

      await prisma.$transaction(
        async (tx) => {
          await tx.$queryRaw`SELECT "id" FROM "KursDuel" WHERE "id" = ${duelId} FOR UPDATE`
          const d0 = await tx.kursDuel.findUnique({ where: { id: duelId } })
          if (!d0 || (d0.birinchiUserId !== userId && d0.ikkinchiUserId !== userId)) {
            xatoJavob = { error: 'Duel topilmadi', status: 404 }
            return
          }
          if (d0.holat !== 'jarayonda' || d0.joriyIndeks !== indeks) {
            return
          }

          const savollar = Array.isArray(d0.savollar) ? d0.savollar : []
          const joriySavol = savollar[indeks]
          if (!joriySavol) {
            xatoJavob = { error: 'Savol topilmadi', status: 400 }
            return
          }

          const menBirinchimi = d0.birinchiUserId === userId
          const idxKey = String(indeks)
          const bJavob = { ...(d0.birinchiJavoblar || {}) }
          const iJavob = { ...(d0.ikkinchiJavoblar || {}) }

          if ((menBirinchimi && bJavob[idxKey]) || (!menBirinchimi && iJavob[idxKey])) {
            return
          }

          const boshMs = d0.savolBoshlandiAt ? new Date(d0.savolBoshlandiAt).getTime() : Date.now()
          const soniya =
            Math.round(
              Math.min(d0.harSavolSoniya, Math.max(0.2, (Date.now() - boshMs) / 1000)) * 10,
            ) / 10
          const togri = varId === joriySavol.togriId

          if (menBirinchimi) {
            bJavob[idxKey] = { varId, togri, soniya }
          } else {
            iJavob[idxKey] = { varId, togri, soniya }
          }

          const bBall = d0.birinchiBall + (menBirinchimi && togri ? 1 : 0)
          const iBall = d0.ikkinchiBall + (!menBirinchimi && togri ? 1 : 0)
          const bSoniya = (d0.birinchiSoniya || 0) + (menBirinchimi ? soniya : 0)
          const iSoniya = (d0.ikkinchiSoniya || 0) + (!menBirinchimi ? soniya : 0)

          const ikkalasiBerdi = Boolean(bJavob[idxKey] && iJavob[idxKey])

          await tx.kursDuel.update({
            where: { id: d0.id },
            data: {
              birinchiJavoblar: bJavob,
              ikkinchiJavoblar: iJavob,
              birinchiBall: bBall,
              ikkinchiBall: iBall,
              birinchiSoniya: bSoniya,
              ikkinchiSoniya: iSoniya,
              ...(ikkalasiBerdi && indeks + 1 < d0.savolSoni
                ? { joriyIndeks: indeks + 1, savolBoshlandiAt: new Date() }
                : {}),
            },
          })

          if (ikkalasiBerdi && indeks + 1 >= d0.savolSoni) {
            yakunlashKerak = true
          }
        },
        { maxWait: 10000, timeout: 15000 },
      )

      if (xatoJavob) {
        return NextResponse.json(
          { error: xatoJavob.error },
          { status: xatoJavob.status, headers: ILOVA_ROBOTS_SARLAVHA },
        )
      }

      if (yakunlashKerak) {
        await duelniYakunlaAtomik(duelId)
      }

      const yakunHolat = await duelVaqtniSiljit(duelId)
      return NextResponse.json(
        { success: true, duel: mijozDuelHolati(yakunHolat, userId) },
        { headers: ILOVA_ROBOTS_SARLAVHA },
      )
    }

    if (amal === 'bekor') {
      const duelId = String(tana?.duelId || '').trim()
      const d = await prisma.kursDuel.findUnique({ where: { id: duelId } })
      if (!d) {
        return NextResponse.json({ error: 'Topilmadi' }, { status: 404, headers: ILOVA_ROBOTS_SARLAVHA })
      }
      if (d.holat === 'kutmoqda' && d.birinchiUserId === userId) {
        await prisma.kursDuel.update({ where: { id: d.id }, data: { holat: 'bekor' } })
        return NextResponse.json({ success: true }, { headers: ILOVA_ROBOTS_SARLAVHA })
      }
      if (d.holat === 'jarayonda' && (d.birinchiUserId === userId || d.ikkinchiUserId === userId)) {
        const raqibId = d.birinchiUserId === userId ? d.ikkinchiUserId : d.birinchiUserId
        await duelniYakunlaAtomik(d.id, raqibId)
        const yangi = await duelVaqtniSiljit(d.id)
        return NextResponse.json(
          { success: true, duel: mijozDuelHolati(yangi, userId) },
          { headers: ILOVA_ROBOTS_SARLAVHA },
        )
      }
      return NextResponse.json({ success: true }, { headers: ILOVA_ROBOTS_SARLAVHA })
    }

    return NextResponse.json({ error: 'Noma’lum amal' }, { status: 400, headers: ILOVA_ROBOTS_SARLAVHA })
  } catch (e) {
    console.error('[ilova duel POST]', e)
    return NextResponse.json({ error: 'Server xatosi' }, { status: 500, headers: ILOVA_ROBOTS_SARLAVHA })
  }
}
