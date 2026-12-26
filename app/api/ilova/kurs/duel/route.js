// app/api/ilova/kurs/duel/route.js
// Real vaqtdagi 1v1 Kurs Dueli server hakami va API:
// - 4 xonali kod / havola orqali chaqirish va tasodifiy kursdosh navbati
// - Kursdagi ochiq testlardan 10 ta savol, har savolga 45 soniya
// - Ball teng kelsa kamroq soniya sarflagan yutadi
// - G'olibga +15 XP (kuniga max 3 ta g'alabadan XP + bir xil raqibdan kuniga 1 marta XP)
import { NextResponse, after } from 'next/server'
import { randomInt } from 'node:crypto'
import { ilovaSessiyaOl } from '@/lib/ilova-sessiya'
import { prisma } from '@/lib/prisma'
import { isAdminRole } from '@/lib/roles'
import { trackActivity } from '@/lib/streak'
import { toshkentKunOraligi } from '@/lib/faoliyat'
import {
  DUEL_KUNLIK_XP_LIMIT,
  DUEL_SAVOL_SONI,
  DUEL_SAVOL_SONIYA,
  ILOVA_ROBOTS_SARLAVHA,
  duelGolibniAniqlash,
  duelSavollariniTanla,
  duelXpBerilsinmi,
  testHolatiniHisobla,
} from '@/lib/ilova-kurs'
import {
  BEPUL_YOPILGAN_XABARLAR,
  bepulDuelGuruhlariniYukle,
  bepulDuelKursimi,
  bepulDuelSavollariniYukleVaTanla,
  duelGuruhSlugParsla,
  ilovaFaqatBepulBosqichmi,
} from '@/lib/ilova-bepul'
import { kursAzolikHolati, kursZanjiriniYukle } from '@/lib/ilova-kurs-reyting'
import { testDarsRaqaminiAjrat, testUchunMajburiyVideolar } from '@/lib/ilova-video'
import { duelRaqibKirdiBildir } from '@/lib/ilova-bildirishnoma'
import { tezlikOshdimiDb } from '@/lib/tezlik-cheklov'
import { reytingQatoriniTozala } from '@/lib/maxfiylik'

function fonBajar(fn) {
  try {
    after(() => fn().catch(() => {}))
  } catch {
    Promise.resolve().then(fn).catch(() => {})
  }
}

const DUEL_KOD_ALIFBO = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'

export const dynamic = 'force-dynamic'

const DUEL_KOD_TEZLIK = [{ soni: 15, oynaMs: 60_000, xabar: 'Juda ko‘p xona qidirildi — biroz kuting.' }]
const DUEL_XONA_TEZLIK = [{ soni: 12, oynaMs: 60_000, xabar: 'Juda tez duel xonasi ochilyapti — biroz kuting.' }]

const USER_DUEL_SELECT = {
  id: true,
  userId: true,
  username: true,
  fullName: true,
  avatar: true,
  role: true,
  privacySettings: true,
}

function duelUserniTozala(u, menmi = false) {
  if (!u) return null
  const toza = reytingQatoriniTozala(u, { menmi })
  return {
    fullName: toza.ism,
    username: toza.maxfiy ? null : u.username || null,
    avatar: toza.avatar,
    profilId: toza.profilId,
    maxfiy: toza.maxfiy,
    profilOchiq: toza.profilOchiq,
  }
}

async function noyobDuelKodi() {
  for (let i = 0; i < 15; i += 1) {
    let kod = ''
    for (let j = 0; j < 6; j += 1) {
      kod += DUEL_KOD_ALIFBO[randomInt(0, DUEL_KOD_ALIFBO.length)]
    }
    const bor = await prisma.kursDuel.findUnique({ where: { kod }, select: { id: true } })
    if (!bor) return kod
  }
  return `D${Date.now().toString(36).toUpperCase().slice(-5)}`
}

async function ochiqKursSavollariniOl(kursId, userId = null, adminmi = false, sinovDarsChegarasi = null, kursObj = null) {
  const zanjirKerak = !adminmi && Boolean(userId) && Boolean(kursObj?.id)
  const [testlar, videolar, korishlar, bankSavollar, zanjir] = await Promise.all([
    prisma.kursMavzuTest.findMany({
      where: { kursId, holat: 'faol' },
      select: {
        id: true,
        kursId: true,
        slug: true,
        nomi: true,
        mavzuNomi: true,
        tartib: true,
        darsRaqam: true,
        holat: true,
        boshlanishVaqti: true,
        tugashVaqti: true,
        majburiyVideoId: true,
        savolBankDanSoni: true,
        savollar: true,
      },
    }),
    !adminmi
      ? prisma.kursVideo.findMany({
          where: { kursId, holat: 'faol' },
          select: {
            id: true,
            kursId: true,
            darsRaqam: true,
            bolim: true,
            holat: true,
            manbaTuri: true,
            r2Kalit: true,
            driveFileId: true,
          },
        })
      : Promise.resolve([]),
    !adminmi && userId
      ? prisma.kursVideoKorish.findMany({
          where: { userId, tugallandi: true },
          select: { videoId: true },
        })
      : Promise.resolve([]),
    prisma.kursSavolBank.findMany({
      where: { kursId, faol: true },
      orderBy: { createdAt: 'asc' },
    }),
    zanjirKerak
      ? kursZanjiriniYukle({ kurs: kursObj, userId, sinovDarsChegarasi, adminmi: false })
      : Promise.resolve([]),
  ])

  const bankByDars = new Map()
  for (const b of bankSavollar) {
    if (!bankByDars.has(b.darsRaqam)) bankByDars.set(b.darsRaqam, [])
    bankByDars.get(b.darsRaqam).push(b)
  }

  const tugaganSet = new Set(korishlar.map((k) => k.videoId))
  const ochiqlar = testlar
    .filter((t) => {
      if (!testHolatiniHisobla(t).ochiq) return false
      if (adminmi) return true
      const darsR = Number.isInteger(t.darsRaqam) ? t.darsRaqam : testDarsRaqaminiAjrat(t)
      if (sinovDarsChegarasi != null && darsR != null && darsR > Number(sinovDarsChegarasi)) {
        return false
      }
      if (Array.isArray(zanjir) && zanjir.length > 0) {
        const dars = zanjir.find((d) => Array.isArray(d.testlar) && d.testlar.some((dt) => dt.id === t.id))
        if (dars && (!dars.ochiq || (dars.bosqich1 && !dars.bosqich1.tugadi))) return false
      }
      const kerakli = testUchunMajburiyVideolar(t, videolar)
      return kerakli.every((v) => tugaganSet.has(v.id))
    })
    .map((t) => {
      const r = (Number.isInteger(t.darsRaqam) ? t.darsRaqam : testDarsRaqaminiAjrat(t)) || 0
      const bank = bankByDars.get(r) || []
      const asosiy = Array.isArray(t.savollar) ? t.savollar : []
      return {
        ...t,
        savollar: t.savolBankDanSoni > 0 && bank.length > 0 ? bank : asosiy.length > 0 ? asosiy : bank,
      }
    })
  return duelSavollariniTanla(ochiqlar, DUEL_SAVOL_SONI)
}

async function sinovDuelXonasiRuxsatlimi(savollar = [], sinovDarsChegarasi = null) {
  if (sinovDarsChegarasi == null) return true
  const testIds = [...new Set((Array.isArray(savollar) ? savollar : []).map((s) => s?.testId).filter(Boolean))]
  if (testIds.length === 0) return true
  const testlar = await prisma.kursMavzuTest.findMany({
    where: { id: { in: testIds } },
    select: { id: true, slug: true, nomi: true, tartib: true, darsRaqam: true },
  })
  const chegara = Number(sinovDarsChegarasi)
  return testlar.every((t) => {
    const darsR = Number.isInteger(t.darsRaqam) ? t.darsRaqam : testDarsRaqaminiAjrat(t)
    return darsR == null || darsR <= chegara
  })
}

