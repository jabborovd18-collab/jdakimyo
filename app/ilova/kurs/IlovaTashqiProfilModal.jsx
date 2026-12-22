'use client'

import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import Ikon from '@/components/Ikon'
import { ilovaFetch } from '@/lib/ilova-fetch'
import { scrollQulfla } from '@/lib/scroll-qulf'

const LIGA_RANG_DARK = {
  bronza: 'border-amber-600/40 bg-amber-600/15 text-amber-300',
  kumush: 'border-slate-300/40 bg-slate-300/15 text-slate-200',
  oltin: 'border-amber-400/50 bg-amber-400/20 text-amber-200',
  platina: 'border-cyan-400/50 bg-cyan-400/20 text-cyan-200',
  olmos: 'border-emerald-300/60 bg-emerald-400/25 text-emerald-200',
}

const LIGA_RANG_LIGHT = {
  bronza: 'border-amber-600/35 bg-amber-100 text-amber-900',
  kumush: 'border-slate-400/40 bg-slate-200/80 text-slate-800',
  oltin: 'border-amber-500/45 bg-amber-100 text-amber-900',
  platina: 'border-cyan-600/35 bg-cyan-100 text-cyan-900',
  olmos: 'border-emerald-600/40 bg-emerald-100 text-emerald-900',
}

function boshHarflar(ism = '') {
  const q = String(ism || '').trim().split(/\s+/).filter(Boolean)
  if (!q.length) return '?'
  if (q.length === 1) return q[0].slice(0, 2).toUpperCase()
  return (q[0][0] + q[1][0]).toUpperCase()
}

