// app/api/tg/oyin/[slug]/route.js
// Kelajakdagi BARCHA modulli o‘yinlar uchun universal holat saqlash, yakunlash,
// ball/daraja yangilash, LP berish va o‘yin reytingini qaytarish endpointi.
import { randomInt, randomUUID } from 'node:crypto'
import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { ilovaSessiyaOl } from '@/lib/ilova-sessiya'
import { isAdminRole } from '@/lib/roles'
import { arenaLpQosh, arenaProfilFormatla, mavsumKodOl } from '@/lib/ilova-arena-lp'
import { tezlikOshdimiDb } from '@/lib/tezlik-cheklov'
import { oyinTop } from '@/games/registry'
import { oyinBoyichaReytingOl } from '@/games/reyting'
import {
  TG_API_HEADERS as ILOVA_ROBOTS_SARLAVHA,
  oyinQoidasiniOl,
  oyinSessiyaTokenTekshir,
  oyinSessiyaTokenYarat,
} from '@/games/server-handlers'

export const dynamic = 'force-dynamic'

const MAX_HOLAT_BAYT = 65_536
const MAX_STAT_BAYT = 16_384
const MAXSUS_STATIK_OYINLAR = new Set(['formula-sprint', 'kimyo-haqiqat'])

function statTozala(obj) {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return {}
  const out = {}
  for (const [k, v] of Object.entries(obj)) {
    if (k.startsWith('_')) continue
    out[k] = v
  }
  return out
}

export async function GET(request, context) {
  try {
    const { slug } = await context.params
    const oyin = oyinTop(slug)
    if (!oyin || oyin.slug !== slug || MAXSUS_STATIK_OYINLAR.has(oyin.slug)) {
      return NextResponse.json({ error: 'O‘yin topilmadi' }, { status: 404, headers: ILOVA_ROBOTS_SARLAVHA })
    }

    const session = await ilovaSessiyaOl(request)
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Avval tizimga kiring' }, { status: 401, headers: ILOVA_ROBOTS_SARLAVHA })
    }
    const userId = session.user.id
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, role: true, isBanned: true },
    })
    if (!user || user.isBanned) {
      return NextResponse.json({ error: 'Kirish cheklangan' }, { status: 403, headers: ILOVA_ROBOTS_SARLAVHA })
    }

    const [holat, profilRow, reyting] = await Promise.all([
      oyin.adapter === 'legacy-iframe'
        ? null
        : prisma.ilovaArenaOyinHolat.findUnique({
            where: { userId_oyinSlug: { userId, oyinSlug: oyin.slug } },
          }),
      prisma.ilovaArenaProfil.findUnique({ where: { userId } }),
      oyinBoyichaReytingOl({ oyinSlug: oyin.slug, userId, adminmi: isAdminRole(user.role), tur: 'jami', limit: 20 }),
    ])

    return NextResponse.json(
      {
        ok: true,
        oyin,
        holat,
        arenaProfil: arenaProfilFormatla(profilRow),
        reyting,
      },
      { headers: ILOVA_ROBOTS_SARLAVHA },
    )
  } catch (err) {
    console.error('[TG oyin GET]', err?.message)
    return NextResponse.json({ error: 'O‘yin holati yuklanmadi' }, { status: 500, headers: ILOVA_ROBOTS_SARLAVHA })
  }
}

