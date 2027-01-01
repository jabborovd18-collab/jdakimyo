// games/reyting.js
// Yagona Kimyo Arena reyting dvigateli:
// - Umumiy LP reytingi (Barcha vaqt / Shu oy)
// - Legacy 5 o'yin reytingi (2048 maxsus jadvali + LP jurnal)
// - Kelajakdagi BARCHA modulli o'yinlar reytingi (IlovaArenaOyinHolat)
// Har doim foydalanuvchining aniq o'rnini (`meningOrnim`) qaytaradi.
import { prisma } from '@/lib/prisma'
import { reytingQatoriniTozala } from '@/lib/maxfiylik'
import {
  ARENA_ADMIN_ROLLAR,
  ligaHisobla,
  mavsumKodOl,
} from '@/lib/ilova-arena-lp'
import { faolOyinlar, oyinTop } from './registry'

const USER_SELECT = {
  id: true,
  userId: true,
  username: true,
  fullName: true,
  avatar: true,
  role: true,
  privacySettings: true,
}

function foydalanuvchiTozala(user, joriyUserId, adminmi) {
  const toza = reytingQatoriniTozala(
    user || { id: '', userId: '', username: 'oquvchi', fullName: 'O‘quvchi', avatar: null },
    { viewerId: joriyUserId, viewerAdmin: adminmi },
  )
  return {
    id: toza.id || user?.id || '',
    userId: toza.userId || user?.userId || '',
    username: toza.username || 'oquvchi',
    fullName: toza.fullName || toza.username || 'O‘quvchi',
    avatar: toza.avatar || null,
  }
}

function limitTozala(limit) {
  const n = Math.floor(Number(limit) || 20)
  return Math.max(1, Math.min(50, n))
}

/**
 * Butun Kimyo Arena bo‘yicha umumiy LP reytingi.
 */
export async function umumiyArenaReytingOl({
  userId,
  adminmi = false,
  tur = 'jami',
  limit = 20,
  hozir = new Date(),
}) {
  const max = limitTozala(limit)
  const mavsumKod = mavsumKodOl(hozir)
  const mavsumiy = tur === 'mavsum'

  const wherePublic = mavsumiy
    ? {
        mavsumKod,
        mavsumLp: { gt: 0 },
        user: { isBanned: false, role: { notIn: ARENA_ADMIN_ROLLAR } },
      }
    : {
        jamiLp: { gt: 0 },
        user: { isBanned: false, role: { notIn: ARENA_ADMIN_ROLLAR } },
      }

  const orderBy = mavsumiy
    ? [{ mavsumLp: 'desc' }, { updatedAt: 'asc' }, { userId: 'asc' }]
    : [{ jamiLp: 'desc' }, { updatedAt: 'asc' }, { userId: 'asc' }]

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
            ligaKod: true,
            updatedAt: true,
            user: { select: USER_SELECT },
          },
        })
      : null,
  ])

  const royxat = topQatorlar.map((row, idx) => {
    const ball = mavsumiy ? row.mavsumLp : row.jamiLp
    const liga = ligaHisobla(row.jamiLp)
    return {
      orin: idx + 1,
      ball,
      jamiLp: row.jamiLp,
      mavsumLp: row.mavsumKod === mavsumKod ? row.mavsumLp : 0,
      ligaKod: liga.kod,
      ligaNomi: liga.nomi,
      menmi: row.userId === userId,
      user: foydalanuvchiTozala(row.user, userId, adminmi),
    }
  })

  let meningOrnim = null
  if (userId) {
    const meningBall = meningRow
      ? mavsumiy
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
          ...(mavsumiy
            ? {
                OR: [
                  { mavsumLp: { gt: meningBall } },
                  {
                    mavsumLp: meningBall,
                    updatedAt: { lt: meningRow.updatedAt },
                  },
                  {
                    mavsumLp: meningBall,
                    updatedAt: meningRow.updatedAt,
                    userId: { lt: userId },
                  },
                ],
              }
            : {
                OR: [
                  { jamiLp: { gt: meningBall } },
                  {
                    jamiLp: meningBall,
                    updatedAt: { lt: meningRow.updatedAt },
                  },
                  {
                    jamiLp: meningBall,
                    updatedAt: meningRow.updatedAt,
                    userId: { lt: userId },
                  },
                ],
              }),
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
      ligaKod: meningLiga.kod,
      ligaNomi: meningLiga.nomi,
      adminEslatma: Boolean(meningUser && ARENA_ADMIN_ROLLAR.includes(meningUser.role)),
      user: foydalanuvchiTozala(meningUser, userId, adminmi),
    }
  }

  return {
    oyin: 'umumiy',
    tur: mavsumiy ? 'mavsum' : 'jami',
    mavsumKod,
    royxat,
    meningOrnim,
  }
}

