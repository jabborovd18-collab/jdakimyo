// app/api/ilova/kurs/arena-2048/route.js
// Elementlar 2048: deterministik server-replay anti-cheat, bulut saqlash (cloud sync),
// Top-10 reyting va qadrli Arena LP (Liga Points) berish API.
import crypto from 'node:crypto'
import { NextResponse } from 'next/server'
import { ilovaSessiyaOl } from '@/lib/ilova-sessiya'
import { prisma } from '@/lib/prisma'
import { isAdminRole } from '@/lib/roles'
import { ILOVA_ROBOTS_SARLAVHA } from '@/lib/ilova-kurs'
import { reytingQatoriniTozala } from '@/lib/maxfiylik'
import {
  MIN_BOSHLASH_INTERVAL_MS,
  MIN_YURISH_VAQT_MS,
  boshlangichHolat2048,
  bosqichLpHisobla,
  holatniTekshir2048,
  yurishlarniTasdiqla2048,
  z2048,
} from '@/lib/ilova-2048'
import {
  ARENA_ADMIN_ROLLAR,
  arenaLpQosh,
  arenaProfilFormatla,
  haftaKodOl,
  mavsumKodOl,
  toshkentHaftaChegarasi,
} from '@/lib/ilova-arena-lp'
import { tezlikOshdimiDb } from '@/lib/tezlik-cheklov'

export const dynamic = 'force-dynamic'

const BOSHLASH_TEZLIK = [{ soni: 15, oynaMs: 60_000, xabar: 'Juda tez qayta boshlandi, biroz kuting' }]
const SINXRON_TEZLIK = [{ soni: 60, oynaMs: 60_000, xabar: 'Juda ko‘p sinxron so‘rovi, biroz kuting' }]

function rekordFormatla(row, hozir = new Date()) {
  const joriyHafta = haftaKodOl(hozir)
  const joriyMavsum = mavsumKodOl(hozir)
  return {
    engYuqoriBall: row?.engYuqoriBall || 0,
    engYuqoriElement: row?.engYuqoriElement || 1,
    engYuqoriBosqich: row?.engYuqoriBosqich || 0,
    haftaBall: row?.haftaKod === joriyHafta ? (row.haftaBall || 0) : 0,
    haftaElement: row?.haftaKod === joriyHafta ? (row.haftaElement || 1) : 1,
    mavsumBall: row?.mavsumKod === joriyMavsum ? (row.mavsumBall || 0) : 0,
    mavsumElement: row?.mavsumKod === joriyMavsum ? (row.mavsumElement || 1) : 1,
    engKamYurishOg: row?.engKamYurishOg ?? null,
    jamiTasdiqlanganYurish: row?.jamiTasdiqlanganYurish || 0,
  }
}

async function foydalanuvchiniTekshir(request) {
  const session = await ilovaSessiyaOl(request)
  if (!session?.user?.id) {
    return {
      ok: false,
      javob: NextResponse.json(
        { error: 'Avval tizimga kiring' },
        { status: 401, headers: ILOVA_ROBOTS_SARLAVHA },
      ),
    }
  }
  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { id: true, role: true, isBanned: true },
  })
  if (!user || user.isBanned) {
    return {
      ok: false,
      javob: NextResponse.json(
        { error: 'Kirish cheklangan' },
        { status: 403, headers: ILOVA_ROBOTS_SARLAVHA },
      ),
    }
  }
  return { ok: true, user }
}

