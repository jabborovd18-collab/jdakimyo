// games/progress.js
// Kunlik 3 ta topshiriq, Toshkent vaqti (Asia/Tashkent, UTC+5) bo‘yicha Streak (Olov)
// zanjiri va real bazadagi natijalardan hisoblanadigan 6 ta yutuq nishoni.
// HECH QANDAY soxta son yoki klientdan kelgan ball ishlatilmaydi!
import { prisma } from '@/lib/prisma'
import { arenaLpQosh, arenaProfilFormatla, toshkentSanaKaliti } from '@/lib/ilova-arena-lp'

const TOSHKENT_OFFSET_MS = 5 * 60 * 60 * 1000
const HAQIQIY_OYIN_EXCL = new Set(['streak', 'quest', 'referal'])

/**
 * Toshkent vaqti bilan berilgan kunning aniq UTC oralig‘i: [boshi, ertaga)
 */
export function toshkentKunChegarasi(hozir = new Date()) {
  const bugun = toshkentSanaKaliti(hozir)
  const [yil, oy, kun] = bugun.split('-').map(Number)
  const boshiMs = Date.UTC(yil, oy - 1, kun, 0, 0, 0) - TOSHKENT_OFFSET_MS
  return {
    bugun,
    boshi: new Date(boshiMs),
    ertaga: new Date(boshiMs + 24 * 60 * 60 * 1000),
  }
}

export function kechagiToshkentKuni(hozir = new Date()) {
  const { boshi } = toshkentKunChegarasi(hozir)
  return toshkentSanaKaliti(new Date(boshi.getTime() - 1000))
}

export const KUNLIK_TOPSHIRIQLAR_SHABLON = [
  {
    id: 'sprint_1',
    sarlavha: 'Formula Sprint',
    izoh: '1 ta raund yakunlang',
    maqsad: 1,
    mukofotLp: 1,
  },
  {
    id: 'arena_2lp',
    sarlavha: 'O‘yinlarda faol bo‘ling',
    izoh: 'Bugun 2 LP to‘plang',
    maqsad: 2,
    mukofotLp: 1,
  },
  {
    id: 'ikki_oyin',
    sarlavha: 'Turli o‘yinlar',
    izoh: '2 xil o‘yin o‘ynang',
    maqsad: 2,
    mukofotLp: 2,
  },
]

/**
 * Foydalanuvchi bugun haqiqiy o‘yin o‘ynaganida Streakni atomar yangilaydi.
 * Har 7 kunlik karrali seriyada (7, 14, 21...) idempotent +5 LP bonus beriladi.
 */
export async function kunlikStreakYangila(tx, userId, hozir = new Date()) {
  const bugun = toshkentSanaKaliti(hozir)
  const kecha = kechagiToshkentKuni(hozir)

  let profil = await tx.ilovaArenaProfil.findUnique({ where: { userId } })
  if (!profil) {
    profil = await tx.ilovaArenaProfil.upsert({
      where: { userId },
      create: {
        userId,
        streakSoni: 1,
        engUzunStreak: 1,
        oxirgiFaolKun: bugun,
      },
      update: {},
    })
    if (profil.oxirgiFaolKun === bugun && (profil.streakSoni || 0) === 1) {
      return { yangilandi: true, streakSoni: 1, engUzunStreak: Math.max(1, profil.engUzunStreak || 1), bonusLp: 0 }
    }
  }

  if (profil.oxirgiFaolKun === bugun) {
    return { yangilandi: false, streakSoni: profil.streakSoni || 0, bonusLp: 0 }
  }

  const yangiStreak = profil.oxirgiFaolKun === kecha ? Math.max(1, (profil.streakSoni || 0) + 1) : 1
  const engUzun = Math.max(profil.engUzunStreak || 0, yangiStreak)

  await tx.ilovaArenaProfil.update({
    where: { userId },
    data: {
      streakSoni: yangiStreak,
      engUzunStreak: engUzun,
      oxirgiFaolKun: bugun,
    },
  })

  let bonusLp = 0
  if (yangiStreak >= 7 && yangiStreak % 7 === 0) {
    const res = await arenaLpQosh(tx, {
      userId,
      oyin: 'streak',
      sabab: '7-kunlik-olov',
      miqdor: 5,
      takroriy: false,
      noyobKalit: `streak7:${userId}:${bugun}`,
      meta: { streakSoni: yangiStreak },
      hozir,
    })
    bonusLp = res.qoshildi || 0
  }

  return { yangilandi: true, streakSoni: yangiStreak, engUzunStreak: engUzun, bonusLp }
}

