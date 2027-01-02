// app/api/chat/bloklash/route.js
//
// POST   — bloklash
// DELETE — blokni ochish
// GET    — bloklaganlarim ro'yxati
//
// Bloklangan odam yoza olmaydi va bloklovchining profilini ko'ra olmaydi
// (/api/users/[userId] uni "topilmadi" deb qaytaradi). Unga xabar
// BERILMAYDI: bloklanganini bilish bloklovchini fosh qiladi.
import { NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '../../auth/[...nextauth]/route'
import { prisma } from '@/lib/prisma'
import { ODAM } from '@/lib/chat'
import { tozala } from '@/lib/maxfiylik'

async function odamniTop(userId) {
  return prisma.user.findFirst({
    where: { OR: [{ id: String(userId) }, { userId: String(userId) }] },
    select: { id: true },
  })
}

export async function GET() {
  const session = await getServerSession(authOptions)
  if (!session?.user) {
    return NextResponse.json({ error: 'Tizimga kirmagansiz' }, { status: 401 })
  }

  const royxat = await prisma.userBlock.findMany({
    where: { blockerId: session.user.id },
    orderBy: { createdAt: 'desc' },
    include: {
      blocked: {
        select: {
          ...ODAM,
          privacySettings: true,
        },
      },
    },
  })

  return NextResponse.json({
    success: true,
    bloklanganlar: royxat.map((b) => {
      const m = tozala(b.blocked?.privacySettings)
      const ochiq = m.profil === 'hamma'
      return {
        id: b.id,
        sabab: b.sabab,
        createdAt: b.createdAt,
        odam: ochiq
          ? {
              id: b.blocked.id,
              userId: b.blocked.userId,
              username: b.blocked.username,
              fullName: b.blocked.fullName,
              avatar: b.blocked.avatar,
              isVerified: b.blocked.isVerified,
              premiumUslub: b.blocked.premiumUslub,
              role: b.blocked.role,
            }
          : {
              id: b.blocked.id,
              userId: null,
              username: null,
              fullName: 'Maxfiy foydalanuvchi',
              avatar: null,
              isVerified: false,
            },
      }
    }),
  })
}

export async function POST(request) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user) {
      return NextResponse.json({ error: 'Tizimga kirmagansiz' }, { status: 401 })
    }

    const { userId, sabab } = await request.json()
    const odam = await odamniTop(userId)
    if (!odam) return NextResponse.json({ error: 'Foydalanuvchi topilmadi' }, { status: 404 })
    if (odam.id === session.user.id) {
      return NextResponse.json({ error: 'O\'zingizni bloklab bo\'lmaydi' }, { status: 400 })
    }

    const menId = session.user.id
    await prisma.$transaction(async (tx) => {
      await tx.userBlock.upsert({
        where: { blockerId_blockedId: { blockerId: menId, blockedId: odam.id } },
        create: {
          blockerId: menId,
          blockedId: odam.id,
          sabab: sabab?.trim()?.slice(0, 300) || null,
        },
        update: {},
      })
      // Bloklash barcha oldingi ijtimoiy bog‘lanishlarni uzadi
      await tx.friendship.deleteMany({
        where: {
          OR: [
            { user1Id: menId, user2Id: odam.id },
            { user1Id: odam.id, user2Id: menId },
          ],
        },
      })
      await tx.friendRequest.deleteMany({
        where: {
          OR: [
            { senderId: menId, receiverId: odam.id },
            { senderId: odam.id, receiverId: menId },
          ],
        },
      })
      await tx.follow.deleteMany({
        where: {
          OR: [
            { followerId: menId, followingId: odam.id },
            { followerId: odam.id, followingId: menId },
          ],
        },
      })
    })

    return NextResponse.json({
      success: true,
      message: 'Foydalanuvchi bloklandi — endi u sizga yoza olmaydi va profilingizni ko‘rmaydi',
    })
  } catch (error) {
    console.error('[Bloklash POST]', error)
    return NextResponse.json({ error: 'Bloklashda xatolik yuz berdi' }, { status: 500 })
  }
}

export async function DELETE(request) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user) {
      return NextResponse.json({ error: 'Tizimga kirmagansiz' }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const odam = await odamniTop(searchParams.get('userId'))
    if (!odam) return NextResponse.json({ error: 'Foydalanuvchi topilmadi' }, { status: 404 })

    await prisma.userBlock.deleteMany({
      where: { blockerId: session.user.id, blockedId: odam.id },
    })

    return NextResponse.json({ success: true, message: 'Foydalanuvchi blokdan chiqarildi' })
  } catch (error) {
    console.error('[Bloklash DELETE]', error)
    return NextResponse.json({ error: 'Blokdan chiqarishda xatolik yuz berdi' }, { status: 500 })
  }
}
