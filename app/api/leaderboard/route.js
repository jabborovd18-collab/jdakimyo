// app/api/leaderboard/route.js
import { NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '../auth/[...nextauth]/route'
import { prisma } from '@/lib/prisma'
import { reytingQatoriniTozala } from '@/lib/maxfiylik'

const ADMIN_ROLLAR = ['admin', 'superadmin', 'moderator']

const LEADER_SELECT = {
  id: true,
  userId: true,
  username: true,
  fullName: true,
  avatar: true,
  isVerified: true,
  university: true,
  privacySettings: true,
  weeklyStars: true,
  stars: true,
  totalPoints: true,
  totalMissions: true,
}

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url)
    const tur = searchParams.get('tur') || 'stars'

    const orderField =
      tur === 'weekly'
        ? 'weeklyStars'
        : tur === 'points'
        ? 'totalPoints'
        : 'stars'

    const session = await getServerSession(authOptions)
    const viewerId = session?.user?.id || null

    const orderBy =
      orderField === 'totalPoints'
        ? [{ totalPoints: 'desc' }, { id: 'asc' }]
        : [{ [orderField]: 'desc' }, { totalPoints: 'desc' }, { id: 'asc' }]

    const [leadersRaw, myUser] = await Promise.all([
      prisma.user.findMany({
        where: {
          isBanned: false,
          role: { notIn: ADMIN_ROLLAR },
          [orderField]: { gt: 0 },
        },
        orderBy,
        take: 20,
        select: LEADER_SELECT,
      }),
      viewerId
        ? prisma.user.findUnique({
            where: { id: viewerId },
            select: { ...LEADER_SELECT, role: true, isBanned: true },
          })
        : Promise.resolve(null),
    ])

    const leaders = leadersRaw.map((u, idx) => {
      const menmi = Boolean(viewerId && viewerId === u.id)
      const toza = reytingQatoriniTozala(u, { menmi })
      if (toza.maxfiy) {
        return {
          id: `maxfiy-${idx + 1}`,
          userId: null,
          username: null,
          fullName: toza.ism,
          avatar: null,
          isVerified: false,
          university: null,
          maxfiy: true,
          profilOchiq: false,
          weeklyStars: u.weeklyStars,
          stars: u.stars,
          totalPoints: u.totalPoints,
          totalMissions: u.totalMissions,
        }
      }
      return {
        id: menmi ? u.id : `top-${idx + 1}`,
        userId: toza.profilOchiq ? u.userId : null,
        username: toza.profilOchiq ? u.username : null,
        fullName: toza.ism,
        avatar: toza.avatar,
        isVerified: u.isVerified,
        university: toza.profilOchiq ? u.university : null,
        maxfiy: false,
        profilOchiq: toza.profilOchiq,
        weeklyStars: u.weeklyStars,
        stars: u.stars,
        totalPoints: u.totalPoints,
        totalMissions: u.totalMissions,
      }
    })

    let myRank = null
    if (
      myUser &&
      !myUser.isBanned &&
      !ADMIN_ROLLAR.includes(myUser.role) &&
      (myUser[orderField] || 0) > 0
    ) {
      const myVal = myUser[orderField] || 0
      const myPoints = myUser.totalPoints || 0
      const aheadCount = await prisma.user.count({
        where: {
          isBanned: false,
          role: { notIn: ADMIN_ROLLAR },
          id: { not: myUser.id },
          OR: [
            { [orderField]: { gt: myVal } },
            ...(orderField !== 'totalPoints'
              ? [
                  { [orderField]: myVal, totalPoints: { gt: myPoints } },
                  { [orderField]: myVal, totalPoints: myPoints, id: { lt: myUser.id } },
                ]
              : [{ totalPoints: myVal, id: { lt: myUser.id } }]),
          ],
        },
      })
      const { privacySettings: _ps, role: _role, isBanned: _banned, ...myClean } = myUser
      myRank = {
        rank: aheadCount + 1,
        ...myClean,
      }
    }

    return NextResponse.json({
      success: true,
      tur,
      leaders,
      myRank,
    })
  } catch (error) {
    console.error('[Leaderboard Error]:', error)
    return NextResponse.json(
      { error: 'Reytingni yuklashda xatolik' },
      { status: 500 }
    )
  }
}
