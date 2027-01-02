import { prisma } from '@/lib/prisma'
import { soravchiIp } from '@/lib/ip-cheklov'
import { tezlikOshdimiDb } from '@/lib/tezlik-cheklov'
import {
  NAZORAT_KUN_MS,
  NAZORAT_ROBOTS_SARLAVHA,
  NAZORAT_SLUG,
  mijozNatijasiniTuz,
  mijozSavollariniTuz,
  nazoratBankiniOqi,
  nazoratJavoblarniNormalla,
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
  const tezlikXato = await tezlikOshdimiDb(`nazorat:holat-get:${ip || 'umumiy'}`, HOLAT_OQISH_QOIDASI)
  if (tezlikXato) {
    return jsonJavob({ error: tezlikXato }, 429)
  }

  const kalit = nazoratTokenniOch(tokenniOl(request))
  if (!kalit) {
    return jsonJavob({ error: 'Urinish kaliti yaroqsiz.' }, 400)
  }

  const urinishAsl = await prisma.nazoratUrinish.findFirst({
    where: { id: kalit.urinishId, nazoratSlug: NAZORAT_SLUG },
  })
  if (!urinishAsl) {
    return jsonJavob({ error: 'Urinish topilmadi.' }, 404)
  }
  let urinish = urinishAsl

  const bank = nazoratBankiniOqi()
  const jamiSavollar = bank.savollar.length
  const { otishMin, kunlikUrinish, vaqtLimitiDaqiqa, vaqtLimitiSoniya, tgHavola } =
    nazoratSozlamalari(process.env, jamiSavollar)

  const boshMs = new Date(urinish.boshlanganVaqt).getTime()
  const tugashMs = boshMs + vaqtLimitiSoniya * 1000
  const hozirMs = Date.now()

  // Vaqt limiti tugab +15 soniya o'tgan bo'lsa, saqlangan javoblar bilan avtomatik yakunlaymiz.
  // Parallel POST /api/nazorat/yakunlash bilan poyga bo'lmasligi uchun updateMany count ni tekshiramiz.
  if (urinish.holat === 'jarayonda' && hozirMs > tugashMs + 15_000) {
    const xavfsizJavoblar = nazoratJavoblarniNormalla(urinish.javoblar, jamiSavollar)
    const baho = nazoratniBahola({
      bankSavollar: bank.savollar,
      savolTartibi: urinish.savolTartibi,
      variantTartibi: urinish.variantTartibi,
      javoblar: xavfsizJavoblar,
      otishMin,
    })
    if (baho) {
      const hozir = new Date(hozirMs)
      const yangilandi = await prisma.nazoratUrinish.updateMany({
        where: { id: urinish.id, holat: 'jarayonda' },
        data: {
          javoblar: xavfsizJavoblar,
          holat: 'yakunlandi',
          ball: baho.ball,
          jamiSavollar: baho.jami,
          foiz: baho.foiz,
          otdi: baho.otdi,
          sarflanganSoniya: vaqtLimitiSoniya,
          yakunlanganVaqt: hozir,
        },
      })

      if (yangilandi.count === 0) {
        const qayta = await prisma.nazoratUrinish.findFirst({
          where: { id: urinish.id, nazoratSlug: NAZORAT_SLUG },
        })
        if (qayta) urinish = qayta
      } else {
        const chegaraVaqti = new Date(hozirMs - NAZORAT_KUN_MS)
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
          natija: mijozNatijasiniTuz({
            urinish: {
              ...urinish,
              javoblar: xavfsizJavoblar,
              sarflanganSoniya: vaqtLimitiSoniya,
              yakunlanganVaqt: hozir,
            },
            baho,
            otishMin,
            tgHavola,
            qolganUrinish,
            bankSavollar: bank.savollar,
            vaqtLimitiSoniya,
            muddatTugagan: true,
          }),
        })
      }
    }
  }

  if (urinish.holat === 'yakunlandi') {
    const xavfsizJavoblar = nazoratJavoblarniNormalla(urinish.javoblar, jamiSavollar)
    const hisobBaho = nazoratniBahola({
      bankSavollar: bank.savollar,
      savolTartibi: urinish.savolTartibi,
      variantTartibi: urinish.variantTartibi,
      javoblar: xavfsizJavoblar,
      otishMin,
    })
    if (!hisobBaho) {
      return jsonJavob({ error: 'Urinish ma’lumotlarini o‘qib bo‘lmadi.' }, 500)
    }

    // Yakunlangan urinish hukmi bazadagi saqlangan qiymatga tayanadi
    // (keyinroq NAZORAT_OTISH_MIN o'zgarsa ham oldingi natija o'zgarmasin).
    const baho = {
      ...hisobBaho,
      ball: typeof urinish.ball === 'number' ? urinish.ball : hisobBaho.ball,
      foiz: typeof urinish.foiz === 'number' ? urinish.foiz : hisobBaho.foiz,
      otdi: typeof urinish.otdi === 'boolean' ? urinish.otdi : hisobBaho.otdi,
    }

    // Qolgan urinish faqat ism limitidan hisoblanadi (CGNAT/Wi-Fi boshqa o'quvchilarga ta'sir qilmasin)
    const chegaraVaqti = new Date(hozirMs - NAZORAT_KUN_MS)
    const ismSoni = await prisma.nazoratUrinish.count({
      where: {
        nazoratSlug: NAZORAT_SLUG,
        ismKaliti: urinish.ismKaliti,
        boshlanganVaqt: { gte: chegaraVaqti },
      },
    })
    const qolganUrinish = Math.max(0, kunlikUrinish - ismSoni)

    const muddatTugagan =
      urinish.sarflanganSoniya !== null &&
      urinish.sarflanganSoniya !== undefined &&
      Number(urinish.sarflanganSoniya) >= vaqtLimitiSoniya

    return jsonJavob({
      holat: 'yakunlandi',
      natija: mijozNatijasiniTuz({
        urinish: { ...urinish, javoblar: xavfsizJavoblar },
        baho,
        otishMin,
        tgHavola,
        qolganUrinish,
        bankSavollar: bank.savollar,
        vaqtLimitiSoniya,
        muddatTugagan,
      }),
    })
  }

  return jsonJavob({
    holat: 'jarayonda',
    urinishId: urinish.id,
    ism: urinish.ism,
    familiya: urinish.familiya,
    boshlanganVaqt: urinish.boshlanganVaqt,
    tugashVaqti: new Date(tugashMs).toISOString(),
    serverHozir: new Date(hozirMs).toISOString(),
    vaqtLimitiDaqiqa,
    vaqtLimitiSoniya,
    otishMin,
    otishFoiz: Math.round((otishMin / jamiSavollar) * 100),
    javoblar: urinish.javoblar,
    savollar: mijozSavollariniTuz(bank.savollar, urinish.savolTartibi, urinish.variantTartibi),
  })
}

export async function POST(request) {
  const ip = soravchiIp(request)
  const tezlikXato = await tezlikOshdimiDb(`nazorat:holat-post:${ip || 'umumiy'}`, HOLAT_SAQLASH_QOIDASI)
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

  const { vaqtLimitiSoniya } = nazoratSozlamalari(process.env, bank.savollar.length)
  const urinish = await prisma.nazoratUrinish.findFirst({
    where: { id: kalit.urinishId, nazoratSlug: NAZORAT_SLUG },
    select: { id: true, holat: true, boshlanganVaqt: true },
  })
  if (!urinish || urinish.holat !== 'jarayonda') {
    return jsonJavob({ saqlandi: false })
  }

  const tugashMs = new Date(urinish.boshlanganVaqt).getTime() + (vaqtLimitiSoniya + 60) * 1000
  if (Date.now() > tugashMs) {
    return jsonJavob({ saqlandi: false, muddatTugagan: true })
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
