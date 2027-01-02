// lib/ilova-arena-lp.js
// Kimyo Arena uchun yagona LP (Liga Points) yadrosi.
// Barcha 5 ta Arena o'yini (2048, pazl, redox, krossvord, sirli-element) va
// kelajakdagi Ligalar shu modul orqali ishlaydi. Kurs XP tizimidan mutlaqo alohida.

export const ARENA_OYINLAR = ['2048', 'pazl', 'redox', 'krossvord', 'sirli-element']
export const ARENA_ADMIN_ROLLAR = ['admin', 'superadmin', 'moderator']

// Qadrli LP iqtisodiyoti: takroriy o'yinlar uchun kunlik umumiy chegara
export const ARENA_KUNLIK_TAKRORIY_LP_LIMIT = 10

// Har bir 4 ta o'yinning serverda tasdiqlangan haqiqiy identifikator chegaralari
export const ARENA_PAZL_SONI = 50 // 0..49
export const ARENA_REDOX_SONI = 9 // 0..8
export const ARENA_KROSSVORD_SONI = 34 // 0..33 (1 katta + 3 klassik + 30 sinf)
export const ARENA_SIRLI_ELEMENT_IDLAR = new Set([
  1, 2, 3, 4, 5, 6, 7, 8, 9, 10,
  11, 12, 13, 14, 15, 16, 17, 18,
  19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36,
  37, 38, 40, 42, 46, 47, 48, 50, 51, 53, 54,
  55, 56, 74, 76, 78, 79, 80, 82, 83, 86,
  88, 90, 92,
])

// 7 bosqichli qiyin, prestijli Ligalar zinapoyasi
export const ARENA_LIGALAR = [
  { kod: 'bronza', nomi: 'Bronza', minLp: 0 },
  { kod: 'kumush', nomi: 'Kumush', minLp: 100 },
  { kod: 'oltin', nomi: 'Oltin', minLp: 300 },
  { kod: 'platina', nomi: 'Platina', minLp: 750 },
  { kod: 'olmos', nomi: 'Olmos', minLp: 1500 },
  { kod: 'zumrad', nomi: 'Zumrad', minLp: 3000 },
  { kod: 'alximik', nomi: 'Alximik', minLp: 6000 },
]

const TOSHKENT_OFFSET_MS = 5 * 60 * 60 * 1000

export function toshkentSanaKaliti(hozir = new Date()) {
  const fmt = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Tashkent',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  })
  return fmt.format(hozir) // YYYY-MM-DD
}

export function mavsumKodOl(hozir = new Date()) {
  return toshkentSanaKaliti(hozir).slice(0, 7) // YYYY-MM
}

/**
 * Toshkent vaqti (Asia/Tashkent, UTC+5) bo‘yicha ISO haftaning aniq oralig‘i:
 * Dushanba 00:00:00 → keyingi Dushanba 00:00:00.
 */
export function toshkentHaftaChegarasi(hozir = new Date()) {
  const tMs = (hozir instanceof Date ? hozir.getTime() : Number(hozir) || Date.now()) + TOSHKENT_OFFSET_MS
  const tDate = new Date(tMs)
  const yil = tDate.getUTCFullYear()
  const oy = tDate.getUTCMonth()
  const kun = tDate.getUTCDate()
  // getUTCDay(): 0 = Yakshanba, 1 = Dushanba ... 6 = Shanba
  const dushanbadanFarq = (tDate.getUTCDay() + 6) % 7
  const haftaBoshiToshkentMs = Date.UTC(yil, oy, kun - dushanbadanFarq, 0, 0, 0)
  const boshiMs = haftaBoshiToshkentMs - TOSHKENT_OFFSET_MS
  const tugashiMs = boshiMs + 7 * 24 * 60 * 60 * 1000

  // ISO hafta raqami (Payshanba qoidasi)
  const payshanba = new Date(haftaBoshiToshkentMs + 3 * 24 * 60 * 60 * 1000)
  const isoYil = payshanba.getUTCFullYear()
  const yanvar4 = new Date(Date.UTC(isoYil, 0, 4))
  const yanvar4DushFarq = (yanvar4.getUTCDay() + 6) % 7
  const birinchiDushMs = Date.UTC(isoYil, 0, 4 - yanvar4DushFarq)
  const haftaRaqam = Math.floor((payshanba.getTime() - birinchiDushMs) / (7 * 24 * 60 * 60 * 1000)) + 1
  const haftaKod = `${isoYil}-W${String(haftaRaqam).padStart(2, '0')}`

  return {
    haftaKod,
    boshi: new Date(boshiMs),
    tugashi: new Date(tugashiMs),
  }
}

export function haftaKodOl(hozir = new Date()) {
  return toshkentHaftaChegarasi(hozir).haftaKod
}

