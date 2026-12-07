'use client'

import { useCallback, useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import {
  AdminBadge,
  AdminEmpty,
  AdminLoading,
  AdminModal,
  AdminPanel,
  AdminStatCard,
} from '@/components/admin/AdminUI'
import { sanaVaqt } from '@/lib/sana'

const KREATIV_PRESETLAR = [
  {
    id: 'avto',
    nom: 'Aqlli Asabiy Mushuk (18+ hazil avtomatik)',
    sabab: '',
    sarlavha: '',
    matn: '',
    izoh: 'Kirmagan kuni, seriyasi va qizil mavzusiga qarab choy, entropiya, asabiy mushuk, seriya yoki motivatsiyadan tanlaydi.',
  },
  {
    id: 'choy',
    nom: 'Choy ichib bo‘lgan bo‘lsangiz...',
    sabab: 'kechki_choy',
    sarlavha: 'Tungi Mushuk biroz xafa...',
    matn: '{ism}, choyingizni ichib bo‘lgan bo‘lsangiz, darsni ham qiling! Laboratoriya stolida sizni kutaverib kolbam sovib qoldi.',
    izoh: 'Kundalik o‘zbekcha kechki hazil.',
  },
  {
    id: 'entropiya',
    nom: 'Entropiya oshib ketyapti! (Kimyoviy hazil)',
    sabab: 'kechki_choy',
    sarlavha: 'Entropiya oshib ketyapti!',
    matn: '{ism}, miyangizdagi kechagi bilimlar tartibsizlikka (entropiyaga) uchrab tarqalib ketyapti! Darrov 10 ta savol bilan tartibga soling.',
    izoh: 'Kimyogarlar uchun o‘ziga xos hazil.',
  },
  {
    id: 'seriya',
    nom: 'Soat 00:00 gacha vaqt qoldi! (Seriya himoyasi)',
    sabab: 'seriya_xavf',
    sarlavha: 'Soat 00:00 gacha vaqt qoldi!',
    matn: '{ism}, {streak}-kunlik seriyangiz bugun tunda kuyib ketishi mumkin! 3 daqiqa kirib bitta mashqni yoping — seriyani saqlab qoling!',
    izoh: 'Kunlik seriyani yo‘qotmaslik uchun.',
  },
  {
    id: 'asabiy',
    nom: 'Ko‘zoynakni yechib qarab turibman (Asabiy)',
    sabab: 'asabiy_2_3kun',
    sarlavha: 'Ko‘zoynakni yechib qarab turibman',
    matn: '{ism}, men endi kulmayapman — himoya ko‘zoynakni ko‘zga tushirib, eshik oldida kutib o‘tiribman. Bitta video ko‘rmasangiz qo‘ymayman!',
    izoh: '2–3 kun yo‘qolganlar uchun.',
  },
  {
    id: 'top5',
    nom: 'TOP-5 va Reyting FOMO',
    sabab: 'top5_xavf',
    sarlavha: 'TOP-5 dan chiqib ketishingizga oz qoldi',
    matn: '24 soatlik TOP-5 +100 XP sovrini sizdan uzoqlashyapti, {ism}! Atigi 1 ta mavzu testi bilan qaytib chiqing.',
    izoh: 'Musobaqaga qaytarish uchun.',
  },
  {
    id: 'duel',
    nom: 'Tungi Mushuk Duelga chaqiryapti',
    sabab: 'duel_chaqiruv',
    sarlavha: 'Tungi Mushuk Duelga chaqiryapti',
    matn: 'Qo‘lingiz qichiyaptimi, {ism}? 1v1 Duelda 5 ta savol — bor-yo‘g‘i 2 daqiqada g‘alaba va XP yuting!',
    izoh: 'Duel faolligini oshirish uchun.',
  },
  {
    id: 'milliy',
    nom: 'Bugungi 15 daqiqa — imtihondagi 1 ball',
    sabab: 'ertalab_motiv',
    sarlavha: 'Bugungi 15 daqiqa — imtihondagi 1 ball',
    matn: '{ism}, hozir boshqalar charchadim deb telefon titkilayotganda, siz 1 ta mavzuni yopsangiz — Milliy sertifikatdagi A+ ga 1 qadam yaqinlashasiz.',
    izoh: 'Jiddiy va ruhlantiruvchi eslatma.',
  },
]

export default function BildirishnomaBoshqaruviBolimi() {
  const [yuklanmoqda, setYuklanmoqda] = useState(true)
  const [malumot, setMalumot] = useState(null)
  const [maqsad, setMaqsad] = useState('bugun_kirmagan')
  const [faqatPullik, setFaqatPullik] = useState(false)
  const [tanlanganPreset, setTanlanganPreset] = useState('avto')
  const [sarlavha, setSarlavha] = useState('')
  const [matn, setMatn] = useState('')
  const [sabab, setSabab] = useState('')
  const [yuborilmoqda, setYuborilmoqda] = useState(false)

  const yukla = useCallback(async () => {
    setYuklanmoqda(true)
    try {
      const res = await fetch('/api/admin/ilova-kurs/bildirishnoma', { cache: 'no-store' })
      const data = await res.json().catch(() => ({}))
      if (res.ok && data?.success) {
        setMalumot(data)
      } else {
        toast.error(data?.error || 'Ma’lumot yuklanmadi')
      }
    } catch {
      toast.error('Tarmoq xatosi')
    } finally {
      setYuklanmoqda(false)
    }
  }, [])

  useEffect(() => {
    yukla()
  }, [yukla])

  const presetTanlash = (p) => {
    setTanlanganPreset(p.id)
    setSabab(p.sabab)
    setSarlavha(p.sarlavha)
    setMatn(p.matn)
  }

  const [tasdiqYubor, setTasdiqYubor] = useState(false)

  const yuborish = async (quruqSinov = false) => {
    const s = sarlavha.trim()
    const m = matn.trim()
    if ((s && !m) || (!s && m)) {
      toast.error('Maxsus xabar uchun sarlavha va matnning ikkalasini ham kiriting')
      return
    }
    setYuborilmoqda(true)
    try {
      const res = await fetch('/api/admin/ilova-kurs/bildirishnoma', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          maqsad,
          faqatPullik,
          sarlavha: s,
          matn: m,
          sabab,
          quruqSinov,
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok || !data?.success) {
        toast.error(data?.error || 'Yuborishda xatolik')
        return
      }
      if (quruqSinov) {
        toast.success(`Sinov hisobi: ${data.mosKelgan} ta obunachiga yetib boradi (Push + TG).`)
      } else {
        toast.success(
          `Yuborildi: ${data.yuborildi} ta obunachi (Web Push: ${data.pushJami}, Telegram: ${data.tgJami})`,
        )
        yukla()
      }
    } catch {
      toast.error('Tarmoq xatosi')
    } finally {
      setYuborilmoqda(false)
    }
  }

  if (yuklanmoqda) return <AdminLoading text="Obunachi bildirishnomalari yuklanmoqda..." />

  const stat = malumot?.stat || {}
  const konfig = malumot?.konfig || {}
  const loglar = malumot?.oxirgiLoglar || []

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <AdminStatCard
          label="Faol kurs obunachilari"
          value={stat.faolObunachilarSoni ?? 0}
          sub={`Pullik (sinov emas): ${stat.pullikObunachilarSoni ?? 0}`}
          ikon="odamlar"
          tone="info"
        />
        <AdminStatCard
          label="Web Push qurilmalari"
          value={stat.pushObunalarSoni ?? 0}
          sub={konfig.pushSozlangan ? 'VAPID kalitlar tayyor' : 'VAPID sozlanmagan'}
          ikon="qongiroq"
          tone={konfig.pushSozlangan ? 'success' : 'warning'}
        />
        <AdminStatCard
          label="Telegram ulangan obunachilar"
          value={stat.tgUlanganObunachilarSoni ?? 0}
          sub={konfig.telegramSozlangan ? 'Bot faol' : 'Bot tokeni yo‘q'}
          ikon="jonat"
          tone={konfig.telegramSozlangan ? 'accent' : 'warning'}
        />
        <AdminStatCard
          label="Bugun hali kirmaganlar"
          value={stat.bugunKirmaganYuboriladigan ?? 0}
          sub={`Bugun o‘qiganlar: ${stat.bugunFaolOquvchilar ?? 0}`}
          ikon="vaqt"
          tone="primary"
        />
      </div>

      <AdminPanel>
        <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
          <div>
            <h2 className="text-base font-bold text-[var(--v3-matn)]">
              Telefonga Kreativ Bildirishnoma Yuborish (Faqat Kurs Obunachilari)
            </h2>
            <p className="text-xs text-[var(--v3-xira)] mt-0.5">
              Xabarlar faqat muddati tugamagan faol kurs a’zolarining Web Push va Telegramiga ketadi. Oddiy sayt foydalanuvchilariga yuborilmaydi.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <AdminBadge tone={konfig.pushSozlangan ? 'success' : 'warning'}>
              {konfig.pushSozlangan ? 'Web Push tayyor' : 'VAPID yo‘q'}
            </AdminBadge>
            <AdminBadge tone={konfig.telegramSozlangan ? 'info' : 'warning'}>
              {konfig.telegramSozlangan ? 'Telegram tayyor' : 'TG yo‘q'}
            </AdminBadge>
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <div className="space-y-3">
            <div>
              <label className="block text-xs font-bold text-[var(--v3-matn)] mb-1.5">
                Kimlarga yuborilsin?
              </label>
              <select
                value={maqsad}
                onChange={(e) => setMaqsad(e.target.value)}
                className="v3-kirish w-full text-xs"
              >
                <option value="bugun_kirmagan">Bugun hali dars qilmagan faol obunachilar</option>
                <option value="barcha">Barcha faol kurs obunachilari</option>
                <option value="qizil_mavzu">Faqat qizil mavzusi bor obunachilar</option>
              </select>
            </div>

            <label className="flex items-center gap-2 text-xs text-[var(--v3-matn)] cursor-pointer select-none">
              <input
                type="checkbox"
                checked={faqatPullik}
                onChange={(e) => setFaqatPullik(e.target.checked)}
              />
              <span>3 kunlik sinov (trial) ni chegirib, faqat pullik/admin obunachilarga yuborish</span>
            </label>

            <div className="space-y-1.5">
              <div className="text-xs font-bold text-[var(--v3-matn)]">Kreativ shablon tanlash</div>
              <div className="grid gap-2">
                {KREATIV_PRESETLAR.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => presetTanlash(p)}
                    className={`rounded-xl border px-3 py-2 text-left transition-colors ${
                      tanlanganPreset === p.id
                        ? 'border-[var(--v3-urgu)] bg-[var(--v3-yuza-2)]'
                        : 'border-[var(--v3-chiziq)] bg-[var(--v3-yuza)] hover:border-[var(--v3-chiziq-2)]'
                    }`}
                  >
                    <div className="text-xs font-bold text-[var(--v3-matn)]">{p.nom}</div>
                    <div className="text-[11px] text-[var(--v3-xira)] mt-0.5">{p.izoh}</div>
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="space-y-3">
            <div>
              <label className="block text-xs font-bold text-[var(--v3-matn)] mb-1">
                Sarlavha (bo‘sh qolsa avtomatik kreativ tanlanadi)
              </label>
              <input
                type="text"
                maxLength={120}
                value={sarlavha}
                onChange={(e) => setSarlavha(e.target.value)}
                placeholder="Masalan: Tungi Mushuk biroz xafa..."
                className="v3-kirish w-full text-xs"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[var(--v3-matn)] mb-1">
                Xabar matni ({`{ism}`}, {`{days}`}, {`{streak}`} ishlaydi)
              </label>
              <textarea
                rows={4}
                maxLength={500}
                value={matn}
                onChange={(e) => setMatn(e.target.value)}
                placeholder="{ism}, choyingizni ichib bo‘lgan bo‘lsangiz, darsni ham qiling!"
                className="v3-kirish w-full text-xs"
              />
            </div>

            {(sarlavha.trim() || matn.trim()) && (
              <div className="rounded-xl border border-[var(--v3-chiziq)] bg-[var(--v3-yuza)] p-3 text-xs space-y-1">
                <div className="text-[11px] font-semibold text-[var(--v3-xira)]">
                  Jonli ko‘rinish (namuna: Alisher, 3 kun, 5-seriya)
                </div>
                {sarlavha.trim() && (
                  <div className="font-bold text-[var(--v3-matn)]">
                    {sarlavha
                      .replace(/\{ism\}/gi, 'Alisher')
                      .replace(/\{days\}/gi, '3')
                      .replace(/\{streak\}/gi, '5')}
                  </div>
                )}
                {matn.trim() && (
                  <div className="text-[var(--v3-matn-2)] leading-relaxed">
                    {matn
                      .replace(/\{ism\}/gi, 'Alisher')
                      .replace(/\{days\}/gi, '3')
                      .replace(/\{streak\}/gi, '5')}
                  </div>
                )}
              </div>
            )}

            <div className="flex flex-wrap gap-2 pt-1">
              <button
                type="button"
                disabled={yuborilmoqda}
                onClick={() => yuborish(true)}
                className="v3-tugma v3-tugma-ikkilamchi text-xs py-2 px-3.5 disabled:opacity-50"
              >
                Nechta odamga yetishini ko‘rish
              </button>
              <button
                type="button"
                disabled={yuborilmoqda}
                onClick={() => setTasdiqYubor(true)}
                className="v3-tugma v3-tugma-asosiy text-xs py-2 px-4 disabled:opacity-50"
              >
                {yuborilmoqda ? 'Yuborilmoqda...' : 'Telefonga yuborish'}
              </button>
            </div>
          </div>
        </div>
      </AdminPanel>

      <AdminModal
        open={tasdiqYubor}
        onClose={() => setTasdiqYubor(false)}
        title="Bildirishnomani yuborishni tasdiqlang"
        maxWidth="max-w-md"
      >
        <div className="space-y-3 text-xs">
          <p className="text-[var(--v3-matn-2)] leading-relaxed">
            Tanlangan guruh (<strong className="text-[var(--v3-matn)]">{maqsad}</strong>
            {faqatPullik ? ', faqat pullik obunachilar' : ''}) ga Web Push va Telegram xabarnomasi yuboriladi. Davom etasizmi?
          </p>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setTasdiqYubor(false)} className="v3-tugma text-xs py-1.5 px-3">
              Bekor
            </button>
            <button
              type="button"
              disabled={yuborilmoqda}
              onClick={async () => {
                setTasdiqYubor(false)
                await yuborish(false)
              }}
              className="v3-tugma v3-tugma-asosiy text-xs py-1.5 px-4 disabled:opacity-50"
            >
              Ha, yuborish
            </button>
          </div>
        </div>
      </AdminModal>

      <AdminPanel>
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-bold text-[var(--v3-matn)]">
            Oxirgi yuborilgan kreativ bildirishnomalar ({loglar.length})
          </h3>
          <button
            type="button"
            onClick={yukla}
            className="v3-tugma v3-tugma-ikkilamchi text-xs py-1.5 px-3"
          >
            Yangilash
          </button>
        </div>

        {loglar.length === 0 ? (
          <AdminEmpty
            ikon="qongiroq"
            title="Hali bildirishnoma yuborilmagan"
            description="Birinchi kreativ eslatma yuborilganda shu yerda tarix ko‘rinadi."
          />
        ) : (
          <div className="space-y-2">
            {loglar.map((l) => (
              <div
                key={l.id}
                className="rounded-xl border border-[var(--v3-chiziq)] bg-[var(--v3-yuza)] px-3 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
              >
                <div className="min-w-0 flex-1">
                  <div className="font-bold text-[var(--v3-matn)]">
                    {l.user?.fullName || `@${l.user?.username}`} — {l.sarlavha}
                  </div>
                  <div className="text-[11px] text-[var(--v3-xira)] truncate">{l.matn}</div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <AdminBadge tone="info">{l.sabab}</AdminBadge>
                  {l.pushYuborildi > 0 && <AdminBadge tone="success">Push: {l.pushYuborildi}</AdminBadge>}
                  {l.tgYuborildi && <AdminBadge tone="accent">TG ✓</AdminBadge>}
                  <span className="text-[10px] text-[var(--v3-xira)]">{sanaVaqt(l.createdAt)}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </AdminPanel>
    </div>
  )
}
