// games/loaders.js
// Kelajakdagi modulli o'yinlar uchun client-side dynamic loader xaritasi.
//
// Yangi o'yin qo'shish namunasi:
//   'formula-sprint': () => import('./formula-sprint/Oyin'),
//
// Mavjud 5 ta legacy o'yin `LegacyArenaRunner` orqali ochiladi.

export const MODUL_OYIN_LOADERS = {
  // 'formula-sprint': () => import('./formula-sprint/Oyin'),
}

export function modulOyinYuklovchi(slug) {
  const toza = String(slug || '').trim().toLowerCase()
  if (!toza || !Object.prototype.hasOwnProperty.call(MODUL_OYIN_LOADERS, toza)) {
    return null
  }
  return MODUL_OYIN_LOADERS[toza]
}
