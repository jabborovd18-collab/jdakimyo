// lib/ilova-push-client.js
// Brauzer/PWA ichidan Web Push ruxsatini olish va serverga ulash yordamchisi.
'use client'

import { ilovaFetch } from './ilova-fetch'

const PUSH_ENDPOINT_KESH = 'jda_ilova_push_ep_v1'
const SW_QIDIRUV_SCOPELAR = ['/ilova', '/ilova/', '/ilova/kurs', '/ilova/kurs/']

async function barchaIlovaSwRegistratsiyalar() {
  const natija = []
  const korilgan = new Set()
  for (const scope of SW_QIDIRUV_SCOPELAR) {
    try {
      const reg = await navigator.serviceWorker.getRegistration(scope)
      const kalit = reg?.scope || scope
      if (reg && !korilgan.has(kalit)) {
        korilgan.add(kalit)
        natija.push(reg)
      }
    } catch {}
  }
  return natija
}

function urlBase64ToUint8Array(base64String) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4)
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/')
  const rawData = window.atob(base64)
  const outputArray = new Uint8Array(rawData.length)
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i)
  }
  return outputArray
}

export function webPushQollanadimi() {
  if (typeof window === 'undefined') return false
  return Boolean(
    'serviceWorker' in navigator &&
      'PushManager' in window &&
      'Notification' in window,
  )
}

export function ichkiWebViewBrauzermi() {
  if (typeof navigator === 'undefined') return false
  return /Telegram|Instagram|FBAN|FBAV|WebView/i.test(navigator.userAgent || '')
}

export function bildirishnomaRuxsatiHolati() {
  if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported'
  return window.Notification.permission // 'default' | 'granted' | 'denied'
}

function kalitBaytlarBirXilmi(sub, expectedBytes) {
  try {
    const raw = sub?.options?.applicationServerKey
    if (!raw) return false
    const a = new Uint8Array(raw)
    if (a.length !== expectedBytes.length) return false
    for (let i = 0; i < a.length; i += 1) {
      if (a[i] !== expectedBytes[i]) return false
    }
    return true
  } catch {
    return false
  }
}

async function faolSwRegistratsiyaniKut(reg, timeoutMs = 8000) {
  if (reg?.active) return reg
  const worker = reg?.installing || reg?.waiting
  if (worker) {
    return new Promise((resolve) => {
      const timer = setTimeout(() => resolve(reg), timeoutMs)
      const tekshir = () => {
        if (worker.state === 'activated' || worker.state === 'redundant' || reg.active) {
          clearTimeout(timer)
          resolve(reg)
        }
      }
      worker.addEventListener('statechange', tekshir)
      tekshir()
    })
  }
  return Promise.race([
    navigator.serviceWorker.ready.then((r) => (!reg?.scope || r?.scope === reg.scope ? r : reg)),
    new Promise((resolve) => setTimeout(() => resolve(reg), timeoutMs)),
  ])
}

export async function lokalPushObunaBormi() {
  if (!webPushQollanadimi()) return false
  try {
    const reglar = await barchaIlovaSwRegistratsiyalar()
    for (const reg of reglar) {
      const sub = await reg.pushManager.getSubscription()
      if (sub?.endpoint) return true
    }
    return false
  } catch {
    return false
  }
}

