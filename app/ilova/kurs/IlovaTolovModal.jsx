'use client'

import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import Ikon from '@/components/Ikon'
import { ilovaFetch } from '@/lib/ilova-fetch'

function pulFormat(som) {
  return `${Number(som || 0).toLocaleString('uz-UZ')} so‘m`
}

/**
 * Yopiq kurs/chorakni ochish uchun modal:
 * 1) Yangi Telegram ulangan o'quvchiga 3 kunlik bepul sinov (1..3-darslar)
 * 2) Karta raqami + noyob dumli summa + chek skrinshotini yuklash
 */
export default function IlovaTolovModal({
  kurs,
  sinovHuquqi = null,
  onYopish,
  onTelegramgaOtish,
  onYangila,
}) {
  const [yuklanmoqda, setYuklanmoqda] = useState(false)
  const [tolovMalumot, setTolovMalumot] = useState(null) // { tolov, karta }
  const [faylYuklanmoqda, setFaylYuklanmoqda] = useState(false)
  const [yuborildiXabar, setYuborildiXabar] = useState('')
  const [oxirgiTolovlar, setOxirgiTolovlar] = useState([])

  useEffect(() => {
    let bekor = false
    ilovaFetch('/api/ilova/kurs/tolov', { cache: 'no-store', timeoutMs: 12000, retry: 1 })
      .then((r) => r.json())
      .then((d) => {
        if (!bekor && d?.success) {
          setOxirgiTolovlar(d.tolovlar || [])
        }
      })
      .catch(() => {})
    return () => {
      bekor = true
    }
  }, [kurs?.id])

  const sinovniYoq = async () => {
    setYuklanmoqda(true)
    try {
      const res = await ilovaFetch('/api/ilova/kurs/sinov', {
        method: 'POST',
        timeoutMs: 15000,
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        toast.error(data.error || 'Sinovni yoqib bo‘lmadi')
        return
      }
      toast.success('3 kunlik sinov ochildi (1–3-darslar)!')
      await onYangila?.()
      onYopish?.()
    } catch {
      toast.error('Serverga ulanib bo‘lmadi')
    } finally {
      setYuklanmoqda(false)
    }
  }

  const tolovniBoshla = async () => {
    if (!kurs?.id) return
    setYuklanmoqda(true)
    setYuborildiXabar('')
    try {
      const res = await ilovaFetch('/api/ilova/kurs/tolov', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ kursId: kurs.id }),
        timeoutMs: 15000,
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        toast.error(data.error || 'To‘lovni boshlab bo‘lmadi')
        return
      }
      setTolovMalumot({ tolov: data.tolov, karta: data.karta })
    } catch {
      toast.error('Serverga ulanib bo‘lmadi')
    } finally {
      setYuklanmoqda(false)
    }
  }

  const chekYukla = async (e) => {
    const file = e.target.files?.[0]
    if (!file || !tolovMalumot?.tolov?.id) return
    setFaylYuklanmoqda(true)
    try {
      const fd = new FormData()
      fd.append('tolovId', tolovMalumot.tolov.id)
      fd.append('file', file)
      const res = await ilovaFetch('/api/ilova/kurs/tolov', { method: 'POST', body: fd, timeoutMs: 35000 })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        toast.error(data.error || 'Chekni yuklab bo‘lmadi')
        return
      }
      setYuborildiXabar(data.xabar || 'Chek tekshiruvga yuborildi!')
      toast.success('Chek yuborildi ✓')
      await onYangila?.()
    } catch {
      toast.error('Chek yuklashda xatolik')
    } finally {
      setFaylYuklanmoqda(false)
      e.target.value = ''
    }
  }

  const nusxaOl = async (matn, nom) => {
    try {
      await navigator.clipboard.writeText(String(matn))
      toast.success(`${nom} nusxalandi`)
    } catch {
      toast.error('Nusxalab bo‘lmadi')
    }
  }

  useEffect(() => {
    if (typeof document === 'undefined') return undefined
    const oldOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKey = (e) => {
      if (e.key === 'Escape') onYopish?.()
    }
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = oldOverflow
      window.removeEventListener('keydown', onKey)
    }
  }, [onYopish])

  const narx = kurs?.narxSom != null ? Math.max(0, Number(kurs.narxSom)) : 150000
  const shuKursKutilmoqda = oxirgiTolovlar.find(
    (t) => t.kursId === kurs?.id && t.holat === 'kutilmoqda' && t.chekRasmUrl,
  )

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={kurs?.nomi || 'Kurs obunasi'}
      onClick={onYopish}
      className="fixed inset-0 z-[95] flex items-end sm:items-center justify-center bg-black/80 p-3 sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="jda-sheet-kirish jda-scroll w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-3xl border border-[var(--ilova-border)] bg-[var(--ilova-surface)] p-5 space-y-4 shadow-2xl"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/20 px-2.5 py-0.5 text-xs font-bold text-amber-200">
              <Ikon nom="qulf" olcham={12} /> Obuna bo‘limi
            </span>
            <h3 className="text-base font-extrabold text-white mt-1.5">{kurs?.nomi}</h3>
            {kurs?.tavsif && <p className="text-xs text-slate-300 mt-1">{kurs.tavsif}</p>}
          </div>
          <button
            type="button"
            onClick={onYopish}
            aria-label="Yopish"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[var(--ilova-border)] bg-white/5 text-sm text-slate-300"
          >
            ✕
          </button>
        </div>

        {/* 1. 3 kunlik bepul sinov taklifi */}
        {sinovHuquqi?.mumkin && (
          <div className="rounded-2xl border border-emerald-400/35 bg-emerald-500/10 p-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="inline-flex items-center gap-1.5 text-xs font-extrabold text-emerald-200">
                <Ikon nom="vaqt" olcham={14} className="text-emerald-300" /> {sinovHuquqi.sinovKun || 3} kunlik bepul sinov
              </div>
              <span className="rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-xs font-bold text-emerald-300">
                1–{sinovHuquqi.sinovDarsSoni || 3}-darslar
              </span>
            </div>
            <p className="text-xs text-slate-200 leading-relaxed">
              Dastlabki {sinovHuquqi.sinovDarsSoni || 3} ta darsni bepul ochib sinab ko‘ring.
            </p>
            <button
              type="button"
              disabled={yuklanmoqda}
              onClick={sinovniYoq}
              className="jda-bosish min-h-[44px] w-full rounded-xl bg-emerald-500 py-2.5 text-xs font-extrabold text-slate-950 disabled:opacity-50"
            >
              {yuklanmoqda ? 'Yoqilmoqda...' : `${sinovHuquqi.sinovKun || 3} kunlik sinovni boshlash →`}
            </button>
          </div>
        )}

        {sinovHuquqi?.sabab === 'tg_ulanmagan' && (
          <div className="rounded-2xl border border-cyan-400/30 bg-cyan-500/10 p-3.5 space-y-2">
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-cyan-200">
              <Ikon nom="sovga" olcham={14} className="text-cyan-300 shrink-0" />
              <span>Bepul sinov uchun Telegramni ulang</span>
            </div>
            <p className="text-xs text-slate-300">
              Telegram ulangach darhol 1–3-darslar bepul ochiladi.
            </p>
            {onTelegramgaOtish && (
              <button
                type="button"
                onClick={() => {
                  onYopish?.()
                  onTelegramgaOtish()
                }}
                className="jda-bosish min-h-[44px] w-full rounded-xl border border-cyan-400/40 bg-cyan-500/20 py-2 text-xs font-bold text-cyan-100"
              >
                Telegramni ulash →
              </button>
            )}
          </div>
        )}

        {/* 2. Karta orqali to'lov + chek */}
        {yuborildiXabar ? (
          <div className="rounded-2xl border border-emerald-400/40 bg-emerald-500/15 p-4 text-center space-y-2">
            <div className="inline-flex items-center justify-center gap-1.5 text-sm font-extrabold text-emerald-200">
              <Ikon nom="tasdiq" olcham={17} className="text-emerald-300" />
              <span>{yuborildiXabar}</span>
            </div>
            <p className="text-xs text-slate-200">
              Tasdiqlangach Telegram va ilova orqali xabar keladi.
            </p>
          </div>
        ) : shuKursKutilmoqda && !tolovMalumot ? (
          <div className="rounded-2xl border border-amber-400/35 bg-amber-500/10 p-3.5 space-y-1.5">
            <div className="inline-flex items-center gap-1.5 text-xs font-extrabold text-amber-200">
              <Ikon nom="vaqt" olcham={14} className="text-amber-300" />
              <span>Chekingiz ko‘rib chiqilmoqda</span>
            </div>
            <p className="text-xs text-slate-200">
              Summa: <strong>{pulFormat(shuKursKutilmoqda.noyobSumma)}</strong> · Kod:{' '}
              <span className="font-mono">{shuKursKutilmoqda.tranzaksiyaId}</span>
            </p>
          </div>
        ) : tolovMalumot ? (
          <div className="rounded-2xl border border-cyan-400/35 bg-[var(--ilova-bg)] p-4 space-y-3">
            <div className="text-xs font-extrabold text-white">Karta orqali o‘tkazma</div>
            <p className="text-xs text-amber-200 leading-relaxed">
              Chek tez aniqlanishi uchun <strong>aynan ko‘rsatilgan noyob summani</strong> o‘tkazing va chek rasmini yuklang:
            </p>

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2 rounded-xl border border-[var(--ilova-border)] bg-white/5 px-3 py-2">
                <div>
                  <div className="text-xs text-slate-400">Karta raqami</div>
                  <div className="font-mono text-sm font-extrabold text-white">
                    {tolovMalumot.karta.tolovKartaRaqam}
                  </div>
                  {tolovMalumot.karta.tolovKartaEgasi && (
                    <div className="text-xs text-slate-300">{tolovMalumot.karta.tolovKartaEgasi}</div>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => nusxaOl(tolovMalumot.karta.tolovKartaRaqam, 'Karta raqami')}
                  className="min-h-[44px] rounded-lg bg-white/10 px-3 py-1.5 text-xs font-bold text-cyan-200"
                >
                  Nusxa
                </button>
              </div>

              <div className="flex items-center justify-between gap-2 rounded-xl border border-cyan-400/30 bg-cyan-500/10 px-3 py-2">
                <div>
                  <div className="text-xs text-cyan-200">Aniq o‘tkazma summasi</div>
                  <div className="font-mono text-base font-extrabold text-cyan-300">
                    {pulFormat(tolovMalumot.tolov.noyobSumma)}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => nusxaOl(tolovMalumot.tolov.noyobSumma, 'Summa')}
                  className="min-h-[44px] rounded-lg bg-cyan-500/20 px-3 py-1.5 text-xs font-bold text-cyan-200"
                >
                  Nusxa
                </button>
              </div>
            </div>

            {tolovMalumot.karta.tolovIzoh && (
              <p className="text-xs text-slate-400">{tolovMalumot.karta.tolovIzoh}</p>
            )}

            <label className="jda-bosish min-h-[44px] inline-flex w-full items-center justify-center gap-1.5 cursor-pointer rounded-xl bg-[var(--ilova-accent)] py-3 text-center text-xs font-extrabold text-slate-950 shadow">
              <Ikon nom="ilova" olcham={14} />
              <span>{faylYuklanmoqda ? 'Chek yuborilmoqda...' : 'Chek skrinshotini yuklash'}</span>
              <input
                type="file"
                accept="image/*"
                disabled={faylYuklanmoqda}
                onChange={chekYukla}
                className="hidden"
              />
            </label>
          </div>
        ) : narx <= 0 ? (
          <div className="rounded-2xl border border-[var(--ilova-border)] bg-[var(--ilova-bg)] p-4 text-center text-xs text-slate-300">
            Ushbu bo‘lim narxi ichki choraklarida belgilangan.
          </div>
        ) : (
          <div className="rounded-2xl border border-[var(--ilova-border)] bg-[var(--ilova-bg)] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-300">To‘liq ochish narxi:</span>
              <span className="text-base font-extrabold text-cyan-300">{pulFormat(narx)}</span>
            </div>
            <div className="text-xs text-slate-400">
              Muddat: {kurs?.obunaKun > 0 ? `${kurs.obunaKun} kun` : 'Doimiy'} · Barcha darslar, PDF qo‘llanmalar va testlar
            </div>
            <button
              type="button"
              disabled={yuklanmoqda}
              onClick={tolovniBoshla}
              className="jda-bosish min-h-[44px] w-full rounded-xl bg-[var(--ilova-accent)] py-3 text-xs font-extrabold text-slate-950 shadow disabled:opacity-50"
            >
              {yuklanmoqda ? 'Tayyorlanmoqda...' : 'Karta orqali to‘lash →'}
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
