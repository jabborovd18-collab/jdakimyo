'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Ikon from '@/components/Ikon'
import { sanaVaqt } from '@/lib/sana'
import {
  AdminBadge,
  AdminEmpty,
  AdminLoading,
  AdminModal,
  AdminPageHeader,
  AdminPagination,
  AdminPanel,
  AdminStatCard,
} from '@/components/admin/AdminUI'

const API = '/api/admin/nazorat'

function soniyaMatni(soniya) {
  if (soniya === null || soniya === undefined || Number.isNaN(Number(soniya))) return '—'
  const s = Math.max(0, Math.floor(Number(soniya)))
  const daq = Math.floor(s / 60)
  const qolgan = s % 60
  if (daq === 0) return `${qolgan} son`
  return `${daq} daq ${qolgan} son`
}

function foizMatni(foiz) {
  const son = Number(foiz) || 0
  return Number.isInteger(son) ? String(son) : son.toFixed(1).replace('.', ',')
}

function HolatBelgisi({ otdi, holat }) {
  if (holat === 'jarayonda') {
    return (
      <span
        className="inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold leading-tight"
        style={{
          borderColor: 'rgba(56, 189, 248, 0.45)',
          background: 'rgba(56, 189, 248, 0.14)',
          color: '#38bdf8',
        }}
      >
        <Ikon nom="vaqt" olcham={12} />
        <span>Jarayonda</span>
      </span>
    )
  }
  return (
    <span
      className="inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold leading-tight"
      style={
        otdi
          ? {
              borderColor: 'rgba(16, 185, 129, 0.45)',
              background: 'rgba(16, 185, 129, 0.14)',
              color: '#10b981',
            }
          : {
              borderColor: 'rgba(239, 68, 68, 0.45)',
              background: 'rgba(239, 68, 68, 0.14)',
              color: '#ef4444',
            }
      }
    >
      <Ikon nom={otdi ? 'belgi' : 'yopish'} olcham={12} />
      <span>{otdi ? 'O‘tdi' : 'O‘tmadi'}</span>
    </span>
  )
}

