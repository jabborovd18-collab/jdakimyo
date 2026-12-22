// lib/ilova-bepul.js
// JDA Kimyo ilovasining 1-bosqich (faqat bepul bo'limlar) yagona server ruxsat va filtrlash qoidalari.
// Orqaga qaytarish (2-bosqich pullik kurslarni yoqish): ILOVA_BEPUL_BOSQICH=false muhit o'zgaruvchisi orqali 1 qadamda boshqariladi.
import { prisma } from './prisma'
import { DUEL_SAVOL_SONI, duelSavollariniTanla, testHolatiniHisobla } from './ilova-kurs'
import { testDarsRaqaminiAjrat } from './ilova-video'

export const RUXSAT_TEST_TURLARI = ['kurs', 'sinf', 'abituriyent']
export const MIN_SINF = 5
export const MAX_SINF = 11

export const BEPUL_YOPILGAN_XABARLAR = {
  kurs: 'Kurslar hozircha yopiq. Sinf testlari, abituriyent testlari, duel, reyting va ochiq audioboblardan bepul foydalanishingiz mumkin.',
  sinov: 'Uch kunlik sinov hozircha berilmaydi. Ro‘yxatdan o‘tgan foydalanuvchilar uchun ochiq testlar, duel va tanlangan audioboblar bepul.',
  tolov: 'Kurslar savdosi va to‘lov qabul qilish vaqtincha yopiq.',
  video: 'Kurs videodarslari hozircha yopiq.',
  qollanma: 'Kurs PDF qo‘llanmalari hozircha yopiq.',
  masala: 'Daftar va masala tekshiruvi bo‘limi hozircha yopiq.',
  audio: 'Bu audiobob hozircha yopiq.',
  test: 'Bu test hozircha yopiq.',
  duel: 'Bu duel guruhi hozircha yopiq.',
}

export function ilovaFaqatBepulBosqichmi() {
  return process.env.ILOVA_BEPUL_BOSQICH !== 'false'
}

export function testTuriniTekshir({ testTuri, sinf } = {}) {
  const xomTur = testTuri === undefined || testTuri === null || testTuri === ''
    ? 'kurs'
    : String(testTuri).trim().toLowerCase()

  if (!RUXSAT_TEST_TURLARI.includes(xomTur)) {
    return { ok: false, xato: 'Test turi noto‘g‘ri tanlandi.' }
  }

  if (xomTur === 'sinf') {
    const raqam = Number(sinf)
    if (!Number.isInteger(raqam) || raqam < MIN_SINF || raqam > MAX_SINF) {
      return { ok: false, xato: `Sinf testi uchun sinf raqamini (${MIN_SINF}–${MAX_SINF}) tanlang.` }
    }
    return { ok: true, testTuri: 'sinf', sinf: raqam }
  }

  return { ok: true, testTuri: xomTur, sinf: null }
}

export function bepulTestTurimi(test) {
  if (!test) return false
  if (test.testTuri === 'abituriyent') return true
  if (test.testTuri === 'sinf') {
    return Number.isInteger(test.sinf) && test.sinf >= MIN_SINF && test.sinf <= MAX_SINF
  }
  return false
}

/**
 * Bepul testlarni aniq sinf va turkum tartibida saralaydi:
 * 7-sinf (1..N) -> 8-sinf (1..N) -> 9-sinf (1..N) -> 10-sinf (1..N) -> Abituriyent testlari.
 */
export function bepulTestlarniTartibla(testlar = []) {
  return [...(Array.isArray(testlar) ? testlar : [])].sort((a, b) => {
    const aTur = a?.testTuri === 'sinf' ? 0 : 1
    const bTur = b?.testTuri === 'sinf' ? 0 : 1
    if (aTur !== bTur) return aTur - bTur

    if (aTur === 0) {
      const aSinf = Number.isInteger(a?.sinf) ? a.sinf : 999
      const bSinf = Number.isInteger(b?.sinf) ? b.sinf : 999
      if (aSinf !== bSinf) return aSinf - bSinf
    }

    const aTartib = Number.isFinite(Number(a?.tartib)) ? Number(a.tartib) : 0
    const bTartib = Number.isFinite(Number(b?.tartib)) ? Number(b.tartib) : 0
    if (aTartib !== bTartib) return aTartib - bTartib

    const aVaqt = a?.createdAt ? new Date(a.createdAt).getTime() : 0
    const bVaqt = b?.createdAt ? new Date(b.createdAt).getTime() : 0
    if (aVaqt !== bVaqt) return bVaqt - aVaqt

    return String(a?.id || '').localeCompare(String(b?.id || ''))
  })
}

