'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import dynamic from 'next/dynamic'
import shisha from './IlovaMasalaShishasi.module.css'
import toast from 'react-hot-toast'
import Ikon from '@/components/Ikon'
import { ilovaFetch } from '@/lib/ilova-fetch'
import IlovaMasalaNatijaKartasi from './IlovaMasalaNatijaKartasi'
import { IlovaMasalaOgohModal, IlovaMasalaQaytaModal, IlovaMasalaRasmYuklash } from './IlovaMasalaModallar'
import { MAX_RASM_SONI, rasmSiqVaTekshir, tarmoqXatoMatni } from './masalaRasmSiqish'

const IlovaQollanmaPleyer = dynamic(() => import('./IlovaQollanmaPleyer'), { ssr: false })
const IlovaKimyoVositalariModal = dynamic(() => import('./IlovaKimyoVositalariModal'), { ssr: false })

export default function IlovaMasalaBolimi({
  toplamId,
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
  const [vositaOchiq, setVositaOchiq] = useState(false)
  const [isDesktopLg, setIsDesktopLg] = useState(false)

  useEffect(() => {
    if (typeof window === 'undefined') return undefined
    const mq = window.matchMedia('(min-width: 1024px)')
    const yangila = () => setIsDesktopLg(mq.matches)
    yangila()
    mq.addEventListener?.('change', yangila)
    return () => mq.removeEventListener?.('change', yangila)
  }, [])

  // P-04: Escape & scroll lock boshqaruvi
  useEffect(() => {
    if (typeof document === 'undefined') return undefined
    const oldOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKey = (e) => {
      if (e.key !== 'Escape') return
      if (ogohlantirishRaqam != null) {
        if (!yechimOchilmoqda) setOgohlantirishRaqam(null)
      } else if (qaytaModal) {
        if (!qaytaBoshlanmoqda) setQaytaModal(false)
      }
      else if (!vositaOchiq && !tekshirilmoqda) onYopish?.()
    }
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = oldOverflow
      window.removeEventListener('keydown', onKey)
    }
  }, [ogohlantirishRaqam, yechimOchilmoqda, qaytaModal, qaytaBoshlanmoqda, vositaOchiq, tekshirilmoqda, onYopish])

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
    setToplam(null)
    setTopshiriq(null)
    setMasalalar([])
    setTanlanganRaqam(null)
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
      if (!res.ok || !data?.success) throw new Error(data.error || 'Masalalar to‘plamini yuklab bo‘lmadi')
      if (!toplamRef.current) {
        setIchkiTab(data.toplam?.pdfBor && !data.topshiriq ? 'masalalar' : 'tekshiruv')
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
      if (!toplamRef.current) setXato(matn)
      else toast.error(matn)
    } finally {
      setYuklanmoqda(false)
    }
  }, [toplamId])

  useEffect(() => {
    malumotYukla()
  }, [malumotYukla])

  const tanlanganMasala = useMemo(() => masalalar.find((m) => m.raqam === tanlanganRaqam) || null, [masalalar, tanlanganRaqam])
  const qolganXatolar = useMemo(() => masalalar.filter((m) => m.rang !== 'toliq_togri'), [masalalar])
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
    if (xaritaniYop) {
      setXaritaOchiq(false)
      setXatoRangiFiltr('barchasi')
    }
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
      if (dublikatSoni > 0) toast.error(`${dublikatSoni} ta bir xil rasm allaqachon ro‘yxatda bor`)
      if (yangilar.length > 0) setFayllar((oldingi) => [...oldingi, ...yangilar].slice(0, MAX_RASM_SONI))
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
      for (const item of fayllar) fd.append('files', item.fayl)
      const res = await ilovaFetch('/api/ilova/kurs/masala', { method: 'POST', body: fd, timeoutMs: 95000 })
      const data = await res.json().catch(() => ({}))
      if (res.status === 409) {
        setYuklashXato(data.error || 'Tekshiruv band. Bir ozdan keyin qayta urinib ko‘ring.')
        await malumotYukla()
        return
      }
      if (!res.ok || !data?.success) throw new Error(data.error || 'Daftarni tekshirib bo‘lmadi')
      for (const item of fayllar) if (item?.oldKorishUrl) URL.revokeObjectURL(item.oldKorishUrl)
      setFayllar([])
      if (Array.isArray(data.ogohlantirishlar) && data.ogohlantirishlar.length > 0) setOgohlantirishlar(data.ogohlantirishlar)
      toast.success(data.jami?.otdi ? 'To‘plam muvaffaqiyatli topshirildi ✓' : `Tekshiruv tugadi: ${data.jami?.yashilSoni || 0} ta yashil`)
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
      if (!res.ok || !data?.success) throw new Error(data.error || 'Daftar yechimini ochib bo‘lmadi')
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
      if (!res.ok || !data?.success) throw new Error(data.error || 'Qayta boshlashda xatolik')
      for (const item of fayllarRef.current) if (item?.oldKorishUrl) URL.revokeObjectURL(item.oldKorishUrl)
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
            {topshiriq?.holat === 'tekshirildi' && (
              <button
                type="button"
                disabled={tekshirilmoqda || qaytaBoshlanmoqda}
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
              onClick={() => setVositaOchiq(true)}
              title="Mendeleyev jadvali, eruvchanlik va kalkulyator"
              className="jda-bosish min-h-[44px] inline-flex items-center gap-1 rounded-xl border border-cyan-400/35 bg-cyan-500/10 px-3 py-1.5 text-xs font-bold text-cyan-200"
            >
              Jadval
            </button>
            <button
              type="button"
              onClick={onYopish}
              disabled={tekshirilmoqda}
              aria-label="Yopish"
              className="jda-bosish min-h-[44px] inline-flex items-center gap-1 rounded-xl border border-[var(--ilova-border)] bg-white/10 px-3 py-1.5 text-xs font-bold text-white"
            >
              <Ikon nom="yopish" olcham={14} />
              <span>Yopish</span>
            </button>
          </div>
        </div>
      </header>

      <div className={`${shisha.tablar} lg:hidden grid grid-cols-2 gap-1`}>
        <button
          type="button"
          aria-pressed={ichkiTab === 'masalalar'}
          onClick={() => setIchkiTab('masalalar')}
          className={`jda-bosish min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-extrabold transition ${
            ichkiTab === 'masalalar' ? 'bg-[var(--ilova-accent)] text-slate-950' : 'border border-[var(--ilova-border)] bg-white/5 text-slate-300'
          }`}
        >
          <Ikon nom="hujjat" olcham={14} />
          <span>Masalalar</span>
        </button>
        <button
          type="button"
          aria-pressed={ichkiTab === 'tekshiruv'}
          onClick={() => setIchkiTab('tekshiruv')}
          className={`jda-bosish min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-extrabold transition ${
            ichkiTab === 'tekshiruv' ? 'bg-[var(--ilova-accent)] text-slate-950' : 'border border-[var(--ilova-border)] bg-white/5 text-slate-300'
          }`}
        >
          <Ikon nom="kamera" olcham={14} />
          <span>Tekshiruv {topshiriq ? `(${topshiriq.yashilSoni}/${toplam?.masalaSoni || masalalar.length})` : ''}</span>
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
            <div className="rounded-2xl border border-rose-400/40 bg-rose-500/10 p-4 text-center space-y-2">
              <p className="text-xs font-bold text-rose-200">{xato}</p>
              <button
                type="button"
                onClick={malumotYukla}
                className="min-h-[44px] rounded-xl bg-white/10 px-4 py-2 text-xs font-bold text-white"
              >
                Qayta urinish
              </button>
            </div>
          ) : (
            <div className="lg:grid lg:grid-cols-12 lg:gap-5 lg:items-start">
              <div className={ichkiTab === 'masalalar' ? 'lg:col-span-6' : 'hidden lg:block lg:col-span-6'}>
                {toplam?.pdfBor && (ichkiTab === 'masalalar' || isDesktopLg) ? (
                  <IlovaQollanmaPleyer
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
                  xabar={maskotXabari}
                  faylInputRef={faylInputRef}
                  faylTanlash={faylTanlash}
                  yuklashXato={yuklashXato}
                  ogohlantirishlar={ogohlantirishlar}
                  fayllar={fayllar}
                  faylniOlibTashla={faylniOlibTashla}
                  rasmlarniTekshirtir={rasmlarniTekshirtir}
                />

                <IlovaMasalaNatijaKartasi
                  toplam={toplam} topshiriq={topshiriq} masalalar={masalalar}
                  tanlanganRaqam={tanlanganRaqam} tanlanganMasala={tanlanganMasala}
                  qolganXatolar={qolganXatolar} filtrlanganXatolar={filtrlanganXatolar}
                  joriyXatoIndeksi={joriyXatoIndeksi} xaritaOchiq={xaritaOchiq}
                  setXaritaOchiq={setXaritaOchiq} xatoRangiFiltr={xatoRangiFiltr}
                  setXatoRangiFiltr={setXatoRangiFiltr} masalaniTanla={masalaniTanla}
                  namunaKorsat={namunaKorsat} setNamunaKorsat={setNamunaKorsat}
                  yechimRasmXato={yechimRasmXato} setYechimRasmXato={setYechimRasmXato}
                  yechimRasmUrindi={yechimRasmUrindi} setYechimRasmUrindi={setYechimRasmUrindi}
                  setQaytaModal={setQaytaModal} setOgohlantirishRaqam={setOgohlantirishRaqam}
                  onVideoOch={onVideoOch} belgi={belgi}
                />
              </div>
            </div>
          )}
        </div>
      </div>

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
