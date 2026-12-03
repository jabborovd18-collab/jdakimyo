'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import toast from 'react-hot-toast'
import Ikon from '@/components/Ikon'
import { ilovaFetch } from '@/lib/ilova-fetch'

/**
 * Ilova ichidagi himoyalangan PDF qo'llanma o'quvchisi (yuklab olishsiz canvas viewer).
 * Har bir bet varaqalangani va ekranda faol o'qilgan soniyalar serverda saqlanadi.
 */
export default function IlovaQollanmaPleyer({
  qollanma,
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

  const scrollContainerRef = useRef(null)
  const canvasRef = useRef(null)
  const pdfDocRef = useRef(null)
  const renderTaskRef = useRef(null)
  const tugallandiRef = useRef(Boolean(qollanma?.oqish?.tugallandi))
  const oxirgiSyncMsRef = useRef(0)

  const minSoniya = Math.max(15, Number(qollanma?.minOqishSoniya) || 120)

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

    if (renderTaskRef.current) {
      try {
        renderTaskRef.current.cancel()
      } catch {}
      renderTaskRef.current = null
    }

    const safePage = Math.max(1, Math.min(doc.numPages, betRaqam))
    const page = await doc.getPage(safePage)
    const rawContainer =
      scrollContainerRef.current?.clientWidth ||
      canvas.parentElement?.parentElement?.clientWidth ||
      360
    const containerWidth = Math.max(280, rawContainer - 16)
    const baseVp = page.getViewport({ scale: 1 })
    const scale = Math.max(0.8, Math.min(2.4, containerWidth / baseVp.width))
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    const viewport = page.getViewport({ scale: scale * dpr })

    const ctx = canvas.getContext('2d')
    canvas.width = Math.floor(viewport.width)
    canvas.height = Math.floor(viewport.height)
    canvas.style.width = `${Math.floor(viewport.width / dpr)}px`
    canvas.style.height = `${Math.floor(viewport.height / dpr)}px`

    const task = page.render({ canvasContext: ctx, viewport })
    renderTaskRef.current = task
    try {
      await task.promise
    } catch (err) {
      if (err?.name !== 'RenderingCancelledException') throw err
    } finally {
      if (renderTaskRef.current === task) renderTaskRef.current = null
    }
  }, [])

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
        const res = await ilovaFetch(streamUrl, { cache: 'no-store', timeoutMs: 35000, retry: 2 })
        if (!res.ok) {
          const err = await res.json().catch(() => ({}))
          throw new Error(err.error || 'PDF faylni yuklab bo‘lmadi')
        }
        const buf = await res.arrayBuffer()
        if (bekor) return

        loadingTask = pdfjs.getDocument({ data: buf, disableAutoFetch: true, disableStream: true })
        const doc = await loadingTask.promise
        if (bekor) return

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
              : e?.message || 'Qo‘llanmani ochib bo‘lmadi'
          setXato(sabab)
        }
      } finally {
        if (!bekor) setYuklanmoqda(false)
      }
    }

    if (pdfStreamUrl || qollanma?.id) och()

    return () => {
      bekor = true
      if (loadingTask) loadingTask.destroy().catch(() => {})
      pdfDocRef.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [qollanma?.id, pdfStreamUrl, qaytaUrindi])

  useEffect(() => {
    if (pdfDocRef.current && !yuklanmoqda) {
      betniChiz(joriyBet).catch(() => {})
    }
    const qaytaChiz = () => {
      if (pdfDocRef.current && !yuklanmoqda) {
        betniChiz(joriyBet).catch(() => {})
      }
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
      }
    }
    window.addEventListener('resize', qaytaChiz)
    window.addEventListener('keydown', klaviatura)
    return () => {
      window.removeEventListener('resize', qaytaChiz)
      window.removeEventListener('keydown', klaviatura)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [joriyBet, jamiBet, yuklanmoqda, betniChiz])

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
    setJoriyBet(yangi)
    oxirgiSyncMsRef.current = Date.now()
    progressYubor(yangi, jamiBet)
  }

  const belgi = username ? `@${username}${userId ? ` · #${userId}` : ''}` : 'JDA KIMYO'
  const qolganSoniya = Math.max(0, minSoniya - (oqish.yigilganSoniya || 0))

  return (
    <div
      onContextMenu={(e) => {
        e.preventDefault()
        toast('Hujjat yuklab olishdan himoyalangan', { id: 'jda-pdf-lock', duration: 1500 })
      }}
      className={
        inline
          ? 'flex flex-col rounded-2xl border border-white/10 overflow-hidden bg-[#060a1c] text-slate-100 select-none min-h-[58dvh] max-h-[76dvh]'
          : 'jda-ekran-kirish fixed inset-0 z-[92] flex flex-col bg-[#060a1c] text-slate-100 select-none'
      }
    >
      {/* Yuqori sarlavha */}
      <div className="flex items-center justify-between gap-2 border-b border-white/10 bg-[#0b122b] px-3 py-2.5">
        <div className="min-w-0">
          <div className="text-xs font-extrabold text-white truncate">{qollanma?.nomi || 'Masalalar to‘plami'}</div>
          <div className="text-[10.5px] text-cyan-300 font-semibold">
            {faqatKorish
              ? `Himoyalangan PDF · ${jamiBet} bet (${joriyBet}-bet)`
              : oqish.tugallandi
                ? 'To‘liq o‘qildi ✓'
                : `Mutolaa: ${oqish.foiz}% · ${oqish.korilganBetlar?.length || 0}/${jamiBet} bet · yana ${qolganSoniya}s`}
          </div>
        </div>
        {onYopish && (
          <button
            type="button"
            onClick={() => {
              progressYubor(joriyBet, jamiBet)
              onYopish()
            }}
            className="shrink-0 rounded-xl border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-bold text-white"
          >
            Yopish ✕
          </button>
        )}
      </div>

      {/* Canvas PDF ko'ruvchi + suv belgisi */}
      <div ref={scrollContainerRef} className="jda-scroll relative flex-1 overflow-auto flex items-start justify-center p-2 bg-[#040713]">
        {yuklanmoqda && (
          <div className="my-auto text-center space-y-2 py-12">
            <div className="h-8 w-8 mx-auto rounded-full border-2 border-cyan-400 border-t-transparent animate-spin" />
            <p className="text-xs text-slate-300">Himoyalangan PDF ochilmoqda...</p>
          </div>
        )}
        {xato && !yuklanmoqda && (
          <div className="my-auto max-w-sm rounded-2xl border border-rose-400/40 bg-rose-500/10 p-4 text-center space-y-2.5">
            <p className="text-xs text-rose-200 font-bold">{xato}</p>
            <button
              type="button"
              onClick={() => setQaytaUrindi((c) => c + 1)}
              className="rounded-xl bg-white/15 px-3.5 py-1.5 text-xs font-bold text-white"
            >
              Qayta yuklash
            </button>
          </div>
        )}
        <div className={yuklanmoqda || xato ? 'hidden' : 'relative inline-block rounded-lg overflow-hidden shadow-2xl'}>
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
        className="flex items-center justify-between gap-2 border-t border-white/10 bg-[#0b122b] px-4 py-2.5"
        style={inline ? undefined : { paddingBottom: 'max(10px, env(safe-area-inset-bottom))' }}
      >
        <button
          type="button"
          disabled={joriyBet <= 1 || yuklanmoqda}
          onClick={() => betAlmashtir(-1)}
          className="jda-bosish inline-flex items-center gap-1 rounded-xl border border-white/15 bg-white/10 px-3.5 py-2 text-xs font-bold text-white disabled:opacity-35"
        >
          <Ikon nom="chap" olcham={13} /> Oldingi bet
        </button>

        <span className="font-mono text-xs font-bold text-cyan-200">
          {joriyBet} / {jamiBet}
        </span>

        <button
          type="button"
          disabled={joriyBet >= jamiBet || yuklanmoqda}
          onClick={() => betAlmashtir(1)}
          className="jda-bosish inline-flex items-center gap-1 rounded-xl bg-gradient-to-r from-cyan-500 to-fuchsia-500 px-3.5 py-2 text-xs font-bold text-white disabled:opacity-35"
        >
          Keyingi bet <Ikon nom="ong" olcham={13} />
        </button>
      </div>
    </div>
  )
}
