'use client'

import { useEffect, useRef, useState } from 'react'
import Ikon from '@/components/Ikon'
import Image from 'next/image'
import uslub from './IlovaSplash.module.css'

export default function IlovaKirishAnimatsiya({ onTugadi, ovozBilan = false }) {
  const [jim, setJim] = useState(false)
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
    pleyer.muted = false
    pleyer.play().catch(async () => {
      if (!faol) return
      pleyer.muted = true
      setJim(true)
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
    <>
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
          src="/ilova/kurs/jda-italia.mp4?v=2"
          className={uslub.video}
          onVolumeChange={(e) => setJim(e.currentTarget.muted)}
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
                src="/ilova/kurs/icon-maskable-512.png?v=jda-original"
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
          <span className={uslub.nomi}><strong>JDA KIMYO</strong></span>
          <span className={uslub.shior}>bilan bir qadam oldinda bo‘ling</span>
        </span>
      )}
    </button>
    {rejim === 'video' && !chiqish && (
      <button
        type="button"
        className="jda-oq-qolsin fixed right-4 z-[111] min-h-[44px] min-w-[44px] flex items-center justify-center gap-2 rounded-full border border-white/30 bg-[#04151e]/85 px-3 text-xs font-bold text-white backdrop-blur-md"
        style={{ top: 'calc(env(safe-area-inset-top) + 16px)' }}
        aria-label={jim ? 'Ovozni yoqish' : 'Ovozni o‘chirish'}
        onClick={() => {
          const el = video.current
          if (!el) return
          el.muted = !el.muted
          setJim(el.muted)
          if (!el.muted) el.play().catch(() => { el.muted = true })
        }}
      >
        <Ikon nom={jim ? 'ovozsiz' : 'ovoz'} olcham={18} />
        {jim && 'Ovozni yoqish'}
      </button>
    )}
    </>
  )
}