export default function NazoratBoshqaruvi() {
  const [data, setData] = useState(null)
  const [yuklanmoqda, setYuklanmoqda] = useState(true)
  const [xato, setXato] = useState('')
  const [xabar, setXabar] = useState('')

  const [aktivBolim, setAktivBolim] = useState('natijalar') // 'natijalar' | 'tahlil' | 'savollar'

  const [qidiruvMatn, setQidiruvMatn] = useState('')
  const [qidiruv, setQidiruv] = useState('')
  const [holatFiltr, setHolatFiltr] = useState('barchasi')
  const [saralash, setSaralash] = useState('yangi')
  const [noyob, setNoyob] = useState(false)
  const [dan, setDan] = useState('')
  const [gacha, setGacha] = useState('')
  const [sahifa, setSahifa] = useState(1)

  const [tanlanganId, setTanlanganId] = useState(null)
  const [tafsilot, setTafsilot] = useState(null)
  const [tafsilotYuklanmoqda, setTafsilotYuklanmoqda] = useState(false)
  const [tafsilotFiltr, setTafsilotFiltr] = useState('barchasi')

  const [ochirishNomzod, setOchirishNomzod] = useState(null) // { id, ism, familiya }
  const [tozalashOchiq, setTozalashOchiq] = useState(false)
  const [tozalashMatn, setTozalashMatn] = useState('')
  const [ochirishBand, setOchirishBand] = useState(false)

  const [csvYuklanmoqda, setCsvYuklanmoqda] = useState(false)

  const [nowMs, setNowMs] = useState(() => Date.now())

  const qidiruvTaymerRef = useRef(null)
  const xabarTaymerRef = useRef(null)
  const tafsilotAbortRef = useRef(null)

  const xabarKorsat = useCallback((matn) => {
    setXabar(matn)
    if (xabarTaymerRef.current) clearTimeout(xabarTaymerRef.current)
    xabarTaymerRef.current = setTimeout(() => setXabar(''), 3500)
  }, [])

  useEffect(() => {
    return () => {
      if (xabarTaymerRef.current) clearTimeout(xabarTaymerRef.current)
      if (tafsilotAbortRef.current) tafsilotAbortRef.current.abort()
    }
  }, [])

  useEffect(() => {
    if (holatFiltr !== 'jarayonda') return undefined
    setNowMs(Date.now())
    const id = setInterval(() => setNowMs(Date.now()), 15_000)
    return () => clearInterval(id)
  }, [holatFiltr])

  useEffect(() => {
    if (qidiruvTaymerRef.current) clearTimeout(qidiruvTaymerRef.current)
    qidiruvTaymerRef.current = setTimeout(() => {
      setSahifa(1)
      setQidiruv(qidiruvMatn.trim())
    }, 300)
    return () => clearTimeout(qidiruvTaymerRef.current)
  }, [qidiruvMatn])

  const sorovParametrlari = useCallback(
    (sahifaRaqam = sahifa) => {
      const p = new URLSearchParams()
      p.set('sahifa', String(sahifaRaqam))
      if (holatFiltr !== 'barchasi') p.set('holat', holatFiltr)
      if (saralash !== 'yangi') p.set('saralash', saralash)
      if (noyob && holatFiltr !== 'jarayonda') p.set('noyob', '1')
      if (qidiruv) p.set('qidiruv', qidiruv)
      if (dan) p.set('dan', dan)
      if (gacha) p.set('gacha', gacha)
      return p
    },
    [sahifa, holatFiltr, saralash, noyob, qidiruv, dan, gacha],
  )

  const yukla = useCallback(
    async (signal) => {
      setYuklanmoqda(true)
      setXato('')
      try {
        const res = await fetch(`${API}?${sorovParametrlari().toString()}`, { signal })
        const json = await res.json().catch(() => null)
        if (!res.ok) throw new Error(json?.error || 'Ma’lumotlarni yuklab bo‘lmadi.')
        setData(json)
      } catch (err) {
        if (!signal?.aborted) setXato(err.message)
      } finally {
        if (!signal?.aborted) setYuklanmoqda(false)
      }
    },
    [sorovParametrlari],
  )

  useEffect(() => {
    const ctrl = new AbortController()
    yukla(ctrl.signal)
    return () => ctrl.abort()
  }, [yukla])

  async function tafsilotniOch(id) {
    if (tafsilotAbortRef.current) tafsilotAbortRef.current.abort()
    const ctrl = new AbortController()
    tafsilotAbortRef.current = ctrl

    setTanlanganId(id)
    setTafsilot(null)
    setTafsilotFiltr('barchasi')
    setTafsilotYuklanmoqda(true)
    setXato('')
    try {
      const res = await fetch(`${API}?id=${encodeURIComponent(id)}`, { signal: ctrl.signal })
      const json = await res.json().catch(() => null)
      if (!res.ok) throw new Error(json?.error || 'Urinish tafsilotini ochib bo‘lmadi.')
      if (tafsilotAbortRef.current === ctrl) {
        setTafsilot(json)
      }
    } catch (err) {
      if (err?.name !== 'AbortError' && tafsilotAbortRef.current === ctrl) {
        setXato(err.message)
        setTanlanganId(null)
      }
    } finally {
      if (tafsilotAbortRef.current === ctrl) {
        setTafsilotYuklanmoqda(false)
      }
    }
  }

  async function bittaOchir() {
    if (!ochirishNomzod || ochirishBand) return
    setOchirishBand(true)
    setXato('')
    try {
      const res = await fetch(`${API}?id=${encodeURIComponent(ochirishNomzod.id)}`, {
        method: 'DELETE',
      })
      const json = await res.json().catch(() => null)
      if (!res.ok) throw new Error(json?.error || 'O‘chirib bo‘lmadi.')
      const ism = `${ochirishNomzod.ism} ${ochirishNomzod.familiya}`
      setOchirishNomzod(null)
      if (tanlanganId === ochirishNomzod.id) {
        setTanlanganId(null)
        setTafsilot(null)
      }
      xabarKorsat(`${ism} urinishi o‘chirildi.`)
      await yukla()
    } catch (err) {
      setXato(err.message)
    } finally {
      setOchirishBand(false)
    }
  }

  async function barchasiniTozala() {
    if (tozalashMatn.trim() !== 'TOZALASH' || ochirishBand) return
    setOchirishBand(true)
    setXato('')
    try {
      const res = await fetch(`${API}?hammasi=1`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tasdiq: 'TOZALASH' }),
      })
      const json = await res.json().catch(() => null)
      if (!res.ok) throw new Error(json?.error || 'Tozalab bo‘lmadi.')
      setTozalashOchiq(false)
      setTozalashMatn('')
      xabarKorsat(`Barcha urinishlar (${json?.ochirildi ?? 0} ta) o‘chirildi.`)
      if (sahifa === 1) {
        await yukla()
      } else {
        setSahifa(1)
      }
    } catch (err) {
      setXato(err.message)
    } finally {
      setOchirishBand(false)
    }
  }

  async function csvYuklabOl() {
    if (csvYuklanmoqda) return
    setCsvYuklanmoqda(true)
    setXato('')
    try {
      const p = sorovParametrlari(1)
      p.delete('sahifa')
      p.set('format', 'csv')
      const res = await fetch(`${API}?${p.toString()}`)
      if (!res.ok) {
        const json = await res.json().catch(() => null)
        throw new Error(json?.error || 'CSV faylini yuklab bo‘lmadi.')
      }
      const blob = await res.blob()
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = 'kimyo0dan-1-chorak-natijalar.csv'
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      URL.revokeObjectURL(url)
    } catch (err) {
      setXato(err.message)
    } finally {
      setCsvYuklanmoqda(false)
    }
  }

  async function testHavolasiniNusxala() {
    if (typeof window === 'undefined') return
    const manzil = new URL('/nazorat/kimyo0dan-1-chorak', window.location.origin).href
    try {
      await navigator.clipboard.writeText(manzil)
      xabarKorsat('O‘quvchi test havolasi nusxalandi.')
    } catch {
      xabarKorsat(manzil)
    }
  }

  async function otganlarRoyxatiniNusxala() {
    const royxat = data?.otganlarRoyxati || []
    if (royxat.length === 0) {
      xabarKorsat('Hozircha o‘tgan o‘quvchilar yo‘q.')
      return
    }
    const jamiSavol = data?.sozlamalar?.jamiSavollar ?? 30
    const matn = royxat
      .map((u, i) => `${i + 1}. ${u.ism} ${u.familiya} — ${u.ball}/${jamiSavol} (${foizMatni(u.foiz)}%)`)
      .join('\n')
    try {
      await navigator.clipboard.writeText(matn)
      xabarKorsat(`${royxat.length} ta o‘tgan o‘quvchi ro‘yxati nusxalandi.`)
    } catch {
      xabarKorsat('Brauzer nusxalashga ruxsat bermadi.')
    }
  }

  function filtrlarniTozala() {
    setQidiruvMatn('')
    setQidiruv('')
    setHolatFiltr('barchasi')
    setSaralash('yangi')
    setNoyob(false)
    setDan('')
    setGacha('')
    setSahifa(1)
  }

  const stat = data?.statistika
  const sozlama = data?.sozlamalar
  const filtrFaol = Boolean(
    qidiruvMatn || holatFiltr !== 'barchasi' || saralash !== 'yangi' || noyob || dan || gacha,
  )
  const boshlangichRaqam = ((data?.sahifa || 1) - 1) * (data?.hajm || 30)

  const tafsilotSavollar = useMemo(() => {
    const royxat = tafsilot?.savollar || []
    if (tafsilotFiltr === 'xato') return royxat.filter((s) => !s.togri)
    return royxat
  }, [tafsilot?.savollar, tafsilotFiltr])

  const maxTaqsimot = useMemo(() => {
    const arr = stat?.ballTaqsimoti || []
    return Math.max(1, ...arr.map((b) => b.soni || 0))
  }, [stat?.ballTaqsimoti])

  return (
    <div className="space-y-5 min-w-0">
      <AdminPageHeader
        title="1-chorak yakuniy nazorati"
        subtitle="Kimyo 0 dan (1–16-darslar) · 30 ta savol · 30 daqiqa · natijalar, tahlil va boshqaruv"
        ikon="tasdiq"
        badge={
          sozlama ? (
            <AdminBadge tone={sozlama.tgSozlangan ? 'success' : 'warning'}>
              {`O‘tish ≥ ${sozlama.otishMin}/${sozlama.jamiSavollar} · ${sozlama.vaqtLimitiDaqiqa ?? 30} daq · ${sozlama.tgSozlangan ? 'TG ulangan' : 'TG sozlanmagan'}`}
            </AdminBadge>
          ) : null
        }
        actions={
          <>
            <button
              type="button"
              onClick={testHavolasiniNusxala}
              className="v3-tugma text-xs py-2 px-3"
            >
              <Ikon nom="havola" olcham={14} />
              <span>Test havolasi</span>
            </button>
            <button
              type="button"
              onClick={otganlarRoyxatiniNusxala}
              className="v3-tugma text-xs py-2 px-3"
            >
              <Ikon nom="nusxa" olcham={14} />
              <span>O‘tganlar ({data?.otganlarRoyxati?.length ?? 0})</span>
            </button>
            <button
              type="button"
              disabled={csvYuklanmoqda}
              onClick={csvYuklabOl}
              className="v3-tugma-asosiy text-xs py-2 px-3.5 disabled:opacity-50"
            >
              <Ikon nom="fayl" olcham={14} />
              <span>{csvYuklanmoqda ? 'Yuklanmoqda…' : 'CSV eksport'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setTozalashMatn('')
                setTozalashOchiq(true)
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition cursor-pointer"
              style={{
                borderColor: 'rgba(239, 68, 68, 0.4)',
                background: 'rgba(239, 68, 68, 0.1)',
                color: '#fca5a5',
              }}
            >
              <Ikon nom="ochir" olcham={14} />
              <span>Tozalash</span>
            </button>
          </>
        }
      />

      {xato && (
        <div
          role="alert"
          className="rounded-2xl border p-3.5 text-sm flex items-center gap-2.5"
          style={{
            borderColor: 'rgba(239, 68, 68, 0.45)',
            background: 'rgba(239, 68, 68, 0.1)',
          }}
        >
          <Ikon nom="ogohlantirish" olcham={18} className="shrink-0 text-[#ef4444]" />
          <span className="min-w-0 break-words">{xato}</span>
        </div>
      )}

      {xabar && (
        <div
          role="status"
          className="rounded-2xl border border-[var(--v3-chiziq-2)] bg-[var(--v3-yuza)] px-4 py-2.5 text-xs font-semibold text-[var(--v3-urgu)]"
        >
          {xabar}
        </div>
      )}

      {/* ─── 5 TA STATISTIKA KARTASI ─── */}
      {stat && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <AdminStatCard
            label="Jami urinishlar"
            value={`${stat.jamiTopshirganlar} ta`}
            sub={`Noyob o‘quvchilar: ${stat.noyobOquvchilar ?? 0} ta`}
            ikon="odamlar"
            tone="info"
          />
          <AdminStatCard
            label="O‘tganlar"
            value={`${stat.otganlarSoni} (${foizMatni(stat.otganlarFoizi)}%)`}
            sub={`Noyob o‘tganlar: ${stat.noyobOtganlar ?? 0} ta`}
            ikon="tasdiq"
            tone="success"
          />
          <AdminStatCard
            label="O‘rtacha ball"
            value={`${foizMatni(stat.ortachaBall)}/${sozlama?.jamiSavollar ?? 30}`}
            sub={`O‘rtacha: ${foizMatni(stat.ortachaFoiz)}%`}
            ikon="grafik"
            tone="primary"
          />
          <AdminStatCard
            label="O‘rtacha vaqt"
            value={soniyaMatni(stat.ortachaVaqtSoniya)}
            sub={`Limit: ${sozlama?.vaqtLimitiDaqiqa ?? 30} daqiqa`}
            ikon="soat"
            tone="accent"
          />
          <AdminStatCard
            label="Hozir ishlayapti"
            value={`${stat.faolUrinishlarSoni ?? 0} ta`}
            sub="Tugallanmagan urinishlar"
            ikon="vaqt"
            tone="warning"
          />
        </div>
      )}

      {/* ─── ICHKI BO'LIMLAR ─── */}
      <div className="flex flex-wrap gap-2 border-b border-[var(--v3-chiziq)] pb-3">
        {[
          { id: 'natijalar', yorliq: 'Natijalar', ikon: 'odamlar' },
          { id: 'tahlil', yorliq: 'Tahlil (16 dars & Ballar)', ikon: 'ustunGrafik' },
          { id: 'savollar', yorliq: `Savollar banki (${stat?.barchaSavollarStat?.length ?? 30})`, ikon: 'kitob' },
        ].map((tab) => {
          const faol = aktivBolim === tab.id
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setAktivBolim(tab.id)}
              className="inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs sm:text-sm font-semibold transition cursor-pointer"
              style={
                faol
                  ? {
                      borderColor: 'var(--v3-urgu)',
                      background: 'rgba(251, 191, 36, 0.14)',
                      color: 'var(--v3-matn)',
                    }
                  : {
                      borderColor: 'var(--v3-chiziq)',
                      background: 'var(--v3-yuza)',
                      color: 'var(--v3-xira)',
                    }
              }
            >
              <Ikon nom={tab.ikon} olcham={15} />
              <span>{tab.yorliq}</span>
            </button>
          )
        })}
      </div>

      {/* ─── BO'LIM 1: NATIJALAR ─── */}
      {aktivBolim === 'natijalar' && (
        <>
          <AdminPanel className="space-y-3">
            {/* Holat tugmalari */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-1.5">
                {[
                  { id: 'barchasi', yorliq: 'Barchasi' },
                  { id: 'otgan', yorliq: 'O‘tganlar' },
                  { id: 'otmagan', yorliq: 'O‘tmaganlar' },
                  { id: 'jarayonda', yorliq: `Jarayonda (${stat?.faolUrinishlarSoni ?? 0})` },
                ].map((h) => (
                  <button
                    key={h.id}
                    type="button"
                    onClick={() => {
                      setHolatFiltr(h.id)
                      setSahifa(1)
                    }}
                    className="rounded-xl border px-3 py-1.5 text-xs font-semibold transition cursor-pointer"
                    style={
                      holatFiltr === h.id
                        ? {
                            borderColor: 'var(--v3-urgu)',
                            background: 'rgba(251, 191, 36, 0.16)',
                            color: 'var(--v3-matn)',
                          }
                        : {
                            borderColor: 'var(--v3-chiziq)',
                            background: 'var(--v3-fon)',
                            color: 'var(--v3-xira)',
                          }
                    }
                  >
                    {h.yorliq}
                  </button>
                ))}
              </div>

              {holatFiltr !== 'jarayonda' && (
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-[var(--v3-matn)] cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={noyob}
                    onChange={(e) => {
                      setNoyob(e.target.checked)
                      setSahifa(1)
                    }}
                    className="h-4 w-4 accent-amber-400"
                  />
                  <span>Noyob o‘quvchilar (eng yaxshi natija)</span>
                </label>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <label className="block space-y-1 text-xs">
                <span className="font-semibold text-[var(--v3-xira)]">Ism yoki familiya</span>
                <input
                  type="search"
                  placeholder="Qidirish…"
                  value={qidiruvMatn}
                  onChange={(e) => setQidiruvMatn(e.target.value)}
                  className="min-h-[40px] w-full rounded-xl border border-[var(--v3-chiziq-2)] bg-[var(--v3-fon)] px-3 py-2 text-sm text-[var(--v3-matn)] focus:border-[var(--v3-urgu)] focus:outline-none"
                />
              </label>

              <label className="block space-y-1 text-xs">
                <span className="font-semibold text-[var(--v3-xira)]">Saralash</span>
                <select
                  value={saralash}
                  disabled={holatFiltr === 'jarayonda'}
                  onChange={(e) => {
                    setSaralash(e.target.value)
                    setSahifa(1)
                  }}
                  className="min-h-[40px] w-full rounded-xl border border-[var(--v3-chiziq-2)] bg-[var(--v3-fon)] px-3 py-2 text-sm text-[var(--v3-matn)] focus:border-[var(--v3-urgu)] focus:outline-none disabled:opacity-50"
                >
                  <option value="yangi">Eng yangi</option>
                  <option value="ball_desc">Yuqori ball</option>
                  <option value="ball_asc">Past ball</option>
                  <option value="vaqt_asc">Eng tez topshirgan</option>
                </select>
              </label>

              <label className="block space-y-1 text-xs">
                <span className="font-semibold text-[var(--v3-xira)]">Sanadan (Toshkent)</span>
                <input
                  type="date"
                  value={dan}
                  onChange={(e) => {
                    setDan(e.target.value)
                    setSahifa(1)
                  }}
                  className="min-h-[40px] w-full rounded-xl border border-[var(--v3-chiziq-2)] bg-[var(--v3-fon)] px-3 py-2 text-sm text-[var(--v3-matn)] focus:border-[var(--v3-urgu)] focus:outline-none"
                />
              </label>

              <label className="block space-y-1 text-xs">
                <span className="font-semibold text-[var(--v3-xira)]">Sanagacha (Toshkent)</span>
                <input
                  type="date"
                  value={gacha}
                  onChange={(e) => {
                    setGacha(e.target.value)
                    setSahifa(1)
                  }}
                  className="min-h-[40px] w-full rounded-xl border border-[var(--v3-chiziq-2)] bg-[var(--v3-fon)] px-3 py-2 text-sm text-[var(--v3-matn)] focus:border-[var(--v3-urgu)] focus:outline-none"
                />
              </label>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs text-[var(--v3-xira)]">
              <span>
                Topildi:{' '}
                <strong className="text-[var(--v3-matn)]">{data?.jamiFiltrlangan ?? 0}</strong> ta
                yozuv · tafsilot uchun qatorni bosing
              </span>
              <div className="flex items-center gap-2">
                {filtrFaol && (
                  <button
                    type="button"
                    onClick={filtrlarniTozala}
                    className="v3-tugma text-xs py-1.5 px-3"
                  >
                    Filtrlarni tozalash
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => yukla()}
                  className="v3-tugma text-xs py-1.5 px-3"
                >
                  <Ikon nom="yangilash" olcham={13} />
                  <span>Yangilash</span>
                </button>
              </div>
            </div>
          </AdminPanel>

          {yuklanmoqda && !data ? (
            <AdminLoading text="Natijalar yuklanmoqda…" />
          ) : !data?.urinishlar?.length ? (
            <AdminEmpty
              ikon="quiz"
              title="Natijalar topilmadi"
              description={
                filtrFaol
                  ? 'Tanlangan filtr bo‘yicha yozuvlar yo‘q.'
                  : 'Hali hech kim 1-chorak yakuniy nazoratini boshlamagan.'
              }
            />
          ) : (
            <>
              {/* Kompyuter jadvali */}
              <AdminPanel padding="p-0" className="hidden md:block overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm border-collapse">
                    <thead>
                      <tr className="border-b border-[var(--v3-chiziq)] bg-[var(--v3-yuza)] text-xs font-semibold text-[var(--v3-xira)]">
                        <th className="py-3 pl-4 pr-2 w-12">№</th>
                        <th className="py-3 px-3">Ism-familiya</th>
                        <th className="py-3 px-3">
                          {holatFiltr === 'jarayonda' ? 'Belgilangan' : 'Ball'}
                        </th>
                        <th className="py-3 px-3">
                          {holatFiltr === 'jarayonda' ? 'Boshlangan' : 'Foiz'}
                        </th>
                        <th className="py-3 px-3">Holat</th>
                        {holatFiltr !== 'jarayonda' && (
                          <th className="py-3 px-3">Sana va vaqt</th>
                        )}
                        <th className="py-3 px-3">
                          {holatFiltr === 'jarayonda' ? 'O‘tgan vaqt' : 'Vaqt'}
                        </th>
                        <th className="py-3 pl-2 pr-4 text-right">Amal</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--v3-chiziq)]">
                      {data.urinishlar.map((u, idx) => (
                        <tr
                          key={u.id}
                          onClick={() => tafsilotniOch(u.id)}
                          tabIndex={0}
                          onKeyDown={(e) => {
                            if (e.target !== e.currentTarget) return
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault()
                              tafsilotniOch(u.id)
                            }
                          }}
                          className="cursor-pointer transition hover:bg-[var(--v3-yuza-2)] focus:bg-[var(--v3-yuza-2)] focus:outline-none"
                        >
                          <td className="py-3 pl-4 pr-2 text-xs font-mono text-[var(--v3-xira)]">
                            {boshlangichRaqam + idx + 1}
                          </td>
                          <td className="py-3 px-3 font-semibold text-[var(--v3-matn)]">
                            <span>
                              {u.ism} {u.familiya}
                            </span>
                            {noyob && u.urinishSoni > 1 && (
                              <span className="ml-2 rounded-md bg-[var(--v3-yuza-2)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--v3-xira)]">
                                {u.urinishSoni} urinish
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-3 font-bold text-[var(--v3-matn)]">
                            {holatFiltr === 'jarayonda'
                              ? `${u.javobBerilganSoni ?? 0}/${u.jamiSavollar ?? 30}`
                              : `${u.ball}/${u.jamiSavollar}`}
                          </td>
                          <td className="py-3 px-3 text-xs text-[var(--v3-matn)]">
                            {holatFiltr === 'jarayonda'
                              ? sanaVaqt(u.boshlanganVaqt)
                              : `${foizMatni(u.foiz)} %`}
                          </td>
                          <td className="py-3 px-3">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <HolatBelgisi otdi={u.otdi} holat={u.holat} />
                              {u.muddatiOtdi && (
                                <span className="rounded-full border border-amber-400/40 bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-300">
                                  Muddati o‘tgan
                                </span>
                              )}
                            </div>
                          </td>
                          {holatFiltr !== 'jarayonda' && (
                            <td className="py-3 px-3 text-xs text-[var(--v3-xira)] whitespace-nowrap">
                              {sanaVaqt(u.yakunlanganVaqt || u.boshlanganVaqt)}
                            </td>
                          )}
                          <td className="py-3 px-3 text-xs text-[var(--v3-xira)] whitespace-nowrap">
                            {holatFiltr === 'jarayonda'
                              ? soniyaMatni(
                                  Math.max(
                                    0,
                                    Math.round(
                                      (nowMs - new Date(u.boshlanganVaqt).getTime()) / 1000,
                                    ),
                                  ),
                                )
                              : soniyaMatni(u.sarflanganSoniya)}
                          </td>
                          <td
                            className="py-3 pl-2 pr-4 text-right"
                            onClick={(e) => e.stopPropagation()}
                            onKeyDown={(e) => e.stopPropagation()}
                          >
                            <button
                              type="button"
                              onClick={() =>
                                setOchirishNomzod({ id: u.id, ism: u.ism, familiya: u.familiya })
                              }
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-rose-500/30 bg-rose-500/10 text-rose-400 hover:bg-rose-500/20 transition cursor-pointer"
                              aria-label={`${u.ism} ${u.familiya} urinishini o‘chirish`}
                              title="O‘chirish"
                            >
                              <Ikon nom="ochir" olcham={14} />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </AdminPanel>

              {/* Mobil kartochkalar */}
              <div className="md:hidden space-y-2.5">
                {data.urinishlar.map((u, idx) => (
                  <div
                    key={u.id}
                    className="v3-panel-karta p-4 space-y-2.5"
                  >
                    <button
                      type="button"
                      onClick={() => tafsilotniOch(u.id)}
                      className="w-full text-left space-y-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-xs font-mono text-[var(--v3-xira)]">
                            #{boshlangichRaqam + idx + 1}
                            {noyob && u.urinishSoni > 1 ? ` · ${u.urinishSoni} urinish` : ''}
                          </div>
                          <div className="font-bold text-base text-[var(--v3-matn)] break-words">
                            {u.ism} {u.familiya}
                          </div>
                        </div>
                        <div className="flex flex-col items-end gap-1">
                          <HolatBelgisi otdi={u.otdi} holat={u.holat} />
                          {u.muddatiOtdi && (
                            <span className="rounded-full border border-amber-400/40 bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-300">
                              Muddati o‘tgan
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--v3-chiziq)] text-xs">
                        <span className="font-bold text-sm text-[var(--v3-matn)]">
                          {holatFiltr === 'jarayonda'
                            ? `${u.javobBerilganSoni ?? 0}/${u.jamiSavollar ?? 30} belgilangan`
                            : `${u.ball}/${u.jamiSavollar} · ${foizMatni(u.foiz)} %`}
                        </span>
                        <span className="text-[var(--v3-xira)]">
                          {holatFiltr === 'jarayonda'
                            ? soniyaMatni(
                                Math.max(
                                  0,
                                  Math.round(
                                    (nowMs - new Date(u.boshlanganVaqt).getTime()) / 1000,
                                  ),
                                ),
                              )
                            : soniyaMatni(u.sarflanganSoniya)}
                        </span>
                      </div>
                    </button>

                    <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--v3-xira)]">
                      <span>{sanaVaqt(u.yakunlanganVaqt || u.boshlanganVaqt)}</span>
                      <button
                        type="button"
                        onClick={() =>
                          setOchirishNomzod({ id: u.id, ism: u.ism, familiya: u.familiya })
                        }
                        className="inline-flex items-center gap-1 rounded-lg border border-rose-500/30 bg-rose-500/10 px-2 py-1 text-[11px] font-semibold text-rose-400"
                      >
                        <Ikon nom="ochir" olcham={12} />
                        <span>O‘chirish</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <AdminPagination
                page={data.sahifa}
                totalPages={data.sahifalar}
                total={data.jamiFiltrlangan}
                onPageChange={(yangi) => setSahifa(yangi)}
              />
            </>
          )}
        </>
      )}

      {/* ─── BO'LIM 2: TAHLIL (16 DARS & BALL TAQSIMOTI) ─── */}
      {aktivBolim === 'tahlil' && stat && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Ball taqsimoti */}
          <AdminPanel className="lg:col-span-5 space-y-4">
            <h2 className="text-sm sm:text-base font-bold text-[var(--v3-matn)] flex items-center gap-2">
              <Ikon nom="ustunGrafik" olcham={17} className="text-[var(--v3-urgu)]" />
              <span>Ballar taqsimoti</span>
            </h2>
            <div className="space-y-3">
              {(stat.ballTaqsimoti || []).map((b) => {
                const kenglik = Math.round((b.soni / maxTaqsimot) * 100)
                return (
                  <div key={b.oraliq} className="space-y-1 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-[var(--v3-matn)]">{b.oraliq} ball</span>
                      <span className="font-bold" style={{ color: b.otdi ? '#10b981' : '#f87171' }}>
                        {b.soni} ta
                      </span>
                    </div>
                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-[var(--v3-yuza-2)]">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{
                          width: `${kenglik}%`,
                          background: b.otdi
                            ? 'linear-gradient(90deg, #059669, #10b981)'
                            : 'linear-gradient(90deg, #dc2626, #f87171)',
                        }}
                      />
                    </div>
                  </div>
                )
              })}
            </div>
          </AdminPanel>

          {/* 16 dars o'zlashtirishi */}
          <AdminPanel className="lg:col-span-7 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm sm:text-base font-bold text-[var(--v3-matn)] flex items-center gap-2">
                <Ikon nom="kitob" olcham={17} className="text-[var(--v3-urgu)]" />
                <span>16 dars bo‘yicha o‘zlashtirish</span>
              </h2>
              <span className="text-[11px] text-[var(--v3-xira)]">To‘g‘ri javob foizi</span>
            </div>

            <div className="space-y-2.5">
              {(stat.mavzuStatistika || []).map((m) => {
                const rang =
                  m.togriFoizi >= 70 ? '#10b981' : m.togriFoizi >= 45 ? '#f59e0b' : '#ef4444'
                return (
                  <div key={m.mavzuRaqami} className="space-y-1 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="min-w-0 truncate text-[var(--v3-matn)]">
                        <strong className="text-[var(--v3-urgu)]">{m.mavzuRaqami}-dars:</strong>{' '}
                        {m.mavzu}
                      </span>
                      <span className="shrink-0 font-bold" style={{ color: rang }}>
                        {m.jamiJavob > 0 ? `${foizMatni(m.togriFoizi)}%` : '—'}
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--v3-yuza-2)]">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{ width: `${m.jamiJavob > 0 ? m.togriFoizi : 0}%`, background: rang }}
                      />
                    </div>
                  </div>
                )
              })}
            </div>
          </AdminPanel>
        </div>
      )}

      {/* ─── BO'LIM 3: BARCHA 30 TA SAVOL BANKI ─── */}
      {aktivBolim === 'savollar' && stat && (
        <AdminPanel className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm sm:text-base font-bold text-[var(--v3-matn)]">
              30 ta savol — xatolik darajasi bo‘yicha
            </h2>
            <span className="text-[11px] text-[var(--v3-xira)]">Eng qiyinlari tepada</span>
          </div>

          <div className="space-y-2">
            {(stat.barchaSavollarStat || []).map((s) => (
              <div
                key={s.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-xl border border-[var(--v3-chiziq)] bg-[var(--v3-yuza)] p-3 text-xs sm:text-sm"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="text-[11px] font-semibold text-[var(--v3-urgu)]">
                    #{s.savolRaqami} · {s.mavzuRaqami}-dars: {s.mavzu}
                  </div>
                  <div className="font-medium text-[var(--v3-matn)] break-words">{s.savol}</div>
                </div>
                <div className="shrink-0 flex items-center gap-2 self-start sm:self-center">
                  <span
                    className="rounded-lg border px-2.5 py-1 text-xs font-bold whitespace-nowrap"
                    style={
                      s.jamiUrinish === 0
                        ? {
                            borderColor: 'var(--v3-chiziq)',
                            color: 'var(--v3-xira)',
                          }
                        : s.xatoFoizi >= 50
                          ? {
                              borderColor: 'rgba(239, 68, 68, 0.4)',
                              background: 'rgba(239, 68, 68, 0.12)',
                              color: '#ef4444',
                            }
                          : s.xatoFoizi >= 25
                            ? {
                                borderColor: 'rgba(245, 158, 11, 0.4)',
                                background: 'rgba(245, 158, 11, 0.12)',
                                color: '#f59e0b',
                              }
                            : {
                                borderColor: 'rgba(16, 185, 129, 0.4)',
                                background: 'rgba(16, 185, 129, 0.12)',
                                color: '#10b981',
                              }
                    }
                  >
                    {s.jamiUrinish > 0
                      ? `${foizMatni(s.xatoFoizi)}% xato (${s.xatoSoni}/${s.jamiUrinish})`
                      : 'Ma’lumot yo‘q'}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </AdminPanel>
      )}

      {/* ─── URINISH TAFSILOTI MODALI ─── */}
      <AdminModal
        open={Boolean(tanlanganId)}
        onClose={() => {
          setTanlanganId(null)
          setTafsilot(null)
        }}
        title={
          tafsilot?.urinish
            ? `${tafsilot.urinish.ism} ${tafsilot.urinish.familiya}`
            : 'Urinish tafsiloti'
        }
        subtitle={
          tafsilot?.urinish
            ? `${tafsilot.urinish.ball ?? 0}/${tafsilot.urinish.jamiSavollar ?? 30} (${foizMatni(tafsilot.urinish.foiz)} %) · ${sanaVaqt(tafsilot.urinish.yakunlanganVaqt || tafsilot.urinish.boshlanganVaqt)} · ${soniyaMatni(tafsilot.urinish.sarflanganSoniya)}`
            : 'Yuklanmoqda…'
        }
        ikon="quiz"
        maxWidth="max-w-2xl"
      >
        {tafsilotYuklanmoqda || !tafsilot ? (
          <div className="py-10 text-center text-sm text-[var(--v3-xira)]">
            Savol-javoblar yuklanmoqda…
          </div>
        ) : (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[var(--v3-chiziq)]">
              <div className="flex items-center gap-2">
                <HolatBelgisi otdi={tafsilot.urinish.otdi} holat={tafsilot.urinish.holat} />
                <span className="text-xs text-[var(--v3-xira)]">
                  {tafsilot.urinish.holat === 'jarayonda'
                    ? `Belgilangan: ${(tafsilot.savollar || []).filter((s) => s.javobBerildi).length}/${tafsilot.urinish.jamiSavollar || 30} (test davom etmoqda)`
                    : `To‘g‘ri: ${tafsilot.urinish.ball ?? 0} ta · Xato/bo‘sh: ${(tafsilot.urinish.jamiSavollar || 30) - (tafsilot.urinish.ball || 0)} ta`}
                </span>
              </div>

              <div className="flex items-center gap-1.5">
                {[
                  { id: 'barchasi', yorliq: 'Barchasi' },
                  { id: 'xato', yorliq: 'Faqat xatolar' },
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setTafsilotFiltr(f.id)}
                    className="rounded-lg border px-2.5 py-1 text-[11px] font-bold cursor-pointer"
                    style={
                      tafsilotFiltr === f.id
                        ? {
                            borderColor: 'var(--v3-urgu)',
                            background: 'rgba(251, 191, 36, 0.16)',
                            color: 'var(--v3-matn)',
                          }
                        : {
                            borderColor: 'var(--v3-chiziq)',
                            color: 'var(--v3-xira)',
                          }
                    }
                  >
                    {f.yorliq}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2.5">
              {tafsilotSavollar.map((s) => (
                <div
                  key={s.tartib}
                  className="rounded-xl border p-3.5 space-y-2 text-xs sm:text-sm"
                  style={{
                    borderColor: s.togri
                      ? 'rgba(16, 185, 129, 0.35)'
                      : 'rgba(239, 68, 68, 0.38)',
                    background: s.togri
                      ? 'rgba(16, 185, 129, 0.06)'
                      : 'rgba(239, 68, 68, 0.06)',
                  }}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-[11px] font-semibold text-[var(--v3-xira)]">
                        {s.tartib}-savol · {s.mavzuRaqami}-dars: {s.mavzu}
                      </div>
                      <div className="mt-0.5 font-semibold text-[var(--v3-matn)] break-words">
                        {s.savol}
                      </div>
                    </div>
                    <span
                      className="shrink-0 inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-[11px] font-bold"
                      style={{
                        color: s.togri ? '#10b981' : '#ef4444',
                        background: s.togri
                          ? 'rgba(16, 185, 129, 0.15)'
                          : 'rgba(239, 68, 68, 0.15)',
                      }}
                    >
                      <Ikon nom={s.togri ? 'belgi' : 'yopish'} olcham={12} />
                      <span>{s.togri ? 'To‘g‘ri' : s.javobBerildi ? 'Xato' : 'Bo‘sh'}</span>
                    </span>
                  </div>

                  <div className="space-y-1 pt-1 text-xs">
                    <div className="break-words text-[var(--v3-matn)]">
                      <span className="text-[var(--v3-xira)]">O‘quvchi javobi: </span>
                      <strong style={{ color: s.togri ? '#10b981' : '#ef4444' }}>
                        {s.javobBerildi ? `${s.tanlanganHarf}) ${s.tanlanganMatn}` : 'Javob berilmagan'}
                      </strong>
                    </div>
                    <div className="break-words text-[var(--v3-matn)]">
                      <span className="text-[var(--v3-xira)]">To‘g‘ri javob: </span>
                      <strong style={{ color: '#10b981' }}>
                        {s.togriHarf ? `${s.togriHarf}) ` : ''}
                        {s.togriMatn}
                      </strong>
                    </div>
                    {s.izoh && (
                      <div className="text-[11px] text-[var(--v3-xira)] pt-0.5">
                        Izoh: {s.izoh}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </AdminModal>

      {/* ─── BITTA URINISHNI O'CHIRISH MODALI ─── */}
      <AdminModal
        open={Boolean(ochirishNomzod)}
        onClose={() => !ochirishBand && setOchirishNomzod(null)}
        title="Urinishni o‘chirish"
        subtitle={
          ochirishNomzod ? `${ochirishNomzod.ism} ${ochirishNomzod.familiya}` : ''
        }
        ikon="ochir"
        maxWidth="max-w-md"
      >
        <div className="space-y-4">
          <p className="text-sm text-[var(--v3-xira)] leading-relaxed">
            Bu urinish bazadan butunlay o‘chiriladi va o‘quvchining sutkalik limitidan ham bo‘shatiladi.
            Davom etasizmi?
          </p>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              disabled={ochirishBand}
              onClick={() => setOchirishNomzod(null)}
              className="v3-tugma text-xs py-2 px-4"
            >
              Bekor qilish
            </button>
            <button
              type="button"
              disabled={ochirishBand}
              onClick={bittaOchir}
              className="rounded-xl border border-rose-500/50 bg-rose-600 px-4 py-2 text-xs font-bold text-white disabled:opacity-50 cursor-pointer"
            >
              {ochirishBand ? 'O‘chirilmoqda…' : 'Ha, o‘chirish'}
            </button>
          </div>
        </div>
      </AdminModal>

      {/* ─── BARCHA URINISHLARNI TOZALASH MODALI ─── */}
      <AdminModal
        open={tozalashOchiq}
        onClose={() => !ochirishBand && setTozalashOchiq(false)}
        title="Barcha urinishlarni tozalash"
        subtitle="Diqqat! Bu amal orqaga qaytmaydi."
        ikon="ogohlantirish"
        maxWidth="max-w-md"
      >
        <div className="space-y-4">
          <p className="text-sm text-[var(--v3-xira)] leading-relaxed">
            1-chorak nazoratidagi barcha urinishlar bazadan o‘chiriladi. Tasdiqlash uchun quyidagi
            katakka <strong className="text-[var(--v3-matn)]">TOZALASH</strong> deb yozing.
          </p>
          <input
            type="text"
            placeholder="TOZALASH"
            value={tozalashMatn}
            onChange={(e) => setTozalashMatn(e.target.value)}
            className="min-h-[42px] w-full rounded-xl border border-rose-500/40 bg-[var(--v3-fon)] px-3 py-2 text-sm text-[var(--v3-matn)] focus:border-rose-400 focus:outline-none"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              disabled={ochirishBand}
              onClick={() => setTozalashOchiq(false)}
              className="v3-tugma text-xs py-2 px-4"
            >
              Bekor qilish
            </button>
            <button
              type="button"
              disabled={ochirishBand || tozalashMatn.trim() !== 'TOZALASH'}
              onClick={barchasiniTozala}
              className="rounded-xl border border-rose-500/50 bg-rose-600 px-4 py-2 text-xs font-bold text-white disabled:opacity-40 cursor-pointer"
            >
              {ochirishBand ? 'Tozalanmoqda…' : 'Barchasini o‘chirish'}
            </button>
          </div>
        </div>
      </AdminModal>
    </div>
  )
}
