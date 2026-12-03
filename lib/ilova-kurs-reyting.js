// lib/ilova-kurs-reyting.js
// Prisma bilan bog'liq server operatsiyalari:
// kurs a'zoligini tekshirish, 24 soatlik TOP-5 XP mukofotlarini tarqatish,
// test/mavzu TOP-5 hamda umumiy kurs XP reytinglarini olish.
import { prisma } from './prisma'
import { isAdminRole } from './roles'
import { trackActivity } from './streak'
import {
  jonliTop5Tuz,
  top5KesimHisobla,
  YIGIRMA_TORT_SOAT_MS,
} from './ilova-kurs'
import { kursDaraxtiniTuz, yettiKategoriyaTaminla } from './ilova-daraxt'
import { darsZanjiriniHisobla } from './ilova-zanjir'

const USER_QISQA_SELECT = {
  id: true,
  username: true,
  fullName: true,
  avatar: true,
  role: true,
  experience: true,
  totalPoints: true,
  level: true,
}

/**
 * Foydalanuvchining faol kurs a'zoliklarini, muddati o'tmagan obunalarini va 7 turkumli daraxtini tekshiradi.
 */
export async function kursAzolikHolati(userId, role = 'bakalavr') {
  const adminmi = isAdminRole(role)
  await yettiKategoriyaTaminla()

  const faolKurslar = await prisma.kurs.findMany({
    where: { faol: true },
    orderBy: [{ tartib: 'asc' }, { createdAt: 'asc' }],
    select: {
      id: true,
      slug: true,
      nomi: true,
      qisqaNomi: true,
      tavsif: true,
      reklamaMatn: true,
      tgAloqa: true,
      rang: true,
      otaId: true,
      turkumTuri: true,
      ikon: true,
      ketmaKet: true,
      otishFoiz: true,
      quizKetmaKetSoni: true,
      narxSom: true,
      obunaKun: true,
      tartib: true,
      _count: {
        select: {
          testlar: { where: { holat: 'faol' } },
          videolar: { where: { holat: 'faol' } },
          qollanmalar: { where: { holat: 'faol' } },
        },
      },
    },
  })

  if (!userId) {
    const daraxt = kursDaraxtiniTuz({ kurslar: faolKurslar, azoliklar: [], adminmi: false })
    return {
      kirishRuxsati: false,
      adminmi: false,
      biriktirilganKurslar: [],
      faolKurslar,
      kursDaraxti: daraxt.ildizlar,
      tekisKurslar: daraxt.tekisRoyxat,
      sinovChegaralari: {},
    }
  }

  const azoliklar = await prisma.kursAzolik.findMany({
    where: {
      userId,
      holat: 'faol',
      kurs: { faol: true },
    },
    select: {
      kursId: true,
      holat: true,
      manba: true,
      tugashAt: true,
      sinovDarsChegarasi: true,
    },
  })

  const daraxt = kursDaraxtiniTuz({ kurslar: faolKurslar, azoliklar, adminmi })
  const biriktirilganKurslar = daraxt.tekisRoyxat.filter((k) => k.ochiq)
  const sinovChegaralari = {}
  for (const k of biriktirilganKurslar) {
    if (k.sinovDarsChegarasi != null) {
      sinovChegaralari[k.id] = k.sinovDarsChegarasi
    }
  }

  return {
    kirishRuxsati: adminmi || biriktirilganKurslar.length > 0,
    adminmi,
    biriktirilganKurslar,
    faolKurslar,
    kursDaraxti: daraxt.ildizlar,
    tekisKurslar: daraxt.tekisRoyxat,
    sinovChegaralari,
  }
}

let oxirgiTop5TekshiruvMs = 0

/**
 * Muddati to'lgan (yakunlanganVaqt + 24 soat <= hozir) 1-urinishlar uchun
 * TOP-5 mukofotlarini atomar va idempotent tarzda hisoblaydi va XP qo'shadi.
 */
