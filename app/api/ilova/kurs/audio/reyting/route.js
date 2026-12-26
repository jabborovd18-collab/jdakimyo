// app/api/ilova/kurs/audio/reyting/route.js
// Audio kitob tinglab XP olgan foydalanuvchilar reytingi:
// - Top 10 tinglovchi (olinganXp yig'indisi bo'yicha)
// - 11-qator uchun joriy ishtirokchining o'zi (nechanchi o'rinligidan qat'i nazar aniq o'rni bilan).
import { NextResponse } from 'next/server'
import { ilovaSessiyaOl } from '@/lib/ilova-sessiya'
import { prisma } from '@/lib/prisma'
import { ILOVA_ROBOTS_SARLAVHA } from '@/lib/ilova-kurs'
import { isAdminRole } from '@/lib/roles'
import { reytingQatoriniTozala } from '@/lib/maxfiylik'

export const dynamic = 'force-dynamic'

const ADMIN_ROLLAR = ['admin', 'superadmin', 'moderator']

export async function GET(request) {
  try {
    const session = await ilovaSessiyaOl(request)
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Kirish talab qilinadi' }, { status: 401, headers: ILOVA_ROBOTS_SARLAVHA })
    }

    const dbUser = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: { id: true, fullName: true, username: true, avatar: true, role: true, isBanned: true },
    })
    if (!dbUser || dbUser.isBanned) {
      return NextResponse.json({ error: 'Kirish cheklangan' }, { status: 403, headers: ILOVA_ROBOTS_SARLAVHA })
    }
    const adminmi = isAdminRole(dbUser.role)

    // Cheklangan SQL CTE: barcha tinglovchilarni Node xotirasiga tortmasdan faqat Top-10 + joriy foydalanuvchini oladi.
    let top10 = []
    let meningOrnim = null
    let jamiIshtirokchilar = 0

    let sqlIshladi = false
    if (typeof prisma?.$queryRaw === 'function') {
      const qatorlar = await prisma.$queryRaw`
        WITH hisob AS (
          SELECT
            t."userId" AS "userId",
            SUM(t."olinganXp")::int AS "jamiXp",
            COUNT(t."audioId")::int AS "boblarSoni",
            SUM(t."haqiqiySoniya")::int AS "tinglanganSoniya",
            MAX(t."oxirgiTinglanganAt") AS "oxirgiAt"
          FROM "KursAudioTinglash" t
          INNER JOIN "User" u ON u."id" = t."userId"
          WHERE t."xpBerildi" = true
            AND t."olinganXp" > 0
            AND u."isBanned" = false
            AND u."role" NOT IN ('admin', 'superadmin', 'moderator')
          GROUP BY t."userId"
          HAVING SUM(t."olinganXp") > 0
        ),
        tartibli AS (
          SELECT
            h.*,
            ROW_NUMBER() OVER (
              ORDER BY h."jamiXp" DESC, h."boblarSoni" DESC, h."tinglanganSoniya" DESC, h."oxirgiAt" ASC NULLS LAST, h."userId" ASC
            )::int AS "orin",
            LAG(h."jamiXp") OVER (
              ORDER BY h."jamiXp" DESC, h."boblarSoni" DESC, h."tinglanganSoniya" DESC, h."oxirgiAt" ASC NULLS LAST, h."userId" ASC
            )::int AS "oldingiXp",
            COUNT(*) OVER ()::int AS "jami"
          FROM hisob h
        )
        SELECT
          r."orin",
          r."userId",
          r."jamiXp",
          r."boblarSoni",
          r."tinglanganSoniya",
          r."oldingiXp",
          r."jami",
          u."userId" AS "publicUserId",
          u."fullName",
          u."username",
          u."avatar",
          u."privacySettings"
        FROM tartibli r
        INNER JOIN "User" u ON u."id" = r."userId"
        WHERE r."orin" <= 10 OR r."userId" = ${dbUser.id}
        ORDER BY r."orin" ASC
      `

      const rows = Array.isArray(qatorlar) ? qatorlar : []
      if (rows.length === 0 || (rows[0]?.userId && rows[0]?.orin != null)) {
        sqlIshladi = true
        jamiIshtirokchilar = rows.length > 0 ? Number(rows[0].jami) || 0 : 0
        for (const r of rows) {
          const orin = Number(r.orin) || 0
          const menmi = r.userId === dbUser.id
          if (orin <= 10) {
            const toza = reytingQatoriniTozala(
              {
                id: r.userId,
                userId: r.publicUserId,
                fullName: r.fullName,
                username: r.username,
                avatar: r.avatar,
                privacySettings: r.privacySettings,
              },
              { menmi },
            )
            top10.push({
              orin,
              ...(menmi ? { userId: r.userId } : {}),
              profilId: toza.profilId,
              ism: toza.ism,
              avatar: toza.avatar,
              maxfiy: toza.maxfiy,
              profilOchiq: toza.profilOchiq,
              jamiXp: Number(r.jamiXp) || 0,
              boblarSoni: Number(r.boblarSoni) || 0,
              tinglanganSoniya: Number(r.tinglanganSoniya) || 0,
              menmi,
            })
          }
          if (menmi) {
            meningOrnim = {
              orin,
              userId: dbUser.id,
              ism: dbUser.fullName || dbUser.username || 'Siz',
              username: dbUser.username || '',
              avatar: dbUser.avatar || null,
              jamiXp: Number(r.jamiXp) || 0,
              boblarSoni: Number(r.boblarSoni) || 0,
              tinglanganSoniya: Number(r.tinglanganSoniya) || 0,
              top10da: orin <= 10,
              oldingiXp: r.oldingiXp != null ? Number(r.oldingiXp) : null,
            }
          }
        }
      }
    }
    if (!sqlIshladi) {
      // Test/mock Prisma fallback
      const guruhlar = await prisma.kursAudioTinglash.groupBy({
        by: ['userId'],
        where: {
          xpBerildi: true,
          olinganXp: { gt: 0 },
          user: { isBanned: false, role: { notIn: ADMIN_ROLLAR } },
        },
        _sum: {
          olinganXp: true,
          haqiqiySoniya: true,
        },
        _count: {
          audioId: true,
        },
        _max: {
          oxirgiTinglanganAt: true,
        },
      })

      const saralangan = guruhlar
        .map((g) => ({
          userId: g.userId,
          jamiXp: Number(g._sum?.olinganXp) || 0,
          tinglanganSoniya: Number(g._sum?.haqiqiySoniya) || 0,
          boblarSoni: Number(g._count?.audioId) || 0,
          oxirgiAt: g._max?.oxirgiTinglanganAt ? new Date(g._max.oxirgiTinglanganAt).getTime() : 0,
        }))
        .filter((r) => r.jamiXp > 0)
        .sort((a, b) => {
          if (b.jamiXp !== a.jamiXp) return b.jamiXp - a.jamiXp
          if (b.boblarSoni !== a.boblarSoni) return b.boblarSoni - a.boblarSoni
          if (b.tinglanganSoniya !== a.tinglanganSoniya) return b.tinglanganSoniya - a.tinglanganSoniya
          if (a.oxirgiAt !== b.oxirgiAt) return a.oxirgiAt - b.oxirgiAt
          return String(a.userId).localeCompare(String(b.userId))
        })

      const top10Raw = saralangan.slice(0, 10)
      const userIds = Array.from(new Set([...top10Raw.map((r) => r.userId), dbUser.id]))

      const foydalanuvchilar = await prisma.user.findMany({
        where: { id: { in: userIds }, isBanned: false, role: { notIn: ADMIN_ROLLAR } },
        select: { id: true, userId: true, fullName: true, username: true, avatar: true, privacySettings: true },
      })
      const userMap = new Map(foydalanuvchilar.map((u) => [u.id, u]))

      for (const r of top10Raw) {
        const u = userMap.get(r.userId)
        if (!u) continue
        const menmi = r.userId === dbUser.id
        const toza = reytingQatoriniTozala(u, { menmi })
        top10.push({
          orin: top10.length + 1,
          ...(menmi ? { userId: r.userId } : {}),
          profilId: toza.profilId,
          ism: toza.ism,
          avatar: toza.avatar,
          maxfiy: toza.maxfiy,
          profilOchiq: toza.profilOchiq,
          jamiXp: r.jamiXp,
          boblarSoni: r.boblarSoni,
          tinglanganSoniya: r.tinglanganSoniya,
          menmi,
        })
      }

      const meningIndeks = saralangan.findIndex((r) => r.userId === dbUser.id)
      jamiIshtirokchilar = saralangan.length

      if (meningIndeks >= 0) {
        const m = saralangan[meningIndeks]
        const oldingi = meningIndeks > 0 ? saralangan[meningIndeks - 1] : null
        meningOrnim = {
          orin: meningIndeks + 1,
          userId: dbUser.id,
          ism: dbUser.fullName || dbUser.username || 'Siz',
          username: dbUser.username || '',
          avatar: dbUser.avatar || null,
          jamiXp: m.jamiXp,
          boblarSoni: m.boblarSoni,
          tinglanganSoniya: m.tinglanganSoniya,
          top10da: meningIndeks < 10,
          oldingiXp: oldingi ? oldingi.jamiXp : null,
        }
      }
    }

    if (!meningOrnim) {
      // Hali audio XP olmagan bo'lsa ham o'z satrini (11-qator) bir xil boblarSoni ta'rifi bilan ko'rsatamiz
      const [meningTinglashlar, xpBoblarSoni] = await Promise.all([
        prisma.kursAudioTinglash.aggregate({
          where: { userId: dbUser.id },
          _sum: { haqiqiySoniya: true, olinganXp: true },
        }),
        prisma.kursAudioTinglash.count({
          where: { userId: dbUser.id, olinganXp: { gt: 0 } },
        }),
      ])
      meningOrnim = {
        orin: null,
        userId: dbUser.id,
        ism: dbUser.fullName || dbUser.username || 'Siz',
        username: dbUser.username || '',
        avatar: dbUser.avatar || null,
        jamiXp: Number(meningTinglashlar._sum?.olinganXp) || 0,
        boblarSoni: xpBoblarSoni,
        tinglanganSoniya: Number(meningTinglashlar._sum?.haqiqiySoniya) || 0,
        top10da: false,
        adminmi,
      }
    }

    return NextResponse.json(
      {
        top10,
        meningOrnim,
        jamiIshtirokchilar,
      },
      { headers: ILOVA_ROBOTS_SARLAVHA },
    )
  } catch (e) {
    console.error('[ilova audio reyting GET]', e)
    return NextResponse.json({ error: 'Audio reytingni yuklab bo‘lmadi' }, { status: 500, headers: ILOVA_ROBOTS_SARLAVHA })
  }
}
