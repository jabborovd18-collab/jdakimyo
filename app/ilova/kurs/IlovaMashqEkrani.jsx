'use client'

import { useEffect, useRef, useState } from 'react'
import toast from 'react-hot-toast'
import BoyitilganMatn from '@/components/BoyitilganMatn'
import Ikon from '@/components/Ikon'
import { ilovaFetch } from '@/lib/ilova-fetch'

/**
 * "Xatolar ustida ishlash" va "Saqlangan savollar" uchun tezkor mashq ekrani.
 */
export default function IlovaMashqEkrani({ turi = 'xatolar', onOrqaga, onYangila }) {
  const [yuklanmoqda, setYuklanmoqda] = useState(true)
  const [savollar, setSavollar] = useState([])
  const [indeks, setIndeks] = useState(0)
  const [tanlangan, setTanlangan] = useState(null)
  const [togriSoni, setTogriSoni] = useState(0)
  const kutilayotganSorovRef = useRef(null)

  useEffect(() => {
    let bekor = false
    ilovaFetch(`/api/ilova/kurs/mashq?turi=${encodeURIComponent(turi)}`, { cache: 'no-store', timeoutMs: 12000, retry: 1 })
      .then((r) => r.json())
      .then((d) => {
        if (!bekor && d.success) setSavollar(d.savollar || [])
      })
      .catch(() => toast.error('Savollarni yuklab bo‘lmadi'))
      .finally(() => {
        if (!bekor) setYuklanmoqda(false)
      })
    return () => {
      bekor = true
    }
  }, [turi])

  const sarlavha = turi === 'saqlangan' ? 'Saqlangan savollar' : 'Xatolar ustida ishlash'
  const s = savollar[indeks] || null

  const javobTanla = (varId) => {
    if (!s || tanlangan) return
    setTanlangan(varId)
    if (typeof navigator !== 'undefined' && navigator.vibrate) navigator.vibrate(10)
    const togri = varId === s.togriId
    if (togri) {
      setTogriSoni((c) => c + 1)
      if (turi === 'xatolar') {
        kutilayotganSorovRef.current = ilovaFetch('/api/ilova/kurs/mashq', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ amal: 'xato_hal', testId: s.testId, savolId: s.id }),
          timeoutMs: 10000,
        }).catch(() => {})
      }
    }
  }

  const saqlashAlmashtir = async () => {
    if (!s) return
    const yangi = !s.saqlangan
    setSavollar((prev) =>
      prev.map((item, i) => (i === indeks ? { ...item, saqlangan: yangi } : item)),
    )
    try {
      const res = await ilovaFetch('/api/ilova/kurs/mashq', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ amal: 'belgila', testId: s.testId, savolId: s.id }),
        timeoutMs: 10000,
      })
      const data = await res.json()
      if (res.ok) toast.success(data.saqlangan ? 'Saqlanganlarga qo‘shildi' : 'Saqlangandan olindi')
    } catch {}
  }

  const keyingi = async () => {
    setTanlangan(null)
    if (indeks < savollar.length - 1) {
      setIndeks((i) => i + 1)
    } else {
      if (kutilayotganSorovRef.current) {
        await kutilayotganSorovRef.current
      }
      toast.success(`Mashq tugadi! ${togriSoni}/${savollar.length} to‘g‘ri`)
      if (onYangila) await onYangila()
      onOrqaga()
    }
  }

  return (
    <div className="mx-auto max-w-lg min-h-screen flex flex-col px-4 pt-4 pb-[max(16px,env(safe-area-inset-bottom))] space-y-4">
      <div className="flex items-center justify-between gap-2 pb-3 border-b border-white/10">
        <button
          type="button"
          onClick={() => {
            if (onYangila) onYangila()
            onOrqaga()
          }}
          className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs font-bold text-white"
        >
          <Ikon nom="chap" olcham={14} />
          Orqaga
        </button>
        <div className="text-center min-w-0">
          <div className="text-sm font-extrabold text-white truncate">{sarlavha}</div>
          {savollar.length > 0 && (
            <div className="text-[11px] text-cyan-300 font-semibold">
              {indeks + 1} / {savollar.length} · {togriSoni} to‘g‘ri
            </div>
          )}
        </div>
        {s ? (
          <button
            type="button"
            onClick={saqlashAlmashtir}
            aria-label="Saqlash"
            className={`rounded-xl border px-2.5 py-2 text-xs font-bold ${
              s.saqlangan
                ? 'border-amber-400/50 bg-amber-400/20 text-amber-200'
                : 'border-white/15 bg-white/5 text-slate-300'
            }`}
          >
            {s.saqlangan ? '★' : '☆'}
          </button>
        ) : (
          <div className="w-10" />
        )}
      </div>

      {yuklanmoqda ? (
        <div className="space-y-3 animate-pulse">
          <div className="h-32 rounded-2xl bg-white/10" />
          <div className="h-14 rounded-2xl bg-white/5" />
          <div className="h-14 rounded-2xl bg-white/5" />
        </div>
      ) : savollar.length === 0 ? (
        <div className="rounded-3xl border border-white/10 bg-[#0d142c] p-8 text-center space-y-3">
          <div className="text-base font-extrabold text-white">
            {turi === 'saqlangan' ? 'Saqlangan savollar yo‘q' : 'Xato savollar qolmadi!'}
          </div>
          <p className="text-xs text-slate-300 leading-relaxed">
            {turi === 'saqlangan'
              ? 'Test yechayotganda yoki tahlilda ☆ belgisini bossangiz, qiyin savollar shu yerga saqlanadi.'
              : 'Hozircha qayta ishlash kerak bo‘lgan xato savol topilmadi — ajoyib natija!'}
          </p>
          <button
            type="button"
            onClick={onOrqaga}
            className="rounded-xl bg-gradient-to-r from-cyan-500 to-fuchsia-500 px-5 py-2.5 text-xs font-bold text-white"
          >
            Profilga qaytish
          </button>
        </div>
      ) : (
        <div className="flex-1 space-y-3">
          <div className="rounded-2xl border border-white/10 bg-[#0e1633] p-4 space-y-2.5">
            <div className="text-[11px] font-semibold text-cyan-300">
              {s.mavzuNomi} · {s.testNomi}
            </div>
            <div className="text-[15px] text-white leading-relaxed">
              <BoyitilganMatn matn={s.matn} />
            </div>
            {s.rasmUrl && (
              <img
                src={s.rasmUrl}
                alt="Savol rasmi"
                className="max-h-52 rounded-xl border border-white/10 object-contain"
              />
            )}
          </div>

          <div className="space-y-2.5">
            {s.variantlar.map((v, vIdx) => {
              const harf = String.fromCharCode(65 + vIdx)
              const buTogri = tanlangan && v.id === s.togriId
              const buXato = tanlangan === v.id && v.id !== s.togriId
              return (
                <button
                  key={v.id}
                  type="button"
                  disabled={Boolean(tanlangan)}
                  onClick={() => javobTanla(v.id)}
                  className={`w-full text-left rounded-2xl border p-3.5 min-h-[52px] flex items-start gap-3 transition-all active:scale-[0.98] ${
                    buTogri
                      ? 'border-emerald-400 bg-emerald-500/20 text-white'
                      : buXato
                        ? 'border-rose-400 bg-rose-500/20 text-rose-100'
                        : 'border-white/10 bg-[#0d142c] text-slate-200'
                  }`}
                >
                  <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-white/10 text-xs font-bold">
                    {harf}
                  </span>
                  <div className="flex-1 min-w-0 text-sm leading-relaxed">
                    <BoyitilganMatn matn={v.matn} />
                  </div>
                </button>
              )
            })}
          </div>

          {tanlangan && (
            <div className="space-y-3 pt-1">
              {s.izoh && (
                <div className="rounded-2xl border border-cyan-400/25 bg-cyan-500/10 p-3.5 text-xs text-cyan-100">
                  <strong className="text-cyan-300">Izoh: </strong>
                  <BoyitilganMatn matn={s.izoh} />
                </div>
              )}
              <button
                type="button"
                onClick={keyingi}
                className="w-full rounded-xl bg-gradient-to-r from-cyan-500 to-fuchsia-500 py-3.5 text-xs font-extrabold text-white shadow-lg"
              >
                {indeks < savollar.length - 1 ? 'Keyingi savol →' : 'Mashqni yakunlash ✓'}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
