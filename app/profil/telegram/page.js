// app/profil/telegram/page.js
import Link from 'next/link'
import TelegramUlash from '@/components/TelegramUlash'
import Ikon from '@/components/Ikon'

export const metadata = {
  title: 'Telegramni ulash — JDA KIMYO',
  description:
    'JDA KIMYO hisobingizni Telegram botga ulang va bildirishnomalarni telefoningizda oling.',
  robots: { index: false, follow: false },
}

export default async function TelegramSahifa({ searchParams }) {
  const sp = await searchParams
  const ilovaQaytish = sp?.qaytish === 'ilova'

  return (
    <div className="space-y-6 max-w-lg">
      {ilovaQaytish && (
        <div>
          <Link
            href="/ilova/profil"
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-3.5 py-2 text-xs font-bold text-emerald-400 hover:bg-emerald-500/20"
          >
            Profilga qaytish
          </Link>
        </div>
      )}
      <div className="pb-4 border-b border-[var(--v3-chiziq)]">
        {!ilovaQaytish && <div className="v3-nishon">Bot va integratsiya</div>}
        <h1 className="text-2xl font-bold tracking-tight text-[var(--v3-matn)] flex items-center gap-2">
          <Ikon nom="telegram" olcham={22} className="text-[#24A1DE]" />
          <span>Telegramni ulash</span>
        </h1>
        <p className="text-xs text-[var(--v3-xira)] mt-1">
          {ilovaQaytish ? "Botda «Boshlash»ni bosing. So‘ng shu oynaga qayting va ulanishni tekshiring." : "Bildirishnomalarni Telegramda oling."}
        </p>
      </div>

      <div className="v3-panel-karta p-6">
        <TelegramUlash mustaqil ilovaQaytish={ilovaQaytish} />
      </div>
    </div>
  )
}
