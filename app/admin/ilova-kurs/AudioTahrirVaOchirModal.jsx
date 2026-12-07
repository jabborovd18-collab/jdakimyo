'use client'

import toast from 'react-hot-toast'
import { AdminModal } from '@/components/admin/AdminUI'

export default function AudioTahrirVaOchirModal({
  tahrirAudio,
  setTahrirAudio,
  ochirAudio,
  setOchirAudio,
  amalJarayon,
  setAmalJarayon,
  yukla,
  audioOchirTasdiqla,
}) {
  return (
    <>
      <AdminModal open={Boolean(tahrirAudio)} onClose={() => setTahrirAudio(null)} title="Audio bobni tahrirlash" maxWidth="max-w-md">
        {tahrirAudio && (
          <form
            onSubmit={async (e) => {
              e.preventDefault()
              setAmalJarayon(true)
              try {
                const res = await fetch('/api/admin/ilova-kurs/audio', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({
                    amal: 'tahrir',
                    id: tahrirAudio.id,
                    nomi: tahrirAudio.nomi,
                    darsRaqam: Number(tahrirAudio.darsRaqam) || 0,
                    davomiylikSoniya: tahrirAudio.davomiylikSoniya === '' ? null : Math.max(0, Number(tahrirAudio.davomiylikSoniya) || 0),
                    tavsif: tahrirAudio.tavsif,
                  }),
                })
                const d = await res.json().catch(() => ({}))
                if (!res.ok) {
                  toast.error(d.error || 'Yangilashda xatolik')
                  return
                }
                toast.success('Audio bob yangilandi')
                setTahrirAudio(null)
                await yukla()
              } finally {
                setAmalJarayon(false)
              }
            }}
            className="space-y-3 text-xs"
          >
            <div>
              <label className="block text-xs font-semibold text-[var(--v3-xira)] mb-1">Bob nomi</label>
              <input
                type="text"
                required
                value={tahrirAudio.nomi}
                onChange={(e) => setTahrirAudio({ ...tahrirAudio, nomi: e.target.value })}
                className="v3-kirish w-full text-xs"
              />
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs font-semibold text-[var(--v3-xira)] mb-1">Bob №</label>
                <input
                  type="number"
                  min="0"
                  value={tahrirAudio.darsRaqam}
                  onChange={(e) => setTahrirAudio({ ...tahrirAudio, darsRaqam: e.target.value })}
                  className="v3-kirish w-full text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[var(--v3-xira)] mb-1">Davomiylik (s)</label>
                <input
                  type="number"
                  min="0"
                  value={tahrirAudio.davomiylikSoniya}
                  onChange={(e) => setTahrirAudio({ ...tahrirAudio, davomiylikSoniya: e.target.value })}
                  className="v3-kirish w-full text-xs"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[var(--v3-xira)] mb-1">Qisqa izoh</label>
              <textarea
                rows={2}
                value={tahrirAudio.tavsif}
                onChange={(e) => setTahrirAudio({ ...tahrirAudio, tavsif: e.target.value })}
                className="v3-kirish w-full text-xs"
              />
            </div>
            <div className="flex justify-end gap-2 pt-1">
              <button type="button" onClick={() => setTahrirAudio(null)} className="v3-tugma text-xs py-1.5 px-3">Bekor</button>
              <button type="submit" disabled={amalJarayon} className="v3-tugma v3-tugma-asosiy text-xs py-1.5 px-4 disabled:opacity-50">
                {amalJarayon ? 'Saqlanmoqda...' : 'Saqlash'}
              </button>
            </div>
          </form>
        )}
      </AdminModal>

      <AdminModal open={Boolean(ochirAudio)} onClose={() => setOchirAudio(null)} title="Audio bobni o‘chirish" maxWidth="max-w-sm">
        <div className="space-y-3 text-xs">
          <p className="text-[var(--v3-matn-2)]">
            <strong className="text-[var(--v3-matn)]">{ochirAudio?.nomi}</strong> audio bobini o‘chirmoqchimisiz?
          </p>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setOchirAudio(null)} className="v3-tugma text-xs py-1.5 px-3">Bekor</button>
            <button
              type="button"
              disabled={amalJarayon}
              onClick={audioOchirTasdiqla}
              className="v3-tugma text-xs py-1.5 px-3 bg-rose-500/20 text-rose-200 border-rose-500/40 disabled:opacity-50"
            >
              {amalJarayon ? 'O‘chirilmoqda...' : 'Ha, o‘chirish'}
            </button>
          </div>
        </div>
      </AdminModal>
    </>
  )
}
