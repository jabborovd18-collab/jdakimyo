'use client'

import toast from 'react-hot-toast'
import { AdminModal } from '@/components/admin/AdminUI'

export default function SavolBankiTahrirModali({
  tahrirSavol,
  setTahrirSavol,
  ochirTasdiq,
  setOchirTasdiq,
  amalJarayon,
  setAmalJarayon,
  yukla,
}) {
  return (
    <>
      <AdminModal open={Boolean(tahrirSavol)} onClose={() => setTahrirSavol(null)} title="Savolni tahrirlash" maxWidth="max-w-lg">
        {tahrirSavol && (
          <form
            onSubmit={async (e) => {
              e.preventDefault()
              setAmalJarayon(true)
              try {
                const r = await fetch('/api/admin/ilova-kurs/savol-bank', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({
                    amal: 'tahrir',
                    id: tahrirSavol.id,
                    darsRaqam: Number(tahrirSavol.darsRaqam) || 0,
                    qiyinlik: tahrirSavol.qiyinlik,
                    matn: tahrirSavol.matn,
                    variantlar: tahrirSavol.variantlar,
                    togri: tahrirSavol.togri,
                    izoh: tahrirSavol.izoh,
                  }),
                })
                const d = await r.json().catch(() => ({}))
                if (!r.ok) {
                  toast.error(d.error || 'Saqlashda xatolik')
                  return
                }
                toast.success('Savol yangilandi')
                setTahrirSavol(null)
                await yukla()
              } finally {
                setAmalJarayon(false)
              }
            }}
            className="space-y-3"
          >
            <div className="grid grid-cols-3 gap-2.5">
              <div>
                <label className="block text-xs font-semibold text-[var(--v3-xira)] mb-1">Dars №</label>
                <input
                  type="number"
                  min={0}
                  max={999}
                  value={tahrirSavol.darsRaqam}
                  onChange={(e) => setTahrirSavol({ ...tahrirSavol, darsRaqam: e.target.value })}
                  className="v3-kirish w-full text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[var(--v3-xira)] mb-1">Qiyinlik</label>
                <select
                  value={tahrirSavol.qiyinlik}
                  onChange={(e) => setTahrirSavol({ ...tahrirSavol, qiyinlik: e.target.value })}
                  className="v3-kirish w-full text-xs"
                >
                  <option value="oson">Oson</option>
                  <option value="orta">O‘rta</option>
                  <option value="qiyin">Qiyin</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[var(--v3-xira)] mb-1">To‘g‘ri javob</label>
                <select
                  value={tahrirSavol.togri}
                  onChange={(e) => setTahrirSavol({ ...tahrirSavol, togri: e.target.value })}
                  className="v3-kirish w-full text-xs uppercase"
                >
                  {['a', 'b', 'c', 'd'].map((h) => (
                    <option key={h} value={h}>{h.toUpperCase()}</option>
                  ))}
                </select>
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[var(--v3-xira)] mb-1">Savol matni</label>
              <textarea
                rows={3}
                required
                value={tahrirSavol.matn}
                onChange={(e) => setTahrirSavol({ ...tahrirSavol, matn: e.target.value })}
                className="v3-kirish w-full text-xs"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {['a', 'b', 'c', 'd'].map((harf, idx) => (
                <div key={harf}>
                  <label className="block text-xs font-semibold text-[var(--v3-xira)] mb-0.5 uppercase">Variant {harf}</label>
                  <input
                    type="text"
                    value={tahrirSavol.variantlar[idx] || ''}
                    onChange={(e) => {
                      const arr = [...tahrirSavol.variantlar]
                      arr[idx] = e.target.value
                      setTahrirSavol({ ...tahrirSavol, variantlar: arr })
                    }}
                    className="v3-kirish w-full text-xs"
                  />
                </div>
              ))}
            </div>
            <div>
              <label className="block text-xs font-semibold text-[var(--v3-xira)] mb-1">Yechim izohi</label>
              <textarea
                rows={2}
                value={tahrirSavol.izoh}
                onChange={(e) => setTahrirSavol({ ...tahrirSavol, izoh: e.target.value })}
                className="v3-kirish w-full text-xs"
              />
            </div>
            <div className="flex justify-end gap-2 pt-1">
              <button type="button" onClick={() => setTahrirSavol(null)} className="v3-tugma text-xs py-1.5 px-3">Bekor</button>
              <button type="submit" disabled={amalJarayon} className="v3-tugma v3-tugma-asosiy text-xs py-1.5 px-4 disabled:opacity-50">
                {amalJarayon ? 'Saqlanmoqda...' : 'Saqlash'}
              </button>
            </div>
          </form>
        )}
      </AdminModal>

      <AdminModal open={Boolean(ochirTasdiq)} onClose={() => setOchirTasdiq(null)} title="O‘chirishni tasdiqlang" maxWidth="max-w-sm">
        <div className="space-y-3 text-xs">
          <p className="text-[var(--v3-matn-2)]">
            <strong className="text-[var(--v3-matn)]">{ochirTasdiq?.nom}</strong> ni o‘chirmoqchimisiz?
          </p>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setOchirTasdiq(null)} className="v3-tugma text-xs py-1.5 px-3">Bekor</button>
            <button
              type="button"
              disabled={amalJarayon}
              onClick={async () => {
                if (!ochirTasdiq) return
                setAmalJarayon(true)
                try {
                  const endpoint = ochirTasdiq.turi === 'pdf' ? '/api/admin/ilova-kurs/qollanma' : '/api/admin/ilova-kurs/savol-bank'
                  const r = await fetch(endpoint, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ amal: 'ochir', id: ochirTasdiq.id }),
                  })
                  const d = await r.json().catch(() => ({}))
                  if (!r.ok) {
                    toast.error(d.error || 'O‘chirishda xatolik')
                    return
                  }
                  toast.success(ochirTasdiq.turi === 'pdf' ? 'PDF o‘chirildi' : 'Savol arxivlandi')
                  setOchirTasdiq(null)
                  await yukla()
                } finally {
                  setAmalJarayon(false)
                }
              }}
              className="v3-tugma text-xs py-1.5 px-3 bg-rose-500/20 text-rose-200 border-rose-500/40 disabled:opacity-50"
            >
              {amalJarayon ? 'Bajarilmoqda...' : 'Ha, o‘chirish'}
            </button>
          </div>
        </div>
      </AdminModal>
    </>
  )
}
