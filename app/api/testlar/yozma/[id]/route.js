// app/api/testlar/yozma/[id]/route.js
//
// TALABA uchun: bitta yopiq quizni ochish (GET) va topshirish (POST).
//
// Yopiq quiz variantsiz — talaba matn bilan javob yozadi, ustoz keyin
// qo'lda baholaydi. Shuning uchun bu yerda ball hisoblanmaydi;
// XP va statistika ustoz baho qo'yganda beriladi
// (app/api/ustoz/yopiq-quiz/route.js).
import { NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/app/api/auth/[...nextauth]/route'
import { prisma } from '@/lib/prisma'
import { yopiqQuizKirishTekshir } from '@/lib/ustoz-quiz'
import { doskaBloklaJavob } from '@/lib/doska-himoya'

/** Talaba shu quizga kira oladimi — guruh yoki ustoz orqali biriktirilganmi */
async function loadQuizForStudent(quizId, studentId) {
  const quiz = await prisma.closedQuiz.findUnique({
    where: { id: quizId },
    include: {
      teacher: { select: { id: true, fullName: true, username: true } },
      group: { select: { id: true, name: true } },
      questions: {
        orderBy: { order: 'asc' },
        select: { id: true, questionText: true, maxPoints: true, order: true, hint: true },
      },
    },
  })

  if (!quiz) return { quiz: null, allowed: false }

  if (quiz.teacherId === studentId) {
    return { quiz, allowed: true }
  }

  if (quiz.isDraft) return { quiz: null, allowed: false }

  // `holat: 'faol'` shart: qabul qilinmagan taklif a'zolik emas.
  const memberships = await prisma.teacherStudent.findMany({
    where: {
      studentId,
      teacherId: quiz.teacherId,
      holat: 'faol',
    },
    select: { groupId: true },
  })
  const activeGroupIds = memberships.map((m) => m.groupId).filter(Boolean)
  const activeTeacherIds = memberships.length > 0 ? [quiz.teacherId] : []

  const tekshiruv = yopiqQuizKirishTekshir(quiz, {
    userId: studentId,
    activeGroupIds,
    activeTeacherIds,
  })

  return { quiz, allowed: tekshiruv.bor }
}

// ─── GET: quizni ochish ───
export async function GET(request, { params }) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }
    const doskaXato = doskaBloklaJavob(session)
    if (doskaXato) return doskaXato

    const { id } = await params
    const studentId = session.user.id
    const { quiz, allowed } = await loadQuizForStudent(id, studentId)

    if (!quiz) {
      return NextResponse.json({ error: 'Quiz topilmadi' }, { status: 404 })
    }
    if (!allowed) {
      return NextResponse.json(
        { error: 'Bu quiz sizga biriktirilmagan' },
        { status: 403 }
      )
    }

    const submissions = await prisma.closedQuizSubmission.findMany({
      where: { quizId: id, studentId },
      orderBy: { submittedAt: 'desc' },
      select: {
        id: true,
        answers: true,
        status: true,
        score: true,
        maxScore: true,
        feedback: true,
        submittedAt: true,
        gradedAt: true,
      },
    })

    const expired = quiz.deadline ? new Date(quiz.deadline) < new Date() : false
    const canSubmit =
      !expired && quiz.questions.length > 0 && submissions.length < quiz.maxAttempts

    let boshlandiAt = null
    if (canSubmit && Number(quiz.timeLimit) > 0) {
      const taymerKalit = `yozma:${studentId}:${id}:${submissions.length}`
      const yozuv = await prisma.imtihonBoshlanish.upsert({
        where: { kalit: taymerKalit },
        create: { kalit: taymerKalit, userId: studentId, tur: 'yozma', imtihonId: id },
        update: {},
        select: { boshlandiAt: true },
      })
      boshlandiAt = yozuv?.boshlandiAt || null
    }

    return NextResponse.json({
      success: true,
      quiz: {
        id: quiz.id,
        title: quiz.title,
        description: quiz.description,
        instructions: quiz.instructions,
        timeLimit: quiz.timeLimit,
        maxAttempts: quiz.maxAttempts,
        maxScore: quiz.maxScore,
        deadline: quiz.deadline,
        teacher: quiz.teacher,
        group: quiz.group,
        questions: quiz.questions,
      },
      mySubmissions: submissions,
      attemptsUsed: submissions.length,
      expired,
      canSubmit,
      startedAt: boshlandiAt,
    })
  } catch (error) {
    console.error('[Talaba yopiq quiz GET]', error)
    return NextResponse.json({ error: 'Server xatosi' }, { status: 500 })
  }
}

