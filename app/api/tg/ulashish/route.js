// app/api/tg/ulashish/route.js
// Mini App `WebApp.shareMessage(preparedId)` uchun Shashka uslubidagi
// tayyor inline xabar (rasm + real statistika + "O‘ynash" tugmasi) yaratadi.
import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { ilovaSessiyaOl } from '@/lib/ilova-sessiya'
import { tezlikOshdimiDb } from '@/lib/tezlik-cheklov'
import { arenaProfilFormatla } from '@/lib/ilova-arena-lp'
import { TG_API_HEADERS } from '@/games/server-handlers'
import { oyinTop } from '@/games/registry'
import { bellashuvKodiYaroqlimi } from '@/games/bellashuv'
import { botImkoniyatlariOl, tayyorUlashishYarat } from '@/lib/telegram'
import { ulashishKartaYasa } from '@/lib/tg-ulashish'

export const dynamic = 'force-dynamic'

const RUXSAT_TURLAR = new Set(['arena', 'ref', 'oyin', 'chal'])

export async function POST(request) {
  try {
    const session = await ilovaSessiyaOl(request)
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Avval tizimga kiring' }, { status: 401, headers: TG_API_HEADERS })
    }

    const user = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: {
        id: true,
        userId: true,
        fullName: true,
        username: true,
        isBanned: true,
        telegramUlanish: { select: { chatId: true } },
      },
    })
    if (!user || user.isBanned) {
      return NextResponse.json({ error: 'Kirish cheklangan' }, { status: 403, headers: TG_API_HEADERS })
    }

    const cheklov = await tezlikOshdimiDb(
      `tg-ulashish:${user.id}`,
      [{ soni: 25, oynaMs: 60_000, xabar: 'Juda tez ulashildi, biroz kuting' }],
      prisma,
    )
    if (cheklov) {
      return NextResponse.json({ error: cheklov }, { status: 429, headers: TG_API_HEADERS })
    }

    const body = await request.json().catch(() => null)
    const rawTur = String(body?.tur || 'arena').trim().toLowerCase()
    const tur = RUXSAT_TURLAR.has(rawTur) ? rawTur : 'arena'
    const oyin = body?.oyinSlug ? oyinTop(body.oyinSlug) : null

    const [profilRow, imkon] = await Promise.all([
      prisma.ilovaArenaProfil.findUnique({ where: { userId: user.id } }),
      botImkoniyatlariOl(),
    ])
    const arenaProfil = arenaProfilFormatla(profilRow)
    const ijrochiIsm = user.fullName || user.username || 'O‘quvchi'

    let kartaParam = {
      tur,
      ijrochiIsm,
      jamiLp: arenaProfil.jamiLp || 0,
      ligaNomi: arenaProfil.ligaNomi || 'Bronza',
      useStartApp: imkon.hasMainWebApp,
      botNomi: imkon.username,
      idSuffix: `${user.id.slice(-6)}_${Date.now().toString(36)}`,
    }

    if (tur === 'chal') {
      const chalKod = String(body?.chalKod || '').trim().toUpperCase()
      if (!bellashuvKodiYaroqlimi(chalKod)) {
        return NextResponse.json({ error: 'Bellashuv kodi noto‘g‘ri' }, { status: 400, headers: TG_API_HEADERS })
      }
      const chal = await prisma.ilovaArenaBellashuv.findUnique({
        where: { kod: chalKod },
        select: {
          kod: true,
          oyinSlug: true,
          yaratuvchiId: true,
          yaratuvchiBall: true,
          yaratuvchiTogri: true,
          holat: true,
          tugaydiAt: true,
        },
      })
      if (!chal) {
        return NextResponse.json({ error: 'Bellashuv topilmadi' }, { status: 404, headers: TG_API_HEADERS })
      }
      if (chal.yaratuvchiId !== user.id) {
        return NextResponse.json({ error: 'Bu bellashuv sizga tegishli emas' }, { status: 403, headers: TG_API_HEADERS })
      }
      if (chal.holat !== 'ochiq' || chal.tugaydiAt < new Date()) {
        return NextResponse.json({ error: 'Bellashuv yopilgan yoki muddati tugagan' }, { status: 400, headers: TG_API_HEADERS })
      }
      const chalOyin = oyinTop(chal.oyinSlug)
      kartaParam = {
        ...kartaParam,
        oyinSlug: chal.oyinSlug,
        oyinNomi: chalOyin?.nomi || '',
        chalKod: chal.kod,
        chalBall: chal.yaratuvchiBall,
        chalTogri: chal.yaratuvchiTogri,
      }
    } else if (tur === 'oyin' && oyin) {
      let rekordBall = 0
      let rekordBirlik = 'ball'
      if (oyin.slug === '2048') {
        const r = await prisma.ilovaArena2048.findUnique({
          where: { userId: user.id },
          select: { engYuqoriBall: true },
        })
        rekordBall = r?.engYuqoriBall || 0
      } else if (oyin.reytingTuri === 'ball') {
        const r = await prisma.ilovaArenaOyinHolat.findUnique({
          where: { userId_oyinSlug: { userId: user.id, oyinSlug: oyin.slug } },
          select: { engYuqoriBall: true },
        })
        rekordBall = r?.engYuqoriBall || 0
      } else {
        const agg = await prisma.ilovaArenaLpJurnal.aggregate({
          where: { userId: user.id, oyin: oyin.slug },
          _sum: { miqdor: true },
        })
        rekordBall = Math.max(0, Number(agg?._sum?.miqdor) || 0)
        rekordBirlik = 'LP'
      }
      kartaParam = {
        ...kartaParam,
        oyinSlug: oyin.slug,
        oyinNomi: oyin.nomi,
        rekordBall,
        rekordBirlik,
      }
    } else if (tur === 'ref') {
      const refKod = String(user.userId || '').trim()
      if (refKod) {
        kartaParam = {
          ...kartaParam,
          refKod,
          bonusLp: 3,
        }
      } else {
        kartaParam.tur = 'arena'
      }
    } else {
      kartaParam.tur = 'arena'
    }

    const karta = ulashishKartaYasa(kartaParam)
    const tgChatId = String(user.telegramUlanish?.chatId || '').trim()

    if (/^\d+$/.test(tgChatId)) {
      const tayyor = await tayyorUlashishYarat({
        tgUserId: Number(tgChatId),
        result: karta.result,
        allowUserChats: true,
        allowGroupChats: true,
        allowChannelChats: false,
        allowBotChats: false,
      })
      if (tayyor.ok && tayyor.natija?.id) {
        return NextResponse.json(
          {
            ok: true,
            preparedId: tayyor.natija.id,
            expiresAt: tayyor.natija.expiration_date || null,
            launchUrl: karta.launchUrl,
            fallbackText: karta.fallbackText,
            startParam: karta.startParam,
            supportsInline: true,
          },
          { headers: TG_API_HEADERS },
        )
      }
      console.warn('[TG ulashish prepared failed]', tayyor.sabab || 'noma’lum')
    }

    return NextResponse.json(
      {
        ok: true,
        preparedId: null,
        launchUrl: karta.launchUrl,
        fallbackText: karta.fallbackText,
        startParam: karta.startParam,
        supportsInline: Boolean(imkon.supportsInlineQueries),
      },
      { headers: TG_API_HEADERS },
    )
  } catch (err) {
    console.error('[TG ulashish POST]', err?.message)
    return NextResponse.json({ error: 'Ulashish kartasini tayyorlab bo‘lmadi' }, { status: 500, headers: TG_API_HEADERS })
  }
}
