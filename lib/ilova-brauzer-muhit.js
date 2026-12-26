// lib/ilova-brauzer-muhit.js
// Mobil qurilma, ichki WebView (Telegram, Instagram, TikTok, Threads, Facebook va b.)
// hamda oddiy brauzerni aniqlash uchun sof yordamchi modul.

export function qurilmaVaBrauzerAniqla(opts = {}) {
  const nav = typeof navigator !== 'undefined' ? navigator : {}
  const doc = typeof document !== 'undefined' ? document : {}
  const win = opts.windowObj !== undefined ? opts.windowObj : (typeof window !== 'undefined' ? window : null)

  const ua = String(opts.ua !== undefined ? opts.ua : (nav.userAgent || ''))
  const platform = String(opts.platform !== undefined ? opts.platform : (nav.platform || ''))
  const maxTouchPoints = Number(
    opts.maxTouchPoints !== undefined ? opts.maxTouchPoints : (nav.maxTouchPoints || 0),
  )
  const referrer = String(opts.referrer !== undefined ? opts.referrer : (doc.referrer || ''))

  const ios =
    /iPhone|iPad|iPod/i.test(ua) ||
    (platform === 'MacIntel' && maxTouchPoints > 1)
  const ipad =
    /iPad/i.test(ua) ||
    (platform === 'MacIntel' && maxTouchPoints > 1)
  const android = /Android/i.test(ua)

  const standalone =
    opts.standalone !== undefined
      ? Boolean(opts.standalone)
      : Boolean(
          nav.standalone ||
            (win &&
              typeof win.matchMedia === 'function' &&
              (win.matchMedia('(display-mode: standalone)').matches ||
                win.matchMedia('(display-mode: fullscreen)').matches)),
        )

  const telegramProxy = Boolean(
    win?.TelegramWebviewProxy ||
      win?.Telegram?.WebApp?.initDataUnsafe ||
      win?.TelegramGameProxy,
  )
  const telegramRef =
    /^android-app:\/\/(?:org\.telegram\.|org\.thunderdog\.challegram|nekox\.messenger|tw\.nekomimi\.nekogram|org\.vidogram)/i.test(referrer) ||
    /^https?:\/\/(?:t\.me|telegram\.me|web\.telegram\.org)\//i.test(referrer)

  let ichki = false
  let manba = ''
  let manbaTur = ''

  if (/Telegram/i.test(ua) || telegramProxy || telegramRef) {
    ichki = true
    manba = 'Telegram'
    manbaTur = 'telegram'
  } else if (/Instagram/i.test(ua) || /^android-app:\/\/com\.instagram\./i.test(referrer)) {
    ichki = true
    manba = 'Instagram'
    manbaTur = 'instagram'
  } else if (/Barcelona/i.test(ua)) {
    ichki = true
    manba = 'Threads'
    manbaTur = 'threads'
  } else if (
    /FBAN|FBAV|FB_IAB|FBIOS|Messenger/i.test(ua) ||
    /^android-app:\/\/com\.facebook\./i.test(referrer)
  ) {
    ichki = true
    manba = 'Facebook'
    manbaTur = 'facebook'
  } else if (/BytedanceWebview|musical_ly|TikTok|ByteLocale/i.test(ua)) {
    ichki = true
    manba = 'TikTok'
    manbaTur = 'tiktok'
  } else if (/WhatsApp/i.test(ua) || /^android-app:\/\/com\.whatsapp/i.test(referrer)) {
    ichki = true
    manba = 'WhatsApp'
    manbaTur = 'whatsapp'
  } else if (/Snapchat/i.test(ua)) {
    ichki = true
    manba = 'Snapchat'
    manbaTur = 'snapchat'
  } else if (/; wv\)|\bWebView\b|MicroMessenger|Line\/|VKClient|LinkedInApp/i.test(ua)) {
    ichki = true
    manba = 'Ichki brauzer'
    manbaTur = 'webview'
  } else if (
    ios &&
    !standalone &&
    !/Safari\//i.test(ua) &&
    !/CriOS|FxiOS|EdgiOS|OPiOS|YaBrowser|DuckDuckGo/i.test(ua)
  ) {
    ichki = true
    manba = 'Ichki brauzer'
    manbaTur = 'webview'
  }

  let brauzer = 'boshqa'
  let brauzerNomi = 'Brauzer'

  if (ios) {
    if (/CriOS/i.test(ua)) {
      brauzer = 'ios_chrome'
      brauzerNomi = 'Chrome'
    } else if (/YaBrowser/i.test(ua)) {
      brauzer = 'ios_yandex'
      brauzerNomi = 'Yandex'
    } else if (/FxiOS/i.test(ua)) {
      brauzer = 'ios_firefox'
      brauzerNomi = 'Firefox'
    } else if (/EdgiOS/i.test(ua)) {
      brauzer = 'ios_edge'
      brauzerNomi = 'Edge'
    } else if (/OPiOS/i.test(ua)) {
      brauzer = 'ios_opera'
      brauzerNomi = 'Opera'
    } else {
      brauzer = 'safari'
      brauzerNomi = 'Safari'
    }
  } else if (android) {
    if (/SamsungBrowser/i.test(ua)) {
      brauzer = 'samsung'
      brauzerNomi = 'Samsung Internet'
    } else if (/YaBrowser/i.test(ua)) {
      brauzer = 'yandex'
      brauzerNomi = 'Yandex Browser'
    } else if (/MiuiBrowser|XiaoMi/i.test(ua)) {
      brauzer = 'miui'
      brauzerNomi = 'Mi Browser'
    } else if (/HuaweiBrowser|HBPC/i.test(ua)) {
      brauzer = 'huawei'
      brauzerNomi = 'Huawei Browser'
    } else if (/Firefox/i.test(ua)) {
      brauzer = 'firefox'
      brauzerNomi = 'Firefox'
    } else if (/OPR\/|Opera/i.test(ua)) {
      brauzer = 'opera'
      brauzerNomi = 'Opera'
    } else if (/EdgA\/|Edg\//i.test(ua)) {
      brauzer = 'edge'
      brauzerNomi = 'Edge'
    } else if (/Chrome\//i.test(ua)) {
      brauzer = 'chrome'
      brauzerNomi = 'Chrome'
    } else {
      brauzer = 'boshqa'
      brauzerNomi = 'Brauzer'
    }
  }

  return { ios, ipad, android, ichki, manba, manbaTur, brauzer, brauzerNomi }
}