// ─── POST: javoblarni topshirish ───
export async function POST(request, { params }) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }
    const doskaXato = doskaBloklaJavob(session)
    if (doskaXato) return doskaXato

    const { id } = await params
    const studentId = session.user.id
    const { quiz, allowed } = await loadQuizForStudent(id, studentId)

    if (!quiz) {
      return NextResponse.json({ error: 'Quiz topilmadi' }, { status: 404 })
    }
    if (!allowed) {
      return NextResponse.json(
        { error: 'Bu quiz sizga biriktirilmagan' },
        { status: 403 }
      )
    }

    // Muddat tugaganmi
    if (quiz.deadline && new Date(quiz.deadline) < new Date()) {
      return NextResponse.json(
        { error: 'Topshirish muddati tugagan' },
        { status: 400 }
      )
    }

    const body = await request.json().catch(() => null)
    if (!body || !Array.isArray(body.answers)) {
      return NextResponse.json({ error: 'Javoblar yuborilmadi' }, { status: 400 })
    }

    // Faqat shu quizga tegishli savollarga javoblarni qabul qilamiz (dedup + uzunlik/hajm limiti)
    const questionIds = new Set(quiz.questions.map((q) => q.id))
    const korilganSavollar = new Set()
    const answers = []
    for (const a of body.answers) {
      if (!a || !questionIds.has(a.questionId) || korilganSavollar.has(a.questionId)) continue
      korilganSavollar.add(a.questionId)
      const matn = typeof a.answer === 'string' ? a.answer.trim().slice(0, 10_000) : ''
      answers.push({ questionId: a.questionId, answer: matn })
    }
    if (Buffer.byteLength(JSON.stringify(answers), 'utf8') > 256 * 1024) {
      return NextResponse.json({ error: 'Javoblar hajmi juda katta' }, { status: 413 })
    }

    if (answers.length === 0) {
      return NextResponse.json(
        { error: 'Kamida bitta savolga javob yozing' },
        { status: 400 }
      )
    }

    // Parallel POST poygasida maxAttempts cheklovini buzishni yopish (Serializable)
    let submission
    let usedBefore = 0
    try {
      const txRes = await prisma.$transaction(
        async (tx) => {
          const used = await tx.closedQuizSubmission.count({
            where: { quizId: id, studentId },
          })
          if (used >= quiz.maxAttempts) {
            const err = new Error(`Urinishlar soni tugadi (${quiz.maxAttempts} ta)`)
            err.statusCode = 400
            throw err
          }

          let serverTimeSpent = Number.isFinite(Number(body.timeSpent))
            ? Math.max(0, Math.min(24 * 60 * 60, Math.floor(Number(body.timeSpent))))
            : 0
          const hasTimeLimit = Number(quiz.timeLimit) > 0
          const taymerKalit = `yozma:${studentId}:${id}:${used}`

          if (hasTimeLimit) {
            const bosh = await tx.imtihonBoshlanish.findUnique({
              where: { kalit: taymerKalit },
              select: { boshlandiAt: true },
            })
            if (!bosh?.boshlandiAt) {
              const err = new Error('Imtihon vaqti tugagan yoki test rasmiy boshlanmagan')
              err.statusCode = 400
              throw err
            }
            const otganSoniya = Math.max(
              0,
              Math.floor((Date.now() - new Date(bosh.boshlandiAt).getTime()) / 1000),
            )
            if (otganSoniya > Number(quiz.timeLimit) * 60 + 60) {
              const err = new Error('Imtihon vaqti tugagan yoki test rasmiy boshlanmagan')
              err.statusCode = 400
              throw err
            }
            serverTimeSpent = otganSoniya
          }

          const created = await tx.closedQuizSubmission.create({
            data: {
              quizId: id,
              studentId,
              answers,
              maxScore: quiz.maxScore,
              timeSpent: serverTimeSpent,
              status: 'pending',
            },
          })

          if (hasTimeLimit) {
            await tx.imtihonBoshlanish.deleteMany({ where: { kalit: taymerKalit } })
          }

          return { created, used }
        },
        { isolationLevel: 'Serializable', maxWait: 10_000, timeout: 25_000 },
      )
      submission = txRes.created
      usedBefore = txRes.used
    } catch (txErr) {
      if (txErr?.statusCode === 400) {
        return NextResponse.json({ error: txErr.message }, { status: 400 })
      }
      throw txErr
    }

    return NextResponse.json({
      success: true,
      submission: { id: submission.id, status: submission.status, submittedAt: submission.submittedAt },
      message: 'Javoblaringiz yuborildi. Ustoz baholagach natija ko\'rinadi.',
      attemptsLeft: Math.max(0, quiz.maxAttempts - (usedBefore + 1)),
    })
  } catch (error) {
    console.error('[Talaba yopiq quiz POST]', error)
    return NextResponse.json({ error: 'Server xatosi' }, { status: 500 })
  }
}
