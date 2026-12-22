// lib/ilova-marshrut.js
// /ilova, bo‘lim marshrutlari (/ilova/testlar, /duel, /reyting, /profil, /audio)
// va eski /ilova/kurs kirish yo‘llari uchun sof (brauzer/serverga bog‘lanmagan) marshrut yordamchilari.

export const ILOVA_BOLIMLAR = ['markaz', 'testlar', 'duel', 'reyting', 'profil', 'audio']

export const ILOVA_BOLIM_YOLLARI = {
  markaz: '/ilova',
  testlar: '/ilova/testlar',
  duel: '/ilova/duel',
  reyting: '/ilova/reyting',
  profil: '/ilova/profil',
  audio: '/ilova/audio',
}

export const ILOVA_YOLDAN_BOLIM = {
  '/ilova': 'markaz',
  '/ilova/testlar': 'testlar',
  '/ilova/duel': 'duel',
  '/ilova/reyting': 'reyting',
  '/ilova/profil': 'profil',
  '/ilova/audio': 'audio',
}

export const ILOVA_QOBIQ_YOLLARI = [
  '/ilova',
  '/ilova/testlar',
  '/ilova/duel',
  '/ilova/reyting',
  '/ilova/profil',
  '/ilova/audio',
  '/ilova/kurs',
]

export function ilovaYoliniNormalla(pathname) {
  if (typeof pathname !== 'string') return ''
  const toza = pathname.trim().split('?')[0].split('#')[0]
  if (!toza) return ''
  const oxirsiz = toza.length > 1 ? toza.replace(/\/+$/, '') : toza
  return oxirsiz || '/'
}

/**
 * Faqat umumiy ilova qobig‘i (bitta holat, bitta navigatsiya, bitta audio pleyer)
 * ichida ochilishi kerak bo‘lgan yo‘llar uchun true qaytaradi.
 * QR tasdiqlash (/ilova/kurs/qr/[token]) va noma’lum 404 yo‘llar uchun false qaytadi.
 */
export function ilovaQobiqYolimi(pathname) {
  const norm = ilovaYoliniNormalla(pathname)
  return ILOVA_QOBIQ_YOLLARI.includes(norm)
}

/**
 * Joriy yo‘lga mos asosiy kirish manzilini qaytaradi:
 * - /ilova/kurs* ichida: /ilova/kurs (eski kirish va ikonka saqlanadi)
 * - /ilova* ichida: /ilova
 */
export function ilovaAsosiyManzil(pathname) {
  const norm = ilovaYoliniNormalla(pathname)
  if (norm === '/ilova/kurs' || norm.startsWith('/ilova/kurs/')) {
    return '/ilova/kurs'
  }
  return '/ilova'
}

/**
 * URL yo‘li va query parametrlaridan faol bo‘lim va duel kodini ajratadi.
 * Ham yangi (/ilova/testlar, /ilova/audio), ham eski (/ilova/kurs?tab=testlar) havolalarni tushunadi.
 */
export function ilovaYoldanBolimOl(pathname, search = '') {
  const norm = ilovaYoliniNormalla(pathname)
  const sp = new URLSearchParams(typeof search === 'string' ? search : '')
  const duelKod = (sp.get('duel') || '').replace(/[^a-zA-Z0-9]/g, '').toUpperCase()
  const queryTab = sp.get('tab') || ''
  const eskiKursmi = norm === '/ilova/kurs' || norm.startsWith('/ilova/kurs/')

  if (duelKod.length >= 4) {
    return { bolim: 'duel', duelKod, eskiKursmi }
  }

  if (!eskiKursmi && norm in ILOVA_YOLDAN_BOLIM) {
    const yolBolim = ILOVA_YOLDAN_BOLIM[norm]
    if (yolBolim !== 'markaz') {
      return { bolim: yolBolim, duelKod: '', eskiKursmi: false }
    }
    if (ILOVA_BOLIMLAR.includes(queryTab)) {
      return { bolim: queryTab, duelKod: '', eskiKursmi: false }
    }
    return { bolim: 'markaz', duelKod: '', eskiKursmi: false }
  }

  if (ILOVA_BOLIMLAR.includes(queryTab)) {
    return { bolim: queryTab, duelKod: '', eskiKursmi }
  }
  return { bolim: 'markaz', duelKod: '', eskiKursmi }
}

