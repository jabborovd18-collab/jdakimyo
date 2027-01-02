// games/dostlar.js
// Telegram Mini App (/tg) Do‘stlar yadrosi — mavjud Friendship, FriendRequest va UserBlock
// jadvallari bilan 100% sinxron ishlaydi (sayt va Mini App bitta do‘stlar bazasini bo‘lishadi).
import { prisma } from '@/lib/prisma'
import { ligaHisobla } from '@/lib/ilova-arena-lp'
import { tozala } from '@/lib/maxfiylik'
import { telegramYubor, tgHimoyala } from '@/lib/telegram'

const SAYT = 'https://www.jdakimyo.uz'
const TX_OPTS = { maxWait: 10_000, timeout: 25_000 }

const USER_PUBLIC_SELECT = {
  id: true,
  userId: true,
  username: true,
  fullName: true,
  avatar: true,
  privacySettings: true,
}

function ismQisqa(user) {
  return user?.fullName || user?.username || 'O‘quvchi'
}

function tartibJuft(a, b) {
  return a < b ? [a, b] : [b, a]
}

async function profilMapOl(userIds) {
  const uniq = [...new Set((userIds || []).filter(Boolean))]
  if (!uniq.length) return new Map()
  const rows = await prisma.ilovaArenaProfil.findMany({
    where: { userId: { in: uniq } },
    select: { userId: true, jamiLp: true, streakSoni: true },
  })
  return new Map(rows.map((r) => [r.userId, r]))
}

async function blokSetOl(viewerId) {
  if (!viewerId) return new Set()
  const rows = await prisma.userBlock.findMany({
    where: { OR: [{ blockerId: viewerId }, { blockedId: viewerId }] },
    select: { blockerId: true, blockedId: true },
  })
  const set = new Set()
  for (const r of rows) {
    set.add(r.blockerId === viewerId ? r.blockedId : r.blockerId)
  }
  return set
}

/**
 * Foydalanuvchining barcha do‘stlarining ichki ID to‘plami.
 */
export async function dostIdlariOl(userId) {
  if (!userId || typeof prisma.friendship?.findMany !== 'function') return new Set()
  const rows = await prisma.friendship.findMany({
    where: { OR: [{ user1Id: userId }, { user2Id: userId }] },
    select: { user1Id: true, user2Id: true },
  })
  const set = new Set()
  for (const r of rows) {
    set.add(r.user1Id === userId ? r.user2Id : r.user1Id)
  }
  return set
}

/**
 * Ikki foydalanuvchi o‘rtasidagi do‘stlik holatini aniqlaydi.
 */
export async function dostlikHolatiOl(viewerId, targetId) {
  if (!viewerId || !targetId) return { holat: 'yoq', sorovId: null }
  if (viewerId === targetId) return { holat: 'ozim', sorovId: null }

  const [blok, friendship, req] = await Promise.all([
    prisma.userBlock.findFirst({
      where: {
        OR: [
          { blockerId: viewerId, blockedId: targetId },
          { blockerId: targetId, blockedId: viewerId },
        ],
      },
      select: { id: true },
    }),
    prisma.friendship.findFirst({
      where: {
        OR: [
          { user1Id: viewerId, user2Id: targetId },
          { user1Id: targetId, user2Id: viewerId },
        ],
      },
      select: { id: true },
    }),
    prisma.friendRequest.findFirst({
      where: {
        status: 'pending',
        OR: [
          { senderId: viewerId, receiverId: targetId },
          { senderId: targetId, receiverId: viewerId },
        ],
      },
      select: { id: true, senderId: true },
    }),
  ])

  if (blok) return { holat: 'bloklangan', sorovId: null }
  if (friendship) return { holat: 'dost', sorovId: null }
  if (req) {
    return {
      holat: req.senderId === viewerId ? 'yuborilgan' : 'kelgan',
      sorovId: req.id,
    }
  }
  return { holat: 'yoq', sorovId: null }
}

/**
 * Foydalanuvchining do‘stlar ro‘yxati, kelgan va yuborilgan so‘rovlari.
 */
