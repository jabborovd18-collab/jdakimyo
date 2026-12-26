// lib/doska-himoya.js
//
// Elektron doska sessiyasi (`doskaTugaydi`) uchun qat'iy ruxsatlar ro'yxati.
// Ma'ruza zalidagi umumiy ekrandan shaxsiy chat, IP loglar, parol/Telegram
// sozlamalari, do'stlar, hamkor kanali va admin amallari yopiq turishi shart.

const RUXSAT_ETILGAN_PREFIXLAR = [
  '/api/auth',
  '/api/doska',
  '/api/doska-jang',
  '/api/qidiruv',
  '/api/reactions',
  '/api/compounds',
  '/api/molecules',
  '/api/elements',
  '/api/testlar',
  '/api/quiz',
  '/api/masala',
  '/api/fan',
  '/api/milliy-sertifikat',
  '/api/video',
  '/api/health',
]

const TAQIQLANGAN_AUTH_YOLLAR = [
  '/api/auth/change-password',
  '/api/auth/tasdiqlash',
  '/api/auth/parol-tiklash',
]

const TAQIQLANGAN_DOSKA_YOLLAR = [
  '/api/masala/xotira',
  '/api/masala/yech',
  '/api/masala/pdf',
  '/api/quiz/submit',
  '/api/testlar/yozma',
  '/api/milliy-sertifikat/saqlash',
  '/api/milliy-sertifikat/boshlash',
  '/api/milliy-sertifikat/yakunlash',
  '/api/milliy-sertifikat/natija',
]

/**
 * Doska sessiyasi ushbu API yo'liga kira oladimi?
 * Faqat dars namoyishi va doska boshqaruvi yo'llari ochiq.
 */
export function doskaApiRuxsatmi(pathname, method = 'GET') {
  const yol = String(pathname || '')
  if (!yol.startsWith('/api/')) return true

  // Auth ichidagi hisob o'zgartiruvchi yo'llar doskada yopiq
  for (const taqiq of TAQIQLANGAN_AUTH_YOLLAR) {
    if (yol === taqiq || yol.startsWith(`${taqiq}/`)) return false
  }
  for (const taqiq of TAQIQLANGAN_DOSKA_YOLLAR) {
    if (yol === taqiq || yol.startsWith(`${taqiq}/`)) return false
  }

  // /api/doska da DELETE (o'zini uzish) va GET (holat) va POST (yangi QR) ochiq;
  // PUT (telefondan tasdiqlash) handler ichida ham yopiq.
  for (const pref of RUXSAT_ETILGAN_PREFIXLAR) {
    if (yol === pref || yol.startsWith(`${pref}/`)) return true
  }

  return false
}

/** Route handler ichida tez ishlatiladigan bir qatorli tekshiruv */
export function doskaBloklaJavob(session, xabar = 'Elektron doska rejimida bu amalga ruxsat yo‘q') {
  if (!session?.user?.doskaTugaydi) return null
  return Response.json({ error: xabar }, { status: 403 })
}
