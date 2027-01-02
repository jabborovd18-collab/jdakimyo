// games/reyting.js
// Yagona Kimyo Arena reyting dvigateli:
// - Umumiy LP reytingi (Barcha vaqt / Haftalik / Oylik — indeksli IlovaArenaProfil orqali <5ms!)
// - Legacy 5 o'yin reytingi (2048 maxsus jadvali + LP jurnal)
// - Kelajakdagi BARCHA modulli o'yinlar reytingi (IlovaArenaOyinHolat)
// - Do‘stlar doirasi (doira: 'barcha' | 'dostlar') va 3-darajali maxfiylik
// Har doim foydalanuvchining aniq o'rnini (`meningOrnim`) va keyingi o'ringacha farqni qaytaradi.
import { prisma } from '@/lib/prisma'
import { reytingQatoriniTozala } from '@/lib/maxfiylik'
import {
  ARENA_ADMIN_ROLLAR,
  ligaHisobla,
  mavsumKodOl,
  toshkentHaftaChegarasi,
} from '@/lib/ilova-arena-lp'
import { dostIdlariOl } from './dostlar'
import { faolOyinlar, oyinTop } from './registry'

export { toshkentHaftaChegarasi }

const USER_SELECT = {
  id: true,
  userId: true,
  username: true,
  fullName: true,
  avatar: true,
  role: true,
  privacySettings: true,
}

function turTozala(tur) {
  if (tur === 'haftalik') return 'haftalik'
  if (tur === 'mavsum') return 'mavsum'
  return 'jami'
}

function doiraTozala(doira) {
  return doira === 'dostlar' ? 'dostlar' : 'barcha'
}

function foydalanuvchiTozala(user, joriyUserId, adminmi, dostSet = null) {
  const menmi = Boolean(adminmi || (user?.id && joriyUserId && user.id === joriyUserId))
  const dost = Boolean(dostSet && user?.id && dostSet.has(user.id))
  const toza = reytingQatoriniTozala(
    user || { id: '', userId: '', username: 'oquvchi', fullName: 'O‘quvchi', avatar: null, privacySettings: null },
    { menmi, dost },
  )
  if (toza.maxfiy) {
    return {
      id: '',
      userId: null,
      username: '',
      fullName: toza.ism,
      avatar: null,
      maxfiy: true,
      profilOchiq: false,
    }
  }
  return {
    id: toza.profilOchiq ? (user?.id || '') : '',
    userId: toza.profilId,
    username: toza.profilOchiq ? (user?.username || '') : '',
    fullName: toza.ism,
    avatar: toza.avatar || null,
    maxfiy: false,
    profilOchiq: Boolean(toza.profilOchiq),
  }
}

function limitTozala(limit) {
  const n = Math.floor(Number(limit) || 20)
  return Math.max(1, Math.min(50, n))
}

function keyingiOrinFarqHisobla(royxat, orin, meningBall) {
  if (orin === 1) return null
  if (orin && orin > 1) {
    const ustidagi = royxat.find((r) => r.orin === orin - 1)
    if (ustidagi) return Math.max(1, ustidagi.ball - meningBall + 1)
    return null
  }
  const oxirgi = royxat.length ? royxat[royxat.length - 1] : null
  if (!oxirgi) return 1
  return Math.max(1, oxirgi.ball - meningBall + 1)
}

/**
 * Butun Kimyo Arena bo‘yicha umumiy LP reytingi (Barcha vaqt / Haftalik / Oylik).
 * Haftalik ham endi IlovaArenaProfil (haftaKod, haftaLp) indeksi orqali ishlaydi!
 */
