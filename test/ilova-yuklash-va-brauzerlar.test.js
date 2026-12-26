import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import {
  aniqIchkiWebViewmi,
  ichkiWebViewBrauzermi,
  qurilmaVaBrauzerAniqla,
  tashqiBrauzerIntentYasa,
} from '../lib/ilova-brauzer-muhit.js'

const ROOT = path.resolve(import.meta.dirname, '..')
const oqi = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8')

test('qurilmaVaBrauzerAniqla: Telegram, Instagram va boshqa WebView lar to‘g‘ri aniqlanadi', () => {
  const androidChromeUa =
    'Mozilla/5.0 (Linux; Android 14; SM-S918B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Mobile Safari/537.36'

  // Telegram Android Custom Tab (UA da Telegram yo'q, lekin referrer android-app://org.telegram.messenger/)
  for (const ref of [
    'android-app://org.telegram.messenger/',
    'android-app://org.thunderdog.challegram/',
    'android-app://nekox.messenger/',
    'android-app://tw.nekomimi.nekogram/',
    'android-app://org.vidogram/',
    'https://t.me/jdakimyouz',
  ]) {
    const r = qurilmaVaBrauzerAniqla({ ua: androidChromeUa, referrer: ref, standalone: false })
    assert.equal(r.ichki, true, `Telegram referrer aniqlanmadi: ${ref}`)
    assert.equal(r.manbaTur, 'telegram')
    assert.equal(r.manba, 'Telegram')
  }

  // Telegram iOS WKWebView / TelegramWebviewProxy / Mini App
  const iosWkUa =
    'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148'
  const tgProxy = qurilmaVaBrauzerAniqla({
    ua: iosWkUa,
    standalone: false,
    windowObj: { TelegramWebviewProxy: {} },
  })
  assert.equal(tgProxy.ichki, true)
  assert.equal(tgProxy.manbaTur, 'telegram')
  assert.equal(tgProxy.ios, true)

  const tgMiniApp = qurilmaVaBrauzerAniqla({
    ua: androidChromeUa,
    standalone: false,
    windowObj: { Telegram: { WebApp: { initDataUnsafe: {} } } },
  })
  assert.equal(tgMiniApp.ichki, true)
  assert.equal(tgMiniApp.manbaTur, 'telegram')

  // Instagram Android & iOS
  const igAndroid = qurilmaVaBrauzerAniqla({
    ua: 'Mozilla/5.0 (Linux; Android 13; Redmi) AppleWebKit/537.36 Mobile Safari/537.36 Instagram 320.0.0.34.109 Android',
    standalone: false,
  })
  assert.equal(igAndroid.ichki, true)
  assert.equal(igAndroid.manbaTur, 'instagram')
  assert.equal(igAndroid.android, true)

  const igIos = qurilmaVaBrauzerAniqla({
    ua: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Instagram 320.0.0',
    standalone: false,
  })
  assert.equal(igIos.ichki, true)
  assert.equal(igIos.manbaTur, 'instagram')
  assert.equal(igIos.ios, true)

  // TikTok, Threads, Facebook, WhatsApp, Snapchat, generic WebView
  const tarmoqlar = [
    ['BytedanceWebview TikTok', 'tiktok'],
    ['Barcelona 310.0', 'threads'],
    ['FB_IAB/FB4A;FBAV/450.0', 'facebook'],
    ['FBAN/FBIOS;FBAV/450.0', 'facebook'],
    ['WhatsApp/2.24', 'whatsapp'],
    ['Snapchat/12.80', 'snapchat'],
    ['Linux; Android 12; Pixel 6; wv) AppleWebKit/537.36 Chrome/120.0 Mobile Safari/537.36', 'webview'],
  ]
  for (const [ua, kutilgan] of tarmoqlar) {
    const r = qurilmaVaBrauzerAniqla({ ua, standalone: false })
    assert.equal(r.ichki, true, `WebView aniqlanmadi: ${ua}`)
    assert.equal(r.manbaTur, kutilgan)
    assert.equal(ichkiWebViewBrauzermi({ ua, standalone: false }), true)
  }

  // MUHIM: iOS standalone PWA da UA ichida Safari/ bo'lmaydi, lekin ichki=false bo'lishi SHART
  const iosStandalone = qurilmaVaBrauzerAniqla({ ua: iosWkUa, standalone: true })
  assert.equal(iosStandalone.ios, true)
  assert.equal(iosStandalone.ichki, false)

  // iOS WKWebView standalone bo'lmaganda ichki=true bo'ladi
  const iosNotStandalone = qurilmaVaBrauzerAniqla({ ua: iosWkUa, standalone: false })
  assert.equal(iosNotStandalone.ichki, true)
  assert.equal(iosNotStandalone.manbaTur, 'webview')

  // Oddiy Android va iOS brauzerlari
  assert.equal(qurilmaVaBrauzerAniqla({ ua: androidChromeUa, standalone: false }).brauzer, 'chrome')
  assert.equal(
    qurilmaVaBrauzerAniqla({ ua: `${androidChromeUa} SamsungBrowser/25.0`, standalone: false }).brauzer,
    'samsung',
  )
  assert.equal(
    qurilmaVaBrauzerAniqla({ ua: `${androidChromeUa} YaBrowser/24.1`, standalone: false }).brauzer,
    'yandex',
  )
  assert.equal(
    qurilmaVaBrauzerAniqla({ ua: `${androidChromeUa} MiuiBrowser/14.0`, standalone: false }).brauzer,
    'miui',
  )
  assert.equal(
    qurilmaVaBrauzerAniqla({ ua: 'Mozilla/5.0 (Android 14; Mobile; rv:129.0) Gecko/129.0 Firefox/129.0', standalone: false }).brauzer,
    'firefox',
  )
  assert.equal(
    qurilmaVaBrauzerAniqla({ ua: `${androidChromeUa} HuaweiBrowser/15.0`, standalone: false }).brauzer,
    'huawei',
  )

  const iosSafariUa =
    'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1'
  assert.equal(qurilmaVaBrauzerAniqla({ ua: iosSafariUa, standalone: false }).brauzer, 'safari')
  assert.equal(qurilmaVaBrauzerAniqla({ ua: iosSafariUa, standalone: false }).ichki, false)

  const iosChromeUa =
    'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/128.0.6613.98 Mobile/15E148 Safari/604.1'
  assert.equal(qurilmaVaBrauzerAniqla({ ua: iosChromeUa, standalone: false }).brauzer, 'ios_chrome')
  assert.equal(qurilmaVaBrauzerAniqla({ ua: iosChromeUa, standalone: false }).ichki, false)

  const iosYandexUa =
    'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) YaBrowser/24.1 Mobile/15E148 Safari/604.1'
  assert.equal(qurilmaVaBrauzerAniqla({ ua: iosYandexUa, standalone: false }).brauzer, 'ios_yandex')

  const ipadUa =
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15'
  const ipad = qurilmaVaBrauzerAniqla({ ua: ipadUa, platform: 'MacIntel', maxTouchPoints: 5, standalone: false })
  assert.equal(ipad.ios, true)
  assert.equal(ipad.ipad, true)
})