export function bepulTestMaydonlariTozami(test, { jadvalTekshir = false } = {}) {
  if (!bepulTestTurimi(test)) return false
  if (test.holat !== 'faol') return false
  if (test.majburiyVideoId) return false
  if (test.kurs && test.kurs.faol === false) return false
  if (jadvalTekshir && !testHolatiniHisobla(test).ochiq) return false
  return true
}

/**
 * Berilgan testlar ro'yxatidan faqat haqiqiy bepul (`sinf` / `abituriyent`), faol,
 * majburiy videoga yoki ketma-ket dars zanjiriga bog'lanmagan testlarni ajratib qaytaradi.
 */
export async function bepulOchiqTestlarniAjrat(testlar = [], db = prisma, { jadvalTekshir = false } = {}) {
  const nomzodlar = (Array.isArray(testlar) ? testlar : []).filter((t) =>
    bepulTestMaydonlariTozami(t, { jadvalTekshir }),
  )
  if (nomzodlar.length === 0) return []

  const darsBoglanganNomzodlar = nomzodlar.filter((t) => {
    // Quiz katalogiga tegishli va ketma-ket bo'lmagan sinf/abituriyent testlarida
    // kurs videosi/PDF/masalasi bo'lmaydi — 1000+ yuklamada har so'rovda 4 ta ortiqcha DB so'rovini tejaymiz.
    if (t.kurs?.turkumTuri === 'quiz' && t.kurs?.ketmaKet === false) return false
    const darsR = Number.isInteger(t.darsRaqam) ? t.darsRaqam : testDarsRaqaminiAjrat(t)
    return (darsR && darsR > 0) || Boolean(t.kurs?.ketmaKet)
  })
  if (darsBoglanganNomzodlar.length === 0) return nomzodlar

  const kursIds = [...new Set(darsBoglanganNomzodlar.map((t) => t.kursId).filter(Boolean))]
  if (kursIds.length === 0) return nomzodlar

  const [kurslar, videolar, qollanmalar, masalalar] = await Promise.all([
    typeof db?.kurs?.findMany === 'function'
      ? db.kurs.findMany({
          where: { id: { in: kursIds } },
          select: { id: true, faol: true, ketmaKet: true },
        })
      : Promise.resolve([]),
    typeof db?.kursVideo?.findMany === 'function'
      ? db.kursVideo.findMany({
          where: { kursId: { in: kursIds }, holat: 'faol' },
          select: { kursId: true, darsRaqam: true, bolim: true, majburiyKorish: true },
        })
      : Promise.resolve([]),
    typeof db?.kursQollanma?.findMany === 'function'
      ? db.kursQollanma.findMany({
          where: { kursId: { in: kursIds }, holat: 'faol', majburiy: true },
          select: { kursId: true, darsRaqam: true },
        })
      : Promise.resolve([]),
    typeof db?.kursMasalaToplam?.findMany === 'function'
      ? db.kursMasalaToplam.findMany({
          where: { kursId: { in: kursIds }, holat: 'faol', majburiy: true },
          select: { kursId: true, darsRaqam: true },
        })
      : Promise.resolve([]),
  ])

  const kursMap = new Map(kurslar.map((k) => [k.id, k]))
  const yopiqKursDarsSet = new Set()
  for (const v of videolar) {
    if ((v.bolim === 'dars' || v.majburiyKorish) && Number(v.darsRaqam) > 0) {
      yopiqKursDarsSet.add(`${v.kursId}:${v.darsRaqam}`)
    }
  }
  for (const q of qollanmalar) {
    if (Number(q.darsRaqam) > 0) yopiqKursDarsSet.add(`${q.kursId}:${q.darsRaqam}`)
  }
  for (const m of masalalar) {
    if (Number(m.darsRaqam) > 0) yopiqKursDarsSet.add(`${m.kursId}:${m.darsRaqam}`)
  }

  return nomzodlar.filter((t) => {
    const k = t.kurs || kursMap.get(t.kursId)
    if (k && k.faol === false) return false
    const darsR = Number.isInteger(t.darsRaqam) ? t.darsRaqam : testDarsRaqaminiAjrat(t)
    if (k?.ketmaKet && darsR && darsR > 0) return false
    if (darsR && darsR > 0 && yopiqKursDarsSet.has(`${t.kursId}:${darsR}`)) return false
    return true
  })
}

