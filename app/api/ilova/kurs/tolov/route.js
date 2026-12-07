// app/api/ilova/kurs/tolov/route.js
// O'quvchi uchun karta + noyob dumli summa orqali to'lov yaratish, chek skrinshotini yuklash
// va joriy to'lov holatlarini olish (YaTT ochilgach Payme/Click ham shu Tolov modeliga tushadi).
import { createHash } from 'node:crypto'
import { NextResponse } from 'next/server'
import { del, put } from '@vercel/blob'
import { ilovaSessiyaOl } from '@/lib/ilova-sessiya'
import { prisma } from '@/lib/prisma'
import { ILOVA_ROBOTS_SARLAVHA } from '@/lib/ilova-kurs'
import {
  chekRasmImzola,
  chekSkrinshotiniOqi,
  noyobSummaTop,
  superadminlargaTolovYubor,
  tranzaksiyaKodYarat,
} from '@/lib/ilova-tolov'
import { r2ImzolanganHavola, r2KonfigOl, r2ObyektniOchir } from '@/lib/ilova-video'
import { rasmSehrliBaytTuri } from '@/lib/xavfsiz'
import { tezlikOshdimiDb } from '@/lib/tezlik-cheklov'

export const dynamic = 'force-dynamic'

const CHEK_TEZLIK_QOIDASI = [
  { soni: 5, oynaMs: 60_000, xabar: 'Juda tez chek yuklayapsiz — 1 daqiqa kuting.' },
  { soni: 20, oynaMs: 3_600_000, xabar: 'Soatlik chek yuklash chegarasiga yetdingiz.' },
]

const MAX_CHEK_BYTES = 6 * 1024 * 1024
const MIME_EXT = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
}

async function chekSaqlashgaYuklash(kalit, buffer, mime) {
  const r2 = r2KonfigOl()
  if (r2.tayyor) {
    const putUrl = r2ImzolanganHavola({
      method: 'PUT',
      kalit,
      muddatSoniya: 300,
      konfig: r2,
      contentType: mime,
      contentLength: buffer.length,
    })
    const res = await fetch(putUrl, {
      method: 'PUT',
      headers: {
        'Content-Type': mime,
        'Content-Length': String(buffer.length),
      },
      body: buffer,
      signal: AbortSignal.timeout(15000),
    })
    if (res.ok) {
      return `r2://${kalit}`
    }
  }
  for (let urinish = 0; urinish < 2; urinish += 1) {
    try {
      const blob = await put(kalit, buffer, {
        access: 'public',
        addRandomSuffix: true,
        contentType: mime,
      })
      return blob.url
    } catch (e) {
      if (urinish === 0) {
        await new Promise((r) => setTimeout(r, 800))
        continue
      }
      throw e
    }
  }
  throw new Error('Chek yuklashda xatolik')
}

export async function GET(request) {
  try {
    const session = await ilovaSessiyaOl(request)
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Kirish talab qilinadi' }, { status: 401, headers: ILOVA_ROBOTS_SARLAVHA })
    }

    const [dbUser, sozlama, tolovlar] = await Promise.all([
      prisma.user.findUnique({ where: { id: session.user.id }, select: { isBanned: true } }),
      prisma.ilovaSozlama.findUnique({
        where: { id: 'asosiy' },
        select: {
          tolovKartaRaqam: true,
          tolovKartaEgasi: true,
          tolovIzoh: true,
          tgAloqaUrl: true,
        },
      }),
      prisma.tolov.findMany({
        where: { userId: session.user.id },
        orderBy: { createdAt: 'desc' },
        take: 15,
        select: {
          id: true,
          kursId: true,
          summa: true,
          noyobSumma: true,
          tranzaksiyaId: true,
          chekRasmUrl: true,
          holat: true,
          manba: true,
          adminIzoh: true,
          tasdiqlanganAt: true,
          createdAt: true,
          kurs: { select: { id: true, nomi: true, slug: true } },
        },
      }),
    ])
    if (!dbUser || dbUser.isBanned) {
      return NextResponse.json({ error: 'Hisob faol emas.' }, { status: 403, headers: ILOVA_ROBOTS_SARLAVHA })
    }

    return NextResponse.json(
      {
        success: true,
        karta: sozlama || {
          tolovKartaRaqam: null,
          tolovKartaEgasi: null,
          tolovIzoh: null,
          tgAloqaUrl: null,
        },
        tolovlar: tolovlar.map((t) => ({ ...t, chekRasmUrl: chekRasmImzola(t.chekRasmUrl) })),
      },
      { headers: ILOVA_ROBOTS_SARLAVHA },
    )
  } catch (e) {
    console.error('[ilova tolov GET]', e)
    return NextResponse.json({ error: 'Ma’lumot olishda xatolik' }, { status: 500, headers: ILOVA_ROBOTS_SARLAVHA })
  }
}

