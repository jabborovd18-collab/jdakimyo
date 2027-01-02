'use client'

import { useEffect, useRef, useState } from 'react'

function boshHarflar(ism = '') {
  const toza = String(ism || '')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .trim()
  const q = toza.split(/\s+/).filter(Boolean)
  if (!q.length) return 'J'
  if (q.length === 1) return Array.from(q[0]).slice(0, 2).join('').toUpperCase()
  const a = Array.from(q[0])[0] || ''
  const b = Array.from(q[1])[0] || ''
  return `${a}${b}`.toUpperCase() || 'J'
}

/**
 * Siniq yoki sekin tashqi avatarlarni (Google / Blob / Telegram) hech qachon bo‘sh doira
 * yoki siniq ikonka qilmaydigan, avtomatik zumrad bosh harflarga o‘tkazuvchi komponent.
 */
export default function TgAvatar({ src = null, ism = '', className = '', alt = '' }) {
  const [xato, setXato] = useState(false)
  const [yuklandi, setYuklandi] = useState(false)
  const imgRef = useRef(null)

  useEffect(() => {
    setXato(false)
    setYuklandi(false)
    const el = imgRef.current
    if (el && el.complete) {
      if (el.naturalWidth > 0) setYuklandi(true)
      else setXato(true)
    }
  }, [src])

  const korsat = Boolean(src && !xato && /^https?:\/\//i.test(String(src)))
  return (
    <div className={className} style={{ position: 'relative' }}>
      <span aria-hidden={korsat && yuklandi} style={{ opacity: korsat && yuklandi ? 0 : 1 }}>
        {boshHarflar(ism)}
      </span>
      {korsat && (
        <img
          ref={imgRef}
          src={src}
          alt={alt}
          loading="lazy"
          referrerPolicy="no-referrer"
          onLoad={() => setYuklandi(true)}
          onError={() => setXato(true)}
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            display: 'block',
            opacity: yuklandi ? 1 : 0,
            transition: 'opacity 180ms ease',
          }}
        />
      )}
    </div>
  )
}