export function ligaHisobla(lp = 0) {
  const ball = Math.max(0, Number(lp) || 0)
  let joriy = ARENA_LIGALAR[0]
  let keyingi = ARENA_LIGALAR[1] || null
  for (let i = 0; i < ARENA_LIGALAR.length; i++) {
    if (ball >= ARENA_LIGALAR[i].minLp) {
      joriy = ARENA_LIGALAR[i]
      keyingi = ARENA_LIGALAR[i + 1] || null
    }
  }
  return {
    kod: joriy.kod,
    nomi: joriy.nomi,
    minLp: joriy.minLp,
    keyingiKod: keyingi?.kod || null,
    keyingiNomi: keyingi?.nomi || null,
    keyingiMinLp: keyingi?.minLp ?? null,
    qolganLp: keyingi ? Math.max(0, keyingi.minLp - ball) : 0,
  }
}

export function arenaProfilFormatla(profil, hozir = new Date()) {
  const joriyMavsum = mavsumKodOl(hozir)
  const joriyHafta = haftaKodOl(hozir)
  const bugun = toshkentSanaKaliti(hozir)
  const jamiLp = Math.max(0, Number(profil?.jamiLp) || 0)
  const mavsumLp = profil?.mavsumKod === joriyMavsum ? Math.max(0, Number(profil?.mavsumLp) || 0) : 0
  const haftaLp = profil?.haftaKod === joriyHafta ? Math.max(0, Number(profil?.haftaLp) || 0) : 0
  const kunlikLp = profil?.kunlikSana === bugun ? Math.max(0, Number(profil?.kunlikLp) || 0) : 0
  const liga = ligaHisobla(jamiLp)
  return {
    jamiLp,
    mavsumLp,
    mavsumKod: joriyMavsum,
    haftaLp,
    haftaKod: joriyHafta,
    ligaKod: liga.kod,
    ligaNomi: liga.nomi,
    keyingiLigaNomi: liga.keyingiNomi,
    keyingiLigagacha: liga.qolganLp,
    kunlikTakroriyLp: kunlikLp,
    kunlikTakroriyLimit: ARENA_KUNLIK_TAKRORIY_LP_LIMIT,
  }
}

export function arenaOyinKalitiniTekshir(oyin, kalit) {
  const son = Number(kalit)
  if (!Number.isInteger(son)) return { ok: false, xato: 'O‘yin identifikatori noto‘g‘ri' }
  if (oyin === 'pazl') {
    if (son >= 0 && son < ARENA_PAZL_SONI) return { ok: true, id: son }
    return { ok: false, xato: 'Pazl raqami diapazondan tashqarida' }
  }
  if (oyin === 'redox') {
    if (son >= 0 && son < ARENA_REDOX_SONI) return { ok: true, id: son }
    return { ok: false, xato: 'Reaksiya raqami diapazondan tashqarida' }
  }
  if (oyin === 'krossvord') {
    if (son >= 0 && son < ARENA_KROSSVORD_SONI) return { ok: true, id: son }
    return { ok: false, xato: 'Krossvord raqami diapazondan tashqarida' }
  }
  if (oyin === 'sirli-element') {
    if (ARENA_SIRLI_ELEMENT_IDLAR.has(son)) return { ok: true, id: son }
    return { ok: false, xato: 'Sirli element raqami ro‘yxatda yo‘q' }
  }
  return { ok: false, xato: 'Noma’lum Arena o‘yini' }
}

/**
 * Prisma tranzaksiyasi ichida xavfsiz, idempotent va kunlik limitli LP qo'shish.
 * @param {object} tx - Prisma transaction client (yoki prisma)
 * @param {object} params
 * @returns {Promise<{ qoshildi: number, dublikat: boolean, limitgaYetdi: boolean, profil: object }>}
 */
