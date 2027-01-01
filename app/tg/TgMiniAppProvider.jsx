'use client'

import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { ilovaBearerOl, ilovaBearerOrnat, ilovaFetch } from '@/lib/ilova-fetch'
import { useTgBridge } from '@/games/_sdk/useTgBridge'
import { oyinTop } from '@/games/registry'

const TgMiniAppCtx = createContext(null)

export function useTgMiniApp() {
  return useContext(TgMiniAppCtx)
}

export default function TgMiniAppProvider({ children }) {
  const router = useRouter()
  const [tema, setTema] = useState('dark')
  const [holat, setHolat] = useState('yuklanmoqda') // yuklanmoqda | tayyor | telegram_kerak | xato
  const [xato, setXato] = useState('')
  const [user, setUser] = useState(null)
  const [arenaProfil, setArenaProfil] = useState(null)
  const [oyinlar, setOyinlar] = useState([])
  const [qisqaHolatlar, setQisqaHolatlar] = useState({})
  const [boshlangichReyting, setBoshlangichReyting] = useState(null)
  const [faolTab, setFaolTab] = useState('oyinlar') // oyinlar | reyting
  const startHandledRef = useRef(false)
  const bootDoneRef = useRef(false)

  const tg = useTgBridge({ tema })

  useEffect(() => {
    try {
      const saqlangan = localStorage.getItem('jda_tg_tema_v1')
      if (saqlangan === 'light' || saqlangan === 'dark') setTema(saqlangan)
    } catch {}
  }, [])

  const temaAlmashtir = useCallback(() => {
    tg.haptic.select()
    setTema((old) => {
      const yangi = old === 'light' ? 'dark' : 'light'
      try { localStorage.setItem('jda_tg_tema_v1', yangi) } catch {}
      return yangi
    })
  }, [tg.haptic])

  const hubYuklash = useCallback(async () => {
    const res = await ilovaFetch('/api/tg/hub', { cache: 'no-store', timeoutMs: 14000, retry: 1 })
    if (res.status === 401) return { ok: false, unauth: true }
    const data = await res.json().catch(() => null)
    if (!res.ok || !data?.ok) {
      return { ok: false, error: data?.error || 'Ma’lumotlarni yuklab bo‘lmadi' }
    }
    setUser(data.user || null)
    setArenaProfil(data.arenaProfil || null)
    setOyinlar(Array.isArray(data.oyinlar) ? data.oyinlar : [])
    setQisqaHolatlar(data.qisqaHolatlar || {})
    setBoshlangichReyting(data.reyting || null)
    return { ok: true }
  }, [])

  const ishgaTushir = useCallback(async () => {
    setHolat('yuklanmoqda')
    setXato('')
    try {
      const rawInit = typeof window !== 'undefined' ? String(window.Telegram?.WebApp?.initData || '') : ''
      let startParam = typeof window !== 'undefined'
        ? String(window.Telegram?.WebApp?.initDataUnsafe?.start_param || '')
        : ''

      // Avval mavjud Bearer token bilan hubni yuklab ko‘ramiz (initData eskirib qolsa ham ishlaydi)
      const mavjudBearer = ilovaBearerOl()
      let hub = null
      if (mavjudBearer) {
        hub = await hubYuklash()
        if (!hub.ok && hub.unauth) {
          ilovaBearerOrnat('')
          hub = null
        }
      }

      if (!hub && rawInit) {
        const authRes = await ilovaFetch('/api/tg/auth', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ initData: rawInit }),
          timeoutMs: 15000,
        })
        const authData = await authRes.json().catch(() => null)
        if (!authRes.ok || !authData?.ok || !authData?.token) {
          setXato(authData?.error || 'Telegram orqali kirib bo‘lmadi')
          setHolat('xato')
          return
        }
        ilovaBearerOrnat(authData.token)
        if (authData.startParam) startParam = authData.startParam
      }

      if (!hub) hub = await hubYuklash()
      if (!hub.ok) {
        if (hub.unauth) {
          setHolat('telegram_kerak')
          return
        }
        setXato(hub.error || 'Xatolik yuz berdi')
        setHolat('xato')
        return
      }

      setHolat('tayyor')

      if (!startHandledRef.current && startParam) {
        startHandledRef.current = true
        if (startParam === 'reyting') {
          setFaolTab('reyting')
        } else if (startParam.startsWith('oyin_')) {
          const slug = startParam.slice('oyin_'.length).trim().toLowerCase()
          if (oyinTop(slug)) {
            router.push(`/tg/oyin/${encodeURIComponent(slug)}`)
          }
        }
      }
    } catch {
      setXato('Internet aloqasini tekshiring va qayta urinib ko‘ring.')
      setHolat('xato')
    }
  }, [hubYuklash, router])

  useEffect(() => {
    if (bootDoneRef.current) return
    bootDoneRef.current = true
    ishgaTushir()
  }, [ishgaTushir])

  const profilYangila = useCallback((yangiProfil) => {
    if (yangiProfil) setArenaProfil(yangiProfil)
  }, [])

  const yangila = useCallback(async () => {
    try {
      await hubYuklash()
    } catch {}
  }, [hubYuklash])

  return (
    <TgMiniAppCtx.Provider
      value={{
        holat,
        xato,
        user,
        arenaProfil,
        oyinlar,
        qisqaHolatlar,
        boshlangichReyting,
        faolTab,
        setFaolTab,
        tema,
        temaAlmashtir,
        yangila,
        qaytaUrin: ishgaTushir,
        profilYangila,
        tg,
      }}
    >
      <div className="tg-arena-root" data-tema={tema}>
        {children}
      </div>
    </TgMiniAppCtx.Provider>
  )
}