export async function top5MukofotlarniHisobla({ testId = null, hozir = new Date(), majburiy = true } = {}) {
  const nowMs = hozir instanceof Date ? hozir.getTime() : new Date(hozir).getTime()
  if (!majburiy && !testId && nowMs - oxirgiTop5TekshiruvMs < 45 * 1000) {
    return { tekshirilganTestlar: 0, berilganMukofotlar: 0, jamiXp: 0, keshdan: true }
  }
  if (!testId) oxirgiTop5TekshiruvMs = nowMs

  const kesimChegarasi = new Date(hozir.getTime() - YIGIRMA_TORT_SOAT_MS)

  const kutilayotganlar = await prisma.kursMavzuUrinish.findMany({
    where: {
      ...(testId ? { testId } : {}),
      holat: 'yakunlandi',
      urinishRaqami: 1,
      mukofotTekshirildi: false,
      yakunlanganVaqt: { lte: kesimChegarasi },
    },
    select: { testId: true },
    distinct: ['testId'],
  })

  if (kutilayotganlar.length === 0) {
    return { tekshirilganTestlar: 0, berilganMukofotlar: 0, jamiXp: 0 }
  }

  let berilganMukofotlar = 0
  let jamiXp = 0
  const streakQueue = []

  for (const { testId: tId } of kutilayotganlar) {
    const barchaBirinchi = await prisma.kursMavzuUrinish.findMany({
      where: {
        testId: tId,
        holat: 'yakunlandi',
        urinishRaqami: 1,
        yakunlanganVaqt: { not: null },
        user: { role: { notIn: ['admin', 'superadmin'] } },
      },
      select: {
        id: true,
        testId: true,
        userId: true,
        urinishRaqami: true,
        holat: true,
        ball: true,
        sarflanganSoniya: true,
        yakunlanganVaqt: true,
        mukofotTekshirildi: true,
      },
    })

    // Admin/superadmin tekshiruv urinishlari bo'lsa ham qayta tekshirilmasin
    const adminUrinishlar = await prisma.kursMavzuUrinish.findMany({
      where: {
        testId: tId,
        holat: 'yakunlandi',
        urinishRaqami: 1,
        mukofotTekshirildi: false,
        yakunlanganVaqt: { lte: kesimChegarasi },
        user: { role: { in: ['admin', 'superadmin'] } },
      },
      select: { id: true },
    })

    if (adminUrinishlar.length > 0) {
      await prisma.kursMavzuUrinish.updateMany({
        where: { id: { in: adminUrinishlar.map((a) => a.id) }, mukofotTekshirildi: false },
        data: { mukofotTekshirildi: true },
      })
    }

    const kesimlar = top5KesimHisobla({ urinishlar: barchaBirinchi, testId: tId, hozir })
    if (kesimlar.length === 0) continue

    for (const item of kesimlar) {
      const awarded = await prisma.$transaction(async (tx) => {
        const claimed = await tx.kursMavzuUrinish.updateMany({
          where: { id: item.urinishId, mukofotTekshirildi: false },
          data: { mukofotTekshirildi: true },
        })
        if (claimed.count !== 1) return 0
        if (item.xp <= 0) return 0

        const mavjud = await tx.kursTopMukofot.findUnique({
          where: { testId_userId: { testId: item.testId, userId: item.userId } },
          select: { id: true },
        })
        if (mavjud) return 0

        await tx.kursTopMukofot.create({
          data: {
            testId: item.testId,
            userId: item.userId,
            urinishId: item.urinishId,
            orin: item.orin,
            xp: item.xp,
            kesimVaqti: item.kesimVaqti,
          },
        })

        await tx.user.update({
          where: { id: item.userId },
          data: {
            experience: { increment: item.xp },
            totalPoints: { increment: item.xp },
          },
        })

        return item.xp
      })

      if (awarded > 0) {
        berilganMukofotlar += 1
        jamiXp += awarded
        streakQueue.push({ userId: item.userId, xp: awarded })
      }
    }
  }

  if (streakQueue.length > 0) {
    await Promise.allSettled(streakQueue.map((s) => trackActivity(s.userId, 'quiz', s.xp)))
  }

  return {
    tekshirilganTestlar: kutilayotganlar.length,
    berilganMukofotlar,
    jamiXp,
  }
}

/**
 * Bitta test yoki filtrlangan kurs/mavzu bo'yicha jonli TOP-5 reytingini qaytaradi.
 */
