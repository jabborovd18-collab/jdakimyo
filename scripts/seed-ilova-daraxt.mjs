// scripts/seed-ilova-daraxt.mjs
// 7 ta bosh turkum va 1-chorak asosiy kursi daraxtini bazada eksplitsit seed qiladi (hot GET path dan ajratilgan).
import { prisma } from '../lib/prisma.js'
import { yettiKategoriyaTaminla } from '../lib/ilova-daraxt.js'

async function main() {
  await yettiKategoriyaTaminla({ majburiy: true })
  const soni = await prisma.kurs.count()
  console.log(`Kurs daraxti seed qilindi. Jami kurs/turkumlar: ${soni} ta.`)
}

main()
  .catch((e) => {
    console.error('[seed-ilova-daraxt]', e)
    process.exitCode = 1
  })
  .finally(() => prisma.$disconnect())
