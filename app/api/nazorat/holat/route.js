import { prisma } from '@/lib/prisma'
import { soravchiIp } from '@/lib/ip-cheklov'
import { tezlikOshdimi } from '@/lib/tezlik-cheklov'
import {
  NAZORAT_KUN_MS,
  NAZORAT_ROBOTS_SARLAVHA,
  NAZORAT_SLUG,
  mijozNatijasiniTuz,
  mijozSavollariniTuz,
  nazoratBankiniOqi,
  nazoratJavoblarniTekshir,
  nazoratSozlamalari,
  nazoratTokenniOch,
  nazoratniBahola,
} from '@/lib/nazorat-test'

export const dynamic = 'force-dynamic'

const HOLAT_OQISH_QOIDASI = [
  { soni: 60, oynaMs: 60_000, xabar: 'So‘rovlar soni oshib ketdi — biroz kuting.' },
]

const HOLAT_SAQLASH_QOIDASI = [
  { soni: 120, oynaMs: 60_000, xabar: 'Javoblarni saqlash so‘rovlari ko‘payib ketdi — biroz kuting.' },
]

function jsonJavob(data, status = 200) {
  return Response.json(data, {
    status,
    headers: NAZORAT_ROBOTS_SARLAVHA,
  })
}

function tokenniOl(request) {
  const headerToken = request.headers.get('x-nazorat-token')
  if (headerToken) return headerToken.trim()
  const auth = request.headers.get('authorization')
  if (auth?.startsWith('Bearer ')) return auth.slice(7).trim()
  return new URL(request.url).searchParams.get('token')?.trim() || ''
}

export async function GET(request) {
  const ip = soravchiIp(request)
  const tezlikXato = tezlikOshdimi(`nazorat:holat-get:${ip || 'umumiy'}`, HOLAT_OQISH_QOIDASI)
  if (tezlikXato) {
    return jsonJavob({ error: tezlikXato }, 429)
  }

  const kalit = nazoratTokenniOch(tokenniOl(request))
  if (!kalit) {
    return jsonJavob({ error: 'Urinish kaliti yaroqsiz.' }, 400)
  }

  const urinish = await prisma.nazoratUrinish.findFirst({
    where: { id: kalit.urinishId, nazoratSlug: NAZORAT_SLUG },
  })
  if (!urinish) {
    return jsonJavob({ error: 'Urinish topilmadi.' }, 404)
  }

  const bank = nazoratBankiniOqi()
  const jamiSavollar = bank.savollar.length
  const { otishMin, kunlikUrinish, tgHavola } = nazoratSozlamalari(process.env, jamiSavollar)

  if (urinish.holat === 'yakunlandi') {
    const baho = nazoratniBahola({
      bankSavollar: bank.savollar,
      savolTartibi: urinish.savolTartibi,
      variantTartibi: urinish.variantTartibi,
      javoblar: urinish.javoblar,
      otishMin,
    })
    if (!baho) {
      return jsonJavob({ error: 'Urinish ma’lumotlarini o‘qib bo‘lmadi.' }, 500)
    }

    // Qolgan urinish faqat ism limitidan hisoblanadi (CGNAT/Wi-Fi boshqa o'quvchilarga ta'sir qilmasin)
    const chegaraVaqti = new Date(Date.now() - NAZORAT_KUN_MS)
    const ismSoni = await prisma.nazoratUrinish.count({
      where: {
        nazoratSlug: NAZORAT_SLUG,
        ismKaliti: urinish.ismKaliti,
        boshlanganVaqt: { gte: chegaraVaqti },
      },
    })
    const qolganUrinish = Math.max(0, kunlikUrinish - ismSoni)

    return jsonJavob({
      holat: 'yakunlandi',
      natija: mijozNatijasiniTuz({ urinish, baho, otishMin, tgHavola, qolganUrinish }),
    })
  }

  return jsonJavob({
    holat: 'jarayonda',
    urinishId: urinish.id,
    ism: urinish.ism,
    familiya: urinish.familiya,
    boshlanganVaqt: urinish.boshlanganVaqt,
    otishMin,
    otishFoiz: Math.round((otishMin / jamiSavollar) * 100),
    javoblar: urinish.javoblar,
    savollar: mijozSavollariniTuz(bank.savollar, urinish.savolTartibi, urinish.variantTartibi),
  })
}

export async function POST(request) {
  const ip = soravchiIp(request)
  const tezlikXato = tezlikOshdimi(`nazorat:holat-post:${ip || 'umumiy'}`, HOLAT_SAQLASH_QOIDASI)
  if (tezlikXato) {
    return jsonJavob({ error: tezlikXato }, 429)
  }

  const tana = await request.json().catch(() => null)
  const kalit = nazoratTokenniOch(tana?.token)
  if (!kalit) {
    return jsonJavob({ error: 'Urinish kaliti yaroqsiz.' }, 400)
  }

  const bank = nazoratBankiniOqi()
  if (!nazoratJavoblarniTekshir(tana?.javoblar, bank.savollar.length)) {
    return jsonJavob({ error: 'Javoblar ro‘yxati yaroqsiz.' }, 400)
  }

  // Faqat `jarayonda` bo‘lib turgan urinish yangilanadi — yakunlangan urinishga teginilmaydi.
  const yangilandi = await prisma.nazoratUrinish.updateMany({
    where: {
      id: kalit.urinishId,
      nazoratSlug: NAZORAT_SLUG,
      holat: 'jarayonda',
    },
    data: {
      javoblar: tana.javoblar,
    },
  })

  return jsonJavob({ saqlandi: yangilandi.count > 0 })
}
