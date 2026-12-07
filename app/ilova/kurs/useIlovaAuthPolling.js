'use client'

import { useEffect } from 'react'
import { signIn } from 'next-auth/react'
import toast from 'react-hot-toast'
import { ilovaFetch } from '@/lib/ilova-fetch'

export function eskiKeshniTozala() {
  try {
    for (let i = localStorage.length - 1; i >= 0; i -= 1) {
      const k = localStorage.key(i)
      if (
        k &&
        (k.startsWith('jda_ilova_holat_cache_') ||
          k.startsWith('jda_ilova_reyting_cache_') ||
          k.startsWith('jda_ilova_test_') ||
          k === 'jda_ilova_uid_v1')
      ) {
        localStorage.removeItem(k)
      }
    }
  } catch {}
}

export function useIlovaAuthPolling({
  tab,
  tgToken,
  setTgToken,
  setTgUrl,
  qrToken,
  setQrToken,
  setQrKod,
  setQrRasmUrl,
  setQrQolganSoniya,
  qrTugashMs,
  qrMuddatiOtgan,
  setYuklanmoqda,
  setXato,
  onSuccess,
}) {
  useEffect(() => {
    if (!tgToken) return undefined
    let toxtadi = false
    let sorovKetmoqda = false

    const tekshir = async () => {
      if (toxtadi || sorovKetmoqda || document.hidden) return
      sorovKetmoqda = true
      try {
        const res = await ilovaFetch(`/api/ilova/kurs/auth?token=${encodeURIComponent(tgToken)}`, {
          cache: 'no-store',
          timeoutMs: 10000,
        })
        const data = await res.json()
        if (toxtadi) return
        if (data.holat === 'tasdiqlangan') {
          clearInterval(timer)
          setYuklanmoqda(true)
          eskiKeshniTozala()
          const authRes = await signIn('ilova-kod', { token: tgToken, redirect: false })
          setYuklanmoqda(false)
          if (authRes?.ok) {
            toast.success('Telegram orqali kirdingiz!')
            setTgToken('')
            await onSuccess()
          } else {
            setXato('Sessiyani ochishda xatolik. Qayta urinib ko‘ring.')
          }
        } else if (data.holat === 'muddati_tugagan' || data.holat === 'bekor') {
          clearInterval(timer)
          setTgToken('')
          setTgUrl('')
          setXato('Telegram havolasi eskirgan. Qaytadan bosing.')
        }
      } catch {
      } finally {
        sorovKetmoqda = false
      }
    }

    const timer = setInterval(tekshir, 2200)
    const onFocusOrVis = () => {
      if (!document.hidden) tekshir()
    }
    window.addEventListener('focus', onFocusOrVis)
    document.addEventListener('visibilitychange', onFocusOrVis)
    return () => {
      toxtadi = true
      clearInterval(timer)
      window.removeEventListener('focus', onFocusOrVis)
      document.removeEventListener('visibilitychange', onFocusOrVis)
    }
  }, [tab, tgToken, onSuccess, setTgToken, setTgUrl, setYuklanmoqda, setXato])

  useEffect(() => {
    if (!qrTugashMs || tab !== 'qr') return undefined
    const t = setInterval(() => {
      const qol = Math.max(0, Math.ceil((qrTugashMs - Date.now()) / 1000))
      setQrQolganSoniya(qol)
      if (qol <= 0) clearInterval(t)
    }, 1000)
    return () => clearInterval(t)
  }, [qrTugashMs, tab, setQrQolganSoniya])

  useEffect(() => {
    if (tab !== 'qr' || !qrToken || qrMuddatiOtgan) return undefined
    let toxtadi = false
    let sorovKetmoqda = false

    const tekshir = async () => {
      if (sorovKetmoqda || toxtadi || document.hidden) return
      sorovKetmoqda = true
      try {
        const res = await ilovaFetch(`/api/ilova/kurs/auth?token=${encodeURIComponent(qrToken)}`, {
          cache: 'no-store',
          timeoutMs: 10000,
        })
        const data = await res.json().catch(() => ({}))
        if (toxtadi) return
        if (data.holat === 'tasdiqlangan') {
          clearInterval(timer)
          setYuklanmoqda(true)
          eskiKeshniTozala()
          const authRes = await signIn('ilova-kod', { token: qrToken, redirect: false })
          setYuklanmoqda(false)
          if (authRes?.ok) {
            toast.success('Kompyuterda kirdingiz!')
            setQrToken('')
            await onSuccess()
          } else {
            setXato('Sessiya ochilmadi. Qayta urinib ko‘ring.')
          }
        } else if (data.holat === 'muddati_tugagan' || data.holat === 'bekor') {
          clearInterval(timer)
          setQrToken('')
          setQrKod('')
          setQrRasmUrl('')
          setQrQolganSoniya(0)
        }
      } catch {
      } finally {
        sorovKetmoqda = false
      }
    }

    const timer = setInterval(tekshir, 2200)
    const onFocusOrVis = () => {
      if (!document.hidden) tekshir()
    }
    window.addEventListener('focus', onFocusOrVis)
    document.addEventListener('visibilitychange', onFocusOrVis)
    return () => {
      toxtadi = true
      clearInterval(timer)
      window.removeEventListener('focus', onFocusOrVis)
      document.removeEventListener('visibilitychange', onFocusOrVis)
    }
  }, [tab, qrToken, qrMuddatiOtgan, onSuccess, setQrToken, setQrKod, setQrRasmUrl, setQrQolganSoniya, setYuklanmoqda, setXato])
}