export async function umumiyArenaReytingOl({
  userId,
  adminmi = false,
  tur = 'jami',
  doira = 'barcha',
  limit = 20,
  hozir = new Date(),
}) {
  const max = limitTozala(limit)
  const mavsumKod = mavsumKodOl(hozir)
  const { haftaKod } = toshkentHaftaChegarasi(hozir)
  const faolTur = turTozala(tur)
  const faolDoira = doiraTozala(doira)
  const dostSet = userId ? await dostIdlariOl(userId) : new Set()
  const scopeFilter =
    faolDoira === 'dostlar'
      ? { userId: { in: userId ? [...dostSet, userId] : [] } }
      : {}

  const ballField = faolTur === 'haftalik' ? 'haftaLp' : faolTur === 'mavsum' ? 'mavsumLp' : 'jamiLp'
  const wherePublic = {
    ...scopeFilter,
    ...(faolTur === 'haftalik'
      ? { haftaKod, haftaLp: { gt: 0 } }
      : faolTur === 'mavsum'
        ? { mavsumKod, mavsumLp: { gt: 0 } }
        : { jamiLp: { gt: 0 } }),
    user: { isBanned: false, role: { notIn: ARENA_ADMIN_ROLLAR } },
  }

  const orderBy = [{ [ballField]: 'desc' }, { updatedAt: 'asc' }, { userId: 'asc' }]

  const [topQatorlar, meningRow] = await Promise.all([
    prisma.ilovaArenaProfil.findMany({
      where: wherePublic,
      orderBy,
      take: max,
      select: {
        userId: true,
        jamiLp: true,
        mavsumLp: true,
        mavsumKod: true,
        haftaLp: true,
        haftaKod: true,
        ligaKod: true,
        updatedAt: true,
        user: { select: USER_SELECT },
      },
    }),
    userId
      ? prisma.ilovaArenaProfil.findUnique({
          where: { userId },
          select: {
            userId: true,
            jamiLp: true,
            mavsumLp: true,
            mavsumKod: true,
            haftaLp: true,
            haftaKod: true,
            ligaKod: true,
            updatedAt: true,
            user: { select: USER_SELECT },
          },
        })
      : null,
  ])

  const royxat = topQatorlar.map((row, idx) => {
    const ball = row[ballField]
    const liga = ligaHisobla(row.jamiLp)
    return {
      orin: idx + 1,
      ball,
      jamiLp: row.jamiLp,
      mavsumLp: row.mavsumKod === mavsumKod ? row.mavsumLp : 0,
      haftaLp: row.haftaKod === haftaKod ? row.haftaLp : 0,
      ligaKod: liga.kod,
      ligaNomi: liga.nomi,
      menmi: row.userId === userId,
      user: foydalanuvchiTozala(row.user, userId, adminmi, dostSet),
    }
  })

  let meningOrnim = null
  if (userId) {
    const meningBall = meningRow
      ? faolTur === 'haftalik'
        ? meningRow.haftaKod === haftaKod
          ? meningRow.haftaLp
          : 0
        : faolTur === 'mavsum'
          ? meningRow.mavsumKod === mavsumKod
            ? meningRow.mavsumLp
            : 0
          : meningRow.jamiLp
      : 0
    const meningLiga = ligaHisobla(meningRow?.jamiLp || 0)

    let orin = null
    if (meningBall > 0 && meningRow && !ARENA_ADMIN_ROLLAR.includes(meningRow.user?.role)) {
      const oldindagilar = await prisma.ilovaArenaProfil.count({
        where: {
          ...wherePublic,
          OR: [
            { [ballField]: { gt: meningBall } },
            { [ballField]: meningBall, updatedAt: { lt: meningRow.updatedAt } },
            { [ballField]: meningBall, updatedAt: meningRow.updatedAt, userId: { lt: userId } },
          ],
        },
      })
      orin = oldindagilar + 1
    }

    const meningUser = meningRow?.user || (await prisma.user.findUnique({ where: { id: userId }, select: USER_SELECT }))
    meningOrnim = {
      orin,
      ball: meningBall,
      jamiLp: meningRow?.jamiLp || 0,
      mavsumLp: meningRow?.mavsumKod === mavsumKod ? meningRow.mavsumLp : 0,
      haftaLp: meningRow?.haftaKod === haftaKod ? meningRow.haftaLp : 0,
      ligaKod: meningLiga.kod,
      ligaNomi: meningLiga.nomi,
      keyingiOrinFarq: keyingiOrinFarqHisobla(royxat, orin, meningBall),
      adminEslatma: Boolean(meningUser && ARENA_ADMIN_ROLLAR.includes(meningUser.role)),
      user: foydalanuvchiTozala(meningUser, userId, adminmi, dostSet),
    }
  }

  return {
    oyin: 'umumiy',
    tur: faolTur,
    doira: faolDoira,
    dostSoni: dostSet.size,
    birlik: 'LP',
    mavsumKod,
    haftaKod,
    royxat,
    meningOrnim,
  }
}

