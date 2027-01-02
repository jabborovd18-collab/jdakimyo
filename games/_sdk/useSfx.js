'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

const STORAGE_KEY = 'jda_tg_sfx_v1'

/**
 * 0 KB tashqi faylsiz Web Audio API sintezlangan ovoz effektlari.
 * iOS/Android Safari/WebView’da birinchi foydalanuvchi teginishida xavfsiz uyg‘onadi.
 */
export function useSfx() {
  const [yoqiq, setYoqiq] = useState(true)
  const ctxRef = useRef(null)

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY)
      if (raw === '0') setYoqiq(false)
    } catch {}
    return () => {
      try {
        ctxRef.current?.close?.().catch?.(() => {})
      } catch {}
      ctxRef.current = null
    }
  }, [])

  const kontekstOl = useCallback(() => {
    if (typeof window === 'undefined') return null
    const AC = window.AudioContext || window.webkitAudioContext
    if (!AC) return null
    if (!ctxRef.current) {
      try {
        ctxRef.current = new AC()
      } catch {
        return null
      }
    }
    const ctx = ctxRef.current
    if (ctx.state === 'suspended') {
      ctx.resume?.().catch(() => {})
    }
    return ctx
  }, [])

  const notaChal = useCallback((freq, { davom = 0.09, tur = 'sine', balandlik = 0.06, kechikish = 0, freqOxiri = null } = {}) => {
    if (!yoqiq) return
    const ctx = kontekstOl()
    if (!ctx) return
    try {
      const bosh = ctx.currentTime + kechikish
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = tur
      osc.frequency.setValueAtTime(freq, bosh)
      if (freqOxiri) {
        osc.frequency.exponentialRampToValueAtTime(freqOxiri, bosh + davom)
      }
      gain.gain.setValueAtTime(0.0001, bosh)
      gain.gain.linearRampToValueAtTime(balandlik, bosh + 0.012)
      gain.gain.exponentialRampToValueAtTime(0.0001, bosh + davom)
      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.start(bosh)
      osc.stop(bosh + davom + 0.02)
    } catch {}
  }, [yoqiq, kontekstOl])

  const almashtir = useCallback(() => {
    setYoqiq((old) => {
      const yangi = !old
      try { localStorage.setItem(STORAGE_KEY, yangi ? '1' : '0') } catch {}
      if (yangi) {
        const ctx = kontekstOl()
        if (ctx) {
          try {
            const b = ctx.currentTime
            const o = ctx.createOscillator()
            const g = ctx.createGain()
            o.type = 'sine'
            o.frequency.setValueAtTime(520, b)
            o.frequency.exponentialRampToValueAtTime(760, b + 0.08)
            g.gain.setValueAtTime(0.0001, b)
            g.gain.linearRampToValueAtTime(0.05, b + 0.01)
            g.gain.exponentialRampToValueAtTime(0.0001, b + 0.09)
            o.connect(g)
            g.connect(ctx.destination)
            o.start(b)
            o.stop(b + 0.1)
          } catch {}
        }
      }
      return yangi
    })
  }, [kontekstOl])

  const sfx = useMemo(
    () => ({
      yoqiq,
      almashtir,
      tugma: () => notaChal(480, { davom: 0.055, tur: 'sine', balandlik: 0.032, freqOxiri: 620 }),
      birlashish: () => {
        notaChal(380, { davom: 0.08, tur: 'sine', balandlik: 0.055, freqOxiri: 640 })
        notaChal(760, { davom: 0.09, tur: 'triangle', balandlik: 0.035, kechikish: 0.04 })
      },
      togri: (combo = 1) => {
        const qadam = Math.min(8, Math.max(0, Number(combo) - 1))
        const asos = 523.25 * Math.pow(1.06, qadam)
        notaChal(asos, { davom: 0.09, tur: 'triangle', balandlik: 0.06 })
        notaChal(asos * 1.25, { davom: 0.13, tur: 'sine', balandlik: 0.05, kechikish: 0.05 })
      },
      comboOshdi: () => {
        notaChal(659.25, { davom: 0.09, tur: 'triangle', balandlik: 0.065 })
        notaChal(783.99, { davom: 0.09, tur: 'triangle', balandlik: 0.065, kechikish: 0.06 })
        notaChal(1046.5, { davom: 0.18, tur: 'sine', balandlik: 0.07, kechikish: 0.12 })
      },
      xato: () => {
        notaChal(220, { davom: 0.12, tur: 'sawtooth', balandlik: 0.032, freqOxiri: 170 })
        notaChal(165, { davom: 0.15, tur: 'sine', balandlik: 0.04, kechikish: 0.06, freqOxiri: 130 })
      },
      galaba: () => {
        [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
          notaChal(f, { davom: idx === 3 ? 0.28 : 0.12, tur: 'triangle', balandlik: 0.065, kechikish: idx * 0.075 })
        })
      },
      tugash: () => {
        notaChal(440, { davom: 0.12, tur: 'triangle', balandlik: 0.05 })
        notaChal(554.37, { davom: 0.14, tur: 'triangle', balandlik: 0.05, kechikish: 0.08 })
        notaChal(659.25, { davom: 0.22, tur: 'sine', balandlik: 0.055, kechikish: 0.16 })
      },
      mukofot: () => {
        notaChal(587.33, { davom: 0.1, tur: 'sine', balandlik: 0.06 })
        notaChal(880, { davom: 0.14, tur: 'triangle', balandlik: 0.06, kechikish: 0.06 })
        notaChal(1174.66, { davom: 0.22, tur: 'sine', balandlik: 0.06, kechikish: 0.12 })
      },
    }),
    [yoqiq, almashtir, notaChal],
  )

  return sfx
}
