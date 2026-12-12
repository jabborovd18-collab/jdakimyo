// lib/ilova-kurs-auth.js
// JDA Kimyo Ilova (/ilova/kurs) uchun parolsiz Telegram/Email-OTP kirish va
// ilova ichida yangi foydalanuvchi yaratish (ro'yxatdan o'tish) yordamchilari.
import bcrypt from 'bcryptjs'
import { randomBytes, randomInt } from 'node:crypto'
import { prisma } from './prisma'
import { telegramYubor, tgHimoyala } from './telegram'
import { DEFAULT_ROLE, SELF_REGISTER_ROLES } from './roles'
import { emailniTekshir, PAROL_MAX, PAROL_MIN, USERNAME_PATTERN } from './auth-tekshiruv'

const SAYT = 'https://www.jdakimyo.uz'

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
 */
export async function ilovaTokenniAlmashtir(rawToken) {
  if (typeof rawToken !== 'string') return null
  const token = rawToken.trim()
  if (token.length < 10 || token.length > 128) return null

  return prisma.$transaction(
    async (tx) => {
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

      const yozuv = await tx.ilovaKirishKod.findUnique({
        where: { token },
        select: { userId: true },
      })
      if (!yozuv?.userId) return null

      const user = await tx.user.findUnique({
        where: { id: yozuv.userId },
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
        },
      })
      if (!user || user.isBanned) return null
      return user
    },
    { maxWait: 10000, timeout: 15000 },
  )
}

/**
 * Telegram bot `/start ilova_<token>` kelganda foydalanuvchini aniqlaydi
 * (bor bo'lsa ulaydi, yangi bo'lsa avtomatik profil ochadi) va tokenni tasdiqlaydi.
 */
