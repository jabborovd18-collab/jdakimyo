'use client'

import { useEffect, useRef, useState } from 'react'
import { ilovaFetch } from '@/lib/ilova-fetch'
import IlovaTashqiProfilModal from '@/app/ilova/kurs/IlovaTashqiProfilModal'

/**
 * Mavjud 5 ta Arena o‘yinini (2048, Pazl, RedOX, Krossvord, Sirli element)
 * Telegram Mini App ichida <dialog> cheklovlarisiz, to‘liq ekranda ishga tushiradi.
 * `ilovaFetch` orqali TMA Bearer tokeni avtomatik yuboriladi.
 */
export default function LegacyArenaRunner({
  legacyIndex,
  nomi = 'Kimyo Arena',
  hisob,
  tema = 'dark',
  onYopish,
  onArenaProfilYangilandi,
  tg = null,
  sfx = null,
}) {
  const frameRef = useRef(null)
  const onProfilRef = useRef(onArenaProfilYangilandi)
  onProfilRef.current = onArenaProfilYangilandi
  const onYopishRef = useRef(onYopish)
  onYopishRef.current = onYopish
  const hisobRef = useRef(hisob)
  hisobRef.current = hisob
  const temaRef = useRef(tema)
  temaRef.current = tema
  const tgRef = useRef(tg)
  tgRef.current = tg
  const sfxRef = useRef(sfx)
  sfxRef.current = sfx

  const [sahifa, setSahifa] = useState('')
  const [xato, setXato] = useState(false)
  const [urinish, setUrinish] = useState(0)
  const [storisIzoh, setStorisIzoh] = useState('')
  const [tashqiProfilId, setTashqiProfilId] = useState(null)
  const tashqiProfilRef = useRef(null)
  tashqiProfilRef.current = tashqiProfilId

  useEffect(() => {
    let faol = true
    import('@/app/ilova/kurs/arenaOyinlar')
      .then(({ default: html }) => {
        if (faol) {
          let tayyor = html.replace(
            '<body>',
            `<body data-game="${legacyIndex}" data-light="${temaRef.current === 'light'}">`,
          )
          if (legacyIndex === 2) {
            const redoxSceneStyle = `<style id="tg-redox-scene">
#app.lake.rx{background:#07191f!important}
body.sun #app.lake.rx{background:#e8f5f6!important}
#app.lake.rx:before{background:url(/ilova/arena/a2.webp) center/cover no-repeat!important;filter:none!important}
body.sun #app.lake.rx:before{filter:brightness(1.14) saturate(.95)!important}
#app.lake.rx:after{background:radial-gradient(ellipse at 50% 0%,rgba(255,182,117,.16),transparent 58%),linear-gradient(180deg,rgba(4,20,28,.72) 0%,rgba(4,24,34,.48) 50%,rgba(3,16,24,.74) 100%)!important;mask-image:none!important;-webkit-mask-image:none!important}
body.sun #app.lake.rx:after{background:linear-gradient(180deg,rgba(242,250,252,.78) 0%,rgba(238,248,249,.56) 50%,rgba(234,246,250,.72) 100%)!important;mask-image:none!important;-webkit-mask-image:none!important}
#app.lake.rx .ice,#app.lake.rx .round{backdrop-filter:blur(16px) saturate(135%)!important;-webkit-backdrop-filter:blur(16px) saturate(135%)!important}
</style>`
            tayyor = tayyor.replace('</style>', `</style>${redoxSceneStyle}`)
          }
          setSahifa(tayyor)
        }
      })
      .catch(() => {
        if (faol) setXato(true)
      })
    return () => {
      faol = false
    }
  }, [legacyIndex, urinish])

  useEffect(() => {
    try {
      frameRef.current?.contentWindow?.postMessage(
        { type: 'jda-theme', light: tema === 'light' },
        window.location.origin,
      )
    } catch {}
  }, [tema])

  useEffect(() => {
    const iframegaYubor = (payload) => {
      try {
        frameRef.current?.contentWindow?.postMessage(payload, window.location.origin)
      } catch {}
    }

    const safeAreaYubor = () => {
      try {
        const cs = window.getComputedStyle(document.documentElement)
        const parsePx = (v) => {
          const n = parseFloat(String(v || '0'))
          return Number.isFinite(n) ? Math.max(0, Math.min(160, Math.round(n))) : 0
        }
        const top = parsePx(cs.getPropertyValue('--tg-safe-top'))
        const bottom = parsePx(cs.getPropertyValue('--tg-safe-bottom'))
        iframegaYubor({ type: 'jda-safe-area', top, bottom })
      } catch {}
    }

    const navbatdanYuborilganiniOchir = (yuborilganSoni, joriyHolat, sessiyaId) => {
      try {
        const pref = `arena-v1:jda-${hisobRef.current}:`
        const joriySess = localStorage.getItem(`${pref}jdaJourney2Sess`)
        if (sessiyaId && joriySess && joriySess !== sessiyaId) return
        let qolganSoni = 0
        const xom = localStorage.getItem(`${pref}jdaJourney2Queue`)
        if (xom) {
          const arr = JSON.parse(xom)
          if (Array.isArray(arr)) {
            const qolgan = arr.slice(Math.max(0, Number(yuborilganSoni) || 0))
            qolganSoni = qolgan.length
            if (qolgan.length > 0) localStorage.setItem(`${pref}jdaJourney2Queue`, JSON.stringify(qolgan))
            else localStorage.removeItem(`${pref}jdaJourney2Queue`)
          }
        }
        if (joriyHolat && qolganSoni === 0) {
          localStorage.setItem(`${pref}jdaJourney2`, JSON.stringify(joriyHolat))
        }
      } catch {}
    }

    async function xabar(e) {
      if (e.source !== frameRef.current?.contentWindow || e.origin !== window.location.origin) return
      const data = e.data
      if (data === 'jda-arena-close') {
        onYopishRef.current?.()
        return
      }
      if (!data || typeof data !== 'object') return

      if (data.type === 'jda-sfx') {
        const tur = String(data.tur || '')
        if (tur === 'tap') {
          sfxRef.current?.tugma?.()
          tgRef.current?.haptic?.tap?.()
        } else if (tur === 'merge') {
          sfxRef.current?.birlashish?.()
          tgRef.current?.haptic?.tap?.()
        } else if (tur === 'togri') {
          sfxRef.current?.togri?.(Number(data.combo) || 1)
          tgRef.current?.haptic?.tap?.()
        } else if (tur === 'combo') {
          sfxRef.current?.comboOshdi?.()
          tgRef.current?.haptic?.medium?.()
        } else if (tur === 'xato') {
          sfxRef.current?.xato?.()
          tgRef.current?.haptic?.error?.()
        } else if (tur === 'galaba') {
          sfxRef.current?.galaba?.()
          tgRef.current?.haptic?.success?.()
        }
        return
      }

      if (data.type === 'jda-share-story') {
        const slug = typeof data.oyinSlug === 'string' ? data.oyinSlug.trim().toLowerCase() : ''
        sfxRef.current?.tugma?.()
        tgRef.current?.haptic?.tap?.()
        tgRef.current?.shareToStory?.({ tur: 'natija', ...(slug ? { oyinSlug: slug } : {}) })
          .then((res) => {
            if (res?.izoh) {
              setStorisIzoh(res.izoh)
              setTimeout(() => setStorisIzoh(''), 5500)
            } else if (res && !res.ok && !res.band) {
              setStorisIzoh(res.error || 'Storis tayyorlanmadi')
              setTimeout(() => setStorisIzoh(''), 3500)
            }
          })
          .catch(() => {})
        return
      }

      if (data.type === 'jda-open-profile') {
        const kod = typeof data.profilId === 'string' ? data.profilId.trim() : ''
        if (kod && kod.length <= 64) {
          setTashqiProfilId(kod)
        }
        return
      }

      if (data.type === 'jda-arena-close') {
        if (data.sync?.sessiyaId && Array.isArray(data.sync?.amallar) && data.sync.amallar.length) {
          const yuborSoni = data.sync.amallar.length
          const closeSessId = data.sync.sessiyaId
          ilovaFetch('/api/ilova/kurs/arena-2048', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action: 'sinxron', sessiyaId: closeSessId, amallar: data.sync.amallar }),
            keepalive: true,
            timeoutMs: 12000,
          })
            .then((r) => (r.ok ? r.json() : null))
            .then((json) => {
              if (json?.ok) navbatdanYuborilganiniOchir(yuborSoni, json.joriyHolat, closeSessId)
              if (json?.arenaProfil) onProfilRef.current?.(json.arenaProfil)
            })
            .catch(() => {})
        }
        onYopishRef.current?.()
        return
      }

      if (data.type === 'jda-arena-ready') {
        iframegaYubor({ type: 'jda-theme', light: temaRef.current === 'light' })
        safeAreaYubor()
        const endpoints = {
          '0': ['/api/ilova/kurs/arena-2048', 'jda-2048-init'],
          '1': ['/api/ilova/kurs/arena-pazl', 'jda-pazl-init'],
          '2': ['/api/ilova/kurs/arena-redox', 'jda-redox-init'],
          '3': ['/api/ilova/kurs/arena-krossvord', 'jda-cw-init'],
          '4': ['/api/ilova/kurs/arena-sirli', 'jda-sirli-init'],
        }
        const entry = endpoints[String(data.game)]
        if (entry) {
          try {
            const res = await ilovaFetch(entry[0], { timeoutMs: 12000 })
            if (res.ok) {
              const json = await res.json()
              if (json?.arenaProfil) onProfilRef.current?.(json.arenaProfil)
              iframegaYubor({ type: entry[1], ...json })
            }
          } catch {}
        } else if (data.game === 'stats') {
          try {
            const [rLp, r2048] = await Promise.all([
              ilovaFetch('/api/ilova/kurs/arena-lp', { timeoutMs: 12000 }),
              ilovaFetch('/api/ilova/kurs/arena-2048', { timeoutMs: 12000 }),
            ])
            const lpData = rLp.ok ? await rLp.json() : null
            const data2048 = r2048.ok ? await r2048.json() : null
            if (lpData?.arenaProfil) onProfilRef.current?.(lpData.arenaProfil)
            iframegaYubor({ type: 'jda-arena-lp-data', lpData, data2048 })
          } catch {}
        }
        return
      }

      const apiPost = async (url, payload, replyType, extra = {}, qaytaUrinildimi = false) => {
        try {
          const res = await ilovaFetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
            keepalive: Boolean(extra.keepalive),
            timeoutMs: extra.timeoutMs || 12000,
          })
          if (res.status === 401 && !qaytaUrinildimi && typeof tgRef.current?.onAuthRetry === 'function') {
            const yangiOk = await tgRef.current.onAuthRetry().catch(() => false)
            if (yangiOk) return apiPost(url, payload, replyType, extra, true)
          }
          const json = await res.json().catch(() => ({ ok: false }))
          if (json?.arenaProfil) onProfilRef.current?.(json.arenaProfil)
          if (json?.lpQoshildi > 0) tgRef.current?.haptic?.success?.()
          else if (json?.togri === true) tgRef.current?.haptic?.success?.()
          else if (json?.togri === false) tgRef.current?.haptic?.error?.()
          iframegaYubor({
            type: replyType,
            ...(data.reqId !== undefined ? { reqId: data.reqId } : {}),
            ...(extra.merge || {}),
            ...json,
            ...(res.status === 401 ? { ok: false, authExpired: true, error: 'Sessiya tugadi — qayta kiring.' } : {}),
          })
          return { res, json }
        } catch {
          iframegaYubor({
            type: replyType,
            ...(data.reqId !== undefined ? { reqId: data.reqId } : {}),
            ...(extra.merge || {}),
            ok: false,
            error: extra.netError || 'Tarmoq xatosi',
          })
          return null
        }
      }

      const apiGet = async (url, replyType) => {
        try {
          const res = await ilovaFetch(url, { timeoutMs: 12000 })
          if (res.ok) {
            const json = await res.json()
            if (json?.arenaProfil) onProfilRef.current?.(json.arenaProfil)
            iframegaYubor({ type: replyType, ...json })
          }
        } catch {}
      }

      switch (data.type) {
        case 'jda-redox-init': return apiGet('/api/ilova/kurs/arena-redox', 'jda-redox-init')
        case 'jda-redox-next': return apiPost('/api/ilova/kurs/arena-redox', { action: 'keyingi', daraja: data.daraja, oldingiId: data.oldingiId || null }, 'jda-redox-loaded')
        case 'jda-redox-check': return apiPost('/api/ilova/kurs/arena-redox', { action: 'tekshir', id: data.id, rxToken: data.rxToken || null, koeffitsiyentlar: data.koeffitsiyentlar, bosqich: data.bosqich, oksidlovchi: data.oksidlovchi, qaytaruvchi: data.qaytaruvchi, turi: data.turi }, 'jda-redox-checked')
        case 'jda-pazl-load': return apiGet('/api/ilova/kurs/arena-pazl', 'jda-pazl-init')
        case 'jda-pazl-start': return apiPost('/api/ilova/kurs/arena-pazl', { action: 'boshlash', rasm: data.rasm, olcham: data.olcham }, 'jda-pazl-started')
        case 'jda-pazl-finish': return apiPost('/api/ilova/kurs/arena-pazl', { action: 'yakunla', token: data.token, yordamSoni: data.yordamSoni, yurishlar: data.yurishlar, xatoSoni: data.xatoSoni || 0 }, 'jda-pazl-finished', { merge: { rasm: data.rasm } })
        case 'jda-sirli-load': return apiGet('/api/ilova/kurs/arena-sirli', 'jda-sirli-init')
        case 'jda-sirli-savol': return apiPost('/api/ilova/kurs/arena-sirli', { action: 'savol', oldingiZlar: data.oldingiZlar || [], faqatZlar: data.faqatZlar || [] }, 'jda-sirli-savol-res')
        case 'jda-sirli-ishora': return apiPost('/api/ilova/kurs/arena-sirli', { action: 'ishora', token: data.token }, 'jda-sirli-ishora-res')
        case 'jda-sirli-tekshir': return apiPost('/api/ilova/kurs/arena-sirli', { action: 'tekshir', token: data.token, tanlovZ: data.tanlovZ }, 'jda-sirli-tekshir-res')
        case 'jda-cw-load': return apiGet('/api/ilova/kurs/arena-krossvord', 'jda-cw-init')
        case 'jda-cw-start': return apiPost('/api/ilova/kurs/arena-krossvord', { action: 'boshlash', k: data.k }, 'jda-cw-started')
        case 'jda-cw-submit': return apiPost('/api/ilova/kurs/arena-krossvord', { k: data.k, javoblar: data.javoblar, hints: data.hints, cwToken: data.cwToken || null }, 'jda-cw-verified', { netError: 'Internet uzildi — qayta kirganda LP tekshiriladi.' })
        case 'jda-2048-load': return apiGet('/api/ilova/kurs/arena-2048', 'jda-2048-init')
        case 'jda-2048-start': return apiPost('/api/ilova/kurs/arena-2048', { action: 'boshlash' }, 'jda-2048-started', { netError: 'Internet uzildi.' })
        case 'jda-2048-sync': {
          const yuborSoni = Array.isArray(data.amallar) ? data.amallar.length : 0
          const res = await apiPost(
            '/api/ilova/kurs/arena-2048',
            { action: 'sinxron', sessiyaId: data.sessiyaId, amallar: data.amallar },
            'jda-2048-synced',
            { keepalive: data.keepalive, timeoutMs: 15000 },
          )
          if (res?.res?.ok && res?.json?.ok) {
            navbatdanYuborilganiniOchir(yuborSoni, res.json.joriyHolat, data.sessiyaId)
          }
          return
        }
        case 'jda-arena-lp-claim': return apiPost('/api/ilova/kurs/arena-lp', { oyin: data.oyin, kalit: data.kalit, izoh: data.izoh }, 'jda-arena-lp-updated', { merge: { oyin: data.oyin } })
        default: return
      }
    }

    window.addEventListener('message', xabar)
    window.addEventListener('jda-tg-safe-area', safeAreaYubor)
    window.addEventListener('resize', safeAreaYubor)
    const backCleanup = tgRef.current?.setBackButton?.(() => {
      if (tashqiProfilRef.current) {
        setTashqiProfilId(null)
        return
      }
      try { frameRef.current?.contentWindow?.arenaFlush?.() } catch {}
      if (frameRef.current?.contentWindow?.arenaBack) {
        frameRef.current.contentWindow.arenaBack()
      } else {
        onYopishRef.current?.()
      }
    })
    return () => {
      backCleanup?.()
      window.removeEventListener('message', xabar)
      window.removeEventListener('jda-tg-safe-area', safeAreaYubor)
      window.removeEventListener('resize', safeAreaYubor)
    }
  }, [])

  return (
    <div className="fixed inset-0 z-50 bg-transparent text-[var(--tg-text)]">
      {sahifa ? (
        <iframe
          title={nomi}
          ref={frameRef}
          name={`jda-${hisob}`}
          sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox"
          srcDoc={sahifa}
          className="block h-full w-full border-0"
        />
      ) : (
        <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center">
          <p role="status" className="text-sm font-semibold text-[var(--tg-muted)]">
            {xato ? 'O‘yinni yuklab bo‘lmadi. Ulanishni tekshiring.' : 'Arena ochilmoqda…'}
          </p>
          {xato && (
            <button
              type="button"
              onClick={() => { setXato(false); setUrinish((n) => n + 1) }}
              className="min-h-11 rounded-xl border border-[var(--tg-border)] bg-[var(--tg-surface)] px-5 text-sm font-bold text-[var(--tg-accent)]"
            >
              Qayta urinish
            </button>
          )}
          <button
            type="button"
            onClick={() => onYopishRef.current?.()}
            className="min-h-11 px-4 text-sm font-semibold text-[var(--tg-muted)] underline"
          >
            Arenaga qaytish
          </button>
        </div>
      )}
      <IlovaTashqiProfilModal
        profilId={tashqiProfilId}
        tema={tema}
        ichkarida
        onYop={() => setTashqiProfilId(null)}
      />
      {storisIzoh && (
        <div
          role="status"
          className="fixed bottom-4 left-3 right-3 z-[60] mx-auto max-w-md rounded-2xl border border-[var(--tg-border)] bg-[var(--tg-surface-solid)] px-4 py-3 text-center text-xs font-bold text-[var(--tg-text)] shadow-xl"
        >
          {storisIzoh}
        </div>
      )}
    </div>
  )
}
