// games/bellashuv.js
// Virusli «Do‘st bilan bellashuv» (Async Head-to-Head Challenge: startapp=chal_<kod>).
// - Har bir tugallangan raund uchun max 1 ta bellashuv kodi (seed serverdagi _oxirgiNatija dan olinadi!)
// - O‘zini-o‘zi chaqirish, muddati o‘tgan (48 soat) va dublikat yakunlash DB darajasida bloklanadi
// - G‘olibga +2 LP idempotent bonus (durrangda ikkalasiga 0 bonus)
import { prisma } from '@/lib/prisma'
import { arenaLpQosh, toshkentSanaKaliti } from '@/lib/ilova-arena-lp'
import { reytingQatoriniTozala } from '@/lib/maxfiylik'
import { tasodifiyKod } from '@/lib/xavfsiz'
import { telegramYubor, tgHimoyala } from '@/lib/telegram'

export const BELLASHUV_BONUS_LP = 2
export const BELLASHUV_KUNLIK_BONUS_LIMIT = 3
export const BELLASHUV_MIN_TOGRI = 3
export const BELLASHUV_MUDDAT_SOAT = 48
export const BELLASHUV_OYINLAR = new Set(['formula-sprint', 'kimyo-haqiqat'])

const SAYT = 'https://www.jdakimyo.uz'
const KOD_ALIFBO = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'

const USER_SELECT = {
  id: true,
  userId: true,
  username: true,
  fullName: true,
  avatar: true,
  privacySettings: true,
}

export function bellashuvKodiYaroqlimi(kod) {
  return /^[A-Z2-9]{6,12}$/.test(String(kod || '').trim().toUpperCase())
}

function userSanitize(user, viewerUserId) {
  if (!user) return null
  const menmi = Boolean(viewerUserId && user.id === viewerUserId)
  const toza = reytingQatoriniTozala(user, { menmi })
  return {
    id: toza.profilOchiq ? user.id : '',
    userId: toza.profilId,
    fullName: toza.ism,
    avatar: toza.avatar || null,
    maxfiy: Boolean(toza.maxfiy),
  }
}

export function bellashuvFormatla(row, viewerUserId, hozir = new Date()) {
  if (!row) return null
  const muddatiOtdimi = row.holat === 'ochiq' && row.tugaydiAt <= hozir
  const holat = muddatiOtdimi ? 'muddati_otdi' : row.holat
  const ozimnikimi = Boolean(viewerUserId && row.yaratuvchiId === viewerUserId)
  const raqibmanmi = Boolean(viewerUserId && row.raqibId === viewerUserId)

  let meningNatijam = null
  if (holat === 'yakunlandi' && (ozimnikimi || raqibmanmi)) {
    if (!row.golibId) meningNatijam = 'durrang'
    else if (row.golibId === viewerUserId) meningNatijam = 'galaba'
    else meningNatijam = 'maglubiyat'
  }

  return {
    kod: row.kod,
    oyinSlug: row.oyinSlug,
    holat,
    yaratuvchiBall: row.yaratuvchiBall,
    yaratuvchiTogri: row.yaratuvchiTogri,
    raqibBall: row.raqibBall ?? null,
    raqibTogri: row.raqibTogri ?? null,
    golibId: row.golibId || null,
    yaratuvchi: userSanitize(row.yaratuvchi, viewerUserId),
    raqib: userSanitize(row.raqib, viewerUserId),
    ozimnikimi,
    raqibmanmi,
    oynashMumkinmi: holat === 'ochiq' && !ozimnikimi && !muddatiOtdimi,
    muddatiOtdimi,
    meningNatijam,
    tugaydiAt: row.tugaydiAt,
    yaratilganAt: row.yaratilganAt,
    yakunlanganAt: row.yakunlanganAt || null,
  }
}

/**
 * Yakunlangan server raundi asosida (klientdan ball/seed olmasdan!) bellashuv yaratadi.
 */
