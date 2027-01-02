// app/api/tg/profil/[userId]/route.js
// Reytingdagi o‘yinchining ko‘rinadigan Mini-Profil oynasi uchun maxfiylik bilan himoyalangan endpoint.
// `?korinish=begona` faqat profil egasiga — boshqalar uni aynan qanday ko‘rishini tekshirish uchun!
import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { ilovaSessiyaOl } from '@/lib/ilova-sessiya'
import { isAdminRole } from '@/lib/roles'
import { korinadimi, tozala } from '@/lib/maxfiylik'
import { tezlikOshdimiDb } from '@/lib/tezlik-cheklov'
import { ARENA_ADMIN_ROLLAR, arenaProfilFormatla, haftaKodOl } from '@/lib/ilova-arena-lp'
import { TG_API_HEADERS } from '@/games/server-handlers'
import { dostlikHolatiOl } from '@/games/dostlar'
import { yutuqlarHolatiOl } from '@/games/progress'

export const dynamic = 'force-dynamic'

export async function GET(request, context) {
  try {
    const session = await ilovaSessiyaOl(request)
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Avval tizimga kiring' }, { status: 401, headers: TG_API_HEADERS })
    }
    const viewer = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: { id: true, role: true, isBanned: true },
    })
    if (!viewer || viewer.isBanned) {
      return NextResponse.json({ error: 'Kirish cheklangan' }, { status: 403, headers: TG_API_HEADERS })
    }

    const cheklov = await tezlikOshdimiDb(
      `tg-profil:${viewer.id}`,
      [{ soni: 60, oynaMs: 60_000, xabar: 'Juda ko‘p profil so‘rovi' }],
      prisma,
    ).catch(() => null)
    if (cheklov) {
      return NextResponse.json({ error: cheklov }, { status: 429, headers: TG_API_HEADERS })
    }

    const { userId: rawId } = await context.params
    const targetParam = String(rawId || '').trim()
    if (!targetParam || targetParam.length > 64) {
      return NextResponse.json({ error: 'Foydalanuvchi topilmadi' }, { status: 404, headers: TG_API_HEADERS })
    }

    const target = await prisma.user.findFirst({
      where: { OR: [{ userId: targetParam }, { id: targetParam }], isBanned: false },
      select: {
        id: true,
        userId: true,
        username: true,
        fullName: true,
        avatar: true,
        role: true,
        privacySettings: true,
      },
    })
    if (!target) {
      return NextResponse.json({ error: 'Foydalanuvchi topilmadi' }, { status: 404, headers: TG_API_HEADERS })
    }

    const adminmi = isAdminRole(viewer.role)
    const ozimniki = viewer.id === target.id || adminmi
    const begonaKorinish =
      viewer.id === target.id && new URL(request.url).searchParams.get('korinish') === 'begona'
    const effOzimniki = ozimniki && !begonaKorinish
    const maxf = tozala(target.privacySettings)
    const dostInfo = await dostlikHolatiOl(viewer.id, target.id)
    if (!begonaKorinish && dostInfo.holat === 'bloklangan') {
      return NextResponse.json({ error: 'Foydalanuvchi topilmadi' }, { status: 404, headers: TG_API_HEADERS })
    }
    const dostmi = !begonaKorinish && dostInfo.holat === 'dost'
    const reytingOchiq = effOzimniki || maxf.reyting === 'hamma' || (maxf.reyting === 'dostlar' && dostmi)
    const profilOchiq = effOzimniki || (reytingOchiq && korinadimi(maxf, 'profil', { ozimniki: effOzimniki, dost: dostmi }))

    if (!profilOchiq) {
      if (begonaKorinish) {
        const arenaRow = await prisma.ilovaArenaProfil.findUnique({ where: { userId: target.id } })
        const sabab =
          maxf.reyting === 'hech-kim'
            ? 'Reytingda «Maxfiy o‘quvchi» bo‘lib ko‘rinasiz va profilingiz begonalardan yopiq.'
            : maxf.reyting === 'dostlar'
              ? 'Reyting va profilingiz faqat do‘stlaringizga ko‘rinadi — begonalarga yopiq.'
              : maxf.profil === 'dostlar'
                ? 'Profilingiz faqat do‘stlaringizga ko‘rinadi — begonalarga yopiq.'
                : 'Profilingiz boshqalardan yashirilgan — reytingdagi satringiz bosilmaydi.'
        return NextResponse.json(
          {
            ok: true,
            profil: {
              yopiqKorinish: true,
              sabab,
              fullName: maxf.reyting !== 'hamma' ? 'Maxfiy o‘quvchi' : (target.fullName || target.username || 'O‘quvchi'),
              avatar: maxf.reyting !== 'hamma' ? null : (target.avatar || null),
              arenaProfil: arenaProfilFormatla(arenaRow),
            },
          },
          { headers: TG_API_HEADERS },
        )
      }
      return NextResponse.json({ error: 'Bu profil yopiq' }, { status: 403, headers: TG_API_HEADERS })
    }

    const showOyin = korinadimi(maxf, 'oyinNatijalar', { ozimniki: effOzimniki, dost: dostmi })
    const showYutuq = korinadimi(maxf, 'yutuqlar', { ozimniki: effOzimniki, dost: dostmi })
    const joriyHaftaKod = haftaKodOl()

    const [arenaRow, row2048, modulRows, lpGuruhlar, refTasdiqlangan] = await Promise.all([
      prisma.ilovaArenaProfil.findUnique({ where: { userId: target.id } }),
      showOyin || showYutuq
        ? prisma.ilovaArena2048.findUnique({
            where: { userId: target.id },
            select: { engYuqoriBall: true, engYuqoriElement: true, jamiTasdiqlanganYurish: true },
          })
        : null,
      showOyin || showYutuq
        ? prisma.ilovaArenaOyinHolat.findMany({
            where: { userId: target.id },
            select: { oyinSlug: true, engYuqoriBall: true, oynalganSoni: true },
          })
        : [],
      showOyin || showYutuq
        ? prisma.ilovaArenaLpJurnal.groupBy({
            by: ['oyin'],
            where: { userId: target.id },
            _sum: { miqdor: true },
            _count: { _all: true },
          })
        : [],
      showYutuq
        ? prisma.ilovaArenaReferal.count({
            where: { taklifQiluvchi: target.id, holat: 'tasdiqlangan' },
          })
        : 0,
    ])

    let umumiyOrin = null
    if (arenaRow && arenaRow.jamiLp > 0 && !ARENA_ADMIN_ROLLAR.includes(target.role)) {
      const oldindagilar = await prisma.ilovaArenaProfil.count({
        where: {
          user: { isBanned: false, role: { notIn: ARENA_ADMIN_ROLLAR } },
          OR: [
            { jamiLp: { gt: arenaRow.jamiLp } },
            { jamiLp: arenaRow.jamiLp, updatedAt: { lt: arenaRow.updatedAt } },
            { jamiLp: arenaRow.jamiLp, updatedAt: arenaRow.updatedAt, userId: { lt: target.id } },
          ],
        },
      })
      umumiyOrin = oldindagilar + 1
    }

    const barchaYutuqlar = showYutuq
      ? await yutuqlarHolatiOl(target.id, {
          profilRow: arenaRow,
          row2048,
          modulHolatlar: modulRows,
          lpOyinlar: lpGuruhlar,
          refTasdiqlangan,
        })
      : []

    const sprint = modulRows.find((r) => r.oyinSlug === 'formula-sprint')
    const haqiqat = modulRows.find((r) => r.oyinSlug === 'kimyo-haqiqat')
    const lpMap = new Map(lpGuruhlar.map((g) => [g.oyin, { lp: g._sum?.miqdor || 0, soni: g._count?._all || 0 }]))

    const jamiOyinSoni = showOyin
      ? (row2048?.engYuqoriBall ? 1 : 0) +
        modulRows.reduce((s, r) => s + (r.oynalganSoni || 0), 0) +
        ['pazl', 'redox', 'krossvord', 'sirli-element'].reduce((s, k) => s + (lpMap.get(k)?.soni || 0), 0)
      : null

    return NextResponse.json(
      {
        ok: true,
        profil: {
          userId: target.userId,
          fullName: target.fullName || target.username || 'O‘quvchi',
          username: target.username || '',
          avatar: target.avatar || null,
          arenaProfil: arenaProfilFormatla(arenaRow),
          dostHolat: begonaKorinish ? 'yoq' : dostInfo.holat,
          dostSorovId: begonaKorinish ? null : dostInfo.sorovId,
          haftalikLp: showOyin
            ? (arenaRow?.haftaKod === joriyHaftaKod ? Math.max(0, Number(arenaRow?.haftaLp) || 0) : 0)
            : null,
          umumiyOrin,
          streak: showOyin ? (arenaRow?.streakSoni || 0) : null,
          engUzunStreak: showOyin ? (arenaRow?.engUzunStreak || 0) : null,
          jamiOyinSoni,
          rekordlar: showOyin
            ? {
                '2048': row2048?.engYuqoriBall || 0,
                '2048_element': row2048?.engYuqoriElement || 0,
                'formula-sprint': sprint?.engYuqoriBall || 0,
                'kimyo-haqiqat': haqiqat?.engYuqoriBall || 0,
                pazl: lpMap.get('pazl')?.lp || 0,
                redox: lpMap.get('redox')?.lp || 0,
                krossvord: lpMap.get('krossvord')?.lp || 0,
                'sirli-element': lpMap.get('sirli-element')?.lp || 0,
              }
            : null,
          oyinlarYashirin: !showOyin,
          yutuqlar: barchaYutuqlar.filter((y) => y.ochiq),
          jamiYutuqSoni: 6,
          yutuqlarYashirin: !showYutuq,
        },
      },
      { headers: TG_API_HEADERS },
    )
  } catch (err) {
    console.error('[TG profil GET]', err?.message)
    return NextResponse.json({ error: 'Profil yuklanmadi' }, { status: 500, headers: TG_API_HEADERS })
  }
}