export async function POST(request, context) {
  try {
    const { slug } = await context.params
    const oyin = oyinTop(slug)
    if (!oyin || oyin.slug !== slug || oyin.adapter === 'legacy-iframe' || MAXSUS_STATIK_OYINLAR.has(oyin.slug)) {
      return NextResponse.json({ error: 'Bu o‘yin uchun universal API mavjud emas' }, { status: 404, headers: ILOVA_ROBOTS_SARLAVHA })
    }

    const session = await ilovaSessiyaOl(request)
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Avval tizimga kiring' }, { status: 401, headers: ILOVA_ROBOTS_SARLAVHA })
    }
    const userId = session.user.id
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, role: true, isBanned: true },
    })
    if (!user || user.isBanned) {
      return NextResponse.json({ error: 'Kirish cheklangan' }, { status: 403, headers: ILOVA_ROBOTS_SARLAVHA })
    }

    const tez = await tezlikOshdimiDb(
      `tg-oyin:${oyin.slug}:${userId}`,
      [{ soni: 30, oynaMs: 60_000, xabar: 'Juda ko‘p so‘rov. Biroz kuting.' }],
      prisma,
    )
    if (tez) {
      return NextResponse.json({ error: tez }, { status: 429, headers: ILOVA_ROBOTS_SARLAVHA })
    }

    const body = await request.json().catch(() => ({}))
    const action = String(body?.action || '').trim().toLowerCase()
    const hozir = new Date()
    const mavsumKod = mavsumKodOl(hozir)

    if (action === 'boshlash') {
      const sessiyaId = randomUUID()
      const seed = randomInt(1, 2_000_000_000)
      const boshlandiAt = Date.now()
      const oyinToken = oyinSessiyaTokenYarat({
        userId,
        oyinSlug: oyin.slug,
        sessiyaId,
        seed,
        boshlandiAt,
      })
      const mavjud = await prisma.ilovaArenaOyinHolat.findUnique({
        where: { userId_oyinSlug: { userId, oyinSlug: oyin.slug } },
        select: { statistika: true },
      })
      const eskiStat = mavjud?.statistika && typeof mavjud.statistika === 'object' ? mavjud.statistika : {}
      await prisma.ilovaArenaOyinHolat.upsert({
        where: { userId_oyinSlug: { userId, oyinSlug: oyin.slug } },
        create: {
          userId,
          oyinSlug: oyin.slug,
          mavsumKod,
          statistika: { ...eskiStat, _faolSessiyaId: sessiyaId },
          oxirgiOyinAt: hozir,
        },
        update: {
          statistika: { ...eskiStat, _faolSessiyaId: sessiyaId },
          oxirgiOyinAt: hozir,
        },
      })
      return NextResponse.json(
        { ok: true, sessiyaId, seed, boshlandiAt, oyinToken },
        { headers: ILOVA_ROBOTS_SARLAVHA },
      )
    }

    if (action === 'saqla') {
      const jsonStr = JSON.stringify(body?.joriyHolat ?? null)
      if (jsonStr.length > MAX_HOLAT_BAYT) {
        return NextResponse.json({ error: 'Saqlash ma’lumoti juda katta' }, { status: 413, headers: ILOVA_ROBOTS_SARLAVHA })
      }
      const holat = await prisma.ilovaArenaOyinHolat.upsert({
        where: { userId_oyinSlug: { userId, oyinSlug: oyin.slug } },
        create: {
          userId,
          oyinSlug: oyin.slug,
          mavsumKod,
          joriyHolat: body?.joriyHolat ?? null,
          oxirgiOyinAt: hozir,
        },
        update: {
          joriyHolat: body?.joriyHolat ?? null,
          oxirgiOyinAt: hozir,
        },
      })
      return NextResponse.json({ ok: true, holat }, { headers: ILOVA_ROBOTS_SARLAVHA })
    }

    if (action === 'yakunla') {
      const qoida = oyinQoidasiniOl(oyin.slug)
      const sessiya = oyinSessiyaTokenTekshir(body?.oyinToken, {
        userId,
        oyinSlug: oyin.slug,
        minVaqtMs: qoida.minVaqtMs,
        maxVaqtMs: qoida.maxVaqtMs,
      })
      if (!sessiya.ok) {
        return NextResponse.json({ error: sessiya.error || 'O‘yin sessiyasi yaroqsiz' }, { status: 400, headers: ILOVA_ROBOTS_SARLAVHA })
      }
      const tek = qoida.tekshir(body)
      if (!tek.ok) {
        return NextResponse.json({ error: tek.error || 'Natija yaroqsiz' }, { status: 400, headers: ILOVA_ROBOTS_SARLAVHA })
      }
      const ball = Math.max(0, Math.min(qoida.maxBall, Math.floor(Number(tek.ball ?? body?.ball) || 0)))
      const daraja = Math.max(1, Math.min(999, Math.floor(Number(body?.daraja) || 1)))
      const galaba = Boolean(body?.galaba)
      const lpMiqdor = Math.max(0, Math.floor(Number(qoida.lpHisobla({ ball, daraja, galaba, body, sessiya })) || 0))
      const noyobKalit = `${oyin.slug}:${userId}:sess:${sessiya.sessiyaId}`

      const tozaKelganStat = body?.statistika && typeof body.statistika === 'object' ? statTozala(body.statistika) : null
      if (tozaKelganStat && JSON.stringify(tozaKelganStat).length > MAX_STAT_BAYT) {
        return NextResponse.json({ error: 'Statistika ma’lumoti juda katta' }, { status: 413, headers: ILOVA_ROBOTS_SARLAVHA })
      }
      if (body?.yutuqlar !== undefined && JSON.stringify(body.yutuqlar ?? null).length > MAX_STAT_BAYT) {
        return NextResponse.json({ error: 'Yutuqlar ma’lumoti juda katta' }, { status: 413, headers: ILOVA_ROBOTS_SARLAVHA })
      }

      const natija = await prisma.$transaction(async (tx) => {
        const mavjud = await tx.ilovaArenaOyinHolat.findUnique({
          where: { userId_oyinSlug: { userId, oyinSlug: oyin.slug } },
        })
        const eskiStat = mavjud?.statistika && typeof mavjud.statistika === 'object' ? mavjud.statistika : {}
        const ishlatilgan = Array.isArray(eskiStat._ishlatilganSessiyalar) ? eskiStat._ishlatilganSessiyalar : []
        if (ishlatilgan.includes(sessiya.sessiyaId) || eskiStat._oxirgiSessiyaId === sessiya.sessiyaId) {
          return { dublikat: true }
        }
        const yangiIshlatilgan = [sessiya.sessiyaId, ...ishlatilgan].slice(0, 20)
        const yangiStat = {
          ...(tozaKelganStat ?? statTozala(eskiStat)),
          _oxirgiSessiyaId: sessiya.sessiyaId,
          _ishlatilganSessiyalar: yangiIshlatilgan,
          _faolSessiyaId: null,
        }
        const eskiMavsumBall = mavjud?.mavsumKod === mavsumKod ? mavjud.mavsumBall : 0
        const holat = await tx.ilovaArenaOyinHolat.upsert({
          where: { userId_oyinSlug: { userId, oyinSlug: oyin.slug } },
          create: {
            userId,
            oyinSlug: oyin.slug,
            engYuqoriBall: ball,
            mavsumBall: ball,
            mavsumKod,
            daraja,
            oynalganSoni: 1,
            galabaSoni: galaba ? 1 : 0,
            joriyHolat: null,
            yutuqlar: body?.yutuqlar ?? null,
            statistika: yangiStat,
            oxirgiOyinAt: hozir,
          },
          update: {
            engYuqoriBall: Math.max(mavjud?.engYuqoriBall || 0, ball),
            mavsumBall: Math.max(eskiMavsumBall, ball),
            mavsumKod,
            daraja: Math.max(mavjud?.daraja || 1, daraja),
            oynalganSoni: { increment: 1 },
            ...(galaba ? { galabaSoni: { increment: 1 } } : {}),
            joriyHolat: null,
            ...(body?.yutuqlar !== undefined ? { yutuqlar: body.yutuqlar } : {}),
            statistika: yangiStat,
            oxirgiOyinAt: hozir,
          },
        })

        let lpNatija = { qoshildi: 0, profil: null }
        if (lpMiqdor > 0) {
          lpNatija = await arenaLpQosh(tx, {
            userId,
            oyin: oyin.slug,
            sabab: galaba ? 'galaba' : 'natija',
            miqdor: lpMiqdor,
            takroriy: true,
            noyobKalit,
            meta: { ball, daraja, galaba, otganMs: sessiya.otganMs },
            hozir,
          })
        }
        return { dublikat: false, holat, lpNatija }
      }, { maxWait: 10_000, timeout: 25_000 })

      if (natija.dublikat) {
        return NextResponse.json(
          { error: 'Bu o‘yin sessiyasi allaqachon yuborilgan' },
          { status: 409, headers: ILOVA_ROBOTS_SARLAVHA },
        )
      }

      // arenaLpQosh().profil allaqachon arenaProfilFormatla() orqali formatlangan — 2 marta o‘tkazmaymiz!
      const arenaProfil = natija.lpNatija.profil
        ? natija.lpNatija.profil
        : arenaProfilFormatla(await prisma.ilovaArenaProfil.findUnique({ where: { userId } }), hozir)
      return NextResponse.json(
        {
          ok: true,
          holat: natija.holat,
          lpQoshildi: natija.lpNatija.qoshildi || 0,
          arenaProfil,
        },
        { headers: ILOVA_ROBOTS_SARLAVHA },
      )
    }

    return NextResponse.json({ error: 'Noma’lum amal' }, { status: 400, headers: ILOVA_ROBOTS_SARLAVHA })
  } catch (err) {
    console.error('[TG oyin POST]', err?.message)
    return NextResponse.json({ error: 'Natija saqlanmadi' }, { status: 500, headers: ILOVA_ROBOTS_SARLAVHA })
  }
}
