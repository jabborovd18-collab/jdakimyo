'use client'

import { useCallback, useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import BoyitilganMatn from '@/components/BoyitilganMatn'
import Ikon from '@/components/Ikon'
import { AdminBadge, AdminEmpty, AdminLoading, AdminPanel } from '@/components/admin/AdminUI'
import { sanaVaqt } from '@/lib/sana'

const HOLAT_FILTRLAR = [
  { id: 'yangi', label: 'Yangi' },
  { id: 'tuzatildi', label: 'Tuzatildi' },
  { id: 'rad_etildi', label: 'Rad etildi' },
  { id: 'barchasi', label: 'Barchasi' },
]

function holatBadge(holat) {
  if (holat === 'tuzatildi') return <AdminBadge tone="success">Tuzatildi</AdminBadge>
  if (holat === 'rad_etildi') return <AdminBadge tone="neutral">Rad etildi</AdminBadge>
  return <AdminBadge tone="warning">Yangi</AdminBadge>
}

export default function AdminSavolShikoyatlariBolimi({
  kurslar = [],
  onTestTahrirOch,
  onOchirTasdiq,
  onYangila,
}) {
  const [holatFiltr, setHolatFiltr] = useState('yangi')
  const [kursFiltr, setKursFiltr] = useState('')
  const [yuklanmoqda, setYuklanmoqda] = useState(true)
  const [yuborilmoqdaId, setYuborilmoqdaId] = useState('')
  const [shikoyatlar, setShikoyatlar] = useState([])
  const [sanoq, setSanoq] = useState({ yangi: 0, tuzatildi: 0, rad_etildi: 0, jami: 0 })
  const [izohlar, setIzohlar] = useState({})

  const yukla = useCallback(async () => {
    setYuklanmoqda(true)
    try {
      const qs = new URLSearchParams()
      qs.set('holat', holatFiltr)
      if (kursFiltr) qs.set('kursId', kursFiltr)
      const res = await fetch(`/api/admin/ilova-kurs/savol-shikoyati?${qs.toString()}`, {
        cache: 'no-store',
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error || 'Shikoyatlarni yuklab bo‘lmadi')
      setShikoyatlar(data.shikoyatlar || [])
      setSanoq(data.sanoq || { yangi: 0, tuzatildi: 0, rad_etildi: 0, jami: 0 })
    } catch (e) {
      toast.error(e.message || 'Xatolik yuz berdi')
    } finally {
      setYuklanmoqda(false)
    }
  }, [holatFiltr, kursFiltr])

  useEffect(() => {
    yukla()
  }, [yukla])

  const holatOzgartir = async (item, yangiHolat, birgaYopish = true) => {
    setYuborilmoqdaId(item.id)
    try {
      const adminIzoh = izohlar[item.id] ?? item.adminIzoh ?? ''
      const res = await fetch('/api/admin/ilova-kurs/savol-shikoyati', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          amal: 'holat',
          id: item.id,
          holat: yangiHolat,
          adminIzoh,
          birgaYopish,
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error || 'Saqlanmadi')
      toast.success(
        yangiHolat === 'tuzatildi'
          ? 'Tuzatildi deb yopildi'
          : yangiHolat === 'rad_etildi'
            ? 'Shikoyat rad etildi'
            : 'Qayta ochildi',
      )
      await yukla()
      onYangila?.()
    } catch (e) {
      toast.error(e.message || 'Xatolik')
    } finally {
      setYuborilmoqdaId('')
    }
  }

  const ochir = async (id) => {
    setYuborilmoqdaId(id)
    try {
      const res = await fetch('/api/admin/ilova-kurs/savol-shikoyati', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ amal: 'ochir', id }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error || 'O‘chirilmadi')
      toast.success('Shikoyat o‘chirildi')
      await yukla()
      onYangila?.()
    } catch (e) {
      toast.error(e.message || 'Xatolik')
    } finally {
      setYuborilmoqdaId('')
    }
  }

  return (
    <AdminPanel>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div>
          <h2 className="text-base font-bold text-[var(--v3-matn)]">Savol shikoyatlari</h2>
          <p className="text-xs text-[var(--v3-xira)]">
            O‘quvchilar test paytida «Savolda xato bor» tugmasi orqali yuborgan xabarlar.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {kurslar.length > 0 && (
            <select
              value={kursFiltr}
              onChange={(e) => setKursFiltr(e.target.value)}
              aria-label="Shikoyatlarni kurs bo‘yicha filtrlash"
              className="v3-kirish text-xs py-1.5 px-2.5"
            >
              <option value="">Barcha kurslar</option>
              {kurslar.map((k) => (
                <option key={k.id} value={k.id}>
                  {k.nomi}
                </option>
              ))}
            </select>
          )}
          <button type="button" onClick={yukla} className="v3-tugma text-xs py-1.5 px-3">
            Yangilash
          </button>
        </div>
      </div>

      <div className="flex flex-wrap gap-2 mb-4">
        {HOLAT_FILTRLAR.map((f) => {
          const son = f.id === 'barchasi' ? sanoq.jami : sanoq[f.id] || 0
          const faol = holatFiltr === f.id
          return (
            <button
              key={f.id}
              type="button"
              onClick={() => setHolatFiltr(f.id)}
              className={`v3-tugma text-xs py-1.5 px-3 ${
                faol ? 'bg-cyan-500/20 border-cyan-400/50 text-cyan-100' : ''
              }`}
            >
              {f.label} ({son})
            </button>
          )
        })}
      </div>

      {yuklanmoqda ? (
        <AdminLoading />
      ) : shikoyatlar.length === 0 ? (
        <AdminEmpty
          ikon="bayroq"
          sarlavha="Bu bo‘limda shikoyat yo‘q"
          matn="O‘quvchilar test savollarida xatolik topsa shu yerda ko‘rinadi."
        />
      ) : (
        <div className="space-y-3">
          {shikoyatlar.map((item) => {
            const band = yuborilmoqdaId === item.id
            const korsatMatn = item.savol?.matn || item.savolMatn || 'Savol matni topilmadi'
            return (
              <div
                key={item.id}
                className="rounded-2xl border border-[var(--v3-chegara)] bg-black/20 p-4 space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      {holatBadge(item.holat)}
                      <AdminBadge tone="danger">{item.sababNomi}</AdminBadge>
                      {item.manba === 'savol_bank' && <AdminBadge tone="info">Savol banki</AdminBadge>}
                    </div>
                    <div className="text-xs text-[var(--v3-xira)]">
                      {item.test?.kursNomi ? <span>{item.test.kursNomi} · </span> : null}
                      <strong className="text-[var(--v3-matn)]">
                        {item.test?.nomi || 'Noma’lum test'}
                      </strong>
                      {item.savolRaqam ? <span> · {item.savolRaqam}-savol</span> : null}
                      <span> · {sanaVaqt(item.createdAt)}</span>
                    </div>
                    {item.yuboruvchi && (
                      <div className="text-xs text-[var(--v3-xira)]">
                        Yubordi:{' '}
                        <span className="text-[var(--v3-matn)] font-semibold">
                          {item.yuboruvchi.fullName || item.yuboruvchi.username}
                        </span>{' '}
                        (@{item.yuboruvchi.username}
                        {item.yuboruvchi.tgUsername ? `, tg: @${item.yuboruvchi.tgUsername}` : ''})
                      </div>
                    )}
                  </div>

                  {item.test?.id && item.manba === 'test' && onTestTahrirOch && (
                    <button
                      type="button"
                      onClick={() => onTestTahrirOch(item.test.id)}
                      className="v3-tugma text-xs py-1.5 px-3 bg-cyan-500/15 border-cyan-400/40 text-cyan-200"
                    >
                      <Ikon nom="qalam" olcham={14} />
                      Testni tahrirlash
                    </button>
                  )}
                </div>

                {item.izoh && (
                  <div className="rounded-xl border border-amber-400/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-100">
                    <span className="font-bold">O‘quvchi izohi:</span> {item.izoh}
                  </div>
                )}

                <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3 space-y-2">
                  <div className="text-xs font-semibold text-[var(--v3-xira)]">Savol matni:</div>
                  <div className="text-sm text-[var(--v3-matn)] leading-relaxed">
                    <BoyitilganMatn matn={korsatMatn} />
                  </div>
                  {item.savol?.rasmUrl && (
                    <img
                      src={item.savol.rasmUrl}
                      alt="Savol rasmi"
                      className="max-h-40 rounded-lg border border-white/10 object-contain"
                    />
                  )}
                  {Array.isArray(item.savol?.variantlar) && item.savol.variantlar.length > 0 && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pt-1">
                      {item.savol.variantlar.map((v, idx) => {
                        const harf = String.fromCharCode(65 + idx)
                        const togri = v.id === item.savol.togriId
                        return (
                          <div
                            key={v.id || idx}
                            className={`rounded-lg border px-2.5 py-1.5 text-xs ${
                              togri
                                ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-100'
                                : 'border-white/10 bg-white/[0.02] text-[var(--v3-xira)]'
                            }`}
                          >
                            <span className="font-bold mr-1.5">{harf})</span>
                            <BoyitilganMatn matn={v.matn || (v.rasmUrl ? '[Rasmli variant]' : '')} />
                          </div>
                        )
                      })}
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <input
                    type="text"
                    value={izohlar[item.id] ?? item.adminIzoh ?? ''}
                    onChange={(e) => setIzohlar((prev) => ({ ...prev, [item.id]: e.target.value }))}
                    placeholder="Admin izohi (ixtiyoriy, masalan: C variant to‘g‘rilandi)"
                    className="v3-kirish text-xs py-1.5 px-2.5 flex-1 min-w-[200px]"
                  />

                  {item.holat === 'yangi' ? (
                    <>
                      <button
                        type="button"
                        disabled={band}
                        onClick={() => holatOzgartir(item, 'tuzatildi', true)}
                        className="v3-tugma text-xs py-1.5 px-3 bg-emerald-500/20 border-emerald-400/40 text-emerald-200 disabled:opacity-40"
                      >
                        Tuzatildi
                      </button>
                      <button
                        type="button"
                        disabled={band}
                        onClick={() => holatOzgartir(item, 'rad_etildi', false)}
                        className="v3-tugma text-xs py-1.5 px-3 disabled:opacity-40"
                      >
                        Rad etish
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      disabled={band}
                      onClick={() => holatOzgartir(item, 'yangi', false)}
                      className="v3-tugma text-xs py-1.5 px-3 disabled:opacity-40"
                    >
                      Qayta ochish
                    </button>
                  )}

                  {onOchirTasdiq && (
                    <button
                      type="button"
                      disabled={band}
                      onClick={() =>
                        onOchirTasdiq({
                          sarlavhaTitle: 'Shikoyatni o‘chirish',
                          sarlavha: 'Ushbu savol shikoyatini bazadan butunlay o‘chirasizmi?',
                          tugma: 'Ha, o‘chirish',
                          bajarish: () => ochir(item.id),
                        })
                      }
                      className="v3-tugma text-xs py-1.5 px-3 bg-rose-500/15 border-rose-500/40 text-rose-200 disabled:opacity-40"
                    >
                      O‘chirish
                    </button>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}
    </AdminPanel>
  )
}
