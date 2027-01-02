// lib/telegram.js
//
// Telegram bot bilan ishlashning yagona joyi.
//
// NEGA WEBHOOK, POLLING EMAS. Klassik botlar Telegramdan yangiliklarni
// uzluksiz so'rab turadi (long polling) — buning uchun doim ishlab
// turadigan jarayon kerak. Vercel funksiyalari esa so'rov kelganda
// uyg'onadi va javob bergach o'chadi, ya'ni polling u yerda UMUMAN
// ishlamaydi. Webhook'da esa Telegram o'zi bizga so'rov yuboradi —
// bu serverless bilan tabiiy mos keladi va alohida hosting kerak emas.
//
// NEGA PAKET YO'Q. `node-telegram-bot-api` va shunga o'xshashlar
// polling, fayl tizimi va uzoq yashaydigan holatga mo'ljallangan.
// Bizga kerak bo'lgani — ikkita HTTP so'rov. lib/pochta.js bilan bir xil
// yondashuv.

// Sukut bo'yicha haqiqiy Telegram. `TELEGRAM_API_BASE` faqat sinov
// uchun: soxta token bilan bot NIMA YOZISHINI ko'rib bo'lmaydi —
// Telegram 401 qaytaradi va matn hech qayerda ko'rinmaydi. Mahalliy
// mock server qo'yilsa, xabar matni o'qib ko'riladi.
const API = process.env.TELEGRAM_API_BASE || 'https://api.telegram.org/bot'

/** Bot tokeni qo'yilganmi */
export function telegramSozlanganmi() {
  return Boolean(process.env.TELEGRAM_BOT_TOKEN)
}

/**
 * Telegram HTML rejimi uchun matnni zararsizlantiradi.
 *
 * Foydalanuvchi nomi va sayt matnlari xabarga tushadi. Himoyalanmasa
 * `<` belgisi bo'lgan har qanday matn Telegram tomonidan rad etiladi
 * (400 Bad Request) — ya'ni bu faqat xavfsizlik emas, ishlashi
 * masalasi ham.
 */
