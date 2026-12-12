'use client'

import { forwardRef, useImperativeHandle, useRef, useState } from 'react'
import toast from 'react-hot-toast'
import Ikon from '@/components/Ikon'

export function videoVaqtChiz(soniya) {
  const s = Math.max(0, Math.floor(Number(soniya) || 0))
  if (!s) return '0:00'
  const soat = Math.floor(s / 3600)
  const min = Math.floor((s % 3600) / 60)
  const qolgan = s % 60
  if (soat > 0) return `${soat}:${String(min).padStart(2, '0')}:${String(qolgan).padStart(2, '0')}`
  return `${min}:${String(qolgan).padStart(2, '0')}`
}

const IlovaVideoVaqtSatri = forwardRef(function IlovaVideoVaqtSatri(
  {
    boshlangichVaqt = 0,
    boshlangichJami = 0,
    videoRef,
    yotqizilganRef,
    maxSoniyaRef,
    oxirgiOgohMsRef,
    skrabQilinmoqdaRef,
    qulflanganRejim,
    aktivQismStartSec,
    pauzada,
    ovozsiz,
    ovozDaraja,
    tezlik,
    toliqRejim,
    mobilPortret,
    onIjroAlmashtir,
    onOvozAlmashtir,
    onTezlikAlmashtir,
    onToliqEkranAlmashtir,
    onPanelKorsat,
  },
  ref,
) {
  const [joriyVaqt, setJoriyVaqt] = useState(boshlangichVaqt)
  const [jamiVaqt, setJamiVaqt] = useState(boshlangichJami)
  const [buferVaqt, setBuferVaqt] = useState(0)
  const [maxRuxsat, setMaxRuxsat] = useState(boshlangichVaqt)
  const chiziqRef = useRef(null)

  useImperativeHandle(
    ref,
    () => ({
      yangilaVaqt(joriy, jami, bufer, ruxsat) {
        if (joriy != null) setJoriyVaqt(joriy)
        if (jami != null && jami > 0) setJamiVaqt(jami)
        if (bufer != null) setBuferVaqt(bufer)
        if (ruxsat != null) setMaxRuxsat(ruxsat)
      },
      joriyVaqtniOl() {
        return joriyVaqt
      },
    }),
    [joriyVaqt],
  )

  const skrabNuqta = (clientX, clientY) => {
    const bar = chiziqRef.current
    const el = videoRef.current
    if (!bar || !el || !Number.isFinite(el.duration) || el.duration <= 0) return
    const rect = bar.getBoundingClientRect()
    const nisbat = yotqizilganRef.current
      ? rect.height > 0
        ? (clientY - rect.top) / rect.height
        : 0
      : rect.width > 0
        ? (clientX - rect.left) / rect.width
        : 0
    const clampNisbat = Math.max(0, Math.min(1, nisbat))
    let maqsad = clampNisbat * el.duration
    if (qulflanganRejim && aktivQismStartSec == null && maqsad > maxSoniyaRef.current + 1.5) {
      maqsad = Math.min(el.duration, maxSoniyaRef.current)
      const hozir = Date.now()
      if (hozir - oxirgiOgohMsRef.current > 2500) {
        oxirgiOgohMsRef.current = hozir
        toast('Videoni oldinga o‘tkazib yuborish taqiqlangan', { id: 'jda-noseek', duration: 1800 })
      }
    }
    el.currentTime = maqsad
    setJoriyVaqt(maqsad)
  }

  const progressFoiz = jamiVaqt > 0 ? Math.min(100, (joriyVaqt / jamiVaqt) * 100) : 0
  const ruxsatFoiz = jamiVaqt > 0 ? Math.min(100, (maxRuxsat / jamiVaqt) * 100) : 0
  const buferFoiz = jamiVaqt > 0 ? Math.min(100, (buferVaqt / jamiVaqt) * 100) : 0

  return (
    <div
      onClick={(e) => e.stopPropagation()}
      className="shrink-0 px-2 pb-1 sm:px-3 sm:pb-2"
      style={{ background: 'linear-gradient(to top, rgba(0,0,0,0.95), rgba(0,0,0,0.75) 60%, transparent)' }}
    >
      <div
        ref={chiziqRef}
        role="slider"
        tabIndex={0}
        aria-label="Video vaqt chizig‘i"
        aria-valuemin={0}
        aria-valuemax={Math.floor(jamiVaqt)}
        aria-valuenow={Math.floor(joriyVaqt)}
        onPointerDown={(e) => {
          e.stopPropagation()
          skrabQilinmoqdaRef.current = true
          try {
            e.currentTarget.setPointerCapture(e.pointerId)
          } catch {}
          skrabNuqta(e.clientX, e.clientY)
          onPanelKorsat(true)
        }}
        onPointerMove={(e) => {
          if (!skrabQilinmoqdaRef.current) return
          e.stopPropagation()
          skrabNuqta(e.clientX, e.clientY)
        }}
        onPointerUp={(e) => {
          if (!skrabQilinmoqdaRef.current) return
          e.stopPropagation()
          skrabQilinmoqdaRef.current = false
          try {
            e.currentTarget.releasePointerCapture(e.pointerId)
          } catch {}
          onPanelKorsat(false)
        }}
        onPointerCancel={(e) => {
          if (!skrabQilinmoqdaRef.current) return
          e.stopPropagation()
          skrabQilinmoqdaRef.current = false
          onPanelKorsat(false)
        }}
        className="relative flex h-11 cursor-pointer items-center touch-none"
      >
        <div className="relative h-1.5 w-full rounded-full bg-white/20 overflow-hidden">
          <div className="absolute inset-y-0 left-0 bg-white/25" style={{ width: `${buferFoiz}%` }} />
          {qulflanganRejim && ruxsatFoiz > progressFoiz && (
            <div className="absolute inset-y-0 left-0 bg-cyan-400/35" style={{ width: `${ruxsatFoiz}%` }} />
          )}
          <div className="absolute inset-y-0 left-0 rounded-full bg-cyan-400" style={{ width: `${progressFoiz}%` }} />
        </div>
        <span
          className="pointer-events-none absolute top-1/2 -translate-y-1/2 -translate-x-1/2 h-4 w-4 rounded-full bg-white ring-2 ring-cyan-400"
          style={{ left: `${progressFoiz}%` }}
        />
      </div>

      <div className="flex items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={onIjroAlmashtir}
            aria-label={pauzada ? 'Ijro' : 'Pauza'}
            className="flex h-11 w-11 items-center justify-center rounded-lg bg-white/10 text-white hover:bg-white/20"
          >
            <Ikon nom={pauzada ? 'play' : 'pauza'} olcham={16} />
          </button>

          <span className="font-mono text-xs font-bold text-white whitespace-nowrap">
            {videoVaqtChiz(joriyVaqt)} <span className="text-slate-400">/ {videoVaqtChiz(jamiVaqt)}</span>
          </span>

          <button
            type="button"
            onClick={onOvozAlmashtir}
            aria-label={ovozsiz ? 'Ovozni yoqish' : 'Ovozni o‘chirish'}
            className="hidden sm:flex h-11 w-11 items-center justify-center rounded-lg bg-white/10 text-slate-200 hover:bg-white/20"
          >
            <Ikon nom={ovozsiz || ovozDaraja === 0 ? 'ovozsiz' : 'ovoz'} olcham={16} />
          </button>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            aria-label={`Ijro tezligi ${tezlik}×, almashtirish`}
            onClick={onTezlikAlmashtir}
            className="jda-bosish min-h-[44px] rounded-lg border border-white/15 bg-white/10 px-3 py-1 font-mono text-xs font-extrabold text-cyan-200 hover:bg-white/20"
          >
            {tezlik}×
          </button>

          <button
            type="button"
            onClick={onToliqEkranAlmashtir}
            className="jda-bosish min-h-[44px] inline-flex items-center gap-1.5 rounded-lg bg-cyan-500 px-3 py-1 text-xs font-extrabold text-slate-950"
          >
            <Ikon nom={toliqRejim ? 'kichraytirish' : mobilPortret ? 'ekranAylantir' : 'kengaytirish'} olcham={14} />
            <span>{toliqRejim ? 'Chiqish' : mobilPortret ? 'Yotqizish' : 'Katta ekran'}</span>
          </button>
        </div>
      </div>
    </div>
  )
})

export default IlovaVideoVaqtSatri
