'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import toast from 'react-hot-toast'
import Ikon from '@/components/Ikon'
import { ilovaFetch } from '@/lib/ilova-fetch'

const TEZLIKLAR = [0.75, 1, 1.25, 1.5, 2]

export function davomiylikFormat(soniya) {
  const s = Math.max(0, Math.floor(Number(soniya) || 0))
  if (!s) return ''
  const soat = Math.floor(s / 3600)
  const min = Math.floor((s % 3600) / 60)
  const qolgan = s % 60
  if (soat > 0) {
    return `${soat}:${String(min).padStart(2, '0')}:${String(qolgan).padStart(2, '0')}`
  }
  return `${min}:${String(qolgan).padStart(2, '0')}`
}

function vaqtChiz(soniya) {
  return davomiylikFormat(soniya) || '0:00'
}

export default function IlovaVideoPleyer({
  video,
  username = '',
  userId = '',
  avtomatikOch = false,
  boshlanishSoniya = null,
  tugashSoniya = null,
  qismNomi = null,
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
  const [yotqizilganFallback, setYotqizilganFallback] = useState(false)
  const [pauzada, setPauzada] = useState(false)
  const [buferlanmoqda, setBuferlanmoqda] = useState(false)
  const [joriyVaqt, setJoriyVaqt] = useState(video?.korish?.maxSoniya || 0)
  const [jamiVaqt, setJamiVaqt] = useState(video?.korish?.jamiSoniya || video?.davomiylikSoniya || 0)
  const [buferVaqt, setBuferVaqt] = useState(0)
  const [ovozsiz, setOvozsiz] = useState(false)
  const [ovozDaraja, setOvozDaraja] = useState(1)
  const [panelKorinmoqda, setPanelKorinmoqda] = useState(true)
  const [sakrashBelgi, setSakrashBelgi] = useState(null) // { tomon: 'chap'|'ong', matn: string, id: number }
  const [mobilPortret, setMobilPortret] = useState(false)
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
  const chiziqRef = useRef(null)
  const cssKengEkranRef = useRef(false)
  const avtoLandscapeRef = useRef(false)
  const yotqizilganRef = useRef(false)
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
  const oxirgiTapRef = useRef({ vaqt: 0, tomon: null, timer: null })
  const skrabQilinmoqdaRef = useRef(false)
  const wakeLockRef = useRef(null)
  const manbaRef = useRef(null)
  const videoIdRef = useRef(video?.id || null)

  const majburiyRejim = Boolean(video?.majburiyKorish || video?.bolim === 'dars')
  const qulflanganRejim = majburiyRejim && !korish.tugallandi

  useEffect(() => {
    cssKengEkranRef.current = cssKengEkran
  }, [cssKengEkran])

  useEffect(() => {
    yotqizilganRef.current = yotqizilganFallback
  }, [yotqizilganFallback])

  useEffect(() => {
    manbaRef.current = manba
  }, [manba])

  useEffect(() => {
    videoIdRef.current = video?.id || null
  }, [video?.id])

  const panelniKorsatVaRejala = useCallback((doimiy = false) => {
    setPanelKorinmoqda(true)
    if (panelTimerRef.current) clearTimeout(panelTimerRef.current)
    if (!doimiy && !skrabQilinmoqdaRef.current) {
      panelTimerRef.current = setTimeout(() => {
        const el = videoRef.current
        if (el && !el.paused && !skrabQilinmoqdaRef.current) {
          setPanelKorinmoqda(false)
        }
      }, 3200)
    }
  }, [])

  const beaconFlush = useCallback((tugadi = false) => {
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
      jamiS = Math.floor(video?.davomiylikSoniya || korish?.jamiSoniya || 180)
    }
    if (joriyS <= 0 && !tugadi) return
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
        const yuk = JSON.stringify({
          videoId: vidId,
          joriySoniya: joriyS,
          jamiSoniya: jamiS,
          tugadi,
        })
        navigator.sendBeacon('/api/ilova/kurs/video', new Blob([yuk], { type: 'application/json' }))
      }
    } catch {}
  }, [video?.davomiylikSoniya, korish?.jamiSoniya])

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
    [video?.id, onTugallandi],
  )

  const havolaniOl = useCallback(
    async ({ saqlanganVaqt = null } = {}) => {
      if (!video?.id) return
      setYuklanmoqda(true)
      setXato('')
      if (saqlanganVaqt != null && Number.isFinite(saqlanganVaqt) && saqlanganVaqt > 1) {
        tiklashSoniyaRef.current = saqlanganVaqt
      }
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
          const serverMax = Number(data.video.korish.maxSoniya) || 0
          maxSoniyaRef.current = Math.max(maxSoniyaRef.current, serverMax)
          driveSoniyaRef.current = Math.max(driveSoniyaRef.current, serverMax)
          tugallandiRef.current = Boolean(data.video.korish.tugallandi)
          if (data.video.korish.jamiSoniya > 0) {
            setJamiVaqt(data.video.korish.jamiSoniya)
          }
        }
        boshlangichSakraldiRef.current = false
        oxirgiHeartbeatMsRef.current = Date.now()
        setManba({ manbaTuri: data.manbaTuri, url: data.url })
        setOynatilmoqda(true)
        panelniKorsatVaRejala(false)
      } catch {
        setXato('Internet sekin yoki serverga ulanib bo‘lmadi')
      } finally {
        setYuklanmoqda(false)
      }
    },
    [video?.id, panelniKorsatVaRejala],
  )

  // Video almashganda holatni tozalash
  useEffect(() => {
    setManba(null)
    setOynatilmoqda(false)
    setXato('')
    setKengEkran(false)
    setCssKengEkran(false)
    setYotqizilganFallback(false)
    setPauzada(false)
    setBuferlanmoqda(false)
    setJoriyVaqt(video?.korish?.maxSoniya || 0)
    setJamiVaqt(video?.korish?.jamiSoniya || video?.davomiylikSoniya || 0)
    setBuferVaqt(0)
    maxSoniyaRef.current = video?.korish?.maxSoniya || 0
    driveSoniyaRef.current = video?.korish?.maxSoniya || 0
    tugallandiRef.current = Boolean(video?.korish?.tugallandi)
    qismSakraldiRef.current = false
    qismTugadiRef.current = false
    boshlangichSakraldiRef.current = false
    tiklashSoniyaRef.current = null
    avtoTiklashUrindiRef.current = false
    avtoLandscapeRef.current = false
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [video?.id])

  // Usul namuna vaqt-kodi berilsa o'sha soniyaga sakrash
  useEffect(() => {
    qismSakraldiRef.current = false
    qismTugadiRef.current = false
    if (boshlanishSoniya != null && Number.isFinite(Number(boshlanishSoniya))) {
      const startSec = Math.max(0, Number(boshlanishSoniya))
      const endSec =
        tugashSoniya != null && Number(tugashSoniya) > startSec ? Number(tugashSoniya) : null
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
    const faol = Boolean(kengEkran || cssKengEkran)
    document.body.classList.toggle('jda-video-toliq', faol)
    return () => {
      document.body.classList.remove('jda-video-toliq')
    }
  }, [kengEkran, cssKengEkran])

  // Screen Wake Lock: video o'ynayotganda telefon ekrani o'chib qolmasligi uchun
  useEffect(() => {
    const uyquniBlokla = async () => {
      if (typeof navigator === 'undefined' || !navigator.wakeLock?.request) return
      if (!oynatilmoqda || pauzada || document.hidden) {
        if (wakeLockRef.current) {
          wakeLockRef.current.release().catch(() => {})
          wakeLockRef.current = null
        }
        return
      }
      if (!wakeLockRef.current) {
        try {
          wakeLockRef.current = await navigator.wakeLock.request('screen')
          wakeLockRef.current.addEventListener?.('release', () => {
            wakeLockRef.current = null
          })
        } catch {}
      }
    }
    uyquniBlokla()
    return () => {
      if (wakeLockRef.current) {
        wakeLockRef.current.release().catch(() => {})
        wakeLockRef.current = null
      }
    }
  }, [oynatilmoqda, pauzada])

  // Mobil orientatsiya, fullscreen holati, pagehide/unmount zero-loss progress flush
  useEffect(() => {
    const ekranHolatiniTekshir = () => {
      const w = window.innerWidth
      const h = window.innerHeight
      const telefonmi = Math.max(w, h) <= 960
      setMobilPortret(telefonmi && h > w)

      if (w > h) {
        // Telefon fizik yotqizildi — CSS 90deg ni o'chiramiz (ikki marta aylanmasligi uchun)
        if (yotqizilganRef.current) {
          setYotqizilganFallback(false)
        }
        // Video o'ynayotganda telefon yotqizilsa avtomatik keng ekranga o'tamiz
        if (
          telefonmi &&
          manbaRef.current &&
          !document.fullscreenElement &&
          !cssKengEkranRef.current
        ) {
          const el = videoRef.current
          if (!el || !el.paused) {
            avtoLandscapeRef.current = true
            setCssKengEkran(true)
            setYotqizilganFallback(false)
          }
        }
      } else if (telefonmi) {
        // Telefon tik holatga qaytarildi
        if (avtoLandscapeRef.current && cssKengEkranRef.current && !yotqizilganRef.current) {
          avtoLandscapeRef.current = false
          setCssKengEkran(false)
        }
      }
    }

    ekranHolatiniTekshir()

    const fsOzgardi = () => {
      const faol = Boolean(document.fullscreenElement || document.webkitFullscreenElement)
      setKengEkran(faol)
      if (faol) {
        setCssKengEkran(false)
        setYotqizilganFallback(false)
      } else {
        try {
          window.screen?.orientation?.unlock?.()
        } catch {}
      }
    }

    const fonYokiYopilish = () => {
      if (document.hidden) {
        beaconFlush(false)
        if (videoRef.current && !videoRef.current.paused) {
          videoRef.current.pause()
        }
      }
    }

    const sahifaYopilmoqda = () => {
      beaconFlush(false)
    }

    document.addEventListener('fullscreenchange', fsOzgardi)
    document.addEventListener('webkitfullscreenchange', fsOzgardi)
    window.addEventListener('resize', ekranHolatiniTekshir)
    window.addEventListener('orientationchange', ekranHolatiniTekshir)
    document.addEventListener('visibilitychange', fonYokiYopilish)
    window.addEventListener('pagehide', sahifaYopilmoqda)
    return () => {
      beaconFlush(false)
      if (panelTimerRef.current) clearTimeout(panelTimerRef.current)
      if (sakrashTimerRef.current) clearTimeout(sakrashTimerRef.current)
      if (oxirgiTapRef.current?.timer) clearTimeout(oxirgiTapRef.current.timer)
      document.removeEventListener('fullscreenchange', fsOzgardi)
      document.removeEventListener('webkitfullscreenchange', fsOzgardi)
      window.removeEventListener('resize', ekranHolatiniTekshir)
      window.removeEventListener('orientationchange', ekranHolatiniTekshir)
      document.removeEventListener('visibilitychange', fonYokiYopilish)
      window.removeEventListener('pagehide', sahifaYopilmoqda)
      try {
        window.screen?.orientation?.unlock?.()
      } catch {}
    }
  }, [beaconFlush])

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
      if (yetdi || hozir - oxirgiSync >= 8000) {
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
      if (
        deltaSoniya > 0 &&
        qulflanganRejim &&
        aktivQism?.startSec == null &&
        maqsad > maxSoniyaRef.current + 1
      ) {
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
      setJoriyVaqt(maqsad)
      sakrashniKorsat(deltaSoniya < 0 ? 'chap' : 'ong', deltaSoniya < 0 ? '-10s' : '+10s')
      panelniKorsatVaRejala(false)
    },
    [qulflanganRejim, aktivQism?.startSec, sakrashniKorsat, panelniKorsatVaRejala],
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

  const toliqEkrandanChiq = useCallback(async () => {
    avtoLandscapeRef.current = false
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen()
      } else if (document.webkitFullscreenElement && document.webkitExitFullscreen) {
        await document.webkitExitFullscreen()
      }
    } catch {}
    try {
      window.screen?.orientation?.unlock?.()
    } catch {}
    setKengEkran(false)
    setCssKengEkran(false)
    setYotqizilganFallback(false)
  }, [])

  const toliqEkranniAlmashtir = useCallback(async () => {
    const el = qobiqRef.current
    if (!el) return
    const portretMobilmi = () =>
      typeof window !== 'undefined' &&
      window.innerHeight > window.innerWidth &&
      Math.max(window.innerWidth, window.innerHeight) <= 960

    if (document.fullscreenElement || document.webkitFullscreenElement || cssKengEkranRef.current) {
      await toliqEkrandanChiq()
      return
    }

    avtoLandscapeRef.current = false
    const reqFs = el.requestFullscreen || el.webkitRequestFullscreen
    if (typeof reqFs === 'function') {
      try {
        await reqFs.call(el)
        setKengEkran(true)
        let landscapeBoldi = window.innerWidth >= window.innerHeight
        if (portretMobilmi()) {
          try {
            await window.screen?.orientation?.lock?.('landscape')
          } catch {}
          // Android/Chrome aylantirish animatsiyasi uchun 450ms gacha kutamiz
          for (let i = 0; i < 6; i += 1) {
            if (window.innerWidth > window.innerHeight) {
              landscapeBoldi = true
              break
            }
            await new Promise((r) => setTimeout(r, 75))
          }
          // Agar qurilma/brauzer ekran aylanishini qulflay olmasa (iPhone/WebView/locked) -> CSS 90° yotqizilgan rejim
          if (!landscapeBoldi && portretMobilmi()) {
            try {
              if (document.fullscreenElement) await document.exitFullscreen()
              else if (document.webkitFullscreenElement && document.webkitExitFullscreen) {
                await document.webkitExitFullscreen()
              }
            } catch {}
            setKengEkran(false)
            setCssKengEkran(true)
            setYotqizilganFallback(true)
          }
        }
        panelniKorsatVaRejala(false)
        return
      } catch {}
    }

    // Native Fullscreen yo'q bo'lsa (iOS Safari PWA) -> to'liq ekran + portret telefonda 90° yotqizish
    setCssKengEkran(true)
    setYotqizilganFallback(portretMobilmi())
    panelniKorsatVaRejala(false)
  }, [toliqEkrandanChiq, panelniKorsatVaRejala])

  const yotqizishniAlmashtir = useCallback(() => {
    if (!cssKengEkranRef.current) {
      setCssKengEkran(true)
      setYotqizilganFallback(true)
      panelniKorsatVaRejala(false)
      return
    }
    setYotqizilganFallback((old) => !old)
    panelniKorsatVaRejala(false)
  }, [panelniKorsatVaRejala])

  // Kompyuterda qulay klaviatura boshqaruvi (Space/K, Left/Right, F, M, Up/Down, Esc)
  useEffect(() => {
    if (!oynatilmoqda || manba?.manbaTuri !== 'r2') return undefined
    const klaviatura = (e) => {
      const tag = e.target?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || e.target?.isContentEditable) return
      const kalit = String(e.key || '')
      if (kalit === 'Escape' && (cssKengEkranRef.current || document.fullscreenElement)) {
        e.preventDefault()
        toliqEkrandanChiq()
        return
      }
      if (kalit === ' ' || kalit.toLowerCase() === 'k') {
        e.preventDefault()
        ijroniAlmashtir()
      } else if (kalit === 'ArrowLeft' || kalit.toLowerCase() === 'j') {
        e.preventDefault()
        vaqtniOzgartir(-10)
      } else if (kalit === 'ArrowRight' || kalit.toLowerCase() === 'l') {
        e.preventDefault()
        vaqtniOzgartir(10)
      } else if (kalit.toLowerCase() === 'f') {
        e.preventDefault()
        toliqEkranniAlmashtir()
      } else if (kalit.toLowerCase() === 'm') {
        e.preventDefault()
        const el = videoRef.current
        if (el) {
          el.muted = !el.muted
          setOvozsiz(el.muted)
        }
      } else if (kalit === 'ArrowUp') {
        e.preventDefault()
        const el = videoRef.current
        if (el) {
          const yangi = Math.min(1, Math.round(((el.volume || 1) + 0.1) * 10) / 10)
          el.volume = yangi
          el.muted = false
          setOvozDaraja(yangi)
          setOvozsiz(false)
        }
      } else if (kalit === 'ArrowDown') {
        e.preventDefault()
        const el = videoRef.current
        if (el) {
          const yangi = Math.max(0, Math.round(((el.volume || 1) - 0.1) * 10) / 10)
          el.volume = yangi
          setOvozDaraja(yangi)
          if (yangi === 0) setOvozsiz(true)
        }
      }
    }
    window.addEventListener('keydown', klaviatura)
    return () => window.removeEventListener('keydown', klaviatura)
  }, [oynatilmoqda, manba?.manbaTuri, ijroniAlmashtir, vaqtniOzgartir, toliqEkranniAlmashtir, toliqEkrandanChiq])

  const boshlangichSakrabQoy = useCallback(() => {
    const el = videoRef.current
    if (!el || !Number.isFinite(el.duration) || el.duration <= 0) return
    setJamiVaqt(el.duration)

    // 1) Tarmoq uzilib avtomatik tiklangan bo'lsa aynan shu soniyadan davom etadi
    if (tiklashSoniyaRef.current != null) {
      const maqsad = Math.min(Math.max(0, el.duration - 0.5), tiklashSoniyaRef.current)
      tiklashSoniyaRef.current = null
      boshlangichSakraldiRef.current = true
      el.currentTime = maqsad
      setJoriyVaqt(maqsad)
      el.play().catch(() => {})
      return
    }

    // 2) Usul namuna vaqt-kodi bo'yicha ochilgan bo'lsa
    if (aktivQism?.startSec != null && !qismSakraldiRef.current) {
      qismSakraldiRef.current = true
      boshlangichSakraldiRef.current = true
      const maqsad = Math.min(Math.max(0, el.duration - 0.3), aktivQism.startSec)
      el.currentTime = maqsad
      setJoriyVaqt(maqsad)
      return
    }

    // 3) Telefon <-> Kompyuter o'rtasida kelgan joydan avtomatik davom ettirish (barcha videolar uchun!)
    if (!boshlangichSakraldiRef.current) {
      boshlangichSakraldiRef.current = true
      const saqlangan = maxSoniyaRef.current
      if (saqlangan > 3 && saqlangan < el.duration - 4) {
        el.currentTime = saqlangan
        setJoriyVaqt(saqlangan)
        toast(`Kelgan joydan davom ettirildi (${vaqtChiz(saqlangan)})`, {
          id: 'jda-vid-resume',
          duration: 2200,
        })
      }
    }
  }, [aktivQism?.startSec])

  const seekBlokla = () => {
    const el = videoRef.current
    if (!el || !qulflanganRejim || tiklamoqdaRef.current || aktivQism?.startSec != null) return
    if (el.currentTime > maxSoniyaRef.current + 3) {
      tiklamoqdaRef.current = true
      el.currentTime = maxSoniyaRef.current
      setJoriyVaqt(maxSoniyaRef.current)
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

    setJoriyVaqt(el.currentTime)
    if (el.duration !== jamiVaqt) setJamiVaqt(el.duration)
    try {
      if (el.buffered?.length > 0) {
        setBuferVaqt(el.buffered.end(el.buffered.length - 1))
      }
    } catch {}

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

    if (el.currentTime > maxSoniyaRef.current) {
      maxSoniyaRef.current = Math.floor(el.currentTime)
    }

    const hozir = Date.now()
    if (hozir - oxirgiHeartbeatMsRef.current >= 8000) {
      oxirgiHeartbeatMsRef.current = hozir
      progressYubor({
        joriySoniya: el.currentTime,
        jamiSoniya: el.duration,
        tugadi: false,
      })
    }
  }

  // Rotated-aware custom timeline scrubber (iPhone 90° CSS yotqizishda ham 100% aniq ishlaydi!)
  const skrabNuqta = (clientX, clientY) => {
    const bar = chiziqRef.current
    const el = videoRef.current
    if (!bar || !el || !Number.isFinite(el.duration) || el.duration <= 0) return
    const rect = bar.getBoundingClientRect()
    let nisbat = 0
    if (yotqizilganRef.current) {
      // 90deg soat yo'nalishida burilganda gorizontal chiziq yuqoridan pastga (Y o'qi) yotadi
      nisbat = rect.height > 0 ? (clientY - rect.top) / rect.height : 0
    } else {
      nisbat = rect.width > 0 ? (clientX - rect.left) / rect.width : 0
    }
    nisbat = Math.max(0, Math.min(1, nisbat))
    let maqsad = nisbat * el.duration
    if (qulflanganRejim && aktivQism?.startSec == null && maqsad > maxSoniyaRef.current + 1.5) {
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

  const skrabBosildi = (e) => {
    e.stopPropagation()
    skrabQilinmoqdaRef.current = true
    try {
      e.currentTarget.setPointerCapture(e.pointerId)
    } catch {}
    skrabNuqta(e.clientX, e.clientY)
    panelniKorsatVaRejala(true)
  }

  const skrabSiljidi = (e) => {
    if (!skrabQilinmoqdaRef.current) return
    e.stopPropagation()
    skrabNuqta(e.clientX, e.clientY)
  }

  const skrabQoyibYuborildi = (e) => {
    if (!skrabQilinmoqdaRef.current) return
    e.stopPropagation()
    skrabQilinmoqdaRef.current = false
    try {
      e.currentTarget.releasePointerCapture(e.pointerId)
    } catch {}
    panelniKorsatVaRejala(false)
  }

  // Video yuzasiga bosish: 1 marta -> panelni och/yop, 2 marta chap/o'ng -> -10s / +10s
  const sahnaBosildi = (e) => {
    if (manba?.manbaTuri !== 'r2') return
    const rect = e.currentTarget.getBoundingClientRect()
    let nisbat = 0.5
    if (yotqizilganRef.current) {
      nisbat = rect.height > 0 ? (e.clientY - rect.top) / rect.height : 0.5
    } else {
      nisbat = rect.width > 0 ? (e.clientX - rect.left) / rect.width : 0.5
    }
    const tomon = nisbat < 0.36 ? 'chap' : nisbat > 0.64 ? 'ong' : 'markaz'
    const hozir = Date.now()
    const eski = oxirgiTapRef.current

    if (tomon !== 'markaz' && eski.tomon === tomon && hozir - eski.vaqt < 310) {
      if (eski.timer) clearTimeout(eski.timer)
      oxirgiTapRef.current = { vaqt: 0, tomon: null, timer: null }
      vaqtniOzgartir(tomon === 'chap' ? -10 : 10)
      return
    }

    if (eski.timer) clearTimeout(eski.timer)
    const timer = setTimeout(() => {
      setPanelKorinmoqda((old) => {
        const yangi = !old
        if (yangi) panelniKorsatVaRejala(false)
        return yangi
      })
    }, 220)
    oxirgiTapRef.current = { vaqt: hozir, tomon, timer }
  }

  const tezlikniAlmashtir = () => {
    const idx = TEZLIKLAR.indexOf(tezlik)
    const keyingi = TEZLIKLAR[(idx + 1) % TEZLIKLAR.length]
    setTezlik(keyingi)
    panelniKorsatVaRejala(false)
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
          {video?.holat === 'yopiq' && <span className="text-rose-300 font-bold">Yopiq</span>}
        </div>

        {xato && (
          <div className="rounded-xl border border-rose-400/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
            {xato}
          </div>
        )}

        <button
          type="button"
          disabled={yuklanmoqda || video?.holat === 'yopiq'}
          onClick={() => havolaniOl()}
          className="jda-bosish w-full flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-cyan-500 to-fuchsia-500 py-2.5 px-4 text-xs font-extrabold text-white shadow disabled:opacity-40"
        >
          <Ikon nom="play" olcham={14} />
          {yuklanmoqda
            ? 'Video tayyorlanmoqda...'
            : video?.holat === 'yopiq'
              ? 'Video yopilgan'
              : korish.maxSoniya > 3 && !korish.tugallandi
                ? `Davom ettirish (${vaqtChiz(korish.maxSoniya)} · ${korish.foiz}%)`
                : 'Videoni ko‘rish'}
        </button>
      </div>
    )
  }

  const toliqRejim = kengEkran || cssKengEkran
  const progressFoiz = jamiVaqt > 0 ? Math.min(100, (joriyVaqt / jamiVaqt) * 100) : 0
  const ruxsatFoiz = jamiVaqt > 0 ? Math.min(100, (Math.max(korish.maxSoniya || 0, maxSoniyaRef.current) / jamiVaqt) * 100) : 0
  const buferFoiz = jamiVaqt > 0 ? Math.min(100, (buferVaqt / jamiVaqt) * 100) : 0

  return (
    <div
      ref={qobiqRef}
      onContextMenu={(e) => {
        e.preventDefault()
        toast('Video nusxalashdan himoyalangan', { id: 'jda-vid-lock', duration: 1500 })
      }}
      style={
        cssKengEkran && yotqizilganFallback
          ? {
              position: 'fixed',
              top: '50%',
              left: '50%',
              margin: 0,
              width: '100dvh',
              height: '100dvw',
              paddingLeft: 'env(safe-area-inset-bottom, 0px)',
              paddingRight: 'env(safe-area-inset-top, 0px)',
              transform: 'translate(-50%, -50%) rotate(90deg)',
              zIndex: 98,
            }
          : undefined
      }
      className={
        cssKengEkran
          ? yotqizilganFallback
            ? 'bg-black flex flex-col overflow-hidden'
            : 'fixed inset-0 z-[98] bg-black flex flex-col justify-center'
          : kengEkran
            ? 'w-full h-full bg-black flex flex-col justify-center'
            : 'rounded-2xl overflow-hidden border border-cyan-400/30 bg-black shadow-xl'
      }
    >
      <div
        onClick={sahnaBosildi}
        onMouseMove={() => {
          if (manba.manbaTuri === 'r2') panelniKorsatVaRejala(false)
        }}
        className={
          toliqRejim
            ? 'relative w-full flex-1 min-h-0 bg-black select-none flex items-center justify-center overflow-hidden'
            : 'relative w-full aspect-video bg-black select-none overflow-hidden'
        }
      >
        {manba.manbaTuri === 'r2' ? (
          <video
            ref={videoRef}
            src={manba.url}
            autoPlay
            playsInline
            preload="metadata"
            controlsList="nodownload nofullscreen noremoteplayback"
            disablePictureInPicture
            onContextMenu={(e) => e.preventDefault()}
            onLoadedMetadata={boshlangichSakrabQoy}
            onCanPlay={() => {
              setBuferlanmoqda(false)
              boshlangichSakrabQoy()
            }}
            onWaiting={() => setBuferlanmoqda(true)}
            onPlaying={() => {
              setBuferlanmoqda(false)
              setPauzada(false)
              avtoTiklashUrindiRef.current = false
              panelniKorsatVaRejala(false)
            }}
            onSeeking={seekBlokla}
            onSeeked={seekBlokla}
            onTimeUpdate={vaqtYangilandi}
            onPause={() => {
              setPauzada(true)
              setPanelKorinmoqda(true)
              const el = videoRef.current
              if (el && Number.isFinite(el.duration) && el.duration > 0) {
                oxirgiHeartbeatMsRef.current = Date.now()
                progressYubor({ joriySoniya: el.currentTime, jamiSoniya: el.duration, tugadi: false })
              }
            }}
            onEnded={() => {
              setPauzada(true)
              setPanelKorinmoqda(true)
              const el = videoRef.current
              const jami = el?.duration || video?.davomiylikSoniya || 0
              oxirgiHeartbeatMsRef.current = Date.now()
              progressYubor({ joriySoniya: jami, jamiSoniya: jami, tugadi: true })
            }}
            onError={() => {
              // Kompyuterda uzoq pauza / R2 havola muddati o'tganda 1 marta avtomatik yangilab davom ettiramiz
              const el = videoRef.current
              const saqlangan = el?.currentTime || joriyVaqt || maxSoniyaRef.current || 0
              if (!avtoTiklashUrindiRef.current) {
                avtoTiklashUrindiRef.current = true
                toast('Video oqimi yangilanmoqda...', { id: 'jda-vid-reconn', duration: 1800 })
                havolaniOl({ saqlanganVaqt: saqlangan })
                return
              }
              setXato('Video oqimida uzilish yuz berdi. Qayta ulab ko‘ring.')
            }}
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

        {/* Shaxsiy dinamik suv belgisi (xira 5% — ko'zga xalaqit bermaydi, Fullscreen da ham saqlanadi) */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-10 flex items-center justify-between px-6 opacity-[0.05] overflow-hidden"
        >
          <span
            className="font-mono text-[10px] font-medium text-cyan-200 whitespace-nowrap"
            style={{ transform: 'rotate(-16deg)' }}
          >
            {belgi}
          </span>
          <span
            className="font-mono text-[10px] font-medium text-cyan-200 whitespace-nowrap"
            style={{ transform: 'rotate(-16deg)' }}
          >
            {belgi}
          </span>
        </div>

        {/* Ikki marta bosish -10s / +10s indikatori */}
        {sakrashBelgi && (
          <div
            key={sakrashBelgi.id}
            className={`pointer-events-none absolute top-1/2 -translate-y-1/2 z-30 rounded-full bg-black/70 border border-white/20 px-4 py-2 text-sm font-black text-white shadow-xl backdrop-blur-sm ${
              sakrashBelgi.tomon === 'chap' ? 'left-8' : 'right-8'
            }`}
          >
            {sakrashBelgi.matn}
          </div>
        )}

        {/* Yuklanish / buferlanish indikatori */}
        {manba.manbaTuri === 'r2' && buferlanmoqda && (
          <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center bg-black/30">
            <div className="h-11 w-11 rounded-full border-3 border-cyan-400 border-t-transparent animate-spin" />
          </div>
        )}

        {/* Google Drive to'liq ekranda ham qulay chiqish va 90° aylantirish paneli */}
        {manba.manbaTuri !== 'r2' && toliqRejim && (
          <div
            onClick={(e) => e.stopPropagation()}
            className="absolute top-0 inset-x-0 z-30 flex items-center justify-between gap-2 bg-gradient-to-b from-black/85 to-transparent px-3 py-2"
          >
            <div className="min-w-0 flex items-center gap-2">
              <span className="truncate text-xs font-extrabold text-white">
                {video?.nomi || 'Dars videosi'}
              </span>
              {majburiyRejim && (
                <span className="shrink-0 rounded-full bg-amber-500/25 border border-amber-400/40 px-2 py-0.5 text-[10px] font-bold text-amber-100">
                  {korish.tugallandi ? 'Ko‘rildi ✓' : `${korish.foiz}%`}
                </span>
              )}
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {(mobilPortret || yotqizilganFallback) && (
                <button
                  type="button"
                  onClick={yotqizishniAlmashtir}
                  className="jda-bosish inline-flex items-center gap-1 rounded-lg bg-black/70 border border-white/20 px-2.5 py-1.5 text-[11px] font-bold text-cyan-200"
                >
                  <Ikon nom="ekranAylantir" olcham={14} />
                  <span>{yotqizilganFallback ? 'Tik' : '90°'}</span>
                </button>
              )}
              <button
                type="button"
                onClick={toliqEkrandanChiq}
                className="jda-bosish inline-flex items-center gap-1 rounded-lg bg-black/70 border border-white/20 px-2.5 py-1.5 text-[11px] font-bold text-white"
              >
                <Ikon nom="yopish" olcham={14} />
                <span>Chiqish</span>
              </button>
            </div>
          </div>
        )}

        {/* CUSTOM YOUTUBE-USLUBIDAGI R2 BOSHQARUV QATLAMI (Avto-yashirinish + iPhone 90° mos!) */}
        {manba.manbaTuri === 'r2' && (
          <div
            className={`absolute inset-0 z-20 flex flex-col justify-between transition-opacity duration-200 ${
              panelKorinmoqda || pauzada ? 'opacity-100' : 'opacity-0 pointer-events-none'
            }`}
          >
            {/* Yuqori gradient panel */}
            <div
              onClick={(e) => e.stopPropagation()}
              className="flex items-center justify-between gap-2 bg-gradient-to-b from-black/80 via-black/45 to-transparent px-3 pt-2.5 pb-6"
            >
              <div className="min-w-0 flex items-center gap-2">
                <div className="truncate text-xs sm:text-sm font-extrabold text-white drop-shadow">
                  {video?.nomi || 'Dars videosi'}
                </div>
                {majburiyRejim && (
                  <span
                    className={`shrink-0 rounded-full px-2 py-0.5 text-[9.5px] font-extrabold ${
                      korish.tugallandi
                        ? 'bg-emerald-500/25 text-emerald-200 border border-emerald-400/40'
                        : 'bg-amber-500/25 text-amber-100 border border-amber-400/40'
                    }`}
                  >
                    {korish.tugallandi ? 'Ko‘rildi ✓' : `${korish.foiz}%`}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {toliqRejim && (mobilPortret || yotqizilganFallback) && (
                  <button
                    type="button"
                    onClick={yotqizishniAlmashtir}
                    aria-label="Ekran yo‘nalishini aylantirish"
                    className="jda-bosish inline-flex items-center gap-1 rounded-lg bg-black/60 border border-white/20 px-2.5 py-1.5 text-[11px] font-bold text-cyan-200 backdrop-blur-sm"
                  >
                    <Ikon nom="ekranAylantir" olcham={14} />
                    <span>{yotqizilganFallback ? 'Tik' : '90°'}</span>
                  </button>
                )}
                {toliqRejim && (
                  <button
                    type="button"
                    onClick={toliqEkrandanChiq}
                    aria-label="Katta ekrandan chiqish"
                    className="jda-bosish flex h-8 w-8 items-center justify-center rounded-lg bg-black/60 border border-white/20 text-white backdrop-blur-sm"
                  >
                    <Ikon nom="yopish" olcham={15} />
                  </button>
                )}
              </div>
            </div>

            {/* Markaziy boshqaruv tugmalari (-10s | Play/Pause | +10s) */}
            <div
              onClick={(e) => e.stopPropagation()}
              className="flex items-center justify-center gap-6 sm:gap-9"
            >
              <button
                type="button"
                onClick={() => vaqtniOzgartir(-10)}
                aria-label="10 soniya orqaga"
                className="jda-bosish flex h-11 w-11 sm:h-12 sm:w-12 flex-col items-center justify-center rounded-full bg-black/55 border border-white/20 text-white backdrop-blur-sm hover:bg-black/75"
              >
                <span className="text-[11px] font-black leading-none">-10s</span>
              </button>

              <button
                type="button"
                onClick={ijroniAlmashtir}
                aria-label={pauzada ? 'Ijroni boshlash' : 'Pauza'}
                className="jda-bosish flex h-14 w-14 sm:h-16 sm:w-16 items-center justify-center rounded-full bg-cyan-500/90 text-slate-950 shadow-[0_0_24px_rgba(34,211,238,0.45)] hover:bg-cyan-400"
              >
                <Ikon nom={pauzada ? 'play' : 'pauza'} olcham={26} />
              </button>

              <button
                type="button"
                onClick={() => vaqtniOzgartir(10)}
                aria-label="10 soniya oldinga"
                className={`jda-bosish flex h-11 w-11 sm:h-12 sm:w-12 flex-col items-center justify-center rounded-full border backdrop-blur-sm ${
                  qulflanganRejim && joriyVaqt + 2 >= maxSoniyaRef.current
                    ? 'bg-black/35 border-white/10 text-slate-400'
                    : 'bg-black/55 border-white/20 text-white hover:bg-black/75'
                }`}
              >
                <span className="text-[11px] font-black leading-none">+10s</span>
              </button>
            </div>

            {/* Pastki gradient panel: Custom progress bar + vaqt + tezlik + ovoz + Yotqizish / Fullscreen */}
            <div
              onClick={(e) => e.stopPropagation()}
              className="bg-gradient-to-t from-black/90 via-black/60 to-transparent px-3 pb-2.5 pt-5 space-y-2"
            >
              {/* Chiziq (Scrubber) — keng barmoq tegish hududi (py-2) */}
              <div
                ref={chiziqRef}
                role="slider"
                tabIndex={0}
                aria-label="Video vaqt chizig‘i"
                aria-valuemin={0}
                aria-valuemax={Math.floor(jamiVaqt)}
                aria-valuenow={Math.floor(joriyVaqt)}
                onPointerDown={skrabBosildi}
                onPointerMove={skrabSiljidi}
                onPointerUp={skrabQoyibYuborildi}
                onPointerCancel={skrabQoyibYuborildi}
                className="relative flex h-6 cursor-pointer items-center touch-none"
              >
                <div className="relative h-1.5 w-full rounded-full bg-white/20 overflow-hidden">
                  {/* Buferlangan qism */}
                  <div
                    className="absolute inset-y-0 left-0 bg-white/25"
                    style={{ width: `${buferFoiz}%` }}
                  />
                  {/* Ruxsat etilgan maksimal ko'rilgan qism (majburiy rejimda ko'rinadi) */}
                  {qulflanganRejim && ruxsatFoiz > progressFoiz && (
                    <div
                      className="absolute inset-y-0 left-0 bg-cyan-400/35"
                      style={{ width: `${ruxsatFoiz}%` }}
                    />
                  )}
                  {/* Joriy vaqt chizig'i */}
                  <div
                    className="absolute inset-y-0 left-0 rounded-full bg-gradient-to-r from-cyan-400 to-emerald-400"
                    style={{ width: `${progressFoiz}%` }}
                  />
                </div>
                {/* Barmoq nuqtasi */}
                <span
                  className="pointer-events-none absolute top-1/2 -translate-y-1/2 -translate-x-1/2 h-3.5 w-3.5 rounded-full bg-white shadow-[0_0_10px_rgba(34,211,238,0.9)] ring-2 ring-cyan-400"
                  style={{ left: `${progressFoiz}%` }}
                />
              </div>

              <div className="flex items-center justify-between gap-2 text-[11px]">
                <div className="flex items-center gap-2 min-w-0">
                  <button
                    type="button"
                    onClick={ijroniAlmashtir}
                    aria-label={pauzada ? 'Ijro' : 'Pauza'}
                    className="flex h-7 w-7 items-center justify-center rounded-lg bg-white/10 text-white hover:bg-white/20"
                  >
                    <Ikon nom={pauzada ? 'play' : 'pauza'} olcham={14} />
                  </button>

                  <span className="font-mono text-[11px] font-bold text-white whitespace-nowrap">
                    {vaqtChiz(joriyVaqt)} <span className="text-slate-400">/ {vaqtChiz(jamiVaqt)}</span>
                  </span>

                  {/* Ovoz tugmasi (asosan kompyuter / planshet uchun) */}
                  <button
                    type="button"
                    onClick={() => {
                      const el = videoRef.current
                      if (!el) return
                      el.muted = !el.muted
                      setOvozsiz(el.muted)
                      if (!el.muted && el.volume === 0) {
                        el.volume = 1
                        setOvozDaraja(1)
                      }
                    }}
                    aria-label={ovozsiz ? 'Ovozni yoqish' : 'Ovozni o‘chirish'}
                    className="hidden sm:flex h-7 w-7 items-center justify-center rounded-lg bg-white/10 text-slate-200 hover:bg-white/20"
                  >
                    <Ikon nom={ovozsiz || ovozDaraja === 0 ? 'ovozsiz' : 'ovoz'} olcham={14} />
                  </button>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={tezlikniAlmashtir}
                    className="jda-bosish rounded-lg border border-white/15 bg-white/10 px-2 py-1 font-mono text-[11px] font-extrabold text-cyan-200 hover:bg-white/20"
                  >
                    {tezlik}x
                  </button>

                  <button
                    type="button"
                    onClick={toliqEkranniAlmashtir}
                    className="jda-bosish inline-flex items-center gap-1.5 rounded-lg bg-cyan-500 px-2.5 py-1 text-[11px] font-extrabold text-slate-950 shadow"
                  >
                    <Ikon
                      nom={toliqRejim ? 'kichraytirish' : mobilPortret ? 'ekranAylantir' : 'kengaytirish'}
                      olcham={14}
                    />
                    <span>{toliqRejim ? 'Chiqish' : mobilPortret ? 'Yotqizish' : 'Katta ekran'}</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {xato && (
        <div className="flex items-center justify-between gap-2 bg-rose-500/15 border-t border-rose-400/30 px-3 py-1.5 text-[11px] text-rose-200">
          <span>{xato}</span>
          <button
            type="button"
            onClick={() => havolaniOl({ saqlanganVaqt: joriyVaqt || maxSoniyaRef.current })}
            className="shrink-0 rounded-lg bg-rose-500/25 border border-rose-400/40 px-2.5 py-1 font-bold text-rose-100"
          >
            Qayta ulash
          </button>
        </div>
      )}

      {manba.manbaTuri === 'r2' && aktivQism?.startSec != null && !toliqRejim && (
        <div className="flex flex-wrap items-center justify-between gap-2 bg-cyan-500/15 border-t border-cyan-400/30 px-3 py-1.5 text-[11px] text-cyan-100">
          <div className="font-semibold">
            {aktivQism.nom ? `${aktivQism.nom} · ` : 'Usul bo‘limi · '}
            <span className="font-mono text-cyan-300">
              {vaqtChiz(aktivQism.startSec)}
              {aktivQism.endSec ? ` – ${vaqtChiz(aktivQism.endSec)}` : ''}
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                const el = videoRef.current
                if (!el) return
                qismTugadiRef.current = false
                el.currentTime = aktivQism.startSec
                el.play().catch(() => {})
              }}
              className="rounded-lg border border-cyan-300/40 bg-cyan-500/20 px-2 py-0.5 font-bold text-cyan-100"
            >
              Qism boshiga
            </button>
            <button
              type="button"
              onClick={() => {
                qismTugadiRef.current = true
                setAktivQism(null)
                videoRef.current?.play?.().catch(() => {})
              }}
              className="rounded-lg border border-white/15 bg-white/10 px-2 py-0.5 font-semibold text-slate-200"
            >
              To‘liq video
            </button>
          </div>
        </div>
      )}

      {/* Pastki ixcham boshqaruv satri (faqat oddiy/inline rejimda — to'liq ekranda 100% video ko'rinadi!) */}
      {!toliqRejim && (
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
                    ? `Nazariy hisoblagich: ${vaqtChiz(korish.maxSoniya || 0)} / ${vaqtChiz(korish.jamiSoniya || 180)} (${korish.foiz}%)`
                    : `${korish.foiz}% · Oldinga surish yopiq`}
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={toliqEkranniAlmashtir}
            className="jda-bosish inline-flex items-center gap-1.5 rounded-lg border border-cyan-400/35 bg-cyan-500/15 px-2.5 py-1 font-extrabold text-cyan-200 hover:bg-cyan-500/25"
          >
            <Ikon nom={mobilPortret ? 'ekranAylantir' : 'kengaytirish'} olcham={13} />
            <span>{mobilPortret ? 'Yotqizib ko‘rish' : 'Katta ekran (F)'}</span>
          </button>
        </div>
      )}
    </div>
  )
}
