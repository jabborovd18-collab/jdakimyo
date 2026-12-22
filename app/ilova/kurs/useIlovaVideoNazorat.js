'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import toast from 'react-hot-toast'
import { ilovaFetch } from '@/lib/ilova-fetch'
import { useIlovaVideoEkran } from './useIlovaVideoEkran'
import { useIlovaVideoDrive } from './useIlovaVideoDrive'

export const VIDEO_TEZLIKLAR = [0.75, 1, 1.25, 1.5, 2]

export function useIlovaVideoNazorat({
  video,
  avtomatikOch,
  boshlanishSoniya,
  tugashSoniya,
  qismNomi,
  onTugallandi,
  vaqtSatriRef,
}) {
  const [yuklanmoqda, setYuklanmoqda] = useState(false)
  const [oynatilmoqda, setOynatilmoqda] = useState(false)
  const [manba, setManba] = useState(null)
  const [korish, setKorish] = useState(() => ({
    maxSoniya: video?.korish?.maxSoniya || 0,
    jamiSoniya: video?.korish?.jamiSoniya || video?.davomiylikSoniya || 0,
    foiz: video?.korish?.foiz || 0,
    tugallandi: Boolean(video?.korish?.tugallandi),
  }))
  const [xato, setXato] = useState('')
  const [tezlik, setTezlik] = useState(1)
  const [pauzada, setPauzada] = useState(false)
  const [buferlanmoqda, setBuferlanmoqda] = useState(false)
  const [ovozsiz, setOvozsiz] = useState(false)
  const [ovozDaraja, setOvozDaraja] = useState(1)
  const [panelKorinmoqda, setPanelKorinmoqda] = useState(true)
  const [sakrashBelgi, setSakrashBelgi] = useState(null)
  const [driveFaolBoshlandi, setDriveFaolBoshlandi] = useState(false)
  const [driveNofaolToxtadi, setDriveNofaolToxtadi] = useState(false)
  const [aktivQism, setAktivQism] = useState(() =>
    boshlanishSoniya != null && Number.isFinite(Number(boshlanishSoniya))
      ? {
          startSec: Math.max(0, Number(boshlanishSoniya)),
          endSec:
            tugashSoniya != null && Number(tugashSoniya) > Number(boshlanishSoniya)
              ? Number(tugashSoniya)
              : null,
          nom: qismNomi || null,
        }
      : null,
  )

  const qobiqRef = useRef(null)
  const videoRef = useRef(null)
  const maxSoniyaRef = useRef(video?.korish?.maxSoniya || 0)
  const tugallandiRef = useRef(Boolean(video?.korish?.tugallandi))
  const oxirgiHeartbeatMsRef = useRef(0)
  const oxirgiOgohMsRef = useRef(0)
  const tiklamoqdaRef = useRef(false)
  const driveSoniyaRef = useRef(video?.korish?.maxSoniya || 0)
  const qismSakraldiRef = useRef(false)
  const qismTugadiRef = useRef(false)
  const boshlangichSakraldiRef = useRef(false)
  const tiklashSoniyaRef = useRef(null)
  const avtoTiklashUrindiRef = useRef(false)
  const panelTimerRef = useRef(null)
  const sakrashTimerRef = useRef(null)
  const oxirgiTapRef = useRef({ vaqt: 0, tomon: null })
  const skrabQilinmoqdaRef = useRef(false)
  const manbaRef = useRef(null)
  const videoIdRef = useRef(video?.id || null)
  const jamiSoniyaRef = useRef(Number(video?.davomiylikSoniya || video?.korish?.jamiSoniya || 0))
  const oxirgiBeaconMsRef = useRef(0)
  const oxirgiFaollikMsRef = useRef(Date.now())
  const havolaAbortRef = useRef(null)
  const havolaReqIdRef = useRef(0)

  const majburiyRejim = Boolean(video?.majburiyKorish || video?.bolim === 'dars')
  const qulflanganRejim = majburiyRejim && !korish.tugallandi

  useEffect(() => {
    manbaRef.current = manba
  }, [manba])
  useEffect(() => {
    videoIdRef.current = video?.id || null
  }, [video?.id])
  useEffect(() => {
    const val = Math.max(Number(video?.davomiylikSoniya) || 0, Number(korish?.jamiSoniya) || 0)
    if (val > 0) jamiSoniyaRef.current = val
  }, [video?.davomiylikSoniya, korish?.jamiSoniya])

  const panelniKorsatVaRejala = useCallback((doimiy = false) => {
    setPanelKorinmoqda(true)
    if (panelTimerRef.current) clearTimeout(panelTimerRef.current)
    if (!doimiy && !skrabQilinmoqdaRef.current) {
      panelTimerRef.current = setTimeout(() => {
        const el = videoRef.current
        if (el && !el.paused && !skrabQilinmoqdaRef.current) setPanelKorinmoqda(false)
      }, 3200)
    }
  }, [])

  const {
    kengEkran,
    cssKengEkran,
    yotqizilganFallback,
    mobilPortret,
    cssKengEkranRef,
    yotqizilganRef,
    toliqEkrandanChiq,
    toliqEkranniAlmashtir,
    yotqizishniAlmashtir,
    ekranHolatiniTozala,
  } = useIlovaVideoEkran({ qobiqRef, videoRef, manbaRef, oynatilmoqda, pauzada, panelniKorsatVaRejala })

  const beaconFlush = useCallback((tugadi = false) => {
    const hozir = Date.now()
    if (!tugadi && hozir - oxirgiBeaconMsRef.current < 3000) return
    const vidId = videoIdRef.current
    const joriyManba = manbaRef.current
    if (!vidId || !joriyManba?.manbaTuri) return
    let joriyS = 0
    let jamiS = 0
    if (joriyManba.manbaTuri === 'r2') {
      const el = videoRef.current
      if (!el || !Number.isFinite(el.duration) || el.duration <= 0) return
      joriyS = Math.floor(el.currentTime || 0)
      jamiS = Math.floor(el.duration || 0)
    } else {
      joriyS = Math.floor(driveSoniyaRef.current || 0)
      jamiS = Math.floor(jamiSoniyaRef.current || 180)
    }
    if (joriyS <= 0 && !tugadi) return
    oxirgiBeaconMsRef.current = hozir
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
        const yuk = JSON.stringify({ videoId: vidId, joriySoniya: joriyS, jamiSoniya: jamiS, tugadi })
        navigator.sendBeacon('/api/ilova/kurs/video', new Blob([yuk], { type: 'application/json' }))
      }
    } catch {}
  }, [])

  const progressYubor = useCallback(
    async ({ joriySoniya, jamiSoniya, tugadi = false }) => {
      if (!video?.id || !manbaRef.current?.manbaTuri) return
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
          if (data.korish.tugallandi) tugallandiRef.current = true
          if (data.yangiTugallandi) {
            toast.success('Video to‘liq ko‘rildi ✓')
            onTugallandi?.(video.id)
          }
        }
      } catch {}
    },
    [video?.id, onTugallandi],
  )

  const havolaniOl = useCallback(
    async ({ saqlanganVaqt = null, userTasdiq = false } = {}) => {
      if (!video?.id) return
      if (havolaAbortRef.current) {
        try { havolaAbortRef.current.abort() } catch {}
      }
      const controller = new AbortController()
      havolaAbortRef.current = controller
      const reqId = ++havolaReqIdRef.current
      const kutilganVideoId = video.id

      setYuklanmoqda(true)
      setXato('')
      oxirgiFaollikMsRef.current = Date.now()
      if (saqlanganVaqt != null && Number.isFinite(saqlanganVaqt) && saqlanganVaqt > 1) {
        tiklashSoniyaRef.current = saqlanganVaqt
      }
      try {
        const res = await ilovaFetch(`/api/ilova/kurs/video?videoId=${encodeURIComponent(video.id)}`, {
          cache: 'no-store',
          timeoutMs: 14000,
          retry: 1,
          signal: controller.signal,
        })
        const data = await res.json().catch(() => ({}))
        if (reqId !== havolaReqIdRef.current || videoIdRef.current !== kutilganVideoId) return
        if (!res.ok || !data?.url) {
          setXato(data.error || 'Videoni ochib bo‘lmadi')
          return
        }
        if (data.video?.korish) {
          setKorish(data.video.korish)
          const serverMax = Number(data.video.korish.maxSoniya) || 0
          maxSoniyaRef.current = Math.max(maxSoniyaRef.current, serverMax)
          driveSoniyaRef.current = Math.max(driveSoniyaRef.current, serverMax)
          tugallandiRef.current = Boolean(data.video.korish.tugallandi)
          if (data.video.korish.jamiSoniya > 0) jamiSoniyaRef.current = data.video.korish.jamiSoniya
        }
        boshlangichSakraldiRef.current = false
        oxirgiHeartbeatMsRef.current = Date.now()
        setManba({ manbaTuri: data.manbaTuri, url: data.url })
        setOynatilmoqda(true)
        if (data.manbaTuri === 'gdrive' && userTasdiq) {
          setDriveFaolBoshlandi(true)
          setDriveNofaolToxtadi(false)
        }
        panelniKorsatVaRejala(false)
      } catch (err) {
        if (err?.name === 'AbortError' || reqId !== havolaReqIdRef.current) return
        setXato('Internet sekin yoki serverga ulanib bo‘lmadi')
      } finally {
        if (havolaAbortRef.current === controller) havolaAbortRef.current = null
        if (reqId === havolaReqIdRef.current) setYuklanmoqda(false)
      }
    },
    [video?.id, panelniKorsatVaRejala],
  )

  useEffect(() => {
    havolaReqIdRef.current += 1
    if (havolaAbortRef.current) {
      try { havolaAbortRef.current.abort() } catch {}
      havolaAbortRef.current = null
    }
    setYuklanmoqda(false)
    setManba(null)
    setOynatilmoqda(false)
    setXato('')
    ekranHolatiniTozala()
    setPauzada(false)
    setBuferlanmoqda(false)
    setDriveFaolBoshlandi(false)
    setDriveNofaolToxtadi(false)
    maxSoniyaRef.current = video?.korish?.maxSoniya || 0
    driveSoniyaRef.current = video?.korish?.maxSoniya || 0
    tugallandiRef.current = Boolean(video?.korish?.tugallandi)
    qismSakraldiRef.current = false
    qismTugadiRef.current = false
    boshlangichSakraldiRef.current = false
    tiklashSoniyaRef.current = null
    avtoTiklashUrindiRef.current = false
    vaqtSatriRef.current?.yangilaVaqt?.(
      video?.korish?.maxSoniya || 0,
      video?.korish?.jamiSoniya || video?.davomiylikSoniya || 0,
      0,
      video?.korish?.maxSoniya || 0,
    )
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [video?.id])

  useEffect(() => {
    qismSakraldiRef.current = false
    qismTugadiRef.current = false
    if (boshlanishSoniya != null && Number.isFinite(Number(boshlanishSoniya))) {
      const startSec = Math.max(0, Number(boshlanishSoniya))
      const endSec = tugashSoniya != null && Number(tugashSoniya) > startSec ? Number(tugashSoniya) : null
      setAktivQism({ startSec, endSec, nom: qismNomi || null })
      const el = videoRef.current
      if (el && el.readyState >= 1 && Number.isFinite(el.duration) && el.duration > 0) {
        qismSakraldiRef.current = true
        el.currentTime = Math.min(el.duration - 0.3, startSec)
        el.play().catch(() => {})
      }
    } else {
      setAktivQism(null)
    }
  }, [boshlanishSoniya, tugashSoniya, qismNomi])

  useEffect(() => {
    if (avtomatikOch && video?.id && !manba && !yuklanmoqda) {
      havolaniOl({ userTasdiq: false })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [avtomatikOch, video?.id])

  useEffect(() => {
    if (videoRef.current) videoRef.current.playbackRate = tezlik
  }, [tezlik, manba])

  useEffect(() => {
    // J-11: visibilitychange va onPause ikki marta sync qilmasligi uchun
    const fonYokiYopilish = () => {
      if (document.hidden) {
        const el = videoRef.current
        if (el && !el.paused) {
          el.pause()
        } else {
          beaconFlush(false)
        }
      }
    }
    const sahifaYopilmoqda = () => beaconFlush(false)

    document.addEventListener('visibilitychange', fonYokiYopilish)
    window.addEventListener('pagehide', sahifaYopilmoqda)
    return () => {
      beaconFlush(false)
      if (panelTimerRef.current) clearTimeout(panelTimerRef.current)
      if (sakrashTimerRef.current) clearTimeout(sakrashTimerRef.current)
      document.removeEventListener('visibilitychange', fonYokiYopilish)
      window.removeEventListener('pagehide', sahifaYopilmoqda)
    }
  }, [beaconFlush])

  const sakrashniKorsat = useCallback((tomon, matn) => {
    setSakrashBelgi({ tomon, matn, id: Date.now() })
    if (sakrashTimerRef.current) clearTimeout(sakrashTimerRef.current)
    sakrashTimerRef.current = setTimeout(() => setSakrashBelgi(null), 650)
  }, [])

  const vaqtniOzgartir = useCallback(
    (deltaSoniya) => {
      const el = videoRef.current
      if (!el || !Number.isFinite(el.duration) || el.duration <= 0) return
      const hozirgi = el.currentTime || 0
      let maqsad = Math.max(0, Math.min(el.duration - 0.2, hozirgi + deltaSoniya))
      if (deltaSoniya > 0 && qulflanganRejim && aktivQism?.startSec == null && maqsad > maxSoniyaRef.current + 1) {
        maqsad = Math.min(maqsad, maxSoniyaRef.current)
        if (maqsad <= hozirgi + 0.5) {
          const hozir = Date.now()
          if (hozir - oxirgiOgohMsRef.current > 2500) {
            oxirgiOgohMsRef.current = hozir
            toast('Videoni oldinga o‘tkazib yuborish taqiqlangan', { id: 'jda-noseek', duration: 1800 })
          }
          return
        }
      }
      el.currentTime = maqsad
      vaqtSatriRef.current?.yangilaVaqt?.(maqsad, el.duration, undefined, maxSoniyaRef.current)
      sakrashniKorsat(deltaSoniya < 0 ? 'chap' : 'ong', deltaSoniya < 0 ? '-10s' : '+10s')
      panelniKorsatVaRejala(false)
    },
    [qulflanganRejim, aktivQism?.startSec, sakrashniKorsat, panelniKorsatVaRejala, vaqtSatriRef],
  )

  const ijroniAlmashtir = useCallback(() => {
    const el = videoRef.current
    if (!el) return
    if (el.paused) {
      el.play().catch(() => {})
      panelniKorsatVaRejala(false)
    } else {
      el.pause()
      panelniKorsatVaRejala(true)
    }
  }, [panelniKorsatVaRejala])

  useIlovaVideoDrive({
    oynatilmoqda,
    manba,
    qulflanganRejim,
    driveFaolBoshlandi,
    video,
    jamiSoniyaRef,
    oxirgiFaollikMsRef,
    tugallandiRef,
    driveSoniyaRef,
    videoRef,
    cssKengEkranRef,
    setDriveNofaolToxtadi,
    setKorish,
    setOvozsiz,
    setOvozDaraja,
    progressYubor,
    ijroniAlmashtir,
    vaqtniOzgartir,
    toliqEkranniAlmashtir,
    toliqEkrandanChiq,
  })

  const boshlangichSakrabQoy = useCallback(() => {
    const el = videoRef.current
    if (!el || !Number.isFinite(el.duration) || el.duration <= 0) return
    jamiSoniyaRef.current = el.duration
    if (tiklashSoniyaRef.current != null) {
      const maqsad = Math.min(Math.max(0, el.duration - 0.5), tiklashSoniyaRef.current)
      tiklashSoniyaRef.current = null
      boshlangichSakraldiRef.current = true
      el.currentTime = maqsad
      vaqtSatriRef.current?.yangilaVaqt?.(maqsad, el.duration, undefined, maxSoniyaRef.current)
      el.play().catch(() => {})
      return
    }
    if (aktivQism?.startSec != null && !qismSakraldiRef.current) {
      qismSakraldiRef.current = true
      boshlangichSakraldiRef.current = true
      const maqsad = Math.min(Math.max(0, el.duration - 0.3), aktivQism.startSec)
      el.currentTime = maqsad
      vaqtSatriRef.current?.yangilaVaqt?.(maqsad, el.duration, undefined, maxSoniyaRef.current)
      return
    }
    if (!boshlangichSakraldiRef.current) {
      boshlangichSakraldiRef.current = true
      const saqlangan = maxSoniyaRef.current
      if (saqlangan > 3 && saqlangan < el.duration - 4) {
        el.currentTime = saqlangan
        vaqtSatriRef.current?.yangilaVaqt?.(saqlangan, el.duration, undefined, maxSoniyaRef.current)
        const s = Math.floor(saqlangan)
        toast(`Kelgan joydan davom ettirildi (${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')})`, {
          id: 'jda-vid-resume',
          duration: 2200,
        })
      } else {
        vaqtSatriRef.current?.yangilaVaqt?.(el.currentTime || 0, el.duration, undefined, maxSoniyaRef.current)
      }
    }
  }, [aktivQism?.startSec, vaqtSatriRef])

  const seekBlokla = useCallback(() => {
    const el = videoRef.current
    if (!el || !qulflanganRejim || tiklamoqdaRef.current || aktivQism?.startSec != null) return
    if (el.currentTime > maxSoniyaRef.current + 3) {
      tiklamoqdaRef.current = true
      el.currentTime = maxSoniyaRef.current
      vaqtSatriRef.current?.yangilaVaqt?.(maxSoniyaRef.current, el.duration || 0, undefined, maxSoniyaRef.current)
      setTimeout(() => {
        tiklamoqdaRef.current = false
      }, 150)
      const hozir = Date.now()
      if (hozir - oxirgiOgohMsRef.current > 3000) {
        oxirgiOgohMsRef.current = hozir
        toast('Videoni oldinga o‘tkazib yuborish taqiqlangan', { id: 'jda-noseek', duration: 1800 })
      }
    }
  }, [qulflanganRejim, aktivQism?.startSec, vaqtSatriRef])

  // J-11: onTimeUpdate endi ota komponentni qayta chizmaydi — faqat IlovaVideoVaqtSatri yangilanadi!
  const vaqtYangilandi = useCallback(() => {
    const el = videoRef.current
    if (!el || !Number.isFinite(el.currentTime) || !Number.isFinite(el.duration) || el.duration <= 0) return
    if (el.duration > 0) jamiSoniyaRef.current = el.duration
    let bufEnd
    try {
      if (el.buffered?.length > 0) bufEnd = el.buffered.end(el.buffered.length - 1)
    } catch {}
    vaqtSatriRef.current?.yangilaVaqt?.(el.currentTime, el.duration, bufEnd, maxSoniyaRef.current)

    if (aktivQism?.endSec != null && !qismTugadiRef.current && el.currentTime >= aktivQism.endSec) {
      qismTugadiRef.current = true
      el.pause()
      toast.success('Usul namuna qismi tugadi ✓', { id: 'jda-vid-seg-end' })
      return
    }
    if (qulflanganRejim && aktivQism?.startSec == null && el.currentTime > maxSoniyaRef.current + 3.5) {
      seekBlokla()
      return
    }
    if (el.currentTime > maxSoniyaRef.current) maxSoniyaRef.current = Math.floor(el.currentTime)
    const hozir = Date.now()
    if (hozir - oxirgiHeartbeatMsRef.current >= 8000) {
      oxirgiHeartbeatMsRef.current = hozir
      progressYubor({ joriySoniya: el.currentTime, jamiSoniya: el.duration, tugadi: false })
    }
  }, [aktivQism?.endSec, aktivQism?.startSec, progressYubor, qulflanganRejim, seekBlokla, vaqtSatriRef])

  const sahnaBosildi = useCallback(
    (e) => {
      if (manba?.manbaTuri !== 'r2') return
      const rect = e.currentTarget.getBoundingClientRect()
      const nisbat = yotqizilganRef.current
        ? rect.height > 0
          ? (e.clientY - rect.top) / rect.height
          : 0.5
        : rect.width > 0
          ? (e.clientX - rect.left) / rect.width
          : 0.5
      const tomon = nisbat < 0.36 ? 'chap' : nisbat > 0.64 ? 'ong' : 'markaz'
      if (tomon === 'markaz') {
        oxirgiTapRef.current = { vaqt: 0, tomon: null }
        ijroniAlmashtir()
        return
      }
      const hozir = Date.now()
      const eski = oxirgiTapRef.current
      if (eski.tomon === tomon && hozir - eski.vaqt < 310) {
        oxirgiTapRef.current = { vaqt: 0, tomon: null }
        vaqtniOzgartir(tomon === 'chap' ? -10 : 10)
        return
      }
      oxirgiTapRef.current = { vaqt: hozir, tomon }
      panelniKorsatVaRejala(false)
    },
    [manba?.manbaTuri, ijroniAlmashtir, panelniKorsatVaRejala, vaqtniOzgartir, yotqizilganRef],
  )

  return {
    yuklanmoqda, oynatilmoqda, manba, korish, xato, setXato, tezlik, setTezlik,
    kengEkran, cssKengEkran, yotqizilganFallback, pauzada, setPauzada,
    buferlanmoqda, setBuferlanmoqda, ovozsiz, setOvozsiz, ovozDaraja, setOvozDaraja,
    panelKorinmoqda, setPanelKorinmoqda, sakrashBelgi, mobilPortret,
    aktivQism, setAktivQism, driveFaolBoshlandi, setDriveFaolBoshlandi,
    driveNofaolToxtadi, setDriveNofaolToxtadi, oxirgiFaollikMsRef,
    qobiqRef, videoRef, yotqizilganRef, maxSoniyaRef, oxirgiHeartbeatMsRef,
    oxirgiOgohMsRef, qismTugadiRef, avtoTiklashUrindiRef, skrabQilinmoqdaRef,
    majburiyRejim, qulflanganRejim, panelniKorsatVaRejala, progressYubor, havolaniOl,
    vaqtniOzgartir, ijroniAlmashtir, toliqEkrandanChiq, toliqEkranniAlmashtir,
    yotqizishniAlmashtir, boshlangichSakrabQoy, seekBlokla, vaqtYangilandi, sahnaBosildi,
  }
}
