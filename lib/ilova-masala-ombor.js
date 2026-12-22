// lib/ilova-masala-ombor.js
// O'quvchi daftar rasmlarini bulutga (R2 / Vercel Blob + avariya inline zaxira) saqlash,
// admin ko'rishi uchun xavfsiz havola yasash va qayta tekshirish uchun baytlarni yuklab olish.
import crypto from 'node:crypto'
import { put } from '@vercel/blob'
import { r2ImzolanganHavola, r2KonfigOl } from '@/lib/ilova-video'
import { rasmSehrliBaytTuri, xavfsizPublicHavola, xavfsizTashqiHttpsTekshir } from '@/lib/xavfsiz'

const MAX_ZAXIRA_INLINE_BAYT = Math.floor(700 * 1024)
const MAX_YUKLAB_OLISH_BAYT = 6 * 1024 * 1024

export function savollarKalitXeshi(masalalar = []) {
  const satrlar = (Array.isArray(masalalar) ? masalalar : [])
    .slice()
    .sort((a, b) => Number(a.raqam) - Number(b.raqam))
  const canonical = satrlar.map((s) => ({
      r: Number(s.raqam),
      k: String(s.togriKalit || ''),
      m: Array.isArray(s.muqobilKalitlar) ? s.muqobilKalitlar : [],
    }))
  const hash = x => crypto.createHash('sha256').update(JSON.stringify(x)).digest('hex').slice(0, 16)
  const mezon = satrlar.map(s => [s.asosiySon ?? null, String(s.birlik || '').trim(),
    s.ruxsatXatoFoiz ?? 2, String(s.shartMatn || '').trim()])
  return hash(canonical) + '.' + hash(mezon)
}

// Eski yozuvlarda faqat raqam, kalit va muqobil javoblar saqlangan.
export function kalitMos(old, current) {
  return Boolean(old && current && (old === current || (old.length === 16 && current.startsWith(old + '.'))))
}

export async function rasmOmborigaSaqla({ kalit, buffer, mime, zaxiraInline = true }) {
  const r2 = r2KonfigOl()
  if (r2.tayyor) {
    try {
      const putUrl = r2ImzolanganHavola({
        method: 'PUT',
        kalit,
        muddatSoniya: 300,
        konfig: r2,
        contentType: mime,
        contentLength: buffer.length,
      })
      const res = await fetch(putUrl, {
        method: 'PUT',
        headers: {
          'Content-Type': mime,
          'Content-Length': String(buffer.length),
        },
        body: buffer,
        signal: AbortSignal.timeout(10_000),
      })
      if (res.ok) return `r2://${kalit}`
    } catch {
      // R2 vaqtincha javob bermasa Vercel Blob zaxirasiga o'tamiz
    }
  }

  for (let urinish = 0; urinish < 2; urinish += 1) {
    try {
      const blob = await put(kalit, buffer, {
        access: 'public',
        addRandomSuffix: true,
        contentType: mime,
      })
      return blob.url
    } catch (e) {
      if (urinish === 0) {
        await new Promise((r) => setTimeout(r, 500))
        continue
      }
      if (zaxiraInline && Buffer.isBuffer(buffer) && buffer.length <= MAX_ZAXIRA_INLINE_BAYT) {
        return `data:${mime};base64,${buffer.toString('base64')}`
      }
      throw e
    }
  }
  throw new Error('Rasmni saqlashda xatolik')
}

export function adminRasmKorishHavolasi(manba) {
  if (typeof manba !== 'string') return null
  const s = manba.trim()
  if (!s) return null
  if (s.startsWith('r2://')) {
    const r2 = r2KonfigOl()
    if (!r2.tayyor) return null
    return r2ImzolanganHavola({ method: 'GET', kalit: s.slice(5), muddatSoniya: 1800, konfig: r2 })
  }
  if (/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(s)) {
    return s
  }
  return xavfsizPublicHavola(s)
}

export async function omborRasminiYuklabOl(manba) {
  if (typeof manba !== 'string') return null
  const s = manba.trim()
  if (!s) return null

  const dataMatch = s.match(/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/)
  if (dataMatch) {
    const buf = Buffer.from(dataMatch[2], 'base64')
    if (buf.length < 256 || buf.length > MAX_YUKLAB_OLISH_BAYT) return null
    const mime = rasmSehrliBaytTuri(buf)
    return mime ? { buffer: buf, mimeType: mime } : null
  }

  let fetchUrl = null
  if (s.startsWith('r2://')) {
    const r2 = r2KonfigOl()
    if (!r2.tayyor) return null
    fetchUrl = r2ImzolanganHavola({ method: 'GET', kalit: s.slice(5), muddatSoniya: 300, konfig: r2 })
  } else {
    const tek = await xavfsizTashqiHttpsTekshir(s)
    if (!tek.ok) return null
    fetchUrl = tek.url
  }

  for (let ur = 0; ur < 3; ur += 1) {
    try {
      const res = await fetch(fetchUrl, {
        cache: 'no-store',
        redirect: 'error',
        signal: AbortSignal.timeout(12_000),
      })
      if (!res.ok) {
        if (ur < 2 && res.status >= 500) {
          await new Promise((r) => setTimeout(r, ur === 0 ? 180 : 400))
          continue
        }
        return null
      }
      const ab = await res.arrayBuffer()
      if (ab.byteLength < 256 || ab.byteLength > MAX_YUKLAB_OLISH_BAYT) return null
      const buf = Buffer.from(ab)
      const mime = rasmSehrliBaytTuri(buf)
      return mime ? { buffer: buf, mimeType: mime } : null
    } catch {
      if (ur < 2) {
        await new Promise((r) => setTimeout(r, ur === 0 ? 180 : 400))
        continue
      }
      return null
    }
  }
  return null
}
