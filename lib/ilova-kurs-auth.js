// lib/ilova-kurs-auth.js
// JDA Kimyo Ilova (/ilova/kurs) uchun parolsiz Telegram/Email-OTP kirish va
// ilova ichida yangi foydalanuvchi yaratish (ro'yxatdan o'tish) yordamchilari.
import bcrypt from 'bcryptjs'
import { randomBytes, randomInt } from 'node:crypto'
import { prisma } from './prisma'
import { telegramYubor, tgHimoyala } from './telegram'
import { DEFAULT_ROLE, SELF_REGISTER_ROLES, isAdminRole } from './roles'
import {
  emailniTekshir,
  PAROL_MAX,
  PAROL_MIN,
  parolniTekshir,
  tozaIsmTekshir,
  usernameTekshir,
} from './auth-tekshiruv'
import { mijozKalitMosmi } from './auth-mijoz-kalit'
import { kodYuboroq } from './email-tasdiq'
import { pochtaSozlanganmi } from './pochta'

export function botUsernameOl() {
  const raw = process.env.TELEGRAM_BOT_USERNAME || 'jdakimyouzbot'
  return String(raw)
    .replace(/^https?:\/\/t\.me\//i, '')
    .replace(/^@/, '')
    .trim()
    .toLowerCase()
}

export async function yangiUserIdTop(db = prisma) {
  for (let i = 0; i < 20; i += 1) {
    const nomzod = String(randomInt(100000000, 1000000000))
    const bor = await db.user.findUnique({ where: { userId: nomzod }, select: { id: true } })
    if (!bor) return nomzod
  }
  return String(Date.now()).slice(-9)
}

async function noyobUsernameTop(db, tgUsername, ism, chatId) {
  const xom = (tgUsername || ism || '').toLowerCase().replace(/[^a-z0-9_]/g, '')
  const asos = (xom.length >= 3 ? xom : `tg_${String(chatId).slice(-6)}`).slice(0, 15)

  let nomzod = asos
  for (let i = 0; i < 8; i += 1) {
    const bor = await db.user.findFirst({
      where: { username: { equals: nomzod, mode: 'insensitive' } },
      select: { id: true },
    })
    if (!bor) return nomzod
    nomzod = `${asos.slice(0, 12)}_${randomInt(100, 999)}`
  }
  return `tg_${String(chatId).slice(-8)}_${randomInt(10, 99)}`
}

/**
 * Tasdiqlangan bir martalik tokenni NextAuth JWT sessiyasiga almashtiradi.
 * Agar yozuvda `mijozXesh` (HttpOnly cookie) bog'langan bo'lsa, faqat o'sha
 * brauzer/mijoz tokenni almashtira oladi (K-3 QRLjacking himoyasi).
 */
export async function ilovaTokenniAlmashtir(rawToken, mijozKalit = null) {
  if (typeof rawToken !== 'string') return null
  const token = rawToken.trim()
  if (token.length < 10 || token.length > 128) return null

  return prisma.$transaction(
    async (tx) => {
      const oldin = await tx.ilovaKirishKod.findUnique({
        where: { token },
        select: { userId: true, mijozXesh: true, turi: true },
      })
      if (!oldin?.userId) return null
      if (!mijozKalitMosmi(oldin.mijozXesh, mijozKalit)) {
        return null
      }

      const claimed = await tx.ilovaKirishKod.updateMany({
        where: {
          token,
          holat: 'tasdiqlangan',
          tugashVaqti: { gt: new Date() },
          userId: { not: null },
        },
        data: { holat: 'ishlatilgan' },
      })
      if (claimed.count !== 1) return null

      const user = await tx.user.findUnique({
        where: { id: oldin.userId },
        select: {
          id: true,
          userId: true,
          username: true,
          email: true,
          fullName: true,
          avatar: true,
          role: true,
          isTeacher: true,
          isVerified: true,
          isBanned: true,
          password: true,
          sessiyaVersiya: true,
        },
      })
      if (!user || user.isBanned) return null
      if (oldin.turi === 'telegram' && isAdminRole(user.role)) return null
      return user
    },
    { maxWait: 10000, timeout: 15000 },
  )
}

/**
 * K-2 himoyasi: `/start ilova_<token>` kelganda darhol tasdiqlamasdan,
 * foydalanuvchiga so'rovchi qurilma/IP ni ko'rsatib inline tasdiq tugmalarini yuboradi.
 */
export async function ilovaTelegramTaklifYubor({ chatId, token, username = null, ism = null }) {
  const tozaChatId = String(chatId || '').trim()
  if (!tozaChatId) return { ok: false, sabab: 'chat_yoq' }
  const tozaToken = String(token || '').trim()
  const yozuv = tozaToken
    ? await prisma.ilovaKirishKod.findUnique({ where: { token: tozaToken } })
    : null

  if (!yozuv || yozuv.turi !== 'telegram' || yozuv.holat !== 'kutilmoqda' || yozuv.tugashVaqti <= new Date()) {
    return telegramYubor(
      tozaChatId,
      '⚠️ Bu kirish havolasi eskirgan yoki ishlatilgan.\n\nJDA Kimyo ilovasiga qaytib tugmani qaytadan bosing.',
      { klaviatura: true },
    )
  }

  const ulangan = await prisma.telegramUlanish.findUnique({
    where: { chatId: tozaChatId },
    include: { user: { select: { id: true, username: true, fullName: true, isBanned: true, role: true } } },
  })
  if (ulangan?.user?.isBanned) {
    await prisma.ilovaKirishKod.updateMany({
      where: { id: yozuv.id, holat: 'kutilmoqda' },
      data: { holat: 'bekor' },
    })
    return telegramYubor(tozaChatId, '⛔ Ushbu hisob bloklangan. Kirish rad etildi.', { klaviatura: true })
  }
  if (ulangan?.user && isAdminRole(ulangan.user.role)) {
    await prisma.ilovaKirishKod.updateMany({
      where: { id: yozuv.id, holat: 'kutilmoqda' },
      data: { holat: 'bekor' },
    })
    return telegramYubor(
      tozaChatId,
      '🔒 Admin va moderator hisoblari uchun Telegram orqali parolsiz kirish o‘chirilgan.\n\nIltimos, JDA Kimyo ilovasida email va parol orqali kiring.',
      { klaviatura: true },
    )
  }

  const qurilmaQator = yozuv.qurilma
    ? `\n🖥 Qurilma: <b>${tgHimoyala(yozuv.qurilma)}</b>`
    : ''
  const hisobQator = ulangan?.user
    ? `\n👤 Hisob: <b>${tgHimoyala(ulangan.user.fullName || ulangan.user.username)}</b> (@${tgHimoyala(ulangan.user.username)})`
    : `\n🆕 Yangi hisob avtomatik ochiladi (${tgHimoyala(ism || username || 'O‘quvchi')})`

  return telegramYubor(
    tozaChatId,
    `🔐 <b>JDA Kimyo ilovasiga kirish so‘rovi</b>${hisobQator}${qurilmaQator}\n\n` +
      'Agar bu kirishni siz boshlagan bo‘lsangiz, tasdiqlang. Begona havola bo‘lsa, <b>Bekor qilish</b>ni bosing.',
    {
      reply_markup: {
        inline_keyboard: [
          [
            { text: '✅ Kirishga ruxsat berish', callback_data: `sayt:ilova_kirish:ok:${tozaToken}` },
          ],
          [
            { text: '❌ Bekor qilish', callback_data: `sayt:ilova_kirish:no:${tozaToken}` },
          ],
        ],
      },
    },
  )
}

/**
 * Foydalanuvchi Telegramda «Bekor qilish» tugmasini bosganda tokenni bekor qiladi.
 */
export async function ilovaTelegramBekorQil({ chatId, token }) {
  const tozaToken = String(token || '').trim()
  if (!tozaToken) return { ok: false }
  const res = await prisma.ilovaKirishKod.updateMany({
    where: { token: tozaToken, turi: 'telegram', holat: 'kutilmoqda' },
    data: { holat: 'bekor', chatId: chatId ? String(chatId) : undefined },
  })
  return { ok: res.count > 0 }
}

/**
 * Telegram bot `/start ilova_<token>` kelganda foydalanuvchini aniqlaydi
 * (bor bo'lsa ulaydi, yangi bo'lsa avtomatik profil ochadi) va tokenni tasdiqlaydi.
 */
export async function ilovaTelegramTasdiqla({ chatId, token, username = null, ism = null }) {
  const tozaChatId = String(chatId || '').trim()
  if (!tozaChatId) return { ok: false, sabab: 'chat_yoq' }
  const tozaToken = String(token || '').trim()
  const yozuv = tozaToken
    ? await prisma.ilovaKirishKod.findUnique({ where: { token: tozaToken } })
    : null

  if (!yozuv || yozuv.turi !== 'telegram' || yozuv.holat !== 'kutilmoqda' || yozuv.tugashVaqti <= new Date()) {
    return telegramYubor(
      tozaChatId,
      '⚠️ Bu kirish havolasi eskirgan yoki ishlatilgan.\n\nJDA Kimyo ilovasiga qaytib tugmani qaytadan bosing.',
      { klaviatura: true },
    )
  }

  let yangiProfilmi = false
  let natijaUser = null
  // CPU-og'ir bcrypt.hash ni DB tranzaksiya ochishdan oldin hisoblaymiz (Neon pool band qolmasin)
  const tayyorParolHash = await bcrypt.hash(randomBytes(24).toString('hex'), 10)

  let holatNatija
  try {
    holatNatija = await prisma.$transaction(async (tx) => {
    // 1. Tokenni tranzaksiya ichida atomar band qilamiz (TOCTOU va qayta ishlatishga qarshi)
    const band = await tx.ilovaKirishKod.updateMany({
      where: {
        id: yozuv.id,
        turi: 'telegram',
        holat: 'kutilmoqda',
        tugashVaqti: { gt: new Date() },
      },
      data: { holat: 'jarayonda' },
    })
    if (band.count !== 1) {
      return { ok: false, sabab: 'eskirgan' }
    }

    const ulangan = await tx.telegramUlanish.findUnique({
      where: { chatId: tozaChatId },
      include: {
        user: {
          select: { id: true, username: true, fullName: true, isBanned: true, role: true },
        },
      },
    })

    if (ulangan?.user) {
      if (ulangan.user.isBanned) {
        await tx.ilovaKirishKod.update({
          where: { id: yozuv.id },
          data: { holat: 'bekor' },
        })
        return { ok: false, sabab: 'bloklangan' }
      }
      if (isAdminRole(ulangan.user.role)) {
        await tx.ilovaKirishKod.update({
          where: { id: yozuv.id },
          data: { holat: 'bekor' },
        })
        return { ok: false, sabab: 'admin_blok' }
      }
      natijaUser = ulangan.user
      if ((username && username !== ulangan.username) || ulangan.xabarlar === false) {
        await tx.telegramUlanish.update({
          where: { chatId: tozaChatId },
          data: {
            ...(username ? { username } : {}),
            xabarlar: true,
          },
        }).catch(() => {})
      }
      await tx.ilovaKirishKod.update({
        where: { id: yozuv.id },
        data: {
          holat: 'tasdiqlangan',
          userId: ulangan.user.id,
          chatId: tozaChatId,
          tgUsername: username,
          tgIsm: ism,
        },
      })
      return { ok: true }
    }

    // Avval Telegram orqali ochilib, keyin vaqtincha uzilgan hisob bo'lsa, takror ikkinchi hisob ochmaymiz
    const syntheticEmail = `tg_${tozaChatId}@telegram.jdakimyo.uz`
    const borSynthetic = await tx.user.findUnique({
      where: { email: syntheticEmail },
      select: {
        id: true,
        username: true,
        fullName: true,
        role: true,
        isBanned: true,
        emailVerified: true,
        telegramUlanish: { select: { chatId: true } },
      },
    })

    const xavfsizSynthetic =
      borSynthetic &&
      Boolean(borSynthetic.emailVerified) &&
      (!borSynthetic.telegramUlanish || borSynthetic.telegramUlanish.chatId === tozaChatId)
    if (xavfsizSynthetic) {
      if (borSynthetic.isBanned) {
        await tx.ilovaKirishKod.update({ where: { id: yozuv.id }, data: { holat: 'bekor' } })
        return { ok: false, sabab: 'bloklangan' }
      }
      if (isAdminRole(borSynthetic.role)) {
        await tx.ilovaKirishKod.update({ where: { id: yozuv.id }, data: { holat: 'bekor' } })
        return { ok: false, sabab: 'admin_blok' }
      }
      natijaUser = borSynthetic
      await tx.telegramUlanish.upsert({
        where: { userId: borSynthetic.id },
        create: { userId: borSynthetic.id, chatId: tozaChatId, username, xabarlar: true },
        update: { chatId: tozaChatId, username, xabarlar: true },
      })
    } else {
      yangiProfilmi = true
      const uniqueEmail = borSynthetic
        ? `tg_${tozaChatId}_${randomBytes(4).toString('hex')}@telegram.jdakimyo.uz`
        : syntheticEmail
      const tayyorUsername = await noyobUsernameTop(tx, username, ism, tozaChatId)
      const userId9 = await yangiUserIdTop(tx)
      const tasodifiyParol = tayyorParolHash
      const tozaIsm = (ism || username || 'Telegram O‘quvchi').trim().slice(0, 80)

      natijaUser = await tx.user.create({
        data: {
          userId: userId9,
          username: tayyorUsername,
          email: uniqueEmail,
          password: tasodifiyParol,
          parolOrnatilgan: false,
          fullName: tozaIsm,
          role: DEFAULT_ROLE,
          emailVerified: new Date(),
        },
        select: { id: true, username: true, fullName: true },
      })

      await tx.telegramUlanish.create({
        data: {
          userId: natijaUser.id,
          chatId: tozaChatId,
          username,
          xabarlar: true,
        },
      })
    }

    await tx.ilovaKirishKod.update({
      where: { id: yozuv.id },
      data: {
        holat: 'tasdiqlangan',
        userId: natijaUser.id,
        chatId: tozaChatId,
        tgUsername: username,
        tgIsm: ism,
      },
    })
    return { ok: true }
    })
  } catch (err) {
    if (err?.code === 'P2002') {
      return telegramYubor(
        tozaChatId,
        '⚠️ Kirish so‘rovi parallel ravishda qayta ishlandi. Iltimos, JDA Kimyo ilovasiga qayting.',
        { klaviatura: true },
      )
    }
    throw err
  }

  if (!holatNatija.ok) {
    if (holatNatija.sabab === 'eskirgan') {
      return telegramYubor(
        tozaChatId,
        '⚠️ Bu kirish havolasi allaqachon ishlatilgan yoki eskirgan. JDA Kimyo ilovasiga qaytib qaytadan urinib ko‘ring.',
        { klaviatura: true },
      )
    }
    if (holatNatija.sabab === 'admin_blok') {
      return telegramYubor(
        tozaChatId,
        '🔒 Admin va moderator hisoblari uchun Telegram orqali parolsiz kirish o‘chirilgan.\n\nIltimos, JDA Kimyo ilovasida email va parol orqali kiring.',
        { klaviatura: true },
      )
    }
    return telegramYubor(tozaChatId, '⛔ Ushbu hisob bloklangan yoki bog‘lash rad etildi.', { klaviatura: true })
  }

  const salomIsm = tgHimoyala(natijaUser.fullName || natijaUser.username)
  const qoshimcha = yangiProfilmi
    ? `🆕 Siz uchun <b>@${tgHimoyala(natijaUser.username)}</b> profili avtomatik ochildi!\n\n`
    : `👤 Profil: <b>${salomIsm}</b> (@${tgHimoyala(natijaUser.username)})\n\n`

  return telegramYubor(
    tozaChatId,
    `✅ <b>JDA Kimyo ilovasiga kirish tasdiqlandi!</b>\n\n${qoshimcha}` +
      'Endi JDA Kimyo ilovasiga qayting — asosiy sahifa avtomatik ochiladi.',
    { klaviatura: true },
  )
}

/**
 * Ilova ichidan oddiy ro'yxatdan o'tish — yangi User yaratadi va avto-kirish tokeni qaytaradi.
 */
export async function ilovaRoyxatdanOt({ fullName, username, email, password, role, mijozXesh = null }) {
  const ismTek = tozaIsmTekshir(fullName)
  if (!ismTek.ok) {
    return { ok: false, xato: ismTek.xato, status: 400 }
  }
  const tozaIsm = ismTek.qiymat

  const userTek = usernameTekshir(username)
  if (!userTek.ok) {
    return { ok: false, xato: userTek.xato, status: 400 }
  }
  const tozaUsername = userTek.qiymat

  const emailNatija = emailniTekshir(email)
  if (!emailNatija.ok) {
    return { ok: false, xato: emailNatija.xato, status: 400 }
  }
  const tozaEmail = emailNatija.email
  if (tozaEmail.endsWith('@telegram.jdakimyo.uz')) {
    return { ok: false, xato: 'Tizim Telegram domenidan ro‘yxatdan o‘tish taqiqlangan.', status: 400 }
  }

  const parolTek = parolniTekshir(password)
  if (!parolTek.ok) {
    return { ok: false, xato: parolTek.xato, status: 400 }
  }

  const [bandUser, bandEmail] = await Promise.all([
    prisma.user.findFirst({
      where: { username: { equals: tozaUsername, mode: 'insensitive' } },
      select: { id: true },
    }),
    prisma.user.findFirst({
      where: { email: { equals: tozaEmail, mode: 'insensitive' } },
      select: { id: true },
    }),
  ])

  if (bandUser) return { ok: false, xato: 'Bu username allaqachon band.', status: 400 }
  if (bandEmail) return { ok: false, xato: 'Bu email bilan hisob ochilgan. Kirish bo‘limidan foydalaning.', status: 400 }

  const hashedPassword = await bcrypt.hash(password, 12)
  const safeRole = SELF_REGISTER_ROLES.includes(role) ? role : DEFAULT_ROLE
  const kirishToken = randomBytes(18).toString('hex')

  let user
  for (let urinish = 0; urinish < 4; urinish += 1) {
    const userId9 = await yangiUserIdTop()
    try {
      user = await prisma.$transaction(
        async (tx) => {
          const created = await tx.user.create({
            data: {
              userId: userId9,
              username: tozaUsername,
              email: tozaEmail,
              password: hashedPassword,
              parolOrnatilgan: true,
              fullName: tozaIsm,
              role: safeRole,
              emailVerified: null,
            },
            select: { id: true, username: true, email: true, fullName: true },
          })

          await tx.ilovaKirishKod.create({
            data: {
              token: kirishToken,
              mijozXesh: mijozXesh || null,
              turi: 'email',
              holat: 'tasdiqlangan',
              email: tozaEmail,
              userId: created.id,
              tugashVaqti: new Date(Date.now() + 5 * 60 * 1000),
            },
          })

          return created
        },
        { maxWait: 10000, timeout: 15000 },
      )
      break
    } catch (err) {
      if (err?.code === 'P2002') {
        const target = Array.isArray(err.meta?.target) ? err.meta.target.join(',') : String(err.meta?.target || '')
        if (target.includes('userId') && urinish < 3) {
          continue
        }
        return { ok: false, xato: 'Bu username yoki email allaqachon band.', status: 400 }
      }
      throw err
    }
  }

  if (!user) {
    return { ok: false, xato: 'Ro‘yxatdan o‘tishda vaqtinchalik xatolik. Qayta urinib ko‘ring.', status: 500 }
  }

  // Y-1: Ilova registratsiyasida ham email tasdiqlash kodini yuboramiz
  let tasdiqYuborildi = false
  if (pochtaSozlanganmi()) {
    try {
      const xatNatija = await kodYuboroq(user)
      tasdiqYuborildi = Boolean(xatNatija?.yuborildi)
    } catch (e) {
      console.error('[ilovaRoyxatdanOt email tasdiq]', e?.message || e)
    }
  }

  return { ok: true, user, token: kirishToken, tasdiqKerak: true, tasdiqYuborildi }
}
