// lib/credentials.js
// Login tekshiruvining YAGONA joyi. Buni ikkita chaqiruvchi ishlatadi:
//   1) NextAuth authorize()          — veb sayt uchun (cookie sessiya)
//   2) /api/mobile/auth/login        — mobil ilova uchun (Bearer token)
// Ikkisi bir-biridan farq qilib qolmasligi uchun mantiq shu yerda saqlanadi.
import bcrypt from 'bcryptjs'
import { prisma } from './prisma'
import { chekloqniTekshir, urinishniQayd, kutishMatni } from './ip-cheklov'
import { profilLogYoz } from './profil-log.js'
import { PAROL_MAX } from './auth-tekshiruv'

const UMUMIY_XATO = 'Login yoki parol noto\'g\'ri'
const CHEGARA = 5
const TAQIQ_DAQIQA = 15
// Mavjud bo'lmagan foydalanuvchida ham vaqt farqini yashirish uchun doimiy soxta xesh
const SOXTA_BCRYPT_XESH = '$2a$10$CwTycUXWue0Thq9StjUM0uJ8h7l6w6sN0lL/2qE8Y2b2n8h1a4K5K'

function statusliXato(xabar, status = 401) {
  const err = new Error(xabar)
  err.status = status
  return err
}

/**
 * Noto'g'ri urinishni atomar oshiradi va chegaradan oshsa eksponensial muddatga to'sadi:
 * 5 xato -> 15 daq, 10 xato -> 30 daq, 15 xato -> 60 daq, 20+ -> 120 daq (max 2 soat).
 */
async function xatoniQayd(user) {
  try {
    const yangilangan = await prisma.user.update({
      where: { id: user.id },
      data: { kirishXatolari: { increment: 1 } },
      select: { kirishXatolari: true },
    })
    const soni = yangilangan?.kirishXatolari ?? (user.kirishXatolari || 0) + 1
    if (soni >= CHEGARA && soni % CHEGARA === 0) {
      const daraja = Math.min(3, Math.floor((soni - CHEGARA) / CHEGARA))
      const muddatDaqiqa = TAQIQ_DAQIQA * (2 ** daraja)
      await prisma.user.update({
        where: { id: user.id },
        data: { kirishTaqiqUntil: new Date(Date.now() + muddatDaqiqa * 60 * 1000) },
      })
    }
  } catch {
    // Yozib bo'lmasa kirishni to'xtatmaymiz
  }
}

