// app/api/cron/yangi-kun/route.js
//
// TOSHKENT YARIM TUNIDA bajariladigan ishlar (UTC 19:00).
//
// NEGA DISPETCHER. Vercel'ning Hobby tarifida atigi IKKITA cron
// bo'ladi, loyihada esa beshta yozilgan edi. Ortiqchalari jimgina
// ro'yxatga olinmaydi — xato chiqmaydi, shunchaki ishlamaydi va
// qaysi biri qolgani ham noma'lum. Shuning uchun ishlar ikkita
// dispetcherga yig'ildi.
//
// NEGA AYNAN YARIM TUNDA. Sovg'a Toshkent yarim tunida kuyadi va
// yangi kun missiyalari ham o'sha payt boshlanadi. Ertalabki
// dispetcherga qo'shsak, tunda kirgan odam kechagi missiyalarni
// ko'rardi.
import { NextResponse } from 'next/server'
import {
  cronRuxsati,
  eskiSorovLimitlarniTozala,
  haftalikniTozala,
  missiyalarniYarat,
  muddatiOtganQatorlarniTozala,
  oylikniTozala,
  toshkentHaftaKuni,
  toshkentSanaKuni,
} from '@/lib/cron-ishlar'
import { kuyganlarniBelgila } from '@/lib/sovga'
import { top5MukofotlarniHisobla } from '@/lib/ilova-kurs-reyting'
import { ilovaFaqatBepulBosqichmi } from '@/lib/ilova-bepul'
import { prisma } from '@/lib/prisma'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

export async function GET(request) {
  if (!cronRuxsati(request)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const haftaKuni = toshkentHaftaKuni()
  const sanaKuni = toshkentSanaKuni()
  const natija = { haftaKuni, sanaKuni }

  // Har bir ish ALOHIDA ushlanadi: biri yiqilsa qolganlari
  // bajarilaversin. Avval hammasi bitta `try` da bo'lganda birinchi
  // xato qolgan ishlarni ham to'xtatib qo'yardi.
  try {
    natija.missiyalar = await missiyalarniYarat()
  } catch (e) {
    natija.missiyalar = { xato: e.message }
  }

  // Dushanba 00:00 Toshkent — haftalik yulduzlar nolga qaytadi
  if (haftaKuni === 1) {
    try {
      natija.haftalik = await haftalikniTozala()
    } catch (e) {
      natija.haftalik = { xato: e.message }
    }
  }

  // Oyning 1-kuni 00:00 Toshkent — oylik yulduzlar nolga qaytadi
  if (sanaKuni === 1) {
    try {
      natija.oylik = await oylikniTozala()
    } catch (e) {
      natija.oylik = { xato: e.message }
    }
  }

  try {
    natija.sovgalar = { kuydi: await kuyganlarniBelgila() }
  } catch (e) {
    natija.sovgalar = { xato: e.message }
  }

  if (ilovaFaqatBepulBosqichmi()) {
    natija.ilovaTop5 = { otkazildi: 'bepul_bosqich' }
  } else {
    try {
      natija.ilovaTop5 = await top5MukofotlarniHisobla()
    } catch (e) {
      natija.ilovaTop5 = { xato: e.message }
    }
  }

  // Muddati 24 soatdan ko'p o'tgan bir martalik QR/Telegram/Email kirish kodlarini tozalash
  try {
    if (typeof prisma.ilovaKirishKod?.deleteMany === 'function') {
      const chegara = new Date(Date.now() - 24 * 60 * 60 * 1000)
      const toz = await prisma.ilovaKirishKod.deleteMany({
        where: { tugashVaqti: { lt: chegara } },
      })
      natija.ilovaKirishKodTozalandi = toz.count
    }
  } catch (e) {
    natija.ilovaKirishKodTozalandi = { xato: e.message }
  }

  // Muddati 24 soatdan oshgan DB tezlik cheklovi (SorovLimit) yozuvlarini tozalash
  try {
    natija.sorovLimitTozalandi = await eskiSorovLimitlarniTozala()
  } catch (e) {
    natija.sorovLimitTozalandi = { xato: e.message }
  }

  // Muddati o'tgan vaqtinchalik kodlar, doska sessiyalari va hikoyalarni tozalash
  try {
    natija.muddatiOtganlar = await muddatiOtganQatorlarniTozala()
  } catch (e) {
    natija.muddatiOtganlar = { xato: e.message }
  }

  return NextResponse.json({ success: true, ...natija })
}