export async function ilovaTelegramTasdiqla({ chatId, token, username = null, ism = null }) {
  const tozaToken = String(token || '').trim()
  const yozuv = tozaToken
    ? await prisma.ilovaKirishKod.findUnique({ where: { token: tozaToken } })
    : null

  if (!yozuv || yozuv.turi !== 'telegram' || yozuv.holat !== 'kutilmoqda' || yozuv.tugashVaqti <= new Date()) {
    return telegramYubor(
      chatId,
      '⚠️ Bu kirish havolasi eskirgan yoki ishlatilgan.\n\nJDA Kimyo ilovasiga qaytib tugmani qaytadan bosing.',
      { havola: { matn: '📱 Ilovani ochish', url: `${SAYT}/ilova/kurs` }, klaviatura: true },
    )
  }

  let yangiProfilmi = false
  let natijaUser = null

  const holatNatija = await prisma.$transaction(async (tx) => {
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
      where: { chatId },
      include: {
        user: {
          select: { id: true, username: true, fullName: true, isBanned: true },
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
      natijaUser = ulangan.user
      await tx.ilovaKirishKod.update({
        where: { id: yozuv.id },
        data: {
          holat: 'tasdiqlangan',
          userId: ulangan.user.id,
          chatId,
          tgUsername: username,
          tgIsm: ism,
        },
      })
      return { ok: true }
    }

    // Yangi Telegram foydalanuvchi uchun avtomatik JDA Kimyo hisobi yaratish
    yangiProfilmi = true
    const syntheticEmail = `tg_${chatId}@telegram.jdakimyo.uz`
    const borSynthetic = await tx.user.findUnique({
      where: { email: syntheticEmail },
      select: {
        id: true,
        username: true,
        fullName: true,
        isBanned: true,
        telegramUlanish: { select: { chatId: true } },
      },
    })

    const xavfsizSynthetic =
      borSynthetic && borSynthetic.telegramUlanish?.chatId === String(chatId)
    if (xavfsizSynthetic) {
      if (borSynthetic.isBanned) {
        await tx.ilovaKirishKod.update({ where: { id: yozuv.id }, data: { holat: 'bekor' } })
        return { ok: false, sabab: 'bloklangan' }
      }
      natijaUser = borSynthetic
      await tx.telegramUlanish.upsert({
        where: { userId: borSynthetic.id },
        create: { userId: borSynthetic.id, chatId, username, xabarlar: true },
        update: { chatId, username, xabarlar: true },
      })
    } else {
      const uniqueEmail = borSynthetic
        ? `tg_${chatId}_${randomBytes(4).toString('hex')}@telegram.jdakimyo.uz`
        : syntheticEmail
      const tayyorUsername = await noyobUsernameTop(tx, username, ism, chatId)
      const userId9 = await yangiUserIdTop(tx)
      const tasodifiyParol = await bcrypt.hash(randomBytes(24).toString('hex'), 10)
      const tozaIsm = (ism || username || 'Telegram O‘quvchi').trim().slice(0, 80)

      natijaUser = await tx.user.create({
        data: {
          userId: userId9,
          username: tayyorUsername,
          email: uniqueEmail,
          password: tasodifiyParol,
          fullName: tozaIsm,
          role: DEFAULT_ROLE,
          emailVerified: new Date(),
        },
        select: { id: true, username: true, fullName: true },
      })

      await tx.telegramUlanish.create({
        data: {
          userId: natijaUser.id,
          chatId,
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
        chatId,
        tgUsername: username,
        tgIsm: ism,
      },
    })
    return { ok: true }
  })

  if (!holatNatija.ok) {
    if (holatNatija.sabab === 'eskirgan') {
      return telegramYubor(
        chatId,
        '⚠️ Bu kirish havolasi allaqachon ishlatilgan yoki eskirgan. Ilovaga qaytib qaytadan urinib ko‘ring.',
        { havola: { matn: '📱 Ilovani ochish', url: `${SAYT}/ilova/kurs` }, klaviatura: true },
      )
    }
    return telegramYubor(chatId, '⛔ Ushbu hisob bloklangan yoki bog‘lash rad etildi.', { klaviatura: true })
  }

  const salomIsm = tgHimoyala(natijaUser.fullName || natijaUser.username)
  const qoshimcha = yangiProfilmi
    ? `🆕 Siz uchun <b>@${tgHimoyala(natijaUser.username)}</b> profili avtomatik ochildi!\n\n`
    : `👤 Profil: <b>${salomIsm}</b> (@${tgHimoyala(natijaUser.username)})\n\n`

  return telegramYubor(
    chatId,
    `✅ <b>JDA Kimyo ilovasiga kirish tasdiqlandi!</b>\n\n${qoshimcha}` +
      'Ochiq turgan JDA Kimyo oynasiga (yoki ilovaga) qayting — asosiy sahifa avtomatik ochiladi.',
    {
      havola: { matn: '📱 Ilovaga qaytish', url: `${SAYT}/ilova/kurs` },
    },
  )
}

/**
 * Ilova ichidan oddiy ro'yxatdan o'tish — yangi User yaratadi va avto-kirish tokeni qaytaradi.
 */
export async function ilovaRoyxatdanOt({ fullName, username, email, password, role }) {
  const tozaIsm = String(fullName || '').trim().slice(0, 80)
  const tozaUsername = String(username || '').trim()
  const tozaEmail = String(email || '').trim().toLowerCase()
  const emailNatija = emailniTekshir(tozaEmail)

  if (tozaIsm.length < 2) {
    return { ok: false, xato: 'Ism-familiyangiz kamida 2 ta belgi bo‘lsin.', status: 400 }
  }
  if (!USERNAME_PATTERN.test(tozaUsername)) {
    return {
      ok: false,
      xato: 'Username 3–30 ta belgi (kichik lotin harf, raqam, . va _) bo‘lishi kerak.',
      status: 400,
    }
  }
  if (!emailNatija.ok) {
    return { ok: false, xato: emailNatija.xato, status: 400 }
  }
  if (tozaEmail.endsWith('@telegram.jdakimyo.uz')) {
    return { ok: false, xato: 'Tizim Telegram domenidan ro‘yxatdan o‘tish taqiqlangan.', status: 400 }
  }
  if (typeof password !== 'string' || password.length < PAROL_MIN || password.length > PAROL_MAX) {
    return {
      ok: false,
      xato: `Parol ${PAROL_MIN} dan ${PAROL_MAX} tagacha belgidan iborat bo‘lsin.`,
      status: 400,
    }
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

  const hashedPassword = await bcrypt.hash(password, 10)
  const userId9 = await yangiUserIdTop()
  const safeRole = SELF_REGISTER_ROLES.includes(role) ? role : DEFAULT_ROLE
  const kirishToken = randomBytes(18).toString('hex')

  let user
  try {
    user = await prisma.$transaction(
      async (tx) => {
        const created = await tx.user.create({
          data: {
            userId: userId9,
            username: tozaUsername,
            email: tozaEmail,
            password: hashedPassword,
            fullName: tozaIsm,
            role: safeRole,
            emailVerified: null,
          },
          select: { id: true, username: true, email: true, fullName: true },
        })

        await tx.ilovaKirishKod.create({
          data: {
            token: kirishToken,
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
  } catch (err) {
    if (err?.code === 'P2002') {
      return { ok: false, xato: 'Bu username yoki email allaqachon band.', status: 400 }
    }
    throw err
  }

  return { ok: true, user, token: kirishToken }
}
