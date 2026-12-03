'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import toast from 'react-hot-toast'
import Ikon from '@/components/Ikon'
import BoyitilganMatn from '@/components/BoyitilganMatn'
import { ilovaFetch } from '@/lib/ilova-fetch'
import { kimyoMatnniLatexga } from '@/lib/kimyo-matn-format'
import IlovaMaskot from './IlovaMaskot'
import IlovaQollanmaPleyer from './IlovaQollanmaPleyer'

const RANG_STIL = {
  toliq_togri: {
    nomi: 'To‘liq to‘g‘ri',
    qisqa: 'Yashil',
    nuqta: 'bg-emerald-400',
    katak: 'border-emerald-400/55 bg-emerald-500/20 text-emerald-100',
    aktiv: 'ring-2 ring-emerald-300 border-emerald-300 bg-emerald-500/35',
    badge: 'border-emerald-400/40 bg-emerald-500/15 text-emerald-200',
  },
  faqat_kalit: {
    nomi: 'Faqat kalit yozilgan',
    qisqa: 'Binafsha',
    nuqta: 'bg-violet-400',
    katak: 'border-violet-400/55 bg-violet-500/20 text-violet-100',
    aktiv: 'ring-2 ring-violet-300 border-violet-300 bg-violet-500/35',
    badge: 'border-violet-400/40 bg-violet-500/15 text-violet-200',
  },
  yechim_togri_kalit_xato: {
    nomi: 'Yechim to‘g‘ri, kalit xato',
    qisqa: 'Kulrang',
    nuqta: 'bg-slate-300',
    katak: 'border-slate-300/55 bg-slate-200/15 text-slate-100',
    aktiv: 'ring-2 ring-slate-200 border-white bg-slate-200/30',
    badge: 'border-slate-300/40 bg-slate-200/15 text-slate-100',
  },
  xato_yechilgan: {
    nomi: 'Xato yechilgan',
    qisqa: 'Sariq',
    nuqta: 'bg-amber-400',
    katak: 'border-amber-400/55 bg-amber-500/20 text-amber-100',
    aktiv: 'ring-2 ring-amber-300 border-amber-300 bg-amber-500/35',
    badge: 'border-amber-400/40 bg-amber-500/15 text-amber-200',
  },
  yechilmagan: {
    nomi: 'Yechilmagan',
    qisqa: 'Qizil',
    nuqta: 'bg-rose-500',
    katak: 'border-rose-400/50 bg-rose-500/15 text-rose-100',
    aktiv: 'ring-2 ring-rose-300 border-rose-300 bg-rose-500/30',
    badge: 'border-rose-400/40 bg-rose-500/15 text-rose-200',
  },
}

const MAX_RASM_SONI = 6
const MAX_KIRUVCHI_MB = 25
const MIN_RASM_OLCHAM = 200
const MAX_RASM_TOLIQ_OLCHAM = 1600

function tarmoqXatoMatni(e, standart = 'Internet aloqasini tekshirib qayta urinib ko‘ring.') {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return 'Internet aloqasi uzilgan. Tarmoqni yoqib qayta urinib ko‘ring — rasmlar saqlanib turibdi.'
  }
  const msg = String(e?.message || '')
  if (e?.name === 'AbortError' || /abort|timeout/i.test(msg)) {
    return 'Internet juda sekin yoki server javobi kechikdi. Qayta urinib ko‘ring — rasmlar saqlanib turibdi.'
  }
  if (/failed to fetch|networkerror|network request/i.test(msg)) {
    return 'Serverga ulanib bo‘lmadi. Internet barqarorlashgach qayta urinib ko‘ring.'
  }
  return msg || standart
}

async function faylXeshHisobla(fayl) {
  try {
    if (typeof crypto !== 'undefined' && crypto.subtle && typeof fayl.arrayBuffer === 'function') {
      const buf = await fayl.arrayBuffer()
      const digest = await crypto.subtle.digest('SHA-256', buf)
      return Array.from(new Uint8Array(digest))
        .slice(0, 12)
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('')
    }
  } catch {}
  return `${fayl.name}:${fayl.size}:${fayl.lastModified || 0}`
}

async function rasmSiqVaTekshir(aslFayl) {
  if (!aslFayl) throw new Error('Fayl tanlanmadi')
  const svgmi = /svg/i.test(aslFayl.type || '') || /\.svg$/i.test(aslFayl.name || '')
  const rasmFormatmi =
    !svgmi &&
    ((aslFayl.type && aslFayl.type.startsWith('image/')) ||
      /\.(jpe?g|png|webp|heic|heif)$/i.test(aslFayl.name || ''))
  if (!rasmFormatmi) {
    throw new Error(`${aslFayl.name}: faqat rasm (JPG, PNG, WEBP) qabul qilinadi.`)
  }
  if (aslFayl.size > MAX_KIRUVCHI_MB * 1024 * 1024) {
    throw new Error(`${aslFayl.name}: hajmi ${MAX_KIRUVCHI_MB} MB dan katta.`)
  }

  const rasmUrl = URL.createObjectURL(aslFayl)
  try {
    const img = await new Promise((resolve, reject) => {
      const el = new Image()
      el.onload = () => resolve(el)
      el.onerror = () => reject(new Error(`${aslFayl.name}: rasm buzilgan yoki formati qo‘llab-quvvatlanmaydi.`))
      el.src = rasmUrl
    })

    const w = img.naturalWidth || img.width || 0
    const h = img.naturalHeight || img.height || 0
    if (w < MIN_RASM_OLCHAM || h < MIN_RASM_OLCHAM) {
      throw new Error(`${aslFayl.name}: rasm juda kichik (${w}×${h}px) — aniq daftar sahifasini yuklang.`)
    }

    const kattaTomon = Math.max(w, h)
    const masshtab = kattaTomon > MAX_RASM_TOLIQ_OLCHAM ? MAX_RASM_TOLIQ_OLCHAM / kattaTomon : 1
    const yangiW = Math.max(1, Math.round(w * masshtab))
    const yangiH = Math.max(1, Math.round(h * masshtab))

    let yakuniyFayl = aslFayl
    const qaytaKodla = masshtab < 1 || aslFayl.size > 380 * 1024 || aslFayl.type !== 'image/jpeg'

    if (qaytaKodla && typeof document !== 'undefined') {
      const canvas = document.createElement('canvas')
      canvas.width = yangiW
      canvas.height = yangiH
      const ctx = canvas.getContext('2d')
      if (ctx) {
        ctx.fillStyle = '#ffffff'
        ctx.fillRect(0, 0, yangiW, yangiH)
        ctx.drawImage(img, 0, 0, yangiW, yangiH)
        const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.82))
        if (blob && blob.size > 1024 && (blob.size < aslFayl.size || aslFayl.type !== 'image/jpeg' || masshtab < 1)) {
          const tozaNom = (aslFayl.name || 'daftar.jpg').replace(/\.[^.]+$/, '') + '.jpg'
          yakuniyFayl = new File([blob], tozaNom, { type: 'image/jpeg', lastModified: Date.now() })
        }
      }
    }

    if (yakuniyFayl.size > 5.8 * 1024 * 1024) {
      throw new Error(`${aslFayl.name}: siqilgandan keyin ham 6 MB dan katta.`)
    }

    const barmoqIzi = await faylXeshHisobla(yakuniyFayl)
    const oldKorishUrl = URL.createObjectURL(yakuniyFayl)

    return {
      fayl: yakuniyFayl,
      nomi: aslFayl.name || yakuniyFayl.name,
      hajmKb: Math.max(1, Math.round(yakuniyFayl.size / 1024)),
      kenglik: yangiW,
      balandlik: yangiH,
      oldKorishUrl,
      barmoqIzi,
    }
  } catch (err) {
    URL.revokeObjectURL(rasmUrl)
    throw err
  } finally {
    URL.revokeObjectURL(rasmUrl)
  }
}