export async function dostlarRoyxatiOl(userId) {
  if (!userId) {
    return { dostlar: [], kelganSorovlar: [], yuborilganSorovlar: [], dostSoni: 0 }
  }

  const [blokSet, friendships, kelganRows, yuborilganRows] = await Promise.all([
    blokSetOl(userId),
    prisma.friendship.findMany({
      where: { OR: [{ user1Id: userId }, { user2Id: userId }] },
      select: {
        createdAt: true,
        user1Id: true,
        user2Id: true,
        user1: { select: { ...USER_PUBLIC_SELECT, isBanned: true } },
        user2: { select: { ...USER_PUBLIC_SELECT, isBanned: true } },
      },
    }),
    prisma.friendRequest.findMany({
      where: { receiverId: userId, status: 'pending' },
      orderBy: { createdAt: 'desc' },
      take: 30,
      select: {
        id: true,
        createdAt: true,
        sender: { select: { ...USER_PUBLIC_SELECT, isBanned: true } },
      },
    }),
    prisma.friendRequest.findMany({
      where: { senderId: userId, status: 'pending' },
      orderBy: { createdAt: 'desc' },
      take: 30,
      select: {
        id: true,
        createdAt: true,
        receiver: { select: { ...USER_PUBLIC_SELECT, isBanned: true } },
      },
    }),
  ])

  const allIds = []
  for (const f of friendships) allIds.push(f.user1Id === userId ? f.user2Id : f.user1Id)
  for (const r of kelganRows) if (r.sender?.id) allIds.push(r.sender.id)
  for (const r of yuborilganRows) if (r.receiver?.id) allIds.push(r.receiver.id)

  const profMap = await profilMapOl(allIds)

  const dostlar = friendships
    .map((f) => {
      const u = f.user1Id === userId ? f.user2 : f.user1
      if (!u || u.isBanned || blokSet.has(u.id)) return null
      const p = profMap.get(u.id)
      const jamiLp = p?.jamiLp || 0
      const liga = ligaHisobla(jamiLp)
      return {
        userId: u.userId,
        fullName: ismQisqa(u),
        username: u.username || '',
        avatar: u.avatar || null,
        jamiLp,
        ligaKod: liga.kod,
        ligaNomi: liga.nomi,
        streak: p?.streakSoni || 0,
        dostBolganAt: f.createdAt,
      }
    })
    .filter(Boolean)
    .sort((a, b) => b.jamiLp - a.jamiLp || a.fullName.localeCompare(b.fullName))

  const kelganSorovlar = kelganRows
    .map((r) => {
      const u = r.sender
      if (!u || u.isBanned || blokSet.has(u.id)) return null
      const p = profMap.get(u.id)
      const jamiLp = p?.jamiLp || 0
      const liga = ligaHisobla(jamiLp)
      return {
        sorovId: r.id,
        userId: u.userId,
        fullName: ismQisqa(u),
        username: u.username || '',
        avatar: u.avatar || null,
        jamiLp,
        ligaKod: liga.kod,
        ligaNomi: liga.nomi,
        yaratilganAt: r.createdAt,
      }
    })
    .filter(Boolean)

  const yuborilganSorovlar = yuborilganRows
    .map((r) => {
      const u = r.receiver
      if (!u || u.isBanned || blokSet.has(u.id)) return null
      const m = tozala(u.privacySettings)
      const p = profMap.get(u.id)
      const lpOchiq = m.oyinNatijalar === 'hamma'
      const jamiLp = lpOchiq ? (p?.jamiLp || 0) : null
      const liga = ligaHisobla(p?.jamiLp || 0)
      return {
        sorovId: r.id,
        userId: u.userId,
        fullName: m.profil === 'hamma' ? ismQisqa(u) : 'O‘quvchi',
        username: m.profil === 'hamma' ? (u.username || '') : '',
        avatar: m.profil === 'hamma' ? (u.avatar || null) : null,
        jamiLp,
        ligaKod: lpOchiq ? liga.kod : 'bronza',
        ligaNomi: lpOchiq ? liga.nomi : '',
        yaratilganAt: r.createdAt,
      }
    })
    .filter(Boolean)

  return {
    dostlar,
    kelganSorovlar,
    yuborilganSorovlar,
    dostSoni: dostlar.length,
  }
}

