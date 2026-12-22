// app/api/ilova/kurs/arena-lp/route.js
// Butun Kimyo Arena uchun yagona LP (Liga Points) balansi, Top-20 LP reytingi va
// barcha o'yinlar (pazl, redox, krossvord, sirli-element) uchun 1 LP idempotent qayd API.
import { NextResponse } from 'next/server'
import { ilovaSessiyaOl } from '@/lib/ilova-sessiya'
import { prisma } from '@/lib/prisma'
import { isAdminRole } from '@/lib/roles'
import { ILOVA_ROBOTS_SARLAVHA } from '@/lib/ilova-kurs'
import { reytingQatoriniTozala } from '@/lib/maxfiylik'
import {
  ARENA_ADMIN_ROLLAR,
  ARENA_LIGALAR,
  arenaLpQosh,
  arenaOyinKalitiniTekshir,
  arenaProfilFormatla,
} from '@/lib/ilova-arena-lp'

export const dynamic = 'force-dynamic'

// P2-2: Serverless muhitda barcha instansiyalarda yagona ishlaydigan DB-asosli daqiqalik cheklov
const LP_DAQIQA_OYNA_MS = 60_000
const LP_DAQIQA_MAX = 10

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
    const adminmi = isAdminRole(tek.user.role)

    const [profilRow, oxirgiTarix, guruhlar, topQatorlar] = await Promise.all([
      prisma.ilovaArenaProfil.findUnique({ where: { userId } }),
      prisma.ilovaArenaLpJurnal.findMany({
        where: { userId },
        orderBy: { yaratilganAt: 'desc' },
        take: 15,
        select: {
          id: true,
          oyin: true,
          sabab: true,
          miqdor: true,
          mavsumKod: true,
          meta: true,
          yaratilganAt: true,
        },
      }),
      prisma.ilovaArenaLpJurnal.groupBy({
        by: ['oyin'],
        where: { userId },
        _sum: { miqdor: true },
        _count: { _all: true },
      }),
      prisma.ilovaArenaProfil.findMany({
        where: {
          jamiLp: { gt: 0 },
          user: { isBanned: false, role: { notIn: ARENA_ADMIN_ROLLAR } },
        },
        orderBy: [{ jamiLp: 'desc' }, { updatedAt: 'asc' }, { userId: 'asc' }],
        take: 20,
        select: {
          userId: true,
          jamiLp: true,
          mavsumLp: true,
          mavsumKod: true,
          ligaKod: true,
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

    const arenaProfil = arenaProfilFormatla(profilRow)
    const oyinlarBoyicha = {
      '2048': { lp: 0, soni: 0 },
      pazl: { lp: 0, soni: 0 },
      redox: { lp: 0, soni: 0 },
      krossvord: { lp: 0, soni: 0 },
      'sirli-element': { lp: 0, soni: 0 },
    }
    for (const g of guruhlar) {
      if (oyinlarBoyicha[g.oyin]) {
        oyinlarBoyicha[g.oyin] = {
          lp: g._sum?.miqdor || 0,
          soni: g._count?._all || 0,
        }
      }
    }

    const tozaTop = topQatorlar
      .filter((r) => r.user && !isAdminRole(r.user.role))
      .slice(0, 20)
      .map((r, idx) => {
        const f = arenaProfilFormatla(r)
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
          jamiLp: f.jamiLp,
          mavsumLp: f.mavsumLp,
          ligaKod: f.ligaKod,
          ligaNomi: f.ligaNomi,
          menmi,
        }
      })

    let meningOrnim = null
    if (!adminmi && arenaProfil.jamiLp > 0) {
      const topda = tozaTop.find((x) => x.menmi)
      if (topda) {
        meningOrnim = topda.orin
      } else {
        const myUpdatedAt = profilRow?.updatedAt ? new Date(profilRow.updatedAt) : null
        const yuqorilar = await prisma.ilovaArenaProfil.count({
          where: {
            user: { isBanned: false, role: { notIn: ARENA_ADMIN_ROLLAR } },
            OR: [
              { jamiLp: { gt: arenaProfil.jamiLp } },
              ...(myUpdatedAt
                ? [
                    { jamiLp: arenaProfil.jamiLp, updatedAt: { lt: myUpdatedAt } },
                    { jamiLp: arenaProfil.jamiLp, updatedAt: myUpdatedAt, userId: { lt: userId } },
                  ]
                : [{ jamiLp: arenaProfil.jamiLp, userId: { lt: userId } }]),
            ],
          },
        })
        meningOrnim = yuqorilar + 1
      }
    }

    return NextResponse.json(
      {
        ok: true,
        arenaProfil,
        ligalar: ARENA_LIGALAR,
        oyinlarBoyicha,
        oxirgiTarix,
        topLp: tozaTop,
        meningOrnim,
      },
      { headers: ILOVA_ROBOTS_SARLAVHA },
    )
  } catch (e) {
    console.error('[arena-lp GET]', e)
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
    const oyin = typeof tana?.oyin === 'string' ? tana.oyin : ''
    if (oyin === '2048') {
      return NextResponse.json(
        { error: 'Elementlar 2048 LP faqat /api/ilova/kurs/arena-2048 replay orqali beriladi' },
        { status: 400, headers: ILOVA_ROBOTS_SARLAVHA },
      )
    }
    if (oyin === 'krossvord') {
      return NextResponse.json(
        { error: 'Krossvord LP faqat /api/ilova/kurs/arena-krossvord javob tekshiruvi orqali beriladi' },
        { status: 400, headers: ILOVA_ROBOTS_SARLAVHA },
      )
    }
    if (oyin === 'redox') {
      return NextResponse.json(
        { error: 'RedOX Arena LP faqat /api/ilova/kurs/arena-redox tekshiruvi orqali beriladi' },
        { status: 400, headers: ILOVA_ROBOTS_SARLAVHA },
      )
    }
    if (oyin === 'pazl') {
      return NextResponse.json(
        { error: 'Kimyoviy pazl LP faqat /api/ilova/kurs/arena-pazl tekshiruvi orqali beriladi' },
        { status: 400, headers: ILOVA_ROBOTS_SARLAVHA },
      )
    }
    if (oyin === 'sirli-element') {
      return NextResponse.json(
        { error: 'Sirli element LP faqat /api/ilova/kurs/arena-sirli tekshiruvi orqali beriladi' },
        { status: 400, headers: ILOVA_ROBOTS_SARLAVHA },
      )
    }

    const kalitTek = arenaOyinKalitiniTekshir(oyin, tana?.kalit)
    if (!kalitTek.ok) {
      return NextResponse.json(
        { error: kalitTek.xato },
        { status: 400, headers: ILOVA_ROBOTS_SARLAVHA },
      )
    }

    const birDaqiqaOldin = new Date(Date.now() - LP_DAQIQA_OYNA_MS)
    const oxirgiSoni = await prisma.ilovaArenaLpJurnal.count({
      where: {
        userId,
        oyin: { not: '2048' },
        yaratilganAt: { gte: birDaqiqaOldin },
      },
    })
    if (oxirgiSoni >= LP_DAQIQA_MAX) {
      return NextResponse.json(
        { error: 'Juda ko‘p so‘rov yuborildi, 1 daqiqa kuting' },
        { status: 429, headers: ILOVA_ROBOTS_SARLAVHA },
      )
    }

    const noyobKalit = `${userId}:${oyin}:${kalitTek.id}`
    const natija = await prisma.$transaction((tx) =>
      arenaLpQosh(tx, {
        userId,
        oyin,
        sabab: 'oyin_yakun',
        miqdor: 1,
        takroriy: false,
        noyobKalit,
        meta: {
          kalit: kalitTek.id,
          qoshimcha: typeof tana?.izoh === 'string' ? tana.izoh.slice(0, 80) : undefined,
        },
      }),
    )

    return NextResponse.json(
      {
        ok: true,
        qoshildi: natija.qoshildi,
        dublikat: natija.dublikat,
        arenaProfil: natija.profil,
      },
      { headers: ILOVA_ROBOTS_SARLAVHA },
    )
  } catch (e) {
    console.error('[arena-lp POST]', e)
    return NextResponse.json(
      { error: 'Server xatosi' },
      { status: 500, headers: ILOVA_ROBOTS_SARLAVHA },
    )
  }
}
