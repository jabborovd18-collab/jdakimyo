// lib/email-tasdiq.js
//
// Email formatini tekshirish va tasdiqlash kodi bilan ishlash.
//
// NEGA KERAK EDI. Ro'yxatdan o'tishda email umuman tekshirilmasdi —
// "asdasd" ham qabul qilinardi. Ya'ni bir odam istalgancha akkaunt
// ochib, tanga yig'ib olishi mumkin edi. Bitta emailga bitta akkaunt
// qoidasi bazada allaqachon bor edi (`email @unique`), lekin email
// HAQIQIY ekanini hech kim tekshirmagani uchun u qoida hech narsani
// to'smasdi.
import { prisma } from './prisma'
import { xatYubor, tasdiqXati, pochtaSozlanganmi } from './pochta'
import { emailniTekshir } from './auth-tekshiruv'
import { tasodifiySon, vaqtBoyichaTeng } from './xavfsiz'
import { tezlikOshdimiDb } from './tezlik-cheklov'

export { emailniTekshir }

/** Kod necha daqiqa amal qiladi */
const AMAL_DAQIQA = 30

/** Ketma-ket qayta yuborish orasidagi eng kam vaqt (soniya) */
export const QAYTA_YUBORISH_KUTISH = 60

/** Nechta noto'g'ri urinishdan keyin kod bekor qilinadi */
const ENG_KOP_URINISH = 5

/** Olti xonali kod. Birinchi raqam 0 bo'lmasligi uchun 100000 dan boshlanadi. */
function kodYarat() {
  return String(tasodifiySon(100000, 1000000))
}

/**
 * Kod yaratadi, saqlaydi va xat yuboradi.
 *
 * Kod bazada OCHIQ saqlanadi. Parol emas — u 30 daqiqa yashaydigan va
 * bir marta ishlatiladigan qiymat; xeshlash bu yerda himoya bermaydi,
 * lekin admin muammoni tekshirishini qiyinlashtirardi.
 *
 * @returns {Promise<{yuborildi: boolean, sabab?: string, kutish?: number}>}
 */
export async function kodYuboroq(user) {
  const mavjud = await prisma.emailTasdiq.findUnique({ where: { userId: user.id } })

  // Ketma-ket bosishdan himoya: aks holda tugmani bosib turib
  // birovning pochtasini xat bilan to'ldirish mumkin edi.
  if (mavjud) {
    const otgan = (Date.now() - mavjud.yuborilgan.getTime()) / 1000
    if (otgan < QAYTA_YUBORISH_KUTISH) {
      return {
        yuborildi: false,
        sabab: 'tez',
        kutish: Math.ceil(QAYTA_YUBORISH_KUTISH - otgan),
      }
    }
  }

  // Parallel ikki so'rov bir vaqtda kirib ikki marta xat yubormasligi uchun qisqa atomar qulf
  const tezCheklov = await tezlikOshdimiDb(
    `email-tasdiq-qulf:${user.id}`,
    [{ soni: 1, oynaMs: 10_000, xabar: 'Juda tez. Biroz kuting.' }],
    prisma
  )
  if (tezCheklov) {
    return { yuborildi: false, sabab: 'tez', kutish: 10 }
  }

  const kod = kodYarat()
  const amalQiladi = new Date(Date.now() + AMAL_DAQIQA * 60 * 1000)

  const xat = tasdiqXati({ ism: user.fullName || user.username, kod })
  const natija = await xatYubor({ kimga: user.email, ...xat })

  // Faqat xat haqiqatan yuborilganda (yoki dev rejimida pochta sozlanmaganida)
  // bazadagi amaldagi kodni yangilaymiz: aks holda xato bo'lganda foydalanuvchining
  // oldingi yaroqli kodi ham kuymasdan va 60s bloklanmasdan saqlanib qoladi.
  if (natija.yuborildi || !pochtaSozlanganmi()) {
    await prisma.emailTasdiq.upsert({
      where: { userId: user.id },
      create: { userId: user.id, kod, amalQiladi },
      update: { kod, amalQiladi, urinish: 0, yuborilgan: new Date() },
    })
  }

  if (!natija.yuborildi && !pochtaSozlanganmi()) {
    console.log(`[Email tasdiq] ${user.email} uchun kod: ${kod}`)
  }

  return natija
}

/**
 * Kodni tekshiradi va to'g'ri bo'lsa hisobni tasdiqlaydi.
 * Atomar urinish hisoblash + constant-time taqqoslash (TOCTOU brute-force ga qarshi).
 * @returns {Promise<{ok: true} | {ok: false, xato: string}>}
 */
export async function kodniTekshir(userId, kiritilgan) {
  const kod = String(kiritilgan || '').trim()
  if (!/^\d{6}$/.test(kod)) {
    return { ok: false, xato: '6 xonali raqamli kodni kiriting.' }
  }

  const hozir = new Date()

  // 1. Avval atomar ravishda 1 urinishni band qilamiz — parallel so'rovlar 5 limitidan osholmaydi
  const ruxsat = await prisma.emailTasdiq.updateMany({
    where: {
      userId,
      urinish: { lt: ENG_KOP_URINISH },
      amalQiladi: { gt: hozir },
    },
    data: { urinish: { increment: 1 } },
  })

  const yozuv = await prisma.emailTasdiq.findUnique({ where: { userId } })

  if (ruxsat.count !== 1) {
    if (!yozuv) {
      return { ok: false, xato: "Kod topilmadi. Yangisini so'rang." }
    }
    if (yozuv.amalQiladi <= hozir) {
      return { ok: false, xato: "Kod muddati tugagan. Yangisini so'rang." }
    }
    return { ok: false, xato: "Juda ko'p noto'g'ri urinish. Yangi kod so'rang." }
  }

  if (!yozuv || !vaqtBoyichaTeng(yozuv.kod, kod)) {
    const qolgan = Math.max(0, ENG_KOP_URINISH - (yozuv?.urinish || ENG_KOP_URINISH))
    return {
      ok: false,
      xato: qolgan > 0
        ? `Kod noto'g'ri. Yana ${qolgan} ta urinish qoldi.`
        : "Kod noto'g'ri. Yangi kod so'rang.",
    }
  }

  // Tasdiqlandi — deleteMany parallel muvaffaqiyatda P2025 (500) bermaydi
  await prisma.$transaction([
    prisma.user.update({
      where: { id: userId },
      data: { emailVerified: new Date() },
    }),
    prisma.emailTasdiq.deleteMany({ where: { userId } }),
  ])

  return { ok: true }
}

/**
 * Tanga topishga ruxsat bormi.
 *
 * TASDIQLANMAGAN HISOB TANGA TOPMAYDI. Saytni o'qiydi, quiz yechadi,
 * ammo missiya mukofoti, sovg'a va laboratoriya xaridi yopiq — ya'ni
 * ko'p akkaunt ochishning ma'nosi qolmaydi. Butunlay kiritmaslik ham
 * mumkin edi, lekin xat spam papkasiga tushsa odam butunlay yo'qolardi.
 */
export function tangaTopaOladimi(user) {
  return Boolean(user?.emailVerified)
}
