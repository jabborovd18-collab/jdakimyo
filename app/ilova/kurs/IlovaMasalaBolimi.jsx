'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import dynamic from 'next/dynamic'
import shisha from './IlovaMasalaShishasi.module.css'
import toast from 'react-hot-toast'
import Ikon from '@/components/Ikon'
import { ilovaFetch } from '@/lib/ilova-fetch'
import { scrollQulfla } from '@/lib/scroll-qulf'
import IlovaMasalaNatijaKartasi from './IlovaMasalaNatijaKartasi'
import { IlovaMasalaOgohModal, IlovaMasalaQaytaModal, IlovaMasalaRasmYuklash } from './IlovaMasalaModallar'
import { MAX_RASM_SONI, MAX_UMUMIY_YUKLASH_BAYT, rasmSiqVaTekshir, masalaYoriq } from './masalaRasmSiqish'

const IlovaQollanmaPleyer = dynamic(() => import('./IlovaQollanmaPleyer'), { ssr: false })
const IlovaKimyoVositalariModal = dynamic(() => import('./IlovaKimyoVositalariModal'), { ssr: false })

function tekshiruvXabari(matn, zaxira) {
  if (typeof matn !== 'string' || !matn.trim()) return zaxira
  if (/[\u0400-\u04FF]|sk-ant-|AIza|bearer\s|api[_-]?key|https?:\/\/|<html|[45]\d\d\s+(?:error|bad|internal)/i.test(matn)) return zaxira
  return /\b(?:server|tarmoq|network|fetch|error|http|timeout|prisma|ai|agent|sun[’‘ʼ']?iy\s+intellekt|claude|haiku|sonnet|opus|anthropic|deepseek|openai|gemini|google|chatgpt|gpt|llm|provayder|provider|vercel|cloudflare)\b/i.test(
    matn,
  )
    ? zaxira
    : matn
}

export default function IlovaMasalaBolimi({
  toplamId,
  orqagaRef,
  videoOchiq = false,
  username = '',
  userId = '',
  onYopish,
  onVideoOch,
  onHolatYangilandi,
}) {
  const [ichkiTab, setIchkiTab] = useState('tekshiruv')
  const [yuklanmoqda, setYuklanmoqda] = useState(true)
  const [xato, setXato] = useState('')
  const [toplam, setToplam] = useState(null)
  const jurnal = useRef(null)
  const qayd = useCallback((tur,n) => jurnal.current?.(tur,n), [])
  const faolId = toplam?.id
  useEffect(() => {
    if (!faolId) return
    let qatorlar = []
    let timer
    const yubor = () => {
      clearTimeout(timer)
      timer = null
      if (!qatorlar.length) return
      const body = JSON.stringify({ amal:'qadamlar', toplamId:faolId, qatorlar })
      qatorlar = []
      ilovaFetch('/api/ilova/kurs/masala', { method:'POST', headers:{ 'Content-Type':'application/json' },
        body, keepalive:true, timeoutMs:8000, retry:0 }).catch(() => {})
    }
    jurnal.current = (tur,n) => {
      qatorlar.push({ tur, n, vaqt:Date.now() })
      if (qatorlar.length >= 15) yubor()
      else if (!timer) timer = setTimeout(yubor, 2500)
    }
    jurnal.current('kirish')
    const fon = () => { if (document.hidden) yubor() }
    document.addEventListener('visibilitychange',fon)
    return () => {
      document.removeEventListener('visibilitychange',fon)
      jurnal.current('chiqish')
      jurnal.current = null
      yubor()
    }
  }, [faolId])
  const [topshiriq, setTopshiriq] = useState(null)
  const [masalalar, setMasalalar] = useState([])
  const [tanlanganRaqam, setTanlanganRaqam] = useState(null)

  const [fayllar, setFayllar] = useState([])
  const [siqilmoqda, setSiqilmoqda] = useState(false)
  const [tekshirilmoqda, setTekshirilmoqda] = useState(false)
  const [yuklashXato, setYuklashXato] = useState('')
  const [ogohlantirishlar, setOgohlantirishlar] = useState([])
  const [ogohlantirishRaqam, setOgohlantirishRaqam] = useState(null)
  const [yechimOchilmoqda, setYechimOchilmoqda] = useState(false)
  const [namunaKorsat, setNamunaKorsat] = useState(false)
  const [yechimRasmXato, setYechimRasmXato] = useState(false)
  const [yechimRasmUrindi, setYechimRasmUrindi] = useState(0)
  const [xaritaOchiq, setXaritaOchiq] = useState(false)
  const chiqishRef = useRef(null)
  const yopishniSora = useCallback(() => {
    if (tekshirilmoqda || siqilmoqda || chiqishRef.current?.open) return
    if (fayllar.length) chiqishRef.current?.showModal()
    else onYopish?.()
  }, [fayllar.length, onYopish, siqilmoqda, tekshirilmoqda])
  const [qaytaModal, setQaytaModal] = useState(false)
  const [qaytaBoshlanmoqda, setQaytaBoshlanmoqda] = useState(false)
  const [vositaOchiq, setVositaOchiq] = useState(false)
  useEffect(() => {
    if (!orqagaRef || videoOchiq) return
    orqagaRef.current = () => {
      if (chiqishRef.current?.open) chiqishRef.current.close()
      else if (vositaOchiq) setVositaOchiq(false)
      else if (ogohlantirishRaqam != null) {
        if (!yechimOchilmoqda) setOgohlantirishRaqam(null)
      } else if (qaytaModal) {
        if (!qaytaBoshlanmoqda) setQaytaModal(false)
      }
      else if (xaritaOchiq) setXaritaOchiq(false)
      else {
        yopishniSora()
        return Boolean(fayllar.length || siqilmoqda || tekshirilmoqda)
      }
      return true
    }
    return () => { orqagaRef.current = null }
  }, [orqagaRef, videoOchiq, vositaOchiq, ogohlantirishRaqam, yechimOchilmoqda, qaytaBoshlanmoqda, qaytaModal, xaritaOchiq, yopishniSora, fayllar.length, siqilmoqda, tekshirilmoqda])
  const [isDesktopLg, setIsDesktopLg] = useState(false)

  useEffect(() => {
    if (typeof window === 'undefined') return undefined
    const mq = window.matchMedia('(min-width: 1024px)')
    const yangila = () => setIsDesktopLg(mq.matches)
    yangila()
    mq.addEventListener?.('change', yangila)
    return () => mq.removeEventListener?.('change', yangila)
  }, [])

  // P-04: Escape & ref-counted scroll lock boshqaruvi
  useEffect(() => {
    if (videoOchiq || typeof document === 'undefined') return undefined
    const qulfOch = scrollQulfla()
    const onKey = (e) => {
      if (e.key !== 'Escape' || e.target?.closest?.('dialog')) return
      if (ogohlantirishRaqam != null) {
        if (!yechimOchilmoqda) setOgohlantirishRaqam(null)
      } else if (qaytaModal) {
        if (!qaytaBoshlanmoqda) setQaytaModal(false)
      }
      else if (!vositaOchiq && !tekshirilmoqda && !chiqishRef.current?.open) {
        e.preventDefault()
        yopishniSora()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => {
      qulfOch()
      window.removeEventListener('keydown', onKey)
    }
  }, [videoOchiq, ogohlantirishRaqam, yechimOchilmoqda, qaytaModal, qaytaBoshlanmoqda, vositaOchiq, tekshirilmoqda, yopishniSora])

  const faylInputRef = useRef(null)
  const fayllarRef = useRef(fayllar)
  fayllarRef.current = fayllar
  const toplamRef = useRef(toplam)
  toplamRef.current = toplam
  const toplamIdRef = useRef(toplamId)
  toplamIdRef.current = toplamId
  const tirikRef = useRef(true)
  const inFlightRef = useRef(false)

  useEffect(() => {
    for (const item of fayllarRef.current) {
      if (item?.oldKorishUrl) URL.revokeObjectURL(item.oldKorishUrl)
    }
    setToplam(null)
    setTopshiriq(null)
    setIchkiTab('tekshiruv')
    setMasalalar([])
    setTanlanganRaqam(null)
    setFayllar([])
    setYuklashXato('')
    setOgohlantirishlar([])
    setOgohlantirishRaqam(null)
    setNamunaKorsat(false)
    setYechimRasmXato(false)
    setXaritaOchiq(false)
    setQaytaModal(false)
  }, [toplamId])

  useEffect(() => {
    tirikRef.current = true
    return () => {
      tirikRef.current = false
      for (const item of fayllarRef.current) {
        if (item?.oldKorishUrl) URL.revokeObjectURL(item.oldKorishUrl)
      }
    }
  }, [])

  const sorov = useRef(null)
  const [yangilanmoqda, setYangilanmoqda] = useState(false)
  const [aloqa, setAloqa] = useState('')
  const [noaniq, setNoaniq] = useState(null)
  const [kutish, setKutish] = useState(0)
  const [internet, setInternet] = useState(true)

  useEffect(() => {
    const tekshir = () => setInternet(navigator.onLine !== false)
    tekshir()
    window.addEventListener('online', tekshir)
    window.addEventListener('offline', tekshir)
    return () => {
      window.removeEventListener('online', tekshir)
      window.removeEventListener('offline', tekshir)
    }
  }, [])
  useEffect(() => {
    if (!kutish) return
    const id = setTimeout(() => setKutish(n => Math.max(0, n - 1)), 1000)
    return () => clearTimeout(id)
  }, [kutish])

  const betlarniYangila = useCallback((top) => {
    const qayta = new Set(Array.isArray(top?.qaytaBetlar) ? top.qaytaBetlar : [])
    const qolgan = fayllarRef.current.filter((item, idx) => {
      if (qayta.has(idx + 1)) return true
      URL.revokeObjectURL(item.oldKorishUrl)
      return false
    })
    fayllarRef.current = qolgan
    setFayllar(qolgan)
    setYuklashXato(qolgan.length ? 'O‘qilmagan sahifalar (' + qolgan.map(x => x.bet + '-bet').join(', ') + '). Shu rasmlarni tekshiring yoki tiniqrog‘iga almashtiring. Qolganlari qabul qilindi.' : '')
    setNoaniq(null)
    setTanlanganRaqam(null)
    setNamunaKorsat(false)
    setIchkiTab('tekshiruv')
  }, [])

  const malumotYukla = useCallback(async (saqlandi = false, belgi = null, jim = false) => {
    if (!toplamId || (jim && (sorov.current || inFlightRef.current))) return
    sorov.current?.abort()
    const c = new AbortController()
    sorov.current = c
    setYangilanmoqda(true)
    if (!toplamRef.current || saqlandi) setYuklanmoqda(true)
    let status = 0
    let sabab = ''
    try {
      const res = await ilovaFetch(`/api/ilova/kurs/masala?toplamId=${encodeURIComponent(toplamId)}`, {
        timeoutMs: jim ? 10000 : 16000, retry: 0, signal: c.signal, cache: 'no-store',
      })
      status = res.status
      const data = await res.json().catch(() => null)
      if (c.signal.aborted) return
      sabab = data?.error
      if (res.redirected || !res.ok || !data?.success || data.toplam?.id !== toplamId || !Array.isArray(data.masalalar)) throw new Error()
      setXato('')
      setAloqa('')
      setToplam(data.toplam)
      const top = data.topshiriq
      setTopshiriq(top || null)
      if (belgi) {
        if (top?.sorovId === belgi && ['tekshirildi', 'tekshirilmoqda'].includes(top.holat)) {
          betlarniYangila(top)
        } else if (!top?.band) {
          setNoaniq(null)
          setYuklashXato('Oxirgi yuborish tasdiqlanmadi. Rasmlar shu oynada qoldi. Natijani ko‘rib, kerak bo‘lsa yana yuboring.')
        }
      }
      const royxat = data.masalalar
      setMasalalar(royxat.map(m => ({
        ...m,
        oqilganYechim: tekshiruvXabari(m.oqilganYechim, null),
        oqilganKalit: tekshiruvXabari(m.oqilganKalit, null),
        tavsif: tekshiruvXabari(m.tavsif, null),
        maydaXato: tekshiruvXabari(m.maydaXato, null),
      })))
      setTanlanganRaqam(oldingi => {
        if (oldingi && royxat.some(m => m.raqam === oldingi)) return oldingi
        if (!saqlandi && !belgi && userId) {
          try {
            const last = Number(localStorage.getItem('daftar:' + userId + ':' + toplamId))
            if (royxat.some(m => m.raqam === last)) return last
          } catch {}
        }
        return (royxat.find(m => ['xato_yechilgan','yechim_togri_kalit_xato'].includes(m.rang)) ||
          royxat.find(m => m.rang !== 'toliq_togri') || royxat[0])?.raqam || null
      })
      return data
    } catch (e) {
      if (c.signal.aborted) return
      if (!toplamRef.current) setXato(masalaYoriq(status, sabab, 'ochish'))
      else if (saqlandi) setXato('O‘zgarish saqlandi. Ma’lumotni qayta olish uchun «Yangilash»ni bosing.')
      else setAloqa('Holatni yangilab bo‘lmadi. Aloqani tekshirib, «Holatni tekshirish»ni bosing.')
    } finally {
      if (sorov.current === c) {
        sorov.current = null
        setYangilanmoqda(false)
        setYuklanmoqda(false)
      }
    }
  }, [toplamId, betlarniYangila, userId])

  useEffect(() => {
    setAloqa('')
    setNoaniq(null)
    setKutish(0)
    malumotYukla()
    return () => sorov.current?.abort()
  }, [malumotYukla])

  const kutilyapti = topshiriq?.holat === 'tekshirilmoqda' || topshiriq?.band || Boolean(noaniq)
  const holatniTekshir = useCallback(async () => {
    if (document.hidden || !navigator.onLine || inFlightRef.current || sorov.current) return
    const data = await malumotYukla(false, noaniq, true)
    if (data?.topshiriq?.holat === 'tekshirildi' && !data.topshiriq.band && !data.topshiriq.kalitEskirgan) onHolatYangilandi?.()
  }, [malumotYukla, noaniq, onHolatYangilandi])
  useEffect(() => {
    if (!kutilyapti || tekshirilmoqda) return
    const id = setInterval(holatniTekshir, 15000)
    document.addEventListener('visibilitychange', holatniTekshir)
    window.addEventListener('online', holatniTekshir)
    return () => {
      clearInterval(id)
      document.removeEventListener('visibilitychange', holatniTekshir)
      window.removeEventListener('online', holatniTekshir)
    }
  }, [kutilyapti, tekshirilmoqda, holatniTekshir])

  const tanlanganMasala = useMemo(() => masalalar.find((m) => m.raqam === tanlanganRaqam) || null, [masalalar, tanlanganRaqam])
  const masalaniTanla = useCallback((raqam, { xaritaniYop = false } = {}) => {
    if (userId) {
      try { localStorage.setItem('daftar:' + userId + ':' + toplamId, String(raqam)) } catch {}
    }
    qayd('tanlash', raqam)
    setTanlanganRaqam(raqam)
    setNamunaKorsat(false)
    setYechimRasmXato(false)
    if (xaritaniYop) {
      setXaritaOchiq(false)
    }
  }, [userId, toplamId, qayd])

  const faylTanlash = async (e) => {
    const kiritilgan = Array.from(e.target.files || [])
    if (e.target) e.target.value = ''
    if (!kiritilgan.length || inFlightRef.current || siqilmoqda || noaniq) return
    setYuklashXato('')
    const qolganJoy = MAX_RASM_SONI - fayllarRef.current.length
    if (qolganJoy <= 0) {
      toast(`Bir yuklashda ko‘pi bilan ${MAX_RASM_SONI} ta sahifa tanlash mumkin`)
      return
    }
    if (kiritilgan.length > qolganJoy) {
      toast(`Faqat dastlabki ${qolganJoy} ta rasm qo‘shiladi (limit: ${MAX_RASM_SONI} ta)`, { duration: 3000 })
    }
    const rad = []
    const boshToplamId = toplamId
    setSiqilmoqda(true)
    try {
      const mavjudHashlar = new Set(fayllarRef.current.map((x) => x.barmoqIzi))
      const yangilar = []
      let dublikatSoni = 0
      for (const rawFayl of kiritilgan.slice(0, qolganJoy)) {
        try {
          const tayyor = await rasmSiqVaTekshir(rawFayl)
          if (!tirikRef.current || toplamIdRef.current !== boshToplamId) {
            URL.revokeObjectURL(tayyor.oldKorishUrl)
            for (const item of yangilar) URL.revokeObjectURL(item.oldKorishUrl)
            return
          }
          if (mavjudHashlar.has(tayyor.barmoqIzi)) {
            URL.revokeObjectURL(tayyor.oldKorishUrl)
            dublikatSoni += 1
            continue
          }
          mavjudHashlar.add(tayyor.barmoqIzi)
          const bet = Math.max(0, ...fayllarRef.current.map(x => x.bet)) + yangilar.length + 1
          yangilar.push({ ...tayyor, bet })
        } catch (err) {
          const sabab = String(err?.message || '')
          const izoh = /juda kichik/.test(sabab) ? 'Rasm juda kichik. Sahifani yaqinroqdan suratga oling.'
            : /25 MB/.test(sabab) ? 'Rasm 25 MB dan katta. Kichikroq surat tanlang.'
            : 'Rasm ochilmadi. JPG yoki PNG fayl tanlang.'
          rad.push(`${kiritilgan.indexOf(rawFayl) + 1}-fayl. ${izoh}`)
        }
      }
      if (!tirikRef.current || toplamIdRef.current !== boshToplamId) {
        for (const item of yangilar) URL.revokeObjectURL(item.oldKorishUrl)
        return
      }
      if (dublikatSoni) rad.push(`${dublikatSoni} ta takroriy rasm qo‘shilmadi.`)
      if (rad.length) setYuklashXato(rad.join(' '))
      if (yangilar.length) qayd('surat', yangilar.length)
      if (yangilar.length > 0) setFayllar((oldingi) => [...oldingi, ...yangilar].slice(0, MAX_RASM_SONI))
    } finally {
      if (tirikRef.current) setSiqilmoqda(false)
    }
  }

  const betniBur = async idx => {
    const eski = fayllarRef.current[idx]
    if (!eski || siqilmoqda || inFlightRef.current || noaniq) return
    setSiqilmoqda(true)
    try {
      const yangi = await rasmSiqVaTekshir(eski.aslFayl, (eski.burchak + 90) % 360)
      if (fayllarRef.current[idx] !== eski || !faylInputRef.current) {
        URL.revokeObjectURL(yangi.oldKorishUrl)
        return
      }
      if (fayllarRef.current.some(x => x !== eski && x.barmoqIzi === yangi.barmoqIzi)) {
        URL.revokeObjectURL(yangi.oldKorishUrl)
        setYuklashXato('Bu rasm allaqachon tanlangan.')
        return
      }
      URL.revokeObjectURL(eski.oldKorishUrl)
      setFayllar(list => list.map(x => x === eski ? { ...yangi, bet: eski.bet } : x))
      setYuklashXato('')
    } catch {
      setYuklashXato('Rasmni burib bo‘lmadi. Sahifani qayta tanlang.')
    } finally { setSiqilmoqda(false) }
  }

  const faylniOlibTashla = (idx) => {
    if (inFlightRef.current || noaniq) return
    setYuklashXato('')
    qayd('olib_tashlash')
    setFayllar((oldingi) => {
      const nishon = oldingi[idx]
      if (nishon?.oldKorishUrl) URL.revokeObjectURL(nishon.oldKorishUrl)
      return oldingi.filter((_, i) => i !== idx)
    })
  }

  const rasmlarniTekshirtir = async () => {
    if (topshiriq?.kalitEskirgan || inFlightRef.current || tekshirilmoqda || siqilmoqda || noaniq || kutish || topshiriq?.band) return
    if (fayllar.length === 0) {
      toast('Avval daftar rasmini tanlang')
      return
    }
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      const xabar = 'Internet aloqasi uzilgan. Tarmoqni yoqib qayta urinib ko‘ring — tanlangan rasmlar saqlanib turibdi.'
      setYuklashXato(xabar)
      return
    }
    const jamiBayt = fayllar.reduce((sum, item) => sum + (Number(item?.fayl?.size) || 0), 0)
    if (jamiBayt > MAX_UMUMIY_YUKLASH_BAYT) {
      setYuklashXato('Yuklangan rasmlar umumiy hajmi 4 MB dan oshmasligi kerak. Sahifalarni ikkiga bo‘lib yuboring.')
      return
    }
    const belgi = Array.from(crypto.getRandomValues(new Uint8Array(16)), n => n.toString(16).padStart(2, '0')).join('')
    sorov.current?.abort()
    inFlightRef.current = true
    qayd('yuborish', fayllar.length)
    setTekshirilmoqda(true)
    setYuklashXato('')
    setOgohlantirishlar([])
    try {
      const fd = new FormData()
      fd.append('toplamId', toplamId)
      for (const item of fayllar) fd.append('files', item.fayl)
      const res = await ilovaFetch('/api/ilova/kurs/masala', {
        method: 'POST', body: fd, timeoutMs: 75000, headers: { 'x-daftar-id': belgi },
      })
      const data = await res.json().catch(() => null)
      if (res.status >= 500 || res.status === 408 || (res.ok && (!data?.success || !['tekshirildi', 'tekshirilmoqda'].includes(data.topshiriq?.holat)))) {
        throw new Error()
      }
      if (!res.ok) {
        qayd('muammo')
        const xabar = masalaYoriq(res.status, data?.error, 'yuborish', data?.kod || data?.xatoTuri)
        if (res.status === 429 && /7 soniya/.test(xabar)) setKutish(7)
        else setYuklashXato(xabar)
        if (res.status === 409) {
          const yangi = await malumotYukla()
          if (yangi?.topshiriq?.kalitEskirgan) setYuklashXato('')
        }
        return
      }
      setTopshiriq(data.topshiriq)
      betlarniYangila(data.topshiriq)
      if (Array.isArray(data.ogohlantirishlar)) {
        setOgohlantirishlar(data.ogohlantirishlar.map(matn => tekshiruvXabari(matn, 'Tekshiruv natijasini ko‘rib chiqing.')))
      }
      if (!data.navbatda) await malumotYukla(true)
      onHolatYangilandi?.()
    } catch {
      qayd('muammo')
      setNoaniq(belgi)
      setYuklashXato(masalaYoriq(0))
      setAloqa('')
      if (navigator.onLine) await malumotYukla(false, belgi)
    } finally {
      inFlightRef.current = false
      setTekshirilmoqda(false)
    }
  }

  const daftarYechiminiOch = async (raqam) => {
    if (!raqam || yechimOchilmoqda || inFlightRef.current) return
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      toast('Internet aloqasi uzilgan. Tarmoqni yoqib qayta urinib ko‘ring.')
      return
    }
    setYechimOchilmoqda(true)
    try {
      const res = await ilovaFetch('/api/ilova/kurs/masala', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ amal: 'yechim_och', toplamId, raqam }),
        timeoutMs: 15000,
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok || !data?.success) {
        toast(masalaYoriq(res.status, data?.error, 'yechim', data?.kod), { id: 'daftar-yechim' })
        await malumotYukla()
        return
      }
      setMasalalar((oldingi) =>
        oldingi.map((m) =>
          m.raqam === raqam
            ? {
                ...m,
                yechimKorildi: true,

                daftarYechimRasmUrl: data.daftarYechimRasmUrl || null,
                daftarYechimMatn: data.daftarYechimMatn || null,
                namunaMasalasi: data.namunaMasalasi || m.namunaMasalasi,
              }
            : m,
        ),
      )
      setYechimRasmXato(false)
      setOgohlantirishRaqam(null)
    } catch (e) {
      toast(masalaYoriq(0, null, 'yechim'), { id: 'daftar-yechim' })
      await malumotYukla()
    } finally {
      setYechimOchilmoqda(false)
    }
  }

  const qaytaYechishniBoshla = async () => {
    if (!toplamId || qaytaBoshlanmoqda || inFlightRef.current || fayllarRef.current.length || siqilmoqda || topshiriq?.band) return
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      toast('Internet aloqasi uzilgan. Tarmoqni yoqib qayta urinib ko‘ring.')
      return
    }
    setQaytaBoshlanmoqda(true)
    try {
      const res = await ilovaFetch('/api/ilova/kurs/masala', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ amal: 'qayta_yechish', toplamId }),
        timeoutMs: 15000,
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok || !data?.success) {
        setQaytaModal(false)
        toast(masalaYoriq(res.status, data?.error, 'qayta', data?.kod), { id: 'daftar-qayta' })
        await malumotYukla()
        return
      }
      for (const item of fayllarRef.current) if (item?.oldKorishUrl) URL.revokeObjectURL(item.oldKorishUrl)
      setFayllar([])
      setYuklashXato('')
      if (faylInputRef.current) faylInputRef.current.value = ''
      setQaytaModal(false)
      setOgohlantirishlar([])
      setIchkiTab('tekshiruv')
      try { localStorage.removeItem('daftar:' + userId + ':' + toplamId) } catch {}
      setTanlanganRaqam(null)
      setNamunaKorsat(false)
      await malumotYukla(true)
      onHolatYangilandi?.()
    } catch (e) {
      setQaytaModal(false)
      toast(masalaYoriq(0, null, 'qayta'), { id: 'daftar-qayta' })
      await malumotYukla()
    } finally {
      setQaytaBoshlanmoqda(false)
    }
  }

  if (videoOchiq) return null

  const daftarXabari =
    tekshirilmoqda || topshiriq?.holat === 'tekshirilmoqda'
      ? 'Natija tayyor bo‘lganda shu yerda ko‘rinadi.'
      : topshiriq?.holat === 'tekshirildi'
        ? [topshiriq.otdi && 'O‘tildi', (topshiriq.yashilSoni || 0) + ' / ' + masalalar.length + ' to‘g‘ri',
          masalalar.filter(m => m.rang === 'yechilmagan').length + ' ta tekshirilmagan'].filter(Boolean).join(' · ')
        : topshiriq?.holat === 'kutilmoqda'
            ? 'Daftar rasmini tanlang va tekshiruvga yuboring.'
            : 'Yechimingizni suratga oling. Masala raqami va yozuvlar aniq ko‘rinsin.'
  const belgi = username ? `@${username}${userId ? ` · #${userId}` : ''}` : 'JDA KIMYO'

  return (
    <div
      className={`${shisha.ekran} jda-ekran-kirish fixed inset-0 z-[90] flex flex-col text-[var(--ilova-text)]`}
      style={{ paddingTop: 'env(safe-area-inset-top)', paddingBottom: 'env(safe-area-inset-bottom)' }}
    >
      <header className="border-b border-[var(--ilova-border)] bg-[var(--ilova-surface)] px-3.5 py-2.5">
        <div className="mx-auto max-w-6xl flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-xs font-bold uppercase tracking-wider text-cyan-300">
              {toplam?.darsRaqam > 0 ? `${toplam.darsRaqam}-dars` : 'Masala daftari'}
            </div>
            <h2 className="text-base font-extrabold text-white leading-tight break-words">{toplam?.nomi || 'Masalalar to‘plami'}</h2>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {!xato && !yuklanmoqda && topshiriq?.holat === 'tekshirildi' && (
              <button
                type="button"
                disabled={topshiriq?.kalitEskirgan || tekshirilmoqda || qaytaBoshlanmoqda || Boolean(fayllar.length) || siqilmoqda || Boolean(topshiriq?.band)}
                onClick={() => setQaytaModal(true)}
                className="jda-bosish min-h-[44px] inline-flex items-center gap-1 rounded-xl border border-amber-400/40 bg-amber-500/15 px-3 py-1.5 text-xs font-extrabold text-amber-200 disabled:opacity-50"
              >
                <Ikon nom="qayta" olcham={14} />
                <span className="hidden sm:inline">Qayta yechish</span>
                <span className="sm:hidden">Qayta</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => { qayd('vosita'); setVositaOchiq(true) }}
              title="Mendeleyev jadvali, eruvchanlik va kalkulyator"
              className="jda-bosish min-h-[44px] inline-flex items-center gap-1 rounded-xl border border-cyan-400/35 bg-cyan-500/10 px-3 py-1.5 text-xs font-bold text-cyan-200"
            >
              Vositalar
            </button>
            <button
              type="button"
              onClick={yopishniSora}
              disabled={tekshirilmoqda || siqilmoqda}
              aria-label="Yopish"
              className="jda-bosish min-h-[44px] inline-flex items-center gap-1 rounded-xl border border-[var(--ilova-border)] bg-white/10 px-3 py-1.5 text-xs font-bold text-white"
            >
              <Ikon nom="yopish" olcham={14} />
              <span>Yopish</span>
            </button>
          </div>
        </div>
      </header>

      <div className={`${shisha.tablar} lg:hidden ${toplam?.pdfBor ? 'grid' : 'hidden'} grid-cols-2 gap-1`}>
        <button
          type="button"
          aria-pressed={ichkiTab === 'tekshiruv'}
          onClick={() => { qayd('daftar'); setIchkiTab('tekshiruv') }}
          className={`jda-bosish min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-extrabold transition ${
            ichkiTab === 'tekshiruv' ? 'bg-[var(--ilova-accent)] text-slate-950' : 'border border-[var(--ilova-border)] bg-white/5 text-slate-300'
          }`}
        >
          <Ikon nom="kamera" olcham={14} />
          <span>Daftar {topshiriq && !topshiriq.kalitEskirgan ? `(${topshiriq.yashilSoni}/${toplam?.masalaSoni || masalalar.length})` : ''}</span>
        </button>
        <button
          type="button"
          aria-pressed={ichkiTab === 'masalalar'}
          onClick={() => { qayd('shart'); setIchkiTab('masalalar') }}
          className={`jda-bosish min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-extrabold transition ${
            ichkiTab === 'masalalar' ? 'bg-[var(--ilova-accent)] text-slate-950' : 'border border-[var(--ilova-border)] bg-white/5 text-slate-300'
          }`}
        >
          <Ikon nom="hujjat" olcham={14} />
          <span>Masala sharti</span>
        </button>
      </div>

      <div className="jda-scroll flex-1 overflow-y-auto px-3.5 py-3">
        <div className="mx-auto max-w-6xl space-y-3">
          {yuklanmoqda && !toplam ? (
            <div className="py-16 text-center space-y-2">
              <div className="h-8 w-8 mx-auto rounded-full border-2 border-cyan-400 border-t-transparent animate-spin" />
              <p className="text-xs text-slate-300">To‘plam yuklanmoqda...</p>
            </div>
          ) : xato ? (
            <div className="rounded-2xl border border-cyan-400/35 bg-cyan-500/10 p-4 text-center space-y-2">
              <p className="text-xs font-bold text-cyan-100">{xato}</p>
              <button
                type="button"
                onClick={() => malumotYukla(Boolean(toplam))}
                className="min-h-[44px] rounded-xl bg-white/10 px-4 py-2 text-xs font-bold text-white"
              >
                Yangilash
              </button>
            </div>
          ) : (
            <div className="lg:grid lg:grid-cols-12 lg:gap-5 lg:items-start">
              <div className={ichkiTab === 'masalalar' ? 'lg:col-span-6' : 'hidden lg:block lg:col-span-6'}>
                {toplam?.pdfBor && (ichkiTab === 'masalalar' || isDesktopLg) ? (
                  <IlovaQollanmaPleyer onBet={n => qayd('bet',n)}
                    masalaOquvchisi
                    inline
                    faqatKorish
                    qollanma={{ nomi: toplam.nomi, betlarSoni: toplam.pdfBetlar || 1 }}
                    pdfStreamUrl={`/api/ilova/kurs/masala?toplamId=${encodeURIComponent(toplam.id)}&stream=1`}
                    username={username}
                    userId={userId}
                  />
                ) : !toplam?.pdfBor ? (
                  <div className="rounded-2xl border border-dashed border-[var(--ilova-border)] bg-white/[0.03] p-6 text-center space-y-1.5">
                    <p className="text-sm font-bold text-white">Masalalar PDF fayli hali yuklanmagan</p>
                    <p className="text-xs text-[var(--ilova-muted)]">Ustoz to‘plam PDF ini yuklagach shu yerda ko‘rinadi.</p>
                  </div>
                ) : null}
              </div>

              <div className={ichkiTab === 'tekshiruv' ? 'lg:col-span-6 space-y-2.5' : 'hidden lg:block lg:col-span-6 space-y-2.5'}>
                <IlovaMasalaRasmYuklash
                  topshiriq={topshiriq}
                  tekshirilmoqda={tekshirilmoqda}
                  siqilmoqda={siqilmoqda}
                  jami={masalalar.length} xabar={daftarXabari}
                  faylInputRef={faylInputRef}
                  faylTanlash={faylTanlash}
                  yuklashXato={yuklashXato}
                  internet={internet}
                  kutish={kutish}
                  aloqa={aloqa}
                  noaniq={Boolean(noaniq)}
                  yangilanmoqda={yangilanmoqda}
                  holatniTekshir={() => { qayd('holat'); holatniTekshir() }}
                  ogohlantirishlar={ogohlantirishlar}
                  fayllar={fayllar}
                  betniBur={betniBur} faylniOlibTashla={faylniOlibTashla}
                  rasmlarniTekshirtir={rasmlarniTekshirtir}
                />

                {!topshiriq?.kalitEskirgan && masalalar.length > 0 && <details key={topshiriq?.holat || 'yangi'} open={topshiriq?.holat === 'tekshirildi'} className={shisha.natijalar}>
                  <summary>{topshiriq?.holat === 'tekshirildi' ? 'Natijalar va namunalar' : 'Masalalar va namunalar'}</summary>
                  <IlovaMasalaNatijaKartasi qayd={qayd}
                  toplam={toplam} topshiriq={topshiriq} masalalar={masalalar}
                  tanlanganRaqam={tanlanganRaqam} tanlanganMasala={tanlanganMasala}
                  xaritaOchiq={xaritaOchiq} setXaritaOchiq={setXaritaOchiq}
                  masalaniTanla={masalaniTanla}
                  namunaKorsat={namunaKorsat} setNamunaKorsat={setNamunaKorsat}
                  yechimRasmXato={yechimRasmXato} setYechimRasmXato={setYechimRasmXato}
                  yechimRasmUrindi={yechimRasmUrindi} setYechimRasmUrindi={setYechimRasmUrindi}
                  band={tekshirilmoqda || siqilmoqda || Boolean(topshiriq?.band) || Boolean(fayllar.length)}
                  setOgohlantirishRaqam={setOgohlantirishRaqam}
                  onVideoOch={onVideoOch} belgi={belgi}
                  />
                </details>}
                <p className="text-center text-xs text-[var(--ilova-muted)]">Ustoz darsdagi qadamlaringiz va natijalarni ko‘ra oladi.</p>
              </div>
            </div>
          )}
        </div>
      </div>

      <dialog ref={chiqishRef} aria-labelledby="daftar-chiqish"
        className="m-auto w-[calc(100%-32px)] max-w-sm rounded-3xl border border-[var(--ilova-border)] bg-[var(--ilova-bg)] p-5 text-[var(--ilova-text)] shadow-2xl backdrop:bg-black/65">
        <h3 id="daftar-chiqish" className="text-lg font-bold">{noaniq ? 'Qabul qilingani tasdiqlanmadi' : 'Rasmlar hali yuborilmadi'}</h3>
        <p className="my-3 text-sm">Oynani yopsangiz, {fayllar.length} ta rasmni qayta tanlashingiz kerak bo‘ladi.</p>
        <button type="button" onClick={() => chiqishRef.current.close()}
          className="min-h-12 w-full rounded-2xl bg-emerald-300 font-bold text-[#032924]">Daftarga qaytish</button>
        <button type="button" onClick={() => { chiqishRef.current.close(); onYopish?.() }}
          className="mt-2 min-h-11 w-full rounded-2xl border border-[var(--ilova-border)] text-sm font-bold">{noaniq ? 'Baribir chiqish' : 'Yubormasdan chiqish'}</button>
      </dialog>
      <IlovaMasalaOgohModal
        ogohlantirishRaqam={ogohlantirishRaqam} tanlanganMasala={tanlanganMasala}
        yechimOchilmoqda={yechimOchilmoqda} onVideoOch={onVideoOch}
        onYechimOch={daftarYechiminiOch} onYopish={() => setOgohlantirishRaqam(null)}
      />
      <IlovaMasalaQaytaModal
        ochiq={qaytaModal} qaytaBoshlanmoqda={qaytaBoshlanmoqda}
        onTasdiq={qaytaYechishniBoshla} onYopish={() => setQaytaModal(false)}
      />
      <IlovaKimyoVositalariModal ochiq={vositaOchiq} onYop={() => setVositaOchiq(false)} />
    </div>
  )
}
