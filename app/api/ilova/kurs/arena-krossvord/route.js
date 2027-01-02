// app/api/ilova/kurs/arena-krossvord/route.js
// Kimyoviy krossvord (34 ta): server-tomonlama javob verifikatsiyasi,
// qurilmalararo yechilganlik sinxronizatsiyasi (cloud sync) va qadrli +1 LP berish.
import { NextResponse } from 'next/server'
import { ilovaSessiyaOl } from '@/lib/ilova-sessiya'
import { prisma } from '@/lib/prisma'
import { ILOVA_ROBOTS_SARLAVHA } from '@/lib/ilova-kurs'
import { arenaLpQosh, arenaProfilFormatla, toshkentSanaKaliti } from '@/lib/ilova-arena-lp'
import { tezlikOshdimiDb } from '@/lib/tezlik-cheklov'
import {
  KROSSVORD_MIN_VAQT_MS,
  KROSSVORD_SONI,
  krossvordEtalonOl,
  krossvordIdAjrat,
  krossvordJavobTekshir,
  krossvordTokenTekshir,
  krossvordTokenYarat,
} from '@/lib/ilova-krossvord'

export const dynamic = 'force-dynamic'

function sorovLimitModelOl() {
  try {
    const m = prisma.sorovLimit
    if (m && typeof m.findUnique === 'function' && typeof m.upsert === 'function') return m
  } catch {}
  return null
}