async function ikkinchiOyinchiSavolRuxsatlimi({
  savollar = [],
  kurs,
  userId,
  sinovDarsChegarasi = null,
  adminmi = false,
  oldindanYuklangan = null,
}) {
  if (adminmi) return true
  const sinovOk = await sinovDuelXonasiRuxsatlimi(savollar, sinovDarsChegarasi)
  if (!sinovOk) return false

  const testIds = [...new Set((Array.isArray(savollar) ? savollar : []).map((s) => s?.sourceTestId || s?.testId).filter(Boolean))]
  if (testIds.length === 0 || !kurs?.id) return true

  const [testlar, videolar, korishlar, zanjir] = await Promise.all([
    prisma.kursMavzuTest.findMany({
      where: { id: { in: testIds } },
      select: { id: true, kursId: true, slug: true, nomi: true, tartib: true, darsRaqam: true, majburiyVideoId: true },
    }),
    oldindanYuklangan?.videolar
      ? Promise.resolve(oldindanYuklangan.videolar)
      : prisma.kursVideo.findMany({
          where: { kursId: kurs.id, holat: 'faol' },
          select: {
            id: true,
            kursId: true,
            darsRaqam: true,
            bolim: true,
            nomi: true,
            holat: true,
            manbaTuri: true,
            r2Kalit: true,
            driveFileId: true,
          },
        }),
    oldindanYuklangan?.korishlar
      ? Promise.resolve(oldindanYuklangan.korishlar)
      : prisma.kursVideoKorish.findMany({
          where: { userId },
          select: { videoId: true, tugallandi: true },
        }),
    oldindanYuklangan?.zanjir
      ? Promise.resolve(oldindanYuklangan.zanjir)
      : kursZanjiriniYukle({ kurs, userId, sinovDarsChegarasi, adminmi: false }),
  ])

  const tugaganVids = new Set(korishlar.filter((k) => k.tugallandi).map((k) => k.videoId))
  for (const t of testlar) {
    const dars = zanjir.find((d) => Array.isArray(d.testlar) && d.testlar.some((dt) => dt.id === t.id))
    if (dars && (!dars.ochiq || (dars.bosqich1 && !dars.bosqich1.tugadi))) return false
    const maj = testUchunMajburiyVideolar(t, videolar)
    if (maj.some((v) => !tugaganVids.has(v.id))) return false
  }
  return true
}

function tahlilSavolOchilsinmi(savol, ochiqKalitTestIds = null) {
  if (!ochiqKalitTestIds) return true
  const srcId = savol?.sourceTestId || savol?.testId
  return Boolean(srcId && ochiqKalitTestIds.has(srcId))
}

const DUEL_XP_XABARLAR = {
  berildi: null,
  durang: 'Durang natija — XP berilmadi.',
  durang_nol: 'To‘g‘ri javob bo‘lmagani uchun XP berilmadi.',
  taslim: 'Raqib duelni muddatidan oldin tark etgani uchun XP berilmadi.',
  ball_yetarli_emas: 'XP olish uchun kamida 1 ta to‘g‘ri javob kerak.',
  admin: 'Admin hisobiga duel XP yozilmaydi.',
  bir_xil_raqib: 'Bugun ushbu raqib bilan dueldan XP allaqachon olingan.',
  kunlik_limit: 'Kunlik duel XP chegarasi (3 ta g‘alaba = 45 XP) to‘lgan.',
  boshqa: 'Bu g‘alaba uchun XP berilmadi.',
}

function duelXpSababiniAniqla(duel, oldingiXpDuellar = []) {
  if (!duel || duel.holat !== 'yakunlandi') return { xpSababi: null, xpXabar: null }
  if (!duel.golibUserId) {
    const sab = (duel.birinchiBall || 0) <= 0 && (duel.ikkinchiBall || 0) <= 0 ? 'durang_nol' : 'durang'
    return { xpSababi: sab, xpXabar: DUEL_XP_XABARLAR[sab] }
  }
  if ((duel.berilganXp || 0) > 0) {
    return { xpSababi: 'berildi', xpXabar: null }
  }
  const bJavob = duel.birinchiJavoblar && typeof duel.birinchiJavoblar === 'object' ? duel.birinchiJavoblar : {}
  const iJavob = duel.ikkinchiJavoblar && typeof duel.ikkinchiJavoblar === 'object' ? duel.ikkinchiJavoblar : {}
  const oxirgiKalit = String(Math.max(0, (Number(duel.savolSoni) || DUEL_SAVOL_SONI) - 1))
  if (!bJavob[oxirgiKalit] || !iJavob[oxirgiKalit]) {
    return { xpSababi: 'taslim', xpXabar: DUEL_XP_XABARLAR.taslim }
  }
  const golibBirinchimi = duel.golibUserId === duel.birinchiUserId
  const golibBall = golibBirinchimi ? duel.birinchiBall || 0 : duel.ikkinchiBall || 0
  if (golibBall < 1) {
    return { xpSababi: 'ball_yetarli_emas', xpXabar: DUEL_XP_XABARLAR.ball_yetarli_emas }
  }
  const golibUser = golibBirinchimi ? duel.birinchiUser : duel.ikkinchiUser
  if (isAdminRole(golibUser?.role)) {
    return { xpSababi: 'admin', xpXabar: DUEL_XP_XABARLAR.admin }
  }
  const maglubUserId = golibBirinchimi ? duel.ikkinchiUserId : duel.birinchiUserId
  const duelVaqtMs = duel.yakunlanganAt ? new Date(duel.yakunlanganAt).getTime() : Date.now()
  const avvalgilar = (Array.isArray(oldingiXpDuellar) ? oldingiXpDuellar : []).filter((x) => {
    if (!x || x.id === duel.id) return false
    const xMs = x.yakunlanganAt ? new Date(x.yakunlanganAt).getTime() : 0
    return xMs <= duelVaqtMs
  })
  const shuRaqib = avvalgilar.some((x) => {
    const raqib = x.birinchiUserId === duel.golibUserId ? x.ikkinchiUserId : x.birinchiUserId
    return maglubUserId && raqib === maglubUserId
  })
  if (shuRaqib) {
    return { xpSababi: 'bir_xil_raqib', xpXabar: DUEL_XP_XABARLAR.bir_xil_raqib }
  }
  if (avvalgilar.length >= DUEL_KUNLIK_XP_LIMIT) {
    return { xpSababi: 'kunlik_limit', xpXabar: DUEL_XP_XABARLAR.kunlik_limit }
  }
  return { xpSababi: 'boshqa', xpXabar: DUEL_XP_XABARLAR.boshqa }
}

function bepulXonaSavollariYaroqlimi(savollar = [], guruh = null) {
  if (!guruh || !Array.isArray(guruh.testlar) || guruh.testlar.length === 0) return false
  const ochiqTestIds = new Set(guruh.testlar.map((t) => t.id))
  const list = Array.isArray(savollar) ? savollar : []
  if (list.length < DUEL_SAVOL_SONI) return false
  return list.every((s) => {
    const srcId = s?.sourceTestId || s?.testId
    return Boolean(srcId && ochiqTestIds.has(srcId))
  })
}