async function bugungiFaoliyatOl(userId, hozir = new Date()) {
  const { bugun, boshi, ertaga } = toshkentKunChegarasi(hozir)
  const [bugungiJurnallar, bugungiModul, row2048, olinganBonuslar, profilRow] = await Promise.all([
    prisma.ilovaArenaLpJurnal.findMany({
      where: { userId, yaratilganAt: { gte: boshi, lt: ertaga } },
      select: { oyin: true, miqdor: true, noyobKalit: true },
    }),
    prisma.ilovaArenaOyinHolat.findMany({
      where: { userId, oxirgiOyinAt: { gte: boshi, lt: ertaga } },
      select: { oyinSlug: true, oynalganSoni: true },
    }),
    prisma.ilovaArena2048.findUnique({
      where: { userId },
      select: { oxirgiYurishAt: true },
    }),
    prisma.ilovaArenaLpJurnal.findMany({
      where: {
        userId,
        oyin: 'quest',
        noyobKalit: { startsWith: `quest:${bugun}:` },
      },
      select: { noyobKalit: true },
    }),
    prisma.ilovaArenaProfil.findUnique({
      where: { userId },
      select: { streakSoni: true, engUzunStreak: true, oxirgiFaolKun: true },
    }),
  ])

  const turliOyinlar = new Set()
  let oyinLpBugun = 0
  for (const j of bugungiJurnallar) {
    if (HAQIQIY_OYIN_EXCL.has(j.oyin)) continue
    turliOyinlar.add(j.oyin)
    oyinLpBugun += Math.max(0, Number(j.miqdor) || 0)
  }

  let sprintBugun = 0
  for (const m of bugungiModul) {
    if (m.oynalganSoni > 0) turliOyinlar.add(m.oyinSlug)
    if (m.oyinSlug === 'formula-sprint' && m.oynalganSoni > 0) sprintBugun = 1
  }

  if (row2048?.oxirgiYurishAt && row2048.oxirgiYurishAt >= boshi && row2048.oxirgiYurishAt < ertaga) {
    turliOyinlar.add('2048')
  }

  const olinganSet = new Set(olinganBonuslar.map((b) => b.noyobKalit))
  return {
    bugun,
    sprintBugun,
    oyinLpBugun,
    turliOyinSoni: turliOyinlar.size,
    faolBugun: turliOyinlar.size > 0,
    olinganSet,
    profilRow,
  }
}

/**
 * Hub va Profil uchun kunlik 3 ta topshiriq hamda Streak holatini qaytaradi.
 */