export function tgHimoyala(matn) {
  return String(matn ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
}

/**
 * Telegram API ga so'rov.
 *
 * MUDDAT QO'YILGAN. Bu funksiya foydalanuvchi kutayotgan so'rov
 * ichidan chaqiriladi (masalan admin tanga berganda). Telegram sekin
 * javob bersa, butun amal shunga bog'lanib qolardi.
 */
async function sora(usul, tana, muddatMs = 4000, qaytaUrindi = false) {
  if (!telegramSozlanganmi()) {
    return { ok: false, sabab: 'sozlanmagan' }
  }

  const uzgich = new AbortController()
  const soat = setTimeout(() => uzgich.abort(), muddatMs)

  try {
    const javob = await fetch(`${API}${process.env.TELEGRAM_BOT_TOKEN}/${usul}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(tana),
      signal: uzgich.signal,
    })

    const natija = await javob.json().catch(() => null)

    if (!javob.ok || !natija?.ok) {
      // TEZLIK CHEGARASI. Telegram ko'p xabar yuborilganda 429 va
      // `retry_after` qaytaradi. Bu xato emas — "biroz kutib turing"
      // degani. Bir marta kutib qayta urinamiz; qayta-qayta urinsak
      // funksiya vaqt chegarasiga urilardi.
      const kutish = natija?.parameters?.retry_after
      if (natija?.error_code === 429 && kutish && kutish <= 5 && !qaytaUrindi) {
        clearTimeout(soat)
        await new Promise((r) => setTimeout(r, (kutish + 0.5) * 1000))
        return sora(usul, tana, muddatMs, true)
      }

      // Telegram xatolari ko'p va o'tkinchi (odam botni bloklagan,
      // chat o'chirilgan). Ularni konsolga yozamiz, lekin chaqiruvchi
      // amalni yiqitmaymiz.
      console.error('[Telegram]', usul, javob.status, natija?.description || '')
      return { ok: false, sabab: natija?.description || `holat ${javob.status}`, kod: natija?.error_code }
    }

    return { ok: true, natija: natija.result }
  } catch (e) {
    console.error('[Telegram]', usul, e.name === 'AbortError' ? 'vaqt tugadi' : e.message)
    return { ok: false, sabab: e.name === 'AbortError' ? 'vaqt tugadi' : e.message }
  } finally {
    clearTimeout(soat)
  }
}

/**
 * Ulanishni bazadan o'chirish kerakmi.
 *
 * NEGA KERAK. Odam botni bloklasa yoki chatni o'chirsa, Telegram har
 * safar xato qaytaradi. Yozuv bazada qolaversa, har e'londa o'sha
 * o'lik manzilga urinib, vaqt va tezlik kvotasi behuda sarflanadi.
 * Bu xatolar O'TKINCHI EMAS — qayta urinish yordam bermaydi, yozuvni
 * olib tashlash kerak.
 */
export function ulanishOlikmi(natija) {
  if (natija.ok) return false
  const s = String(natija.sabab || '').toLowerCase()
  return (
    natija.kod === 403 ||
    s.includes('bot was blocked') ||
    s.includes('user is deactivated') ||
    s.includes('chat not found')
  )
}

/**
 * Sarlavha oldiga qo'yiladigan belgi.
 *
 * NEGA KERAK. Bildirishnoma turining o'z ikonkasi bor (`TURLAR`),
 * lekin sarlavhaning O'ZI ham ko'pincha emoji bilan boshlanadi —
 * "🎁 falonchi sizga sovg'a yubordi". Ikkalasi qo'shilsa "🎁 🎁 ..."
 * bo'lib chiqadi. Saytdagi ro'yxatda ikonka alohida ustunda turadi,
 * shuning uchun u yerda bu ko'rinmaydi; Telegramda esa hammasi
 * bitta qatorda.
 *
 * @returns {string} bo'sh satr yoki "ikonka + probel"
 */
export function sarlavhaBelgisi(icon, sarlavha) {
  if (!icon) return ''
  // `Extended_Pictographic` — barcha emoji, jumladan birlashgan
  // shakllar (👨‍🏫). Oddiy diapazon tekshiruvi ularni o'tkazib yuborardi.
  if (/^\p{Extended_Pictographic}/u.test(String(sarlavha || '').trim())) return ''
  return `${icon} `
}

/**
 * Yozuv maydoni ostidagi doimiy tugmalar.
 *
 * NEGA KERAK. Buyruqni eslab qolish va qo'lda yozish — telefonda
 * ortiqcha ish. Doimiy tugmalar botni menyuga aylantiradi: odam
 * "/xabarlar" deb terib o'tirmaydi, tugmani bosadi.
 *
 * Matnlar webhook'dagi tugmalar bilan AYNAN bir xil bo'lishi kerak —
 * bot kelgan matnni shu bo'yicha taniydi.
 */
export const TUGMALAR = {
  oyinlar: '🎮 Kimyo O‘yinlari',
  ulash: '🔗 Hisobni ulash',
  xabarlar: '🔔 Xabarlar',
  holat: '👤 Holat',
  yordam: 'ℹ️ Yordam',
}

export const TG_ARENA_URL = process.env.TG_ARENA_URL || 'https://www.jdakimyo.uz/tg'

/**
 * Doimiy klaviatura tuzilishi — faqat o‘yinlar va sayt bildirishnomalari.
 */
export function doimiyKlaviatura({ shaxsiy = true } = {}) {
  const qatorlar = []
  if (shaxsiy) {
    qatorlar.push([{ text: TUGMALAR.oyinlar, web_app: { url: TG_ARENA_URL } }])
  }
  qatorlar.push(
    [{ text: TUGMALAR.xabarlar }, { text: TUGMALAR.ulash }],
    [{ text: TUGMALAR.holat }, { text: TUGMALAR.yordam }],
  )
  return {
    keyboard: qatorlar,
    // Telefonda klaviatura joyni yemasin
    resize_keyboard: true,
    is_persistent: true,
  }
}

/**
 * Xabar yuboradi.
 *
 * @param {string} chatId
 * @param {string} matn HTML rejimida (chaqiruvchi tgHimoyala qiladi)
 * @param {{havola?: {matn: string, url: string},
 *          havolalar?: {matn: string, url: string}[],
 *          klaviatura?: boolean, klaviaturaniOchir?: boolean}} [qoshimcha]
 */
/** Telegram chegaralari — xabar rad etilmasin uchun oldindan bilamiz */
export const CHEGARA = {
  /** sendMessage matni */
  matn: 4096,
  /** sendPhoto / sendDocument izohi — matndan TO'RT BARAVAR qisqa */
  izoh: 1024,
}

/**
 * Telegram `reply_markup` obyektini yagona tartibda tuzadi.
 * Inline havolalar ustunroq: ular aynan shu xabarga tegishli.
 */
function qurReplyMarkup(qoshimcha = {}, { shaxsiy = true } = {}) {
  if (Array.isArray(qoshimcha.havolalar) && qoshimcha.havolalar.length) {
    const qatorlar = qoshimcha.havolalar
      .filter((h) => h?.url || h?.webAppUrl)
      .map((h) => [
        h.webAppUrl
          ? shaxsiy
            ? { text: h.matn, web_app: { url: h.webAppUrl } }
            : { text: h.matn, url: `https://t.me/${String(process.env.TELEGRAM_BOT_USERNAME || 'jdakimyouzbot').replace(/^@/, '')}?start=arena` }
          : { text: h.matn, url: h.url },
      ])
    if (qatorlar.length) return { inline_keyboard: qatorlar }
  }
  if (qoshimcha.havola?.webAppUrl) {
    return {
      inline_keyboard: [[
        shaxsiy
          ? { text: qoshimcha.havola.matn, web_app: { url: qoshimcha.havola.webAppUrl } }
          : { text: qoshimcha.havola.matn, url: `https://t.me/${String(process.env.TELEGRAM_BOT_USERNAME || 'jdakimyouzbot').replace(/^@/, '')}?start=arena` },
      ]],
    }
  }
  if (qoshimcha.havola?.url) {
    return {
      inline_keyboard: [[{ text: qoshimcha.havola.matn, url: qoshimcha.havola.url }]],
    }
  }
  if (qoshimcha.klaviatura) return doimiyKlaviatura({ shaxsiy })
  if (qoshimcha.klaviaturaniOchir) return { remove_keyboard: true }
  if (qoshimcha.reply_markup) return qoshimcha.reply_markup
  return null
}

