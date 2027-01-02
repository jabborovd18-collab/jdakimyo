'use client'

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  ilovaBearerOl,
  ilovaBearerOrnat,
  ilovaFetch,
  ilovaTgIdOl,
  ilovaTgIdOrnat,
} from '@/lib/ilova-fetch'
import { useTgBridge } from '@/games/_sdk/useTgBridge'
import { useSfx } from '@/games/_sdk/useSfx'
import { oyinTop } from '@/games/registry'

const TgMiniAppCtx = createContext(null)
const HUB_CACHE_TTL_MS = 10 * 60_000

function hubCacheKey(tgUserId) {
  return `jda_tg_hub_v1:${tgUserId || 'anon'}`
}

function hubCacheOqi(tgUserId) {
  if (typeof window === 'undefined' || !tgUserId) return null
  try {
    const raw = sessionStorage.getItem(hubCacheKey(tgUserId))
    if (!raw) return null
    const parsed = JSON.parse(raw)
    if (!parsed?.data || !parsed.ts || Date.now() - parsed.ts > HUB_CACHE_TTL_MS) return null
    return parsed.data
  } catch {
    return null
  }
}

function hubCacheYoz(tgUserId, data) {
  if (typeof window === 'undefined' || !tgUserId || !data) return
  try {
    sessionStorage.setItem(hubCacheKey(tgUserId), JSON.stringify({ ts: Date.now(), data }))
  } catch {}
}

function hubCacheOchir(tgUserId) {
  if (typeof window === 'undefined') return
  try {
    if (tgUserId) sessionStorage.removeItem(hubCacheKey(tgUserId))
  } catch {}
}

export function useTgMiniApp() {
  return useContext(TgMiniAppCtx)
}

function telegramMuhitEhtimolimi() {
  if (typeof window === 'undefined') return false
  const ua = navigator.userAgent || ''
  return /Telegram/i.test(ua) || /tgWebAppData|tgWebAppStartParam/i.test(window.location.hash + window.location.search)
}

