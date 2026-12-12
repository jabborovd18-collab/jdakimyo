'use client'

import { useEffect, useRef, useState } from 'react'
import Image from 'next/image'
import uslub from './IlovaSplash.module.css'

export default function IlovaKirishAnimatsiya({ onTugadi, ovozBilan = false }) {
  const [chiqish, setChiqish] = useState(false)
  const tugma = useRef(null)
  const video = useRef(null)
  const [rejim, setRejim] = useState(() =>
    !ovozBilan && window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'sokin' : 'kutish'
  )

  useEffect(() => {
    const oldingi = document.activeElement
    tugma.current?.focus({ preventScroll: true })
    return () => {
      oldingi?.focus?.({ preventScroll: true })
    }
  }, [])

  useEffect(() => {
    if (rejim === 'kutish') {
      const kutish = setTimeout(() => setRejim('zaxira'), 1400)
      return () => clearTimeout(kutish)
    }
    // Video oqimi uzilsa ham o‘quvchi kirish ekranida qolib ketmasin.
    const muddat = { sokin: 1250, zaxira: 4550, video: 10000 }
    const taymer = setTimeout(() => setChiqish(true), muddat[rejim])
    return () => clearTimeout(taymer)
  }, [rejim])

  useEffect(() => {
    const pleyer = video.current
    if (!pleyer) return
    let faol = true
    pleyer.play().catch(async () => {
      if (!faol) return
      pleyer.muted = true
      try {
        await pleyer.play()
      } catch {
        if (faol) setRejim('zaxira')
      }
    })
    return () => {
      faol = false
      pleyer.pause()
    }
  }, [])

  useEffect(() => {
    if (!chiqish) return
    const taymer = setTimeout(onTugadi, 450)
    return () => clearTimeout(taymer)
  }, [chiqish, onTugadi])

  return (
    <button
      type="button"
      ref={tugma}
      className={uslub.splash}
      data-chiqish={chiqish}
      data-rejim={rejim}
      aria-label="JDA KIMYO bilan bir qadam oldinda bo‘ling. Kirishni o‘tkazib yuborish"
      onClick={onTugadi}
      onKeyDown={(e) => {
        if (e.key === 'Escape') onTugadi()
      }}
    >
      {rejim === 'kutish' || rejim === 'video' ? (
        <video
          ref={video}
          aria-hidden="true"
          src="/ilova/kurs/jda-italia.mp4"
          className={uslub.video}
          muted={!ovozBilan}
          playsInline
          disablePictureInPicture
          onPlaying={() => setRejim('video')}
          onEnded={() => setChiqish(true)}
          onError={() => setRejim('zaxira')}
        />
      ) : (
        <span className={uslub.markaz}>
          <span className={uslub.yadro} aria-hidden="true">
            <span className={uslub.shar}>
              <Image
                src="/ilova/kurs/rasmlar/jda-atom.webp"
                width={168}
                height={168}
                alt=""
                unoptimized
                loading="eager"
                fetchPriority="high"
                className={uslub.atom}
              />
            </span>
          </span>
          <span className={uslub.nomi}><strong>JDA KIMYO</strong> bilan</span>
          <span className={uslub.shior}>bir qadam oldinda bo‘ling</span>
        </span>
      )}
    </button>
  )
}