/**
 * Ism, @username yoki userId bo‘yicha xavfsiz do‘st qidiruvi.
 */
export async function dostQidir(viewerId, rawQuery) {
  const q = String(rawQuery || '').trim().replace(/^@/, '').slice(0, 64)
  if (!viewerId || q.length < 2) return []

  const [blokSet, dostSet, pendingRows, nomzodlar] = await Promise.all([
    blokSetOl(viewerId),
    dostIdlariOl(viewerId),
    prisma.friendRequest.findMany({
      where: {
        status: 'pending',
        OR: [{ senderId: viewerId }, { receiverId: viewerId }],
      },
      select: { id: true, senderId: true, receiverId: true },
    }),
    prisma.user.findMany({
      where: {
        isBanned: false,
        id: { not: viewerId },
        OR: [
          { userId: { equals: q, mode: 'insensitive' } },
          { username: { contains: q, mode: 'insensitive' } },
          { fullName: { contains: q, mode: 'insensitive' } },
        ],
      },
      select: USER_PUBLIC_SELECT,
      take: 18,
    }),
  ])

  const reqMap = new Map()
  for (const r of pendingRows) {
    if (r.senderId === viewerId) reqMap.set(r.receiverId, { holat: 'yuborilgan', sorovId: r.id })
    else reqMap.set(r.senderId, { holat: 'kelgan', sorovId: r.id })
  }

  const filtrlangan = nomzodlar
    .filter((u) => {
      if (blokSet.has(u.id)) return false
      if (dostSet.has(u.id) || reqMap.has(u.id)) return true
      return tozala(u.privacySettings).profil === 'hamma'
    })
    .slice(0, 10)

  const profMap = await profilMapOl(filtrlangan.map((u) => u.id))

  return filtrlangan.map((u) => {
    const p = profMap.get(u.id)
    const isDost = dostSet.has(u.id)
    const m = tozala(u.privacySettings)
    const lpOchiq = isDost || m.oyinNatijalar === 'hamma'
    const jamiLp = lpOchiq ? (p?.jamiLp || 0) : null
    const liga = ligaHisobla(p?.jamiLp || 0)
    const reqInfo = reqMap.get(u.id)
    const dostHolat = isDost ? 'dost' : (reqInfo?.holat || 'yoq')
    return {
      userId: u.userId,
      fullName: ismQisqa(u),
      username: u.username || '',
      avatar: u.avatar || null,
      dostHolat,
      sorovId: reqInfo?.sorovId || null,
      jamiLp,
      ligaKod: lpOchiq ? liga.kod : 'bronza',
      ligaNomi: lpOchiq ? liga.nomi : '',
    }
  })
}

/**
 * Do‘stlik so‘rovi yuborish (qarama-qarshi pending bo‘lsa avtomatik qabul qiladi).
 */
