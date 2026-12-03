'use client'

import { useEffect, useRef, useState } from 'react'
import toast from 'react-hot-toast'
import BoyitilganMatn from '@/components/BoyitilganMatn'
import Ikon from '@/components/Ikon'
import { ilovaFetch } from '@/lib/ilova-fetch'

function vaqtFormatla(soniya) {
  const s = Math.max(0, Number(soniya) || 0)
  const daq = Math.floor(s / 60)
  const qol = s % 60
  return `${String(daq).padStart(2, '0')}:${String(qol).padStart(2, '0')}`
}

export default function IlovaTestEkrani({
  dastlabkiMalumot,
  saqlanganKalitlar = [],
  onOrqaga,
  onYakunlandi,
}) {
  const { test, urinish, savollar = [], boshlangichNatija = null } = dastlabkiMalumot
  const storageKey = `jda_ilova_test_${urinish.id}`

  const [indeks, setIndeks] = useState(0)
  const [saqlanganlar, setSaqlanganlar] = useState(() => new Set(saqlanganKalitlar))
  const [javoblar, setJavoblar] = useState(() => {
    if (boshlangichNatija) return urinish.javoblar || {}
    try {
      const saqlangan = localStorage.getItem(storageKey)
      if (saqlangan) {
        return { ...(urinish.javoblar || {}), ...JSON.parse(saqlangan) }
      }
    } catch {}
    return urinish.javoblar || {}
  })
  const [qolganSoniya, setQolganSoniya] = useState(urinish.qolganSoniya ?? (test.vaqtDaqiqa || 20) * 60)
  const [yuborilmoqda, setYuborilmoqda] = useState(false)
  const [natija, setNatija] = useState(boshlangichNatija)
  const [kengRasm, setKengRasm] = useState(null)
  const [tasdiqModal, setTasdiqModal] = useState(null) // 'chiqish' | 'yakunlash' | null
  const yakunChaqirildi = useRef(false)
  const autoSaveTimerRef = useRef(null)
  const oxirgiSaqlanganJsonRef = useRef(JSON.stringify(javoblar))
  const tugashDeadlineRef = useRef(
    Date.now() + (urinish.qolganSoniya ?? (test.vaqtDaqiqa || 20) * 60) * 1000,
  )
  const javobRef = useRef(javoblar)
  javobRef.current = javoblar

  const savolSaqla = async (savolId) => {
    const kalit = `${test.id}:${savolId}`
    const old = saqlanganlar.has(kalit)
    setSaqlanganlar((prev) => {
      const next = new Set(prev)
      if (old) next.delete(kalit)
      else next.add(kalit)
      return next
    })
    if (typeof navigator !== 'undefined' && navigator.vibrate) navigator.vibrate(8)
    try {
      const res = await ilovaFetch('/api/ilova/kurs/mashq', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ amal: 'belgila', testId: test.id, savolId }),
        timeoutMs: 10000,
      })
      if (!res.ok) throw new Error('err')
    } catch {
      setSaqlanganlar((prev) => {
        const next = new Set(prev)
        if (old) next.add(kalit)
        else next.delete(kalit)
        return next
      })
    }
  }

  // Haqiqiy soat (wall-clock) bo'yicha aniq taymer — kuchsiz telefon yoki ekran o'chganda adashmaydi
  useEffect(() => {
    if (natija) return undefined
    const yangila = () => {
      const qol = Math.max(0, Math.ceil((tugashDeadlineRef.current - Date.now()) / 1000))
      setQolganSoniya(qol)
      if (qol <= 0 && !yakunChaqirildi.current) {
        yakunChaqirildi.current = true
        yakunlashAmal(true)
      }
    }
    const timer = setInterval(yangila, 1000)
    const onVisible = () => {
      if (!document.hidden) yangila()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisible)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [natija])

  // Debounced server auto-save (3G da ortiqcha so'rov yubormaydi + tarmoq qaytganda sinxronlaydi)
  useEffect(() => {
    if (natija) return undefined
    const joriyJson = JSON.stringify(javoblar)
    try {
      localStorage.setItem(storageKey, joriyJson)
    } catch {}
    if (joriyJson === oxirgiSaqlanganJsonRef.current) return undefined

    autoSaveTimerRef.current = setTimeout(() => {
      ilovaFetch('/api/ilova/kurs/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ amal: 'saqlash', urinishId: urinish.id, javoblar }),
        timeoutMs: 12000,
      })
        .then((r) => {
          if (r.ok) oxirgiSaqlanganJsonRef.current = joriyJson
        })
        .catch(() => {})
    }, 1100)
    return () => {
      if (autoSaveTimerRef.current) clearTimeout(autoSaveTimerRef.current)
    }
  }, [javoblar, natija, storageKey, urinish.id])

  useEffect(() => {
    if (natija || typeof window === 'undefined') return undefined
    const onOnline = () => {
      const joriyJson = JSON.stringify(javobRef.current)
      if (joriyJson !== oxirgiSaqlanganJsonRef.current) {
        ilovaFetch('/api/ilova/kurs/test', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ amal: 'saqlash', urinishId: urinish.id, javoblar: javobRef.current }),
          timeoutMs: 12000,
        })
          .then((r) => {
            if (r.ok) oxirgiSaqlanganJsonRef.current = joriyJson
          })
          .catch(() => {})
      }
    }
    window.addEventListener('online', onOnline)
    return () => window.removeEventListener('online', onOnline)
  }, [natija, urinish.id])

  async function yakunlashAmal(avto = false) {
    if (yuborilmoqda) return
    if (autoSaveTimerRef.current) {
      clearTimeout(autoSaveTimerRef.current)
      autoSaveTimerRef.current = null
    }
    setYuborilmoqda(true)
    try {
      const res = await ilovaFetch('/api/ilova/kurs/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          amal: 'yakunlash',
          urinishId: urinish.id,
          javoblar: javobRef.current,
        }),
        timeoutMs: 18000,
      })
      const data = await res.json()
      if (!res.ok) {
        toast.error(data.error || 'Yakunlashda xatolik')
        yakunChaqirildi.current = false
        return
      }
      try {
        localStorage.removeItem(storageKey)
      } catch {}
      setNatija(data)
      if (avto) toast('Vaqt tugadi — test avtomatik yakunlandi!')
      else if (data.xpTuri === 'ozlashtirish' && data.berilganXp > 0) {
        toast.success(`Barakalla! Mavzu 80%+ ga o‘zlashtirildi! +${data.berilganXp} XP bonus`)
      } else if (data.berilganXp > 0) toast.success(`Test yakunlandi! +${data.berilganXp} XP`)
      else toast.success('Mashq yakunlandi!')
      if (onYakunlandi) onYakunlandi(data.berilganXp || 0)
    } catch {
      toast.error('Tarmoq xatosi')
      yakunChaqirildi.current = false
    } finally {
      setYuborilmoqda(false)
    }
  }

  // NATIJA VA TAHLIL EKRANI
  if (natija) {
    const baho = natija.baho || {}
    const reyting = natija.reyting || {}
    return (
      <div className="mx-auto max-w-lg px-4 pt-4 pb-20 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onOrqaga}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs font-bold text-white"
          >
            <Ikon nom="chap" olcham={15} />
            Testlarga qaytish
          </button>
          <span className="text-xs font-semibold text-slate-400 truncate">{test.mavzuNomi}</span>
        </div>

        <div className="rounded-3xl border border-cyan-400/25 bg-gradient-to-br from-[#10193a] to-[#1c1033] p-5 text-center space-y-3">
          <div className="text-xs font-bold uppercase tracking-wider text-cyan-300">{test.nomi}</div>
          <div className="text-4xl font-extrabold text-white">
            {baho.ball} <span className="text-xl text-slate-400">/ {baho.jamiSavollar}</span>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2 text-xs">
            <span className="rounded-full bg-cyan-500/20 px-3 py-1 font-bold text-cyan-200">
              {baho.foiz}% aniqlik
            </span>
            {natija.berilganXp > 0 && (
              <span className="rounded-full bg-emerald-500/20 px-3 py-1 font-bold text-emerald-200">
                +{natija.berilganXp} XP{' '}
                {natija.xpTuri === 'ozlashtirish' ? '(80%+ bonusi)' : 'qo‘shildi'}
              </span>
            )}
            {reyting.joriyOrin && (
              <span className="rounded-full bg-amber-500/20 px-3 py-1 font-bold text-amber-200">
                Joriy o‘rin: #{reyting.joriyOrin.orin}
              </span>
            )}
          </div>
          {(baho.foiz ?? 0) < 80 && (
            <div className="rounded-2xl border border-amber-400/35 bg-amber-500/15 px-3.5 py-2 text-xs text-amber-100">
              Mavzuni <strong>80%+</strong> ga yetkazib qayta yechsangiz, bir martalik{' '}
              <strong>+10 XP o‘zlashtirish bonusi</strong> beriladi!
            </div>
          )}
          <p className="text-[11px] text-slate-300 leading-relaxed">
            1-urinishingiz yakunlanganidan roppa-rosa 24 soat o‘tgach TOP-5 dagi o‘rningizga qarab
            +100 XP gacha qo‘shimcha bonus avtomatik beriladi.
          </p>
        </div>

        {/* Batafsil savollar tahlili (3/3 ketma-ket 80%+ olinguncha kalit yopiq) */}
        <div className="space-y-3">
          <h3 className="text-sm font-bold text-white">Javoblar tahlili</h3>
          {baho.kalitYopiq ? (
            <div className="rounded-2xl border border-amber-400/40 bg-amber-500/10 p-4 space-y-2 text-center">
              <div className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-amber-400/20 text-amber-300 mx-auto">
                <Ikon nom="qulf" olcham={20} />
              </div>
              <div className="text-sm font-extrabold text-white">
                Kalitlar hozircha yopiq ({baho.joriyKetmaKet || 0} / {baho.kerakliKetmaKet || 3})
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">
                To‘g‘ri javoblar va izohlarni ko‘rish hamda keyingi darsni ochish uchun ushbu testni
                ketma-ket <strong>{baho.kerakliKetmaKet || 3} marta {baho.otishFoiz || 80}%+</strong> natija bilan topshiring.
              </p>
            </div>
          ) : (
            (baho.tahlil || []).map((item) => (
            <div
              key={item.id}
              className={`rounded-2xl border p-4 space-y-2.5 ${
                item.togri
                  ? 'border-emerald-500/30 bg-emerald-500/5'
                  : 'border-rose-500/30 bg-rose-500/5'
              }`}
            >
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-bold text-slate-300">{item.tartib}-savol</span>
                <div className="flex items-center gap-2">
                  <span className={`font-bold ${item.togri ? 'text-emerald-300' : 'text-rose-300'}`}>
                    {item.togri ? 'To‘g‘ri ✓' : item.tanlanganId ? 'Xato ✗' : 'Belgilanmagan'}
                  </span>
                  <button
                    type="button"
                    onClick={() => savolSaqla(item.id)}
                    className={`rounded-lg border px-2 py-0.5 text-xs ${
                      saqlanganlar.has(`${test.id}:${item.id}`)
                        ? 'border-amber-400/50 bg-amber-400/20 text-amber-200'
                        : 'border-white/10 bg-white/5 text-slate-400'
                    }`}
                    title="Savolni saqlash"
                  >
                    {saqlanganlar.has(`${test.id}:${item.id}`) ? '★' : '☆'}
                  </button>
                </div>
              </div>
              <div className="text-sm text-white leading-relaxed">
                <BoyitilganMatn matn={item.matn} />
              </div>
              {item.rasmUrl && (
                <img
                  src={item.rasmUrl}
                  alt="Savol rasmi"
                  className="max-h-48 rounded-xl border border-white/10 object-contain"
                />
              )}
              <div className="space-y-1.5 text-xs">
                {item.variantlar.map((v) => {
                  const buTogri = v.id === item.togriId
                  const buTanlangan = v.id === item.tanlanganId
                  return (
                    <div
                      key={v.id}
                      className={`rounded-xl border px-3 py-2 flex items-start gap-2 ${
                        buTogri
                          ? 'border-emerald-400/50 bg-emerald-500/15 text-emerald-100'
                          : buTanlangan
                            ? 'border-rose-400/50 bg-rose-500/15 text-rose-100'
                            : 'border-white/10 bg-white/[0.02] text-slate-300'
                      }`}
                    >
                      <span className="font-bold uppercase shrink-0">{v.id})</span>
                      <div className="flex-1 min-w-0">
                        <BoyitilganMatn matn={v.matn} />
                      </div>
                    </div>
                  )
                })}
              </div>
              {item.izoh && (
                <div className="rounded-xl bg-white/5 px-3 py-2 text-xs text-cyan-100">
                  <strong className="text-cyan-300">Izoh: </strong>
                  <BoyitilganMatn matn={item.izoh} />
                </div>
              )}
            </div>
            ))
          )}
        </div>
      </div>
    )
  }

  // TEST YECHISH REJIMI
  const savol = savollar[indeks]
  const belgilanganSoni = Object.keys(javoblar).filter((k) => Boolean(javoblar[k])).length
  const xavfliVaqt = qolganSoniya <= 120

  return (
    <div className="mx-auto max-w-lg min-h-screen flex flex-col px-4 pt-3 pb-[max(16px,env(safe-area-inset-bottom))]">
      {/* Tepada boshqaruv + taymer */}
      <div className="flex items-center justify-between gap-2 pb-3 border-b border-white/10">
        <button
          type="button"
          onClick={() => setTasdiqModal('chiqish')}
          className="inline-flex items-center gap-1 rounded-xl border border-white/15 bg-white/5 px-2.5 py-2 text-xs font-semibold text-slate-200"
        >
          <Ikon nom="chap" olcham={14} />
          Orqaga
        </button>

        <div className="text-center min-w-0 flex-1 px-1">
          <div className="text-xs font-bold text-white truncate">{test.nomi}</div>
          <div className="text-[11px] text-slate-400">
            {indeks + 1} / {savollar.length} · {belgilanganSoni} belgilandi
          </div>
        </div>

        <div
          className={`shrink-0 rounded-xl border px-3 py-1.5 font-mono text-sm font-extrabold ${
            xavfliVaqt
              ? 'border-rose-400/50 bg-rose-500/20 text-rose-200 animate-pulse'
              : 'border-cyan-400/35 bg-cyan-500/15 text-cyan-200'
          }`}
        >
          {vaqtFormatla(qolganSoniya)}
        </div>
      </div>

      {/* Savollar navigatori */}
      <div className="flex gap-1.5 overflow-x-auto py-2.5 no-scrollbar">
        {savollar.map((s, idx) => {
          const joriy = idx === indeks
          const belgi = Boolean(javoblar[s.id])
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => setIndeks(idx)}
              className={`h-8 min-w-[32px] px-2 rounded-lg text-xs font-bold shrink-0 transition-all ${
                joriy
                  ? 'bg-gradient-to-r from-cyan-500 to-fuchsia-500 text-white'
                  : belgi
                    ? 'bg-emerald-500/25 border border-emerald-400/40 text-emerald-200'
                    : 'bg-white/5 border border-white/10 text-slate-400'
              }`}
            >
              {idx + 1}
            </button>
          )
        })}
      </div>

      {/* Savol kartasi (savol almashganda 120Hz silliq kirish) */}
      {savol && (
        <div key={savol.id} className="jda-silliq-ekran flex-1 py-2 space-y-3">
          <div className="rounded-2xl border border-white/10 bg-[#0e1633] p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="text-xs font-bold text-cyan-300">{savol.tartib}-savol</div>
              <button
                type="button"
                onClick={() => savolSaqla(savol.id)}
                className={`rounded-lg border px-2.5 py-1 text-xs font-bold ${
                  saqlanganlar.has(`${test.id}:${savol.id}`)
                    ? 'border-amber-400/50 bg-amber-400/20 text-amber-200'
                    : 'border-white/15 bg-white/5 text-slate-300'
                }`}
              >
                {saqlanganlar.has(`${test.id}:${savol.id}`) ? '★ Saqlandi' : '☆ Saqlash'}
              </button>
            </div>
            <div className="text-[15px] text-white leading-relaxed">
              <BoyitilganMatn matn={savol.matn} />
            </div>
            {savol.rasmUrl && (
              <button type="button" onClick={() => setKengRasm(savol.rasmUrl)} className="block w-full">
                <img
                  src={savol.rasmUrl}
                  alt="Savol rasmi"
                  className="mx-auto max-h-56 rounded-xl border border-white/10 object-contain"
                />
                <span className="block text-[10px] text-slate-400 mt-1">Kattalashtirish uchun bosing</span>
              </button>
            )}
          </div>

          <div className="space-y-2.5">
            {savol.variantlar.map((v, vIdx) => {
              const harf = String.fromCharCode(65 + vIdx)
              const tanlangan = javoblar[savol.id] === v.id
              return (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => {
                    if (typeof navigator !== 'undefined' && navigator.vibrate) navigator.vibrate(8)
                    setJavoblar((prev) => ({ ...prev, [savol.id]: v.id }))
                  }}
                  className={`jda-bosish w-full text-left rounded-2xl border p-3.5 min-h-[52px] flex items-start gap-3 ${
                    tanlangan
                      ? 'border-cyan-400 bg-cyan-500/20 text-white shadow-[0_0_20px_rgba(34,211,238,0.18)]'
                      : 'border-white/10 bg-[#0d142c] text-slate-200 hover:border-white/25'
                  }`}
                >
                  <span
                    className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-xs font-bold ${
                      tanlangan ? 'bg-cyan-400 text-slate-950' : 'bg-white/10 text-slate-300'
                    }`}
                  >
                    {harf}
                  </span>
                  <div className="flex-1 min-w-0 text-sm leading-relaxed">
                    <BoyitilganMatn matn={v.matn} />
                  </div>
                </button>
              )
            })}
          </div>
        </div>
      )}

      {/* Pastki tugmalar */}
      <div className="pt-3 mt-2 border-t border-white/10 flex items-center gap-2">
        <button
          type="button"
          disabled={indeks === 0}
          onClick={() => setIndeks((i) => Math.max(0, i - 1))}
          className="rounded-xl border border-white/15 bg-white/5 px-4 py-3 text-xs font-bold text-white disabled:opacity-35"
        >
          Oldingi
        </button>

        {indeks < savollar.length - 1 ? (
          <button
            type="button"
            onClick={() => setIndeks((i) => Math.min(savollar.length - 1, i + 1))}
            className="flex-1 rounded-xl bg-white/15 py-3 text-xs font-bold text-white"
          >
            Keyingi savol
          </button>
        ) : (
          <button
            type="button"
            disabled={yuborilmoqda}
            onClick={() => {
              if (belgilanganSoni < savollar.length) {
                setTasdiqModal('yakunlash')
                return
              }
              yakunlashAmal(false)
            }}
            className="flex-1 rounded-xl bg-gradient-to-r from-cyan-500 to-fuchsia-500 py-3 text-xs font-extrabold text-white shadow-lg disabled:opacity-50"
          >
            {yuborilmoqda ? 'Tekshirilmoqda...' : 'Testni yakunlash'}
          </button>
        )}
      </div>

      {tasdiqModal && (
        <div
          onClick={() => setTasdiqModal(null)}
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-3xl border border-white/15 bg-[#0d142c] p-5 space-y-3"
          >
            <div className="text-base font-extrabold text-white">
              {tasdiqModal === 'chiqish' ? 'Testdan chiqasizmi?' : 'Testni yakunlaysizmi?'}
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              {tasdiqModal === 'chiqish'
                ? 'Taymer serverda davom etadi. Javoblaringiz saqlangan, keyinroq davom ettira olasiz.'
                : `${savollar.length - belgilanganSoni} ta savol hali belgilanmagan. Baribir yakunlaysizmi?`}
            </p>
            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={() => setTasdiqModal(null)}
                className="flex-1 rounded-xl border border-white/15 bg-white/5 py-2.5 text-xs font-bold text-slate-200"
              >
                Bekor
              </button>
              <button
                type="button"
                onClick={() => {
                  const amal = tasdiqModal
                  setTasdiqModal(null)
                  if (amal === 'chiqish') onOrqaga()
                  else yakunlashAmal(false)
                }}
                className="flex-1 rounded-xl bg-gradient-to-r from-cyan-500 to-fuchsia-500 py-2.5 text-xs font-extrabold text-white"
              >
                {tasdiqModal === 'chiqish' ? 'Ha, chiqish' : 'Ha, yakunlash'}
              </button>
            </div>
          </div>
        </div>
      )}

      {kengRasm && (
        <div
          onClick={() => setKengRasm(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4"
        >
          <img src={kengRasm} alt="Katta rasm" className="max-h-[85vh] max-w-full rounded-xl object-contain" />
        </div>
      )}
    </div>
  )
}
