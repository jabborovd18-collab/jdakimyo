// app/api/ilova/kurs/auth/route.js
// /ilova/kurs PWA uchun 3 ta yordamchi auth oqimi:
// 1) Telegram orqali kirish / avtomatik hisob ochish (tg_boshla + polling)
// 2) Email 6-xonali bir martalik kod (Google bilan kirganlar uchun ham)
// 3) Ilova ichida ro'yxatdan o'tish
import { NextResponse } from 'next/server'
import { randomBytes, randomInt } from 'node:crypto'
import bcrypt from 'bcryptjs'
import { ilovaSessiyaOl } from '@/lib/ilova-sessiya'
import { issueMobileToken, MOBILE_TOKEN_MAX_AGE } from '@/lib/mobile-auth'
import { prisma } from '@/lib/prisma'
import { soravchiIp, chekloqniTekshir, urinishniQayd } from '@/lib/ip-cheklov'
import { emailniTekshir } from '@/lib/auth-tekshiruv'
import { pochtaSozlanganmi, xatYubor } from '@/lib/pochta'
import { ILOVA_ROBOTS_SARLAVHA } from '@/lib/ilova-kurs'
import { botUsernameOl, ilovaRoyxatdanOt, ilovaTokenniAlmashtir } from '@/lib/ilova-kurs-auth'
import { vaqtBoyichaTeng } from '@/lib/xavfsiz'
import { tezlikOshdimi, tezlikOshdimiDb } from '@/lib/tezlik-cheklov'