export async function kunlikTopshiriqlarHolati(userId, hozir = new Date()) {
  if (!userId) return null
  let f = await bugungiFaoliyatOl(userId, hozir)

  // Legacy o‘yinda bugun faol bo‘lib, hali streaki yozilmagan bo‘lsa — avtomatik sinxronlaymiz
  if (f.faolBugun && f.profilRow?.oxirgiFaolKun !== f.bugun) {
    try {
      await prisma.$transaction((tx) => kunlikStreakYangila(tx, userId, hozir), { maxWait: 10_000, timeout: 25_000 })
      f = await bugungiFaoliyatOl(userId, hozir)
    } catch {}
  }

  const progressMap = {
    sprint_1: Math.min(1, f.sprintBugun),
    arena_2lp: Math.min(2, f.oyinLpBugun),
    ikki_oyin: Math.min(2, f.turliOyinSoni),
  }

  const topshiriqlar = KUNLIK_TOPSHIRIQLAR_SHABLON.map((t) => {
    const joriy = progressMap[t.id] || 0
    const bajarildi = joriy >= t.maqsad
    const olingan = f.olinganSet.has(`quest:${f.bugun}:${t.id}:${userId}`)
    return {
      ...t,
      joriy,
      bajarildi,
      olingan,
    }
  })

  const kecha = kechagiToshkentKuni(hozir)
  const rawStreak = f.profilRow?.streakSoni || 0
  const streakTirig = f.profilRow?.oxirgiFaolKun === f.bugun || f.profilRow?.oxirgiFaolKun === kecha
  const joriyStreak = streakTirig ? rawStreak : 0
  const engUzun = f.profilRow?.engUzunStreak || 0
  const haftalikQadam = joriyStreak === 0 ? 0 : ((joriyStreak - 1) % 7) + 1

  return {
    bugun: f.bugun,
    streak: {
      joriy: joriyStreak,
      engUzun,
      faolBugun: f.profilRow?.oxirgiFaolKun === f.bugun,
      haftalikQadam,
    },
    topshiriqlar,
    bajarilganSoni: topshiriqlar.filter((t) => t.bajarildi).length,
    olinganSoni: topshiriqlar.filter((t) => t.olingan).length,
  }
}

/**
 * Bajarilgan kunlik topshiriq mukofotini idempotent ravishda beradi.
 */
export async function kunlikTopshiriqOl(userId, topshiriqId, hozir = new Date()) {
  const shablon = KUNLIK_TOPSHIRIQLAR_SHABLON.find((t) => t.id === topshiriqId)
  if (!shablon) return { ok: false, status: 404, error: 'Topshiriq topilmadi' }

  const holat = await kunlikTopshiriqlarHolati(userId, hozir)
  const item = holat?.topshiriqlar?.find((t) => t.id === topshiriqId)
  if (!item || !item.bajarildi) {
    return { ok: false, status: 400, error: 'Topshiriq hali bajarilmagan' }
  }
  if (item.olingan) {
    return { ok: false, status: 409, error: 'Bu mukofot allaqachon olingan' }
  }

  const kalit = `quest:${holat.bugun}:${topshiriqId}:${userId}`
  const natija = await prisma.$transaction(async (tx) => {
    const lp = await arenaLpQosh(tx, {
      userId,
      oyin: 'quest',
      sabab: topshiriqId,
      miqdor: shablon.mukofotLp,
      takroriy: false,
      noyobKalit: kalit,
      meta: { bugun: holat.bugun, topshiriqId },
      hozir,
    })
    return lp
  }, { maxWait: 10_000, timeout: 25_000 })

  if (natija.dublikat) {
    return { ok: false, status: 409, error: 'Bu mukofot allaqachon olingan' }
  }

  const yangiKunlik = await kunlikTopshiriqlarHolati(userId, hozir)
  return {
    ok: true,
    qoshildi: natija.qoshildi,
    arenaProfil: natija.profil || arenaProfilFormatla(null, hozir),
    kunlik: yangiKunlik,
  }
}

/**
 * 6 ta real yutuq nishoni — faqat DB dagi haqiqiy natijalardan hisoblanadi.
 */
