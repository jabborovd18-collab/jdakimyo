'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Ikon from '@/components/Ikon'
import BoyitilganMatn from '@/components/BoyitilganMatn'
import styles from './NazoratTest.module.css'

const XOTIRA_KALITI = 'jda_nazorat_kimyo0dan_1chorak_v2'
const HARFLAR = ['A', 'B', 'C', 'D']
const SUKUT_VAQT_SONIYA = 30 * 60

function xotiraniOqi() {
  if (typeof window === 'undefined') return null
  for (const manba of [window.localStorage, window.sessionStorage]) {
    try {
      const xom = manba.getItem(XOTIRA_KALITI)
      if (!xom) continue
      const parsed = JSON.parse(xom)
      if (parsed && typeof parsed.token === 'string') return parsed
    } catch {
      // e'tiborsiz
    }
  }
  return null
}

function xotiragaYoz(qiymat) {
  if (typeof window === 'undefined') return
  const matn = JSON.stringify(qiymat)
  for (const manba of [window.localStorage, window.sessionStorage]) {
    try {
      manba.setItem(XOTIRA_KALITI, matn)
    } catch {
      // Brauzer xotirasi yopiq bo'lsa ham server saqlovi ishlaydi
    }
  }
}

function xotiraniTozala() {
  if (typeof window === 'undefined') return
  for (const manba of [window.localStorage, window.sessionStorage]) {
    try {
      manba.removeItem(XOTIRA_KALITI)
    } catch {
      // e'tiborsiz
    }
  }
}

function telegramWebViewmi() {
  if (typeof window === 'undefined') return false
  if (window.TelegramWebviewProxy || window.Telegram?.WebApp?.initData) return true
  return /Telegram/i.test(window.navigator?.userAgent || '')
}

function foizMatni(foiz) {
  const son = Number(foiz) || 0
  return Number.isInteger(son) ? String(son) : son.toFixed(1).replace('.', ',')
}

function vaqtFormat(soniya) {
  const s = Math.max(0, Math.floor(Number(soniya) || 0))
  const daq = Math.floor(s / 60)
  const qol = s % 60
  return `${String(daq).padStart(2, '0')}:${String(qol).padStart(2, '0')}`
}

function sarflanganMatn(soniya) {
  if (soniya === null || soniya === undefined || Number.isNaN(Number(soniya))) return '—'
  const s = Math.max(0, Math.floor(Number(soniya)))
  const daq = Math.floor(s / 60)
  const qol = s % 60
  if (daq === 0) return `${qol} son`
  return `${daq} daq ${qol} son`
}