export async function telegramYubor(chatId, matn, qoshimcha = {}) {
  const shaxsiy = !String(chatId || '').trim().startsWith('-')
  const tana = {
    chat_id: chatId,
    text: matn,
    parse_mode: 'HTML',
    // Havolalar oldindan ko'rsatilmasin: xabar qisqa bo'lib qolsin
    link_preview_options: { is_disabled: true },
  }

  // Inline tugma va doimiy klaviatura BIR XABARDA bo'la olmaydi —
  // Telegram `reply_markup` ni bittagina qabul qiladi.
  const markup = qurReplyMarkup(qoshimcha, { shaxsiy })
  if (markup) tana.reply_markup = markup

  return sora('sendMessage', tana)
}

/**
 * Rasmli xabar.
 *
 * NEGA URL BILAN, FAYL YUKLAMASDAN. Telegram rasmni manzil bo'yicha
 * o'zi yuklab oladi — bizga faylni ikkinchi marta uzatish shart emas.
 * Rasm allaqachon Vercel Blob'da yotadi va manzili ochiq.
 *
 * DIQQAT: izoh chegarasi 1024 belgi, oddiy xabarda esa 4096. Uzun
 * matnni rasm bilan yuborib bo'lmaydi — chaqiruvchi buni oldindan
 * tekshirishi kerak.
 */
