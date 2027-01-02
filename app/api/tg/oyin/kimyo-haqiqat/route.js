// app/api/tg/oyin/kimyo-haqiqat/route.js
// «Kimyo Haqiqat» (To‘g‘ri/Yolg‘on + 3 jon) — 100% SERVER-AUTHORITATIVE anti-cheat API.
import { randomInt, randomUUID } from 'node:crypto'
import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { ilovaSessiyaOl } from '@/lib/ilova-sessiya'
import { isAdminRole } from '@/lib/roles'
import { arenaLpQosh, arenaProfilFormatla, mavsumKodOl } from '@/lib/ilova-arena-lp'
import { tezlikOshdimiDb } from '@/lib/tezlik-cheklov'
import { oyinBoyichaReytingOl, toshkentHaftaChegarasi } from '@/games/reyting'
import {
  TG_API_HEADERS,
  oyinSessiyaTokenTekshir,
  oyinSessiyaTokenYarat,
} from '@/games/server-handlers'
import { kunlikStreakYangila, kunlikTopshiriqlarHolati } from '@/games/progress'
import { referalniTasdiqlaAgarTayyor } from '@/games/referal'
import { bellashuvOl, bellashuvniYakunla } from '@/games/bellashuv'
import {
  HAQIQAT_JON_SONI,
  HAQIQAT_SAVOL_SONI,
  haqiqatBallHisobla,
  haqiqatComboMulti,
  haqiqatKlientSavollari,
  haqiqatRaundYasa,
  haqiqatSavolMuddatiMs,
} from '@/games/kimyo-haqiqat/faktlar'

export const dynamic = 'force-dynamic'

const SLUG = 'kimyo-haqiqat'
const START_TEZLIK = [{ soni: 20, oynaMs: 60_000, xabar: 'Juda tez raund boshlandi, biroz kuting' }]
const ANSWER_TEZLIK = [{ soni: 60, oynaMs: 60_000, xabar: 'Juda ko‘p javob yuborildi, biroz kuting' }]
const FINISH_TEZLIK = [{ soni: 12, oynaMs: 60_000, xabar: 'Juda tez natija yuborildi, biroz kuting' }]
const TX_OPTS = { maxWait: 10_000, timeout: 25_000 }

async function authTekshir(request) {
  const session = await ilovaSessiyaOl(request)
  if (!session?.user?.id) {
    return { ok: false, javob: NextResponse.json({ error: 'Avval tizimga kiring' }, { status: 401, headers: TG_API_HEADERS }) }
  }
  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { id: true, role: true, isBanned: true },
  })
  if (!user || user.isBanned) {
    return { ok: false, javob: NextResponse.json({ error: 'Kirish cheklangan' }, { status: 403, headers: TG_API_HEADERS }) }
  }
  return { ok: true, user }
}

export async function GET(request) {
  try {
    const tek = await authTekshir(request)
    if (!tek.ok) return tek.javob
    const userId = tek.user.id

    const wantReyting = new URL(request.url).searchParams.get('reyting') === '1'
    const [holat, profilRow, reyting] = await Promise.all([
      prisma.ilovaArenaOyinHolat.findUnique({
        where: { userId_oyinSlug: { userId, oyinSlug: SLUG } },
        select: { engYuqoriBall: true, oynalganSoni: true, statistika: true },
      }),
      prisma.ilovaArenaProfil.findUnique({ where: { userId } }),
      wantReyting
        ? oyinBoyichaReytingOl({ oyinSlug: SLUG, userId, adminmi: isAdminRole(tek.user.role), tur: 'jami', limit: 20 })
        : null,
    ])

    return NextResponse.json(
      {
        ok: true,
        rekord: {
          engYuqoriBall: holat?.engYuqoriBall || 0,
          oynalganSoni: holat?.oynalganSoni || 0,
          maxCombo: Number(holat?.statistika?.maxCombo) || 0,
        },
        arenaProfil: arenaProfilFormatla(profilRow),
        reyting,
      },
      { headers: TG_API_HEADERS },
    )
  } catch (err) {
    console.error('[kimyo-haqiqat GET]', err?.message)
    return NextResponse.json({ error: 'Server xatosi' }, { status: 500, headers: TG_API_HEADERS })
  }
}

