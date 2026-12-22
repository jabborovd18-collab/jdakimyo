// lib/auth-sessiya.js
//
// Hisob egasi almashganda eski sessiyalarni bekor qilish.
//
// Nega kerak: sessiya JWT, ya'ni serverda saqlanmaydi va 30 kun yashaydi.
// Parolni o'zgartirishning o'zi eski tokenni to'xtatmaydi. Birov boshqaning
// emaili bilan ro'yxatdan o'tgan bo'lsa, haqiqiy egasi Google bilan kirgandan
// keyin ham u ichkarida qolardi.
//
// Nega parol izi, alohida ustun emas: yangi ustun migratsiyani talab qiladi va
// u qo'llanmaguncha hisobni o'qiydigan har bir so'rov yiqiladi. Parol xeshi esa
// allaqachon bor va hisob egasi almashganda aynan u o'zgaradi.
import { createHash, createHmac } from 'node:crypto'
import { authMaxfiyKaliti } from './auth-maxfiy-kalit.js'
import { vaqtBoyichaTeng } from './xavfsiz.js'

/** Tokenga yoziladigan qisqa iz. Xeshning o'zi tokenga tushmaydi. */
export function parolIzi(parolXeshi) {
  if (!parolXeshi) return null
  return createHash('sha256').update(parolXeshi).digest('base64url').slice(0, 22)
}

/**
 * Parol almashtirilganda faqat joriy brauzer sessiyasini yangilab qolish uchun
 * 60 soniyalik imzolangan bir martalik yangilash tokeni yaratadi (YUQORI #7).
 */
export function sessiyaYangilaTokenYarat({ userId, iz, versiya }) {
  const exp = Date.now() + 60_000
  const payload = `${userId}:${iz || ''}:${Number(versiya) || 1}:${exp}`
  const sig = createHmac('sha256', authMaxfiyKaliti()).update(payload).digest('base64url')
  return `${payload}:${sig}`
}

/**
 * Imzolangan sessiya yangilash tokenini tekshiradi.
 */
export function sessiyaYangilaTokenTekshir(rawToken, kutilganUserId) {
  if (typeof rawToken !== 'string' || !kutilganUserId) return null
  const qismlar = rawToken.split(':')
  if (qismlar.length !== 5) return null
  const [userId, iz, versiyaStr, expStr, sig] = qismlar
  if (userId !== kutilganUserId) return null
  const exp = Number(expStr)
  const versiya = Number(versiyaStr)
  if (!Number.isFinite(exp) || exp < Date.now() || !Number.isFinite(versiya)) return null
  const payload = `${userId}:${iz}:${versiya}:${exp}`
  const kutilganSig = createHmac('sha256', authMaxfiyKaliti()).update(payload).digest('base64url')
  if (!vaqtBoyichaTeng(sig, kutilganSig)) return null
  return { userId, iz, versiya }
}

/**
 * @param {string|null|undefined} tokenIzi Tokendagi parol izi
 * @param {number|undefined} tokenIat Token berilgan vaqt (soniya)
 * @param {{ password: string, emailVerified: Date|null, sessiyaVersiya?: number }} user
 * @param {number|null|undefined} tokenVersiya Tokendagi sessiyaVersiya
 * @returns {boolean}
 */
export function sessiyaYaroqlimi(tokenIzi, tokenIat, user, tokenVersiya = null) {
  if (
    typeof tokenVersiya === 'number' &&
    typeof user?.sessiyaVersiya === 'number' &&
    tokenVersiya !== user.sessiyaVersiya
  ) {
    return false
  }
  if (tokenIzi) return tokenIzi === parolIzi(user.password)

  // Parol o'zgartirilgan, tiklangan yoki logout qilingan bo'lsa (sessiyaVersiya > 1),
  // izsiz eski tokenlar darhol bekor qilinadi.
  if (typeof user?.sessiyaVersiya === 'number' && user.sessiyaVersiya > 1) {
    return false
  }

  if (user.emailVerified && tokenIat) {
    return user.emailVerified.getTime() / 1000 <= tokenIat
  }
  return true
}

/**
 * Google akkauntini hisobga bog'laydi.
 *
 * Email tasdiqlanmagan hisobni kim ochgani noma'lum: parolni email egasi emas,
 * begona odam qo'ygan bo'lishi mumkin. Google email egaligini tasdiqlaydi,
 * shuning uchun eski parol bekor qilinadi va hisob egasi Google'ning egasi bo'ladi.
 *
 * @param {object} db Prisma mijozi
 * @param {object} akkaunt Account yozuvi
 * @param {() => Promise<string>} yangiParolXeshi Tasodifiy parol xeshini yasaydi
 */
export async function hisobniBogla(db, akkaunt, yangiParolXeshi) {
  const hisob = await db.user.findUnique({
    where: { id: akkaunt.userId },
    select: { emailVerified: true },
  })
  // Nega oldindan: bcrypt sekin va tranzaksiya ichida ulanishni band qilib turadi
  const xesh = hisob && !hisob.emailVerified ? await yangiParolXeshi() : null

  const { userId: _u, provider: _p, providerAccountId: _pa, ...yangilanadigan } = akkaunt

  return await db.$transaction(async (tx) => {
    const natija = await tx.account.upsert({
      where: {
        provider_providerAccountId: {
          provider: akkaunt.provider,
          providerAccountId: akkaunt.providerAccountId,
        },
      },
      update: Object.keys(yangilanadigan).length > 0 ? yangilanadigan : { type: akkaunt.type || 'oauth' },
      create: akkaunt,
    })

    if (xesh) {
      // Shart `emailVerified: null`: shu orada tasdiqlangan hisobga tegmaydi.
      // Pre-Account-Takeover himoyasi: parolni almashtirish bilan birga oldindan
      // ulangan Telegram, Doska, Ilova OTP va Push bog'lanishlarini ham tozalaymiz.
      const yangilandi = await tx.user.updateMany({
        where: { id: akkaunt.userId, emailVerified: null },
        data: {
          password: xesh,
          emailVerified: new Date(),
          parolOrnatilgan: false,
          sessiyaVersiya: { increment: 1 },
        },
      })
      if (!yangilandi || yangilandi.count > 0) {
        await tx.telegramUlanish?.deleteMany?.({ where: { userId: akkaunt.userId } })
        await tx.telegramKod?.deleteMany?.({ where: { userId: akkaunt.userId } })
        await tx.ilovaKirishKod?.deleteMany?.({ where: { userId: akkaunt.userId } })
        await tx.doskaSessiya?.deleteMany?.({ where: { userId: akkaunt.userId } })
        await tx.ilovaPushObuna?.deleteMany?.({ where: { userId: akkaunt.userId } })
        await tx.emailTasdiq?.deleteMany?.({ where: { userId: akkaunt.userId } })
      }
    }

    return natija
  })
}
