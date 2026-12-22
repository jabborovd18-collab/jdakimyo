// app/api/cron/ilova-kechki/route.js
// TOSHKENT KECHKI SOAT 20:00 atrofida chaqiriladi (GitHub Actions / tashqi cron):
// bugun hali dars qilmagan FAOL kurs obunachilariga "Asabiy Tungi Mushuk" kreativ
// ("Choyingizni ichib bo'lgan bo'lsangiz...") telefon bildirishnomalarini yuboradi.
import { NextResponse } from 'next/server'
import { cronRuxsati } from '@/lib/cron-ishlar'
import { kursObunachilarigaKreativTarqat } from '@/lib/ilova-bildirishnoma'
import { ilovaFaqatBepulBosqichmi } from '@/lib/ilova-bepul'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

export async function GET(request) {
  if (!cronRuxsati(request)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  try {
    if (ilovaFaqatBepulBosqichmi()) {
      return NextResponse.json({ success: true, otkazildi: 'bepul_bosqich', yuborildi: 0 })
    }
    const natija = await kursObunachilarigaKreativTarqat({
      vaqtTuri: 'kechki',
      maqsad: 'bugun_kirmagan',
    })
    return NextResponse.json({ success: true, ...natija })
  } catch (e) {
    console.error('[cron ilova-kechki]', e)
    return NextResponse.json({ error: e.message || 'Server xatosi' }, { status: 500 })
  }
}