function mijozDuelHolati(duel, joriyUserId, ochiqKalitTestIds = null, oldingiXpDuellar = []) {
  if (!duel) return null
  const savollar = Array.isArray(duel.savollar) ? duel.savollar : []
  const menBirinchimi = duel.birinchiUserId === joriyUserId
  const bJavob = duel.birinchiJavoblar && typeof duel.birinchiJavoblar === 'object' ? duel.birinchiJavoblar : {}
  const iJavob = duel.ikkinchiJavoblar && typeof duel.ikkinchiJavoblar === 'object' ? duel.ikkinchiJavoblar : {}

  const hozirMs = Date.now()
  const boshMs = duel.savolBoshlandiAt ? new Date(duel.savolBoshlandiAt).getTime() : hozirMs
  const qolganSoniya =
    duel.holat === 'jarayonda'
      ? Math.max(0, Math.ceil((boshMs + duel.harSavolSoniya * 1000 - hozirMs) / 1000))
      : 0

  const idxKey = String(duel.joriyIndeks)
  const joriySavolXom = savollar[duel.joriyIndeks] || null
  const meningJoriyJavobim = menBirinchimi ? bJavob[idxKey] || null : iJavob[idxKey] || null
  const raqibJavobBerdi = Boolean(menBirinchimi ? iJavob[idxKey] : bJavob[idxKey])

  const kutishSoniya =
    duel.holat === 'kutmoqda'
      ? Math.max(0, Math.floor((hozirMs - new Date(duel.createdAt).getTime()) / 1000))
      : 0

  const guruhMeta = duelGuruhSlugParsla(duel.kurs?.slug)
  return {
    id: duel.id,
    kod: duel.kod,
    kursId: duel.kursId,
    kursNomi: duel.kurs?.nomi || guruhMeta?.nomi || '',
    ...(guruhMeta ? { testTuri: guruhMeta.testTuri, ...(guruhMeta.sinf != null ? { sinf: guruhMeta.sinf } : {}) } : {}),
    turi: duel.turi,
    holat: duel.holat,
    savolSoni: duel.savolSoni,
    harSavolSoniya: duel.harSavolSoniya,
    joriyIndeks: duel.joriyIndeks,
    qolganSoniya,
    kutishSoniya,
    birinchiUser: duelUserniTozala(duel.birinchiUser, menBirinchimi),
    ikkinchiUser: duelUserniTozala(duel.ikkinchiUser, !menBirinchimi),
    birinchiBall: duel.birinchiBall,
    ikkinchiBall: duel.ikkinchiBall,
    birinchiSoniya: Math.round((duel.birinchiSoniya || 0) * 10) / 10,
    ikkinchiSoniya: Math.round((duel.ikkinchiSoniya || 0) * 10) / 10,
    golibUserId: duel.golibUserId,
    berilganXp: duel.berilganXp,
    ...duelXpSababiniAniqla(duel, oldingiXpDuellar),
    menBirinchimi,
    meningJoriyJavobim: meningJoriyJavobim ? meningJoriyJavobim.varId : null,
    raqibJavobBerdi,
    joriySavol:
      duel.holat === 'jarayonda' && joriySavolXom
        ? {
            indeks: duel.joriyIndeks,
            id: `dq_${duel.joriyIndeks + 1}`,
            mavzuNomi: joriySavolXom.mavzuNomi,
            matn: joriySavolXom.matn,
            rasmUrl: joriySavolXom.rasmUrl,
            variantlar: joriySavolXom.variantlar,
          }
        : null,
    tahlil:
      duel.holat === 'yakunlandi'
        ? savollar.map((s, idx) => {
            const kalitOchiq = tahlilSavolOchilsinmi(s, ochiqKalitTestIds)
            return {
              tartib: idx + 1,
              matn: s.matn,
              rasmUrl: s.rasmUrl || null,
              variantlar: s.variantlar,
              togriId: kalitOchiq ? s.togriId : null,
              izoh: kalitOchiq ? s.izoh : null,
              kalitYopiq: !kalitOchiq,
              birinchiTanlov: bJavob[String(idx)]?.varId || null,
              ikkinchiTanlov: iJavob[String(idx)]?.varId || null,
            }
          })
        : null,
  }
}

async function foydalanuvchiDuelKalitOchiqlari(userId, duel, adminmi = false) {
  if (!duel || duel.holat !== 'yakunlandi') return null
  if (ilovaFaqatBepulBosqichmi() || adminmi || !duel.kurs?.ketmaKet) return null
  const savollar = Array.isArray(duel.savollar) ? duel.savollar : []
  const testIds = [...new Set(savollar.map((s) => s?.sourceTestId || s?.testId).filter(Boolean))]
  if (testIds.length === 0) return new Set()

  const urinishlar = await prisma.kursMavzuUrinish.findMany({
    where: { userId, testId: { in: testIds }, holat: 'yakunlandi' },
    select: { testId: true, foiz: true, yakunlanganVaqt: true, boshlanganVaqt: true },
  })
  const otishFoiz = Math.max(50, Number(duel.kurs?.otishFoiz) || 80)
  const kerakli = Math.max(1, Number(duel.kurs?.quizKetmaKetSoni) || 3)

  const byTest = new Map()
  for (const u of urinishlar) {
    if (!byTest.has(u.testId)) byTest.set(u.testId, [])
    byTest.get(u.testId).push(u)
  }

  const ochiq = new Set()
  for (const [tId, list] of byTest.entries()) {
    list.sort((a, b) => new Date(a.yakunlanganVaqt || a.boshlanganVaqt) - new Date(b.yakunlanganVaqt || b.boshlanganVaqt))
    let seriya = 0
    let maxSeriya = 0
    for (const r of list) {
      if ((Number(r.foiz) || 0) >= otishFoiz) {
        seriya += 1
        if (seriya > maxSeriya) maxSeriya = seriya
      } else {
        seriya = 0
      }
    }
    if (maxSeriya >= kerakli) ochiq.add(tId)
  }
  return ochiq
}

async function duelniYakunlaAtomik(duelId, majburiyGolibId = null, { xpBerilmasin = false } = {}) {
  let mukofotOlganId = null
  let mukofotXp = 0

  await prisma.$transaction(async (tx) => {
    if (typeof tx.$queryRaw === 'function') {
      await tx.$queryRaw`SELECT "id" FROM "KursDuel" WHERE "id" = ${duelId} FOR UPDATE`
    }
    const d = await tx.kursDuel.findUnique({
      where: { id: duelId },
      include: {
        birinchiUser: { select: { id: true, role: true } },
        ikkinchiUser: { select: { id: true, role: true } },
      },
    })
    if (!d || d.holat !== 'jarayonda') return

    const jamiSavol = Array.isArray(d.savollar) ? d.savollar.length : Number(d.savolSoni) || 0
    const bCount = d.birinchiJavoblar && typeof d.birinchiJavoblar === 'object' ? Object.keys(d.birinchiJavoblar).length : 0
    const iCount = d.ikkinchiJavoblar && typeof d.ikkinchiJavoblar === 'object' ? Object.keys(d.ikkinchiJavoblar).length : 0
    const hammaJavobTugagan = jamiSavol > 0 && bCount >= jamiSavol && iCount >= jamiSavol
    const effektivMajburiyGolib = hammaJavobTugagan ? null : majburiyGolibId
    const effektivXpBerilmasin = hammaJavobTugagan ? false : xpBerilmasin

    let golibUserId = null
    let maglubUserId = null
    if (effektivMajburiyGolib) {
      golibUserId = effektivMajburiyGolib
      maglubUserId = effektivMajburiyGolib === d.birinchiUserId ? d.ikkinchiUserId : d.birinchiUserId
    } else {
      const nat = duelGolibniAniqlash({
        birinchiUserId: d.birinchiUserId,
        ikkinchiUserId: d.ikkinchiUserId,
        birinchiBall: d.birinchiBall,
        ikkinchiBall: d.ikkinchiBall,
        birinchiSoniya: d.birinchiSoniya,
        ikkinchiSoniya: d.ikkinchiSoniya,
      })
      golibUserId = nat.golibUserId
      maglubUserId = nat.maglubUserId
    }

    let berilganXp = 0
    if (golibUserId && !effektivXpBerilmasin) {
      if (typeof tx.$queryRaw === 'function') {
        await tx.$queryRaw`SELECT "id" FROM "User" WHERE "id" = ${golibUserId} FOR UPDATE`
      }
      const golibUser = golibUserId === d.birinchiUserId ? d.birinchiUser : d.ikkinchiUser
      const golibBall = golibUserId === d.birinchiUserId ? d.birinchiBall : d.ikkinchiBall
      const adminmi = isAdminRole(golibUser?.role)

      if (!adminmi) {
        const kunOraliq = toshkentKunOraligi()
        const bugungiXpDuellar = await tx.kursDuel.findMany({
          where: {
            golibUserId,
            berilganXp: { gt: 0 },
            yakunlanganAt: { gte: kunOraliq.boshi, lt: kunOraliq.oxiri },
          },
          select: { id: true, birinchiUserId: true, ikkinchiUserId: true, berilganXp: true, yakunlanganAt: true },
        })

        const tek = duelXpBerilsinmi({
          golibUserId,
          maglubUserId,
          golibBall,
          bugungiXpDuellar,
        })
        berilganXp = tek.xp
      }
    }

    const claimed = await tx.kursDuel.updateMany({
      where: { id: d.id, holat: 'jarayonda' },
      data: {
        holat: 'yakunlandi',
        golibUserId,
        berilganXp,
        yakunlanganAt: new Date(),
      },
    })

    if (claimed.count === 1 && golibUserId && berilganXp > 0) {
      await tx.user.update({
        where: { id: golibUserId },
        data: {
          experience: { increment: berilganXp },
          totalPoints: { increment: berilganXp },
        },
      })
      mukofotOlganId = golibUserId
      mukofotXp = berilganXp
    }
  }, { maxWait: 10000, timeout: 15000 })

  if (mukofotOlganId && mukofotXp > 0) {
    await trackActivity(mukofotOlganId, 'quiz', mukofotXp).catch(() => {})
  }
}

