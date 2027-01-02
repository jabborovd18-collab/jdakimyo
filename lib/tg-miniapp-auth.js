// lib/tg-miniapp-auth.js
// Telegram Mini App (/tg) uchun initData HMAC-SHA256 kriptografik tekshiruvi
// va mavjud JDA Kimyo hisobi bilan parolsiz bog‘lash/ochish yordamchisi.
import crypto, { randomBytes, randomInt } from 'node:crypto'
import bcrypt from 'bcryptjs'
import { prisma } from './prisma'
import { vaqtBoyichaTeng } from './xavfsiz'
import { DEFAULT_ROLE } from './roles'
import { yangiUserIdTop } from './ilova-kurs-auth'

const STANDART_MAX_AGE_SEC = 3600 // 1 soat (uzoq o‘yin sessiyasida qayta yuklash xatosiz ishlashi uchun)

/**
 * Telegram WebApp `initData` satrini rasmiy HMAC-SHA256 algoritmi bilan tekshiradi.
 * @param {string} initDataRaw
 * @param {string} [botToken]
 * @param {{ maxAgeSec?: number, nowSec?: number }} [opts]
 */
export function tgInitDataTekshir(
  initDataRaw,
  botToken = process.env.TELEGRAM_BOT_TOKEN,
  { maxAgeSec = STANDART_MAX_AGE_SEC, nowSec = Math.floor(Date.now() / 1000) } = {},
) {
  if (typeof initDataRaw !== 'string' || !initDataRaw.trim()) {
    return { ok: false, error: 'Telegram ma’lumotlari topilmadi' }
  }
  if (!botToken || typeof botToken !== 'string') {
    return { ok: false, error: 'Bot token sozlanmagan' }
  }
  if (initDataRaw.length > 8192) {
    return { ok: false, error: 'Telegram ma’lumotlari juda katta' }
  }

  const params = new URLSearchParams(initDataRaw)
  const hash = params.get('hash') || ''
  if (!/^[a-f0-9]{64}$/i.test(hash)) {
    return { ok: false, error: 'Telegram imzosi yaroqsiz' }
  }

  const authDateRaw = params.get('auth_date')
  const authDate = Number(authDateRaw)
  if (!Number.isInteger(authDate) || authDate <= 0) {
    return { ok: false, error: 'Kirish vaqti noto‘g‘ri' }
  }
  if (nowSec - authDate > maxAgeSec) {
    return { ok: false, error: 'Telegram sessiyasi eskirgan. Mini App’ni qayta oching.' }
  }
  if (authDate > nowSec + 60) {
    return { ok: false, error: 'Kirish vaqti noto‘g‘ri' }
  }

  const juftlar = []
  for (const [k, v] of params.entries()) {
    if (k === 'hash') continue
    juftlar.push([k, v])
  }
  juftlar.sort(([a], [b]) => a.localeCompare(b))
  const dataCheckString = juftlar.map(([k, v]) => `${k}=${v}`).join('\n')

  const secretKey = crypto.createHmac('sha256', 'WebAppData').update(botToken).digest()
  const kutilganHash = crypto.createHmac('sha256', secretKey).update(dataCheckString).digest('hex')
  if (!vaqtBoyichaTeng(hash.toLowerCase(), kutilganHash)) {
    return { ok: false, error: 'Telegram imzosi mos kelmadi' }
  }

  let tgUser = null
  try {
    const userJson = params.get('user')
    tgUser = userJson ? JSON.parse(userJson) : null
  } catch {
    return { ok: false, error: 'Foydalanuvchi ma’lumoti o‘qilmadi' }
  }

  const tgNumericId = Number(tgUser?.id)
  if (!tgUser || !Number.isSafeInteger(tgNumericId) || tgNumericId <= 0 || tgNumericId > 9_999_999_999_999) {
    return { ok: false, error: 'Telegram ID topilmadi' }
  }

  return {
    ok: true,
    tgUser: {
      id: String(tgUser.id),
      username: typeof tgUser.username === 'string' ? tgUser.username.trim().slice(0, 64) : null,
      firstName: typeof tgUser.first_name === 'string' ? tgUser.first_name.trim().slice(0, 64) : '',
      lastName: typeof tgUser.last_name === 'string' ? tgUser.last_name.trim().slice(0, 64) : '',
      photoUrl: typeof tgUser.photo_url === 'string' && /^https:\/\//i.test(tgUser.photo_url) ? tgUser.photo_url : null,
    },
    startParam: String(params.get('start_param') || '').trim().slice(0, 128),
    authDate,
  }
}