export default function IlovaTashqiProfilModal({
  profilId,
  tema = '',
  ichkarida = false,
  registerBackInterceptor = null,
  onYop,
}) {
  const [yuklanmoqda, setYuklanmoqda] = useState(false)
  const [malumot, setMalumot] = useState(null)
  const [xato, setXato] = useState('')
  const [avatarXato, setAvatarXato] = useState(false)

  useEffect(() => {
    setAvatarXato(false)
  }, [profilId, malumot?.profil?.avatar])

  useEffect(() => {
    if (!profilId || ichkarida || typeof document === 'undefined') return undefined
    return scrollQulfla()
  }, [profilId, ichkarida])

  useEffect(() => {
    if (!profilId || !registerBackInterceptor) return undefined
    return registerBackInterceptor(() => {
      onYop?.()
      return true
    })
  }, [profilId, registerBackInterceptor, onYop])

  useEffect(() => {
    if (!profilId) {
      setMalumot(null)
      setXato('')
      return undefined
    }
    let faol = true
    const controller = new AbortController()
    setYuklanmoqda(true)
    setMalumot(null)
    setXato('')
    ilovaFetch(`/api/ilova/kurs/profil/${encodeURIComponent(profilId)}`, {
      timeoutMs: 12000,
      signal: controller.signal,
    })
      .then(async (res) => {
        const json = await res.json().catch(() => null)
        if (!faol) return
        if (res.ok && json?.ok) {
          setMalumot(json)
        } else {
          setXato(json?.error || 'Profilni yuklab bo‘lmadi')
        }
      })
      .catch((err) => {
        if (!faol || err?.name === 'AbortError') return
        setXato('Internet uzildi yoki server javob bermadi')
      })
      .finally(() => {
        if (faol) setYuklanmoqda(false)
      })
    return () => {
      faol = false
      controller.abort()
    }
  }, [profilId])

  useEffect(() => {
    if (!profilId || typeof document === 'undefined') return undefined
    const onKey = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        e.stopPropagation()
        onYop?.()
      }
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [profilId, onYop])

  if (!profilId || typeof document === 'undefined') return null

  const p = malumot?.profil || null
  const arena = p?.arena || null
  const oyinlar = arena?.oyinlarBoyicha || {}
  const maxfiy = Boolean(malumot?.maxfiy)
  const faolTema = tema || document.querySelector('[data-tema]')?.getAttribute('data-tema') || 'dark'
  const yorug = faolTema === 'light'
  const ligaRanglar = yorug ? LIGA_RANG_LIGHT : LIGA_RANG_DARK

  const kontent = (
    <div
      data-tema={faolTema}
      role="dialog"
      aria-modal="true"
      aria-label="Tashqi profil"
      className="fixed inset-0 z-[120] flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-md p-3 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onYop?.()
      }}
    >
      <div
        className={`w-full max-w-md rounded-[28px] border p-5 shadow-2xl space-y-4 max-h-[88dvh] overflow-y-auto ${
          yorug
            ? 'border-teal-900/15 bg-white/95 text-slate-900'
            : 'border-emerald-200/25 bg-[#06222a]/95 text-white'
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <span className={`text-xs font-extrabold uppercase tracking-wider ${yorug ? 'text-emerald-700' : 'text-emerald-400'}`}>
            O‘quvchi profili
          </span>
          <button
            type="button"
            onClick={onYop}
            aria-label="Yopish"
            className={`flex h-9 w-9 items-center justify-center rounded-full border ${
              yorug ? 'border-slate-200 bg-slate-100 text-slate-700' : 'border-white/15 bg-white/10 text-white'
            }`}
          >
            <Ikon nom="yopish" olcham={16} />
          </button>
        </div>

        {yuklanmoqda ? (
          <div className="py-10 text-center text-sm opacity-75">Profil yuklanmoqda…</div>
        ) : xato ? (
          <div className="py-8 text-center space-y-3">
            <p className={`text-sm font-semibold ${yorug ? 'text-rose-600' : 'text-rose-400'}`}>{xato}</p>
            <button
              type="button"
              onClick={onYop}
              className={`min-h-11 rounded-2xl px-5 text-sm font-bold ${
                yorug ? 'bg-emerald-600 text-white' : 'bg-emerald-400/20 text-emerald-300'
              }`}
            >
              Yopish
            </button>
          </div>
        ) : maxfiy ? (
          <div className="py-8 text-center space-y-2.5">
            <div className={`mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border ${
              yorug
                ? 'border-teal-900/15 bg-teal-50 text-teal-700'
                : 'border-white/15 bg-white/10 text-emerald-300'
            }`}>
              <Ikon nom="qulf" olcham={26} />
            </div>
            <h3 className="text-lg font-extrabold">Maxfiy o‘quvchi</h3>
            <p className={`text-xs ${yorug ? 'text-slate-600' : 'text-slate-300'}`}>
              Ushbu foydalanuvchi tashqi profilini qulflab qo‘ygan.
            </p>
          </div>
        ) : p ? (
          <>
            <div className="flex items-center gap-3.5">
              {p.avatar && !avatarXato ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={p.avatar}
                  alt={p.ism}
                  onError={() => setAvatarXato(true)}
                  className="h-16 w-16 shrink-0 rounded-2xl object-cover border border-emerald-400/40"
                />
              ) : (
                <div className={`flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border text-lg font-black ${
                  yorug
                    ? 'border-emerald-600/30 bg-emerald-100 text-emerald-800'
                    : 'border-emerald-300/35 bg-emerald-500/20 text-emerald-300'
                }`}>
                  {boshHarflar(p.ism)}
                </div>
              )}
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <h3 className="text-lg font-black truncate">{p.ism}</h3>
                  {malumot?.ozimniki && (
                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                      yorug ? 'bg-emerald-100 text-emerald-800' : 'bg-emerald-500/20 text-emerald-300'
                    }`}>
                      Siz
                    </span>
                  )}
                </div>
                {p.username && (
                  <div className={`text-xs font-semibold ${yorug ? 'text-slate-600' : 'text-slate-400'}`}>
                    @{p.username} · {p.daraja || 1}-daraja
                  </div>
                )}
                {p.university && (
                  <div className={`text-xs mt-0.5 truncate ${yorug ? 'text-slate-600' : 'text-slate-300'}`}>
                    {p.university}
                  </div>
                )}
              </div>
            </div>

            {p.bio && (
              <p className={`rounded-2xl border px-3.5 py-2.5 text-xs leading-relaxed ${
                yorug ? 'border-slate-200 bg-slate-50 text-slate-700' : 'border-white/10 bg-white/5 text-slate-200'
              }`}>
                {p.bio}
              </p>
            )}

            <div className="grid grid-cols-3 gap-2">
              <div className={`rounded-2xl border p-3 text-center ${
                yorug ? 'border-teal-900/10 bg-teal-50/70' : 'border-white/10 bg-white/5'
              }`}>
                <div className={`text-lg font-black ${yorug ? 'text-emerald-700' : 'text-emerald-400'}`}>{arena?.jamiLp ?? 0}</div>
                <div className="text-[11px] font-bold opacity-75">Arena LP</div>
              </div>
              <div className={`rounded-2xl border p-3 text-center ${
                yorug ? 'border-teal-900/10 bg-teal-50/70' : 'border-white/10 bg-white/5'
              }`}>
                <div className={`text-lg font-black ${yorug ? 'text-amber-700' : 'text-amber-400'}`}>{p.currentStreak || 0}</div>
                <div className="text-[11px] font-bold opacity-75">Kun seriya</div>
              </div>
              <div className={`rounded-2xl border p-3 text-center ${
                yorug ? 'border-teal-900/10 bg-teal-50/70' : 'border-white/10 bg-white/5'
              }`}>
                <div className={`text-lg font-black ${yorug ? 'text-cyan-700' : 'text-cyan-400'}`}>{p.stat?.yechilganTestlar ?? 0}</div>
                <div className="text-[11px] font-bold opacity-75">Testlar</div>
              </div>
            </div>

            {arena && (
              <div className={`rounded-2xl border p-3.5 space-y-2.5 ${
                yorug ? 'border-teal-900/10 bg-slate-50/80' : 'border-white/10 bg-white/5'
              }`}>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-extrabold">Kimyo Arena yutuqlari</span>
                  <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-extrabold ${
                    ligaRanglar[arena.ligaKod] || ligaRanglar.bronza
                  }`}>
                    {arena.ligaNomi} ligasi
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className={`flex items-center justify-between rounded-xl px-2.5 py-1.5 ${yorug ? 'bg-slate-200/70' : 'bg-black/20'}`}>
                    <span className="opacity-75">2048 rekord</span>
                    <strong>{arena.rekord2048?.engYuqoriBall || 0}</strong>
                  </div>
                  <div className={`flex items-center justify-between rounded-xl px-2.5 py-1.5 ${yorug ? 'bg-slate-200/70' : 'bg-black/20'}`}>
                    <span className="opacity-75">RedOX</span>
                    <strong>{oyinlar.redox?.soni || 0} ta</strong>
                  </div>
                  <div className={`flex items-center justify-between rounded-xl px-2.5 py-1.5 ${yorug ? 'bg-slate-200/70' : 'bg-black/20'}`}>
                    <span className="opacity-75">Krossvord</span>
                    <strong>{oyinlar.krossvord?.soni || 0} / 34</strong>
                  </div>
                  <div className={`flex items-center justify-between rounded-xl px-2.5 py-1.5 ${yorug ? 'bg-slate-200/70' : 'bg-black/20'}`}>
                    <span className="opacity-75">Pazl</span>
                    <strong>{oyinlar.pazl?.soni || 0} / 50</strong>
                  </div>
                  <div className={`flex items-center justify-between rounded-xl px-2.5 py-1.5 ${yorug ? 'bg-slate-200/70' : 'bg-black/20'}`}>
                    <span className="opacity-75">Sirli element</span>
                    <strong>{oyinlar['sirli-element']?.soni || 0} / 60</strong>
                  </div>
                  <div className={`flex items-center justify-between rounded-xl px-2.5 py-1.5 ${yorug ? 'bg-slate-200/70' : 'bg-black/20'}`}>
                    <span className="opacity-75">Audio boblar</span>
                    <strong>{p.stat?.audioBoblar || 0} ta</strong>
                  </div>
                </div>
              </div>
            )}
          </>
        ) : null}
      </div>
    </div>
  )

  return ichkarida ? kontent : createPortal(kontent, document.body)
}