async function lpJurnalBoyichaReyting({
  oyinSlug,
  userId,
  adminmi,
  faolTur,
  faolDoira,
  dostSet,
  scopeFilter,
  max,
  mavsumKod,
  haftaKod,
  boshi,
  tugashi,
}) {
  const whereBase = {
    ...scopeFilter,
    oyin: oyinSlug,
    ...(faolTur === 'haftalik'
      ? { yaratilganAt: { gte: boshi, lt: tugashi } }
      : faolTur === 'mavsum'
        ? { mavsumKod }
        : {}),
  }
  const guruhlar = await prisma.ilovaArenaLpJurnal.groupBy({
    by: ['userId'],
    where: {
      ...whereBase,
      user: { isBanned: false, role: { notIn: ARENA_ADMIN_ROLLAR } },
    },
    _sum: { miqdor: true },
    _count: { _all: true },
    orderBy: [{ _sum: { miqdor: 'desc' } }, { _count: { id: 'desc' } }],
    take: max,
  })

  const userIds = guruhlar.map((g) => g.userId)
  if (userId && !userIds.includes(userId)) userIds.push(userId)

  const [users, meningGuruh] = await Promise.all([
    userIds.length ? prisma.user.findMany({ where: { id: { in: userIds } }, select: USER_SELECT }) : [],
    userId
      ? prisma.ilovaArenaLpJurnal.aggregate({
          where: { ...whereBase, userId },
          _sum: { miqdor: true },
          _count: { _all: true },
        })
      : null,
  ])
  const userMap = new Map(users.map((u) => [u.id, u]))

  const royxat = guruhlar
    .map((g, idx) => {
      const u = userMap.get(g.userId)
      if (!u) return null
      return {
        orin: idx + 1,
        ball: g._sum.miqdor || 0,
        soni: g._count._all || 0,
        menmi: g.userId === userId,
        user: foydalanuvchiTozala(u, userId, adminmi, dostSet),
      }
    })
    .filter(Boolean)

  let meningOrnim = null
  if (userId) {
    const topilgan = royxat.find((r) => r.menmi)
    const u = userMap.get(userId)
    const meningBall = meningGuruh?._sum?.miqdor || 0
    let orin = topilgan ? topilgan.orin : null
    if (!orin && meningBall > 0 && u && !ARENA_ADMIN_ROLLAR.includes(u.role)) {
      const oldindagilar = await prisma.ilovaArenaLpJurnal.groupBy({
        by: ['userId'],
        where: {
          ...whereBase,
          user: { isBanned: false, role: { notIn: ARENA_ADMIN_ROLLAR } },
        },
        having: { miqdor: { _sum: { gt: meningBall } } },
        _sum: { miqdor: true },
      })
      orin = oldindagilar.length + 1
    }
    meningOrnim = {
      orin,
      ball: meningBall,
      soni: meningGuruh?._count?._all || 0,
      keyingiOrinFarq: keyingiOrinFarqHisobla(royxat, orin, meningBall),
      adminEslatma: Boolean(u && ARENA_ADMIN_ROLLAR.includes(u.role)),
      user: foydalanuvchiTozala(u, userId, adminmi, dostSet),
    }
  }

  return {
    oyin: oyinSlug,
    tur: faolTur,
    doira: faolDoira,
    dostSoni: dostSet.size,
    birlik: 'LP',
    mavsumKod,
    haftaKod,
    royxat,
    meningOrnim,
  }
}

/**
 * Istalgan o‘yin (legacy 5 ta yoki kelajakdagi modulli o‘yin) bo‘yicha yagona reyting.
 */