function DoiraviyNatija({ ball, jami, foiz, otdi }) {
  const radius = 64
  const aylana = 2 * Math.PI * radius
  const ulush = Math.max(0, Math.min(1, jami > 0 ? ball / jami : 0))
  const siljish = aylana * (1 - ulush)
  const rang = otdi ? '#10b981' : '#f43f5e'
  const soya = otdi ? 'rgba(16, 185, 129, 0.38)' : 'rgba(244, 63, 94, 0.38)'

  return (
    <div className="relative mx-auto flex h-44 w-44 items-center justify-center">
      <svg
        viewBox="0 0 160 160"
        className="h-full w-full -rotate-90"
        style={{ filter: `drop-shadow(0 0 18px ${soya})` }}
        aria-hidden="true"
      >
        <circle
          cx="80"
          cy="80"
          r={radius}
          fill="rgba(5, 11, 28, 0.65)"
          stroke="rgba(255, 255, 255, 0.14)"
          strokeWidth="12"
        />
        <circle
          cx="80"
          cy="80"
          r={radius}
          fill="none"
          stroke={rang}
          strokeWidth="12"
          strokeLinecap="round"
          strokeDasharray={aylana}
          strokeDashoffset={siljish}
          style={{ transition: 'stroke-dashoffset 0.78s cubic-bezier(0.22, 1, 0.36, 1)' }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-2">
        <div className="text-3xl font-extrabold tracking-tight text-white">
          {ball}/{jami}
        </div>
        <div className="mt-1 text-sm font-bold" style={{ color: rang }}>
          {foizMatni(foiz)} %
        </div>
      </div>
    </div>
  )
}

export default function NazoratTest() {
  const [yuklanmoqda, setYuklanmoqda] = useState(true)
  const [band, setBand] = useState(false)
  const [xato, setXato] = useState('')
  const [ogoh, setOgoh] = useState('')

  // 1-qadam: faqat kirish kodi (localStorage ga saqlanmaydi)
  const [kodKiritish, setKodKiritish] = useState('')
  const [tasdiqlanganKod, setTasdiqlanganKod] = useState('')
  const [testShartlari, setTestShartlari] = useState(null)

  // 2-qadam: ism va familiya
  const [ism, setIsm] = useState('')
  const [familiya, setFamiliya] = useState('')

  // 3-qadam: faol urinish va yakuniy natija
  const [urinish, setUrinish] = useState(null)
  const [javoblar, setJavoblar] = useState([])
  const [indeks, setIndeks] = useState(0)
  const [belgilanganlar, setBelgilanganlar] = useState([])
  const [qolganSoniya, setQolganSoniya] = useState(null)
  const [natija, setNatija] = useState(null)

  const [xaritaOchiq, setXaritaOchiq] = useState(false)
  const [tasdiqOchiq, setTasdiqOchiq] = useState(false)
  const [tahlilFiltr, setTahlilFiltr] = useState('barchasi')
  const [nusxalandi, setNusxalandi] = useState(false)
  const [tgWebView, setTgWebView] = useState(false)
  const [avtoXato, setAvtoXato] = useState(false)
  const [vaqtEslatma, setVaqtEslatma] = useState('')

  const sorovBandRef = useRef(false)
  const avtoYakunlandiRef = useRef(false)
  const avtoUrinishSoniRef = useRef(0)
  const avtoTaymerRef = useRef(null)
  const saqlashTaymerRef = useRef(null)
  const saqlashAbortRef = useRef(null)
  const savolBoshRef = useRef(null)
  const serverFarqMsRef = useRef(0)
  const javoblarRef = useRef([])
  const belgilanganlarRef = useRef([])
  const indeksRef = useRef(0)
  const urinishRef = useRef(null)
  const yonalishRef = useRef('ong')
  const eLonQilinganRef = useRef({ b5: false, b1: false })

  useEffect(() => {
    javoblarRef.current = javoblar
  }, [javoblar])

  useEffect(() => {
    belgilanganlarRef.current = belgilanganlar
  }, [belgilanganlar])

  useEffect(() => {
    indeksRef.current = indeks
  }, [indeks])

  useEffect(() => {
    urinishRef.current = urinish
  }, [urinish])

  useEffect(() => {
    setTgWebView(telegramWebViewmi())
  }, [])

  const servergaSaqla = useCallback(async (token, yangiJavoblar, { keepalive = false } = {}) => {
    if (!token || !Array.isArray(yangiJavoblar)) return
    if (!keepalive && saqlashAbortRef.current) {
      saqlashAbortRef.current.abort()
    }
    const ctrl = !keepalive ? new AbortController() : null
    if (ctrl) saqlashAbortRef.current = ctrl
    try {
      await fetch('/api/nazorat/holat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, javoblar: yangiJavoblar }),
        keepalive,
        signal: ctrl?.signal,
      })
    } catch {
      // Internet uzilib qolsa yoki yangi so'rov bekor qilsa lokal nusxa saqlanib turadi
    } finally {
      if (ctrl && saqlashAbortRef.current === ctrl) {
        saqlashAbortRef.current = null
      }
    }
  }, [])

  const yakunla = useCallback(async (avtomatik = false) => {
    const faol = urinishRef.current
    if (!faol || sorovBandRef.current) return
    if (saqlashTaymerRef.current) {
      clearTimeout(saqlashTaymerRef.current)
      saqlashTaymerRef.current = null
    }
    if (avtoTaymerRef.current) {
      clearTimeout(avtoTaymerRef.current)
      avtoTaymerRef.current = null
    }

    sorovBandRef.current = true
    setBand(true)
    setXato('')
    if (avtomatik) {
      setOgoh('Vaqt tugadi — javoblaringiz avtomatik yuborilmoqda…')
    }

    let qaytaUrinishDelay = null
    try {
      const res = await fetch('/api/nazorat/yakunlash', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          token: faol.token,
          javoblar: javoblarRef.current,
        }),
      })
      const data = await res.json().catch(() => null)
      if (!res.ok) {
        if (res.status === 409) {
          const qaytaRes = await fetch('/api/nazorat/holat', {
            headers: { 'x-nazorat-token': faol.token },
          })
          const qayta = await qaytaRes.json().catch(() => null)
          if (qaytaRes.ok && qayta?.holat === 'yakunlandi' && qayta?.natija) {
            setNatija(qayta.natija)
            setUrinish(null)
            setTasdiqOchiq(false)
            setXaritaOchiq(false)
            setOgoh('')
            setAvtoXato(false)
            return
          }
        }
        if (res.status === 404) {
          xotiraniTozala()
          setAvtoXato(true)
          throw new Error(data?.error || 'Urinish topilmadi.')
        }
        if (res.status >= 400 && res.status < 500) {
          setAvtoXato(true)
          throw new Error(data?.error || 'Natijani hisoblab bo‘lmadi.')
        }
        const err = new Error(data?.error || 'Server bilan bog‘lanishda xatolik.')
        err.vaqtincha = true
        throw err
      }

      setNatija(data)
      setUrinish(null)
      setTasdiqOchiq(false)
      setXaritaOchiq(false)
      setTahlilFiltr('barchasi')
      setOgoh('')
      setAvtoXato(false)
      avtoUrinishSoniRef.current = 0
      xotiragaYoz({ token: faol.token, holat: 'yakunlandi' })
    } catch (err) {
      setXato(err.message)
      const vaqtincha = err?.vaqtincha === true || err?.name === 'TypeError'
      const kechikishlar = [3000, 8000, 16000]
      if (avtomatik && vaqtincha && avtoUrinishSoniRef.current < kechikishlar.length) {
        qaytaUrinishDelay = kechikishlar[avtoUrinishSoniRef.current]
        avtoUrinishSoniRef.current += 1
      } else if (avtomatik) {
        setAvtoXato(true)
      }
    } finally {
      sorovBandRef.current = false
      setBand(false)
      if (qaytaUrinishDelay !== null) {
        avtoTaymerRef.current = setTimeout(() => {
          yakunla(true)
        }, qaytaUrinishDelay)
      }
    }
  }, [])

  // Sahifa yangilanganda saqlangan urinishni serverdan tiklaymiz
  useEffect(() => {
    let bekor = false

    async function tikla() {
      const xotira = xotiraniOqi()
      if (!xotira?.token) {
        if (!bekor) setYuklanmoqda(false)
        return
      }

      try {
        const res = await fetch('/api/nazorat/holat', {
          headers: { 'x-nazorat-token': xotira.token },
          cache: 'no-store',
        })
        const data = await res.json().catch(() => null)
        if (bekor) return

        if (!res.ok) {
          if (res.status === 400 || res.status === 404) xotiraniTozala()
          setYuklanmoqda(false)
          return
        }

        if (data.holat === 'yakunlandi' && data.natija) {
          setNatija(data.natija)
          setYuklanmoqda(false)
          return
        }

        if (data.holat === 'jarayonda' && Array.isArray(data.savollar)) {
          const jami = data.savollar.length
          const serverJavoblar = Array.isArray(data.javoblar)
            ? data.javoblar.map((v) => (Number.isInteger(v) && v >= 0 && v < 4 ? v : null))
            : Array(jami).fill(null)

          const lokalValid =
            Array.isArray(xotira.javoblar) && xotira.javoblar.length === jami
              ? xotira.javoblar.map((v) => (Number.isInteger(v) && v >= 0 && v < 4 ? v : null))
              : null

          const boshlangichJavoblar = lokalValid
            ? lokalValid.map((lv, i) => (lv !== null ? lv : serverJavoblar[i] ?? null))
            : serverJavoblar

          const farqBor =
            lokalValid && boshlangichJavoblar.some((v, i) => v !== serverJavoblar[i])
          if (farqBor) {
            servergaSaqla(xotira.token, boshlangichJavoblar)
          }

          const boshIndeks =
            Number.isInteger(xotira.indeks) && xotira.indeks >= 0 && xotira.indeks < jami
              ? xotira.indeks
              : 0

          const boshBelgilangan = Array.isArray(xotira.belgilanganlar)
            ? xotira.belgilanganlar.filter((n) => Number.isInteger(n) && n >= 0 && n < jami)
            : []

          if (data.serverHozir) {
            serverFarqMsRef.current = new Date(data.serverHozir).getTime() - Date.now()
          }

          const tugashVaqti =
            data.tugashVaqti ||
            new Date(
              new Date(data.boshlanganVaqt).getTime() +
                (data.vaqtLimitiSoniya || SUKUT_VAQT_SONIYA) * 1000,
            ).toISOString()

          avtoYakunlandiRef.current = false
          avtoUrinishSoniRef.current = 0
          setAvtoXato(false)
          javoblarRef.current = boshlangichJavoblar
          belgilanganlarRef.current = boshBelgilangan
          indeksRef.current = boshIndeks
          setUrinish({
            urinishId: data.urinishId,
            token: xotira.token,
            ism: data.ism,
            familiya: data.familiya,
            boshlanganVaqt: data.boshlanganVaqt,
            tugashVaqti,
            vaqtLimitiSoniya: data.vaqtLimitiSoniya || SUKUT_VAQT_SONIYA,
            otishMin: data.otishMin ?? 20,
            otishFoiz: data.otishFoiz ?? 67,
            savollar: data.savollar,
          })
          setJavoblar(boshlangichJavoblar)
          setIndeks(boshIndeks)
          setBelgilanganlar(boshBelgilangan)
        }
      } catch {
        // Offline bo'lsa kirish oynasida qoladi
      } finally {
        if (!bekor) setYuklanmoqda(false)
      }
    }

    tikla()
    return () => {
      bekor = true
      if (saqlashTaymerRef.current) clearTimeout(saqlashTaymerRef.current)
      if (avtoTaymerRef.current) clearTimeout(avtoTaymerRef.current)
      if (saqlashAbortRef.current) saqlashAbortRef.current.abort()
    }
  }, [servergaSaqla])

  // Server bilan sinxronlashtirilgan 30 daqiqalik taymer
  useEffect(() => {
    if (!urinish?.tugashVaqti || natija) {
      setQolganSoniya(null)
      return undefined
    }

    const tugashMs = new Date(urinish.tugashVaqti).getTime()

    function yangila() {
      const serverHozirMs = Date.now() + serverFarqMsRef.current
      const qolgan = Math.max(0, Math.ceil((tugashMs - serverHozirMs) / 1000))
      setQolganSoniya(qolgan)

      if (qolgan <= 300 && qolgan > 60 && !eLonQilinganRef.current.b5) {
        eLonQilinganRef.current.b5 = true
        setVaqtEslatma('Diqqat: 5 daqiqa vaqt qoldi.')
      } else if (qolgan <= 60 && qolgan > 0 && !eLonQilinganRef.current.b1) {
        eLonQilinganRef.current.b1 = true
        setVaqtEslatma('Diqqat: atigi 1 daqiqa vaqt qoldi.')
      }

      if (qolgan <= 0 && !avtoYakunlandiRef.current) {
        avtoYakunlandiRef.current = true
        yakunla(true)
      }
    }

    yangila()
    const id = window.setInterval(yangila, 1000)
    return () => window.clearInterval(id)
  }, [urinish?.tugashVaqti, natija, yakunla])

  // Test paytida tasodifan sahifani yopishdan ogohlantirish + fon rejimida darhol saqlash
  useEffect(() => {
    if (!urinish || natija) return undefined
    function onBeforeUnload(e) {
      if (saqlashTaymerRef.current) {
        clearTimeout(saqlashTaymerRef.current)
        saqlashTaymerRef.current = null
        servergaSaqla(urinish.token, javoblarRef.current, { keepalive: true })
      }
      e.preventDefault()
      e.returnValue = ''
    }
    function flushJavoblar() {
      if (saqlashTaymerRef.current) {
        clearTimeout(saqlashTaymerRef.current)
        saqlashTaymerRef.current = null
      }
      servergaSaqla(urinish.token, javoblarRef.current, { keepalive: true })
    }
    function onVisibility() {
      if (document.visibilityState === 'hidden') flushJavoblar()
    }
    window.addEventListener('beforeunload', onBeforeUnload)
    window.addEventListener('pagehide', flushJavoblar)
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      window.removeEventListener('beforeunload', onBeforeUnload)
      window.removeEventListener('pagehide', flushJavoblar)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [urinish, natija, servergaSaqla])

  // Modallarni Escape tugmasi bilan yopish va orqa fon skrollini qulflash
  useEffect(() => {
    if (!xaritaOchiq && !tasdiqOchiq) return undefined
    const oldingiOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    function onEsc(e) {
      if (e.key === 'Escape') {
        if (xaritaOchiq) setXaritaOchiq(false)
        if (tasdiqOchiq && !band) setTasdiqOchiq(false)
      }
    }
    window.addEventListener('keydown', onEsc)
    return () => {
      document.body.style.overflow = oldingiOverflow
      window.removeEventListener('keydown', onEsc)
    }
  }, [xaritaOchiq, tasdiqOchiq, band])

  const variantTanla = useCallback(
    (savolIdx, variantIdx) => {
      const faol = urinishRef.current
      if (!faol) return
      try {
        window.navigator?.vibrate?.(8)
      } catch {
        // e'tiborsiz
      }
      const yangi = [...javoblarRef.current]
      yangi[savolIdx] = variantIdx
      javoblarRef.current = yangi
      indeksRef.current = savolIdx
      setJavoblar(yangi)
      xotiragaYoz({
        token: faol.token,
        javoblar: yangi,
        indeks: savolIdx,
        belgilanganlar: belgilanganlarRef.current,
        yangilangan: Date.now(),
      })
      if (saqlashTaymerRef.current) clearTimeout(saqlashTaymerRef.current)
      saqlashTaymerRef.current = setTimeout(() => {
        saqlashTaymerRef.current = null
        servergaSaqla(faol.token, yangi)
      }, 450)
    },
    [servergaSaqla],
  )

  const belgilashAlmashtir = useCallback((savolIdx) => {
    const faol = urinishRef.current
    if (!faol) return
    try {
      window.navigator?.vibrate?.(6)
    } catch {
      // e'tiborsiz
    }
    const oldingi = belgilanganlarRef.current
    const bormi = oldingi.includes(savolIdx)
    const yangi = bormi ? oldingi.filter((x) => x !== savolIdx) : [...oldingi, savolIdx]
    belgilanganlarRef.current = yangi
    setBelgilanganlar(yangi)
    xotiragaYoz({
      token: faol.token,
      javoblar: javoblarRef.current,
      indeks: indeksRef.current,
      belgilanganlar: yangi,
      yangilangan: Date.now(),
    })
  }, [])

  const savolgaOt = useCallback((yangiIndeks) => {
    const faol = urinishRef.current
    if (!faol) return
    const chegarali = Math.max(0, Math.min(faol.savollar.length - 1, yangiIndeks))
    yonalishRef.current = chegarali >= indeksRef.current ? 'ong' : 'chap'
    indeksRef.current = chegarali
    setIndeks(chegarali)
    setXaritaOchiq(false)
    xotiragaYoz({
      token: faol.token,
      javoblar: javoblarRef.current,
      indeks: chegarali,
      belgilanganlar: belgilanganlarRef.current,
      yangilangan: Date.now(),
    })
    if (savolBoshRef.current) {
      savolBoshRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  }, [])

  // Kompyuter klaviatura qisqa tugmalari: 1-4 / A-D, ←/→, F (bayroq), M (xarita)
  useEffect(() => {
    if (!urinish || natija || tasdiqOchiq || xaritaOchiq) return undefined

    function klavish(e) {
      const tag = e.target?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return
      if (e.metaKey || e.ctrlKey || e.altKey) return

      const k = e.key.toLowerCase()
      if (k === '1' || k === 'a') variantTanla(indeks, 0)
      else if (k === '2' || k === 'b') variantTanla(indeks, 1)
      else if (k === '3' || k === 'c') variantTanla(indeks, 2)
      else if (k === '4' || k === 'd') variantTanla(indeks, 3)
      else if (e.key === 'ArrowRight' && indeks < urinish.savollar.length - 1) {
        e.preventDefault()
        savolgaOt(indeks + 1)
      } else if (e.key === 'ArrowLeft' && indeks > 0) {
        e.preventDefault()
        savolgaOt(indeks - 1)
      } else if (k === 'f') {
        belgilashAlmashtir(indeks)
      } else if (k === 'm') {
        setXaritaOchiq(true)
      }
    }

    window.addEventListener('keydown', klavish)
    return () => window.removeEventListener('keydown', klavish)
  }, [urinish, natija, tasdiqOchiq, xaritaOchiq, indeks, variantTanla, savolgaOt, belgilashAlmashtir])

  async function kodniTekshir(e) {
    e.preventDefault()
    if (sorovBandRef.current) return
    const toza = kodKiritish.trim()
    if (!toza) {
      setXato('Kirish kodini kiriting.')
      return
    }

    sorovBandRef.current = true
    setBand(true)
    setXato('')
    try {
      const res = await fetch('/api/nazorat/kod', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ kod: toza }),
      })
      const data = await res.json().catch(() => null)
      if (!res.ok) throw new Error(data?.error || 'Kirish kodi noto‘g‘ri')

      setTasdiqlanganKod(toza)
      setTestShartlari({
        jamiSavollar: data.jamiSavollar,
        otishMin: data.otishMin,
        otishFoiz: data.otishFoiz,
        vaqtLimitiDaqiqa: data.vaqtLimitiDaqiqa || 30,
      })
    } catch (err) {
      setXato(err.message)
    } finally {
      sorovBandRef.current = false
      setBand(false)
    }
  }

  async function testniBoshla(e) {
    e.preventDefault()
    if (sorovBandRef.current) return
    if (!tasdiqlanganKod) {
      setXato('Avval kirish kodini kiriting.')
      return
    }
    const tozaIsm = ism.trim()
    const tozaFamiliya = familiya.trim()
    if (tozaIsm.length < 2 || tozaFamiliya.length < 2) {
      setXato('Ismingiz va familiyangizni to‘liq kiriting.')
      return
    }

    sorovBandRef.current = true
    setBand(true)
    setXato('')
    try {
      const res = await fetch('/api/nazorat/boshlash', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kod: tasdiqlanganKod,
          ism: tozaIsm,
          familiya: tozaFamiliya,
        }),
      })
      const data = await res.json().catch(() => null)
      if (!res.ok) throw new Error(data?.error || 'Testni boshlab bo‘lmadi.')

      if (data.serverHozir) {
        serverFarqMsRef.current = new Date(data.serverHozir).getTime() - Date.now()
      }

      const boshlangichJavoblar = Array(data.savollar.length).fill(null)
      avtoYakunlandiRef.current = false
      avtoUrinishSoniRef.current = 0
      eLonQilinganRef.current = { b5: false, b1: false }
      yonalishRef.current = 'ong'
      javoblarRef.current = boshlangichJavoblar
      belgilanganlarRef.current = []
      indeksRef.current = 0
      setAvtoXato(false)
      setVaqtEslatma('')
      setNatija(null)
      setIndeks(0)
      setBelgilanganlar([])
      setJavoblar(boshlangichJavoblar)
      setUrinish({
        urinishId: data.urinishId,
        token: data.token,
        ism: data.ism,
        familiya: data.familiya,
        boshlanganVaqt: data.boshlanganVaqt,
        tugashVaqti:
          data.tugashVaqti ||
          new Date(Date.now() + (data.vaqtLimitiSoniya || SUKUT_VAQT_SONIYA) * 1000).toISOString(),
        vaqtLimitiSoniya: data.vaqtLimitiSoniya || SUKUT_VAQT_SONIYA,
        otishMin: data.otishMin ?? 20,
        otishFoiz: data.otishFoiz ?? 67,
        savollar: data.savollar,
      })
      xotiragaYoz({
        token: data.token,
        javoblar: boshlangichJavoblar,
        indeks: 0,
        belgilanganlar: [],
      })
    } catch (err) {
      setXato(err.message)
    } finally {
      sorovBandRef.current = false
      setBand(false)
    }
  }

  function qaytaUrin({ tozaShaxs = false } = {}) {
    if (tozaShaxs) {
      setIsm('')
      setFamiliya('')
      setTasdiqlanganKod('')
      setKodKiritish('')
    } else if (natija) {
      if (natija.ism) setIsm(natija.ism)
      if (natija.familiya) setFamiliya(natija.familiya)
    }
    xotiraniTozala()
    setNatija(null)
    setUrinish(null)
    setJavoblar([])
    setBelgilanganlar([])
    setIndeks(0)
    setTahlilFiltr('barchasi')
    setXato('')
    setOgoh('')
    setNusxalandi(false)
    avtoYakunlandiRef.current = false
  }

  async function tgHavolaniNusxala(url) {
    try {
      await navigator.clipboard.writeText(url)
      setNusxalandi(true)
      setTimeout(() => setNusxalandi(false), 3000)
    } catch {
      const maydon = document.createElement('textarea')
      maydon.value = url
      document.body.appendChild(maydon)
      maydon.select()
      document.execCommand('copy')
      document.body.removeChild(maydon)
      setNusxalandi(true)
      setTimeout(() => setNusxalandi(false), 3000)
    }
  }

  const filtrlanganTahlil = useMemo(() => {
    const royxat = Array.isArray(natija?.savollarTahlili) ? natija.savollarTahlili : []
    if (tahlilFiltr === 'xato') return royxat.filter((s) => !s.togri)
    if (tahlilFiltr === 'togri') return royxat.filter((s) => s.togri)
    return royxat
  }, [natija?.savollarTahlili, tahlilFiltr])

  const fon = <div className={styles.fonQatlam} aria-hidden="true" />

  if (yuklanmoqda) {
    return (
      <main className={styles.sahifa}>
        {fon}
        <div className={`${styles.kontent} items-center justify-center px-4`}>
          <div className={`${styles.karta} ${styles.sahifaKirish} w-full max-w-sm p-7 text-center`}>
            <div className="mx-auto mb-3 h-10 w-10 animate-spin rounded-full border-2 border-sky-400 border-t-transparent" />
            <p className="text-sm font-medium text-sky-100/80">Nazorat sahifasi yuklanmoqda…</p>
          </div>
        </div>
      </main>
    )
  }

  // ─── 1-QADAM: KIRISH KODI ───
  if (!urinish && !natija && !tasdiqlanganKod) {
    return (
      <main className={styles.sahifa}>
        {fon}
        <div className={`${styles.kontent} items-center justify-center px-4 py-10`}>
          <section className={`${styles.karta} ${styles.sahifaKirish} w-full max-w-md p-6 sm:p-8`}>
            <div className="text-center mb-6">
              <div className={styles.nishon}>
                <Ikon nom="qulf" olcham={13} />
                <span>Yopiq nazorat testi</span>
              </div>
              <div className={`mt-4 text-xs font-extrabold tracking-[0.22em] ${styles.brendMatn}`}>
                JDA KIMYO
              </div>
              <h1 className="mt-1.5 text-2xl sm:text-[28px] font-extrabold tracking-tight text-white">
                1-chorak yakuniy nazorati
              </h1>
              <p className={`mt-2 text-sm leading-relaxed ${styles.xiraMatn}`}>
                Kimyo 0 dan kursi (1–16-darslar). Testga kirish uchun ustoz bergan kodni kiriting.
              </p>
            </div>

            <div className="grid grid-cols-3 gap-2.5 mb-6 text-center text-xs">
              <div className={`${styles.kichikKarta} py-3 px-2`}>
                <div className="font-extrabold text-sky-300 text-sm">30 ta</div>
                <div className={styles.xiraMatn}>Savol</div>
              </div>
              <div className={`${styles.kichikKarta} py-3 px-2`}>
                <div className="font-extrabold text-indigo-300 text-sm">30 daq</div>
                <div className={styles.xiraMatn}>Vaqt</div>
              </div>
              <div className={`${styles.kichikKarta} py-3 px-2`}>
                <div className="font-extrabold text-fuchsia-300 text-sm">20/30</div>
                <div className={styles.xiraMatn}>O‘tish bali</div>
              </div>
            </div>

            <form onSubmit={kodniTekshir} className="space-y-4">
              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-sky-100/80">Kirish kodi</span>
                <input
                  type="text"
                  autoComplete="off"
                  autoCorrect="off"
                  autoCapitalize="characters"
                  spellCheck={false}
                  maxLength={64}
                  placeholder="Kodni kiriting"
                  value={kodKiritish}
                  onChange={(e) => {
                    setKodKiritish(e.target.value)
                    if (xato) setXato('')
                  }}
                  className={`${styles.kiritish} text-center text-lg font-extrabold tracking-[0.2em] uppercase`}
                />
              </label>

              {xato && (
                <div role="alert" className={styles.xatoQuti}>
                  {xato}
                </div>
              )}

              <button type="submit" disabled={band} className={`${styles.asosiyTugma} w-full`}>
                <span>{band ? 'Tekshirilmoqda…' : 'Davom etish'}</span>
                {!band && <Ikon nom="ong" olcham={18} />}
              </button>
            </form>
          </section>
        </div>
      </main>
    )
  }

  // ─── 2-QADAM: ISM VA FAMILIYA ───
  if (!urinish && !natija && tasdiqlanganKod) {
    const jami = testShartlari?.jamiSavollar ?? 30
    const min = testShartlari?.otishMin ?? 20
    const foiz = testShartlari?.otishFoiz ?? 67
    const vaqtDaq = testShartlari?.vaqtLimitiDaqiqa ?? 30

    return (
      <main className={styles.sahifa}>
        {fon}
        <div className={`${styles.kontent} items-center justify-center px-4 py-10`}>
          <section className={`${styles.karta} ${styles.sahifaKirish} w-full max-w-md p-6 sm:p-8`}>
            <div className="mb-5">
              <div className={styles.nishon}>
                <Ikon nom="atom" olcham={13} />
                <span>Kod tasdiqlandi</span>
              </div>
              <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-white">
                Ism va familiyangiz
              </h1>
              <p className={`mt-1.5 text-sm leading-relaxed ${styles.xiraMatn}`}>
                {jami} ta nazariy savol · {vaqtDaq} daqiqa · o‘tish uchun kamida{' '}
                <strong className="text-sky-300">
                  {min} ta ({foiz}%)
                </strong>{' '}
                to‘g‘ri javob kerak.
              </p>
            </div>

            <div className={`${styles.kichikKarta} mb-5 p-3.5 text-xs space-y-2 ${styles.xiraMatn}`}>
              <div className="flex items-center gap-2 text-sky-100">
                <Ikon nom="soat" olcham={14} className="shrink-0 text-sky-300" />
                <span>Taymer test boshlangan zahoti ketadi va {vaqtDaq} daqiqada o‘zi yuboriladi.</span>
              </div>
              <div className="flex items-center gap-2 text-sky-100">
                <Ikon nom="yordam" olcham={14} className="shrink-0 text-indigo-300" />
                <span>Har bir savol natijasi test yakunida chiqadi.</span>
              </div>
            </div>

            <form onSubmit={testniBoshla} className="space-y-4">
              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-sky-100/80">Ism</span>
                <input
                  type="text"
                  autoComplete="given-name"
                  maxLength={60}
                  required
                  placeholder="Masalan: Dilshod"
                  value={ism}
                  onChange={(e) => {
                    setIsm(e.target.value)
                    if (xato) setXato('')
                  }}
                  className={styles.kiritish}
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-sky-100/80">Familiya</span>
                <input
                  type="text"
                  autoComplete="family-name"
                  maxLength={60}
                  required
                  placeholder="Masalan: Karimov"
                  value={familiya}
                  onChange={(e) => {
                    setFamiliya(e.target.value)
                    if (xato) setXato('')
                  }}
                  className={styles.kiritish}
                />
              </label>

              {xato && (
                <div role="alert" className={styles.xatoQuti}>
                  {xato}
                </div>
              )}

              <button type="submit" disabled={band} className={`${styles.asosiyTugma} w-full`}>
                <span>{band ? 'Test tayyorlanmoqda…' : 'Testni boshlash'}</span>
                {!band && <Ikon nom="ong" olcham={18} />}
              </button>

              <button
                type="button"
                onClick={() => {
                  setTasdiqlanganKod('')
                  setKodKiritish('')
                  setXato('')
                }}
                className="w-full py-1.5 text-xs font-medium text-sky-200/70 hover:text-white transition cursor-pointer"
              >
                ← Kodni qayta kiritish
              </button>
            </form>
          </section>
        </div>
      </main>
    )
  }

  // ─── 4-QADAM: YAKUNIY NATIJA VA SAVOLLAR TAHLILI ───
  if (natija) {
    const tahlilRoyxati = Array.isArray(natija.savollarTahlili) ? natija.savollarTahlili : []
    const xatolarSoni = tahlilRoyxati.filter((s) => !s.togri).length
    const togrilarSoni = tahlilRoyxati.filter((s) => s.togri).length
    const javoblarKorinadi = natija.otdi === true
    const limitDaqiqa = Math.max(
      1,
      Math.round((natija.vaqtLimitiSoniya || SUKUT_VAQT_SONIYA) / 60),
    )

    return (
      <main className={styles.sahifa}>
        {fon}
        <div className={`${styles.kontent} px-4 py-8 sm:py-10`}>
          <div className="mx-auto w-full max-w-3xl space-y-5">
            {/* Asosiy natija kartasi */}
            <section className={`${styles.karta} ${styles.sahifaKirish} p-6 sm:p-8 text-center`}>
              <div className="mb-4">
                <div className={`text-xs font-extrabold tracking-[0.22em] ${styles.brendMatn}`}>
                  JDA KIMYO · 1-CHORAK NAZORATI
                </div>
                <div
                  className="mt-3 inline-flex items-center gap-1.5 rounded-full px-3.5 py-1 text-xs font-bold uppercase tracking-wider"
                  style={
                    natija.otdi
                      ? {
                          background: 'rgba(16, 185, 129, 0.16)',
                          border: '1px solid rgba(16, 185, 129, 0.45)',
                          color: '#6ee7b7',
                          boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.18)',
                        }
                      : {
                          background: 'rgba(244, 63, 94, 0.16)',
                          border: '1px solid rgba(244, 63, 94, 0.45)',
                          color: '#fda4af',
                          boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.14)',
                        }
                  }
                >
                  <Ikon nom={natija.otdi ? 'tasdiq' : 'ogohlantirish'} olcham={14} />
                  <span>{natija.otdi ? 'Imtihondan o‘tdingiz' : 'O‘tish bali yetmadi'}</span>
                </div>
                <h1 className="mt-3 text-2xl sm:text-3xl font-extrabold text-white break-words">
                  {natija.ism} {natija.familiya}
                </h1>
                {natija.muddatTugagan && (
                  <p className="mt-1.5 text-xs font-semibold text-amber-300">
                    {limitDaqiqa} daqiqa vaqt tugagani sababli javoblaringiz avtomatik yakunlandi.
                  </p>
                )}
              </div>

              <DoiraviyNatija
                ball={natija.ball}
                jami={natija.jami}
                foiz={natija.foiz}
                otdi={natija.otdi}
              />

              {/* 4 ta qisqa ko'rsatkich */}
              <div className="mt-6 grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-center">
                <div className={`${styles.kichikKarta} p-3`}>
                  <div className="text-lg font-extrabold text-emerald-400">{natija.ball}</div>
                  <div className={`text-[11px] ${styles.xiraMatn}`}>To‘g‘ri</div>
                </div>
                <div className={`${styles.kichikKarta} p-3`}>
                  <div className="text-lg font-extrabold text-rose-400">{natija.xatoSoni ?? 0}</div>
                  <div className={`text-[11px] ${styles.xiraMatn}`}>Xato</div>
                </div>
                <div className={`${styles.kichikKarta} p-3`}>
                  <div className="text-lg font-extrabold text-amber-300">
                    {natija.javobsizSoni ?? 0}
                  </div>
                  <div className={`text-[11px] ${styles.xiraMatn}`}>Javobsiz</div>
                </div>
                <div className={`${styles.kichikKarta} p-3`}>
                  <div className="text-lg font-extrabold text-sky-300">
                    {sarflanganMatn(natija.sarflanganSoniya)}
                  </div>
                  <div className={`text-[11px] ${styles.xiraMatn}`}>Vaqt</div>
                </div>
              </div>

              {/* O'tgan holat: 2-chorak Telegram guruhi */}
              {natija.otdi ? (
                <div className="mt-6 space-y-3">
                  <p className="text-sm sm:text-base font-medium leading-relaxed text-emerald-100">
                    Tabriklaymiz,{' '}
                    <strong className="text-white">
                      {natija.ism} {natija.familiya}
                    </strong>
                    ! Siz 1-chorakdan muvaffaqiyatli o‘tdingiz. Quyidagi tugma orqali 2-chorak
                    yopiq Telegram guruhiga qo‘shiling.
                  </p>

                  {natija.tgHavola ? (
                    <div className="mx-auto max-w-md space-y-2.5 pt-1">
                      <a
                        href={natija.tgHavola}
                        target={tgWebView ? undefined : '_blank'}
                        rel={tgWebView ? undefined : 'noopener noreferrer'}
                        className={styles.tgTugma}
                      >
                        <Ikon nom="telegram" olcham={20} />
                        <span>2-chorak guruhiga o‘tish</span>
                      </a>
                      <button
                        type="button"
                        onClick={() => tgHavolaniNusxala(natija.tgHavola)}
                        className={`${styles.ikkinchiTugma} w-full text-xs`}
                      >
                        <Ikon nom={nusxalandi ? 'belgi' : 'nusxa'} olcham={15} />
                        <span>{nusxalandi ? 'Havola nusxalandi!' : 'Havolani nusxalash'}</span>
                      </button>
                    </div>
                  ) : (
                    <div className="rounded-2xl border border-amber-400/40 bg-amber-500/10 p-3.5 text-sm text-amber-200">
                      Guruh havolasi hozircha sozlanmagan — natijangizni ustozingizga yuboring.
                    </div>
                  )}

                  <div className="pt-1">
                    <button
                      type="button"
                      onClick={() => qaytaUrin({ tozaShaxs: true })}
                      className="text-xs font-medium text-sky-200/60 hover:text-sky-100 transition cursor-pointer"
                    >
                      Boshqa o‘quvchi uchun chiqish
                    </button>
                  </div>
                </div>
              ) : (
                /* O'tmagan holat: takrorlash kerak bo'lgan darslar va qayta urinish */
                <div className="mt-6 space-y-4 text-left">
                  <div className="rounded-2xl border border-rose-400/35 bg-rose-500/10 p-4 text-sm text-rose-100 leading-relaxed text-center">
                    O‘tish uchun kamida{' '}
                    <strong className="text-white">
                      {natija.otishMin ?? 20} ta ({natija.otishFoiz ?? 67}%)
                    </strong>{' '}
                    to‘g‘ri javob kerak edi. Quyidagi mavzularni takrorlab, qayta urinib ko‘ring.
                    {typeof natija.qolganUrinish === 'number' && (
                      <div className="mt-2 text-xs font-semibold text-amber-200">
                        {natija.qolganUrinish > 0
                          ? `Bugun yana ${natija.qolganUrinish} ta urinish imkoniyatingiz bor.`
                          : 'Bugungi 3 ta urinish limitiga yetdingiz — 24 soatdan keyin qayta topshirishingiz mumkin.'}
                      </div>
                    )}
                  </div>

                  {Array.isArray(natija.takrorlashMavzulari) &&
                    natija.takrorlashMavzulari.length > 0 && (
                      <div className={`${styles.kichikKarta} p-4 space-y-2.5`}>
                        <h2 className="text-sm font-bold text-white flex items-center gap-2">
                          <Ikon nom="kitob" olcham={16} className="text-sky-300" />
                          <span>Takrorlash kerak bo‘lgan darslar</span>
                        </h2>
                        <ul className="space-y-1.5 text-sm">
                          {natija.takrorlashMavzulari.map((m) => (
                            <li
                              key={`${m.mavzuRaqami}-${m.mavzu}`}
                              className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2"
                            >
                              <span className="min-w-0 break-words text-sky-50">
                                <strong className="text-sky-300">{m.mavzuRaqami}-dars:</strong>{' '}
                                {m.mavzu}
                              </span>
                              <span className="shrink-0 rounded-lg bg-rose-500/20 px-2 py-0.5 text-xs font-bold text-rose-300">
                                {m.xatoSoni} ta
                              </span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                  {typeof natija.qolganUrinish === 'number' && natija.qolganUrinish > 0 && (
                    <button
                      type="button"
                      onClick={() => qaytaUrin()}
                      className={`${styles.asosiyTugma} w-full`}
                    >
                      <Ikon nom="qayta" olcham={17} />
                      <span>Qayta urinish</span>
                    </button>
                  )}
                </div>
              )}
            </section>

            {/* Test yakunidagi savollar tahlili */}
            {tahlilRoyxati.length > 0 && (
              <section className={`${styles.karta} ${styles.sahifaKirish} p-5 sm:p-7 space-y-4`}>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-extrabold text-white flex items-center gap-2">
                      <Ikon nom="grafik" olcham={18} className="text-sky-300" />
                      <span>Savollar tahlili</span>
                    </h2>
                    <p className={`text-xs mt-0.5 ${styles.xiraMatn}`}>
                      {javoblarKorinadi
                        ? 'Har bir savoldagi javobingiz, to‘g‘ri javob va qisqa izoh.'
                        : 'Har bir savolda to‘g‘ri yoki xato qilganingiz ko‘rsatilgan.'}
                    </p>
                  </div>

                  {/* iOS Segmented Control */}
                  <div className={styles.segmentBar} role="tablist" aria-label="Tahlil filtri">
                    {[
                      { id: 'barchasi', yorliq: `Barchasi (${tahlilRoyxati.length})` },
                      { id: 'xato', yorliq: `Xatolar (${xatolarSoni})` },
                      { id: 'togri', yorliq: `To‘g‘rilar (${togrilarSoni})` },
                    ].map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        role="tab"
                        aria-selected={tahlilFiltr === tab.id}
                        onClick={() => setTahlilFiltr(tab.id)}
                        className={`${styles.segmentTugma} ${tahlilFiltr === tab.id ? styles.segmentFaol : ''}`}
                      >
                        {tab.yorliq}
                      </button>
                    ))}
                  </div>
                </div>

                {!javoblarKorinadi && (
                  <div className="flex items-start gap-2.5 rounded-2xl border border-amber-400/35 bg-amber-500/10 p-3.5 text-xs sm:text-sm text-amber-100 leading-relaxed">
                    <Ikon nom="qulf" olcham={16} className="shrink-0 mt-0.5 text-amber-300" />
                    <span>
                      Qayta urinish halol bo‘lishi uchun o‘tish baliga ({natija.otishMin ?? 20}/
                      {natija.jami}) yetmaguncha to‘g‘ri javoblar va izohlar yashirin turadi.
                    </span>
                  </div>
                )}

                <div className="space-y-3">
                  {filtrlanganTahlil.length === 0 ? (
                    <div className={`py-8 text-center text-sm ${styles.xiraMatn}`}>
                      Bu bo‘limda savollar yo‘q.
                    </div>
                  ) : (
                    filtrlanganTahlil.map((s) => (
                      <article
                        key={s.tartib}
                        className="rounded-2xl border p-4 space-y-2.5 text-sm"
                        style={{
                          borderColor: s.togri
                            ? 'rgba(16, 185, 129, 0.36)'
                            : 'rgba(244, 63, 94, 0.38)',
                          background: s.togri
                            ? 'rgba(6, 78, 59, 0.22)'
                            : 'rgba(136, 19, 55, 0.22)',
                          boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.08)',
                        }}
                      >
                        <div className="flex items-start justify-between gap-2.5">
                          <div className="min-w-0">
                            <span className="inline-block rounded-lg bg-white/10 px-2 py-0.5 text-[11px] font-semibold text-sky-200 mb-1.5">
                              {s.tartib}-savol · {s.mavzuRaqami}-dars: {s.mavzu}
                            </span>
                            <div className="font-semibold text-white leading-relaxed break-words">
                              <BoyitilganMatn matn={s.savol} />
                            </div>
                          </div>
                          <span
                            className="shrink-0 inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-bold"
                            style={{
                              background: s.togri
                                ? 'rgba(16, 185, 129, 0.22)'
                                : 'rgba(244, 63, 94, 0.22)',
                              color: s.togri ? '#6ee7b7' : '#fda4af',
                            }}
                          >
                            <Ikon nom={s.togri ? 'belgi' : 'yopish'} olcham={12} />
                            <span>
                              {s.togri ? 'To‘g‘ri' : s.javobBerildi ? 'Xato' : 'Javobsiz'}
                            </span>
                          </span>
                        </div>

                        <div className="space-y-1.5 text-xs sm:text-[13px] pt-1">
                          <div className="break-words text-sky-100/90 leading-relaxed">
                            <span className={styles.xiraMatn}>Sizning javobingiz: </span>
                            <strong style={{ color: s.togri ? '#6ee7b7' : '#fda4af' }}>
                              {s.javobBerildi ? (
                                <>
                                  {s.tanlanganHarf}) <BoyitilganMatn inline matn={s.tanlanganMatn} />
                                </>
                              ) : (
                                'Tanlanmagan'
                              )}
                            </strong>
                          </div>

                          {javoblarKorinadi && s.togriMatn && (
                            <div className="break-words text-sky-100/90 leading-relaxed">
                              <span className={styles.xiraMatn}>To‘g‘ri javob: </span>
                              <strong className="text-emerald-300">
                                {s.togriHarf ? `${s.togriHarf}) ` : ''}
                                <BoyitilganMatn inline matn={s.togriMatn} />
                              </strong>
                            </div>
                          )}

                          {javoblarKorinadi && s.izoh && (
                            <div className="mt-2 rounded-xl border border-sky-400/20 bg-sky-950/45 px-3 py-2 text-xs leading-relaxed text-sky-100/85">
                              <strong className="text-sky-300">Izoh: </strong>
                              <BoyitilganMatn inline matn={s.izoh} />
                            </div>
                          )}
                        </div>
                      </article>
                    ))
                  )}
                </div>
              </section>
            )}
          </div>
        </div>
      </main>
    )
  }

  // ─── 3-QADAM: FAOL TEST (BITTA SAVOL, 30 DAQIQALIK TAYMER) ───
  const savol = urinish.savollar[indeks]
  const jamiSavollar = urinish.savollar.length
  const javobBerilganSoni = javoblar.filter((j) => j !== null).length
  const javobsizSoni = jamiSavollar - javobBerilganSoni
  const birinchiJavobsiz = javoblar.findIndex((j) => j === null)
  const foizProgress = Math.round((javobBerilganSoni / jamiSavollar) * 100)
  const oxirgiSavol = indeks === jamiSavollar - 1
  const belgilanganmi = belgilanganlar.includes(indeks)
  const savolAnimKlass = yonalishRef.current === 'chap' ? styles.savolChapga : styles.savolOnga

  const taymerKlass =
    qolganSoniya !== null && qolganSoniya <= 60
      ? styles.taymerShoshilinch
      : qolganSoniya !== null && qolganSoniya <= 300
        ? styles.taymerOgoh
        : styles.taymerNormal

  return (
    <main className={styles.sahifa}>
      {fon}
      <div className={styles.kontent}>
        {/* Suzuvchi Liquid Glass yuqori panel */}
        <header className={styles.yuqoriPanel}>
          <div className="mx-auto max-w-3xl px-4 py-3 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-2 text-[11px] font-bold">
                  <span className={styles.brendMatn}>JDA KIMYO</span>
                  <span className="text-white/25">•</span>
                  <span className="text-sky-200/80 truncate">
                    {urinish.ism} {urinish.familiya}
                  </span>
                </div>
                <div className="text-sm font-extrabold text-white mt-0.5">
                  Savol {indeks + 1} / {jamiSavollar}
                  <span className={`ml-2 text-xs font-medium ${styles.xiraMatn}`}>
                    ({javobBerilganSoni} ta javob)
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {qolganSoniya !== null && (
                  <div className={`${styles.taymer} ${taymerKlass}`} role="timer">
                    <Ikon nom="vaqt" olcham={14} />
                    <span>{vaqtFormat(qolganSoniya)}</span>
                  </div>
                )}
                <span className="sr-only" aria-live="polite">
                  {vaqtEslatma}
                </span>

                <button
                  type="button"
                  onClick={() => setXaritaOchiq(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-2.5 py-2 text-xs font-bold text-sky-50 hover:bg-white/15 active:scale-95 transition cursor-pointer"
                  aria-label="Savollar xaritasi"
                >
                  <Ikon nom="panjara" olcham={15} />
                  <span className="hidden sm:inline">Xarita</span>
                </button>
              </div>
            </div>

            <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
              <div
                className={`h-full rounded-full ${styles.progressChiziq}`}
                style={{ width: `${foizProgress}%` }}
              />
            </div>
          </div>
        </header>

        {/* Asosiy savol kartasi */}
        <section ref={savolBoshRef} className="mx-auto w-full max-w-3xl flex-1 scroll-mt-24 px-4 py-5 sm:py-7">
          {ogoh && (
            <div className="mb-4 rounded-2xl border border-amber-400/45 bg-amber-500/15 px-4 py-3 text-sm font-semibold text-amber-100 flex items-center gap-2">
              <Ikon nom="vaqt" olcham={17} className="shrink-0 text-amber-300" />
              <span>{ogoh}</span>
            </div>
          )}

          {xato && (
            <div role="alert" className={`${styles.xatoQuti} mb-4 flex flex-wrap items-center justify-between gap-2.5`}>
              <span>{xato}</span>
              {(qolganSoniya === 0 || avtoXato) && (
                <button
                  type="button"
                  disabled={band}
                  onClick={() => yakunla(false)}
                  className="rounded-xl border border-white/25 bg-white/10 px-3 py-1.5 text-xs font-bold text-white hover:bg-white/20 transition cursor-pointer"
                >
                  {band ? 'Yuborilmoqda…' : 'Qayta yuborish'}
                </button>
              )}
            </div>
          )}

          <div className={`${styles.karta} p-5 sm:p-7`}>
            <div key={indeks} className={`${savolAnimKlass} space-y-5`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className={styles.nishon}>
                  <span>
                    {savol.mavzuRaqami}-dars · {savol.mavzu}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => belgilashAlmashtir(indeks)}
                  className="inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold active:scale-95 transition cursor-pointer"
                  style={
                    belgilanganmi
                      ? {
                          borderColor: 'rgba(245, 158, 11, 0.65)',
                          background: 'rgba(245, 158, 11, 0.2)',
                          color: '#fde68a',
                          boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.2)',
                        }
                      : {
                          borderColor: 'rgba(255, 255, 255, 0.16)',
                          background: 'rgba(255, 255, 255, 0.06)',
                          color: 'rgba(219, 234, 254, 0.8)',
                        }
                  }
                >
                  <Ikon nom="bayroq" olcham={14} />
                  <span>{belgilanganmi ? 'Bayroqlangan' : 'Keyinroq qaytish'}</span>
                </button>
              </div>

              <h2 className="text-[19px] sm:text-[22px] font-bold leading-snug text-white break-words">
                <BoyitilganMatn inline matn={savol.savol} />
              </h2>

              <div className="space-y-3" role="radiogroup" aria-label={`Savol ${indeks + 1} variantlari`}>
                {savol.variantlar.map((variant, vIdx) => {
                  const tanlangan = javoblar[indeks] === vIdx
                  return (
                    <button
                      key={vIdx}
                      type="button"
                      role="radio"
                      aria-checked={tanlangan}
                      onClick={() => variantTanla(indeks, vIdx)}
                      className={`${styles.variantTugma} ${tanlangan ? styles.variantTanlangan : ''}`}
                    >
                      <span className={styles.variantHarf}>{HARFLAR[vIdx]}</span>
                      <span className="flex-1 pt-0.5 text-[15px] sm:text-base leading-relaxed break-words">
                        <BoyitilganMatn inline matn={variant} />
                      </span>
                      {tanlangan && (
                        <span className={`${styles.belgiPop} mt-1 shrink-0 text-sky-300`}>
                          <Ikon nom="belgi" olcham={18} />
                        </span>
                      )}
                    </button>
                  )
                })}
              </div>

              <div className="hidden sm:flex items-center justify-between pt-1 text-[11px] text-sky-200/50">
                <span>Klaviatura: 1–4 / A–D tanlash · ← → o‘tish · F bayroq</span>
                <span>M — savollar xaritasi</span>
              </div>
            </div>
          </div>
        </section>

        {/* Suzuvchi Liquid Glass pastki boshqaruv */}
        <footer className={styles.pastkiPanel}>
          <div className="mx-auto max-w-3xl px-4 pt-3 flex items-center justify-between gap-2">
            <button
              type="button"
              disabled={indeks === 0 || band}
              onClick={() => savolgaOt(indeks - 1)}
              className={styles.ikkinchiTugma}
            >
              <Ikon nom="chap" olcham={16} />
              <span>Oldingi</span>
            </button>

            <button
              type="button"
              onClick={() => setXaritaOchiq(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.06] px-2.5 sm:px-3.5 py-2.5 text-xs font-semibold text-sky-100 hover:bg-white/10 active:scale-95 transition cursor-pointer shrink-0"
            >
              <span>
                {javobBerilganSoni}/{jamiSavollar}
              </span>
              {belgilanganlar.length > 0 && (
                <span className="hidden sm:inline text-amber-300">
                  · {belgilanganlar.length} bayroq
                </span>
              )}
            </button>

            {oxirgiSavol ? (
              <button
                type="button"
                disabled={band}
                onClick={() => setTasdiqOchiq(true)}
                className={styles.yashilTugma}
              >
                <Ikon nom="tasdiq" olcham={17} />
                <span>Yakunlash</span>
              </button>
            ) : (
              <div className="flex items-center gap-1.5 sm:gap-2">
                {javobsizSoni === 0 && (
                  <button
                    type="button"
                    disabled={band}
                    onClick={() => setTasdiqOchiq(true)}
                    className={`${styles.yashilTugma} text-xs sm:text-sm px-3 sm:px-4`}
                  >
                    <span>Yakunlash</span>
                  </button>
                )}
                <button
                  type="button"
                  disabled={band}
                  onClick={() => savolgaOt(indeks + 1)}
                  className={styles.asosiyTugma}
                >
                  <span>Keyingi</span>
                  <Ikon nom="ong" olcham={16} />
                </button>
              </div>
            )}
          </div>
        </footer>

        {/* Savollar xaritasi iOS Bottom Sheet / Modali */}
        {xaritaOchiq && (
          <div
            className={styles.modalFon}
            role="dialog"
            aria-modal="true"
            aria-label="Savollar xaritasi"
            onClick={(e) => {
              if (e.target === e.currentTarget) setXaritaOchiq(false)
            }}
          >
            <div className={styles.modalOynasi}>
              <div className={styles.sheetTutqich} aria-hidden="true" />
              <div className="flex items-center justify-between mb-3">
                <div>
                  <h3 className="text-base font-extrabold text-white">Savollar xaritasi</h3>
                  <p className={`text-xs ${styles.xiraMatn}`}>
                    {javobBerilganSoni} ta javob · {javobsizSoni} ta bo‘sh
                    {belgilanganlar.length > 0 ? ` · ${belgilanganlar.length} ta bayroq` : ''}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setXaritaOchiq(false)}
                  className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/15 bg-white/[0.07] text-sky-100 active:scale-95 transition cursor-pointer"
                  aria-label="Yopish"
                >
                  <Ikon nom="yopish" olcham={18} />
                </button>
              </div>

              <div className="flex flex-wrap gap-3 text-[11px] mb-4 text-sky-100/80">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm bg-emerald-500" /> Javob berilgan
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-amber-400" /> Bayroqlangan
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm bg-white/15 border border-white/25" /> Bo‘sh
                </span>
              </div>

              <div className="grid grid-cols-5 sm:grid-cols-6 gap-2 mb-5">
                {urinish.savollar.map((_, i) => {
                  const joriy = i === indeks
                  const javobBor = javoblar[i] !== null
                  const bayroq = belgilanganlar.includes(i)
                  return (
                    <button
                      key={i}
                      type="button"
                      onClick={() => savolgaOt(i)}
                      className="relative flex h-11 items-center justify-center rounded-xl border text-sm font-extrabold active:scale-95 transition cursor-pointer"
                      style={{
                        borderColor: joriy
                          ? '#38bdf8'
                          : bayroq
                            ? 'rgba(245, 158, 11, 0.72)'
                            : javobBor
                              ? 'rgba(16, 185, 129, 0.58)'
                              : 'rgba(255, 255, 255, 0.16)',
                        background: joriy
                          ? 'rgba(56, 189, 248, 0.28)'
                          : bayroq
                            ? 'rgba(245, 158, 11, 0.18)'
                            : javobBor
                              ? 'rgba(16, 185, 129, 0.2)'
                              : 'rgba(255, 255, 255, 0.05)',
                        color: joriy
                          ? '#e0f2fe'
                          : bayroq
                            ? '#fde68a'
                            : javobBor
                              ? '#6ee7b7'
                              : '#cfe0ff',
                        boxShadow: joriy ? '0 0 0 2px rgba(56, 189, 248, 0.24)' : 'none',
                      }}
                    >
                      {i + 1}
                      {bayroq && (
                        <span
                          className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-amber-400"
                          style={{ boxShadow: '0 0 6px rgba(245, 158, 11, 0.9)' }}
                          aria-hidden="true"
                        />
                      )}
                    </button>
                  )
                })}
              </div>

              <button
                type="button"
                onClick={() => {
                  setXaritaOchiq(false)
                  setTasdiqOchiq(true)
                }}
                className={`${styles.yashilTugma} w-full`}
              >
                <Ikon nom="tasdiq" olcham={17} />
                <span>Testni yakunlash</span>
              </button>
            </div>
          </div>
        )}

        {/* Yakunlashni tasdiqlash modali */}
        {tasdiqOchiq && (
          <div
            className={styles.modalFon}
            role="dialog"
            aria-modal="true"
            aria-label="Testni yakunlashni tasdiqlash"
            onClick={(e) => {
              if (e.target === e.currentTarget && !band) setTasdiqOchiq(false)
            }}
          >
            <div className={styles.modalOynasi}>
              <div className={styles.sheetTutqich} aria-hidden="true" />
              <h3 className="text-lg font-extrabold text-white">Testni yakunlaysizmi?</h3>
              <p className={`mt-2 text-sm leading-relaxed ${styles.xiraMatn}`}>
                {javobsizSoni > 0 ? (
                  <>
                    Sizda <strong className="text-amber-300">{javobsizSoni} ta</strong> javob
                    berilmagan savol bor. Yakunlagandan keyin javoblarni o‘zgartirib bo‘lmaydi.
                  </>
                ) : (
                  `Barcha ${jamiSavollar} ta savolga javob berdingiz. Natijani hisoblash uchun tasdiqlang.`
                )}
              </p>

              {javobsizSoni > 0 && birinchiJavobsiz >= 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setTasdiqOchiq(false)
                    savolgaOt(birinchiJavobsiz)
                  }}
                  className={`${styles.ikkinchiTugma} mt-4 w-full text-xs border-amber-400/40 text-amber-200`}
                >
                  <Ikon nom="ong" olcham={14} />
                  <span>Javobsiz savolga o‘tish ({birinchiJavobsiz + 1}-savol)</span>
                </button>
              )}

              <div className="mt-4 flex flex-col-reverse sm:flex-row gap-2.5">
                <button
                  type="button"
                  disabled={band}
                  onClick={() => setTasdiqOchiq(false)}
                  className={`${styles.ikkinchiTugma} flex-1`}
                >
                  Qaytish
                </button>
                <button
                  type="button"
                  disabled={band}
                  onClick={() => yakunla(false)}
                  className={`${styles.yashilTugma} flex-1`}
                >
                  {band ? 'Hisoblanmoqda…' : 'Ha, yakunlash'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </main>
  )
}