test('tashqiBrauzerIntentYasa: S.browser_fallback_url va duel query saqlanadi', () => {
  const url = tashqiBrauzerIntentYasa('/ilova/duel?duel=ABC123')
  assert.match(url, /^intent:\/\/www\.jdakimyo\.uz\/ilova\/duel\?duel=ABC123#Intent;/)
  assert.match(url, /package=com\.android\.chrome;/)
  assert.match(
    url,
    new RegExp(`S\\.browser_fallback_url=${encodeURIComponent('https://www.jdakimyo.uz/ilova/duel?duel=ABC123').replace(/[.*+?^${}()|[\]\\]/g, '\\$&')};end$`),
  )
})

test('Integratsiya: yuklash, Telegram, Instagram, video dialog, CSP va in-app Telegram ulash', () => {
  const ilovaLayout = oqi('app/ilova/layout.js')
  assert.match(ilovaLayout, /window\.__jdaBip/)
  assert.match(ilovaLayout, /jda-bip/)
  assert.match(ilovaLayout, /jda-installed/)

  const kursIlova = oqi('app/ilova/kurs/IlovaKursIlova.jsx')
  assert.match(kursIlova, /qurilmaVaBrauzerAniqla/)
  assert.match(kursIlova, /aniqIchkiWebViewmi/)
  assert.match(kursIlova, /<= 1368/)
  assert.match(kursIlova, /if \(!mobil \|\| standalone\)/)
  assert.match(kursIlova, /taklifKutilmoqda/)
  assert.match(kursIlova, /ornatilmoqda/)
  assert.match(kursIlova, /userChoice/)
  assert.match(kursIlova, /Yuklanmoqda…/)
  assert.doesNotMatch(kursIlova, /display-mode: minimal-ui/)

  const modallar = oqi('app/ilova/kurs/IlovaModallarQobiq.jsx')
  assert.match(modallar, /BurchakKorsatkich/)
  assert.match(modallar, /Havola nusxalandi!/)
  assert.match(modallar, /O‘rnatish tayyorlanmoqda…/)
  assert.match(modallar, /Bepul · 1 soniyada bosh ekranga qo‘shiladi/)
  assert.match(modallar, /matnniNusxala/)
  assert.match(modallar, /tashqiBrauzerIntentYasa/)
  assert.match(modallar, /text-\[16px\]/)
  assert.match(modallar, /duelKod/)
  assert.match(modallar, /kompas/)
  assert.match(modallar, /Ilova o‘rnatilmoqda…/)
  assert.doesNotMatch(modallar, /Ilovani ochish/)
  assert.doesNotMatch(modallar, /#ochish/)

  // aniqIchkiWebViewmi tekshiruvi: WebView lar true, iOS standalone PWA va oddiy brauzer false
  assert.equal(aniqIchkiWebViewmi({ ua: 'Instagram 320.0 Android' }), true)
  assert.equal(aniqIchkiWebViewmi({ ua: 'Mozilla/5.0 Chrome/128.0', referrer: 'android-app://org.telegram.messenger/' }), true)
  assert.equal(aniqIchkiWebViewmi({ ua: 'FB_IAB/FB4A;FBAV/450.0' }), true)
  assert.equal(aniqIchkiWebViewmi({ ua: 'BytedanceWebview TikTok' }), true)
  assert.equal(aniqIchkiWebViewmi({ ua: 'Linux; Android 12; Pixel 6; wv) Chrome/120.0' }), true)
  assert.equal(
    aniqIchkiWebViewmi({
      ua: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148',
    }),
    false,
  )
  assert.equal(
    aniqIchkiWebViewmi({
      ua: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 Version/17.5 Mobile/15E148 Safari/604.1',
    }),
    false,
  )
  assert.equal(
    aniqIchkiWebViewmi({
      ua: 'Mozilla/5.0 (Linux; Android 14; SM-S918B) AppleWebKit/537.36 Chrome/128.0.0.0 Mobile Safari/537.36',
    }),
    false,
  )

  const boshSahifa = oqi('app/page.js')
  assert.match(boshSahifa, /typeof oyna\.current\.showModal === "function"/)
  assert.match(boshSahifa, /poster: "\/ilova\/kurs\/yorliq\/android\.png\?v=ovoz2"/)

  const nextConfig = oqi('next.config.mjs')
  assert.match(nextConfig, /https:\/\/web\.telegram\.org https:\/\/webk\.telegram\.org https:\/\/webz\.telegram\.org/)
  assert.match(nextConfig, /source: '\/admin\/:path\*'/)
  assert.match(nextConfig, /value: 'DENY'/)

  const tgWebhook = oqi('app/api/telegram/webhook/route.js')
  assert.match(tgWebhook, /📲 Ilovani o‘rnatish/)
  assert.match(tgWebhook, /\$\{SAYT\}\/ilova/)

  const profilTg = oqi('app/ilova/kurs/IlovaProfilModalVaTelegram.jsx')
  assert.match(profilTg, /TelegramUlash/)
  assert.match(profilTg, /setTgModalOchiq\(true\)/)
})