/**
 * Istalgan o'yin (legacy 5 ta yoki kelajakdagi modulli o'yin) bo'yicha yagona reyting.
 */
export async function oyinBoyichaReytingOl({
  oyinSlug,
  userId,
  adminmi = false,
  tur = 'jami',
  limit = 20,
  hozir = new Date(),
}) {
  const oyin = oyinTop(oyinSlug)
  if (!oyin) {
    return { oyin: oyinSlug, tur: 'jami', mavsumKod: mavsumKodOl(hozir), royxat: [], meningOrnim: null }
  }
  const max = limitTozala(limit)
  const mavsumKod = mavsumKodOl(hozir)
  const mavsumiy = tur === 'mavsum'

  // 1) Elementlar 2048 maxsus jadvali
  if (oyin.reytingTuri === '2048') {
    const wherePublic = {
      engYuqoriBall: { gt: 0 },
      user: { isBanned: false, role: { notIn: ARENA_ADMIN_ROLLAR } },
    }
    const [topQatorlar, meningRow] = await Promise.all([
      prisma.ilovaArena2048.findMany({
        where: wherePublic,
        orderBy: [
          { engYuqoriElement: 'desc' },
          { engYuqoriBall: 'desc' },
          { updatedAt: 'asc' },
          { userId: 'asc' },
        ],
        take: max,
        select: {
          userId: true,
          engYuqoriElement: true,
          engYuqoriBall: true,
          engYuqoriBosqich: true,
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
              updatedAt: true,
              user: { select: USER_SELECT },
            },
          })
        : null,
    ])

    const royxat = topQatorlar.map((row, idx) => ({
      orin: idx + 1,
      ball: row.engYuqoriBall,
      engYuqoriElement: row.engYuqoriElement,
      engYuqoriBosqich: row.engYuqoriBosqich,
      menmi: row.userId === userId,
      user: foydalanuvchiTozala(row.user, userId, adminmi),
    }))

    let meningOrnim = null
    if (userId) {
      let orin = null
      if (meningRow && meningRow.engYuqoriBall > 0 && !ARENA_ADMIN_ROLLAR.includes(meningRow.user?.role)) {
        const oldindagilar = await prisma.ilovaArena2048.count({
          where: {
            ...wherePublic,
            OR: [
              { engYuqoriElement: { gt: meningRow.engYuqoriElement } },
              {
                engYuqoriElement: meningRow.engYuqoriElement,
                engYuqoriBall: { gt: meningRow.engYuqoriBall },
              },
              {
                engYuqoriElement: meningRow.engYuqoriElement,
                engYuqoriBall: meningRow.engYuqoriBall,
                updatedAt: { lt: meningRow.updatedAt },
              },
              {
                engYuqoriElement: meningRow.engYuqoriElement,
                engYuqoriBall: meningRow.engYuqoriBall,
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
        ball: meningRow?.engYuqoriBall || 0,
        engYuqoriElement: meningRow?.engYuqoriElement || 0,
        engYuqoriBosqich: meningRow?.engYuqoriBosqich || 0,
        user: foydalanuvchiTozala(meningUser, userId, adminmi),
      }
    }

    return {
      oyin: oyin.slug,
      tur: 'jami',
      mavsumKod,
      royxat,
      meningOrnim,
    }
  }

  // 2) Legacy 4 o'yin (pazl, redox, krossvord, sirli-element) — IlovaArenaLpJurnal
  if (oyin.reytingTuri === 'lp-oyin') {
    const whereBase = {
      oyin: oyin.slug,
      ...(mavsumiy ? { mavsumKod } : {}),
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
      userIds.length
        ? prisma.user.findMany({ where: { id: { in: userIds } }, select: USER_SELECT })
        : [],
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
          user: foydalanuvchiTozala(u, userId, adminmi),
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
          having: {
            miqdor: { _sum: { gt: meningBall } },
          },
          _sum: { miqdor: true },
        })
        orin = oldindagilar.length + 1
      }
      meningOrnim = {
        orin,
        ball: meningBall,
        soni: meningGuruh?._count?._all || 0,
        adminEslatma: Boolean(u && ARENA_ADMIN_ROLLAR.includes(u.role)),
        user: foydalanuvchiTozala(u, userId, adminmi),
      }
    }

    return {
      oyin: oyin.slug,
      tur: mavsumiy ? 'mavsum' : 'jami',
      mavsumKod,
      royxat,
      meningOrnim,
    }
  }

  // 3) Kelajakdagi barcha modulli o'yinlar — universal IlovaArenaOyinHolat
  const wherePublic = mavsumiy
    ? {
        oyinSlug: oyin.slug,
        mavsumKod,
        mavsumBall: { gt: 0 },
        user: { isBanned: false, role: { notIn: ARENA_ADMIN_ROLLAR } },
      }
    : {
        oyinSlug: oyin.slug,
        engYuqoriBall: { gt: 0 },
        user: { isBanned: false, role: { notIn: ARENA_ADMIN_ROLLAR } },
      }

  const orderBy = mavsumiy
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
            daraja: true,
            galabaSoni: true,
            updatedAt: true,
            user: { select: USER_SELECT },
          },
        })
      : null,
  ])

  const royxat = topQatorlar.map((row, idx) => ({
    orin: idx + 1,
    ball: mavsumiy ? row.mavsumBall : row.engYuqoriBall,
    daraja: row.daraja,
    galabaSoni: row.galabaSoni,
    menmi: row.userId === userId,
    user: foydalanuvchiTozala(row.user, userId, adminmi),
  }))

  let meningOrnim = null
  if (userId) {
    const meningBall = meningRow
      ? mavsumiy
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
          ...(mavsumiy
            ? {
                OR: [
                  { mavsumBall: { gt: meningBall } },
                  { mavsumBall: meningBall, updatedAt: { lt: meningRow.updatedAt } },
                  { mavsumBall: meningBall, updatedAt: meningRow.updatedAt, userId: { lt: userId } },
                ],
              }
            : {
                OR: [
                  { engYuqoriBall: { gt: meningBall } },
                  { engYuqoriBall: meningBall, updatedAt: { lt: meningRow.updatedAt } },
                  { engYuqoriBall: meningBall, updatedAt: meningRow.updatedAt, userId: { lt: userId } },
                ],
              }),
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
      user: foydalanuvchiTozala(meningUser, userId, adminmi),
    }
  }

  return {
    oyin: oyin.slug,
    tur: mavsumiy ? 'mavsum' : 'jami',
    mavsumKod,
    royxat,
    meningOrnim,
  }
}

/**
 * Hub kartalari uchun foydalanuvchining har bir o'yindagi qisqa yutug'i.
 */
export async function foydalanuvchiOyinQisqaHolatlari(userId) {
  if (!userId) return {}
  const [row2048, lpGuruhlar, modulHolatlar] = await Promise.all([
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

  const out = {}
  const lpMap = new Map(lpGuruhlar.map((g) => [g.oyin, { lp: g._sum.miqdor || 0, soni: g._count._all || 0 }]))
  const modulMap = new Map(modulHolatlar.map((h) => [h.oyinSlug, h]))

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
        yorliq: lp?.lp ? `${lp.lp} LP` : 'Yangi',
      }
    } else {
      const h = modulMap.get(o.slug)
      out[o.slug] = {
        ball: h?.engYuqoriBall || 0,
        daraja: h?.daraja || 1,
        oynalganSoni: h?.oynalganSoni || 0,
        yorliq: h?.engYuqoriBall ? `${h.engYuqoriBall} ball` : 'Yangi',
      }
    }
  }
  return out
}