export function aniqIchkiWebViewmi(opts = {}) {
  const nav = typeof navigator !== 'undefined' ? navigator : {}
  const doc = typeof document !== 'undefined' ? document : {}
  const win = opts.windowObj !== undefined ? opts.windowObj : (typeof window !== 'undefined' ? window : null)
  const ua = String(opts.ua !== undefined ? opts.ua : (nav.userAgent || ''))
  const referrer = String(opts.referrer !== undefined ? opts.referrer : (doc.referrer || ''))

  const telegramProxy = Boolean(
    win?.TelegramWebviewProxy ||
      win?.Telegram?.WebApp?.initDataUnsafe ||
      win?.TelegramGameProxy,
  )
  const telegramRef =
    /^android-app:\/\/(?:org\.telegram\.|org\.thunderdog\.challegram|nekox\.messenger|tw\.nekomimi\.nekogram|org\.vidogram)/i.test(referrer) ||
    /^https?:\/\/(?:t\.me|telegram\.me|web\.telegram\.org)\//i.test(referrer)

  if (telegramProxy || telegramRef) return true
  if (
    /^android-app:\/\/(?:com\.instagram\.|com\.facebook\.|com\.whatsapp)/i.test(referrer)
  ) {
    return true
  }
  return /Telegram|Instagram|Barcelona|FBAN|FBAV|FB_IAB|FBIOS|Messenger|BytedanceWebview|musical_ly|TikTok|ByteLocale|WhatsApp|Snapchat|; wv\)|\bWebView\b|MicroMessenger|Line\/|VKClient|LinkedInApp/i.test(ua)
}

export function ichkiWebViewBrauzermi(opts = {}) {
  return Boolean(qurilmaVaBrauzerAniqla(opts).ichki)
}

export function tashqiBrauzerIntentYasa(yol = '/ilova', host = 'www.jdakimyo.uz') {
  const raw = String(yol || '').trim()
  const tozaYol = raw ? (raw.startsWith('/') ? raw : `/${raw}`) : '/ilova'
  const fallback = encodeURIComponent(`https://${host}${tozaYol}`)
  return `intent://${host}${tozaYol}#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=${fallback};end`
}

export async function matnniNusxala(matn) {
  const qiymat = String(matn ?? '')
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(qiymat)
      return true
    }
  } catch {
    // WebView (Instagram/Telegram) clipboard API ni rad etsa execCommand zaxirasi ishlaydi
  }
  if (typeof document === 'undefined' || !document.body) return false
  let el = null
  try {
    el = document.createElement('textarea')
    el.value = qiymat
    el.setAttribute('readonly', '')
    el.style.position = 'fixed'
    el.style.top = '0'
    el.style.left = '-9999px'
    el.style.opacity = '0'
    el.style.fontSize = '16px'
    document.body.appendChild(el)
    el.focus()
    el.select()
    el.setSelectionRange(0, 99999)
    return Boolean(typeof document.execCommand === 'function' && document.execCommand('copy'))
  } catch {
    return false
  } finally {
    if (el && el.parentNode) el.parentNode.removeChild(el)
  }
}
