'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import toast from 'react-hot-toast'
import shisha from './IlovaAudioShishasi.module.css'
import Ikon from '@/components/Ikon'
import KimyoIkon from '@/components/ilova/KimyoIkonlar'
import { ilovaFetch } from '@/lib/ilova-fetch'

function vaqtFormati(soniya = 0) {
  const s = Math.max(0, Math.floor(Number(soniya) || 0))
  const min = Math.floor(s / 60)
  const qol = s % 60
  return `${String(min).padStart(2, '0')}:${String(qol).padStart(2, '0')}`
}

const TEZLIKLAR = [0.75, 1, 1.25, 1.5, 2]
const AUDIO_VAQTINCHA_KESH = new Map()
const AUDIO_KESH_MUDDAT_MS = 5 * 60_000

function keshdanTinglashOl(audiolar = []) {
  const hozir = Date.now()
  const out = {}
  for (const a of audiolar) {
    if (!a?.id) continue
    const yozuv = AUDIO_VAQTINCHA_KESH.get(a.id)
    if (!yozuv) continue
    if (hozir - yozuv._saqlanganMs > AUDIO_KESH_MUDDAT_MS) {
      AUDIO_VAQTINCHA_KESH.delete(a.id)
      continue
    }
    out[a.id] = yozuv.tinglash
  }
  return out
}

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
  const [xatoMatn, setXatoMatn] = useState('')
  const [muqovaXatoId, setMuqovaXatoId] = useState('')
  const [mahalliyTinglash, setMahalliyTinglash] = useState(() => keshdanTinglashOl(audiolar))

  const audioRef = useRef(null)
  const oxirgiSyncMsRef = useRef(0)
  const tanlanganRef = useRef(null)
  const jamiSoniyaRef = useRef(0)
  const kutilayotganPlayRef = useRef(false)

  const tanlangan = useMemo(
    () => audiolar.find((a) => a.id === tanlanganId) || audiolar[0] || null,
    [audiolar, tanlanganId],
  )

  useEffect(() => {
    if (!tanlanganId && audiolar[0]?.id) setTanlanganId(audiolar[0].id)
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

  // J-11: React src prop orqali bitta yagona yuklash (ikki marta el.src yozmaslik uchun)
  useEffect(() => {
    const el = audioRef.current
    if (!manbaUrl || !el || !kutilayotganPlayRef.current) return
    kutilayotganPlayRef.current = false
    el.playbackRate = tezlik
    el.play()
      .then(() => setYuklanmoqda(false))
      .catch(() => setYuklanmoqda(false))
  }, [manbaUrl, tezlik])

  const progressYubor = useCallback(
    async (id, soniya, jami, { avtoHeartbeat = false, holatYangila = false } = {}) => {
      if (!id) return
      const butunSoniya = Math.max(0, Math.floor(Number(soniya) || 0))
      const butunJami = Math.max(0, Math.floor(Number(jami) || 0))
      const hodisaVaqtiMs = Date.now()
      const keshOldingi = AUDIO_VAQTINCHA_KESH.get(id)?.tinglash
      const taxminiy = {
        ...(keshOldingi || {}),
        oxirgiSoniya: butunSoniya,
        ...(butunJami > 0 ? { jamiSoniya: butunJami } : {}),
      }
      AUDIO_VAQTINCHA_KESH.set(id, { tinglash: taxminiy, _saqlanganMs: hodisaVaqtiMs })
      setMahalliyTinglash((prev) => ({ ...prev, [id]: { ...(prev[id] || {}), ...taxminiy } }))
      try {
        const res = await ilovaFetch('/api/ilova/kurs/audio', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            audioId: id,
            oxirgiSoniya: butunSoniya,
            jamiSoniya: butunJami,
            hodisaVaqtiMs,
            avtoHeartbeat,
          }),
          timeoutMs: 12000,
        })
        const data = await res.json().catch(() => null)
        if (res.ok && data?.tinglash) {
          AUDIO_VAQTINCHA_KESH.set(id, { tinglash: data.tinglash, _saqlanganMs: Date.now() })
          setMahalliyTinglash((prev) => ({ ...prev, [id]: data.tinglash }))
          if (data.yangiTinglandi) {
            toast.success('Bob to‘liq tinglandi ✓')
            onHolatYangilandi?.()
          } else if (holatYangila) {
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
      setXatoMatn('')
      const yangiUrl = `/api/ilova/kurs/audio?audioId=${encodeURIComponent(audioItem.id)}&stream=1`
      const saq = mahalliyTinglash[audioItem.id] ?? audioItem.tinglash
      const jami = Math.max(Number(audioItem.davomiylikSoniya) || 0, Number(saq?.jamiSoniya) || 0)
      setJoriySoniya(saq?.tinglandi ? 0 : Number(saq?.oxirgiSoniya) || 0)
      setJamiSoniya(jami)
      if (avtomatikPlay) {
        if (yangiUrl === manbaUrl && audioRef.current) {
          setYuklanmoqda(true)
          audioRef.current.playbackRate = tezlik
          if (audioRef.current.error || xatoMatn) audioRef.current.load()
          audioRef.current
            .play()
            .then(() => setYuklanmoqda(false))
            .catch(() => setYuklanmoqda(false))
        } else {
          setYuklanmoqda(true)
          kutilayotganPlayRef.current = true
          setManbaUrl(yangiUrl)
        }
      } else {
        setManbaUrl(yangiUrl)
      }
    },
    [kurs, mahalliyTinglash, manbaUrl, onTolovOch, tezlik, xatoMatn],
  )

  useEffect(() => {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator) || !tanlangan) return undefined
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
      if (el && t?.id && el.currentTime >= 1) {
        progressYubor(t.id, el.currentTime, el.duration || jamiSoniyaRef.current, {
          avtoHeartbeat: false,
          holatYangila: true,
        })
      }
    }
  }, [progressYubor])

  useEffect(() => {
    if (audioRef.current) audioRef.current.playbackRate = tezlik
  }, [tezlik])

  const tugmaPlayPause = () => {
    const el = audioRef.current
    if ((!manbaUrl || xatoMatn || el?.error) && tanlangan) {
      bobniYuklash(tanlangan, true)
      return
    }
    if (!el) return
    if (el.paused) {
      el.play().catch(() => {})
    } else {
      el.pause()
    }
  }

  const siljit = (delta) => {
    const el = audioRef.current
    if (!el) return
    const maxD = Number.isFinite(el.duration) && el.duration > 0 ? el.duration : jamiSoniya || 99999
    const yangi = Math.max(0, Math.min(maxD, el.currentTime + delta))
    el.currentTime = yangi
    setJoriySoniya(yangi)
    if (tanlangan) {
      oxirgiSyncMsRef.current = Date.now()
      progressYubor(tanlangan.id, yangi, el.duration || jamiSoniya)
    }
  }

  if (audiolar.length === 0) {
    return (
      <div className="space-y-3.5">
        <div className={shisha.bosh}>
          <KimyoIkon nom="audio" olcham={38} />
          <h3>Hozircha audio boblar yo‘q</h3>
          <p className="text-sm text-[var(--ilova-muted)]">Boblar joylangach, ularni shu yerda tinglashingiz mumkin.</p>
          {!kurs?.ochiq && sinovHuquqi && (
            <button
              type="button"
              onClick={() => onTolovOch?.(kurs)}
              className="jda-bosish jda-oq-qolsin w-full min-h-[44px] rounded-xl bg-emerald-700 py-2.5 text-xs font-extrabold text-white"
            >
              Bo‘limni ochish
            </button>
          )}
        </div>
      </div>
    )
  }

  const maxVaqt = Math.max(jamiSoniya, joriySoniya, 1)
  const muqovaRasm =
    tanlangan?.muqovaUrl && muqovaXatoId !== tanlangan.id
      ? tanlangan.muqovaUrl
      : '/ilova/kurs/rasmlar/molekula-emerald.png'

  return (
    <div className={shisha.sahifa} onContextMenu={(e) => e.preventDefault()}>
      {tanlangan && (
        <div className={shisha.pleyer}>
          <div className={shisha.kitob}>
            <div className={`jda-oq-qolsin ${shisha.muqova}`} aria-hidden="true">
              <div className={shisha.disk} />
              <img
                data-muqova={muqovaRasm === tanlangan.muqovaUrl}
                src={muqovaRasm}
                alt=""
                width="170"
                height="170"
                onError={() => setMuqovaXatoId(tanlangan.id)}
              />
            </div>
            <div className={shisha.bobSarlavha}>
              <div>
                <small>{tanlangan.darsRaqam > 0 ? `${tanlangan.darsRaqam}-bob` : 'Audiokitob'}</small>
                <h3>{tanlangan.nomi}</h3>
              </div>
              <label className={shisha.tezlik}>Tezlik
                <select aria-label="Tinglash tezligi" value={tezlik} onChange={(e) => setTezlik(Number(e.target.value))}>
                  {TEZLIKLAR.map((t) => <option key={t} value={t}>{t}×</option>)}
                </select>
              </label>
            </div>
          </div>
          {tanlangan.tavsif && <p className={shisha.tavsif}>{tanlangan.tavsif}</p>}
          <audio
            ref={audioRef}
            src={manbaUrl || undefined}
            controlsList="nodownload"
            onCanPlay={() => {
              setYuklanmoqda(false)
              setXatoMatn('')
            }}
            onError={() => {
              setYuklanmoqda(false)
              setOynalmoqda(false)
              setXatoMatn('Audio faylni ijro etib bo‘lmadi')
              toast.error('Audio faylni ijro etib bo‘lmadi')
            }}
            onLoadedMetadata={(e) => {
              const el = e.currentTarget
              if (Number.isFinite(el.duration) && el.duration > 0) setJamiSoniya(Math.floor(el.duration))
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
              oxirgiSyncMsRef.current = Date.now()
              progressYubor(tanlangan.id, e.currentTarget.currentTime, e.currentTarget.duration || jamiSoniya, {
                avtoHeartbeat: false,
                holatYangila: true,
              })
            }}
            onTimeUpdate={(e) => {
              const el = e.currentTarget
              setJoriySoniya(el.currentTime)
              const now = Date.now()
              if (now - oxirgiSyncMsRef.current >= 9500) {
                oxirgiSyncMsRef.current = now
                progressYubor(tanlangan.id, el.currentTime, el.duration || jamiSoniya, { avtoHeartbeat: true })
              }
            }}
            onEnded={(e) => {
              setOynalmoqda(false)
              const d = e.currentTarget.duration || jamiSoniya
              oxirgiSyncMsRef.current = Date.now()
              progressYubor(tanlangan.id, d, d)
              const idx = audiolar.findIndex((a) => a.id === tanlangan.id)
              const keyingiOchiq = idx >= 0 ? audiolar.slice(idx + 1).find((a) => !a.qulflangan) : null
              if (keyingiOchiq) bobniYuklash(keyingiOchiq, true)
            }}
          />

          <div className={shisha.vaqt}>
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
              onPointerUp={(e) => {
                if (!tanlangan) return
                const v = Number(e.currentTarget.value)
                oxirgiSyncMsRef.current = Date.now()
                progressYubor(tanlangan.id, v, audioRef.current?.duration || jamiSoniya)
              }}
              onKeyUp={(e) => {
                if (!tanlangan) return
                const v = Number(e.currentTarget.value)
                oxirgiSyncMsRef.current = Date.now()
                progressYubor(tanlangan.id, v, audioRef.current?.duration || jamiSoniya)
              }}
              aria-label="Audio vaqt chizig‘i"
              className={shisha.chiziq}
              style={{ "--tinglangan": `${Math.min(100, joriySoniya / maxVaqt * 100)}%` }}
            />
            <div className="flex justify-between text-xs font-mono text-[var(--ilova-muted)]">
              <span>{vaqtFormati(joriySoniya)}</span>
              <span>{vaqtFormati(jamiSoniya)}</span>
            </div>
          </div>

          <div className={shisha.boshqaruv}>
            <button
              type="button"
              aria-label="15 soniya orqaga"
              onClick={() => siljit(-15)}
              className={shisha.siljit}
            >
              −15 s
            </button>
            <button
              type="button"
              disabled={yuklanmoqda}
              onClick={tugmaPlayPause}
              className={shisha.ijro}
              aria-label={oynalmoqda ? 'Pauza' : 'Tinglash'}
            >
              {yuklanmoqda ? (
                <span className="h-5 w-5 rounded-full border-2 border-[#002e23] border-t-transparent animate-spin" />
              ) : oynalmoqda ? (
                <Ikon nom="pauza" olcham={26} />
              ) : (
                <Ikon nom="play" olcham={26} />
              )}
            </button>
            <button
              type="button"
              aria-label="15 soniya oldinga"
              onClick={() => siljit(15)}
              className={shisha.siljit}
            >
              +15 s
            </button>
          </div>

          {xatoMatn && (
            <div className="flex items-center justify-between gap-2 rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-500">
              <span>{xatoMatn}</span>
              <button
                type="button"
                onClick={() => tanlangan && bobniYuklash(tanlangan, true)}
                className="font-bold underline shrink-0"
              >
                Qayta yuklash
              </button>
            </div>
          )}
        </div>
      )}

      <div className={shisha.navbat}>
        <div className="flex items-center justify-between px-1">
          <h4 className="text-lg font-extrabold tracking-tight text-[var(--ilova-text)]">
            Boblar
          </h4>
          <span className="text-xs text-[var(--ilova-accent)] font-bold">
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
              aria-current={aktiv ? 'true' : undefined}
              className={shisha.qator}
            >
              <div className="flex items-center gap-3 min-w-0">
                <span
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-xs font-extrabold ${
                    a.qulflangan
                      ? 'border border-[var(--ilova-border)] bg-[var(--ilova-surface-soft)] text-[var(--ilova-muted)]'
                      : t?.tinglandi
                        ? 'bg-emerald-500/20 text-[var(--ilova-accent)]'
                        : aktiv
                          ? 'jda-oq-qolsin bg-emerald-800 text-white'
                          : 'border border-[var(--ilova-border)] bg-[var(--ilova-surface-soft)] text-[var(--ilova-text)]'
                  }`}
                >
                  {a.qulflangan ? <Ikon nom="qulf" olcham={14} /> : t?.tinglandi ? <Ikon nom="belgi" olcham={14} /> : a.darsRaqam || idx + 1}
                </span>
                <div className="min-w-0">
                  <div className="text-sm font-bold text-[var(--ilova-text)] leading-snug">{a.nomi}</div>
                  <div className="text-xs text-[var(--ilova-muted)]">
                    {a.qulflangan ? 'To‘liq bo‘limda ochiladi' : a.davomiylikSoniya ? vaqtFormati(a.davomiylikSoniya) : 'Audio'}
                    {!a.qulflangan && t?.oxirgiSoniya > 0 && t.foiz != null && !t.tinglandi ? ` · ${t.foiz}%` : ''}
                  </div>
                </div>
              </div>
              <span
                className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-bold ${
                  a.qulflangan
                    ? 'border border-[var(--ilova-border)] bg-[var(--ilova-surface-soft)] text-[var(--ilova-muted)]'
                    : t?.tinglandi
                      ? 'bg-emerald-500/20 text-[var(--ilova-accent)]'
                      : aktiv
                        ? 'bg-emerald-500/15 text-[var(--ilova-accent)]'
                        : 'border border-[var(--ilova-border)] bg-[var(--ilova-surface-soft)] text-[var(--ilova-muted)]'
                }`}
              >
                {a.qulflangan ? 'Yopiq' : aktiv && oynalmoqda ? 'Tinglanmoqda' : t?.tinglandi ? 'Tinglandi' : t?.oxirgiSoniya > 0 ? 'Davom etish' : 'Tinglash'}
              </span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