export async function telegramRasmYubor(chatId, rasmUrl, izoh, qoshimcha = {}) {
  const tana = {
    chat_id: chatId,
    photo: rasmUrl,
    caption: izoh || undefined,
    parse_mode: 'HTML',
  }

  const markup = qurReplyMarkup(qoshimcha)
  if (markup) tana.reply_markup = markup

  // Rasmni Telegram tashqi manzildan yuklab oladi — bu oddiy
  // xabardan sekinroq, shuning uchun muddat uzunroq
  return sora('sendPhoto', tana, 15000)
}

/**
 * PDF yoki boshqa hujjatni Telegramga to'g'ridan-to'g'ri fayl qilib yuboradi.
 */
export async function telegramHujjatYubor(chatId, buffer, faylNomi = 'JDA-Kimyo-Yechim.pdf', izoh = '', qoshimcha = {}) {
  if (!telegramSozlanganmi()) return { ok: false, sabab: 'sozlanmagan' }

  const uzgich = new AbortController()
  const soat = setTimeout(() => uzgich.abort(), 15000)

  try {
    const formData = new FormData()
    formData.append('chat_id', String(chatId))
    if (izoh) {
      formData.append('caption', String(izoh).slice(0, CHEGARA.izoh))
      formData.append('parse_mode', 'HTML')
    }
    const markup = qurReplyMarkup(qoshimcha)
    if (markup) {
      formData.append('reply_markup', JSON.stringify(markup))
    }
    const blob = new Blob([buffer], { type: 'application/pdf' })
    formData.append('document', blob, faylNomi)

    const javob = await fetch(`${API}${process.env.TELEGRAM_BOT_TOKEN}/sendDocument`, {
      method: 'POST',
      body: formData,
      signal: uzgich.signal,
    })

    const natija = await javob.json().catch(() => null)
    if (!javob.ok || !natija?.ok) {
      console.error('[Telegram sendDocument]', javob.status, natija?.description || '')
      return { ok: false, sabab: natija?.description || `holat ${javob.status}` }
    }
    return { ok: true, natija: natija.result }
  } catch (e) {
    console.error('[Telegram sendDocument]', e.message)
    return { ok: false, sabab: e.message }
  } finally {
    clearTimeout(soat)
  }
}

/**
 * Yozuv maydoni yonidagi MENYU TUGMASI — botni saytga kirish
 * nuqtasiga aylantiradi.
 *
 * Sukut bo'yicha u yerda "/" (buyruqlar ro'yxati) turadi. `web_app`
 * turi qo'yilsa, o'rniga nomlangan tugma chiqadi va bosilganda sayt
 * Telegram ichida ochiladi — brauzerga chiqmaydi, ya'ni odam
 * suhbatdan uzilmaydi.
 *
 * Bir marta o'rnatiladi va Telegram uni saqlaydi.
 */
export async function menyuTugmasiQoy(matn, url) {
  return sora(
    'setChatMenuButton',
    { menu_button: { type: 'web_app', text: matn, web_app: { url } } },
    10000
  )
}

/**
 * Buyruqlar ro'yxati — "/" bosilganda chiqadigan menyu.
 * Tavsifsiz buyruqni odam topa olmaydi.
 */
export async function buyruqlarniQoy(buyruqlar) {
  return sora('setMyCommands', { commands: buyruqlar }, 10000)
}

/** Botning tavsifi — "Start" bosilishidan oldin ko'rinadi */
export async function tavsifQoy({ tavsif, qisqa }) {
  const natijalar = []
  if (tavsif) natijalar.push(await sora('setMyDescription', { description: tavsif }, 10000))
  if (qisqa) natijalar.push(await sora('setMyShortDescription', { short_description: qisqa }, 10000))
  return natijalar
}

/**
 * Webhook manzilini ro'yxatdan o'tkazadi.
 * `scripts/telegram-webhook.js` chaqiradi, ish vaqtida emas.
 */
