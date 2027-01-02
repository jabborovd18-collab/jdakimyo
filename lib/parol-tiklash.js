// lib/parol-tiklash.js
//
// O'z-o'ziga xizmat parol tiklash va Google/Telegram hisoblari uchun
// birinchi parol o'rnatish (6 xonali Email OTP, SHA-256 xesh, atomar urinish).
import bcrypt from 'bcryptjs'
import { createHash } from 'node:crypto'
import { prisma } from './prisma'
import { emailniTekshir, parolniTekshir } from './auth-tekshiruv'
import { pochtaSozlanganmi, parolTiklashXati, xatYubor } from './pochta'
import { tasodifiySon, vaqtBoyichaTeng } from './xavfsiz'
import { chekloqniTekshir, kutishMatni, urinishniQayd } from './ip-cheklov'
import { tezlikOshdimiDb } from './tezlik-cheklov'
import { profilLogYoz } from './profil-log'

const AMAL_DAQIQA = 15
const QAYTA_KUTISH_SONIYA = 60
const MAX_URINISH = 5
const UMUMIY_YUBORISH_XABAR =
  'Agar ushbu email tizimda mavjud bo‘lsa, 6 xonali tiklash kodi yuborildi.'
const UMUMIY_KOD_XATO = 'Kod noto‘g‘ri yoki muddati tugagan. Yangi kod so‘rang.'

function kodXeshla(kod) {
  return createHash('sha256').update(String(kod)).digest('hex')
}

export async function parolTiklashKodiYubor({ email, ip = null }) {
  const emailTek = emailniTekshir(email)
  if (!emailTek.ok) {
    return { ok: false, status: 400, xato: emailTek.xato }
  }
  const tozaEmail = emailTek.email

  if (!pochtaSozlanganmi()) {
    return {
      ok: false,
      status: 503,
      xato: 'Pochta xizmati hozircha sozlanmagan. Administrator bilan bog‘laning.',
    }
  }

  const ipCheklov = await chekloqniTekshir('parol_tiklash', ip)
  if (!ipCheklov.ok) {
    return {
      ok: false,
      status: 429,
      xato: `Juda ko‘p so‘rov yuborildi. ${kutishMatni(ipCheklov.kutish)}dan keyin urinib ko‘ring.`,
    }
  }
  await urinishniQayd('parol_tiklash', ip)

  // Enumeratsiya va parallel email-bombing ga qarshi: DB qidiruvidan OLDIN
  // har bir email uchun atomar 60 soniyalik sovutish
  const emailCheklov = await tezlikOshdimiDb(
    `parol-tiklash-email:${tozaEmail}`,
    [
      {
        soni: 1,
        oynaMs: QAYTA_KUTISH_SONIYA * 1000,
        xabar: `Juda tez. ${QAYTA_KUTISH_SONIYA} soniyadan keyin qayta urinib ko‘ring.`,
      },
    ],
    prisma
  )
  if (emailCheklov) {
    return { ok: false, status: 429, xato: emailCheklov }
  }

  const user = await prisma.user.findFirst({
    where: { email: { equals: tozaEmail, mode: 'insensitive' }, isBanned: false },
    select: { id: true, email: true, fullName: true, username: true },
  })

  // Enumeratsiyaga qarshi: hisob topilmasa ham xuddi shunday 200 xabar qaytaramiz
  if (!user) {
    return { ok: true, xabar: UMUMIY_YUBORISH_XABAR }
  }

  // Har bir email uchun 60 soniyalik sovutish (email bombing ga qarshi)
  const mavjud = await prisma.parolTiklashKod.findUnique({
    where: { userId: user.id },
    select: { yuborilgan: true },
  })
  if (mavjud) {
    const otgan = (Date.now() - mavjud.yuborilgan.getTime()) / 1000
    if (otgan < QAYTA_KUTISH_SONIYA) {
      return {
        ok: false,
        status: 429,
        xato: `Juda tez. ${Math.ceil(QAYTA_KUTISH_SONIYA - otgan)} soniyadan keyin qayta urinib ko‘ring.`,
      }
    }
  }

  const kod = String(tasodifiySon(100000, 1000000))
  const amalQiladi = new Date(Date.now() + AMAL_DAQIQA * 60 * 1000)

  const xat = parolTiklashXati({ ism: user.fullName || user.username, kod })
  const natija = await xatYubor({ kimga: user.email, ...xat })
  if (!natija.yuborildi) {
    return {
      ok: false,
      status: 502,
      xato: 'Pochta xizmati vaqtincha javob bermadi. Birozdan keyin qayta urinib ko‘ring.',
    }
  }

  await prisma.parolTiklashKod.upsert({
    where: { userId: user.id },
    create: { userId: user.id, kodXesh: kodXeshla(kod), amalQiladi },
    update: { kodXesh: kodXeshla(kod), amalQiladi, urinish: 0, yuborilgan: new Date() },
  })

  return { ok: true, xabar: UMUMIY_YUBORISH_XABAR }
}