export async function GET(request) {
  try {
    const tek = await foydalanuvchiniTekshir(request)
    if (!tek.ok) return tek.javob
    const userId = tek.user.id

    const [row, profilRow, topQatorlar] = await Promise.all([
      prisma.ilovaArena2048.findUnique({ where: { userId } }),
      prisma.ilovaArenaProfil.findUnique({ where: { userId } }),
      prisma.ilovaArena2048.findMany({
        where: {
          engYuqoriBall: { gt: 0 },
          user: { isBanned: false, role: { notIn: ARENA_ADMIN_ROLLAR } },
        },
        orderBy: [
          { engYuqoriElement: 'desc' },
          { engYuqoriBall: 'desc' },
          { updatedAt: 'asc' },
          { userId: 'asc' },
        ],
        take: 10,
        select: {
          userId: true,
          engYuqoriBall: true,
          engYuqoriElement: true,
          engYuqoriBosqich: true,
          engKamYurishOg: true,
          user: {
            select: {
              id: true,
              userId: true,
              username: true,
              fullName: true,
              avatar: true,
              role: true,
              privacySettings: true,
            },
          },
        },
      }),
    ])

    const top10 = topQatorlar
      .filter((r) => r.user && !isAdminRole(r.user.role))
      .slice(0, 10)
      .map((r, idx) => {
        const menmi = r.user.id === userId
        const toza = reytingQatoriniTozala(r.user, { menmi })
        return {
          orin: idx + 1,
          ...(menmi ? { userId: r.user.id } : {}),
          profilId: toza.profilId,
          ism: toza.ism,
          avatar: toza.avatar,
          maxfiy: toza.maxfiy,
          profilOchiq: toza.profilOchiq,
          engYuqoriBall: r.engYuqoriBall,
          engYuqoriElement: r.engYuqoriElement,
          engYuqoriBosqich: r.engYuqoriBosqich,
          engKamYurishOg: r.engKamYurishOg ?? null,
          menmi,
        }
      })

    const joriyHolat = row?.joriyHolat ? holatniTekshir2048(row.joriyHolat) : null

    return NextResponse.json(
      {
        ok: true,
        sessiyaId: joriyHolat ? row.sessiyaId : null,
        seed: joriyHolat ? row.seed : null,
        joriyHolat,
        rekord: rekordFormatla(row),
        arenaProfil: arenaProfilFormatla(profilRow),
        top10,
      },
      { headers: ILOVA_ROBOTS_SARLAVHA },
    )
  } catch (e) {
    console.error('[arena-2048 GET]', e)
    return NextResponse.json(
      { error: 'Server xatosi' },
      { status: 500, headers: ILOVA_ROBOTS_SARLAVHA },
    )
  }
}