export async function kursTestReytinginiOl({ testId, joriyUserId = null }) {
  await top5MukofotlarniHisobla({ testId })

  const [urinishlar, mukofotlar] = await Promise.all([
    prisma.kursMavzuUrinish.findMany({
      where: {
        testId,
        holat: 'yakunlandi',
        urinishRaqami: 1,
        yakunlanganVaqt: { not: null },
        user: { role: { notIn: ['admin', 'superadmin'] } },
      },
      include: {
        user: { select: USER_QISQA_SELECT },
      },
    }),
    prisma.kursTopMukofot.findMany({
      where: { testId },
      include: { user: { select: USER_QISQA_SELECT } },
      orderBy: { olinganVaqt: 'desc' },
    }),
  ])

  return jonliTop5Tuz({ urinishlar, mukofotlar, joriyUserId })
}

/**
 * Kurs bo'yicha (yoki barcha faol kurslar bo'yicha) umumiy Kurs XP reytingini tuzadi.
 */
export async function kursUmumiyReytinginiOl({ kursId = null, kursIds = null, limit = 50, tekshir = true } = {}) {
  if (tekshir) await top5MukofotlarniHisobla({ majburiy: false })

  const tanlanganIds = kursId ? [kursId] : Array.isArray(kursIds) && kursIds.length > 0 ? kursIds : null
  const testFilter = tanlanganIds ? { kursId: { in: tanlanganIds } } : { kurs: { faol: true } }
  const azolikFilter = tanlanganIds
    ? { kursId: { in: tanlanganIds }, holat: 'faol' }
    : { holat: 'faol', kurs: { faol: true } }

  const [azoliklar, urinishlar, mukofotlar, duelYutuqlar] = await Promise.all([
    prisma.kursAzolik.findMany({
      where: {
        ...azolikFilter,
        user: { role: { notIn: ['admin', 'superadmin'] }, isBanned: false },
      },
      select: {
        userId: true,
        user: { select: USER_QISQA_SELECT },
      },
      distinct: ['userId'],
    }),
    prisma.kursMavzuUrinish.findMany({
      where: {
        holat: 'yakunlandi',
        test: testFilter,
        OR: [{ urinishRaqami: 1 }, { yakunlandiXP: { gt: 0 } }],
        user: { role: { notIn: ['admin', 'superadmin'] }, isBanned: false },
      },
      select: {
        userId: true,
        urinishRaqami: true,
        yakunlandiXP: true,
        ball: true,
        user: { select: USER_QISQA_SELECT },
      },
    }),
    prisma.kursTopMukofot.findMany({
      where: {
        test: testFilter,
        user: { role: { notIn: ['admin', 'superadmin'] }, isBanned: false },
      },
      select: {
        userId: true,
        xp: true,
        orin: true,
      },
    }),
    prisma.kursDuel.findMany({
      where: {
        holat: 'yakunlandi',
        golibUserId: { not: null },
        berilganXp: { gt: 0 },
        ...(tanlanganIds ? { kursId: { in: tanlanganIds } } : { kurs: { faol: true } }),
      },
      select: {
        golibUserId: true,
        berilganXp: true,
      },
    }),
  ])

  const jadval = new Map()
  const olish = (userId, userObj) => {
    if (!jadval.has(userId)) {
      jadval.set(userId, {
        userId,
        user: userObj,
        kursXp: 0,
        asosiyXp: 0,
        top5Xp: 0,
        duelXp: 0,
        yechilganTestlar: 0,
        top5Soni: 0,
        oltinSoni: 0,
      })
    }
    return jadval.get(userId)
  }

  for (const a of azoliklar) {
    olish(a.userId, a.user)
  }
  for (const u of urinishlar) {
    const q = jadval.get(u.userId)
    if (!q) continue
    const xp = u.yakunlandiXP || 0
    q.asosiyXp += xp
    q.kursXp += xp
    if (u.urinishRaqami === 1) q.yechilganTestlar += 1
  }
  for (const m of mukofotlar) {
    const q = jadval.get(m.userId)
    if (!q) continue
    q.top5Xp += m.xp
    q.kursXp += m.xp
    q.top5Soni += 1
    if (m.orin === 1) q.oltinSoni += 1
  }
  for (const d of duelYutuqlar) {
    const q = jadval.get(d.golibUserId)
    if (!q) continue
    q.duelXp += d.berilganXp || 0
    q.kursXp += d.berilganXp || 0
  }

  return [...jadval.values()]
    .sort((a, b) => {
      if (b.kursXp !== a.kursXp) return b.kursXp - a.kursXp
      if (b.oltinSoni !== a.oltinSoni) return b.oltinSoni - a.oltinSoni
      if (b.yechilganTestlar !== a.yechilganTestlar) return b.yechilganTestlar - a.yechilganTestlar
      return (b.user?.totalPoints || 0) - (a.user?.totalPoints || 0)
    })
    .slice(0, limit)
    .map((q, idx) => ({ ...q, orin: idx + 1 }))
}

