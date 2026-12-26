'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import shisha from './IlovaMasalaShishasi.module.css'
import toast from 'react-hot-toast'
import Ikon from '@/components/Ikon'
import { ilovaFetch } from '@/lib/ilova-fetch'
import { scrollQulfla } from '@/lib/scroll-qulf'

/**
 * Ilova ichidagi himoyalangan PDF qo'llanma o'quvchisi (yuklab olishsiz canvas viewer).
 * Har bir bet varaqalangani va ekranda faol o'qilgan soniyalar serverda saqlanadi.
 */
export default function IlovaQollanmaPleyer({
  qollanma,
  masalaOquvchisi = false,
  onBet,
  pdfStreamUrl = null,
  faqatKorish = false,
  inline = false,
  username = '',
  userId = '',
  onTugallandi = null,
  onYopish = null,
}) {
  const [yuklanmoqda, setYuklanmoqda] = useState(true)
  const [xato, setXato] = useState('')
  const [qaytaUrindi, setQaytaUrindi] = useState(0)
  const [joriyBet, setJoriyBet] = useState(Math.max(1, Number(qollanma?.oqish?.oxirgiBet) || 1))
  const [jamiBet, setJamiBet] = useState(Math.max(1, Number(qollanma?.betlarSoni) || 1))
  const [oqish, setOqish] = useState(() => ({
    oxirgiBet: qollanma?.oqish?.oxirgiBet || 1,
    korilganBetlar: Array.isArray(qollanma?.oqish?.korilganBetlar) ? qollanma.oqish.korilganBetlar : [],
    yigilganSoniya: qollanma?.oqish?.yigilganSoniya || 0,
    foiz: qollanma?.oqish?.foiz || 0,
    tugallandi: Boolean(qollanma?.oqish?.tugallandi),
  }))

  const [zoom, setZoom] = useState(1)
  const [pinchScale, setPinchScale] = useState(1)
  const pinchMasofaRef = useRef(null)
  const pinchBoshZoomRef = useRef(1)
  const pinchYangiZoomRef = useRef(1)
  const scrollContainerRef = useRef(null)
  const canvasRef = useRef(null)
  const pdfDocRef = useRef(null)
  const renderTaskRef = useRef(null)
  const renderSeqRef = useRef(0)
  const tugallandiRef = useRef(Boolean(qollanma?.oqish?.tugallandi))
  const oxirgiSyncMsRef = useRef(0)

  const minSoniya = Math.max(15, Number(qollanma?.minOqishSoniya) || 120)

  // P-04: To'liq ekran PDF oynasida ref-counted body scroll lock + Escape
  useEffect(() => {
    if (inline || typeof document === 'undefined') return undefined
    const qulfOch = scrollQulfla()
    const onKey = (e) => {
      if (e.key === 'Escape' && onYopish) {
        onYopish()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => {
      qulfOch()
      window.removeEventListener('keydown', onKey)
    }
  }, [inline, onYopish])

  const progressYubor = useCallback(
    async (bet, jami = null, kirish = false) => {
      if (faqatKorish || !qollanma?.id) return
      try {
        const res = await ilovaFetch('/api/ilova/kurs/qollanma', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            qollanmaId: qollanma.id,
            oxirgiBet: bet,
            kirish,
            ...(jami ? { betlarSoni: jami } : {}),
          }),
          timeoutMs: 12000,
        })
        const data = await res.json().catch(() => null)
        if (res.ok && data?.oqish) {
          setOqish(data.oqish)
          if (data.oqish.tugallandi) tugallandiRef.current = true
          if (data.yangiTugallandi) {
            toast.success('Qo‘llanma to‘liq o‘qildi ✓')
            onTugallandi?.(qollanma.id)
          }
        }
      } catch {}
    },
    [faqatKorish, qollanma?.id, onTugallandi],
  )

  const betniChiz = useCallback(async (betRaqam) => {
    const doc = pdfDocRef.current
    const canvas = canvasRef.current
    if (!doc || !canvas) return

    const seq = ++renderSeqRef.current
    const oldingiTask = renderTaskRef.current
    if (oldingiTask) {
      renderTaskRef.current = null
      try {
        oldingiTask.cancel()
        await oldingiTask.promise.catch(() => {})
      } catch {}
    }
    if (seq !== renderSeqRef.current || pdfDocRef.current !== doc || !canvasRef.current) return

    const safePage = Math.max(1, Math.min(doc.numPages, betRaqam))
    const page = await doc.getPage(safePage)
    if (seq !== renderSeqRef.current || pdfDocRef.current !== doc || !canvasRef.current) return

    const rawContainer =
      scrollContainerRef.current?.clientWidth ||
      canvas.parentElement?.parentElement?.clientWidth ||
      360
    const containerWidth = Math.max(280, rawContainer - 16)
    const baseVp = page.getViewport({ scale: 1 })
    const scale = Math.min(3.5, (containerWidth / baseVp.width) * zoom)
    let dpr = Math.min(2, window.devicePixelRatio || 1)
    let viewport = page.getViewport({ scale: scale * dpr })

    // iOS Safari canvas xotira chegarasi (12MP / 4096px) dan oshmasin
    const MAX_PIXELS = 12_000_000
    const MAX_SIDE = 4096
    const maxScaleFactor = Math.min(
      1,
      MAX_SIDE / Math.max(1, viewport.width, viewport.height),
      Math.sqrt(MAX_PIXELS / Math.max(1, viewport.width * viewport.height)),
    )
    if (maxScaleFactor < 1) {
      dpr = Math.max(0.5, dpr * maxScaleFactor)
      viewport = page.getViewport({ scale: scale * dpr })
    }

    const ctx = canvas.getContext('2d')
    if (!ctx) return
    canvas.width = Math.max(1, Math.floor(viewport.width))
    canvas.height = Math.max(1, Math.floor(viewport.height))
    canvas.style.width = `${Math.max(1, Math.floor(viewport.width / dpr))}px`
    canvas.style.height = `${Math.max(1, Math.floor(viewport.height / dpr))}px`

    const task = page.render({ canvasContext: ctx, viewport })
    renderTaskRef.current = task
    try {
      await task.promise
    } catch (err) {
      if (err?.name !== 'RenderingCancelledException') throw err
    } finally {
      if (renderTaskRef.current === task) renderTaskRef.current = null
    }
  }, [zoom])

  useEffect(() => {
    let bekor = false
    let loadingTask = null

    const och = async () => {
      setYuklanmoqda(true)
      setXato('')
      try {
        const pdfjs = await import('pdfjs-dist')
        pdfjs.GlobalWorkerOptions.workerSrc = '/ilova/kurs/pdf.worker.min.mjs'

        const streamUrl =
          pdfStreamUrl || `/api/ilova/kurs/qollanma?id=${encodeURIComponent(qollanma?.id || '')}&stream=1`

        loadingTask = pdfjs.getDocument({
          url: streamUrl,
          withCredentials: true,
          rangeChunkSize: 65536,
          disableAutoFetch: true,
          disableStream: false,
        })
        const doc = await loadingTask.promise
        if (bekor) {
          doc.destroy?.().catch?.(() => {})
          return
        }

        pdfDocRef.current = doc
        setJamiBet(doc.numPages)
        const boshBet = Math.max(1, Math.min(doc.numPages, Number(qollanma?.oqish?.oxirgiBet) || 1))
        setJoriyBet(boshBet)
        oxirgiSyncMsRef.current = Date.now()
        await progressYubor(boshBet, doc.numPages, true)
      } catch (e) {
        if (!bekor) {
          const sabab =
            e?.name === 'AbortError'
              ? 'Internet juda sekin — PDF yuklash vaqti tugadi. Qayta urinib ko‘ring.'
              : e?.status === 401 ? 'Hisobga qayta kirib, hujjatni oching.'
                : e?.status === 403 ? 'Kursga kirish muddatini tekshiring yoki ustozga murojaat qiling.'
                  : e?.status === 404 || e?.name === 'InvalidPDFException'
                    ? 'Hujjat ochilmadi. Dars nomini ustozga yuboring.'
                    : 'PDF yuklanmadi. Aloqani tekshirib, «Qayta yuklash»ni bosing.'
          setXato(sabab)
        }
      } finally {
        if (!bekor) setYuklanmoqda(false)
      }
    }

    if (pdfStreamUrl || qollanma?.id) och()

    return () => {
      bekor = true
      renderSeqRef.current += 1
      if (renderTaskRef.current) {
        try { renderTaskRef.current.cancel() } catch {}
        renderTaskRef.current = null
      }
      if (loadingTask) loadingTask.destroy().catch(() => {})
      if (pdfDocRef.current) {
        pdfDocRef.current.destroy?.().catch?.(() => {})
        pdfDocRef.current = null
      }
      if (canvasRef.current) {
        canvasRef.current.width = 0
        canvasRef.current.height = 0
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [qollanma?.id, pdfStreamUrl, qaytaUrindi])

  useEffect(() => {
    let bekor = false
    const chiz = () => betniChiz(joriyBet).catch(() => {
      if (!bekor) setXato('Bu bet ko‘rinmadi. Aloqani tekshirib, «Qayta yuklash»ni bosing.')
    })
    if (pdfDocRef.current && !yuklanmoqda) chiz()
    let resizeTimer = null
    const qaytaChiz = () => {
      if (resizeTimer) clearTimeout(resizeTimer)
      resizeTimer = setTimeout(() => {
        if (pdfDocRef.current && !yuklanmoqda) {
          chiz()
        }
      }, 200)
    }
    const klaviatura = (e) => {
      const tag = e.target?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || yuklanmoqda) return
      if (e.key === 'ArrowRight') {
        e.preventDefault()
        betAlmashtir(1)
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault()
        betAlmashtir(-1)
      } else if (e.key === '+' || e.key === '=') {
        e.preventDefault()
        setZoom((z) => Math.min(2.5, Math.round((z + 0.25) * 100) / 100))
      } else if (e.key === '-') {
        e.preventDefault()
        setZoom((z) => Math.max(0.75, Math.round((z - 0.25) * 100) / 100))
      }
    }
    window.addEventListener('resize', qaytaChiz)
    window.addEventListener('keydown', klaviatura)
    return () => {
      bekor = true
      if (resizeTimer) clearTimeout(resizeTimer)
      window.removeEventListener('resize', qaytaChiz)
      window.removeEventListener('keydown', klaviatura)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [joriyBet, jamiBet, yuklanmoqda, zoom, betniChiz])

  // Har 10 soniyada faol mutolaa vaqtini serverga yuborish
  useEffect(() => {
    if (faqatKorish || yuklanmoqda || xato || !qollanma?.id) return undefined
    const timer = setInterval(() => {
      if (document.hidden || tugallandiRef.current) return
      const hozir = Date.now()
      if (hozir - oxirgiSyncMsRef.current >= 9500) {
        oxirgiSyncMsRef.current = hozir
        progressYubor(joriyBet, jamiBet)
      }
    }, 3000)

    return () => clearInterval(timer)
  }, [faqatKorish, yuklanmoqda, xato, qollanma?.id, joriyBet, jamiBet, progressYubor])

  const betAlmashtir = (delta) => {
    const yangi = Math.max(1, Math.min(jamiBet, joriyBet + delta))
    if (yangi === joriyBet) return
    onBet?.(yangi)
    setJoriyBet(yangi)
    oxirgiSyncMsRef.current = Date.now()
    progressYubor(yangi, jamiBet)
  }

  const belgi = username ? `@${username}${userId ? ` · #${userId}` : ''}` : 'JDA KIMYO'
  const qolganSoniya = Math.max(0, minSoniya - (oqish.yigilganSoniya || 0))

  const masshtabTugmalari = (
        <div className={masalaOquvchisi ? shisha.masshtab : "flex items-center gap-1.5 shrink-0"}>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.75, Math.round((z - 0.25) * 100) / 100))}
            disabled={zoom <= 0.75}
            aria-label="Kichiklashtirish"
            className="flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--ilova-border)] bg-white/5 text-sm font-bold text-white"
          >
            −
          </button>
          <button
            type="button"
            onClick={() => setZoom(1)}
            aria-label="Asl o‘lcham"
            className="min-h-[44px] rounded-xl border border-[var(--ilova-border)] bg-white/5 px-2 text-xs font-bold text-cyan-200 tabular-nums"
          >
            {Math.round(zoom * 100)}%
          </button>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(2.5, Math.round((z + 0.25) * 100) / 100))}
            disabled={zoom >= 2.5}
            aria-label="Kattalashtirish"
            className="flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--ilova-border)] bg-white/5 text-sm font-bold text-white"
          >
            +
          </button>
        </div>
  )

  return (
    <div
      role={inline ? undefined : 'dialog'}
      aria-modal={inline ? undefined : 'true'}
      aria-label={qollanma?.nomi || 'PDF qo‘llanma'}
      onContextMenu={(e) => {
        e.preventDefault()
        toast('Hujjat yuklab olishdan himoyalangan', { id: 'jda-pdf-lock', duration: 1500 })
      }}
      className={
        inline
          ? `${masalaOquvchisi ? shisha.oquvchi : ''} flex flex-col rounded-2xl border border-[var(--ilova-border)] overflow-hidden bg-[var(--ilova-bg)] text-slate-100 select-none min-h-[58dvh] max-h-[76dvh]`
          : 'jda-ekran-kirish fixed inset-0 z-[92] flex flex-col bg-[var(--ilova-bg)] text-slate-100 select-none'
      }
    >
      {(!masalaOquvchisi || onYopish) && (
        <div
          className="flex items-center justify-between gap-2 border-b border-[var(--ilova-border)] bg-[var(--ilova-surface)] px-3 py-2.5"
          style={inline ? undefined : { paddingTop: 'max(10px, env(safe-area-inset-top))' }}
        >
        <div className="min-w-0">
          <div className="text-xs font-extrabold text-white truncate">{masalaOquvchisi ? 'Masala varag‘i' : qollanma?.nomi || 'Masalalar to‘plami'}</div>
          <div className="text-xs text-cyan-300 font-semibold">
            {faqatKorish
              ? `Himoyalangan PDF · ${jamiBet} bet (${joriyBet}-bet)`
              : oqish.tugallandi
                ? '✓ To‘liq o‘qildi'
                : `Mutolaa: ${oqish.foiz}% · ${oqish.korilganBetlar?.length || 0}/${jamiBet} bet · yana ${qolganSoniya}s`}
          </div>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          {!masalaOquvchisi && masshtabTugmalari}
          {onYopish && (
            <button
              type="button"
              onClick={() => {
                progressYubor(joriyBet, jamiBet)
                onYopish()
              }}
              className="min-h-[44px] shrink-0 rounded-xl border border-[var(--ilova-border)] bg-white/10 px-3 py-1.5 text-xs font-bold text-white"
            >
              Yopish ✕
            </button>
          )}
        </div>
      </div>)}

      <div
        ref={scrollContainerRef}
        data-varaq={masalaOquvchisi || undefined}
        onTouchStart={(e) => {
          if (e.touches.length === 2) {
            const dx = e.touches[0].clientX - e.touches[1].clientX
            const dy = e.touches[0].clientY - e.touches[1].clientY
            pinchMasofaRef.current = Math.hypot(dx, dy)
            pinchBoshZoomRef.current = zoom
            pinchYangiZoomRef.current = zoom
          }
        }}
        onTouchMove={(e) => {
          if (e.touches.length === 2 && pinchMasofaRef.current) {
            const dx = e.touches[0].clientX - e.touches[1].clientX
            const dy = e.touches[0].clientY - e.touches[1].clientY
            const yangi = Math.hypot(dx, dy)
            const ratio = yangi / pinchMasofaRef.current
            const target = Math.max(0.75, Math.min(2.5, Math.round(pinchBoshZoomRef.current * ratio * 20) / 20))
            pinchYangiZoomRef.current = target
            setPinchScale(target / Math.max(0.25, pinchBoshZoomRef.current))
          }
        }}
        onTouchEnd={() => {
          if (pinchMasofaRef.current) {
            const yakuniy = pinchYangiZoomRef.current
            pinchMasofaRef.current = null
            setPinchScale(1)
            setZoom(yakuniy)
          }
        }}
        onTouchCancel={() => {
          pinchMasofaRef.current = null
          setPinchScale(1)
        }}
        className="jda-oq-qolsin jda-scroll relative flex-1 overflow-auto flex items-start justify-center p-2 bg-[#040713]"
      >
        {yuklanmoqda && (
          <div className="my-auto text-center space-y-2 py-12">
            <div className="h-8 w-8 mx-auto rounded-full border-2 border-cyan-400 border-t-transparent animate-spin" />
            <p className="text-xs text-slate-300">Himoyalangan PDF ochilmoqda...</p>
          </div>
        )}
        {xato && !yuklanmoqda && (
          <div className="my-auto max-w-sm rounded-2xl border border-cyan-400/35 bg-cyan-500/10 p-4 text-center space-y-2.5">
            <p className="text-xs text-cyan-100 font-bold">{xato}</p>
            <button
              type="button"
              onClick={() => setQaytaUrindi((c) => c + 1)}
              className="min-h-[44px] rounded-xl bg-white/15 px-3.5 py-1.5 text-xs font-bold text-white"
            >
              Qayta yuklash
            </button>
          </div>
        )}
        <div
          className={yuklanmoqda || xato ? 'hidden' : 'relative inline-block rounded-lg overflow-hidden shadow-2xl'}
          style={pinchScale !== 1 ? { transform: `scale(${pinchScale})`, transformOrigin: 'top center' } : undefined}
        >
          <canvas ref={canvasRef} className="block bg-white" />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 flex flex-col justify-between p-6 opacity-[0.09]"
          >
            <span className="font-mono text-xs font-bold text-slate-900 -rotate-12">{belgi}</span>
            <span className="font-mono text-xs font-bold text-slate-900 -rotate-12 self-end">{belgi}</span>
          </div>
        </div>
      </div>

      {/* Pastki bet varaqlash */}
      <div
        className="flex items-center justify-between gap-2 border-t border-[var(--ilova-border)] bg-[var(--ilova-surface)] px-4 py-2.5"
        style={inline ? undefined : { paddingBottom: 'max(10px, env(safe-area-inset-bottom))' }}
      >
        {masalaOquvchisi && masshtabTugmalari}
        <button
          aria-label="Oldingi bet"
          type="button"
          disabled={joriyBet <= 1 || yuklanmoqda}
          onClick={() => betAlmashtir(-1)}
          className="jda-bosish min-h-[44px] inline-flex items-center gap-1 rounded-xl border border-[var(--ilova-border)] bg-white/10 px-3.5 py-2 text-xs font-bold text-white disabled:opacity-35"
        >
          <Ikon nom="chap" olcham={13} /> <span className={masalaOquvchisi ? "sr-only" : undefined}>Oldingi bet</span>
        </button>

        <span className="font-mono text-xs font-bold text-cyan-200">
          {joriyBet} / {jamiBet}
        </span>

        <button
          type="button"
          aria-label="Keyingi bet"
          disabled={joriyBet >= jamiBet || yuklanmoqda}
          onClick={() => betAlmashtir(1)}
          className="jda-bosish min-h-[44px] inline-flex items-center gap-1 rounded-xl bg-[var(--ilova-accent)] px-3.5 py-2 text-xs font-extrabold text-slate-950 disabled:opacity-35"
        >
          <span className={masalaOquvchisi ? "sr-only" : undefined}>Keyingi bet</span> <Ikon nom="ong" olcham={13} />
        </button>
      </div>
    </div>
  )
}
