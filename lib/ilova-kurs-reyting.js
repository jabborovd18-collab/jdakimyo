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
import { kursDaraxtiniTuz } from './ilova-daraxt'
import { darsZanjiriniHisobla } from './ilova-zanjir'

const ADMIN_ROLLAR = ['admin', 'superadmin', 'moderator']

const USER_QISQA_SELECT = {
  id: true,
  userId: true,
  username: true,
  fullName: true,
  avatar: true,
  role: true,
  experience: true,
  totalPoints: true,
  level: true,
  privacySettings: true,
}

/**
 * Foydalanuvchining faol kurs a'zoliklarini, muddati o'tmagan obunalarini va 7 turkumli daraxtini tekshiradi.
 */
export async function kursAzolikHolati(userId, role = 'bakalavr') {
  const adminmi = isAdminRole(role)
  const hozir = new Date()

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
      OR: [{ tugashAt: null }, { tugashAt: { gt: hozir } }],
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

  const kesimChegarasi = new Date(nowMs - YIGIRMA_TORT_SOAT_MS)

  const kutilayotganlar = await prisma.kursMavzuUrinish.findMany({
    where: {
      ...(testId ? { testId } : {}),
      holat: 'yakunlandi',
      urinishRaqami: 1,
      mukofotTekshirildi: false,
      yakunlanganVaqt: { lte: kesimChegarasi },
      // Nega testTuri='kurs': 24 soatlik pullik TOP-5 XP bonusi faqat kurs testlariga tegishli,
      // bepul sinf va abituriyent testlariga tasdiqsiz XP yozilmasligi shart.
      test: { testTuri: 'kurs' },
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
        user: { role: { notIn: ADMIN_ROLLAR }, isBanned: false },
      },
      select: {
        id: true,
        testId: true,
        userId: true,
        urinishRaqami: true,
        holat: true,
        ball: true,
        jamiSavollar: true,
        foiz: true,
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
        user: { role: { in: ADMIN_ROLLAR } },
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
    if (kesimlar.length > 0) {
      for (const item of kesimlar) {
        const awarded = await prisma.$transaction(async (tx) => {
          const claimed = await tx.kursMavzuUrinish.updateMany({
            where: { id: item.urinishId, mukofotTekshirildi: false },
            data: { mukofotTekshirildi: true },
          })
          if (claimed.count !== 1) return 0
          if (item.xp <= 0) return 0

          const mavjudUser = await tx.kursTopMukofot.findUnique({
            where: { testId_userId: { testId: item.testId, userId: item.userId } },
            select: { id: true },
          })
          if (mavjudUser) return 0

          try {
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
          } catch (err) {
            if (err?.code === 'P2002') return 0
            throw err
          }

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

    // <60%, 0-ball, ban qilingan yoki 6+-o'rin muddati o'tgan urinishlarni yopamiz (qayta skanerlanmasin!)
    await prisma.kursMavzuUrinish.updateMany({
      where: {
        testId: tId,
        holat: 'yakunlandi',
        urinishRaqami: 1,
        mukofotTekshirildi: false,
        yakunlanganVaqt: { lte: kesimChegarasi },
      },
      data: { mukofotTekshirildi: true },
    })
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
 * `mukofotsiz: true` (1-bosqich bepul testlar) uchun 1 000+ foydalanuvchida minglab qatorni
 * Node xotirasiga tortmaslik maqsadida SQL CTE (ko'pi bilan 6 qator: TOP-5 + joriyUserId) ishlatiladi.
 */
export async function kursTestReytinginiOl({ testId, joriyUserId = null, tekshir = false, mukofotsiz = false } = {}) {
  if (tekshir) await top5MukofotlarniHisobla({ testId })

  if (mukofotsiz && testId && typeof prisma.$queryRaw === 'function') {
    const uid = joriyUserId ? String(joriyUserId) : ''
    const sqlQatorlar = await prisma.$queryRaw`
      WITH saralangan AS (
        SELECT
          ur."id" AS "urinishId",
          ur."userId",
          ur."ball",
          ur."jamiSavollar",
          COALESCE(
            ur."foiz",
            CASE WHEN ur."jamiSavollar" > 0 THEN ROUND((ur."ball"::numeric / ur."jamiSavollar") * 100, 1)::double precision ELSE 0 END
          ) AS "effFoiz",
          COALESCE(ur."sarflanganSoniya", 2147483647) AS "effSoniya",
          ur."sarflanganSoniya",
          ur."yakunlanganVaqt",
          u."userId" AS "publicUserId",
          u."username",
          u."fullName",
          u."avatar",
          u."role",
          u."experience",
          u."totalPoints",
          u."level",
          u."privacySettings"
        FROM "KursMavzuUrinish" ur
        JOIN "User" u ON u."id" = ur."userId"
        WHERE ur."testId" = ${testId}
          AND ur."holat" = 'yakunlandi'
          AND ur."urinishRaqami" = 1
          AND ur."yakunlanganVaqt" IS NOT NULL
          AND ur."ball" >= 1
          AND u."isBanned" = false
          AND u."role" NOT IN ('admin', 'superadmin', 'moderator')
          AND COALESCE(
            ur."foiz",
            CASE WHEN ur."jamiSavollar" > 0 THEN (ur."ball"::double precision / ur."jamiSavollar") * 100 ELSE 0 END
          ) >= 60
      ),
      orinli AS (
        SELECT
          s.*,
          ROW_NUMBER() OVER (
            ORDER BY s."effFoiz" DESC, s."ball" DESC, s."effSoniya" ASC, s."yakunlanganVaqt" ASC, s."urinishId" ASC
          )::int AS "orin",
          COUNT(*) OVER ()::int AS "jamiIshtirokchilar"
        FROM saralangan s
      ),
      tanlangan AS (
        SELECT * FROM orinli WHERE "orin" <= 5 OR (${uid} <> '' AND "userId" = ${uid})
      )
      SELECT
        true AS "_ok",
        COALESCE((SELECT MAX("jamiIshtirokchilar") FROM tanlangan), 0)::int AS "jami",
        t."orin",
        t."urinishId",
        t."userId",
        t."ball",
        t."jamiSavollar",
        t."effFoiz" AS "foiz",
        t."sarflanganSoniya",
        t."yakunlanganVaqt",
        t."publicUserId",
        t."username",
        t."fullName",
        t."avatar",
        t."role",
        t."experience",
        t."totalPoints",
        t."level",
        t."privacySettings"
      FROM (SELECT 1 AS "k") _seed
      LEFT JOIN tanlangan t ON true
      ORDER BY t."orin" ASC NULLS LAST
    `.catch(() => null)

    if (Array.isArray(sqlQatorlar) && sqlQatorlar.length > 0 && sqlQatorlar[0]?._ok === true) {
      const haqiqiy = sqlQatorlar.filter((r) => Boolean(r.urinishId))
      const jamiIshtirokchilar = Number(sqlQatorlar[0]?.jami) || haqiqiy.length
      const formatla = (r) => ({
        orin: Number(r.orin),
        joriyJadvalOrni: Number(r.orin),
        tarixiyOrin: null,
        urinishId: r.urinishId,
        userId: r.userId,
        user: {
          id: r.userId,
          userId: r.publicUserId || null,
          username: r.username,
          fullName: r.fullName,
          avatar: r.avatar,
          role: r.role,
          experience: Number(r.experience) || 0,
          totalPoints: Number(r.totalPoints) || 0,
          level: Number(r.level) || 1,
          privacySettings: r.privacySettings ?? null,
        },
        ball: Number(r.ball) || 0,
        jamiSavollar: Number(r.jamiSavollar) || 0,
        foiz: Number(r.foiz) || 0,
        sarflanganSoniya: r.sarflanganSoniya != null ? Number(r.sarflanganSoniya) : null,
        yakunlanganVaqt: r.yakunlanganVaqt,
        mukofotHolati: 'berilmadi',
        mukofotTekshirildi: true,
        olinganMukofot: null,
      })
      const top5 = haqiqiy.filter((r) => Number(r.orin) <= 5).map(formatla)
      const meningQator = uid ? haqiqiy.find((r) => r.userId === uid) : null
      return {
        top5,
        joriyOrin: meningQator ? formatla(meningQator) : null,
        jamiIshtirokchilar,
        mukofotOlganlar: [],
      }
    }
  }

  const [urinishlar, mukofotlar] = await Promise.all([
    prisma.kursMavzuUrinish.findMany({
      where: {
        testId,
        holat: 'yakunlandi',
        urinishRaqami: 1,
        yakunlanganVaqt: { not: null },
        user: { role: { notIn: ADMIN_ROLLAR }, isBanned: false },
      },
      // Nega aniq select: savolTartibi/variantTartibi/javoblar JSON maydonlarini
      // 1000+ urinish uchun bazadan tortish xotira va tarmoqni bekorga to'ldiradi.
      select: {
        id: true,
        testId: true,
        userId: true,
        urinishRaqami: true,
        holat: true,
        ball: true,
        jamiSavollar: true,
        foiz: true,
        sarflanganSoniya: true,
        yakunlanganVaqt: true,
        mukofotTekshirildi: true,
        user: { select: USER_QISQA_SELECT },
      },
    }),
    mukofotsiz
      ? Promise.resolve([])
      : prisma.kursTopMukofot.findMany({
          where: { testId },
          include: { user: { select: USER_QISQA_SELECT } },
          orderBy: { olinganVaqt: 'desc' },
        }),
  ])

  return jonliTop5Tuz({ urinishlar, mukofotlar, joriyUserId })
}

/**
 * Kurs bo'yicha (yoki barcha faol kurslar bo'yicha) umumiy Kurs XP reytingini SQL agregatsiya bilan tuzadi.
 */
export async function kursUmumiyReytinginiOl({ kursId = null, kursIds = null, limit = 50, tekshir = false } = {}) {
  if (tekshir) await top5MukofotlarniHisobla({ majburiy: false })

  const hozir = new Date()
  const tanlanganIds = kursId ? [kursId] : Array.isArray(kursIds) && kursIds.length > 0 ? kursIds : null
  const testFilter = tanlanganIds
    ? { kursId: { in: tanlanganIds }, holat: { not: 'qoralama' } }
    : { kurs: { faol: true }, holat: { not: 'qoralama' } }
  const azolikFilter = tanlanganIds
    ? { kursId: { in: tanlanganIds }, holat: 'faol', OR: [{ tugashAt: null }, { tugashAt: { gt: hozir } }] }
    : { holat: 'faol', kurs: { faol: true }, OR: [{ tugashAt: null }, { tugashAt: { gt: hozir } }] }

  if (typeof prisma.$queryRaw === 'function' && tanlanganIds) {
    const sqlQatorlar = await prisma.$queryRaw`
      WITH RECURSIVE kurs_ajdodlar AS (
        SELECT k."id", k."otaId"
        FROM "Kurs" k
        WHERE k."id" = ANY(${tanlanganIds}::text[])
        UNION
        SELECT ota."id", ota."otaId"
        FROM "Kurs" ota
        INNER JOIN kurs_ajdodlar ka ON ka."otaId" = ota."id"
      ),
      faol_talaba AS (
        SELECT DISTINCT a."userId"
        FROM "KursAzolik" a
        JOIN "Kurs" k ON k."id" = a."kursId"
        JOIN "User" u ON u."id" = a."userId"
        WHERE a."holat" = 'faol'
          AND k."faol" = true
          AND (a."tugashAt" IS NULL OR a."tugashAt" > ${hozir})
          AND a."kursId" IN (SELECT "id" FROM kurs_ajdodlar)
          AND u."role" NOT IN ('admin', 'superadmin', 'moderator')
          AND u."isBanned" = false
      ),
      urinish_agg AS (
        SELECT
          ur."userId",
          COALESCE(SUM(ur."yakunlandiXP"), 0)::int AS "asosiyXp",
          COUNT(*) FILTER (WHERE ur."urinishRaqami" = 1)::int AS "yechilganTestlar"
        FROM "KursMavzuUrinish" ur
        JOIN "KursMavzuTest" t ON t."id" = ur."testId"
        WHERE ur."holat" = 'yakunlandi'
          AND t."holat" <> 'qoralama'
          AND t."kursId" = ANY(${tanlanganIds}::text[])
          AND (ur."urinishRaqami" = 1 OR ur."yakunlandiXP" > 0)
        GROUP BY ur."userId"
      ),
      mukofot_agg AS (
        SELECT
          m."userId",
          COALESCE(SUM(m."xp"), 0)::int AS "top5Xp",
          COUNT(*)::int AS "top5Soni",
          COUNT(*) FILTER (WHERE m."orin" = 1)::int AS "oltinSoni"
        FROM "KursTopMukofot" m
        JOIN "KursMavzuTest" t ON t."id" = m."testId"
        WHERE t."holat" <> 'qoralama'
          AND t."kursId" = ANY(${tanlanganIds}::text[])
        GROUP BY m."userId"
      ),
      duel_agg AS (
        SELECT
          d."golibUserId" AS "userId",
          COALESCE(SUM(d."berilganXp"), 0)::int AS "duelXp"
        FROM "KursDuel" d
        WHERE d."holat" = 'yakunlandi'
          AND d."golibUserId" IS NOT NULL
          AND d."berilganXp" > 0
          AND d."kursId" = ANY(${tanlanganIds}::text[])
        GROUP BY d."golibUserId"
      )
      SELECT
        u."id" AS "userId",
        u."userId" AS "publicUserId",
        u."username",
        u."fullName",
        u."avatar",
        u."role",
        u."experience",
        u."totalPoints",
        u."level",
        u."privacySettings",
        COALESCE(ua."asosiyXp", 0)::int AS "asosiyXp",
        COALESCE(ma."top5Xp", 0)::int AS "top5Xp",
        COALESCE(da."duelXp", 0)::int AS "duelXp",
        (COALESCE(ua."asosiyXp", 0) + COALESCE(ma."top5Xp", 0) + COALESCE(da."duelXp", 0))::int AS "kursXp",
        COALESCE(ua."yechilganTestlar", 0)::int AS "yechilganTestlar",
        COALESCE(ma."top5Soni", 0)::int AS "top5Soni",
        COALESCE(ma."oltinSoni", 0)::int AS "oltinSoni"
      FROM faol_talaba ft
      JOIN "User" u ON u."id" = ft."userId"
      LEFT JOIN urinish_agg ua ON ua."userId" = ft."userId"
      LEFT JOIN mukofot_agg ma ON ma."userId" = ft."userId"
      LEFT JOIN duel_agg da ON da."userId" = ft."userId"
      ORDER BY "kursXp" DESC, "oltinSoni" DESC, "yechilganTestlar" DESC, u."totalPoints" DESC, u."id" ASC
      LIMIT ${Math.max(1, Math.min(500, Number(limit) || 50))}
    `.catch(() => null)

    const haqiqiyPrisma = typeof prisma.$connect === 'function'
    if (Array.isArray(sqlQatorlar)) {
      if (sqlQatorlar.length === 0 && haqiqiyPrisma) return []
      if (sqlQatorlar[0]?.userId) {
        return sqlQatorlar.map((r, idx) => ({
        userId: r.userId,
        user: {
          id: r.userId,
          userId: r.publicUserId || null,
          username: r.username,
          fullName: r.fullName,
          avatar: r.avatar,
          role: r.role,
          experience: Number(r.experience) || 0,
          totalPoints: Number(r.totalPoints) || 0,
          level: Number(r.level) || 1,
          privacySettings: r.privacySettings ?? null,
        },
        kursXp: Number(r.kursXp) || 0,
        asosiyXp: Number(r.asosiyXp) || 0,
        top5Xp: Number(r.top5Xp) || 0,
        duelXp: Number(r.duelXp) || 0,
        yechilganTestlar: Number(r.yechilganTestlar) || 0,
        top5Soni: Number(r.top5Soni) || 0,
        oltinSoni: Number(r.oltinSoni) || 0,
        orin: idx + 1,
      }))
      }
    }
  }

  const [azoliklar, urinishlar, mukofotlar, duelYutuqlar] = await Promise.all([
    prisma.kursAzolik.findMany({
      where: {
        ...azolikFilter,
        user: { role: { notIn: ADMIN_ROLLAR }, isBanned: false },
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
        user: { role: { notIn: ADMIN_ROLLAR }, isBanned: false },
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
        user: { role: { notIn: ADMIN_ROLLAR }, isBanned: false },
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
      const tpFarq = (b.user?.totalPoints || 0) - (a.user?.totalPoints || 0)
      if (tpFarq !== 0) return tpFarq
      return String(a.userId || '').localeCompare(String(b.userId || ''))
    })
    .slice(0, limit)
    .map((q, idx) => ({ ...q, orin: idx + 1 }))
}

/**
 * Joriy foydalanuvchining umumiy kurs reytingidagi real o'rnini qaytaradi (holat API uchun).
 */
export async function kursUserReytingOrniOl({ userId, kursIds = [] } = {}) {
  if (!userId || !Array.isArray(kursIds) || kursIds.length === 0) return null
  if (typeof prisma.$queryRaw === 'function') {
    const hozir = new Date()
    const sqlOrin = await prisma.$queryRaw`
      WITH RECURSIVE kurs_ajdodlar AS (
        SELECT k."id", k."otaId"
        FROM "Kurs" k
        WHERE k."id" = ANY(${kursIds}::text[])
        UNION
        SELECT ota."id", ota."otaId"
        FROM "Kurs" ota
        INNER JOIN kurs_ajdodlar ka ON ka."otaId" = ota."id"
      ),
      faol_talaba AS (
        SELECT DISTINCT a."userId"
        FROM "KursAzolik" a
        JOIN "Kurs" k ON k."id" = a."kursId"
        JOIN "User" u ON u."id" = a."userId"
        WHERE a."holat" = 'faol'
          AND k."faol" = true
          AND (a."tugashAt" IS NULL OR a."tugashAt" > ${hozir})
          AND a."kursId" IN (SELECT "id" FROM kurs_ajdodlar)
          AND u."role" NOT IN ('admin', 'superadmin', 'moderator')
          AND u."isBanned" = false
      ),
      urinish_agg AS (
        SELECT
          ur."userId",
          COALESCE(SUM(ur."yakunlandiXP"), 0)::int AS "asosiyXp",
          COUNT(*) FILTER (WHERE ur."urinishRaqami" = 1)::int AS "yechilganTestlar"
        FROM "KursMavzuUrinish" ur
        JOIN "KursMavzuTest" t ON t."id" = ur."testId"
        WHERE ur."holat" = 'yakunlandi'
          AND t."holat" <> 'qoralama'
          AND t."kursId" = ANY(${kursIds}::text[])
          AND (ur."urinishRaqami" = 1 OR ur."yakunlandiXP" > 0)
        GROUP BY ur."userId"
      ),
      mukofot_agg AS (
        SELECT
          m."userId",
          COALESCE(SUM(m."xp"), 0)::int AS "top5Xp",
          COUNT(*) FILTER (WHERE m."orin" = 1)::int AS "oltinSoni"
        FROM "KursTopMukofot" m
        JOIN "KursMavzuTest" t ON t."id" = m."testId"
        WHERE t."holat" <> 'qoralama'
          AND t."kursId" = ANY(${kursIds}::text[])
        GROUP BY m."userId"
      ),
      duel_agg AS (
        SELECT
          d."golibUserId" AS "userId",
          COALESCE(SUM(d."berilganXp"), 0)::int AS "duelXp"
        FROM "KursDuel" d
        WHERE d."holat" = 'yakunlandi'
          AND d."golibUserId" IS NOT NULL
          AND d."berilganXp" > 0
          AND d."kursId" = ANY(${kursIds}::text[])
        GROUP BY d."golibUserId"
      ),
      reyting AS (
        SELECT
          ft."userId",
          ROW_NUMBER() OVER (
            ORDER BY
              (COALESCE(ua."asosiyXp", 0) + COALESCE(ma."top5Xp", 0) + COALESCE(da."duelXp", 0)) DESC,
              COALESCE(ma."oltinSoni", 0) DESC,
              COALESCE(ua."yechilganTestlar", 0) DESC,
              u."totalPoints" DESC,
              u."id" ASC
          )::int AS "orin"
        FROM faol_talaba ft
        JOIN "User" u ON u."id" = ft."userId"
        LEFT JOIN urinish_agg ua ON ua."userId" = ft."userId"
        LEFT JOIN mukofot_agg ma ON ma."userId" = ft."userId"
        LEFT JOIN duel_agg da ON da."userId" = ft."userId"
      )
      SELECT "orin" FROM reyting WHERE "userId" = ${userId} LIMIT 1
    `.catch(() => null)
    const haqiqiyPrisma = typeof prisma.$connect === 'function'
    if (Array.isArray(sqlOrin)) {
      if (sqlOrin.length === 0 && haqiqiyPrisma) return null
      if (sqlOrin[0]?.orin != null) return Number(sqlOrin[0].orin)
    }
  }
  const jadval = await kursUmumiyReytinginiOl({ kursIds, limit: 10000, tekshir: false })
  const topilgan = jadval.find((q) => q.userId === userId)
  return topilgan ? topilgan.orin : null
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
        darsRaqam: true,
        nomi: true,
        slug: true,
        mavzuNomi: true,
        vaqtDaqiqa: true,
        tartib: true,
        savollarSoni: true,
        savolBankDanSoni: true,
        boshlanishVaqti: true,
        tugashVaqti: true,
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
    prisma.kursVideoKorish.findMany({
      where: { userId },
      select: { videoId: true, tugallandi: true, maxSoniya: true, jamiSoniya: true },
    }),
    prisma.kursQollanmaOqish.findMany({
      where: { userId },
      select: { qollanmaId: true, tugallandi: true, oxirgiBet: true, korilganBetlar: true, yigilganSoniya: true },
    }),
    prisma.kursMavzuUrinish.findMany({
      where: { userId, test: { kursId: kurs.id } },
      select: { testId: true, urinishRaqami: true, holat: true, foiz: true, yakunlanganVaqt: true, boshlanganVaqt: true },
    }),
    prisma.kursMasalaTopshiriq.findMany({
      where: { userId, toplam: { kursId: kurs.id } },
      select: { toplamId: true, yashilSoni: true, otdi: true, avvalOtdi: true, holat: true, providerMeta: true },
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
