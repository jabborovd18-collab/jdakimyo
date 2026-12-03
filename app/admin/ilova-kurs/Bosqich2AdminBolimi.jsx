'use client'

import { useCallback, useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { AdminBadge, AdminEmpty, AdminLoading, AdminPanel } from '@/components/admin/AdminUI'
import { sanaVaqt } from '@/lib/sana'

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

  useEffect(() => {
    if (!qKursId && kurslar[0]?.id) setQKursId(kurslar[0].id)
    if (!sbKursId && kurslar[0]?.id) setSbKursId(kurslar[0].id)
  }, [kurslar, qKursId, sbKursId])

  const yukla = useCallback(async () => {
    setYuklanmoqda(true)
    try {
      if (turi === 'tolovlar') {
        const res = await fetch('/api/admin/ilova-kurs/tolov', { cache: 'no-store' })
        const data = await res.json().catch(() => ({}))
        if (res.ok) setTolovlar(data.tolovlar || [])
      } else {
        const [qRes, sbRes] = await Promise.all([
          fetch('/api/admin/ilova-kurs/qollanma', { cache: 'no-store' }),
          fetch('/api/admin/ilova-kurs/savol-bank', { cache: 'no-store' }),
        ])
        const qData = await qRes.json().catch(() => ({}))
        const sbData = await sbRes.json().catch(() => ({}))
        if (qRes.ok) setQollanmalar(qData.qollanmalar || [])
        if (sbRes.ok) setSavollar(sbData.savollar || [])
      }
    } catch {
      toast.error('Ma’lumotlarni yuklab bo‘lmadi')
    } finally {
      setYuklanmoqda(false)
    }
  }, [turi])

  useEffect(() => {
    yukla()
  }, [yukla])

  const tolovQaror = async (tolovId, qaror) => {
    const res = await fetch('/api/admin/ilova-kurs/tolov', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ tolovId, qaror }),
    })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) {
      toast.error(data.error || 'Xatolik')
      return
    }
    toast.success(qaror === 'tasdiqlash' ? 'To‘lov tasdiqlandi ✓' : 'To‘lov rad etildi')
    await yukla()
    onYangila?.()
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
  }

  if (yuklanmoqda) return <AdminLoading />

  if (turi === 'tolovlar') {
    return (
      <AdminPanel>
        <div className="flex items-center justify-between gap-2 mb-4">
          <div>
            <h2 className="text-base font-bold text-[var(--v3-matn)]">Karta to‘lovlari va Cheklar</h2>
            <p className="text-xs text-[var(--v3-xira)]">
              O‘quvchilar yuklagan cheklar Telegram botingizga ham keladi; shu yerdan ham tasdiqlashingiz mumkin.
            </p>
          </div>
          <button type="button" onClick={yukla} className="v3-tugma text-xs py-1.5 px-3">
            Yangilash
          </button>
        </div>

        {tolovlar.length === 0 ? (
          <AdminEmpty ikon="pul" title="Hali to‘lovlar yo‘q" description="O‘quvchilar chek yuklagach shu yerda ko‘rinadi." />
        ) : (
          <div className="space-y-3">
            {tolovlar.map((t) => {
              const tahlil = t.aiTahlil && typeof t.aiTahlil === 'object' ? t.aiTahlil : null
              return (
                <div
                  key={t.id}
                  className="rounded-xl border border-[var(--v3-chiziq)] bg-[var(--v3-yuza)] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-sm text-[var(--v3-matn)]">
                        {t.user?.fullName || t.user?.username} (@{t.user?.username})
                      </span>
                      <AdminBadge
                        tone={t.holat === 'tasdiqlandi' ? 'success' : t.holat === 'kutilmoqda' ? 'warning' : 'danger'}
                      >
                        {t.holat}
                      </AdminBadge>
                    </div>
                    <div className="text-xs text-[var(--v3-xira)]">
                      {t.kurs?.nomi} · Noyob summa:{' '}
                      <strong className="text-cyan-300">{Number(t.noyobSumma).toLocaleString('uz-UZ')} so‘m</strong>{' '}
                      · <span className="font-mono">{t.tranzaksiyaId}</span> · {sanaVaqt(t.createdAt)}
                    </div>
                    {tahlil && (
                      <div className="text-[11px] text-amber-200">
                        Chek tahlili: {tahlil.aniqlanganSumma ? `${Number(tahlil.aniqlanganSumma).toLocaleString('uz-UZ')} so‘m` : 'o‘qilmadi'}{' '}
                        {tahlil.summaMos ? '✅ mos' : '⚠️ tekshiring'} {tahlil.qisqaIzoh ? `— ${tahlil.qisqaIzoh}` : ''}
                      </div>
                    )}
                    {t.chekRasmUrl && (
                      <a
                        href={t.chekRasmUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-block text-xs text-cyan-300 underline"
                      >
                        Chek rasmini ko‘rish ↗
                      </a>
                    )}
                  </div>

                  {t.holat === 'kutilmoqda' && (
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => tolovQaror(t.id, 'tasdiqlash')}
                        className="v3-tugma v3-tugma-asosiy text-xs py-1.5 px-3"
                      >
                        ✅ Tasdiqlash
                      </button>
                      <button
                        type="button"
                        onClick={() => tolovQaror(t.id, 'rad')}
                        className="v3-tugma text-xs py-1.5 px-3 text-rose-300 border-rose-500/40"
                      >
                        ❌ Rad
                      </button>
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </AdminPanel>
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

        <form onSubmit={pdfYukla} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 mb-4">
          <select value={qKursId} onChange={(e) => setQKursId(e.target.value)} className="v3-kirish text-xs">
            {kurslar.map((k) => (
              <option key={k.id} value={k.id}>{k.nomi}</option>
            ))}
          </select>
          <input
            type="number"
            min={0}
            max={999}
            value={qDars}
            onChange={(e) => setQDars(e.target.value)}
            placeholder="Dars №"
            className="v3-kirish text-xs"
          />
          <input
            type="text"
            required
            value={qNomi}
            onChange={(e) => setQNomi(e.target.value)}
            placeholder="Qo‘llanma nomi (1-dars konspekti)"
            className="v3-kirish text-xs"
          />
          <input
            type="number"
            min={15}
            max={3600}
            value={qMinSoniya}
            onChange={(e) => setQMinSoniya(e.target.value)}
            placeholder="Min o‘qish (soniya)"
            className="v3-kirish text-xs"
          />
          <input
            type="file"
            accept="application/pdf"
            onChange={(e) => setQFayl(e.target.files?.[0] || null)}
            className="text-xs text-[var(--v3-xira)]"
          />
          <button
            type="submit"
            disabled={yuklayapti}
            className="v3-tugma v3-tugma-asosiy text-xs py-2 px-4 sm:col-span-2 lg:col-span-5 justify-self-start"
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
                onClick={async () => {
                  await fetch('/api/admin/ilova-kurs/qollanma', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ amal: 'ochir', id: q.id }),
                  })
                  yukla()
                }}
                className="text-rose-300 hover:underline shrink-0"
              >
                O‘chirish
              </button>
            </div>
          ))}
        </div>
      </AdminPanel>

      {/* Dars Savollar Banki */}
      <AdminPanel>
        <h2 className="text-base font-bold text-[var(--v3-matn)] mb-1">Dars Savollar Banki ({savollar.length} ta)</h2>
        <p className="text-xs text-[var(--v3-xira)] mb-3">
          Har urinishda tasodifiy savollar to‘plami tushishi uchun darsga 30–50 talik JSON savol banki import qiling.
        </p>

        <form onSubmit={bankImport} className="space-y-2.5 mb-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <select value={sbKursId} onChange={(e) => setSbKursId(e.target.value)} className="v3-kirish text-xs">
              {kurslar.map((k) => (
                <option key={k.id} value={k.id}>{k.nomi}</option>
              ))}
            </select>
            <input
              type="number"
              min={0}
              max={999}
              value={sbDars}
              onChange={(e) => setSbDars(e.target.value)}
              placeholder="Dars №"
              className="v3-kirish text-xs"
            />
            <select value={sbQiyinlik} onChange={(e) => setSbQiyinlik(e.target.value)} className="v3-kirish text-xs">
              <option value="oson">Oson</option>
              <option value="orta">O‘rta</option>
              <option value="qiyin">Qiyin</option>
            </select>
          </div>
          <textarea
            rows={4}
            value={sbJson}
            onChange={(e) => setSbJson(e.target.value)}
            placeholder='[{"matn":"Savol?","variantlar":["A","B","C","D"],"togri":"a","izoh":"Izoh"}]'
            className="v3-kirish w-full text-xs font-mono"
          />
          <button type="submit" className="v3-tugma v3-tugma-asosiy text-xs py-2 px-4">
            Savollar bankiga import qilish
          </button>
        </form>
      </AdminPanel>
    </div>
  )
}
