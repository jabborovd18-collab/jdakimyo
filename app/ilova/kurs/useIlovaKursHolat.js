'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import toast from 'react-hot-toast'
import { ilovaFetch } from '@/lib/ilova-fetch'
import {
  bildirishnomaRuxsatiHolati,
  pushgaUlan,
  webPushQollanadimi,
} from '@/lib/ilova-push-client'

const HOLAT_KESH = 'jda_ilova_holat_cache_v1'
const HOLAT_UID_KESH = 'jda_ilova_uid_v1'
const REYTING_KESH = 'jda_ilova_reyting_cache_v1'
const KIRISH_SESSIYA_KESH = 'jda_ilova_kirish_sessiya_v2'
const TEMA_KESH = 'jda_ilova_tema_v1'
const MOSLASH_KESH = 'jda_ilova_moslash_v1'
const MAQSAD_KESH = 'jda_ilova_maqsad_v1'
export const NAV_TABLAR = ['markaz', 'testlar', 'duel', 'reyting', 'profil']

export function davomiylikFormat(soniya) {
  const s = Math.max(0, Math.floor(Number(soniya) || 0))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

export function useIlovaKursHolat() {
  const [yuklanmoqda, setYuklanmoqda] = useState(true)
  const [holat, setHolat] = useState(null)
  const [reytingKesh, setReytingKesh] = useState(null)
  const [tab, setTabState] = useState('markaz')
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

  const oxirgiSyncMsRef = useRef(0)
  const holatRef = useRef(null)
  holatRef.current = holat
  const backInterceptorRef = useRef(null)

  const registerBackInterceptor = useCallback((fn) => {
    backInterceptorRef.current = fn
    return () => {
      if (backInterceptorRef.current === fn) backInterceptorRef.current = null
    }
  }, [])

  const setTab = useCallback((yangiTab) => {
    if (!NAV_TABLAR.includes(yangiTab)) return
    setTabState(yangiTab)
    if (typeof window !== 'undefined') {
      try {
        const u = new URL(window.location.href)
        if (yangiTab === 'markaz') u.searchParams.delete('tab')
        else u.searchParams.set('tab', yangiTab)
        window.history.replaceState(window.history.state, '', `${u.pathname}${u.search}`)
      } catch {}
    }
  }, [])

  const temaTanla = useCallback((yangiTema) => {
    const t = yangiTema === 'light' ? 'light' : 'dark'
    setTemaState(t)
    try {
      localStorage.setItem(TEMA_KESH, t)
    } catch {}
    if (typeof document !== 'undefined') {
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
          localStorage.setItem(MAQSAD_KESH, yangiMaqsad)
        } catch {}
      }
      try {
        localStorage.setItem(MOSLASH_KESH, '1')
      } catch {}
      setMoslashOchiq(false)
    },
    [temaTanla],
  )

  // Har yangi sessiyada 1 marta kirish animatsiyasi + saqlangan tema va maqsadni tiklash
  useEffect(() => {
    try {
      const saqTema = localStorage.getItem(TEMA_KESH)
      if (saqTema === 'light' || saqTema === 'dark') {
        setTemaState(saqTema)
        const meta = document.querySelector('meta[name="theme-color"]')
        if (meta) meta.setAttribute('content', saqTema === 'light' ? '#eef5fb' : '#060911')
      }
      const saqMaqsad = localStorage.getItem(MAQSAD_KESH)
      if (saqMaqsad) setMaqsadKursState(saqMaqsad)
      if (!localStorage.getItem(MOSLASH_KESH)) {
        setMoslashOchiq(true)
      }
      if (!sessionStorage.getItem(KIRISH_SESSIYA_KESH)) {
        sessionStorage.setItem(KIRISH_SESSIYA_KESH, '1')
        setKirishKorinmoqda(true)
      }
    } catch {}
  }, [])

  // Stale-While-Revalidate lokal kesh
  useEffect(() => {
    try {
      const uid = localStorage.getItem(HOLAT_UID_KESH) || ''
      const saqlangan = localStorage.getItem(uid ? `${HOLAT_KESH}_${uid}` : HOLAT_KESH)
      if (saqlangan) {
        const parsed = JSON.parse(saqlangan)
        if (parsed?.authenticated) {
          setHolat(parsed)
          setYuklanmoqda(false)
        }
      }
      const rSaq = localStorage.getItem(uid ? `${REYTING_KESH}_${uid}` : REYTING_KESH)
      if (rSaq) setReytingKesh(JSON.parse(rSaq))
    } catch {}
  }, [])

  const yukla = useCallback(async () => {
    oxirgiSyncMsRef.current = Date.now()
    try {
      const res = await ilovaFetch('/api/ilova/kurs/holat', {
        cache: 'no-store',
        timeoutMs: 20000,
        retry: 1,
      })
      const data = await res.json()
      if (res.ok) {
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
            const _k = ['id', 'userId', 'username', 'fullName', 'avatar', 'role', 'totalPoints', 'experience', 'level', 'currentStreak', 'university', 'bio', 'createdAt', 'telegramUlanish']
            const tozaUser = _u ? Object.fromEntries(_k.filter((k) => k in _u).map((k) => [k, _u[k]])) : null
            localStorage.setItem(
              yangiUid ? `${HOLAT_KESH}_${yangiUid}` : HOLAT_KESH,
              JSON.stringify({ ...qolgan, user: tozaUser }),
            )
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
        if (data.authenticated && data.kirishRuxsati) {
          const uid = String(data.user?.userId || data.user?.id || '')
          ilovaFetch('/api/ilova/kurs/reyting', { cache: 'no-store', timeoutMs: 12000 })
            .then((r) => (r.ok ? r.json() : null))
            .then((rd) => {
              if (rd?.success) {
                setReytingKesh(rd)
                try {
                  localStorage.setItem(uid ? `${REYTING_KESH}_${uid}` : REYTING_KESH, JSON.stringify(rd))
                } catch {}
              }
            })
            .catch(() => {})
        }
      }
    } catch {
      if (!holatRef.current) toast.error('Internet sekin yoki serverga ulanib bo‘lmadi')
    } finally {
      setYuklanmoqda(false)
    }
  }, [])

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
    const oynagaQaytdi = () => {
      if (document.hidden || navigator.onLine === false) return
      if (aktivTest || aktivMashq || aktivMasalaToplamId || aktivVideolar || tab === 'duel') return
      if (Date.now() - oxirgiSyncMsRef.current >= 15000) yukla()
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
  }, [yukla, aktivTest, aktivMashq, aktivMasalaToplamId, aktivVideolar, tab])

  const modalOchiq = Boolean(
    kirishKorinmoqda ||
      elonModal ||
      ornatishModal ||
      tolovKurs ||
      aktivQollanma ||
      aktivMasalaToplamId ||
      qrSkanerModal,
  )

  useEffect(() => {
    if (typeof document === 'undefined' || !modalOchiq) return undefined
    const oldingiOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKey = (e) => {
      if (e.key !== 'Escape') return
      if (qrSkanerModal) setQrSkanerModal(false)
      else if (ornatishModal) setOrnatishModal(false)
      else if (elonModal) setElonModal(false)
      else if (tolovKurs) setTolovKurs(null)
    }
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = oldingiOverflow
      window.removeEventListener('keydown', onKey)
    }
  }, [modalOchiq, qrSkanerModal, ornatishModal, elonModal, tolovKurs])

  // Service Worker xabarlari
  useEffect(() => {
    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return undefined
    const onSwMsg = (event) => {
      if (event.data?.turi !== 'ilova_bildirishnoma_och') return
      try {
        const u = new URL(event.data.url || '/ilova/kurs', window.location.origin)
        const duelParam = (u.searchParams.get('duel') || '').replace(/[^a-zA-Z0-9]/g, '').toUpperCase()
        const tabParam = u.searchParams.get('tab')
        if (duelParam) {
          setDuelKod(duelParam)
          setTab('duel')
        } else if (tabParam && NAV_TABLAR.includes(tabParam)) {
          setTab(tabParam)
        }
      } catch {}
    }
    navigator.serviceWorker.addEventListener('message', onSwMsg)
    return () => navigator.serviceWorker.removeEventListener('message', onSwMsg)
  }, [setTab])

  // Ko'p bosqichli apparat Back navigatsiyasi
  const ichkiQavatSoni =
    (qrSkanerModal ? 1 : 0) +
    (ornatishModal ? 1 : 0) +
    (elonModal ? 1 : 0) +
    (tolovKurs ? 1 : 0) +
    (aktivQollanma ? 1 : 0) +
    (aktivMasalaToplamId ? 1 : 0) +
    (aktivVideolar ? 1 : 0) +
    (aktivMashq ? 1 : 0) +
    (aktivTest ? 1 : 0) +
    (ichkiKursOchiq ? 1 : 0) +
    (tab !== 'markaz' ? 1 : 0)

  const backHolatRef = useRef({})
  backHolatRef.current = {
    qrSkanerModal,
    ornatishModal,
    elonModal,
    tolovKurs,
    aktivQollanma,
    aktivMasalaToplamId,
    aktivVideolar,
    aktivMashq,
    aktivTest,
    ichkiKursOchiq,
    tab,
  }
  const historyQavatRef = useRef(0)
  useEffect(() => {
    if (typeof window === 'undefined') return undefined
    while (historyQavatRef.current < ichkiQavatSoni) {
      historyQavatRef.current += 1
      window.history.pushState({ jdaQavat: historyQavatRef.current }, '', window.location.href)
    }
    if (ichkiQavatSoni < historyQavatRef.current) {
      historyQavatRef.current = ichkiQavatSoni
    }
  }, [ichkiQavatSoni])

  useEffect(() => {
    if (typeof window === 'undefined') return undefined
    const onPopState = () => {
      historyQavatRef.current = Math.max(0, historyQavatRef.current - 1)
      const s = backHolatRef.current
      if (s.qrSkanerModal) setQrSkanerModal(false)
      else if (s.ornatishModal) setOrnatishModal(false)
      else if (s.elonModal) setElonModal(false)
      else if (s.tolovKurs) setTolovKurs(null)
      else if (s.aktivQollanma) setAktivQollanma(null)
      else if (s.aktivMasalaToplamId) setAktivMasalaToplamId(null)
      else if (s.aktivVideolar) {
        setAktivVideolar(false)
        setFokusVideoId(null)
      } else if (s.aktivMashq) setAktivMashq(null)
      else if (s.aktivTest) setAktivTest(null)
      else if (backInterceptorRef.current && backInterceptorRef.current() === true) {
        return
      } else if (s.tab !== 'markaz') setTab('markaz')
    }
    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [setTab])

  // URL ?tab= va ?duel=XXXXXX + PWA SW + qurilma muhiti
  useEffect(() => {
    if (typeof window === 'undefined') return undefined
    try {
      const sp = new URLSearchParams(window.location.search)
      const dKod = (sp.get('duel') || '').replace(/[^a-zA-Z0-9]/g, '').toUpperCase()
      const urlTab = sp.get('tab')
      if (dKod.length >= 4) {
        setDuelKod(dKod)
        setTabState('duel')
        sp.delete('duel')
        sp.set('tab', 'duel')
        window.history.replaceState({}, '', `${window.location.pathname}?${sp.toString()}`)
      } else if (urlTab && NAV_TABLAR.includes(urlTab)) {
        setTabState(urlTab)
      }
    } catch {}
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/ilova-sw.js', { scope: '/ilova/kurs' }).catch(() => {})
    }
    try {
      const yopilgan = localStorage.getItem('jda_push_taklif_yopildi') === '1'
      if (!yopilgan && webPushQollanadimi() && bildirishnomaRuxsatiHolati() === 'default') {
        setPushTaklifKorinadi(true)
      }
    } catch {}
    const ua = navigator.userAgent || ''
    setIchkiBrauzer(/Telegram|Instagram|FBAN|FBAV|WebView/i.test(ua))
    const isIos = /iPhone|iPad|iPod/i.test(ua)
    const isStandalone =
      Boolean(window.navigator.standalone) || window.matchMedia('(display-mode: standalone)').matches
    setIosSafari(isIos && !isStandalone)
    setStandalone(isStandalone)
    const handler = (e) => {
      e.preventDefault()
      setDeferredPrompt(e)
    }
    window.addEventListener('beforeinstallprompt', handler)
    return () => window.removeEventListener('beforeinstallprompt', handler)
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
    try {
      const res = await ilovaFetch('/api/ilova/kurs/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          tahlilUrinishId ? { amal: 'tahlil', urinishId: tahlilUrinishId } : { amal: 'boshlash', testId },
        ),
        timeoutMs: 15000,
      })
      const data = await res.json()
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
      toast.error('Tarmoq xatosi')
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
      localStorage.setItem('jda_push_taklif_yopildi', '1')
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
    yuklanmoqda, holat, setHolat, reytingKesh, tab, setTab, kursFiltr, setKursFiltr,
    aktivTest, setAktivTest, aktivMashq, setAktivMashq, aktivVideolar, setAktivVideolar,
    fokusVideoId, setFokusVideoId, fokusVideoQism, setFokusVideoQism, duelKod, setDuelKod,
    ornatishModal, setOrnatishModal, elonModal, setElonModal, qrSkanerModal, setQrSkanerModal,
    tolovKurs, setTolovKurs, aktivQollanma, setAktivQollanma,
    aktivMasalaToplamId, setAktivMasalaToplamId, qaytishMasalaToplamId, setQaytishMasalaToplamId,
    ichkiKursOchiq, setIchkiKursOchiq, deferredPrompt, ichkiBrauzer, setIchkiBrauzer,
    iosSafari, standalone, kirishKorinmoqda, setKirishKorinmoqda, oflayn,
    tema, temaTanla, temaAlmashtir, moslashOchiq, setMoslashOchiq, maqsadKurs, moslashniSaqla,
    pushTaklifKorinadi, pushYoqilmoqda, yukla, elonTanishdim, testniOch, savolShikoyatYubor,
    pushTaklifniYoqish, pushTaklifniYopish, ornatishBosildi, registerBackInterceptor,
  }
}
