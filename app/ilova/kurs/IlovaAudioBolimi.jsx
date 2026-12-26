'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import dynamic from 'next/dynamic'
import toast from 'react-hot-toast'
import shisha from './IlovaAudioShishasi.module.css'
import Ikon from '@/components/Ikon'
import KimyoIkon from '@/components/ilova/KimyoIkonlar'
import AudioDiktorSheet from './AudioDiktorSheet'
import AudioXatchopBolimi from './AudioXatchopBolimi'
import AudioReytingBolimi from './AudioReytingBolimi'
import { ilovaFetch } from '@/lib/ilova-fetch'
import {
  audioAniqDavomiylik,
  proporsionalSoniya,
} from '@/lib/ilova-audio'
import {
  oflaynBlobUrlOl,
  oflaynHammasiniTozala,
  oflaynKalit,
  oflaynKalitlarRoyxati,
  oflaynOchir,
  oflaynQollabQuvvatlanadimi,
  oflaynSaqla,
  oflaynStatistika,
} from '@/lib/ilova-audio-kesh'

const IlovaQollanmaPleyer = dynamic(() => import('./IlovaQollanmaPleyer'), { ssr: false })

function vaqtFormati(soniya = 0) {
  const s = Math.max(0, Math.floor(Number(soniya) || 0))
  const min = Math.floor(s / 60)
  const qol = s % 60
  return `${String(min).padStart(2, '0')}:${String(qol).padStart(2, '0')}`
}

const TEZLIKLAR = [0.8, 1, 1.15, 1.25, 1.5, 1.75, 2]
const AUDIO_VAQTINCHA_KESH = new Map()
const AUDIO_KESH_MUDDAT_MS = 5 * 60_000
const TUGADI_QAYTA_CHEGARA_SONIYA = 12
const SILENT_WAV_DATA_URI =
  'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA'

function keshdanTinglashOl(audiolar, kesh) {
  const hozir = Date.now()
  const out = {}
  for (const a of audiolar) {
    if (!a?.id) continue
    const yozuv = AUDIO_VAQTINCHA_KESH.get(kesh + a.id)
    if (!yozuv) continue
    if (hozir - yozuv._saqlanganMs > AUDIO_KESH_MUDDAT_MS) {
      AUDIO_VAQTINCHA_KESH.delete(kesh + a.id)
      continue
    }
    out[a.id] = yozuv.tinglash
  }
  return out
}

function bobOvoziniTop(a, diktorSlug) {
  const ovozlar = Array.isArray(a?.ovozlar) ? a.ovozlar : []
  if (ovozlar.length === 0) return null
  const maqsad = String(diktorSlug || '').trim().toLowerCase()
  if (maqsad) {
    const top = ovozlar.find((o) => String(o?.diktorSlug || '').trim().toLowerCase() === maqsad)
    if (top) return top
  }
  const oxirgi = String(a?.tinglash?.oxirgiDiktorSlug || '').trim().toLowerCase()
  if (oxirgi) {
    const top = ovozlar.find((o) => String(o?.diktorSlug || '').trim().toLowerCase() === oxirgi)
    if (top) return top
  }
  return ovozlar.find((o) => o.standart) || ovozlar[0] || null
}

function oxirgiGlobalDiktor(audiolar = []) {
  let engVaqt = -1
  let engSlug = ''
  for (const a of audiolar) {
    const slug = String(a?.tinglash?.oxirgiDiktorSlug || '').trim()
    if (!slug) continue
    const vaqt = a?.tinglash?.oxirgiTinglanganAt ? new Date(a.tinglash.oxirgiTinglanganAt).getTime() : 0
    if (vaqt > engVaqt) {
      engVaqt = vaqt
      engSlug = slug
    }
  }
  return engSlug
}

function qisqaKitobNomi(nom = '') {
  const m = String(nom).match(/(\d+)\s*-?\s*sinf/i)
  if (m) return `${m[1]}-sinf`
  return String(nom).replace(/\s*audio\s*kitobi\s*/i, '').trim() || nom
}

/**
 * Audio Kitoblar bo‘limi:
 * - Himoyalangan R2 / oflayn audio pleyer + lock-screen MediaSession
 * - 6 diktorli Bottom-Sheet + 10s namuna + foizli pozitsiya saqlash
 * - 4 sinf kutubxonasi, qidiruv, holat filtrlari, 1-bosishda davom ettirish
 * - Kerakli nuqtani belgilash (Xatcho‘p), himoyalangan bob PDF o‘quvchisi, halol Audio XP va Top 10 + 11-qator reytingi
 */