/**
 * O'quvchilar uchun masala yechish oynasi (2 ta toza bo'lim):
 * 1) Masalalar (himoyalangan yagona PDF ko'rish)
 * 2) Tekshiruv (6x5 rang matritsasi + ko'p sahifali daftar rasmini yuklash + namuna video / ogohlantirishli daftar yechimi)
 */
export default function IlovaMasalaBolimi({
  toplamId,
  username = '',
  userId = '',
  onYopish,
  onVideoOch,
  onHolatYangilandi,
}) {
  const [ichkiTab, setIchkiTab] = useState('tekshiruv') // masalalar | tekshiruv
  const [yuklanmoqda, setYuklanmoqda] = useState(true)
  const [xato, setXato] = useState('')
  const [toplam, setToplam] = useState(null)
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
  const [xatoRangiFiltr, setXatoRangiFiltr] = useState('barchasi')
  const [qaytaModal, setQaytaModal] = useState(false)
  const [qaytaBoshlanmoqda, setQaytaBoshlanmoqda] = useState(false)

  const faylInputRef = useRef(null)
  const fayllarRef = useRef(fayllar)
  fayllarRef.current = fayllar
  const toplamRef = useRef(toplam)
  toplamRef.current = toplam
  const inFlightRef = useRef(false)

  useEffect(() => {
    for (const item of fayllarRef.current) {
      if (item?.oldKorishUrl) URL.revokeObjectURL(item.oldKorishUrl)
    }
    setFayllar([])
    setYuklashXato('')
    setOgohlantirishlar([])
    setOgohlantirishRaqam(null)
    setNamunaKorsat(false)
    setYechimRasmXato(false)
    setXaritaOchiq(false)
    setXatoRangiFiltr('barchasi')
    setQaytaModal(false)
  }, [toplamId])

  useEffect(() => {
    return () => {
      for (const item of fayllarRef.current) {
        if (item?.oldKorishUrl) URL.revokeObjectURL(item.oldKorishUrl)
      }
    }
  }, [])

  const malumotYukla = useCallback(async () => {
    if (!toplamId) return
    if (!toplamRef.current) setYuklanmoqda(true)
    setXato('')
    try {
      const res = await ilovaFetch(`/api/ilova/kurs/masala?toplamId=${encodeURIComponent(toplamId)}`, {
        timeoutMs: 20000,
        retry: 2,
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok || !data?.success) {
        throw new Error(data.error || 'Masalalar to‘plamini yuklab bo‘lmadi')
      }
      setToplam(data.toplam)
      setTopshiriq(data.topshiriq || null)
      const royxat = Array.isArray(data.masalalar) ? data.masalalar : []
      setMasalalar(royxat)
      setTanlanganRaqam((oldingi) => {
        if (oldingi && royxat.some((m) => m.raqam === oldingi)) return oldingi
        const birinchiXato = royxat.find((m) => m.rang !== 'toliq_togri')
        return birinchiXato?.raqam || royxat[0]?.raqam || null
      })
    } catch (e) {
      const matn = tarmoqXatoMatni(e, 'Yuklashda xatolik yuz berdi')
      if (!toplamRef.current) {
        setXato(matn)
      } else {
        toast.error(matn)
      }
    } finally {
      setYuklanmoqda(false)
    }
  }, [toplamId])

  useEffect(() => {
    malumotYukla()
  }, [malumotYukla])

  const tanlanganMasala = useMemo(
    () => masalalar.find((m) => m.raqam === tanlanganRaqam) || null,
    [masalalar, tanlanganRaqam],
  )

  const qolganXatolar = useMemo(
    () => masalalar.filter((m) => m.rang !== 'toliq_togri'),
    [masalalar],
  )

  const filtrlanganXatolar = useMemo(() => {
    if (xatoRangiFiltr === 'barchasi') return qolganXatolar
    const mos = qolganXatolar.filter((m) => m.rang === xatoRangiFiltr)
    return mos.length > 0 ? mos : qolganXatolar
  }, [qolganXatolar, xatoRangiFiltr])

  const joriyXatoIndeksi = useMemo(
    () => filtrlanganXatolar.findIndex((m) => m.raqam === tanlanganRaqam),
    [filtrlanganXatolar, tanlanganRaqam],
  )

  const masalaniTanla = useCallback((raqam, { xaritaniYop = false } = {}) => {
    setTanlanganRaqam(raqam)
    setNamunaKorsat(false)
    setYechimRasmXato(false)
    if (xaritaniYop) setXaritaOchiq(false)
  }, [])

  const faylTanlash = async (e) => {
    const kiritilgan = Array.from(e.target.files || [])
    if (e.target) e.target.value = ''
    if (kiritilgan.length === 0) return

    setYuklashXato('')
    const qolganJoy = MAX_RASM_SONI - fayllarRef.current.length
    if (qolganJoy <= 0) {
      toast.error(`Bir yuklashda ko‘pi bilan ${MAX_RASM_SONI} ta sahifa tanlash mumkin`)
      return
    }
    if (kiritilgan.length > qolganJoy) {
      toast(`Faqat dastlabki ${qolganJoy} ta rasm qo‘shiladi (limit: ${MAX_RASM_SONI} ta)`, { duration: 3000 })
    }

    setSiqilmoqda(true)
    try {
      const mavjudHashlar = new Set(fayllarRef.current.map((x) => x.barmoqIzi))
      const yangilar = []
      let dublikatSoni = 0

      for (const rawFayl of kiritilgan.slice(0, qolganJoy)) {
        try {
          const tayyor = await rasmSiqVaTekshir(rawFayl)
          if (mavjudHashlar.has(tayyor.barmoqIzi)) {
            URL.revokeObjectURL(tayyor.oldKorishUrl)
            dublikatSoni += 1
            continue
          }
          mavjudHashlar.add(tayyor.barmoqIzi)
          yangilar.push(tayyor)
        } catch (err) {
          toast.error(err.message || `${rawFayl.name}: yaroqsiz rasm`, { duration: 4000 })
        }
      }

      if (dublikatSoni > 0) {
        toast.error(`${dublikatSoni} ta bir xil rasm allaqachon ro‘yxatda bor`)
      }
      if (yangilar.length > 0) {
        setFayllar((oldingi) => [...oldingi, ...yangilar].slice(0, MAX_RASM_SONI))
      }
    } finally {
      setSiqilmoqda(false)
    }
  }

  const faylniOlibTashla = (idx) => {
    setFayllar((oldingi) => {
      const nishon = oldingi[idx]
      if (nishon?.oldKorishUrl) URL.revokeObjectURL(nishon.oldKorishUrl)
      return oldingi.filter((_, i) => i !== idx)
    })
  }

  const rasmlarniTekshirtir = async () => {
    if (inFlightRef.current || tekshirilmoqda || siqilmoqda) return
    if (fayllar.length === 0) {
      toast.error('Avval daftar rasmini tanlang')
      return
    }
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      const xabar = 'Internet aloqasi uzilgan. Tarmoqni yoqib qayta urinib ko‘ring — tanlangan rasmlar saqlanib turibdi.'
      setYuklashXato(xabar)
      toast.error(xabar)
      return
    }

    inFlightRef.current = true
    setTekshirilmoqda(true)
    setYuklashXato('')
    setOgohlantirishlar([])

    try {
      const fd = new FormData()
      fd.append('toplamId', toplamId)
      for (const item of fayllar) {
        fd.append('files', item.fayl)
      }
      const res = await ilovaFetch('/api/ilova/kurs/masala', {
        method: 'POST',
        body: fd,
        timeoutMs: 95000,
      })
      const data = await res.json().catch(() => ({}))

      if (res.status === 409) {
        for (const item of fayllar) {
          if (item?.oldKorishUrl) URL.revokeObjectURL(item.oldKorishUrl)
        }
        setFayllar([])
        toast(data.error || 'Bu rasm(lar) avval tekshirilgan!', { duration: 4500 })
        await malumotYukla()
        onHolatYangilandi?.()
        return
      }

      if (!res.ok || !data?.success) {
        throw new Error(data.error || 'Daftarni tekshirib bo‘lmadi')
      }

      for (const item of fayllar) {
        if (item?.oldKorishUrl) URL.revokeObjectURL(item.oldKorishUrl)
      }
      setFayllar([])
      if (Array.isArray(data.ogohlantirishlar) && data.ogohlantirishlar.length > 0) {
        setOgohlantirishlar(data.ogohlantirishlar)
      }
      toast.success(
        data.jami?.otdi
          ? 'To‘plam muvaffaqiyatli topshirildi ✓'
          : `Tekshiruv tugadi: ${data.jami?.yashilSoni || 0} ta yashil`,
      )
      await malumotYukla()
      onHolatYangilandi?.()
    } catch (e) {
      const matn = tarmoqXatoMatni(e, 'Tekshirishda xatolik yuz berdi')
      setYuklashXato(matn)
      toast.error(matn, { duration: 4500 })
    } finally {
      inFlightRef.current = false
      setTekshirilmoqda(false)
    }
  }

  const daftarYechiminiOch = async (raqam) => {
    if (!raqam || yechimOchilmoqda) return
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      toast.error('Internet aloqasi uzilgan. Tarmoqni yoqib qayta urinib ko‘ring.')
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
        throw new Error(data.error || 'Daftar yechimini ochib bo‘lmadi')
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
      toast.error(tarmoqXatoMatni(e, 'Yechimni ochishda xatolik'))
    } finally {
      setYechimOchilmoqda(false)
    }
  }

  const qaytaYechishniBoshla = async () => {
    if (!toplamId || qaytaBoshlanmoqda) return
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      toast.error('Internet aloqasi uzilgan. Tarmoqni yoqib qayta urinib ko‘ring.')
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
        throw new Error(data.error || 'Qayta boshlashda xatolik')
      }
      for (const item of fayllarRef.current) {
        if (item?.oldKorishUrl) URL.revokeObjectURL(item.oldKorishUrl)
      }
      setFayllar([])
      setYuklashXato('')
      if (faylInputRef.current) faylInputRef.current.value = ''
      setQaytaModal(false)
      setXatoRangiFiltr('barchasi')
      setOgohlantirishlar([])
      toast.success('Qayta yechish boshlandi — yangi daftar rasmini yuklang!')
      await malumotYukla()
      onHolatYangilandi?.()
    } catch (e) {
      toast.error(tarmoqXatoMatni(e, 'Qayta boshlab bo‘lmadi'))
    } finally {
      setQaytaBoshlanmoqda(false)
    }
  }

  const maskotHolati = tekshirilmoqda
    ? 'tekshirish'
    : topshiriq?.otdi
      ? 'bayram'
      : topshiriq?.holat === 'tekshirildi'
        ? 'dalda'
        : 'salom'

  const maskotXabari = tekshirilmoqda
    ? 'Daftar rasmlarini diqqat bilan tekshiryapman...'
    : topshiriq?.otdi
      ? `Zo‘r natija! ${topshiriq.yashilSoni} ta masala to‘liq to‘g‘ri ✓`
      : topshiriq?.holat === 'tekshirildi'
        ? 'Xato chiqqan masalalarni ko‘rib, qolgan betlarni ham yuklang!'
        : 'Masalalarni daftarga ishlab, rasmlarini yuklang.'

  const belgi = username ? `@${username}${userId ? ` · #${userId}` : ''}` : 'JDA KIMYO'

  return (
    <div
      className="jda-ekran-kirish fixed inset-0 z-[90] flex flex-col bg-[#060a1c] text-slate-100"
      style={{ paddingTop: 'env(safe-area-inset-top)', paddingBottom: 'env(safe-area-inset-bottom)' }}
    >
      {/* Yuqori sarlavha */}
      <header className="border-b border-white/10 bg-[#0b122b] px-3.5 py-2.5">
        <div className="mx-auto max-w-7xl flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-[11px] font-bold uppercase tracking-wider text-cyan-300">
              {toplam?.darsRaqam > 0 ? `${toplam.darsRaqam}-dars` : 'Masala daftari'}
            </div>
            <h2 className="text-sm font-extrabold text-white truncate">
              {toplam?.nomi || 'Masalalar to‘plami'}
            </h2>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {topshiriq?.holat === 'tekshirildi' && (
              <button
                type="button"
                disabled={tekshirilmoqda || qaytaBoshlanmoqda}
                onClick={() => setQaytaModal(true)}
                className="jda-bosish inline-flex items-center gap-1 rounded-xl border border-amber-400/40 bg-amber-500/15 px-2.5 py-1.5 text-xs font-extrabold text-amber-200 disabled:opacity-50"
              >
                <Ikon nom="qayta" olcham={13} />
                <span className="hidden sm:inline">Qayta yechish</span>
                <span className="sm:hidden">Qayta</span>
              </button>
            )}
            <button
              type="button"
              onClick={onYopish}
              aria-label="Yopish"
              className="jda-bosish inline-flex items-center gap-1 rounded-xl border border-white/15 bg-white/10 px-2.5 py-1.5 text-xs font-bold text-white"
            >
              <Ikon nom="yopish" olcham={14} />
              <span>Yopish</span>
            </button>
          </div>
        </div>
      </header>

      {/* 2 ta asosiy ichki bo'lim (telefon uchun; kompyuterda yonma-yon ko'rinadi) */}
      <div className="lg:hidden grid grid-cols-2 gap-2 border-b border-white/10 bg-[#0a1026] px-3.5 py-2">
        <button
          type="button"
          onClick={() => setIchkiTab('masalalar')}
          className={`jda-bosish inline-flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-extrabold transition ${
            ichkiTab === 'masalalar'
              ? 'bg-cyan-500 text-slate-950 shadow-lg shadow-cyan-500/20'
              : 'border border-white/10 bg-white/5 text-slate-300'
          }`}
        >
          <Ikon nom="hujjat" olcham={14} />
          <span>Masalalar</span>
        </button>
        <button
          type="button"
          onClick={() => setIchkiTab('tekshiruv')}
          className={`jda-bosish inline-flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-extrabold transition ${
            ichkiTab === 'tekshiruv'
              ? 'bg-cyan-500 text-slate-950 shadow-lg shadow-cyan-500/20'
              : 'border border-white/10 bg-white/5 text-slate-300'
          }`}
        >
          <Ikon nom="kamera" olcham={14} />
          <span>
            Tekshiruv {topshiriq ? `(${topshiriq.yashilSoni}/${toplam?.masalaSoni || masalalar.length})` : ''}
          </span>
        </button>
      </div>

      {/* Asosiy kontent (telefonda 2 tab, kompyuterda PDF chapda + Tekshiruv o'ngda yonma-yon) */}
      <div className="jda-scroll flex-1 overflow-y-auto px-3.5 py-3">
        <div className="mx-auto max-w-7xl space-y-3">
          {yuklanmoqda && !toplam ? (
            <div className="py-16 text-center space-y-2">
              <div className="h-8 w-8 mx-auto rounded-full border-2 border-cyan-400 border-t-transparent animate-spin" />
              <p className="text-xs text-slate-300">To‘plam yuklanmoqda...</p>
            </div>
          ) : xato ? (
            <div className="rounded-2xl border border-rose-400/40 bg-rose-500/10 p-4 text-center space-y-2">
              <p className="text-xs font-bold text-rose-200">{xato}</p>
              <button
                type="button"
                onClick={malumotYukla}
                className="rounded-xl bg-white/10 px-3 py-1.5 text-xs font-bold text-white"
              >
                Qayta urinish
              </button>
            </div>
          ) : (
            <div className="lg:grid lg:grid-cols-12 lg:gap-5 lg:items-start">
              <div className={ichkiTab === 'masalalar' ? 'lg:col-span-6' : 'hidden lg:block lg:col-span-6'}>
                {toplam?.pdfBor ? (
                  <IlovaQollanmaPleyer
                    inline
                    faqatKorish
                    qollanma={{ nomi: toplam.nomi, betlarSoni: toplam.pdfBetlar || 1 }}
                    pdfStreamUrl={`/api/ilova/kurs/masala?toplamId=${encodeURIComponent(toplam.id)}&stream=1`}
                    username={username}
                    userId={userId}
                  />
                ) : (
                  <div className="rounded-2xl border border-dashed border-white/15 bg-white/[0.03] p-6 text-center space-y-1.5">
                    <p className="text-sm font-bold text-white">Masalalar PDF fayli hali yuklanmagan</p>
                    <p className="text-xs text-slate-400">Ustoz to‘plam PDF ini yuklagach shu yerda ko‘rinadi.</p>
                  </div>
                )}
              </div>

              <div className={ichkiTab === 'tekshiruv' ? 'lg:col-span-6 space-y-2.5' : 'hidden lg:block lg:col-span-6 space-y-2.5'}>
            {/* Yagona ixcham Maskot + Daftar rasmini yuklash paneli */}
            <div className="rounded-2xl border border-cyan-400/25 bg-[#0c1430] p-2.5 space-y-2">
              <div className="flex items-center justify-between gap-2.5">
                <div className="flex items-center gap-2.5 min-w-0">
                  <IlovaMaskot
                    holat={maskotHolati}
                    olcham={topshiriq?.holat === 'tekshirildi' ? 46 : 56}
                  />
                  <div className="min-w-0">
                    <div className="text-xs font-extrabold text-white leading-snug line-clamp-2">
                      {maskotXabari}
                    </div>
                    <div className="text-[10.5px] text-slate-400 truncate mt-0.5">
                      {MAX_RASM_SONI} tagacha bet · yashillar saqlanadi
                    </div>
                  </div>
                </div>
                <input
                  ref={faylInputRef}
                  type="file"
                  accept="image/*"
                  multiple
                  className="hidden"
                  onChange={faylTanlash}
                />
                <button
                  type="button"
                  disabled={tekshirilmoqda || siqilmoqda}
                  onClick={() => faylInputRef.current?.click()}
                  className="jda-bosish shrink-0 rounded-xl border border-cyan-400/45 bg-cyan-500/15 px-3 py-2 text-xs font-extrabold text-cyan-200 disabled:opacity-50"
                >
                  {siqilmoqda ? 'Tayyor...' : '+ Rasm'}
                </button>
              </div>

              {yuklashXato && (
                <div className="flex items-start gap-2 rounded-xl border border-rose-400/40 bg-rose-500/12 px-3 py-2 text-[11.5px] text-rose-100 leading-relaxed">
                  <Ikon nom="ogohlantirish" olcham={15} className="shrink-0 text-rose-300 mt-0.5" />
                  <span>{yuklashXato}</span>
                </div>
              )}

              {ogohlantirishlar.length > 0 && (
                <div className="rounded-xl border border-amber-400/35 bg-amber-500/10 px-3 py-2 text-[11px] text-amber-100 space-y-1">
                  {ogohlantirishlar.map((msg, idx) => (
                    <div key={idx}>• {msg}</div>
                  ))}
                </div>
              )}

              {fayllar.length > 0 && (
                <div className="space-y-2">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                    {fayllar.map((item, idx) => (
                      <div
                        key={item.barmoqIzi || `${item.nomi}-${idx}`}
                        className="flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-2 py-1.5 text-[11px] text-slate-200"
                      >
                        {item.oldKorishUrl && (
                          <img
                            src={item.oldKorishUrl}
                            alt={`${idx + 1}-bet`}
                            className="h-10 w-10 shrink-0 rounded-lg object-cover border border-white/10"
                          />
                        )}
                        <div className="min-w-0 flex-1">
                          <div className="font-bold text-white truncate">
                            {idx + 1}-bet · {item.nomi}
                          </div>
                          <div className="text-[10px] text-slate-400">
                            {item.hajmKb} KB · {item.kenglik}×{item.balandlik}
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={tekshirilmoqda}
                          onClick={() => faylniOlibTashla(idx)}
                          className="shrink-0 rounded-lg p-1.5 text-rose-300 disabled:opacity-40"
                          aria-label="Rasmni olib tashlash"
                        >
                          <Ikon nom="yopish" olcham={13} />
                        </button>
                      </div>
                    ))}
                  </div>
                  <button
                    type="button"
                    disabled={tekshirilmoqda || siqilmoqda}
                    onClick={rasmlarniTekshirtir}
                    className="jda-bosish w-full rounded-xl bg-gradient-to-r from-cyan-400 to-emerald-400 py-2.5 text-xs font-extrabold text-slate-950 disabled:opacity-50"
                  >
                    {tekshirilmoqda ? 'Tekshirilmoqda...' : `${fayllar.length} ta sahifani tekshirish`}
                  </button>
                </div>
              )}
            </div>

            {/* Yig'iladigan "Masalalar xaritasi" tugmasi (ochilmasa bo'sh ekranni egallamaydi) */}
            <div className="rounded-2xl border border-white/10 bg-[#0b122b] overflow-hidden">
              <button
                type="button"
                aria-expanded={xaritaOchiq}
                onClick={() => setXaritaOchiq((v) => !v)}
                className="jda-bosish w-full px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-left hover:bg-white/[0.03] transition"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <Ikon nom="jadval" olcham={15} className="text-cyan-300 shrink-0" />
                  <span className="text-xs font-extrabold text-white">Masalalar xaritasi</span>
                  <span className="text-[10.5px] text-slate-400">
                    ({topshiriq?.yashilSoni ?? 0}/{toplam?.masalaSoni || masalalar.length})
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <div className="flex items-center gap-1.5 text-[10.5px] font-bold text-slate-200">
                    {[
                      { key: 'toliq_togri', val: topshiriq?.yashilSoni ?? 0 },
                      { key: 'faqat_kalit', val: topshiriq?.binafshaSoni ?? 0 },
                      { key: 'yechim_togri_kalit_xato', val: topshiriq?.kulrangSoni ?? 0 },
                      { key: 'xato_yechilgan', val: topshiriq?.sariqSoni ?? 0 },
                      { key: 'yechilmagan', val: topshiriq?.qizilSoni ?? masalalar.length },
                    ].map((item) => (
                      <span key={item.key} className="inline-flex items-center gap-0.5 tabular-nums">
                        <span className={`h-2 w-2 rounded-full ${RANG_STIL[item.key].nuqta}`} />
                        {item.val}
                      </span>
                    ))}
                  </div>
                  <span className="rounded-lg border border-white/15 bg-white/5 px-2 py-0.5 text-[10.5px] font-bold text-cyan-200">
                    {xaritaOchiq ? 'Yig‘ish ▴' : 'Ochish ▾'}
                  </span>
                </div>
              </button>

              {xaritaOchiq && (
                <div className="border-t border-white/10 p-3 space-y-2.5">
                  <div className="flex items-center justify-between gap-2 text-[10.5px] text-slate-400">
                    <span>Masalani tanlang (bosganda tahlil ochiladi)</span>
                    <span>O‘tish: ≥ {toplam?.yashilMin ?? 26} yashil, ≤ {toplam?.binafshaMax ?? 4} binafsha</span>
                  </div>
                  <div className="grid grid-cols-5 gap-1.5 text-center">
                    {[
                      { key: 'toliq_togri', val: topshiriq?.yashilSoni ?? 0 },
                      { key: 'faqat_kalit', val: topshiriq?.binafshaSoni ?? 0 },
                      { key: 'yechim_togri_kalit_xato', val: topshiriq?.kulrangSoni ?? 0 },
                      { key: 'xato_yechilgan', val: topshiriq?.sariqSoni ?? 0 },
                      { key: 'yechilmagan', val: topshiriq?.qizilSoni ?? masalalar.length },
                    ].map((item) => {
                      const st = RANG_STIL[item.key]
                      return (
                        <div key={item.key} className="rounded-xl border border-white/10 bg-white/[0.03] px-1 py-1.5">
                          <div className="flex items-center justify-center gap-1 text-xs font-extrabold text-white">
                            <span className={`h-2 w-2 rounded-full ${st.nuqta}`} />
                            {item.val}
                          </div>
                          <div className="text-[9.5px] text-slate-400 mt-0.5 truncate">{st.qisqa}</div>
                        </div>
                      )
                    })}
                  </div>
                  <div className="grid grid-cols-5 sm:grid-cols-6 gap-1.5">
                    {masalalar.map((m) => {
                      const st = RANG_STIL[m.rang] || RANG_STIL.yechilmagan
                      const tanlangan = m.raqam === tanlanganRaqam
                      return (
                        <button
                          key={m.raqam}
                          type="button"
                          onClick={() => masalaniTanla(m.raqam, { xaritaniYop: true })}
                          className={`jda-bosish relative flex flex-col items-center justify-center rounded-xl border py-2 text-xs font-extrabold transition ${
                            tanlangan ? st.aktiv : st.katak
                          }`}
                        >
                          <span>{m.raqam}</span>
                          {m.raqamAlmashgan && (
                            <span className="absolute -top-1 -right-1 rounded-full bg-cyan-400 px-1 text-[8px] font-black text-slate-950">
                              ⇄
                            </span>
                          )}
                        </button>
                      )
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Bo'sh ekranda QOLGAN XATOLAR TAHLILI paneli */}
            {topshiriq?.holat !== 'tekshirildi' ? (
              <div className="rounded-2xl border border-dashed border-white/15 bg-[#0b122b]/70 px-3.5 py-2.5 text-[11.5px] text-slate-300">
                Daftar rasmini yuklang — tekshiruv tugagach qolgan xatolar tahlili shu bo‘sh ekranda chiqadi. Istasangiz yuqoridan <strong className="text-cyan-200">Masalalar xaritasi</strong> ni ochib ixtiyoriy masalani ko‘rishingiz mumkin.
              </div>
            ) : qolganXatolar.length === 0 ? (
              <div className="rounded-2xl border border-emerald-400/35 bg-emerald-500/10 p-4 text-center space-y-2.5">
                <div className="text-sm font-extrabold text-emerald-200">
                  Barcha masalalar Yashil holatda ✓
                </div>
                <p className="text-xs text-slate-300">
                  Xatolar qolmadi — istalgan masalani ko‘rish uchun «Masalalar xaritasi» ni oching yoki 0 dan qayta yeching.
                </p>
                <button
                  type="button"
                  onClick={() => setQaytaModal(true)}
                  className="jda-bosish inline-flex items-center gap-1.5 rounded-xl border border-amber-400/40 bg-amber-500/15 px-3.5 py-2 text-xs font-extrabold text-amber-200"
                >
                  <Ikon nom="qayta" olcham={13} /> Qayta yechish (natija yangilanadi)
                </button>
              </div>
            ) : (
              <div className="rounded-2xl border border-white/10 bg-[#0b122b] p-3 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="text-xs font-extrabold text-white">
                    Qolgan xatolar tahlili{' '}
                    <span className="text-amber-300">({qolganXatolar.length} ta)</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={filtrlanganXatolar.length <= 1}
                      onClick={() => {
                        const prevIdx =
                          joriyXatoIndeksi > 0 ? joriyXatoIndeksi - 1 : filtrlanganXatolar.length - 1
                        const nishon = filtrlanganXatolar[prevIdx]
                        if (nishon) masalaniTanla(nishon.raqam)
                      }}
                      className="jda-bosish rounded-lg border border-white/15 bg-white/5 px-2 py-1 text-[10.5px] font-bold text-slate-200 disabled:opacity-40"
                    >
                      ← Oldingi
                    </button>
                    <span className="text-[10.5px] font-bold text-slate-400 tabular-nums">
                      {joriyXatoIndeksi >= 0 ? joriyXatoIndeksi + 1 : 1}/{filtrlanganXatolar.length}
                    </span>
                    <button
                      type="button"
                      disabled={filtrlanganXatolar.length <= 1}
                      onClick={() => {
                        const nextIdx =
                          joriyXatoIndeksi >= 0 && joriyXatoIndeksi + 1 < filtrlanganXatolar.length
                            ? joriyXatoIndeksi + 1
                            : 0
                        const nishon = filtrlanganXatolar[nextIdx]
                        if (nishon) masalaniTanla(nishon.raqam)
                      }}
                      className="jda-bosish rounded-lg border border-white/15 bg-white/5 px-2 py-1 text-[10.5px] font-bold text-slate-200 disabled:opacity-40"
                    >
                      Keyingi →
                    </button>
                  </div>
                </div>

                {/* Xato rangi filtri + tezkor raqam chiplari */}
                <div className="flex flex-wrap gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      setXatoRangiFiltr('barchasi')
                      if (qolganXatolar[0] && qolganXatolar.every((m) => m.raqam !== tanlanganRaqam)) {
                        masalaniTanla(qolganXatolar[0].raqam)
                      }
                    }}
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold transition ${
                      xatoRangiFiltr === 'barchasi'
                        ? 'bg-cyan-400 text-slate-950'
                        : 'border border-white/10 bg-white/5 text-slate-300'
                    }`}
                  >
                    Barchasi ({qolganXatolar.length})
                  </button>
                  {['yechim_togri_kalit_xato', 'xato_yechilgan', 'faqat_kalit', 'yechilmagan'].map((k) => {
                    const soni = qolganXatolar.filter((m) => m.rang === k).length
                    if (soni === 0) return null
                    const st = RANG_STIL[k]
                    const faol = xatoRangiFiltr === k
                    return (
                      <button
                        key={k}
                        type="button"
                        onClick={() => {
                          setXatoRangiFiltr(k)
                          const birinchi = qolganXatolar.find((m) => m.rang === k)
                          if (birinchi) masalaniTanla(birinchi.raqam)
                        }}
                        className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold transition ${
                          faol ? 'bg-white text-slate-950' : 'border border-white/10 bg-white/5 text-slate-300'
                        }`}
                      >
                        <span className={`h-1.5 w-1.5 rounded-full ${st.nuqta}`} />
                        {st.qisqa} ({soni})
                      </button>
                    )
                  })}
                </div>

                <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto pt-0.5">
                  {filtrlanganXatolar.map((m) => {
                    const st = RANG_STIL[m.rang] || RANG_STIL.yechilmagan
                    const tanlangan = m.raqam === tanlanganRaqam
                    return (
                      <button
                        key={m.raqam}
                        type="button"
                        onClick={() => masalaniTanla(m.raqam)}
                        className={`jda-bosish inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-extrabold transition ${
                          tanlangan ? st.aktiv : st.katak
                        }`}
                      >
                        <span className={`h-1.5 w-1.5 rounded-full ${st.nuqta}`} />
                        <span>#{m.raqam}</span>
                      </button>
                    )
                  })}
                </div>
              </div>
            )}

            {/* Tanlangan masala tafsiloti (bo'sh ekranda keng tahlil) */}
            {tanlanganMasala && (
              <div
                key={`masala-${tanlanganMasala.raqam}`}
                className="jda-kartacha-kirish rounded-2xl border border-white/12 bg-[#0d1532] p-3.5 space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-base font-black text-white">{tanlanganMasala.raqam}-masala</span>
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[10.5px] font-bold ${
                          (RANG_STIL[tanlanganMasala.rang] || RANG_STIL.yechilmagan).badge
                        }`}
                      >
                        {(RANG_STIL[tanlanganMasala.rang] || RANG_STIL.yechilmagan).nomi}
                      </span>
                    </div>
                    {tanlanganMasala.raqamAlmashgan && (
                      <p className="text-[11px] text-cyan-300 mt-1">
                        Raqami biroz almashgan bo‘lsa ham, to‘g‘ri masala sifatida qabul qilindi ✓
                      </p>
                    )}
                  </div>
                  <span className="shrink-0 rounded-lg border border-white/10 bg-white/5 px-2 py-1 text-[10px] font-bold text-slate-300">
                    {tanlanganMasala.usulRaqami}-usul
                  </span>
                </div>

                {tanlanganMasala.oqilganYechim && (
                  <div className="rounded-xl border border-white/10 bg-black/25 px-3 py-2 text-xs [--v3-urgu:#67e8f9] [--v3-matn:#ffffff] [--v3-fon:#080d22] [--v3-chiziq:rgba(255,255,255,0.12)]">
                    <div className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                      Daftaringizdan o‘qilgan yechim:
                    </div>
                    <BoyitilganMatn matn={kimyoMatnniLatexga(tanlanganMasala.oqilganYechim)} />
                  </div>
                )}

                {tanlanganMasala.oqilganKalit && (
                  <div className="rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-xs [--v3-urgu:#67e8f9] [--v3-matn:#ffffff] [--v3-fon:#080d22] [--v3-chiziq:rgba(255,255,255,0.12)]">
                    <span className="text-slate-400">Javob: </span>
                    <span className="font-bold text-white inline-block">
                      <BoyitilganMatn
                        matn={kimyoMatnniLatexga(tanlanganMasala.oqilganKalit)}
                        className="inline-block [&_p]:inline space-y-0"
                      />
                    </span>
                  </div>
                )}

                {tanlanganMasala.maydaXato && (
                  <div className="rounded-xl border border-amber-400/35 bg-amber-500/10 px-3 py-2 text-xs text-amber-100 [--v3-urgu:#fde68a] [--v3-matn:#fffbeb] [--v3-fon:#080d22] [--v3-chiziq:rgba(251,191,36,0.25)]">
                    <span className="font-extrabold">Eslatma: </span>
                    <BoyitilganMatn
                      matn={kimyoMatnniLatexga(tanlanganMasala.maydaXato)}
                      className="inline [&_p]:inline space-y-0"
                    />
                  </div>
                )}

                {tanlanganMasala.tavsif && (
                  <div className="text-xs leading-relaxed text-slate-300 [--v3-urgu:#67e8f9] [--v3-matn:#ffffff] [--v3-fon:#080d22] [--v3-chiziq:rgba(255,255,255,0.12)]">
                    <BoyitilganMatn matn={kimyoMatnniLatexga(tanlanganMasala.tavsif)} />
                  </div>
                )}

                {/* Pastidagi 2 ta aniq tugma: Namuna videosi + Daftar yechimi */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      const nv = tanlanganMasala.namunaVideo
                      if (nv?.id && onVideoOch) {
                        onVideoOch(nv.id, {
                          startSec: nv.startSec ?? null,
                          endSec: nv.endSec ?? null,
                          usulNomi: nv.usulNomi || `${tanlanganMasala.usulRaqami}-usul`,
                          usulRaqami: tanlanganMasala.usulRaqami,
                        })
                      } else if (tanlanganMasala.namunaMasalasi) {
                        setNamunaKorsat((v) => !v)
                      } else {
                        toast('Bu usul uchun namuna video hali biriktirilmagan')
                      }
                    }}
                    className="jda-bosish inline-flex items-center justify-center gap-1.5 rounded-xl border border-cyan-400/40 bg-cyan-500/15 px-3 py-2.5 text-xs font-extrabold text-cyan-200"
                  >
                    <Ikon nom="play" olcham={14} />{' '}
                    {tanlanganMasala.namunaVideo?.startSec != null
                      ? `${tanlanganMasala.usulRaqami}-usul videosi (${Math.floor(tanlanganMasala.namunaVideo.startSec / 60)}:${String(Math.floor(tanlanganMasala.namunaVideo.startSec % 60)).padStart(2, '0')})`
                      : `${tanlanganMasala.usulRaqami}-usul namuna videosi`}
                  </button>

                  <button
                    type="button"
                    disabled={!tanlanganMasala.daftarYechimiBor}
                    onClick={() => {
                      if (!tanlanganMasala.daftarYechimiBor) return
                      if (!tanlanganMasala.yechimKorildi) {
                        setOgohlantirishRaqam(tanlanganMasala.raqam)
                      }
                    }}
                    className="jda-bosish inline-flex items-center justify-center gap-1.5 rounded-xl border border-amber-400/40 bg-amber-500/15 px-3 py-2.5 text-xs font-extrabold text-amber-200 disabled:opacity-40"
                  >
                    <Ikon nom="kitob" olcham={14} />
                    {tanlanganMasala.yechimKorildi
                      ? 'Daftar yechimi ochiq ↓'
                      : 'Daftar yechimi (so‘nggi chora)'}
                  </button>
                </div>

                {namunaKorsat && tanlanganMasala.namunaMasalasi && (
                  <div className="rounded-xl border border-cyan-400/30 bg-cyan-500/10 p-3 text-xs text-slate-100 [--v3-urgu:#67e8f9] [--v3-matn:#ffffff] [--v3-fon:#080d22] [--v3-chiziq:rgba(34,211,238,0.25)]">
                    <div className="font-extrabold text-cyan-200 mb-1">
                      O‘xshash namuna ({tanlanganMasala.usulRaqami}-usul):
                    </div>
                    <BoyitilganMatn matn={kimyoMatnniLatexga(tanlanganMasala.namunaMasalasi)} />
                  </div>
                )}

                {/* Faqat ogohlantirishdan keyin ko'rsatiladigan tayyor daftar yechimi */}
                {tanlanganMasala.yechimKorildi && (
                  <div className="rounded-xl border border-emerald-400/30 bg-emerald-500/10 p-3 space-y-2 [--v3-urgu:#6ee7b7] [--v3-matn:#ffffff] [--v3-fon:#080d22] [--v3-chiziq:rgba(52,211,153,0.25)]">
                    <div className="text-xs font-extrabold text-emerald-200">
                      {tanlanganMasala.raqam}-masalaning tayyor daftar yechimi
                    </div>
                    {tanlanganMasala.daftarYechimMatn && (
                      <div className="text-xs text-slate-100 leading-relaxed">
                        <BoyitilganMatn matn={kimyoMatnniLatexga(tanlanganMasala.daftarYechimMatn)} />
                      </div>
                    )}
                    {tanlanganMasala.daftarYechimRasmUrl && (
                      <div
                        onContextMenu={(e) => e.preventDefault()}
                        className="relative overflow-hidden rounded-xl border border-white/15 bg-black/40"
                      >
                        {yechimRasmXato ? (
                          <div className="p-4 text-center space-y-2">
                            <p className="text-[11px] text-rose-200">
                              Daftar yechimi rasmini yuklab bo‘lmadi (internet sekin bo‘lishi mumkin).
                            </p>
                            <button
                              type="button"
                              onClick={() => {
                                setYechimRasmXato(false)
                                setYechimRasmUrindi((c) => c + 1)
                              }}
                              className="rounded-lg bg-white/15 px-3 py-1 text-[11px] font-bold text-white"
                            >
                              Rasmni qayta yuklash
                            </button>
                          </div>
                        ) : (
                          <>
                            <img
                              key={`${tanlanganMasala.raqam}-${yechimRasmUrindi}`}
                              src={tanlanganMasala.daftarYechimRasmUrl}
                              alt={`${tanlanganMasala.raqam}-masala daftar yechimi`}
                              onError={() => setYechimRasmXato(true)}
                              className="w-full h-auto block select-none pointer-events-none"
                            />
                            <div className="pointer-events-none absolute inset-0 flex items-end justify-end p-2 opacity-20">
                              <span className="font-mono text-[10px] font-bold text-white">{belgi}</span>
                            </div>
                          </>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Daftar yechimi uchun ogohlantirish oynasi */}
      {ogohlantirishRaqam != null && (
        <div
          onClick={() => !yechimOchilmoqda && setOgohlantirishRaqam(null)}
          className="fixed inset-0 z-[95] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="jda-sheet-kirish jda-scroll w-full max-w-sm max-h-[90dvh] overflow-y-auto rounded-2xl border border-amber-400/40 bg-[#0b122b] p-4 space-y-3 shadow-2xl"
          >
            <div className="flex items-center gap-3">
              <IlovaMaskot holat="ogoh" olcham={68} kirishAnim />
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-amber-300">
                  <Ikon nom="ogohlantirish" olcham={16} />
                  <h3 className="text-sm font-black">Ogohlantirish</h3>
                </div>
                <p className="text-xs leading-relaxed text-slate-200 mt-1">
                  Avval <span className="font-bold text-cyan-300">{tanlanganMasala?.usulRaqami}-usul videosini</span> ko‘ring.{' '}
                  <span className="font-bold text-white">{ogohlantirishRaqam}-masala</span> yechimi faqat so‘nggi chora!
                </p>
              </div>
            </div>
            <div className="flex flex-col gap-2 pt-1">
              {tanlanganMasala?.namunaVideo?.id && onVideoOch && (
                <button
                  type="button"
                  onClick={() => {
                    const nv = tanlanganMasala.namunaVideo
                    setOgohlantirishRaqam(null)
                    onVideoOch(nv.id, {
                      startSec: nv.startSec ?? null,
                      endSec: nv.endSec ?? null,
                      usulNomi: nv.usulNomi || `${tanlanganMasala.usulRaqami}-usul`,
                      usulRaqami: tanlanganMasala.usulRaqami,
                    })
                  }}
                  className="jda-bosish inline-flex items-center justify-center gap-1.5 w-full rounded-xl border border-cyan-400/40 bg-cyan-500/15 py-2 text-xs font-extrabold text-cyan-200"
                >
                  <Ikon nom="play" olcham={13} /> Avval namuna videosini ko‘raman
                </button>
              )}
              <button
                type="button"
                disabled={yechimOchilmoqda}
                onClick={() => daftarYechiminiOch(ogohlantirishRaqam)}
                className="jda-bosish w-full rounded-xl bg-amber-400 py-2 text-xs font-extrabold text-slate-950 disabled:opacity-50"
              >
                {yechimOchilmoqda ? 'Ochilmoqda...' : 'Ha, daftar yechimini ko‘rish'}
              </button>
              <button
                type="button"
                disabled={yechimOchilmoqda}
                onClick={() => setOgohlantirishRaqam(null)}
                className="jda-bosish w-full rounded-xl border border-white/15 bg-white/5 py-2 text-xs font-bold text-slate-300"
              >
                Bekor qilish
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Qayta yechish tasdiqlash oynasi */}
      {qaytaModal && (
        <div
          onClick={() => !qaytaBoshlanmoqda && setQaytaModal(false)}
          className="fixed inset-0 z-[95] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="jda-sheet-kirish w-full max-w-sm rounded-2xl border border-amber-400/40 bg-[#0b122b] p-4 space-y-3 shadow-2xl"
          >
            <div className="flex items-center gap-3">
              <IlovaMaskot holat="ogoh" olcham={62} kirishAnim />
              <div className="min-w-0">
                <h3 className="text-sm font-black text-amber-300">Qayta yechishni boshlaysizmi?</h3>
                <p className="text-xs leading-relaxed text-slate-200 mt-1">
                  Oldingi urinish tozalanib 0 dan boshlanadi — yangi topshirgan daftaringiz shu mavzuning dars natijasini yangilaydi.
                </p>
              </div>
            </div>
            <div className="flex flex-col gap-2 pt-1">
              <button
                type="button"
                disabled={qaytaBoshlanmoqda}
                onClick={qaytaYechishniBoshla}
                className="jda-bosish w-full rounded-xl bg-amber-400 py-2.5 text-xs font-extrabold text-slate-950 disabled:opacity-50"
              >
                {qaytaBoshlanmoqda ? 'Tayyorlanmoqda...' : 'Ha, 0 dan qayta yechish'}
              </button>
              <button
                type="button"
                disabled={qaytaBoshlanmoqda}
                onClick={() => setQaytaModal(false)}
                className="jda-bosish w-full rounded-xl border border-white/15 bg-white/5 py-2 text-xs font-bold text-slate-300"
              >
                Bekor qilish
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
