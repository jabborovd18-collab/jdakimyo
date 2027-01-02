// lib/tg-storis.js
// Telegram Mini App `WebApp.shareToStory` uchun HMAC-SHA256 imzoli
// Storis tokeni va matn/link paket konstruktori.
//
// Xavfsizlik: rasm endpointi (GET /api/tg/storis/rasm?t=...) faqat server
// imzolagan tokenni qabul qiladi — klient URL’ni o‘zgartirib soxta ball
// yoki soxta rekord yasay olmaydi.

import crypto from 'node:crypto'
import { authMaxfiyKaliti } from '@/lib/auth-maxfiy-kalit'
import { vaqtBoyichaTeng } from '@/lib/xavfsiz'
import { SAYT_ASOS, sonFormatla, tgBotNomiOl, tgLaunchUrlYasa } from '@/lib/tg-ulashish'

export const STORIS_TTL_SEC = 24 * 60 * 60 // 24 soat
const MAX_TOKEN_LEN = 1200
const RUXSAT_LIGA = new Set(['bronza', 'kumush', 'oltin', 'platina', 'olmos', 'zumrad', 'alximik'])

function storisSirKaliti() {
  return crypto
    .createHmac('sha256', authMaxfiyKaliti())
    .update('jda-tg-storis-v1')
    .digest()
}

function matnQisqart(val, maxLen, fallback = '') {
  const s = String(val ?? '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen)
  return s || fallback
}

export function storisPayloadTozala(p = {}) {
  const tur = p.tur === 'natija' ? 'natija' : 'profil'
  const rawLiga = String(p.ligaKod || 'bronza').trim().toLowerCase()
  const ligaKod = RUXSAT_LIGA.has(rawLiga) ? rawLiga : 'bronza'
  const rawStatlar = Array.isArray(p.statlar) ? p.statlar : []
  const statlar = rawStatlar.slice(0, 3).map((st) => ({
    qiymat: matnQisqart(st?.qiymat, 16, '—'),
    yorliq: matnQisqart(st?.yorliq, 16, 'Natija'),
  }))
  while (statlar.length < 3) {
    statlar.push({ qiymat: '—', yorliq: '—' })
  }

  return {
    tur,
    oyinSlug: matnQisqart(p.oyinSlug, 32, ''),
    sarlavha: matnQisqart(p.sarlavha, 36, 'ARENA NATIJAM').toUpperCase(),
    kattaSon: matnQisqart(p.kattaSon, 16, '0'),
    birlik: matnQisqart(p.birlik, 16, tur === 'natija' ? 'BALL' : 'LP').toUpperCase(),
    ism: matnQisqart(p.ism, 34, 'O‘quvchi'),
    ligaNomi: matnQisqart(p.ligaNomi, 18, 'Bronza'),
    ligaKod,
    yangiRekord: Boolean(p.yangiRekord),
    statlar,
  }
}

export function storisTokenYasa(payload, { nowSec = Math.floor(Date.now() / 1000) } = {}) {
  const toza = {
    ...storisPayloadTozala(payload),
    exp: Math.floor(nowSec) + STORIS_TTL_SEC,
  }
  const encoded = Buffer.from(JSON.stringify(toza), 'utf8').toString('base64url')
  const sig = crypto
    .createHmac('sha256', storisSirKaliti())
    .update(encoded)
    .digest()
    .subarray(0, 24)
    .toString('base64url')
  return `${encoded}.${sig}`
}

export function storisTokenTekshir(token, { nowSec = Math.floor(Date.now() / 1000) } = {}) {
  if (typeof token !== 'string' || !token || token.length > MAX_TOKEN_LEN) {
    return { ok: false, error: 'Token yaroqsiz' }
  }
  const qismlar = token.split('.')
  if (qismlar.length !== 2) {
    return { ok: false, error: 'Token formati noto‘g‘ri' }
  }
  const [encoded, sig] = qismlar
  if (!encoded || !sig || !/^[A-Za-z0-9_-]+$/.test(encoded) || !/^[A-Za-z0-9_-]+$/.test(sig)) {
    return { ok: false, error: 'Token belgilari yaroqsiz' }
  }

  const kutilgan = crypto
    .createHmac('sha256', storisSirKaliti())
    .update(encoded)
    .digest()
    .subarray(0, 24)
    .toString('base64url')

  if (!vaqtBoyichaTeng(sig, kutilgan)) {
    return { ok: false, error: 'Token imzosi mos kelmadi' }
  }

  let parsed = null
  try {
    parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'))
  } catch {
    return { ok: false, error: 'Token o‘qilmadi' }
  }

  const exp = Number(parsed?.exp)
  if (!Number.isFinite(exp) || exp < nowSec) {
    return { ok: false, error: 'Storis havolasi muddati tugagan' }
  }

  return { ok: true, data: storisPayloadTozala(parsed), exp }
}

export function storisPaketYasa({
  payload,
  startParam = 'arena',
  tugmaMatn = 'O‘ynash',
  useStartApp = false,
  botNomi,
  shortName,
  baseUrl = SAYT_ASOS,
  nowSec,
} = {}) {
  const toza = storisPayloadTozala(payload)
  const token = storisTokenYasa(toza, nowSec != null ? { nowSec } : undefined)
  const bot = String(botNomi || tgBotNomiOl())
    .replace(/^https?:\/\/t\.me\//i, '')
    .replace(/^@/, '')
    .trim() || 'jdakimyouzbot'
  const mediaUrl = `${String(baseUrl || SAYT_ASOS).replace(/\/+$/, '')}/api/tg/storis/rasm?t=${encodeURIComponent(token)}`
  const launchUrl = tgLaunchUrlYasa(startParam, { useStartApp, botNomi: bot, shortName })

  const rawText =
    toza.tur === 'natija'
      ? `${toza.sarlavha}’da ${toza.kattaSon} ${toza.birlik.toLowerCase()} to‘pladim! Mendan o‘ta olasanmi? @${bot}`
      : `JDA Kimyo Arenada ${sonFormatla(String(toza.kattaSon).replace(/\s+/g, ''))} LP (${toza.ligaNomi} ligasi)! Sen ham o‘ynab ko‘r: @${bot}`

  const text = rawText.slice(0, 190)
  const widgetLink = {
    url: launchUrl,
    name: matnQisqart(tugmaMatn, 48, 'O‘ynash'),
  }

  return { mediaUrl, text, widgetLink, token, startParam }
}