const DUEL_TOLIQ_INCLUDE = {
  kurs: { select: { id: true, slug: true, turkumTuri: true, nomi: true, ketmaKet: true, otishFoiz: true, quizKetmaKetSoni: true } },
  birinchiUser: { select: USER_DUEL_SELECT },
  ikkinchiUser: { select: USER_DUEL_SELECT },
}

async function duelVaqtniSiljit(duelId) {
  // Nega tezkor o'qish: 2 soniyalik polling so'rovlarining ~95% ida muddat hali tugamagan
  // bo'ladi — har safar FOR UPDATE qulfi va tranzaksiya ochish 1000+ foydalanuvchida bazani qisib qo'yadi.
  const joriyOqish = await prisma.kursDuel.findUnique({
    where: { id: duelId },
    include: DUEL_TOLIQ_INCLUDE,
  })
  if (!joriyOqish) return null
  const tekHozirMs = Date.now()
  const kutishEskirdi =
    joriyOqish.holat === 'kutmoqda' &&
    tekHozirMs - new Date(joriyOqish.createdAt).getTime() > 10 * 60 * 1000
  const savolMuddatiOtdi =
    joriyOqish.holat === 'jarayonda' &&
    Boolean(joriyOqish.savolBoshlandiAt) &&
    tekHozirMs >= new Date(joriyOqish.savolBoshlandiAt).getTime() + (joriyOqish.harSavolSoniya || DUEL_SAVOL_SONIYA) * 1000
  if (!kutishEskirdi && !savolMuddatiOtdi) {
    return joriyOqish
  }

  await prisma.$transaction(
    async (tx) => {
      if (typeof tx.$queryRaw === 'function') {
        await tx.$queryRaw`SELECT "id" FROM "KursDuel" WHERE "id" = ${duelId} FOR UPDATE`
      }
      let duel = await tx.kursDuel.findUnique({ where: { id: duelId } })
      if (!duel) return

      const hozirMs = Date.now()
      if (duel.holat === 'kutmoqda' && hozirMs - new Date(duel.createdAt).getTime() > 10 * 60 * 1000) {
        await tx.kursDuel.updateMany({
          where: { id: duel.id, holat: 'kutmoqda' },
          data: { holat: 'bekor' },
        })
      } else if (duel.holat === 'jarayonda' && duel.savolBoshlandiAt) {
        for (let qadam = 0; qadam < duel.savolSoni; qadam += 1) {
          if (!duel || duel.holat !== 'jarayonda' || !duel.savolBoshlandiAt) break
          const boshMs = new Date(duel.savolBoshlandiAt).getTime()
          const muddatMs = boshMs + duel.harSavolSoniya * 1000
          if (Date.now() < muddatMs) break

          const idxKey = String(duel.joriyIndeks)
          const bJavob = { ...(duel.birinchiJavoblar || {}) }
          const iJavob = { ...(duel.ikkinchiJavoblar || {}) }
          let bSon = duel.birinchiSoniya || 0
          let iSon = duel.ikkinchiSoniya || 0

          if (!bJavob[idxKey]) {
            bJavob[idxKey] = { varId: null, togri: false, soniya: duel.harSavolSoniya }
            bSon += duel.harSavolSoniya
          }
          if (!iJavob[idxKey]) {
            iJavob[idxKey] = { varId: null, togri: false, soniya: duel.harSavolSoniya }
            iSon += duel.harSavolSoniya
          }

          if (duel.joriyIndeks + 1 >= duel.savolSoni) {
            await tx.kursDuel.updateMany({
              where: { id: duel.id, holat: 'jarayonda', joriyIndeks: duel.joriyIndeks },
              data: {
                birinchiJavoblar: bJavob,
                ikkinchiJavoblar: iJavob,
                birinchiSoniya: bSon,
                ikkinchiSoniya: iSon,
              },
            })
            break
          }

          const keyingiBoshAt = new Date(muddatMs)
          const otdi = await tx.kursDuel.updateMany({
            where: { id: duel.id, holat: 'jarayonda', joriyIndeks: duel.joriyIndeks },
            data: {
              birinchiJavoblar: bJavob,
              ikkinchiJavoblar: iJavob,
              birinchiSoniya: bSon,
              ikkinchiSoniya: iSon,
              joriyIndeks: duel.joriyIndeks + 1,
              savolBoshlandiAt: keyingiBoshAt,
            },
          })
          if (otdi.count !== 1) break
          duel = await tx.kursDuel.findUnique({ where: { id: duelId } })
        }
      }
    },
    { maxWait: 10000, timeout: 15000 },
  )

  const joriy = await prisma.kursDuel.findUnique({ where: { id: duelId }, select: { id: true, holat: true, savolSoni: true, joriyIndeks: true, savolBoshlandiAt: true, harSavolSoniya: true } })
  if (
    joriy?.holat === 'jarayonda' &&
    joriy.joriyIndeks + 1 >= joriy.savolSoni &&
    joriy.savolBoshlandiAt &&
    Date.now() >= new Date(joriy.savolBoshlandiAt).getTime() + joriy.harSavolSoniya * 1000
  ) {
    await duelniYakunlaAtomik(duelId)
  }

  return prisma.kursDuel.findUnique({
    where: { id: duelId },
    include: DUEL_TOLIQ_INCLUDE,
  })
}