export async function verifyCredentials(login, password, ip = null, meta = {}) {
  const userAgent = meta?.userAgent || null
  const manba = meta?.manba === 'mobil' ? 'mobil' : 'veb'

  if (typeof login !== 'string' || typeof password !== 'string') {
    throw statusliXato('Username (yoki email) va parol kiriting', 400)
  }

  const identifier = login.trim()
  if (!identifier || !password) {
    throw statusliXato('Username (yoki email) va parol kiriting', 400)
  }

  // Bcrypt DoS va 72 bayt kesilishidan himoya (YUQORI #11)
  if (password.length > 128 || Buffer.byteLength(password, 'utf8') > PAROL_MAX) {
    await urinishniQayd('kirish', ip)
    throw statusliXato(UMUMIY_XATO, 401)
  }

  const cheklov = await chekloqniTekshir('kirish', ip)
  if (!cheklov.ok) {
    throw statusliXato(
      `Bu tarmoqdan juda ko'p urinish bo'ldi. ${kutishMatni(cheklov.kutish)}dan keyin qayta urinib ko'ring.`,
      429
    )
  }

  const candidates = await prisma.user.findMany({
    where: {
      OR: [
        { username: { equals: identifier, mode: 'insensitive' } },
        { email: { equals: identifier, mode: 'insensitive' } },
      ]
    }
  })

  if (candidates.length === 0) {
    await bcrypt.compare(password, SOXTA_BCRYPT_XESH).catch(() => {})
    await urinishniQayd('kirish', ip)
    throw statusliXato(UMUMIY_XATO, 401)
  }

  // Kiritma "@" ni o'z ichiga olsa, avval email mos kelganini tekshiramiz.
  // Bu — kimningdir username'i boshqa birovning email'iga teng bo'lib qolgan
  // holatda natija tasodifiy bo'lib qolmasligi uchun.
  const looksLikeEmail = identifier.includes('@')
  const ordered = [...candidates].sort((a, b) => {
    const aMatch = looksLikeEmail
      ? a.email.toLowerCase() === identifier.toLowerCase()
      : a.username.toLowerCase() === identifier.toLowerCase()
    const bMatch = looksLikeEmail
      ? b.email.toLowerCase() === identifier.toLowerCase()
      : b.username.toLowerCase() === identifier.toLowerCase()
    return (bMatch ? 1 : 0) - (aMatch ? 1 : 0)
  })

  // TAQIQ TEKSHIRUVI parolni solishtirishdan OLDIN: aks holda
  // to'silgan hisobda ham har urinish bcrypt hisobini ishlatib,
  // serverni yuklab turardi.
  const taqiqlangan = ordered.find(
    (c) => c.kirishTaqiqUntil && c.kirishTaqiqUntil > new Date()
  )
  if (taqiqlangan) {
    const daqiqa = Math.ceil((taqiqlangan.kirishTaqiqUntil - Date.now()) / 60000)
    await profilLogYoz({
      userId: taqiqlangan.id,
      toifa: 'xavfsizlik',
      amal: 'KIRISH_TAQIQ',
      sarlavha: 'Hisobga kirish vaqtincha cheklandi',
      tafsilot: `${manba === 'mobil' ? 'Mobil ilova' : 'Veb'} · ${daqiqa} daqiqa`,
      holat: 'ogohlantirish',
      ipAddress: ip,
      userAgent,
      meta: { manba },
    })
    throw statusliXato(
      `Juda ko'p noto'g'ri urinish. ${daqiqa} daqiqadan keyin qayta urinib ko'ring.`,
      429
    )
  }

  let user = null
  for (const candidate of ordered) {
    if (await bcrypt.compare(password, candidate.password)) {
      user = candidate
      break
    }
  }

  if (!user) {
    // Xatoni AYNAN kiritilgan nomga mos hisobga yozamiz. Barcha
    // nomzodlarga yozsak, bir odam boshqasining hisobini ataylab
    // to'sib qo'ya olardi.
    const nishon = ordered[0]
    if (nishon) {
      await xatoniQayd(nishon)
      await profilLogYoz({
        userId: nishon.id,
        toifa: 'xavfsizlik',
        amal: 'KIRISH_XATO_PAROL',
        sarlavha: "Noto'g'ri parol bilan kirish urinishi",
        tafsilot: manba === 'mobil' ? 'Mobil ilova' : 'Veb kirish',
        holat: 'ogohlantirish',
        ipAddress: ip,
        userAgent,
        meta: { manba },
      })
    }
    // IP sanog'i FAQAT xato urinishda oshadi. Muvaffaqiyatli kirishni
    // sanasak, ertalab birga kirgan sinf o'zi o'zini to'sib qo'yardi.
    await urinishniQayd('kirish', ip)
    throw statusliXato(UMUMIY_XATO, 401)
  }

  // Muvaffaqiyatli kirish sanoqni nolga qaytaradi
  if (user.kirishXatolari > 0 || user.kirishTaqiqUntil) {
    await prisma.user.update({
      where: { id: user.id },
      data: { kirishXatolari: 0, kirishTaqiqUntil: null },
    }).catch(() => {})
  }

  // Bloklangan hisob tizimga kira olmasligi kerak.
  if (user.isBanned) {
    await profilLogYoz({
      userId: user.id,
      toifa: 'xavfsizlik',
      amal: 'KIRISH_BLOKLANGAN',
      sarlavha: 'Bloklangan hisobga kirish urinishi',
      tafsilot: user.bannedReason || null,
      holat: 'xato',
      ipAddress: ip,
      userAgent,
      meta: { manba },
    })
    throw statusliXato(
      user.bannedReason
        ? `Hisobingiz bloklangan. Sabab: ${user.bannedReason}`
        : 'Hisobingiz bloklangan. Administrator bilan bog\'laning.',
      403
    )
  }

  await profilLogYoz({
    userId: user.id,
    toifa: 'xavfsizlik',
    amal: 'KIRISH_MUVAFFAQIYAT',
    sarlavha: manba === 'mobil' ? 'Mobil ilovadan kirildi' : 'Tizimga kirildi',
    tafsilot: 'Parol orqali',
    holat: 'muvaffaqiyat',
    ipAddress: ip,
    userAgent,
    meta: { manba, usul: 'credentials' },
  })

  return user
}