export async function POST(request) {
  try {
    const tek = await foydalanuvchiniTekshir(request)
    if (!tek.ok) return tek.javob
    const userId = tek.user.id

    const tana = await request.json().catch(() => null)
    const action = typeof tana?.action === 'string' ? tana.action : ''
    if (action !== 'boshlash' && action !== 'sinxron') {
      return NextResponse.json(
        { error: 'Amal turi noto‘g‘ri (boshlash yoki sinxron)' },
        { status: 400, headers: ILOVA_ROBOTS_SARLAVHA },
      )
    }

    const cheklov = await tezlikOshdimiDb(
      `arena2048:${action}:${userId}`,
      action === 'boshlash' ? BOSHLASH_TEZLIK : SINXRON_TEZLIK,
    ).catch(() => null)
    if (cheklov) {
      return NextResponse.json({ error: cheklov }, { status: 429, headers: ILOVA_ROBOTS_SARLAVHA })
    }

    const hozir = new Date()

    if (action === 'boshlash') {
      // P2-6 + FOR UPDATE: parallel boshlash va sinxron o'rtasida TOCTOU poygasini yopamiz
      const boshRes = await prisma.$transaction(async (tx) => {
        if (typeof tx?.$queryRaw === 'function') {
          await tx.$queryRaw`SELECT "id" FROM "IlovaArena2048" WHERE "userId" = ${userId} FOR UPDATE`
        }
        const oldingi = await tx.ilovaArena2048.findUnique({
          where: { userId },
          select: { joriyHolat: true, oxirgiYurishAt: true },
        })
        if (
          oldingi?.oxirgiYurishAt &&
          Number(oldingi?.joriyHolat?.turn ?? -1) === 0 &&
          hozir.getTime() - new Date(oldingi.oxirgiYurishAt).getTime() < MIN_BOSHLASH_INTERVAL_MS
        ) {
          return {
            status: 429,
            payload: { error: 'Yangi o‘yin juda tez qayta boshlandi, biroz kuting' },
          }
        }

        const seed = crypto.randomInt(1, 2147483647)
        const sessiyaId = crypto.randomUUID()
        const boshlangich = boshlangichHolat2048(seed)
        const joriyHafta = haftaKodOl(hozir)
        const joriyMavsum = mavsumKodOl(hozir)

        const [row, profilRow] = await Promise.all([
          tx.ilovaArena2048.upsert({
            where: { userId },
            create: {
              userId,
              sessiyaId,
              seed,
              sessiyaHaftaKod: joriyHafta,
              sessiyaMavsumKod: joriyMavsum,
              joriyHolat: boshlangich,
              oxirgiYurishAt: hozir,
            },
            update: {
              sessiyaId,
              seed,
              sessiyaHaftaKod: joriyHafta,
              sessiyaMavsumKod: joriyMavsum,
              joriyHolat: boshlangich,
              oxirgiYurishAt: hozir,
            },
          }),
          tx.ilovaArenaProfil.findUnique({ where: { userId } }),
        ])

        return {
          status: 200,
          payload: {
            ok: true,
            sessiyaId,
            seed,
            joriyHolat: boshlangich,
            rekord: rekordFormatla(row, hozir),
            arenaProfil: arenaProfilFormatla(profilRow, hozir),
          },
        }
      })

      return NextResponse.json(boshRes.payload, {
        status: boshRes.status,
        headers: ILOVA_ROBOTS_SARLAVHA,
      })
    }

    // action === 'sinxron'
    const sessiyaId = typeof tana?.sessiyaId === 'string' ? tana.sessiyaId : ''
    const amallar = Array.isArray(tana?.amallar) ? tana.amallar : null
    if (!sessiyaId || !amallar || amallar.length === 0) {
      return NextResponse.json(
        { error: 'sessiyaId va yurishlar ro‘yxati kerak' },
        { status: 400, headers: ILOVA_ROBOTS_SARLAVHA },
      )
    }

    // Barcha o'qish, replay, anti-cheat va LP yozishni bitta FOR UPDATE tranzaksiyasida bajaramiz
    // (Vercel serverless ko'p nusxalari orasida poyga va eski taxta ustidan yozilishni yopadi).
    const txNatija = await prisma.$transaction(async (tx) => {
      if (typeof tx?.$queryRaw === 'function') {
        await tx.$queryRaw`SELECT "id" FROM "IlovaArena2048" WHERE "userId" = ${userId} FOR UPDATE`
      }
      const mavjud = await tx.ilovaArena2048.findUnique({ where: { userId } })
      const serverHolat = mavjud?.joriyHolat ? holatniTekshir2048(mavjud.joriyHolat) : null
      if (!mavjud || !serverHolat || mavjud.sessiyaId !== sessiyaId) {
        return {
          status: 409,
          payload: {
            error: 'O‘yin sessiyasi eskirgan, qayta sinxronlang',
            qaytaYuklashKerak: true,
            sessiyaId: serverHolat ? mavjud.sessiyaId : null,
            seed: serverHolat ? mavjud.seed : null,
            joriyHolat: serverHolat,
            rekord: rekordFormatla(mavjud),
          },
        }
      }

      const replay = yurishlarniTasdiqla2048(serverHolat, amallar)
      if (!replay.ok) {
        await tx.ilovaArena2048.update({
          where: { userId },
          data: { shubahliUrinish: { increment: 1 } },
        })
        return {
          status: 400,
          payload: {
            error: replay.xato,
            qaytaYuklashKerak: true,
            sessiyaId: mavjud.sessiyaId,
            seed: mavjud.seed,
            joriyHolat: serverHolat,
            rekord: rekordFormatla(mavjud),
          },
        }
      }

      const amaliyYurishlar = amallar.filter((a) => a && (a.t === 'm' || a.t === 'p')).length
      if (amaliyYurishlar >= 2 && mavjud.oxirgiYurishAt) {
        const otganMs = Math.max(0, hozir.getTime() - new Date(mavjud.oxirgiYurishAt).getTime())
        const minKerakMs = Math.max(0, amaliyYurishlar * MIN_YURISH_VAQT_MS - 350)
        if (otganMs < minKerakMs) {
          await tx.ilovaArena2048.update({
            where: { userId },
            data: { shubahliUrinish: { increment: 1 } },
          })
          return {
            status: 429,
            payload: {
              error: 'Yurishlar juda tez yuborildi, biroz kutib qayta sinxronlang',
              tezlikChegarasi: true,
            },
          }
        }
      }

      let jamiQoshilganLp = 0
      let limitgaYetdi = false
      let joriyProfil = null
      let engYuqoriBosqich = mavjud.engYuqoriBosqich || 0
      let engKamYurishOg = mavjud.engKamYurishOg ?? null

      for (const ev of replay.ochilganBosqichlar) {
        const ilkMarta = ev.bosqichRaqam > engYuqoriBosqich && ev.bosqichRaqam <= 20
        const lpMiqdor = bosqichLpHisobla({
          clearedLevel: ev.clearedLevel,
          stageStuck: ev.stageStuck,
          ilkMarta,
        })

        if (ev.bosqichRaqam > engYuqoriBosqich) {
          engYuqoriBosqich = ev.bosqichRaqam
        }
        if (ev.achievedZ === 118 && ev.clearedLevel === 19) {
          if (engKamYurishOg === null || ev.totalTurns < engKamYurishOg) {
            engKamYurishOg = ev.totalTurns
          }
        }

        if (lpMiqdor > 0) {
          const noyobKalit = ilkMarta
            ? `${userId}:2048:ilk:${ev.bosqichRaqam}`
            : `${userId}:2048:s:${sessiyaId}:b:${ev.bosqichRaqam}`
          const sabab = ev.achievedZ === 118
            ? 'og_yakun'
            : ilkMarta
              ? 'bosqich_ilk'
              : 'bosqich_takror'

          const lpRes = await arenaLpQosh(tx, {
            userId,
            oyin: '2048',
            sabab,
            miqdor: lpMiqdor,
            takroriy: !ilkMarta,
            noyobKalit,
            meta: {
              sessiyaId,
              bosqich: ev.bosqichRaqam,
              element: ev.achievedZ,
              yurishlar: ev.stageTurns,
              stuckSoni: ev.stageStuck,
              ball: ev.score,
            },
            hozir,
          })
          jamiQoshilganLp += lpRes.qoshildi
          if (lpRes.limitgaYetdi) limitgaYetdi = true
          joriyProfil = lpRes.profil
        }
      }

      const yangiHolat = replay.holat
      const yangiEngYuqoriBall = Math.max(mavjud.engYuqoriBall || 0, yangiHolat.score)
      const bosqichMaxEl = Math.max(
        yangiHolat.peak,
        ...replay.ochilganBosqichlar.map((ev) => ev.achievedElement),
      )
      const maxElement = Math.max(mavjud.engYuqoriElement || 1, bosqichMaxEl)

      // Cross-period suiiste’mol himoyasi + undo’ga chidamli monoton high-water-mark:
      // faqat joriy hafta/oyda boshlangan sessiyalar haftalik/oylik rekordni yangilaydi!
      const { haftaKod: joriyHafta, boshi: haftaBoshi } = toshkentHaftaChegarasi(hozir)
      const joriyMavsum = mavsumKodOl(hozir)
      const haftaMos =
        mavjud.sessiyaHaftaKod === joriyHafta ||
        (!mavjud.sessiyaHaftaKod && Boolean(mavjud.updatedAt && new Date(mavjud.updatedAt) >= haftaBoshi))
      const mavsumMos =
        mavjud.sessiyaMavsumKod === joriyMavsum ||
        (!mavjud.sessiyaMavsumKod && Boolean(mavjud.updatedAt && mavsumKodOl(new Date(mavjud.updatedAt)) === joriyMavsum))

      const davrYangilash = {}
      if (haftaMos) {
        const eskiHaftaBall = mavjud.haftaKod === joriyHafta ? (mavjud.haftaBall || 0) : 0
        const eskiHaftaEl = mavjud.haftaKod === joriyHafta ? (mavjud.haftaElement || 1) : 1
        davrYangilash.haftaKod = joriyHafta
        davrYangilash.haftaBall = Math.max(eskiHaftaBall, yangiHolat.score)
        davrYangilash.haftaElement = Math.max(eskiHaftaEl, bosqichMaxEl)
      }
      if (mavsumMos) {
        const eskiMavsumBall = mavjud.mavsumKod === joriyMavsum ? (mavjud.mavsumBall || 0) : 0
        const eskiMavsumEl = mavjud.mavsumKod === joriyMavsum ? (mavjud.mavsumElement || 1) : 1
        davrYangilash.mavsumKod = joriyMavsum
        davrYangilash.mavsumBall = Math.max(eskiMavsumBall, yangiHolat.score)
        davrYangilash.mavsumElement = Math.max(eskiMavsumEl, bosqichMaxEl)
      }

      const yangilangan = await tx.ilovaArena2048.update({
        where: { userId },
        data: {
          joriyHolat: yangiHolat,
          engYuqoriBall: yangiEngYuqoriBall,
          engYuqoriElement: maxElement,
          engYuqoriBosqich,
          engKamYurishOg,
          oxirgiYurishAt: hozir,
          jamiTasdiqlanganYurish: { increment: replay.bajarilgan },
          ...davrYangilash,
        },
      })

      if (!joriyProfil) {
        const p = await tx.ilovaArenaProfil.findUnique({ where: { userId } })
        joriyProfil = arenaProfilFormatla(p, hozir)
      }

      return {
        status: 200,
        payload: {
          ok: true,
          sessiyaId,
          seed: mavjud.seed,
          joriyHolat: replay.holat,
          gameOver: Boolean(replay.holat.gameOver),
          rekord: rekordFormatla(yangilangan, hozir),
          arenaProfil: joriyProfil,
          qoshilganLp: jamiQoshilganLp,
          limitgaYetdi,
          ochilganBosqichlar: replay.ochilganBosqichlar.map((ev) => ({
            bosqich: ev.bosqichRaqam,
            elementZ: z2048(ev.achievedElement),
            yurishlar: ev.stageTurns,
          })),
        },
      }
    })

    return NextResponse.json(txNatija.payload, {
      status: txNatija.status,
      headers: ILOVA_ROBOTS_SARLAVHA,
    })
  } catch (e) {
    console.error('[arena-2048 POST]', e)
    return NextResponse.json(
      { error: 'Server xatosi' },
      { status: 500, headers: ILOVA_ROBOTS_SARLAVHA },
    )
  }
}