export async function GET(request) {
  try {
    const session = await ilovaSessiyaOl(request)
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Avval tizimga kiring' }, { status: 401, headers: ILOVA_ROBOTS_SARLAVHA })
    }

    const userId = session.user.id
    const dbUser = await prisma.user.findUnique({ where: { id: userId }, select: { role: true, isBanned: true } })
    if (!dbUser || dbUser.isBanned) {
      return NextResponse.json({ error: 'Kirish cheklangan' }, { status: 403, headers: ILOVA_ROBOTS_SARLAVHA })
    }
    const bepulBosqich = ilovaFaqatBepulBosqichmi()
    const azolik = bepulBosqich
      ? { adminmi: isAdminRole(dbUser.role || session.user.role), kirishRuxsati: true, biriktirilganKurslar: [] }
      : await kursAzolikHolati(userId, dbUser.role || session.user.role)
    if (!azolik.kirishRuxsati) {
      return NextResponse.json({ error: 'Kurs a’zoligi yo‘q' }, { status: 403, headers: ILOVA_ROBOTS_SARLAVHA })
    }

    const url = new URL(request.url)
    const id = url.searchParams.get('id')?.trim() || ''
    const kod = url.searchParams.get('kod')?.trim().toUpperCase() || ''

    if (id || kod) {
      if (kod && !azolik.adminmi) {
        const chek = await tezlikOshdimiDb(`duel-kod:${userId}`, DUEL_KOD_TEZLIK, prisma)
        if (chek) {
          return NextResponse.json({ error: chek }, { status: 429, headers: ILOVA_ROBOTS_SARLAVHA })
        }
      }
      const xonaSelect = {
        id: true,
        kursId: true,
        birinchiUserId: true,
        ikkinchiUserId: true,
        holat: true,
        kurs: { select: { id: true, slug: true, turkumTuri: true } },
      }
      const top = id
        ? await prisma.kursDuel.findUnique({ where: { id }, select: xonaSelect })
        : await prisma.kursDuel.findUnique({ where: { kod }, select: xonaSelect })

      if (!top) {
        return NextResponse.json({ error: 'Duel xonasi topilmadi' }, { status: 404, headers: ILOVA_ROBOTS_SARLAVHA })
      }
      // Nega bepulDuelKursimi: mavjud duel xonasini polling qilishda barcha testlar JSON'ini
      // qayta yuklamaslik va jang paytida test o'zgarsa duelni 403 bilan qotirib qo'ymaslik uchun.
      if (bepulBosqich && !bepulDuelKursimi(top.kurs)) {
        return NextResponse.json({ error: BEPUL_YOPILGAN_XABARLAR.duel }, { status: 403, headers: ILOVA_ROBOTS_SARLAVHA })
      }
      const ishtirokchi = top.birinchiUserId === userId || top.ikkinchiUserId === userId
      if (!bepulBosqich) {
        const allowedKursIds = azolik.biriktirilganKurslar
          .filter((k) => k.manba !== 'kurs_azo')
          .map((k) => k.id)
        if (!azolik.adminmi && !ishtirokchi && !allowedKursIds.includes(top.kursId)) {
          return NextResponse.json({ error: 'Bu duel xonasining kursiga obunangiz yo‘q' }, { status: 403, headers: ILOVA_ROBOTS_SARLAVHA })
        }
      }
      if (!ishtirokchi && top.holat !== 'kutmoqda') {
        return NextResponse.json({ error: 'Bu duel boshqa o‘quvchilar o‘rtasida' }, { status: 403, headers: ILOVA_ROBOTS_SARLAVHA })
      }

      const toliq = await duelVaqtniSiljit(top.id)
      const [ochiqKalitlar, golibKunlikDuellar] = await Promise.all([
        foydalanuvchiDuelKalitOchiqlari(userId, toliq, azolik.adminmi),
        toliq?.holat === 'yakunlandi' && toliq?.golibUserId && (toliq.berilganXp || 0) === 0
          ? (() => {
              const oraliq = toshkentKunOraligi(toliq.yakunlanganAt || new Date())
              return prisma.kursDuel.findMany({
                where: {
                  golibUserId: toliq.golibUserId,
                  berilganXp: { gt: 0 },
                  yakunlanganAt: { gte: oraliq.boshi, lt: oraliq.oxiri },
                },
                select: { id: true, birinchiUserId: true, ikkinchiUserId: true, yakunlanganAt: true },
              })
            })()
          : Promise.resolve([]),
      ])
      return NextResponse.json(
        { success: true, duel: mijozDuelHolati(toliq, userId, ochiqKalitlar, golibKunlikDuellar) },
        { headers: ILOVA_ROBOTS_SARLAVHA },
      )
    }

    // Lobby ma'lumotlari: avval jarayondagi yoki faol xonani vaqt bo'yicha siljitamiz,
    // so'ng yangilangan yakuniy tarix va statistika birinchi qayta kirishdayoq to'g'ri chiqadi.
    const [bepulDuel, barchaBepulDuelKurslar] = bepulBosqich
      ? await Promise.all([
          bepulDuelGuruhlariniYukle(prisma),
          typeof prisma?.kurs?.findMany === 'function'
            ? prisma.kurs.findMany({
                where: { turkumTuri: 'bepul_duel' },
                select: { id: true, slug: true, turkumTuri: true },
              })
            : Promise.resolve([]),
        ])
      : [null, []]
    const ochiqBepulIds = bepulBosqich
      ? [
          ...new Set([
            ...bepulDuel.kurslar.map((k) => k.id),
            ...(barchaBepulDuelKurslar || []).filter(bepulDuelKursimi).map((k) => k.id),
          ]),
        ]
      : []
    const kunOraliq = toshkentKunOraligi()
    const faolDuel =
      bepulBosqich && ochiqBepulIds.length === 0
        ? null
        : await prisma.kursDuel.findFirst({
            where: {
              ...(bepulBosqich ? { kursId: { in: ochiqBepulIds } } : {}),
              OR: [
                { holat: 'kutmoqda', createdAt: { gte: new Date(Date.now() - 10 * 60 * 1000) } },
                { holat: 'jarayonda' },
              ],
              AND: [{ OR: [{ birinchiUserId: userId }, { ikkinchiUserId: userId }] }],
            },
            orderBy: { createdAt: 'desc' },
            select: { id: true },
          })

    let aktivHolat = null
    if (faolDuel) {
      const yangilangan = await duelVaqtniSiljit(faolDuel.id)
      if (yangilangan && (yangilangan.holat === 'kutmoqda' || yangilangan.holat === 'jarayonda')) {
        aktivHolat = mijozDuelHolati(yangilangan, userId)
      }
    }

    const [oxirgiDuellar, bugungiXpRoyxat, jamiGalaba] = await Promise.all([
      bepulBosqich && ochiqBepulIds.length === 0
        ? Promise.resolve([])
        : prisma.kursDuel.findMany({
            where: {
              holat: 'yakunlandi',
              ...(bepulBosqich ? { kursId: { in: ochiqBepulIds } } : {}),
              OR: [{ birinchiUserId: userId }, { ikkinchiUserId: userId }],
            },
            orderBy: { yakunlanganAt: 'desc' },
            take: 10,
            include: {
              kurs: { select: { nomi: true, slug: true } },
              birinchiUser: { select: USER_DUEL_SELECT },
              ikkinchiUser: { select: USER_DUEL_SELECT },
            },
          }),
      prisma.kursDuel.findMany({
        where: {
          golibUserId: userId,
          berilganXp: { gt: 0 },
          yakunlanganAt: { gte: kunOraliq.boshi, lt: kunOraliq.oxiri },
        },
        select: { id: true, birinchiUserId: true, ikkinchiUserId: true, yakunlanganAt: true },
      }),
      bepulBosqich && ochiqBepulIds.length === 0
        ? Promise.resolve(0)
        : prisma.kursDuel.count({
            where: {
              holat: 'yakunlandi',
              golibUserId: userId,
              ...(bepulBosqich ? { kursId: { in: ochiqBepulIds } } : {}),
            },
          }),
    ])
    const bugungiXpSoni = bugungiXpRoyxat.length

    const duelKurslar = bepulBosqich
      ? bepulDuel.kurslar
      : azolik.biriktirilganKurslar.filter((k) => k.manba !== 'kurs_azo')

    return NextResponse.json(
      {
        success: true,
        kurslar: duelKurslar,
        aktivDuel: aktivHolat,
        statistika: {
          bugungiXpSoni,
          kunlikLimit: 3,
          jamiGalaba,
        },
        tarix: oxirgiDuellar.map((d) => {
          const shuKunmi =
            d.yakunlanganAt &&
            new Date(d.yakunlanganAt) >= kunOraliq.boshi &&
            new Date(d.yakunlanganAt) < kunOraliq.oxiri
          const sab = duelXpSababiniAniqla(d, d.golibUserId === userId && shuKunmi ? bugungiXpRoyxat : [])
          const gMeta = bepulDuel?.guruhById.get(d.kursId) || duelGuruhSlugParsla(d.kurs?.slug)
          const men1 = d.birinchiUserId === userId
          return {
            id: d.id,
            kursId: d.kursId,
            kursNomi: d.kurs?.nomi || gMeta?.nomi || '',
            ...(gMeta ? { testTuri: gMeta.testTuri, ...(gMeta.sinf != null ? { sinf: gMeta.sinf } : {}) } : {}),
            menBirinchimi: men1,
            birinchiUser: duelUserniTozala(d.birinchiUser, men1),
            ikkinchiUser: duelUserniTozala(d.ikkinchiUser, !men1),
            birinchiBall: d.birinchiBall,
            ikkinchiBall: d.ikkinchiBall,
            golibUserId: d.golibUserId,
            berilganXp: d.golibUserId === userId ? d.berilganXp : 0,
            xpSababi: sab.xpSababi,
            xpXabar: sab.xpXabar,
            yakunlanganAt: d.yakunlanganAt,
          }
        }),
      },
      { headers: ILOVA_ROBOTS_SARLAVHA },
    )
  } catch (e) {
    console.error('[ilova duel GET]', e)
    return NextResponse.json({ error: 'Server xatosi' }, { status: 500, headers: ILOVA_ROBOTS_SARLAVHA })
  }
}

