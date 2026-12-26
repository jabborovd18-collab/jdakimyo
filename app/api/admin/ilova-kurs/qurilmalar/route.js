// app/api/admin/ilova-kurs/qurilmalar/route.js
// Admin paneli uchun mobil ilova foydalanuvchilari (Android ilova, PWA, Push, QR kirish) ro'yxati.
import { NextResponse } from 'next/server'
import { checkAdminAuth } from '@/lib/admin-auth'
import { prisma } from '@/lib/prisma'
import { PLATFORMA_YORLIQLAR } from '@/lib/ilova-qurilma'

export const dynamic = 'force-dynamic'

const RUXSAT_PLATFORMALAR = new Set([
  'barchasi',
  'mobil_jami',
  'android_app',
  'android_pwa',
  'ios_pwa',
  'mobile_web',
  'desktop_web',
  'push',
  'qr',
])

const reply = (data, status = 200) =>
  NextResponse.json(data, { status, headers: { 'Cache-Control': 'private, no-store' } })

function uaPlatformaTaxmin(ua) {
  const s = String(ua || '')
  if (/JDAKimyoApp|okhttp/i.test(s)) return 'android_app'
  if (/iPhone|iPad|iPod/i.test(s)) return 'ios_pwa'
  if (/Android/i.test(s)) return 'android_pwa'
  if (/Mobile/i.test(s)) return 'mobile_web'
  return 'desktop_web'
}

