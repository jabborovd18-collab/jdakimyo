// app/api/ilova/kurs/holat/route.js
// /ilova/kurs ilovasi uchun asosiy holat API:
// foydalanuvchi profili, a'zolik holati, reklama matni, axborot markazi e'lonlari va testlar ro'yxati.
import { NextResponse } from 'next/server'
import { ilovaSessiyaOl } from '@/lib/ilova-sessiya'
import { prisma } from '@/lib/prisma'
import {
  ILOVA_ROBOTS_SARLAVHA,
  SUKUT_REKLAMA,
  TOP5_MUKOFOTLAR,
  YIGIRMA_TORT_SOAT_MS,
  qolganSoniyalar,
  reytingTartibla,
  testHolatiniHisobla,
  testOzlashtirishHolati,
} from '@/lib/ilova-kurs'
import {
  bepulAudiolarniTartibla,
  bepulAudioRootNodeOl,
  bepulAudioRuxsatlimi,
  bepulOchiqTestlarniAjrat,
  bepulTestlarniTartibla,
  ilovaFaqatBepulBosqichmi,
} from '@/lib/ilova-bepul'
import { isAdminRole } from '@/lib/roles'
import { daraja } from '@/lib/daraja'
import { effectiveVisitStreak } from '@/lib/faoliyat'
import {
  kursAzolikHolati,
  kursUserReytingOrniOl,
} from '@/lib/ilova-kurs-reyting'
import {
  DEFAULT_DRIVE_DAVOMIYLIK_SONIYA,
  testDarsRaqaminiAjrat,
  testUchunMajburiyVideolar,
} from '@/lib/ilova-video'
import { sinovHuquqiniTekshir, yettiKategoriyaTaminla } from '@/lib/ilova-daraxt'
import { audioAniqDavomiylik, audioBobXpHisobla } from '@/lib/ilova-audio'
import {
  darsZanjiriniHisobla,
  dinamikSavolVariantlari,
  urinishVaqtDaqiqaOl,
} from '@/lib/ilova-zanjir'
import { pushKonfigOl } from '@/lib/ilova-bildirishnoma'
import { telegramSozlanganmi } from '@/lib/telegram'
import { arenaProfilFormatla } from '@/lib/ilova-arena-lp'
import { tozala as maxfiylikTozala } from '@/lib/maxfiylik'

export const dynamic = 'force-dynamic'

// Production issiq serverless nusxalarida global o'qish-only katalog va sozlama keshi (45-60s).
// Test muhitida (mock prisma) kesh o'chiriladi, shuning uchun unit testlarga nol ta'sir.
const SOZLAMA_KESH_MS = 60_000
const KATALOG_KESH_MS = 45_000
let _sozlamaKesh = { vaqt: 0, qiymat: null }
let _katalogKesh = { vaqt: 0, qiymat: null }
const keshRuxsatmi = () => process.env.NODE_ENV === 'production'

async function sozlamaOl() {
  if (keshRuxsatmi() && _sozlamaKesh.qiymat !== null && Date.now() - _sozlamaKesh.vaqt < SOZLAMA_KESH_MS) {
    return _sozlamaKesh.qiymat
  }
  const qiymat = await prisma.ilovaSozlama.findUnique({ where: { id: 'asosiy' } })
  if (keshRuxsatmi()) {
    _sozlamaKesh = { vaqt: Date.now(), qiymat }
  }
  return qiymat
}

async function bepulKatalogOl() {
  if (keshRuxsatmi() && _katalogKesh.qiymat && Date.now() - _katalogKesh.vaqt < KATALOG_KESH_MS) {
    return _katalogKesh.qiymat
  }
  const [xomBepulTestlar, xomBepulAudiolar] = await Promise.all([
    prisma.kursMavzuTest.findMany({
      where: {
        holat: 'faol',
        testTuri: { in: ['sinf', 'abituriyent'] },
        majburiyVideoId: null,
      },
      orderBy: [{ sinf: 'asc' }, { tartib: 'asc' }, { createdAt: 'desc' }],
      select: {
        id: true,
        kursId: true,
        darsRaqam: true,
        slug: true,
        nomi: true,
        mavzuNomi: true,
        tavsif: true,
        testTuri: true,
        sinf: true,
        savollarSoni: true,
        savolBankDanSoni: true,
        vaqtDaqiqa: true,
        holat: true,
        boshlanishVaqti: true,
        tugashVaqti: true,
        aralashtir: true,
        izohKorsat: true,
        urinishXp: true,
        tartib: true,
        majburiyVideoId: true,
        kurs: { select: { id: true, faol: true, ketmaKet: true, turkumTuri: true } },
      },
    }),
    prisma.kursAudio.findMany({
      where: { holat: 'faol', bepul: true, kurs: { faol: true } },
      orderBy: [{ darsRaqam: 'asc' }, { tartib: 'asc' }, { createdAt: 'asc' }],
      select: {
        id: true,
        kursId: true,
        darsRaqam: true,
        nomi: true,
        tavsif: true,
        muqovaUrl: true,
        davomiylikSoniya: true,
        pdfKalit: true,
        pdfBetlar: true,
        bepul: true,
        holat: true,
        tartib: true,
        createdAt: true,
        kurs: { select: { id: true, nomi: true, tartib: true, faol: true } },
        ovozlar: {
          orderBy: [{ standart: 'desc' }, { tartib: 'asc' }, { createdAt: 'asc' }],
          select: {
            id: true,
            diktorSlug: true,
            diktorNomi: true,
            diktorTavsif: true,
            davomiylikSoniya: true,
            standart: true,
            tartib: true,
          },
        },
      },
    }),
  ])

  const ochiqTestlar = bepulTestlarniTartibla(await bepulOchiqTestlarniAjrat(xomBepulTestlar, prisma))
  const ochiqAudiolar = bepulAudiolarniTartibla(xomBepulAudiolar.filter(bepulAudioRuxsatlimi))
  const bankliKursIds = [
    ...new Set(ochiqTestlar.filter((t) => (t.savolBankDanSoni || 0) > 0).map((t) => t.kursId).filter(Boolean)),
  ]

  let [audioRootNode, bankSanoqlar] = await Promise.all([
    bepulAudioRootNodeOl(prisma, { ochiq: ochiqAudiolar.length > 0 }),
    bankliKursIds.length > 0
      ? (async () => {
          try {
            if (typeof prisma.kursSavolBank?.groupBy === 'function') {
              return await prisma.kursSavolBank.groupBy({
                by: ['kursId', 'darsRaqam'],
                where: { kursId: { in: bankliKursIds }, faol: true },
                _count: { _all: true },
              })
            }
          } catch (err) {
            if (!String(err?.message || '').includes('aniqlanmagan')) throw err
          }
          try {
            if (typeof prisma.kursSavolBank?.findMany === 'function') {
              return await prisma.kursSavolBank.findMany({
                where: { kursId: { in: bankliKursIds }, faol: true },
                select: { kursId: true, darsRaqam: true },
              })
            }
          } catch (err) {
            if (!String(err?.message || '').includes('aniqlanmagan')) throw err
          }
          return []
        })()
      : Promise.resolve([]),
  ])

  if (!audioRootNode && ochiqAudiolar.length > 0) {
    await yettiKategoriyaTaminla()
    audioRootNode = await bepulAudioRootNodeOl(prisma, { ochiq: true })
  }

  const natija = { ochiqTestlar, ochiqAudiolar, audioRootNode, bankSanoqlar }
  if (keshRuxsatmi()) {
    _katalogKesh = { vaqt: Date.now(), qiymat: natija }
  }
  return natija
}

async function arenaProfilniXavfsizOl(userId) {
  try {
    const model = prisma.ilovaArenaProfil
    const fn = model?.findUnique
    if (typeof fn !== 'function') return arenaProfilFormatla(null)
    const p = await fn.call(model, { where: { userId } })
    return arenaProfilFormatla(p)
  } catch {
    return arenaProfilFormatla(null)
  }
}

