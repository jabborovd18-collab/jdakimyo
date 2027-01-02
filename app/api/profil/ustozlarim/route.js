// app/api/profil/ustozlarim/route.js
//
// Talabaning o'z ustozlari va ularga kelgan takliflar.
//
// NEGA KERAK. Avval ustoz istalgan odamni jimgina guruhiga qo'sha olardi
// va talaba buni ko'rmasdi ham — chiqib ketish yo'li ham yo'q edi. Endi
// qo'shish taklif bo'ladi va bu sahifa uning yagona boshqaruv joyi:
// qabul qilish, rad etish va istalgan vaqtda guruhdan chiqish.
import { NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/app/api/auth/[...nextauth]/route'
import { prisma } from '@/lib/prisma'
import { xabarYubor } from '@/lib/bildirishnoma'
import { ustozQoshilQarori } from '@/lib/profil-tekshiruv'
import { tezlikOshdimiDb } from '@/lib/tezlik-cheklov'

const USTOZ_MAYDONLARI = {
  select: {
    id: true,
    userId: true,
    username: true,
    fullName: true,
    avatar: true,
    university: true,
    isVerified: true,
  },
}

// GET — takliflar va faol guruhlar
export async function GET() {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const yozuvlar = await prisma.teacherStudent.findMany({
      where: {
        studentId: session.user.id,
        // Rad etilganlar ko'rsatilmaydi: talaba qarorini allaqachon
        // bergan, ro'yxatda turishi faqat bezovta qiladi.
        holat: { in: ['sorov', 'faol'] },
      },
      include: {
        teacher: USTOZ_MAYDONLARI,
        group: { select: { id: true, name: true, color: true, description: true } },
      },
      orderBy: { joinedAt: 'desc' },
    })

    return NextResponse.json({
      success: true,
      takliflar: yozuvlar.filter((y) => y.holat === 'sorov'),
      guruhlarim: yozuvlar.filter((y) => y.holat === 'faol'),
    })
  } catch (error) {
    console.error('[Ustozlarim GET]', error)
    // Xom xato matni mijozga chiqarilmaydi — Prisma xabarlari jadval va
    // maydon nomlarini oshkor qiladi. Batafsili yuqoridagi logda.
    return NextResponse.json({ error: 'Serverda xatolik yuz berdi' }, { status: 500 })
  }
}

// POST — taklif havolasi orqali guruhga qo'shilish so'rovi yuborish
export async function POST(request) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const cheklov = await tezlikOshdimiDb(`ustozlarim_post:${session.user.id}`, [
      { soni: 15, oynaMs: 3_600_000, xabar: 'Soatlik guruhga qo‘shilish so‘rovlari limiti tugadi.' },
    ])
    if (cheklov) {
      return NextResponse.json({ error: cheklov }, { status: 429 })
    }

    const { groupId } = await request.json().catch(() => ({}))
    if (!groupId || typeof groupId !== 'string') {
      return NextResponse.json({ error: 'Guruh ID kerak' }, { status: 400 })
    }

    const group = await prisma.teacherGroup.findUnique({
      where: { id: groupId },
      include: { teacher: { select: { id: true, fullName: true, username: true } } }
    })

    if (!group) {
      return NextResponse.json({ error: 'Guruh topilmadi' }, { status: 404 })
    }

    // O'z guruhiga o'zi qo'shila olmaydi
    if (group.teacherId === session.user.id) {
      return NextResponse.json({ error: "O'zingizning guruhingizga talaba sifatida qo'shila olmaysiz" }, { status: 400 })
    }

    // Allaqachon yozuv bormi?
    const existing = await prisma.teacherStudent.findFirst({
      where: {
        teacherId: group.teacherId,
        studentId: session.user.id,
        groupId
      }
    })

    const qaror = ustozQoshilQarori(existing)
    if (qaror.amal === 'allaqachon_faol') {
      return NextResponse.json({ error: "Siz allaqachon ushbu guruh a'zosisiz" }, { status: 400 })
    }
    if (existing?.holat === 'rad') {
      return NextResponse.json(
        { error: "Ushbu guruhga qayta qo'shilish uchun ustozingizdan taklif so'rang" },
        { status: 403 }
      )
    }
    if (existing?.holat === 'talaba_sorov') {
      return NextResponse.json(
        { error: "Qo'shilish so'rovingiz ustoz tasdiqlashini kutmoqda" },
        { status: 400 }
      )
    }

    const talabaNomi = session.user.fullName || session.user.username
    if (existing?.holat === 'sorov') {
      // Ustoz allaqachon taklif yuborgan bo'lsa — talaba havola orqali tasdiqlab faol bo'ladi
      await prisma.teacherStudent.update({
        where: { id: existing.id },
        data: { holat: 'faol', javobVaqt: new Date() }
      })
      await xabarYubor(group.teacherId, {
        turi: 'tizim',
        sarlavha: `✅ ${talabaNomi} guruhingizga qo'shildi`,
        matn: `Guruh: ${group.name}`,
        havola: '/ustoz/talaba',
        icon: '✅',
      })
      return NextResponse.json({
        success: true,
        holat: 'faol',
        message: `"${group.name}" guruhiga muvaffaqiyatli qo'shildingiz!`
      })
    }

    // Mustaqil qo'shilish so'rovi: ustoz tasdiqlamaguncha 'faol' bo'lmaydi (IDOR himoyasi)
    await prisma.teacherStudent.create({
      data: {
        teacherId: group.teacherId,
        studentId: session.user.id,
        groupId,
        holat: 'talaba_sorov',
        javobVaqt: null,
      }
    })

    await xabarYubor(group.teacherId, {
      turi: 'tizim',
      sarlavha: `📩 ${talabaNomi} guruhingizga qo'shilish so'rovini yubordi`,
      matn: `Guruh: ${group.name}. Tasdiqlash uchun Talabalar bo'limiga o'ting.`,
      havola: '/ustoz/talaba',
      icon: '📩',
    })

    return NextResponse.json({
      success: true,
      holat: 'talaba_sorov',
      message: `"${group.name}" guruhiga qo'shilish so'rovi ustozga yuborildi. Tasdiqlangach faol bo'ladi.`
    })
  } catch (error) {
    console.error('[Ustozlarim POST]', error)
    // Xom xato matni mijozga chiqarilmaydi — Prisma xabarlari jadval va
    // maydon nomlarini oshkor qiladi. Batafsili yuqoridagi logda.
    return NextResponse.json({ error: 'Serverda xatolik yuz berdi' }, { status: 500 })
  }
}

