import { chekloqniTekshir, kutishMatni, soravchiIp, urinishniQayd } from '@/lib/ip-cheklov'
import { tezlikOshdimiDb } from '@/lib/tezlik-cheklov'
import {
  NAZORAT_ROBOTS_SARLAVHA,
  nazoratBankiniOqi,
  nazoratKirishKodiniTekshir,
  nazoratSozlamalari,
} from '@/lib/nazorat-test'

export const dynamic = 'force-dynamic'

const KOD_TEZLIK_QOIDASI = [
  { soni: 25, oynaMs: 60_000, xabar: 'Juda ko‘p so‘rov yuborildi — bir daqiqa kuting.' },
]

export async function POST(request) {
  const ip = soravchiIp(request)
  const tezlikXato = await tezlikOshdimiDb(`nazorat:kod:${ip || 'umumiy'}`, KOD_TEZLIK_QOIDASI)
  if (tezlikXato) {
    return Response.json({ error: tezlikXato }, { status: 429, headers: NAZORAT_ROBOTS_SARLAVHA })
  }

  const cheklov = await chekloqniTekshir('nazoratkod', ip)
  if (!cheklov.ok) {
    return Response.json(
      {
        error: `Juda ko‘p noto‘g‘ri kod kiritildi. ${kutishMatni(cheklov.kutish)}dan keyin qayta urinib ko‘ring.`,
      },
      { status: 429, headers: NAZORAT_ROBOTS_SARLAVHA },
    )
  }

  const tana = await request.json().catch(() => null)
  if (!nazoratKirishKodiniTekshir(tana?.kod, process.env)) {
    await urinishniQayd('nazoratkod', ip)
    return Response.json(
      { error: 'Kirish kodi noto‘g‘ri' },
      { status: 400, headers: NAZORAT_ROBOTS_SARLAVHA },
    )
  }

  const bank = nazoratBankiniOqi()
  const jamiSavollar = bank.savollar.length
  const { otishMin, vaqtLimitiDaqiqa, vaqtLimitiSoniya } = nazoratSozlamalari(
    process.env,
    jamiSavollar,
  )

  return Response.json(
    {
      ruxsat: true,
      jamiSavollar,
      otishMin,
      otishFoiz: Math.round((otishMin / jamiSavollar) * 100),
      vaqtLimitiDaqiqa,
      vaqtLimitiSoniya,
    },
    { status: 200, headers: NAZORAT_ROBOTS_SARLAVHA },
  )
}
