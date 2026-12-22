// lib/ilova-audio.js
// Audio kitoblar uchun umumiy hisob-kitoblar: halol XP formulasi, diktor guruhlari va vaqt/ulush mantiqi.

export const AUDIO_XP_MIN_HAQIQIY_ULUSH = 0.72
export const AUDIO_XP_TEZ_ULUSH = 0.6
export const AUDIO_TUGADI_ULUSH = 0.88

export const AUDIO_DIKTOR_META = {
  'madina-muloyim': { jins: 'ayol', tavsif: 'Muloyim ayol ovozi' },
  madina: { jins: 'ayol', tavsif: 'Muloyim ayol ovozi' },
  'sevara-samimiy': { jins: 'ayol', tavsif: 'Samimiy ayol ovozi' },
  sevara: { jins: 'ayol', tavsif: 'Samimiy ayol ovozi' },
  asosiy: { jins: 'erkak', tavsif: 'Asosiy radio ovoz' },
  'jasur-vazmin': { jins: 'erkak', tavsif: 'Vazmin erkak ovozi' },
  jasur: { jins: 'erkak', tavsif: 'Vazmin erkak ovozi' },
  'kamol-bilimdon': { jins: 'erkak', tavsif: 'Bilimdon ustoz ovozi' },
  kamol: { jins: 'erkak', tavsif: 'Bilimdon ustoz ovozi' },
  'sardor-sokin': { jins: 'erkak', tavsif: 'Sokin radio ovoz' },
  sardor: { jins: 'erkak', tavsif: 'Sokin radio ovoz' },
}

export function diktorJinsi(diktorSlug = '', diktorNomi = '') {
  const s = String(diktorSlug || '').trim().toLowerCase()
  const n = String(diktorNomi || '').trim().toLowerCase()
  if (AUDIO_DIKTOR_META[s]?.jins) return AUDIO_DIKTOR_META[s].jins
  if (AUDIO_DIKTOR_META[n]?.jins) return AUDIO_DIKTOR_META[n].jins
  if (/madina|sevara|ayol|malika|dilnoza|gulnoza|nilufar/.test(`${s} ${n}`)) return 'ayol'
  return 'erkak'
}

export function diktorTavsifi(ovoz) {
  if (!ovoz) return ''
  if (ovoz.diktorTavsif && String(ovoz.diktorTavsif).trim()) return String(ovoz.diktorTavsif).trim()
  const s = String(ovoz.diktorSlug || '').trim().toLowerCase()
  return AUDIO_DIKTOR_META[s]?.tavsif || ''
}

/**
 * Bob davomiyligiga qarab adolatli XP hisoblaydi (15..40 XP oralig‘ida).
 * Masalan: 8 daq = 16 XP, 12 daq = 24 XP, 18 daq = 36 XP.
 */
export function audioBobXpHisobla(davomiylikSoniya) {
  const s = Number(davomiylikSoniya) || 0
  if (s <= 0) return 20
  return Math.max(15, Math.min(40, Math.round((s / 60) * 2)))
}

/**
 * Har bir bobning faol ovozi bo‘yicha aniq davomiylikni qaytaradi.
 * Turli diktorlar o‘rtasida Math.max ishlatmaymiz — aks holda 14 daqiqalik diktor 18:50 ko‘rinib qoladi.
 */
export function audioAniqDavomiylik(audio, ovoz = null, tinglash = null) {
  const ovozDur = Number(ovoz?.davomiylikSoniya) || 0
  if (ovozDur > 0) return ovozDur
  const audioDur = Number(audio?.davomiylikSoniya) || 0
  if (audioDur > 0) return audioDur
  return Math.max(0, Number(tinglash?.jamiSoniya) || 0)
}

/**
 * Eski diktor vaqtidan yangi diktor vaqtiga foiz (nisbat) bo‘yicha aniq ko‘chirish.
 */
export function proporsionalSoniya(eskiSoniya, eskiJami, yangiJami) {
  const eS = Math.max(0, Number(eskiSoniya) || 0)
  const eJ = Number(eskiJami) || 0
  const yJ = Number(yangiJami) || 0
  if (eS <= 0) return 0
  if (eJ > 0 && yJ > 0) {
    const ulush = Math.max(0, Math.min(1, eS / eJ))
    return Math.min(Math.max(0, yJ - 1), Math.round(ulush * yJ))
  }
  return yJ > 0 ? Math.min(Math.max(0, yJ - 1), Math.round(eS)) : Math.round(eS)
}
