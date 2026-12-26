'use client'

import { useEffect, useRef, useState } from 'react'
import Image from 'next/image'
import Ikon from '@/components/Ikon'
import KimyoIkon from '@/components/ilova/KimyoIkonlar'
import { ilovaFetch } from '@/lib/ilova-fetch'
import { scrollQulfla } from '@/lib/scroll-qulf'
import css from './IlovaArena.module.css'
import IlovaTashqiProfilModal from './IlovaTashqiProfilModal'

const oyinlar = [
  ['Elementlar 2048', 'Bir xil elementlarni birlashtiring', '#24ecc0'],
  ['Kimyoviy pazl', '50 ta rasm', '#44dbff'],
  ['RedOX Arena', 'Tenglamani tenglang', '#ffb675'],
  ['Krossvord', '34 ta krossvord', '#c4a2ff'],
  ['Sirli element', 'Ishoradan toping', '#50ffe2'],
]

export { ArenaKarta } from './ArenaKarta'

function Maydon({ tur, hisob, tema, orqaga, yop, onArenaProfilYangilandi }) {
  const dialog = useRef(null)
  const frame = useRef(null)
  const onProfilRef = useRef(onArenaProfilYangilandi)
  onProfilRef.current = onArenaProfilYangilandi
  const hisobRef = useRef(hisob)
  hisobRef.current = hisob
  const temaRef = useRef(tema)
  temaRef.current = tema
  const [sahifa, setSahifa] = useState('')
  const [xato, setXato] = useState(false)
  const [urinish, setUrinish] = useState(0)
  const [tashqiProfilId, setTashqiProfilId] = useState(null)
  const tashqiProfilRef = useRef(null)
  tashqiProfilRef.current = tashqiProfilId

  useEffect(() => {
    let faol = true
    import('./arenaOyinlar').then(({ default: html }) => {
      if (faol) setSahifa(html.replace('<body>', `<body data-game="${tur}" data-light="${temaRef.current === 'light'}">`))
    }).catch(() => { if (faol) setXato(true) })
    return () => { faol = false }
  }, [tur, urinish])

  useEffect(() => {
    try {
      frame.current?.contentWindow?.postMessage(
        { type: 'jda-theme', light: tema === 'light' },
        window.location.origin,
      )
    } catch {}
  }, [tema])

  useEffect(() => {
    const el = dialog.current
    const qulfOch = scrollQulfla()
    if (el && !el.open) {
      try { el.showModal() } catch {}
    }

    const iframegaYubor = (payload) => {
      try {
        frame.current?.contentWindow?.postMessage(payload, window.location.origin)
      } catch {}
    }

    async function xabar(e) {
      if (e.source !== frame.current?.contentWindow || e.origin !== window.location.origin) return
      const data = e.data
      if (data === 'jda-arena-close') {
        yop()
        return
      }
      if (!data || typeof data !== 'object') return

      if (data.type === 'jda-open-profile') {
        const kod = typeof data.profilId === 'string' ? data.profilId.trim() : ''
        if (kod && kod.length <= 64) {
          setTashqiProfilId(kod)
        }
        return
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
              if (qolgan.length > 0) {
                localStorage.setItem(`${pref}jdaJourney2Queue`, JSON.stringify(qolgan))
              } else {
                localStorage.removeItem(`${pref}jdaJourney2Queue`)
              }
            }
          }
          // Faqat navbat to'liq bo'shaganda lokal taxtani server holati bilan yangilaymiz
          if (joriyHolat && qolganSoni === 0) {
            localStorage.setItem(`${pref}jdaJourney2`, JSON.stringify(joriyHolat))
          }
        } catch {}
      }

      if (data.type === 'jda-arena-close') {
        if (data.sync?.sessiyaId && Array.isArray(data.sync?.amallar) && data.sync.amallar.length) {
          const yuborSoni = data.sync.amallar.length
          const closeSessId = data.sync.sessiyaId
          ilovaFetch('/api/ilova/kurs/arena-2048', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              action: 'sinxron',
              sessiyaId: closeSessId,
              amallar: data.sync.amallar,
            }),
            keepalive: true,
            timeoutMs: 12000,
          })
            .then((r) => (r.ok ? r.json() : null))
            .then((json) => {
              if (json?.ok) {
                navbatdanYuborilganiniOchir(yuborSoni, json.joriyHolat, closeSessId)
              }
              if (json?.arenaProfil) onProfilRef.current?.(json.arenaProfil)
            })
            .catch(() => {})
        }
        yop()
        return
      }

      if (data.type === 'jda-arena-ready') {
        iframegaYubor({ type: 'jda-theme', light: temaRef.current === 'light' })
        if (String(data.game) === '0') {
          try {
            const res = await ilovaFetch('/api/ilova/kurs/arena-2048', { timeoutMs: 12000 })
            if (res.ok) {
              const json = await res.json()
              if (json?.arenaProfil) onProfilRef.current?.(json.arenaProfil)
              iframegaYubor({ type: 'jda-2048-init', ...json })
            }
          } catch {}
        } else if (String(data.game) === '1') {
          try {
            const res = await ilovaFetch('/api/ilova/kurs/arena-pazl', { timeoutMs: 12000 })
            if (res.ok) {
              const json = await res.json()
              if (json?.arenaProfil) onProfilRef.current?.(json.arenaProfil)
              iframegaYubor({ type: 'jda-pazl-init', ...json })
            }
          } catch {}
        } else if (String(data.game) === '2') {
          try {
            const res = await ilovaFetch('/api/ilova/kurs/arena-redox', { timeoutMs: 12000 })
            if (res.ok) {
              const json = await res.json()
              if (json?.arenaProfil) onProfilRef.current?.(json.arenaProfil)
              iframegaYubor({ type: 'jda-redox-init', ...json })
            }
          } catch {}
        } else if (String(data.game) === '3') {
          try {
            const res = await ilovaFetch('/api/ilova/kurs/arena-krossvord', { timeoutMs: 12000 })
            if (res.ok) {
              const json = await res.json()
              if (json?.arenaProfil) onProfilRef.current?.(json.arenaProfil)
              iframegaYubor({ type: 'jda-cw-init', ...json })
            }
          } catch {}
        } else if (String(data.game) === '4') {
          try {
            const res = await ilovaFetch('/api/ilova/kurs/arena-sirli', { timeoutMs: 12000 })
            if (res.ok) {
              const json = await res.json()
              if (json?.arenaProfil) onProfilRef.current?.(json.arenaProfil)
              iframegaYubor({ type: 'jda-sirli-init', ...json })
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

      if (data.type === 'jda-redox-init') {
        try {
          const res = await ilovaFetch('/api/ilova/kurs/arena-redox', { timeoutMs: 12000 })
          if (res.ok) {
            const json = await res.json()
            if (json?.arenaProfil) onProfilRef.current?.(json.arenaProfil)
            iframegaYubor({ type: 'jda-redox-init', ...json })
          }
        } catch {}
        return
      }

      if (data.type === 'jda-redox-next') {
        try {
          const res = await ilovaFetch('/api/ilova/kurs/arena-redox', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              action: 'keyingi',
              daraja: data.daraja,
              oldingiId: data.oldingiId || null,
            }),
            timeoutMs: 12000,
          })
          const json = await res.json().catch(() => ({ ok: false }))
          if (json?.arenaProfil) onProfilRef.current?.(json.arenaProfil)
          iframegaYubor({ type: 'jda-redox-loaded', reqId: data.reqId, ...json })
        } catch {
          iframegaYubor({ type: 'jda-redox-loaded', reqId: data.reqId, ok: false, error: 'Tarmoq xatosi' })
        }
        return
      }

      if (data.type === 'jda-redox-check') {
        try {
          const res = await ilovaFetch('/api/ilova/kurs/arena-redox', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              action: 'tekshir',
              id: data.id,
              rxToken: data.rxToken || null,
              koeffitsiyentlar: data.koeffitsiyentlar,
              bosqich: data.bosqich,
              oksidlovchi: data.oksidlovchi,
              qaytaruvchi: data.qaytaruvchi,
              turi: data.turi,
            }),
            timeoutMs: 12000,
          })
          const json = await res.json().catch(() => ({ ok: false }))
          if (json?.arenaProfil) onProfilRef.current?.(json.arenaProfil)
          iframegaYubor({ type: 'jda-redox-checked', reqId: data.reqId, ...json })
        } catch {
          iframegaYubor({ type: 'jda-redox-checked', reqId: data.reqId, ok: false, error: 'Tarmoq xatosi' })
        }
        return
      }

      if (data.type === 'jda-pazl-load') {
        try {
          const res = await ilovaFetch('/api/ilova/kurs/arena-pazl', { timeoutMs: 12000 })
          if (res.ok) {
            const json = await res.json()
            if (json?.arenaProfil) onProfilRef.current?.(json.arenaProfil)
            iframegaYubor({ type: 'jda-pazl-init', ...json })
          }
        } catch {}
        return
      }

      if (data.type === 'jda-pazl-start') {
        try {
          const res = await ilovaFetch('/api/ilova/kurs/arena-pazl', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              action: 'boshlash',
              rasm: data.rasm,
              olcham: data.olcham,
            }),
            timeoutMs: 12000,
          })
          const json = await res.json().catch(() => ({ ok: false }))
          iframegaYubor({ type: 'jda-pazl-started', reqId: data.reqId, ...json })
        } catch {
          iframegaYubor({ type: 'jda-pazl-started', reqId: data.reqId, ok: false })
        }
        return
      }

      if (data.type === 'jda-pazl-finish') {
        try {
          const res = await ilovaFetch('/api/ilova/kurs/arena-pazl', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              action: 'yakunla',
              token: data.token,
              yordamSoni: data.yordamSoni,
              yurishlar: data.yurishlar,
            }),
            timeoutMs: 12000,
          })
          const json = await res.json().catch(() => ({ ok: false }))
          if (json?.arenaProfil) onProfilRef.current?.(json.arenaProfil)
          iframegaYubor({ type: 'jda-pazl-finished', rasm: data.rasm, ...json })
        } catch {
          iframegaYubor({ type: 'jda-pazl-finished', rasm: data.rasm, ok: false })
        }
        return
      }

      if (data.type === 'jda-sirli-load') {
        try {
          const res = await ilovaFetch('/api/ilova/kurs/arena-sirli', { timeoutMs: 12000 })
          if (res.ok) {
            const json = await res.json()
            if (json?.arenaProfil) onProfilRef.current?.(json.arenaProfil)
            iframegaYubor({ type: 'jda-sirli-init', ...json })
          }
        } catch {}
        return
      }

      if (data.type === 'jda-sirli-savol') {
        try {
          const res = await ilovaFetch('/api/ilova/kurs/arena-sirli', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              action: 'savol',
              oldingiZlar: data.oldingiZlar || [],
              faqatZlar: data.faqatZlar || [],
            }),
            timeoutMs: 12000,
          })
          const json = await res.json().catch(() => ({ ok: false }))
          if (json?.arenaProfil) onProfilRef.current?.(json.arenaProfil)
          iframegaYubor({ type: 'jda-sirli-savol-res', reqId: data.reqId, ...json })
        } catch {
          iframegaYubor({ type: 'jda-sirli-savol-res', reqId: data.reqId, ok: false, error: 'Tarmoq xatosi' })
        }
        return
      }

      if (data.type === 'jda-sirli-ishora') {
        try {
          const res = await ilovaFetch('/api/ilova/kurs/arena-sirli', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              action: 'ishora',
              token: data.token,
            }),
            timeoutMs: 12000,
          })
          const json = await res.json().catch(() => ({ ok: false }))
          iframegaYubor({ type: 'jda-sirli-ishora-res', reqId: data.reqId, ...json })
        } catch {
          iframegaYubor({ type: 'jda-sirli-ishora-res', reqId: data.reqId, ok: false, error: 'Tarmoq xatosi' })
        }
        return
      }

      if (data.type === 'jda-sirli-tekshir') {
        try {
          const res = await ilovaFetch('/api/ilova/kurs/arena-sirli', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              action: 'tekshir',
              token: data.token,
              tanlovZ: data.tanlovZ,
            }),
            timeoutMs: 12000,
          })
          const json = await res.json().catch(() => ({ ok: false }))
          if (json?.arenaProfil) onProfilRef.current?.(json.arenaProfil)
          iframegaYubor({ type: 'jda-sirli-tekshir-res', reqId: data.reqId, ...json })
        } catch {
          iframegaYubor({ type: 'jda-sirli-tekshir-res', reqId: data.reqId, ok: false, error: 'Tarmoq xatosi' })
        }
        return
      }

      if (data.type === 'jda-cw-load') {
        try {
          const res = await ilovaFetch('/api/ilova/kurs/arena-krossvord', { timeoutMs: 12000 })
          if (res.ok) {
            const json = await res.json()
            if (json?.arenaProfil) onProfilRef.current?.(json.arenaProfil)
            iframegaYubor({ type: 'jda-cw-init', ...json })
          }
        } catch {}
        return
      }

      if (data.type === 'jda-cw-start') {
        try {
          const res = await ilovaFetch('/api/ilova/kurs/arena-krossvord', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action: 'boshlash', k: data.k }),
            timeoutMs: 12000,
          })
          const json = await res.json().catch(() => ({ ok: false }))
          iframegaYubor({ type: 'jda-cw-started', reqId: data.reqId, ...json })
        } catch {
          iframegaYubor({ type: 'jda-cw-started', reqId: data.reqId, ok: false })
        }
        return
      }

      if (data.type === 'jda-2048-load') {
        try {
          const res = await ilovaFetch('/api/ilova/kurs/arena-2048', { timeoutMs: 12000 })
          if (res.ok) {
            const json = await res.json()
            if (json?.arenaProfil) onProfilRef.current?.(json.arenaProfil)
            iframegaYubor({ type: 'jda-2048-init', ...json })
          }
        } catch {}
        return
      }

      if (data.type === 'jda-2048-start') {
        try {
          const res = await ilovaFetch('/api/ilova/kurs/arena-2048', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action: 'boshlash' }),
            timeoutMs: 12000,
          })
          const json = await res.json().catch(() => ({}))
          if (res.ok) {
            if (json?.arenaProfil) onProfilRef.current?.(json.arenaProfil)
            iframegaYubor({ type: 'jda-2048-started', reqId: data.reqId, ...json })
            return
          }
          iframegaYubor({
            type: 'jda-2048-started',
            reqId: data.reqId,
            ok: false,
            authExpired: res.status === 401,
            error: res.status === 401 ? 'Sessiya tugadi — qayta kiring.' : json?.error || 'Server bilan bog‘lanib bo‘lmadi.',
          })
          return
        } catch {}
        iframegaYubor({ type: 'jda-2048-started', reqId: data.reqId, ok: false, error: 'Internet uzildi.' })
        return
      }

      if (data.type === 'jda-2048-sync') {
        const yuborSoni = Array.isArray(data.amallar) ? data.amallar.length : 0
        try {
          const res = await ilovaFetch('/api/ilova/kurs/arena-2048', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              action: 'sinxron',
              sessiyaId: data.sessiyaId,
              amallar: data.amallar,
            }),
            keepalive: Boolean(data.keepalive),
            timeoutMs: 15000,
          })
          const json = await res.json().catch(() => ({}))
          if (res.ok && json?.ok) {
            // Iframe yopilgan bo'lsa ham navbatdagi yuborilgan prefiksni tozalab, keyingi ochishda dublikat replayni yopamiz
            navbatdanYuborilganiniOchir(yuborSoni, json.joriyHolat, data.sessiyaId)
          }
          if (json?.arenaProfil) onProfilRef.current?.(json.arenaProfil)
          iframegaYubor({
            type: 'jda-2048-synced',
            ...json,
            ...(res.status === 401 ? { ok: false, authExpired: true, error: 'Sessiya tugadi — qayta kiring.' } : {}),
          })
        } catch {
          iframegaYubor({ type: 'jda-2048-synced', ok: false })
        }
        return
      }

      if (data.type === 'jda-cw-submit') {
        try {
          const res = await ilovaFetch('/api/ilova/kurs/arena-krossvord', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              k: data.k,
              javoblar: data.javoblar,
              hints: data.hints,
              cwToken: data.cwToken || null,
            }),
            timeoutMs: 12000,
          })
          const json = await res.json().catch(() => ({}))
          if (json?.arenaProfil) onProfilRef.current?.(json.arenaProfil)
          iframegaYubor({
            type: 'jda-cw-verified',
            ...json,
            ...(res.status === 401 ? { ok: false, authExpired: true, error: 'Sessiya tugadi — qayta kiring.' } : {}),
          })
        } catch {
          iframegaYubor({
            type: 'jda-cw-verified',
            ok: false,
            error: 'Internet uzildi — qayta kirganda LP tekshiriladi.',
          })
        }
        return
      }

      if (data.type === 'jda-arena-lp-claim') {
        try {
          const res = await ilovaFetch('/api/ilova/kurs/arena-lp', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              oyin: data.oyin,
              kalit: data.kalit,
              izoh: data.izoh,
            }),
            timeoutMs: 12000,
          })
          if (res.ok) {
            const json = await res.json()
            if (json?.arenaProfil) onProfilRef.current?.(json.arenaProfil)
            iframegaYubor({ type: 'jda-arena-lp-updated', oyin: data.oyin, ...json })
          }
        } catch {}
      }
    }

    window.addEventListener('message', xabar)
    const tozala = orqaga(() => {
      if (tashqiProfilRef.current) {
        setTashqiProfilId(null)
        return true
      }
      if (frame.current?.contentWindow?.arenaBack) frame.current.contentWindow.arenaBack()
      else yop()
      return true
    }, { tarixsiz: true })
    return () => {
      tozala()
      window.removeEventListener('message', xabar)
      qulfOch()
      if (el?.open) el.close()
    }
  }, [orqaga, yop])

  const nom = oyinlar[tur]?.[0] || (tur === 'stats' ? 'Natijalar' : 'Manzara')
  return (
    <dialog
      ref={dialog}
      className={css.maydon}
      aria-label={nom}
      onCancel={e => {
        e.preventDefault()
        if (tashqiProfilRef.current) {
          setTashqiProfilId(null)
          return
        }
        try { frame.current?.contentWindow?.arenaFlush?.() } catch {}
        yop()
      }}
    >
      {sahifa ? <iframe title={nom} ref={frame} name={'jda-' + hisob} sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox" srcDoc={sahifa} /> : (
        <div className={css.kutish}>
          <p role="status">{xato ? 'O‘yinni yuklab bo‘lmadi. Ulanishni tekshiring.' : 'Arena ochilmoqda…'}</p>
          {xato && <button onClick={() => { setXato(false); setUrinish(n => n + 1) }}>Qayta urinish</button>}
          <button onClick={yop}>Arenaga qaytish</button>
        </div>
      )}
      <IlovaTashqiProfilModal
        profilId={tashqiProfilId}
        tema={tema}
        ichkarida
        onYop={() => setTashqiProfilId(null)}
      />
    </dialog>
  )
}