export async function oyinBoyichaReytingOl({
  oyinSlug,
  userId,
  adminmi = false,
  tur = 'jami',
  doira = 'barcha',
  limit = 20,
  hozir = new Date(),
}) {
  const oyin = oyinTop(oyinSlug)
  const mavsumKod = mavsumKodOl(hozir)
  const { haftaKod, boshi, tugashi } = toshkentHaftaChegarasi(hozir)
  const faolTur = turTozala(tur)
  const faolDoira = doiraTozala(doira)
  const dostSet = userId ? await dostIdlariOl(userId) : new Set()
  const scopeFilter =
    faolDoira === 'dostlar'
      ? { userId: { in: userId ? [...dostSet, userId] : [] } }
      : {}

  if (!oyin) {
    return {
      oyin: oyinSlug,
      tur: faolTur,
      doira: faolDoira,
      dostSoni: dostSet.size,
      birlik: 'ball',
      mavsumKod,
      haftaKod,
      royxat: [],
      meningOrnim: null,
    }
  }
  const max = limitTozala(limit)

  // 1) Elementlar 2048: Barcha 3 davrda (Umumiy / Haftalik / Oylik) haqiqiy ball va element bo‘yicha!
  if (oyin.reytingTuri === '2048') {
    const ballField = faolTur === 'haftalik' ? 'haftaBall' : faolTur === 'mavsum' ? 'mavsumBall' : 'engYuqoriBall'
    const elField = faolTur === 'haftalik' ? 'haftaElement' : faolTur === 'mavsum' ? 'mavsumElement' : 'engYuqoriElement'

    const wherePublic = {
      ...scopeFilter,
      ...(faolTur === 'haftalik'
        ? { haftaKod, haftaBall: { gt: 0 } }
        : faolTur === 'mavsum'
          ? { mavsumKod, mavsumBall: { gt: 0 } }
          : { engYuqoriBall: { gt: 0 } }),
      user: { isBanned: false, role: { notIn: ARENA_ADMIN_ROLLAR } },
    }
    const [topQatorlar, meningRow] = await Promise.all([
      prisma.ilovaArena2048.findMany({
        where: wherePublic,
        orderBy: [
          { [elField]: 'desc' },
          { [ballField]: 'desc' },
          { updatedAt: 'asc' },
          { userId: 'asc' },
        ],
        take: max,
        select: {
          userId: true,
          engYuqoriElement: true,
          engYuqoriBall: true,
          engYuqoriBosqich: true,
          haftaElement: true,
          haftaBall: true,
          haftaKod: true,
          mavsumElement: true,
          mavsumBall: true,
          mavsumKod: true,
          user: { select: USER_SELECT },
        },
      }),
      userId
        ? prisma.ilovaArena2048.findUnique({
            where: { userId },
            select: {
              userId: true,
              engYuqoriElement: true,
              engYuqoriBall: true,
              engYuqoriBosqich: true,
              haftaElement: true,
              haftaBall: true,
              haftaKod: true,
              mavsumElement: true,
              mavsumBall: true,
              mavsumKod: true,
              updatedAt: true,
              user: { select: USER_SELECT },
            },
          })
        : null,
    ])

    const royxat = topQatorlar.map((row, idx) => ({
      orin: idx + 1,
      ball: row[ballField],
      engYuqoriElement: row[elField],
      engYuqoriBosqich: row.engYuqoriBosqich,
      menmi: row.userId === userId,
      user: foydalanuvchiTozala(row.user, userId, adminmi, dostSet),
    }))

    let meningOrnim = null
    if (userId) {
      const meningBall = meningRow
        ? faolTur === 'haftalik'
          ? meningRow.haftaKod === haftaKod
            ? meningRow.haftaBall
            : 0
          : faolTur === 'mavsum'
            ? meningRow.mavsumKod === mavsumKod
              ? meningRow.mavsumBall
              : 0
            : meningRow.engYuqoriBall
        : 0
      const meningEl = meningRow
        ? faolTur === 'haftalik'
          ? meningRow.haftaKod === haftaKod
            ? meningRow.haftaElement
            : 1
          : faolTur === 'mavsum'
            ? meningRow.mavsumKod === mavsumKod
              ? meningRow.mavsumElement
              : 1
            : meningRow.engYuqoriElement
        : 0

      let orin = null
      if (meningRow && meningBall > 0 && !ARENA_ADMIN_ROLLAR.includes(meningRow.user?.role)) {
        const oldindagilar = await prisma.ilovaArena2048.count({
          where: {
            ...wherePublic,
            OR: [
              { [elField]: { gt: meningEl } },
              {
                [elField]: meningEl,
                [ballField]: { gt: meningBall },
              },
              {
                [elField]: meningEl,
                [ballField]: meningBall,
                updatedAt: { lt: meningRow.updatedAt },
              },
              {
                [elField]: meningEl,
                [ballField]: meningBall,
                updatedAt: meningRow.updatedAt,
                userId: { lt: userId },
              },
            ],
          },
        })
        orin = oldindagilar + 1
      }
      const meningUser = meningRow?.user || (await prisma.user.findUnique({ where: { id: userId }, select: USER_SELECT }))
      meningOrnim = {
        orin,
        ball: meningBall,
        engYuqoriElement: meningEl,
        engYuqoriBosqich: meningRow?.engYuqoriBosqich || 0,
        keyingiOrinFarq: keyingiOrinFarqHisobla(royxat, orin, meningBall),
        adminEslatma: Boolean(meningUser && ARENA_ADMIN_ROLLAR.includes(meningUser.role)),
        user: foydalanuvchiTozala(meningUser, userId, adminmi, dostSet),
      }
    }

    return {
      oyin: oyin.slug,
      tur: faolTur,
      doira: faolDoira,
      dostSoni: dostSet.size,
      birlik: 'ball',
      mavsumKod,
      haftaKod,
      royxat,
      meningOrnim,
    }
  }

  // 2) Legacy 4 o'yin (pazl, redox, krossvord, sirli-element) — IlovaArenaLpJurnal
  if (oyin.reytingTuri === 'lp-oyin') {
    return lpJurnalBoyichaReyting({
      oyinSlug: oyin.slug,
      userId,
      adminmi,
      faolTur,
      faolDoira,
      dostSet,
      scopeFilter,
      max,
      mavsumKod,
      haftaKod,
      boshi,
      tugashi,
    })
  }

  // 3) Modulli o'yinlar (Formula Sprint, Kimyo Haqiqat va kelajakdagilar) — IlovaArenaOyinHolat
  const wherePublic =
    faolTur === 'haftalik'
      ? {
          ...scopeFilter,
          oyinSlug: oyin.slug,
          haftaKod,
          haftaBall: { gt: 0 },
          user: { isBanned: false, role: { notIn: ARENA_ADMIN_ROLLAR } },
        }
      : faolTur === 'mavsum'
        ? {
            ...scopeFilter,
            oyinSlug: oyin.slug,
            mavsumKod,
            mavsumBall: { gt: 0 },
            user: { isBanned: false, role: { notIn: ARENA_ADMIN_ROLLAR } },
          }
        : {
            ...scopeFilter,
            oyinSlug: oyin.slug,
            engYuqoriBall: { gt: 0 },
            user: { isBanned: false, role: { notIn: ARENA_ADMIN_ROLLAR } },
          }

  const orderBy =
    faolTur === 'haftalik'
      ? [{ haftaBall: 'desc' }, { updatedAt: 'asc' }, { userId: 'asc' }]
      : faolTur === 'mavsum'
        ? [{ mavsumBall: 'desc' }, { updatedAt: 'asc' }, { userId: 'asc' }]
        : [{ engYuqoriBall: 'desc' }, { updatedAt: 'asc' }, { userId: 'asc' }]

  const [topQatorlar, meningRow] = await Promise.all([
    prisma.ilovaArenaOyinHolat.findMany({
      where: wherePublic,
      orderBy,
      take: max,
      select: {
        userId: true,
        engYuqoriBall: true,
        mavsumBall: true,
        mavsumKod: true,
        haftaBall: true,
        haftaKod: true,
        daraja: true,
        galabaSoni: true,
        updatedAt: true,
        user: { select: USER_SELECT },
      },
    }),
    userId
      ? prisma.ilovaArenaOyinHolat.findUnique({
          where: { userId_oyinSlug: { userId, oyinSlug: oyin.slug } },
          select: {
            userId: true,
            engYuqoriBall: true,
            mavsumBall: true,
            mavsumKod: true,
            haftaBall: true,
            haftaKod: true,
            daraja: true,
            galabaSoni: true,
            updatedAt: true,
            user: { select: USER_SELECT },
          },
        })
      : null,
  ])

  const ballField = faolTur === 'haftalik' ? 'haftaBall' : faolTur === 'mavsum' ? 'mavsumBall' : 'engYuqoriBall'
  const royxat = topQatorlar.map((row, idx) => ({
    orin: idx + 1,
    ball: row[ballField],
    daraja: row.daraja,
    galabaSoni: row.galabaSoni,
    menmi: row.userId === userId,
    user: foydalanuvchiTozala(row.user, userId, adminmi, dostSet),
  }))

  let meningOrnim = null
  if (userId) {
    const meningBall = meningRow
      ? faolTur === 'haftalik'
        ? meningRow.haftaKod === haftaKod
          ? meningRow.haftaBall
          : 0
        : faolTur === 'mavsum'
          ? meningRow.mavsumKod === mavsumKod
            ? meningRow.mavsumBall
            : 0
          : meningRow.engYuqoriBall
      : 0

    let orin = null
    if (meningBall > 0 && meningRow && !ARENA_ADMIN_ROLLAR.includes(meningRow.user?.role)) {
      const oldindagilar = await prisma.ilovaArenaOyinHolat.count({
        where: {
          ...wherePublic,
          OR: [
            { [ballField]: { gt: meningBall } },
            { [ballField]: meningBall, updatedAt: { lt: meningRow.updatedAt } },
            { [ballField]: meningBall, updatedAt: meningRow.updatedAt, userId: { lt: userId } },
          ],
        },
      })
      orin = oldindagilar + 1
    }

    const meningUser = meningRow?.user || (await prisma.user.findUnique({ where: { id: userId }, select: USER_SELECT }))
    meningOrnim = {
      orin,
      ball: meningBall,
      daraja: meningRow?.daraja || 1,
      galabaSoni: meningRow?.galabaSoni || 0,
      keyingiOrinFarq: keyingiOrinFarqHisobla(royxat, orin, meningBall),
      adminEslatma: Boolean(meningUser && ARENA_ADMIN_ROLLAR.includes(meningUser.role)),
      user: foydalanuvchiTozala(meningUser, userId, adminmi, dostSet),
    }
  }

  return {
    oyin: oyin.slug,
    tur: faolTur,
    doira: faolDoira,
    dostSoni: dostSet.size,
    birlik: 'ball',
    mavsumKod,
    haftaKod,
    royxat,
    meningOrnim,
  }
}

