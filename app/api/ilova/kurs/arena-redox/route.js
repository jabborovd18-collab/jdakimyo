// app/api/ilova/kurs/arena-redox/route.js
// RedOX Arena (300+ tenglamali cheksiz DB bazasi):
// - Javoblar (answer, oksidlovchi, qaytaruvchi, turi) hech qachon klientga chiqmaydi!
// - Avtomatik navbatdagi yechilmagan tenglama tanlash
// - 1-bosqich: stexiometrik balans + EKUB=1 tekshiruvi
// - 2-bosqich (O'rta va Murakkab): oksidlovchi + qaytaruvchi + reaksiya turi tekshiruvi
// - Har bir noyob tenglama uchun +1 LP (idempotent, DB rate-limit)
import crypto from 'node:crypto'
import { NextResponse } from 'next/server'
import { ilovaSessiyaOl } from '@/lib/ilova-sessiya'
import { prisma } from '@/lib/prisma'
import { ILOVA_ROBOTS_SARLAVHA } from '@/lib/ilova-kurs'
import { arenaLpQosh, arenaProfilFormatla } from '@/lib/ilova-arena-lp'
import { tezlikOshdimiDb } from '@/lib/tezlik-cheklov'
import {
  REDOX_MAX_JON,
  REDOX_TURLAR,
  redoxBalansTekshir,
  redoxDarajaTenglamalariOl,
  redoxKlientgaFormatla,
  redoxTahlilTekshir,
  redoxTokenTekshir,
  redoxTokenYarat,
  redoxYechilganlarAjrat,
} from '@/lib/ilova-redox'

export const dynamic = 'force-dynamic'

function sorovLimitModelOl() {
  try {
    const m = prisma.sorovLimit
    if (m && typeof m.findUnique === 'function' && typeof m.upsert === 'function') return m
  } catch {}
  return null
}

const RX_DAQIQA_OYNA_MS = 60_000
const RX_DAQIQA_MAX = 12
const RX_POST_TEZLIK = [{ soni: 40, oynaMs: 60_000, xabar: 'Juda tez so‘rov yuborildi, biroz kuting' }]
const RX_LP_TEZLIK = [{ soni: RX_DAQIQA_MAX, oynaMs: RX_DAQIQA_OYNA_MS, xabar: 'Juda tez ketma-ket topshirildi, 1 daqiqa kuting' }]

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
      where: { userId, oyin: 'redox' },
      select: { noyobKalit: true, meta: true },
    }),
    prisma.ilovaArenaProfil.findUnique({ where: { userId } }),
  ])
  const { tartiblar, yechilganSoni } = redoxYechilganlarAjrat(jurnallar)
  return { tartiblar, yechilganSoni, arenaProfil: arenaProfilFormatla(profilRow) }
}

async function keyingiTenglamaTanla(daraja, yechilganTartiblar, oldingiId = null) {
  const barchasi = await redoxDarajaTenglamalariOl(daraja, () =>
    prisma.ilovaArenaRedox.findMany({
      where: { faol: true, daraja },
      select: { id: true, tartib: true, daraja: true, left: true, right: true },
    }),
  )
  if (!barchasi.length) return null
  const yechilmagan = barchasi.filter(
    (r) => !yechilganTartiblar.has(r.tartib) && r.id !== oldingiId,
  )
  const hovuz = yechilmagan.length
    ? yechilmagan
    : barchasi.filter((r) => r.id !== oldingiId)
  const nomzodlar = hovuz.length ? hovuz : barchasi
  const idx = nomzodlar.length === 1 ? 0 : crypto.randomInt(0, nomzodlar.length)
  return nomzodlar[idx]
}

