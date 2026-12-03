// app/api/ilova/kurs/auth/route.js
// /ilova/kurs PWA uchun 3 ta yordamchi auth oqimi:
// 1) Telegram orqali kirish / avtomatik hisob ochish (tg_boshla + polling)
// 2) Email 6-xonali bir martalik kod (Google bilan kirganlar uchun ham)
// 3) Ilova ichida ro'yxatdan o'tish
import { NextResponse } from 'next/server'
import { randomBytes, randomInt } from 'node:crypto'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/app/api/auth/[...nextauth]/route'
import { prisma } from '@/lib/prisma'
import { soravchiIp, chekloqniTekshir, urinishniQayd } from '@/lib/ip-cheklov'
import { emailniTekshir } from '@/lib/auth-tekshiruv'
import { pochtaSozlanganmi, xatYubor } from '@/lib/pochta'
import { ILOVA_ROBOTS_SARLAVHA } from '@/lib/ilova-kurs'
import { botUsernameOl, ilovaRoyxatdanOt } from '@/lib/ilova-kurs-auth'
import { vaqtBoyichaTeng } from '@/lib/xavfsiz'

export const dynamic = 'force-dynamic'

function htmlHimoyala(matn) {
  return String(matn || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

export async function GET(request) {
  const token = new URL(request.url).searchParams.get('token')?.trim() || ''
  if (token.length < 10 || token.length > 128) {
    return NextResponse.json({ error: 'Token noto‘g‘ri' }, { status: 400, headers: ILOVA_ROBOTS_SARLAVHA })
  }

  const yozuv = await prisma.ilovaKirishKod.findFirst({
    where: { token, turi: { in: ['telegram', 'qr'] } },
    select: { holat: true, tugashVaqti: true, tgUsername: true },
  })

  if (!yozuv) {
    return NextResponse.json({ holat: 'topilmadi' }, { headers: ILOVA_ROBOTS_SARLAVHA })
  }
  if (yozuv.tugashVaqti <= new Date() && yozuv.holat === 'kutilmoqda') {
    return NextResponse.json({ holat: 'muddati_tugagan' }, { headers: ILOVA_ROBOTS_SARLAVHA })
  }

  return NextResponse.json(
    { holat: yozuv.holat, tgUsername: yozuv.tgUsername || null },
    { headers: ILOVA_ROBOTS_SARLAVHA },
  )
}

export async function POST(request) {
  try {
    const ip = soravchiIp(request)
    const tana = await request.json().catch(() => ({}))
    const amal = tana?.amal

    if (amal === 'tg_boshla') {
      const ruxsat = await chekloqniTekshir('ilova_tg', ip)
      if (!ruxsat.ok) {
        return NextResponse.json(
          { error: 'Juda ko‘p so‘rov. Birozdan keyin urinib ko‘ring.' },
          { status: 429, headers: ILOVA_ROBOTS_SARLAVHA },
        )
      }
      await urinishniQayd('ilova_tg', ip)

      const token = randomBytes(16).toString('hex')
      await prisma.ilovaKirishKod.create({
        data: {
          token,
          turi: 'telegram',
          holat: 'kutilmoqda',
          tugashVaqti: new Date(Date.now() + 10 * 60 * 1000),
        },
      })
      const bot = botUsernameOl()
      return NextResponse.json(
        {
          success: true,
          token,
          botUsername: bot,
          tgUrl: `https://t.me/${bot}?start=ilova_${token}`,
        },
        { headers: ILOVA_ROBOTS_SARLAVHA },
      )
    }

    if (amal === 'email_kod_yubor') {
      const ruxsat = await chekloqniTekshir('ilova_email', ip)
      if (!ruxsat.ok) {
        return NextResponse.json(
          { error: 'Juda ko‘p so‘rov. Birozdan keyin urinib ko‘ring.' },
          { status: 429, headers: ILOVA_ROBOTS_SARLAVHA },
        )
      }
      await urinishniQayd('ilova_email', ip)

      const tozaEmail = String(tana.email || '').trim().toLowerCase()
      const tek = emailniTekshir(tozaEmail)
      if (!tek.ok) {
        return NextResponse.json({ error: tek.xato }, { status: 400, headers: ILOVA_ROBOTS_SARLAVHA })
      }

      if (!pochtaSozlanganmi()) {
        return NextResponse.json(
          { error: 'Email xizmati sozlanmagan. Telegram yoki parol orqali kiring.' },
          { status: 503, headers: ILOVA_ROBOTS_SARLAVHA },
        )
      }

      const user = await prisma.user.findFirst({
        where: { email: { equals: tozaEmail, mode: 'insensitive' }, isBanned: false },
        select: { id: true, fullName: true, username: true },
      })

      if (!user) {
        return NextResponse.json(
          { error: "Bu email ro‘yxatdan o‘tmagan. Avval «Ro‘yxatdan o‘tish» orqali hisob oching." },
          { status: 404, headers: ILOVA_ROBOTS_SARLAVHA },
        )
      }

      const token = randomBytes(16).toString('hex')
      const kod = String(randomInt(100000, 1000000))

      await prisma.ilovaKirishKod.create({
        data: {
          token,
          kod,
          turi: 'email',
          holat: 'kutilmoqda',
          email: tozaEmail,
          userId: user.id,
          tugashVaqti: new Date(Date.now() + 10 * 60 * 1000),
        },
      })

      const xavfsizIsm = htmlHimoyala(user.fullName || user.username)
      await xatYubor({
        kimga: tozaEmail,
        mavzu: `JDA Kimyo ilovasiga kirish kodi: ${kod}`,
        html: `
          <div style="font-family:sans-serif;max-width:480px;margin:0 auto;padding:20px;">
            <h2>JDA Kimyo ilovasiga kirish</h2>
            <p>Salom, <strong>${xavfsizIsm}</strong>!</p>
            <p>Ilovaga parolsiz kirish uchun 6 xonali kodingiz:</p>
            <div style="font-size:28px;font-weight:800;letter-spacing:6px;padding:14px 20px;background:#0f172a;color:#38bdf8;border-radius:12px;text-align:center;">${kod}</div>
            <p style="color:#64748b;font-size:12px;margin-top:14px;">Kod 10 daqiqa amal qiladi. Agar bu siz bo‘lmasangiz, e'tibor bermang.</p>
          </div>
        `,
        matn: `JDA Kimyo ilovasiga kirish kodi: ${kod} (10 daqiqa amal qiladi)`,
      })

      return NextResponse.json({ success: true, token }, { headers: ILOVA_ROBOTS_SARLAVHA })
    }

    if (amal === 'email_kod_tekshir') {
      const token = String(tana.token || '').trim()
      const kod = String(tana.kod || '').trim()
      if (!token || !/^\d{6}$/.test(kod)) {
        return NextResponse.json({ error: '6 xonali kodni kiriting.' }, { status: 400, headers: ILOVA_ROBOTS_SARLAVHA })
      }

      // Parallel brute-force urinishlaridan himoya: avval atomar ravishda urinish sanoqni oshiramiz
      const ruxsatUrinish = await prisma.ilovaKirishKod.updateMany({
        where: {
          token,
          turi: 'email',
          holat: 'kutilmoqda',
          urinish: { lt: 5 },
          tugashVaqti: { gt: new Date() },
        },
        data: { urinish: { increment: 1 } },
      })

      if (ruxsatUrinish.count !== 1) {
        await prisma.ilovaKirishKod.updateMany({
          where: { token, turi: 'email', holat: 'kutilmoqda', urinish: { gte: 5 } },
          data: { holat: 'bekor' },
        })
        return NextResponse.json(
          { error: 'Kod eskirgan yoki urinishlar soni tugadi. Yangi kod oling.' },
          { status: 400, headers: ILOVA_ROBOTS_SARLAVHA },
        )
      }

      const yozuv = await prisma.ilovaKirishKod.findUnique({
        where: { token },
        select: { id: true, kod: true, urinish: true },
      })
      if (!yozuv || !vaqtBoyichaTeng(yozuv.kod, kod)) {
        if (yozuv && yozuv.urinish >= 5) {
          await prisma.ilovaKirishKod.update({ where: { id: yozuv.id }, data: { holat: 'bekor' } })
        }
        return NextResponse.json({ error: 'Kod noto‘g‘ri.' }, { status: 400, headers: ILOVA_ROBOTS_SARLAVHA })
      }

      await prisma.ilovaKirishKod.updateMany({
        where: { id: yozuv.id, holat: 'kutilmoqda' },
        data: { holat: 'tasdiqlangan' },
      })
      return NextResponse.json({ success: true, token }, { headers: ILOVA_ROBOTS_SARLAVHA })
    }

    if (amal === 'royxat') {
      const ruxsat = await chekloqniTekshir('royxat', ip)
      if (!ruxsat.ok) {
        return NextResponse.json(
          { error: 'Juda ko‘p urinish. Keyinroq urinib ko‘ring.' },
          { status: 429, headers: ILOVA_ROBOTS_SARLAVHA },
        )
      }
      await urinishniQayd('royxat', ip)

      const natija = await ilovaRoyxatdanOt({
        fullName: tana.fullName,
        username: tana.username,
        email: tana.email,
        password: tana.password,
        role: tana.role,
      })

      if (!natija.ok) {
        return NextResponse.json({ error: natija.xato }, { status: natija.status || 400, headers: ILOVA_ROBOTS_SARLAVHA })
      }

      return NextResponse.json({ success: true, token: natija.token }, { headers: ILOVA_ROBOTS_SARLAVHA })
    }

    if (amal === 'qr_boshla') {
      const ruxsat = await chekloqniTekshir('ilova_qr', ip)
      if (!ruxsat.ok) {
        return NextResponse.json(
          { error: 'Juda ko‘p QR so‘rovi. 1 daqiqadan keyin urinib ko‘ring.' },
          { status: 429, headers: ILOVA_ROBOTS_SARLAVHA },
        )
      }
      await urinishniQayd('ilova_qr', ip)

      const hozir = new Date()
      let kod = String(randomInt(100000, 1000000))
      for (let i = 0; i < 5; i += 1) {
        const band = await prisma.ilovaKirishKod.findFirst({
          where: { turi: 'qr', kod, holat: 'kutilmoqda', tugashVaqti: { gt: hozir } },
          select: { id: true },
        })
        if (!band) break
        kod = String(randomInt(100000, 1000000))
      }

      const token = randomBytes(20).toString('hex')
      const tugashVaqti = new Date(hozir.getTime() + 5 * 60 * 1000)
      await prisma.ilovaKirishKod.create({
        data: {
          token,
          kod,
          turi: 'qr',
          holat: 'kutilmoqda',
          tugashVaqti,
        },
      })

      return NextResponse.json(
        { success: true, token, kod, tugashVaqti: tugashVaqti.toISOString() },
        { headers: ILOVA_ROBOTS_SARLAVHA },
      )
    }

    if (amal === 'qr_tasdiqla' || amal === 'qr_kod_tasdiqla') {
      const session = await getServerSession(authOptions)
      if (!session?.user?.id) {
        return NextResponse.json(
          { error: 'Avval telefonda hisobingizga kiring.' },
          { status: 401, headers: ILOVA_ROBOTS_SARLAVHA },
        )
      }
      const dbUser = await prisma.user.findUnique({
        where: { id: session.user.id },
        select: { id: true, isBanned: true, username: true },
      })
      if (!dbUser || dbUser.isBanned) {
        return NextResponse.json(
          { error: 'Hisobingiz faol emas.' },
          { status: 403, headers: ILOVA_ROBOTS_SARLAVHA },
        )
      }

      if (amal === 'qr_tasdiqla') {
        const token = String(tana.token || '').trim()
        if (token.length < 10 || token.length > 128) {
          return NextResponse.json({ error: 'QR havolasi noto‘g‘ri.' }, { status: 400, headers: ILOVA_ROBOTS_SARLAVHA })
        }
        const yangilandi = await prisma.ilovaKirishKod.updateMany({
          where: {
            token,
            turi: 'qr',
            holat: 'kutilmoqda',
            tugashVaqti: { gt: new Date() },
          },
          data: { holat: 'tasdiqlangan', userId: dbUser.id },
        })
        if (yangilandi.count !== 1) {
          return NextResponse.json(
            { error: 'Bu QR kod eskirgan yoki allaqachon ishlatilgan.' },
            { status: 400, headers: ILOVA_ROBOTS_SARLAVHA },
          )
        }
        return NextResponse.json({ success: true }, { headers: ILOVA_ROBOTS_SARLAVHA })
      }

      const kalit = `${ip}_${dbUser.id}`
      const ruxsat = await chekloqniTekshir('ilova_qr_tasdiq', kalit)
      if (!ruxsat.ok) {
        return NextResponse.json(
          { error: 'Juda ko‘p noto‘g‘ri urinish. Birozdan keyin urinib ko‘ring.' },
          { status: 429, headers: ILOVA_ROBOTS_SARLAVHA },
        )
      }

      const kod = String(tana.kod || '').replace(/\D/g, '').trim()
      if (!/^\d{6}$/.test(kod)) {
        return NextResponse.json({ error: '6 xonali kodni kiriting.' }, { status: 400, headers: ILOVA_ROBOTS_SARLAVHA })
      }

      const hozir = new Date()
      const nomzod = await prisma.ilovaKirishKod.findFirst({
        where: { turi: 'qr', kod, holat: 'kutilmoqda', tugashVaqti: { gt: hozir } },
        orderBy: { createdAt: 'desc' },
        select: { id: true },
      })
      if (!nomzod) {
        await urinishniQayd('ilova_qr_tasdiq', kalit)
        return NextResponse.json(
          { error: 'Kod topilmadi yoki muddati tugagan. Kompyuterda QR kodni yangilang.' },
          { status: 400, headers: ILOVA_ROBOTS_SARLAVHA },
        )
      }

      const tasdiq = await prisma.ilovaKirishKod.updateMany({
        where: { id: nomzod.id, holat: 'kutilmoqda' },
        data: { holat: 'tasdiqlangan', userId: dbUser.id },
      })
      if (tasdiq.count !== 1) {
        return NextResponse.json(
          { error: 'Kod allaqachon ishlatilgan.' },
          { status: 400, headers: ILOVA_ROBOTS_SARLAVHA },
        )
      }
      return NextResponse.json({ success: true }, { headers: ILOVA_ROBOTS_SARLAVHA })
    }

    return NextResponse.json({ error: 'Noma’lum amal' }, { status: 400, headers: ILOVA_ROBOTS_SARLAVHA })
  } catch (e) {
    console.error('[ilova auth POST]', e)
    return NextResponse.json({ error: 'Server xatosi' }, { status: 500, headers: ILOVA_ROBOTS_SARLAVHA })
  }
}
