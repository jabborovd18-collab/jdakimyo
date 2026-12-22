// app/api/auth/register/route.js
import { NextResponse } from 'next/server'
import { randomInt } from 'node:crypto'
import { prisma } from '@/lib/prisma'
import bcrypt from 'bcryptjs'
import { SELF_REGISTER_ROLES, DEFAULT_ROLE } from '@/lib/roles'
import { kodYuboroq } from '@/lib/email-tasdiq'
import {
  emailniTekshir,
  parolniTekshir,
  tozaIsmTekshir,
  usernameTekshir,
} from '@/lib/auth-tekshiruv'
import { soravchiIp, chekloqniTekshir, urinishniQayd, kutishMatni } from '@/lib/ip-cheklov'

function generateUserId() {
  return String(randomInt(100000000, 1000000000))
}

export async function POST(request) {
  try {
    // IP CHEKLOVI eng boshida: bitta kompyuterdan istalgancha hisob
    // ochish mumkin edi va har biri tasdiqlash xatini yuborardi.
    // Tekshiruv bazaga tegishdan oldin turadi — to'silgan skript
    // ortiqcha so'rov qildirmasin.
    const ip = soravchiIp(request)
    const cheklov = await chekloqniTekshir('royxat', ip)
    if (!cheklov.ok) {
      return NextResponse.json(
        {
          error: `Bu tarmoqdan juda ko'p hisob ochildi. ${kutishMatni(cheklov.kutish)}dan keyin urinib ko'ring.`,
        },
        { status: 429 }
      )
    }

    const body = await request.json().catch(() => null)
    if (!body || typeof body !== 'object') {
      return NextResponse.json(
        { error: "So'rov ma'lumotlari noto'g'ri" },
        { status: 400 }
      )
    }

    const { password, role } = body

    const ismTek = tozaIsmTekshir(body.fullName, 100)
    if (!ismTek.ok) {
      return NextResponse.json({ error: ismTek.xato }, { status: 400 })
    }
    const fullName = ismTek.qiymat

    const emailHolati = emailniTekshir(body.email)
    if (!emailHolati.ok) {
      return NextResponse.json({ error: emailHolati.xato }, { status: 400 })
    }
    const email = emailHolati.email

    const userTek = usernameTekshir(body.username)
    if (!userTek.ok) {
      return NextResponse.json({ error: userTek.xato }, { status: 400 })
    }
    const username = userTek.qiymat

    const parolTek = parolniTekshir(password)
    if (!parolTek.ok) {
      return NextResponse.json({ error: parolTek.xato }, { status: 400 })
    }

    const university = typeof body.university === 'string' ? body.university.trim() : ''

    // Enumeratsiyaga qarshi dublikat tekshiruv tezlik cheklovi (YUQORI #12)
    const tekshirCheklov = await chekloqniTekshir('royxat_tekshir', ip)
    if (!tekshirCheklov.ok) {
      return NextResponse.json(
        { error: `Juda ko'p tekshiruv urinishi. ${kutishMatni(tekshirCheklov.kutish)}dan keyin urinib ko'ring.` },
        { status: 429 }
      )
    }

    // Username tekshirish (registrni hisobga olmagan holda)
    const existingUsername = await prisma.user.findFirst({
      where: { username: { equals: username, mode: 'insensitive' } },
      select: { id: true },
    })

    if (existingUsername) {
      await urinishniQayd('royxat_tekshir', ip)
      return NextResponse.json(
        { error: 'Bu username band' },
        { status: 400 }
      )
    }

    // Email tekshirish (registrni hisobga olmagan holda)
    const existingEmail = await prisma.user.findFirst({
      where: { email: { equals: email, mode: 'insensitive' } },
      select: { id: true },
    })

    if (existingEmail) {
      await urinishniQayd('royxat_tekshir', ip)
      return NextResponse.json(
        { error: "Bu email allaqachon ro'yxatdan o'tgan" },
        { status: 400 }
      )
    }

    // Parolni hash qilish (yagona 12 cost)
    const hashedPassword = await bcrypt.hash(password, 12)

    // 9 xonalik unique userId yaratish (kripto randomInt + cheksiz sikldan himoyalangan)
    let userId = generateUserId()
    let isUnique = false
    for (let urinish = 0; urinish < 20 && !isUnique; urinish++) {
      const existing = await prisma.user.findUnique({ where: { userId }, select: { id: true } })
      if (!existing) {
        isUnique = true
      } else {
        userId = generateUserId()
      }
    }

    // Ro'yxatdan o'tishda faqat akademik rollarga ruxsat beriladi.
    const safeRole = SELF_REGISTER_ROLES.includes(role) ? role : DEFAULT_ROLE

    // Foydalanuvchini yaratish (parallel P2002 to'qnashuvidan himoya bilan)
    let user = null
    for (let urinish = 0; urinish < 4; urinish++) {
      try {
        user = await prisma.user.create({
          data: {
            userId,
            username,
            email,
            password: hashedPassword,
            parolOrnatilgan: true,
            fullName,
            role: safeRole,
            university: university ? university.slice(0, 120) : null,
          }
        })
        break
      } catch (err) {
        if (err?.code !== 'P2002') throw err
        const nishon = Array.isArray(err.meta?.target) ? err.meta.target.join(',') : String(err.meta?.target || '')
        if (nishon.includes('username')) {
          return NextResponse.json({ error: 'Bu username band' }, { status: 400 })
        }
        if (nishon.includes('email')) {
          return NextResponse.json({ error: "Bu email allaqachon ro'yxatdan o'tgan" }, { status: 400 })
        }
        if (urinish === 3) throw err
        userId = generateUserId()
      }
    }

    // Sanoq AYNAN shu yerda — hisob yaratilgandan keyin. Forma
    // xatolari (band username, qisqa parol) sanalmaydi: aks holda
    // bir-ikki marta adashgan odam o'z kvotasini yeb qo'yardi,
    // holbuki xat ham, hisob ham yaratilmagan edi.
    await urinishniQayd('royxat', ip)

    // Tasdiqlash kodini yuboramiz. Xat ketmasa ham RO'YXATDAN O'TISH
    // BEKOR BO'LMAYDI: hisob yaratilgan, odam keyin kodni qayta
    // so'rashi mumkin. Aks holda pochta xizmati bir daqiqaga
    // to'xtaganda ro'yxatdan o'tish butunlay ishlamay qolardi.
    const pochta = await kodYuboroq(user)

    return NextResponse.json({
      success: true,
      // Sahifa shu bo'yicha "kodni kiriting" oynasiga o'tadi
      tasdiqKerak: true,
      xatYuborildi: pochta.yuborildi,
      // Yuborilmasa sababini yashirmaymiz — odam nima qilishini bilsin
      xatXatosi: pochta.yuborildi ? null : pochta.sabab,
      user: {
        userId: user.userId,
        username: user.username,
        email: user.email,
        fullName: user.fullName,
      }
    })

  } catch (error) {
    console.error('Register error:', error)
    return NextResponse.json(
      { error: 'Ro\'yxatdan o\'tishda xatolik yuz berdi' },
      { status: 500 }
    )
  }
}