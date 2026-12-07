// lib/ilova-fetch.js
// Sekin va beqaror mobil internet (2G/3G) uchun taymautli va avtomatik qayta urinishli fetch.

export async function ilovaFetch(url, options = {}) {
  const {
    timeoutMs = 14000,
    retry = 0,
    signal: callerSignal,
    ...fetchOpts
  } = options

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