async function tgInitDataKut(maxMs = 1500) {
  if (typeof window === 'undefined') return ''
  const hozir = String(window.Telegram?.WebApp?.initData || '')
  if (hozir) return hozir
  if (!telegramMuhitEhtimolimi()) return ''
  const boshi = Date.now()
  while (Date.now() - boshi < maxMs) {
    await new Promise((r) => setTimeout(r, 150))
    const d = String(window.Telegram?.WebApp?.initData || '')
    if (d) return d
  }
  return ''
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
  const [kunlik, setKunlik] = useState(null)
  const [yutuqlar, setYutuqlar] = useState([])
  const [referal, setReferal] = useState(null)
  const [bellashuvlar, setBellashuvlar] = useState([])
  const [dostlar, setDostlar] = useState({ dostlar: [], kelganSorovlar: [], yuborilganSorovlar: [], dostSoni: 0 })
  const [maxfiylik, setMaxfiylik] = useState(null)
  const [faolTab, setFaolTab] = useState('oyinlar') // oyinlar | reyting | profil
  const [onlayn, setOnlayn] = useState(true)
  const startHandledRef = useRef(false)
  const bootDoneRef = useRef(false)

  const tg = useTgBridge({ tema })
  const sfx = useSfx()

  useEffect(() => {
    if (typeof window === 'undefined') return undefined
    setOnlayn(navigator.onLine !== false)
    const onOk = () => setOnlayn(true)
    const onOff = () => setOnlayn(false)
    window.addEventListener('online', onOk)
    window.addEventListener('offline', onOff)
    return () => {
      window.removeEventListener('online', onOk)
      window.removeEventListener('offline', onOff)
    }
  }, [])

  useEffect(() => {
    try {
      const saqlangan = localStorage.getItem('jda_tg_tema_v1')
      if (saqlangan === 'light' || saqlangan === 'dark') setTema(saqlangan)
    } catch {}
  }, [])

  const temaAlmashtir = useCallback(() => {
    sfx.tugma()
    tg.haptic.select()
    setTema((old) => {
      const yangi = old === 'light' ? 'dark' : 'light'
      try { localStorage.setItem('jda_tg_tema_v1', yangi) } catch {}
      return yangi
    })
  }, [tg.haptic, sfx])

  const hubDataQolla = useCallback((data) => {
    setUser(data.user || null)
    setArenaProfil(data.arenaProfil || null)
    setOyinlar(Array.isArray(data.oyinlar) ? data.oyinlar : [])
    setQisqaHolatlar(data.qisqaHolatlar || {})
    setBoshlangichReyting(data.reyting || null)
    setKunlik(data.kunlik || null)
    setYutuqlar(Array.isArray(data.yutuqlar) ? data.yutuqlar : [])
    setReferal(data.referal || null)
    setBellashuvlar(Array.isArray(data.bellashuvlar) ? data.bellashuvlar : [])
    if (data.dostlar && typeof data.dostlar === 'object') {
      setDostlar({
        dostlar: Array.isArray(data.dostlar.dostlar) ? data.dostlar.dostlar : [],
        kelganSorovlar: Array.isArray(data.dostlar.kelganSorovlar) ? data.dostlar.kelganSorovlar : [],
        yuborilganSorovlar: Array.isArray(data.dostlar.yuborilganSorovlar) ? data.dostlar.yuborilganSorovlar : [],
        dostSoni: Number(data.dostlar.dostSoni) || 0,
      })
    }
    if (data.maxfiylik) setMaxfiylik(data.maxfiylik)
  }, [])

  const hubYuklash = useCallback(async () => {
    const res = await ilovaFetch('/api/tg/hub', { cache: 'no-store', timeoutMs: 14000, retry: 1 })
    if (res.status === 401) return { ok: false, unauth: true }
    const data = await res.json().catch(() => null)
    if (!res.ok || !data?.ok) {
      return { ok: false, error: data?.error || 'Ma’lumotlarni yuklab bo‘lmadi' }
    }
    hubDataQolla(data)
    const cacheId = ilovaTgIdOl() || data.user?.userId || ''
    if (cacheId) hubCacheYoz(cacheId, data)
    return { ok: true }
  }, [hubDataQolla])

  const tokenYangila = useCallback(async (rawInitOverride = '') => {
    const rawInit = rawInitOverride || (typeof window !== 'undefined' ? String(window.Telegram?.WebApp?.initData || '') : '')
    if (!rawInit) return { ok: false, error: 'Telegram ma’lumotlari topilmadi' }
    const queryRef = typeof window !== 'undefined'
      ? String(new URLSearchParams(window.location.search).get('ref') || '').trim()
      : ''
    const authRes = await ilovaFetch('/api/tg/auth', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ initData: rawInit, ...(queryRef ? { refKod: queryRef } : {}) }),
      timeoutMs: 15000,
    })
    const authData = await authRes.json().catch(() => null)
    if (!authRes.ok || !authData?.ok || !authData?.token) {
      return { ok: false, error: authData?.error || 'Telegram orqali kirib bo‘lmadi' }
    }
    ilovaBearerOrnat(authData.token)
    const tgUserId = typeof window !== 'undefined' ? String(window.Telegram?.WebApp?.initDataUnsafe?.user?.id || '') : ''
    if (tgUserId) ilovaTgIdOrnat(tgUserId)
    return { ok: true, startParam: authData.startParam || '' }
  }, [])

  const ishgaTushir = useCallback(async () => {
    setHolat('yuklanmoqda')
    setXato('')
    try {
      const rawInit = await tgInitDataKut(1500)
      let startParam = typeof window !== 'undefined'
        ? String(window.Telegram?.WebApp?.initDataUnsafe?.start_param || '')
        : ''
      const joriyTgId = typeof window !== 'undefined'
        ? String(window.Telegram?.WebApp?.initDataUnsafe?.user?.id || '')
        : ''
      const saqlanganTgId = ilovaTgIdOl()

      // Ko‘p akkauntli Telegram almashish himoyasi: boshqa TG akkaunt bo‘lsa eski token va kesh darhol tozalanadi!
      if (joriyTgId && saqlanganTgId && joriyTgId !== saqlanganTgId) {
        hubCacheOchir(saqlanganTgId)
        ilovaBearerOrnat('')
        ilovaTgIdOrnat('')
      }

      const mavjudBearer = ilovaBearerOl()
      const effCacheId = joriyTgId || saqlanganTgId
      const keshHub = mavjudBearer && effCacheId ? hubCacheOqi(effCacheId) : null
      let hub = null

      // 0ms Instant Boot: kesh mavjud bo‘lsa UI darhol ochiladi, bazadan fon rejimida yangilanadi!
      if (keshHub) {
        hubDataQolla(keshHub)
        setHolat('tayyor')
        hubYuklash().then(async (bg) => {
          if (bg.ok) return
          if (bg.unauth && rawInit) {
            hubCacheOchir(effCacheId)
            ilovaBearerOrnat('')
            const authNat = await tokenYangila(rawInit)
            if (authNat.ok) await hubYuklash()
          }
        }).catch(() => {})
        hub = { ok: true }
      } else if (mavjudBearer) {
        hub = await hubYuklash()
        if (!hub.ok && hub.unauth) {
          hubCacheOchir(effCacheId)
          ilovaBearerOrnat('')
          ilovaTgIdOrnat('')
          hub = null
        }
      }

      if (!hub && rawInit) {
        const authNat = await tokenYangila(rawInit)
        if (!authNat.ok) {
          setXato(authNat.error)
          setHolat('xato')
          return
        }
        if (authNat.startParam) startParam = authNat.startParam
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

      const qParams = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null
      const urlChal = String(qParams?.get('chal') || '').trim()
      const urlTab = String(qParams?.get('tab') || '').trim().toLowerCase()
      const effStart = urlChal ? `chal_${urlChal}` : startParam

      const pathname = typeof window !== 'undefined' ? window.location.pathname : ''
      const allaqachonOyinda = pathname.startsWith('/tg/oyin/')

      if (!startHandledRef.current && (effStart || urlTab)) {
        startHandledRef.current = true
        if (urlTab === 'profil' || effStart === 'profil' || effStart === 'dostlar') {
          setFaolTab('profil')
        } else if (urlTab === 'reyting' || effStart === 'reyting') {
          setFaolTab('reyting')
        } else if (effStart.startsWith('chal_') && !allaqachonOyinda) {
          const kod = effStart.slice('chal_'.length).trim().toUpperCase()
          if (/^[A-Z2-9]{6,12}$/.test(kod)) {
            try {
              const r = await ilovaFetch(`/api/tg/bellashuv?kod=${encodeURIComponent(kod)}`, { timeoutMs: 10_000 })
              const j = await r.json().catch(() => null)
              if (r.ok && j?.ok && j.bellashuv?.oyinSlug && oyinTop(j.bellashuv.oyinSlug)) {
                router.push(`/tg/oyin/${encodeURIComponent(j.bellashuv.oyinSlug)}?chal=${encodeURIComponent(kod)}`)
              }
            } catch {}
          }
        } else if (effStart.startsWith('oyin_') && !allaqachonOyinda) {
          const slug = effStart.slice('oyin_'.length).trim().toLowerCase()
          if (oyinTop(slug)) {
            router.push(`/tg/oyin/${encodeURIComponent(slug)}`)
          }
        }
      }
    } catch {
      setXato('Internet aloqasini tekshiring va qayta urinib ko‘ring.')
      setHolat('xato')
    }
  }, [hubDataQolla, hubYuklash, tokenYangila, router])

  useEffect(() => {
    if (bootDoneRef.current) return
    bootDoneRef.current = true
    ishgaTushir()
  }, [ishgaTushir])

  const profilYangila = useCallback((yangiProfil) => {
    if (yangiProfil) setArenaProfil(yangiProfil)
  }, [])

  const kunlikYangila = useCallback((yangiKunlik) => {
    if (yangiKunlik) setKunlik(yangiKunlik)
  }, [])

  const maxfiylikYangila = useCallback((yangiMaxf) => {
    if (yangiMaxf) setMaxfiylik(yangiMaxf)
  }, [])

  const dostlarYangila = useCallback((yangi) => {
    if (!yangi || typeof yangi !== 'object') return
    setDostlar({
      dostlar: Array.isArray(yangi.dostlar) ? yangi.dostlar : [],
      kelganSorovlar: Array.isArray(yangi.kelganSorovlar) ? yangi.kelganSorovlar : [],
      yuborilganSorovlar: Array.isArray(yangi.yuborilganSorovlar) ? yangi.yuborilganSorovlar : [],
      dostSoni: Number(yangi.dostSoni) || (Array.isArray(yangi.dostlar) ? yangi.dostlar.length : 0),
    })
  }, [])

  const yangila = useCallback(async () => {
    try {
      await hubYuklash()
    } catch {}
  }, [hubYuklash])

  const contextValue = useMemo(
    () => ({
      holat,
      xato,
      user,
      arenaProfil,
      oyinlar,
      qisqaHolatlar,
      boshlangichReyting,
      kunlik,
      yutuqlar,
      referal,
      bellashuvlar,
      dostlar,
      maxfiylik,
      onlayn,
      faolTab,
      setFaolTab,
      tema,
      temaAlmashtir,
      yangila,
      tokenYangila,
      qaytaUrin: ishgaTushir,
      profilYangila,
      kunlikYangila,
      maxfiylikYangila,
      dostlarYangila,
      tg,
      sfx,
    }),
    [
      holat,
      xato,
      user,
      arenaProfil,
      oyinlar,
      qisqaHolatlar,
      boshlangichReyting,
      kunlik,
      yutuqlar,
      referal,
      bellashuvlar,
      dostlar,
      maxfiylik,
      onlayn,
      faolTab,
      tema,
      temaAlmashtir,
      yangila,
      tokenYangila,
      ishgaTushir,
      profilYangila,
      kunlikYangila,
      maxfiylikYangila,
      dostlarYangila,
      tg,
      sfx,
    ],
  )

  return (
    <TgMiniAppCtx.Provider value={contextValue}>
      <div className="tg-arena-root" data-tema={tema}>
        <div className="tg-scene-bg" aria-hidden="true" />
        <div className="tg-scene-veil" aria-hidden="true" />
        <div className="tg-scene-content">{children}</div>
      </div>
    </TgMiniAppCtx.Provider>
  )
}