/**
 * Bitta kurs uchun bazadan dars/masala/test zanjirini yuklab, har bir bosqichning
 * ochiqligini (`ochiq`, `bosqich1.tugadi`, `qulfSababi`) hisoblab beradi.
 */
export async function kursZanjiriniYukle({
  kurs,
  userId,
  sinovDarsChegarasi = null,
  adminmi = false,
}) {
  if (!kurs?.id) return []
  const [
    kursVideolari,
    kursQollanmalar,
    kursTestlar,
    kursMasalalar,
    vidKorishlar,
    qolOqishlar,
    testUrinishlar,
    masalaTopshiriqlar,
  ] = await Promise.all([
    prisma.kursVideo.findMany({
      where: { kursId: kurs.id, holat: 'faol' },
      orderBy: [{ darsRaqam: 'asc' }, { turRaqami: 'asc' }, { tartib: 'asc' }],
      select: {
        id: true,
        kursId: true,
        darsRaqam: true,
        turRaqami: true,
        bolim: true,
        nomi: true,
        holat: true,
        manbaTuri: true,
        r2Kalit: true,
        driveFileId: true,
        davomiylikSoniya: true,
        majburiyKorish: true,
      },
    }),
    prisma.kursQollanma.findMany({
      where: { kursId: kurs.id, holat: 'faol' },
      orderBy: [{ darsRaqam: 'asc' }, { tartib: 'asc' }],
    }),
    prisma.kursMavzuTest.findMany({
      where: { kursId: kurs.id, holat: 'faol' },
      select: {
        id: true,
        kursId: true,
        nomi: true,
        slug: true,
        mavzuNomi: true,
        tartib: true,
        savollarSoni: true,
        savolBankDanSoni: true,
      },
    }),
    prisma.kursMasalaToplam.findMany({
      where: { kursId: kurs.id, holat: 'faol' },
      orderBy: [{ darsRaqam: 'asc' }, { tartib: 'asc' }, { createdAt: 'asc' }],
      select: {
        id: true,
        kursId: true,
        darsRaqam: true,
        alohidaDars: true,
        nomi: true,
        masalaSoni: true,
        yashilMin: true,
        majburiy: true,
        tartib: true,
      },
    }),
    prisma.kursVideoKorish.findMany({ where: { userId }, select: { videoId: true, tugallandi: true } }),
    prisma.kursQollanmaOqish.findMany({
      where: { userId },
      select: { qollanmaId: true, tugallandi: true, oxirgiBet: true, korilganBetlar: true, yigilganSoniya: true },
    }),
    prisma.kursMavzuUrinish.findMany({
      where: { userId, test: { kursId: kurs.id } },
      select: { testId: true, holat: true, foiz: true, yakunlanganVaqt: true, boshlanganVaqt: true },
    }),
    prisma.kursMasalaTopshiriq.findMany({
      where: { userId, toplam: { kursId: kurs.id } },
      select: { toplamId: true, yashilSoni: true, otdi: true, providerMeta: true },
    }),
  ])

  const vidMap = Object.fromEntries(vidKorishlar.map((v) => [v.videoId, v]))
  const qolMap = Object.fromEntries(qolOqishlar.map((q) => [q.qollanmaId, q]))
  const masalaMap = Object.fromEntries(masalaTopshiriqlar.map((m) => [m.toplamId, m]))
  const urMap = {}
  for (const u of testUrinishlar) {
    if (!urMap[u.testId]) urMap[u.testId] = []
    urMap[u.testId].push(u)
  }

  return darsZanjiriniHisobla({
    kurs,
    videolar: kursVideolari,
    qollanmalar: kursQollanmalar,
    testlar: kursTestlar,
    masalaToplamlar: kursMasalalar,
    videoKorishMap: vidMap,
    qollanmaOqishMap: qolMap,
    testUrinishMap: urMap,
    masalaTopshiriqMap: masalaMap,
    sinovDarsChegarasi,
    adminmi,
  })
}
