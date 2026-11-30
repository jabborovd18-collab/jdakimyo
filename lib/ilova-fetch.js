// lib/ilova-fetch.js
// Sekin va beqaror mobil internet (2G/3G) uchun taymautli va avtomatik qayta urinishli fetch.

export async function ilovaFetch(url, options = {}) {
  const {
    timeoutMs = 14000,
    retry = 0,
    ...fetchOpts
  } = options

  const method = String(fetchOpts.method || 'GET').toUpperCase()
  const maxUrinish = method === 'GET' ? Math.max(1, 1 + retry) : 1

  let oxirgiXato = null
  for (let i = 0; i < maxUrinish; i += 1) {
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null
    const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null

    try {
      const res = await fetch(url, {
        ...fetchOpts,
        ...(controller ? { signal: controller.signal } : {}),
      })
      if (timer) clearTimeout(timer)
      if (res.status >= 500 && i + 1 < maxUrinish) {
        await new Promise((r) => setTimeout(r, 600 * (i + 1)))
        continue
      }
      return res
    } catch (err) {
      if (timer) clearTimeout(timer)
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
