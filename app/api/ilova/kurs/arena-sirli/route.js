// app/api/ilova/kurs/arena-sirli/route.js
// Sirli element (60 ta element, 3 pog'onali server ishoralari):
// - GET: 60 ta elementning ochiq katalogi, foydalanuvchining bulutda ochilgan elementlari (To'plamim) + pasportlari va arenaProfil
// - POST action:'savol': serverdan 1-ishora + 4 variant + HMAC token (to'g'ri javob klientga chiqmaydi!)
// - POST action:'ishora': token orqali 2- va 3-ishorani bosqichma-bosqich ochadi
// - POST action:'tekshir': javobni serverda tekshiradi, yangi ochilgan element uchun +1 LP (12/daqiqa DB rate-limit)
import { NextResponse } from 'next/server'
import { ilovaSessiyaOl } from '@/lib/ilova-sessiya'
import { prisma } from '@/lib/prisma'
import { ILOVA_ROBOTS_SARLAVHA } from '@/lib/ilova-kurs'
import { arenaLpQosh, arenaProfilFormatla } from '@/lib/ilova-arena-lp'
import { tezlikOshdimiDb } from '@/lib/tezlik-cheklov'
import {
  SIRLI_ELEMENT_MAP,
  SIRLI_ELEMENT_SONI,
  SIRLI_KLIENT_KATALOG,
  SIRLI_MAX_TOKEN_YOSH_MS,
  sirliIshoralarOl,
  sirliOchilganlarAjrat,
  sirliPasportFormatla,
  sirliSavolTanla,
  sirliTokenTekshir,
  sirliTokenYarat,
} from '@/lib/ilova-sirli-element'

export const dynamic = 'force-dynamic'

function sorovLimitModelOl() {
  try {
    const m = prisma.sorovLimit
    if (m && typeof m.findUnique === 'function' && typeof m.upsert === 'function') return m
  } catch {}
  return null
}

const SIRLI_DAQIQA_OYNA_MS = 60_000
const SIRLI_DAQIQA_MAX = 12
const SIRLI_POST_TEZLIK = [{ soni: 45, oynaMs: 60_000, xabar: 'Juda tez so‘rov yuborildi, biroz kuting' }]
const SIRLI_LP_TEZLIK = [{ soni: SIRLI_DAQIQA_MAX, oynaMs: SIRLI_DAQIQA_OYNA_MS, xabar: 'Juda tez ketma-ket topshirildi, 1 daqiqa kuting' }]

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

async function foydalanuvchiHolatiOl(userId) {
  const [jurnallar, profilRow] = await Promise.all([
    prisma.ilovaArenaLpJurnal.findMany({
      where: { userId, oyin: 'sirli-element' },
      select: { noyobKalit: true, meta: true },
    }),
    prisma.ilovaArenaProfil.findUnique({ where: { userId } }),
  ])
  const ochilganlar = sirliOchilganlarAjrat(jurnallar)
  return {
    ochilganlar,
    ochilganSet: new Set(ochilganlar),
    arenaProfil: arenaProfilFormatla(profilRow),
  }
}