export default function IlovaAudioBolimi({
  hisobId,
  foydalanuvchiNomi = '',
  foydalanuvchiId = '',
  joy,
  faolBob,
  onIjro,
  kurs,
  audiolar = [],
  sinovHuquqi = null,
  tema = 'dark',
  registerBackInterceptor = null,
  onTolovOch,
  onHolatYangilandi,
  onAudioOchish,
  onXpOshdi,
  onTinglashYangilandi,
  tashqiBobTalab = null,
  onTashqiBobBajarildi,
}) {
  const kesh = 'jda_audio_' + JSON.stringify([hisobId, kurs.id]) + ':'

  const [ichkiTab, setIchkiTab] = useState('kitoblar') // 'kitoblar' | 'xatchop' | 'reyting'
  const [reytingYangilaKalit, setReytingYangilaKalit] = useState(0)

  const [tanlanganId, setTanlanganId] = useState(() => {
    try {
      const bob = hisobId && localStorage.getItem(kesh + 'bob')
      if (bob && audiolar.some((a) => a.id === bob && !a.qulflangan)) return bob
    } catch {}
    return audiolar.find((a) => !a.qulflangan)?.id || audiolar[0]?.id || null
  })
  const [tanlanganKitob, setTanlanganKitob] = useState(() => {
    try {
      return (hisobId && localStorage.getItem(kesh + 'kitob')) || ''
    } catch {
      return ''
    }
  })
  const [qidiruv, setQidiruv] = useState('')

  const [manbaUrl, setManbaUrl] = useState('')
  const [yuklanmoqda, setYuklanmoqda] = useState(false)
  const [buferlanmoqda, setBuferlanmoqda] = useState(false)
  const [oynalmoqda, setOynalmoqda] = useState(false)
  const [ovozOchiq, setOvozOchiq] = useState(false)
  const [joriySoniya, setJoriySoniya] = useState(0)
  const [surilayotganSoniya, setSurilayotganSoniya] = useState(null)
  const [qolganVaqtKorsat, setQolganVaqtKorsat] = useState(false)
  const [jamiSoniya, setJamiSoniya] = useState(0)
  const [tezlik, setTezlik] = useState(() => {
    try {
      const qiymat = hisobId && Number(localStorage.getItem(kesh + 'tezlik'))
      if (TEZLIKLAR.includes(qiymat)) return qiymat
    } catch {}
    return 1
  })
  const [tanlanganDiktor, setTanlanganDiktor] = useState(() => {
    try {
      const saq = hisobId && localStorage.getItem(`jda_audio_diktor:${hisobId}`)
      if (saq) return saq
    } catch {}
    return oxirgiGlobalDiktor(audiolar)
  })
  const tanlanganDiktorRef = useRef(tanlanganDiktor)
  tanlanganDiktorRef.current = tanlanganDiktor

  const [diktorSheetOchiq, setDiktorSheetOchiq] = useState(false)
  const [pdfOchiq, setPdfOchiq] = useState(false)
  const posBucket = Math.floor(joriySoniya / 10)
  const joriySoniyaRef = useRef(joriySoniya)
  joriySoniyaRef.current = joriySoniya

  useEffect(() => {
    if (!registerBackInterceptor || (!diktorSheetOchiq && !pdfOchiq)) return undefined
    return registerBackInterceptor(() => {
      if (pdfOchiq) {
        setPdfOchiq(false)
        return true
      }
      if (diktorSheetOchiq) {
        setDiktorSheetOchiq(false)
        return true
      }
      return false
    })
  }, [registerBackInterceptor, diktorSheetOchiq, pdfOchiq])
  const [xatoMatn, setXatoMatn] = useState('')
  const [muqovaXatoId, setMuqovaXatoId] = useState('')
  const [mahalliyTinglash, setMahalliyTinglash] = useState(() => keshdanTinglashOl(audiolar, kesh))

  // Xatcho‘p (Bookmarks) holati
  const [xatchoplar, setXatchoplar] = useState([])
  const [xatchopYuklanmoqda, setXatchopYuklanmoqda] = useState(false)
  const [xatchopSaqlanmoqda, setXatchopSaqlanmoqda] = useState(false)
  const [yangiXatchopEslatmaId, setYangiXatchopEslatmaId] = useState('')
  const [yangiXatchopMatn, setYangiXatchopMatn] = useState('')
  const [bobXatchopOchiq, setBobXatchopOchiq] = useState(false)

  // Oflayn kesh holati (hisobId bo‘yicha ajratilgan)
  const [oflaynKalitlar, setOflaynKalitlar] = useState(() => new Set())
  const [oflaynStat, setOflaynStat] = useState({ soni: 0, jamiBayt: 0 })
  const [oflaynYuklashFoiz, setOflaynYuklashFoiz] = useState(null) // null | 0..100
  const [keshVersiya, setKeshVersiya] = useState(0)
  const oflaynMavjud = oflaynQollabQuvvatlanadimi()

  useEffect(() => {
    if (!hisobId) return
    if (!tanlanganDiktor) {
      try {
        const saq = localStorage.getItem(`jda_audio_diktor:${hisobId}`) || oxirgiGlobalDiktor(audiolar)
        if (saq) {
          tanlanganDiktorRef.current = saq
          setTanlanganDiktor(saq)
          return
        }
      } catch {}
    }
    if (!tanlanganId) return
    try {
      localStorage.setItem(kesh + 'bob', tanlanganId)
      localStorage.setItem(kesh + 'tezlik', String(tezlik))
      localStorage.setItem(kesh + 'kitob', tanlanganKitob)
      if (tanlanganDiktor) localStorage.setItem(`jda_audio_diktor:${hisobId}`, tanlanganDiktor)
    } catch {}
  }, [hisobId, kesh, tanlanganId, tezlik, tanlanganDiktor, tanlanganKitob, audiolar])

  // Oflayn saqlangan boblar ro‘yxati va hajmini o‘qish
  const oflaynHolatiniYangila = useCallback(() => {
    if (!oflaynMavjud || !hisobId) return
    oflaynKalitlarRoyxati(hisobId).then(setOflaynKalitlar).catch(() => {})
    oflaynStatistika(hisobId).then(setOflaynStat).catch(() => {})
  }, [oflaynMavjud, hisobId])

  useEffect(() => {
    oflaynHolatiniYangila()
  }, [oflaynHolatiniYangila])

  // Foydalanuvchining barcha xatcho‘plarini yuklash
  const xatchoplarniYukla = useCallback(async () => {
    if (!hisobId) return
    setXatchopYuklanmoqda(true)
    try {
      const res = await ilovaFetch('/api/ilova/kurs/audio/xatchop')
      const data = await res.json().catch(() => ({}))
      if (res.ok && Array.isArray(data.xatchoplar)) {
        setXatchoplar(data.xatchoplar)
      }
    } catch {
    } finally {
      setXatchopYuklanmoqda(false)
    }
  }, [hisobId])

  useEffect(() => {
    if (joy && hisobId) {
      xatchoplarniYukla()
    }
  }, [joy, hisobId, xatchoplarniYukla])

  const kitoblar = useMemo(() => {
    const korilgan = new Map()
    for (const a of audiolar) {
      const nom = String(a?.kursNomi || '').trim()
      if (!nom) continue
      const kalit = String(a?.haqiqiyKursId || nom)
      const t = mahalliyTinglash[a.id] ?? a.tinglash
      const ovoz = bobOvoziniTop(a, tanlanganDiktor)
      const dur = audioAniqDavomiylik(a, ovoz, t)
      if (!korilgan.has(kalit)) {
        korilgan.set(kalit, {
          id: kalit,
          nomi: nom,
          qisqaNom: qisqaKitobNomi(nom),
          jamiBob: 0,
          tinglanganBob: 0,
          jamiSoniya: 0,
        })
      }
      const g = korilgan.get(kalit)
      g.jamiBob += 1
      if (t?.tinglandi) g.tinglanganBob += 1
      g.jamiSoniya += dur
    }
    return [...korilgan.values()]
  }, [audiolar, mahalliyTinglash, tanlanganDiktor])

  const faolKitobFiltr = useMemo(() => {
    if (kitoblar.length <= 1) return ''
    if (tanlanganKitob && kitoblar.some((k) => k.id === tanlanganKitob)) return tanlanganKitob
    const birinchi = audiolar.find((a) => a.id === tanlanganId)
    const birinchiKalit = birinchi ? String(birinchi.haqiqiyKursId || birinchi.kursNomi || '') : ''
    if (birinchiKalit && kitoblar.some((k) => k.id === birinchiKalit)) return birinchiKalit
    return kitoblar[0]?.id || ''
  }, [kitoblar, tanlanganKitob, audiolar, tanlanganId])

  const kitobAudiolari = useMemo(
    () => (faolKitobFiltr ? audiolar.filter((a) => String(a?.haqiqiyKursId || a?.kursNomi || '') === faolKitobFiltr) : audiolar),
    [audiolar, faolKitobFiltr],
  )

  const korinadiganAudiolar = useMemo(() => {
    const q = qidiruv.trim().toLowerCase()
    const manba = q ? audiolar : kitobAudiolari
    return manba.filter((a) => {
      if (!q) return true
      const izlashMatni = `${a.darsRaqam || ''} ${a.nomi || ''} ${a.tavsif || ''} ${a.kursNomi || ''}`.toLowerCase()
      return izlashMatni.includes(q)
    })
  }, [audiolar, kitobAudiolari, qidiruv])

  const audioRef = useRef(null)
  const oxirgiSyncMsRef = useRef(0)
  const oxirgiHodisa = useRef(new Map())
  const kutilayotganNisbatRef = useRef(null)
  const kutilayotganSoniyaRef = useRef(null)
  const seekBajarildiRef = useRef(false)
  const oxirgiOynashMsRef = useRef(0)
  const oxirgiAudioVaqtRef = useRef(0)
  const sessiyaBoshlandiIdRef = useRef('')
  const yigilganDeltaRef = useRef(0)
  const qaytaUrinishRef = useRef(0)
  const unlockingRef = useRef(false)
  const playBosishlarRef = useRef([])
  const ovozEslatmaKorsatildiRef = useRef(false)
  const tezlikRef = useRef(tezlik)
  tezlikRef.current = tezlik
  const blobUrlRef = useRef(null)
  const manbaKeshRef = useRef(new Map())
  const yuklashTartibRef = useRef(0)
  const boblarBor = audiolar.length > 0

  const tanlangan = useMemo(
    () => audiolar.find((a) => a.id === tanlanganId) || audiolar[0] || null,
    [audiolar, tanlanganId],
  )
  const faolOvoz = useMemo(
    () => bobOvoziniTop(tanlangan, tanlanganDiktor),
    [tanlangan, tanlanganDiktor],
  )

  const bobXatchoplari = useMemo(
    () => (tanlangan ? xatchoplar.filter((x) => x.audioId === tanlangan.id) : []),
    [xatchoplar, tanlangan],
  )

  const muqovaMap = useMemo(() => {
    const m = new Map()
    for (const a of audiolar) {
      if (a?.id && a?.muqovaUrl) m.set(a.id, a.muqovaUrl)
    }
    return m
  }, [audiolar])

  const xatchopSoniMap = useMemo(() => {
    const m = new Map()
    for (const x of xatchoplar) {
      if (!x?.audioId) continue
      m.set(x.audioId, (m.get(x.audioId) || 0) + 1)
    }
    return m
  }, [xatchoplar])

  // Shu bobning barcha diktorlari uchun keshlangan URL lar (AudioDiktorSheet namunasi uchun)
  const joriyOvozManbalar = useMemo(() => {
    if (!tanlangan?.id) return {}
    const out = {}
    const hozir = Date.now()
    for (const o of tanlangan.ovozlar || []) {
      const rec = manbaKeshRef.current.get(`${tanlangan.id}:${o.diktorSlug}`)
      if (rec && hozir - rec.vaqt < 3 * 60 * 60 * 1000) {
        out[o.diktorSlug] = rec.url
      }
    }
    return out
  }, [tanlangan, diktorSheetOchiq, manbaUrl, keshVersiya])

  useEffect(() => {
    if (audiolar.length && !audiolar.some((a) => a.id === tanlanganId && !a.qulflangan)) {
      setTanlanganId(audiolar.find((a) => !a.qulflangan)?.id || audiolar[0].id)
    }
  }, [audiolar, tanlanganId])

  // Faol bob/diktor bo‘yicha aniq davomiylikni ko‘rsatish (Math.max tuzog‘isiz!)
  useEffect(() => {
    if (!tanlangan) return
    const saq = mahalliyTinglash[tanlangan.id] ?? tanlangan.tinglash
    const aniqJami = audioAniqDavomiylik(tanlangan, faolOvoz, saq)
    if (aniqJami > 0 && !oynalmoqda && !manbaUrl) {
      setJamiSoniya(aniqJami)
      const saqSoniya = Number(saq?.oxirgiSoniya) || 0
      const saqJami = Number(saq?.jamiSoniya) || aniqJami
      const oxirigaYaqin = saq?.tinglandi && saqSoniya >= Math.max(0, saqJami - TUGADI_QAYTA_CHEGARA_SONIYA)
      if (oxirigaYaqin) {
        setJoriySoniya(0)
      } else if (saq?.oxirgiDiktorSlug && faolOvoz?.diktorSlug && saq.oxirgiDiktorSlug !== faolOvoz.diktorSlug) {
        setJoriySoniya(proporsionalSoniya(saqSoniya, saqJami, aniqJami))
      } else {
        setJoriySoniya(Math.min(saqSoniya, aniqJami))
      }
    }
  }, [tanlangan, faolOvoz, mahalliyTinglash, oynalmoqda, manbaUrl])

  const progressYubor = useCallback(
    async (
      id,
      soniya,
      jami,
      { avtoHeartbeat = false, holatYangila = false, diktorSlug = null, keepalive = false, deltaSoniya = 0 } = {},
    ) => {
      if (!id) return
      const butunSoniya = Math.max(0, Math.floor(Number(soniya) || 0))
      const butunJami = Math.max(0, Math.floor(Number(jami) || 0))
      const butunDelta = Math.max(0, Math.min(butunJami > 0 ? Math.min(butunJami, 3600) : 3600, Math.floor(Number(deltaSoniya) || 0)))
      const hodisaVaqtiMs = Math.max(Date.now(), (oxirgiHodisa.current.get(id) || 0) + 1)
      oxirgiHodisa.current.set(id, hodisaVaqtiMs)

      const keshOldingi = AUDIO_VAQTINCHA_KESH.get(kesh + id)?.tinglash
      const taxminiyFoiz = butunJami > 0 ? Math.min(99, Math.round((butunSoniya / butunJami) * 100)) : (keshOldingi?.foiz || 0)
      const taxminiy = {
        ...(keshOldingi || {}),
        oxirgiSoniya: butunSoniya,
        ...(butunJami > 0 ? { jamiSoniya: butunJami, foiz: keshOldingi?.tinglandi ? 100 : taxminiyFoiz } : {}),
        ...(diktorSlug ? { oxirgiDiktorSlug: diktorSlug } : {}),
        oxirgiTinglanganAt: new Date(hodisaVaqtiMs).toISOString(),
      }
      AUDIO_VAQTINCHA_KESH.set(kesh + id, { tinglash: taxminiy, _saqlanganMs: hodisaVaqtiMs })
      setMahalliyTinglash((prev) => ({ ...prev, [id]: { ...(prev[id] || {}), ...taxminiy } }))
      onTinglashYangilandi?.(id, taxminiy)

      try {
        const res = await ilovaFetch('/api/ilova/kurs/audio', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            audioId: id,
            oxirgiSoniya: butunSoniya,
            jamiSoniya: butunJami,
            deltaSoniya: butunDelta,
            hodisaVaqtiMs,
            avtoHeartbeat,
            ...(diktorSlug ? { diktorSlug } : {}),
          }),
          timeoutMs: keepalive ? 5000 : 12000,
          keepalive,
        })
        const data = await res.json().catch(() => null)
        if (res.ok && data?.tinglash && oxirgiHodisa.current.get(id) === hodisaVaqtiMs) {
          AUDIO_VAQTINCHA_KESH.set(kesh + id, { tinglash: data.tinglash, _saqlanganMs: Date.now() })
          setMahalliyTinglash((prev) => ({ ...prev, [id]: data.tinglash }))
          onTinglashYangilandi?.(id, data.tinglash)
          if (data.xpBerildiHozir && data.berilganXp > 0) {
            toast.success(`Bob tinglandi! +${data.berilganXp} XP olindi 🏆`, { duration: 4500 })
            setReytingYangilaKalit((n) => n + 1)
            onXpOshdi?.()
            onHolatYangilandi?.()
          } else if (data.yangiTinglandi) {
            toast.success('Bob to‘liq tinglandi ✓')
            onHolatYangilandi?.()
          } else if (holatYangila) {
            onHolatYangilandi?.()
          }
        }
      } catch {}
    },
    [onHolatYangilandi, onXpOshdi, onTinglashYangilandi, kesh],
  )

  const navbatManba =
    faolKitobFiltr && kitobAudiolari.some((a) => a.id === tanlangan?.id)
      ? kitobAudiolari
      : audiolar
  const navbat = navbatManba.filter((a) => !a.qulflangan)
  const tartib = navbat.findIndex((a) => a.id === tanlangan?.id)
  const oldingi = navbat[tartib - 1]
  const keyingi = navbat[tartib + 1]

  const ijro = (el) => {
    setYuklanmoqda(true)
    setXatoMatn('')
    // Har doim haqiqiy ijroda ovozni kafolatli yoqamiz (mobil unlock poygasida muted qolib ketmasligi uchun)
    unlockingRef.current = false
    el.muted = false
    if (!Number.isFinite(el.volume) || el.volume <= 0) el.volume = 1
    setOvozOchiq(false)
    el.playbackRate = tezlikRef.current
    el.play()
      .then(() => {
        oxirgiOynashMsRef.current = Date.now()
      })
      .catch((err) => {
        if (err.name !== 'AbortError') setXatoMatn('Ovozni yoqish uchun qayta bosing')
      })
      .finally(() => setYuklanmoqda(false))
  }

  function deltaOlish() {
    const el = audioRef.current
    if (oxirgiOynashMsRef.current > 0 && el && (oynalmoqda || !el.paused || el.ended)) {
      const otgan = (Date.now() - oxirgiOynashMsRef.current) / 1000
      const joriyAudio = Number.isFinite(el.currentTime) ? el.currentTime : 0
      const audioSiljish = Math.max(0, joriyAudio - oxirgiAudioVaqtRef.current)
      // Qulflangan ekranda 5–20 daqiqa fonda eshitganda ham halol vaqtni yo‘qotmaslik uchun otgan <= 3600 ruxsat etiladi;
      // slayder bilan sakrashni esa audioSiljish <= otgan * rate + 3 sharti kesadi.
      if (otgan > 0 && otgan <= 3600) {
        const rate = Math.min(2, Math.max(0.8, Number(el.playbackRate) || tezlikRef.current || 1))
        const maxHalol = otgan * rate + 2
        const qoshimcha =
          audioSiljish > 0 && audioSiljish <= maxHalol + 2
            ? Math.min(audioSiljish, maxHalol)
            : otgan < 40
              ? otgan * rate
              : 0
        if (qoshimcha > 0) yigilganDeltaRef.current += qoshimcha
      }
      oxirgiOynashMsRef.current = Date.now()
      oxirgiAudioVaqtRef.current = joriyAudio
    }
    const butun = Math.floor(yigilganDeltaRef.current)
    yigilganDeltaRef.current = Math.max(0, yigilganDeltaRef.current - butun)
    return butun
  }

  function saqla(el, { keepalive = false } = {}) {
    if (!el?.getAttribute('src') || !tanlangan?.id || !seekBajarildiRef.current || el.currentTime < 1 || el.ended) return
    const delta = deltaOlish()
    progressYubor(tanlangan.id, el.currentTime, el.duration || jamiSoniya, {
      diktorSlug: faolOvoz?.diktorSlug || null,
      keepalive,
      deltaSoniya: delta,
    })
  }

  const saqlaRef = useRef(saqla)
  saqlaRef.current = saqla
  const ijroRef = useRef(ijro)
  ijroRef.current = ijro

  // Faol bob + uning barcha 6 diktor havolalarini va keyingi bobni fonda prefetch qilish
  useEffect(() => {
    const prefetchBob = (bob) => {
      if (!bob?.id || bob.qulflangan) return null
      const ovoz = bobOvoziniTop(bob, tanlanganDiktor)
      const diktorSlug = ovoz?.diktorSlug || ''
      const keshKalit = `${bob.id}:${diktorSlug}`
      const mavjud = manbaKeshRef.current.get(keshKalit)
      if (mavjud && Date.now() - mavjud.vaqt < 3 * 60 * 60 * 1000) return null
      const controller = new AbortController()
      const diktorQism = diktorSlug ? '&diktorSlug=' + encodeURIComponent(diktorSlug) : ''
      ilovaFetch('/api/ilova/kurs/audio?audioId=' + encodeURIComponent(bob.id) + diktorQism, {
        cache: 'no-store',
        timeoutMs: 10000,
        signal: controller.signal,
      })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          const hozir = Date.now()
          let yangilandi = false
          if (d?.success && typeof d.url === 'string' && d.url) {
            manbaKeshRef.current.set(keshKalit, { url: d.url, vaqt: hozir })
            yangilandi = true
          }
          if (d?.ovozManbalar && typeof d.ovozManbalar === 'object') {
            for (const [slug, url] of Object.entries(d.ovozManbalar)) {
              if (slug && typeof url === 'string' && url) {
                manbaKeshRef.current.set(`${bob.id}:${slug}`, { url, vaqt: hozir })
                yangilandi = true
              }
            }
          }
          if (yangilandi) setKeshVersiya((v) => v + 1)
        })
        .catch(() => {})
      return controller
    }

    const c1 = prefetchBob(tanlangan)
    const c2 = prefetchBob(keyingi)
    return () => {
      c1?.abort()
      c2?.abort()
    }
  }, [tanlangan?.id, tanlangan?.qulflangan, keyingi?.id, tanlanganDiktor])

  const bobniYuklash = useCallback(
    (
      a,
      {
        ovozOverride = null,
        saqlanganNisbat = null,
        maqsadSoniya = null,
        faqatYuklash = false,
        keshsiz = false,
        qaytaUrinishmi = false,
      } = {},
    ) => {
      const el = audioRef.current
      if (!a || !el) return
      if (a.qulflangan) {
        onTolovOch?.(kurs)
        return
      }
      const joriyDiktorSlug = tanlanganDiktorRef.current || tanlanganDiktor || faolOvoz?.diktorSlug || ''
      const ovoz = ovozOverride || bobOvoziniTop(a, joriyDiktorSlug)
      const diktorSlug = ovoz?.diktorSlug || ''
      if (diktorSlug && !tanlanganDiktorRef.current) {
        tanlanganDiktorRef.current = diktorSlug
        setTanlanganDiktor(diktorSlug)
        try {
          if (hisobId) localStorage.setItem(`jda_audio_diktor:${hisobId}`, diktorSlug)
        } catch {}
      }
      const keshKalit = `${a.id}:${diktorSlug}`
      const oflaynKey = oflaynKalit(a.id, diktorSlug)
      const diktorQism = diktorSlug ? '&diktorSlug=' + encodeURIComponent(diktorSlug) : ''
      const zaxiraUrl = '/api/ilova/kurs/audio?audioId=' + encodeURIComponent(a.id) + diktorQism + '&stream=1'

      if (keshsiz) manbaKeshRef.current.delete(keshKalit)
      const keshYozuv = keshsiz ? null : manbaKeshRef.current.get(keshKalit)
      const tayyorUrl = keshYozuv && Date.now() - keshYozuv.vaqt < 3 * 60 * 60 * 1000 ? keshYozuv.url : null
      const oflayndaBor = !keshsiz && oflaynKalitlar.has(oflaynKey)

      const manbaniQolla = (url, blobmi = false) => {
        if (blobUrlRef.current && blobUrlRef.current !== url) {
          try {
            URL.revokeObjectURL(blobUrlRef.current)
          } catch {}
          blobUrlRef.current = null
        }
        if (blobmi) blobUrlRef.current = url

        const yangiManba = url !== manbaUrl || el.getAttribute('src') !== url
        if (yangiManba) {
          if (saqlanganNisbat == null && maqsadSoniya == null) saqlaRef.current(el)
          setTanlanganId(a.id)
          const saq = mahalliyTinglash[a.id] ?? a.tinglash
          const yangiJami = audioAniqDavomiylik(a, ovoz, saq)

          seekBajarildiRef.current = false
          yigilganDeltaRef.current = 0
          oxirgiOynashMsRef.current = 0
          oxirgiAudioVaqtRef.current = 0
          sessiyaBoshlandiIdRef.current = ''
          if (!qaytaUrinishmi) qaytaUrinishRef.current = 0
          kutilayotganNisbatRef.current = saqlanganNisbat
          kutilayotganSoniyaRef.current = maqsadSoniya

          if (maqsadSoniya != null) {
            setJoriySoniya(Math.max(0, Math.floor(maqsadSoniya)))
          } else if (saqlanganNisbat != null) {
            setJoriySoniya(yangiJami > 0 ? Math.floor(yangiJami * saqlanganNisbat) : 0)
          } else {
            const saqSoniya = Number(saq?.oxirgiSoniya) || 0
            const saqJami = Number(saq?.jamiSoniya) || yangiJami
            const oxirigaYaqin = saq?.tinglandi && saqSoniya >= Math.max(0, saqJami - TUGADI_QAYTA_CHEGARA_SONIYA)
            if (oxirigaYaqin) {
              setJoriySoniya(0)
            } else if (saq?.oxirgiDiktorSlug && diktorSlug && saq.oxirgiDiktorSlug !== diktorSlug) {
              const pSoniya = proporsionalSoniya(saqSoniya, saqJami, yangiJami)
              kutilayotganSoniyaRef.current = pSoniya
              setJoriySoniya(pSoniya)
            } else {
              setJoriySoniya(Math.min(saqSoniya, yangiJami || saqSoniya))
            }
          }

          setJamiSoniya(yangiJami)
          oxirgiSyncMsRef.current = Date.now()
          setManbaUrl(url)
          onIjro(a.id)
          el.src = url
        } else if (maqsadSoniya != null) {
          const cheklangan = Math.max(0, Math.min(el.duration || jamiSoniya || maqsadSoniya, maqsadSoniya))
          try {
            el.currentTime = cheklangan
          } catch {}
          setJoriySoniya(Math.floor(cheklangan))
        } else if (el.error) {
          el.load()
        }

        if (!faqatYuklash) {
          ijroRef.current(el)
        } else {
          el.load()
        }
      }

      // 1) Agar oflayn keshda saqlangan bo‘lsa — to‘g‘ridan-to‘g‘ri lokal Blob dan chalish (internetsiz ham!)
      if (oflayndaBor) {
        const tartibId = ++yuklashTartibRef.current
        setYuklanmoqda(true)
        oflaynBlobUrlOl(hisobId, a.id, diktorSlug)
          .then((bUrl) => {
            if (tartibId !== yuklashTartibRef.current) {
              if (bUrl) {
                try { URL.revokeObjectURL(bUrl) } catch {}
              }
              return
            }
            if (bUrl) {
              manbaniQolla(bUrl, true)
            } else if (tayyorUrl) {
              manbaniQolla(tayyorUrl)
            } else {
              manbaniQolla(zaxiraUrl)
            }
          })
          .catch(() => {
            if (tartibId !== yuklashTartibRef.current) return
            manbaniQolla(tayyorUrl || zaxiraUrl)
          })
        return
      }

      // 2) Agar keshda imzolangan URL tayyor bo‘lsa — 100% sinxron ijro (iOS Safari da ham 1 bosishda!)
      if (tayyorUrl) {
        manbaniQolla(tayyorUrl)
        return
      }

      // 3) Keshda yo‘q bo‘lsa: mobil brauzerda user-gesture ni saqlab qolish uchun jim WAV bilan sinxron uyg‘otamiz (eski bobga ta’sir qilmasdan)
      if (!faqatYuklash && !el.getAttribute('src')) {
        unlockingRef.current = true
        try {
          el.muted = true
          el.src = SILENT_WAV_DATA_URI
          const unlock = el.play()
          const tugatUnlock = () => {
            if (el.getAttribute('src') === SILENT_WAV_DATA_URI) {
              el.pause()
            }
            el.muted = false
            unlockingRef.current = false
          }
          if (unlock && typeof unlock.then === 'function') {
            unlock.then(tugatUnlock).catch(tugatUnlock)
          } else {
            tugatUnlock()
          }
        } catch {
          el.muted = false
          unlockingRef.current = false
        }
      }

      const tartibId = ++yuklashTartibRef.current
      setYuklanmoqda(true)
      setXatoMatn('')
      ilovaFetch('/api/ilova/kurs/audio?audioId=' + encodeURIComponent(a.id) + diktorQism, {
        cache: 'no-store',
        timeoutMs: 12000,
      })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (tartibId !== yuklashTartibRef.current) return
          const hozir = Date.now()
          const url = d?.success && typeof d.url === 'string' && d.url ? d.url : zaxiraUrl
          if (d?.success && d.url) {
            manbaKeshRef.current.set(keshKalit, { url: d.url, vaqt: hozir })
          }
          if (d?.ovozManbalar && typeof d.ovozManbalar === 'object') {
            for (const [slug, sUrl] of Object.entries(d.ovozManbalar)) {
              if (slug && typeof sUrl === 'string' && sUrl) {
                manbaKeshRef.current.set(`${a.id}:${slug}`, { url: sUrl, vaqt: hozir })
              }
            }
          }
          setKeshVersiya((v) => v + 1)
          manbaniQolla(url)
        })
        .catch(() => {
          if (tartibId !== yuklashTartibRef.current) return
          manbaniQolla(zaxiraUrl)
        })
    },
    [kurs, hisobId, tanlanganDiktor, faolOvoz?.diktorSlug, oflaynKalitlar, manbaUrl, mahalliyTinglash, onIjro, onTolovOch, jamiSoniya],
  )

  // Bosh sahifadan «Davom etish ▶» bosilganda kerakli bobni darhol ochib chalish
  useEffect(() => {
    if (!tashqiBobTalab?.audioId) return
    const top = audiolar.find((a) => a.id === tashqiBobTalab.audioId && !a.qulflangan)
    onTashqiBobBajarildi?.()
    if (!top) return
    setIchkiTab('kitoblar')
    const kId = String(top.haqiqiyKursId || top.kursNomi || '')
    if (kitoblar.length > 1 && kId) setTanlanganKitob(kId)
    bobniYuklash(top)
  }, [tashqiBobTalab, audiolar, kitoblar.length, bobniYuklash, onTashqiBobBajarildi])

  function diktorniTanla(yangiSlug) {
    if (!yangiSlug || !tanlangan) return
    const toza = String(yangiSlug).trim().toLowerCase()
    const yangiOvoz = (tanlangan.ovozlar || []).find(
      (o) => String(o?.diktorSlug || '').trim().toLowerCase() === toza,
    )
    if (!yangiOvoz) return
    // Har doim global tanlangan diktorni sinxron va localStorage ga darhol muhrlaymiz — keyingi bobga o‘tganda ham saqlansin
    tanlanganDiktorRef.current = yangiOvoz.diktorSlug
    setTanlanganDiktor(yangiOvoz.diktorSlug)
    try {
      if (hisobId) localStorage.setItem(`jda_audio_diktor:${hisobId}`, yangiOvoz.diktorSlug)
    } catch {}
    if (faolOvoz?.diktorSlug === yangiOvoz.diktorSlug && manbaUrl) return
    const el = audioRef.current
    if (manbaUrl && el) {
      const dur = Number.isFinite(el.duration) && el.duration > 0 ? el.duration : jamiSoniya
      const cur = el.currentTime > 0 ? el.currentTime : joriySoniya
      const nisbat = dur > 0 ? Math.max(0, Math.min(0.98, cur / dur)) : 0
      const ediOynalmoqda = !el.paused
      bobniYuklash(tanlangan, {
        ovozOverride: yangiOvoz,
        saqlanganNisbat: nisbat,
        faqatYuklash: !ediOynalmoqda,
      })
    } else if (yangiOvoz.davomiylikSoniya > 0) {
      const eskiJami = jamiSoniya
      const yangiJami = yangiOvoz.davomiylikSoniya
      setJamiSoniya(yangiJami)
      setJoriySoniya(proporsionalSoniya(joriySoniya, eskiJami, yangiJami))
    }
    toast.success(`Diktor: ${yangiOvoz.diktorNomi}`, { duration: 1800 })
  }

  function sinfKartasiniTanla(kitobId) {
    setTanlanganKitob(kitobId)
    if (!oynalmoqda) {
      const filtrlangan = kitobId
        ? audiolar.filter((a) => String(a?.haqiqiyKursId || a?.kursNomi || '') === kitobId && !a.qulflangan)
        : audiolar.filter((a) => !a.qulflangan)
      if (filtrlangan.length > 0 && !filtrlangan.some((a) => a.id === tanlanganId)) {
        const birinchi =
          filtrlangan.find((a) => !(mahalliyTinglash[a.id] ?? a.tinglash)?.tinglandi) || filtrlangan[0]
        if (birinchi) {
          setTanlanganId(birinchi.id)
          setManbaUrl('')
        }
      }
    }
  }

  function yop() {
    yuklashTartibRef.current += 1
    const el = audioRef.current
    if (el) {
      saqla(el)
      el.pause()
      el.removeAttribute('src')
      el.load()
    }
    if (blobUrlRef.current) {
      try {
        URL.revokeObjectURL(blobUrlRef.current)
      } catch {}
      blobUrlRef.current = null
    }
    setOynalmoqda(false)
    setYuklanmoqda(false)
    setBuferlanmoqda(false)
    setManbaUrl('')
    setXatoMatn('')
    onIjro(null)
  }

  // Kerakli nuqtani belgilash (1 bosishda)
  async function nuqtaniBelgila() {
    if (!tanlangan?.id || xatchopSaqlanmoqda) return
    setXatchopSaqlanmoqda(true)
    const el = audioRef.current
    const soniya = Math.floor(el && el.getAttribute('src') ? el.currentTime : joriySoniya)
    const jami = Math.floor((el && Number.isFinite(el.duration) && el.duration > 0 ? el.duration : jamiSoniya) || 0)
    try {
      const res = await ilovaFetch('/api/ilova/kurs/audio/xatchop', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          audioId: tanlangan.id,
          soniya,
          jamiSoniya: jami,
          diktorSlug: faolOvoz?.diktorSlug || null,
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok || !data.xatchop) {
        toast.error(data.error || 'Nuqtani saqlab bo‘lmadi')
      } else {
        setXatchoplar((prev) =>
          prev.some((x) => x.id === data.xatchop.id) ? prev : [data.xatchop, ...prev],
        )
        setYangiXatchopEslatmaId(data.xatchop.id)
        setYangiXatchopMatn(data.xatchop.eslatma || '')
        setBobXatchopOchiq(true)
        toast.success(
          data.dublikat ? `Bu nuqta allaqachon belgilangan (${vaqtFormati(soniya)})` : `Nuqta belgilandi (${vaqtFormati(soniya)})`,
          { duration: 2200 },
        )
      }
    } catch {
      toast.error('Aloqa xatosi')
    } finally {
      setXatchopSaqlanmoqda(false)
    }
  }

  async function xatchopTahrirla(id, eslatma) {
    try {
      const res = await ilovaFetch('/api/ilova/kurs/audio/xatchop', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, eslatma }),
      })
      const data = await res.json().catch(() => ({}))
      if (res.ok && data.xatchop) {
        setXatchoplar((prev) => prev.map((x) => (x.id === id ? data.xatchop : x)))
        if (yangiXatchopEslatmaId === id) {
          setYangiXatchopEslatmaId('')
          setYangiXatchopMatn('')
        }
        toast.success('Eslatma saqlandi')
      }
    } catch {
      toast.error('Eslatmani saqlab bo‘lmadi')
    }
  }

  async function xatchopOchir(id) {
    try {
      const res = await ilovaFetch(`/api/ilova/kurs/audio/xatchop?id=${encodeURIComponent(id)}`, {
        method: 'DELETE',
      })
      if (res.ok) {
        setXatchoplar((prev) => prev.filter((x) => x.id !== id))
        if (yangiXatchopEslatmaId === id) setYangiXatchopEslatmaId('')
        toast.success('Belgilangan nuqta o‘chirildi')
      }
    } catch {
      toast.error('O‘chirib bo‘lmadi')
    }
  }

  function xatchopgaOt(x, maqsadSoniya) {
    const bob = audiolar.find((a) => a.id === x.audioId && !a.qulflangan)
    if (!bob) return
    setIchkiTab('kitoblar')
    const ovoz = bobOvoziniTop(bob, tanlanganDiktor)
    const bobJami = audioAniqDavomiylik(bob, ovoz, mahalliyTinglash[bob.id] ?? bob.tinglash)
    const aniqSoniya =
      bob.id === tanlangan?.id
        ? maqsadSoniya
        : x.ulush > 0 && bobJami > 0
          ? proporsionalSoniya(Math.round(x.ulush * 1000), 1000, bobJami)
          : x.soniya
    bobniYuklash(bob, { maqsadSoniya: aniqSoniya })
  }

  // Oflayn saqlash / o‘chirish (hisobId bo‘yicha ajratilgan + same-origin fallback)
  async function oflaynAlmashtir() {
    if (!tanlangan?.id || !oflaynMavjud || !hisobId || oflaynYuklashFoiz !== null) return
    const diktorSlug = faolOvoz?.diktorSlug || ''
    const kalit = `${tanlangan.id}:${diktorSlug}`
    const oflaynKey = oflaynKalit(tanlangan.id, diktorSlug)

    if (oflaynKalitlar.has(oflaynKey)) {
      await oflaynOchir(hisobId, tanlangan.id, diktorSlug)
      oflaynHolatiniYangila()
      toast.success('Oflayn keshdan o‘chirildi')
      return
    }

    setOflaynYuklashFoiz(1)
    try {
      const diktorQism = diktorSlug ? '&diktorSlug=' + encodeURIComponent(diktorSlug) : ''
      const fallbackUrl = '/api/ilova/kurs/audio?audioId=' + encodeURIComponent(tanlangan.id) + diktorQism + '&stream=1'
      let url = manbaKeshRef.current.get(kalit)?.url || ''
      if (!url) {
        const r = await ilovaFetch('/api/ilova/kurs/audio?audioId=' + encodeURIComponent(tanlangan.id) + diktorQism)
        const d = await r.json().catch(() => ({}))
        if (r.ok && d.url) url = d.url
      }
      await oflaynSaqla(hisobId, tanlangan.id, diktorSlug, url, fallbackUrl, (f) => setOflaynYuklashFoiz(f))
      oflaynHolatiniYangila()
      toast.success('Bob telefonga oflayn saqlandi ✓')
    } catch (err) {
      toast.error(err?.message || 'Oflayn saqlab bo‘lmadi')
    } finally {
      setOflaynYuklashFoiz(null)
    }
  }

  async function oflaynHammasiniOchir() {
    if (!hisobId || !oflaynMavjud) return
    await oflaynHammasiniTozala(hisobId)
    oflaynHolatiniYangila()
    toast.success('Oflayn audio kesh tozalandi')
  }

  const boshqaruv = useRef({})
  useEffect(() => {
    boshqaruv.current = {
      play: () => bobniYuklash(tanlangan),
      pause: () => audioRef.current?.pause(),
      nexttrack: () => keyingi && bobniYuklash(keyingi),
      previoustrack: () => oldingi && bobniYuklash(oldingi),
      seekbackward: (details) => siljit(-(Number(details?.seekOffset) || 15)),
      seekforward: (details) => siljit(Number(details?.seekOffset) || 15),
      seekto: (details) => {
        const el = audioRef.current
        if (!el || typeof details?.seekTime !== 'number') return
        const maxD = Number.isFinite(el.duration) && el.duration > 0 ? el.duration : jamiSoniya || 0
        const yangi = Math.max(0, Math.min(maxD || details.seekTime, details.seekTime))
        try {
          el.currentTime = yangi
          setJoriySoniya(Math.floor(yangi))
        } catch {}
      },
      stop: yop,
      saqla,
      tugmaPlayPause,
      siljit,
      modalOchiq: diktorSheetOchiq || pdfOchiq,
    }
  })

  // Sahifa yopilishi / fonga o‘tishida progress saqlash
  useEffect(() => {
    const el = audioRef.current
    if (!el) return
    const yoz = (keepalive = false) => boshqaruv.current.saqla?.(el, { keepalive })
    const yashirildi = () => {
      if (document.hidden && !el.paused) yoz(false)
    }
    const sahifaYopildi = () => yoz(true)
    document.addEventListener('visibilitychange', yashirildi)
    window.addEventListener('pagehide', sahifaYopildi)
    return () => {
      yuklashTartibRef.current += 1
      document.removeEventListener('visibilitychange', yashirildi)
      window.removeEventListener('pagehide', sahifaYopildi)
      yoz(true)
      el.pause()
      el.removeAttribute('src')
      el.load()
      if (blobUrlRef.current) {
        try {
          URL.revokeObjectURL(blobUrlRef.current)
        } catch {}
        blobUrlRef.current = null
      }
    }
  }, [boblarBor])

  // Desktop klaviatura qisqa tugmalari (Space, Chap/O‘ng, Yuqori/Past) — faqat joy o‘zgarganda 1 marta ulanadi
  useEffect(() => {
    if (!joy) return undefined
    const onKeyDown = (e) => {
      const tag = e.target?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || e.target?.isContentEditable) return
      if (boshqaruv.current.modalOchiq) return
      if (e.code === 'Space') {
        e.preventDefault()
        boshqaruv.current.tugmaPlayPause?.()
      } else if (e.code === 'ArrowLeft') {
        e.preventDefault()
        boshqaruv.current.siljit?.(-15)
      } else if (e.code === 'ArrowRight') {
        e.preventDefault()
        boshqaruv.current.siljit?.(15)
      } else if (e.code === 'ArrowUp' && audioRef.current) {
        e.preventDefault()
        audioRef.current.volume = Math.min(1, Number((audioRef.current.volume + 0.1).toFixed(2)))
      } else if (e.code === 'ArrowDown' && audioRef.current) {
        e.preventDefault()
        audioRef.current.volume = Math.max(0, Number((audioRef.current.volume - 0.1).toFixed(2)))
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [joy])

  useEffect(() => {
    if (faolBob || !manbaUrl) return
    yuklashTartibRef.current += 1
    const el = audioRef.current
    if (el) {
      el.pause()
      el.removeAttribute('src')
      el.load()
    }
    if (blobUrlRef.current) {
      try { URL.revokeObjectURL(blobUrlRef.current) } catch {}
      blobUrlRef.current = null
    }
    setManbaUrl('')
    setOynalmoqda(false)
    setYuklanmoqda(false)
    setBuferlanmoqda(false)
  }, [faolBob, manbaUrl])

  const bobNomi = tanlangan?.nomi
  const faolDiktorNomi = faolOvoz?.diktorNomi || ''
  const keyingiId = keyingi?.id
  const oldingiId = oldingi?.id
  const muqovaRasm =
    tanlangan?.muqovaUrl && muqovaXatoId !== tanlangan.id
      ? tanlangan.muqovaUrl
      : '/ilova/kurs/rasmlar/molekula-emerald.webp'

  // To‘liq Lock-screen / Bluetooth MediaSession (artwork + seekto + positionState)
  useEffect(() => {
    const media = navigator.mediaSession
    if (!media || !faolBob || !manbaUrl) return
    try {
      const absArt =
        muqovaRasm.startsWith('http')
          ? muqovaRasm
          : `${window.location.origin}${muqovaRasm}`
      media.metadata = new window.MediaMetadata({
        title: bobNomi,
        artist: faolDiktorNomi ? `JDA Kimyo · ${faolDiktorNomi}` : 'JDA Kimyo',
        album: tanlangan?.kursNomi || kurs.nomi,
        artwork: [
          { src: absArt, sizes: '512x512', type: absArt.endsWith('.png') ? 'image/png' : 'image/webp' },
          { src: `${window.location.origin}/ilova/kurs/icon-192.png`, sizes: '192x192', type: 'image/png' },
        ],
      })
    } catch {}
    const amallar = ['play', 'pause', 'stop', 'seekbackward', 'seekforward', 'seekto']
    if (keyingiId) amallar.push('nexttrack')
    if (oldingiId) amallar.push('previoustrack')
    for (const nom of amallar) {
      try {
        media.setActionHandler(nom, (details) => boshqaruv.current[nom]?.(details))
      } catch {}
    }
    return () => {
      for (const nom of amallar) {
        try {
          media.setActionHandler(nom, null)
        } catch {}
      }
      try {
        media.metadata = null
        media.playbackState = 'none'
      } catch {}
    }
  }, [faolBob, manbaUrl, bobNomi, faolDiktorNomi, tanlangan?.kursNomi, kurs.nomi, keyingiId, oldingiId, muqovaRasm])

  useEffect(() => {
    const media = navigator.mediaSession
    if (!faolBob || !media) return
    try {
      media.playbackState = oynalmoqda ? 'playing' : 'paused'
      if (typeof media.setPositionState === 'function' && jamiSoniya > 0) {
        media.setPositionState({
          duration: jamiSoniya,
          playbackRate: tezlik,
          position: Math.max(0, Math.min(jamiSoniya, joriySoniyaRef.current)),
        })
      }
    } catch {}
  }, [faolBob, oynalmoqda, jamiSoniya, posBucket, tezlik])

  useEffect(() => {
    if (audioRef.current) audioRef.current.playbackRate = tezlik
  }, [tezlik])

  const ovozniYoq = () => {
    const el = audioRef.current
    if (!el) return
    unlockingRef.current = false
    el.muted = false
    el.volume = 1
    setOvozOchiq(false)
    if (el.paused && el.getAttribute('src')) {
      ijro(el)
    }
  }

  const tugmaPlayPause = () => {
    const el = audioRef.current
    const hozir = Date.now()
    playBosishlarRef.current = playBosishlarRef.current.filter((t) => hozir - t < 10000)
    playBosishlarRef.current.push(hozir)
    if (playBosishlarRef.current.length >= 4 && !ovozEslatmaKorsatildiRef.current) {
      ovozEslatmaKorsatildiRef.current = true
      toast('Ovoz eshitilmayaptimi? Qurilma ovozini yoki brauzer tabidagi ovoz belgisini tekshiring', {
        id: 'audio-ovoz-eslatma',
        duration: 5000,
      })
    }
    if ((!manbaUrl || xatoMatn || el?.error) && tanlangan) {
      bobniYuklash(tanlangan)
      return
    }
    if (!el) return
    if (el.paused) {
      ijro(el)
    } else {
      el.pause()
    }
  }

  const siljit = (delta) => {
    const el = audioRef.current
    if (!el) return
    const maxD = Number.isFinite(el.duration) && el.duration > 0 ? el.duration : jamiSoniya || 99999
    const yangi = Math.max(0, Math.min(maxD, el.currentTime + delta))
    try {
      el.currentTime = yangi
    } catch {}
    oxirgiAudioVaqtRef.current = yangi
    setJoriySoniya(Math.floor(yangi))
    if (tanlangan && seekBajarildiRef.current) {
      oxirgiSyncMsRef.current = Date.now()
      progressYubor(tanlangan.id, yangi, el.duration || jamiSoniya, {
        diktorSlug: faolOvoz?.diktorSlug || null,
      })
    }
  }

  // Kutilayotgan boshlang‘ich seek ni xavfsiz qo‘llash (loadedmetadata + canplay fallback)
  const boshlangichSeekQolla = (el) => {
    if (!el || !tanlangan) return
    const dur = Number.isFinite(el.duration) && el.duration > 0 ? el.duration : jamiSoniya
    if (dur > 0) setJamiSoniya(Math.floor(dur))

    let maqsad = null
    if (kutilayotganSoniyaRef.current != null) {
      maqsad = Math.max(0, Math.min(dur > 0 ? Math.floor(dur) - 1 : kutilayotganSoniyaRef.current, kutilayotganSoniyaRef.current))
    } else if (kutilayotganNisbatRef.current != null && dur > 0) {
      maqsad = Math.max(0, Math.min(Math.floor(dur) - 1, Math.floor(dur * kutilayotganNisbatRef.current)))
    } else if (!seekBajarildiRef.current) {
      const saq = mahalliyTinglash[tanlangan.id] ?? tanlangan.tinglash
      const saqSoniya = Number(saq?.oxirgiSoniya) || 0
      const saqJami = Number(saq?.jamiSoniya) || dur
      const oxirigaYaqin = saq?.tinglandi && saqSoniya >= Math.max(0, saqJami - TUGADI_QAYTA_CHEGARA_SONIYA)
      if (saqSoniya > 0 && !oxirigaYaqin) {
        maqsad = dur > 0 ? Math.min(saqSoniya, Math.floor(dur) - 1) : saqSoniya
      }
    }

    if (maqsad != null && maqsad > 0) {
      try {
        el.currentTime = maqsad
        oxirgiAudioVaqtRef.current = maqsad
        setJoriySoniya(Math.floor(maqsad))
        if (Math.abs(el.currentTime - maqsad) <= 2) {
          kutilayotganSoniyaRef.current = null
          kutilayotganNisbatRef.current = null
          seekBajarildiRef.current = true
        }
      } catch {
        // iOS Safari da seekable hali bo‘sh bo‘lsa — onCanPlay da qayta urinamiz
      }
    } else {
      kutilayotganSoniyaRef.current = null
      kutilayotganNisbatRef.current = null
      seekBajarildiRef.current = true
      oxirgiAudioVaqtRef.current = el.currentTime || 0
    }
    el.playbackRate = tezlik
  }

  if (audiolar.length === 0) {
    return joy
      ? createPortal(
          <div className="space-y-3.5">
            <div className={shisha.bosh}>
              <KimyoIkon nom="audio" olcham={38} />
              <h3>Hozircha audio boblar yo‘q</h3>
              <p className="text-sm text-[var(--ilova-muted)]">
                Boblar joylangach, ularni shu yerda tinglashingiz mumkin.
              </p>
              {!kurs?.ochiq && sinovHuquqi && (
                <button
                  type="button"
                  onClick={() => onTolovOch?.(kurs)}
                  className="jda-bosish jda-oq-qolsin w-full min-h-[44px] rounded-xl bg-emerald-700 py-2.5 text-xs font-extrabold text-white"
                >
                  Bo‘limni ochish
                </button>
              )}
            </div>
          </div>,
          joy,
        )
      : null
  }

  const maxVaqt = Math.max(jamiSoniya, joriySoniya, 1)
  const korsatilganSoniya = surilayotganSoniya !== null ? surilayotganSoniya : joriySoniya
  const faolKeshKalit = tanlangan?.id ? oflaynKalit(tanlangan.id, faolOvoz?.diktorSlug) : ''
  const faolBobOflaynda = Boolean(faolKeshKalit && oflaynKalitlar.has(faolKeshKalit))

  const scrubberYakunla = (qiymat) => {
    const v = Number(qiymat)
    setSurilayotganSoniya(null)
    if (!Number.isFinite(v)) return
    setJoriySoniya(v)
    oxirgiAudioVaqtRef.current = v
    if (audioRef.current && audioRef.current.getAttribute('src')) {
      try {
        audioRef.current.currentTime = v
      } catch {}
    }
    if (tanlangan && seekBajarildiRef.current) {
      oxirgiSyncMsRef.current = Date.now()
      progressYubor(tanlangan.id, v, audioRef.current?.duration || jamiSoniya, {
        diktorSlug: faolOvoz?.diktorSlug || null,
      })
    }
  }

  return (
    <>
      <audio
        ref={audioRef}
        preload="none"
        controlsList="nodownload"
        onVolumeChange={(e) => {
          if (unlockingRef.current) return
          const el = e.currentTarget
          setOvozOchiq(Boolean(el.muted || el.volume === 0))
        }}
        onWaiting={() => setBuferlanmoqda(true)}
        onPlaying={(e) => {
          qaytaUrinishRef.current = 0
          setYuklanmoqda(false)
          setBuferlanmoqda(false)
          setOynalmoqda(true)
          setXatoMatn('')
          oxirgiOynashMsRef.current = Date.now()
          oxirgiAudioVaqtRef.current = e.currentTarget.currentTime || 0
          // Boshlanish vaqtini serverga 1 marta qayd etamiz — telefon qulflanib 10 daqiqa fonda eshitilganda
          // server aniq real vaqtni tasdiqlab halol XP bera olishi uchun.
          if (tanlangan?.id && seekBajarildiRef.current && sessiyaBoshlandiIdRef.current !== tanlangan.id) {
            sessiyaBoshlandiIdRef.current = tanlangan.id
            oxirgiSyncMsRef.current = Date.now()
            progressYubor(tanlangan.id, e.currentTarget.currentTime, e.currentTarget.duration || jamiSoniya, {
              avtoHeartbeat: true,
              diktorSlug: faolOvoz?.diktorSlug || null,
              deltaSoniya: 0,
            })
          }
        }}
        onCanPlay={(e) => {
          setYuklanmoqda(false)
          setBuferlanmoqda(false)
          setXatoMatn('')
          if (!seekBajarildiRef.current || kutilayotganSoniyaRef.current != null || kutilayotganNisbatRef.current != null) {
            boshlangichSeekQolla(e.currentTarget)
          }
        }}
        onError={(e) => {
          const el = e.currentTarget
          if (!el.getAttribute('src')) return
          if (tanlangan?.id) {
            manbaKeshRef.current.delete(`${tanlangan.id}:${faolOvoz?.diktorSlug || ''}`)
          }
          // 4 soatlik R2 imzolangan havola eskirgan bo‘lsa — foydalanuvchiga xato ko‘rsatmasdan 1 marta avtomatik yangilaymiz
          if (tanlangan && qaytaUrinishRef.current < 1) {
            qaytaUrinishRef.current += 1
            const saqlashSoniya = el.currentTime > 1 ? Math.floor(el.currentTime) : joriySoniya
            bobniYuklash(tanlangan, { keshsiz: true, maqsadSoniya: saqlashSoniya, qaytaUrinishmi: true })
            return
          }
          setYuklanmoqda(false)
          setBuferlanmoqda(false)
          setOynalmoqda(false)
          setXatoMatn('Audio faylni ijro etib bo‘lmadi')
        }}
        onLoadedMetadata={(e) => {
          boshlangichSeekQolla(e.currentTarget)
        }}
        onPlay={(e) => {
          if (unlockingRef.current) return
          setOynalmoqda(true)
          oxirgiOynashMsRef.current = Date.now()
          oxirgiAudioVaqtRef.current = e.currentTarget.currentTime || 0
        }}
        onPause={(e) => {
          if (unlockingRef.current) return
          const el = e.currentTarget
          if (!el.paused || !el.getAttribute('src') || el.getAttribute('src') === SILENT_WAV_DATA_URI || el.ended) return
          const delta = deltaOlish()
          oxirgiOynashMsRef.current = 0
          setOynalmoqda(false)
          setBuferlanmoqda(false)
          if (!seekBajarildiRef.current || !tanlangan) return
          oxirgiSyncMsRef.current = Date.now()
          // Pauzada og‘ir /holat qayta yuklamaymiz — mahalliy kesh yangilanadi
          progressYubor(tanlangan.id, el.currentTime, el.duration || jamiSoniya, {
            avtoHeartbeat: false,
            holatYangila: false,
            diktorSlug: faolOvoz?.diktorSlug || null,
            deltaSoniya: delta,
          })
        }}
        onTimeUpdate={(e) => {
          const el = e.currentTarget
          if (!el.getAttribute('src') || !el.readyState || !tanlangan) return
          if (surilayotganSoniya === null) {
            setJoriySoniya(Math.floor(el.currentTime))
          }
          // Boshlang‘ich seek qo‘llanmasdan progress yubormaymiz (00:09 poygasining oldini olish)
          if (!seekBajarildiRef.current) return
          const now = Date.now()
          if (now - oxirgiSyncMsRef.current >= 9500) {
            oxirgiSyncMsRef.current = now
            const delta = deltaOlish()
            progressYubor(tanlangan.id, el.currentTime, el.duration || jamiSoniya, {
              avtoHeartbeat: true,
              diktorSlug: faolOvoz?.diktorSlug || null,
              deltaSoniya: delta,
            })
          }
        }}
        onEnded={(e) => {
          const delta = deltaOlish()
          oxirgiOynashMsRef.current = 0
          setOynalmoqda(false)
          setBuferlanmoqda(false)
          const d = e.currentTarget.duration || jamiSoniya
          oxirgiSyncMsRef.current = Date.now()
          if (tanlangan) {
            progressYubor(tanlangan.id, d, d, {
              diktorSlug: faolOvoz?.diktorSlug || null,
              deltaSoniya: delta,
            })
          }
          if (keyingi) bobniYuklash(keyingi)
        }}
      />

      {/* Bosh ekran va boshqa ekranlarda suzuvchi 3D Liquid Glass mini-pleyer */}
      {faolBob && !joy && (
        <aside data-audio-mini="" className={shisha.mini} aria-label="Audiokitob pleyeri">
          <div className={shisha.satr}>
            <span className={shisha.miniMuqova} aria-hidden="true">
              <img src={muqovaRasm} alt="" width="36" height="36" />
            </span>
            <button
              type="button"
              className={shisha.miniMatnBtn}
              disabled={!onAudioOchish}
              onClick={() => onAudioOchish?.()}
              aria-label={onAudioOchish ? 'To‘liq audio pleyerga qaytish' : 'Audio ijroda'}
              title={onAudioOchish ? 'To‘liq pleyerni ochish' : undefined}
            >
              <strong>{tanlangan.nomi}</strong>
              <small>
                {xatoMatn ||
                  (yuklanmoqda || buferlanmoqda
                    ? 'Yuklanmoqda…'
                    : (faolDiktorNomi ? `${faolOvoz.diktorNomi} · ` : '') +
                      vaqtFormati(joriySoniya) +
                      ' / ' +
                      vaqtFormati(jamiSoniya))}
              </small>
            </button>
            <button
              type="button"
              className={shisha.miniIjro}
              onClick={tugmaPlayPause}
              aria-label={oynalmoqda ? 'Pauza' : 'Tinglash'}
            >
              {yuklanmoqda || buferlanmoqda ? (
                <span className="h-4 w-4 rounded-full border-2 border-[#022a22] border-t-transparent animate-spin" />
              ) : (
                <Ikon nom={oynalmoqda ? 'pauza' : 'play'} olcham={18} />
              )}
            </button>
            <button
              type="button"
              aria-label="Keyingi bob"
              disabled={!keyingi}
              onClick={() => bobniYuklash(keyingi)}
            >
              <Ikon nom="ong" olcham={18} />
            </button>
            <button type="button" aria-label="Audiokitobni yopish" onClick={yop}>
              <Ikon nom="yopish" olcham={18} />
            </button>
            <div className={shisha.miniYolQobiq} aria-hidden="true">
              <div
                className={shisha.miniYol}
                style={{ width: Math.min(100, (joriySoniya / maxVaqt) * 100) + '%' }}
              />
            </div>
          </div>
        </aside>
      )}

      {joy &&
        createPortal(
          <div className={`${shisha.konteyner} space-y-5`} onContextMenu={(e) => e.preventDefault()}>
            {/* 3D Liquid Glass yuqori tablar */}
            <div className={shisha.tabBar} role="tablist" aria-label="Audio bo‘limlari">
              {[
                { id: 'kitoblar', nom: 'Kitoblar' },
                { id: 'xatchop', nom: xatchoplar.length > 0 ? `Belgilangan · ${xatchoplar.length}` : 'Belgilangan' },
                { id: 'reyting', nom: 'Reyting' },
              ].map((t) => {
                const aktiv = ichkiTab === t.id
                return (
                  <button
                    key={t.id}
                    type="button"
                    role="tab"
                    aria-selected={aktiv}
                    onClick={() => {
                      setIchkiTab(t.id)
                      if (t.id === 'xatchop') xatchoplarniYukla()
                      if (t.id === 'reyting') setReytingYangilaKalit((n) => n + 1)
                    }}
                    className={shisha.tabBtn}
                  >
                    {t.nom}
                  </button>
                )
              })}
            </div>

            {ichkiTab === 'reyting' ? (
              <AudioReytingBolimi
                yangilashKaliti={reytingYangilaKalit}
                onKitoblargaOt={() => setIchkiTab('kitoblar')}
                registerBackInterceptor={registerBackInterceptor}
                tema={tema}
              />
            ) : ichkiTab === 'xatchop' ? (
              <AudioXatchopBolimi
                xatchoplar={xatchoplar}
                yuklanmoqda={xatchopYuklanmoqda}
                joriyAudioId={tanlangan?.id || ''}
                joriyJamiSoniya={jamiSoniya}
                barchaKorinish
                muqovaMap={muqovaMap}
                onKitoblargaOt={() => setIchkiTab('kitoblar')}
                onOtishtir={xatchopgaOt}
                onTahrirla={xatchopTahrirla}
                onOchir={xatchopOchir}
              />
            ) : (
              <div className={shisha.sahifa}>
                {tanlangan && (
                  <div className={shisha.pleyer}>
                    <div className={shisha.hero}>
                      <div
                        className={`jda-oq-qolsin ${shisha.muqova}`}
                        data-toliq={tanlangan?.muqovaUrl && muqovaXatoId !== tanlangan.id ? 'true' : 'false'}
                        aria-hidden="true"
                      >
                        <div className={shisha.disk} data-oynalmoqda={oynalmoqda ? 'true' : 'false'} />
                        <img
                          src={muqovaRasm}
                          alt=""
                          width="220"
                          height="220"
                          onError={() => setMuqovaXatoId(tanlangan.id)}
                        />
                      </div>

                      <div className={shisha.sarlavhaBlok}>
                        <span className={shisha.metaChiziq}>
                          {kitoblar.length > 1 && tanlangan.kursNomi ? `${qisqaKitobNomi(tanlangan.kursNomi)} · ` : ''}
                          {tanlangan.darsRaqam > 0 ? `${tanlangan.darsRaqam}-bob` : 'Audiokitob'}
                        </span>
                        <h3>{tanlangan.nomi}</h3>

                        {faolOvoz && (
                          tanlangan.ovozlar.length > 1 ? (
                            <button
                              type="button"
                              onClick={() => setDiktorSheetOchiq(true)}
                              className={shisha.diktorChip}
                              aria-label="Diktor ovozini almashtirish"
                            >
                              <Ikon nom="mikrofon" olcham={15} />
                              <span>{faolOvoz.diktorNomi}</span>
                              <Ikon nom="past" olcham={14} />
                            </button>
                          ) : (
                            <span className={shisha.metaChiziq}>{faolOvoz.diktorNomi}</span>
                          )
                        )}
                      </div>
                    </div>

                    {/* Silliq vaqt slayderi */}
                    <div className={shisha.vaqt}>
                      <input
                        type="range"
                        min={0}
                        max={maxVaqt}
                        value={Math.min(korsatilganSoniya, maxVaqt)}
                        onChange={(e) => {
                          setSurilayotganSoniya(Number(e.target.value))
                        }}
                        onPointerDown={(e) => {
                          try { e.currentTarget.setPointerCapture(e.pointerId) } catch {}
                        }}
                        onPointerUp={(e) => scrubberYakunla(e.currentTarget.value)}
                        onPointerCancel={() => setSurilayotganSoniya(null)}
                        onTouchCancel={() => setSurilayotganSoniya(null)}
                        onBlur={() => setSurilayotganSoniya(null)}
                        onKeyUp={(e) => scrubberYakunla(e.currentTarget.value)}
                        aria-label="Audio vaqt chizig‘i"
                        className={shisha.chiziq}
                        style={{ '--tinglangan': `${Math.min(100, (korsatilganSoniya / maxVaqt) * 100)}%` }}
                      />
                      <div className={shisha.vaqtMatn}>
                        <span>{vaqtFormati(korsatilganSoniya)}</span>
                        <button
                          type="button"
                          onClick={() => setQolganVaqtKorsat((v) => !v)}
                          className="hover:text-[var(--ilova-text)] transition"
                          title="Qolgan vaqt / Jami vaqt"
                        >
                          {qolganVaqtKorsat
                            ? `-${vaqtFormati(Math.max(0, jamiSoniya - korsatilganSoniya))}`
                            : vaqtFormati(jamiSoniya)}
                        </button>
                      </div>
                    </div>

                    {/* Asosiy transport tugmalari */}
                    <div className={shisha.boshqaruv}>
                      <button
                        type="button"
                        aria-label="Oldingi bob"
                        disabled={!oldingi}
                        onClick={() => bobniYuklash(oldingi)}
                        className={shisha.almashtir}
                      >
                        <Ikon nom="chap" olcham={20} />
                      </button>
                      <button
                        type="button"
                        aria-label="15 soniya orqaga"
                        onClick={() => siljit(-15)}
                        className={shisha.siljit}
                      >
                        −15
                      </button>
                      <button
                        type="button"
                        disabled={yuklanmoqda}
                        onClick={tugmaPlayPause}
                        className={shisha.ijro}
                        aria-label={oynalmoqda ? 'Pauza' : 'Tinglash'}
                      >
                        {yuklanmoqda || buferlanmoqda ? (
                          <span className="h-6 w-6 rounded-full border-2 border-[#022a22] border-t-transparent animate-spin" />
                        ) : oynalmoqda ? (
                          <Ikon nom="pauza" olcham={28} />
                        ) : (
                          <Ikon nom="play" olcham={28} />
                        )}
                      </button>
                      <button
                        type="button"
                        aria-label="15 soniya oldinga"
                        onClick={() => siljit(15)}
                        className={shisha.siljit}
                      >
                        +15
                      </button>
                      <button
                        type="button"
                        aria-label="Keyingi bob"
                        disabled={!keyingi}
                        onClick={() => bobniYuklash(keyingi)}
                        className={shisha.almashtir}
                      >
                        <Ikon nom="ong" olcham={20} />
                      </button>
                    </div>

                    {/* Yagona, teng taqsimlangan toza harakatlar paneli */}
                    <div className={shisha.amalPanel}>
                      <button
                        type="button"
                        onClick={() => {
                          const idx = TEZLIKLAR.indexOf(tezlik)
                          setTezlik(TEZLIKLAR[(idx + 1) % TEZLIKLAR.length])
                        }}
                        className={shisha.amalTugma}
                        data-faol={tezlik !== 1 ? 'true' : undefined}
                        aria-label="Tinglash tezligini o‘zgartirish"
                      >
                        <span className={shisha.amalQiymat}>{tezlik}×</span>
                        <span>Tezlik</span>
                      </button>

                      <button
                        type="button"
                        disabled={xatchopSaqlanmoqda}
                        onClick={nuqtaniBelgila}
                        className={shisha.amalTugma}
                        data-faol={bobXatchoplari.length > 0 ? 'true' : undefined}
                        aria-label="Kerakli nuqtani belgilash"
                      >
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
                        </svg>
                        <span>{xatchopSaqlanmoqda ? '...' : 'Belgilash'}</span>
                      </button>

                      {oflaynMavjud && (
                        <button
                          type="button"
                          disabled={oflaynYuklashFoiz !== null}
                          onClick={oflaynAlmashtir}
                          className={shisha.amalTugma}
                          data-faol={faolBobOflaynda ? 'true' : undefined}
                          aria-label="Oflayn saqlash"
                        >
                          {faolBobOflaynda ? (
                            <Ikon nom="belgi" olcham={18} />
                          ) : (
                            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                              <polyline points="7 10 12 15 17 10" />
                              <line x1="12" y1="15" x2="12" y2="3" />
                            </svg>
                          )}
                          <span>
                            {oflaynYuklashFoiz !== null
                              ? `${oflaynYuklashFoiz}%`
                              : faolBobOflaynda
                                ? 'Saqlandi'
                                : 'Oflayn'}
                          </span>
                        </button>
                      )}

                      {tanlangan.pdfBor && (
                        <button
                          type="button"
                          onClick={() => setPdfOchiq(true)}
                          className={shisha.amalTugma}
                          aria-label="Bob matni PDF"
                        >
                          <Ikon nom="hujjat" olcham={18} />
                          <span>Matn</span>
                        </button>
                      )}
                    </div>

                    {/* Yangi belgilangan nuqta uchun 3D shisha eslatma satri */}
                    {yangiXatchopEslatmaId && (
                      <div className={shisha.qidiruvQuti} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 8px 6px 14px' }}>
                        <input
                          type="text"
                          value={yangiXatchopMatn}
                          onChange={(e) => setYangiXatchopMatn(e.target.value)}
                          maxLength={180}
                          placeholder="Eslatma yozing (ixtiyoriy)..."
                          className="flex-1 min-w-0 min-h-[44px] bg-transparent text-[16px] sm:text-sm text-[var(--ilova-text)] placeholder:text-[var(--ilova-muted)] focus:outline-none"
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' && yangiXatchopMatn.trim()) {
                              xatchopTahrirla(yangiXatchopEslatmaId, yangiXatchopMatn)
                            }
                          }}
                          autoFocus
                        />
                        <button
                          type="button"
                          onClick={() =>
                            yangiXatchopMatn.trim()
                              ? xatchopTahrirla(yangiXatchopEslatmaId, yangiXatchopMatn)
                              : setYangiXatchopEslatmaId('')
                          }
                          className="shrink-0 min-h-[44px] rounded-xl border border-emerald-400/40 bg-emerald-500/20 px-3.5 text-xs font-extrabold text-[var(--ilova-accent)]"
                        >
                          {yangiXatchopMatn.trim() ? 'Saqlash' : 'Tayyor'}
                        </button>
                      </div>
                    )}

                    {/* Shu bobdagi belgilangan nuqtalar (faqat mavjud bo‘lsa ko‘rinadi) */}
                    {bobXatchoplari.length > 0 && (
                      <div>
                        <button
                          type="button"
                          onClick={() => setBobXatchopOchiq((v) => !v)}
                          className={shisha.qidiruvQuti}
                          style={{
                            width: '100%',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            minHeight: 44,
                            padding: '11px 16px',
                            fontSize: '0.82rem',
                            fontWeight: 750,
                            color: 'var(--ilova-text)',
                            cursor: 'pointer',
                          }}
                        >
                          <span>Belgilangan nuqtalar ({bobXatchoplari.length})</span>
                          <Ikon nom={bobXatchopOchiq ? 'tepa' : 'past'} olcham={15} />
                        </button>
                        {bobXatchopOchiq && (
                          <div className="mt-2.5">
                            <AudioXatchopBolimi
                              xatchoplar={bobXatchoplari}
                              joriyAudioId={tanlangan.id}
                              joriyJamiSoniya={jamiSoniya}
                              onOtishtir={xatchopgaOt}
                              onTahrirla={xatchopTahrirla}
                              onOchir={xatchopOchir}
                            />
                          </div>
                        )}
                      </div>
                    )}

                    {ovozOchiq && (
                      <button
                        type="button"
                        onClick={ovozniYoq}
                        className="w-full flex items-center justify-center gap-2 rounded-2xl border border-amber-400/45 bg-amber-500/15 px-3.5 py-2.5 text-xs font-bold text-amber-200"
                      >
                        <Ikon nom="ovoz" olcham={15} />
                        <span>Ovoz o‘chiq — yoqish uchun bosing</span>
                      </button>
                    )}

                    {xatoMatn && (
                      <div className="flex items-center justify-between gap-2 rounded-2xl border border-rose-500/35 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-400">
                        <span>{xatoMatn}</span>
                        <button
                          type="button"
                          onClick={() => tanlangan && bobniYuklash(tanlangan, { keshsiz: true })}
                          className="font-bold underline shrink-0"
                        >
                          Qayta urinish
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {/* O‘ng / pastki ustun: 3D Liquid Glass 4-sinf tanlagichi + qidiruv + toza boblar ro‘yxati */}
                <div className={shisha.navbat}>
                  {kitoblar.length > 1 && (
                    <div className={shisha.sinfBar} role="group" aria-label="Sinf kitoblari">
                      {kitoblar.map((kitob) => {
                        const aktivFiltr = faolKitobFiltr === kitob.id && !qidiruv.trim()
                        return (
                          <button
                            key={kitob.id}
                            type="button"
                            aria-pressed={aktivFiltr}
                            onClick={() => {
                              setQidiruv('')
                              sinfKartasiniTanla(kitob.id)
                            }}
                            className={shisha.sinfBtn}
                          >
                            <div className="text-xs font-extrabold leading-tight">{kitob.qisqaNom}</div>
                            <div className="text-[11px] mt-0.5 opacity-75">{kitob.jamiBob} bob</div>
                          </button>
                        )
                      })}
                    </div>
                  )}

                  {/* 3D shisha qidiruv satri */}
                  <div className={shisha.qidiruvQuti}>
                    <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--ilova-muted)]">
                      <Ikon nom="qidiruv" olcham={16} />
                    </span>
                    <input
                      type="search"
                      value={qidiruv}
                      onChange={(e) => setQidiruv(e.target.value)}
                      placeholder="Mavzu qidirish..."
                      className="w-full min-h-[44px] bg-transparent pl-10 pr-4 text-[16px] sm:text-sm text-[var(--ilova-text)] placeholder:text-[var(--ilova-muted)] focus:outline-none"
                    />
                  </div>

                  {/* Spotify / Apple Books uslubidagi keng va toza boblar ro‘yxati */}
                  {korinadiganAudiolar.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-[var(--ilova-border)] p-8 text-center text-sm text-[var(--ilova-muted)]">
                      Mavzu topilmadi
                    </div>
                  ) : (
                    <div className="space-y-1">
                      {korinadiganAudiolar.map((a, idx) => {
                        const t = mahalliyTinglash[a.id] ?? a.tinglash
                        const aktiv = tanlangan?.id === a.id
                        const qatorOvoz = bobOvoziniTop(a, tanlanganDiktor)
                        const qatorDur = audioAniqDavomiylik(a, qatorOvoz, t)
                        const foiz = Number(t?.foiz) || 0
                        const jarayonda = !t?.tinglandi && foiz >= 3 && foiz < 100
                        const xatchopSoni = xatchopSoniMap.get(a.id) || 0

                        return (
                          <button
                            key={a.id}
                            type="button"
                            onClick={() => (aktiv && manbaUrl ? tugmaPlayPause() : bobniYuklash(a))}
                            aria-current={aktiv ? 'true' : undefined}
                            className={shisha.qator}
                          >
                            <div className="flex items-center gap-3.5 min-w-0">
                              <span
                                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-xs font-extrabold ${
                                  a.qulflangan
                                    ? 'bg-[var(--ilova-surface-soft)] text-[var(--ilova-muted)]'
                                    : t?.tinglandi
                                      ? 'bg-emerald-500/18 text-[var(--ilova-accent)]'
                                      : aktiv
                                        ? 'bg-emerald-500/20 text-[var(--ilova-accent)]'
                                        : 'bg-[var(--ilova-surface-soft)] text-[var(--ilova-muted)]'
                                }`}
                              >
                                {a.qulflangan ? (
                                  <Ikon nom="qulf" olcham={14} />
                                ) : aktiv && oynalmoqda ? (
                                  <span className={shisha.eq} aria-hidden="true">
                                    <i />
                                    <i />
                                    <i />
                                  </span>
                                ) : t?.tinglandi ? (
                                  <Ikon nom="belgi" olcham={15} />
                                ) : (
                                  a.darsRaqam || idx + 1
                                )}
                              </span>

                              <div className="min-w-0">
                                <div
                                  className={`text-sm font-bold leading-snug ${
                                    aktiv ? 'text-[var(--ilova-accent)]' : 'text-[var(--ilova-text)]'
                                  }`}
                                >
                                  {a.nomi}
                                </div>
                                <div className="text-xs text-[var(--ilova-muted)] mt-0.5 tabular-nums">
                                  {qidiruv.trim() && a.kursNomi ? `${qisqaKitobNomi(a.kursNomi)} · ` : ''}
                                  {a.qulflangan
                                    ? 'Yopiq'
                                    : qatorDur
                                      ? vaqtFormati(qatorDur)
                                      : 'Audio'}
                                  {jarayonda ? ` · ${foiz}%` : ''}
                                </div>
                              </div>
                            </div>

                            <div className="flex items-center gap-2 shrink-0 text-[var(--ilova-muted)]">
                              {xatchopSoni > 0 && (
                                <span
                                  className="inline-flex items-center gap-1 text-xs font-bold text-[var(--ilova-accent)]"
                                  title={`${xatchopSoni} ta belgilangan nuqta`}
                                >
                                  <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor">
                                    <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
                                  </svg>
                                  {xatchopSoni}
                                </span>
                              )}
                              {!a.qulflangan && (
                                <span
                                  className={`flex h-8 w-8 items-center justify-center rounded-full ${
                                    aktiv
                                      ? 'bg-emerald-500/20 text-[var(--ilova-accent)]'
                                      : 'text-[var(--ilova-muted)]'
                                  }`}
                                >
                                  <Ikon nom={aktiv && oynalmoqda ? 'pauza' : 'play'} olcham={14} />
                                </span>
                              )}
                            </div>
                          </button>
                        )
                      })}
                    </div>
                  )}

                  {oflaynMavjud && oflaynStat.soni > 0 && (
                    <div className="flex items-center justify-between px-2 pt-2 text-xs text-[var(--ilova-muted)]">
                      <span>
                        Oflayn: {oflaynStat.soni} bob · {Math.max(1, Math.round(oflaynStat.jamiBayt / 1024 / 1024))} MB
                      </span>
                      <button
                        type="button"
                        onClick={oflaynHammasiniOchir}
                        className="font-bold text-rose-400 hover:underline"
                      >
                        Tozalash
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* 6 ta diktor Bottom-Sheet oynasi + 10s namuna */}
            <AudioDiktorSheet
              ochiq={diktorSheetOchiq}
              onYopish={() => setDiktorSheetOchiq(false)}
              audioId={tanlangan?.id || ''}
              ovozlar={tanlangan?.ovozlar || []}
              faolSlug={faolOvoz?.diktorSlug || ''}
              ovozManbalar={joriyOvozManbalar}
              tema={tema}
              onTanla={diktorniTanla}
              onNamunaBoshlandi={() => {
                if (audioRef.current && !audioRef.current.paused) {
                  audioRef.current.pause()
                }
              }}
            />

            {/* O‘zimizning himoyalangan canvas PDF o‘quvchi (document.body ga portal, audio fonda chalingan holda!) */}
            {pdfOchiq && tanlangan?.pdfBor && typeof document !== 'undefined' &&
              createPortal(
                <div data-tema={tema} className="jda-ilova-qobiq">
                  <IlovaQollanmaPleyer
                    qollanma={{ nomi: tanlangan.nomi, betlarSoni: tanlangan.pdfBetlar || 1 }}
                    pdfStreamUrl={`/api/ilova/kurs/audio?audioId=${encodeURIComponent(tanlangan.id)}&pdf=1`}
                    faqatKorish
                    username={foydalanuvchiNomi}
                    userId={foydalanuvchiId}
                    onYopish={() => setPdfOchiq(false)}
                  />
                </div>,
                document.body,
              )}
          </div>,
          joy,
        )}
    </>
  )
}
