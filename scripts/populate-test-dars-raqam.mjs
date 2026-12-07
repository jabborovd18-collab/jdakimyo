// scripts/populate-test-dars-raqam.mjs
// Mavjud KursMavzuTest yozuvlariga nom/mavzu/majburiyVideo asosida darsRaqam ustunini to'ldiradi (idempotent).
import { prisma } from '../lib/prisma.js'
import { testDarsRaqaminiAjrat } from '../lib/ilova-video.js'

async function main() {
  const testlar = await prisma.kursMavzuTest.findMany({
    select: {
      id: true,
      nomi: true,
      mavzuNomi: true,
      darsRaqam: true,
      majburiyVideo: { select: { darsRaqam: true } },
    },
  })

  let yangilandi = 0
  for (const t of testlar) {
    if (typeof t.darsRaqam === 'number' && t.darsRaqam > 0) continue
    const ajratilgan = t.majburiyVideo?.darsRaqam ?? testDarsRaqaminiAjrat(t)
    if (typeof ajratilgan === 'number' && ajratilgan > 0) {
      await prisma.kursMavzuTest.update({
        where: { id: t.id },
        data: { darsRaqam: ajratilgan },
      })
      yangilandi += 1
    }
  }
  console.log(`KursMavzuTest darsRaqam backfill tugadi: ${yangilandi}/${testlar.length} ta yangilandi.`)
}

main()
  .catch((e) => {
    console.error('[populate-test-dars-raqam]', e)
    process.exitCode = 1
  })
  .finally(() => prisma.$disconnect())