export async function dostSorovYubor(senderId, targetParam) {
  const param = String(targetParam || '').trim()
  if (!param || param.length > 64) {
    return { ok: false, status: 400, error: 'Foydalanuvchi ID noto‘g‘ri' }
  }

  const [sender, target] = await Promise.all([
    prisma.user.findUnique({
      where: { id: senderId },
      select: { id: true, fullName: true, username: true },
    }),
    prisma.user.findFirst({
      where: { OR: [{ userId: param }, { id: param }], isBanned: false },
      select: {
        id: true,
        userId: true,
        fullName: true,
        username: true,
        privacySettings: true,
        telegramUlanish: { select: { chatId: true, xabarlar: true } },
      },
    }),
  ])

  if (!target) return { ok: false, status: 404, error: 'Foydalanuvchi topilmadi' }
  if (target.id === senderId) return { ok: false, status: 400, error: 'O‘zingizga so‘rov yubora olmaysiz' }

  const holat = await dostlikHolatiOl(senderId, target.id)
  if (holat.holat === 'bloklangan') return { ok: false, status: 404, error: 'Foydalanuvchi topilmadi' }
  if (holat.holat === 'dost') return { ok: false, status: 400, error: 'Siz allaqachon do‘stsiz' }
  if (holat.holat === 'yuborilgan') {
    return { ok: true, holat: 'yuborilgan', sorovId: holat.sorovId, allaqachon: true }
  }
  if (holat.holat === 'yoq' && tozala(target.privacySettings).profil === 'hech-kim') {
    return { ok: false, status: 403, error: 'Bu foydalanuvchi do‘stlik takliflarini yopgan' }
  }

  // Qarama-qarshi kutilayotgan so‘rov bo‘lsa — avtomatik do‘stlashamiz
  if (holat.holat === 'kelgan' && holat.sorovId) {
    const [u1, u2] = tartibJuft(senderId, target.id)
    await prisma.$transaction(async (tx) => {
      await tx.friendRequest.updateMany({
        where: { id: holat.sorovId, receiverId: senderId, status: 'pending' },
        data: { status: 'accepted' },
      })
      await tx.friendship.upsert({
        where: { user1Id_user2Id: { user1Id: u1, user2Id: u2 } },
        create: { user1Id: u1, user2Id: u2 },
        update: {},
      })
    }, TX_OPTS)

    if (target.telegramUlanish?.chatId && target.telegramUlanish?.xabarlar === true) {
      telegramYubor(
        target.telegramUlanish.chatId,
        `<b>${tgHimoyala(ismQisqa(sender))}</b> do‘stlik taklifingizni qabul qildi. Endi Do‘stlar reytingida birga bellashishingiz mumkin.`,
        { havolalar: [{ matn: 'Do‘stlarni ochish', webAppUrl: `${SAYT}/tg?tab=profil` }] },
      ).catch(() => {})
    }
    return { ok: true, holat: 'dost', avtoQabul: true, sorovId: null }
  }

  const req = await prisma.friendRequest.upsert({
    where: { senderId_receiverId: { senderId, receiverId: target.id } },
    create: { senderId, receiverId: target.id, status: 'pending' },
    update: { status: 'pending', createdAt: new Date() },
    select: { id: true },
  })

  if (target.telegramUlanish?.chatId && target.telegramUlanish?.xabarlar === true) {
    telegramYubor(
      target.telegramUlanish.chatId,
      `<b>${tgHimoyala(ismQisqa(sender))}</b> sizga Kimyo Arena do‘stlik taklifini yubordi.`,
      { havolalar: [{ matn: 'Taklifni ko‘rish', webAppUrl: `${SAYT}/tg?tab=profil` }] },
    ).catch(() => {})
  }

  return { ok: true, holat: 'yuborilgan', sorovId: req.id, avtoQabul: false }
}

/**
 * Kelgan/yuborilgan so‘rovga javob: 'qabul' | 'rad' | 'bekor'.
 */
