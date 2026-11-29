'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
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

function HolatBelgisi({ otdi }) {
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

  const [qidiruvMatn, setQidiruvMatn] = useState('')
  const [qidiruv, setQidiruv] = useState('')
  const [holatFiltr, setHolatFiltr] = useState('barchasi')
  const [dan, setDan] = useState('')
  const [gacha, setGacha] = useState('')
  const [sahifa, setSahifa] = useState(1)

  const [tanlanganId, setTanlanganId] = useState(null)
  const [tafsilot, setTafsilot] = useState(null)
  const [tafsilotYuklanmoqda, setTafsilotYuklanmoqda] = useState(false)
  const [csvYuklanmoqda, setCsvYuklanmoqda] = useState(false)

  const qidiruvTaymerRef = useRef(null)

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
      if (qidiruv) p.set('qidiruv', qidiruv)
      if (dan) p.set('dan', dan)
      if (gacha) p.set('gacha', gacha)
      return p
    },
    [sahifa, holatFiltr, qidiruv, dan, gacha],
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
    setTanlanganId(id)
    setTafsilot(null)
    setTafsilotYuklanmoqda(true)
    setXato('')
    try {
      const res = await fetch(`${API}?id=${encodeURIComponent(id)}`)
      const json = await res.json().catch(() => null)
      if (!res.ok) throw new Error(json?.error || 'Urinish tafsilotini ochib bo‘lmadi.')
      setTafsilot(json)
    } catch (err) {
      setXato(err.message)
      setTanlanganId(null)
    } finally {
      setTafsilotYuklanmoqda(false)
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
      setXabar('O‘quvchi test havolasi nusxalandi.')
      setTimeout(() => setXabar(''), 3000)
    } catch {
      setXabar(manzil)
    }
  }

  function filtrlarniTozala() {
    setQidiruvMatn('')
    setQidiruv('')
    setHolatFiltr('barchasi')
    setDan('')
    setGacha('')
    setSahifa(1)
  }

  const stat = data?.statistika
  const sozlama = data?.sozlamalar
  const filtrFaol = Boolean(qidiruvMatn || holatFiltr !== 'barchasi' || dan || gacha)
  const boshlangichRaqam = ((data?.sahifa || 1) - 1) * (data?.hajm || 30)

  return (
    <div className="space-y-5 min-w-0">
      <AdminPageHeader
        title="1-chorak yakuniy nazorati"
        subtitle="Kimyo 0 dan kursi · 30 ta savol · natijalar, mavzular tahlili va CSV eksport"
        ikon="tasdiq"
        badge={
          sozlama ? (
            <AdminBadge tone={sozlama.tgSozlangan ? 'success' : 'warning'}>
              {sozlama.tgSozlangan
                ? `O‘tish ≥ ${sozlama.otishMin}/${sozlama.jamiSavollar} · TG ulangan`
                : `O‘tish ≥ ${sozlama.otishMin}/${sozlama.jamiSavollar} · TG havola sozlanmagan`}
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
              disabled={csvYuklanmoqda}
              onClick={csvYuklabOl}
              className="v3-tugma-asosiy text-xs py-2 px-3.5 disabled:opacity-50"
            >
              <Ikon nom="fayl" olcham={14} />
              <span>{csvYuklanmoqda ? 'Yuklanmoqda…' : 'CSV yuklab olish'}</span>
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

      {/* ─── STATISTIKA KARTALARI ─── */}
      {stat && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
          <AdminStatCard
            label="Jami topshirganlar"
            value={`${stat.jamiTopshirganlar} ta`}
            sub="Yakunlangan barcha urinishlar"
            ikon="odamlar"
            tone="info"
          />
          <AdminStatCard
            label="O‘tganlar soni va foizi"
            value={`${stat.otganlarSoni} ta (${foizMatni(stat.otganlarFoizi)} %)`}
            sub={`Chegara: kamida ${sozlama?.otishMin ?? 20} ta to‘g‘ri`}
            ikon="tasdiq"
            tone="success"
          />
          <AdminStatCard
            label="O‘rtacha ball"
            value={`${foizMatni(stat.ortachaBall)} / ${sozlama?.jamiSavollar ?? 30}`}
            sub={`O‘rtacha ko‘rsatkich: ${foizMatni(stat.ortachaFoiz)} %`}
            ikon="grafik"
            tone="primary"
          />
        </div>
      )}

      {/* ─── ENG KO'P XATO QILINGAN 5 TA SAVOL ─── */}
      {stat && stat.engKopXatoSavollar.length > 0 && (
        <AdminPanel className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Ikon nom="ogohlantirish" olcham={16} className="shrink-0 text-[var(--v3-urgu)]" />
              <h2 className="text-sm sm:text-base font-bold text-[var(--v3-matn)] truncate">
                Eng ko‘p xato qilingan 5 ta savol
              </h2>
            </div>
            <span className="text-[11px] text-[var(--v3-xira)] shrink-0">Mavzular tahlili</span>
          </div>

          <div className="space-y-2">
            {stat.engKopXatoSavollar.map((s, i) => (
              <div
                key={s.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-xl border border-[var(--v3-chiziq)] bg-[var(--v3-yuza)] p-3 text-xs sm:text-sm"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="text-[11px] font-semibold text-[var(--v3-urgu)]">
                    #{i + 1} · {s.mavzuRaqami}-mavzu: {s.mavzu}
                  </div>
                  <div className="font-medium text-[var(--v3-matn)] break-words">{s.savol}</div>
                </div>
                <div className="shrink-0 flex items-center gap-2 self-start sm:self-center">
                  <span
                    className="rounded-lg border px-2.5 py-1 text-xs font-bold"
                    style={{
                      borderColor: 'rgba(239, 68, 68, 0.4)',
                      background: 'rgba(239, 68, 68, 0.12)',
                      color: '#ef4444',
                    }}
                  >
                    {s.xatoSoni} ta xato ({foizMatni(s.xatoFoizi)} %)
                  </span>
                </div>
              </div>
            ))}
          </div>
        </AdminPanel>
      )}

      {/* ─── FILTRLAR PANELI ─── */}
      <AdminPanel className="space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <label className="block space-y-1 text-xs">
            <span className="font-semibold text-[var(--v3-xira)]">Ism yoki familiya</span>
            <div className="relative">
              <input
                type="search"
                placeholder="Qidirish…"
                value={qidiruvMatn}
                onChange={(e) => setQidiruvMatn(e.target.value)}
                className="min-h-[40px] w-full rounded-xl border border-[var(--v3-chiziq-2)] bg-[var(--v3-fon)] px-3 py-2 text-sm text-[var(--v3-matn)] focus:border-[var(--v3-urgu)] focus:outline-none"
              />
            </div>
          </label>

          <label className="block space-y-1 text-xs">
            <span className="font-semibold text-[var(--v3-xira)]">Holat</span>
            <select
              value={holatFiltr}
              onChange={(e) => {
                setHolatFiltr(e.target.value)
                setSahifa(1)
              }}
              className="min-h-[40px] w-full rounded-xl border border-[var(--v3-chiziq-2)] bg-[var(--v3-fon)] px-3 py-2 text-sm text-[var(--v3-matn)] focus:border-[var(--v3-urgu)] focus:outline-none"
            >
              <option value="barchasi">Barchasi</option>
              <option value="otgan">Faqat o‘tganlar</option>
              <option value="otmagan">Faqat o‘tmaganlar</option>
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
            Topildi: <strong className="text-[var(--v3-matn)]">{data?.jamiFiltrlangan ?? 0}</strong> ta natija
            {' · '}tafsilotni ko‘rish uchun qatorni bosing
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

      {/* ─── NATIJALAR RO'YXATI (KOMPYUTERDA JADVAL, TELEFONDA KARTOCHKALAR) ─── */}
      {yuklanmoqda && !data ? (
        <AdminLoading text="Natijalar yuklanmoqda…" />
      ) : !data?.urinishlar?.length ? (
        <AdminEmpty
          ikon="quiz"
          title="Natijalar topilmadi"
          description={
            filtrFaol
              ? 'Tanlangan qidiruv yoki sana filtri bo‘yicha natija yo‘q.'
              : 'Hali hech kim 1-chorak yakuniy nazoratini yakunlamagan.'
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
                    <th className="py-3 px-3">Ball</th>
                    <th className="py-3 px-3">Foiz</th>
                    <th className="py-3 px-3">Holat</th>
                    <th className="py-3 px-3">Sana va vaqt</th>
                    <th className="py-3 pl-3 pr-4">Sarflangan vaqt</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--v3-chiziq)]">
                  {data.urinishlar.map((u, idx) => (
                    <tr
                      key={u.id}
                      onClick={() => tafsilotniOch(u.id)}
                      tabIndex={0}
                      onKeyDown={(e) => {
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
                        {u.ism} {u.familiya}
                      </td>
                      <td className="py-3 px-3 font-bold text-[var(--v3-matn)]">
                        {u.ball}/{u.jamiSavollar}
                      </td>
                      <td className="py-3 px-3 text-[var(--v3-matn)]">
                        {foizMatni(u.foiz)} %
                      </td>
                      <td className="py-3 px-3">
                        <HolatBelgisi otdi={u.otdi} />
                      </td>
                      <td className="py-3 px-3 text-xs text-[var(--v3-xira)] whitespace-nowrap">
                        {sanaVaqt(u.yakunlanganVaqt || u.boshlanganVaqt)}
                      </td>
                      <td className="py-3 pl-3 pr-4 text-xs text-[var(--v3-xira)] whitespace-nowrap">
                        {soniyaMatni(u.sarflanganSoniya)}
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
              <button
                key={u.id}
                type="button"
                onClick={() => tafsilotniOch(u.id)}
                className="v3-panel-karta w-full p-4 text-left space-y-2.5 transition active:scale-[0.995]"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-xs font-mono text-[var(--v3-xira)]">
                      #{boshlangichRaqam + idx + 1}
                    </div>
                    <div className="font-bold text-base text-[var(--v3-matn)] break-words">
                      {u.ism} {u.familiya}
                    </div>
                  </div>
                  <HolatBelgisi otdi={u.otdi} />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--v3-chiziq)] text-xs">
                  <span className="font-bold text-sm text-[var(--v3-matn)]">
                    {u.ball}/{u.jamiSavollar} · {foizMatni(u.foiz)} %
                  </span>
                  <span className="text-[var(--v3-xira)]">
                    {soniyaMatni(u.sarflanganSoniya)}
                  </span>
                </div>

                <div className="text-[11px] text-[var(--v3-xira)]">
                  {sanaVaqt(u.yakunlanganVaqt || u.boshlanganVaqt)}
                </div>
              </button>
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

      {/* ─── URINISH TAFSILOTI MODALI (FAQAT ADMINGA) ─── */}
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
            ? `${tafsilot.urinish.ball}/${tafsilot.urinish.jamiSavollar} (${foizMatni(tafsilot.urinish.foiz)} %) · ${sanaVaqt(tafsilot.urinish.yakunlanganVaqt)} · ${soniyaMatni(tafsilot.urinish.sarflanganSoniya)}`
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
              <HolatBelgisi otdi={tafsilot.urinish.otdi} />
              <span className="text-xs text-[var(--v3-xira)]">
                To‘g‘ri: {tafsilot.urinish.ball} ta · Xato/bo‘sh:{' '}
                {(tafsilot.urinish.jamiSavollar || 30) - (tafsilot.urinish.ball || 0)} ta
              </span>
            </div>

            <div className="space-y-2.5">
              {tafsilot.savollar.map((s) => (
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
                        {s.tartib}-savol · {s.mavzuRaqami}-mavzu: {s.mavzu}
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
                      <span>{s.togri ? 'To‘g‘ri' : 'Xato'}</span>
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
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </AdminModal>
    </div>
  )
}