// PUT — taklifga javob berish
export async function PUT(request) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { id, javob } = await request.json()

    if (!id || !['qabul', 'rad'].includes(javob)) {
      return NextResponse.json(
        { error: 'id va javob (qabul/rad) kerak' },
        { status: 400 }
      )
    }

    // Yozuv SHU talabaniki ekanini tekshiramiz — aks holda boshqa
    // odamning taklifiga javob berib bo'lardi.
    const yozuv = await prisma.teacherStudent.findFirst({
      where: { id, studentId: session.user.id, holat: 'sorov' },
      include: {
        teacher: { select: { id: true, username: true, fullName: true } },
        group: { select: { name: true } },
      },
    })

    if (!yozuv) {
      return NextResponse.json(
        { error: 'Taklif topilmadi yoki unga allaqachon javob berilgan' },
        { status: 404 }
      )
    }

    await prisma.teacherStudent.update({
      where: { id },
      data: {
        holat: javob === 'qabul' ? 'faol' : 'rad',
        javobVaqt: new Date(),
      },
    })

    const talabaNomi = session.user.fullName || session.user.username
    await xabarYubor(yozuv.teacher.id, {
      turi: 'tizim',
      sarlavha:
        javob === 'qabul'
          ? `✅ ${talabaNomi} guruhingizga qo'shildi`
          : `${talabaNomi} taklifni rad etdi`,
      matn: `Guruh: ${yozuv.group?.name || '—'}`,
      havola: '/ustoz/talaba',
      icon: javob === 'qabul' ? '✅' : '↩️',
    })

    return NextResponse.json({
      success: true,
      message:
        javob === 'qabul'
          ? `✓ "${yozuv.group?.name}" guruhiga qo'shildingiz`
          : '✓ Taklif rad etildi',
    })
  } catch (error) {
    console.error('[Ustozlarim PUT]', error)
    // Xom xato matni mijozga chiqarilmaydi — Prisma xabarlari jadval va
    // maydon nomlarini oshkor qiladi. Batafsili yuqoridagi logda.
    return NextResponse.json({ error: 'Serverda xatolik yuz berdi' }, { status: 500 })
  }
}

// DELETE — guruhdan chiqish
export async function DELETE(request) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const id = searchParams.get('id')

    if (!id) {
      return NextResponse.json({ error: 'id kerak' }, { status: 400 })
    }

    const yozuv = await prisma.teacherStudent.findFirst({
      where: { id, studentId: session.user.id },
      include: {
        teacher: { select: { id: true } },
        group: { select: { name: true } },
      },
    })

    if (!yozuv) {
      return NextResponse.json({ error: 'Yozuv topilmadi' }, { status: 404 })
    }

    // Butunlay o'chiramiz, 'rad' qilib qo'ymaymiz: bu talabaning o'z
    // qarori bilan chiqishi va u keyin qaytadan taklif olishi mumkin
    // bo'lishi kerak. Topshirgan ishlari `AssignmentSubmission` da
    // qoladi — baho tarixini o'chirish noto'g'ri bo'lardi.
    await prisma.teacherStudent.delete({ where: { id } })

    const talabaNomi = session.user.fullName || session.user.username
    await xabarYubor(yozuv.teacher.id, {
      turi: 'tizim',
      sarlavha: `${talabaNomi} guruhdan chiqdi`,
      matn: `Guruh: ${yozuv.group?.name || '—'}`,
      havola: '/ustoz/talaba',
      icon: '↩️',
    })

    return NextResponse.json({ success: true, message: '✓ Guruhdan chiqdingiz' })
  } catch (error) {
    console.error('[Ustozlarim DELETE]', error)
    // Xom xato matni mijozga chiqarilmaydi — Prisma xabarlari jadval va
    // maydon nomlarini oshkor qiladi. Batafsili yuqoridagi logda.
    return NextResponse.json({ error: 'Serverda xatolik yuz berdi' }, { status: 500 })
  }
}
