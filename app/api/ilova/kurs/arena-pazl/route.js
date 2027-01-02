// app/api/ilova/kurs/arena-pazl/route.js
// Kimyoviy pazl (50 ta rasm: 3x3, 5x5, 7x7):
// - GET: foydalanuvchining bulutda yig'ilgan rasmlari (yechilganlar: 0..49) va arenaProfil
// - POST action:'boshlash': HMAC imzoli sessiya tokeni va o'lcham bo'yicha Yordam limiti
// - POST action:'yakunla': token imzosi, yordam limiti, minimal real vaqt va 6/daqiqa DB rate-limit tekshiruvi -> +1 LP
import { NextResponse } from 'next/server'
import { ilovaSessiyaOl } from '@/lib/ilova-sessiya'
import { prisma } from '@/lib/prisma'
import { ILOVA_ROBOTS_SARLAVHA } from '@/lib/ilova-kurs'
import { arenaLpQosh, arenaProfilFormatla, toshkentSanaKaliti } from '@/lib/ilova-arena-lp'
import { tezlikOshdimiDb } from '@/lib/tezlik-cheklov'
import {
  PAZL_MAX_VAQT_MS,
  PAZL_NAMUNA_LIMIT,
  PAZL_OLCHAM_LP,
  PAZL_YORDAM_LIMIT,
  pazlOlchamLpOl,
  pazlParamTekshir,
  pazlRasmOlinganLp,
  pazlTokenYarat,
  pazlYakunTekshir,
  pazlYechilganlarAjrat,
} from '@/lib/ilova-pazl'

export const dynamic = 'force-dynamic'

function sorovLimitModelOl() {
  try {
    const m = prisma.sorovLimit
    if (m && typeof m.findUnique === 'function' && typeof m.upsert === 'function') return m
  } catch {}
  return null
}

