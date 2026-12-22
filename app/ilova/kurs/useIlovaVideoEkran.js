'use client'

import { useCallback, useEffect, useRef, useState } from 'react'

export function useIlovaVideoEkran({ qobiqRef, videoRef, manbaRef, oynatilmoqda, pauzada, panelniKorsatVaRejala }) {
  const [kengEkran, setKengEkran] = useState(false)
  const [cssKengEkran, setCssKengEkran] = useState(false)
  const [yotqizilganFallback, setYotqizilganFallback] = useState(false)
  const [mobilPortret, setMobilPortret] = useState(false)

  const cssKengEkranRef = useRef(false)
  const avtoLandscapeRef = useRef(false)
  const yotqizilganRef = useRef(false)
  const wakeLockRef = useRef(null)

  useEffect(() => {
    cssKengEkranRef.current = cssKengEkran
  }, [cssKengEkran])

  useEffect(() => {
    yotqizilganRef.current = yotqizilganFallback
  }, [yotqizilganFallback])

  useEffect(() => {
    const faol = Boolean(kengEkran || cssKengEkran)
    document.body.classList.toggle('jda-video-toliq', faol)
    return () => document.body.classList.remove('jda-video-toliq')
  }, [kengEkran, cssKengEkran])

  useEffect(() => {
    let bekor = false
    const boshqar = async () => {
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
          const sentinel = await navigator.wakeLock.request('screen')
          if (bekor || document.hidden) {
            sentinel.release().catch(() => {})
            return
          }
          wakeLockRef.current = sentinel
          sentinel.addEventListener?.('release', () => {
            if (wakeLockRef.current === sentinel) wakeLockRef.current = null
          })
        } catch {}
      }
    }
    boshqar()
    const onVis = () => {
      if (!bekor) boshqar()
    }
    document.addEventListener('visibilitychange', onVis)
    return () => {
      bekor = true
      document.removeEventListener('visibilitychange', onVis)
      if (wakeLockRef.current) {
        wakeLockRef.current.release().catch(() => {})
        wakeLockRef.current = null
      }
    }
  }, [oynatilmoqda, pauzada])

  useEffect(() => {
    const ekranHolatiniTekshir = () => {
      const w = window.innerWidth
      const h = window.innerHeight
      const telefonmi = Math.max(w, h) <= 960
      setMobilPortret(telefonmi && h > w)
      if (w > h) {
        if (yotqizilganRef.current) setYotqizilganFallback(false)
        if (telefonmi && manbaRef.current && !document.fullscreenElement && !cssKengEkranRef.current) {
          const el = videoRef.current
          if (!el || !el.paused) {
            avtoLandscapeRef.current = true
            setCssKengEkran(true)
            setYotqizilganFallback(false)
          }
        }
      } else if (telefonmi && avtoLandscapeRef.current && cssKengEkranRef.current && !yotqizilganRef.current) {
        avtoLandscapeRef.current = false
        setCssKengEkran(false)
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

    document.addEventListener('fullscreenchange', fsOzgardi)
    document.addEventListener('webkitfullscreenchange', fsOzgardi)
    window.addEventListener('resize', ekranHolatiniTekshir)
    window.addEventListener('orientationchange', ekranHolatiniTekshir)
    return () => {
      document.removeEventListener('fullscreenchange', fsOzgardi)
      document.removeEventListener('webkitfullscreenchange', fsOzgardi)
      window.removeEventListener('resize', ekranHolatiniTekshir)
      window.removeEventListener('orientationchange', ekranHolatiniTekshir)
      try {
        window.screen?.orientation?.unlock?.()
      } catch {}
    }
  }, [manbaRef, videoRef])

  const toliqEkrandanChiq = useCallback(async () => {
    avtoLandscapeRef.current = false
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else if (document.webkitFullscreenElement && document.webkitExitFullscreen) {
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
      typeof window !== 'undefined' && window.innerHeight > window.innerWidth && Math.max(window.innerWidth, window.innerHeight) <= 960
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
          for (let i = 0; i < 6; i += 1) {
            if (window.innerWidth > window.innerHeight) {
              landscapeBoldi = true
              break
            }
            await new Promise((r) => setTimeout(r, 75))
          }
          if (!landscapeBoldi && portretMobilmi()) {
            try {
              if (document.fullscreenElement) await document.exitFullscreen()
              else if (document.webkitFullscreenElement && document.webkitExitFullscreen) await document.webkitExitFullscreen()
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
    setCssKengEkran(true)
    setYotqizilganFallback(portretMobilmi())
    panelniKorsatVaRejala(false)
  }, [qobiqRef, toliqEkrandanChiq, panelniKorsatVaRejala])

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

  const ekranHolatiniTozala = useCallback(() => {
    avtoLandscapeRef.current = false
    setKengEkran(false)
    setCssKengEkran(false)
    setYotqizilganFallback(false)
  }, [])

  return {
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
  }
}
