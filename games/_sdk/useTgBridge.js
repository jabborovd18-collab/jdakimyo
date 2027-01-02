'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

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
  })
  const backCbRef = useRef(null)

  useEffect(() => {
    const tg = tgWebAppOl()
    if (!tg) return undefined

    const initData = String(tg.initData || '')
    const isTelegram = Boolean(initData)
    setTgInfo({
      isTelegram,
      initData,
      startParam: String(tg.initDataUnsafe?.start_param || ''),
      platform: String(tg.platform || 'unknown'),
      tgUser: tg.initDataUnsafe?.user || null,
    })

    if (!isTelegram) return undefined

    try { tg.ready?.() } catch {}
    try { tg.expand?.() } catch {}
    try { tg.disableVerticalSwipes?.() } catch {}

    const plat = String(tg.platform || '').toLowerCase()
    if (plat === 'ios' || plat === 'android') {
      try {
        if (typeof tg.requestFullscreen === 'function' && !tg.isFullscreen) {
          tg.requestFullscreen()
        }
      } catch {}
    }

    safeAreaYangila(tg)
    const onSafeArea = () => safeAreaYangila(tg)
    try {
      tg.onEvent?.('safeAreaChanged', onSafeArea)
      tg.onEvent?.('contentSafeAreaChanged', onSafeArea)
      tg.onEvent?.('viewportChanged', onSafeArea)
    } catch {}

    return () => {
      try {
        tg.offEvent?.('safeAreaChanged', onSafeArea)
        tg.offEvent?.('contentSafeAreaChanged', onSafeArea)
        tg.offEvent?.('viewportChanged', onSafeArea)
      } catch {}
    }
  }, [])

  // Ranglarni joriy temaga moslash
  useEffect(() => {
    const tg = tgWebAppOl()
    if (!tg || !tg.initData) return
    const rang = tema === 'light' ? '#eaf6fa' : '#04090d'
    try { tg.setHeaderColor?.(rang) } catch {}
    try { tg.setBackgroundColor?.(rang) } catch {}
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

  const shareDeepLink = useCallback((startParam, text = 'JDA Kimyo o‘yinida bellashamiz!') => {
    const bot = (process.env.NEXT_PUBLIC_TELEGRAM_BOT_USERNAME || 'jdakimyouzbot').replace(/^@/, '')
    const appUrl = startParam
      ? `https://t.me/${bot}?start=${encodeURIComponent(startParam)}`
      : `https://t.me/${bot}`
    const shareUrl = `https://t.me/share/url?url=${encodeURIComponent(appUrl)}&text=${encodeURIComponent(text)}`
    const tg = tgWebAppOl()
    if (tg?.openTelegramLink) {
      try { tg.openTelegramLink(shareUrl); return } catch {}
    }
    if (typeof window !== 'undefined') window.open(shareUrl, '_blank', 'noopener,noreferrer')
  }, [])

  const openExternal = useCallback((url) => {
    const tg = tgWebAppOl()
    if (tg?.openLink) {
      try { tg.openLink(url); return } catch {}
    }
    if (typeof window !== 'undefined') window.open(url, '_blank', 'noopener,noreferrer')
  }, [])

  const setClosingConfirmation = useCallback((enabled = false) => {
    const tg = tgWebAppOl()
    if (!tg || !tg.initData) return
    try {
      if (enabled) tg.enableClosingConfirmation?.()
      else tg.disableClosingConfirmation?.()
    } catch {}
  }, [])

  return {
    ...tgInfo,
    haptic,
    setBackButton,
    setClosingConfirmation,
    shareDeepLink,
    openExternal,
  }
}
