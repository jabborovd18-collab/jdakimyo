// app/api/tg/storis/route.js
// Mini App `WebApp.shareToStory` uchun 100% server-authoritative va HMAC-imzoli
// 9:16 PNG karta havolasi + Telegram storis matni/tugmasini qaytaradi.
import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { ilovaSessiyaOl } from '@/lib/ilova-sessiya'
import { tezlikOshdimiDb } from '@/lib/tezlik-cheklov'
import { arenaProfilFormatla } from '@/lib/ilova-arena-lp'
import { TG_API_HEADERS } from '@/games/server-handlers'
import { bellashuvKodiYaroqlimi } from '@/games/bellashuv'
import { sprintComboMulti } from '@/games/formula-sprint/savollar'
import { haqiqatComboMulti } from '@/games/kimyo-haqiqat/faktlar'
import { botImkoniyatlariOl } from '@/lib/telegram'
import { sonFormatla } from '@/lib/tg-ulashish'
import { storisPaketYasa } from '@/lib/tg-storis'

export const dynamic = 'force-dynamic'

export async function POST(request) {
  try {
    const session = await ilovaSessiyaOl(request)
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Avval tizimga kiring' }, { status: 401, headers: TG_API_HEADERS })
    }

    const user = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: { id: true, userId: true, fullName: true, username: true, isBanned: true },
    })
    if (!user || user.isBanned) {
      return NextResponse.json({ error: 'Kirish cheklangan' }, { status: 403, headers: TG_API_HEADERS })
    }

    const cheklov = await tezlikOshdimiDb(
      `tg-storis:${user.id}`,
      [{ soni: 20, oynaMs: 60_000, xabar: 'Juda tez storis tayyorlandi, biroz kuting' }],
      prisma,
    )
    if (cheklov) {
      return NextResponse.json({ error: cheklov }, { status: 429, headers: TG_API_HEADERS })
    }

    const body = await request.json().catch(() => null)
    const rawTur = String(body?.tur || 'profil').trim().toLowerCase()
    const tur = rawTur === 'natija' ? 'natija' : 'profil'
    const oyinSlug = String(body?.oyinSlug || '').trim().toLowerCase()
    const sessiyaId = String(body?.sessiyaId || '').trim()
    const rawChalKod = String(body?.chalKod || '').trim().toUpperCase()

    const [profilRow, imkon] = await Promise.all([
      prisma.ilovaArenaProfil.findUnique({ where: { userId: user.id } }),
      botImkoniyatlariOl(),
    ])
    const arenaProfil = arenaProfilFormatla(profilRow)
    const ism = user.fullName || user.username || 'O‘quvchi'
    const ligaKod = arenaProfil.ligaKod || 'bronza'
    const ligaNomi = arenaProfil.ligaNomi || 'Bronza'
    const jamiLp = arenaProfil.jamiLp || 0
    const streak = profilRow?.streakSoni || 0

    let payload = null
    let startParam = user.userId ? `ref_${user.userId}` : 'arena'
    let tugmaMatn = 'Arenaga kirish'

    if (tur === 'natija' && (oyinSlug === 'formula-sprint' || oyinSlug === 'kimyo-haqiqat')) {
      const holat = await prisma.ilovaArenaOyinHolat.findUnique({
        where: { userId_oyinSlug: { userId: user.id, oyinSlug } },
        select: { engYuqoriBall: true, statistika: true, oynalganSoni: true },
      })
      const stat = holat?.statistika && typeof holat.statistika === 'object' ? holat.statistika : {}
      const ox = stat._oxirgiNatija && typeof stat._oxirgiNatija === 'object' ? stat._oxirgiNatija : null
      const shuRaund = Boolean(sessiyaId && ox?.sessiyaId === sessiyaId)

      const ball = shuRaund ? Math.max(0, Number(ox.ball) || 0) : Math.max(0, holat?.engYuqoriBall || 0)
      const togri = shuRaund ? Math.max(0, Number(ox.togriSoni) || 0) : Math.max(0, Number(stat.jamiTogri) || 0)
      const jamiSavol = shuRaund ? Math.max(0, Number(ox.jamiSavol) || 0) : 0
      const aniqlik = shuRaund && jamiSavol > 0 ? `${Math.round((togri / jamiSavol) * 100)}%` : `${holat?.oynalganSoni || 0}`
      const aniqlikYorliq = shuRaund && jamiSavol > 0 ? 'Aniqlik' : 'Raundlar'
      const rawCombo = shuRaund ? Math.max(0, Number(ox.maxCombo) || 0) : Math.max(0, Number(stat.maxCombo) || 0)
      const multi = oyinSlug === 'formula-sprint' ? sprintComboMulti(rawCombo) : haqiqatComboMulti(rawCombo)

      payload = {
        tur: 'natija',
        oyinSlug,
        sarlavha: oyinSlug === 'formula-sprint' ? 'FORMULA SPRINT' : 'KIMYO HAQIQAT',
        kattaSon: sonFormatla(ball),
        birlik: 'BALL',
        ism,
        ligaNomi,
        ligaKod,
        yangiRekord: shuRaund ? Boolean(ox.yangiRekord) : false,
        statlar: [
          { qiymat: String(togri), yorliq: 'To‘g‘ri' },
          { qiymat: aniqlik, yorliq: aniqlikYorliq },
          { qiymat: `×${multi}`, yorliq: 'Max combo' },
        ],
      }

      if (rawChalKod && bellashuvKodiYaroqlimi(rawChalKod)) {
        const chal = await prisma.ilovaArenaBellashuv.findUnique({
          where: { kod: rawChalKod },
          select: { kod: true, holat: true, tugaydiAt: true },
        })
        if (chal && chal.holat === 'ochiq' && chal.tugaydiAt >= new Date()) {
          startParam = `chal_${chal.kod}`
          tugmaMatn = 'Bellashish'
        } else {
          startParam = `oyin_${oyinSlug}`
          tugmaMatn = 'O‘ynash'
        }
      } else {
        startParam = `oyin_${oyinSlug}`
        tugmaMatn = 'O‘ynash'
      }
    } else if (tur === 'natija' && oyinSlug === '2048') {
      const r2048 = await prisma.ilovaArena2048.findUnique({
        where: { userId: user.id },
        select: { engYuqoriBall: true, engKattaKafel: true, oynalganSoni: true },
      })
      payload = {
        tur: 'natija',
        oyinSlug: '2048',
        sarlavha: 'ELEMENTLAR 2048',
        kattaSon: sonFormatla(r2048?.engYuqoriBall || 0),
        birlik: 'BALL',
        ism,
        ligaNomi,
        ligaKod,
        yangiRekord: false,
        statlar: [
          { qiymat: String(r2048?.engKattaKafel || 0), yorliq: 'Max kafel' },
          { qiymat: String(r2048?.oynalganSoni || 0), yorliq: 'Raundlar' },
          { qiymat: `${sonFormatla(jamiLp)} LP`, yorliq: 'Jami' },
        ],
      }
      startParam = 'oyin_2048'
      tugmaMatn = 'O‘ynash'
    } else if (tur === 'natija' && (oyinSlug === 'pazl' || oyinSlug === 'redox')) {
      const lpAgg = await prisma.ilovaArenaLpJurnal.aggregate({
        where: { userId: user.id, oyin: oyinSlug },
        _sum: { miqdor: true },
        _count: { _all: true },
      })
      const oyinLp = Math.max(0, Number(lpAgg?._sum?.miqdor) || 0)
      const soni = Math.max(0, Number(lpAgg?._count?._all) || 0)
      payload = {
        tur: 'natija',
        oyinSlug,
        sarlavha: oyinSlug === 'pazl' ? 'KIMYOVIY PAZL' : 'REDOX ARENA',
        kattaSon: sonFormatla(oyinLp),
        birlik: 'LP',
        ism,
        ligaNomi,
        ligaKod,
        yangiRekord: false,
        statlar: [
          { qiymat: String(soni), yorliq: oyinSlug === 'pazl' ? 'Rasm' : 'Reaksiya' },
          { qiymat: `${sonFormatla(jamiLp)} LP`, yorliq: 'Jami' },
          { qiymat: ligaNomi, yorliq: 'Liga' },
        ],
      }
      startParam = `oyin_${oyinSlug}`
      tugmaMatn = 'O‘ynash'
    } else {
      const [r2048, modullar] = await Promise.all([
        prisma.ilovaArena2048.findUnique({
          where: { userId: user.id },
          select: { engYuqoriBall: true },
        }),
        prisma.ilovaArenaOyinHolat.findMany({
          where: { userId: user.id },
          select: { oyinSlug: true, engYuqoriBall: true },
        }),
      ])
      const b2048 = r2048?.engYuqoriBall || 0
      const bSprint = modullar.find((m) => m.oyinSlug === 'formula-sprint')?.engYuqoriBall || 0
      const bHaqiqat = modullar.find((m) => m.oyinSlug === 'kimyo-haqiqat')?.engYuqoriBall || 0
      const rekordStat =
        b2048 >= bSprint && b2048 >= bHaqiqat
          ? { qiymat: sonFormatla(b2048), yorliq: '2048 rekord' }
          : bSprint >= bHaqiqat
            ? { qiymat: sonFormatla(bSprint), yorliq: 'Sprint' }
            : { qiymat: sonFormatla(bHaqiqat), yorliq: 'Haqiqat' }

      payload = {
        tur: 'profil',
        oyinSlug: '',
        sarlavha: 'ARENA NATIJAM',
        kattaSon: sonFormatla(jamiLp),
        birlik: 'LP',
        ism,
        ligaNomi,
        ligaKod,
        yangiRekord: false,
        statlar: [
          { qiymat: ligaNomi, yorliq: 'Liga' },
          { qiymat: `${streak} kun`, yorliq: 'Olov' },
          rekordStat,
        ],
      }
    }

    const paket = storisPaketYasa({
      payload,
      startParam,
      tugmaMatn,
      useStartApp: imkon.hasMainWebApp,
      botNomi: imkon.username,
    })

    return NextResponse.json(
      {
        ok: true,
        mediaUrl: paket.mediaUrl,
        text: paket.text,
        widgetLink: paket.widgetLink,
        startParam: paket.startParam,
      },
      { headers: TG_API_HEADERS },
    )
  } catch (err) {
    console.error('[TG storis POST]', err?.message)
    return NextResponse.json({ error: 'Storis kartasini tayyorlab bo‘lmadi' }, { status: 500, headers: TG_API_HEADERS })
  }
}