export async function POST(request) {
  try {
    const session = await ilovaSessiyaOl(request)
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Avval tizimga kiring' }, { status: 401, headers: ILOVA_ROBOTS_SARLAVHA })
    }

    const userId = session.user.id
    const dbUser = await prisma.user.findUnique({ where: { id: userId }, select: { role: true, isBanned: true } })
    if (!dbUser || dbUser.isBanned) {
      return NextResponse.json({ error: 'Kirish cheklangan' }, { status: 403, headers: ILOVA_ROBOTS_SARLAVHA })
    }
    const bepulBosqich = ilovaFaqatBepulBosqichmi()
    const azolik = bepulBosqich
      ? { adminmi: isAdminRole(dbUser.role || session.user.role), kirishRuxsati: true, biriktirilganKurslar: [] }
      : await kursAzolikHolati(userId, dbUser.role || session.user.role)
    if (!azolik.kirishRuxsati) {
      return NextResponse.json({ error: 'Kurs a’zoligi yo‘q' }, { status: 403, headers: ILOVA_ROBOTS_SARLAVHA })
    }

    const tana = await request.json().catch(() => ({}))
    const amal = tana?.amal
    // Nega faqat xona yaratish/qo'shilishda yuklanadi: har javob (POST javob) va bekor qilishda
    // barcha testlar katalogini o'qish 1000+ foydalanuvchida bazani ortiqcha yuklaydi va faol duelni qotirishi mumkin.
    const katalogKerak = amal === 'navbat' || amal === 'yaratish' || amal === 'qoshilish'
    const bepulDuel = bepulBosqich && katalogKerak ? await bepulDuelGuruhlariniYukle(prisma) : null
    const duelKurslar = bepulBosqich
      ? bepulDuel?.kurslar || []
      : azolik.biriktirilganKurslar.filter((k) => k.manba !== 'kurs_azo')
    const allowedKursIds = duelKurslar.map((k) => k.id)

    if (amal === 'navbat' || amal === 'yaratish') {
      const xonaCheklov = await tezlikOshdimiDb(`duel_xona:${userId}`, DUEL_XONA_TEZLIK).catch(() => null)
      if (xonaCheklov) {
        return NextResponse.json({ error: xonaCheklov }, { status: 429, headers: ILOVA_ROBOTS_SARLAVHA })
      }
      // Agar o'quvchining hozir davom etayotgan jonli dueli bo'lsa, ikkinchi parallel duel ochtirmaymiz
      const joriyJarayon =
        bepulBosqich && allowedKursIds.length === 0
          ? null
          : await prisma.kursDuel.findFirst({
              where: {
                holat: 'jarayonda',
                ...(bepulBosqich ? { kursId: { in: allowedKursIds } } : {}),
                OR: [{ birinchiUserId: userId }, { ikkinchiUserId: userId }],
              },
              select: { id: true },
            })
      if (joriyJarayon) {
        const toliqJoriy = await duelVaqtniSiljit(joriyJarayon.id)
        if (toliqJoriy && toliqJoriy.holat === 'jarayonda') {
          return NextResponse.json(
            { success: true, duel: mijozDuelHolati(toliqJoriy, userId) },
            { headers: ILOVA_ROBOTS_SARLAVHA },
          )
        }
      }

      const kursId = String(tana?.kursId || allowedKursIds[0] || '').trim()
      if (bepulBosqich) {
        if (!kursId || !bepulDuel.guruhById.has(kursId)) {
          return NextResponse.json({ error: BEPUL_YOPILGAN_XABARLAR.duel }, { status: 403, headers: ILOVA_ROBOTS_SARLAVHA })
        }
      }
      const ruxsatKurs = duelKurslar.find((k) => k.id === kursId)
      if (!kursId || (!bepulBosqich && !azolik.adminmi && !ruxsatKurs)) {
        return NextResponse.json({ error: 'Kurs tanlanmagan' }, { status: 400, headers: ILOVA_ROBOTS_SARLAVHA })
      }
      const bepulGuruh = bepulBosqich ? bepulDuel.guruhById.get(kursId) : null

      // Avval eski kutilayotgan xonalarini yopib tozalaymiz
      await prisma.kursDuel.updateMany({
        where: { birinchiUserId: userId, holat: 'kutmoqda' },
        data: { holat: 'bekor' },
      })

      if (amal === 'navbat') {
        const nomzodlar = await prisma.kursDuel.findMany({
          where: {
            kursId,
            turi: 'navbat',
            holat: 'kutmoqda',
            ikkinchiUserId: null,
            birinchiUserId: { not: userId },
            createdAt: { gte: new Date(Date.now() - 180 * 1000) },
          },
          orderBy: { createdAt: 'asc' },
          take: 5,
          select: {
            id: true,
            kod: true,
            birinchiUserId: true,
            savollar: true,
            birinchiUser: { select: { isBanned: true } },
          },
        })
        let nomzod = null
        // N+1 oldini olish: pullik navbatda faqat testIds bor nomzodlar bo'lsagina videolar/korishlar/zanjirni 1 marta yuklaymiz
        const testIdliNomzodBor = nomzodlar.some(
          (n) => Array.isArray(n.savollar) && n.savollar.some((s) => s?.sourceTestId || s?.testId),
        )
        let oldindanYuklangan = null
        if (!bepulBosqich && !azolik.adminmi && testIdliNomzodBor && ruxsatKurs?.id) {
          const [videolar, korishlar, zanjir] = await Promise.all([
            prisma.kursVideo.findMany({
              where: { kursId: ruxsatKurs.id, holat: 'faol' },
              select: {
                id: true,
                kursId: true,
                darsRaqam: true,
                bolim: true,
                nomi: true,
                holat: true,
                manbaTuri: true,
                r2Kalit: true,
                driveFileId: true,
              },
            }),
            prisma.kursVideoKorish.findMany({
              where: { userId },
              select: { videoId: true, tugallandi: true },
            }),
            kursZanjiriniYukle({
              kurs: ruxsatKurs,
              userId,
              sinovDarsChegarasi: ruxsatKurs?.sinovDarsChegarasi ?? null,
              adminmi: false,
            }),
          ])
          oldindanYuklangan = { videolar, korishlar, zanjir }
        }
        for (const n of nomzodlar) {
          if (n.birinchiUser?.isBanned) {
            await prisma.kursDuel.updateMany({
              where: { id: n.id, holat: 'kutmoqda' },
              data: { holat: 'bekor' },
            }).catch(() => {})
            continue
          }
          if (bepulBosqich) {
            if (bepulXonaSavollariYaroqlimi(n.savollar, bepulGuruh)) {
              nomzod = n
              break
            }
            continue
          }
          if (
            azolik.adminmi ||
            (await ikkinchiOyinchiSavolRuxsatlimi({
              savollar: n.savollar,
              kurs: ruxsatKurs,
              userId,
              sinovDarsChegarasi: ruxsatKurs?.sinovDarsChegarasi ?? null,
              adminmi: false,
              oldindanYuklangan,
            }))
          ) {
            nomzod = n
            break
          }
        }

        if (nomzod) {
          const hozir = new Date()
          const ulandi = await prisma.kursDuel.updateMany({
            where: { id: nomzod.id, holat: 'kutmoqda', ikkinchiUserId: null },
            data: {
              ikkinchiUserId: userId,
              holat: 'jarayonda',
              boshlanganAt: hozir,
              savolBoshlandiAt: hozir,
            },
          })
          if (ulandi.count === 1) {
            const toliq = await duelVaqtniSiljit(nomzod.id)
            // Nega 1-bosqichda o'tkaziladi: 1-bosqichda push/bildirishnoma barcha foydalanuvchilar
            // (eski obunachi/admin ham) uchun yopiq — ortiqcha DB so'rovi va noteng xabar ketmasin.
            if (!bepulBosqich) {
              fonBajar(() =>
                duelRaqibKirdiBildir({
                  duelId: nomzod.id,
                  kod: nomzod.kod,
                  birinchiUserId: nomzod.birinchiUserId,
                  raqibUser: toliq?.ikkinchiUser || session.user,
                }),
              )
            }
            return NextResponse.json(
              { success: true, duel: mijozDuelHolati(toliq, userId) },
              { headers: ILOVA_ROBOTS_SARLAVHA },
            )
          }
        }
      }

      const savollar = bepulBosqich
        ? await bepulDuelSavollariniYukleVaTanla(bepulGuruh, prisma, DUEL_SAVOL_SONI)
        : await ochiqKursSavollariniOl(
            kursId,
            userId,
            azolik.adminmi,
            azolik.adminmi ? null : ruxsatKurs?.sinovDarsChegarasi ?? null,
            ruxsatKurs || null,
          )
      if (savollar.length < DUEL_SAVOL_SONI) {
        return NextResponse.json(
          {
            error: bepulBosqich
              ? `Duel boshlash uchun ushbu guruhda kamida ${DUEL_SAVOL_SONI} ta ochiq savol bo‘lishi kerak.`
              : `Duel uchun nazariy videosi ko‘rilgan ochiq testlarda kamida ${DUEL_SAVOL_SONI} ta savol bo‘lishi kerak.`,
          },
          { status: 400, headers: ILOVA_ROBOTS_SARLAVHA },
        )
      }

      let yangi = null
      for (let ur = 0; ur < 5 && !yangi; ur += 1) {
        const kod = await noyobDuelKodi()
        try {
          yangi = await prisma.kursDuel.create({
            data: {
              kod,
              kursId,
              turi: amal === 'navbat' ? 'navbat' : 'kod',
              holat: 'kutmoqda',
              birinchiUserId: userId,
              savollar,
              savolSoni: savollar.length,
              harSavolSoniya: DUEL_SAVOL_SONIYA,
            },
          })
        } catch (err) {
          if (err?.code === 'P2002' && ur < 4) continue
          throw err
        }
      }

      const toliq = await duelVaqtniSiljit(yangi.id)
      return NextResponse.json(
        { success: true, duel: mijozDuelHolati(toliq, userId) },
        { headers: ILOVA_ROBOTS_SARLAVHA },
      )
    }

    if (amal === 'qoshilish') {
      if (!azolik.adminmi) {
        const chek = await tezlikOshdimiDb(`duel-kod:${userId}`, DUEL_KOD_TEZLIK, prisma)
        if (chek) {
          return NextResponse.json({ error: chek }, { status: 429, headers: ILOVA_ROBOTS_SARLAVHA })
        }
      }
      const joriyJarayon =
        bepulBosqich && allowedKursIds.length === 0
          ? null
          : await prisma.kursDuel.findFirst({
              where: {
                holat: 'jarayonda',
                ...(bepulBosqich ? { kursId: { in: allowedKursIds } } : {}),
                OR: [{ birinchiUserId: userId }, { ikkinchiUserId: userId }],
              },
              select: { id: true },
            })
      if (joriyJarayon) {
        const toliqJoriy = await duelVaqtniSiljit(joriyJarayon.id)
        if (toliqJoriy && toliqJoriy.holat === 'jarayonda') {
          return NextResponse.json(
            { success: true, duel: mijozDuelHolati(toliqJoriy, userId) },
            { headers: ILOVA_ROBOTS_SARLAVHA },
          )
        }
      }

      const kod = String(tana?.kod || '')
        .replace(/[^a-zA-Z0-9]/g, '')
        .toUpperCase()
        .trim()
      if (kod.length < 4) {
        return NextResponse.json({ error: '6 belgili duel kodini kiriting' }, { status: 400, headers: ILOVA_ROBOTS_SARLAVHA })
      }

      const xona = await prisma.kursDuel.findUnique({
        where: { kod },
        include: { birinchiUser: { select: { id: true, isBanned: true } } },
      })
      if (!xona || xona.holat !== 'kutmoqda') {
        return NextResponse.json(
          { error: 'Bunday faol duel xonasi topilmadi yoki boshlanib ketgan.' },
          { status: 404, headers: ILOVA_ROBOTS_SARLAVHA },
        )
      }
      // Nega 10 daqiqalik muddat tekshiruvi: duelVaqtniSiljit chaqirilmagan eski kutmoqda xonasini
      // qayta tiriltirib, oflayn raqib ustidan oson +15 XP olishning oldini olish uchun.
      if (xona.createdAt && Date.now() - new Date(xona.createdAt).getTime() > 10 * 60 * 1000) {
        await prisma.kursDuel
          .updateMany({ where: { id: xona.id, holat: 'kutmoqda' }, data: { holat: 'bekor' } })
          .catch(() => {})
        return NextResponse.json(
          { error: 'Bu duel xonasining kutish muddati tugagan. Yangi duel boshlang.' },
          { status: 404, headers: ILOVA_ROBOTS_SARLAVHA },
        )
      }
      if (xona.birinchiUser?.isBanned) {
        await prisma.kursDuel.updateMany({ where: { id: xona.id, holat: 'kutmoqda' }, data: { holat: 'bekor' } }).catch(() => {})
        return NextResponse.json(
          { error: 'Duel yaratgan ishtirokchi hisobi faol emas.' },
          { status: 403, headers: ILOVA_ROBOTS_SARLAVHA },
        )
      }
      if (bepulBosqich) {
        const joinGuruh = bepulDuel.guruhById.get(xona.kursId)
        if (!joinGuruh) {
          return NextResponse.json(
            { error: BEPUL_YOPILGAN_XABARLAR.duel },
            { status: 403, headers: ILOVA_ROBOTS_SARLAVHA },
          )
        }
        if (xona.birinchiUserId === userId) {
          const toliq = await duelVaqtniSiljit(xona.id)
          return NextResponse.json(
            { success: true, duel: mijozDuelHolati(toliq, userId) },
            { headers: ILOVA_ROBOTS_SARLAVHA },
          )
        }
        if (!bepulXonaSavollariYaroqlimi(xona.savollar, joinGuruh)) {
          return NextResponse.json(
            { error: BEPUL_YOPILGAN_XABARLAR.duel },
            { status: 403, headers: ILOVA_ROBOTS_SARLAVHA },
          )
        }
      } else {
        if (xona.birinchiUserId === userId) {
          const toliq = await duelVaqtniSiljit(xona.id)
          return NextResponse.json(
            { success: true, duel: mijozDuelHolati(toliq, userId) },
            { headers: ILOVA_ROBOTS_SARLAVHA },
          )
        }
        const joinKurs = azolik.biriktirilganKurslar.find((k) => k.id === xona.kursId && k.manba !== 'kurs_azo')
        if (!azolik.adminmi && !joinKurs) {
          return NextResponse.json(
            { error: 'Bu duel siz a’zo bo‘lmagan kurs uchun ochilgan.' },
            { status: 403, headers: ILOVA_ROBOTS_SARLAVHA },
          )
        }
        if (
          !azolik.adminmi &&
          !(await ikkinchiOyinchiSavolRuxsatlimi({
            savollar: xona.savollar,
            kurs: joinKurs,
            userId,
            sinovDarsChegarasi: joinKurs?.sinovDarsChegarasi ?? null,
            adminmi: false,
          }))
        ) {
          return NextResponse.json(
            { error: 'Bu dueldagi savollar hali sizda ochilmagan dars yoki videosi ko‘rilmagan testga tegishli.' },
            { status: 403, headers: ILOVA_ROBOTS_SARLAVHA },
          )
        }
      }

      const hozir = new Date()
      const ulandi = await prisma.$transaction(async (tx) => {
        const txDuel = tx.kursDuel || prisma.kursDuel
        const res = await txDuel.updateMany({
          where: { id: xona.id, holat: 'kutmoqda', ikkinchiUserId: null },
          data: {
            ikkinchiUserId: userId,
            holat: 'jarayonda',
            boshlanganAt: hozir,
            savolBoshlandiAt: hozir,
          },
        })
        if (res.count === 1) {
          // O'quvchi boshqa xonaga qo'shilgach, o'zining eski kutmoqda xonasini shu tranzaksiyada yopamiz
          await txDuel.updateMany({
            where: { birinchiUserId: userId, holat: 'kutmoqda', id: { not: xona.id } },
            data: { holat: 'bekor' },
          })
        }
        return res
      })
      if (ulandi.count !== 1) {
        return NextResponse.json({ error: 'Xona to‘lib bo‘ldi' }, { status: 409, headers: ILOVA_ROBOTS_SARLAVHA })
      }

      const toliq = await duelVaqtniSiljit(xona.id)
      if (!bepulBosqich) {
        fonBajar(() =>
          duelRaqibKirdiBildir({
            duelId: xona.id,
            kod: xona.kod,
            birinchiUserId: xona.birinchiUserId,
            raqibUser: toliq?.ikkinchiUser || session.user,
          }),
        )
      }
      return NextResponse.json(
        { success: true, duel: mijozDuelHolati(toliq, userId) },
        { headers: ILOVA_ROBOTS_SARLAVHA },
      )
    }

    if (amal === 'javob') {
      const duelId = String(tana?.duelId || '').trim()
      const indeks = Number(tana?.indeks)
      const varId = typeof tana?.varId === 'string' ? tana.varId.trim() : ''

      if (!duelId || !Number.isInteger(indeks) || indeks < 0) {
        return NextResponse.json({ error: 'Noto‘g‘ri so‘rov' }, { status: 400, headers: ILOVA_ROBOTS_SARLAVHA })
      }

      // Ikki o'quvchi bir vaqtning o'zida (masalan 100ms farq bilan) javob bosganda
      // birining javobi ikkinchisini ustidan yozib yubormasligi uchun qatorni FOR UPDATE bilan qulflaymiz.
      let yakunlashKerak = false
      let xatoJavob = null

      await prisma.$transaction(
        async (tx) => {
          if (typeof tx.$queryRaw === 'function') {
            await tx.$queryRaw`SELECT "id" FROM "KursDuel" WHERE "id" = ${duelId} FOR UPDATE`
          }
          const d0 = await tx.kursDuel.findUnique({
            where: { id: duelId },
            include: { kurs: { select: { id: true, slug: true, turkumTuri: true } } },
          })
          if (!d0 || (d0.birinchiUserId !== userId && d0.ikkinchiUserId !== userId)) {
            xatoJavob = { error: 'Duel topilmadi', status: 404 }
            return
          }
          if (bepulBosqich && !bepulDuelKursimi(d0.kurs)) {
            xatoJavob = { error: BEPUL_YOPILGAN_XABARLAR.duel, status: 403 }
            return
          }
          if (d0.holat !== 'jarayonda' || d0.joriyIndeks !== indeks) {
            return
          }

          const savollar = Array.isArray(d0.savollar) ? d0.savollar : []
          const joriySavol = savollar[indeks]
          if (!joriySavol) {
            xatoJavob = { error: 'Savol topilmadi', status: 400 }
            return
          }

          const menBirinchimi = d0.birinchiUserId === userId
          const idxKey = String(indeks)
          const bJavob = { ...(d0.birinchiJavoblar || {}) }
          const iJavob = { ...(d0.ikkinchiJavoblar || {}) }

          if ((menBirinchimi && bJavob[idxKey]) || (!menBirinchimi && iJavob[idxKey])) {
            return
          }

          const boshMs = d0.savolBoshlandiAt ? new Date(d0.savolBoshlandiAt).getTime() : Date.now()
          const ruxsatSoniya = d0.harSavolSoniya || DUEL_SAVOL_SONIYA
          if (Date.now() > boshMs + ruxsatSoniya * 1000 + 2000) {
            xatoJavob = { error: 'Bu savol uchun ajratilgan vaqt tugagan.', status: 409 }
            return
          }
          const soniya =
            Math.round(
              Math.min(ruxsatSoniya, Math.max(0.2, (Date.now() - boshMs) / 1000)) * 10,
            ) / 10
          const togri = varId === joriySavol.togriId

          if (menBirinchimi) {
            bJavob[idxKey] = { varId, togri, soniya }
          } else {
            iJavob[idxKey] = { varId, togri, soniya }
          }

          const bBall = d0.birinchiBall + (menBirinchimi && togri ? 1 : 0)
          const iBall = d0.ikkinchiBall + (!menBirinchimi && togri ? 1 : 0)
          const bSoniya = (d0.birinchiSoniya || 0) + (menBirinchimi ? soniya : 0)
          const iSoniya = (d0.ikkinchiSoniya || 0) + (!menBirinchimi ? soniya : 0)

          const ikkalasiBerdi = Boolean(bJavob[idxKey] && iJavob[idxKey])

          await tx.kursDuel.update({
            where: { id: d0.id },
            data: {
              birinchiJavoblar: bJavob,
              ikkinchiJavoblar: iJavob,
              birinchiBall: bBall,
              ikkinchiBall: iBall,
              birinchiSoniya: bSoniya,
              ikkinchiSoniya: iSoniya,
              ...(ikkalasiBerdi && indeks + 1 < d0.savolSoni
                ? { joriyIndeks: indeks + 1, savolBoshlandiAt: new Date() }
                : {}),
            },
          })

          if (ikkalasiBerdi && indeks + 1 >= d0.savolSoni) {
            yakunlashKerak = true
          }
        },
        { maxWait: 10000, timeout: 15000 },
      )

      if (xatoJavob) {
        return NextResponse.json(
          { error: xatoJavob.error },
          { status: xatoJavob.status, headers: ILOVA_ROBOTS_SARLAVHA },
        )
      }

      if (yakunlashKerak) {
        await duelniYakunlaAtomik(duelId)
      }

      const yakunHolat = await duelVaqtniSiljit(duelId)
      const [ochiqKalitlar, golibKunlikDuellar] = await Promise.all([
        foydalanuvchiDuelKalitOchiqlari(userId, yakunHolat, azolik.adminmi),
        yakunHolat?.holat === 'yakunlandi' && yakunHolat?.golibUserId && (yakunHolat.berilganXp || 0) === 0
          ? (() => {
              const oraliq = toshkentKunOraligi(yakunHolat.yakunlanganAt || new Date())
              return prisma.kursDuel.findMany({
                where: {
                  golibUserId: yakunHolat.golibUserId,
                  berilganXp: { gt: 0 },
                  yakunlanganAt: { gte: oraliq.boshi, lt: oraliq.oxiri },
                },
                select: { id: true, birinchiUserId: true, ikkinchiUserId: true, yakunlanganAt: true },
              })
            })()
          : Promise.resolve([]),
      ])
      return NextResponse.json(
        { success: true, duel: mijozDuelHolati(yakunHolat, userId, ochiqKalitlar, golibKunlikDuellar) },
        { headers: ILOVA_ROBOTS_SARLAVHA },
      )
    }

    if (amal === 'bekor') {
      const duelId = String(tana?.duelId || '').trim()
      const d = await prisma.kursDuel.findUnique({
        where: { id: duelId },
        include: { kurs: { select: { id: true, slug: true, turkumTuri: true } } },
      })
      if (!d) {
        return NextResponse.json({ error: 'Topilmadi' }, { status: 404, headers: ILOVA_ROBOTS_SARLAVHA })
      }
      if (bepulBosqich && !bepulDuelKursimi(d.kurs)) {
        return NextResponse.json({ error: BEPUL_YOPILGAN_XABARLAR.duel }, { status: 403, headers: ILOVA_ROBOTS_SARLAVHA })
      }
      if (d.holat === 'kutmoqda' && d.birinchiUserId === userId) {
        await prisma.kursDuel.updateMany({
          where: { id: d.id, holat: 'kutmoqda', birinchiUserId: userId },
          data: { holat: 'bekor' },
        })
        return NextResponse.json({ success: true }, { headers: ILOVA_ROBOTS_SARLAVHA })
      }
      if (d.holat === 'jarayonda' && (d.birinchiUserId === userId || d.ikkinchiUserId === userId)) {
        const jamiSavol = Array.isArray(d.savollar) ? d.savollar.length : Number(d.savolSoni) || 0
        const bJavoblar = d.birinchiJavoblar && typeof d.birinchiJavoblar === 'object' ? Object.keys(d.birinchiJavoblar).length : 0
        const iJavoblar = d.ikkinchiJavoblar && typeof d.ikkinchiJavoblar === 'object' ? Object.keys(d.ikkinchiJavoblar).length : 0
        // Agar ikkala tomon ham barcha savollarga javob berib bo'lgan bo'lsa, bekor qilish emas, oddiy yakunlash
        if (jamiSavol > 0 && bJavoblar >= jamiSavol && iJavoblar >= jamiSavol) {
          const yangi = await duelVaqtniSiljit(d.id)
          const ochiqKalitlar = await foydalanuvchiDuelKalitOchiqlari(userId, yangi, azolik.adminmi)
          return NextResponse.json(
            { success: true, duel: mijozDuelHolati(yangi, userId, ochiqKalitlar) },
            { headers: ILOVA_ROBOTS_SARLAVHA },
          )
        }
        const raqibId = d.birinchiUserId === userId ? d.ikkinchiUserId : d.birinchiUserId
        // Taslim bo'lishda XP berilmaydi (sinov akkauntlari bilan XP farm qilishning oldini olish)
        await duelniYakunlaAtomik(d.id, raqibId, { xpBerilmasin: true })
        const yangi = await duelVaqtniSiljit(d.id)
        const ochiqKalitlar = await foydalanuvchiDuelKalitOchiqlari(userId, yangi, azolik.adminmi)
        return NextResponse.json(
          { success: true, duel: mijozDuelHolati(yangi, userId, ochiqKalitlar) },
          { headers: ILOVA_ROBOTS_SARLAVHA },
        )
      }
      return NextResponse.json({ success: true }, { headers: ILOVA_ROBOTS_SARLAVHA })
    }

    return NextResponse.json({ error: 'Noma’lum amal' }, { status: 400, headers: ILOVA_ROBOTS_SARLAVHA })
  } catch (e) {
    console.error('[ilova duel POST]', e)
    return NextResponse.json({ error: 'Server xatosi' }, { status: 500, headers: ILOVA_ROBOTS_SARLAVHA })
  }
}
