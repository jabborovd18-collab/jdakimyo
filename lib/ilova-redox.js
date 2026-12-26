// lib/ilova-redox.js
// RedOX Arena uchun server-tomonlama formula parseri (kompleks [] qavslar bilan),
// stexiometrik balans + EKUB=1 tekshiruvi, 2-bosqich RedOX tahlil verifikatori
// va har bir tenglama uchun 3 ta jon (yutqazish) HMAC sessiya tokeni.
import crypto from 'node:crypto'
import { authMaxfiyKaliti } from './auth-maxfiy-kalit.js'

export const REDOX_MAX_JON = 3

export const REDOX_TURLAR = {
  molekulalararo: 'Molekulalararo',
  ichki: 'Ichki molekulyar',
  disprop: 'Disproporsiyalanish',
  sinprop: 'Sinproporsiyalanish',
}

export const REDOX_DARAJALAR = [1, 2, 3]

export function formulaAtomlari(f) {
  const str = String(f || '').trim()
  const items = str.match(/[A-Z][a-z]?|\d+|[()[\]]/g) || []
  if (!items.length || items.join('') !== str) {
    throw new Error(`Formula noto‘g‘ri: ${str}`)
  }
  const stack = [{}]
  const openStack = []
  for (let j = 0; j < items.length; j++) {
    const k = items[j]
    if (k === '(' || k === '[') {
      stack.push({})
      openStack.push(k)
      continue
    }
    if (/^\d/.test(k)) throw new Error(`Kutilmagan raqam: ${str}`)
    let cur
    if (k === ')' || k === ']') {
      const opener = openStack.pop()
      if ((k === ')' && opener !== '(') || (k === ']' && opener !== '[')) {
        throw new Error(`Qavslar mos emas: ${str}`)
      }
      cur = stack.pop()
    } else {
      cur = { [k]: 1 }
    }
    const times = /^\d+$/.test(items[j + 1]) ? Number(items[++j]) : 1
    if (times < 1) throw new Error(`Indeks xato: ${str}`)
    const top = stack[stack.length - 1]
    for (const [el, n] of Object.entries(cur)) {
      top[el] = (top[el] || 0) + n * times
    }
  }
  if (stack.length !== 1 || openStack.length !== 0) {
    throw new Error(`Yopilmagan qavs: ${str}`)
  }
  return stack[0]
}

function ekub(a, b) {
  let x = Math.abs(a)
  let y = Math.abs(b)
  while (y !== 0) {
    const t = y
    y = x % y
    x = t
  }
  return x || 1
}

/**
 * 1-bosqich: Stexiometrik balans + EKUB === 1 tekshiruvi.
 * Pedagogik qoida: xato bo'lsa qaysi element/bo'luvchi xatoligini fosh qilmaydi!
 */
export function redoxBalansTekshir(left, right, koeffitsiyentlar) {
  if (!Array.isArray(left) || !Array.isArray(right) || !left.length || !right.length) {
    return { ok: false, xabar: 'Tenglama tuzilmasi yaroqsiz.' }
  }
  const jami = left.length + right.length
  if (!Array.isArray(koeffitsiyentlar) || koeffitsiyentlar.length !== jami) {
    return { ok: false, xabar: 'Reaksiya tenglashmagan.' }
  }
  const sonlar = koeffitsiyentlar.map((v) => Number(v))
  if (!sonlar.every((n) => Number.isInteger(n) && n >= 1 && n <= 999)) {
    return { ok: false, xabar: 'Reaksiya tenglashmagan.' }
  }

  let chapAtomlar
  let ongAtomlar
  try {
    chapAtomlar = left.map(formulaAtomlari)
    ongAtomlar = right.map(formulaAtomlari)
  } catch {
    return { ok: false, xabar: 'Tenglama formulasi yaroqsiz.' }
  }

  const chapJami = {}
  const ongJami = {}
  for (let i = 0; i < chapAtomlar.length; i++) {
    const c = sonlar[i]
    for (const [el, n] of Object.entries(chapAtomlar[i])) {
      chapJami[el] = (chapJami[el] || 0) + n * c
    }
  }
  for (let i = 0; i < ongAtomlar.length; i++) {
    const c = sonlar[left.length + i]
    for (const [el, n] of Object.entries(ongAtomlar[i])) {
      ongJami[el] = (ongJami[el] || 0) + n * c
    }
  }

  const elementlar = new Set([...Object.keys(chapJami), ...Object.keys(ongJami)])
  for (const el of elementlar) {
    if ((chapJami[el] || 0) !== (ongJami[el] || 0)) {
      return { ok: false, xabar: 'Reaksiya tenglashmagan.' }
    }
  }

  const g = sonlar.reduce((acc, s) => ekub(acc, s), sonlar[0])
  if (g !== 1) {
    return { ok: false, xabar: 'Reaksiya tenglashmagan.' }
  }

  return { ok: true, sonlar }
}