function qurilmaQisqacha(request, ip) {
  const ua = String(request.headers.get('user-agent') || '')
  let os = 'Noma’lum qurilma'
  if (/Windows/i.test(ua)) os = 'Windows'
  else if (/Android/i.test(ua)) os = 'Android'
  else if (/iPhone|iPad/i.test(ua)) os = 'iPhone/iPad'
  else if (/Mac OS/i.test(ua)) os = 'Mac'
  else if (/Linux/i.test(ua)) os = 'Linux'
  let br = ''
  if (/Edg\//i.test(ua)) br = 'Edge'
  else if (/Chrome\//i.test(ua)) br = 'Chrome'
  else if (/Safari\//i.test(ua)) br = 'Safari'
  else if (/Firefox\//i.test(ua)) br = 'Firefox'
  const maskIp = ip && ip !== 'noma’lum' ? String(ip).split(',')[0].trim().replace(/(\d+)\.(\d+)$/, '**.$2') : ''
  return [br ? `${br} (${os})` : os, maskIp].filter(Boolean).join(' · ').slice(0, 120)
}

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
  try {
    const ip = soravchiIp(request)
    if (ip) {
      const cheklov = tezlikOshdimi(`ilova-auth-poll:${ip}`, [
        { soni: 120, oynaMs: 60_000, xabar: 'Juda ko‘p so‘rov — biroz kuting.' },
      ])
      if (cheklov) {
        return NextResponse.json({ error: cheklov }, { status: 429, headers: ILOVA_ROBOTS_SARLAVHA })
      }
    }
    const token = new URL(request.url).searchParams.get('token')?.trim() || ''
    if (token.length < 10 || token.length > 128) {
      return NextResponse.json({ error: 'Token noto‘g‘ri' }, { status: 400, headers: ILOVA_ROBOTS_SARLAVHA })
    }

    const yozuv = await prisma.ilovaKirishKod.findFirst({
      where: { token, turi: { in: ['telegram', 'qr'] } },
      select: { holat: true, tugashVaqti: true, tgUsername: true, tgIsm: true },
    })

    if (!yozuv) {
      return NextResponse.json({ holat: 'topilmadi' }, { headers: ILOVA_ROBOTS_SARLAVHA })
    }
    if (yozuv.tugashVaqti <= new Date() && (yozuv.holat === 'kutilmoqda' || yozuv.holat === 'tasdiqlangan')) {
      return NextResponse.json({ holat: 'muddati_tugagan' }, { headers: ILOVA_ROBOTS_SARLAVHA })
    }

    return NextResponse.json(
      { holat: yozuv.holat, tgUsername: yozuv.tgUsername || null, qurilma: yozuv.tgIsm || null },
      { headers: ILOVA_ROBOTS_SARLAVHA },
    )
  } catch (e) {
    console.error('[ilova auth GET]', e)
    return NextResponse.json({ error: 'Server xatosi' }, { status: 500, headers: ILOVA_ROBOTS_SARLAVHA })
  }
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
      if (tozaEmail.endsWith('@telegram.jdakimyo.uz')) {
        return NextResponse.json(
          { error: 'Telegram orqali ochilgan hisoblar uchun «Telegram orqali» kirish tugmasidan foydalaning.' },
          { status: 400, headers: ILOVA_ROBOTS_SARLAVHA },
        )
      }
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
        // Email mavjud-mavjud emasligini tashqi kuzatuvchiga sezdirmaslik uchun bir xil formatli token qaytaramiz
        const soxtaToken = randomBytes(16).toString('hex')
        return NextResponse.json(
          {
            success: true,
            token: soxtaToken,
            xabar: 'Agar ushbu email tizimda mavjud bo‘lsa, 6 xonali tasdiqlash kodi yuborildi.',
          },
          { status: 200, headers: ILOVA_ROBOTS_SARLAVHA },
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

      return NextResponse.json(
        {
          success: true,
          token,
          xabar: 'Agar ushbu email tizimda mavjud bo‘lsa, 6 xonali tasdiqlash kodi yuborildi.',
        },
        { headers: ILOVA_ROBOTS_SARLAVHA }
      )
    }

    if (amal === 'email_kod_tekshir') {
      if (ip) {
        const cheklov = await tezlikOshdimiDb(
          `ilova-email-tekshir:${ip}`,
          [{ soni: 20, oynaMs: 60_000, xabar: 'Juda ko‘p urinish — birozdan keyin urinib ko‘ring.' }],
          prisma,
        )
        if (cheklov) {
          return NextResponse.json({ error: cheklov }, { status: 429, headers: ILOVA_ROBOTS_SARLAVHA })
        }
      }
      const token = String(tana.token || '').trim()
      const kod = String(tana.kod || '').trim()
      if (!token || !/^\d{6}$/.test(kod)) {
        return NextResponse.json({ error: '6 xonali kodni kiriting.' }, { status: 400, headers: ILOVA_ROBOTS_SARLAVHA })
      }

      const UMUMIY_KOD_XATO = 'Kod noto‘g‘ri yoki muddati tugagan. Yangi kod oling.'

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
          { error: UMUMIY_KOD_XATO },
          { status: 400, headers: ILOVA_ROBOTS_SARLAVHA },
        )
      }

      const yozuv = await prisma.ilovaKirishKod.findUnique({
        where: { token },
        select: { id: true, kod: true, urinish: true, email: true, userId: true, holat: true, tugashVaqti: true },
      })
      if (!yozuv || yozuv.holat !== 'kutilmoqda' || yozuv.tugashVaqti <= new Date() || !vaqtBoyichaTeng(yozuv.kod, kod)) {
        if (yozuv && yozuv.urinish >= 5 && yozuv.holat === 'kutilmoqda') {
          await prisma.ilovaKirishKod.updateMany({
            where: { id: yozuv.id, holat: 'kutilmoqda' },
            data: { holat: 'bekor' },
          })
        }
        return NextResponse.json({ error: UMUMIY_KOD_XATO }, { status: 400, headers: ILOVA_ROBOTS_SARLAVHA })
      }

      const tasdiq = await prisma.ilovaKirishKod.updateMany({
        where: { id: yozuv.id, holat: 'kutilmoqda', tugashVaqti: { gt: new Date() } },
        data: { holat: 'tasdiqlangan' },
      })
      if (tasdiq.count !== 1) {
        return NextResponse.json({ error: 'Kod allaqachon ishlatilgan.' }, { status: 409, headers: ILOVA_ROBOTS_SARLAVHA })
      }
      if (yozuv.userId) {
        // Faqat hali tasdiqlanmagan hisobda (emailVerified === null) parolni rotatsiya qilamiz —
        // allaqachon tasdiqlangan hisoblarda ortiqcha bcrypt yuki bo'lmaydi, xato esa yutilmaydi.
        const hisob = await prisma.user.findUnique({
          where: { id: yozuv.userId },
          select: { emailVerified: true },
        })
        if (hisob && !hisob.emailVerified) {
          const yangiParolXesh = await bcrypt.hash(randomBytes(24).toString('hex'), 10)
          await prisma.user.updateMany({
            where: { id: yozuv.userId, emailVerified: null },
            data: { emailVerified: new Date(), password: yangiParolXesh },
          })
        }
      }
      return NextResponse.json(
        {
          success: true,
          token,
          xabar: 'Email tasdiqlandi.',
        },
        { headers: ILOVA_ROBOTS_SARLAVHA }
      )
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
          tgIsm: qurilmaQisqacha(request, ip),
          tugashVaqti,
        },
      })

      return NextResponse.json(
        { success: true, token, kod, tugashVaqti: tugashVaqti.toISOString() },
        { headers: ILOVA_ROBOTS_SARLAVHA },
      )
    }

    if (amal === 'mobil_token_ol') {
      if (ip) {
        const cheklov = await tezlikOshdimiDb(
          `ilova-mobil-token:${ip}`,
          [{ soni: 20, oynaMs: 60_000, xabar: 'Juda ko‘p so‘rov — biroz kuting.' }],
          prisma,
        )
        if (cheklov) {
          return NextResponse.json({ error: cheklov }, { status: 429, headers: ILOVA_ROBOTS_SARLAVHA })
        }
      }
      const kirishToken = String(tana.token || '').trim()
      if (kirishToken.length < 10 || kirishToken.length > 128) {
        return NextResponse.json({ error: 'Kirish tokeni noto‘g‘ri.' }, { status: 400, headers: ILOVA_ROBOTS_SARLAVHA })
      }

      // Bir martalik tasdiqlangan kodni atomar band qilib, mobil Bearer JWT ga almashtiramiz
      const tasdiqUser = await ilovaTokenniAlmashtir(kirishToken)
      if (!tasdiqUser) {
        return NextResponse.json(
          { error: 'Kirish kodi tasdiqlanmagan, muddati tugagan yoki allaqachon ishlatilgan.' },
          { status: 401, headers: ILOVA_ROBOTS_SARLAVHA },
        )
      }

      const toliqUser = await prisma.user.findUnique({
        where: { id: tasdiqUser.id },
        select: {
          id: true,
          userId: true,
          username: true,
          email: true,
          fullName: true,
          avatar: true,
          role: true,
          password: true,
          isBanned: true,
        },
      })
      if (!toliqUser || toliqUser.isBanned) {
        return NextResponse.json(
          { error: 'Hisobingiz faol emas.' },
          { status: 403, headers: ILOVA_ROBOTS_SARLAVHA },
        )
      }

      const bearerToken = await issueMobileToken(toliqUser)
      return NextResponse.json(
        {
          success: true,
          token: bearerToken,
          expiresIn: MOBILE_TOKEN_MAX_AGE,
          user: {
            id: toliqUser.id,
            userId: toliqUser.userId,
            username: toliqUser.username,
            fullName: toliqUser.fullName,
            email: toliqUser.email,
            avatar: toliqUser.avatar,
            role: toliqUser.role,
          },
        },
        { headers: ILOVA_ROBOTS_SARLAVHA },
      )
    }

    if (amal === 'qr_tasdiqla' || amal === 'qr_kod_tasdiqla') {
      const session = await ilovaSessiyaOl(request)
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
        where: { id: nomzod.id, holat: 'kutilmoqda', tugashVaqti: { gt: new Date() } },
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
