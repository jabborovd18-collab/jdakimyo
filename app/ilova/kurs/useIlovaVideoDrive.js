'use client'

import { useEffect } from 'react'

export function useIlovaVideoDrive({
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
}) {
  // K-18 & J-11: Google Drive timer — faqat foydalanuvchi tasdiqlaganidan keyin va faollik nazorati bilan
  useEffect(() => {
    if (!oynatilmoqda || manba?.manbaTuri !== 'gdrive' || !qulflanganRejim || !driveFaolBoshlandi) {
      return undefined
    }
    const maqsadJami = Math.max(Number(video?.davomiylikSoniya) || 0, jamiSoniyaRef.current || 0, 180)
    let oxirgiSync = Date.now()
    const faollikYangila = () => {
      oxirgiFaollikMsRef.current = Date.now()
      setDriveNofaolToxtadi(false)
    }
    window.addEventListener('pointerdown', faollikYangila, { passive: true })
    window.addEventListener('keydown', faollikYangila)
    window.addEventListener('blur', faollikYangila)

    const timer = setInterval(() => {
      if (document.hidden || tugallandiRef.current) return
      if (Date.now() - oxirgiFaollikMsRef.current > 240000) {
        setDriveNofaolToxtadi(true)
        return
      }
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
        progressYubor({ joriySoniya: driveSoniyaRef.current, jamiSoniya: maqsadJami, tugadi: yetdi })
      }
    }, 1000)

    const tugallandiHolatRef = tugallandiRef
    const soniyaHolatRef = driveSoniyaRef
    return () => {
      clearInterval(timer)
      window.removeEventListener('pointerdown', faollikYangila)
      window.removeEventListener('keydown', faollikYangila)
      window.removeEventListener('blur', faollikYangila)
      if (!tugallandiHolatRef.current && soniyaHolatRef.current > 0) {
        progressYubor({ joriySoniya: soniyaHolatRef.current, jamiSoniya: maqsadJami, tugadi: false })
      }
    }
  }, [
    oynatilmoqda,
    manba?.manbaTuri,
    qulflanganRejim,
    driveFaolBoshlandi,
    video?.davomiylikSoniya,
    jamiSoniyaRef,
    oxirgiFaollikMsRef,
    tugallandiRef,
    driveSoniyaRef,
    setDriveNofaolToxtadi,
    setKorish,
    progressYubor,
  ])

  useEffect(() => {
    if (!oynatilmoqda || manba?.manbaTuri !== 'r2') return undefined
    const klaviatura = (e) => {
      const tag = e.target?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || e.target?.isContentEditable) return
      const kalit = String(e.key || '')
      if (kalit === 'Escape' && (cssKengEkranRef.current || document.fullscreenElement)) {
        e.preventDefault()
        toliqEkrandanChiq()
      } else if (kalit === ' ' || kalit.toLowerCase() === 'k') {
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
      } else if (kalit === 'ArrowUp' || kalit === 'ArrowDown') {
        e.preventDefault()
        const el = videoRef.current
        if (el) {
          const d = kalit === 'ArrowUp' ? 0.1 : -0.1
          const yangi = Math.max(0, Math.min(1, Math.round(((el.volume || 1) + d) * 10) / 10))
          el.volume = yangi
          if (yangi > 0) el.muted = false
          setOvozDaraja(yangi)
          setOvozsiz(yangi === 0)
        }
      }
    }
    window.addEventListener('keydown', klaviatura)
    return () => window.removeEventListener('keydown', klaviatura)
  }, [
    oynatilmoqda,
    manba?.manbaTuri,
    cssKengEkranRef,
    videoRef,
    setOvozsiz,
    setOvozDaraja,
    ijroniAlmashtir,
    vaqtniOzgartir,
    toliqEkranniAlmashtir,
    toliqEkrandanChiq,
  ])
}
