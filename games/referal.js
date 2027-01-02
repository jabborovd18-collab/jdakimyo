// games/referal.js
// Halol Referal tizimi (startapp=ref_<userId>):
// - Faqat YANGI ochilgan foydalanuvchiga bog‘lanadi (eski akkauntlar o‘tmaydi)
// - O‘zini-o‘zi taklif qilish va dublikatlar DB (@unique) darajasida qat’iy bloklanadi
// - Bonus LP (+3 ikkalasiga) faqat do‘st kamida 1 ta haqiqiy o‘yin yakunlagach beriladi!
import { prisma } from '@/lib/prisma'
import { arenaLpQosh } from '@/lib/ilova-arena-lp'
import { referalDostQil } from '@/games/dostlar'

export const REFERAL_BONUS_LP = 3
const HAQIQIY_OYIN_EXCL = ['streak', 'quest', 'referal']

/**
 * Yangi foydalanuvchini taklif qiluvchiga "kutilmoqda" holatida bog‘laydi.
 */
export async function referalBogla({ taklifQiluvchiKod, yangiUserId, yangiHisobmi = false }) {
  if (!yangiHisobmi || !yangiUserId) return { ok: false, sabab: 'yangi_emas' }
  const kod = String(taklifQiluvchiKod || '').trim()
  if (!/^\d{6,12}$/.test(kod)) return { ok: false, sabab: 'kod_notogri' }

  const inviter = await prisma.user.findUnique({
    where: { userId: kod },
    select: { id: true, isBanned: true },
  })
  if (!inviter || inviter.isBanned) return { ok: false, sabab: 'taklifchi_yoq' }
  if (inviter.id === yangiUserId) return { ok: false, sabab: 'ozi' }

  try {
    await prisma.ilovaArenaReferal.create({
      data: {
        taklifQiluvchi: inviter.id,
        taklifQilingan: yangiUserId,
        holat: 'kutilmoqda',
        mukofotLp: 0,
      },
    })
    return { ok: true, inviterId: inviter.id }
  } catch (err) {
    if (err?.code === 'P2002') return { ok: false, sabab: 'allaqachon_bor' }
    throw err
  }
}

/**
 * Agar taklif qilingan do‘st kamida 1 ta haqiqiy o‘yinni yakunlagan bo‘lsa,
 * tranzaksiya ichida holatni "tasdiqlangan" ga o‘tkazib ikkalasiga +3 LP beradi.
 */
export async function referalniTasdiqlaAgarTayyor(userId, hozir = new Date()) {
  if (!userId) return { ok: false, sabab: 'user_yoq' }

  const ref = await prisma.ilovaArenaReferal.findUnique({
    where: { taklifQilingan: userId },
    select: { id: true, taklifQiluvchi: true, holat: true },
  })
  if (!ref || ref.holat !== 'kutilmoqda') return { ok: false, sabab: 'kutilmayapti' }

  const [modulSoni, lpSoni] = await Promise.all([
    prisma.ilovaArenaOyinHolat.count({
      where: { userId, oynalganSoni: { gt: 0 } },
    }),
    prisma.ilovaArenaLpJurnal.count({
      where: { userId, oyin: { notIn: HAQIQIY_OYIN_EXCL } },
    }),
  ])
  if (modulSoni === 0 && lpSoni === 0) return { ok: false, sabab: 'oyin_yoq' }

  const natija = await prisma.$transaction(async (tx) => {
    const claimed = await tx.ilovaArenaReferal.updateMany({
      where: { id: ref.id, holat: 'kutilmoqda' },
      data: {
        holat: 'tasdiqlangan',
        mukofotLp: REFERAL_BONUS_LP,
        tasdiqlanganAt: hozir,
      },
    })
    if (claimed.count !== 1) return { ok: false, sabab: 'band' }

    const invRes = await arenaLpQosh(tx, {
      userId: ref.taklifQiluvchi,
      oyin: 'referal',
      sabab: 'dost-taklif',
      miqdor: REFERAL_BONUS_LP,
      takroriy: false,
      noyobKalit: `ref:inviter:${userId}`,
      meta: { invitedUserId: userId },
      hozir,
    })
    const myRes = await arenaLpQosh(tx, {
      userId,
      oyin: 'referal',
      sabab: 'dost-bonus',
      miqdor: REFERAL_BONUS_LP,
      takroriy: false,
      noyobKalit: `ref:invited:${userId}`,
      meta: { inviterUserId: ref.taklifQiluvchi },
      hozir,
    })
    try {
      await referalDostQil(tx, ref.taklifQiluvchi, userId)
    } catch {}
    return {
      ok: true,
      inviterLp: invRes.qoshildi || 0,
      invitedLp: myRes.qoshildi || 0,
      profil: myRes.profil,
    }
  }, { maxWait: 10_000, timeout: 25_000 })

  return natija
}

/**
 * Profil sahifasi uchun foydalanuvchining real referal statistikasi.
 */
export async function referalStatistikaOl(userId, publicUserId) {
  if (!userId) {
    return { refKod: '', tasdiqlanganSoni: 0, kutilayotganSoni: 0, jamiBonusLp: 0, bonusLp: REFERAL_BONUS_LP }
  }
  const [tasdiqlanganSoni, kutilayotganSoni] = await Promise.all([
    prisma.ilovaArenaReferal.count({ where: { taklifQiluvchi: userId, holat: 'tasdiqlangan' } }),
    prisma.ilovaArenaReferal.count({ where: { taklifQiluvchi: userId, holat: 'kutilmoqda' } }),
  ])
  return {
    refKod: String(publicUserId || ''),
    tasdiqlanganSoni,
    kutilayotganSoni,
    jamiBonusLp: tasdiqlanganSoni * REFERAL_BONUS_LP,
    bonusLp: REFERAL_BONUS_LP,
  }
}
