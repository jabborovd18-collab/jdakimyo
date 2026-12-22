// app/api/cron/ertalab/route.js
//
// TOSHKENT ERTALAB SOAT 08:00 da bajariladigan ishlar (UTC 03:00).
//
// Kunlik iqtibos — har kuni. Haftalik ishlar shu yerdan, KUNGA
// QARAB chaqiriladi: Hobby tarifida ikkitadan ortiq cron bo'lmaydi,
// shuning uchun ular uchun alohida jadval ajratib bo'lmaydi.
//
// Hafta kuni TOSHKENT vaqtida hisoblanadi (`toshkentHaftaKuni`) —
// UTC bo'yicha olinsa, dushanba ishlari yakshanba kechqurun
// bajarilardi.
import { NextResponse } from 'next/server'
import {
  cronBirMartaQulf, cronRuxsati, chatniTozala, toshkentHaftaKuni,
} from '@/lib/cron-ishlar'
import { toshkentSanaKaliti } from '@/lib/faoliyat'
import { iqtibosniTarqat } from '@/lib/iqtibos-yubor'
import { top5MukofotlarniHisobla } from '@/lib/ilova-kurs-reyting'
import { kursObunachilarigaKreativTarqat } from '@/lib/ilova-bildirishnoma'
import { ilovaFaqatBepulBosqichmi } from '@/lib/ilova-bepul'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

export async function GET(request) {
  if (!cronRuxsati(request)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const kun = toshkentHaftaKuni()
  const natija = { haftaKuni: kun }

  // Har bir ish alohida ushlanadi: biri yiqilsa qolganlari bajarilsin (kuniga 1 marta idempotent)
  try {
    const ruxsat = await cronBirMartaQulf(`cron:iqtibos:${toshkentSanaKaliti()}`)
    if (!ruxsat) {
      natija.iqtibos = { otkazildi: 'allaqachon_yuborilgan' }
    } else {
      const t = await iqtibosniTarqat()
      natija.iqtibos = { jami: t.jami, yetdi: t.yetdi, manba: t.iqtibos.manba }
    }
  } catch (e) {
    natija.iqtibos = { xato: e.message }
  }

  // Eslatma: haftalik va oylik yulduzlarni tozalash dushanba / oyning 1-kuni
  // 00:00 Toshkent da (/api/cron/yangi-kun) bajariladi — ertalab 08:00 da yangi hafta yulduzlari kuyib ketmasligi uchun.

  // Yakshanba — eski chat xabarlari o'chadi
  if (kun === 0) {
    try {
      natija.chat = await chatniTozala()
    } catch (e) {
      natija.chat = { xato: e.message }
    }
  }

  // Nega 1-bosqichda o'tkaziladi: pullik kurslar vaqtincha yopiq, TOP-5 bonus va dars eslatmalari to'xtatilgan.
  if (ilovaFaqatBepulBosqichmi()) {
    natija.ilovaTop5 = { otkazildi: 'bepul_bosqich' }
    natija.ilovaErtalabPush = { otkazildi: 'bepul_bosqich', yuborildi: 0 }
  } else {
    try {
      natija.ilovaTop5 = await top5MukofotlarniHisobla()
    } catch (e) {
      natija.ilovaTop5 = { xato: e.message }
    }

    try {
      natija.ilovaErtalabPush = await kursObunachilarigaKreativTarqat({
        vaqtTuri: 'ertalab',
        maqsad: 'bugun_kirmagan',
      })
    } catch (e) {
      natija.ilovaErtalabPush = { xato: e.message }
    }
  }

  return NextResponse.json({ success: true, ...natija })
}