export async function POST(request) {
  try {
    const tek = await authTekshir(request)
    if (!tek.ok) return tek.javob
    const userId = tek.user.id

    const body = await request.json().catch(() => null)
    const action = String(body?.action || '').trim().toLowerCase()

    if (action === 'boshlash') {
      const cheklov = await tezlikOshdimiDb(`haqiqat_start:${userId}`, START_TEZLIK, prisma).catch(() => null)
      if (cheklov) return NextResponse.json({ error: cheklov }, { status: 429, headers: TG_API_HEADERS })

      let seed = randomInt(1, 2_000_000_000)
      let validChalKod = null
      let bellashuvInfo = null

      if (typeof body?.challengeKod === 'string' && body.challengeKod.trim()) {
        const chalRes = await bellashuvOl(body.challengeKod.trim(), userId)
        if (!chalRes.ok) {
          return NextResponse.json({ error: chalRes.error }, { status: chalRes.status || 400, headers: TG_API_HEADERS })
        }
        if (chalRes.bellashuv.oyinSlug !== SLUG) {
          return NextResponse.json({ error: 'Bu bellashuv boshqa o‘yinga tegishli' }, { status: 400, headers: TG_API_HEADERS })
        }
        if (!chalRes.bellashuv.oynashMumkinmi) {
          return NextResponse.json(
            {
              error: chalRes.bellashuv.ozimnikimi
                ? 'O‘z bellashuvingizni o‘ynay olmaysiz'
                : chalRes.bellashuv.muddatiOtdimi
                  ? 'Bellashuv muddati tugagan'
                  : 'Bu bellashuv allaqachon yakunlangan',
            },
            { status: 400, headers: TG_API_HEADERS },
          )
        }
        seed = chalRes.rawSeed
        validChalKod = chalRes.bellashuv.kod
        bellashuvInfo = chalRes.bellashuv
      }

      const sessiyaId = randomUUID()
      const boshlandiAt = Date.now()
      const mavsumKod = mavsumKodOl(new Date(boshlandiAt))
      const { haftaKod } = toshkentHaftaChegarasi(new Date(boshlandiAt))
      const oyinToken = oyinSessiyaTokenYarat({ userId, oyinSlug: SLUG, sessiyaId, seed, boshlandiAt })

      // Smart Anti-Repeat: bellashuvda adolat uchun [] qoladi, oddiy o‘yinda oxirgi 64 fakt chetlab o‘tiladi
      let korilganIdlar = []
      if (!validChalKod) {
        const mavjudStat = await prisma.ilovaArenaOyinHolat.findUnique({
          where: { userId_oyinSlug: { userId, oyinSlug: SLUG } },
          select: { statistika: true },
        })
        if (Array.isArray(mavjudStat?.statistika?._oxirgiSavolIdlar)) {
          korilganIdlar = mavjudStat.statistika._oxirgiSavolIdlar.slice(0, 64)
        }
      }
      const serverSavollar = haqiqatRaundYasa(seed, HAQIQAT_SAVOL_SONI, korilganIdlar)

      await prisma.ilovaArenaOyinHolat.upsert({
        where: { userId_oyinSlug: { userId, oyinSlug: SLUG } },
        create: {
          userId,
          oyinSlug: SLUG,
          mavsumKod,
          haftaKod,
          joriyHolat: {
            sessiyaId,
            seed,
            boshlandiAt,
            oxirgiSavolAt: boshlandiAt,
            challengeKod: validChalKod,
            korilganIdlar,
            javoblar: [],
          },
          oxirgiOyinAt: new Date(boshlandiAt),
        },
        update: {
          joriyHolat: {
            sessiyaId,
            seed,
            boshlandiAt,
            oxirgiSavolAt: boshlandiAt,
            challengeKod: validChalKod,
            korilganIdlar,
            javoblar: [],
          },
        },
      })

      return NextResponse.json(
        {
          ok: true,
          sessiyaId,
          oyinToken,
          jon: HAQIQAT_JON_SONI,
          savollar: haqiqatKlientSavollari(serverSavollar),
          ...(bellashuvInfo ? { bellashuv: bellashuvInfo } : {}),
        },
        { headers: TG_API_HEADERS },
      )
    }

    if (action === 'javob') {
      const cheklov = await tezlikOshdimiDb(`haqiqat_ans:${userId}`, ANSWER_TEZLIK, prisma).catch(() => null)
      if (cheklov) return NextResponse.json({ error: cheklov }, { status: 429, headers: TG_API_HEADERS })

      const sessiya = oyinSessiyaTokenTekshir(body?.oyinToken, {
        userId,
        oyinSlug: SLUG,
        minVaqtMs: 0,
        maxVaqtMs: 360_000,
      })
      if (!sessiya.ok) {
        return NextResponse.json({ error: sessiya.error }, { status: 400, headers: TG_API_HEADERS })
      }
      const idx = Number(body?.idx)
      const tanlov = body?.tanlov === true ? true : body?.tanlov === false ? false : null
      if (!Number.isInteger(idx) || idx < 0 || idx >= HAQIQAT_SAVOL_SONI) {
        return NextResponse.json({ error: 'Savol indeksi noto‘g‘ri' }, { status: 400, headers: TG_API_HEADERS })
      }

      const txRes = await prisma.$transaction(async (tx) => {
        if (typeof tx?.$queryRaw === 'function') {
          await tx.$queryRaw`SELECT "id" FROM "IlovaArenaOyinHolat" WHERE "userId" = ${userId} AND "oyinSlug" = ${SLUG} FOR UPDATE`
        }
        const row = await tx.ilovaArenaOyinHolat.findUnique({
          where: { userId_oyinSlug: { userId, oyinSlug: SLUG } },
          select: { joriyHolat: true },
        })
        const holat = row?.joriyHolat
        if (!holat || holat.sessiyaId !== sessiya.sessiyaId) {
          return { ok: false, status: 400, error: 'Faol raund topilmadi — qayta boshlang' }
        }
        const korilganIdlar = Array.isArray(holat.korilganIdlar) ? holat.korilganIdlar : []
        const serverSavollar = haqiqatRaundYasa(sessiya.seed, HAQIQAT_SAVOL_SONI, korilganIdlar)
        if (idx >= serverSavollar.length) {
          return { ok: false, status: 400, error: 'Savol indeksi noto‘g‘ri' }
        }
        const javoblar = Array.isArray(holat.javoblar) ? holat.javoblar : []
        const oldHisob = haqiqatBallHisobla(javoblar, serverSavollar)
        if (oldHisob.jon <= 0) {
          return { ok: false, status: 400, error: 'Barcha jonlar tugagan' }
        }
        if (idx < javoblar.length) {
          return { ok: false, status: 409, error: 'Bu savolga allaqachon javob berilgan' }
        }
        if (idx !== javoblar.length) {
          return { ok: false, status: 400, error: 'Savollarga ketma-ket javob bering' }
        }

        const now = Date.now()
        const oxirgiAt = Number(holat.oxirgiSavolAt || holat.boshlandiAt || sessiya.boshlandiAt)
        const serverVaqtMs = Math.max(0, Math.min(15_000, now - oxirgiAt))
        const muddat = haqiqatSavolMuddatiMs(idx) + 2500
        const haqiqiyTanlov = serverVaqtMs > muddat ? null : tanlov

        const yangiJavoblar = [...javoblar, { idx, tanlov: haqiqiyTanlov, serverVaqtMs }]
        await tx.ilovaArenaOyinHolat.update({
          where: { userId_oyinSlug: { userId, oyinSlug: SLUG } },
          data: {
            joriyHolat: {
              ...holat,
              oxirgiSavolAt: now,
              javoblar: yangiJavoblar,
            },
          },
        })

        const hisob = haqiqatBallHisobla(yangiJavoblar, serverSavollar)
        let oxirgiCombo = 0
        for (const j of yangiJavoblar) {
          if (j.tanlov !== null && serverSavollar[j.idx]?.togri === j.tanlov) oxirgiCombo += 1
          else oxirgiCombo = 0
        }
        const s = serverSavollar[idx]
        const togriJavobmi = haqiqiyTanlov !== null && haqiqiyTanlov === s.togri
        return {
          ok: true,
          idx,
          togri: togriJavobmi,
          vaqtTugadi: serverVaqtMs > muddat,
          togriJavob: s.togri,
          izoh: s.izoh,
          ball: hisob.ball,
          jon: hisob.jon,
          combo: oxirgiCombo,
          multi: haqiqatComboMulti(oxirgiCombo),
          maxCombo: hisob.maxCombo,
          tugadimi: hisob.jon <= 0 || idx + 1 >= serverSavollar.length,
        }
      }, TX_OPTS)

      if (!txRes.ok) {
        return NextResponse.json({ error: txRes.error }, { status: txRes.status || 400, headers: TG_API_HEADERS })
      }
      return NextResponse.json(txRes, { headers: TG_API_HEADERS })
    }

    if (action === 'yakunla') {
      const cheklov = await tezlikOshdimiDb(`haqiqat_finish:${userId}`, FINISH_TEZLIK, prisma).catch(() => null)
      if (cheklov) return NextResponse.json({ error: cheklov }, { status: 429, headers: TG_API_HEADERS })

      const sessiya = oyinSessiyaTokenTekshir(body?.oyinToken, {
        userId,
        oyinSlug: SLUG,
        minVaqtMs: 2500,
        maxVaqtMs: 420_000,
      })
      if (!sessiya.ok) {
        return NextResponse.json({ error: sessiya.error }, { status: 400, headers: TG_API_HEADERS })
      }

      const hozir = new Date()
      const mavsumKod = mavsumKodOl(hozir)
      const { haftaKod } = toshkentHaftaChegarasi(hozir)

      const dbRes = await prisma.$transaction(async (tx) => {
        if (typeof tx.$queryRaw === 'function') {
          await tx.$queryRaw`
            SELECT "id" FROM "IlovaArenaOyinHolat"
            WHERE "userId" = ${userId} AND "oyinSlug" = ${SLUG}
            FOR UPDATE
          `
        }
        const mavjud = await tx.ilovaArenaOyinHolat.findUnique({
          where: { userId_oyinSlug: { userId, oyinSlug: SLUG } },
        })
        const eskiStat = mavjud?.statistika && typeof mavjud.statistika === 'object' ? mavjud.statistika : {}
        const ishlatilgan = Array.isArray(eskiStat._ishlatilganSessiyalar) ? eskiStat._ishlatilganSessiyalar : []
        if (ishlatilgan.includes(sessiya.sessiyaId) || eskiStat._oxirgiSessiyaId === sessiya.sessiyaId) {
          return { dublikat: true }
        }
        const joriy = mavjud?.joriyHolat
        if (!joriy || joriy.sessiyaId !== sessiya.sessiyaId) {
          return { sessiyaYoq: true }
        }

        const korilganIdlar = Array.isArray(joriy.korilganIdlar) ? joriy.korilganIdlar : []
        const serverSavollar = haqiqatRaundYasa(sessiya.seed, HAQIQAT_SAVOL_SONI, korilganIdlar)
        const serverJavoblar = Array.isArray(joriy.javoblar) ? joriy.javoblar : []
        const hisob = haqiqatBallHisobla(serverJavoblar, serverSavollar)
        const challengeKod = typeof joriy.challengeKod === 'string' && joriy.challengeKod ? joriy.challengeKod : null

        const eskiRekord = mavjud?.engYuqoriBall || 0
        const yangiRekord = hisob.ball > eskiRekord
        const eskiMavsumBall = mavjud?.mavsumKod === mavsumKod ? mavjud.mavsumBall : 0
        const eskiHaftaBall = mavjud?.haftaKod === haftaKod ? mavjud.haftaBall : 0
        const yangiKorilgan = serverJavoblar.map((j) => serverSavollar[j.idx]?.id).filter(Boolean)
        const eskiKorilgan = Array.isArray(eskiStat._oxirgiSavolIdlar) ? eskiStat._oxirgiSavolIdlar : []
        const yangiOxirgiSavolIdlar = [...new Set([...yangiKorilgan, ...eskiKorilgan])].slice(0, 64)

        const yangiStat = {
          maxCombo: Math.max(Number(eskiStat.maxCombo) || 0, hisob.maxCombo),
          jamiTogri: (Number(eskiStat.jamiTogri) || 0) + hisob.togriSoni,
          _oxirgiSessiyaId: sessiya.sessiyaId,
          _oxirgiNatija: {
            sessiyaId: sessiya.sessiyaId,
            seed: sessiya.seed,
            ball: hisob.ball,
            togriSoni: hisob.togriSoni,
            jamiSavol: serverJavoblar.length,
            maxCombo: hisob.maxCombo,
            yangiRekord,
          },
          _oxirgiSavolIdlar: yangiOxirgiSavolIdlar,
          _ishlatilganSessiyalar: [sessiya.sessiyaId, ...ishlatilgan].slice(0, 20),
        }

        const holat = await tx.ilovaArenaOyinHolat.update({
          where: { userId_oyinSlug: { userId, oyinSlug: SLUG } },
          data: {
            engYuqoriBall: Math.max(eskiRekord, hisob.ball),
            mavsumBall: Math.max(eskiMavsumBall, hisob.ball),
            mavsumKod,
            haftaBall: Math.max(eskiHaftaBall, hisob.ball),
            haftaKod,
            daraja: Math.max(mavjud?.daraja || 1, Math.floor(hisob.togriSoni / 6) + 1),
            oynalganSoni: { increment: 1 },
            ...(hisob.togriSoni >= 6 ? { galabaSoni: { increment: 1 } } : {}),
            joriyHolat: null,
            statistika: yangiStat,
            oxirgiOyinAt: hozir,
          },
        })

        const streakNatija = await kunlikStreakYangila(tx, userId, hozir)

        let lpNatija = { qoshildi: 0, limitgaYetdi: false, profil: null }
        if (hisob.lpMiqdor > 0) {
          lpNatija = await arenaLpQosh(tx, {
            userId,
            oyin: SLUG,
            sabab: hisob.togriSoni >= 14 ? 'haqiqat-alo' : 'haqiqat-yakun',
            miqdor: hisob.lpMiqdor,
            takroriy: true,
            noyobKalit: `haqiqat:${userId}:${sessiya.sessiyaId}`,
            meta: { ball: hisob.ball, togriSoni: hisob.togriSoni, maxCombo: hisob.maxCombo },
            hozir,
          })
        }
        return { dublikat: false, holat, hisob, yangiRekord, streakNatija, lpNatija, challengeKod }
      }, TX_OPTS)

      if (dbRes.dublikat) {
        return NextResponse.json({ error: 'Bu raund natijasi allaqachon saqlangan' }, { status: 409, headers: TG_API_HEADERS })
      }
      if (dbRes.sessiyaYoq) {
        return NextResponse.json({ error: 'Faol raund topilmadi' }, { status: 400, headers: TG_API_HEADERS })
      }

      let bellashuvNatija = null
      let chalBonusLp = 0
      if (dbRes.challengeKod) {
        const cRes = await bellashuvniYakunla({
          kod: dbRes.challengeKod,
          raqibId: userId,
          raqibBall: dbRes.hisob.ball,
          raqibTogri: dbRes.hisob.togriSoni,
          hozir,
        }).catch(() => null)
        if (cRes?.ok) {
          bellashuvNatija = cRes.bellashuv
          chalBonusLp = cRes.raqibBonusLp || 0
        }
      }

      const refRes = await referalniTasdiqlaAgarTayyor(userId, hozir).catch(() => null)
      const [kunlik, profilRow] = await Promise.all([
        kunlikTopshiriqlarHolati(userId, hozir),
        prisma.ilovaArenaProfil.findUnique({ where: { userId } }),
      ])
      const refBonus = refRes?.ok ? refRes.invitedLp || 0 : 0
      const streakBonus = dbRes.streakNatija?.bonusLp || 0

      return NextResponse.json(
        {
          ok: true,
          sessiyaId: sessiya.sessiyaId,
          natija: {
            ...dbRes.hisob,
            yangiRekord: dbRes.yangiRekord,
            engYuqoriBall: dbRes.holat.engYuqoriBall,
            streakBonusLp: streakBonus,
            referalBonusLp: refBonus,
            bellashuvBonusLp: chalBonusLp,
          },
          bellashuvNatija,
          lpQoshildi: (dbRes.lpNatija?.qoshildi || 0) + streakBonus + refBonus + chalBonusLp,
          limitgaYetdi: Boolean(dbRes.lpNatija?.limitgaYetdi),
          arenaProfil: arenaProfilFormatla(profilRow, hozir),
          kunlik,
        },
        { headers: TG_API_HEADERS },
      )
    }

    return NextResponse.json({ error: 'Noma’lum amal' }, { status: 400, headers: TG_API_HEADERS })
  } catch (err) {
    console.error('[kimyo-haqiqat POST]', err?.message)
    return NextResponse.json({ error: 'Server xatosi' }, { status: 500, headers: TG_API_HEADERS })
  }
}