export async function bellashuvYarat({ userId, oyinSlug, sessiyaId, hozir = new Date() }) {
  const slug = String(oyinSlug || '').trim().toLowerCase()
  if (!BELLASHUV_OYINLAR.has(slug)) {
    return { ok: false, status: 400, error: 'Bu o‘yin bellashuvni qo‘llab-quvvatlamaydi' }
  }
  const sId = String(sessiyaId || '').trim()
  if (!sId || sId.length > 80) {
    return { ok: false, status: 400, error: 'Sessiya kodi noto‘g‘ri' }
  }

  const holatRow = await prisma.ilovaArenaOyinHolat.findUnique({
    where: { userId_oyinSlug: { userId, oyinSlug: slug } },
    select: { statistika: true },
  })
  const oxirgi = holatRow?.statistika?._oxirgiNatija
  if (!oxirgi || oxirgi.sessiyaId !== sId) {
    return { ok: false, status: 400, error: 'Bellashuv uchun faqat oxirgi yakunlangan raund ishlatiladi' }
  }

  const mavjud = await prisma.ilovaArenaBellashuv.findUnique({
    where: { sessiyaId: sId },
    include: { yaratuvchi: { select: USER_SELECT }, raqib: { select: USER_SELECT } },
  })
  if (mavjud) {
    if (mavjud.yaratuvchiId !== userId) {
      return { ok: false, status: 403, error: 'Bu raund sizga tegishli emas' }
    }
    return { ok: true, mavjud: true, bellashuv: bellashuvFormatla(mavjud, userId, hozir) }
  }

  const tugaydiAt = new Date(hozir.getTime() + BELLASHUV_MUDDAT_SOAT * 60 * 60 * 1000)
  for (let i = 0; i < 6; i += 1) {
    const kod = tasodifiyKod(KOD_ALIFBO, 8)
    try {
      const yaratildi = await prisma.ilovaArenaBellashuv.create({
        data: {
          kod,
          oyinSlug: slug,
          seed: Math.max(1, Number(oxirgi.seed) || 1),
          sessiyaId: sId,
          yaratuvchiId: userId,
          yaratuvchiBall: Math.max(0, Number(oxirgi.ball) || 0),
          yaratuvchiTogri: Math.max(0, Number(oxirgi.togriSoni) || 0),
          holat: 'ochiq',
          tugaydiAt,
        },
        include: { yaratuvchi: { select: USER_SELECT }, raqib: { select: USER_SELECT } },
      })
      return { ok: true, bellashuv: bellashuvFormatla(yaratildi, userId, hozir) }
    } catch (err) {
      if (err?.code === 'P2002') {
        const qayta = await prisma.ilovaArenaBellashuv.findUnique({
          where: { sessiyaId: sId },
          include: { yaratuvchi: { select: USER_SELECT }, raqib: { select: USER_SELECT } },
        })
        if (qayta) {
          return { ok: true, mavjud: true, bellashuv: bellashuvFormatla(qayta, userId, hozir) }
        }
        continue
      }
      throw err
    }
  }
  return { ok: false, status: 500, error: 'Bellashuv kodi yaratilmadi' }
}

/**
 * Kod bo‘yicha bellashuvni o‘qish (maxfiylik bilan tozalangan).
 */
export async function bellashuvOl(kodRaw, viewerUserId, hozir = new Date()) {
  const kod = String(kodRaw || '').trim().toUpperCase()
  if (!bellashuvKodiYaroqlimi(kod)) {
    return { ok: false, status: 400, error: 'Bellashuv kodi noto‘g‘ri' }
  }
  const row = await prisma.ilovaArenaBellashuv.findUnique({
    where: { kod },
    include: { yaratuvchi: { select: USER_SELECT }, raqib: { select: USER_SELECT } },
  })
  if (!row) {
    return { ok: false, status: 404, error: 'Bellashuv topilmadi' }
  }
  return { ok: true, rawSeed: row.seed, bellashuv: bellashuvFormatla(row, viewerUserId, hozir) }
}

/**
 * Raqib o‘yinni yakunlagach atomar tarzda bellashuvni yopadi, g‘olibga +2 LP beradi
 * va yaratuvchiga 1 ta Telegram bildirishnoma yuboradi.
 */
