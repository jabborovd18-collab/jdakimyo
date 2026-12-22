// lib/ilova-audio-kesh.js
// PWA oflayn audio saqlash (Browser Cache API):
// - Har bir hisob (hisobId) uchun alohida ajratilgan
// - R2 CORS xatosi chiqsa avtomatik same-origin stream fallback
// - Oflayn hajm va 1-bosishda tozalash imkoniyati

const KESH_NOMI = 'jda-audio-offline-v2'

function tozaSegment(qiymat, standart = 'standart') {
  return encodeURIComponent(String(qiymat || standart).trim().toLowerCase())
}

export function oflaynKalit(audioId, diktorSlug) {
  const a = String(audioId || '').trim()
  const d = String(diktorSlug || 'standart').trim().toLowerCase() || 'standart'
  return `${a}:${d}`
}

function keshManzil(hisobId, audioId, diktorSlug) {
  const u = tozaSegment(hisobId, 'umumiy')
  const a = encodeURIComponent(String(audioId))
  const d = tozaSegment(diktorSlug, 'standart')
  return `/_jda_audio_cache/${u}/${a}/${d}`
}

export function oflaynQollabQuvvatlanadimi() {
  return typeof window !== 'undefined' && 'caches' in window
}

export async function oflaynKalitlarRoyxati(hisobId) {
  if (!oflaynQollabQuvvatlanadimi() || !hisobId) return new Set()
  try {
    const cache = await window.caches.open(KESH_NOMI)
    const keys = await cache.keys()
    const prefix = `/_jda_audio_cache/${tozaSegment(hisobId, 'umumiy')}/`
    const set = new Set()
    for (const req of keys) {
      const idx = req.url.indexOf(prefix)
      if (idx >= 0) {
        const qism = req.url.slice(idx + prefix.length)
        const [aId, dSlug] = qism.split('/')
        if (aId && dSlug) {
          set.add(`${decodeURIComponent(aId)}:${decodeURIComponent(dSlug)}`)
        }
      }
    }
    return set
  } catch {
    return new Set()
  }
}

export async function oflaynStatistika(hisobId) {
  if (!oflaynQollabQuvvatlanadimi() || !hisobId) return { soni: 0, jamiBayt: 0 }
  try {
    const cache = await window.caches.open(KESH_NOMI)
    const keys = await cache.keys()
    const prefix = `/_jda_audio_cache/${tozaSegment(hisobId, 'umumiy')}/`
    let soni = 0
    let jamiBayt = 0
    for (const req of keys) {
      if (!req.url.includes(prefix)) continue
      soni += 1
      const res = await cache.match(req)
      const len = Number(res?.headers?.get('content-length')) || 0
      jamiBayt += len
    }
    return { soni, jamiBayt }
  } catch {
    return { soni: 0, jamiBayt: 0 }
  }
}

export async function oflaynBlobUrlOl(hisobId, audioId, diktorSlug) {
  if (!oflaynQollabQuvvatlanadimi() || !hisobId) return null
  try {
    const cache = await window.caches.open(KESH_NOMI)
    const res = await cache.match(keshManzil(hisobId, audioId, diktorSlug))
    if (!res) return null
    const blob = await res.blob()
    if (!blob || blob.size === 0) return null
    return URL.createObjectURL(blob)
  } catch {
    return null
  }
}

export async function oflaynSaqla(hisobId, audioId, diktorSlug, signedUrl, fallbackUrl = '', onFoiz = null) {
  if (!oflaynQollabQuvvatlanadimi()) {
    throw new Error('Brauzer oflayn saqlashni qo‘llab-quvvatlamaydi')
  }
  let res = null
  if (signedUrl) {
    try {
      res = await fetch(signedUrl, { mode: 'cors', credentials: 'omit' })
    } catch {
      res = null
    }
  }
  if ((!res || !res.ok) && fallbackUrl) {
    res = await fetch(fallbackUrl, { credentials: 'include' })
  }
  if (!res || !res.ok) {
    throw new Error('Audio faylni yuklab olib bo‘lmadi')
  }

  const jamiBayt = Number(res.headers.get('content-length')) || 0
  let blob
  if (res.body && typeof res.body.getReader === 'function' && jamiBayt > 0 && typeof onFoiz === 'function') {
    const reader = res.body.getReader()
    const qismlar = []
    let yuklandi = 0
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      if (value) {
        qismlar.push(value)
        yuklandi += value.byteLength
        onFoiz(Math.min(99, Math.round((yuklandi / jamiBayt) * 100)))
      }
    }
    blob = new Blob(qismlar, { type: res.headers.get('content-type') || 'audio/mpeg' })
  } else {
    blob = await res.blob()
  }

  const cache = await window.caches.open(KESH_NOMI)
  await cache.put(
    keshManzil(hisobId, audioId, diktorSlug),
    new Response(blob, {
      status: 200,
      headers: {
        'Content-Type': blob.type || 'audio/mpeg',
        'Content-Length': String(blob.size),
      },
    }),
  )
  if (typeof onFoiz === 'function') onFoiz(100)
  return blob.size
}

export async function oflaynOchir(hisobId, audioId, diktorSlug) {
  if (!oflaynQollabQuvvatlanadimi() || !hisobId) return false
  try {
    const cache = await window.caches.open(KESH_NOMI)
    return await cache.delete(keshManzil(hisobId, audioId, diktorSlug))
  } catch {
    return false
  }
}

export async function oflaynHammasiniTozala(hisobId) {
  if (!oflaynQollabQuvvatlanadimi() || !hisobId) return 0
  try {
    const cache = await window.caches.open(KESH_NOMI)
    const keys = await cache.keys()
    const prefix = `/_jda_audio_cache/${tozaSegment(hisobId, 'umumiy')}/`
    let ochirildi = 0
    for (const req of keys) {
      if (req.url.includes(prefix)) {
        const ok = await cache.delete(req)
        if (ok) ochirildi += 1
      }
    }
    return ochirildi
  } catch {
    return 0
  }
}