export async function GET(request) {
  try {
    const { isAdmin, huquq } = await checkAdminAuth('kontent')
    if (!isAdmin || !huquq?.foydalanuvchilar) {
      return reply({ error: 'Bu bo‘limga kirish huquqi yo‘q.' }, 403)
    }

    const sp = new URL(request.url).searchParams
    const platforma = String(sp.get('platforma') || 'barchasi').trim()
    const q = String(sp.get('q') || '').trim().replace(/^@/, '').slice(0, 100)
    const size = Number(sp.get('size') || 25)
    const page = Number(sp.get('page') || 1)

    if (!RUXSAT_PLATFORMALAR.has(platforma) || ![25, 50, 100].includes(size) || !Number.isSafeInteger(page) || page < 1) {
      return reply({ error: 'Filtrlarni tekshiring.' }, 400)
    }

    // 1. IlovaQurilma (agar migratsiya qo'llanmagan bo'lsa P2021 da yumshoq fallback)
    let qurilmaJadvalTayyor = true
    let qurilmalar = []
    try {
      if (typeof prisma.ilovaQurilma?.findMany === 'function') {
        qurilmalar = await prisma.ilovaQurilma.findMany({
          take: 5000,
          orderBy: { oxirgiKirishAt: 'desc' },
          select: {
            userId: true,
            platforma: true,
            qurilmaNomi: true,
            standalone: true,
            kirishSoni: true,
            oxirgiKirishAt: true,
            user: {
              select: {
                id: true,
                userId: true,
                username: true,
                fullName: true,
                role: true,
                isBanned: true,
                lastActive: true,
                telegramUlanish: { select: { username: true } },
              },
            },
          },
        })
      } else {
        qurilmaJadvalTayyor = false
      }
    } catch (err) {
      if (err?.code === 'P2021' || err?.code === 'P2022') {
        qurilmaJadvalTayyor = false
        qurilmalar = []
      } else {
        throw err
      }
    }

    // 2. Fallback va qo'shimcha signallar: Push obunalari va QR/mobil kirish kodlari
    const [pushObunalar, qrKirishlar] = await Promise.all([
      prisma.ilovaPushObuna
        ?.findMany?.({
          where: { faol: true },
          take: 5000,
          orderBy: { updatedAt: 'desc' },
          select: {
            userId: true,
            userAgent: true,
            updatedAt: true,
            createdAt: true,
            user: {
              select: {
                id: true,
                userId: true,
                username: true,
                fullName: true,
                role: true,
                isBanned: true,
                lastActive: true,
                telegramUlanish: { select: { username: true } },
              },
            },
          },
        })
        .catch(() => []) || [],
      prisma.ilovaKirishKod
        ?.findMany?.({
          where: { userId: { not: null }, holat: 'ishlatilgan' },
          take: 5000,
          orderBy: { createdAt: 'desc' },
          select: {
            userId: true,
            qurilma: true,
            turi: true,
            createdAt: true,
            user: {
              select: {
                id: true,
                userId: true,
                username: true,
                fullName: true,
                role: true,
                isBanned: true,
                lastActive: true,
                telegramUlanish: { select: { username: true } },
              },
            },
          },
        })
        .catch(() => []) || [],
    ])

    const adminRoles = new Set(['admin', 'superadmin', 'moderator'])
    const byUser = new Map()

    const olish = (u) => {
      if (!u?.id || adminRoles.has(u.role)) return null
      if (!byUser.has(u.id)) {
        byUser.set(u.id, {
          id: u.id,
          userId: u.userId,
          username: u.username,
          fullName: u.fullName,
          telegramUsername: u.telegramUlanish?.username || null,
          isBanned: Boolean(u.isBanned),
          platformalar: new Set(),
          qurilmalar: new Set(),
          kirishSoni: 0,
          pushFaol: false,
          qrKirish: false,
          oxirgiKirishAt: u.lastActive ? new Date(u.lastActive).getTime() : 0,
          manbalar: new Set(),
        })
      }
      return byUser.get(u.id)
    }

    for (const qRow of qurilmalar) {
      const rec = olish(qRow.user)
      if (!rec) continue
      rec.platformalar.add(qRow.platforma)
      if (qRow.qurilmaNomi) rec.qurilmalar.add(qRow.qurilmaNomi)
      rec.kirishSoni += Number(qRow.kirishSoni) || 0
      const ms = qRow.oxirgiKirishAt ? new Date(qRow.oxirgiKirishAt).getTime() : 0
      if (ms > rec.oxirgiKirishAt) rec.oxirgiKirishAt = ms
      rec.manbalar.add('qurilma')
    }

    for (const pRow of pushObunalar) {
      const rec = olish(pRow.user)
      if (!rec) continue
      rec.pushFaol = true
      rec.manbalar.add('push')
      if (!rec.platformalar.size && pRow.userAgent) {
        rec.platformalar.add(uaPlatformaTaxmin(pRow.userAgent))
      }
      const ms = pRow.updatedAt ? new Date(pRow.updatedAt).getTime() : new Date(pRow.createdAt).getTime()
      if (ms > rec.oxirgiKirishAt) rec.oxirgiKirishAt = ms
    }

    for (const kRow of qrKirishlar) {
      const rec = olish(kRow.user)
      if (!rec) continue
      if (kRow.turi === 'qr') rec.qrKirish = true
      rec.manbalar.add(kRow.turi || 'kirish')
      if (kRow.qurilma) rec.qurilmalar.add(String(kRow.qurilma).slice(0, 48))
      const ms = kRow.createdAt ? new Date(kRow.createdAt).getTime() : 0
      if (ms > rec.oxirgiKirishAt) rec.oxirgiKirishAt = ms
    }

    const mobilSet = new Set(['android_app', 'android_pwa', 'ios_pwa', 'mobile_web'])
    const allRows = [...byUser.values()].map((rec) => {
      const platformalar = [...rec.platformalar]
      return {
        id: rec.id,
        userId: rec.userId,
        username: rec.username,
        fullName: rec.fullName,
        telegramUsername: rec.telegramUsername,
        isBanned: rec.isBanned,
        platformalar,
        platformaYorliqlar: platformalar.map((p) => PLATFORMA_YORLIQLAR[p] || p),
        qurilmalar: [...rec.qurilmalar].slice(0, 4),
        kirishSoni: rec.kirishSoni,
        pushFaol: rec.pushFaol,
        qrKirish: rec.qrKirish,
        mobilmi: platformalar.some((p) => mobilSet.has(p)) || rec.pushFaol,
        oxirgiKirishAt: rec.oxirgiKirishAt > 0 ? new Date(rec.oxirgiKirishAt).toISOString() : null,
      }
    })

    const stats = {
      jami: allRows.length,
      mobil_jami: allRows.filter((r) => r.mobilmi).length,
      android_app: allRows.filter((r) => r.platformalar.includes('android_app')).length,
      android_pwa: allRows.filter((r) => r.platformalar.includes('android_pwa')).length,
      ios_pwa: allRows.filter((r) => r.platformalar.includes('ios_pwa')).length,
      mobile_web: allRows.filter((r) => r.platformalar.includes('mobile_web')).length,
      desktop_web: allRows.filter((r) => r.platformalar.includes('desktop_web')).length,
      push: allRows.filter((r) => r.pushFaol).length,
      qr: allRows.filter((r) => r.qrKirish).length,
    }

    const qLower = q.toLowerCase()
    const filtered = allRows
      .filter((r) => {
        if (platforma === 'mobil_jami' && !r.mobilmi) return false
        if (platforma === 'push' && !r.pushFaol) return false
        if (platforma === 'qr' && !r.qrKirish) return false
        if (platforma !== 'barchasi' && platforma !== 'mobil_jami' && platforma !== 'push' && platforma !== 'qr') {
          if (!r.platformalar.includes(platforma)) return false
        }
        if (!qLower) return true
        return [r.fullName, r.username, r.userId, r.telegramUsername, ...(r.qurilmalar || [])]
          .filter(Boolean)
          .some((v) => String(v).toLowerCase().includes(qLower))
      })
      .sort((a, b) => new Date(b.oxirgiKirishAt || 0).getTime() - new Date(a.oxirgiKirishAt || 0).getTime())

    const pages = Math.max(1, Math.ceil(filtered.length / size))
    const current = Math.min(page, pages)
    const rows = filtered.slice((current - 1) * size, current * size)

    return reply({
      qurilmaJadvalTayyor,
      stats,
      rows,
      total: filtered.length,
      pages,
      page: current,
    })
  } catch (err) {
    console.error('[admin/ilova-kurs/qurilmalar GET]', err?.code || err?.message)
    return reply({ error: 'Ma’lumotlarni olib bo‘lmadi.' }, 500)
  }
}