export async function bellashuvniYakunla({
  kod: kodRaw,
  raqibId,
  raqibBall,
  raqibTogri,
  hozir = new Date(),
}) {
  const kod = String(kodRaw || '').trim().toUpperCase()
  if (!bellashuvKodiYaroqlimi(kod) || !raqibId) return { ok: false, sabab: 'param_notogri' }

  const natija = await prisma.$transaction(async (tx) => {
    const chal = await tx.ilovaArenaBellashuv.findUnique({
      where: { kod },
      include: {
        yaratuvchi: {
          select: {
            ...USER_SELECT,
            telegramUlanish: { select: { chatId: true, xabarlar: true } },
          },
        },
        raqib: { select: USER_SELECT },
      },
    })
    if (!chal) return { ok: false, sabab: 'topilmadi' }
    if (chal.yaratuvchiId === raqibId) return { ok: false, sabab: 'ozi' }
    if (chal.holat !== 'ochiq') return { ok: false, sabab: 'yopiq' }
    if (chal.tugaydiAt <= hozir) return { ok: false, sabab: 'muddati_otdi' }

    const golibId =
      raqibBall > chal.yaratuvchiBall
        ? raqibId
        : chal.yaratuvchiBall > raqibBall
          ? chal.yaratuvchiId
          : raqibTogri > chal.yaratuvchiTogri
            ? raqibId
            : chal.yaratuvchiTogri > raqibTogri
              ? chal.yaratuvchiId
              : null

    const claimed = await tx.ilovaArenaBellashuv.updateMany({
      where: {
        id: chal.id,
        holat: 'ochiq',
        tugaydiAt: { gt: hozir },
        yaratuvchiId: { not: raqibId },
      },
      data: {
        raqibId,
        raqibBall: Math.max(0, Number(raqibBall) || 0),
        raqibTogri: Math.max(0, Number(raqibTogri) || 0),
        golibId,
        holat: 'yakunlandi',
        yakunlanganAt: hozir,
      },
    })
    if (claimed.count !== 1) return { ok: false, sabab: 'band' }

    let golibBonusLp = 0
    if (golibId) {
      const safeRaqibBall = Math.max(0, Number(raqibBall) || 0)
      const safeRaqibTogri = Math.max(0, Number(raqibTogri) || 0)
      const golibTogri = golibId === raqibId ? safeRaqibTogri : Math.max(0, Number(chal.yaratuvchiTogri) || 0)
      const maglubId = golibId === raqibId ? chal.yaratuvchiId : raqibId
      const maglubBall = golibId === raqibId ? Math.max(0, Number(chal.yaratuvchiBall) || 0) : safeRaqibBall
      const maglubTogri = golibId === raqibId ? Math.max(0, Number(chal.yaratuvchiTogri) || 0) : safeRaqibTogri

      if (golibTogri >= BELLASHUV_MIN_TOGRI && (maglubBall > 0 || maglubTogri > 0)) {
        const kunKalit = toshkentSanaKaliti(hozir)
        const kunBoshi = new Date(`${kunKalit}T00:00:00+05:00`)
        const bugungiBonusSoni = await tx.ilovaArenaLpJurnal.count({
          where: {
            userId: golibId,
            oyin: 'bellashuv',
            yaratilganAt: { gte: kunBoshi },
          },
        })
        if (bugungiBonusSoni < BELLASHUV_KUNLIK_BONUS_LIMIT) {
          const lpRes = await arenaLpQosh(tx, {
            userId: golibId,
            oyin: 'bellashuv',
            sabab: 'bellashuv-galaba',
            miqdor: BELLASHUV_BONUS_LP,
            takroriy: false,
            noyobKalit: `chal_win:${kunKalit}:${golibId}:vs:${maglubId}`,
            meta: { kod: chal.kod, oyinSlug: chal.oyinSlug, maglubId },
            hozir,
          })
          golibBonusLp = lpRes.qoshildi || 0
        }
      }
    }

    const yakuniy = await tx.ilovaArenaBellashuv.findUnique({
      where: { id: chal.id },
      include: { yaratuvchi: { select: USER_SELECT }, raqib: { select: USER_SELECT } },
    })

    return {
      ok: true,
      golibId,
      golibBonusLp,
      creatorTg: chal.yaratuvchi?.telegramUlanish || null,
      yakuniy,
    }
  }, { maxWait: 10_000, timeout: 25_000 })

  if (!natija.ok) return natija

  // Yaratuvchiga Telegram orqali 1 ta toza bildirishnoma (xabarlar yoqilgan bo‘lsa)
  const tg = natija.creatorTg
  if (tg?.chatId && tg?.xabarlar !== false) {
    const row = natija.yakuniy
    const oyinNomi = row.oyinSlug === 'kimyo-haqiqat' ? 'Kimyo Haqiqat' : 'Formula Sprint'
    const raqibIsm = tgHimoyala(
      reytingQatoriniTozala(row.raqib, { menmi: false }).ism || 'Raqib',
    )
    const xulosa = !row.golibId
      ? 'Durrang!'
      : row.golibId === row.yaratuvchiId
        ? `Siz g‘alaba qozondingiz (+${natija.golibBonusLp} LP)!`
        : `${raqibIsm} g‘alaba qozondi!`
    telegramYubor(
      tg.chatId,
      `<b>${oyinNomi} — Bellashuv yakunlandi</b>\n\n` +
        `Siz: <b>${row.yaratuvchiBall} ball</b>\n` +
        `${raqibIsm}: <b>${row.raqibBall} ball</b>\n\n` +
        `<b>${xulosa}</b>`,
      {
        havolalar: [
          { matn: 'Revansh o‘ynash', webAppUrl: `${SAYT}/tg/oyin/${row.oyinSlug}` },
        ],
      },
    ).catch(() => {})
  }

  return {
    ok: true,
    golibBonusLp: natija.golibBonusLp,
    raqibBonusLp: natija.golibId === raqibId ? natija.golibBonusLp : 0,
    bellashuv: bellashuvFormatla(natija.yakuniy, raqibId, hozir),
  }
}

/**
 * Profil bo‘limi uchun foydalanuvchining oxirgi 6 ta bellashuvi.
 */
export async function oxirgiBellashuvlarOl(userId, hozir = new Date()) {
  if (!userId) return []
  const rows = await prisma.ilovaArenaBellashuv.findMany({
    where: {
      OR: [{ yaratuvchiId: userId }, { raqibId: userId }],
    },
    orderBy: { yaratilganAt: 'desc' },
    take: 6,
    include: { yaratuvchi: { select: USER_SELECT }, raqib: { select: USER_SELECT } },
  })
  return rows.map((r) => bellashuvFormatla(r, userId, hozir))
}
