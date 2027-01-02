'use client'

import { useId } from 'react'

/**
 * Telegram Mini App (/tg) uchun bir xil 3D Emerald Glass uslubidagi maxsus vektor SVG ikonkalar.
 * Barcha ikonlar 24×24 (nishonlar 36×36, ligalar 28×28) bir xil stroke geometriyaga ega.
 * UI ichida hech qanday oddiy emoji yoki SVG matn tegi ishlatilmaydi!
 */

export function TgOlovIkon({ faol = true, olcham = 18, className = '' }) {
  const gradId = useId().replace(/:/g, '')
  return (
    <svg width={olcham} height={olcham} viewBox="0 0 24 24" fill="none" aria-hidden="true" style={{ flexShrink: 0 }} className={`shrink-0 ${className}`.trim()}>
      <defs>
        <linearGradient id={gradId} x1="12" y1="2" x2="12" y2="22" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={faol ? '#fde68a' : '#cbd5e1'} />
          <stop offset="48%" stopColor={faol ? '#fb923c' : '#94a3b8'} />
          <stop offset="100%" stopColor={faol ? '#f43f5e' : '#64748b'} />
        </linearGradient>
      </defs>
      <path
        d="M12.7 2.2c.2 2.4-.7 4.4-2.2 6-.8.9-1.5 1.8-1.5 3.1a3 3 0 0 0 5.6 1.5c.3-.5.4-1.1.4-1.7 1.8 1.5 3 3.7 3 6A6 6 0 0 1 6 17c0-3 1.7-5.5 3.8-7.7 1.5-1.6 2.7-3.4 2.9-7.1Z"
        fill={`url(#${gradId})`}
        fillOpacity={faol ? 1 : 0.78}
      />
      <path
        d="M12 13.3c.7 1.1 1.6 2 1.6 3.5a2 2 0 1 1-4 0c0-1.1.8-2 1.4-2.8.3-.3.6-.5 1-.7Z"
        fill={faol ? '#fef9c3' : '#e2e8f0'}
        fillOpacity={faol ? 0.9 : 0.55}
      />
    </svg>
  )
}

export function TgTojIkon({ olcham = 20, className = '' }) {
  const gradId = useId().replace(/:/g, '')
  return (
    <svg width={olcham} height={olcham} viewBox="0 0 24 24" fill="none" aria-hidden="true" style={{ flexShrink: 0 }} className={`shrink-0 ${className}`.trim()}>
      <defs>
        <linearGradient id={gradId} x1="2" y1="4" x2="22" y2="21" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#fef9c3" />
          <stop offset="48%" stopColor="#fbbf24" />
          <stop offset="100%" stopColor="#d97706" />
        </linearGradient>
      </defs>
      <path
        d="M4.2 18.8 2.6 8.6l5.3 3.8L12 4.8l4.1 7.6 5.3-3.8-1.6 10.2a1.8 1.8 0 0 1-1.8 1.5H6a1.8 1.8 0 0 1-1.8-1.5Z"
        fill={`url(#${gradId})`}
        stroke="#fef3c7"
        strokeOpacity="0.72"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      <circle cx="12" cy="14.5" r="1.65" fill="#34f5c5" />
    </svg>
  )
}

export function TgMedalIkon({ orin = 2, olcham = 20, className = '' }) {
  const gradId = useId().replace(/:/g, '')
  const pal =
    orin === 3
      ? { a: '#fed7aa', b: '#fb923c', c: '#9a3412', dot: '#fef3c7' }
      : { a: '#f8fafc', b: '#cbd5e1', c: '#64748b', dot: '#ffffff' }
  return (
    <svg width={olcham} height={olcham} viewBox="0 0 24 24" fill="none" aria-hidden="true" style={{ flexShrink: 0 }} className={`shrink-0 ${className}`.trim()}>
      <defs>
        <linearGradient id={gradId} x1="5" y1="2" x2="19" y2="22" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={pal.a} />
          <stop offset="52%" stopColor={pal.b} />
          <stop offset="100%" stopColor={pal.c} />
        </linearGradient>
      </defs>
      <path d="M8.5 3 12 9l3.5-6" stroke={`url(#${gradId})`} strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="12" cy="14.5" r="6.4" fill={`url(#${gradId})`} fillOpacity="0.3" stroke={`url(#${gradId})`} strokeWidth="1.85" />
      <path d="m12 10.7 2.8 3.8-2.8 3.8-2.8-3.8 2.8-3.8Z" fill={`url(#${gradId})`} />
      <circle cx="12" cy="14.5" r="1.1" fill={pal.dot} fillOpacity="0.9" />
    </svg>
  )
}

