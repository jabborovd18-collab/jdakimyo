'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import toast from 'react-hot-toast'
import Ikon from '@/components/Ikon'
import { ilovaFetch } from '@/lib/ilova-fetch'
import IlovaMaskot from './IlovaMaskot'

function vaqtFormati(soniya = 0) {
  const s = Math.max(0, Math.floor(Number(soniya) || 0))
  const min = Math.floor(s / 60)
  const qol = s % 60
  return `${String(min).padStart(2, '0')}:${String(qol).padStart(2, '0')}`
}

const TEZLIKLAR = [0.75, 1, 1.25, 1.5, 2]

/**
 * Audio Kitoblar bo'limi uchun himoyalangan, fonda va qulf ekranida ishlaydigan Audio Pleyer + Boblar ro'yxati.
 */
export default function IlovaAudioBolimi({
  kurs,
  audiolar = [],
  sinovHuquqi = null,
  onTolovOch,
  onHolatYangilandi,
}) {
  const [tanlanganId, setTanlanganId] = useState(() => audiolar[0]?.id || null)
  const [manbaUrl, setManbaUrl] = useState('')
  const [yuklanmoqda, setYuklanmoqda] = useState(false)
  const [oynalmoqda, setOynalmoqda] = useState(false)
  const [joriySoniya, setJoriySoniya] = useState(0)
  const [jamiSoniya, setJamiSoniya] = useState(0)
  const [tezlik, setTezlik] = useState(1)
  const [mahalliyTinglash, setMahalliyTinglash] = useState({})

  const audioRef = useRef(null)
  const oxirgiSyncMsRef = useRef(0)
  const tanlanganRef = useRef(null)
  const jamiSoniyaRef = useRef(0)

  const tanlangan = useMemo(
    () => audiolar.find((a) => a.id === tanlanganId) || audiolar[0] || null,
    [audiolar, tanlanganId],
  )

  useEffect(() => {
    if (!tanlanganId && audiolar[0]?.id) {
      setTanlanganId(audiolar[0].id)
    }
  }, [audiolar, tanlanganId])

  useEffect(() => {
    if (!tanlangan) return
    const saq = mahalliyTinglash[tanlangan.id] ?? tanlangan.tinglash
    const jami = Math.max(Number(tanlangan.davomiylikSoniya) || 0, Number(saq?.jamiSoniya) || 0)
    if (jami > 0 && !oynalmoqda && !manbaUrl) {
      setJamiSoniya(jami)
      setJoriySoniya(saq?.tinglandi ? 0 : Number(saq?.oxirgiSoniya) || 0)
    }
  }, [tanlangan, mahalliyTinglash, oynalmoqda, manbaUrl])

  const progressYubor = useCallback(
    async (id, soniya, jami) => {
      if (!id) return
      try {
        const res = await ilovaFetch('/api/ilova/kurs/audio', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            audioId: id,
            oxirgiSoniya: Math.floor(soniya),
            jamiSoniya: Math.floor(jami || 0),
          }),
          timeoutMs: 12000,
        })
        const data = await res.json().catch(() => null)
        if (res.ok && data?.tinglash) {
          setMahalliyTinglash((prev) => ({ ...prev, [id]: data.tinglash }))
          if (data.yangiTinglandi) {
            toast.success('Bob to‘liq tinglandi ✓')
            onHolatYangilandi?.()
          }
        }
      } catch {}
    },
    [onHolatYangilandi],
  )

  const bobniYuklash = useCallback(
    (audioItem, avtomatikPlay = true) => {
      if (!audioItem?.id) return
      if (audioItem.qulflangan) {
        toast('Bu bob to‘liq bo‘lim ochilganda tinglash mumkin')
        onTolovOch?.(kurs)
        return
      }
      setTanlanganId(audioItem.id)
      const yangiUrl = `/api/ilova/kurs/audio?audioId=${encodeURIComponent(audioItem.id)}&stream=1`
      setManbaUrl(yangiUrl)
      const saq = mahalliyTinglash[audioItem.id] ?? audioItem.tinglash
      const jami = Math.max(Number(audioItem.davomiylikSoniya) || 0, Number(saq?.jamiSoniya) || 0)
      setJoriySoniya(saq?.tinglandi ? 0 : Number(saq?.oxirgiSoniya) || 0)
      setJamiSoniya(jami)

      const el = audioRef.current
      if (!el) return
      if (avtomatikPlay) {
        setYuklanmoqda(true)
        el.src = yangiUrl
        el.playbackRate = tezlik
        el.load()
        el.play()
          .then(() => setYuklanmoqda(false))
          .catch(() => {
            setYuklanmoqda(false)
          })
      }
    },
    [kurs, mahalliyTinglash, onTolovOch, tezlik],
  )

  // Qulf ekranida (MediaSession) boshqaruv tugmalari
  useEffect(() => {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator) || !tanlangan) return
    try {
      navigator.mediaSession.metadata = new window.MediaMetadata({
        title: tanlangan.nomi,
        artist: 'JDA Kimyo · Audio Kitob',
        album: kurs?.nomi || 'Audio kitoblar',
      })
      navigator.mediaSession.setActionHandler('play', () => audioRef.current?.play().catch(() => {}))
      navigator.mediaSession.setActionHandler('pause', () => audioRef.current?.pause())
      navigator.mediaSession.setActionHandler('seekbackward', () => {
        if (audioRef.current) audioRef.current.currentTime = Math.max(0, audioRef.current.currentTime - 15)
      })
      navigator.mediaSession.setActionHandler('seekforward', () => {
        if (audioRef.current) audioRef.current.currentTime += 15
      })
    } catch {}
    return () => {
      try {
        navigator.mediaSession.metadata = null
        navigator.mediaSession.playbackState = 'none'
      } catch {}
    }
  }, [tanlangan, kurs?.nomi])

  useEffect(() => {
    tanlanganRef.current = tanlangan
    jamiSoniyaRef.current = jamiSoniya
  }, [tanlangan, jamiSoniya])

  useEffect(() => {
    const el = audioRef.current
    return () => {
      const t = tanlanganRef.current
      if (el && t?.id && el.currentTime > 1) {
        progressYubor(t.id, el.currentTime, el.duration || jamiSoniyaRef.current)
      }
    }
  }, [progressYubor])

  useEffect(() => {
    if (audioRef.current) audioRef.current.playbackRate = tezlik
  }, [tezlik])

  const tugmaPlayPause = () => {
    const el = audioRef.current
    if (!manbaUrl && tanlangan) {
      bobniYuklash(tanlangan, true)
      return
    }
    if (!el) return
    if (el.paused) {
      el.play().catch(() => {})
    } else {
      el.pause()
      if (tanlangan) progressYubor(tanlangan.id, el.currentTime, el.duration || jamiSoniya)
    }
  }

  const siljit = (delta) => {
    const el = audioRef.current
    if (!el) return
    const maxD = Number.isFinite(el.duration) && el.duration > 0 ? el.duration : jamiSoniya || 99999
    const yangi = Math.max(0, Math.min(maxD, el.currentTime + delta))
    el.currentTime = yangi
    setJoriySoniya(yangi)
  }

  if (audiolar.length === 0) {
    return (
      <div className="space-y-3.5">
        <div className="rounded-3xl border border-purple-400/30 bg-gradient-to-br from-[#16123b] to-[#0b122b] p-5 space-y-3">
          <IlovaMaskot
            holat="salom"
            olcham={72}
            xabar="Audio kitoblar bo‘limi tayyor! Ustoz darsliklarni yuklagach shu yerda tinglashingiz mumkin."
          />
          <div className="grid grid-cols-3 gap-2 pt-1 text-center text-[11px] text-slate-300">
            <div className="rounded-xl border border-white/10 bg-white/[0.04] p-2">
              <div className="font-extrabold text-purple-300">0.75×–2×</div>
              <div className="text-[10px] text-slate-400">Tezlik</div>
            </div>
            <div className="rounded-xl border border-white/10 bg-white/[0.04] p-2">
              <div className="font-extrabold text-cyan-300">±15s</div>
              <div className="text-[10px] text-slate-400">Oson o‘tkazish</div>
            </div>
            <div className="rounded-xl border border-white/10 bg-white/[0.04] p-2">
              <div className="font-extrabold text-emerald-300">Xotira</div>
              <div className="text-[10px] text-slate-400">To‘xtagan joydan</div>
            </div>
          </div>
          {!kurs?.ochiq && sinovHuquqi && (
            <button
              type="button"
              onClick={() => onTolovOch?.(kurs)}
              className="jda-bosish w-full rounded-xl bg-purple-500 py-2.5 text-xs font-extrabold text-white"
            >
              Bo‘limni ochish
            </button>
          )}
        </div>
      </div>
    )
  }

  const maxVaqt = Math.max(jamiSoniya, joriySoniya, 1)

  return (
    <div className="space-y-4" onContextMenu={(e) => e.preventDefault()}>
      {/* Asosiy Audio Pleyer Kartasi */}
      {tanlangan && (
        <div className="rounded-3xl border border-purple-400/35 bg-gradient-to-br from-[#19123f] via-[#111635] to-[#0a1026] p-4 space-y-3.5 shadow-2xl">
          <div className="flex items-center gap-3">
            <div className={`relative flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-purple-300/35 bg-purple-500/20 text-purple-200 ${oynalmoqda ? 'animate-pulse' : ''}`}>
              <Ikon nom="ovoz" olcham={26} />
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-[10.5px] font-bold uppercase tracking-wider text-purple-300">
                {tanlangan.darsRaqam > 0 ? `${tanlangan.darsRaqam}-bob` : 'Audio darslik'}
              </div>
              <h3 className="text-sm font-extrabold text-white truncate">{tanlangan.nomi}</h3>
              {tanlangan.tavsif && (
                <p className="text-[11px] text-slate-300 truncate mt-0.5">{tanlangan.tavsif}</p>
              )}
            </div>
          </div>

          <audio
            ref={audioRef}
            src={manbaUrl || undefined}
            controlsList="nodownload"
            onCanPlay={() => setYuklanmoqda(false)}
            onError={() => {
              setYuklanmoqda(false)
              setOynalmoqda(false)
              toast.error('Audio faylni ijro etib bo‘lmadi')
            }}
            onLoadedMetadata={(e) => {
              const el = e.currentTarget
              if (Number.isFinite(el.duration) && el.duration > 0) {
                setJamiSoniya(Math.floor(el.duration))
              }
              const saq = mahalliyTinglash[tanlangan.id] ?? tanlangan.tinglash
              if (saq?.oxirgiSoniya > 0 && !saq?.tinglandi) {
                try {
                  el.currentTime = Math.min(saq.oxirgiSoniya, el.duration || saq.oxirgiSoniya)
                } catch {}
              }
              el.playbackRate = tezlik
            }}
            onPlay={() => setOynalmoqda(true)}
            onPause={(e) => {
              setOynalmoqda(false)
              progressYubor(tanlangan.id, e.currentTarget.currentTime, e.currentTarget.duration || jamiSoniya)
            }}
            onTimeUpdate={(e) => {
              const el = e.currentTarget
              setJoriySoniya(el.currentTime)
              const now = Date.now()
              if (now - oxirgiSyncMsRef.current >= 9500) {
                oxirgiSyncMsRef.current = now
                progressYubor(tanlangan.id, el.currentTime, el.duration || jamiSoniya)
              }
            }}
            onEnded={(e) => {
              setOynalmoqda(false)
              const d = e.currentTarget.duration || jamiSoniya
              progressYubor(tanlangan.id, d, d)
              const idx = audiolar.findIndex((a) => a.id === tanlangan.id)
              if (idx >= 0 && idx + 1 < audiolar.length) {
                bobniYuklash(audiolar[idx + 1], true)
              }
            }}
          />

          {/* Scrub slider + vaqt */}
          <div className="space-y-1">
            <input
              type="range"
              min={0}
              max={maxVaqt}
              value={Math.min(joriySoniya, maxVaqt)}
              onChange={(e) => {
                const v = Number(e.target.value)
                setJoriySoniya(v)
                if (audioRef.current) audioRef.current.currentTime = v
              }}
              className="w-full accent-purple-400 h-1.5 cursor-pointer"
            />
            <div className="flex justify-between text-[10.5px] font-mono text-slate-400">
              <span>{vaqtFormati(joriySoniya)}</span>
              <span>{vaqtFormati(jamiSoniya)}</span>
            </div>
          </div>

          {/* Asosiy boshqaruv tugmalari */}
          <div className="flex items-center justify-center gap-4">
            <button
              type="button"
              onClick={() => siljit(-15)}
              className="jda-bosish rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs font-extrabold text-slate-200"
            >
              −15s
            </button>
            <button
              type="button"
              disabled={yuklanmoqda}
              onClick={tugmaPlayPause}
              className="jda-bosish flex h-12 w-12 items-center justify-center rounded-full bg-gradient-to-r from-purple-500 to-cyan-500 text-white shadow-lg shadow-purple-500/30 disabled:opacity-50"
              aria-label={oynalmoqda ? 'Pauza' : 'Tinglash'}
            >
              {yuklanmoqda ? (
                <span className="h-5 w-5 rounded-full border-2 border-white border-t-transparent animate-spin" />
              ) : oynalmoqda ? (
                <span className="text-sm font-black">❚❚</span>
              ) : (
                <Ikon nom="play" olcham={20} />
              )}
            </button>
            <button
              type="button"
              onClick={() => siljit(15)}
              className="jda-bosish rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs font-extrabold text-slate-200"
            >
              +15s
            </button>
          </div>

          {/* Tezlik tanlovi */}
          <div className="flex items-center justify-center gap-1.5 pt-0.5">
            {TEZLIKLAR.map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTezlik(t)}
                className={`jda-bosish rounded-lg px-2.5 py-1 text-[11px] font-bold ${
                  tezlik === t
                    ? 'bg-purple-500 text-white'
                    : 'border border-white/10 bg-white/5 text-slate-300'
                }`}
              >
                {t}×
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Boblar ro'yxati */}
      <div className="space-y-2">
        <div className="flex items-center justify-between px-1">
          <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-400">
            Audio boblar ({audiolar.length})
          </h4>
          <span className="text-[11px] text-emerald-300 font-bold">
            {audiolar.filter((a) => (mahalliyTinglash[a.id] ?? a.tinglash)?.tinglandi).length}/{audiolar.length} tinglandi
          </span>
        </div>

        {audiolar.map((a, idx) => {
          const t = mahalliyTinglash[a.id] ?? a.tinglash
          const aktiv = tanlangan?.id === a.id
          return (
            <button
              key={a.id}
              type="button"
              onClick={() => bobniYuklash(a, true)}
              className={`jda-bosish w-full flex items-center justify-between gap-3 rounded-2xl border p-3.5 text-left transition ${
                aktiv
                  ? 'border-purple-400/50 bg-purple-500/15'
                  : 'border-white/10 bg-[#0d142c]'
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <span
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-xs font-extrabold ${
                    a.qulflangan
                      ? 'bg-white/10 text-slate-400'
                      : t?.tinglandi
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : aktiv
                          ? 'bg-purple-500 text-white'
                          : 'bg-white/10 text-slate-300'
                  }`}
                >
                  {a.qulflangan ? (
                    <Ikon nom="qulf" olcham={13} />
                  ) : t?.tinglandi ? (
                    <Ikon nom="belgi" olcham={14} />
                  ) : (
                    a.darsRaqam || idx + 1
                  )}
                </span>
                <div className="min-w-0">
                  <div className="text-xs font-bold text-white truncate">{a.nomi}</div>
                  <div className="text-[10.5px] text-slate-400">
                    {a.qulflangan
                      ? 'To‘liq bo‘limda ochiladi'
                      : a.davomiylikSoniya
                        ? vaqtFormati(a.davomiylikSoniya)
                        : 'Audio'}
                    {!a.qulflangan && t?.oxirgiSoniya > 0 && !t?.tinglandi ? ` · ${t.foiz}%` : ''}
                  </div>
                </div>
              </div>
              <span
                className={`shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                  a.qulflangan
                    ? 'bg-white/10 text-slate-400'
                    : t?.tinglandi
                      ? 'bg-emerald-500/20 text-emerald-300'
                      : aktiv
                        ? 'bg-purple-500/30 text-purple-100'
                        : 'bg-white/10 text-slate-300'
                }`}
              >
                {a.qulflangan ? 'Yopiq' : t?.tinglandi ? 'Tinglandi ✓' : aktiv && oynalmoqda ? 'Ijro etilmoqda' : 'Tinglash'}
              </span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
