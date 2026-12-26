'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { usePathname } from 'next/navigation'
import toast from 'react-hot-toast'
import { ilovaFetch } from '@/lib/ilova-fetch'
import { scrollQulfla } from '@/lib/scroll-qulf'
import { FAQAT_BEPUL } from './ilovaBepulBosqich'
import { ILOVA_BOLIMLAR, ilovaBolimManzili, ilovaYoldanBolimOl } from '@/lib/ilova-marshrut'
import { ichkiWebViewBrauzermi } from '@/lib/ilova-brauzer-muhit'
import {
  bildirishnomaRuxsatiHolati,
  pushgaUlan,
  webPushQollanadimi,
} from '@/lib/ilova-push-client'

const HOLAT_KESH = 'jda_ilova_holat_cache_v1'
const HOLAT_TTL_MS = 24 * 60 * 60 * 1000
const HOLAT_UID_KESH = 'jda_ilova_uid_v1'
const REYTING_KESH = 'jda_ilova_reyting_cache_v1'
const KIRISH_SESSIYA_KESH = 'jda_ilova_kirish_sessiya_v2'
const TEMA_KESH = 'jda_ilova_tema_v1'
const MOSLASH_KESH = 'jda_ilova_moslash_v1'
const MAQSAD_KESH = 'jda_ilova_maqsad_v1'
export const NAV_TABLAR = ILOVA_BOLIMLAR