const CW_DAQIQA_OYNA_MS = 60_000
const CW_DAQIQA_MAX = 6
const CW_KUNLIK_MAX = 8
const CW_POST_TEZLIK = [{ soni: 20, oynaMs: 60_000, xabar: 'Juda tez tekshirilmoqda, biroz kuting' }]
const CW_LP_TEZLIK = [{ soni: CW_DAQIQA_MAX, oynaMs: CW_DAQIQA_OYNA_MS, xabar: 'Juda tez ketma-ket topshirildi, 1 daqiqa kuting' }]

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
        where: { userId, oyin: 'krossvord' },
        select: { noyobKalit: true, meta: true },
      }),
      prisma.ilovaArenaProfil.findUnique({ where: { userId } }),
    ])

    const yechilganlar = krossvordIdAjrat(jurnallar)
    return NextResponse.json(
      {
        ok: true,
        jami: KROSSVORD_SONI,
        yechilganlar,
        arenaProfil: arenaProfilFormatla(profilRow),
      },
      { headers: ILOVA_ROBOTS_SARLAVHA },
    )
  } catch (e) {
    console.error('[arena-krossvord GET]', e)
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

    const postCheklov = await tezlikOshdimiDb(`arena_cw_post:${userId}`, CW_POST_TEZLIK).catch(() => null)
    if (postCheklov) {
      return NextResponse.json({ error: postCheklov }, { status: 429, headers: ILOVA_ROBOTS_SARLAVHA })
    }

    const tana = await request.json().catch(() => null)
    if (tana?.action === 'boshlash') {
      const etalon = krossvordEtalonOl(tana?.k)
      if (!etalon) {
        return NextResponse.json({ error: 'Krossvord raqami noto‘g‘ri' }, { status: 400, headers: ILOVA_ROBOTS_SARLAVHA })
      }
      const cwToken = krossvordTokenYarat({ userId, k: etalon.k })
      return NextResponse.json({ ok: true, k: etalon.k, cwToken }, { headers: ILOVA_ROBOTS_SARLAVHA })
    }

    const tekshir = krossvordJavobTekshir(tana?.k, tana?.javoblar, tana?.hints ?? 0)
    if (!tekshir.ok) {
      return NextResponse.json(
        { error: tekshir.xato },
        { status: 400, headers: ILOVA_ROBOTS_SARLAVHA },
      )
    }

    const { etalon, hints } = tekshir
    if (!tana?.cwToken) {
      return NextResponse.json(
        { error: 'Krossvord sessiya tokeni kerak, krossvordni qayta oching' },
        { status: 400, headers: ILOVA_ROBOTS_SARLAVHA },
      )
    }
    const cwInfo = krossvordTokenTekshir(tana.cwToken, userId, etalon.k)
    if (!cwInfo) {
      return NextResponse.json(
        { error: 'Krossvord sessiyasi yaroqsiz, qayta oching' },
        { status: 400, headers: ILOVA_ROBOTS_SARLAVHA },
      )
    }
    if (cwInfo.otganMs < KROSSVORD_MIN_VAQT_MS) {
      return NextResponse.json(
        { error: 'Krossvord juda tez topshirildi' },
        { status: 400, headers: ILOVA_ROBOTS_SARLAVHA },
      )
    }

    const noyobKalit = `${userId}:krossvord:${etalon.k}`

    // Allaqachon yechilgan bo'lsa rate-limit sarflamasdan darhol dublikat qaytaramiz
    const oldingi = await prisma.ilovaArenaLpJurnal.findUnique({ where: { noyobKalit } })
    if (oldingi) {
      const profilRow = await prisma.ilovaArenaProfil.findUnique({ where: { userId } })
      return NextResponse.json(
        {
          ok: true,
          k: etalon.k,
          qoshildi: 0,
          dublikat: true,
          arenaProfil: arenaProfilFormatla(profilRow),
        },
        { headers: ILOVA_ROBOTS_SARLAVHA },
      )
    }

    const sorovLimit = sorovLimitModelOl()
    if (cwInfo?.rid && sorovLimit) {
      try {
        const ridIshlatildi = await tezlikOshdimiDb(`arena_cw_rid:${userId}:${cwInfo.rid}`, [
          { soni: 1, oynaMs: 24 * 60 * 60 * 1000, xabar: 'Bu krossvord sessiyasi allaqachon ishlatilgan' },
        ])
        if (ridIshlatildi) {
          return NextResponse.json({ error: ridIshlatildi }, { status: 400, headers: ILOVA_ROBOTS_SARLAVHA })
        }
      } catch (err) {
        console.error('[arena-krossvord rid]', err?.code || err?.message)
        return NextResponse.json(
          { error: 'Sessiya tekshiruvida vaqtinchalik xatolik' },
          { status: 503, headers: ILOVA_ROBOTS_SARLAVHA },
        )
      }
    }

    const lpCheklov = await tezlikOshdimiDb(`arena_cw_lp:${userId}`, CW_LP_TEZLIK).catch(() => null)
    if (lpCheklov) {
      return NextResponse.json(
        { error: lpCheklov },
        { status: 429, headers: ILOVA_ROBOTS_SARLAVHA },
      )
    }
    const birDaqiqaOldin = new Date(Date.now() - CW_DAQIQA_OYNA_MS)
    const oxirgiSoni = await prisma.ilovaArenaLpJurnal.count({
      where: { userId, oyin: 'krossvord', yaratilganAt: { gte: birDaqiqaOldin } },
    })
    if (oxirgiSoni >= CW_DAQIQA_MAX) {
      return NextResponse.json(
        { error: 'Juda tez ketma-ket topshirildi, 1 daqiqa kuting' },
        { status: 429, headers: ILOVA_ROBOTS_SARLAVHA },
      )
    }

    const kunBoshi = new Date(`${toshkentSanaKaliti()}T00:00:00+05:00`)
    const bugungiSoni = await prisma.ilovaArenaLpJurnal.count({
      where: { userId, oyin: 'krossvord', yaratilganAt: { gte: kunBoshi } },
    })
    if (bugungiSoni >= CW_KUNLIK_MAX) {
      return NextResponse.json(
        { error: `Kunlik yangi krossvord LP limiti (${CW_KUNLIK_MAX} ta) tugadi, ertaga davom eting` },
        { status: 429, headers: ILOVA_ROBOTS_SARLAVHA },
      )
    }

    const natija = await prisma.$transaction(
      (tx) =>
        arenaLpQosh(tx, {
          userId,
          oyin: 'krossvord',
          sabab: 'oyin_yakun',
          miqdor: 1,
          takroriy: false,
          noyobKalit,
          meta: {
            k: etalon.k,
            nomi: etalon.nomi,
            sinf: etalon.sinf,
            num: etalon.num,
            sozSoni: etalon.sozlar.length,
            hints,
          },
        }),
      { maxWait: 10_000, timeout: 25_000 },
    )

    return NextResponse.json(
      {
        ok: true,
        k: etalon.k,
        qoshildi: natija.qoshildi,
        dublikat: natija.dublikat,
        arenaProfil: natija.profil,
      },
      { headers: ILOVA_ROBOTS_SARLAVHA },
    )
  } catch (e) {
    console.error('[arena-krossvord POST]', e)
    return NextResponse.json(
      { error: 'Server xatosi' },
      { status: 500, headers: ILOVA_ROBOTS_SARLAVHA },
    )
  }
}