async function noyobTmaUsernameTop(db, tgUsername, ism, chatId) {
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

const USER_TANLOV = {
  id: true,
  userId: true,
  username: true,
  email: true,
  fullName: true,
  avatar: true,
  role: true,
  isBanned: true,
  password: true,
  sessiyaVersiya: true,
}

/**
 * Telegram ID orqali mavjud JDA Kimyo hisobini topadi yoki 1 soniyada avtomatik yaratadi.
 * `lib/ilova-kurs-auth.js` bilan aynan bir xil `syntheticEmail` qoidasini ishlatadi.
 */
export async function tgFoydalanuvchiniTopYokiYarat(tgUser) {
  const chatId = String(tgUser?.id || '').trim()
  if (!chatId) return { ok: false, sabab: 'chat_yoq' }
  const username = tgUser.username || null
  const ism = [tgUser.firstName, tgUser.lastName].filter(Boolean).join(' ').trim() || username || 'Telegram O‘quvchi'

  const mavjudUlanish = await prisma.telegramUlanish.findUnique({
    where: { chatId },
    include: { user: { select: USER_TANLOV } },
  })
  if (mavjudUlanish?.user) {
    if (mavjudUlanish.user.isBanned) return { ok: false, sabab: 'bloklangan' }
    if ((username && username !== mavjudUlanish.username) || mavjudUlanish.xabarlar === false) {
      await prisma.telegramUlanish.update({
        where: { chatId },
        data: { ...(username ? { username } : {}), xabarlar: true },
      }).catch(() => {})
    }
    return { ok: true, user: mavjudUlanish.user, yangi: false }
  }

  // bcrypt.hash tranzaksiya tashqarisida — Neon pool band bo‘lmasin
  const tayyorParolHash = await bcrypt.hash(randomBytes(24).toString('hex'), 10)
  const syntheticEmail = `tg_${chatId}@telegram.jdakimyo.uz`

  try {
    const natija = await prisma.$transaction(async (tx) => {
      const borUlanish = await tx.telegramUlanish.findUnique({
        where: { chatId },
        include: { user: { select: USER_TANLOV } },
      })
      if (borUlanish?.user) {
        if (borUlanish.user.isBanned) return { ok: false, sabab: 'bloklangan' }
        return { ok: true, user: borUlanish.user, yangi: false }
      }

      const borSynthetic = await tx.user.findUnique({
        where: { email: syntheticEmail },
        select: {
          ...USER_TANLOV,
          emailVerified: true,
          telegramUlanish: { select: { chatId: true } },
        },
      })

      const xavfsizSynthetic =
        borSynthetic &&
        Boolean(borSynthetic.emailVerified) &&
        (!borSynthetic.telegramUlanish || borSynthetic.telegramUlanish.chatId === chatId)

      if (xavfsizSynthetic) {
        if (borSynthetic.isBanned) return { ok: false, sabab: 'bloklangan' }
        await tx.telegramUlanish.upsert({
          where: { userId: borSynthetic.id },
          create: { userId: borSynthetic.id, chatId, username, xabarlar: true },
          update: { chatId, username, xabarlar: true },
        })
        return { ok: true, user: borSynthetic, yangi: false }
      }

      const uniqueEmail = borSynthetic
        ? `tg_${chatId}_${randomBytes(4).toString('hex')}@telegram.jdakimyo.uz`
        : syntheticEmail
      const tayyorUsername = await noyobTmaUsernameTop(tx, username, ism, chatId)
      const userId9 = await yangiUserIdTop(tx)

      const user = await tx.user.create({
        data: {
          userId: userId9,
          username: tayyorUsername,
          email: uniqueEmail,
          password: tayyorParolHash,
          parolOrnatilgan: false,
          fullName: ism.slice(0, 80),
          avatar: tgUser.photoUrl || null,
          role: DEFAULT_ROLE,
          emailVerified: new Date(),
        },
        select: USER_TANLOV,
      })

      await tx.telegramUlanish.create({
        data: { userId: user.id, chatId, username, xabarlar: true },
      })

      return { ok: true, user, yangi: true }
    }, { maxWait: 10_000, timeout: 25_000 })

    return natija
  } catch (err) {
    // Parallel ikki /api/tg/auth so‘rovi bir vaqtda P2002 qilsa, mavjud yozuvni o‘qib qaytamiz
    if (err?.code === 'P2002') {
      const qayta = await prisma.telegramUlanish.findUnique({
        where: { chatId },
        include: { user: { select: USER_TANLOV } },
      })
      if (qayta?.user) {
        if (qayta.user.isBanned) return { ok: false, sabab: 'bloklangan' }
        return { ok: true, user: qayta.user, yangi: false }
      }
    }
    throw err
  }
}
