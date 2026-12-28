import { prisma } from '@/lib/prisma'
import { chekloqniTekshir, kutishMatni, soravchiIp, urinishniQayd } from '@/lib/ip-cheklov'
import { tezlikOshdimiDb } from '@/lib/tezlik-cheklov'
import { NAZORAT_ROBOTS_SARLAVHA, nazoratBoshlashBajar } from '@/lib/nazorat-test'

export const dynamic = 'force-dynamic'

const BOSHLASH_TEZLIK_QOIDASI = [
  { soni: 15, oynaMs: 60_000, xabar: 'Juda tez so‘rov yuboryapsiz — bir daqiqa kuting.' },
  { soni: 80, oynaMs: 3_600_000, xabar: 'Soatlik so‘rovlar chekloviga yetdingiz — birozdan so‘ng qayta urining.' },
]

export async function POST(request) {
  const ip = soravchiIp(request)
  const tezlikXato = await tezlikOshdimiDb(`nazorat:boshlash:${ip || 'umumiy'}`, BOSHLASH_TEZLIK_QOIDASI)
  if (tezlikXato) {
    return Response.json({ error: tezlikXato }, { status: 429, headers: NAZORAT_ROBOTS_SARLAVHA })
  }

  const tana = await request.json().catch(() => null)
  return nazoratBoshlashBajar({
    tana,
    ip,
    db: prisma,
    env: process.env,
    kodCheklovTekshir: chekloqniTekshir,
    kodXatoQayd: urinishniQayd,
    kutishMatn: kutishMatni,
  })
}
