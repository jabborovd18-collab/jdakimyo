'use client'

/**
 * Maketdagi 3D shaffof shisha/kristall uslubiga mos ko'p qatlamli SVG illyustratsiyalar
 * (kubok, duel qilichlari, atom, kristall, formula plitasi va masala kalkulyatori).
 */

export function Kubok3D({ olcham = 48, className = '' }) {
  return (
    <svg
      width={olcham}
      height={olcham}
      viewBox="0 0 64 64"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="kubokBody" x1="16" y1="10" x2="48" y2="50" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#6ee7b7" />
          <stop offset="48%" stopColor="#10b981" />
          <stop offset="100%" stopColor="#047857" />
        </linearGradient>
        <linearGradient id="kubokRim" x1="18" y1="10" x2="46" y2="18" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#ecfdf5" />
          <stop offset="100%" stopColor="#34d399" />
        </linearGradient>
        <radialGradient id="kubokGlow" cx="50%" cy="40%" r="50%">
          <stop offset="0%" stopColor="#34d399" stopOpacity="0.45" />
          <stop offset="100%" stopColor="#10b981" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx="32" cy="30" r="26" fill="url(#kubokGlow)" />
      {/* Tutqichlar */}
      <path d="M18 16h-5c-2.5 0-4 2-3.5 5 .8 5 4.2 8.5 9.5 9.5" stroke="#34d399" strokeWidth="3.2" strokeLinecap="round" />
      <path d="M46 16h5c2.5 0 4 2 3.5 5-.8 5-4.2 8.5-9.5 9.5" stroke="#059669" strokeWidth="3.2" strokeLinecap="round" />
      {/* Kosa */}
      <path
        d="M17 12h30l-2.5 14.5C43 34 38 38.5 32 39.5c-6-1-11-5.5-12.5-13L17 12Z"
        fill="url(#kubokBody)"
        stroke="url(#kubokRim)"
        strokeWidth="1.5"
      />
      {/* Shisha yaltirashi */}
      <path d="M22 15l1.5 11c.8 4.2 2.8 7 5.5 8.5" stroke="#d1fae5" strokeOpacity="0.65" strokeWidth="2.4" strokeLinecap="round" />
      <ellipse cx="32" cy="12" rx="15" ry="2.8" fill="url(#kubokRim)" fillOpacity="0.45" />
      {/* Oyoq va taglik */}
      <rect x="29" y="38.5" width="6" height="9" rx="2" fill="#059669" />
      <path d="M21 48c0-1.5 1.2-2.5 2.8-2.5h16.4c1.6 0 2.8 1 2.8 2.5v3.5H21V48Z" fill="url(#kubokBody)" stroke="#6ee7b7" strokeOpacity="0.5" />
      <path d="M18 51.5h28a2 2 0 0 1 2 2v1.5H16v-1.5a2 2 0 0 1 2-2Z" fill="#065f46" />
    </svg>
  )
}

export function DuelQilich3D({ olcham = 48, className = '' }) {
  return (
    <svg
      width={olcham}
      height={olcham}
      viewBox="0 0 64 64"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="bladeA" x1="10" y1="10" x2="48" y2="48" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#e0f2fe" />
          <stop offset="55%" stopColor="#38bdf8" />
          <stop offset="100%" stopColor="#0284c7" />
        </linearGradient>
        <linearGradient id="bladeB" x1="54" y1="10" x2="16" y2="48" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#d1fae5" />
          <stop offset="55%" stopColor="#34d399" />
          <stop offset="100%" stopColor="#059669" />
        </linearGradient>
        <radialGradient id="duelGlow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.35" />
          <stop offset="100%" stopColor="#38bdf8" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx="32" cy="32" r="26" fill="url(#duelGlow)" />
      {/* Birinchi qilich */}
      <path d="M13 11l6 2 24 24-4 4-24-24-2-6Z" fill="url(#bladeA)" stroke="#bae6fd" strokeWidth="1.2" />
      <path d="M36 42l8-8 3 3-8 8-3-3Z" fill="#0369a1" />
      <path d="M43 43l7 7" stroke="#38bdf8" strokeWidth="4" strokeLinecap="round" />
      <circle cx="51" cy="51" r="2.8" fill="#bae6fd" />
      {/* Ikkinchi qilich */}
      <path d="M51 11l-6 2-24 24 4 4 24-24 2-6Z" fill="url(#bladeB)" stroke="#a7f3d0" strokeWidth="1.2" />
      <path d="M28 42l-8-8-3 3 8 8 3-3Z" fill="#047857" />
      <path d="M21 43l-7 7" stroke="#34d399" strokeWidth="4" strokeLinecap="round" />
      <circle cx="13" cy="51" r="2.8" fill="#a7f3d0" />
    </svg>
  )
}

