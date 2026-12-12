'use client'

export const RANG_STIL = {
  toliq_togri: {
    nomi: 'To‘liq to‘g‘ri',
    qisqa: 'Yashil',
    belgi: '✓',
    nuqta: 'bg-emerald-400',
    katak: 'border-emerald-400/55 bg-emerald-500/20 text-emerald-100',
    aktiv: 'ring-2 ring-emerald-300 border-emerald-300 bg-emerald-500/35',
    badge: 'border-emerald-400/40 bg-emerald-500/15 text-emerald-200',
  },
  faqat_kalit: {
    nomi: 'Faqat kalit yozilgan',
    qisqa: 'Binafsha',
    belgi: '●',
    nuqta: 'bg-indigo-400',
    katak: 'border-indigo-400/55 bg-indigo-500/20 text-indigo-100',
    aktiv: 'ring-2 ring-indigo-300 border-indigo-300 bg-indigo-500/35',
    badge: 'border-indigo-400/40 bg-indigo-500/15 text-indigo-200',
  },
  yechim_togri_kalit_xato: {
    nomi: 'Yechim to‘g‘ri, kalit xato',
    qisqa: 'Kulrang',
    belgi: '~',
    nuqta: 'bg-slate-300',
    katak: 'border-slate-300/55 bg-slate-200/15 text-slate-100',
    aktiv: 'ring-2 ring-slate-200 border-white bg-slate-200/30',
    badge: 'border-slate-300/40 bg-slate-200/15 text-slate-100',
  },
  xato_yechilgan: {
    nomi: 'Xato yechilgan',
    qisqa: 'Sariq',
    belgi: '✕',
    nuqta: 'bg-amber-400',
    katak: 'border-amber-400/55 bg-amber-500/20 text-amber-100',
    aktiv: 'ring-2 ring-amber-300 border-amber-300 bg-amber-500/35',
    badge: 'border-amber-400/40 bg-amber-500/15 text-amber-200',
  },
  yechilmagan: {
    nomi: 'Yechilmagan',
    qisqa: 'Qizil',
    belgi: '—',
    nuqta: 'bg-rose-500',
    katak: 'border-rose-400/50 bg-rose-500/15 text-rose-100',
    aktiv: 'ring-2 ring-rose-300 border-rose-300 bg-rose-500/30',
    badge: 'border-rose-400/40 bg-rose-500/15 text-rose-200',
  },
}

export const MAX_RASM_SONI = 6
export const MAX_UMUMIY_YUKLASH_BAYT = 4 * 1024 * 1024
const MAX_BITTA_SIQILGAN_BAYT = Math.floor(3.9 * 1024 * 1024)
const MAQSAD_BET_BAYT = 640 * 1024
const MAX_KIRUVCHI_MB = 25
const MIN_RASM_OLCHAM = 200
const MAX_RASM_TOLIQ_OLCHAM = 1600

export function tarmoqXatoMatni(e, standart = 'Internet aloqasini tekshirib qayta urinib ko‘ring.') {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return 'Internet aloqasi uzilgan. Tarmoqni yoqib qayta urinib ko‘ring — rasmlar saqlanib turibdi.'
  }
  const msg = String(e?.message || '')
  if (e?.name === 'AbortError' || /abort|timeout/i.test(msg)) {
    return 'Internet juda sekin yoki server javobi kechikdi. Qayta urinib ko‘ring — rasmlar saqlanib turibdi.'
  }
  if (/failed to fetch|networkerror|network request/i.test(msg)) {
    return 'Serverga ulanib bo‘lmadi. Internet barqarorlashgach qayta urinib ko‘ring.'
  }
  return msg || standart
}

async function faylXeshHisobla(fayl) {
  try {
    if (typeof crypto !== 'undefined' && crypto.subtle && typeof fayl.arrayBuffer === 'function') {
      const buf = await fayl.arrayBuffer()
      const digest = await crypto.subtle.digest('SHA-256', buf)
      return Array.from(new Uint8Array(digest))
        .slice(0, 12)
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('')
    }
  } catch {}
  return `${fayl.name}:${fayl.size}:${fayl.lastModified || 0}`
}