export async function dostSorovJavob(userId, sorovId, amal) {
  const id = String(sorovId || '').trim()
  if (!id || id.length > 64) return { ok: false, status: 400, error: 'So‘rov kodi noto‘g‘ri' }
  if (!['qabul', 'rad', 'bekor'].includes(amal)) {
    return { ok: false, status: 400, error: 'Amal noto‘g‘ri' }
  }

  const req = await prisma.friendRequest.findUnique({
    where: { id },
    select: {
      id: true,
      senderId: true,
      receiverId: true,
      status: true,
      sender: {
        select: {
          id: true,
          fullName: true,
          username: true,
          telegramUlanish: { select: { chatId: true, xabarlar: true } },
        },
      },
      receiver: {
        select: { id: true, fullName: true, username: true },
      },
    },
  })

  if (!req) return { ok: false, status: 404, error: 'So‘rov topilmadi' }
  if (req.status !== 'pending') {
    return { ok: false, status: 400, error: 'So‘rov allaqachon ko‘rib chiqilgan' }
  }

  if (amal === 'bekor') {
    if (req.senderId !== userId) return { ok: false, status: 403, error: 'Ruxsat yo‘q' }
    await prisma.friendRequest.delete({ where: { id } })
    return { ok: true, holat: 'yoq' }
  }

  if (req.receiverId !== userId) return { ok: false, status: 403, error: 'Ruxsat yo‘q' }

  if (amal === 'rad') {
    await prisma.friendRequest.update({ where: { id }, data: { status: 'rejected' } })
    return { ok: true, holat: 'yoq' }
  }

  // amal === 'qabul'
  const blok = await prisma.userBlock.findFirst({
    where: {
      OR: [
        { blockerId: req.senderId, blockedId: userId },
        { blockerId: userId, blockedId: req.senderId },
      ],
    },
    select: { id: true },
  })
  if (blok) return { ok: false, status: 403, error: 'Bu foydalanuvchi bilan do‘stlashib bo‘lmaydi' }

  const [u1, u2] = tartibJuft(req.senderId, userId)
  const qabulQilindi = await prisma.$transaction(async (tx) => {
    const upd = await tx.friendRequest.updateMany({
      where: { id, receiverId: userId, status: 'pending' },
      data: { status: 'accepted' },
    })
    if (upd.count !== 1) return false
    await tx.friendship.upsert({
      where: { user1Id_user2Id: { user1Id: u1, user2Id: u2 } },
      create: { user1Id: u1, user2Id: u2 },
      update: {},
    })
    return true
  }, TX_OPTS)

  if (!qabulQilindi) {
    return { ok: false, status: 400, error: 'So‘rov allaqachon ko‘rib chiqilgan' }
  }

  const tg = req.sender?.telegramUlanish
  if (tg?.chatId && tg?.xabarlar === true) {
    telegramYubor(
      tg.chatId,
      `<b>${tgHimoyala(ismQisqa(req.receiver))}</b> do‘stlik taklifingizni qabul qildi. Endi Do‘stlar reytingida birga bellashishingiz mumkin.`,
      { havolalar: [{ matn: 'Do‘stlarni ochish', webAppUrl: `${SAYT}/tg?tab=profil` }] },
    ).catch(() => {})
  }

  return { ok: true, holat: 'dost' }
}

/**
 * Do‘stlikni uzish (unfriend) — ikkala yo‘nalishdagi bog‘lanish va so‘rovlarni tozalaydi.
 */
export async function dostniOchir(userId, targetParam) {
  const param = String(targetParam || '').trim()
  if (!param || param.length > 64) return { ok: false, status: 400, error: 'Foydalanuvchi ID noto‘g‘ri' }

  const target = await prisma.user.findFirst({
    where: { OR: [{ userId: param }, { id: param }] },
    select: { id: true },
  })
  if (!target || target.id === userId) {
    return { ok: false, status: 404, error: 'Do‘st topilmadi' }
  }

  const removed = await prisma.$transaction(async (tx) => {
    const r = await tx.friendship.deleteMany({
      where: {
        OR: [
          { user1Id: userId, user2Id: target.id },
          { user1Id: target.id, user2Id: userId },
        ],
      },
    })
    await tx.friendRequest.deleteMany({
      where: {
        OR: [
          { senderId: userId, receiverId: target.id },
          { senderId: target.id, receiverId: userId },
        ],
      },
    })
    return r.count
  }, TX_OPTS)

  if (removed === 0) return { ok: false, status: 404, error: 'Do‘stlik topilmadi' }
  return { ok: true, holat: 'yoq' }
}

/**
 * Referal tasdiqlanganda taklif qiluvchi va yangi do‘stni avtomatik do‘st qiladi (blok yo‘q bo‘lsa).
 */
export async function referalDostQil(tx, userA, userB) {
  if (!userA || !userB || userA === userB) return false
  if (typeof tx?.userBlock?.findFirst !== 'function' || typeof tx?.friendship?.upsert !== 'function') {
    return false
  }
  const blok = await tx.userBlock.findFirst({
    where: {
      OR: [
        { blockerId: userA, blockedId: userB },
        { blockerId: userB, blockedId: userA },
      ],
    },
    select: { id: true },
  })
  if (blok) return false
  const [user1Id, user2Id] = tartibJuft(userA, userB)
  await tx.friendship.upsert({
    where: { user1Id_user2Id: { user1Id, user2Id } },
    create: { user1Id, user2Id },
    update: {},
  })
  return true
}
