// lib/xavfsiz-havola.js
// Server va klientda bir xil ishlaydigan xavfsiz URL tekshiruvchi (Stored XSS himoyasi).
// Faqat http:, https: va nisbiy /... (lekin //... emas) manzillarni qabul qiladi.

export function xavfsizHref(rawUrl, { nisbiyRuxsat = true } = {}) {
  if (typeof rawUrl !== 'string') return ''
  const s = rawUrl.trim()
  if (!s || s.length > 2048) return ''
  if (/[\u0000-\u001F\u007F]/.test(s)) return ''
  if (nisbiyRuxsat && s.startsWith('/') && !s.startsWith('//') && !s.includes('\\')) {
    return s
  }
  try {
    const u = new URL(s)
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return ''
    return u.href
  } catch {
    return ''
  }
}

export function xavfsizHttpUrl(rawUrl) {
  return xavfsizHref(rawUrl, { nisbiyRuxsat: false })
}

/**
 * Fayl/resurs ro'yxatidagi har bir elementning URL maydonini tekshiradi.
 * Noto'g'ri protokol (masalan javascript:, data:) bo'lsa `{ ok: false, xato }` qaytaradi.
 */
export function xavfsizHavolaRoyxatiTekshir(list, { maxSoni = 20, nisbiyRuxsat = true } = {}) {
  if (list == null) return { ok: true, qiymat: null }
  if (!Array.isArray(list)) return { ok: false, xato: 'Havolalar ro‘yxati massiv bo‘lishi kerak' }
  if (list.length > maxSoni) {
    return { ok: false, xato: `Ko‘pi bilan ${maxSoni} ta fayl/havola biriktirish mumkin` }
  }
  const natija = []
  for (const item of list) {
    if (typeof item === 'string') {
      const toza = xavfsizHref(item, { nisbiyRuxsat })
      if (!toza) return { ok: false, xato: 'Faqat http:// yoki https:// havolalarga ruxsat beriladi' }
      natija.push(toza)
    } else if (item && typeof item === 'object' && !Array.isArray(item)) {
      const toza = xavfsizHref(item.url, { nisbiyRuxsat })
      if (!toza) return { ok: false, xato: 'Fayl yoki resurs manzili noto‘g‘ri (faqat http/https)' }
      natija.push({ ...item, url: toza })
    } else {
      return { ok: false, xato: 'Noto‘g‘ri havola formati' }
    }
  }
  return { ok: true, qiymat: natija }
}
