// lib/telegram-kopruk.js
// Botning o‘zi bajaradigan buyruqlar va tugmalar ro‘yxati.
// Python bot ko‘prigi (PDF yaratish, Prezentatsiya, Telegram Quiz) olib tashlangan —
// bot faqat o‘yinlar (/tg) va sayt bildirishnomalari / hisob ulash uchun ishlaydi.

const SAYT_BUYRUQLARI = new Set([
  '/start',
  '/kod',
  '/xabarlar',
  '/holat',
  '/sozlama',
  '/sertifikatlar',
  '/sertifikatlarim',
  '/uzish',
  '/yordam',
  '/help',
  '/ilova',
  '/arena',
  '/oyinlar',
  '/oyin',
  '/rekord',
])

/**
 * Shu matnni bot o‘zi bajaradimi?
 *
 * @param {string} matn Xabar matni (trim qilingan)
 * @param {string[]} tugmalar Doimiy klaviaturadagi tugmalar
 */
export function saytniki(matn, tugmalar = []) {
  if (Array.isArray(tugmalar) && tugmalar.includes(matn)) return true
  const buyruq = String(matn || '').split(/\s+/)[0].toLowerCase().replace(/@\w+$/, '')
  return SAYT_BUYRUQLARI.has(buyruq)
}