export function bepulAudioRuxsatlimi(audio) {
  if (!audio) return false
  if (audio.bepul !== true) return false
  if (audio.holat !== 'faol') return false
  if (audio.kurs && audio.kurs.faol === false) return false
  return true
}

function sinfTartibRaqami(nom) {
  const m = String(nom || '').match(/(\d{1,2})\s*-?\s*sinf/i)
  return m ? Number(m[1]) : 999
}

/**
 * Turli sinf audiokitoblaridan (7-, 8-, 9-, 10-sinf audio kitobi) kelgan boblarni
 * avval sinf/kitob bo‘yicha, so‘ng darsRaqam va tartib bo‘yicha guruhlab tartiblaydi.
 */
export function bepulAudiolarniTartibla(audiolar = []) {
  return [...(Array.isArray(audiolar) ? audiolar : [])].sort((a, b) => {
    const aSinf = sinfTartibRaqami(a?.kurs?.nomi || a?.kursNomi)
    const bSinf = sinfTartibRaqami(b?.kurs?.nomi || b?.kursNomi)
    if (aSinf !== bSinf) return aSinf - bSinf

    const aKursTartib = Number(a?.kurs?.tartib ?? a?.kursTartib ?? 0)
    const bKursTartib = Number(b?.kurs?.tartib ?? b?.kursTartib ?? 0)
    if (aKursTartib !== bKursTartib) return aKursTartib - bKursTartib

    const aKursNom = String(a?.kurs?.nomi || a?.kursNomi || '')
    const bKursNom = String(b?.kurs?.nomi || b?.kursNomi || '')
    const nomFarq = aKursNom.localeCompare(bKursNom, 'uz', { numeric: true })
    if (nomFarq !== 0) return nomFarq

    const darsFarq = (Number(a?.darsRaqam) || 0) - (Number(b?.darsRaqam) || 0)
    if (darsFarq !== 0) return darsFarq

    const tartibFarq = (Number(a?.tartib) || 0) - (Number(b?.tartib) || 0)
    if (tartibFarq !== 0) return tartibFarq

    return new Date(a?.createdAt || 0).getTime() - new Date(b?.createdAt || 0).getTime()
  })
}

export async function bepulAudioRootNodeOl(db = prisma, { ochiq = false } = {}) {
  const top = typeof db?.kurs?.findMany === 'function'
    ? await db.kurs.findMany({
        where: { faol: true, turkumTuri: 'audio' },
        orderBy: [{ tartib: 'asc' }, { createdAt: 'asc' }],
        select: {
          id: true,
          otaId: true,
          slug: true,
          nomi: true,
          qisqaNomi: true,
          tavsif: true,
          rang: true,
          turkumTuri: true,
        },
      })
    : []

  const ildiz =
    top.find((k) => !k.otaId && k.slug === 'audio-kitoblar') ||
    top.find((k) => !k.otaId) ||
    top[0] ||
    null

  if (!ildiz) return null
  return {
    id: ildiz.id,
    otaId: null,
    slug: ildiz.slug,
    nomi: ildiz.nomi || 'Audio kitoblar',
    qisqaNomi: ildiz.qisqaNomi || 'Audio',
    tavsif: ildiz.tavsif || null,
    rang: ildiz.rang || '#f43f5e',
    turkumTuri: 'audio',
    narxSom: 0,
    obunaKun: 0,
    ochiq: Boolean(ochiq),
    azolikManba: null,
    bolalar: [],
  }
}

