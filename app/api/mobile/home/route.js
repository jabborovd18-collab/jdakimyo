// app/api/mobile/home/route.js
// Mobil bosh sahifa uchun barcha ma'lumot BITTA so'rovda.
// Mobil tarmoqda har bir qo'shimcha so'rov sezilarli kechikish bergani uchun
// veb versiyadagidek alohida-alohida emas, jamlab qaytariladi.
import { NextResponse } from 'next/server'
import { getAuthUser } from '@/lib/api-auth'
import { prisma } from '@/lib/prisma'
import { QUIZ_NATIJA_TARTIBI } from '@/lib/quiz-natija-boshqaruv'
import { reytingQatoriniTozala } from '@/lib/maxfiylik'

const ADMIN_ROLLAR = ['admin', 'superadmin', 'moderator']

// CORS preflight (sarlavhalar next.config.mjs da)
export { OPTIONS } from '@/lib/cors'

export async function GET(request) {
  try {
    const auth = await getAuthUser(request)
    if (!auth) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const userId = auth.id

    const [user, quizAgg, bestQuiz, leaders, recentQuizzes, certificatesCount] =
      await Promise.all([
      prisma.user.findUnique({
        where: { id: userId },
        select: {
          id: true,
          userId: true,
          username: true,
          fullName: true,
          avatar: true,
          role: true,
          level_points: true,
          experience: true,
          totalPoints: true,
          currentStreak: true,
          longestStreak: true,
          weeklyStars: true,
          stars: true,
        },
      }),

      // O'tkazilgan testlar soni va o'rtacha natija
      prisma.quizResult.aggregate({
        where: { userId, isHidden: false },
        _count: { id: true },
        _avg: { percentage: true },
      }),

      // Eng yaxshi natija
      prisma.quizResult.findFirst({
        where: { userId, isHidden: false },
        orderBy: { percentage: 'desc' },
        select: { percentage: true, quizName: true, completedAt: true },
      }),

      // Global reyting (veb saytdagi /api/leaderboard bilan bir xil mezon va maxfiylik)
      prisma.user.findMany({
        where: {
          isBanned: false,
          role: { notIn: ADMIN_ROLLAR },
          weeklyStars: { gt: 0 },
        },
        orderBy: [{ weeklyStars: 'desc' }, { totalPoints: 'desc' }, { id: 'asc' }],
        take: 10,
        select: {
          id: true,
          userId: true,
          username: true,
          fullName: true,
          avatar: true,
          privacySettings: true,
          weeklyStars: true,
        },
      }),

      prisma.quizResult.findMany({
        where: { userId, isHidden: false },
        orderBy: QUIZ_NATIJA_TARTIBI,
        take: 5,
        select: { id: true, quizName: true, percentage: true, isPinned: true, completedAt: true },
      }),

      prisma.certificate.count({ where: { userId } }),
    ])

    if (!user) {
      return NextResponse.json({ error: 'Foydalanuvchi topilmadi' }, { status: 404 })
    }

    // Foydalanuvchining reytingdagi o'rni: /api/leaderboard bilan bir xil tartib (admin/ban/0-yulduz -> null)
    const reytinggaKiradi = !ADMIN_ROLLAR.includes(user.role) && (user.weeklyStars || 0) > 0
    const ahead = reytinggaKiradi
      ? await prisma.user.count({
          where: {
            isBanned: false,
            role: { notIn: ADMIN_ROLLAR },
            id: { not: user.id },
            OR: [
              { weeklyStars: { gt: user.weeklyStars } },
              { weeklyStars: user.weeklyStars, totalPoints: { gt: user.totalPoints || 0 } },
              { weeklyStars: user.weeklyStars, totalPoints: user.totalPoints || 0, id: { lt: user.id } },
            ],
          },
        })
      : 0

    return NextResponse.json({
      success: true,
      user,
      quizStats: {
        total: quizAgg._count.id,
        average: quizAgg._avg.percentage !== null ? Math.round(quizAgg._avg.percentage) : 0,
        best: bestQuiz ? Math.round(bestQuiz.percentage) : 0,
        bestQuizName: bestQuiz?.quizName ?? null,
      },
      leaderboard: {
        top: leaders.map((leader, index) => {
          const isMe = leader.id === userId
          const toza = reytingQatoriniTozala(leader, { menmi: isMe })
          return {
            rank: index + 1,
            userId: toza.profilId,
            username: toza.profilOchiq ? leader.username : null,
            fullName: toza.ism,
            avatar: toza.avatar,
            maxfiy: toza.maxfiy,
            profilOchiq: toza.profilOchiq,
            weeklyStars: leader.weeklyStars,
            isMe,
          }
        }),
        myRank: reytinggaKiradi ? ahead + 1 : null,
        myWeeklyStars: user.weeklyStars,
      },
      recentQuizzes,
      certificatesCount,
    })
  } catch (error) {
    console.error('[Mobile home]', error)
    return NextResponse.json(
      { error: 'Ma\'lumotlarni yuklashda xatolik: ' + error.message },
      { status: 500 }
    )
  }
}