export async function GET(request) {
  try {
    const tek = await foydalanuvchiniTekshir(request)
    if (!tek.ok) return tek.javob
    const { yechilganSoni, arenaProfil } = await foydalanuvchiHolatiOl(tek.user.id)
    return NextResponse.json(
      {
        ok: true,
        yechilganSoni,
        arenaProfil,
      },
      { headers: ILOVA_ROBOTS_SARLAVHA },
    )
  } catch (e) {
    console.error('[arena-redox GET]', e)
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

    const postCheklov = await tezlikOshdimiDb(`arena_redox_post:${userId}`, RX_POST_TEZLIK).catch(() => null)
    if (postCheklov) {
      return NextResponse.json({ error: postCheklov }, { status: 429, headers: ILOVA_ROBOTS_SARLAVHA })
    }

    const tana = await request.json().catch(() => null)
    const action = typeof tana?.action === 'string' ? tana.action : ''

    if (action === 'keyingi') {
      const daraja = Number(tana?.daraja)
      if (![1, 2, 3].includes(daraja)) {
        return NextResponse.json(
          { error: 'Daraja 1, 2 yoki 3 bo‘lishi kerak' },
          { status: 400, headers: ILOVA_ROBOTS_SARLAVHA },
        )
      }
      const oldingiId = typeof tana?.oldingiId === 'string' ? tana.oldingiId : null
      const { tartiblar, yechilganSoni, arenaProfil } = await foydalanuvchiHolatiOl(userId)
      const tanlangan = await keyingiTenglamaTanla(daraja, tartiblar, oldingiId)
      if (!tanlangan) {
        return NextResponse.json(
          { error: 'Ushbu darajada faol tenglama topilmadi' },
          { status: 404, headers: ILOVA_ROBOTS_SARLAVHA },
        )
      }
      const rxToken = redoxTokenYarat({ userId, reaksiyaId: tanlangan.id, xatoSoni: 0 })
      return NextResponse.json(
        {
          ok: true,
          reaksiya: {
            ...redoxKlientgaFormatla(tanlangan),
            rxToken,
            qolganJon: REDOX_MAX_JON,
          },
          yechilganSoni,
          arenaProfil,
        },
        { headers: ILOVA_ROBOTS_SARLAVHA },
      )
    }

    if (action === 'tekshir') {
      const id = typeof tana?.id === 'string' ? tana.id : ''
      if (!id) {
        return NextResponse.json(
          { error: 'Reaksiya ID si kerak' },
          { status: 400, headers: ILOVA_ROBOTS_SARLAVHA },
        )
      }

      const row = await prisma.ilovaArenaRedox.findUnique({ where: { id } })
      if (!row || !row.faol) {
        return NextResponse.json(
          { error: 'Reaksiya topilmadi' },
          { status: 404, headers: ILOVA_ROBOTS_SARLAVHA },
        )
      }

      const tokenInfo = tana?.rxToken ? redoxTokenTekshir(tana.rxToken, userId, row.id) : null
      if (!tokenInfo) {
        return NextResponse.json(
          { error: 'Tenglama sessiyasi yaroqsiz yoki eskirgan. Yangi tenglama oching.' },
          { status: 400, headers: ILOVA_ROBOTS_SARLAVHA },
        )
      }
      const sorovLimitModel = sorovLimitModelOl()
      const sorovLimitTayyor = Boolean(sorovLimitModel)
      const ridKalit = tokenInfo.rid ? `arena_redox_err:${userId}:${tokenInfo.rid}` : ''
      let dbXatoSoni = 0
      if (ridKalit && sorovLimitTayyor) {
        try {
          const rec = await sorovLimitModel.findUnique({ where: { kalit: ridKalit } })
          const oynaBoshiMs = rec?.oynaBoshi ? new Date(rec.oynaBoshi).getTime() : 0
          if (oynaBoshiMs > 0 && Date.now() - oynaBoshiMs < 24 * 60 * 60 * 1000) {
            dbXatoSoni = Math.max(0, Number(rec.soni) || 0)
          }
        } catch (err) {
          console.error('[arena-redox sorovLimit read]', err?.code || err?.message)
          return NextResponse.json(
            { error: 'Sessiya tekshiruvida vaqtinchalik xatolik' },
            { status: 503, headers: ILOVA_ROBOTS_SARLAVHA },
          )
        }
      }
      const oldingiXato = Math.max(tokenInfo.xatoSoni, dbXatoSoni)
      if (oldingiXato >= REDOX_MAX_JON) {
        return NextResponse.json(
          {
            ok: true,
            togri: false,
            yutqazdi: true,
            qolganJon: 0,
            maxJon: REDOX_MAX_JON,
            xabar: 'Urinishlar tugadi — bu tenglama yutqazildi.',
          },
          { headers: ILOVA_ROBOTS_SARLAVHA },
        )
      }

      const xatoJavob = async (bosqich, xabar) => {
        const yangiXato = oldingiXato + 1
        if (ridKalit && sorovLimitTayyor) {
          try {
            await sorovLimitModel.upsert({
              where: { kalit: ridKalit },
              create: {
                kalit: ridKalit,
                soni: yangiXato,
                oynaBoshi: new Date(),
              },
              update: { soni: yangiXato, oynaBoshi: new Date() },
            })
          } catch (err) {
            console.error('[arena-redox sorovLimit write]', err?.code || err?.message)
            return NextResponse.json(
              { error: 'Sessiya tekshiruvida vaqtinchalik xatolik' },
              { status: 503, headers: ILOVA_ROBOTS_SARLAVHA },
            )
          }
        }
        const qolganJon = Math.max(0, REDOX_MAX_JON - yangiXato)
        const yutqazdi = qolganJon <= 0
        const yangiToken = redoxTokenYarat({
          userId,
          reaksiyaId: row.id,
          xatoSoni: yangiXato,
          iat: tokenInfo.iat,
          rid: tokenInfo.rid || undefined,
        })
        return NextResponse.json(
          {
            ok: true,
            togri: false,
            bosqich,
            xabar: yutqazdi ? '3 marta xato — urinishlar tugadi.' : xabar,
            yutqazdi,
            qolganJon,
            maxJon: REDOX_MAX_JON,
            rxToken: yangiToken,
          },
          { headers: ILOVA_ROBOTS_SARLAVHA },
        )
      }

      // 1-bosqich: har doim koeffitsiyentlar serverda qayta tekshiriladi (1-bosqichni aylanib o'tish imkonsiz)
      const balans = redoxBalansTekshir(row.left, row.right, tana?.koeffitsiyentlar)
      if (!balans.ok) {
        return await xatoJavob(1, balans.xabar)
      }

      const bosqich = Number(tana?.bosqich || 1)
      const tahlilKerak = row.daraja >= 2

      // O'rta va Murakkab: 1-bosqich to'g'ri -> 2-bosqichga o'tish (hali LP berilmaydi va tahlil javoblari ochilmaydi!)
      if (tahlilKerak && bosqich !== 2) {
        return NextResponse.json(
          {
            ok: true,
            togri: true,
            yakunlandi: false,
            keyingiBosqich: 2,
            qolganJon: Math.max(0, REDOX_MAX_JON - oldingiXato),
            maxJon: REDOX_MAX_JON,
            rxToken: redoxTokenYarat({
              userId,
              reaksiyaId: row.id,
              xatoSoni: oldingiXato,
              iat: tokenInfo.iat,
              rid: tokenInfo.rid || undefined,
            }),
            tenglangan: {
              left: row.left,
              right: row.right,
              koeffitsiyentlar: balans.sonlar,
            },
          },
          { headers: ILOVA_ROBOTS_SARLAVHA },
        )
      }

      // 2-bosqich: Oksidlovchi + Qaytaruvchi + Reaksiya turi tekshiruvi
      if (tahlilKerak) {
        const tahlil = redoxTahlilTekshir(row, {
          oksidlovchi: tana?.oksidlovchi,
          qaytaruvchi: tana?.qaytaruvchi,
          turi: tana?.turi,
        })
        if (!tahlil.ok) {
          return await xatoJavob(2, tahlil.xabar)
        }
      }

      // Yakuniy g'alaba: +1 LP (idempotent, noyobKalit = userId:redox:r<tartib>)
      const noyobKalit = `${userId}:redox:r${row.tartib}`
      const oldingi = await prisma.ilovaArenaLpJurnal.findUnique({ where: { noyobKalit } })

      let qoshildi = 0
      let dublikat = Boolean(oldingi)
      let arenaProfil = null
      let yechilganSoni = null

      if (oldingi) {
        const holat = await foydalanuvchiHolatiOl(userId)
        arenaProfil = holat.arenaProfil
        yechilganSoni = holat.yechilganSoni
      } else {
        const lpCheklov = await tezlikOshdimiDb(`arena_redox_lp:${userId}`, RX_LP_TEZLIK).catch(() => null)
        if (lpCheklov) {
          return NextResponse.json(
            { error: lpCheklov },
            { status: 429, headers: ILOVA_ROBOTS_SARLAVHA },
          )
        }
        const birDaqiqaOldin = new Date(Date.now() - RX_DAQIQA_OYNA_MS)
        const oxirgiSoni = await prisma.ilovaArenaLpJurnal.count({
          where: { userId, oyin: 'redox', yaratilganAt: { gte: birDaqiqaOldin } },
        })
        if (oxirgiSoni >= RX_DAQIQA_MAX) {
          return NextResponse.json(
            { error: 'Juda tez ketma-ket topshirildi, 1 daqiqa kuting' },
            { status: 429, headers: ILOVA_ROBOTS_SARLAVHA },
          )
        }
        const lpRes = await prisma.$transaction((tx) =>
          arenaLpQosh(tx, {
            userId,
            oyin: 'redox',
            sabab: 'oyin_yakun',
            miqdor: 1,
            takroriy: false,
            noyobKalit,
            meta: {
              tartib: row.tartib,
              daraja: row.daraja,
              turi: row.turi,
            },
          }),
        )
        qoshildi = lpRes.qoshildi
        dublikat = lpRes.dublikat
        arenaProfil = lpRes.profil
        const jurnallar = await prisma.ilovaArenaLpJurnal.findMany({
          where: { userId, oyin: 'redox' },
          select: { noyobKalit: true, meta: true },
        })
        yechilganSoni = redoxYechilganlarAjrat(jurnallar).yechilganSoni
      }

      return NextResponse.json(
        {
          ok: true,
          togri: true,
          yakunlandi: true,
          qoshildi,
          dublikat,
          yechilganSoni,
          arenaProfil,
          xulosa: {
            left: row.left,
            right: row.right,
            koeffitsiyentlar: balans.sonlar,
            daraja: row.daraja,
            tahlilKerak,
            oksidlovchi: tahlilKerak ? row.oksidlovchi : null,
            qaytaruvchi: tahlilKerak ? row.qaytaruvchi : null,
            turi: tahlilKerak ? row.turi : null,
            turiNomi: tahlilKerak ? REDOX_TURLAR[row.turi] || row.turi : null,
          },
        },
        { headers: ILOVA_ROBOTS_SARLAVHA },
      )
    }

    return NextResponse.json(
      { error: 'Amal turi noto‘g‘ri (keyingi yoki tekshir)' },
      { status: 400, headers: ILOVA_ROBOTS_SARLAVHA },
    )
  } catch (e) {
    console.error('[arena-redox POST]', e)
    return NextResponse.json(
      { error: 'Server xatosi' },
      { status: 500, headers: ILOVA_ROBOTS_SARLAVHA },
    )
  }
}