export function duelGuruhSlugYasa(testTuri, sinf = null) {
  if (testTuri === 'sinf' && Number.isInteger(sinf)) {
    return `bepul-duel-sinf-${sinf}`
  }
  if (testTuri === 'abituriyent') {
    return 'bepul-duel-abituriyent'
  }
  return null
}

export function duelGuruhSlugParsla(slug) {
  const s = String(slug || '').trim().toLowerCase()
  if (s === 'bepul-duel-abituriyent') {
    return { testTuri: 'abituriyent', sinf: null, nomi: 'Abituriyent testlari' }
  }
  const m = s.match(/^bepul-duel-sinf-(\d{1,2})$/)
  if (m) {
    const sinf = Number(m[1])
    if (Number.isInteger(sinf) && sinf >= MIN_SINF && sinf <= MAX_SINF) {
      return { testTuri: 'sinf', sinf, nomi: `${sinf}-sinf testlari` }
    }
  }
  return null
}

/**
 * Duel xonasining kursi 1-bosqich bepul duel guruhiga tegishliligini
 * to'liq testlar katalogini qayta yuklamasdan aniqlaydi.
 */
export function bepulDuelKursimi(kurs) {
  if (!kurs || typeof kurs !== 'object') return false
  if (kurs.turkumTuri === 'bepul_duel') return true
  return Boolean(duelGuruhSlugParsla(kurs.slug))
}

async function duelGuruhKursiniTaminla(db, { slug, nomi, tartib = 900 }) {
  if (typeof db?.kurs?.findUnique === 'function') {
    const bor = await db.kurs.findUnique({
      where: { slug },
      select: { id: true, slug: true, nomi: true, faol: true, turkumTuri: true },
    })
    if (bor) {
      if (!bor.faol && typeof db?.kurs?.update === 'function') {
        await db.kurs.update({ where: { id: bor.id }, data: { faol: true } }).catch(() => {})
      }
      return bor
    }
  } else if (typeof db?.kurs?.findMany === 'function') {
    const royxat = await db.kurs.findMany()
    const bor = royxat.find((k) => k?.slug === slug)
    if (bor) return bor
  }

  if (typeof db?.kurs?.create !== 'function') {
    return { id: slug, slug, nomi, faol: true, turkumTuri: 'bepul_duel' }
  }

  try {
    return await db.kurs.create({
      data: {
        slug,
        nomi,
        qisqaNomi: nomi,
        turkumTuri: 'bepul_duel',
        narxSom: 0,
        obunaKun: 0,
        ketmaKet: false,
        faol: true,
        tartib,
      },
      select: { id: true, slug: true, nomi: true, faol: true, turkumTuri: true },
    })
  } catch (err) {
    if (err?.code === 'P2002' && typeof db?.kurs?.findUnique === 'function') {
      const bor = await db.kurs.findUnique({
        where: { slug },
        select: { id: true, slug: true, nomi: true, faol: true, turkumTuri: true },
      })
      if (bor) return bor
    }
    throw err
  }
}

function validDuelSavolmi(s) {
  return Boolean(
    s &&
      s.id &&
      s.matn &&
      Array.isArray(s.variantlar) &&
      s.variantlar.length >= 2 &&
      s.togriId,
  )
}