export async function yutuqlarHolatiOl(userId, prefetched = null) {
  if (!userId) return []
  let profilRow = prefetched?.profilRow
  let row2048 = prefetched?.row2048
  let modulHolatlar = prefetched?.modulHolatlar
  let lpOyinlar = prefetched?.lpOyinlar
  let refTasdiqlangan = prefetched?.refTasdiqlangan

  const missing = []
  if (profilRow === undefined) {
    missing.push(
      prisma.ilovaArenaProfil
        .findUnique({ where: { userId }, select: { jamiLp: true, engUzunStreak: true, streakSoni: true } })
        .then((v) => { profilRow = v }),
    )
  }
  if (row2048 === undefined) {
    missing.push(
      prisma.ilovaArena2048
        .findUnique({ where: { userId }, select: { engYuqoriElement: true, engYuqoriBall: true } })
        .then((v) => { row2048 = v }),
    )
  }
  if (modulHolatlar === undefined) {
    missing.push(
      prisma.ilovaArenaOyinHolat
        .findMany({ where: { userId }, select: { oyinSlug: true, engYuqoriBall: true, oynalganSoni: true } })
        .then((v) => { modulHolatlar = v }),
    )
  }
  if (lpOyinlar === undefined) {
    missing.push(
      prisma.ilovaArenaLpJurnal
        .groupBy({ by: ['oyin'], where: { userId }, _count: { _all: true } })
        .then((v) => { lpOyinlar = v }),
    )
  }
  if (refTasdiqlangan === undefined) {
    missing.push(
      prisma.ilovaArenaReferal
        .count({ where: { taklifQiluvchi: userId, holat: 'tasdiqlangan' } })
        .then((v) => { refTasdiqlangan = v }),
    )
  }
  if (missing.length) await Promise.all(missing)

  const oynalganOyinlar = new Set()
  if ((row2048?.engYuqoriBall || 0) > 0) oynalganOyinlar.add('2048')
  for (const m of modulHolatlar || []) {
    if ((m.oynalganSoni || 0) > 0) oynalganOyinlar.add(m.oyinSlug)
  }
  for (const g of lpOyinlar || []) {
    if (!HAQIQIY_OYIN_EXCL.has(g.oyin) && (g._count?._all || 0) > 0) oynalganOyinlar.add(g.oyin)
  }

  const sprintRow = modulHolatlar.find((m) => m.oyinSlug === 'formula-sprint')
  const sprintBall = sprintRow?.engYuqoriBall || 0
  const maxEl = row2048?.engYuqoriElement || 0
  const jamiLp = profilRow?.jamiLp || 0
  const engUzunStreak = Math.max(profilRow?.engUzunStreak || 0, profilRow?.streakSoni || 0)
  const kashf = oynalganOyinlar.size

  return [
    {
      kod: 'birinchi_galaba',
      nomi: 'Ilk qadam',
      izoh: '1 LP to‘plang',
      joriy: Math.min(1, jamiLp),
      maqsad: 1,
      ochiq: jamiLp >= 1,
    },
    {
      kod: 'olov_7',
      nomi: '7 kunlik olov',
      izoh: 'Ketma-ket 7 kun',
      joriy: Math.min(7, engUzunStreak),
      maqsad: 7,
      ochiq: engUzunStreak >= 7,
    },
    {
      kod: 'uglerod_2048',
      nomi: 'Uglerod kashfiyoti',
      izoh: '2048 da C (6) oching',
      joriy: Math.min(6, maxEl),
      maqsad: 6,
      ochiq: maxEl >= 6,
    },
    {
      kod: 'sprint_ustasi',
      nomi: 'Sprint ustasi',
      izoh: 'Sprintda 150+ ball',
      joriy: Math.min(150, sprintBall),
      maqsad: 150,
      ochiq: sprintBall >= 150,
    },
    {
      kod: 'kashfiyotchi',
      nomi: 'Kashfiyotchi',
      izoh: '6 xil o‘yin sinang',
      joriy: Math.min(6, kashf),
      maqsad: 6,
      ochiq: kashf >= 6,
    },
    {
      kod: 'elchi',
      nomi: 'Arena elchisi',
      izoh: '3 do‘st taklif qiling',
      joriy: Math.min(3, refTasdiqlangan),
      maqsad: 3,
      ochiq: refTasdiqlangan >= 3,
    },
  ]
}
