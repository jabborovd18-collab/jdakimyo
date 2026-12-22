'use client'

import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import Ikon from '@/components/Ikon'
import { ilovaFetch } from '@/lib/ilova-fetch'
import { diktorJinsi, diktorTavsifi } from '@/lib/ilova-audio'

function vaqtFormat(soniya) {
  const s = Math.max(0, Math.floor(Number(soniya) || 0))
  const m = Math.floor(s / 60)
  const q = s % 60
  return `${String(m).padStart(2, '0')}:${String(q).padStart(2, '0')}`
}

/**
 * Pastdan ochiluvchi 6 diktor tanlagichi + har bir diktor uchun 10 soniyalik «Namuna» eshitib ko‘rish.
 */
export default function AudioDiktorSheet({
  ochiq,
  onYopish,
  audioId,
  ovozlar = [],
  faolSlug = '',
  ovozManbalar = {},
  onTanla,
  onNamunaBoshlandi,
}) {
  const [namunaSlug, setNamunaSlug] = useState('')
  const [namunaYuklanmoqda, setNamunaYuklanmoqda] = useState('')
  const [namunaXato, setNamunaXato] = useState('')
  const namunaAudioRef = useRef(null)
  const taymerRef = useRef(null)
  const onYopishRef = useRef(onYopish)
  const ochiqRef = useRef(ochiq)
  const sampleAbortRef = useRef(null)
  const sampleReqIdRef = useRef(0)

  onYopishRef.current = onYopish
  ochiqRef.current = ochiq

  const namunaniToxtat = () => {
    sampleReqIdRef.current += 1
    if (sampleAbortRef.current) {
      try { sampleAbortRef.current.abort() } catch {}
      sampleAbortRef.current = null
    }
    if (taymerRef.current) {
      clearTimeout(taymerRef.current)
      taymerRef.current = null
    }
    const el = namunaAudioRef.current
    if (el) {
      el.pause()
      el.removeAttribute('src')
      el.load()
    }
    setNamunaSlug('')
    setNamunaYuklanmoqda('')
  }

  useEffect(() => {
    if (!ochiq) {
      namunaniToxtat()
      setNamunaXato('')
    }
  }, [ochiq])

  useEffect(() => {
    if (!ochiq) return
    const onKey = (e) => {
      if (e.key === 'Escape') onYopishRef.current?.()
    }
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      namunaniToxtat()
    }
  }, [ochiq])

  if (!ochiq) return null

  const ayollar = ovozlar.filter((o) => diktorJinsi(o.diktorSlug, o.diktorNomi) === 'ayol')
  const erkaklar = ovozlar.filter((o) => diktorJinsi(o.diktorSlug, o.diktorNomi) !== 'ayol')
  const guruhlar = [
    ...(ayollar.length > 0 ? [{ nom: 'Ayol ovozlari', royxat: ayollar, rang: 'text-pink-500 dark:text-pink-300' }] : []),
    ...(erkaklar.length > 0 ? [{ nom: 'Erkak ovozlari', royxat: erkaklar, rang: 'text-cyan-600 dark:text-cyan-300' }] : []),
  ]

  const namunaEshit = async (e, ovoz) => {
    e.stopPropagation()
    const slug = String(ovoz.diktorSlug || '')
    setNamunaXato('')

    if (namunaSlug === slug) {
      namunaniToxtat()
      return
    }

    namunaniToxtat()
    onNamunaBoshlandi?.()

    if (!namunaAudioRef.current) {
      namunaAudioRef.current = new Audio()
      namunaAudioRef.current.preload = 'auto'
    }
    const el = namunaAudioRef.current
    el.muted = false
    el.volume = 1

    const tayyorUrl = ovozManbalar?.[slug] || ''
    if (tayyorUrl) {
      el.src = tayyorUrl
      setNamunaSlug(slug)
      const p = el.play()
      if (p && typeof p.then === 'function') {
        p.then(() => {
          taymerRef.current = setTimeout(() => namunaniToxtat(), 10000)
        }).catch(() => {
          setNamunaSlug('')
          setNamunaXato('Namuna ijrosi bloklandi — yana bir bor bosing.')
        })
      } else {
        taymerRef.current = setTimeout(() => namunaniToxtat(), 10000)
      }
      return
    }

    setNamunaYuklanmoqda(slug)
    const reqId = ++sampleReqIdRef.current
    const controller = new AbortController()
    sampleAbortRef.current = controller
    try {
      const res = await ilovaFetch(
        `/api/ilova/kurs/audio?audioId=${encodeURIComponent(audioId)}&diktorSlug=${encodeURIComponent(slug)}`,
        { signal: controller.signal },
      )
      const data = await res.json().catch(() => ({}))
      if (reqId !== sampleReqIdRef.current || !ochiqRef.current) return
      if (!res.ok || !data.url) {
        setNamunaXato(data.error || 'Namuna ochilmadi')
        setNamunaYuklanmoqda('')
        return
      }
      el.src = data.url
      setNamunaYuklanmoqda('')
      setNamunaSlug(slug)
      await el.play()
      if (reqId !== sampleReqIdRef.current || !ochiqRef.current) {
        el.pause()
        return
      }
      taymerRef.current = setTimeout(() => namunaniToxtat(), 10000)
    } catch (err) {
      if (err?.name === 'AbortError' || reqId !== sampleReqIdRef.current || !ochiqRef.current) return
      setNamunaYuklanmoqda('')
      setNamunaSlug('')
      setNamunaXato('Namuna ijrosi uchun qayta bosing.')
    } finally {
      if (sampleAbortRef.current === controller) sampleAbortRef.current = null
    }
  }

  if (typeof document === 'undefined') return null

  return createPortal(
    <div
      className="fixed inset-0 z-[90] flex items-end sm:items-center justify-center bg-black/65 backdrop-blur-sm p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Diktor ovozini tanlash"
      onClick={() => {
        namunaniToxtat()
        onYopish?.()
      }}
    >
      <div
        className="relative w-full max-w-lg rounded-t-[30px] sm:rounded-[30px] border border-[#b9fff966] text-[var(--ilova-text)] max-h-[85dvh] flex flex-col overflow-hidden"
        style={{
          background:
            'radial-gradient(ellipse 75% 40% at 50% 0%, rgba(56, 240, 192, 0.2), transparent 62%), linear-gradient(162deg, color-mix(in srgb, var(--ilova-nav-bg) 88%, transparent), color-mix(in srgb, var(--ilova-bg) 92%, transparent))',
          boxShadow:
            'inset 0 1.5px 1px rgba(239, 255, 255, 0.55), 0 -10px 40px -10px rgba(0, 12, 18, 0.72)',
          backdropFilter: 'blur(28px) saturate(175%)',
          WebkitBackdropFilter: 'blur(28px) saturate(175%)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 px-5 pt-4 pb-3 border-b border-[var(--ilova-border)]">
          <h3 className="text-base font-extrabold text-[var(--ilova-text)]">
            Diktor ovozi
          </h3>
          <button
            type="button"
            onClick={() => {
              namunaniToxtat()
              onYopish?.()
            }}
            aria-label="Yopish"
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--ilova-border)] bg-[var(--ilova-surface)] text-[var(--ilova-text)]"
          >
            <Ikon nom="yopish" olcham={16} />
          </button>
        </div>

        <div
          className="overflow-y-auto px-4 pt-3.5 space-y-4"
          style={{ paddingBottom: 'max(16px, env(safe-area-inset-bottom))' }}
        >
          {namunaXato && (
            <div className="rounded-xl border border-amber-400/40 bg-amber-500/15 px-3 py-2 text-xs font-medium text-amber-700 dark:text-amber-200">
              {namunaXato}
            </div>
          )}

          {guruhlar.map((g) => (
            <div key={g.nom} className="space-y-2">
              <div className={`text-[11px] font-extrabold uppercase tracking-wider px-1 ${g.rang}`}>
                {g.nom}
              </div>
              <div className="grid grid-cols-1 gap-2">
                {g.royxat.map((o) => {
                  const faol = String(o.diktorSlug || '').toLowerCase() === String(faolSlug || '').toLowerCase()
                  const namunaIjroda = namunaSlug === o.diktorSlug
                  const yuklanyapti = namunaYuklanmoqda === o.diktorSlug
                  const tavsif = diktorTavsifi(o)

                  return (
                    <div
                      key={o.id || o.diktorSlug}
                      onClick={() => {
                        namunaniToxtat()
                        onTanla?.(o.diktorSlug)
                        onYopish?.()
                      }}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault()
                          namunaniToxtat()
                          onTanla?.(o.diktorSlug)
                          onYopish?.()
                        }
                      }}
                      className={`flex items-center justify-between gap-3 rounded-2xl border px-3.5 py-3 cursor-pointer transition ${
                        faol
                          ? 'border-emerald-500/60 bg-emerald-500/12 shadow-sm'
                          : 'border-[var(--ilova-border)] bg-[var(--ilova-surface)] hover:border-emerald-400/40'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                            faol
                              ? 'bg-emerald-500/20 text-[var(--ilova-accent)]'
                              : 'bg-[var(--ilova-surface-soft)] text-[var(--ilova-muted)]'
                          }`}
                        >
                          <Ikon nom={faol ? 'belgi' : 'mikrofon'} olcham={16} />
                        </div>
                        <div className="min-w-0">
                          <div className="text-sm font-bold text-[var(--ilova-text)] truncate">
                            {o.diktorNomi}
                          </div>
                          <div className="text-xs text-[var(--ilova-muted)] truncate mt-0.5 tabular-nums">
                            {o.davomiylikSoniya ? vaqtFormat(o.davomiylikSoniya) : tavsif}
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={(e) => namunaEshit(e, o)}
                        disabled={yuklanyapti}
                        className={`shrink-0 inline-flex items-center gap-1.5 min-h-[36px] rounded-xl border px-3 text-xs font-bold transition ${
                          namunaIjroda
                            ? 'border-emerald-500/60 bg-emerald-500/20 text-[var(--ilova-accent)]'
                            : 'border-[var(--ilova-border)] bg-[var(--ilova-surface-soft)] text-[var(--ilova-text)]'
                        }`}
                      >
                        <Ikon nom={namunaIjroda ? 'pauza' : 'play'} olcham={12} />
                        <span>{yuklanyapti ? '...' : namunaIjroda ? 'To‘xtat' : 'Namuna'}</span>
                      </button>
                    </div>
                  )
                })}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>,
    document.body,
  )
}