async function bankSanoqlariniOl(db, kursIds = []) {
  const map = new Map()
  if (!Array.isArray(kursIds) || kursIds.length === 0) return map

  try {
    if (typeof db?.kursSavolBank?.groupBy === 'function') {
      const guruhlar = await db.kursSavolBank.groupBy({
        by: ['kursId', 'darsRaqam'],
        where: { kursId: { in: kursIds }, faol: true },
        _count: { _all: true },
      })
      for (const q of guruhlar || []) {
        const kalit = `${q.kursId}:${Number.isInteger(q.darsRaqam) ? q.darsRaqam : 0}`
        map.set(kalit, Number(q?._count?._all) || 0)
      }
      return map
    }
  } catch (err) {
    if (!String(err?.message || '').includes('aniqlanmagan')) throw err
  }

  try {
    if (typeof db?.kursSavolBank?.findMany === 'function') {
      const qatorlar = await db.kursSavolBank.findMany({
        where: { kursId: { in: kursIds }, faol: true },
        select: { kursId: true, darsRaqam: true },
      })
      for (const q of qatorlar || []) {
        const kalit = `${q.kursId}:${Number.isInteger(q.darsRaqam) ? q.darsRaqam : 0}`
        map.set(kalit, (map.get(kalit) || 0) + 1)
      }
    }
  } catch (err) {
    if (!String(err?.message || '').includes('aniqlanmagan')) throw err
  }
  return map
}

/**
 * Bepul bosqichda faqat haqiqatan ochiq va kamida DUEL_SAVOL_SONI (10 ta) savoli bor
 * sinf / abituriyent test guruhlarini (`{ id, nomi, testTuri, sinf }`) qaytaradi.
 * Lobby va xonaga qo'shilishda 3 500+ bank savollarini to'liq tortmaslik uchun
 * sukut bo'yicha `savollarKerak: false` (faqat `groupBy` sanoqlari) ishlaydi.
 */
