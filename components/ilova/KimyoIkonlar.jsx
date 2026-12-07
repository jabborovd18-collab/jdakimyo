'use client'

/**
 * JDA Kimyo Ilovasi uchun maxsus 24x24 (1.75px chiziq + nozik duoton) kimyo SVG ikonlar kutubxonasi.
 */
export default function KimyoIkon({
  nom = 'atom',
  olcham = 24,
  className = '',
  duoton = true,
}) {
  const props = {
    width: olcham,
    height: olcham,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.75,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
    className: `shrink-0 ${className}`.trim(),
    'aria-hidden': 'true',
  }

  switch (nom) {
    case 'kolba':
    case 'markaz':
      return (
        <svg {...props}>
          {duoton && (
            <path d="M7.4 15.2h9.2l2.1 3.5a1.5 1.5 0 0 1-1.3 2.3H6.6a1.5 1.5 0 0 1-1.3-2.3l2.1-3.5Z" fill="currentColor" fillOpacity="0.16" stroke="none" />
          )}
          <path d="M9 3h6M10 3v5.4L5.3 16.7A2 2 0 0 0 7 19.7h10a2 2 0 0 0 1.7-3L14 8.4V3" />
          <path d="M7.5 14.5h9" />
        </svg>
      )

    case 'probirka':
    case 'masala':
      return (
        <svg {...props}>
          {duoton && (
            <path d="M8.5 12h7v5.5a3.5 3.5 0 0 1-7 0V12Z" fill="currentColor" fillOpacity="0.16" stroke="none" />
          )}
          <path d="M7.5 3h9M8.5 3v14.5a3.5 3.5 0 0 0 7 0V3M8.5 12h7M11.5 15h.01" />
        </svg>
      )

    case 'molekula':
    case 'kurslar':
      return (
        <svg {...props}>
          {duoton && (
            <polygon points="12,5.2 17.8,8.6 17.8,15.4 12,18.8 6.2,15.4 6.2,8.6" fill="currentColor" fillOpacity="0.14" stroke="none" />
          )}
          <polygon points="12,4.5 18.2,8.1 18.2,15.9 12,19.5 5.8,15.9 5.8,8.1" />
          <circle cx="12" cy="12" r="2.2" />
          <path d="M12 4.5v5.3M18.2 15.9l-4.4-2.6M5.8 15.9l4.4-2.6" />
        </svg>
      )

    case 'atom':
    case 'test':
      return (
        <svg {...props}>
          {duoton && <circle cx="12" cy="12" r="3" fill="currentColor" fillOpacity="0.22" stroke="none" />}
          <circle cx="12" cy="12" r="1.8" />
          <ellipse cx="12" cy="12" rx="9" ry="3.8" transform="rotate(35 12 12)" />
          <ellipse cx="12" cy="12" rx="9" ry="3.8" transform="rotate(-35 12 12)" />
        </svg>
      )

    case 'daftar':
    case 'qollanma':
      return (
        <svg {...props}>
          {duoton && <rect x="6" y="4" width="13" height="16" rx="2" fill="currentColor" fillOpacity="0.12" stroke="none" />}
          <rect x="5.5" y="3.5" width="13" height="17" rx="2" />
          <path d="M9 3.5v17M12 8.5h3.5M12 12h3.5M12 15.5h2" />
        </svg>
      )

    case 'video':
      return (
        <svg {...props}>
          {duoton && <rect x="3.5" y="5.5" width="17" height="13" rx="3" fill="currentColor" fillOpacity="0.12" stroke="none" />}
          <rect x="3.5" y="5.5" width="17" height="13" rx="3" />
          <polygon points="10.2,9.2 15.6,12 10.2,14.8" fill="currentColor" fillOpacity="0.28" />
        </svg>
      )

    case 'duel':
      return (
        <svg {...props}>
          {duoton && <circle cx="12" cy="12" r="7.5" fill="currentColor" fillOpacity="0.12" stroke="none" />}
          <path d="M14.5 5.5 19 4l-1.5 4.5L9.5 16.5l-2-2 7-9ZM9.5 5.5 5 4l1.5 4.5 8 8 2-2-7-9ZM6 18l-2 2M18 18l2 2" />
        </svg>
      )

    case 'tarozi':
    case 'reyting':
      return (
        <svg {...props}>
          {duoton && <path d="M4.5 18.5h15V10h-15v8.5Z" fill="currentColor" fillOpacity="0.1" stroke="none" />}
          <path d="M12 4v15M8 19h8M5.5 8.5h13M5.5 8.5 3.5 14h4l-2-5.5ZM18.5 8.5 16.5 14h4l-2-5.5Z" />
        </svg>
      )

    case 'kristall':
    case 'oltin':
      return (
        <svg {...props}>
          {duoton && <polygon points="12,3 19,9 12,21 5,9" fill="currentColor" fillOpacity="0.16" stroke="none" />}
          <polygon points="12,3 19,9 12,21 5,9" />
          <path d="M5 9h14M12 3l-2.8 6L12 21l2.8-12L12 3Z" />
        </svg>
      )

    case 'audio':
      return (
        <svg {...props}>
          {duoton && <path d="M4.5 13.5a7.5 7.5 0 0 1 15 0" fill="currentColor" fillOpacity="0.1" stroke="none" />}
          <path d="M4 14v-2a8 8 0 0 1 16 0v2" />
          <rect x="4" y="13.5" width="3.5" height="6" rx="1.5" />
          <rect x="16.5" y="13.5" width="3.5" height="6" rx="1.5" />
        </svg>
      )

    case 'davriy':
      return (
        <svg {...props}>
          {duoton && <rect x="4" y="4" width="16" height="16" rx="2.5" fill="currentColor" fillOpacity="0.12" stroke="none" />}
          <rect x="4" y="4" width="16" height="16" rx="2.5" />
          <path d="M7.5 8.5h2M9.5 14.5h5M12 9.5v5M14.5 12h2" />
        </svg>
      )

    case 'katalizator':
    case 'elektron':
      return (
        <svg {...props}>
          {duoton && <polygon points="13,3 6,13.5 11.5,13.5 10.5,21 18,10.5 12.5,10.5" fill="currentColor" fillOpacity="0.16" stroke="none" />}
          <polygon points="13,3 6,13.5 11.5,13.5 10.5,21 18,10.5 12.5,10.5" />
        </svg>
      )

    case 'profil':
    default:
      return (
        <svg {...props}>
          {duoton && <circle cx="12" cy="8.5" r="3.5" fill="currentColor" fillOpacity="0.16" stroke="none" />}
          <circle cx="12" cy="8.5" r="3.5" />
          <path d="M5.5 19.5a6.5 6.5 0 0 1 13 0" />
        </svg>
      )
  }
}
