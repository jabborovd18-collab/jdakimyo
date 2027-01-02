// games/registry.js
// JDA Kimyo — O'yinlarning YAGONA reestri (Single Source of Truth).
//
// Yangi o'yin qo'shish uchun:
//   1. `games/<slug>/Oyin.jsx` komponentini yarating.
//   2. `ARENA_OYIN_REESTRI` massiviga 1 ta yozuv qo'shing.
//   3. `games/loaders.js` ga 1 qator dynamic import qo'shing.
//   (Ixtiyoriy: server tekshiruvi/LP qoidasi uchun `games/server-handlers.js` ga qo'shing.)
//
// Hech qanday yangi sahifa, auth, Prisma jadval yoki reyting kodi yozish shart emas!

export const OYIN_KATEGORIYALAR = [
  { id: 'hammasi', nomi: 'Barchasi' },
  { id: 'mantiq', nomi: 'Mantiq' },
  { id: 'reaksiya', nomi: 'Reaksiya' },
  { id: 'soz', nomi: 'So‘z va kashf' },
]

export const ARENA_OYIN_REESTRI = [
  {
    slug: '2048',
    legacyIndex: 0,
    adapter: 'legacy-iframe',
    nomi: 'Elementlar 2048',
    qisqaNom: '2048',
    tavsif: 'Bir xil elementlarni birlashtiring',
    kategoriya: 'mantiq',
    muqova: '/ilova/arena/cover0.webp',
    rang: '#24ecc0',
    badge: 'Mashhur',
    reytingTuri: '2048', // IlovaArena2048 maxsus jadvali
    featured: true,
    faol: true,
    tartib: 1,
  },
  {
    slug: 'formula-sprint',
    adapter: 'module',
    nomi: 'Formula Sprint',
    qisqaNom: 'Sprint',
    tavsif: '60 soniyalik tezlik o‘yini',
    kategoriya: 'reaksiya',
    muqova: '/ilova/arena/cover5.webp',
    fonRasm: '/ilova/arena/a7.webp',
    rang: '#34f5c5',
    badge: 'Yangi',
    reytingTuri: 'ball', // IlovaArenaOyinHolat (universal jadval)
    featured: false,
    faol: true,
    tartib: 2,
  },
  {
    slug: 'kimyo-haqiqat',
    adapter: 'module',
    nomi: 'Kimyo Haqiqat',
    qisqaNom: 'Haqiqat',
    tavsif: 'To‘g‘ri yoki yolg‘on',
    kategoriya: 'reaksiya',
    muqova: '/ilova/arena/cover6.webp',
    fonRasm: '/ilova/arena/a3.webp',
    rang: '#38bdf8',
    badge: 'Yangi',
    reytingTuri: 'ball',
    featured: false,
    faol: true,
    tartib: 3,
  },
  {
    slug: 'pazl',
    legacyIndex: 1,
    adapter: 'legacy-iframe',
    nomi: 'Kimyoviy pazl',
    qisqaNom: 'Pazl',
    tavsif: '50 ta rasm',
    kategoriya: 'mantiq',
    muqova: '/ilova/arena/cover1.webp',
    rang: '#44dbff',
    badge: '',
    reytingTuri: 'lp-oyin', // IlovaArenaLpJurnal (oyin = 'pazl')
    featured: false,
    faol: true,
    tartib: 4,
  },
  {
    slug: 'redox',
    legacyIndex: 2,
    adapter: 'legacy-iframe',
    nomi: 'RedOX Arena',
    qisqaNom: 'RedOX',
    tavsif: 'Tenglamani tenglang',
    kategoriya: 'reaksiya',
    muqova: '/ilova/arena/cover2.webp',
    rang: '#ffb675',
    badge: '',
    reytingTuri: 'lp-oyin',
    featured: false,
    faol: true,
    tartib: 5,
  },
  {
    slug: 'krossvord',
    legacyIndex: 3,
    adapter: 'legacy-iframe',
    nomi: 'Krossvord',
    qisqaNom: 'Krossvord',
    tavsif: '34 ta krossvord',
    kategoriya: 'soz',
    muqova: '/ilova/arena/cover3.webp',
    rang: '#c4a2ff',
    badge: '',
    reytingTuri: 'lp-oyin',
    featured: false,
    faol: true,
    tartib: 6,
  },
  {
    slug: 'sirli-element',
    legacyIndex: 4,
    adapter: 'legacy-iframe',
    nomi: 'Sirli element',
    qisqaNom: 'Sirli',
    tavsif: 'Ishoradan toping',
    kategoriya: 'soz',
    muqova: '/ilova/arena/cover4.webp',
    rang: '#50ffe2',
    badge: '',
    reytingTuri: 'lp-oyin',
    featured: false,
    faol: true,
    tartib: 7,
  },
]

export function faolOyinlar() {
  return ARENA_OYIN_REESTRI.filter((o) => o.faol !== false).sort(
    (a, b) => (a.tartib || 999) - (b.tartib || 999),
  )
}

export function oyinTop(slug) {
  const toza = String(slug || '').trim().toLowerCase()
  if (!toza) return null
  return ARENA_OYIN_REESTRI.find((o) => o.faol !== false && o.slug === toza) || null
}

export function oyinSluglarRoyxati() {
  return faolOyinlar().map((o) => o.slug)
}

export function kategoriyaBoyichaOyinlar(kategoriya = 'hammasi') {
  const kat = String(kategoriya || 'hammasi').trim().toLowerCase()
  const barchasi = faolOyinlar()
  if (!kat || kat === 'hammasi') return barchasi
  return barchasi.filter((o) => o.kategoriya === kat)
}
