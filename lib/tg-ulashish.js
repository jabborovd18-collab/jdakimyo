// lib/tg-ulashish.js
// Telegram Mini App va @bot inline rejimi uchun Shashka uslubidagi
// rasmli + inline tugmali ulashish kartalari konstruktori.
//
// DIQQAT: Telegram chat caption’laridagi Unicode belgilar (masalan 🟢/⚪/🏆/🎁)
// FAQAT shu `lib/` modulida turadi — `app/tg/**` va `games/**` UI fayllarida
// 0 ta oddiy emoji qoidasi to‘liq saqlanadi.

import { tgHimoyala } from '@/lib/telegram'

export const SAYT_ASOS = 'https://www.jdakimyo.uz'

export const SHARE_BANNERLAR = {
  arena: `${SAYT_ASOS}/ilova/arena/share/arena.jpg`,
  ref: `${SAYT_ASOS}/ilova/arena/share/arena.jpg`,
  'formula-sprint': `${SAYT_ASOS}/ilova/arena/share/formula-sprint.jpg`,
  'kimyo-haqiqat': `${SAYT_ASOS}/ilova/arena/share/kimyo-haqiqat.jpg`,
  2048: `${SAYT_ASOS}/ilova/arena/share/2048.jpg`,
}

export function tgBotNomiOl() {
  const raw =
    process.env.TELEGRAM_BOT_USERNAME ||
    process.env.NEXT_PUBLIC_TELEGRAM_BOT_USERNAME ||
    'jdakimyouzbot'
  return (
    String(raw)
      .replace(/^https?:\/\/t\.me\//i, '')
      .replace(/^@/, '')
      .trim() || 'jdakimyouzbot'
  )
}

export function tgLaunchUrlYasa(startParam, { useStartApp = false, botNomi, shortName } = {}) {
  const bot = String(botNomi || tgBotNomiOl())
    .replace(/^https?:\/\/t\.me\//i, '')
    .replace(/^@/, '')
    .trim() || 'jdakimyouzbot'
  const sn = String(shortName ?? process.env.TELEGRAM_MINIAPP_SHORTNAME ?? '')
    .trim()
    .replace(/^\/+|\/+$/g, '')
  const param =
    String(startParam || 'arena')
      .trim()
      .replace(/[^a-zA-Z0-9_-]/g, '')
      .slice(0, 64) || 'arena'

  if (sn) {
    return `https://t.me/${bot}/${sn}?startapp=${encodeURIComponent(param)}`
  }
  if (useStartApp || process.env.TELEGRAM_MAIN_WEBAPP === '1') {
    return `https://t.me/${bot}?startapp=${encodeURIComponent(param)}`
  }
  return `https://t.me/${bot}?start=${encodeURIComponent(param)}`
}

export function ismTozala(ism) {
  const toza = String(ism ?? '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 42)
  return tgHimoyala(toza || 'O‘quvchi')
}

export function sonFormatla(n) {
  const v = Math.max(0, Math.round(Number(n) || 0))
  return String(v).replace(/\B(?=(\d{3})+(?!\d))/g, ' ')
}

function bannerUrlOl(tur, oyinSlug) {
  if (oyinSlug && SHARE_BANNERLAR[oyinSlug]) return SHARE_BANNERLAR[oyinSlug]
  if (tur === 'ref') return SHARE_BANNERLAR.ref
  return SHARE_BANNERLAR.arena
}

function qisqaIdYasa(prefix, suffix) {
  const base = `${prefix}_${suffix || Date.now().toString(36)}`
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 60)
  return base || 'jda_card'
}

/**
 * Shashka uslubidagi `InlineQueryResultArticle` kartasini yasaydi:
 * inline oynada chapda rasm, yonida qalin sarlavha + tushunarli tavsif chiqadi;
 * yuborilganda esa katta 16:9 rasm + HTML matn + inline tugma bilan ketadi.
 * Barcha dinamik qiymatlar `tgHimoyala` orqali HTML-escape qilinadi.
 */
export function ulashishKartaYasa({
  tur = 'arena',
  oyinSlug = '',
  oyinNomi = '',
  chalKod = '',
  chalBall = 0,
  chalTogri = 0,
  ijrochiIsm = 'O‘quvchi',
  jamiLp = 0,
  ligaNomi = 'Bronza',
  rekordBall = 0,
  rekordBirlik = 'ball',
  refKod = '',
  bonusLp = 3,
  useStartApp = false,
  botNomi,
  shortName,
  idSuffix = '',
} = {}) {
  const ism = ismTozala(ijrochiIsm)
  const liga = tgHimoyala(String(ligaNomi || 'Bronza').trim() || 'Bronza')
  const xavfsizSlug = String(oyinSlug || '').trim().toLowerCase()
  const nom = tgHimoyala(
    String(oyinNomi || '').trim() ||
      (xavfsizSlug === 'kimyo-haqiqat'
        ? 'Kimyo Haqiqat'
        : xavfsizSlug === 'formula-sprint'
          ? 'Formula Sprint'
          : xavfsizSlug === '2048'
            ? 'Elementlar 2048'
            : xavfsizSlug === 'pazl'
              ? 'Kimyoviy pazl'
              : xavfsizSlug === 'redox'
                ? 'RedOX Arena'
                : xavfsizSlug === 'krossvord'
                  ? 'Krossvord'
                  : xavfsizSlug === 'sirli-element'
                    ? 'Sirli element'
                    : 'JDA Kimyo'),
  )
  const bonus = Math.max(1, Math.min(20, Math.round(Number(bonusLp) || 3)))
  const lpMatn = sonFormatla(jamiLp)
  const rekord = Math.max(0, Math.round(Number(rekordBall) || 0))
  const cBall = Math.max(0, Math.round(Number(chalBall) || 0))
  const cTogri = Math.max(0, Math.round(Number(chalTogri) || 0))

  const photoUrl = bannerUrlOl(tur, xavfsizSlug)

  let startParam = 'arena'
  let tugmaMatn = 'O‘ynash'
  let title = 'Do‘stni chaqirish — Kimyo Arenasi'
  let description = `7 ta kimyo o‘yini · ${lpMatn} LP (${liga})`
  let caption = ''
  let fallbackText = 'JDA Kimyo o‘yinlarida men bilan bellash!'

  if (tur === 'chal' && chalKod) {
    const tozaKod = String(chalKod).trim().toUpperCase().replace(/[^A-Z2-9]/g, '')
    startParam = `chal_${tozaKod}`
    tugmaMatn = 'Bellashuvni boshlash'
    title = `${nom} — Bellashuvga chaqirish`
    description = `${sonFormatla(cBall)} ball — aynan shu savollarda bellashing`
    const togrisi = cTogri > 0 ? ` · ${cTogri} to‘g‘ri` : ''
    caption = [
      `<b>${nom} — Bellashuv!</b>`,
      `🟢 <b>1-o‘yinchi:</b> ${ism} (${sonFormatla(cBall)} ball${togrisi})`,
      '⚪ <b>Raqib:</b> “O‘ynash” tugmasini birinchi bosgan',
      '🏆 Aynan shu savollarda o‘ynang — g‘olibga <b>+2 LP</b> bonus!',
    ].join('\n')
    fallbackText = `${nom} bellashuvida ${sonFormatla(cBall)} ball to‘pladim! Aynan shu savollarda mendan o‘ta olasanmi?`
  } else if (tur === 'oyin' && xavfsizSlug) {
    startParam = `oyin_${xavfsizSlug}`
    tugmaMatn = 'O‘ynash'
    title = `${nom} — Do‘stni chaqirish`
    const birlik = rekordBirlik === 'LP' ? 'LP' : 'ball'
    const statistika =
      rekord > 0 ? `Rekord: ${sonFormatla(rekord)} ${birlik}` : `${lpMatn} LP · ${liga}`
    description = `${statistika} — birinchi bosgan raqib bo‘ladi`
    caption = [
      `<b>${nom} o‘ynaymizmi?</b>`,
      `🟢 <b>Chaqiruvchi:</b> ${ism} (${statistika})`,
      '⚪ <b>Raqib:</b> “O‘ynash” tugmasini birinchi bosgan',
    ].join('\n')
    fallbackText = `${nom} o‘yinida bellashamiz!`
  } else if (tur === 'ref' && refKod) {
    const tozaRef = String(refKod).trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 32)
    startParam = `ref_${tozaRef}`
    tugmaMatn = 'O‘ynash'
    title = `Do‘stni taklif qilish (+${bonus} LP)`
    description = `Birinchi o‘yinni yakunlang — ikkalangizga +${bonus} LP`
    caption = [
      '<b>JDA Kimyo — O‘yinlar Arenasi</b>',
      `🟢 <b>Taklif qildi:</b> ${ism} (${lpMatn} LP · ${liga})`,
      '⚪ <b>Siz:</b> “O‘ynash” tugmasini bosing',
      `🎁 1-o‘yiningizni yakunlang — ikkalangizga ham <b>+${bonus} LP</b>!`,
    ].join('\n')
    fallbackText = `JDA Kimyo o‘yinlar arenasiga kir! Birinchi o‘yiningni yakunla va ikkalamiz +${bonus} LP olaylik.`
  } else {
    startParam = 'arena'
    tugmaMatn = 'O‘ynash'
    title = 'Do‘stni chaqirish — Kimyo Arenasi'
    description = '7 ta kimyo o‘yini, kunlik topshiriqlar va reyting'
    caption = [
      '<b>JDA Kimyo — O‘yinlar Arenasi</b>',
      `🟢 <b>O‘yinchi:</b> ${ism} (${lpMatn} LP · ${liga})`,
      '⚪ <b>Raqib:</b> “O‘ynash” tugmasini birinchi bosgan',
      '7 ta kimyo o‘yini, kunlik topshiriqlar va jonli reyting!',
    ].join('\n')
    fallbackText = 'JDA Kimyo o‘yinlar arenasida men bilan bellash!'
  }

  const launchUrl = tgLaunchUrlYasa(startParam, { useStartApp, botNomi, shortName })
  const safeCaption = caption.slice(0, 1024)

  const result = {
    type: 'article',
    id: qisqaIdYasa(tur === 'oyin' ? `oyin_${xavfsizSlug}` : tur, idSuffix),
    title: title.slice(0, 64),
    description: description.slice(0, 128),
    thumbnail_url: photoUrl,
    thumbnail_width: 1280,
    thumbnail_height: 720,
    input_message_content: {
      message_text: safeCaption,
      parse_mode: 'HTML',
      link_preview_options: {
        is_disabled: false,
        url: photoUrl,
        prefer_large_media: true,
        show_above_text: true,
      },
    },
    reply_markup: {
      inline_keyboard: [[{ text: tugmaMatn, url: launchUrl }]],
    },
  }

  return { result, startParam, launchUrl, fallbackText }
}
