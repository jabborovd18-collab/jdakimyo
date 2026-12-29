'use client'

import { useMemo, useEffect, useRef, useState } from 'react'
import toast from 'react-hot-toast'
import BoyitilganMatn from '@/components/BoyitilganMatn'
import Ikon from '@/components/Ikon'
import { ilovaFetch } from '@/lib/ilova-fetch'

/**
 * "Xatolar ustida ishlash" va "Saqlangan savollar" uchun tezkor mashq ekrani.
 */
export default function IlovaMashqEkrani({ turi = 'xatolar', bepulTestlar, onOrqaga, onYangila }) {
  const [yuklanmoqda, setYuklanmoqda] = useState(true)
  const [barchasi, setSavollar] = useState([])
  const savollar = useMemo(() => {
    if (!bepulTestlar) return barchasi
    const ruxsat = new Set(bepulTestlar.map(t => t.id))
    return barchasi.filter(s => ruxsat.has(s.testId))
  }, [barchasi, bepulTestlar])
  const [qulflanganTestSoni, setQulflanganTestSoni] = useState(0)
  const [indeks, setIndeks] = useState(0)
  const [tanlangan, setTanlangan] = useState(null)
  const [togriSoni, setTogriSoni] = useState(0)
  const [yakunlanmoqda, setYakunlanmoqda] = useState(false)
  const kutilayotganSorovlarRef = useRef(new Set())
  const chiqilmoqdaRef = useRef(false)

  useEffect(() => {
    if (savollar.length > 0 && indeks >= savollar.length) {
      setIndeks(savollar.length - 1)
      setTanlangan(null)
    }
  }, [savollar.length, indeks])

  useEffect(() => {
    let bekor = false
    const controller = new AbortController()
    ilovaFetch(`/api/ilova/kurs/mashq?turi=${encodeURIComponent(turi)}`, {
      cache: 'no-store',
      timeoutMs: 12000,
      retry: 1,
      signal: controller.signal,
    })
      .then((r) => r.json())
      .then((d) => {
        if (!bekor && d.success) {
          setSavollar(d.savollar || [])
          setQulflanganTestSoni(Number(d.qulflanganTestSoni) || 0)
        }
      })
      .catch((err) => {
        if (!bekor && err?.name !== 'AbortError') toast.error('Savollarni yuklab bo‘lmadi')
      })
      .finally(() => {
        if (!bekor) setYuklanmoqda(false)
      })
    return () => {
      bekor = true
      controller.abort()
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
        const p = ilovaFetch('/api/ilova/kurs/mashq', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ amal: 'xato_hal', testId: s.testId, savolId: s.id }),
          timeoutMs: 10000,
        })
          .catch(() => {})
          .finally(() => {
            kutilayotganSorovlarRef.current.delete(p)
          })
        kutilayotganSorovlarRef.current.add(p)
      }
    }
  }

  const saqlashAlmashtir = async () => {
    if (!s) return
    const eski = Boolean(s.saqlangan)
    const yangi = !eski
    const targetKey = `${s.testId}:${s.id}`
    setSavollar((prev) =>
      prev.map((item) => (`${item.testId}:${item.id}` === targetKey ? { ...item, saqlangan: yangi } : item)),
    )
    try {
      const res = await ilovaFetch('/api/ilova/kurs/mashq', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ amal: 'belgila', testId: s.testId, savolId: s.id }),
        timeoutMs: 10000,
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setSavollar((prev) =>
          prev.map((item) => (`${item.testId}:${item.id}` === targetKey ? { ...item, saqlangan: eski } : item)),
        )
        toast.error(data.error || 'Saqlab bo‘lmadi')
        return
      }
      toast.success(data.saqlangan ? 'Saqlanganlarga qo‘shildi' : 'Saqlangandan olindi')
    } catch {
      setSavollar((prev) =>
        prev.map((item) => (`${item.testId}:${item.id}` === targetKey ? { ...item, saqlangan: eski } : item)),
      )
      toast.error('Saqlab bo‘lmadi')
    }
  }

  const keyingi = async () => {
    if (yakunlanmoqda) return
    if (indeks < savollar.length - 1) {
      setTanlangan(null)
      setIndeks((i) => i + 1)
    } else {
      setYakunlanmoqda(true)
      try {
        if (kutilayotganSorovlarRef.current.size > 0) {
          await Promise.allSettled([...kutilayotganSorovlarRef.current])
        }
        toast.success(`Mashq tugadi! ${togriSoni}/${savollar.length} to‘g‘ri`)
        if (onYangila) await onYangila()
        setTanlangan(null)
        onOrqaga()
      } finally {
        setYakunlanmoqda(false)
      }
    }
  }

  return (
    <div className="relative z-10 mx-auto max-w-lg min-h-screen flex flex-col px-4 pt-[max(16px,env(safe-area-inset-top))] pb-[max(16px,env(safe-area-inset-bottom))] space-y-4">
      <div className="flex items-center justify-between gap-2 pb-3 border-b border-white/10">
        <button
          type="button"
          onClick={async () => {
            if (chiqilmoqdaRef.current) return
            chiqilmoqdaRef.current = true
            try {
              if (kutilayotganSorovlarRef.current.size > 0) {
                await Promise.allSettled([...kutilayotganSorovlarRef.current])
              }
              if (onYangila) onYangila()
              onOrqaga()
            } finally {
              chiqilmoqdaRef.current = false
            }
          }}
          className="min-h-[44px] inline-flex items-center gap-1.5 rounded-xl border border-[var(--ilova-border)] bg-white/5 px-3 py-2 text-xs font-bold text-white"
        >
          <Ikon nom="chap" olcham={14} />
          Orqaga
        </button>
        <div className="text-center min-w-0">
          <div className="text-sm font-extrabold text-white truncate">{sarlavha}</div>
          {savollar.length > 0 && (
            <div className="text-xs text-cyan-300 font-semibold">
              {indeks + 1} / {savollar.length} · {togriSoni} to‘g‘ri
            </div>
          )}
        </div>
        {s ? (
          <button
            type="button"
            onClick={saqlashAlmashtir}
            aria-label="Saqlash"
            className={`min-h-[44px] min-w-[44px] rounded-xl border px-2.5 py-2 text-xs font-bold ${
              s.saqlangan
                ? 'border-amber-400/50 bg-amber-400/20 text-amber-200'
                : 'border-[var(--ilova-border)] bg-white/5 text-slate-300'
            }`}
          >
            {s.saqlangan ? '★' : '☆'}
          </button>
        ) : (
          <div className="w-11" />
        )}
      </div>

      {yuklanmoqda ? (
        <div className="space-y-3 animate-pulse">
          <div className="h-32 rounded-2xl bg-white/10" />
          <div className="h-14 rounded-2xl bg-white/5" />
          <div className="h-14 rounded-2xl bg-white/5" />
        </div>
      ) : savollar.length === 0 || !s ? (
        <div className="rounded-3xl border border-[var(--ilova-border)] bg-[var(--ilova-surface)] p-8 text-center space-y-3">
          <div className="text-base font-extrabold text-white">
            {turi === 'saqlangan' ? 'Saqlangan savollar yo‘q' : 'Xato savollar qolmadi!'}
          </div>
          <p className="text-xs text-slate-300 leading-relaxed">
            {!bepulTestlar && qulflanganTestSoni > 0
              ? `${qulflanganTestSoni} ta testning kaliti ketma-ket 3×80% ga yetkazilmaguncha yopiq turadi — avval testni topshirib kalitni oching.`
              : turi === 'saqlangan'
                ? 'Test yechayotganda yoki tahlilda ☆ belgisini bossangiz, qiyin savollar shu yerga saqlanadi.'
                : 'Hozircha qayta ishlash kerak bo‘lgan xato savol topilmadi — ajoyib natija!'}
          </p>
          <button
            type="button"
            onClick={onOrqaga}
            className="min-h-[44px] rounded-xl bg-[var(--ilova-accent)] px-5 py-2.5 text-xs font-bold text-slate-950"
          >
            Profilga qaytish
          </button>
        </div>
      ) : (
        <div className="flex-1 space-y-3">
          <div className="rounded-2xl border border-[var(--ilova-border)] bg-[var(--ilova-surface)] p-4 space-y-2.5">
            <div className="text-xs font-semibold text-cyan-300">
              {s.mavzuNomi} · {s.testNomi}
            </div>
            <div className="text-[15px] text-white leading-relaxed">
              <BoyitilganMatn matn={s.matn} />
            </div>
            {s.rasmUrl && (
              <img
                src={s.rasmUrl}
                alt="Savol rasmi"
                className="max-h-52 rounded-xl border border-[var(--ilova-border)] object-contain"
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
                        : 'border-[var(--ilova-border)] bg-[var(--ilova-surface)] text-slate-200'
                  }`}
                >
                  <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-white/10 text-xs font-bold">
                    {harf}
                  </span>
                  <div className="flex-1 min-w-0 text-sm leading-relaxed">
                    {v.rasmUrl && <img src={v.rasmUrl} alt={`${harf} variant rasmi`} className="max-h-36 max-w-full rounded-lg bg-white object-contain p-1.5" />}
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
                className="w-full rounded-xl bg-[var(--ilova-accent)] py-3.5 text-xs font-extrabold text-slate-950 shadow-lg"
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
