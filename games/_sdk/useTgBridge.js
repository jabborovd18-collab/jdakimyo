'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ilovaFetch } from '@/lib/ilova-fetch'

function tgWebAppOl() {
  if (typeof window === 'undefined') return null
  return window.Telegram?.WebApp || null
}

function safeAreaYangila(tg) {
  if (typeof document === 'undefined' || !tg) return
  const root = document.documentElement
  const safeTop = Math.max(0, Number(tg.safeAreaInset?.top || 0))
  const contentTop = Math.max(0, Number(tg.contentSafeAreaInset?.top || 0))
  const safeBottom = Math.max(0, Number(tg.safeAreaInset?.bottom || 0))
  const contentBottom = Math.max(0, Number(tg.contentSafeAreaInset?.bottom || 0))
  root.style.setProperty('--tg-safe-top', `${safeTop + contentTop}px`)
  root.style.setProperty('--tg-safe-bottom', `${safeBottom + contentBottom}px`)
  const stableH = Number(tg.viewportStableHeight || 0)
  if (stableH > 200) {
    root.style.setProperty('--tg-viewport-h', `${stableH}px`)
  }
  try { window.dispatchEvent(new CustomEvent('jda-tg-safe-area')) } catch {}
}

/**
 * Barcha o'yinlar va /tg qobig'i uchun yagona Telegram Mini App ko'prigi:
 * - Fullscreen + SafeArea + disableVerticalSwipes (2048 va pazl uchun muhim!)
 * - HapticFeedback (tap / success / error / select)
 * - Native BackButton boshqaruvi
 * - Deep-link ulashish (`startapp=oyin_<slug>`)
 */
