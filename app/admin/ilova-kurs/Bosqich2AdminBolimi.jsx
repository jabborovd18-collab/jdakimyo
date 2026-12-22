'use client'

import { useCallback, useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { AdminBadge, AdminEmpty, AdminLoading, AdminPanel } from '@/components/admin/AdminUI'
import AdminTolovlarBolimi from './AdminTolovlarBolimi'
import SavolBankiTahrirModali from './SavolBankiTahrirModali'

/**
 * Bosqich 2 Admin bo'limi:
 *  - turi === 'tolovlar': Chekli to'lovlarni ko'rish va 1-klik tasdiqlash / rad etish
 *  - turi === 'qollanmalar': Himoyalangan PDF qo'llanmalar va dars Savollar bankini boshqarish
 */
export default function Bosqich2AdminBolimi({ turi = 'tolovlar', kurslar = [], onYangila = null }) {
  const [yuklanmoqda, setYuklanmoqda] = useState(true)
  const [tolovlar, setTolovlar] = useState([])
  const [qollanmalar, setQollanmalar] = useState([])
  const [savollar, setSavollar] = useState([])
  const [sbJami, setSbJami] = useState(0)
  const [sbSahifa, setSbSahifa] = useState(1)
  const [sbSahifalar, setSbSahifalar] = useState(1)
  const [sbFiltrKursId, setSbFiltrKursId] = useState('')
  const [sbYuklanmoqda, setSbYuklanmoqda] = useState(false)

  // Yangi PDF qo'llanma formasi
  const [qKursId, setQKursId] = useState(kurslar[0]?.id || '')
  const [qDars, setQDars] = useState('1')
  const [qNomi, setQNomi] = useState('')
  const [qMinSoniya, setQMinSoniya] = useState('120')
  const [qFayl, setQFayl] = useState(null)
  const [yuklayapti, setYuklayapti] = useState(false)

  // Savollar banki import formasi
  const [sbKursId, setSbKursId] = useState(kurslar[0]?.id || '')
  const [sbDars, setSbDars] = useState('1')
  const [sbQiyinlik, setSbQiyinlik] = useState('orta')
  const [sbJson, setSbJson] = useState('')
  const [sbQidir, setSbQidir] = useState('')
  const [ochirTasdiq, setOchirTasdiq] = useState(null) // { turi: 'pdf' | 'savol', id, nom }
  const [tahrirSavol, setTahrirSavol] = useState(null)
  const [amalJarayon, setAmalJarayon] = useState(false)

  useEffect(() => {
    if (!qKursId && kurslar[0]?.id) setQKursId(kurslar[0].id)
    if (!sbKursId && kurslar[0]?.id) setSbKursId(kurslar[0].id)
  }, [kurslar, qKursId, sbKursId])

  const savolBankYukla = useCallback(async ({ kursId = sbFiltrKursId, q = sbQidir, page = sbSahifa } = {}) => {
    setSbYuklanmoqda(true)
    try {
      const sp = new URLSearchParams({ limit: '60', page: String(page) })
      if (kursId) sp.set('kursId', kursId)
      if (q.trim()) sp.set('q', q.trim())
      const sbRes = await fetch(`/api/admin/ilova-kurs/savol-bank?${sp.toString()}`, { cache: 'no-store' })
      const sbData = await sbRes.json().catch(() => ({}))
      if (sbRes.ok) {
        setSavollar(sbData.savollar || [])
        setSbJami(Number(sbData.jami ?? sbData.savollar?.length ?? 0))
        setSbSahifalar(Math.max(1, Number(sbData.sahifalar) || 1))
      }
    } catch {
      toast.error('Savollar bankini yuklab bo‘lmadi')
    } finally {
      setSbYuklanmoqda(false)
    }
  }, [sbFiltrKursId, sbQidir, sbSahifa])

  const yukla = useCallback(async () => {
    setYuklanmoqda(true)
    try {
      if (turi === 'tolovlar') {
        const res = await fetch('/api/admin/ilova-kurs/tolov', { cache: 'no-store' })
        const data = await res.json().catch(() => ({}))
        if (res.ok) setTolovlar(data.tolovlar || [])
      } else {
        const [qRes] = await Promise.all([
          fetch('/api/admin/ilova-kurs/qollanma', { cache: 'no-store' }),
          savolBankYukla({ kursId: sbFiltrKursId, q: sbQidir, page: sbSahifa }),
        ])
        const qData = await qRes.json().catch(() => ({}))
        if (qRes.ok) setQollanmalar(qData.qollanmalar || [])
      }
    } catch {
      toast.error('Ma’lumotlarni yuklab bo‘lmadi')
    } finally {
      setYuklanmoqda(false)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [turi])

  useEffect(() => {
    yukla()
  }, [yukla])

  useEffect(() => {
    if (turi === 'tolovlar' || yuklanmoqda) return undefined
    const t = setTimeout(() => {
      savolBankYukla({ kursId: sbFiltrKursId, q: sbQidir, page: sbSahifa })
    }, 220)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sbFiltrKursId, sbQidir, sbSahifa])

  const tolovQaror = async (tolovId, qaror, izoh = '') => {
    setAmalJarayon(true)
    try {
      const res = await fetch('/api/admin/ilova-kurs/tolov', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tolovId, qaror, izoh }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        toast.error(data.error || 'Xatolik')
        return false
      }
      toast.success(qaror === 'tasdiqlash' ? 'To‘lov tasdiqlandi ✓' : 'To‘lov rad etildi')
      await yukla()
      onYangila?.()
      return true
    } finally {
      setAmalJarayon(false)
    }
  }

  const pdfYukla = async (e) => {
    e.preventDefault()
    if (!qKursId || !qNomi.trim() || !qFayl) {
      toast.error('Kurs, nomi va PDF faylni tanlang')
      return
    }
    setYuklayapti(true)
    try {
      const fd = new FormData()
      fd.append('kursId', qKursId)
      fd.append('darsRaqam', qDars)
      fd.append('nomi', qNomi.trim())
      fd.append('minOqishSoniya', qMinSoniya)
      fd.append('majburiy', 'true')
      fd.append('file', qFayl)
      const res = await fetch('/api/admin/ilova-kurs/qollanma', { method: 'POST', body: fd })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        toast.error(data.error || 'PDF yuklanmadi')
        return
      }
      toast.success('PDF qo‘llanma yuklandi ✓')
      setQNomi('')
      setQFayl(null)
      await yukla()
    } finally {
      setYuklayapti(false)
    }
  }

  const bankImport = async (e) => {
    e.preventDefault()
    let parsed
    try {
      parsed = JSON.parse(sbJson)
    } catch {
      toast.error('JSON formati noto‘g‘ri')
      return
    }
    setAmalJarayon(true)
    try {
      const res = await fetch('/api/admin/ilova-kurs/savol-bank', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          amal: 'import',
          kursId: sbKursId,
          darsRaqam: Number(sbDars) || 0,
          qiyinlik: sbQiyinlik,
          savollar: parsed,
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        toast.error(data.error || 'Import xatosi')
        return
      }
      toast.success(`${data.qoshildi || 0} ta savol bankka qo‘shildi ✓`)
      setSbJson('')
      await yukla()
    } finally {
      setAmalJarayon(false)
    }
  }

  if (yuklanmoqda) return <AdminLoading />

  if (turi === 'tolovlar') {
    return (
      <AdminTolovlarBolimi
        tolovlar={tolovlar}
        amalJarayon={amalJarayon}
        yukla={yukla}
        tolovQaror={tolovQaror}
      />
    )
  }

  return (
    <div className="space-y-5">
      {/* PDF Qo'llanma yuklash */}
      <AdminPanel>
        <h2 className="text-base font-bold text-[var(--v3-matn)] mb-1">Himoyalangan PDF Qo‘llanmalar</h2>
        <p className="text-xs text-[var(--v3-xira)] mb-3">
          Yuklangan PDF ilova ichida yuklab olishsiz (canvas) ko‘rsatiladi va keyingi darsni ochish zanjiriga kiradi.
        </p>

        <form onSubmit={pdfYukla} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 mb-4 items-end">
          <div>
            <label className="block text-[11px] font-semibold text-[var(--v3-xira)] mb-1">Kurs</label>
            <select value={qKursId} onChange={(e) => setQKursId(e.target.value)} className="v3-kirish w-full text-xs">
              {kurslar.map((k) => (
                <option key={k.id} value={k.id}>{k.nomi}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-[var(--v3-xira)] mb-1">Dars №</label>
            <input
              type="number"
              min={0}
              max={999}
              value={qDars}
              onChange={(e) => setQDars(e.target.value)}
              placeholder="1"
              className="v3-kirish w-full text-xs"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-[var(--v3-xira)] mb-1">Qo‘llanma nomi</label>
            <input
              type="text"
              required
              value={qNomi}
              onChange={(e) => setQNomi(e.target.value)}
              placeholder="1-dars konspekti"
              className="v3-kirish w-full text-xs"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-[var(--v3-xira)] mb-1">Min o‘qish (soniya)</label>
            <input
              type="number"
              min={15}
              max={3600}
              value={qMinSoniya}
              onChange={(e) => setQMinSoniya(e.target.value)}
              placeholder="120"
              className="v3-kirish w-full text-xs"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-[var(--v3-xira)] mb-1">PDF fayl</label>
            <input
              type="file"
              accept="application/pdf"
              onChange={(e) => setQFayl(e.target.files?.[0] || null)}
              className="w-full text-xs text-[var(--v3-xira)]"
            />
          </div>
          <button
            type="submit"
            disabled={yuklayapti}
            className="v3-tugma v3-tugma-asosiy text-xs py-2 px-4 sm:col-span-2 lg:col-span-5 justify-self-start disabled:opacity-50"
          >
            {yuklayapti ? 'Yuklanmoqda...' : 'PDF Qo‘llanma yuklash'}
          </button>
        </form>

        <div className="space-y-2">
          {qollanmalar.map((q) => (
            <div
              key={q.id}
              className="rounded-xl border border-[var(--v3-chiziq)] bg-[var(--v3-yuza)] px-3 py-2 flex items-center justify-between gap-2 text-xs"
            >
              <div className="min-w-0">
                <span className="font-bold text-[var(--v3-matn)]">{q.nomi}</span>{' '}
                <span className="text-[var(--v3-xira)]">
                  · {q.kurs?.nomi} · {q.darsRaqam}-dars · {q.betlarSoni} bet · min {q.minOqishSoniya}s · {q._count?.oqishlar || 0} o‘quvchi
                </span>
              </div>
              <button
                type="button"
                disabled={amalJarayon}
                onClick={() => setOchirTasdiq({ turi: 'pdf', id: q.id, nom: q.nomi })}
                className="text-rose-300 hover:underline shrink-0 disabled:opacity-40"
              >
                O‘chirish
              </button>
            </div>
          ))}
        </div>
      </AdminPanel>

      {/* Dars Savollar Banki */}
      <AdminPanel>
        <h2 className="text-base font-bold text-[var(--v3-matn)] mb-1">Dars Savollar Banki ({sbJami} ta)</h2>
        <p className="text-xs text-[var(--v3-xira)] mb-3">
          Har urinishda tasodifiy savollar to‘plami tushishi uchun darsga 30–50 talik JSON savol banki import qiling.
        </p>

        <form onSubmit={bankImport} className="space-y-2.5 mb-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div>
              <label className="block text-[11px] font-semibold text-[var(--v3-xira)] mb-1">Kurs</label>
              <select value={sbKursId} onChange={(e) => setSbKursId(e.target.value)} className="v3-kirish w-full text-xs">
                {kurslar.map((k) => (
                  <option key={k.id} value={k.id}>{k.nomi}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[var(--v3-xira)] mb-1">Dars №</label>
              <input
                type="number"
                min={0}
                max={999}
                value={sbDars}
                onChange={(e) => setSbDars(e.target.value)}
                placeholder="1"
                className="v3-kirish w-full text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[var(--v3-xira)] mb-1">Qiyinlik darajasi</label>
              <select value={sbQiyinlik} onChange={(e) => setSbQiyinlik(e.target.value)} className="v3-kirish w-full text-xs">
                <option value="oson">Oson</option>
                <option value="orta">O‘rta</option>
                <option value="qiyin">Qiyin</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-[var(--v3-xira)] mb-1">Savollar JSON massivi</label>
            <textarea
              rows={4}
              value={sbJson}
              onChange={(e) => setSbJson(e.target.value)}
              placeholder='[{"matn":"Savol?","variantlar":["A","B","C","D"],"togri":"a","izoh":"Izoh"}]'
              className="v3-kirish w-full text-xs font-mono"
            />
          </div>
          <button type="submit" disabled={amalJarayon} className="v3-tugma v3-tugma-asosiy text-xs py-2 px-4 disabled:opacity-40">
            {amalJarayon ? 'Import qilinmoqda...' : 'Savollar bankiga import qilish'}
          </button>
        </form>

        <div className="space-y-2 border-t border-[var(--v3-chiziq)] pt-3">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <select
              value={sbFiltrKursId}
              onChange={(e) => {
                setSbFiltrKursId(e.target.value)
                setSbSahifa(1)
              }}
              aria-label="Kurs bo‘yicha filtrlash"
              className="v3-kirish w-full text-xs"
            >
              <option value="">Barcha kurslar</option>
              {kurslar.map((k) => (
                <option key={k.id} value={k.id}>{k.nomi}</option>
              ))}
            </select>
            <input
              type="text"
              value={sbQidir}
              onChange={(e) => {
                setSbQidir(e.target.value)
                setSbSahifa(1)
              }}
              placeholder="Savol bankidan qidirish (matn yoki dars №)..."
              className="v3-kirish w-full text-xs sm:col-span-2"
            />
          </div>
          {sbYuklanmoqda && <div className="text-xs text-[var(--v3-xira)]">Yuklanmoqda…</div>}
          <div className="max-h-72 overflow-y-auto space-y-2">
            {savollar.map((s) => {
                const varMatnlar = Array.isArray(s.variantlar)
                  ? [0, 1, 2, 3].map((idx) => {
                      const v = s.variantlar[idx]
                      return typeof v === 'string' ? v : v?.matn || ''
                    })
                  : ['', '', '', '']
                return (
                  <div
                    key={s.id}
                    className="rounded-xl border border-[var(--v3-chiziq)] bg-[var(--v3-yuza)] px-3 py-2 flex items-start justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <span className="font-bold text-cyan-300">{s.darsRaqam}-dars</span> ·{' '}
                      <span className="text-[var(--v3-xira)]">{s.qiyinlik}</span>
                      <div className="text-[var(--v3-matn)] line-clamp-2 mt-0.5">{s.matn}</div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          setTahrirSavol({
                            id: s.id,
                            darsRaqam: String(s.darsRaqam ?? 1),
                            qiyinlik: s.qiyinlik || 'orta',
                            matn: s.matn || '',
                            variantlar: varMatnlar,
                            togri: s.togriId || 'a',
                            izoh: s.izoh || '',
                          })
                        }
                        className="text-sky-300 hover:underline"
                      >
                        Tahrir
                      </button>
                      <button
                        type="button"
                        disabled={amalJarayon}
                        onClick={() => setOchirTasdiq({ turi: 'savol', id: s.id, nom: `${s.darsRaqam}-dars savoli` })}
                        className="text-rose-300 hover:underline disabled:opacity-40"
                      >
                        O‘chirish
                      </button>
                    </div>
                  </div>
                )
              })}
          </div>
          {sbSahifalar > 1 && (
            <div className="flex items-center justify-between pt-1 text-xs text-[var(--v3-xira)]">
              <button
                type="button"
                disabled={sbSahifa <= 1 || sbYuklanmoqda}
                onClick={() => setSbSahifa((p) => Math.max(1, p - 1))}
                className="v3-tugma text-xs py-1 px-3 disabled:opacity-40"
              >
                ← Oldingi
              </button>
              <span>{sbSahifa} / {sbSahifalar} sahifa ({sbJami} ta)</span>
              <button
                type="button"
                disabled={sbSahifa >= sbSahifalar || sbYuklanmoqda}
                onClick={() => setSbSahifa((p) => Math.min(sbSahifalar, p + 1))}
                className="v3-tugma text-xs py-1 px-3 disabled:opacity-40"
              >
                Keyingi →
              </button>
            </div>
          )}
        </div>
      </AdminPanel>

      <SavolBankiTahrirModali
        tahrirSavol={tahrirSavol}
        setTahrirSavol={setTahrirSavol}
        ochirTasdiq={ochirTasdiq}
        setOchirTasdiq={setOchirTasdiq}
        amalJarayon={amalJarayon}
        setAmalJarayon={setAmalJarayon}
        yukla={yukla}
      />
    </div>
  )
}