export async function parolTiklashBajar({ email, kod, yangiParol, ip = null, request = null }) {
  if (ip) {
    const tez = await tezlikOshdimiDb(
      `parol-tiklash-tekshir:${ip}`,
      [{ soni: 15, oynaMs: 60_000, xabar: 'Juda ko‘p urinish. Bir daqiqadan keyin urinib ko‘ring.' }],
      prisma
    )
    if (tez) return { ok: false, status: 429, xato: tez }
  }

  const emailTek = emailniTekshir(email)
  if (!emailTek.ok) {
    return { ok: false, status: 400, xato: emailTek.xato }
  }
  const tozaEmail = emailTek.email

  const tozaKod = String(kod || '').trim()
  if (!/^\d{6}$/.test(tozaKod)) {
    return { ok: false, status: 400, xato: '6 xonali tasdiqlash kodini kiriting.' }
  }

  const parolTek = parolniTekshir(yangiParol)
  if (!parolTek.ok) {
    return { ok: false, status: 400, xato: parolTek.xato }
  }

  const user = await prisma.user.findFirst({
    where: { email: { equals: tozaEmail, mode: 'insensitive' }, isBanned: false },
    select: { id: true, emailVerified: true },
  })
  if (!user) {
    return { ok: false, status: 400, xato: UMUMIY_KOD_XATO }
  }

  const hozir = new Date()
  const ruxsat = await prisma.parolTiklashKod.updateMany({
    where: {
      userId: user.id,
      urinish: { lt: MAX_URINISH },
      amalQiladi: { gt: hozir },
    },
    data: { urinish: { increment: 1 } },
  })
  if (ruxsat.count !== 1) {
    return { ok: false, status: 400, xato: UMUMIY_KOD_XATO }
  }

  const yozuv = await prisma.parolTiklashKod.findUnique({
    where: { userId: user.id },
    select: { kodXesh: true, amalQiladi: true },
  })
  if (!yozuv || yozuv.amalQiladi <= hozir || !vaqtBoyichaTeng(yozuv.kodXesh, kodXeshla(tozaKod))) {
    return { ok: false, status: 400, xato: UMUMIY_KOD_XATO }
  }

  const hashedPassword = await bcrypt.hash(yangiParol, 12)
  const tasdiqlanmaganEdi = !user.emailVerified

  await prisma.$transaction(async (tx) => {
    const ochirildi = await tx.parolTiklashKod.deleteMany({ where: { userId: user.id } })
    if (ochirildi.count !== 1) {
      throw new Error('KOD_ISHLATILGAN')
    }

    await tx.user.update({
      where: { id: user.id },
      data: {
        password: hashedPassword,
        parolOrnatilgan: true,
        emailVerified: user.emailVerified || new Date(),
        kirishXatolari: 0,
        kirishTaqiqUntil: null,
        sessiyaVersiya: { increment: 1 },
      },
    })

    // Pre-ATO himoyasi: hisob ilgari tasdiqlanmagan bo'lsa, oldindan ulangan
    // Telegram / Doska / Push / OTP yozuvlarini ham tozalaymiz.
    if (tasdiqlanmaganEdi) {
      await tx.telegramUlanish?.deleteMany?.({ where: { userId: user.id } })
      await tx.telegramKod?.deleteMany?.({ where: { userId: user.id } })
      await tx.ilovaKirishKod?.deleteMany?.({ where: { userId: user.id } })
      await tx.doskaSessiya?.deleteMany?.({ where: { userId: user.id } })
      await tx.ilovaPushObuna?.deleteMany?.({ where: { userId: user.id } })
      await tx.emailTasdiq?.deleteMany?.({ where: { userId: user.id } })
    }
  }, { maxWait: 10_000, timeout: 25_000 })

  await profilLogYoz({
    userId: user.id,
    toifa: 'xavfsizlik',
    amal: 'PAROL_TIKLANDI',
    sarlavha: 'Parol email kodi orqali yangilandi',
    holat: 'muvaffaqiyat',
    request,
    ipAddress: ip,
  })

  return {
    ok: true,
    xabar: 'Parol muvaffaqiyatli yangilandi. Endi yangi parolingiz bilan kirishingiz mumkin.',
  }
}