export function useTgBridge({ tema = 'dark' } = {}) {
  const [tgInfo, setTgInfo] = useState({
    isTelegram: false,
    initData: '',
    startParam: '',
    platform: 'unknown',
    tgUser: null,
    isFullscreen: false,
    canFullscreen: false,
  })
  const backCbRef = useRef(null)
  const shareBusyRef = useRef(false)
  const storyBusyRef = useRef(false)

  useEffect(() => {
    const tg = tgWebAppOl()
    if (!tg) return undefined

    const initData = String(tg.initData || '')
    const isTelegram = Boolean(initData)
    const canFullscreen = Boolean(isTelegram && typeof tg.requestFullscreen === 'function')
    setTgInfo({
      isTelegram,
      initData,
      startParam: String(tg.initDataUnsafe?.start_param || ''),
      platform: String(tg.platform || 'unknown'),
      tgUser: tg.initDataUnsafe?.user || null,
      isFullscreen: Boolean(tg.isFullscreen),
      canFullscreen,
    })

    if (!isTelegram) return undefined

    try { tg.ready?.() } catch {}
    try { tg.expand?.() } catch {}
    try { tg.disableVerticalSwipes?.() } catch {}

    // Barcha platformalarda (iOS, Android, Telegram Desktop, macOS, Web) to‘liq ekranga o‘tish
    try {
      if (typeof tg.requestFullscreen === 'function' && !tg.isFullscreen) {
        tg.requestFullscreen()
      }
    } catch {}

    safeAreaYangila(tg)
    const onSafeArea = () => safeAreaYangila(tg)
    const onFullscreen = () => {
      setTgInfo((old) => ({ ...old, isFullscreen: Boolean(tgWebAppOl()?.isFullscreen) }))
      safeAreaYangila(tg)
    }
    const onFullscreenFailed = () => {
      setTgInfo((old) => ({ ...old, isFullscreen: false }))
    }
    try {
      tg.onEvent?.('safeAreaChanged', onSafeArea)
      tg.onEvent?.('contentSafeAreaChanged', onSafeArea)
      tg.onEvent?.('viewportChanged', onSafeArea)
      tg.onEvent?.('fullscreenChanged', onFullscreen)
      tg.onEvent?.('fullscreenFailed', onFullscreenFailed)
    } catch {}

    return () => {
      try {
        tg.offEvent?.('safeAreaChanged', onSafeArea)
        tg.offEvent?.('contentSafeAreaChanged', onSafeArea)
        tg.offEvent?.('viewportChanged', onSafeArea)
        tg.offEvent?.('fullscreenChanged', onFullscreen)
        tg.offEvent?.('fullscreenFailed', onFullscreenFailed)
      } catch {}
    }
  }, [])

  // Ranglarni joriy temaga moslash (edge-to-edge fullscreen: status bar + bottom bar)
  useEffect(() => {
    const tg = tgWebAppOl()
    if (!tg || !tg.initData) return
    const rang = tema === 'light' ? '#e7f6fa' : '#041319'
    try { tg.setHeaderColor?.(rang) } catch {}
    try { tg.setBackgroundColor?.(rang) } catch {}
    try { tg.setBottomBarColor?.(rang) } catch {}
  }, [tema])

  const haptic = useMemo(
    () => ({
      tap: () => {
        try { tgWebAppOl()?.HapticFeedback?.impactOccurred?.('light') } catch {}
      },
      medium: () => {
        try { tgWebAppOl()?.HapticFeedback?.impactOccurred?.('medium') } catch {}
      },
      select: () => {
        try { tgWebAppOl()?.HapticFeedback?.selectionChanged?.() } catch {}
      },
      success: () => {
        try { tgWebAppOl()?.HapticFeedback?.notificationOccurred?.('success') } catch {}
      },
      error: () => {
        try { tgWebAppOl()?.HapticFeedback?.notificationOccurred?.('error') } catch {}
      },
    }),
    [],
  )

  const setBackButton = useCallback((cb) => {
    const tg = tgWebAppOl()
    if (!tg || !tg.initData || !tg.BackButton) return () => {}

    if (backCbRef.current) {
      try { tg.BackButton.offClick(backCbRef.current) } catch {}
      backCbRef.current = null
    }

    if (!cb) {
      try { tg.BackButton.hide() } catch {}
      return () => {}
    }

    backCbRef.current = cb
    try {
      tg.BackButton.show()
      tg.BackButton.onClick(cb)
    } catch {}

    return () => {
      try {
        tg.BackButton.offClick(cb)
        if (backCbRef.current === cb) {
          backCbRef.current = null
          tg.BackButton.hide()
        }
      } catch {}
    }
  }, [])

  const shareDeepLink = useCallback(
    async (startParam, text = 'JDA Kimyo o‘yinida bellashamiz!', opts = {}) => {
      if (shareBusyRef.current) return { ok: false, band: true }
      shareBusyRef.current = true
      try {
        const bot = (process.env.NEXT_PUBLIC_TELEGRAM_BOT_USERNAME || 'jdakimyouzbot').replace(/^@/, '')
        const cleanParam = String(startParam || 'arena').trim()
        const defUrl = cleanParam
          ? `https://t.me/${bot}?start=${encodeURIComponent(cleanParam)}`
          : `https://t.me/${bot}`

        const tg = tgWebAppOl()
        let launchUrl = defUrl
        let fallbackText = text

        // 1-bosqich: Shashka uslubidagi rasmli + "O‘ynash" tugmali native shareMessage
        if (tg?.initData && typeof tg.shareMessage === 'function') {
          try {
            let tur = opts?.tur || 'arena'
            let oyinSlug = opts?.oyinSlug || ''
            let chalKod = opts?.chalKod || ''
            if (!opts?.tur) {
              if (cleanParam.startsWith('chal_')) {
                tur = 'chal'
                chalKod = cleanParam.slice('chal_'.length).trim().toUpperCase()
              } else if (cleanParam.startsWith('oyin_')) {
                tur = 'oyin'
                oyinSlug = cleanParam.slice('oyin_'.length).trim().toLowerCase()
              } else if (cleanParam.startsWith('ref_')) {
                tur = 'ref'
              }
            }

            const res = await ilovaFetch('/api/tg/ulashish', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                tur,
                ...(oyinSlug ? { oyinSlug } : {}),
                ...(chalKod ? { chalKod } : {}),
              }),
              timeoutMs: 5000,
            })
            const json = await res.json().catch(() => null)
            if (json?.launchUrl) launchUrl = json.launchUrl
            if (json?.fallbackText) fallbackText = json.fallbackText

            if (res.ok && json?.ok && json?.preparedId) {
              const shareRes = await new Promise((resolve) => {
                let done = false
                const finish = (val) => {
                  if (done) return
                  done = true
                  resolve(val)
                }
                const timer = setTimeout(() => finish({ ok: true, mode: 'prepared', cancelled: false }), 15_000)
                try {
                  tg.shareMessage(json.preparedId, (sent) => {
                    clearTimeout(timer)
                    finish({ ok: true, mode: 'prepared', cancelled: sent === false })
                  })
                } catch {
                  clearTimeout(timer)
                  finish(null)
                }
              })
              if (shareRes) return shareRes
            }
          } catch {
            // Tarmoq sekin yoki inline rejim hali o‘chiq — klassik fallbackga o‘tamiz
          }
        }

        const shareUrl = `https://t.me/share/url?url=${encodeURIComponent(launchUrl)}&text=${encodeURIComponent(fallbackText)}`
        if (tg?.openTelegramLink) {
          try {
            tg.openTelegramLink(shareUrl)
            return { ok: true, mode: 'url' }
          } catch {}
        }
        if (typeof window !== 'undefined') window.open(shareUrl, '_blank', 'noopener,noreferrer')
        return { ok: true, mode: 'window' }
      } finally {
        shareBusyRef.current = false
      }
    },
    [],
  )

  const openExternal = useCallback((url) => {
    const tg = tgWebAppOl()
    if (tg?.openLink) {
      try { tg.openLink(url); return } catch {}
    }
    if (typeof window !== 'undefined') window.open(url, '_blank', 'noopener,noreferrer')
  }, [])

  const shareToStory = useCallback(
    async (opts = {}) => {
      if (storyBusyRef.current) return { ok: false, band: true }
      storyBusyRef.current = true
      try {
        const res = await ilovaFetch('/api/tg/storis', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            tur: opts?.tur === 'natija' ? 'natija' : 'profil',
            ...(opts?.oyinSlug ? { oyinSlug: opts.oyinSlug } : {}),
            ...(opts?.sessiyaId ? { sessiyaId: opts.sessiyaId } : {}),
            ...(opts?.chalKod ? { chalKod: opts.chalKod } : {}),
          }),
          timeoutMs: 6500,
        })
        const json = await res.json().catch(() => null)
        if (!res.ok || !json?.ok || !json?.mediaUrl) {
          return { ok: false, error: json?.error || 'Storis kartasini tayyorlab bo‘lmadi' }
        }

        const tg = tgWebAppOl()
        if (tg?.initData && typeof tg.shareToStory === 'function') {
          try {
            const isPremium = Boolean(tg.initDataUnsafe?.user?.is_premium)
            const params = {
              ...(json.text ? { text: json.text } : {}),
              ...(isPremium && json.widgetLink?.url ? { widget_link: json.widgetLink } : {}),
            }
            tg.shareToStory(json.mediaUrl, params)
            return { ok: true, mode: 'story', mediaUrl: json.mediaUrl }
          } catch {
            // Telegram mijozida storis mavjud emas yoki rad etildi — PNG ochamiz
          }
        }

        openExternal(json.mediaUrl)
        return {
          ok: true,
          mode: 'preview',
          mediaUrl: json.mediaUrl,
          izoh: 'Storis faqat mobil Telegramda ochiladi — tayyor 9:16 rasm ochildi, saqlab joylashingiz mumkin.',
        }
      } catch {
        return { ok: false, error: 'Internet xatosi' }
      } finally {
        storyBusyRef.current = false
      }
    },
    [openExternal],
  )

  const setClosingConfirmation = useCallback((enabled = false) => {
    const tg = tgWebAppOl()
    if (!tg || !tg.initData) return
    try {
      if (enabled) tg.enableClosingConfirmation?.()
      else tg.disableClosingConfirmation?.()
    } catch {}
  }, [])

  const toggleFullscreen = useCallback(() => {
    const tg = tgWebAppOl()
    if (!tg || !tg.initData) return
    try {
      if (tg.isFullscreen && typeof tg.exitFullscreen === 'function') {
        tg.exitFullscreen()
      } else if (typeof tg.requestFullscreen === 'function') {
        tg.expand?.()
        tg.requestFullscreen()
      } else {
        tg.expand?.()
      }
    } catch {}
  }, [])

  return {
    ...tgInfo,
    haptic,
    setBackButton,
    setClosingConfirmation,
    toggleFullscreen,
    shareDeepLink,
    shareToStory,
    openExternal,
  }
}