export async function POST(request) {
  try {
    const session = await ilovaSessiyaOl(request)
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Avval tizimga kiring.' }, { status: 401, headers: ILOVA_ROBOTS_SARLAVHA })
    }

    const user = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: { id: true, username: true, fullName: true, isBanned: true },
    })
    if (!user || user.isBanned) {
      return NextResponse.json({ error: 'Hisob faol emas.' }, { status: 403, headers: ILOVA_ROBOTS_SARLAVHA })
    }

    const contentType = request.headers.get('content-type') || ''

    // 1. Chek skrinshotini yuklash (multipart/form-data)
    if (contentType.includes('multipart/form-data')) {
      const cheklov = await tezlikOshdimiDb(`tolov-chek:${user.id}`, CHEK_TEZLIK_QOIDASI, prisma)
      if (cheklov) {
        return NextResponse.json({ error: cheklov }, { status: 429, headers: ILOVA_ROBOTS_SARLAVHA })
      }
      const fd = await request.formData().catch(() => null)
      if (!fd) {
        return NextResponse.json({ error: 'Yuklash ma’lumotlari buzilgan.' }, { status: 400, headers: ILOVA_ROBOTS_SARLAVHA })
      }
      const tolovId = String(fd.get('tolovId') || '').trim()
      const file = fd.get('file')

      if (!tolovId || !file || typeof file === 'string') {
        return NextResponse.json({ error: 'To‘lov ID va chek rasmini yuboring.' }, { status: 400, headers: ILOVA_ROBOTS_SARLAVHA })
      }

      const tolov = await prisma.tolov.findUnique({
        where: { id: tolovId },
        include: { kurs: { select: { id: true, nomi: true } } },
      })
      if (!tolov || tolov.userId !== user.id) {
        return NextResponse.json({ error: 'To‘lov topilmadi.' }, { status: 404, headers: ILOVA_ROBOTS_SARLAVHA })
      }
      if (tolov.holat !== 'kutilmoqda') {
        return NextResponse.json({ error: 'Bu to‘lov allaqachon ko‘rib chiqilgan.' }, { status: 400, headers: ILOVA_ROBOTS_SARLAVHA })
      }
      const oldingiYuklash = Number(tolov.aiTahlil?.yuklashSoni || (tolov.chekRasmUrl ? 1 : 0))
      if (oldingiYuklash >= 2) {
        return NextResponse.json(
          { error: 'Bu to‘lovga chek maksimal 2 marta yuklanadi. Zarur bo‘lsa admin bilan bog‘laning.' },
          { status: 429, headers: ILOVA_ROBOTS_SARLAVHA },
        )
      }
      if (file.size <= 0 || file.size > MAX_CHEK_BYTES) {
        return NextResponse.json({ error: 'Chek rasmi 6 MB dan oshmasligi kerak.' }, { status: 400, headers: ILOVA_ROBOTS_SARLAVHA })
      }

      const buffer = Buffer.from(await file.arrayBuffer())
      const mime = rasmSehrliBaytTuri(buffer)
      const ext = mime ? MIME_EXT[mime] : null
      if (!ext) {
        return NextResponse.json({ error: 'Faqat haqiqiy JPG, PNG, WEBP yoki GIF rasm yuklang.' }, { status: 400, headers: ILOVA_ROBOTS_SARLAVHA })
      }

      const chekHash = createHash('sha256').update(buffer).digest('hex')
      const dublikatChek = await prisma.tolov.findFirst({
        where: {
          chekHash,
          holat: { in: ['kutilmoqda', 'tasdiqlandi'] },
          id: { not: tolov.id },
        },
        select: { id: true },
      })
      if (dublikatChek) {
        return NextResponse.json(
          { error: 'Ushbu chek skrinshoti allaqachon boshqa to‘lovda ishlatilgan.' },
          { status: 409, headers: ILOVA_ROBOTS_SARLAVHA },
        )
      }

      const yangiChekUrl = await chekSaqlashgaYuklash(`ilova-kurs/cheklar/${user.id}_${Date.now()}.${ext}`, buffer, mime)

      const sozlama = await prisma.ilovaSozlama.findUnique({
        where: { id: 'asosiy' },
        select: { tolovKartaRaqam: true },
      })

      const tahlilRaw = await chekSkrinshotiniOqi({
        buffer,
        mimeType: mime,
        kutilganSumma: tolov.noyobSumma,
        kartaRaqam: sozlama?.tolovKartaRaqam || '',
      })

      const saqlandi = await prisma.$transaction(async (tx) => {
        const joriy = await tx.tolov.findUnique({
          where: { id: tolov.id },
          select: { holat: true, aiTahlil: true, chekRasmUrl: true },
        })
        if (!joriy || joriy.holat !== 'kutilmoqda') return { sabab: 'holat' }
        const hozirgiSoni = Number(joriy.aiTahlil?.yuklashSoni || (joriy.chekRasmUrl ? 1 : 0))
        if (hozirgiSoni >= 2) return { sabab: 'limit' }
        const tahlil = {
          ...(tahlilRaw || {}),
          yuklashSoni: hozirgiSoni + 1,
        }
        await tx.tolov.update({
          where: { id: tolov.id },
          data: {
            chekRasmUrl: yangiChekUrl,
            chekHash,
            aiTahlil: tahlil,
          },
        })
        return { ok: true, tahlil }
      })
      if (!saqlandi?.ok) {
        if (yangiChekUrl.startsWith('r2://')) {
          await r2ObyektniOchir(yangiChekUrl.slice(5)).catch(() => {})
        }
        const status = saqlandi?.sabab === 'limit' ? 429 : 409
        const msg =
          saqlandi?.sabab === 'limit'
            ? 'Bu to‘lovga chek maksimal 2 marta yuklanadi.'
            : 'To‘lov holati parallel ravishda o‘zgartirilgan.'
        return NextResponse.json({ error: msg }, { status, headers: ILOVA_ROBOTS_SARLAVHA })
      }
      const tahlil = saqlandi.tahlil
      if (tolov.chekRasmUrl && tolov.chekRasmUrl !== yangiChekUrl) {
        if (tolov.chekRasmUrl.startsWith('r2://')) {
          await r2ObyektniOchir(tolov.chekRasmUrl.slice(5)).catch(() => {})
        } else if (tolov.chekRasmUrl.startsWith('https://')) {
          await del(tolov.chekRasmUrl).catch(() => {})
        }
      }
      const yangilangan = { ...tolov, chekRasmUrl: yangiChekUrl, aiTahlil: tahlil }

      const tgNatija = await superadminlargaTolovYubor({
        tolov: yangilangan,
        user,
        kurs: yangilangan.kurs,
      }).catch(() => ({ yuborildi: 0 }))

      return NextResponse.json(
        {
          success: true,
          tolov: {
            id: yangilangan.id,
            holat: yangilangan.holat,
            noyobSumma: yangilangan.noyobSumma,
            tranzaksiyaId: yangilangan.tranzaksiyaId,
            chekRasmUrl: chekRasmImzola(yangilangan.chekRasmUrl),
          },
          xabar:
            tgNatija.yuborildi > 0
              ? 'Chekingiz tekshiruvga yuborildi! Tez orada tasdiqlanib darslar ochiladi.'
              : 'Chekingiz saqlandi! Ustoz tekshirgach darslar ochiladi.',
        },
        { headers: ILOVA_ROBOTS_SARLAVHA },
      )
    }

    // 2. Yangi noyob summali to'lov buyurtmasi yaratish
    const body = await request.json().catch(() => ({}))
    const kursId = String(body.kursId || '').trim()
    if (!kursId) {
      return NextResponse.json({ error: 'Kurs tanlanmagan.' }, { status: 400, headers: ILOVA_ROBOTS_SARLAVHA })
    }

    const [kurs, sozlama] = await Promise.all([
      prisma.kurs.findUnique({ where: { id: kursId } }),
      prisma.ilovaSozlama.findUnique({ where: { id: 'asosiy' } }),
    ])

    if (!kurs || !kurs.faol) {
      return NextResponse.json({ error: 'Kurs topilmadi.' }, { status: 404, headers: ILOVA_ROBOTS_SARLAVHA })
    }
    if (!sozlama?.tolovKartaRaqam) {
      return NextResponse.json(
        { error: 'Karta raqami hali sozlanmagan. Admin bilan bog‘laning.' },
        { status: 400, headers: ILOVA_ROBOTS_SARLAVHA },
      )
    }

    const asosiySumma = kurs.narxSom != null ? Number(kurs.narxSom) : 150000
    if (!Number.isFinite(asosiySumma) || asosiySumma <= 0) {
      return NextResponse.json(
        { error: 'Bu bo‘lim bepul yoki ichki choraklari orqali ochiladi.' },
        { status: 400, headers: ILOVA_ROBOTS_SARLAVHA },
      )
    }

    // Agar foydalanuvchida shu kurs bo'yicha cheksiz kutilayotgan to'lov bo'lsa, shuni qayta beramiz
    const mavjudKutilmoqda = await prisma.tolov.findFirst({
      where: {
        userId: user.id,
        kursId: kurs.id,
        holat: 'kutilmoqda',
        chekRasmUrl: null,
        createdAt: { gte: new Date(Date.now() - 2 * 60 * 60 * 1000) },
      },
      orderBy: { createdAt: 'desc' },
    })

    let tolov = mavjudKutilmoqda
    for (let ur = 0; ur < 5 && !tolov; ur += 1) {
      try {
        tolov = await prisma.tolov.create({
          data: {
            userId: user.id,
            kursId: kurs.id,
            summa: asosiySumma,
            noyobSumma: await noyobSummaTop(asosiySumma),
            tranzaksiyaId: tranzaksiyaKodYarat(),
            holat: 'kutilmoqda',
            manba: 'karta_chek',
          },
        })
      } catch (err) {
        if (err?.code === 'P2002' && ur < 4) continue
        throw err
      }
    }

    return NextResponse.json(
      {
        success: true,
        tolov: {
          id: tolov.id,
          kursId: tolov.kursId,
          kursNomi: kurs.nomi,
          summa: tolov.summa,
          noyobSumma: tolov.noyobSumma,
          tranzaksiyaId: tolov.tranzaksiyaId,
          holat: tolov.holat,
          obunaKun: kurs.obunaKun,
        },
        karta: {
          tolovKartaRaqam: sozlama.tolovKartaRaqam,
          tolovKartaEgasi: sozlama.tolovKartaEgasi || null,
          tolovIzoh: sozlama.tolovIzoh || null,
        },
      },
      { headers: ILOVA_ROBOTS_SARLAVHA },
    )
  } catch (e) {
    console.error('[ilova tolov POST]', e)
    return NextResponse.json({ error: 'To‘lov yaratishda xatolik.' }, { status: 500, headers: ILOVA_ROBOTS_SARLAVHA })
  }
}