export function davomiylikFormat(soniya) {
  const s = Math.max(0, Math.floor(Number(soniya) || 0))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

function tarixHolatiQosh(qoshimcha) {
  const joriy = typeof window !== 'undefined' ? window.history.state : null
  return joriy && typeof joriy === 'object' ? { ...joriy, ...qoshimcha } : { ...qoshimcha }
}

export function useIlovaKursHolat() {
  const pathname = usePathname()
  const [yuklanmoqda, setYuklanmoqda] = useState(true)
  const [holat, setHolat] = useState(null)
  const [reytingKesh, setReytingKesh] = useState(null)
  const [tab, setTabState] = useState(() => {
    if (typeof window === 'undefined') return 'markaz'
    try {
      return ilovaYoldanBolimOl(window.location.pathname, window.location.search).bolim
    } catch {
      return 'markaz'
    }
  })
  const [kursFiltr, setKursFiltr] = useState('')
  const [aktivTest, setAktivTest] = useState(null)
  const [aktivMashq, setAktivMashq] = useState(null)
  const [aktivVideolar, setAktivVideolar] = useState(false)
  const [fokusVideoId, setFokusVideoId] = useState(null)
  const [fokusVideoQism, setFokusVideoQism] = useState(null)
  const [duelKod, setDuelKod] = useState('')
  const [ornatishModal, setOrnatishModal] = useState(false)
  const [elonModal, setElonModal] = useState(false)
  const [qrSkanerModal, setQrSkanerModal] = useState(false)
  const [tolovKurs, setTolovKurs] = useState(null)
  const [aktivQollanma, setAktivQollanma] = useState(null)
  const [aktivMasalaToplamId, setAktivMasalaToplamId] = useState(null)
  const [qaytishMasalaToplamId, setQaytishMasalaToplamId] = useState(null)
  const [ichkiKursOchiq, setIchkiKursOchiq] = useState(false)
  const [arenaOyinOchiq, setArenaOyinOchiq] = useState(false)
  const [backQaytaTekshir, setBackQaytaTekshir] = useState(0)
  const [deferredPrompt, setDeferredPrompt] = useState(null)
  const [ichkiBrauzer, setIchkiBrauzer] = useState(false)
  const [iosSafari, setIosSafari] = useState(false)
  const [standalone, setStandalone] = useState(false)
  const [kirishKorinmoqda, setKirishKorinmoqda] = useState(false)
  const [tema, setTemaState] = useState('dark')
  const [moslashOchiq, setMoslashOchiq] = useState(false)
  const [maqsadKurs, setMaqsadKursState] = useState('kimyo-0-dan')
  const [oflayn, setOflayn] = useState(false)
  const [pushTaklifKorinadi, setPushTaklifKorinadi] = useState(false)
  const [pushYoqilmoqda, setPushYoqilmoqda] = useState(false)

  const [sinxron, setSinxron] = useState('kutish')
  const sorovRef = useRef(0)
  const masalaOrqaga = useRef(null)
  const testOrqaga = useRef(null)
  const oxirgiSyncMsRef = useRef(0)
  const holatRef = useRef(null)
  holatRef.current = holat
  const backInterceptorStackRef = useRef([])
  const [backInterceptorSoni, setBackInterceptorSoni] = useState(0)
  const testOchReqRef = useRef(0)

  const registerBackInterceptor = useCallback((fn, opts = {}) => {
    const entry = { fn, tarixsiz: Boolean(opts?.tarixsiz) }
    backInterceptorStackRef.current = [...backInterceptorStackRef.current, entry]
    setBackInterceptorSoni(backInterceptorStackRef.current.filter((e) => !e.tarixsiz).length)
    return () => {
      backInterceptorStackRef.current = backInterceptorStackRef.current.filter((e) => e !== entry)
      setBackInterceptorSoni(backInterceptorStackRef.current.filter((e) => !e.tarixsiz).length)
    }
  }, [])

  const setTab = useCallback((yangiTab) => {
    if (!NAV_TABLAR.includes(yangiTab)) return
    const avvalgiTab = backHolatRef.current?.tab || 'markaz'
    setTabState(yangiTab)
    if (typeof window !== 'undefined') {
      try {
        const yangiManzil = ilovaBolimManzili(yangiTab, {
          joriyPathname: window.location.pathname,
          search: window.location.search,
        })
        const joriyManzil = `${window.location.pathname}${window.location.search}`
        const joriyQavat = Number(window.history.state?.jdaQavat) || 0
        if (yangiTab !== 'markaz' && avvalgiTab === 'markaz' && historyQavatRef.current === 0 && joriyQavat === 0) {
          historyQavatRef.current = 1
          window.history.pushState(tarixHolatiQosh({ jdaQavat: 1 }), '', yangiManzil)
        } else if (yangiManzil !== joriyManzil || (yangiTab === 'markaz' && joriyQavat !== 0)) {
          const nextState = yangiTab === 'markaz' ? tarixHolatiQosh({ jdaQavat: 0 }) : window.history.state
          window.history.replaceState(nextState, '', yangiManzil)
        }
      } catch {}
    }
  }, [])

  const patchHolat = useCallback((updater) => {
    sorovRef.current += 1
    setHolat(updater)
  }, [])

  const temaTanla = useCallback((yangiTema) => {
    const t = yangiTema === 'light' ? 'light' : 'dark'
    setTemaState(t)
    try {
      localStorage.setItem(TEMA_KESH, t)
    } catch {}
    if (typeof document !== 'undefined') {
      document.documentElement.dataset.tema = t
      const meta = document.querySelector('meta[name="theme-color"]')
      if (meta) meta.setAttribute('content', t === 'light' ? '#eef5fb' : '#060911')
    }
  }, [])

  const temaAlmashtir = useCallback(() => {
    temaTanla(tema === 'light' ? 'dark' : 'light')
  }, [tema, temaTanla])

  const moslashniSaqla = useCallback(
    ({ yangiTema, yangiMaqsad }) => {
      if (yangiTema) temaTanla(yangiTema)
      if (yangiMaqsad) {
        setMaqsadKursState(yangiMaqsad)
        try {
          const uid = localStorage.getItem(HOLAT_UID_KESH) || 'anon'
          localStorage.setItem(`${MAQSAD_KESH}_${uid}`, yangiMaqsad)
        } catch {}
      }
      try {
        const uid = localStorage.getItem(HOLAT_UID_KESH) || 'anon'
        localStorage.setItem(`${MOSLASH_KESH}_${uid}`, '1')
      } catch {}
      setMoslashOchiq(false)
    },
    [temaTanla],
  )

  // Har yangi sessiyada 1 marta kirish animatsiyasi + saqlangan tema va maqsadni tiklash
  useEffect(() => {
    try {
      const saqTema = localStorage.getItem(TEMA_KESH)
      const effTema = saqTema === 'light' || saqTema === 'dark' ? saqTema : 'dark'
      setTemaState(effTema)
      document.documentElement.dataset.tema = effTema
      const meta = document.querySelector('meta[name="theme-color"]')
      if (meta) meta.setAttribute('content', effTema === 'light' ? '#eef5fb' : '#060911')
      const uid = localStorage.getItem(HOLAT_UID_KESH) || ''
      const saqMaqsad = uid ? localStorage.getItem(`${MAQSAD_KESH}_${uid}`) : null
      if (saqMaqsad) setMaqsadKursState(saqMaqsad)
      if (!FAQAT_BEPUL && uid && !localStorage.getItem(`${MOSLASH_KESH}_${uid}`)) {
        setMoslashOchiq(true)
      }
      if (!sessionStorage.getItem(KIRISH_SESSIYA_KESH)) {
        sessionStorage.setItem(KIRISH_SESSIYA_KESH, '1')
        setKirishKorinmoqda(true)
      }
    } catch {}
  }, [])

  const keshdanHolatTikla = useCallback(() => {
    try {
      const uid = localStorage.getItem(HOLAT_UID_KESH) || ''
      if (!uid) return false
      const saqlangan = localStorage.getItem(`${HOLAT_KESH}_${uid}`)
      if (!saqlangan) return false
      const parsed = JSON.parse(saqlangan)
      const saqlanganAt = Number(parsed?._saqlanganAt) || 0
      if (saqlanganAt > 0 && Date.now() - saqlanganAt > HOLAT_TTL_MS) {
        localStorage.removeItem(`${HOLAT_KESH}_${uid}`)
        return false
      }
      if (parsed?.authenticated && String(parsed.user?.userId || parsed.user?.id || '') === uid) {
        const rSaq = localStorage.getItem(`${REYTING_KESH}_${uid}`)
        if (rSaq) {
          try { setReytingKesh(JSON.parse(rSaq)) } catch {}
        }
        setHolat(parsed)
        setYuklanmoqda(false)
        return true
      }
    } catch {}
    return false
  }, [])

  // Tezkor Stale-While-Revalidate: keshdagi holat 0ms da ochiladi, orqa fonda yukla() yangilaydi.
  // Chiqishda (signOut) barcha jda_ilova_* keshlari tozalanadi.
  useEffect(() => {
    keshdanHolatTikla()
  }, [keshdanHolatTikla])

  const yukla = useCallback(async () => {
    const tartib = ++sorovRef.current
    setSinxron('kutish')
    oxirgiSyncMsRef.current = Date.now()
    try {
      let platformaSarlavha = 'desktop_web'
      if (typeof window !== 'undefined' && typeof navigator !== 'undefined') {
        const ua = navigator.userAgent || ''
        const isIos = /iPhone|iPad|iPod/i.test(ua)
        const isAndroid = /Android/i.test(ua)
        const isStandalone =
          Boolean(window.navigator.standalone) || window.matchMedia('(display-mode: standalone)').matches
        if (isStandalone && isIos) platformaSarlavha = 'ios_pwa'
        else if (isStandalone && isAndroid) platformaSarlavha = 'android_pwa'
        else if (isStandalone) platformaSarlavha = 'android_pwa'
        else if (isIos || isAndroid || /Mobile/i.test(ua)) platformaSarlavha = 'mobile_web'
      }
      const res = await ilovaFetch('/api/ilova/kurs/holat', {
        cache: 'no-store',
        timeoutMs: 20000,
        retry: 1,
        headers: { 'x-ilova-platforma': platformaSarlavha },
      })
      if (res.status === 401) {
        try {
          const oldUid = localStorage.getItem(HOLAT_UID_KESH) || ''
          if (oldUid) {
            localStorage.removeItem(`${HOLAT_KESH}_${oldUid}`)
            localStorage.removeItem(`${REYTING_KESH}_${oldUid}`)
          }
          localStorage.removeItem(HOLAT_UID_KESH)
          localStorage.removeItem(HOLAT_KESH)
          localStorage.removeItem(REYTING_KESH)
        } catch {}
        setReytingKesh(null)
        setHolat({ authenticated: false, kirishRuxsati: false })
        setSinxron('tayyor')
        return
      }
      const data = await res.json()
      if (tartib !== sorovRef.current) return
      if (!res.ok || typeof data?.authenticated !== 'boolean') throw new Error('Hisob holati olinmadi')
      if (res.ok) {
        const old = holatRef.current?.user
        const uidOld = old?.userId || old?.id
        const uidNew = data.user?.userId || data.user?.id
        if (!data.authenticated || !data.kirishRuxsati || !uidNew || uidOld !== uidNew) setReytingKesh(null)
        setSinxron('tayyor')
        setHolat(data)
        try {
          const oldUid = localStorage.getItem(HOLAT_UID_KESH) || ''
          if (data.authenticated) {
            const yangiUid = String(data.user?.userId || data.user?.id || '')
            if (oldUid && yangiUid && oldUid !== yangiUid) {
              localStorage.removeItem(`${HOLAT_KESH}_${oldUid}`)
              localStorage.removeItem(`${REYTING_KESH}_${oldUid}`)
              for (let i = localStorage.length - 1; i >= 0; i -= 1) {
                const k = localStorage.key(i)
                if (k && k.startsWith('jda_ilova_test_')) localStorage.removeItem(k)
              }
            }
            if (yangiUid) localStorage.setItem(HOLAT_UID_KESH, yangiUid)
            const { user: _u, ...qolgan } = data
            const _k = ['id', 'userId', 'username', 'fullName', 'avatar', 'role', 'totalPoints', 'experience', 'level', 'daraja', 'currentStreak', 'university', 'bio', 'createdAt', 'telegramUlanish', 'notificationSettings', '_count']
            const tozaUser = _u ? Object.fromEntries(_k.filter((k) => k in _u).map((k) => [k, _u[k]])) : null
            const keshKalit = yangiUid ? `${HOLAT_KESH}_${yangiUid}` : HOLAT_KESH
            const keshQiymat = JSON.stringify({ ...qolgan, user: tozaUser, _saqlanganAt: Date.now() })
            try {
              localStorage.setItem(keshKalit, keshQiymat)
            } catch (err) {
              if (err?.name === 'QuotaExceededError') {
                for (let i = localStorage.length - 1; i >= 0; i -= 1) {
                  const k = localStorage.key(i)
                  if (k && (k.startsWith('jda_ilova_test_') || k.startsWith(`${REYTING_KESH}_`))) {
                    localStorage.removeItem(k)
                  }
                }
                localStorage.setItem(keshKalit, keshQiymat)
              }
            }
            localStorage.removeItem(HOLAT_KESH)
          } else {
            if (oldUid) {
              localStorage.removeItem(`${HOLAT_KESH}_${oldUid}`)
              localStorage.removeItem(`${REYTING_KESH}_${oldUid}`)
            }
            localStorage.removeItem(HOLAT_UID_KESH)
            localStorage.removeItem(HOLAT_KESH)
            localStorage.removeItem(REYTING_KESH)
          }
        } catch {}
        if (!FAQAT_BEPUL && data.authenticated && data.kirishRuxsati) {
          const uid = String(data.user?.userId || data.user?.id || '')
          ilovaFetch('/api/ilova/kurs/reyting', { cache: 'no-store', timeoutMs: 12000 })
            .then((r) => (r.ok ? r.json() : null))
            .then((rd) => {
              if (rd?.success && uid && tartib === sorovRef.current) {
                setReytingKesh(rd)
                try {
                  localStorage.setItem(`${REYTING_KESH}_${uid}`, JSON.stringify(rd))
                } catch {}
              }
            })
            .catch(() => {})
        }
      }
    } catch {
      if (tartib !== sorovRef.current) return
      setSinxron('xato')
      // Metro / kuchsiz 4G ("lie-fi") da so‘rov yiqilsa ham keshdagi holatni ochamiz (oflayn audio ishlashi uchun)
      if (!holatRef.current) {
        const tiklandi = keshdanHolatTikla()
        if (!tiklandi) toast.error('Internet sekin yoki serverga ulanib bo‘lmadi')
      }
    } finally {
      if (tartib === sorovRef.current) setYuklanmoqda(false)
    }
  }, [keshdanHolatTikla])

  useEffect(() => {
    yukla()
  }, [yukla])

  useEffect(() => {
    if (typeof window === 'undefined') return undefined
    setOflayn(navigator.onLine === false)
    const onOffline = () => setOflayn(true)
    const onOnline = () => {
      setOflayn(false)
      yukla()
    }
    let yashirildi = false
    const oynagaQaytdi = () => {
      if (document.hidden) yashirildi = true
      if (document.hidden || navigator.onLine === false) return
      if (aktivTest || aktivMashq || aktivMasalaToplamId || aktivVideolar || tab === 'duel') return
      const tez = yashirildi && (tab === 'profil' || tolovKurs)
      yashirildi = false
      if (tez || Date.now() - oxirgiSyncMsRef.current >= 60000) yukla()
    }
    window.addEventListener('offline', onOffline)
    window.addEventListener('online', onOnline)
    document.addEventListener('visibilitychange', oynagaQaytdi)
    window.addEventListener('focus', oynagaQaytdi)
    return () => {
      window.removeEventListener('offline', onOffline)
      window.removeEventListener('online', onOnline)
      document.removeEventListener('visibilitychange', oynagaQaytdi)
      window.removeEventListener('focus', oynagaQaytdi)
    }
  }, [yukla, aktivTest, aktivMashq, aktivMasalaToplamId, aktivVideolar, tab, tolovKurs])

  const moslashKorinadi = Boolean(
    !FAQAT_BEPUL &&
      moslashOchiq &&
      holat?.authenticated &&
      holat?.kirishRuxsati &&
      holat?.obunaliRuxsat &&
      !kirishKorinmoqda &&
      !ornatishModal,
  )

  const modalOchiq = Boolean(
    kirishKorinmoqda ||
      moslashKorinadi ||
      elonModal ||
      ornatishModal ||
      tolovKurs ||
      aktivQollanma ||
      aktivMasalaToplamId ||
      qrSkanerModal,
  )

  useEffect(() => {
    if (typeof document === 'undefined' || !modalOchiq) return undefined
    const qulfOch = scrollQulfla()
    const onKey = (e) => {
      if (e.key !== 'Escape') return
      if (qrSkanerModal) setQrSkanerModal(false)
      else if (moslashKorinadi) setMoslashOchiq(false)
      else if (ornatishModal) setOrnatishModal(false)
      else if (elonModal) setElonModal(false)
      else if (tolovKurs) setTolovKurs(null)
    }
    window.addEventListener('keydown', onKey)
    return () => {
      qulfOch()
      window.removeEventListener('keydown', onKey)
    }
  }, [modalOchiq, qrSkanerModal, moslashKorinadi, ornatishModal, elonModal, tolovKurs])

  // Service Worker xabarlari
  useEffect(() => {
    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return undefined
    const onSwMsg = (event) => {
      if (event.data?.turi !== 'ilova_bildirishnoma_och') return
      try {
        const u = new URL(event.data.url || '/ilova', window.location.origin)
        const { bolim, duelKod: dKod } = ilovaYoldanBolimOl(u.pathname, u.search)
        if (dKod) {
          setDuelKod(dKod)
          setTab('duel')
        } else if (NAV_TABLAR.includes(bolim)) {
          setTab(bolim)
        }
      } catch {}
    }
    navigator.serviceWorker.addEventListener('message', onSwMsg)
    return () => navigator.serviceWorker.removeEventListener('message', onSwMsg)
  }, [setTab])

  // Ko'p bosqichli apparat Back navigatsiyasi
  const ichkiQavatSoni =
    (qrSkanerModal ? 1 : 0) +
    (moslashKorinadi ? 1 : 0) +
    (ornatishModal ? 1 : 0) +
    (elonModal ? 1 : 0) +
    (tolovKurs ? 1 : 0) +
    (aktivQollanma ? 1 : 0) +
    (aktivMasalaToplamId ? 1 : 0) +
    (aktivVideolar ? 1 : 0) +
    (aktivMashq ? 1 : 0) +
    (aktivTest ? 1 : 0) +
    (ichkiKursOchiq ? 1 : 0) +
    (arenaOyinOchiq ? 1 : 0) +
    backInterceptorSoni +
    (tab !== 'markaz' ? 1 : 0)

  const backHolatRef = useRef({})
  backHolatRef.current = {
    qrSkanerModal,
    moslashKorinadi,
    ornatishModal,
    elonModal,
    tolovKurs,
    aktivQollanma,
    aktivMasalaToplamId,
    aktivVideolar,
    aktivMashq,
    aktivTest,
    ichkiKursOchiq,
    arenaOyinOchiq,
    tab,
  }
  const historyQavatRef = useRef(0)
  useEffect(() => {
    if (typeof window === 'undefined' || !pathname) return
    try {
      const { bolim } = ilovaYoldanBolimOl(pathname, window.location.search)
      if (NAV_TABLAR.includes(bolim) && bolim !== backHolatRef.current.tab) {
        setTabState(bolim)
        if (historyQavatRef.current === 0 && bolim !== 'markaz') {
          historyQavatRef.current = 1
        }
      }
    } catch {}
  }, [pathname])

  const aktifUid = String(holat?.user?.userId || holat?.user?.id || '')
  useEffect(() => {
    if (!aktifUid) {
      setMaqsadKursState('kimyo-0-dan')
      setMoslashOchiq(false)
      setPushTaklifKorinadi(false)
      return
    }
    try {
      const saqMaqsad = localStorage.getItem(`${MAQSAD_KESH}_${aktifUid}`)
      setMaqsadKursState(saqMaqsad || 'kimyo-0-dan')
      setMoslashOchiq(Boolean(!FAQAT_BEPUL && holat?.obunaliRuxsat && !localStorage.getItem(`${MOSLASH_KESH}_${aktifUid}`)))
      const yopilgan = localStorage.getItem(`jda_push_taklif_yopildi_${aktifUid}`) === '1'
      if (!yopilgan && webPushQollanadimi() && bildirishnomaRuxsatiHolati() === 'default') {
        setPushTaklifKorinadi(true)
      } else {
        setPushTaklifKorinadi(false)
      }
    } catch {}
  }, [aktifUid, holat?.obunaliRuxsat])

  useEffect(() => {
    if (typeof window === 'undefined') return undefined
    const tozaManzil = ilovaBolimManzili(backHolatRef.current.tab || 'markaz', {
      joriyPathname: window.location.pathname,
      search: window.location.search,
    })
    while (historyQavatRef.current < ichkiQavatSoni) {
      historyQavatRef.current += 1
      window.history.pushState(tarixHolatiQosh({ jdaQavat: historyQavatRef.current }), '', tozaManzil)
    }
    if (ichkiQavatSoni < historyQavatRef.current) {
      historyQavatRef.current = ichkiQavatSoni
    }
  }, [ichkiQavatSoni, backQaytaTekshir])

  useEffect(() => {
    if (typeof window === 'undefined') return undefined
    let qaytaTimer = null
    const onPopState = () => {
      historyQavatRef.current = Math.max(0, historyQavatRef.current - 1)
      const s = backHolatRef.current
      if (s.qrSkanerModal) setQrSkanerModal(false)
      else if (s.moslashKorinadi) setMoslashOchiq(false)
      else if (s.ornatishModal) setOrnatishModal(false)
      else if (s.elonModal) setElonModal(false)
      else if (s.tolovKurs) setTolovKurs(null)
      else if (s.aktivQollanma) setAktivQollanma(null)
      else if ((s.aktivMasalaToplamId && masalaOrqaga.current) ||
               (!s.aktivVideolar && !s.aktivMashq && s.aktivTest && testOrqaga.current)) {
        // Tasdiq bekor qilinsa ham keyingi ortga harakati ilovadan chiqmasin.
        const qayt = s.aktivMasalaToplamId ? masalaOrqaga.current : testOrqaga.current
        if (qayt()) {
          historyQavatRef.current += 1
          const tozaManzil = ilovaBolimManzili(s.tab || 'markaz', {
            joriyPathname: window.location.pathname,
            search: window.location.search,
          })
          window.history.pushState(tarixHolatiQosh({ jdaQavat: historyQavatRef.current }), '', tozaManzil)
        }
      }
      else if (s.aktivMasalaToplamId) setAktivMasalaToplamId(null)
      else if (s.aktivVideolar) {
        setAktivVideolar(false)
        setFokusVideoId(null)
      } else if (s.aktivMashq) setAktivMashq(null)
      else if (s.aktivTest) setAktivTest(null)
      else if (backInterceptorStackRef.current.length > 0) {
        const stack = backInterceptorStackRef.current
        let ushlandi = false
        for (let i = stack.length - 1; i >= 0; i -= 1) {
          const fn = typeof stack[i] === 'function' ? stack[i] : stack[i]?.fn
          if (fn?.() === true) {
            ushlandi = true
            break
          }
        }
        if (ushlandi) {
          if (qaytaTimer) clearTimeout(qaytaTimer)
          qaytaTimer = setTimeout(() => setBackQaytaTekshir((n) => n + 1), 40)
          return
        }
        const { bolim: urlBolim, duelKod: urlDuelKod } = ilovaYoldanBolimOl(
          window.location.pathname,
          window.location.search,
        )
        if (urlDuelKod) setDuelKod(urlDuelKod)
        if (urlBolim !== s.tab && NAV_TABLAR.includes(urlBolim)) {
          setTabState(urlBolim)
          historyQavatRef.current = urlBolim === 'markaz' ? 0 : 1
        } else if (s.tab !== 'markaz') {
          setTab('markaz')
        }
      } else {
        const { bolim: urlBolim, duelKod: urlDuelKod } = ilovaYoldanBolimOl(
          window.location.pathname,
          window.location.search,
        )
        if (urlDuelKod) setDuelKod(urlDuelKod)
        if (urlBolim !== s.tab && NAV_TABLAR.includes(urlBolim)) {
          setTabState(urlBolim)
          historyQavatRef.current = urlBolim === 'markaz' ? 0 : 1
        } else if (s.tab !== 'markaz') {
          setTab('markaz')
        }
      }
    }
    window.addEventListener('popstate', onPopState)
    return () => {
      if (qaytaTimer) clearTimeout(qaytaTimer)
      window.removeEventListener('popstate', onPopState)
    }
  }, [setTab])

  // URL ?tab= va ?duel=XXXXXX + PWA SW + qurilma muhiti
  useEffect(() => {
    if (typeof window === 'undefined') return undefined
    try {
      const sp = new URLSearchParams(window.location.search)
      const { bolim, duelKod: dKod } = ilovaYoldanBolimOl(window.location.pathname, window.location.search)
      if (dKod.length >= 4) {
        setDuelKod(dKod)
        setTabState('duel')
        sp.delete('duel')
        const tozaManzil = ilovaBolimManzili('duel', {
          joriyPathname: window.location.pathname,
          search: sp.toString() ? `?${sp.toString()}` : '',
        })
        window.history.replaceState(window.history.state, '', tozaManzil)
      } else if (NAV_TABLAR.includes(bolim)) {
        setTabState(bolim)
      }
    } catch {}
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/ilova-sw.js', { scope: '/ilova' }).catch(() => {})
    }
    try {
      const uid = localStorage.getItem(HOLAT_UID_KESH) || ''
      const yopilgan = uid
        ? localStorage.getItem(`jda_push_taklif_yopildi_${uid}`) === '1'
        : false
      if (!yopilgan && webPushQollanadimi() && bildirishnomaRuxsatiHolati() === 'default') {
        setPushTaklifKorinadi(true)
      }
    } catch {}
    const ua = navigator.userAgent || ''
    const isIos = /iPhone|iPad|iPod/i.test(ua)
    const isStandalone =
      Boolean(window.navigator.standalone) ||
      window.matchMedia('(display-mode: standalone)').matches ||
      window.matchMedia('(display-mode: fullscreen)').matches ||
      window.matchMedia('(display-mode: minimal-ui)').matches
    setIchkiBrauzer(ichkiWebViewBrauzermi({ standalone: isStandalone }))
    setIosSafari(isIos && !isStandalone)
    setStandalone(isStandalone)
    if (window.__jdaBip) setDeferredPrompt(window.__jdaBip)
    const handler = (e) => {
      e.preventDefault()
      window.__jdaBip = e
      setDeferredPrompt(e)
    }
    const ertaHandler = () => {
      if (window.__jdaBip) setDeferredPrompt(window.__jdaBip)
    }
    window.addEventListener('beforeinstallprompt', handler)
    window.addEventListener('jda-bip', ertaHandler)
    return () => {
      window.removeEventListener('beforeinstallprompt', handler)
      window.removeEventListener('jda-bip', ertaHandler)
    }
  }, [])

  useEffect(() => {
    if (!holat?.obunaliRuxsat || !holat?.pushSozlangan) return
    if (webPushQollanadimi() && bildirishnomaRuxsatiHolati() === 'granted') {
      pushgaUlan({ sessiz: true }).catch(() => {})
    }
  }, [holat?.obunaliRuxsat, holat?.pushSozlangan])

  const elonTanishdim = async (elonId) => {
    if (typeof navigator !== 'undefined' && navigator.vibrate) navigator.vibrate(10)
    setHolat((prev) =>
      prev?.elonlar
        ? { ...prev, elonlar: prev.elonlar.map((e) => (e.id === elonId ? { ...e, tanishdim: true } : e)) }
        : prev,
    )
    try {
      const res = await ilovaFetch('/api/ilova/kurs/elon/tasdiq', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ elonId }),
        timeoutMs: 12000,
      })
      if (res.ok) toast.success('Tanishildi!')
      yukla()
    } catch {
      toast.error('Internet uzildi — qayta urinib ko‘ring')
      yukla()
    }
  }

  const testniOch = async (testId, tahlilUrinishId = null) => {
    const reqId = ++testOchReqRef.current
    try {
      const res = await ilovaFetch('/api/ilova/kurs/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          tahlilUrinishId ? { amal: 'tahlil', urinishId: tahlilUrinishId } : { amal: 'boshlash', testId },
        ),
        timeoutMs: 15000,
      })
      const data = await res.json().catch(() => ({}))
      if (reqId !== testOchReqRef.current) return
      if (!res.ok) {
        toast.error(data.error || 'Testni ochib bo‘lmadi')
        return
      }
      if (tahlilUrinishId || data.avtoYakunlandi) {
        const testObj =
          data.test || holat?.testlar?.find((t) => t.id === testId) || { id: testId, nomi: 'Test', mavzuNomi: '' }
        setAktivTest({ test: testObj, urinish: data.urinish, savollar: [], boshlangichNatija: data })
        if (data.avtoYakunlandi) yukla()
        return
      }
      setAktivTest(data)
    } catch {
      if (reqId === testOchReqRef.current) toast.error('Tarmoq xatosi')
    }
  }

  const savolShikoyatYubor = async ({ testId, urinishId, savolId, sabab, izoh }) => {
    const res = await ilovaFetch('/api/ilova/kurs/savol-shikoyati', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ testId, urinishId, savolId, sabab, izoh }),
      timeoutMs: 12000,
    })
    const data = await res.json().catch(() => ({}))
    if (!res.ok || !data?.success) {
      const xatoMatn = data?.error || 'Xabar yuborilmadi'
      toast.error(xatoMatn)
      throw new Error(xatoMatn)
    }
    toast.success(data.message || 'Xabaringiz yuborildi')
    return data
  }

  const pushTaklifniYoqish = async () => {
    setPushYoqilmoqda(true)
    try {
      const res = await pushgaUlan({ sessiz: false })
      if (res.ok) {
        toast.success('O‘quv eslatmalari telefoningizga ulandi!')
        setPushTaklifKorinadi(false)
        yukla()
      } else if (res.sabab === 'rad_etildi') {
        toast.error('Bildirishnoma ruxsati berilmadi')
        setPushTaklifKorinadi(false)
      } else {
        toast.error(res.error || 'Bildirishnoma ulanmadi')
      }
    } finally {
      setPushYoqilmoqda(false)
    }
  }

  const pushTaklifniYopish = () => {
    setPushTaklifKorinadi(false)
    try {
      const uid = localStorage.getItem(HOLAT_UID_KESH) || 'anon'
      localStorage.setItem(`jda_push_taklif_yopildi_${uid}`, '1')
    } catch {}
  }

  const ornatishBosildi = async () => {
    if (deferredPrompt) {
      deferredPrompt.prompt()
      await deferredPrompt.userChoice
      setDeferredPrompt(null)
    } else {
      setOrnatishModal(true)
    }
  }

  return {
    sinxron, masalaOrqaga, testOrqaga, yuklanmoqda, holat, setHolat, patchHolat, reytingKesh, setReytingKesh, tab, setTab, kursFiltr, setKursFiltr,
    aktivTest, setAktivTest, aktivMashq, setAktivMashq, aktivVideolar, setAktivVideolar,
    fokusVideoId, setFokusVideoId, fokusVideoQism, setFokusVideoQism, duelKod, setDuelKod,
    ornatishModal, setOrnatishModal, elonModal, setElonModal, qrSkanerModal, setQrSkanerModal,
    tolovKurs, setTolovKurs, aktivQollanma, setAktivQollanma,
    aktivMasalaToplamId, setAktivMasalaToplamId, qaytishMasalaToplamId, setQaytishMasalaToplamId,
    ichkiKursOchiq, setIchkiKursOchiq, arenaOyinOchiq, setArenaOyinOchiq, deferredPrompt, ichkiBrauzer, setIchkiBrauzer,
    iosSafari, standalone, kirishKorinmoqda, setKirishKorinmoqda, oflayn,
    tema, temaTanla, temaAlmashtir, moslashOchiq, setMoslashOchiq, maqsadKurs, moslashniSaqla,
    pushTaklifKorinadi, pushYoqilmoqda, yukla, elonTanishdim, testniOch, savolShikoyatYubor,
    pushTaklifniYoqish, pushTaklifniYopish, ornatishBosildi, registerBackInterceptor,
  }
}