export default function IlovaArena({
  bolim,
  tanla,
  hisob,
  tema,
  orqaga,
  onOyinOchiq,
  arenaProfil,
  onArenaProfilYangilandi,
  children,
}) {
  const [tur, setTur] = useState(null)
  const yop = useRef(() => setTur(null)).current
  useEffect(() => {
    onOyinOchiq?.(tur !== null)
    return () => onOyinOchiq?.(false)
  }, [tur, onOyinOchiq])

  const jamiLp = arenaProfil?.jamiLp ?? 0
  const ligaNomi = arenaProfil?.ligaNomi || 'Bronza'

  return (
    <section className={css.arena} aria-label="Arena">
      <div className={css.tanlov} role="group" aria-label="Arena bo‘limlari">
        <button aria-pressed={bolim} onClick={() => tanla(true)}><Ikon nom="oyin" /> O‘yinlar</button>
        <button aria-pressed={!bolim} onClick={() => tanla(false)}><KimyoIkon nom="duel" olcham={19} /> Bahslashish</button>
      </div>
      {bolim ? <>
        <div className={css.sarlavha}>
          <h1>Kimyo Arena</h1>
          <button
            type="button"
            className={css.lpPill}
            aria-label={`Arena LP: ${jamiLp} LP, ${ligaNomi} ligasi`}
            title="Arena LP va reyting"
            onClick={() => setTur('stats')}
          >
            <span>{jamiLp} LP</span>
            <small>{ligaNomi}</small>
          </button>
          <button aria-label="Natijalar" title="Natijalar" onClick={() => setTur('stats')}><Ikon nom="kubok" /></button>
          <button aria-label="Manzara" title="Manzara" onClick={() => setTur('scene')}><Ikon nom="rasm" /></button>
        </div>
        <div className={css.grid}>
          {oyinlar.map(([nom, izoh, rang], i) => (
            <button key={nom} onClick={() => setTur(i)} style={{ '--rang': rang }} className={css.karta + ' jda-oq-qolsin'}>
              <Image unoptimized src={'/ilova/arena/cover' + i + '.webp'} width={224} height={176} alt="" />
              <strong>{i ? nom : <>Elementlar <b>2048</b></>}</strong>
              <small>{izoh}</small>
              {i === 0 ? <span><Ikon nom="play" olcham={16} /> O‘ynash</span> : <Ikon nom="ong" olcham={18} />}
            </button>
          ))}
        </div>
        {tur !== null && (
          <Maydon
            tur={tur}
            hisob={hisob}
            tema={tema}
            orqaga={orqaga}
            yop={yop}
            onArenaProfilYangilandi={onArenaProfilYangilandi}
          />
        )}
      </> : children}
    </section>
  )
}