/**
 * Hub kartalari uchun foydalanuvchining har bir o‘yindagi qisqa yutug‘i.
 * `prefetched` berilsa ortiqcha DB so‘rovlari yuborilmaydi.
 */
export async function foydalanuvchiOyinQisqaHolatlari(userId, prefetched = null) {
  if (!userId) return {}
  let row2048 = prefetched?.row2048
  let lpGuruhlar = prefetched?.lpGuruhlar
  let modulHolatlar = prefetched?.modulHolatlar

  if (row2048 === undefined || lpGuruhlar === undefined || modulHolatlar === undefined) {
    ;[row2048, lpGuruhlar, modulHolatlar] = await Promise.all([
      prisma.ilovaArena2048.findUnique({
        where: { userId },
        select: { engYuqoriElement: true, engYuqoriBall: true, engYuqoriBosqich: true },
      }),
      prisma.ilovaArenaLpJurnal.groupBy({
        by: ['oyin'],
        where: { userId },
        _sum: { miqdor: true },
        _count: { _all: true },
      }),
      prisma.ilovaArenaOyinHolat.findMany({
        where: { userId },
        select: { oyinSlug: true, engYuqoriBall: true, daraja: true, oynalganSoni: true, galabaSoni: true },
      }),
    ])
  }

  const out = {}
  const lpMap = new Map((lpGuruhlar || []).map((g) => [g.oyin, { lp: g._sum?.miqdor || 0, soni: g._count?._all || 0 }]))
  const modulMap = new Map((modulHolatlar || []).map((h) => [h.oyinSlug, h]))

  for (const o of faolOyinlar()) {
    if (o.reytingTuri === '2048') {
      out[o.slug] = {
        ball: row2048?.engYuqoriBall || 0,
        engYuqoriElement: row2048?.engYuqoriElement || 0,
        yorliq: row2048?.engYuqoriBall ? `${row2048.engYuqoriBall} ball` : 'Boshlash',
      }
    } else if (o.reytingTuri === 'lp-oyin') {
      const lp = lpMap.get(o.slug)
      out[o.slug] = {
        lp: lp?.lp || 0,
        soni: lp?.soni || 0,
        yorliq: lp?.lp ? `${lp.lp} LP` : 'Boshlash',
      }
    } else {
      const h = modulMap.get(o.slug)
      out[o.slug] = {
        ball: h?.engYuqoriBall || 0,
        daraja: h?.daraja || 1,
        oynalganSoni: h?.oynalganSoni || 0,
        yorliq: h?.engYuqoriBall ? `${h.engYuqoriBall} ball` : 'Boshlash',
      }
    }
  }
  return out
}
