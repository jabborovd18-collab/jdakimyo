// lib/ilova-savol-shikoyati.js
// /ilova/kurs test savollari xatoligi shikoyatlari uchun umumiy konstantalar va tekshiruvlar.

export const SHIKOYAT_SABABLARI = [
  { id: 'matn', nom: 'Savol matni tushunarsiz yoki xato' },
  { id: 'javob_yoq', nom: 'To‘g‘ri javob variantlarda yo‘q' },
  { id: 'bir_nechta', nom: 'Bir nechta javob to‘g‘ri ko‘rinadi' },
  { id: 'rasm', nom: 'Rasm ochilmadi yoki savolga mos emas' },
  { id: 'formula', nom: 'Formula yoki o‘lchov birligi xato' },
]

export const SHIKOYAT_SABAB_IDLAR = SHIKOYAT_SABABLARI.map((s) => s.id)

export const SHIKOYAT_HOLATLARI = ['yangi', 'tuzatildi', 'rad_etildi']

export function sababNominiOl(sabab) {
  return SHIKOYAT_SABABLARI.find((s) => s.id === sabab)?.nom || sabab || 'Noma’lum sabab'
}

/**
 * Shikoyat yuborish JSON tanasini tekshiradi va tozalaydi.
 */
export function shikoyatKiritishniTekshir(tana) {
  const testId = typeof tana?.testId === 'string' ? tana.testId.trim() : ''
  const savolId = typeof tana?.savolId === 'string' ? tana.savolId.trim() : ''
  const urinishId = typeof tana?.urinishId === 'string' ? tana.urinishId.trim() : ''
  const sabab = typeof tana?.sabab === 'string' ? tana.sabab.trim() : ''
  const izoh = typeof tana?.izoh === 'string' ? tana.izoh.trim().slice(0, 600) : ''

  if (!testId || testId.length > 64) {
    return { ok: false, xato: 'Test identifikatori noto‘g‘ri.' }
  }
  if (!savolId || savolId.length > 64) {
    return { ok: false, xato: 'Savol identifikatori noto‘g‘ri.' }
  }
  if (urinishId.length > 64) {
    return { ok: false, xato: 'Urinish identifikatori noto‘g‘ri.' }
  }
  if (!SHIKOYAT_SABAB_IDLAR.includes(sabab)) {
    return { ok: false, xato: 'Shikoyat sababi noto‘g‘ri tanlangan.' }
  }

  return {
    ok: true,
    qiymat: {
      testId,
      savolId,
      urinishId: urinishId || null,
      sabab,
      izoh: izoh || null,
    },
  }
}

/**
 * Savol obyektidan qisqa matn nusxasini oladi (admin ko'rigi uchun).
 */
export function savolMatniniAjrat(savol) {
  const matn = typeof savol?.matn === 'string' ? savol.matn.trim() : ''
  return matn ? matn.slice(0, 1000) : null
}