/**
 * 2-bosqich (O'rta va Murakkab): Oksidlovchi, qaytaruvchi va reaksiya turini tekshirish.
 */
export function redoxTahlilTekshir(row, { oksidlovchi, qaytaruvchi, turi }) {
  if (!row || Number(row.daraja) < 2) return { ok: true }
  const ox = String(oksidlovchi || '').trim()
  const red = String(qaytaruvchi || '').trim()
  const tp = String(turi || '').trim().toLowerCase()
  if (!ox || !red || !REDOX_TURLAR[tp]) {
    return { ok: false, xabar: 'Barcha bandlarni tanlang.' }
  }
  if (ox !== row.oksidlovchi || red !== row.qaytaruvchi || tp !== row.turi) {
    return { ok: false, xabar: 'Tahlil noto‘g‘ri, qayta tekshiring.' }
  }
  return { ok: true }
}

/**
 * Klientga javoblarsiz (answer/oksidlovchi/qaytaruvchi/turi siz!) toza tenglama yuborish.
 */
export function redoxKlientgaFormatla(row) {
  if (!row) return null
  return {
    id: row.id,
    tartib: row.tartib,
    daraja: row.daraja,
    left: Array.isArray(row.left) ? row.left : [],
    right: Array.isArray(row.right) ? row.right : [],
    tahlilKerak: Number(row.daraja) >= 2,
    maxJon: REDOX_MAX_JON,
  }
}

function redoxKalitOl() {
  return authMaxfiyKaliti()
}

function redoxImzola(payload) {
  return crypto
    .createHmac('sha256', redoxKalitOl())
    .update(`jda-redox-v1:${payload}`)
    .digest('base64url')
}

export function redoxTokenYarat({
  userId,
  reaksiyaId,
  xatoSoni = 0,
  iat = Date.now(),
  rid = crypto.randomBytes(8).toString('base64url'),
}) {
  const payload = Buffer.from(
    JSON.stringify({
      u: String(userId),
      r: String(reaksiyaId),
      e: Number(xatoSoni) || 0,
      t: Number(iat),
      rid: String(rid),
    }),
    'utf8',
  ).toString('base64url')
  return `${payload}.${redoxImzola(payload)}`
}

export function redoxTokenTekshir(token, userId, reaksiyaId, hozir = Date.now()) {
  if (typeof token !== 'string' || !token.includes('.')) return null
  const [payload, sig] = token.split('.')
  if (!payload || !sig) return null
  const kutilgan = redoxImzola(payload)
  const a = Buffer.from(sig, 'utf8')
  const b = Buffer.from(kutilgan, 'utf8')
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'))
    if (String(data?.u) !== String(userId) || String(data?.r) !== String(reaksiyaId)) return null
    const xatoSoni = Number(data?.e)
    const iat = Number(data?.t)
    const rid = typeof data?.rid === 'string' && data.rid ? data.rid : ''
    if (!Number.isInteger(xatoSoni) || xatoSoni < 0 || xatoSoni > 20) return null
    if (!Number.isFinite(iat) || hozir - iat > 24 * 60 * 60 * 1000) return null
    return { xatoSoni, iat, rid }
  } catch {
    return null
  }
}

export function redoxYechilganlarAjrat(jurnalQatorlar = []) {
  const tartiblar = new Set()
  const darajaBoyicha = { 1: 0, 2: 0, 3: 0 }
  for (const row of jurnalQatorlar) {
    let tartib = NaN
    let daraja = NaN
    if (row?.meta && typeof row.meta === 'object') {
      tartib = Number(row.meta.tartib)
      daraja = Number(row.meta.daraja)
    }
    if (!Number.isInteger(tartib) && typeof row?.noyobKalit === 'string') {
      const m = row.noyobKalit.match(/:redox:r?(\d+)$/)
      if (m) tartib = Number(m[1])
    }
    if (Number.isInteger(tartib) && tartib > 0 && !tartiblar.has(tartib)) {
      tartiblar.add(tartib)
      if (daraja === 1 || daraja === 2 || daraja === 3) {
        darajaBoyicha[daraja]++
      }
    }
  }
  return {
    tartiblar,
    yechilganSoni: {
      1: darajaBoyicha[1],
      2: darajaBoyicha[2],
      3: darajaBoyicha[3],
      jami: tartiblar.size,
    },
  }
}

const RX_KESH_TTL_MS = 5 * 60_000
const darajaKesh = new Map()

export function redoxKeshTozala() {
  darajaKesh.clear()
}

export async function redoxDarajaTenglamalariOl(daraja, yuklovchi) {
  const hozir = Date.now()
  const mavjud = darajaKesh.get(daraja)
  if (mavjud && mavjud.tugash > hozir) {
    return mavjud.qatorlar
  }
  const qatorlar = await yuklovchi()
  if (Array.isArray(qatorlar) && qatorlar.length) {
    darajaKesh.set(daraja, { tugash: hozir + RX_KESH_TTL_MS, qatorlar })
  }
  return Array.isArray(qatorlar) ? qatorlar : []
}
