// lib/ilova-krossvord.js
// Barcha 34 ta Kimyoviy krossvord uchun server-tomonlama etalon javoblar va tekshiruv.
import { SINF_KROSSVORDLAR } from '@/app/ilova/kurs/arenaKrossvordlar'

const UMUMIY_KROSSVORDLAR = [
  {
    k: 0,
    sinf: 0,
    num: 0,
    nomi: 'Kimyo olami',
    sozlar: [
      'MARGANES', 'YADRO', 'LAKMUS', 'KISLOTALI', 'FENOLFTALEIN',
      'NEYTRON', 'PROTON', 'ALYUMINIY', 'GIDROLIZ', 'IZOBAR',
      'KALIY', 'KISLOROD', 'SULFAT', 'XLORID',
    ],
  },
  {
    k: 1,
    sinf: 0,
    num: 1,
    nomi: 'Metallar va gazlar',
    sozlar: ['TEMIR', 'AZOT', 'MIS', 'XLOR'],
  },
  {
    k: 2,
    sinf: 0,
    num: 2,
    nomi: 'Elementlar',
    sozlar: ['KISLOROD', 'KUMUSH', 'MIS', 'ATOM', 'BOR'],
  },
  {
    k: 3,
    sinf: 0,
    num: 3,
    nomi: 'Kimyo alifbosi',
    sozlar: ['ALYUMINIY', 'AZOT', 'YOD', 'TEMIR', 'NEON', 'LITIY'],
  },
]

const BARCHA_KROSSVORDLAR = [
  ...UMUMIY_KROSSVORDLAR,
  ...SINF_KROSSVORDLAR.map((c, idx) => ({
    k: idx + 4,
    sinf: c.sinf,
    num: c.num,
    nomi: c.nomi,
    sozlar: c.rows.map((r) => String(r[3] || '').toUpperCase()),
  })),
]

export const KROSSVORD_SONI = BARCHA_KROSSVORDLAR.length // 34
export const KROSSVORD_MAX_YORDAM = 3

export function krossvordEtalonOl(k) {
  const idx = Number(k)
  if (!Number.isInteger(idx) || idx < 0 || idx >= BARCHA_KROSSVORDLAR.length) return null
  return BARCHA_KROSSVORDLAR[idx]
}

export function krossvordJavobTekshir(k, javoblar, hints = 0) {
  const etalon = krossvordEtalonOl(k)
  if (!etalon) return { ok: false, xato: 'Krossvord raqami noto‘g‘ri' }

  const yordam = Number(hints)
  if (!Number.isInteger(yordam) || yordam < 0 || yordam > KROSSVORD_MAX_YORDAM) {
    return { ok: false, xato: 'Yordam soni ruxsat etilgan chegaradan tashqarida' }
  }

  if (!Array.isArray(javoblar) || javoblar.length !== etalon.sozlar.length) {
    return { ok: false, xato: 'Barcha so‘zlar to‘liq yuborilishi kerak' }
  }

  for (let i = 0; i < etalon.sozlar.length; i++) {
    const kiritilgan = String(javoblar[i] ?? '').trim().toUpperCase()
    if (!/^[A-Z]+$/.test(kiritilgan) || kiritilgan !== etalon.sozlar[i]) {
      return { ok: false, xato: `${i + 1}-so‘z javobi to‘g‘ri kelmadi`, xatoIndeks: i }
    }
  }

  return { ok: true, etalon, hints: yordam }
}

export function krossvordIdAjrat(jurnalQatorlar = []) {
  const topla = new Set()
  for (const row of jurnalQatorlar) {
    const metaK = row?.meta && typeof row.meta === 'object' ? Number(row.meta.k ?? row.meta.kalit) : NaN
    if (Number.isInteger(metaK) && metaK >= 0 && metaK < KROSSVORD_SONI) {
      topla.add(metaK)
      continue
    }
    if (typeof row?.noyobKalit === 'string') {
      const m = row.noyobKalit.match(/:krossvord:(\d+)$/)
      if (m) {
        const num = Number(m[1])
        if (Number.isInteger(num) && num >= 0 && num < KROSSVORD_SONI) topla.add(num)
      }
    }
  }
  return [...topla].sort((a, b) => a - b)
}
