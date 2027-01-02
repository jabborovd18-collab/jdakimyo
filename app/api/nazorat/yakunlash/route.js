import { prisma } from '@/lib/prisma'
import { soravchiIp } from '@/lib/ip-cheklov'
import { tezlikOshdimiDb } from '@/lib/tezlik-cheklov'
import {
  NAZORAT_KUN_MS,
  NAZORAT_ROBOTS_SARLAVHA,
  NAZORAT_SLUG,
  VAQT_GRACE_SONIYA,
  mijozNatijasiniTuz,
  nazoratBankiniOqi,
  nazoratJavoblarniNormalla,
  nazoratJavoblarniTekshir,
  nazoratSozlamalari,
  nazoratTokenniOch,
  nazoratniBahola,
} from '@/lib/nazorat-test'

export const dynamic = 'force-dynamic'

const YAKUNLASH_TEZLIK_QOIDASI = [
  { soni: 20, oynaMs: 60_000, xabar: 'Juda ko‘p urinish yuborildi — biroz kuting.' },
]

function jsonJavob(data, status = 200) {
  return Response.json(data, {
    status,
    headers: NAZORAT_ROBOTS_SARLAVHA,
  })
}

export async function POST(request) {
  const ip = soravchiIp(request)
  const tezlikXato = await tezlikOshdimiDb(`nazorat:yakunlash:${ip || 'umumiy'}`, YAKUNLASH_TEZLIK_QOIDASI)
  if (tezlikXato) {
    return jsonJavob({ error: tezlikXato }, 429)
  }

  const tana = await request.json().catch(() => null)
  const kalit = nazoratTokenniOch(tana?.token)
  if (!kalit) {
    return jsonJavob({ error: 'Urinish kaliti yaroqsiz.' }, 400)
  }

  const bank = nazoratBankiniOqi()
  const jamiSavollar = bank.savollar.length
  if (!nazoratJavoblarniTekshir(tana?.javoblar, jamiSavollar)) {
    return jsonJavob({ error: 'Javoblar ro‘yxati yaroqsiz.' }, 400)
  }

  const { otishMin, kunlikUrinish, vaqtLimitiSoniya, tgHavola } = nazoratSozlamalari(
    process.env,
    jamiSavollar,
  )

  const hisob = await prisma.$transaction(async (tx) => {
    const urinish = await tx.nazoratUrinish.findFirst({
      where: { id: kalit.urinishId, nazoratSlug: NAZORAT_SLUG },
    })

    if (!urinish) {
      return { kod: 404, xato: 'Urinish topilmadi.' }
    }

    if (urinish.holat !== 'jarayonda') {
      return { kod: 409, xato: 'Bu urinish allaqachon yakunlangan.' }
    }

    const hozir = new Date()
    const haqiqiySoniya = Math.max(
      0,
      Math.round((hozir.getTime() - new Date(urinish.boshlanganVaqt).getTime()) / 1000),
    )

    // Kechikib kelgan so'rovda mijoz yuborgan yangi javoblar emas, serverda saqlangani baholanadi
    const kechikdi = haqiqiySoniya > vaqtLimitiSoniya + VAQT_GRACE_SONIYA
    const baholanadiganJavoblar = kechikdi
      ? nazoratJavoblarniNormalla(urinish.javoblar, jamiSavollar)
      : tana.javoblar
    const muddatTugagan = haqiqiySoniya >= vaqtLimitiSoniya
    const sarflanganSoniya = Math.min(vaqtLimitiSoniya, haqiqiySoniya)

    const baho = nazoratniBahola({
      bankSavollar: bank.savollar,
      savolTartibi: urinish.savolTartibi,
      variantTartibi: urinish.variantTartibi,
      javoblar: baholanadiganJavoblar,
      otishMin,
    })

    if (!baho) {
      return { kod: 400, xato: 'Javoblarni tekshirib bo‘lmadi.' }
    }

    // Shartli `updateMany`: ikki parallel so'rov bir vaqtda kelsa ham faqat bittasi o'tadi.
    const yangilandi = await tx.nazoratUrinish.updateMany({
      where: {
        id: urinish.id,
        holat: 'jarayonda',
      },
      data: {
        javoblar: baholanadiganJavoblar,
        holat: 'yakunlandi',
        ball: baho.ball,
        jamiSavollar: baho.jami,
        foiz: baho.foiz,
        otdi: baho.otdi,
        sarflanganSoniya,
        yakunlanganVaqt: hozir,
      },
    })

    if (yangilandi.count === 0) {
      return { kod: 409, xato: 'Bu urinish allaqachon yakunlangan.' }
    }

    // Qolgan urinish FAQAT o'quvchining o'z ism limitidan hisoblanadi
    const chegaraVaqti = new Date(hozir.getTime() - NAZORAT_KUN_MS)
    const ismSoni = await tx.nazoratUrinish.count({
      where: {
        nazoratSlug: NAZORAT_SLUG,
        ismKaliti: urinish.ismKaliti,
        boshlanganVaqt: { gte: chegaraVaqti },
      },
    })
    const qolganUrinish = Math.max(0, kunlikUrinish - ismSoni)

    return {
      kod: 200,
      natija: mijozNatijasiniTuz({
        urinish: {
          ...urinish,
          javoblar: baholanadiganJavoblar,
          sarflanganSoniya,
          yakunlanganVaqt: hozir,
        },
        baho,
        otishMin,
        tgHavola,
        qolganUrinish,
        bankSavollar: bank.savollar,
        vaqtLimitiSoniya,
        muddatTugagan,
      }),
    }
  }, { maxWait: 10_000, timeout: 25_000 })

  if (hisob.xato) {
    return jsonJavob({ error: hisob.xato }, hisob.kod)
  }

  return jsonJavob(hisob.natija)
}