export async function bepulDuelGuruhlariniYukle(db = prisma, { savollarKerak = false } = {}) {
  const xomTestlar = typeof db?.kursMavzuTest?.findMany === 'function'
    ? await db.kursMavzuTest.findMany({
        where: {
          holat: 'faol',
          testTuri: { in: ['sinf', 'abituriyent'] },
          majburiyVideoId: null,
        },
        orderBy: [{ tartib: 'asc' }, { createdAt: 'desc' }],
        select: {
          id: true,
          kursId: true,
          slug: true,
          nomi: true,
          mavzuNomi: true,
          testTuri: true,
          sinf: true,
          tartib: true,
          darsRaqam: true,
          holat: true,
          boshlanishVaqti: true,
          tugashVaqti: true,
          majburiyVideoId: true,
          savolBankDanSoni: true,
          ...(savollarKerak ? { savollar: true } : {}),
          kurs: { select: { id: true, faol: true, ketmaKet: true, turkumTuri: true } },
        },
      })
    : []

  const ochiqTestlar = await bepulOchiqTestlarniAjrat(xomTestlar, db, { jadvalTekshir: true })
  if (ochiqTestlar.length === 0) {
    return { kurslar: [], guruhById: new Map() }
  }

  const bankliKursIds = [
    ...new Set(ochiqTestlar.filter((t) => (t.savolBankDanSoni || 0) > 0).map((t) => t.kursId).filter(Boolean)),
  ]

  let tayyorTestlar = ochiqTestlar
  if (savollarKerak) {
    const bankSavollar =
      bankliKursIds.length > 0 && typeof db?.kursSavolBank?.findMany === 'function'
        ? await db.kursSavolBank.findMany({
            where: { kursId: { in: bankliKursIds }, faol: true },
            orderBy: { createdAt: 'asc' },
          })
        : []

    const bankByKursDars = new Map()
    for (const b of bankSavollar) {
      const kalit = `${b.kursId}:${b.darsRaqam || 0}`
      if (!bankByKursDars.has(kalit)) bankByKursDars.set(kalit, [])
      bankByKursDars.get(kalit).push(b)
    }

    tayyorTestlar = ochiqTestlar.map((t) => {
      const r = (Number.isInteger(t.darsRaqam) ? t.darsRaqam : testDarsRaqaminiAjrat(t)) || 0
      const bank = bankByKursDars.get(`${t.kursId}:${r}`) || []
      const asosiy = Array.isArray(t.savollar) ? t.savollar : []
      return {
        ...t,
        savollar: t.savolBankDanSoni > 0 && bank.length > 0 ? bank : asosiy.length > 0 ? asosiy : bank,
      }
    })
  } else {
    const bankSanoqMap = await bankSanoqlariniOl(db, bankliKursIds)
    // Bankdan foydalanmaydigan (ichki JSON savolli) testlar bo'lsagina ularning savollarini yuklaymiz
    const ichkiTestIds = ochiqTestlar
      .filter((t) => (t.savolBankDanSoni || 0) <= 0)
      .map((t) => t.id)
    const ichkiSavolMap = new Map()
    if (ichkiTestIds.length > 0 && typeof db?.kursMavzuTest?.findMany === 'function') {
      const ichkiQatorlar = await db.kursMavzuTest.findMany({
        where: { id: { in: ichkiTestIds } },
        select: { id: true, savollar: true },
      })
      for (const row of ichkiQatorlar || []) {
        const list = Array.isArray(row.savollar) ? row.savollar : []
        ichkiSavolMap.set(row.id, list.filter(validDuelSavolmi).length)
      }
    }
    tayyorTestlar = ochiqTestlar.map((t) => {
      const r = (Number.isInteger(t.darsRaqam) ? t.darsRaqam : testDarsRaqaminiAjrat(t)) || 0
      const bankSoni = bankSanoqMap.get(`${t.kursId}:${r}`) || 0
      const ichkiSoni = Array.isArray(t.savollar)
        ? t.savollar.filter(validDuelSavolmi).length
        : ichkiSavolMap.get(t.id) || 0
      const jamiSavolSoni =
        t.savolBankDanSoni > 0 && bankSoni > 0 ? bankSoni : ichkiSoni > 0 ? ichkiSoni : bankSoni
      return {
        ...t,
        _duelSavolSoni: jamiSavolSoni,
      }
    })
  }

  // Tartib: avval sinflar o'sish tartibida (7, 8, 9, 10, 11), so'ng Abituriyent testlari
  const guruhMap = new Map()
  for (const t of tayyorTestlar) {
    const slug = duelGuruhSlugYasa(t.testTuri, t.sinf)
    if (!slug) continue
    if (!guruhMap.has(slug)) {
      const meta = duelGuruhSlugParsla(slug)
      guruhMap.set(slug, { ...meta, slug, testlar: [] })
    }
    guruhMap.get(slug).testlar.push(t)
  }

  const tartibliGuruhlar = [...guruhMap.values()].sort((a, b) => {
    if (a.testTuri !== b.testTuri) return a.testTuri === 'sinf' ? -1 : 1
    return (a.sinf || 99) - (b.sinf || 99)
  })

  const yaroqliGuruhlar = tartibliGuruhlar.filter((g) => {
    if (savollarKerak) {
      return duelSavollariniTanla(g.testlar, DUEL_SAVOL_SONI).length >= DUEL_SAVOL_SONI
    }
    const jamiSoni = g.testlar.reduce((sum, t) => sum + (Number(t._duelSavolSoni) || 0), 0)
    return jamiSoni >= DUEL_SAVOL_SONI
  })
  const kerakliSlugs = yaroqliGuruhlar.map((g) => g.slug)
  // Nega bitta findMany: har bir sinf guruhi uchun ketma-ket findUnique (N+1) so'rovini yo'qotish uchun.
  const mavjudGuruhKursMap = new Map()
  if (kerakliSlugs.length > 0 && typeof db?.kurs?.findMany === 'function') {
    const topilganlar = await db.kurs.findMany({
      where: { slug: { in: kerakliSlugs } },
      select: { id: true, slug: true, nomi: true, faol: true, turkumTuri: true },
    })
    for (const k of topilganlar || []) {
      if (k?.slug && kerakliSlugs.includes(k.slug)) {
        mavjudGuruhKursMap.set(k.slug, k)
      }
    }
  }

  const kurslar = []
  const guruhById = new Map()

  for (const g of yaroqliGuruhlar) {
    const tartib = g.testTuri === 'sinf' ? 900 + (g.sinf || 0) : 950
    let guruhKurs = mavjudGuruhKursMap.get(g.slug) || null
    if (guruhKurs) {
      if (!guruhKurs.faol && typeof db?.kurs?.update === 'function') {
        await db.kurs.update({ where: { id: guruhKurs.id }, data: { faol: true } }).catch(() => {})
      }
    } else {
      guruhKurs = await duelGuruhKursiniTaminla(db, {
        slug: g.slug,
        nomi: g.nomi,
        tartib,
      })
    }

    const mijozGuruh = {
      id: guruhKurs.id,
      slug: guruhKurs.slug,
      nomi: g.nomi,
      testTuri: g.testTuri,
      ...(g.sinf != null ? { sinf: g.sinf } : {}),
    }
    kurslar.push(mijozGuruh)
    guruhById.set(guruhKurs.id, {
      ...mijozGuruh,
      testlar: g.testlar,
      savollarYuklangan: Boolean(savollarKerak),
    })
  }

  return { kurslar, guruhById }
}