export async function rasmSiqVaTekshir(aslFayl) {
  if (!aslFayl) throw new Error('Fayl tanlanmadi')
  const svgmi = /svg/i.test(aslFayl.type || '') || /\.svg$/i.test(aslFayl.name || '')
  const rasmFormatmi =
    !svgmi &&
    ((aslFayl.type && aslFayl.type.startsWith('image/')) ||
      /\.(jpe?g|png|webp|heic|heif)$/i.test(aslFayl.name || ''))
  if (!rasmFormatmi) {
    throw new Error(`${aslFayl.name}: faqat rasm (JPG, PNG, WEBP) qabul qilinadi.`)
  }
  if (aslFayl.size > MAX_KIRUVCHI_MB * 1024 * 1024) {
    throw new Error(`${aslFayl.name}: hajmi ${MAX_KIRUVCHI_MB} MB dan katta.`)
  }

  const rasmUrl = URL.createObjectURL(aslFayl)
  try {
    const img = await new Promise((resolve, reject) => {
      const el = new Image()
      el.onload = () => resolve(el)
      el.onerror = () => reject(new Error(`${aslFayl.name}: rasm buzilgan yoki formati qo‘llab-quvvatlanmaydi.`))
      el.src = rasmUrl
    })

    const w = img.naturalWidth || img.width || 0
    const h = img.naturalHeight || img.height || 0
    if (w < MIN_RASM_OLCHAM || h < MIN_RASM_OLCHAM) {
      throw new Error(`${aslFayl.name}: rasm juda kichik (${w}×${h}px) — aniq daftar sahifasini yuklang.`)
    }

    const kattaTomon = Math.max(w, h)
    const masshtab = kattaTomon > MAX_RASM_TOLIQ_OLCHAM ? MAX_RASM_TOLIQ_OLCHAM / kattaTomon : 1
    const yangiW = Math.max(1, Math.round(w * masshtab))
    const yangiH = Math.max(1, Math.round(h * masshtab))

    let yakuniyFayl = aslFayl
    const qaytaKodla = masshtab < 1 || aslFayl.size > 380 * 1024 || aslFayl.type !== 'image/jpeg'

    if (qaytaKodla && typeof document !== 'undefined') {
      const canvas = document.createElement('canvas')
      canvas.width = yangiW
      canvas.height = yangiH
      const ctx = canvas.getContext('2d')
      if (ctx) {
        ctx.fillStyle = '#ffffff'
        ctx.fillRect(0, 0, yangiW, yangiH)
        ctx.drawImage(img, 0, 0, yangiW, yangiH)
        let blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.82))
        if (blob && blob.size > MAQSAD_BET_BAYT) {
          for (const sifat of [0.7, 0.58]) {
            const kichikroq = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', sifat))
            if (kichikroq && kichikroq.size > 1024) {
              blob = kichikroq
              if (blob.size <= MAQSAD_BET_BAYT) break
            }
          }
        }
        if (blob && blob.size > 1024 && (blob.size < aslFayl.size || aslFayl.type !== 'image/jpeg' || masshtab < 1)) {
          const tozaNom = (aslFayl.name || 'daftar.jpg').replace(/\.[^.]+$/, '') + '.jpg'
          yakuniyFayl = new File([blob], tozaNom, { type: 'image/jpeg', lastModified: Date.now() })
        }
      }
    }

    if (yakuniyFayl.size > MAX_BITTA_SIQILGAN_BAYT) {
      throw new Error(`${aslFayl.name}: siqilgandan keyin ham 4 MB dan katta — sahifani yaqinroqdan rasmga oling.`)
    }

    const barmoqIzi = await faylXeshHisobla(yakuniyFayl)
    const oldKorishUrl = URL.createObjectURL(yakuniyFayl)

    return {
      fayl: yakuniyFayl,
      nomi: aslFayl.name || yakuniyFayl.name,
      hajmKb: Math.max(1, Math.round(yakuniyFayl.size / 1024)),
      kenglik: yangiW,
      balandlik: yangiH,
      oldKorishUrl,
      barmoqIzi,
    }
  } finally {
    URL.revokeObjectURL(rasmUrl)
  }
}
