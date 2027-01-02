// games/loaders.js
// Kelajakdagi modulli o'yinlar uchun client-side dynamic loader xaritasi.
//
// Yangi o'yin qo'shish uchun shu obyektga 1 qator qo'shish kifoya:
//   'yangi-oyin': () => import('./yangi-oyin/Oyin'),

export const MODUL_OYIN_LOADERS = {
  'formula-sprint': () => import('./formula-sprint/Oyin'),
  'kimyo-haqiqat': () => import('./kimyo-haqiqat/Oyin'),
}

export function modulOyinYuklovchi(slug) {
  const toza = String(slug || '').trim().toLowerCase()
  if (!toza || !Object.prototype.hasOwnProperty.call(MODUL_OYIN_LOADERS, toza)) {
    return null
  }
  return MODUL_OYIN_LOADERS[toza]
}
