// lib/auth-tekshiruv.js
// Kirish, ro'yxatdan o'tish va Google OAuth uchun sof yordamchi funksiyalar.
// Brauzerda ham, serverda ham, node:test da ham birdek ishlaydi (Prisma yo'q).

export const USERNAME_PATTERN = /^[a-z0-9._]{3,30}$/
export const PAROL_MIN = 8
export const PAROL_MAX = 72

const KORINMAS_BELGILAR = /[\u200B-\u200F\u202A-\u202E\u2060-\u206F\uFEFF\u00AD\u0000-\u001F\u007F]/g

export const BAND_USERNAMELAR = new Set([
  'admin', 'administrator', 'superadmin', 'support', 'moderator', 'system',
  'root', 'staff', 'official', 'jdakimyo', 'jda_kimyo', 'jda.kimyo', 'bot',
  'help', 'info', 'security', 'api', 'login', 'register', 'parol', 'profil',
  'ilova', 'doska', 'ustoz', 'hamkor', 'null', 'undefined', 'me', 'settings',
  'sozlama', 'auth', 'nextauth', 'webhook', 'cron', 'test', 'kimyo',
])

const BIR_MARTALIK_DOMENLAR = new Set([
  'mailinator.com', 'guerrillamail.com', 'guerrillamail.net', '10minutemail.com',
  'tempmail.com', 'temp-mail.org', 'throwawaymail.com', 'yopmail.com',
  'trashmail.com', 'sharklasers.com', 'getnada.com', 'maildrop.cc',
  'dispostable.com', 'fakeinbox.com', 'mohmal.com', 'emailondeck.com',
  'moakt.com', 'tempail.com', 'mailnesia.com', 'spamgourmet.com',
])

const EMAIL_NAQSH = /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)+$/
const QAYTISH_TAQIQ_YOLLARI = ['/login', '/register', '/parol-tiklash', '/api/auth']

/** Ko'rinmas zero-width va BiDi nazorat belgilarini olib tashlaydi */
export function korinmasBelgilarniTozala(qiymat) {
  return String(qiymat ?? '').replace(KORINMAS_BELGILAR, '')
}

/**
 * Username ni normallashtiradi va format/band-nom bo'yicha tekshiradi.
 * @returns {{ok: true, qiymat: string} | {ok: false, xato: string}}
 */
export function usernameTekshir(raw) {
  const qiymat = korinmasBelgilarniTozala(raw).trim().toLowerCase()
  if (qiymat.length < 3 || qiymat.length > 30) {
    return { ok: false, xato: 'Username 3 dan 30 tagacha belgidan iborat bo‘lishi kerak.' }
  }
  if (!USERNAME_PATTERN.test(qiymat)) {
    return {
      ok: false,
      xato: 'Username faqat kichik lotin harflar, raqamlar, "." va "_" dan iborat bo‘lishi kerak.',
    }
  }
  if (!/[a-z0-9]/.test(qiymat)) {
    return { ok: false, xato: 'Username kamida bitta harf yoki raqamni o‘z ichiga olishi kerak.' }
  }
  if (qiymat.startsWith('.') || qiymat.endsWith('.') || qiymat.includes('..')) {
    return { ok: false, xato: 'Username nuqta bilan boshlanmasin, tugamasin va ketma-ket nuqta bo‘lmasin.' }
  }
  if (BAND_USERNAMELAR.has(qiymat)) {
    return { ok: false, xato: 'Bu username tizim uchun band qilingan. Boshqa nom tanlang.' }
  }
  return { ok: true, qiymat }
}

/**
 * To'liq ismni ko'rinmas belgilardan tozalaydi va uzunligini tekshiradi.
 */
export function tozaIsmTekshir(raw, max = 80) {
  const qiymat = korinmasBelgilarniTozala(raw).replace(/\s+/g, ' ').trim()
  if (qiymat.length < 2) {
    return { ok: false, xato: 'Ism-familiya kamida 2 ta belgidan iborat bo‘lishi kerak.' }
  }
  if (qiymat.length > max) {
    return { ok: false, xato: `Ism-familiya ${max} ta belgidan oshmasin.` }
  }
  return { ok: true, qiymat }
}

/**
 * Parol uzunligi va bcrypt 72-bayt chegarasini bir xil qoida bilan tekshiradi.
 */