export async function GET(request) {
  try {
    const tek = await foydalanuvchiniTekshir(request)
    if (!tek.ok) return tek.javob

    const { ochilganlar, arenaProfil } = await foydalanuvchiHolatiOl(tek.user.id)
    const pasportlar = {}
    for (const z of ochilganlar) {
      const el = SIRLI_ELEMENT_MAP.get(z)
      if (el) pasportlar[z] = sirliPasportFormatla(el)
    }

    return NextResponse.json(
      {
        ok: true,
        jamiElement: SIRLI_ELEMENT_SONI,
        katalog: SIRLI_KLIENT_KATALOG,
        ochilganlar,
        pasportlar,
        arenaProfil,
      },
      { headers: ILOVA_ROBOTS_SARLAVHA },
    )
  } catch (e) {
    console.error('[arena-sirli GET]', e)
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

    const umumiyCheklov = await tezlikOshdimiDb(`arena_sirli_post:${userId}`, SIRLI_POST_TEZLIK).catch(() => null)
    if (umumiyCheklov) {
      return NextResponse.json({ error: umumiyCheklov }, { status: 429, headers: ILOVA_ROBOTS_SARLAVHA })
    }

    if (action === 'savol') {
      const oldingiZlar = Array.isArray(tana?.oldingiZlar) ? tana.oldingiZlar.slice(0, 60) : []
      const faqatZlar = Array.isArray(tana?.faqatZlar) ? tana.faqatZlar.slice(0, 60) : []
      const { ochilganSet, ochilganlar, arenaProfil } = await foydalanuvchiHolatiOl(userId)

      const { target, opts } = sirliSavolTanla({ ochilganSet, oldingiZlar, faqatZlar })
      const token = sirliTokenYarat({ userId, z: target.z, opts, ishoraSoni: 1 })
      const variantlar = opts.map((oz) => {
        const o = SIRLI_ELEMENT_MAP.get(oz)
        return { z: o.z, belgi: o.belgi, nom: o.nom }
      })

      return NextResponse.json(
        {
          ok: true,
          token,
          ishoraSoni: 1,
          ball: 30,
          ishoralar: sirliIshoralarOl(target, 1),
          variantlar,
          ochilganlar,
          arenaProfil,
        },
        { headers: ILOVA_ROBOTS_SARLAVHA },
      )
    }

    if (action === 'ishora') {
      const tok = sirliTokenTekshir(tana?.token, userId)
      if (!tok.ok) {
        return NextResponse.json(
          { error: tok.xato },
          { status: 400, headers: ILOVA_ROBOTS_SARLAVHA },
        )
      }
      // Serverda shu raund (rid) uchun ochilgan ishoralar sonini qayd etamiz —
      // eski token1 bilan 30 ball olish eksploytini yopadi.
      const sorovLimitTayyor = Boolean(sorovLimitModelOl())
      let serverHintSoni = 0
      if (tok.rid && sorovLimitTayyor) {
        let ishlatilgan = null
        try {
          ishlatilgan = await prisma.sorovLimit.findUnique({
            where: { kalit: `arena_sirli_rid:${userId}:${tok.rid}:w0` },
          })
        } catch (err) {
          console.error('[arena-sirli hint read]', err?.code || err?.message)
          return NextResponse.json(
            { error: 'Sessiya tekshiruvida vaqtinchalik xatolik' },
            { status: 503, headers: ILOVA_ROBOTS_SARLAVHA },
          )
        }
        if (ishlatilgan && ishlatilgan.soni >= 1) {
          return NextResponse.json(
            { error: 'Bu savol allaqachon tekshirilgan, yangisini oching' },
            { status: 400, headers: ILOVA_ROBOTS_SARLAVHA },
          )
        }
        try {
          await tezlikOshdimiDb(`arena_sirli_hint:${userId}:${tok.rid}`, [
            { soni: 10, oynaMs: SIRLI_MAX_TOKEN_YOSH_MS, xabar: 'Ishora limiti' },
          ])
          const hintYozuv = await prisma.sorovLimit.findUnique({
            where: { kalit: `arena_sirli_hint:${userId}:${tok.rid}:w0` },
          })
          serverHintSoni = Number(hintYozuv?.soni) || 0
        } catch (err) {
          console.error('[arena-sirli hint write]', err?.code || err?.message)
          return NextResponse.json(
            { error: 'Sessiya tekshiruvida vaqtinchalik xatolik' },
            { status: 503, headers: ILOVA_ROBOTS_SARLAVHA },
          )
        }
      }
      const nextS = Math.min(3, Math.max(tok.ishoraSoni + 1, serverHintSoni + 1))
      const el = SIRLI_ELEMENT_MAP.get(tok.z)
      const yangiToken = sirliTokenYarat({
        userId,
        z: tok.z,
        opts: tok.opts,
        ishoraSoni: nextS,
        boshlanganAt: tok.boshlanganAt,
        rid: tok.rid,
      })

      return NextResponse.json(
        {
          ok: true,
          token: yangiToken,
          ishoraSoni: nextS,
          ball: 40 - 10 * nextS,
          ishoralar: sirliIshoralarOl(el, nextS),
        },
        { headers: ILOVA_ROBOTS_SARLAVHA },
      )
    }

    if (action === 'tekshir') {
      const tok = sirliTokenTekshir(tana?.token, userId)
      if (!tok.ok) {
        return NextResponse.json(
          { error: tok.xato },
          { status: 400, headers: ILOVA_ROBOTS_SARLAVHA },
        )
      }
      const tanlovZ = Number(tana?.tanlovZ)
      if (!tok.opts.includes(tanlovZ)) {
        return NextResponse.json(
          { error: 'Tanlangan javob variantlarda yo‘q' },
          { status: 400, headers: ILOVA_ROBOTS_SARLAVHA },
        )
      }

      const el = SIRLI_ELEMENT_MAP.get(tok.z)
      const togri = tanlovZ === tok.z

      // Serverda ochilgan haqiqiy ishoralar sonini hisobga olamiz
      const sorovLimitTayyor = Boolean(sorovLimitModelOl())
      let haqiqiyIshoraSoni = tok.ishoraSoni
      if (tok.rid && sorovLimitTayyor) {
        try {
          const hintYozuv = await prisma.sorovLimit.findUnique({
            where: { kalit: `arena_sirli_hint:${userId}:${tok.rid}:w0` },
          })
          if (hintYozuv?.soni > 0) {
            haqiqiyIshoraSoni = Math.min(3, Math.max(haqiqiyIshoraSoni, Number(hintYozuv.soni) + 1))
          }
        } catch (err) {
          console.error('[arena-sirli hint check]', err?.code || err?.message)
          return NextResponse.json(
            { error: 'Sessiya tekshiruvida vaqtinchalik xatolik' },
            { status: 503, headers: ILOVA_ROBOTS_SARLAVHA },
          )
        }
      }
      const ball = togri ? 40 - 10 * haqiqiyIshoraSoni : 0

      // Agar to'g'ri va yangi LP beriladigan bo'lsa, 429 cheklovini rid iste'molidan OLDIN tekshiramiz
      // (halol o'quvchi 429 olganda tokeni kuyib ketmasin).
      const noyobKalit = `${userId}:sirli-element:${tok.z}`
      const oldingi = togri
        ? await prisma.ilovaArenaLpJurnal.findUnique({ where: { noyobKalit } })
        : null

      if (togri && !oldingi) {
        const birDaqiqaOldin = new Date(Date.now() - SIRLI_DAQIQA_OYNA_MS)
        const oxirgiSoni = await prisma.ilovaArenaLpJurnal.count({
          where: { userId, oyin: 'sirli-element', yaratilganAt: { gte: birDaqiqaOldin } },
        })
        if (oxirgiSoni >= SIRLI_DAQIQA_MAX) {
          return NextResponse.json(
            { error: 'Juda tez ketma-ket topshirildi, 1 daqiqa kuting' },
            { status: 429, headers: ILOVA_ROBOTS_SARLAVHA },
          )
        }
        const lpCheklov = await tezlikOshdimiDb(`arena_sirli_lp:${userId}`, SIRLI_LP_TEZLIK).catch(() => null)
        if (lpCheklov) {
          return NextResponse.json(
            { error: lpCheklov },
            { status: 429, headers: ILOVA_ROBOTS_SARLAVHA },
          )
        }
      }

      // Bir martalik raund iste'moli: xato javobdan keyin ayni token bilan qayta brute-force qilishni yopamiz
      if (tok.rid && sorovLimitTayyor) {
        try {
          const ishlatildi = await tezlikOshdimiDb(`arena_sirli_rid:${userId}:${tok.rid}`, [
            { soni: 1, oynaMs: SIRLI_MAX_TOKEN_YOSH_MS, xabar: 'Bu savol allaqachon tekshirilgan, yangisini oching' },
          ])
          if (ishlatildi) {
            return NextResponse.json({ error: ishlatildi }, { status: 400, headers: ILOVA_ROBOTS_SARLAVHA })
          }
        } catch (err) {
          console.error('[arena-sirli rid consume]', err?.code || err?.message)
          return NextResponse.json(
            { error: 'Sessiya tekshiruvida vaqtinchalik xatolik' },
            { status: 503, headers: ILOVA_ROBOTS_SARLAVHA },
          )
        }
      }

      let qoshildi = 0
      let dublikat = false
      let arenaProfil = null
      let ochilganlar = null

      if (togri) {
        if (oldingi) {
          dublikat = true
          const holat = await foydalanuvchiHolatiOl(userId)
          arenaProfil = holat.arenaProfil
          ochilganlar = holat.ochilganlar
        } else {
          const lpRes = await prisma.$transaction((tx) =>
            arenaLpQosh(tx, {
              userId,
              oyin: 'sirli-element',
              sabab: 'oyin_yakun',
              miqdor: 1,
              takroriy: false,
              noyobKalit,
              meta: {
                kalit: tok.z,
                ishoraSoni: haqiqiyIshoraSoni,
              },
            }),
          )
          qoshildi = lpRes.qoshildi
          dublikat = lpRes.dublikat
          arenaProfil = lpRes.profil
          const jurnallar = await prisma.ilovaArenaLpJurnal.findMany({
            where: { userId, oyin: 'sirli-element' },
            select: { noyobKalit: true, meta: true },
          })
          ochilganlar = sirliOchilganlarAjrat(jurnallar)
        }
      }

      return NextResponse.json(
        {
          ok: true,
          togri,
          ball,
          qoshildi,
          dublikat,
          javob: sirliPasportFormatla(el),
          ...(arenaProfil ? { arenaProfil } : {}),
          ...(ochilganlar ? { ochilganlar } : {}),
        },
        { headers: ILOVA_ROBOTS_SARLAVHA },
      )
    }

    return NextResponse.json(
      { error: 'Amal turi noto‘g‘ri (savol, ishora yoki tekshir)' },
      { status: 400, headers: ILOVA_ROBOTS_SARLAVHA },
    )
  } catch (e) {
    console.error('[arena-sirli POST]', e)
    return NextResponse.json(
      { error: 'Server xatosi' },
      { status: 500, headers: ILOVA_ROBOTS_SARLAVHA },
    )
  }
}
