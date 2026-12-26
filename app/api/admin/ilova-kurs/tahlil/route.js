import { NextResponse } from 'next/server'
import { checkAdminAuth } from '@/lib/admin-auth'
import { prisma } from '@/lib/prisma'

export const dynamic = 'force-dynamic'
const reply = (data, status = 200) =>
  NextResponse.json(data, { status, headers: { 'Cache-Control': 'private, no-store' } })
const name = { select: { nomi: true } }
const identity = {
  id: true,
  userId: true,
  username: true,
  fullName: true,
  email: true,
  lastActive: true,
  createdAt: true,
  telegramUlanish: { select: { username: true, chatId: true } },
  accounts: { select: { provider: true } },
}

const RUXSAT_TURLAR = ['jami', 'bepul', 'faol', 'muddat', 'masala', 'shikoyat']

function kirishUsuliniAniqla(u) {
  if (!u || (!u.email && !u.telegramUlanish && !Array.isArray(u.accounts))) return null
  const usullar = []
  const tgEmail = typeof u.email === 'string' && u.email.toLowerCase().endsWith('@telegram.jdakimyo.uz')
  if (u.telegramUlanish?.chatId || tgEmail) usullar.push('Telegram')
  if (Array.isArray(u.accounts) && u.accounts.some((a) => a?.provider === 'google')) usullar.push('Google')
  if (typeof u.email === 'string' && u.email && !tgEmail) usullar.push('Pochta / Parol')
  return usullar.length > 0 ? usullar.join(' · ') : null
}

function oxirgiSanaTanla(...sanalar) {
  let maxMs = null
  for (const s of sanalar) {
    if (!s) continue
    const ms = new Date(s).getTime()
    if (Number.isFinite(ms) && (maxMs === null || ms > maxMs)) {
      maxMs = ms
    }
  }
  return maxMs !== null ? new Date(maxMs).toISOString() : null
}

function qatorniBoyit(u) {
  if (!u || typeof u !== 'object') return u
  const kirishUsuli = kirishUsuliniAniqla(u)
  const oxirgiFaollikAt = oxirgiSanaTanla(
    u.lastActive,
    u.kursUrinishlar?.[0]?.yakunlanganVaqt,
    u.audioTinglashlar?.[0]?.oxirgiTinglanganAt,
    u.duellarBirinchi?.[0]?.yakunlanganAt,
    u.duellarIkkinchi?.[0]?.yakunlanganAt,
    u.videoKorishlar?.[0]?.oxirgiHeartbeatAt,
  )
  const { email: _e, accounts: _a, ...toza } = u
  if (!u._count) {
    return {
      ...toza,
      ...(kirishUsuli ? { kirishUsuli } : {}),
      ...(oxirgiFaollikAt ? { oxirgiFaollikAt } : {}),
    }
  }
  // Nega null tekshiruvi: ma'lumot kelmagan maydonni 0 deb ko'rsatmaslik talab qilingan (P1).
  const birinchiSoni = u._count.duellarBirinchi
  const ikkinchiSoni = u._count.duellarIkkinchi
  const duelSoni =
    birinchiSoni == null && ikkinchiSoni == null
      ? null
      : (Number(birinchiSoni) || 0) + (Number(ikkinchiSoni) || 0)
  return {
    ...toza,
    kirishUsuli,
    oxirgiFaollikAt,
    duelSoni,
    audioSoni: u._count.audioTinglashlar ?? null,
    shikoyatSoni: u._count.ilovaSavolShikoyatlar ?? null,
  }
}