export function Atom3D({ olcham = 46, rang = 'emerald', className = '' }) {
  const c1 = rang === 'violet' ? '#c4b5fd' : '#a7f3d0'
  const c2 = rang === 'violet' ? '#7c3aed' : '#10b981'
  const core = rang === 'violet' ? '#a855f7' : '#34d399'
  const gradId = `atomCore_${rang}`
  return (
    <svg width={olcham} height={olcham} viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      <defs>
        <radialGradient id={gradId} cx="35%" cy="30%" r="65%">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="45%" stopColor={c1} />
          <stop offset="100%" stopColor={c2} />
        </radialGradient>
      </defs>
      <ellipse cx="32" cy="32" rx="23" ry="9" transform="rotate(30 32 32)" stroke={c1} strokeWidth="2.2" strokeOpacity="0.85" />
      <ellipse cx="32" cy="32" rx="23" ry="9" transform="rotate(-30 32 32)" stroke={c2} strokeWidth="2.2" strokeOpacity="0.9" />
      <ellipse cx="32" cy="32" rx="23" ry="9" transform="rotate(90 32 32)" stroke={c1} strokeWidth="1.8" strokeOpacity="0.7" />
      <circle cx="32" cy="32" r="7.5" fill={`url(#${gradId})`} />
      <circle cx="51" cy="21" r="3" fill={core} />
      <circle cx="13" cy="43" r="3" fill={c1} />
      <circle cx="32" cy="9" r="2.8" fill="#ffffff" fillOpacity="0.9" />
    </svg>
  )
}

export function Kristall3D({ olcham = 46, className = '' }) {
  return (
    <svg width={olcham} height={olcham} viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="krisMain" x1="20" y1="8" x2="44" y2="56" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#e0f2fe" />
          <stop offset="50%" stopColor="#38bdf8" />
          <stop offset="100%" stopColor="#0284c7" />
        </linearGradient>
        <linearGradient id="krisSide" x1="10" y1="20" x2="32" y2="56" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#a7f3d0" />
          <stop offset="100%" stopColor="#0d9488" />
        </linearGradient>
      </defs>
      <polygon points="32,7 43,20 40,52 24,52 21,20" fill="url(#krisMain)" stroke="#e0f2fe" strokeWidth="1.2" />
      <polygon points="15,24 23,19 25,52 13,49" fill="url(#krisSide)" fillOpacity="0.9" stroke="#ccfbf1" strokeWidth="1" />
      <polygon points="49,26 42,21 39,52 50,49" fill="#0ea5e9" fillOpacity="0.72" stroke="#bae6fd" strokeWidth="1" />
      <line x1="32" y1="7" x2="32" y2="52" stroke="#ffffff" strokeOpacity="0.45" strokeWidth="1.2" />
    </svg>
  )
}

export function Masala3D({ olcham = 46, className = '' }) {
  return (
    <svg width={olcham} height={olcham} viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="masalaGlass" x1="14" y1="10" x2="50" y2="54" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#fde68a" />
          <stop offset="55%" stopColor="#f59e0b" />
          <stop offset="100%" stopColor="#b45309" />
        </linearGradient>
      </defs>
      <rect x="13" y="10" width="38" height="44" rx="10" fill="url(#masalaGlass)" stroke="#fef3c7" strokeWidth="1.4" />
      <rect x="19" y="16" width="26" height="10" rx="4" fill="#0f172a" fillOpacity="0.72" />
      <text x="32" y="23.5" textAnchor="middle" fill="#fde68a" fontSize="8" fontWeight="800" fontFamily="monospace">
        n=m/M
      </text>
      <circle cx="22" cy="34" r="3" fill="#fef3c7" />
      <circle cx="32" cy="34" r="3" fill="#fef3c7" />
      <circle cx="42" cy="34" r="3" fill="#fef3c7" />
      <circle cx="22" cy="44" r="3" fill="#fef3c7" />
      <circle cx="32" cy="44" r="3" fill="#fef3c7" />
      <rect x="39" y="41" width="6" height="6" rx="2" fill="#065f46" />
    </svg>
  )
}