export function parolniTekshir(password) {
  if (typeof password !== 'string') {
    return { ok: false, xato: 'Parol matn ko‘rinishida bo‘lishi kerak.' }
  }
  if (password.trim().length === 0) {
    return { ok: false, xato: 'Parol faqat bo‘shliqlardan iborat bo‘lmasin.' }
  }
  if (password.length < PAROL_MIN) {
    return { ok: false, xato: `Parol kamida ${PAROL_MIN} ta belgidan iborat bo‘lishi kerak.` }
  }
  const bayt = new TextEncoder().encode(password).length
  if (bayt > PAROL_MAX) {
    return { ok: false, xato: `Parol juda uzun (ko‘pi bilan ${PAROL_MAX} bayt bo‘lsin).` }
  }
  return { ok: true }
}

/**
 * Email shaklan to'g'rimi va bir martalik domen emasmi.
 * @param {string} email
 * @returns {{ok: true, email: string} | {ok: false, xato: string}}
 */
export function emailniTekshir(email) {
  const manzil = korinmasBelgilarniTozala(email).trim().toLowerCase()

  if (!manzil) return { ok: false, xato: 'Email kiriting' }
  if (manzil.length > 254) return { ok: false, xato: 'Email juda uzun' }
  if (!EMAIL_NAQSH.test(manzil)) return { ok: false, xato: "Email manzili noto'g'ri yozilgan" }

  const domen = manzil.split('@')[1]
  if (domen === 'telegram.jdakimyo.uz' || domen.endsWith('.telegram.jdakimyo.uz')) {
    return {
      ok: false,
      xato: 'Ushbu tizim domenidan ro‘yxatdan o‘tish taqiqlangan.',
    }
  }
  if (BIR_MARTALIK_DOMENLAR.has(domen)) {
    return {
      ok: false,
      xato: 'Vaqtinchalik pochta xizmatlari qabul qilinmaydi. Doimiy manzilingizni kiriting.',
    }
  }

  return { ok: true, email: manzil }
}

function manzilHalqasimi(pathname) {
  return QAYTISH_TAQIQ_YOLLARI.some(
    (y) => pathname === y || pathname.startsWith(`${y}/`)
  )
}

/**
 * Ochiq yo'naltirish (open redirect) va login-halqa xavfini to'sadi.
 * Faqat sayt ichidagi xavfsiz yo'lni qaytaradi.
 */
export function xavfsizQaytishManzili(raw, fallback = '/profil', hozirgiOrigin = null) {
  if (typeof raw !== 'string') return fallback
  const matn = raw.trim()
  if (!matn || matn.startsWith('//') || matn.includes('\\')) return fallback

  try {
    const asos = hozirgiOrigin || 'https://www.jdakimyo.uz'
    if (matn.startsWith('/')) {
      const parsed = new URL(matn, asos)
      if (parsed.origin !== asos) return fallback
      if (manzilHalqasimi(parsed.pathname)) return fallback
      return `${parsed.pathname}${parsed.search}${parsed.hash}`
    }

    if (hozirgiOrigin) {
      const parsed = new URL(matn)
      if (parsed.origin !== hozirgiOrigin) return fallback
      if (manzilHalqasimi(parsed.pathname)) return fallback
      return `${parsed.pathname}${parsed.search}${parsed.hash}`
    }
  } catch {
    return fallback
  }

  return fallback
}

/**
 * NextAuth callbacks.redirect uchun bir xil origin va halqa himoyasi.
 */
export function nextAuthYonaltirishManzili(url, baseUrl) {
  const asos = (baseUrl || 'https://www.jdakimyo.uz').replace(/\/+$/, '')
  const nisbiy = xavfsizQaytishManzili(url, '/profil', asos)
  return `${asos}${nisbiy}`
}