export function TgChaqmoqIkon({ olcham = 18, className = '' }) {
  return (
    <svg width={olcham} height={olcham} viewBox="0 0 24 24" fill="none" aria-hidden="true" style={{ flexShrink: 0 }} className={`shrink-0 ${className}`.trim()}>
      <path
        d="M13.6 2 4.8 13.1h6L10 22l9.2-11.2h-6L13.6 2Z"
        fill="currentColor"
        fillOpacity="0.2"
        stroke="currentColor"
        strokeWidth="1.85"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export function TgOvozIkon({ yoqiq = true, olcham = 18, className = '' }) {
  return (
    <svg width={olcham} height={olcham} viewBox="0 0 24 24" fill="none" aria-hidden="true" style={{ flexShrink: 0 }} className={`shrink-0 ${className}`.trim()}>
      <path
        d="M11 5.5 6.8 9H4a1 1 0 0 0-1 1v4a1 1 0 0 0 1 1h2.8L11 18.5a.8.8 0 0 0 1.3-.6V6.1A.8.8 0 0 0 11 5.5Z"
        fill="currentColor"
        fillOpacity="0.18"
        stroke="currentColor"
        strokeWidth="1.85"
        strokeLinejoin="round"
      />
      {yoqiq ? (
        <>
          <path d="M15.8 9.2a4 4 0 0 1 0 5.6" stroke="currentColor" strokeWidth="1.85" strokeLinecap="round" />
          <path d="M18.6 6.5a7.8 7.8 0 0 1 0 11" stroke="currentColor" strokeWidth="1.85" strokeLinecap="round" />
        </>
      ) : (
        <path d="m16 9.5 5 5m0-5-5 5" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
      )}
    </svg>
  )
}

export function TgTopshiriqIkon({ tur = '', bajarildi = false, olcham = 18, className = '' }) {
  if (bajarildi) {
    return (
      <svg width={olcham} height={olcham} viewBox="0 0 24 24" fill="none" aria-hidden="true" style={{ flexShrink: 0 }} className={`shrink-0 ${className}`.trim()}>
        <circle cx="12" cy="12" r="9" fill="currentColor" fillOpacity="0.24" stroke="currentColor" strokeWidth="1.9" />
        <path d="m8.2 12.2 2.5 2.5 5.2-5.4" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    )
  }
  if (tur === 'sprint_1' || tur === 'haqiqat_1' || tur === 'bellashuv_1' || tur === 'sirli_1') {
    if (tur === 'bellashuv_1') return <TgBellashuvIkon olcham={olcham} className={className} />
    if (tur === 'haqiqat_1') return <TgTasdiqIkon olcham={olcham} className={className} />
    if (tur === 'sirli_1') return <TgKolbaIkon olcham={olcham} className={className} />
    return <TgChaqmoqIkon olcham={olcham} className={className} />
  }
  if (tur === 'arena_2lp' || tur === 'arena_4lp' || tur === 'pazl_1' || tur === 'redox_1' || tur === 'krossvord_1') {
    if (tur === 'redox_1') return <TgKolbaIkon olcham={olcham} className={className} />
    return (
      <svg width={olcham} height={olcham} viewBox="0 0 24 24" fill="none" aria-hidden="true" style={{ flexShrink: 0 }} className={`shrink-0 ${className}`.trim()}>
        <path
          d="M12 2.8 19.6 10 12 21.2 4.4 10 12 2.8Z"
          fill="currentColor"
          fillOpacity="0.2"
          stroke="currentColor"
          strokeWidth="1.85"
          strokeLinejoin="round"
        />
        <path d="M4.4 10h15.2M12 2.8 9.2 10 12 21.2 14.8 10 12 2.8Z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
      </svg>
    )
  }
  if (tur === 'ikki_oyin' || tur === 'uch_oyin' || tur === 'arena_2048_1') {
    return (
      <svg width={olcham} height={olcham} viewBox="0 0 24 24" fill="none" aria-hidden="true" style={{ flexShrink: 0 }} className={`shrink-0 ${className}`.trim()}>
        <rect x="3.5" y="3.5" width="7.2" height="7.2" rx="2" fill="currentColor" fillOpacity="0.2" stroke="currentColor" strokeWidth="1.85" />
        <rect x="13.3" y="3.5" width="7.2" height="7.2" rx="2" fill="currentColor" fillOpacity="0.12" stroke="currentColor" strokeWidth="1.85" />
        <rect x="3.5" y="13.3" width="7.2" height="7.2" rx="2" fill="currentColor" fillOpacity="0.12" stroke="currentColor" strokeWidth="1.85" />
        <rect x="13.3" y="13.3" width="7.2" height="7.2" rx="2" fill="currentColor" fillOpacity="0.2" stroke="currentColor" strokeWidth="1.85" />
      </svg>
    )
  }
  return (
    <svg width={olcham} height={olcham} viewBox="0 0 24 24" fill="none" aria-hidden="true" style={{ flexShrink: 0 }} className={`shrink-0 ${className}`.trim()}>
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.85" />
      <circle cx="12" cy="12" r="4.5" stroke="currentColor" strokeWidth="1.6" strokeOpacity="0.72" />
      <circle cx="12" cy="12" r="1.6" fill="currentColor" />
    </svg>
  )
}

export function TgProfilIkon({ olcham = 19, className = '' }) {
  return (
    <svg width={olcham} height={olcham} viewBox="0 0 24 24" fill="none" aria-hidden="true" style={{ flexShrink: 0 }} className={`shrink-0 ${className}`.trim()}>
      <circle cx="12" cy="8.2" r="3.9" fill="currentColor" fillOpacity="0.18" stroke="currentColor" strokeWidth="1.85" />
      <path d="M4.6 19.6a7.4 7.4 0 0 1 14.8 0" fill="currentColor" fillOpacity="0.12" stroke="currentColor" strokeWidth="1.85" strokeLinecap="round" />
    </svg>
  )
}

export function TgOyinIkon({ olcham = 19, className = '' }) {
  return (
    <svg width={olcham} height={olcham} viewBox="0 0 24 24" fill="none" aria-hidden="true" style={{ flexShrink: 0 }} className={`shrink-0 ${className}`.trim()}>
      <rect x="2.6" y="6.8" width="18.8" height="10.8" rx="5.2" fill="currentColor" fillOpacity="0.16" stroke="currentColor" strokeWidth="1.85" />
      <path d="M8 10v4.4M5.8 12.2h4.4" stroke="currentColor" strokeWidth="1.85" strokeLinecap="round" />
      <circle cx="15.4" cy="11" r="1.05" fill="currentColor" />
      <circle cx="17.8" cy="13.4" r="1.05" fill="currentColor" />
    </svg>
  )
}

export function TgKubokIkon({ olcham = 19, className = '' }) {
  return (
    <svg width={olcham} height={olcham} viewBox="0 0 24 24" fill="none" aria-hidden="true" style={{ flexShrink: 0 }} className={`shrink-0 ${className}`.trim()}>
      <path
        d="M7 4h10v5a5 5 0 0 1-10 0V4Z"
        fill="currentColor"
        fillOpacity="0.18"
        stroke="currentColor"
        strokeWidth="1.85"
        strokeLinejoin="round"
      />
      <path d="M7 6H4.2a2.2 2.2 0 0 0 2.6 4.4M17 6h2.8a2.2 2.2 0 0 1-2.6 4.4M12 14v4M8.5 20h7" stroke="currentColor" strokeWidth="1.85" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

export function TgTemaIkon({ yorug = false, olcham = 18, className = '' }) {
  if (yorug) {
    return (
      <svg width={olcham} height={olcham} viewBox="0 0 24 24" fill="none" aria-hidden="true" style={{ flexShrink: 0 }} className={`shrink-0 ${className}`.trim()}>
        <path
          d="M20.6 13.3A8.6 8.6 0 1 1 10.7 3.4a6.7 6.7 0 0 0 9.9 9.9Z"
          fill="currentColor"
          fillOpacity="0.16"
          stroke="currentColor"
          strokeWidth="1.85"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    )
  }
  return (
    <svg width={olcham} height={olcham} viewBox="0 0 24 24" fill="none" aria-hidden="true" style={{ flexShrink: 0 }} className={`shrink-0 ${className}`.trim()}>
      <circle cx="12" cy="12" r="4.1" fill="currentColor" fillOpacity="0.18" stroke="currentColor" strokeWidth="1.85" />
      <path d="M12 2.6v2.1M12 19.3v2.1M4.9 4.9l1.5 1.5M17.6 17.6l1.5 1.5M2.6 12h2.1M19.3 12h2.1M6.4 17.6l-1.5 1.5M19.1 4.9l-1.5 1.5" stroke="currentColor" strokeWidth="1.85" strokeLinecap="round" />
    </svg>
  )
}

export function TgKalendarIkon({ olcham = 15, className = '' }) {
  return (
    <svg width={olcham} height={olcham} viewBox="0 0 24 24" fill="none" aria-hidden="true" style={{ flexShrink: 0 }} className={`shrink-0 ${className}`.trim()}>
      <rect x="3.5" y="5" width="17" height="15.5" rx="3" fill="currentColor" fillOpacity="0.14" stroke="currentColor" strokeWidth="1.85" />
      <path d="M3.5 9.6h17M8.2 3.2v3.6M15.8 3.2v3.6" stroke="currentColor" strokeWidth="1.85" strokeLinecap="round" />
      <circle cx="12" cy="15" r="1.4" fill="currentColor" />
    </svg>
  )
}

export function TgKozIkon({ olcham = 16, className = '' }) {
  return (
    <svg width={olcham} height={olcham} viewBox="0 0 24 24" fill="none" aria-hidden="true" style={{ flexShrink: 0 }} className={`shrink-0 ${className}`.trim()}>
      <path
        d="M2.5 12S6.2 5.6 12 5.6 21.5 12 21.5 12s-3.7 6.4-9.5 6.4S2.5 12 2.5 12Z"
        fill="currentColor"
        fillOpacity="0.14"
        stroke="currentColor"
        strokeWidth="1.85"
        strokeLinejoin="round"
      />
      <circle cx="12" cy="12" r="2.7" stroke="currentColor" strokeWidth="1.85" />
    </svg>
  )
}

export function TgDostlarIkon({ olcham = 18, className = '' }) {
  return (
    <svg width={olcham} height={olcham} viewBox="0 0 24 24" fill="none" aria-hidden="true" style={{ flexShrink: 0 }} className={`shrink-0 ${className}`.trim()}>
      <circle cx="9.2" cy="8.2" r="3.4" stroke="currentColor" strokeWidth="1.85" fill="currentColor" fillOpacity="0.16" />
      <path d="M3.2 18.8a6 6 0 0 1 12 0" stroke="currentColor" strokeWidth="1.85" strokeLinecap="round" />
      <path d="M16.5 6.8a2.8 2.8 0 0 1 0 5.4" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
      <path d="M17.6 13.7a5 5 0 0 1 3.4 4.8" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
    </svg>
  )
}

export function TgSovgaIkon({ olcham = 18, className = '' }) {
  return (
    <svg width={olcham} height={olcham} viewBox="0 0 24 24" fill="none" aria-hidden="true" style={{ flexShrink: 0 }} className={`shrink-0 ${className}`.trim()}>
      <rect x="3.5" y="10" width="17" height="10.5" rx="2.5" stroke="currentColor" strokeWidth="1.85" fill="currentColor" fillOpacity="0.15" />
      <path d="M2.8 7.5A1.5 1.5 0 0 1 4.3 6h15.4a1.5 1.5 0 0 1 1.5 1.5V10H2.8V7.5Z" stroke="currentColor" strokeWidth="1.85" />
      <path d="M12 6v14.5" stroke="currentColor" strokeWidth="1.85" />
      <path d="M12 6H9.2a2.1 2.1 0 1 1 0-4.2C11.2 1.8 12 6 12 6Zm0 0h2.8a2.1 2.1 0 1 0 0-4.2C12.8 1.8 12 6 12 6Z" stroke="currentColor" strokeWidth="1.65" strokeLinejoin="round" />
    </svg>
  )
}

export function TgNusxaIkon({ nusxalandi = false, olcham = 17, className = '' }) {
  if (nusxalandi) {
    return (
      <svg width={olcham} height={olcham} viewBox="0 0 24 24" fill="none" aria-hidden="true" style={{ flexShrink: 0 }} className={`shrink-0 ${className}`.trim()}>
        <path d="m5 12.5 4.4 4.4L19 7.2" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    )
  }
  return (
    <svg width={olcham} height={olcham} viewBox="0 0 24 24" fill="none" aria-hidden="true" style={{ flexShrink: 0 }} className={`shrink-0 ${className}`.trim()}>
      <rect x="9" y="9" width="11" height="11" rx="2.5" stroke="currentColor" strokeWidth="1.85" fill="currentColor" fillOpacity="0.12" />
      <path d="M15 9V6.5A2.5 2.5 0 0 0 12.5 4h-6A2.5 2.5 0 0 0 4 6.5v6A2.5 2.5 0 0 0 6.5 15H9" stroke="currentColor" strokeWidth="1.85" strokeLinecap="round" />
    </svg>
  )
}

export function TgKolbaIkon({ olcham = 18, className = '' }) {
  return (
    <svg width={olcham} height={olcham} viewBox="0 0 24 24" fill="none" aria-hidden="true" style={{ flexShrink: 0 }} className={`shrink-0 ${className}`.trim()}>
      <path d="M9 3h6M10 3v5.4L5.2 17a3 3 0 0 0 2.7 4.3h8.2a3 3 0 0 0 2.7-4.3L14 8.4V3" stroke="currentColor" strokeWidth="1.85" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M7.6 15.2h8.8l1.6 3.1a1.2 1.2 0 0 1-1.1 1.7H7.1A1.2 1.2 0 0 1 6 18.3l1.6-3.1Z" fill="currentColor" fillOpacity="0.28" />
      <circle cx="11" cy="17.2" r="1" fill="currentColor" />
    </svg>
  )
}

export function TgNishonIkon({ kod, ochiq = false, olcham = 28, className = '' }) {
  const rang = !ochiq
    ? { a: '#64748b', b: '#475569' }
    : kod === 'olov_7'
      ? { a: '#fb923c', b: '#f43f5e' }
      : kod === 'uglerod_2048'
        ? { a: '#38bdf8', b: '#6366f1' }
        : kod === 'sprint_ustasi'
          ? { a: '#fde047', b: '#10b981' }
          : kod === 'kashfiyotchi'
            ? { a: '#a78bfa', b: '#22d3ee' }
            : kod === 'elchi'
              ? { a: '#f472b6', b: '#fbbf24' }
              : { a: '#34f5c5', b: '#0ea5e9' }

  const uniqueId = useId().replace(/:/g, '')
  const gradId = `tgNishon_${uniqueId}_${kod}`
  return (
    <svg width={olcham} height={olcham} viewBox="0 0 36 36" fill="none" aria-hidden="true" style={{ flexShrink: 0 }} className={`shrink-0 ${className}`.trim()}>
      <defs>
        <linearGradient id={gradId} x1="6" y1="4" x2="30" y2="32" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={rang.a} />
          <stop offset="100%" stopColor={rang.b} />
        </linearGradient>
      </defs>
      <path
        d="M18 3.2 29.8 10v16L18 32.8 6.2 26V10L18 3.2Z"
        fill={`url(#${gradId})`}
        fillOpacity={ochiq ? 0.28 : 0.14}
        stroke={`url(#${gradId})`}
        strokeWidth="1.9"
        strokeLinejoin="round"
      />
      {kod === 'birinchi_galaba' && (
        <path d="M18 10.5l2.4 4.8 5.2.8-3.8 3.7.9 5.2-4.7-2.5-4.7 2.5.9-5.2-3.8-3.7 5.2-.8L18 10.5Z" fill={`url(#${gradId})`} />
      )}
      {kod === 'olov_7' && (
        <g transform="translate(8.4 7.8) scale(0.8)">
          <path
            d="M12.7 2.2c.2 2.4-.7 4.4-2.2 6-.8.9-1.5 1.8-1.5 3.1a3 3 0 0 0 5.6 1.5c.3-.5.4-1.1.4-1.7 1.8 1.5 3 3.7 3 6A6 6 0 0 1 6 17c0-3 1.7-5.5 3.8-7.7 1.5-1.6 2.7-3.4 2.9-7.1Z"
            fill={`url(#${gradId})`}
          />
          <path
            d="M12 13.3c.7 1.1 1.6 2 1.6 3.5a2 2 0 1 1-4 0c0-1.1.8-2 1.4-2.8.3-.3.6-.5 1-.7Z"
            fill={ochiq ? '#fef9c3' : '#e2e8f0'}
            fillOpacity={ochiq ? 0.92 : 0.65}
          />
        </g>
      )}
      {kod === 'uglerod_2048' && (
        <>
          {/* Sof vektor uglerod (benzol/atom) halqasi — har qanday tizimda tiniq */}
          <path
            d="M18 11.4 23.7 14.7v6.6L18 24.6l-5.7-3.3v-6.6L18 11.4Z"
            stroke={`url(#${gradId})`}
            strokeWidth="1.85"
            strokeLinejoin="round"
          />
          <circle cx="18" cy="18" r="2.6" fill={`url(#${gradId})`} />
          <circle cx="18" cy="11.4" r="1.3" fill={ochiq ? '#e0f2fe' : '#94a3b8'} />
          <circle cx="23.7" cy="21.3" r="1.3" fill={ochiq ? '#e0f2fe' : '#94a3b8'} />
          <circle cx="12.3" cy="21.3" r="1.3" fill={ochiq ? '#e0f2fe' : '#94a3b8'} />
        </>
      )}
      {kod === 'sprint_ustasi' && (
        <path d="M19.5 9.2 12 19h5.2l-1 7.8L24 16.8h-5.2l.7-7.6Z" fill={`url(#${gradId})`} />
      )}
      {kod === 'kashfiyotchi' && (
        <>
          <circle cx="18" cy="18" r="6.8" stroke={`url(#${gradId})`} strokeWidth="1.75" />
          <path d="m20.8 15.2-1.8 4.4-4.4 1.8 1.8-4.4 4.4-1.8Z" fill={`url(#${gradId})`} />
        </>
      )}
      {kod === 'elchi' && (
        <>
          <circle cx="14.6" cy="15.2" r="2.6" fill={`url(#${gradId})`} />
          <circle cx="21.6" cy="15.2" r="2.6" fill={`url(#${gradId})`} fillOpacity="0.82" />
          <path d="M10.2 23.2a4.6 4.6 0 0 1 9 0M17 23.2a4.4 4.4 0 0 1 8.8 0" stroke={`url(#${gradId})`} strokeWidth="1.8" strokeLinecap="round" />
        </>
      )}
    </svg>
  )
}

export function TgYurakIkon({ faol = true, olcham = 20, className = '' }) {
  const gradId = useId().replace(/:/g, '')
  return (
    <svg width={olcham} height={olcham} viewBox="0 0 24 24" fill="none" aria-hidden="true" style={{ flexShrink: 0 }} className={`shrink-0 ${className}`.trim()}>
      <defs>
        <linearGradient id={gradId} x1="4" y1="4" x2="20" y2="21" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={faol ? '#fda4af' : '#94a3b8'} />
          <stop offset="100%" stopColor={faol ? '#e11d48' : '#475569'} />
        </linearGradient>
      </defs>
      <path
        d="M12 20.6s-7.4-4.5-9.2-8.8C1.3 8.1 3.7 4.4 7.4 4.4c2 0 3.5 1 4.6 2.6 1.1-1.6 2.6-2.6 4.6-2.6 3.7 0 6.1 3.7 4.6 7.4-1.8 4.3-9.2 8.8-9.2 8.8Z"
        fill={`url(#${gradId})`}
        fillOpacity={faol ? 1 : 0.25}
        stroke={faol ? '#fecdd3' : '#64748b'}
        strokeOpacity={faol ? 0.7 : 0.55}
        strokeWidth="1.3"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export function TgLigaIkon({ kod = 'bronza', olcham = 24, className = '' }) {
  const gradId = useId().replace(/:/g, '')
  const palitra =
    kod === 'alximik'
      ? { a: '#fef08a', b: '#c084fc', c: '#4f46e5' }
      : kod === 'zumrad'
        ? { a: '#a7f3d0', b: '#10b981', c: '#047857' }
        : kod === 'olmos'
          ? { a: '#e0f2fe', b: '#38bdf8', c: '#6366f1' }
          : kod === 'platina'
            ? { a: '#f1f5f9', b: '#2dd4bf', c: '#0d9488' }
            : kod === 'oltin'
              ? { a: '#fef9c3', b: '#fbbf24', c: '#d97706' }
              : kod === 'kumush'
                ? { a: '#f8fafc', b: '#cbd5e1', c: '#64748b' }
                : { a: '#fed7aa', b: '#fb923c', c: '#9a3412' }

  return (
    <svg width={olcham} height={olcham} viewBox="0 0 28 28" fill="none" aria-hidden="true" style={{ flexShrink: 0 }} className={`shrink-0 ${className}`.trim()}>
      <defs>
        <linearGradient id={gradId} x1="4" y1="2" x2="24" y2="26" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={palitra.a} />
          <stop offset="50%" stopColor={palitra.b} />
          <stop offset="100%" stopColor={palitra.c} />
        </linearGradient>
      </defs>
      <path
        d="M14 2.5 23.5 6v8.2c0 5.6-4.1 9.6-9.5 11.3C8.6 23.8 4.5 19.8 4.5 14.2V6L14 2.5Z"
        fill={`url(#${gradId})`}
        fillOpacity={kod === 'alximik' || kod === 'zumrad' ? '0.36' : '0.28'}
        stroke={`url(#${gradId})`}
        strokeWidth="1.9"
        strokeLinejoin="round"
      />
      {kod === 'alximik' ? (
        <>
          <path d="M14 7.2 18.8 14 14 20.8 9.2 14 14 7.2Z" stroke={`url(#${gradId})`} strokeWidth="1.6" fill={`url(#${gradId})`} fillOpacity="0.48" strokeLinejoin="round" />
          <circle cx="14" cy="14" r="2.1" fill="#fef9c3" />
          <path d="M14 4.8v1.4M14 21.8v1.4M6.6 14h1.4M20 14h1.4" stroke="#fef08a" strokeWidth="1.4" strokeLinecap="round" />
        </>
      ) : kod === 'zumrad' ? (
        <>
          <path d="M14 7.2 18.4 10.6v6.8L14 20.8 9.6 17.4v-6.8L14 7.2Z" fill={`url(#${gradId})`} fillOpacity="0.92" />
          <path d="M14 9.6 16.4 11.5v5L14 18.4l-2.4-1.9v-5L14 9.6Z" fill="#ecfdf5" fillOpacity="0.45" />
        </>
      ) : (
        <path d="m14 7.6 3.8 6.4-3.8 6.4-3.8-6.4L14 7.6Z" fill={`url(#${gradId})`} fillOpacity="0.92" />
      )}
    </svg>
  )
}

export function TgTasdiqIkon({ olcham = 20, className = '' }) {
  return (
    <svg width={olcham} height={olcham} viewBox="0 0 24 24" fill="none" aria-hidden="true" style={{ flexShrink: 0 }} className={`shrink-0 ${className}`.trim()}>
      <path d="m4.5 12.6 4.8 4.8L19.5 6.8" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

export function TgXatoIkon({ olcham = 20, className = '' }) {
  return (
    <svg width={olcham} height={olcham} viewBox="0 0 24 24" fill="none" aria-hidden="true" style={{ flexShrink: 0 }} className={`shrink-0 ${className}`.trim()}>
      <path d="M6.5 6.5 17.5 17.5m0-11L6.5 17.5" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  )
}

export function TgBellashuvIkon({ olcham = 18, className = '' }) {
  return (
    <svg width={olcham} height={olcham} viewBox="0 0 24 24" fill="none" aria-hidden="true" style={{ flexShrink: 0 }} className={`shrink-0 ${className}`.trim()}>
      {/* Kesishgan qilichlar — simmetrik va aniq */}
      <path
        d="M5 19 19 5M14.5 5H19v4.5M5.5 15l3.5 3.5"
        stroke="currentColor"
        strokeWidth="1.85"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M19 19 5 5M9.5 5H5v4.5M18.5 15 15 18.5"
        stroke="currentColor"
        strokeWidth="1.85"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export function TgSoatIkon({ olcham = 15, className = '' }) {
  return (
    <svg width={olcham} height={olcham} viewBox="0 0 24 24" fill="none" aria-hidden="true" style={{ flexShrink: 0 }} className={`shrink-0 ${className}`.trim()}>
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.85" fill="currentColor" fillOpacity="0.12" />
      <path d="M12 7v5l3.5 2" stroke="currentColor" strokeWidth="1.85" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

export function TgQulfIkon({ yopiq = true, olcham = 18, className = '' }) {
  return (
    <svg width={olcham} height={olcham} viewBox="0 0 24 24" fill="none" aria-hidden="true" style={{ flexShrink: 0 }} className={`shrink-0 ${className}`.trim()}>
      <rect x="4.5" y="10.5" width="15" height="10" rx="3" fill="currentColor" fillOpacity="0.16" stroke="currentColor" strokeWidth="1.85" />
      {yopiq ? (
        <path d="M8 10.5V7.8a4 4 0 0 1 8 0v2.7" stroke="currentColor" strokeWidth="1.85" strokeLinecap="round" />
      ) : (
        <path d="M8 10.5V7.8a4 4 0 0 1 7.6-1.7" stroke="currentColor" strokeWidth="1.85" strokeLinecap="round" />
      )}
      <circle cx="12" cy="15.5" r="1.4" fill="currentColor" />
    </svg>
  )
}

export function TgQidiruvIkon({ olcham = 18, className = '' }) {
  return (
    <svg width={olcham} height={olcham} viewBox="0 0 24 24" fill="none" aria-hidden="true" style={{ flexShrink: 0 }} className={`shrink-0 ${className}`.trim()}>
      <circle cx="11" cy="11" r="6.5" stroke="currentColor" strokeWidth="1.9" fill="currentColor" fillOpacity="0.1" />
      <path d="m16 16 4 4" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" />
    </svg>
  )
}

export function TgDostQoshIkon({ olcham = 18, className = '' }) {
  return (
    <svg width={olcham} height={olcham} viewBox="0 0 24 24" fill="none" aria-hidden="true" style={{ flexShrink: 0 }} className={`shrink-0 ${className}`.trim()}>
      <circle cx="9.5" cy="8.5" r="3.6" fill="currentColor" fillOpacity="0.16" stroke="currentColor" strokeWidth="1.85" />
      <path d="M3.2 19.5c.8-3.4 3.3-5.2 6.3-5.2s5.5 1.8 6.3 5.2" stroke="currentColor" strokeWidth="1.85" strokeLinecap="round" />
      <path d="M18.5 8.5v6m-3-3h6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  )
}

export function TgStorisIkon({ olcham = 18, className = '' }) {
  const gradId = useId().replace(/:/g, '')
  return (
    <svg width={olcham} height={olcham} viewBox="0 0 24 24" fill="none" aria-hidden="true" style={{ flexShrink: 0 }} className={`shrink-0 ${className}`.trim()}>
      <defs>
        <linearGradient id={gradId} x1="3" y1="3" x2="21" y2="21" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#10b981" />
          <stop offset="100%" stopColor="#0284c7" />
        </linearGradient>
      </defs>
      <circle
        cx="12"
        cy="12"
        r="9"
        stroke={`url(#${gradId})`}
        strokeWidth="2"
        strokeDasharray="16 4.5"
        strokeLinecap="round"
      />
      <path
        d="M12 8.2v7.6M8.2 12h7.6"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  )
}

export function TgEkranIkon({ toliq = false, olcham = 18, className = '' }) {
  return (
    <svg width={olcham} height={olcham} viewBox="0 0 24 24" fill="none" aria-hidden="true" style={{ flexShrink: 0 }} className={`shrink-0 ${className}`.trim()}>
      {toliq ? (
        <path
          d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ) : (
        <path
          d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
    </svg>
  )
}
