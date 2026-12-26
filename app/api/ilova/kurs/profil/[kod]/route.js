// app/api/ilova/kurs/profil/[kod]/route.js
// /ilova Top reytinglaridan boshqa o'quvchining xavfsiz "Tashqi profil" kartasini yuklash:
// - Login talab qilinadi (mehmonlar kira olmaydi)
// - Maxfiylik qoidasi qat'iy: reyting='hech-kim' yoki profil yopiq bo'lsa hech qanday PII chiqmaydi
// - Email, telefon, Telegram, ijtimoiy tarmoq havolalari va shaxsiy urinishlar hech qachon yuborilmaydi
import { NextResponse } from 'next/server'
import { ilovaSessiyaOl } from '@/lib/ilova-sessiya'
import { prisma } from '@/lib/prisma'
import { ILOVA_ROBOTS_SARLAVHA } from '@/lib/ilova-kurs'
import { arenaProfilFormatla } from '@/lib/ilova-arena-lp'
import { korinadimi, tozala } from '@/lib/maxfiylik'
import { isAdminRole } from '@/lib/roles'
import { daraja } from '@/lib/daraja'
import { effectiveVisitStreak } from '@/lib/faoliyat'
import { tezlikOshdimiDb } from '@/lib/tezlik-cheklov'

export const dynamic = 'force-dynamic'

const PROFIL_KORISH_TEZLIK = [
  { soni: 30, oynaMs: 60_000, xabar: 'Juda ko‘p profil so‘rovi — biroz kuting.' },
]