export async function GET(request) {
  try {
    const [session, sozlamaDb] = await Promise.all([
      ilovaSessiyaOl(request),
      sozlamaOl(),
    ])
    const bepulBosqich = ilovaFaqatBepulBosqichmi()
    const tayanchSozlama = sozlamaDb || { id: 'asosiy', ...SUKUT_REKLAMA, tgAloqaUrl: null }
    const sozlama = bepulBosqich
      ? {
          ...tayanchSozlama,
          tolovKartaRaqam: null,
          tolovKartaEgasi: null,
          tolovIzoh: null,
        }
      : tayanchSozlama

    const userId = session?.user?.id || null
    if (!userId) {
      const faolKurslar = bepulBosqich
        ? []
        : await prisma.kurs.findMany({
            where: { faol: true, turkumTuri: { not: 'bepul_duel' } },
            orderBy: [{ tartib: 'asc' }, { createdAt: 'asc' }],
            select: { id: true, slug: true, nomi: true, qisqaNomi: true, tavsif: true, rang: true },
          })
      return NextResponse.json(
        { authenticated: false, kirishRuxsati: false, sozlama, faolKurslar },
        { headers: ILOVA_ROBOTS_SARLAVHA },
      )
    }

    // 1-to'lqin (parallel): user + arenaProfil (+ bepul bosqichda global katalog va e'lonlar bitta to'lqinda!)
    const [user, arenaProfil, bepulElonlar, bepulKatalog] = await Promise.all([
      prisma.user.findUnique({
        where: { id: userId },
        select: {
          id: true,
          userId: true,
          username: true,
          fullName: true,
          email: true,
          avatar: true,
          university: true,
          bio: true,
          role: true,
          isBanned: true,
          experience: true,
          totalPoints: true,
          stars: true,
          level: true,
          currentStreak: true,
          longestStreak: true,
          lastActive: true,
          createdAt: true,
          ilovaSinovBoshlandiAt: true,
          notificationSettings: true,
          privacySettings: true,
          telegramUlanish: { select: { chatId: true, username: true, xabarlar: true } },
          _count: {
            select: {
              certificates: true,
              achievements: true,
              ilovaPushObunalar: { where: { faol: true } },
            },
          },
        },
      }),
      arenaProfilniXavfsizOl(userId),
      bepulBosqich
        ? prisma.kursElon.findMany({
            where: { faol: true, kursId: null },
            orderBy: [{ pin: 'desc' }, { createdAt: 'desc' }],
            take: 50,
            include: {
              tasdiqlar: { where: { userId }, select: { id: true, tanishdiAt: true } },
              _count: { select: { tasdiqlar: true } },
            },
          })
        : Promise.resolve(null),
      bepulBosqich ? bepulKatalogOl() : Promise.resolve(null),
    ])

    if (!user || user.isBanned) {
      return NextResponse.json(
        { authenticated: false, kirishRuxsati: false, sozlama, faolKurslar: [] },
        { headers: ILOVA_ROBOTS_SARLAVHA },
      )
    }

    const userJavob = {
      ...user,
      daraja: daraja(user.stars),
      currentStreak: effectiveVisitStreak(user),
    }

    if (bepulBosqich) {
      const adminmi = isAdminRole(user.role)
      const elonlar = bepulElonlar || []
      const { ochiqTestlar, ochiqAudiolar, audioRootNode, bankSanoqlar } = bepulKatalog
      const ochiqTestIds = ochiqTestlar.map((t) => t.id)
      const ochiqAudioIds = ochiqAudiolar.map((a) => a.id)

      const [foydalanuvchiUrinishlari, savolBelgilar, audioTinglashlar, audioXatchopGuruhlar] = await Promise.all([
        ochiqTestIds.length > 0
          ? prisma.kursMavzuUrinish.findMany({
              where: { userId: user.id, testId: { in: ochiqTestIds } },
              orderBy: { urinishRaqami: 'desc' },
              take: 2000,
              select: {
                id: true,
                testId: true,
                urinishRaqami: true,
                holat: true,
                ball: true,
                jamiSavollar: true,
                foiz: true,
                sarflanganSoniya: true,
                yakunlandiXP: true,
                mukofotTekshirildi: true,
                boshlanganVaqt: true,
                yakunlanganVaqt: true,
              },
            })
          : Promise.resolve([]),
        ochiqTestIds.length > 0
          ? prisma.ilovaSavolBelgi.findMany({
              where: { userId: user.id, testId: { in: ochiqTestIds } },
              orderBy: { createdAt: 'desc' },
              take: 1000,
              select: { testId: true, savolId: true, turi: true },
            })
          : Promise.resolve([]),
        ochiqAudioIds.length > 0
          ? prisma.kursAudioTinglash.findMany({
              where: { userId: user.id, audioId: { in: ochiqAudioIds } },
            })
          : Promise.resolve([]),
        ochiqAudioIds.length > 0
          ? (async () => {
              try {
                if (typeof prisma.kursAudioXatchop?.groupBy === 'function') {
                  return await prisma.kursAudioXatchop.groupBy({
                    by: ['audioId'],
                    where: { userId: user.id, audioId: { in: ochiqAudioIds } },
                    _count: { _all: true },
                  })
                }
              } catch (err) {
                if (!String(err?.message || '').includes('aniqlanmagan')) return []
              }
              return []
            })()
          : Promise.resolve([]),
      ])

      const audioXatchopMap = new Map(
        (audioXatchopGuruhlar || []).map((g) => [g.audioId, Number(g._count?._all) || 0]),
      )

      const bankSanoqMap = new Map()
      for (const q of bankSanoqlar || []) {
        const kalit = `${q.kursId}:${Number.isInteger(q.darsRaqam) ? q.darsRaqam : 0}`
        if (q._count && typeof q._count._all === 'number') {
          bankSanoqMap.set(kalit, q._count._all)
        } else {
          bankSanoqMap.set(kalit, (bankSanoqMap.get(kalit) || 0) + 1)
        }
      }

      const audioTinglashMap = new Map(audioTinglashlar.map((a) => [a.audioId, a]))

      const urinishMap = new Map()
      for (const u of foydalanuvchiUrinishlari) {
        if (!urinishMap.has(u.testId)) urinishMap.set(u.testId, [])
        urinishMap.get(u.testId).push(u)
      }

      const tayyorTestlar = ochiqTestlar.map((t) => {
        const list = urinishMap.get(t.id) || []
        const birinchi = list.find((u) => u.urinishRaqami === 1 && u.holat === 'yakunlandi') || null
        const jarayonda =
          list.find((u) => {
            if (u.holat !== 'jarayonda') return false
            const vaqt = qolganSoniyalar({
              boshlanganVaqt: u.boshlanganVaqt,
              vaqtDaqiqa: urinishVaqtDaqiqaOl(t, u),
            })
            return !vaqt.muddatTugadimi
          }) || null
        const oxirgi = list.find((u) => u.holat === 'yakunlandi') || null
        const ozlashtirish = testOzlashtirishHolati(
          list.map((u) => ({ ...u, vaqtDaqiqa: urinishVaqtDaqiqaOl(t, u) })),
          { ketmaKet: false, otishFoiz: 80, kerakliSoni: 1 },
        )
        const bankDars = Number.isInteger(t.darsRaqam) ? t.darsRaqam : 0
        const bankSoni = bankSanoqMap.get(`${t.kursId}:${bankDars}`) || 0
        const bankSavollarSoni =
          t.savolBankDanSoni > 0 && bankSoni > 0 ? bankSoni : Math.max(Number(t.savollarSoni) || 0, bankSoni)
        const dinamikTanlovlar = dinamikSavolVariantlari(bankSavollarSoni)
        const sukutSavolSoni =
          dinamikTanlovlar.length > 0
            ? dinamikTanlovlar[0]
            : t.savolBankDanSoni > 0
              ? t.savolBankDanSoni
              : t.savollarSoni
        const sukutVaqtDaqiqa = jarayonda
          ? urinishVaqtDaqiqaOl(t, jarayonda)
          : t.savolBankDanSoni > 0 && sukutSavolSoni > 0
            ? sukutSavolSoni
            : bankSavollarSoni >= 10 && sukutSavolSoni >= 10
              ? sukutSavolSoni
              : t.vaqtDaqiqa
        return {
          id: t.id,
          kursId: t.kursId,
          darsRaqam: 0,
          slug: t.slug,
          nomi: t.nomi,
          mavzuNomi: t.mavzuNomi,
          tavsif: t.tavsif,
          testTuri: t.testTuri,
          sinf: t.sinf ?? null,
          savollarSoni: sukutSavolSoni,
          bankSavollarSoni,
          dinamikTanlovlar,
          savolBankDanSoni: t.savolBankDanSoni,
          vaqtDaqiqa: sukutVaqtDaqiqa,
          holat: t.holat,
          boshlanishVaqti: t.boshlanishVaqti,
          tugashVaqti: t.tugashVaqti,
          aralashtir: t.aralashtir,
          izohKorsat: t.izohKorsat,
          urinishXp: t.urinishXp,
          tartib: t.tartib,
          haqiqiyHolat: testHolatiniHisobla(t),
          ishtirokchilarSoni: 0,
          birinchiUrinish: birinchi,
          jarayondaUrinish: jarayonda,
          oxirgiUrinish: oxirgi,
          urinishSoni: ozlashtirish.urinishSoni,
          ozlashtirish,
          topMukofot: null,
          videoQulflangan: false,
          pdfQulflangan: false,
          darsQulflangan: false,
          qulfSababi: null,
          kalitYopiq: false,
          joriyKetmaKet: 0,
          maxKetmaKet: 0,
          kerakliKetmaKet: 0,
          majburiyVideo: null,
          majburiyVideoProgress: null,
        }
      })

      const testById = new Map(tayyorTestlar.map((t) => [t.id, t]))
      const birinchiTugaganlar = foydalanuvchiUrinishlari.filter(
        (u) => u.urinishRaqami === 1 && u.holat === 'yakunlandi' && testById.has(u.testId),
      )
      const yechilganlar = tayyorTestlar.filter((t) => Boolean(t.birinchiUrinish))
      let foizYigindi = 0
      let engYaxshiFoiz = 0
      for (const t of yechilganlar) {
        const u = t.birinchiUrinish
        const f = Number(u.foiz ?? (u.jamiSavollar > 0 ? (100 * u.ball) / u.jamiSavollar : 0)) || 0
        foizYigindi += f
        if (f > engYaxshiFoiz) engYaxshiFoiz = f
      }
      for (const t of tayyorTestlar) {
        if ((t.ozlashtirish?.engYaxshiFoiz || 0) > engYaxshiFoiz) {
          engYaxshiFoiz = t.ozlashtirish.engYaxshiFoiz
        }
      }
      const ortachaFoiz =
        yechilganlar.length > 0 ? Math.round((foizYigindi / yechilganlar.length) * 10) / 10 : 0

      const oxirgiTestlar = [...birinchiTugaganlar]
        .sort((a, b) => new Date(b.yakunlanganVaqt || 0) - new Date(a.yakunlanganVaqt || 0))
        .slice(0, 12)
        .map((u) => {
          const t = testById.get(u.testId)
          return {
            testId: u.testId,
            urinishId: u.id,
            nomi: t?.nomi || 'Test',
            mavzuNomi: t?.mavzuNomi || '',
            kursNomi: '',
            testTuri: t?.testTuri || null,
            sinf: t?.sinf ?? null,
            ball: u.ball,
            jamiSavollar: u.jamiSavollar,
            foiz: u.foiz,
            sarflanganSoniya: u.sarflanganSoniya,
            yakunlandiXP: u.yakunlandiXP,
            yakunlanganVaqt: u.yakunlanganVaqt,
            topMukofot: null,
          }
        })

      const jarayonTestSet = new Set(tayyorTestlar.filter((t) => Boolean(t.jarayondaUrinish)).map((t) => t.id))
      const yakunlanganTestSet = new Set(tayyorTestlar.filter((t) => (t.urinishSoni || 0) > 0).map((t) => t.id))
      const ruxsatMashqTestmi = (tId) => yakunlanganTestSet.has(tId) && !jarayonTestSet.has(tId)

      const saqlanganKalitlar = savolBelgilar
        .filter((b) => b.turi === 'saqlangan' && testById.has(b.testId))
        .map((b) => `${b.testId}:${b.savolId}`)
      const saqlanganMashqSoni = savolBelgilar.filter(
        (b) => b.turi === 'saqlangan' && testById.has(b.testId) && ruxsatMashqTestmi(b.testId),
      ).length
      const xatoSavollarSoni = savolBelgilar.filter(
        (b) => b.turi === 'xato' && testById.has(b.testId) && ruxsatMashqTestmi(b.testId),
      ).length

      const tayyorAudiolar = ochiqAudiolar.map((a) => {
        const t = audioTinglashMap.get(a.id)
        const ovozlar = Array.isArray(a.ovozlar) ? a.ovozlar : []
        const tanlanganSlug = String(t?.oxirgiDiktorSlug || '').trim().toLowerCase()
        const faolOvoz =
          (tanlanganSlug ? ovozlar.find((o) => String(o?.diktorSlug || '').toLowerCase() === tanlanganSlug) : null) ||
          ovozlar.find((o) => o?.standart) ||
          ovozlar[0] ||
          null
        const effDavomiylik = audioAniqDavomiylik(a, faolOvoz, t)
        const jami = effDavomiylik
        const xomOxirgi = Math.max(0, Number(t?.oxirgiSoniya) || 0)
        const oxirgi = jami > 0 ? Math.min(xomOxirgi, jami) : xomOxirgi
        const foiz = t?.tinglandi ? 100 : jami > 0 ? Math.min(99, Math.round((oxirgi / jami) * 100)) : 0
        return {
          id: a.id,
          kursId: audioRootNode ? audioRootNode.id : a.kursId,
          haqiqiyKursId: a.kursId,
          darsRaqam: a.darsRaqam,
          nomi: a.nomi,
          tavsif: a.tavsif,
          muqovaUrl: a.muqovaUrl,
          davomiylikSoniya: effDavomiylik || a.davomiylikSoniya,
          pdfBor: Boolean(a.pdfKalit),
          pdfBetlar: Number(a.pdfBetlar) || 0,
          kutilayotganXp: audioBobXpHisobla(Number(a.davomiylikSoniya) || effDavomiylik),
          xatchoplarSoni: audioXatchopMap.get(a.id) || 0,
          bepul: true,
          holat: a.holat,
          tartib: a.tartib,
          kursNomi: a.kurs?.nomi || audioRootNode?.nomi || 'Audio kitoblar',
          qulflangan: false,
          ovozlar: a.ovozlar || [],
          tinglash: {
            oxirgiSoniya: oxirgi,
            jamiSoniya: jami,
            haqiqiySoniya: Math.max(0, Number(t?.haqiqiySoniya) || 0),
            foiz,
            tinglandi: Boolean(t?.tinglandi),
            xpBerildi: Boolean(t?.xpBerildi),
            olinganXp: Math.max(0, Number(t?.olinganXp) || 0),
            oxirgiDiktorSlug: t?.oxirgiDiktorSlug || null,
            oxirgiTinglanganAt: t?.oxirgiTinglanganAt || null,
          },
        }
      })

      const pushKonfig = pushKonfigOl()
      const pushObunaSoni = user._count?.ilovaPushObunalar || 0
      const telegramUlangan = Boolean(user.telegramUlanish?.chatId)
      const telegramXabarlar = Boolean(telegramUlangan && user.telegramUlanish?.xabarlar)
      const kursDaraxti = audioRootNode ? [audioRootNode] : []

      return NextResponse.json(
        {
          authenticated: true,
          kirishRuxsati: true,
          obunaliRuxsat: false,
          bildirishnomaRuxsati: false,
          bildirishnomaKanallari: {
            pushFaol: false,
            pushObunaSoni,
            telegramUlangan,
            telegramXabarlar,
            sinovYuborishMumkin: false,
          },
          adminmi,
          pushSozlangan: pushKonfig.sozlangan,
          user: userJavob,
          maxfiylik: maxfiylikTozala(user.privacySettings),
          arenaProfil,
          sozlama,
          sinovHuquqi: null,
          faolKurslar: [],
          kursDaraxti,
          tekisKurslar: kursDaraxti,
          biriktirilganKurslar: [],
          darsZanjirlari: {},
          oqilmaganElonlarSoni: elonlar.filter((e) => e.tasdiqlar.length === 0).length,
          elonlar: elonlar.map((e) => ({
            id: e.id,
            kursId: null,
            kursNomi: 'Hammaga',
            sarlavha: e.sarlavha,
            matn: e.matn,
            turi: e.turi,
            rasmUrl: e.rasmUrl,
            faylUrl: e.faylUrl,
            faylNomi: e.faylNomi,
            havola: e.havola,
            havolaMatn: e.havolaMatn,
            pin: e.pin,
            createdAt: e.createdAt,
            tanishdim: e.tasdiqlar.length > 0,
            tanishganlarSoni: e._count?.tasdiqlar || 0,
          })),
          qollanmalar: [],
          masalaToplamlar: [],
          audiolar: tayyorAudiolar,
          testlar: tayyorTestlar,
          videolar: [],
          oxirgiFaolVideo: null,
          mukofotTarixi: [],
          meningKursReyting: null,
          kursProfilStat: {
            kursXp: 0,
            asosiyXp: 0,
            ozlashtirishXp: 0,
            duelXp: 0,
            duelGalabaSoni: 0,
            top5Xp: 0,
            yechilganTest: yechilganlar.length,
            jamiTest: tayyorTestlar.length,
            ozlashtirilganTest: tayyorTestlar.filter((t) => t.ozlashtirish?.ozlashtirildi).length,
            qizilTestlarSoni: tayyorTestlar.filter((t) => t.ozlashtirish?.qizil).length,
            qaytaYechishSoni: tayyorTestlar.filter((t) => t.ozlashtirish?.qaytaBonusMumkin).length,
            ortachaFoiz,
            engYaxshiFoiz: Math.round(engYaxshiFoiz * 10) / 10,
            top5Soni: 0,
            oltinSoni: 0,
            elonTanishilgan: elonlar.filter((e) => e.tasdiqlar.length > 0).length,
            elonJami: elonlar.length,
            xatoSavollarSoni,
            saqlanganSoni: saqlanganMashqSoni,
            saqlanganKalitlar,
            kutilayotganTop: [],
            oxirgiTestlar,
            kurslarKesimi: [],
          },
        },
        { headers: ILOVA_ROBOTS_SARLAVHA },
      )
    }

    const [azolik, sinovHuquqi] = await Promise.all([
      kursAzolikHolati(user.id, user.role),
      sinovHuquqiniTekshir(user),
    ])

    const biriktirilganKursIds = azolik.biriktirilganKurslar.map((k) => k.id)
    const kursOrFilter = biriktirilganKursIds.length > 0
      ? [{ kursId: null }, { kursId: { in: biriktirilganKursIds } }]
      : [{ kursId: null }]

    const [
      elonlar,
      testlar,
      foydalanuvchiUrinishlari,
      foydalanuvchiMukofotlari,
      savolBelgilar,
      duelAgg,
      videolar,
      videoKorishlar,
      qollanmalar,
      qollanmaOqishlar,
      masalaToplamlar,
      masalaTopshiriqlar,
      audiolar,
      audioTinglashlar,
      audioXatchopGuruhlar,
    ] = await Promise.all([
      prisma.kursElon.findMany({
        where: {
          faol: true,
          OR: kursOrFilter,
        },
        orderBy: [{ pin: 'desc' }, { createdAt: 'desc' }],
        take: 50,
        include: {
          kurs: { select: { id: true, nomi: true, rang: true } },
          tasdiqlar: { where: { userId: user.id }, select: { id: true, tanishdiAt: true } },
          _count: { select: { tasdiqlar: true } },
        },
      }),
      biriktirilganKursIds.length > 0
        ? prisma.kursMavzuTest.findMany({
            where: {
              kursId: { in: biriktirilganKursIds },
              ...(azolik.adminmi ? {} : { holat: { not: 'qoralama' } }),
            },
            orderBy: [{ tartib: 'asc' }, { createdAt: 'desc' }],
            select: {
              id: true,
              kursId: true,
              darsRaqam: true,
              slug: true,
              nomi: true,
              mavzuNomi: true,
              tavsif: true,
              savollarSoni: true,
              savolBankDanSoni: true,
              vaqtDaqiqa: true,
              holat: true,
              boshlanishVaqti: true,
              tugashVaqti: true,
              aralashtir: true,
              izohKorsat: true,
              urinishXp: true,
              tartib: true,
              majburiyVideoId: true,
              majburiyVideo: {
                select: {
                  id: true,
                  kursId: true,
                  nomi: true,
                  holat: true,
                  manbaTuri: true,
                  r2Kalit: true,
                  driveFileId: true,
                  davomiylikSoniya: true,
                },
              },
              kurs: { select: { id: true, nomi: true, rang: true } },
              _count: {
                select: {
                  urinishlar: { where: { holat: 'yakunlandi', urinishRaqami: 1 } },
                },
              },
            },
          })
        : Promise.resolve([]),
      prisma.kursMavzuUrinish.findMany({
        where: { userId: user.id },
        orderBy: { urinishRaqami: 'desc' },
        take: 2000,
        select: {
          id: true,
          testId: true,
          urinishRaqami: true,
          holat: true,
          ball: true,
          jamiSavollar: true,
          foiz: true,
          sarflanganSoniya: true,
          yakunlandiXP: true,
          mukofotTekshirildi: true,
          boshlanganVaqt: true,
          yakunlanganVaqt: true,
        },
      }),
      biriktirilganKursIds.length > 0
        ? prisma.kursTopMukofot.findMany({
            where: { userId: user.id, test: { kursId: { in: biriktirilganKursIds }, holat: { not: 'qoralama' } } },
            include: { test: { select: { nomi: true, mavzuNomi: true } } },
            orderBy: { olinganVaqt: 'desc' },
          })
        : Promise.resolve([]),
      prisma.ilovaSavolBelgi.findMany({
        where: { userId: user.id },
        take: 1000,
        select: { testId: true, savolId: true, turi: true },
      }),
      biriktirilganKursIds.length > 0
        ? prisma.kursDuel.aggregate({
            where: {
              holat: 'yakunlandi',
              golibUserId: user.id,
              kursId: { in: biriktirilganKursIds },
            },
            _sum: { berilganXp: true },
            _count: { id: true },
          })
        : Promise.resolve({ _sum: { berilganXp: 0 }, _count: { id: 0 } }),
      biriktirilganKursIds.length > 0
        ? prisma.kursVideo.findMany({
            where: {
              kursId: { in: biriktirilganKursIds },
              ...(azolik.adminmi ? {} : { holat: 'faol' }),
            },
            orderBy: [{ darsRaqam: 'asc' }, { turRaqami: 'asc' }, { tartib: 'asc' }, { createdAt: 'desc' }],
            select: {
              id: true,
              kursId: true,
              darsRaqam: true,
              turRaqami: true,
              bolim: true,
              nomi: true,
              tavsif: true,
              manbaTuri: true,
              r2Kalit: true,
              driveFileId: true,
              posterUrl: true,
              davomiylikSoniya: true,
              hajmBayt: true,
              holat: true,
              majburiyKorish: true,
              kurs: { select: { id: true, nomi: true } },
            },
          })
        : Promise.resolve([]),
      prisma.kursVideoKorish.findMany({
        where: { userId: user.id },
      }),
      biriktirilganKursIds.length > 0
        ? prisma.kursQollanma.findMany({
            where: {
              kursId: { in: biriktirilganKursIds },
              ...(azolik.adminmi ? {} : { holat: 'faol' }),
            },
            orderBy: [{ darsRaqam: 'asc' }, { tartib: 'asc' }, { createdAt: 'asc' }],
          })
        : Promise.resolve([]),
      prisma.kursQollanmaOqish.findMany({
        where: { userId: user.id },
      }),
      biriktirilganKursIds.length > 0
        ? prisma.kursMasalaToplam.findMany({
            where: {
              kursId: { in: biriktirilganKursIds },
              ...(azolik.adminmi ? {} : { holat: 'faol' }),
            },
            orderBy: [{ darsRaqam: 'asc' }, { tartib: 'asc' }, { createdAt: 'asc' }],
            select: {
              id: true,
              kursId: true,
              darsRaqam: true,
              alohidaDars: true,
              nomi: true,
              tavsif: true,
              pdfBetlar: true,
              masalaSoni: true,
              yashilMin: true,
              binafshaMax: true,
              kulrangMax: true,
              sariqMax: true,
              qizilMax: true,
              majburiy: true,
              holat: true,
              tartib: true,
              kurs: { select: { id: true, nomi: true } },
            },
          })
        : Promise.resolve([]),
      prisma.kursMasalaTopshiriq.findMany({
        where: { userId: user.id },
        select: {
          id: true,
          toplamId: true,
          yashilSoni: true,
          binafshaSoni: true,
          kulrangSoni: true,
          sariqSoni: true,
          qizilSoni: true,
          otdi: true,
          avvalOtdi: true,
          holat: true,
          providerMeta: true,
          updatedAt: true,
        },
      }),
      biriktirilganKursIds.length > 0
        ? prisma.kursAudio.findMany({
            where: {
              kursId: { in: biriktirilganKursIds },
              ...(azolik.adminmi ? {} : { holat: 'faol' }),
            },
            orderBy: [{ darsRaqam: 'asc' }, { tartib: 'asc' }, { createdAt: 'asc' }],
            select: {
              id: true,
              kursId: true,
              darsRaqam: true,
              nomi: true,
              tavsif: true,
              muqovaUrl: true,
              davomiylikSoniya: true,
              pdfKalit: true,
              pdfBetlar: true,
              holat: true,
              tartib: true,
              kurs: { select: { id: true, nomi: true } },
              ovozlar: {
                orderBy: [{ standart: 'desc' }, { tartib: 'asc' }, { createdAt: 'asc' }],
                select: {
                  id: true,
                  diktorSlug: true,
                  diktorNomi: true,
                  diktorTavsif: true,
                  davomiylikSoniya: true,
                  standart: true,
                  tartib: true,
                },
              },
            },
          })
        : Promise.resolve([]),
      prisma.kursAudioTinglash.findMany({
        where: { userId: user.id },
      }),
      (async () => {
        try {
          if (typeof prisma.kursAudioXatchop?.groupBy === 'function') {
            return await prisma.kursAudioXatchop.groupBy({
              by: ['audioId'],
              where: { userId: user.id },
              _count: { _all: true },
            })
          }
        } catch (err) {
          if (!String(err?.message || '').includes('aniqlanmagan')) return []
        }
        return []
      })(),
    ])

    const videoKorishMap = new Map(videoKorishlar.map((k) => [k.videoId, k]))
    const qollanmaOqishMap = new Map(qollanmaOqishlar.map((q) => [q.qollanmaId, q]))
    const masalaTopshiriqMap = new Map(masalaTopshiriqlar.map((m) => [m.toplamId, m]))
    const audioTinglashMap = new Map(audioTinglashlar.map((a) => [a.audioId, a]))
    const audioXatchopMap = new Map((audioXatchopGuruhlar || []).map((g) => [g.audioId, Number(g._count?._all) || 0]))
    const vidById = new Map(videolar.map((v) => [v.id, v]))
    const videoKorishPlain = Object.fromEntries(
      videoKorishlar.map((k) => {
        const v = vidById.get(k.videoId)
        const jami = Math.max(
          v?.davomiylikSoniya || 0,
          k.jamiSoniya || 0,
          v?.manbaTuri === 'gdrive' ? DEFAULT_DRIVE_DAVOMIYLIK_SONIYA : 0,
        )
        const foiz = k.tugallandi ? 100 : jami > 0 ? Math.min(99, Math.round(((k.maxSoniya || 0) / jami) * 100)) : 0
        return [k.videoId, { maxSoniya: k.maxSoniya, jamiSoniya: jami, tugallandi: k.tugallandi, foiz }]
      }),
    )
    const qollanmaOqishPlain = Object.fromEntries(
      qollanmaOqishlar.map((q) => [q.qollanmaId, q]),
    )
    const masalaTopshiriqPlain = Object.fromEntries(
      masalaTopshiriqlar.map((m) => [m.toplamId, m]),
    )

    const urinishMap = new Map()
    for (const u of foydalanuvchiUrinishlari) {
      if (!urinishMap.has(u.testId)) urinishMap.set(u.testId, [])
      urinishMap.get(u.testId).push(u)
    }
    const mukofotByTest = new Map(foydalanuvchiMukofotlari.map((m) => [m.testId, m]))

    const korinadiganTestlar = azolik.adminmi ? testlar : testlar.filter((t) => t.holat === 'faol')
    // Har bir ochiq kurs uchun avtomatik dars zanjirini (1-bosqich: Video+PDF -> 2-bosqich: 3x80% Quiz + Masala) hisoblaymiz
    const darsZanjirlari = {}
    const darsByTestId = new Map()
    const urinishObjMap = Object.fromEntries(urinishMap.entries())
    for (const k of azolik.biriktirilganKurslar) {
      const zanjir = darsZanjiriniHisobla({
        kurs: k,
        videolar,
        qollanmalar,
        testlar: korinadiganTestlar,
        masalaToplamlar,
        videoKorishMap: videoKorishPlain,
        qollanmaOqishMap: qollanmaOqishPlain,
        testUrinishMap: urinishObjMap,
        masalaTopshiriqMap: masalaTopshiriqPlain,
        sinovDarsChegarasi: k.sinovDarsChegarasi ?? null,
        adminmi: azolik.adminmi,
      })
      darsZanjirlari[k.id] = zanjir
      for (const d of zanjir) {
        for (const dt of d.testlar) {
          darsByTestId.set(dt.id, { dars: d, testHolat: dt })
        }
      }
    }

    const kursById = new Map(azolik.biriktirilganKurslar.map((k) => [k.id, k]))
    const tayyorTestlar = korinadiganTestlar.map((t) => {
      const list = urinishMap.get(t.id) || []
      const birinchi = list.find((u) => u.urinishRaqami === 1 && u.holat === 'yakunlandi') || null
      const jarayonda = list.find((u) => u.holat === 'jarayonda') || null
      const oxirgi = list.find((u) => u.holat === 'yakunlandi') || null
      const kObj = kursById.get(t.kursId)
      const ozlashtirish = testOzlashtirishHolati(
        list.map((u) => ({ ...u, vaqtDaqiqa: t.vaqtDaqiqa || 20 })),
        {
          ketmaKet: Boolean(kObj?.ketmaKet),
          otishFoiz: Number(kObj?.otishFoiz) || 80,
          kerakliSoni: Number(kObj?.quizKetmaKetSoni) || 3,
        },
      )
      const majVideolar = testUchunMajburiyVideolar(t, videolar)
      const tugaganSoni = majVideolar.filter((v) => videoKorishMap.get(v.id)?.tugallandi).length
      const kutilayotganVid = majVideolar.find((v) => !videoKorishMap.get(v.id)?.tugallandi) || null
      const birinchiVid = kutilayotganVid || majVideolar[0] || null
      const birinchiKorish = birinchiVid ? videoKorishMap.get(birinchiVid.id) : null
      const birinchiJami = birinchiVid
        ? Math.max(
            birinchiVid.davomiylikSoniya || 0,
            birinchiKorish?.jamiSoniya || 0,
            birinchiVid.manbaTuri === 'gdrive' ? DEFAULT_DRIVE_DAVOMIYLIK_SONIYA : 0,
          )
        : 0
      const videoQulflangan = Boolean(!azolik.adminmi && kutilayotganVid)
      const zanjirMalumot = darsByTestId.get(t.id)
      const darsObj = zanjirMalumot?.dars || null
      const dtHolat = zanjirMalumot?.testHolat || null
      const pdfQulflangan = Boolean(!azolik.adminmi && darsObj && !darsObj.bosqich1.pdfTugadi)
      const darsQulflangan = Boolean(!azolik.adminmi && darsObj && !darsObj.ochiq)
      const tozaTest = { ...t }
      if (tozaTest.majburiyVideo) {
        tozaTest.majburiyVideo = {
          id: tozaTest.majburiyVideo.id,
          nomi: tozaTest.majburiyVideo.nomi,
          holat: tozaTest.majburiyVideo.holat,
          manbaTuri: tozaTest.majburiyVideo.manbaTuri,
        }
      }
      return {
        ...tozaTest,
        darsRaqam: testDarsRaqaminiAjrat(t),
        savollarSoni: t.savolBankDanSoni > 0 ? t.savolBankDanSoni : t.savollarSoni,
        haqiqiyHolat: testHolatiniHisobla(t),
        ishtirokchilarSoni: t._count?.urinishlar || 0,
        birinchiUrinish: birinchi,
        jarayondaUrinish: jarayonda,
        oxirgiUrinish: oxirgi,
        urinishSoni: ozlashtirish.urinishSoni,
        ozlashtirish,
        topMukofot: mukofotByTest.get(t.id) || null,
        videoQulflangan,
        pdfQulflangan,
        darsQulflangan,
        qulfSababi: darsObj?.qulfSababi || null,
        kalitYopiq: Boolean(dtHolat?.kalitYopiq),
        joriyKetmaKet: dtHolat?.joriyKetmaKet || 0,
        maxKetmaKet: dtHolat?.maxKetmaKet || 0,
        kerakliKetmaKet: dtHolat?.kerakliSoni || 3,
        majburiyVideoProgress: birinchiVid
          ? {
              videoId: birinchiVid.id,
              nomi: birinchiVid.nomi,
              bolim: birinchiVid.bolim || 'dars',
              manbaTuri: birinchiVid.manbaTuri,
              jamiKerak: majVideolar.length,
              tugallanganSoni: tugaganSoni,
              avtomatikNazariy: Boolean(!t.majburiyVideoId && majVideolar.length > 0),
              tugallandi: !kutilayotganVid,
              foiz: !kutilayotganVid
                ? 100
                : birinchiJami > 0
                  ? Math.min(99, Math.round(((birinchiKorish?.maxSoniya || 0) / birinchiJami) * 100))
                  : 0,
            }
          : null,
      }
    })

    // Umumiy reyting to'liq ro'yxatini holat GET da 500 kishiga hisoblamasdan, faqat joriy o'quvchi statistikasini beramiz (J15)
    // Kurs profil statistikasi (faqat kursga tegishli o'zlashtirish, XP tarkibi, 24s taymerlar)
    const hisobTestById = new Map(testlar.map((t) => [t.id, t]))
    const testById = new Map(tayyorTestlar.map((t) => [t.id, t]))
    const birinchiTugaganlar = foydalanuvchiUrinishlari.filter(
      (u) => u.urinishRaqami === 1 && u.holat === 'yakunlandi' && hisobTestById.has(u.testId),
    )
    const qaytaBonuslar = foydalanuvchiUrinishlari.filter(
      (u) => u.urinishRaqami > 1 && u.holat === 'yakunlandi' && (u.yakunlandiXP || 0) > 0 && hisobTestById.has(u.testId),
    )

    // Arxivdagi yutuqlar XP va tarixda qoladi. Joriy natijalar bir xil testlar to‘plamidan olinadi.
    const asosiyXp = birinchiTugaganlar.reduce((sum, u) => sum + (u.yakunlandiXP || 0), 0)
    const joriyTestlar = tayyorTestlar.filter(t => t.holat === 'faol')
    const yechilganlar = joriyTestlar.filter(t => t.birinchiUrinish)
    let foizYigindi = 0
    let engYaxshiFoiz = 0
    for (const t of yechilganlar) {
      const u = t.birinchiUrinish
      const f = Number(u.foiz ?? (u.jamiSavollar > 0 ? 100 * u.ball / u.jamiSavollar : 0)) || 0
      foizYigindi += f
      if (f > engYaxshiFoiz) engYaxshiFoiz = f
    }
    for (const t of joriyTestlar) {
      if ((t.ozlashtirish?.engYaxshiFoiz || 0) > engYaxshiFoiz) {
        engYaxshiFoiz = t.ozlashtirish.engYaxshiFoiz
      }
    }

    const ozlashtirishXp = qaytaBonuslar.reduce((acc, u) => acc + (u.yakunlandiXP || 0), 0)
    const duelXp = duelAgg?._sum?.berilganXp || 0
    const duelGalabaSoni = duelAgg?._count?.id || 0
    const top5Xp = foydalanuvchiMukofotlari.reduce((acc, m) => acc + (m.xp || 0), 0)
    const kursXp = asosiyXp + ozlashtirishXp + top5Xp + duelXp
    const oltinSoni = foydalanuvchiMukofotlari.filter((m) => m.orin === 1).length
    const realOrin = await kursUserReytingOrniOl({
      userId: user.id,
      kursIds: biriktirilganKursIds.filter((kId) => kursById.get(kId)?.manba !== 'kurs_azo'),
    })
    const meningKursReyting = {
      userId: user.id,
      kursXp,
      asosiyXp,
      ozlashtirishXp,
      top5Xp,
      duelXp,
      oltinSoni,
      yechilganTestlar: birinchiTugaganlar.length,
      orin: realOrin,
    }
    const ortachaFoiz =
      yechilganlar.length > 0
        ? Math.round((foizYigindi / yechilganlar.length) * 10) / 10
        : 0

    // Hozir 24 soatlik taymeri ketayotgan va TOP-5 mezoniga (>= 60%, >= 1 ball) kiradigan 1-urinishlar
    const hozirMs = Date.now()
    const kutishdagilar = birinchiTugaganlar.filter((u) => {
      if (u.mukofotTekshirildi || !u.yakunlanganVaqt || (u.ball ?? 0) < 1) return false
      if (new Date(u.yakunlanganVaqt).getTime() + YIGIRMA_TORT_SOAT_MS <= hozirMs) return false
      const hasFoiz = u.foiz !== null && u.foiz !== undefined && Number.isFinite(Number(u.foiz))
      const f = hasFoiz ? Number(u.foiz) : Number(u.jamiSavollar) > 0 ? ((u.ball ?? 0) / Number(u.jamiSavollar)) * 100 : null
      return f !== null && f >= 60
    })

    let kutilayotganTop = []
    if (kutishdagilar.length > 0) {
      const kutilTestIds = [...new Set(kutishdagilar.map((u) => u.testId))]
      if (typeof prisma?.$queryRaw === 'function') {
        // Cheklangan SQL CTE: barcha raqobatchilarni Node RAM ga tortmasdan faqat joriy user o'rnini hisoblaymiz
        const orinlar = await prisma.$queryRaw`
          WITH tartibli AS (
            SELECT
              u."testId",
              u."userId",
              ROW_NUMBER() OVER (
                PARTITION BY u."testId"
                ORDER BY
                  COALESCE(u."foiz", CASE WHEN u."jamiSavollar" > 0 THEN (u."ball"::double precision / u."jamiSavollar") * 100 ELSE 0 END) DESC,
                  u."ball" DESC,
                  COALESCE(u."sarflanganSoniya", 999999) ASC,
                  u."yakunlanganVaqt" ASC,
                  u."id" ASC
              )::int AS "orin"
            FROM "KursMavzuUrinish" u
            INNER JOIN "User" usr ON usr."id" = u."userId"
            WHERE u."testId" = ANY(${kutilTestIds}::text[])
              AND u."holat" = 'yakunlandi'
              AND u."urinishRaqami" = 1
              AND u."yakunlanganVaqt" IS NOT NULL
              AND usr."isBanned" = false
              AND usr."role" NOT IN ('admin', 'superadmin', 'moderator')
          )
          SELECT "testId", "orin"
          FROM tartibli
          WHERE "userId" = ${user.id}
        `
        const orinByTest = new Map((Array.isArray(orinlar) ? orinlar : []).map((r) => [r.testId, Number(r.orin) || 0]))
        kutilayotganTop = kutishdagilar
          .map((u) => {
            const orin = orinByTest.get(u.testId) || 0
            if (orin <= 0) return null
            const idx = orin - 1
            const kutilayotganXp = idx < TOP5_MUKOFOTLAR.length ? TOP5_MUKOFOTLAR[idx] : 0
            const kesimMs = new Date(u.yakunlanganVaqt).getTime() + YIGIRMA_TORT_SOAT_MS
            const t = hisobTestById.get(u.testId)
            return {
              testId: u.testId,
              urinishId: u.id,
              nomi: t?.nomi || 'Test',
              mavzuNomi: t?.mavzuNomi || '',
              orin,
              kutilayotganXp,
              tekshiruvVaqti: new Date(kesimMs).toISOString(),
              qolganSoniya: Math.max(0, Math.ceil((kesimMs - hozirMs) / 1000)),
            }
          })
          .filter(Boolean)
      } else {
        const raqobatchilar = await prisma.kursMavzuUrinish.findMany({
          where: {
            testId: { in: kutilTestIds },
            holat: 'yakunlandi',
            urinishRaqami: 1,
            yakunlanganVaqt: { not: null },
            user: { role: { notIn: ['admin', 'superadmin', 'moderator'] }, isBanned: false },
          },
          select: {
            id: true,
            testId: true,
            userId: true,
            urinishRaqami: true,
            holat: true,
            ball: true,
            jamiSavollar: true,
            foiz: true,
            sarflanganSoniya: true,
            yakunlanganVaqt: true,
          },
        })

        const byTest = new Map()
        for (const r of raqobatchilar) {
          if (!byTest.has(r.testId)) byTest.set(r.testId, [])
          byTest.get(r.testId).push(r)
        }

        kutilayotganTop = kutishdagilar
          .map((u) => {
            const tartibli = reytingTartibla(byTest.get(u.testId) || [])
            const idx = tartibli.findIndex((x) => x.userId === user.id)
            if (idx < 0) return null
            const orin = idx + 1
            const kutilayotganXp = idx < TOP5_MUKOFOTLAR.length ? TOP5_MUKOFOTLAR[idx] : 0
            const kesimMs = new Date(u.yakunlanganVaqt).getTime() + YIGIRMA_TORT_SOAT_MS
            const t = hisobTestById.get(u.testId)
            return {
              testId: u.testId,
              urinishId: u.id,
              nomi: t?.nomi || 'Test',
              mavzuNomi: t?.mavzuNomi || '',
              orin,
              kutilayotganXp,
              tekshiruvVaqti: new Date(kesimMs).toISOString(),
              qolganSoniya: Math.max(0, Math.ceil((kesimMs - hozirMs) / 1000)),
            }
          })
          .filter(Boolean)
      }
    }

    const oxirgiTestlar = [...birinchiTugaganlar]
      .sort((a, b) => new Date(b.yakunlanganVaqt || 0) - new Date(a.yakunlanganVaqt || 0))
      .slice(0, 12)
      .map((u) => {
        const t = hisobTestById.get(u.testId)
        const m = mukofotByTest.get(u.testId) || null
        return {
          testId: u.testId,
          urinishId: u.id,
          nomi: t?.nomi || 'Test',
          mavzuNomi: t?.mavzuNomi || '',
          kursNomi: t?.kurs?.nomi || '',
          ball: u.ball,
          jamiSavollar: u.jamiSavollar,
          foiz: u.foiz,
          sarflanganSoniya: u.sarflanganSoniya,
          yakunlandiXP: u.yakunlandiXP,
          yakunlanganVaqt: u.yakunlanganVaqt,
          topMukofot: m ? { orin: m.orin, xp: m.xp } : null,
        }
      })

    const kurslarKesimi = azolik.biriktirilganKurslar
      .filter((k) => k.manba !== 'kurs_azo')
      .map((k) => {
        const kTestlar = joriyTestlar.filter((t) => t.kursId === k.id)
        const kYechilgan = kTestlar.filter((t) => Boolean(t.birinchiUrinish)).length
        return {
          ...k,
          jamiTest: kTestlar.length,
          yechilganTest: kYechilgan,
        }
      })

    const jarayonTestSet = new Set(
      tayyorTestlar.filter((t) => Boolean(t.jarayondaUrinish)).map((t) => t.id),
    )
    const yakunlanganTestSet = new Set(
      tayyorTestlar.filter((t) => (t.urinishSoni || 0) > 0).map((t) => t.id),
    )
    const kalitYopiqTestSet = new Set(
      tayyorTestlar.filter((t) => Boolean(t.ozlashtirish?.kalitYopiq || t.kalitYopiq)).map((t) => t.id),
    )
    const ruxsatMashqTestmi = (tId) =>
      azolik.adminmi || (yakunlanganTestSet.has(tId) && !jarayonTestSet.has(tId) && !kalitYopiqTestSet.has(tId))

    const saqlanganKalitlar = savolBelgilar
      .filter((b) => b.turi === 'saqlangan' && testById.has(b.testId))
      .map((b) => `${b.testId}:${b.savolId}`)
    const saqlanganMashqSoni = savolBelgilar.filter(
      (b) => b.turi === 'saqlangan' && testById.has(b.testId) && ruxsatMashqTestmi(b.testId),
    ).length
    const xatoSavollarSoni = savolBelgilar.filter(
      (b) => b.turi === 'xato' && testById.has(b.testId) && ruxsatMashqTestmi(b.testId),
    ).length

    const kursProfilStat = {
      kursXp,
      asosiyXp,
      ozlashtirishXp,
      duelXp,
      duelGalabaSoni,
      top5Xp,
      yechilganTest: yechilganlar.length,
      jamiTest: joriyTestlar.length,
      ozlashtirilganTest: joriyTestlar.filter(t => t.ozlashtirish?.ozlashtirildi).length,
      qizilTestlarSoni: tayyorTestlar.filter((t) => t.ozlashtirish?.qizil).length,
      qaytaYechishSoni: tayyorTestlar.filter((t) => t.ozlashtirish?.qaytaBonusMumkin).length,
      ortachaFoiz,
      engYaxshiFoiz: Math.round(engYaxshiFoiz * 10) / 10,
      top5Soni: foydalanuvchiMukofotlari.length,
      oltinSoni: foydalanuvchiMukofotlari.filter((m) => m.orin === 1).length,
      elonTanishilgan: elonlar.filter((e) => e.tasdiqlar.length > 0).length,
      elonJami: elonlar.length,
      xatoSavollarSoni,
      saqlanganSoni: saqlanganMashqSoni,
      saqlanganKalitlar,
      kutilayotganTop,
      oxirgiTestlar,
      kurslarKesimi,
    }

    const tayyorVideolar = videolar.map(({ r2Kalit: _r2, driveFileId: _df, ...v }) => {
      const k = videoKorishMap.get(v.id)
      const jami = Math.max(
        v.davomiylikSoniya || 0,
        k?.jamiSoniya || 0,
        v.manbaTuri === 'gdrive' ? DEFAULT_DRIVE_DAVOMIYLIK_SONIYA : 0,
      )
      const foiz = k?.tugallandi
        ? 100
        : jami > 0
          ? Math.min(99, Math.round(((k?.maxSoniya || 0) / jami) * 100))
          : 0
      return {
        ...v,
        hajmBayt: v.hajmBayt != null ? Number(v.hajmBayt) : null,
        majburiyKorish: Boolean(v.majburiyKorish || v.bolim === 'dars'),
        kursNomi: v.kurs?.nomi || '',
        korish: {
          maxSoniya: k?.maxSoniya || 0,
          jamiSoniya: jami,
          foiz,
          tugallandi: Boolean(k?.tugallandi),
          oxirgiHeartbeatAt: k?.oxirgiHeartbeatAt ? new Date(k.oxirgiHeartbeatAt).toISOString() : null,
        },
      }
    })

    // Telefon <-> Kompyuter orasida 1 bosishda davom ettirish uchun oxirgi chala ko'rilgan ochiq video
    const oxirgiFaolVideo =
      tayyorVideolar
        .filter((v) => v.holat === 'faol' && !v.korish?.tugallandi && (v.korish?.maxSoniya || 0) >= 3)
        .sort(
          (a, b) =>
            new Date(b.korish?.oxirgiHeartbeatAt || 0).getTime() -
            new Date(a.korish?.oxirgiHeartbeatAt || 0).getTime(),
        )[0] || null

    const korinadiganKurslar = azolik.biriktirilganKurslar.filter((k) => k.manba !== 'kurs_azo')
    const obunaliRuxsat = azolik.adminmi || korinadiganKurslar.length > 0
    const pushKonfig = pushKonfigOl()
    const pushObunaSoni = user._count?.ilovaPushObunalar || 0
    const telegramUlangan = Boolean(user.telegramUlanish?.chatId)
    const telegramXabarlar = Boolean(telegramUlangan && user.telegramUlanish?.xabarlar)
    const pushFaol = Boolean(pushKonfig.sozlangan && pushObunaSoni > 0)
    const tgKanalFaol = Boolean(telegramSozlanganmi() && telegramXabarlar)

    return NextResponse.json(
      {
        authenticated: true,
        kirishRuxsati: true,
        obunaliRuxsat,
        bildirishnomaRuxsati: obunaliRuxsat,
        bildirishnomaKanallari: {
          pushFaol,
          pushObunaSoni,
          telegramUlangan,
          telegramXabarlar,
          sinovYuborishMumkin: Boolean(obunaliRuxsat && (pushFaol || tgKanalFaol)),
        },
        adminmi: azolik.adminmi,
        pushSozlangan: pushKonfig.sozlangan,
        user: userJavob,
        maxfiylik: maxfiylikTozala(user.privacySettings),
        arenaProfil,
        sozlama,
        sinovHuquqi,
        kursDaraxti: azolik.kursDaraxti,
        tekisKurslar: azolik.tekisKurslar,
        biriktirilganKurslar: korinadiganKurslar,
        darsZanjirlari,
        oqilmaganElonlarSoni: elonlar.filter((e) => e.tasdiqlar.length === 0).length,
        elonlar: elonlar.map((e) => ({
          id: e.id,
          kursId: e.kursId,
          kursNomi: e.kurs?.nomi || 'Hammaga',
          sarlavha: e.sarlavha,
          matn: e.matn,
          turi: e.turi,
          rasmUrl: e.rasmUrl,
          faylUrl: e.faylUrl,
          faylNomi: e.faylNomi,
          havola: e.havola,
          havolaMatn: e.havolaMatn,
          pin: e.pin,
          createdAt: e.createdAt,
          tanishdim: e.tasdiqlar.length > 0,
          tanishganlarSoni: e._count?.tasdiqlar || 0,
        })),
        qollanmalar: qollanmalar.map(({ r2Kalit: _rk, faylUrl: _fu, ...q }) => {
          const o = qollanmaOqishMap.get(q.id)
          const betlar = Array.isArray(o?.korilganBetlar) ? o.korilganBetlar : []
          const minS = Math.max(15, Number(q.minOqishSoniya) || 120)
          const foiz = o?.tugallandi
            ? 100
            : Math.min(99, Math.round((((o?.yigilganSoniya || 0) / minS) * 0.65 + (betlar.length / Math.max(1, q.betlarSoni || 1)) * 0.35) * 100))
          return {
            ...q,
            oqish: {
              oxirgiBet: o?.oxirgiBet || 1,
              korilganBetlar: betlar,
              yigilganSoniya: o?.yigilganSoniya || 0,
              foiz,
              tugallandi: Boolean(o?.tugallandi),
            },
          }
        }),
        masalaToplamlar: masalaToplamlar.map((m) => {
          const top = masalaTopshiriqMap.get(m.id)
          return {
            ...m,
            kursNomi: m.kurs?.nomi || '',
            topshiriq: top
              ? {
                  yashilSoni: top.yashilSoni || 0,
                  binafshaSoni: top.binafshaSoni || 0,
                  kulrangSoni: top.kulrangSoni || 0,
                  sariqSoni: top.sariqSoni || 0,
                  qizilSoni: top.qizilSoni || 0,
                  otdi: Boolean(top.otdi),
                  holat: top.holat || 'kutilmoqda',
                  updatedAt: top.updatedAt,
                }
              : null,
          }
        }),
        audiolar: audiolar.map((a) => {
          const t = audioTinglashMap.get(a.id)
          const ovozlar = Array.isArray(a.ovozlar) ? a.ovozlar : []
          const tanlanganSlug = String(t?.oxirgiDiktorSlug || '').trim().toLowerCase()
          const faolOvoz =
            (tanlanganSlug ? ovozlar.find((o) => String(o?.diktorSlug || '').toLowerCase() === tanlanganSlug) : null) ||
            ovozlar.find((o) => o?.standart) ||
            ovozlar[0] ||
            null
          const ruxsatKurs = azolik.biriktirilganKurslar.find((k) => k.id === a.kursId)
          const qulflangan =
            !azolik.adminmi &&
            ruxsatKurs?.sinovDarsChegarasi != null &&
            a.darsRaqam > Number(ruxsatKurs.sinovDarsChegarasi)
          const effDavomiylik = audioAniqDavomiylik(a, faolOvoz, t)
          const jami = effDavomiylik
          const xomOxirgi = Math.max(0, Number(t?.oxirgiSoniya) || 0)
          const oxirgi = jami > 0 ? Math.min(xomOxirgi, jami) : xomOxirgi
          const foiz = t?.tinglandi ? 100 : jami > 0 ? Math.min(99, Math.round((oxirgi / jami) * 100)) : 0
          return {
            ...a,
            davomiylikSoniya: effDavomiylik || a.davomiylikSoniya,
            pdfBor: Boolean(a.pdfKalit),
            pdfBetlar: Number(a.pdfBetlar) || 0,
            kutilayotganXp: audioBobXpHisobla(Number(a.davomiylikSoniya) || effDavomiylik),
            xatchoplarSoni: audioXatchopMap.get(a.id) || 0,
            kursNomi: a.kurs?.nomi || '',
            qulflangan,
            ovozlar,
            tinglash: {
              oxirgiSoniya: oxirgi,
              jamiSoniya: jami,
              haqiqiySoniya: Math.max(0, Number(t?.haqiqiySoniya) || 0),
              foiz,
              tinglandi: Boolean(t?.tinglandi),
              xpBerildi: Boolean(t?.xpBerildi),
              olinganXp: Math.max(0, Number(t?.olinganXp) || 0),
              oxirgiDiktorSlug: t?.oxirgiDiktorSlug || null,
              oxirgiTinglanganAt: t?.oxirgiTinglanganAt || null,
            },
          }
        }),
        testlar: tayyorTestlar,
        videolar: tayyorVideolar,
        oxirgiFaolVideo,
        mukofotTarixi: foydalanuvchiMukofotlari,
        meningKursReyting,
        kursProfilStat,
      },
      { headers: ILOVA_ROBOTS_SARLAVHA },
    )
  } catch (e) {
    console.error('[ilova holat GET]', e)
    return NextResponse.json({ error: 'Server xatosi' }, { status: 500, headers: ILOVA_ROBOTS_SARLAVHA })
  }
}