export async function arenaLpQosh(
  tx,
  {
    userId,
    oyin,
    sabab,
    miqdor,
    takroriy = false,
    noyobKalit = null,
    meta = null,
    hozir = new Date(),
  },
) {
  const sora = Math.max(0, Math.floor(Number(miqdor) || 0))
  const bugun = toshkentSanaKaliti(hozir)
  const mavsum = mavsumKodOl(hozir)
  const hafta = haftaKodOl(hozir)

  // Mavjud profilni avval findUnique bilan o'qiymiz — bo'sh update:{} bilan updatedAt ni bekor o'zgartirmaslik uchun
  let findUniqueFn = null
  try {
    const fn = tx.ilovaArenaProfil?.findUnique
    if (typeof fn === 'function') findUniqueFn = fn.bind(tx.ilovaArenaProfil)
  } catch {}
  let mavjud = findUniqueFn ? await findUniqueFn({ where: { userId } }) : null
  if (!mavjud) {
    mavjud = await tx.ilovaArenaProfil.upsert({
      where: { userId },
      create: {
        userId,
        jamiLp: 0,
        mavsumLp: 0,
        mavsumKod: mavsum,
        haftaLp: 0,
        haftaKod: hafta,
        ligaKod: 'bronza',
        kunlikLp: 0,
        kunlikSana: bugun,
      },
      update: {},
    })
  }

  // Real PostgreSQL tranzaksiyasida qatorni FOR UPDATE bilan qulflab,
  // parallel so'rovlarda kunlik/mavsumiy/haftalik LP limit va poygalarni butunlay yopamiz.
  if (typeof tx?.$queryRaw === 'function') {
    const qulflangan = await tx.$queryRaw`
      SELECT "id", "userId", "jamiLp", "mavsumLp", "mavsumKod", "haftaLp", "haftaKod", "ligaKod", "kunlikLp", "kunlikSana"
      FROM "IlovaArenaProfil"
      WHERE "userId" = ${userId}
      FOR UPDATE
    `
    if (Array.isArray(qulflangan) && qulflangan[0]) {
      mavjud = qulflangan[0]
    }
  }

  if (sora <= 0) {
    return { qoshildi: 0, dublikat: false, limitgaYetdi: false, profil: arenaProfilFormatla(mavjud, hozir) }
  }

  // Idempotentlik tekshiruvi: bir xil noyobKalit 2 marta hisoblanmaydi
  if (noyobKalit) {
    const oldingi = await tx.ilovaArenaLpJurnal.findUnique({ where: { noyobKalit } })
    if (oldingi) {
      return { qoshildi: 0, dublikat: true, limitgaYetdi: false, profil: arenaProfilFormatla(mavjud, hozir) }
    }
  }

  const joriyKunlik = mavjud.kunlikSana === bugun ? mavjud.kunlikLp : 0
  const joriyMavsumLp = mavjud.mavsumKod === mavsum ? mavjud.mavsumLp : 0

  let beriladigan = sora
  let limitgaYetdi = false
  if (takroriy) {
    const qolgan = Math.max(0, ARENA_KUNLIK_TAKRORIY_LP_LIMIT - joriyKunlik)
    beriladigan = Math.min(sora, qolgan)
    if (beriladigan < sora) limitgaYetdi = true
  }

  if (beriladigan <= 0) {
    return { qoshildi: 0, dublikat: false, limitgaYetdi: true, profil: arenaProfilFormatla(mavjud, hozir) }
  }

  // PostgreSQL faol tranzaksiyasida P2002 butun tranzaksiyani 25P02 (aborted) holatiga
  // tushirmasligi uchun noyobKalit borida ON CONFLICT DO NOTHING (createMany skipDuplicates) ishlatamiz.
  const jurnalData = {
    userId,
    oyin,
    sabab,
    miqdor: beriladigan,
    mavsumKod: mavsum,
    noyobKalit: noyobKalit || null,
    meta: meta || undefined,
  }
  if (noyobKalit && typeof tx?.ilovaArenaLpJurnal?.createMany === 'function') {
    const yaratildi = await tx.ilovaArenaLpJurnal.createMany({
      data: [jurnalData],
      skipDuplicates: true,
    })
    if (Number(yaratildi?.count) === 0) {
      return { qoshildi: 0, dublikat: true, limitgaYetdi: false, profil: arenaProfilFormatla(mavjud, hozir) }
    }
  } else {
    try {
      await tx.ilovaArenaLpJurnal.create({ data: jurnalData })
    } catch (err) {
      // Mock/fallback muhitda P2002 chiqsa dublikat sifatida xavfsiz qaytamiz
      if (err?.code === 'P2002' && noyobKalit) {
        return { qoshildi: 0, dublikat: true, limitgaYetdi: false, profil: arenaProfilFormatla(mavjud, hozir) }
      }
      throw err
    }
  }

  const yangiMavsum = joriyMavsumLp + beriladigan
  const kunlikYangilash = takroriy
    ? {
        kunlikLp: mavjud.kunlikSana === bugun ? { increment: beriladigan } : beriladigan,
        kunlikSana: bugun,
      }
    : mavjud.kunlikSana === bugun
      ? {}
      : { kunlikLp: 0, kunlikSana: bugun }

  const yangilanganDastlabki = await tx.ilovaArenaProfil.update({
    where: { userId },
    data: {
      jamiLp: { increment: beriladigan },
      mavsumLp: mavjud.mavsumKod === mavsum ? { increment: beriladigan } : yangiMavsum,
      mavsumKod: mavsum,
      haftaLp: mavjud.haftaKod === hafta ? { increment: beriladigan } : beriladigan,
      haftaKod: hafta,
      ...kunlikYangilash,
    },
  })
  const liga = ligaHisobla(yangilanganDastlabki.jamiLp)
  const yangilangan =
    yangilanganDastlabki.ligaKod !== liga.kod
      ? await tx.ilovaArenaProfil.update({
          where: { userId },
          data: { ligaKod: liga.kod },
        })
      : yangilanganDastlabki

  return {
    qoshildi: beriladigan,
    dublikat: false,
    limitgaYetdi,
    profil: arenaProfilFormatla(yangilangan, hozir),
  }
}