const NEXTAUTH_XATOLARI = {
  AccessDenied: "Google orqali kirish rad etildi. Jarayonni bekor qilgan bo'lishingiz yoki hisobga ruxsat yopiq bo'lishi mumkin.",
  HisobBloklangan: "Hisobingiz bloklangan. Batafsil ma'lumot uchun administrator bilan bog'laning.",
  GoogleEmailTopilmadi: "Google hisobingizdan elektron pochta manzili olinmadi.",
  TasdiqlanmaganGoogleEmail: "Google pochtangiz tasdiqlanmagan. Avval Google hisobingizda pochtani tasdiqlang.",
  OAuthAccountNotLinked: "Ushbu email bilan boshqa kirish usuli bog'langan. Login va parol bilan kirib ko'ring.",
  Configuration: "Google kirish sozlamalarida xatolik bor. Administratorga murojaat qiling.",
  OAuthCallback: "Google bilan bog'lanishda xatolik yuz berdi. Qayta urinib ko'ring yoki oddiy login bilan kiring.",
  OAuthSignin: "Google kirish oynasini ochib bo'lmadi. Internet va qayta urinishni tekshiring.",
  OAuthCreateAccount: "Google hisobi uchun profil yaratishda muammo chiqdi. Qayta urinib ko'ring.",
  EmailCreateAccount: "Email orqali hisob yaratishda xatolik yuz berdi.",
  EmailSignin: "Email havolasi orqali kirib bo'lmadi.",
  Callback: "Tasdiqlash jarayonida xatolik yuz berdi. Qayta urinib ko'ring.",
  CredentialsSignin: "Login yoki parol noto'g'ri.",
  SessionRequired: "Davom etish uchun hisobingizga kiring.",
  Verification: "Tasdiqlash muddati tugagan. Qayta urinib ko'ring.",
  Default: "Kirishda kutilmagan xatolik yuz berdi.",
}

/**
 * NextAuth xato kodi yoki server xabarini tushunarli o'zbekcha matnga aylantiradi.
 */
export function authXatoMatni(xato, { kontekst = 'kirish' } = {}) {
  if (!xato || typeof xato !== 'string') {
    return kontekst === 'royxat'
      ? "Ro'yxatdan o'tishda xatolik yuz berdi"
      : "Kirishda xatolik yuz berdi"
  }

  const toza = xato.trim()
  if (NEXTAUTH_XATOLARI[toza]) {
    return NEXTAUTH_XATOLARI[toza]
  }

  // Texnik inglizcha/baza xabarlarini foydalanuvchiga chiqarmaymiz
  const texnikBelgilar = /(prisma|econnrefused|fetch failed|unexpected token|syntaxerror|invalid `prisma|p20\d{2}|stack|jwt|secret|oauth)/i
  if (texnikBelgilar.test(toza)) {
    return NEXTAUTH_XATOLARI.Default
  }

  return toza.slice(0, 240)
}

/**
 * JWT cookie hajmi kichik qolishi uchun faqat qisqa URL ni saqlaydi.
 */
export function xavfsizJwtAvatar(avatar) {
  if (typeof avatar !== 'string') return null
  const toza = avatar.trim()
  if (!toza || toza.length > 512 || toza.startsWith('data:')) return null
  return toza
}

/**
 * Bo'shatilgan JWT ({}) yoki muddati o'tgan doska sessiyasini rad etadi.
 */
export function sessiyaYaroqliPayload(token, hozir = Date.now()) {
  if (!token || typeof token !== 'object' || !token.sub) return false
  if (token.doskaTugaydi && hozir > Number(token.doskaTugaydi)) return false
  return true
}

/**
 * Brauzer parol menejeri React onChange ni ishga tushirmay to'ldirib qo'ygan
 * holatlarda ham yuborish vaqtida haqiqiy DOM maydon qiymatlarini oladi.
 */
export function loginFormQiymatlari(stateData, domFormData = null) {
  const holat = stateData && typeof stateData === 'object' ? stateData : {}
  const domLogin = domFormData?.get?.('login')
  const domParol = domFormData?.get?.('password')
  const login = String(
    typeof domLogin === 'string' && domLogin ? domLogin : holat.login || ''
  ).trim()
  const password = String(
    typeof domParol === 'string' && domParol ? domParol : holat.password || ''
  )
  return { login, password }
}

/**
 * Ro'yxatdan o'tish maydonlarini bir xilda normallashtiradi
 * (qo'lda yozilganda ham, brauzer autofill qilganida ham).
 */
export function registerMaydonNormallashtir(name, value) {
  const matn = typeof value === 'string' ? value : ''
  if (name === 'username') return matn.toLowerCase().replace(/\s/g, '')
  if (name === 'email') return matn.replace(/\s/g, '')
  return matn
}
