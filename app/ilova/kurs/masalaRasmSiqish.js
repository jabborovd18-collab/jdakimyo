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

export function masalaYoriq(status, sabab, amal = 'yuborish', tur = '') {
  if (status === 401) return 'Kirish muddati tugadi. Asl rasmlarni saqlab, hisobingizga qayta kiring.'
  if (status === 403 && tur === 'URINISH') return 'Bu masala yechimi uchinchi urinishdan keyin ochiladi.'
  if (status === 403) {
    const matn = String(sabab || '')
    if (/video|PDF/i.test(matn)) return 'Darsga qayting. Avval videoni ko‘ring va PDF qo‘llanmani o‘qing.'
    if (/oldingi/i.test(matn)) return 'Darslar yo‘lagiga qaytib, oldingi majburiy darsni yakunlang.'
    if (/daftar|urinib/i.test(matn)) return 'Avval shu masalaning yechimini daftarga yozib, rasmini tekshirtiring.'
    if (/obuna|sinov/i.test(matn)) return 'Profilingizda kursga kirish muddatini tekshiring. Kerak bo‘lsa, ustozga murojaat qiling.'
    return 'Bu to‘plamga kirish yopiq. Darsga qayting yoki ustozga murojaat qiling.'
  }
  if (status === 404 && amal === 'yechim') return 'Tayyor yechim topilmadi. Masala raqamini ustozga yuboring.'
  if (status === 404) return 'To‘plam topilmadi. Darslar yo‘lagiga qaytib, to‘plamni qayta tanlang.'
  if (status === 413) return 'Jami hajm 4 MB dan oshdi. Bir necha betni olib tashlang va ularni alohida yuboring.'
  if (status === 429) return /7 soniya/.test(sabab || '') ? 'Oldingi tekshiruv hozirgina tugadi. 7 soniya kuting.' : 'Urinishlar ko‘paydi. Biroz kutib, yana urinib ko‘ring.'
  if (status === 422) return tur === 'boshqa_toplam'
    ? 'Masala raqamlari mos kelmadi. Dars va to‘plamni tekshiring yoki mos sahifani tanlang.'
    : 'Yechimni o‘qib bo‘lmadi. Raqamlar va yozuvlar to‘liq ko‘rinadigan qilib, yorug‘ joyda qayta suratga oling.'
  if (status === 409) {
    if (tur === 'KALIT') return 'Javoblar yangilandi. Ustozdan daftaringizni qayta tekshirishni so‘rang.'
    if (tur === 'YANGILANDI') return 'Daftar holati o‘zgardi. Yangilangan natijani tekshiring.'
    if (tur === 'NAVBAT') return 'Oldingi sahifalar navbatda. Natija chiqqach, faqat yangi sahifalarni yuboring.'
    if (/avval tekshirilgan|bir xil rasm/i.test(sabab || '')) return 'Bu sahifa avval yuborilgan. Natijani ko‘ring yoki yangi surat tanlang.'
    return 'Boshqa tekshiruv hali tugamadi. Holatni tekshiring va natija chiqquncha qayta yubormang.'
  }
  if (amal === 'ochish') return 'To‘plam ochilmadi. Aloqani tekshirib, «Yangilash»ni bosing. Takrorlansa, dars nomini ustozga yuboring.'
  if (amal === 'yechim') return 'Yechim ochilmadi. Holatni yangilab, shu masalani qayta tanlang.'
  if (amal === 'qayta') return 'Qayta boshlash tasdiqlanmadi. Avval joriy natijani tekshiring.'
  if (status === 400) return 'Rasmni qabul qilib bo‘lmadi. Sahifani JPG yoki PNG ko‘rinishida qayta tanlang.'
  return 'Daftar qabul qilingani tasdiqlanmadi. Rasmlar shu oynada qoldi. Avval holatni tekshiring.'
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

function yonTomon(p,w,h) {
  const rows = new Float64Array(h)
  const gray = i => p[i * 4 + 1]
  const ink=new Uint8Array(w*h); let count = 0
  for (let y=6;y<h-6;y++) for (let x=6;x<w-6;x++) {
    const i=y*w+x
    if (gray(i)>155 || gray(i)+25 > Math.min(gray(i-5),gray(i+5),gray(i-5*w),gray(i+5*w))) continue
    count++;ink[i]=1
    rows[y]++
  }
  let dx=0,dy=0
  for(let y=4;y<h-4;y++) for(let x=4;x<w-4;x++){
    const i=y*w+x
    if(!ink[i]) continue
    for(let d=7;d<=18;d++) for(let j=-3;j<=3;j++) {
      if(x+d<w) dx+=ink[i+d+j*w]
      if(y+d<h) dy+=ink[i+d*w+j]
    }
  }
  // Yonboshlagan satrlar va raqamlar yig‘ilgan chet aniq bo‘lsagina buramiz.
  if (count < 320 || dy < dx * 1.28 || !dy) return 0
  const markaz = rows.reduce((s,v,i)=>s+i*v,0)/(count*h)
  return markaz < 0.43 ? 270 : markaz > 0.57 ? 90 : 0
}

function daftarBurchagi(img,w,h) {
  try {
    const c = document.createElement('canvas')
    const scale = Math.min(1,450 / Math.max(w,h))
    c.width = Math.round(w*scale)
    c.height = Math.round(h*scale)
    const ctx = c.getContext('2d')
    ctx.drawImage(img,0,0,c.width,c.height)
    return yonTomon(ctx.getImageData(0,0,c.width,c.height).data,c.width,c.height)
  } catch { return 0 }
}

export async function rasmSiqVaTekshir(aslFayl, burish = null) {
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

    const burchak = burish ?? daftarBurchagi(img,w,h)
    const yon = burchak === 90 || burchak === 270
    let yakuniyFayl = aslFayl
    const qaytaKodla = burchak !== 0 || masshtab < 1 || aslFayl.size > 380 * 1024 || aslFayl.type !== 'image/jpeg'

    if (qaytaKodla && typeof document !== 'undefined') {
      const canvas = document.createElement('canvas')
      try {
        canvas.width = yon ? yangiH : yangiW
        canvas.height = yon ? yangiW : yangiH
        const ctx = canvas.getContext('2d')
        if (ctx) {
          ctx.translate(canvas.width / 2, canvas.height / 2)
          ctx.rotate(burchak * Math.PI / 180)
          ctx.translate(-yangiW / 2, -yangiH / 2)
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
          if (blob && blob.size > MAQSAD_BET_BAYT && Math.max(yangiW, yangiH) > 1280) {
            const kichScale = 1280 / Math.max(yangiW, yangiH)
            const kW = Math.max(1, Math.round(yangiW * kichScale))
            const kH = Math.max(1, Math.round(yangiH * kichScale))
            canvas.width = yon ? kH : kW
            canvas.height = yon ? kW : kH
            const ctx2 = canvas.getContext('2d')
            if (ctx2) {
              ctx2.translate(canvas.width / 2, canvas.height / 2)
              ctx2.rotate(burchak * Math.PI / 180)
              ctx2.translate(-kW / 2, -kH / 2)
              ctx2.fillStyle = '#ffffff'
              ctx2.fillRect(0, 0, kW, kH)
              ctx2.drawImage(img, 0, 0, kW, kH)
              const kichBlob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.52))
              if (kichBlob && kichBlob.size > 1024 && kichBlob.size < blob.size) {
                blob = kichBlob
              }
            }
          }
          if (blob && blob.size > 1024 && (burchak || blob.size < aslFayl.size || aslFayl.type !== 'image/jpeg' || masshtab < 1)) {
            const tozaNom = (aslFayl.name || 'daftar.jpg').replace(/\.[^.]+$/, '') + '.jpg'
            yakuniyFayl = new File([blob], tozaNom, { type: 'image/jpeg', lastModified: Date.now() })
          }
        }
      } finally {
        canvas.width = 0
        canvas.height = 0
      }
    }

    if (burchak && yakuniyFayl === aslFayl) throw new Error("Rasmni burib bo‘lmadi")
    if (yakuniyFayl.size > MAX_BITTA_SIQILGAN_BAYT) {
      throw new Error(`${aslFayl.name}: siqilgandan keyin ham 4 MB dan katta — sahifani yaqinroqdan rasmga oling.`)
    }

    const barmoqIzi = await faylXeshHisobla(yakuniyFayl)
    const oldKorishUrl = URL.createObjectURL(yakuniyFayl)

    return {
      fayl: yakuniyFayl,
      nomi: aslFayl.name || yakuniyFayl.name,
      hajmKb: Math.max(1, Math.round(yakuniyFayl.size / 1024)),
      aslFayl, burchak,
      kenglik: yon ? yangiH : yangiW,
      balandlik: yon ? yangiW : yangiH,
      oldKorishUrl,
      barmoqIzi,
    }
  } finally {
    URL.revokeObjectURL(rasmUrl)
  }
}
