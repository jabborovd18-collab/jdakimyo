// lib/ilova-fetch.js
// Sekin va beqaror mobil internet (2G/3G) uchun taymautli va avtomatik qayta urinishli fetch.
// Telegram Mini App (/tg) uchun ixtiyoriy Authorization: Bearer token qo‘llab-quvvatlanadi.

const TMA_BEARER_KEY = 'jda_tma_bearer_v1'
const TMA_TGID_KEY = 'jda_tma_tgid_v1'
let xotiraBearerToken = ''
let xotiraTgId = ''

export function ilovaBearerOrnat(token) {
  const toza = typeof token === 'string' ? token.trim() : ''
  xotiraBearerToken = toza
  try {
    if (typeof sessionStorage !== 'undefined') {
      if (toza) sessionStorage.setItem(TMA_BEARER_KEY, toza)
      else sessionStorage.removeItem(TMA_BEARER_KEY)
    }
  } catch {}
}

export function ilovaTgIdOrnat(tgId) {
  const toza = tgId ? String(tgId).trim() : ''
  xotiraTgId = toza
  try {
    if (typeof sessionStorage !== 'undefined') {
      if (toza) sessionStorage.setItem(TMA_TGID_KEY, toza)
      else sessionStorage.removeItem(TMA_TGID_KEY)
    }
  } catch {}
}

export function ilovaTgIdOl() {
  if (xotiraTgId) return xotiraTgId
  try {
    if (typeof sessionStorage !== 'undefined') {
      const saqlangan = sessionStorage.getItem(TMA_TGID_KEY) || ''
      if (saqlangan) {
        xotiraTgId = saqlangan
        return saqlangan
      }
    }
  } catch {}
  return ''
}

export function ilovaBearerOl() {
  if (xotiraBearerToken) return xotiraBearerToken
  try {
    if (typeof sessionStorage !== 'undefined') {
      const saqlangan = sessionStorage.getItem(TMA_BEARER_KEY) || ''
      if (saqlangan) {
        xotiraBearerToken = saqlangan
        return saqlangan
      }
    }
  } catch {}
  return ''
}

export async function ilovaFetch(url, options = {}) {
  const {
    timeoutMs = 14000,
    retry = 0,
    signal: callerSignal,
    ...fetchOpts
  } = options

  const bearer = ilovaBearerOl()
  if (bearer && String(url || '').startsWith('/api/')) {
    const sarlavhalar = new Headers(fetchOpts.headers || undefined)
    if (!sarlavhalar.has('Authorization')) {
      sarlavhalar.set('Authorization', `Bearer ${bearer}`)
    }
    fetchOpts.headers = sarlavhalar
  }

  const method = String(fetchOpts.method || 'GET').toUpperCase()
  const maxUrinish = method === 'GET' ? Math.max(1, 1 + retry) : 1

  let oxirgiXato = null
  for (let i = 0; i < maxUrinish; i += 1) {
    if (callerSignal?.aborted) {
      throw callerSignal.reason instanceof Error ? callerSignal.reason : new DOMException('Aborted', 'AbortError')
    }
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null
    const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null
    const onCallerAbort = () => controller?.abort()
    if (callerSignal && controller) {
      callerSignal.addEventListener('abort', onCallerAbort, { once: true })
    }
    const birlashganSignal =
      callerSignal && controller && typeof AbortSignal !== 'undefined' && typeof AbortSignal.any === 'function'
        ? AbortSignal.any([callerSignal, controller.signal])
        : controller?.signal || callerSignal

    try {
      const res = await fetch(url, {
        ...fetchOpts,
        ...(birlashganSignal ? { signal: birlashganSignal } : {}),
      })
      if (timer) clearTimeout(timer)
      if (callerSignal && controller) callerSignal.removeEventListener('abort', onCallerAbort)
      if (res.status >= 500 && i + 1 < maxUrinish) {
        await new Promise((r) => setTimeout(r, 600 * (i + 1)))
        continue
      }
      return res
    } catch (err) {
      if (timer) clearTimeout(timer)
      if (callerSignal && controller) callerSignal.removeEventListener('abort', onCallerAbort)
      if (callerSignal?.aborted) throw err
      oxirgiXato = err
      if (i + 1 < maxUrinish) {
        await new Promise((r) => setTimeout(r, 600 * (i + 1)))
        continue
      }
      throw err
    }
  }

  throw oxirgiXato || new Error('Tarmoq xatosi')
}