export async function webhookQoy(url, sirKalit) {
  return sora(
    'setWebhook',
    {
      url,
      secret_token: sirKalit,
      // Keraksiz turlarni so'ramaslik ortiqcha so'rovlarni to'sadi.
      //
      // `my_chat_member` — odam botni bloklagani yoki qayta ochgani.
      // Usiz bloklangan foydalanuvchi bazada tirik bo'lib qolaverardi
      // va har e'londa unga urinib ko'rilardi.
      //
      // `callback_query` — bildirishnoma sozlamalari va hujjat amallari.
      // `channel_post` — JDA KIMYO NEWS kanalidagi yangi xabar.
      // Usiz bot kanalga yozilgan postni ko'rmaydi va yangilik
      // tizimi umuman ishga tushmaydi.
      allowed_updates: [
        'message',
        'callback_query',
        'my_chat_member',
        'channel_post',
        'inline_query',
      ],
      // Eski to'planib qolgan yangiliklar tashlab yuborilsin
      drop_pending_updates: true,
    },
    10000
  )
}

/**
 * Xabarni boshqa chatga NUSXALAYDI.
 *
 * NEGA `forwardMessage` EMAS. Uzatilgan xabar ustida "Forwarded from
 * JDA KIMYO NEWS" yozuvi turadi va u yopiq kanalning borligini
 * oshkor qiladi hamda begona ko'rinadi. `copyMessage` esa xabarni
 * botning O'Z nomidan yuboradi — manbaga havola qolmaydi. Rasm,
 * izoh va formatlash saqlanadi.
 */
export async function nusxaYubor(chatId, manbaChatId, xabarId) {
  return sora(
    'copyMessage',
    { chat_id: chatId, from_chat_id: manbaChatId, message_id: xabarId },
    15000
  )
}

/**
 * Tugmali xabar — bosilganda `callback_data` qaytaradi.
 *
 * `telegramYubor` dagi `havola` faqat URL tugmasini qo'yadi; bu yerda
 * esa botga qaytadigan tugma kerak (masalan "Guruhlarga yuborish").
 */
export async function tugmalarBilanYubor(chatId, matn, qatorlar) {
  return sora('sendMessage', {
    chat_id: chatId,
    text: matn,
    parse_mode: 'HTML',
    link_preview_options: { is_disabled: true },
    reply_markup: {
      inline_keyboard: qatorlar.map((qator) =>
        qator.map((t) => ({ text: t.matn, callback_data: t.qiymat }))
      ),
    },
  })
}

/** Bosilgan tugmaga javob — usiz Telegramda "soat" aylanaveradi */
export async function tugmaJavobi(callbackId, matn, ogohlantirish = false) {
  return sora('answerCallbackQuery', {
    callback_query_id: callbackId,
    text: matn ? String(matn).slice(0, 200) : undefined,
    show_alert: Boolean(ogohlantirish),
  })
}

/** Xabar matnini almashtiradi — tugma bosilgach holatni ko'rsatish uchun */
export async function xabarniTahrirla(chatId, xabarId, matn, qatorlar) {
  return sora('editMessageText', {
    chat_id: chatId,
    message_id: xabarId,
    text: matn,
    parse_mode: 'HTML',
    link_preview_options: { is_disabled: true },
    reply_markup: qatorlar
      ? {
          inline_keyboard: qatorlar.map((qator) =>
            qator.map((t) => ({ text: t.matn, callback_data: t.qiymat }))
          ),
        }
      : undefined,
  })
}

/**
 * Guruhdagi a'zolar soni.
 *
 * NEGA KERAK. Guruhlar ro'yxatida faqat nom turgan bo'lsa, qaysi biri
 * 12 kishilik sinf, qaysi biri 3000 kishilik kanal ekani bilinmaydi.
 * Bot uchun bu asosiy o'lchov: har bir xabar necha kishiga yetayotgani.
 *
 * Xato bo'lsa `null` qaytaradi — bot guruhdan chiqarilgan bo'lishi
 * mumkin va bu butun ro'yxatni buzmasligi kerak.
 */
