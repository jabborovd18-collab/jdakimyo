'use client'

import { useEffect, useRef, useState } from 'react'
import toast from 'react-hot-toast'
import BoyitilganMatn from '@/components/BoyitilganMatn'
import IlovaSavolShikoyati from './IlovaSavolShikoyati'
import shisha from './IlovaQuizShishasi.module.css'
import Ikon from '@/components/Ikon'
import { ilovaFetch } from '@/lib/ilova-fetch'
import IlovaKimyoVositalariModal from './IlovaKimyoVositalariModal'
import IlovaTestNatijaEkrani from './IlovaTestNatijaEkrani'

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
  onQaytaYech = null,
  onShikoyatYubor,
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
  const [rasmXatolari, setRasmXatolari] = useState({})
  const rasmHolati = (url, xato) => setRasmXatolari((old) => ({ ...old, [url]: xato }))
  const [kengRasm, setKengRasm] = useState(null)
  const [vositaOchiq, setVositaOchiq] = useState(false)
  const [tasdiqModal, setTasdiqModal] = useState(null) // 'chiqish' | 'yakunlash' | null
  useEffect(() => {
    if (typeof document === 'undefined' || (!tasdiqModal && !kengRasm)) return undefined
    const oldOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKey = (e) => {
      if (e.key !== 'Escape') return
      if (kengRasm) setKengRasm(null)
      else if (tasdiqModal) setTasdiqModal(null)
    }
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = oldOverflow
      window.removeEventListener('keydown', onKey)
    }
  }, [tasdiqModal, kengRasm])

  const yakunChaqirildi = useRef(false)
  const yuborilmoqdaRef = useRef(false)
  const autoSaveTimerRef = useRef(null)
  const saveXatoSoniRef = useRef(0)
  const oxirgiSaqlanganJsonRef = useRef(JSON.stringify(javoblar))
  const tugashDeadlineRef = useRef(
    Date.now() + (urinish.qolganSoniya ?? (test.vaqtDaqiqa || 20) * 60) * 1000,
  )
  const javobRef = useRef(javoblar)
  javobRef.current = javoblar

  const servergaSaqla = async (keepalive = false) => {
    const joriyJson = JSON.stringify(javobRef.current)
    if (joriyJson === oxirgiSaqlanganJsonRef.current) return
    try {
      const r = await ilovaFetch('/api/ilova/kurs/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ amal: 'saqlash', urinishId: urinish.id, javoblar: javobRef.current }),
        timeoutMs: keepalive ? 4000 : 12000,
        keepalive,
      })
      if (r.ok) {
        oxirgiSaqlanganJsonRef.current = joriyJson
        saveXatoSoniRef.current = 0
      } else if (!keepalive && r.status >= 500) {
        saveXatoSoniRef.current = Math.min(4, saveXatoSoniRef.current + 1)
      }
    } catch {
      if (!keepalive) {
        saveXatoSoniRef.current = Math.min(4, saveXatoSoniRef.current + 1)
        const kutishMs = Math.min(20000, 1500 * Math.pow(2, saveXatoSoniRef.current - 1))
        if (autoSaveTimerRef.current) clearTimeout(autoSaveTimerRef.current)
        autoSaveTimerRef.current = setTimeout(() => {
          if (typeof navigator === 'undefined' || navigator.onLine !== false) servergaSaqla(false)
        }, kutishMs)
      }
    }
  }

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
    const onVisible = () => { if (!document.hidden) yangila() }
    document.addEventListener('visibilitychange', onVisible)
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', onVisible) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [natija])

  useEffect(() => {
    if (natija) return undefined
    const joriyJson = JSON.stringify(javoblar)
    try { localStorage.setItem(storageKey, joriyJson) } catch {}
    if (joriyJson === oxirgiSaqlanganJsonRef.current) return undefined
    autoSaveTimerRef.current = setTimeout(() => { servergaSaqla(false) }, 1100)
    return () => { if (autoSaveTimerRef.current) clearTimeout(autoSaveTimerRef.current) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [javoblar, natija, storageKey, urinish.id])

  useEffect(() => {
    if (natija || typeof window === 'undefined') return undefined
    const onOnline = () => {
      saveXatoSoniRef.current = 0
      servergaSaqla(false)
    }
    window.addEventListener('online', onOnline)
    return () => window.removeEventListener('online', onOnline)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [natija, urinish.id])

  async function yakunlashAmal(avto = false) {
    if (yuborilmoqdaRef.current || yuborilmoqda) return
    yuborilmoqdaRef.current = true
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
      yuborilmoqdaRef.current = false
      setYuborilmoqda(false)
    }
  }

  // NATIJA VA TAHLIL EKRANI
  if (natija) {
    return (
      <IlovaTestNatijaEkrani
        test={test}
        natija={natija}
        saqlanganlar={saqlanganlar}
        savolSaqla={savolSaqla}
        onOrqaga={onOrqaga}
        onQaytaYech={onQaytaYech}
      />
    )
  }

  // TEST YECHISH REJIMI
  if (!savollar.length) {
    return (
      <div className="mx-auto max-w-lg min-h-screen flex flex-col items-center justify-center px-4 text-center space-y-4">
        <div className="rounded-3xl border border-[var(--ilova-border)] bg-[var(--ilova-surface)] p-6 space-y-3 w-full">
          <div className="text-base font-extrabold text-white">Test savollari topilmadi</div>
          <p className="text-xs text-slate-300">
            Bu testga hali savollar biriktirilmagan yoki vaqtincha bo‘sh.
          </p>
          <button
            type="button"
            onClick={onOrqaga}
            className="min-h-[44px] rounded-xl bg-[var(--ilova-accent)] px-5 py-2.5 text-xs font-extrabold text-slate-950"
          >
            Testlarga qaytish
          </button>
        </div>
      </div>
    )
  }

  const savol = savollar[indeks]
  const belgilanganSoni = Object.keys(javoblar).filter((k) => Boolean(javoblar[k])).length
  const xavfliVaqt = qolganSoniya <= 120

  return (
    <div className={shisha.ekran}>
      {/* Tepada boshqaruv + taymer */}
      <div className="flex items-center justify-between gap-2 pb-3 border-b border-[var(--ilova-border)]">
        <button
          type="button"
          onClick={() => setTasdiqModal('chiqish')}
          className="min-h-[44px] inline-flex items-center gap-1 rounded-xl border border-[var(--ilova-border)] bg-white/5 px-3 py-2 text-xs font-semibold text-slate-200"
        >
          <Ikon nom="chap" olcham={14} />
          Orqaga
        </button>

        <div className="text-center min-w-0 flex-1 px-1">
          <div className="text-sm font-bold text-white leading-tight">{test.nomi}</div>
          <div className="text-xs text-slate-400">
            {indeks + 1} / {savollar.length} · {belgilanganSoni} belgilandi
          </div>
        </div>

        <button
          type="button"
          onClick={() => setVositaOchiq(true)}
          title="Mendeleyev jadvali, eruvchanlik va kalkulyator"
          className="min-h-[44px] shrink-0 rounded-xl border border-cyan-400/35 bg-cyan-500/10 px-3 py-1.5 text-xs font-bold text-cyan-200 hover:bg-cyan-500/20"
        >
          Jadval
        </button>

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
      <IlovaKimyoVositalariModal ochiq={vositaOchiq} onYop={() => setVositaOchiq(false)} />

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
              className={`min-h-[44px] min-w-[44px] px-2 rounded-lg text-xs font-bold shrink-0 transition-all ${
                joriy
                  ? 'bg-[var(--ilova-accent)] text-slate-950'
                  : belgi
                    ? 'bg-emerald-500/25 border border-emerald-400/40 text-emerald-200'
                    : 'bg-white/5 border border-[var(--ilova-border)] text-slate-400'
              }`}
            >
              {idx + 1}
            </button>
          )
        })}
      </div>

      {/* Savol kartasi */}
      {savol && (
        <div key={savol.id} className="jda-silliq-ekran flex-1 py-2 space-y-3">
          <div className={shisha.savol}>
            <div className="flex items-center justify-between gap-2">
              <div className="text-xs font-bold text-cyan-300">{savol.tartib}-savol</div>
              <div className="ml-auto flex items-center gap-1">
                <IlovaSavolShikoyati key={savol.id} testId={test.id} urinishId={urinish.id} savolId={savol.id} onYubor={onShikoyatYubor} />
              <button
                type="button"
                onClick={() => savolSaqla(savol.id)}
                className={`min-h-[44px] rounded-lg border px-3 py-1 text-xs font-bold ${
                  saqlanganlar.has(`${test.id}:${savol.id}`)
                    ? 'border-amber-400/50 bg-amber-400/20 text-amber-200'
                    : 'border-[var(--ilova-border)] bg-white/5 text-slate-300'
                }`}
              >
                {saqlanganlar.has(`${test.id}:${savol.id}`) ? '★ Saqlandi' : '☆ Saqlash'}
              </button>
              </div>
            </div>
            <div className="text-lg font-bold text-[var(--ilova-text)] leading-snug">
              <BoyitilganMatn matn={savol.matn} />
            </div>
            {savol.rasmUrl && (rasmXatolari[savol.rasmUrl] ? (
              <button type="button" onClick={() => rasmHolati(savol.rasmUrl, false)} className="min-h-[44px] rounded-xl border border-[var(--ilova-border)] p-3 text-sm">Rasm yuklanmadi. Qayta urinish</button>
            ) : (
              <button type="button" onClick={() => setKengRasm({ url: savol.rasmUrl, nom: "Savol rasmi" })} className="block w-full">
                <img
                  src={savol.rasmUrl}
                  onError={() => rasmHolati(savol.rasmUrl, true)}
                  alt="Savol rasmi"
                  className={shisha.rasm}
                />
                <span className="block pt-1.5 text-xs text-[var(--ilova-muted)]">Kattalashtirish uchun bosing</span>
              </button>
            ))}
          </div>

          <div className={shisha.javoblar} data-rasmli={savol.variantlar.every((v) => v.rasmUrl && !v.matn)}>
            {savol.variantlar.map((v, vIdx) => {
              const harf = String.fromCharCode(65 + vIdx)
              const tanlangan = javoblar[savol.id] === v.id
              return (
                <div key={v.id} className={shisha.javob} data-tanlangan={tanlangan}>
                  <button
                    aria-pressed={tanlangan}
                    type="button"
                    onClick={() => {
                      if (typeof navigator !== 'undefined' && navigator.vibrate) navigator.vibrate(8)
                      setJavoblar((prev) => ({ ...prev, [savol.id]: v.id }))
                    }}
                    className={shisha.variant}
                  >
                    <span
                      className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-xs font-bold ${
                        tanlangan ? 'bg-cyan-400 text-slate-950' : 'bg-white/10 text-slate-300'
                      }`}
                    >
                      {harf}
                    </span>
                    <div className="flex-1 min-w-0 text-sm leading-relaxed">
                      {v.rasmUrl && rasmXatolari[v.rasmUrl] && <span className="text-xs">Rasm yuklanmadi</span>}
                      {v.rasmUrl && !rasmXatolari[v.rasmUrl] && <img onError={() => rasmHolati(v.rasmUrl, true)} src={v.rasmUrl} alt={`${harf} variant rasmi`} className={shisha.variantRasmi} />}
                      <BoyitilganMatn matn={v.matn} />
                    </div>
                  </button>
                  {v.rasmUrl && (
                    <button type="button" className={shisha.kattalashtir}
                      aria-label={rasmXatolari[v.rasmUrl] ? `${harf} variant rasmini qayta yuklash` : `${harf} variant rasmini kattalashtirish`}
                      onClick={() => rasmXatolari[v.rasmUrl] ? rasmHolati(v.rasmUrl, false) : setKengRasm({ url: v.rasmUrl, nom: `${harf} variant rasmi` })}>
                      {rasmXatolari[v.rasmUrl] ? 'Qayta urinish' : 'Kattalashtirish'}
                    </button>
                  )}
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* Pastki tugmalar */}
      <div className="pt-3 mt-2 border-t border-[var(--ilova-border)] flex items-center gap-2">
        <button
          type="button"
          disabled={indeks === 0}
          onClick={() => setIndeks((i) => Math.max(0, i - 1))}
          className="min-h-[44px] rounded-xl border border-[var(--ilova-border)] bg-white/5 px-4 py-3 text-xs font-bold text-white disabled:opacity-35"
        >
          Oldingi
        </button>

        {indeks < savollar.length - 1 ? (
          <button
            type="button"
            onClick={() => setIndeks((i) => Math.min(savollar.length - 1, i + 1))}
            className={shisha.keyingi}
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
            className="min-h-[44px] flex-1 rounded-xl bg-[var(--ilova-accent)] py-3 text-xs font-extrabold text-slate-950 shadow-lg disabled:opacity-50"
          >
            {yuborilmoqda ? 'Tekshirilmoqda...' : 'Testni yakunlash'}
          </button>
        )}
      </div>

      {tasdiqModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Test tasdig‘i"
          onClick={() => setTasdiqModal(null)}
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-3xl border border-[var(--ilova-border)] bg-[var(--ilova-surface)] p-5 space-y-3"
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
                className="min-h-[44px] flex-1 rounded-xl border border-[var(--ilova-border)] bg-white/5 py-2.5 text-xs font-bold text-slate-200"
              >
                Bekor
              </button>
              <button
                type="button"
                onClick={async () => {
                  const amal = tasdiqModal
                  setTasdiqModal(null)
                  if (amal === 'chiqish') {
                    if (autoSaveTimerRef.current) {
                      clearTimeout(autoSaveTimerRef.current)
                      autoSaveTimerRef.current = null
                    }
                    await Promise.race([servergaSaqla(true), new Promise((r) => setTimeout(r, 900))])
                    onOrqaga()
                  } else {
                    yakunlashAmal(false)
                  }
                }}
                className="min-h-[44px] flex-1 rounded-xl bg-[var(--ilova-accent)] py-2.5 text-xs font-extrabold text-slate-950"
              >
                {tasdiqModal === 'chiqish' ? 'Ha, chiqish' : 'Ha, yakunlash'}
              </button>
            </div>
          </div>
        </div>
      )}

      {kengRasm && (
        <dialog
          ref={(oyna) => { if (oyna && !oyna.open) oyna.showModal() }}
          aria-label={kengRasm.nom}
          className={shisha.kattaRasm}
          onCancel={() => setKengRasm(null)}
          onClick={(e) => { if (e.target === e.currentTarget) setKengRasm(null) }}
        >
          <button type="button" onClick={() => setKengRasm(null)}>Yopish</button>
          <img src={kengRasm.url} alt={kengRasm.nom} />
        </dialog>
      )}
    </div>
  )
}