export async function pushgaUlan({ sessiz = false } = {}) {
  if (ichkiWebViewBrauzermi()) {
    return {
      ok: false,
      sabab: 'webview',
      error: 'Telegram ichki brauzerida Push ishlamaydi — Chrome yoki Safari’da oching.',
    }
  }
  if (!webPushQollanadimi()) {
    return { ok: false, sabab: 'qollanmaydi' }
  }

  let ruxsat = window.Notification.permission
  if (ruxsat === 'default' && !sessiz) {
    ruxsat = await window.Notification.requestPermission()
  }
  if (ruxsat !== 'granted') {
    return { ok: false, sabab: ruxsat === 'denied' ? 'rad_etildi' : 'ruxsat_yoq' }
  }

  const holatRes = await ilovaFetch('/api/ilova/kurs/push', { timeoutMs: 12000 })
  const holat = await holatRes.json().catch(() => ({}))
  if (!holatRes.ok) {
    return { ok: false, sabab: 'api_xato', error: holat.error }
  }
  if (!holat.obunachimi) {
    return { ok: false, sabab: 'obunachi_emas', error: 'Faqat kurs obunachilari uchun' }
  }
  if (!holat.publicKey) {
    return { ok: false, sabab: 'vapid_yoq' }
  }

  let sub = null
  let faolReg = null
  try {
    const kutilganKalit = urlBase64ToUint8Array(holat.publicKey)
    const reg = await navigator.serviceWorker.register('/ilova-sw.js', { scope: '/ilova' })
    faolReg = (await faolSwRegistratsiyaniKut(reg)) || reg
    sub = await faolReg.pushManager.getSubscription()
    if (sub && !kalitBaytlarBirXilmi(sub, kutilganKalit)) {
      await sub.unsubscribe().catch(() => {})
      sub = null
    }
    if (!sub) {
      sub = await faolReg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: kutilganKalit,
      })
    }
  } catch {
    return {
      ok: false,
      sabab: 'subscribe_xato',
      error: 'Brauzerda Push xizmatiga ulanib bo‘lmadi. Chrome yoki Safari’dan urining.',
    }
  }

  const saveRes = await ilovaFetch('/api/ilova/kurs/push', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ amal: 'obuna', subscription: sub.toJSON() }),
    timeoutMs: 12000,
  })
  const saveData = await saveRes.json().catch(() => ({}))
  if (!saveRes.ok) {
    return { ok: false, sabab: 'saqlanmadi', error: saveData.error }
  }

  // Yangi /ilova worker faol va yangi obuna saqlangach, eski /ilova/kurs scope da qolgan dublikat push endpointni tozalaymiz.
  if (faolReg?.active && sub?.endpoint) {
    try {
      const barchaReglar = await barchaIlovaSwRegistratsiyalar()
      for (const eskiReg of barchaReglar) {
        if (eskiReg === faolReg || (faolReg.scope && eskiReg.scope === faolReg.scope)) continue
        const eskiSub = await eskiReg.pushManager.getSubscription().catch(() => null)
        if (eskiSub?.endpoint && eskiSub.endpoint !== sub.endpoint) {
          await eskiSub.unsubscribe().catch(() => {})
          await ilovaFetch('/api/ilova/kurs/push', {
            method: 'DELETE',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ endpoint: eskiSub.endpoint }),
            timeoutMs: 8000,
          }).catch(() => {})
        }
      }
    } catch {}
  }

  try {
    if (sub?.endpoint) localStorage.setItem(PUSH_ENDPOINT_KESH, sub.endpoint)
  } catch {}

  return { ok: true, obunaSoni: saveData.obunaSoni || 1 }
}

export async function pushdanChiqish() {
  let saqlanganEp = ''
  try {
    saqlanganEp = localStorage.getItem(PUSH_ENDPOINT_KESH) || ''
    localStorage.removeItem(PUSH_ENDPOINT_KESH)
  } catch {}
  const endpointlar = new Set()
  if (saqlanganEp) endpointlar.add(saqlanganEp)
  if (webPushQollanadimi()) {
    try {
      const reglar = await barchaIlovaSwRegistratsiyalar()
      for (const reg of reglar) {
        const sub = await reg.pushManager.getSubscription().catch(() => null)
        if (sub?.endpoint) endpointlar.add(sub.endpoint)
        if (sub) await sub.unsubscribe().catch(() => {})
      }
    } catch {}
  }
  const royxat = endpointlar.size ? [...endpointlar] : ['']
  for (const endpoint of royxat) {
    await ilovaFetch('/api/ilova/kurs/push', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(endpoint ? { endpoint } : {}),
      timeoutMs: 8000,
    }).catch(() => {})
  }
  return { ok: true }
}

export async function kreativSozlamaYangila(sozlama) {
  const tana =
    typeof sozlama === 'boolean'
      ? { amal: 'sozlama', ilovaKreativEslatma: Boolean(sozlama) }
      : { amal: 'sozlama', ...(sozlama || {}) }
  const res = await ilovaFetch('/api/ilova/kurs/push', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(tana),
    timeoutMs: 12000,
  })
  return res.json()
}

export async function sinovPushYubor() {
  const res = await ilovaFetch('/api/ilova/kurs/push', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ amal: 'sinov' }),
    timeoutMs: 15000,
  })
  const data = await res.json().catch(() => ({}))
  return { ok: res.ok, ...data }
}