export async function GET(request, { params }) {
  try {
    const session = await ilovaSessiyaOl(request)
    if (!session?.user?.id) {
      return NextResponse.json(
        { error: 'Avval tizimga kiring' },
        { status: 401, headers: ILOVA_ROBOTS_SARLAVHA },
      )
    }

    const viewer = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: { id: true, isBanned: true },
    })
    if (!viewer || viewer.isBanned) {
      return NextResponse.json(
        { error: 'Kirish cheklangan' },
        { status: 403, headers: ILOVA_ROBOTS_SARLAVHA },
      )
    }

    const { kod: rawKod } = await params
    const kod = typeof rawKod === 'string' ? rawKod.trim() : ''
    if (!kod || kod.length > 64) {
      return NextResponse.json(
        { error: 'Profil identifikatori noto‘g‘ri' },
        { status: 400, headers: ILOVA_ROBOTS_SARLAVHA },
      )
    }

    const tezlikXato = await tezlikOshdimiDb(
      `ilova_tashqi_profil:${viewer.id}`,
      PROFIL_KORISH_TEZLIK,
      prisma,
    )
    if (tezlikXato) {
      return NextResponse.json(
        { error: tezlikXato },
        { status: 429, headers: ILOVA_ROBOTS_SARLAVHA },
      )
    }

    const target = await prisma.user.findUnique({
      where: { userId: kod },
      select: {
        id: true,
        userId: true,
        username: true,
        fullName: true,
        avatar: true,
        university: true,
        bio: true,
        role: true,
        isBanned: true,
        isVerified: true,
        stars: true,
        level: true,
        currentStreak: true,
        longestStreak: true,
        lastActive: true,
        createdAt: true,
        privacySettings: true,
      },
    })

    if (!target || target.isBanned) {
      return NextResponse.json(
        { error: 'Foydalanuvchi topilmadi' },
        { status: 404, headers: ILOVA_ROBOTS_SARLAVHA },
      )
    }

    const ozimniki = viewer.id === target.id
    if (!ozimniki && isAdminRole(target.role)) {
      return NextResponse.json(
        { error: 'Foydalanuvchi topilmadi' },
        { status: 404, headers: ILOVA_ROBOTS_SARLAVHA },
      )
    }

    let dost = false
    if (!ozimniki) {
      let blok = null
      let dostlik = null
      try {
        ;[blok, dostlik] = await Promise.all([
          prisma.userBlock.findFirst({
            where: {
              OR: [
                { blockerId: target.id, blockedId: viewer.id },
                { blockerId: viewer.id, blockedId: target.id },
              ],
            },
            select: { id: true },
          }),
          prisma.friendship
            .findFirst({
              where: {
                OR: [
                  { user1Id: viewer.id, user2Id: target.id },
                  { user1Id: target.id, user2Id: viewer.id },
                ],
              },
              select: { id: true },
            })
            .catch(() => null),
        ])
      } catch (err) {
        console.error('[ilova tashqi profil block check]', err?.code || err?.message)
        return NextResponse.json(
          { error: 'Profilni tekshirishda vaqtinchalik xatolik' },
          { status: 503, headers: ILOVA_ROBOTS_SARLAVHA },
        )
      }
      if (blok) {
        return NextResponse.json(
          { error: 'Foydalanuvchi topilmadi' },
          { status: 404, headers: ILOVA_ROBOTS_SARLAVHA },
        )
      }
      dost = Boolean(dostlik)
    }

    const maxfiylik = tozala(target.privacySettings)
    const ruxsat =
      ozimniki ||
      (korinadimi(maxfiylik, 'reyting', { ozimniki: false, dost }) &&
        korinadimi(maxfiylik, 'profil', { ozimniki: false, dost }))

    if (!ruxsat) {
      return NextResponse.json(
        {
          ok: true,
          maxfiy: true,
          profil: {
            ism: 'Maxfiy o‘quvchi',
            avatar: null,
          },
        },
        { headers: ILOVA_ROBOTS_SARLAVHA },
      )
    }

    const [arenaProfilRow, arena2048Row, lpGuruhlar, yechilganTestlar, audioBoblar] = await Promise.all([
      prisma.ilovaArenaProfil.findUnique({ where: { userId: target.id } }).catch(() => null),
      prisma.ilovaArena2048
        .findUnique({
          where: { userId: target.id },
          select: { engYuqoriBall: true, engYuqoriElement: true, engYuqoriBosqich: true },
        })
        .catch(() => null),
      prisma.ilovaArenaLpJurnal
        .groupBy({
          by: ['oyin'],
          where: { userId: target.id },
          _count: { _all: true },
          _sum: { miqdor: true },
        })
        .catch(() => []),
      prisma.kursMavzuUrinish
        .count({
          where: { userId: target.id, holat: 'yakunlandi', urinishRaqami: 1, test: { holat: 'faol' } },
        })
        .catch(() => 0),
      prisma.kursAudioTinglash
        .count({
          where: { userId: target.id, tinglandi: true },
        })
        .catch(() => 0),
    ])

    const arenaProfil = arenaProfilFormatla(arenaProfilRow)
    const oyinlarBoyicha = {
      '2048': { soni: 0, lp: 0 },
      pazl: { soni: 0, lp: 0 },
      redox: { soni: 0, lp: 0 },
      krossvord: { soni: 0, lp: 0 },
      'sirli-element': { soni: 0, lp: 0 },
    }
    for (const g of lpGuruhlar || []) {
      if (oyinlarBoyicha[g.oyin]) {
        oyinlarBoyicha[g.oyin] = {
          soni: g._count?._all || 0,
          lp: g._sum?.miqdor || 0,
        }
      }
    }

    return NextResponse.json(
      {
        ok: true,
        maxfiy: false,
        ozimniki,
        profil: {
          ism: target.fullName || target.username || 'O‘quvchi',
          username: target.username || null,
          avatar: target.avatar || null,
          university: target.university || null,
          bio: target.bio || null,
          isVerified: Boolean(target.isVerified),
          daraja: daraja(target.stars),
          level: target.level || null,
          currentStreak: effectiveVisitStreak(target),
          longestStreak: target.longestStreak || 0,
          createdAt: target.createdAt,
          arena: {
            ...arenaProfil,
            oyinlarBoyicha,
            rekord2048: {
              engYuqoriBall: arena2048Row?.engYuqoriBall || 0,
              engYuqoriElement: arena2048Row?.engYuqoriElement || 1,
            },
          },
          stat: {
            yechilganTestlar,
            audioBoblar,
          },
        },
      },
      { headers: ILOVA_ROBOTS_SARLAVHA },
    )
  } catch (e) {
    console.error('[ilova tashqi profil GET]', e)
    return NextResponse.json(
      { error: 'Profilni yuklab bo‘lmadi' },
      { status: 500, headers: ILOVA_ROBOTS_SARLAVHA },
    )
  }
}