export async function GET(request) {
  try {
    const { isAdmin, huquq } = await checkAdminAuth('kontent')
    if (!isAdmin || !huquq?.foydalanuvchilar) return reply({ error: 'Bu bo‘limga kirish huquqi yo‘q.' }, 403)
    const p = new URL(request.url).searchParams
    const kursId = p.get('kurs') || ''
    const uid = p.get('uid') || ''
    const q = (p.get('q') || '').trim().replace(/^@/, '')
    const tur = p.get('tur') || 'jami'
    const size = Number(p.get('size') || 25)
    const page = Number(p.get('page') || 1)
    if (
      ![25, 50, 100].includes(size) ||
      !Number.isSafeInteger(page) ||
      page < 1 ||
      [q, kursId, uid].some((v) => v.length > 100 || v.includes('\0')) ||
      !RUXSAT_TURLAR.includes(tur)
    ) {
      return reply({ error: 'Filtrlarni tekshiring.' }, 400)
    }

    const scope = kursId ? { kursId } : {}
    const now = new Date()
    const active = { ...scope, holat: 'faol', OR: [{ tugashAt: null }, { tugashAt: { gt: now } }] }
    const exams = kursId ? { test: scope, holat: 'yakunlandi' } : { holat: 'yakunlandi' }
    const work = { toplam: scope }
    const shikoyatScope = kursId ? { test: scope } : {}
    const base = {
      role: { notIn: ['admin', 'superadmin', 'moderator'] },
      ...(kursId ? { kursAzoliklar: { some: scope } } : {}),
    }

    if (uid) {
      const recent = (where, field, select) => ({
        where,
        take: 5,
        orderBy: [{ [field]: 'desc' }, { id: 'desc' }],
        select: { [field]: true, ...select },
      })
      const student = await prisma.user.findFirst({
        where: { ...base, id: uid },
        select: {
          ...identity,
          kursAzoliklar: {
            where: scope,
            orderBy: { createdAt: 'desc' },
            select: { kurs: name, holat: true, manba: true, tugashAt: true, createdAt: true },
          },
          kursUrinishlar: recent(exams, 'yakunlanganVaqt', {
            test: { select: { nomi: true, testTuri: true, sinf: true } },
            foiz: true,
            ball: true,
            jamiSavollar: true,
          }),
          duellarBirinchi: recent({ ...scope, holat: 'yakunlandi' }, 'yakunlanganAt', {
            kurs: name,
            birinchiBall: true,
            ikkinchiBall: true,
            golibUserId: true,
          }),
          duellarIkkinchi: recent({ ...scope, holat: 'yakunlandi' }, 'yakunlanganAt', {
            kurs: name,
            birinchiBall: true,
            ikkinchiBall: true,
            golibUserId: true,
          }),
          audioTinglashlar: recent({ audio: scope }, 'oxirgiTinglanganAt', {
            audio: name,
            tinglandi: true,
            oxirgiSoniya: true,
            jamiSoniya: true,
            oxirgiDiktorSlug: true,
          }),
          ilovaSavolShikoyatlar: recent(shikoyatScope, 'createdAt', {
            test: name,
            sabab: true,
            holat: true,
          }),
          masalaTopshiriqlar: recent(work, 'updatedAt', { toplam: name, holat: true, otdi: true }),
          videoKorishlar: recent({ video: scope }, 'oxirgiHeartbeatAt', { video: name, tugallandi: true }),
          qollanmaOqishlar: recent({ qollanma: scope }, 'oxirgiHeartbeatAt', { qollanma: name, oxirgiBet: true }),
        },
      })
      if (!student) return reply({ error: 'O‘quvchi topilmadi.' }, 404)
      const boyitilgan = qatorniBoyit(student)
      const duellar = [
        ...(student.duellarBirinchi || []).map((d) => ({
          kursNomi: d.kurs?.nomi || 'Duel',
          hisob: `${d.birinchiBall ?? 0}:${d.ikkinchiBall ?? 0}`,
          golibmi: d.golibUserId ? d.golibUserId === student.id : null,
          yakunlanganAt: d.yakunlanganAt,
        })),
        ...(student.duellarIkkinchi || []).map((d) => ({
          kursNomi: d.kurs?.nomi || 'Duel',
          hisob: `${d.ikkinchiBall ?? 0}:${d.birinchiBall ?? 0}`,
          golibmi: d.golibUserId ? d.golibUserId === student.id : null,
          yakunlanganAt: d.yakunlanganAt,
        })),
      ]
        .sort((a, b) => new Date(b.yakunlanganAt || 0) - new Date(a.yakunlanganAt || 0))
        .slice(0, 5)
      return reply({ ...boyitilgan, duellar })
    }

    if (q) {
      const contains = q.replace(/[\\%_]/g, '\\$&')
      base.OR = [
        ...['username', 'fullName', 'userId'].map((k) => ({ [k]: { contains, mode: 'insensitive' } })),
        { telegramUlanish: { username: { contains, mode: 'insensitive' } } },
      ]
    }
    const faollikOr = [
      { kursUrinishlar: { some: exams } },
      { audioTinglashlar: { some: { audio: scope } } },
      { duellarBirinchi: { some: { ...scope, holat: 'yakunlandi' } } },
      { duellarIkkinchi: { some: { ...scope, holat: 'yakunlandi' } } },
    ]
    const bepulWhere = kursId
      ? {
          ...base,
          AND: [
            ...(base.AND || []),
            ...(base.OR ? [{ OR: base.OR }] : []),
            { kursAzoliklar: { none: active } },
            { OR: faollikOr },
          ],
        }
      : {
          ...base,
          kursAzoliklar: { none: active },
          ...(base.OR
            ? { AND: [...(base.AND || []), { OR: base.OR }, { OR: faollikOr }] }
            : { OR: faollikOr }),
        }
    if (kursId) {
      delete bepulWhere.kursAzoliklar
      delete bepulWhere.OR
    } else if (base.OR) {
      delete bepulWhere.OR
    }

    const filters = {
      jami: base,
      bepul: bepulWhere,
      faol: { ...base, kursAzoliklar: { some: active } },
      muddat: {
        ...base,
        kursAzoliklar: {
          some: {
            ...scope,
            holat: 'faol',
            tugashAt: { gt: now, lte: new Date(now.getTime() + 604800000) },
          },
        },
      },
      masala: { ...base, masalaTopshiriqlar: { some: { ...work, holat: 'tekshirildi', otdi: false } } },
      shikoyat: { ...base, ilovaSavolShikoyatlar: { some: shikoyatScope } },
    }

    const counts = Object.fromEntries(
      await Promise.all(Object.entries(filters).map(async ([k, where]) => [k, await prisma.user.count({ where })])),
    )
    const pages = Math.max(1, Math.ceil(counts[tur] / size))
    const current = Math.min(page, pages)
    const rawRows = counts[tur]
      ? await prisma.user.findMany({
          where: filters[tur],
          orderBy: [{ fullName: 'asc' }, { id: 'asc' }],
          skip: (current - 1) * size,
          take: size,
          select: {
            ...identity,
            kursUrinishlar: {
              where: exams,
              take: 1,
              orderBy: { yakunlanganVaqt: 'desc' },
              select: { yakunlanganVaqt: true },
            },
            audioTinglashlar: {
              where: { audio: scope },
              take: 1,
              orderBy: { oxirgiTinglanganAt: 'desc' },
              select: { oxirgiTinglanganAt: true },
            },
            duellarBirinchi: {
              where: { ...scope, holat: 'yakunlandi' },
              take: 1,
              orderBy: { yakunlanganAt: 'desc' },
              select: { yakunlanganAt: true },
            },
            duellarIkkinchi: {
              where: { ...scope, holat: 'yakunlandi' },
              take: 1,
              orderBy: { yakunlanganAt: 'desc' },
              select: { yakunlanganAt: true },
            },
            _count: {
              select: {
                kursAzoliklar: { where: active },
                kursUrinishlar: { where: exams },
                videoKorishlar: { where: { video: scope, tugallandi: true } },
                audioTinglashlar: { where: { audio: scope } },
                duellarBirinchi: { where: { ...scope, holat: 'yakunlandi' } },
                duellarIkkinchi: { where: { ...scope, holat: 'yakunlandi' } },
                ilovaSavolShikoyatlar: { where: shikoyatScope },
                masalaTopshiriqlar: { where: { ...work, holat: 'tekshirildi', otdi: false } },
              },
            },
          },
        })
      : []
    const rows = rawRows.map(qatorniBoyit)
    return reply({ rows, counts, pages, page: current })
  } catch (err) {
    console.error('Kurs tahlili', err?.code || err?.name)
    return reply({ error: 'Ma’lumotni olib bo‘lmadi. Qayta urinib ko‘ring.' }, 500)
  }
}