/**
 * Tanlangan bo‘lim uchun to‘g‘ri URL ni yig‘adi:
 * - Eski /ilova/kurs ichida: /ilova/kurs yoki /ilova/kurs?tab=<bolim>
 * - Yangi /ilova* ichida: /ilova, /ilova/testlar, /ilova/duel, /ilova/reyting, /ilova/profil, /ilova/audio
 * Sukut bo‘yicha bir martalik ?tg= (va duel’dan chiqqanda ?duel=) parametrlarini tozalaydi.
 */
export function ilovaBolimManzili(
  bolim,
  { joriyPathname = '/ilova', search = '', birMartalikniTozala = true } = {},
) {
  const tozaBolim = ILOVA_BOLIMLAR.includes(bolim) ? bolim : 'markaz'
  const norm = ilovaYoliniNormalla(joriyPathname)
  const eskiKursmi = norm === '/ilova/kurs' || norm.startsWith('/ilova/kurs/')
  const sp = new URLSearchParams(typeof search === 'string' ? search : '')

  if (birMartalikniTozala) {
    sp.delete('tg')
    if (tozaBolim !== 'duel') sp.delete('duel')
  }

  if (eskiKursmi) {
    if (tozaBolim === 'markaz') sp.delete('tab')
    else sp.set('tab', tozaBolim)
    const qs = sp.toString()
    return '/ilova/kurs' + (qs ? `?${qs}` : '')
  }

  sp.delete('tab')
  const yol = ILOVA_BOLIM_YOLLARI[tozaBolim] || '/ilova'
  const qs = sp.toString()
  return yol + (qs ? `?${qs}` : '')
}

/**
 * «O‘rnatganman · Ilovani ochish» havolasini yangi PWA scope (/ilova) ichida yig‘adi;
 * foydalanuvchi eski /ilova/kurs dan kelgan bo‘lsa, hali yangilanmagan WebAPK bilan moslik uchun
 * /ilova/kurs?... ko‘rinishini saqlaydi (u ham eski, ham yangi /ilova scope ichiga kiradi).
 */
export function ilovaOrnatilganManzilYasa(pathname, search = '') {
  const { bolim, duelKod, eskiKursmi } = ilovaYoldanBolimOl(pathname, search)
  const manba = new URLSearchParams(typeof search === 'string' ? search : '')
  const sorov = new URLSearchParams()
  if (eskiKursmi && bolim !== 'markaz' && !duelKod) {
    sorov.set('tab', bolim)
  }
  const tg = manba.get('tg')
  if (tg && /^[a-z0-9_-]{1,64}$/i.test(tg)) {
    sorov.set('tg', tg)
  }
  if (duelKod) {
    sorov.set('duel', duelKod)
  }
  const yol = eskiKursmi ? '/ilova/kurs' : ILOVA_BOLIM_YOLLARI[duelKod ? 'duel' : bolim] || '/ilova'
  const qs = sorov.toString()
  return yol + (qs ? `?${qs}` : '')
}

/**
 * Tashqi brauzerda ochish / havola nusxalash uchun xavfsiz query parametrlarini
 * (tab, tg, duel) va joriy bo‘lim yo‘lini saqlab yig‘adi.
 */
export function ilovaKirishYoliYasa(pathname, search = '') {
  const norm = ilovaYoliniNormalla(pathname)
  const asos = ilovaQobiqYolimi(norm) ? norm : ilovaAsosiyManzil(norm)
  const manba = new URLSearchParams(typeof search === 'string' ? search : '')
  const sorov = new URLSearchParams()
  const yangiBolimYolimi = asos !== '/ilova' && asos !== '/ilova/kurs'
  for (const kalit of ['tab', 'tg', 'duel']) {
    if (kalit === 'tab' && yangiBolimYolimi) continue
    const qiymat = manba.get(kalit)
    if (qiymat && /^[a-z0-9_-]{1,64}$/i.test(qiymat)) {
      sorov.set(kalit, qiymat)
    }
  }
  return asos + (sorov.size ? `?${sorov.toString()}` : '')
}