export async function guruhAzolari(chatId) {
  const javob = await sora('getChatMemberCount', { chat_id: chatId }, 5000)
  return javob.ok && typeof javob.natija === 'number' ? javob.natija : null
}

/** Guruhda foydalanuvchi Telegram admin yoki yaratuvchi ekanligini tekshiradi */
export async function guruhAdminmi(chatId, tgUserId) {
  if (!chatId || !tgUserId) return false
  const javob = await sora(
    'getChatMember',
    { chat_id: String(chatId), user_id: Number(tgUserId) },
    4000,
  )
  return Boolean(javob.ok && ['administrator', 'creator'].includes(javob.natija?.status))
}

/** Webhook holati — sozlashni tekshirish uchun */
export async function webhookHolati() {
  return sora('getWebhookInfo', {}, 10000)
}

/**
 * Mini App `WebApp.shareMessage(id)` uchun tayyor inline xabar yaratadi (Bot API 8.0+).
 * `savePreparedInlineMessage` inline rejim yoqilgan bo‘lsagina ishlaydi;
 * xato bo‘lsa `ok: false` qaytaradi, throw qilmaydi.
 */
export async function tayyorUlashishYarat({
  tgUserId,
  result,
  allowUserChats = true,
  allowGroupChats = true,
  allowChannelChats = false,
  allowBotChats = false,
}) {
  const uid = Number(tgUserId)
  if (!Number.isSafeInteger(uid) || uid <= 0 || !result) {
    return { ok: false, sabab: 'yaroqsiz_parametr' }
  }
  return sora(
    'savePreparedInlineMessage',
    {
      user_id: uid,
      result,
      allow_user_chats: Boolean(allowUserChats),
      allow_group_chats: Boolean(allowGroupChats),
      allow_channel_chats: Boolean(allowChannelChats),
      allow_bot_chats: Boolean(allowBotChats),
    },
    6000,
  )
}

/**
 * `@bot` inline so‘roviga javob qaytaradi (`answerInlineQuery`).
 */
export async function inlineJavobBer(
  inlineQueryId,
  results,
  { cacheTime = 10, isPersonal = true, button } = {},
) {
  if (!inlineQueryId) return { ok: false, sabab: 'inline_query_id_yoq' }
  const tana = {
    inline_query_id: String(inlineQueryId),
    results: Array.isArray(results) ? results : [],
    cache_time: Math.max(0, Number(cacheTime) || 0),
    is_personal: Boolean(isPersonal),
  }
  if (button) tana.button = button
  return sora('answerInlineQuery', tana, 6000)
}

let botImkonKesh = { vaqt: 0, qiymat: null }

/**
 * `getMe` orqali bot imkoniyatlarini 5 daqiqa kesh bilan qaytaradi.
 * Xato bo‘lsa xavfsiz default qaytaradi (hech qachon throw qilmaydi).
 */
export async function botImkoniyatlariOl({ majburiy = false } = {}) {
  const hozir = Date.now()
  const fallbackUsername = String(process.env.TELEGRAM_BOT_USERNAME || 'jdakimyouzbot')
    .replace(/^https?:\/\/t\.me\//i, '')
    .replace(/^@/, '')
    .trim()
  const def = {
    supportsInlineQueries: false,
    hasMainWebApp: false,
    username: fallbackUsername || 'jdakimyouzbot',
  }
  if (!majburiy && botImkonKesh.qiymat && hozir - botImkonKesh.vaqt < 300_000) {
    return botImkonKesh.qiymat
  }
  if (!telegramSozlanganmi()) return def
  const javob = await sora('getMe', {}, 1800)
  if (!javob.ok || !javob.natija) return botImkonKesh.qiymat || def
  const r = javob.natija
  const qiymat = {
    supportsInlineQueries: Boolean(r.supports_inline_queries),
    hasMainWebApp: Boolean(r.has_main_web_app),
    username: String(r.username || fallbackUsername || 'jdakimyouzbot').replace(/^@/, ''),
  }
  botImkonKesh = { vaqt: hozir, qiymat }
  return qiymat
}