export function bepulDuelSavollariniTanla(guruh, soni = DUEL_SAVOL_SONI) {
  if (!guruh || !Array.isArray(guruh.testlar)) return []
  return duelSavollariniTanla(guruh.testlar, soni)
}

/**
 * Yangi duel xonasi yaratilganda faqat tanlangan bitta guruh (masalan, faqat 9-sinf)
 * savol bankini yuklab, undan `soni` ta (10 ta) savol tanlaydi.
 */
export async function bepulDuelSavollariniYukleVaTanla(guruh, db = prisma, soni = DUEL_SAVOL_SONI) {
  if (!guruh || !Array.isArray(guruh.testlar) || guruh.testlar.length === 0) return []
  if (guruh.savollarYuklangan) {
    return duelSavollariniTanla(guruh.testlar, soni)
  }

  const bankliKursIds = [
    ...new Set(guruh.testlar.filter((t) => (t.savolBankDanSoni || 0) > 0).map((t) => t.kursId).filter(Boolean)),
  ]
  const ichkiTestIds = [
    ...new Set(
      guruh.testlar
        .filter((t) => (t.savolBankDanSoni || 0) <= 0 && !Array.isArray(t.savollar))
        .map((t) => t.id)
        .filter(Boolean),
    ),
  ]

  const [bankSavollar, ichkiQatorlar] = await Promise.all([
    bankliKursIds.length > 0 && typeof db?.kursSavolBank?.findMany === 'function'
      ? db.kursSavolBank.findMany({
          where: { kursId: { in: bankliKursIds }, faol: true },
          orderBy: { createdAt: 'asc' },
        })
      : Promise.resolve([]),
    ichkiTestIds.length > 0 && typeof db?.kursMavzuTest?.findMany === 'function'
      ? db.kursMavzuTest.findMany({
          where: { id: { in: ichkiTestIds } },
          select: { id: true, savollar: true },
        })
      : Promise.resolve([]),
  ])

  const ichkiByTestId = new Map()
  for (const row of ichkiQatorlar || []) {
    if (row?.id && Array.isArray(row.savollar)) {
      ichkiByTestId.set(row.id, row.savollar)
    }
  }

  const bankByKursDars = new Map()
  for (const b of bankSavollar) {
    const kalit = `${b.kursId}:${b.darsRaqam || 0}`
    if (!bankByKursDars.has(kalit)) bankByKursDars.set(kalit, [])
    bankByKursDars.get(kalit).push(b)
  }

  const tayyor = guruh.testlar.map((t) => {
    const r = (Number.isInteger(t.darsRaqam) ? t.darsRaqam : testDarsRaqaminiAjrat(t)) || 0
    const bank = bankByKursDars.get(`${t.kursId}:${r}`) || []
    const asosiy = Array.isArray(t.savollar) ? t.savollar : ichkiByTestId.get(t.id) || []
    return {
      ...t,
      savollar: t.savolBankDanSoni > 0 && bank.length > 0 ? bank : asosiy.length > 0 ? asosiy : bank,
    }
  })

  return duelSavollariniTanla(tayyor, soni)
}