const PAZL_DAQIQA_OYNA_MS = 60_000
const PAZL_DAQIQA_MAX = 6
const PAZL_KUNLIK_MAX = 8
const PAZL_BOSHLASH_TEZLIK = [{ soni: 20, oynaMs: 60_000, xabar: 'Juda tez pazl ochildi, biroz kuting' }]
const PAZL_LP_TEZLIK = [{ soni: PAZL_DAQIQA_MAX, oynaMs: PAZL_DAQIQA_OYNA_MS, xabar: 'Juda tez ketma-ket topshirildi, 1 daqiqa kuting' }]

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

    const [jurnallar, profilRow] = await Promise.all([
      prisma.ilovaArenaLpJurnal.findMany({
        where: { userId, oyin: 'pazl' },
        select: { noyobKalit: true, meta: true },
      }),
      prisma.ilovaArenaProfil.findUnique({ where: { userId } }),
    ])

    return NextResponse.json(
      {
        ok: true,
        yechilganlar: pazlYechilganlarAjrat(jurnallar),
        arenaProfil: arenaProfilFormatla(profilRow),
      },
      { headers: ILOVA_ROBOTS_SARLAVHA },
    )
  } catch (e) {
    console.error('[arena-pazl GET]', e)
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

    if (action === 'boshlash') {
      const cheklov = await tezlikOshdimiDb(`arena_pazl_start:${userId}`, PAZL_BOSHLASH_TEZLIK).catch(() => null)
      if (cheklov) {
        return NextResponse.json({ error: cheklov }, { status: 429, headers: ILOVA_ROBOTS_SARLAVHA })
      }
      const param = pazlParamTekshir(tana?.rasm, tana?.olcham)
      if (!param.ok) {
        return NextResponse.json(
          { error: param.xato },
          { status: 400, headers: ILOVA_ROBOTS_SARLAVHA },
        )
      }
      const token = pazlTokenYarat({
        userId,
        rasm: param.rasm,
        olcham: param.olcham,
      })
      return NextResponse.json(
        {
          ok: true,
          token,
          rasm: param.rasm,
          olcham: param.olcham,
          yordamLimit: PAZL_YORDAM_LIMIT[param.olcham],
          namunaLimit: PAZL_NAMUNA_LIMIT,
          lpMukofot: PAZL_OLCHAM_LP[param.olcham] || 1,
          vaqtLimitSoniya: Math.round((PAZL_MAX_VAQT_MS[param.olcham] || 300_000) / 1000),
        },
        { headers: ILOVA_ROBOTS_SARLAVHA },
      )
    }

    if (action === 'yakunla') {
      const yakun = pazlYakunTekshir({
        token: tana?.token,
        userId,
        yordamSoni: tana?.yordamSoni ?? 0,
        yurishlar: tana?.yurishlar ?? null,
        xatoSoni: tana?.xatoSoni ?? 0,
      })
      if (!yakun.ok) {
        return NextResponse.json(
          { error: yakun.xato, ...(yakun.yutqazdi ? { yutqazdi: true } : {}) },
          { status: 400, headers: ILOVA_ROBOTS_SARLAVHA },
        )
      }

      const barchaPazlJurnal = await prisma.ilovaArenaLpJurnal.findMany({
        where: { userId, oyin: 'pazl' },
        select: { noyobKalit: true, meta: true, miqdor: true },
      })
      const olinganLp = pazlRasmOlinganLp(barchaPazlJurnal, yakun.rasm)
      const maqsadLp = pazlOlchamLpOl(yakun.olcham)
      const farqLp = Math.max(0, maqsadLp - olinganLp)
      const noyobKalit =
        yakun.olcham === 3 ? `${userId}:pazl:${yakun.rasm}` : `${userId}:pazl:${yakun.rasm}:${yakun.olcham}`
      const kalitMavjud = barchaPazlJurnal.some((j) => j.noyobKalit === noyobKalit)

      if (farqLp === 0 || kalitMavjud) {
        const profilRow = await prisma.ilovaArenaProfil.findUnique({ where: { userId } })
        return NextResponse.json(
          {
            ok: true,
            rasm: yakun.rasm,
            olcham: yakun.olcham,
            qoshildi: 0,
            dublikat: true,
            yulduz: yakun.yulduz,
            arenaProfil: arenaProfilFormatla(profilRow),
          },
          { headers: ILOVA_ROBOTS_SARLAVHA },
        )
      }

      // Bir martalik token iste'moli (rid): bitta tokenni qayta ishlatishni yopamiz
      const sorovLimit = sorovLimitModelOl()
      if (yakun.rid && sorovLimit) {
        try {
          const ridIshlatildi = await tezlikOshdimiDb(`arena_pazl_rid:${userId}:${yakun.rid}`, [
            { soni: 1, oynaMs: 7 * 24 * 60 * 60 * 1000, xabar: 'Bu pazl sessiyasi allaqachon ishlatilgan' },
          ])
          if (ridIshlatildi) {
            return NextResponse.json({ error: ridIshlatildi }, { status: 400, headers: ILOVA_ROBOTS_SARLAVHA })
          }
        } catch (err) {
          console.error('[arena-pazl rid]', err?.code || err?.message)
          return NextResponse.json(
            { error: 'Sessiya tekshiruvida vaqtinchalik xatolik' },
            { status: 503, headers: ILOVA_ROBOTS_SARLAVHA },
          )
        }
      }

      const lpCheklov = await tezlikOshdimiDb(`arena_pazl_lp:${userId}`, PAZL_LP_TEZLIK).catch(() => null)
      if (lpCheklov) {
        return NextResponse.json(
          { error: lpCheklov },
          { status: 429, headers: ILOVA_ROBOTS_SARLAVHA },
        )
      }
      const birDaqiqaOldin = new Date(Date.now() - PAZL_DAQIQA_OYNA_MS)
      const oxirgiSoni = await prisma.ilovaArenaLpJurnal.count({
        where: { userId, oyin: 'pazl', yaratilganAt: { gte: birDaqiqaOldin } },
      })
      if (oxirgiSoni >= PAZL_DAQIQA_MAX) {
        return NextResponse.json(
          { error: 'Juda tez ketma-ket topshirildi, 1 daqiqa kuting' },
          { status: 429, headers: ILOVA_ROBOTS_SARLAVHA },
        )
      }

      const kunBoshi = new Date(`${toshkentSanaKaliti()}T00:00:00+05:00`)
      const bugungiSoni = await prisma.ilovaArenaLpJurnal.count({
        where: { userId, oyin: 'pazl', yaratilganAt: { gte: kunBoshi } },
      })
      if (bugungiSoni >= PAZL_KUNLIK_MAX) {
        return NextResponse.json(
          { error: `Kunlik yangi pazl LP limiti (${PAZL_KUNLIK_MAX} ta) tugadi, ertaga davom eting` },
          { status: 429, headers: ILOVA_ROBOTS_SARLAVHA },
        )
      }

      const lpRes = await prisma.$transaction(
        (tx) =>
          arenaLpQosh(tx, {
            userId,
            oyin: 'pazl',
            sabab: 'oyin_yakun',
            miqdor: farqLp,
            takroriy: false,
            noyobKalit,
            meta: {
              kalit: yakun.rasm,
              olcham: yakun.olcham,
              yordamSoni: yakun.yordamSoni,
              xatoSoni: yakun.xatoSoni,
              yulduz: yakun.yulduz,
              otganMs: yakun.otganMs,
            },
          }),
        { maxWait: 10_000, timeout: 25_000 },
      )

      return NextResponse.json(
        {
          ok: true,
          rasm: yakun.rasm,
          olcham: yakun.olcham,
          qoshildi: lpRes.qoshildi,
          dublikat: lpRes.dublikat,
          yulduz: yakun.yulduz,
          arenaProfil: lpRes.profil,
        },
        { headers: ILOVA_ROBOTS_SARLAVHA },
      )
    }

    return NextResponse.json(
      { error: 'Amal turi noto‘g‘ri (boshlash yoki yakunla)' },
      { status: 400, headers: ILOVA_ROBOTS_SARLAVHA },
    )
  } catch (e) {
    console.error('[arena-pazl POST]', e)
    return NextResponse.json(
      { error: 'Server xatosi' },
      { status: 500, headers: ILOVA_ROBOTS_SARLAVHA },
    )
  }
}
