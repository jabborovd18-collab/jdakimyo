// lib/ilova-push-client.js
// Brauzer/PWA ichidan Web Push ruxsatini olish va serverga ulash yordamchisi.
'use client'

import { ilovaFetch } from './ilova-fetch'

const PUSH_ENDPOINT_KESH = 'jda_ilova_push_ep_v1'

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
  const readyPromise = navigator.serviceWorker.ready
  const worker = reg?.installing || reg?.waiting
  const statePromise = worker
    ? new Promise((resolve) => {
        const timer = setTimeout(() => resolve(reg), timeoutMs)
        worker.addEventListener('statechange', () => {
          if (worker.state === 'activated' || reg.active) {
            clearTimeout(timer)
            resolve(reg)
          }
        })
      })
    : readyPromise
  return Promise.race([
    readyPromise,
    statePromise,
    new Promise((resolve) => setTimeout(() => resolve(reg), timeoutMs)),
  ])
}

export async function lokalPushObunaBormi() {
  if (!webPushQollanadimi()) return false
  try {
    const reg =
      (await navigator.serviceWorker.getRegistration('/ilova/kurs')) ||
      (await navigator.serviceWorker.getRegistration('/ilova/kurs/'))
    if (!reg) return false
    const sub = await reg.pushManager.getSubscription()
    return Boolean(sub?.endpoint)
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
  try {
    const kutilganKalit = urlBase64ToUint8Array(holat.publicKey)
    const reg = await navigator.serviceWorker.register('/ilova-sw.js', { scope: '/ilova/kurs' })
    const faolReg = await faolSwRegistratsiyaniKut(reg)
    sub = await (faolReg || reg).pushManager.getSubscription()
    if (sub && !kalitBaytlarBirXilmi(sub, kutilganKalit)) {
      await sub.unsubscribe().catch(() => {})
      sub = null
    }
    if (!sub) {
      sub = await (faolReg || reg).pushManager.subscribe({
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
  let endpoint = saqlanganEp
  if (webPushQollanadimi()) {
    try {
      const reg =
        (await navigator.serviceWorker.getRegistration('/ilova/kurs')) ||
        (await navigator.serviceWorker.getRegistration('/ilova/kurs/'))
      if (reg) {
        const sub = await reg.pushManager.getSubscription()
        if (sub?.endpoint) endpoint = sub.endpoint
        if (sub) await sub.unsubscribe().catch(() => {})
      }
    } catch {}
  }
  await ilovaFetch('/api/ilova/kurs/push', {
    method: 'DELETE',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(endpoint ? { endpoint } : {}),
    timeoutMs: 8000,
  }).catch(() => {})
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
