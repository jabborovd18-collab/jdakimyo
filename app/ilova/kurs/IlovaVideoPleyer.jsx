'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import toast from 'react-hot-toast'
import Ikon from '@/components/Ikon'
import { ilovaFetch } from '@/lib/ilova-fetch'

const TEZLIKLAR = [1, 1.25, 1.5, 2]

export function davomiylikFormat(soniya) {
  const s = Math.max(0, Math.floor(Number(soniya) || 0))
  if (!s) return ''
  const min = Math.floor(s / 60)
  const qolgan = s % 60
  return `${min}:${String(qolgan).padStart(2, '0')}`
}

export default function IlovaVideoPleyer({
  video,
  username = '',
  userId = '',
  avtomatikOch = false,
  onTugallandi = null,
}) {
  const [yuklanmoqda, setYuklanmoqda] = useState(false)
  const [oynatilmoqda, setOynatilmoqda] = useState(false)
  const [manba, setManba] = useState(null) // { manbaTuri, url }
  const [korish, setKorish] = useState(() => ({
    maxSoniya: video?.korish?.maxSoniya || 0,
    jamiSoniya: video?.korish?.jamiSoniya || video?.davomiylikSoniya || 0,
    foiz: video?.korish?.foiz || 0,
    tugallandi: Boolean(video?.korish?.tugallandi),
  }))
  const [xato, setXato] = useState('')
  const [tezlik, setTezlik] = useState(1)
  const [kengEkran, setKengEkran] = useState(false)
  const [cssKengEkran, setCssKengEkran] = useState(false)

  const qobiqRef = useRef(null)
  const videoRef = useRef(null)
  const maxSoniyaRef = useRef(video?.korish?.maxSoniya || 0)
  const tugallandiRef = useRef(Boolean(video?.korish?.tugallandi))
  const oxirgiHeartbeatMsRef = useRef(0)
  const oxirgiOgohMsRef = useRef(0)
  const tiklamoqdaRef = useRef(false)
  const driveSoniyaRef = useRef(video?.korish?.maxSoniya || 0)

  const majburiyRejim = Boolean(video?.majburiyKorish || video?.bolim === 'dars')
  const qulflanganRejim = majburiyRejim && !korish.tugallandi

  const progressYubor = useCallback(
    async ({ joriySoniya, jamiSoniya, tugadi = false }) => {
      if (!video?.id || !manba?.manbaTuri) return
      try {
        const res = await ilovaFetch('/api/ilova/kurs/video', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            videoId: video.id,
            joriySoniya: Math.floor(joriySoniya || 0),
            jamiSoniya: Math.floor(jamiSoniya || 0),
            tugadi,
          }),
          timeoutMs: 12000,
        })
        const data = await res.json().catch(() => null)
        if (res.ok && data?.korish) {
          setKorish(data.korish)
          maxSoniyaRef.current = Math.max(maxSoniyaRef.current, data.korish.maxSoniya || 0)
          driveSoniyaRef.current = Math.max(driveSoniyaRef.current, data.korish.maxSoniya || 0)
          if (data.korish.tugallandi) {
            tugallandiRef.current = true
          }
          if (data.yangiTugallandi) {
            toast.success('Video to‘liq ko‘rildi ✓')
            onTugallandi?.(video.id)
          }
        }
      } catch {}
    },
    [video?.id, manba?.manbaTuri, onTugallandi],
  )

  const havolaniOl = async () => {
    if (!video?.id) return
    setYuklanmoqda(true)
    setXato('')
    try {
      const res = await ilovaFetch(`/api/ilova/kurs/video?videoId=${encodeURIComponent(video.id)}`, {
        cache: 'no-store',
        timeoutMs: 14000,
        retry: 1,
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok || !data?.url) {
        setXato(data.error || 'Videoni ochib bo‘lmadi')
        return
      }
      if (data.video?.korish) {
        setKorish(data.video.korish)
        maxSoniyaRef.current = Math.max(maxSoniyaRef.current, data.video.korish.maxSoniya || 0)
        driveSoniyaRef.current = Math.max(driveSoniyaRef.current, data.video.korish.maxSoniya || 0)
        tugallandiRef.current = Boolean(data.video.korish.tugallandi)
      }
      oxirgiHeartbeatMsRef.current = Date.now()
      setManba({ manbaTuri: data.manbaTuri, url: data.url })
      setOynatilmoqda(true)
    } catch {
      setXato('Internet sekin yoki serverga ulanib bo‘lmadi')
    } finally {
      setYuklanmoqda(false)
    }
  }

  useEffect(() => {
    if (avtomatikOch && video?.id && !manba && !yuklanmoqda) {
      havolaniOl()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [avtomatikOch, video?.id])

  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.playbackRate = tezlik
    }
  }, [tezlik, manba])

  useEffect(() => {
    const ozgardi = () => {
      const faol = Boolean(document.fullscreenElement)
      setKengEkran(faol)
      if (faol) setCssKengEkran(false)
    }
    const escYop = (e) => {
      if (e.key === 'Escape') setCssKengEkran(false)
    }
    const fonPauza = () => {
      if (document.hidden && videoRef.current && !videoRef.current.paused) {
        videoRef.current.pause()
      }
    }
    document.addEventListener('fullscreenchange', ozgardi)
    window.addEventListener('keydown', escYop)
    document.addEventListener('visibilitychange', fonPauza)
    return () => {
      document.removeEventListener('fullscreenchange', ozgardi)
      window.removeEventListener('keydown', escYop)
      document.removeEventListener('visibilitychange', fonPauza)
    }
  }, [])

  // Google Drive (preview iframe) majburiy nazariy videolar uchun faol ko'rish vaqtini hisoblash
  useEffect(() => {
    if (!oynatilmoqda || manba?.manbaTuri !== 'gdrive' || !qulflanganRejim) return undefined
    const maqsadJami = Math.max(
      Number(video?.davomiylikSoniya) || 0,
      Number(korish?.jamiSoniya) || 0,
      180,
    )
    let oxirgiSync = Date.now()

    const sinxronla = (tugadi = false) => {
      progressYubor({
        joriySoniya: driveSoniyaRef.current,
        jamiSoniya: maqsadJami,
        tugadi,
      })
    }

    const timer = setInterval(() => {
      if (document.hidden || tugallandiRef.current) return
      const yangiSoniya = Math.min(maqsadJami, driveSoniyaRef.current + 1)
      driveSoniyaRef.current = yangiSoniya
      const hozirgiFoiz = Math.min(99, Math.round((yangiSoniya / maqsadJami) * 100))
      setKorish((old) => ({
        ...old,
        maxSoniya: Math.max(old.maxSoniya || 0, yangiSoniya),
        jamiSoniya: maqsadJami,
        foiz: old.tugallandi ? 100 : hozirgiFoiz,
      }))

      const hozir = Date.now()
      const yetdi = yangiSoniya >= Math.ceil(maqsadJami * 0.93)
      if (yetdi || hozir - oxirgiSync >= 10000) {
        oxirgiSync = hozir
        sinxronla(yetdi)
      }
    }, 1000)

    const yashirilsa = () => {
      if (document.hidden && !tugallandiRef.current) {
        oxirgiSync = Date.now()
        sinxronla(false)
      }
    }
    document.addEventListener('visibilitychange', yashirilsa)

    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', yashirilsa)
      if (!tugallandiRef.current && driveSoniyaRef.current > 0) {
        sinxronla(false)
      }
    }
  }, [oynatilmoqda, manba?.manbaTuri, qulflanganRejim, video?.davomiylikSoniya, korish?.jamiSoniya, progressYubor])

  const toliqEkranniAlmashtir = async () => {
    const el = qobiqRef.current
    if (!el) return
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen()
        setKengEkran(false)
      } else if (cssKengEkran) {
        setCssKengEkran(false)
      } else if (el.requestFullscreen) {
        await el.requestFullscreen()
        setKengEkran(true)
      } else {
        setCssKengEkran(true)
      }
    } catch {
      setCssKengEkran((v) => !v)
    }
  }

  const seekBlokla = () => {
    const el = videoRef.current
    if (!el || !qulflanganRejim || tiklamoqdaRef.current) return
    if (el.currentTime > maxSoniyaRef.current + 3) {
      tiklamoqdaRef.current = true
      el.currentTime = maxSoniyaRef.current
      setTimeout(() => {
        tiklamoqdaRef.current = false
      }, 150)
      const hozir = Date.now()
      if (hozir - oxirgiOgohMsRef.current > 3000) {
        oxirgiOgohMsRef.current = hozir
        toast('Videoni oldinga o‘tkazib yuborish taqiqlangan', { id: 'jda-noseek', duration: 1800 })
      }
    }
  }

  const vaqtYangilandi = () => {
    const el = videoRef.current
    if (!el || !Number.isFinite(el.currentTime) || !Number.isFinite(el.duration) || el.duration <= 0) return

    if (qulflanganRejim && el.currentTime > maxSoniyaRef.current + 3.5) {
      seekBlokla()
      return
    }

    if (el.currentTime > maxSoniyaRef.current) {
      maxSoniyaRef.current = Math.floor(el.currentTime)
    }

    const hozir = Date.now()
    if (hozir - oxirgiHeartbeatMsRef.current >= 10000) {
      oxirgiHeartbeatMsRef.current = hozir
      progressYubor({
        joriySoniya: el.currentTime,
        jamiSoniya: el.duration,
        tugadi: false,
      })
    }
  }

  const belgi = username ? `@${username}${userId ? ` · #${userId}` : ''}` : 'JDA KIMYO'
  const hajmMb = video?.hajmBayt ? (video.hajmBayt / 1024 / 1024).toFixed(1) : null
  const vaqtMatn = davomiylikFormat(video?.davomiylikSoniya || korish.jamiSoniya)

  if (!oynatilmoqda || !manba) {
    return (
      <div className="rounded-2xl border border-white/10 bg-[#080d22] p-3.5 space-y-2.5">
        <div className="flex items-center justify-between gap-2 text-[11px] text-slate-400">
          <div className="flex flex-wrap items-center gap-2">
            {vaqtMatn && (
              <span className="inline-flex items-center gap-1 text-cyan-300 font-semibold">
                <Ikon nom="vaqt" olcham={12} />
                {vaqtMatn}
              </span>
            )}
            {hajmMb && <span>{hajmMb} MB</span>}
            <span>{video?.manbaTuri === 'gdrive' ? 'Drive Oqim' : 'R2 Tezkor Oqim'}</span>
            {majburiyRejim && !korish.tugallandi && (
              <span className="rounded-full bg-amber-500/20 px-2 py-0.5 text-[10px] font-bold text-amber-200">
                Majburiy ({korish.foiz}%)
              </span>
            )}
            {korish.tugallandi && (
              <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                Ko‘rildi ✓
              </span>
            )}
          </div>
          {video?.holat === 'yopiq' && (
            <span className="text-rose-300 font-bold">Yopiq</span>
          )}
        </div>

        {xato && (
          <div className="rounded-xl border border-rose-400/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
            {xato}
          </div>
        )}

        <button
          type="button"
          disabled={yuklanmoqda || video?.holat === 'yopiq'}
          onClick={havolaniOl}
          className="jda-bosish w-full flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-cyan-500 to-fuchsia-500 py-2.5 px-4 text-xs font-extrabold text-white shadow disabled:opacity-40"
        >
          <Ikon nom="play" olcham={14} />
          {yuklanmoqda
            ? 'Video tayyorlanmoqda...'
            : video?.holat === 'yopiq'
              ? 'Video yopilgan'
              : korish.maxSoniya > 5 && !korish.tugallandi
                ? `Davom ettirish (${korish.foiz}%)`
                : 'Videoni ko‘rish'}
        </button>
      </div>
    )
  }

  return (
    <div
      ref={qobiqRef}
      onContextMenu={(e) => {
        e.preventDefault()
        toast('Video nusxalashdan himoyalangan', { id: 'jda-vid-lock', duration: 1500 })
      }}
      className={
        cssKengEkran
          ? 'fixed inset-0 z-[95] bg-black flex flex-col justify-center p-2'
          : 'rounded-2xl overflow-hidden border border-cyan-400/30 bg-black'
      }
    >
      <div className="relative w-full aspect-video bg-black select-none">
        {manba.manbaTuri === 'r2' ? (
          <video
            ref={videoRef}
            src={manba.url}
            controls
            autoPlay
            playsInline
            preload="metadata"
            controlsList="nodownload nofullscreen noremoteplayback"
            disablePictureInPicture
            onContextMenu={(e) => e.preventDefault()}
            onLoadedMetadata={() => {
              const el = videoRef.current
              if (!el) return
              if (qulflanganRejim && maxSoniyaRef.current > 3 && maxSoniyaRef.current < el.duration - 4) {
                el.currentTime = maxSoniyaRef.current
              }
            }}
            onSeeking={seekBlokla}
            onSeeked={seekBlokla}
            onTimeUpdate={vaqtYangilandi}
            onPause={() => {
              const el = videoRef.current
              if (el && Number.isFinite(el.duration) && el.duration > 0) {
                oxirgiHeartbeatMsRef.current = Date.now()
                progressYubor({ joriySoniya: el.currentTime, jamiSoniya: el.duration, tugadi: false })
              }
            }}
            onEnded={() => {
              const el = videoRef.current
              const jami = el?.duration || video?.davomiylikSoniya || 0
              oxirgiHeartbeatMsRef.current = Date.now()
              progressYubor({ joriySoniya: jami, jamiSoniya: jami, tugadi: true })
            }}
            onError={() => setXato('Video oqimida uzilish yuz berdi. Qayta ulab ko‘ring.')}
            className="w-full h-full object-contain bg-black"
          />
        ) : (
          <>
            <iframe
              src={manba.url}
              title={video?.nomi || 'Kurs videosi'}
              allow="autoplay"
              className="w-full h-full border-0"
            />
            <div
              aria-hidden="true"
              onClick={(e) => e.stopPropagation()}
              className="absolute top-0 right-0 z-20 h-14 w-14 bg-transparent"
            />
          </>
        )}

        {/* Shaxsiy dinamik suv belgisi (Fullscreen da ham video ustida qoladi) */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-10 flex items-center justify-between px-6 opacity-[0.16] overflow-hidden"
        >
          <span
            className="font-mono text-[11px] font-extrabold text-cyan-200 whitespace-nowrap"
            style={{ transform: 'rotate(-18deg)' }}
          >
            {belgi}
          </span>
          <span
            className="font-mono text-[11px] font-extrabold text-fuchsia-200 whitespace-nowrap"
            style={{ transform: 'rotate(-18deg)' }}
          >
            {belgi}
          </span>
        </div>
      </div>

      {xato && (
        <div className="bg-rose-500/15 border-t border-rose-400/30 px-3 py-1.5 text-[11px] text-rose-200">
          {xato}
        </div>
      )}

      {/* Boshqaruv paneli: tezlik + progress holati + custom fullscreen */}
      <div className="flex flex-wrap items-center justify-between gap-2 bg-[#0b122b] px-3 py-2 border-t border-white/10 text-[11px]">
        <div className="flex flex-wrap items-center gap-1.5">
          {manba.manbaTuri === 'r2' &&
            TEZLIKLAR.map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTezlik(t)}
                className={`rounded-lg px-2 py-1 font-bold ${
                  tezlik === t
                    ? 'bg-cyan-500 text-slate-950'
                    : 'bg-white/5 text-slate-300 hover:bg-white/10'
                }`}
              >
                {t}x
              </button>
            ))}

          {majburiyRejim && (
            <span
              className={`ml-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                korish.tugallandi
                  ? 'bg-emerald-500/20 text-emerald-300'
                  : 'bg-amber-500/20 text-amber-200'
              }`}
            >
              {korish.tugallandi
                ? 'Ko‘rildi ✓ 100% — test ochildi'
                : manba.manbaTuri === 'gdrive'
                  ? `Nazariy hisoblagich: ${davomiylikFormat(korish.maxSoniya || 0) || '0:00'} / ${davomiylikFormat(korish.jamiSoniya || 180)} (${korish.foiz}%)`
                  : `${korish.foiz}% · Oldinga surish yopiq`}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          {xato && (
            <button
              type="button"
              onClick={havolaniOl}
              className="rounded-lg bg-rose-500/20 border border-rose-400/40 px-2.5 py-1 font-bold text-rose-200"
            >
              Qayta ulash
            </button>
          )}
          <button
            type="button"
            onClick={toliqEkranniAlmashtir}
            className="rounded-lg border border-white/15 bg-white/10 px-2.5 py-1 font-bold text-white"
          >
            {kengEkran || cssKengEkran ? 'Kichraytirish' : 'Katta ekran'}
          </button>
        </div>
      </div>
    </div>
  )
}
