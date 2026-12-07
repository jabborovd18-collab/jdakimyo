'use client'

import BoyitilganMatn from '@/components/BoyitilganMatn'
import Ikon from '@/components/Ikon'

export default function TestSavollarRoyxatMuharrir({
  savollar,
  setSavollar,
  qulflangan,
  savolYangila,
  variantYangila,
  rasmBiriktir,
  boshSavol,
}) {
  return (
    <div className="space-y-3 max-h-[45vh] overflow-y-auto pr-1">
      {savollar.map((s, sIdx) => (
        <div key={s.id || sIdx} className="rounded-xl border border-[var(--v3-chiziq)] bg-[var(--v3-yuza)] p-3 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-[var(--v3-urgu)]">{sIdx + 1}-savol</span>
            <div className="flex items-center gap-2">
              <label className="text-xs text-[var(--v3-xira)] cursor-pointer hover:text-[var(--v3-matn)] inline-flex items-center gap-1">
                <Ikon nom="rasm" olcham={13} />
                Rasm
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => rasmBiriktir(sIdx, e)}
                  className="hidden"
                />
              </label>
              {!qulflangan && savollar.length > 0 && (
                <button
                  type="button"
                  onClick={() => setSavollar((prev) => prev.filter((_, i) => i !== sIdx))}
                  className="text-xs text-rose-300 hover:underline"
                >
                  O‘chirish
                </button>
              )}
            </div>
          </div>

          <textarea
            rows={2}
            value={s.matn}
            onChange={(e) => savolYangila(sIdx, { matn: e.target.value })}
            placeholder="Savol matni ($H_2SO_4$ kabi formulalar ishlaydi)..."
            className="v3-kirish w-full text-xs"
          />
          {String(s.matn || '').trim() && (
            <div className="rounded-lg border border-cyan-400/20 bg-cyan-500/5 px-2.5 py-1.5 text-xs text-slate-200">
              <span className="text-xs font-bold text-cyan-300 mr-1.5">Ko‘rinish:</span>
              <BoyitilganMatn matn={s.matn} />
            </div>
          )}

          {s.rasmUrl && (
            <div className="flex items-center gap-2 text-xs text-emerald-300">
              <a href={s.rasmUrl} target="_blank" rel="noopener noreferrer" className="underline truncate max-w-xs">
                Rasm biriktirilgan
              </a>
              <button type="button" onClick={() => savolYangila(sIdx, { rasmUrl: null })} className="text-rose-300">
                (Olib tashlash)
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {s.variantlar.map((v, vIdx) => (
              <div key={v.id} className="flex items-center gap-1.5">
                <input
                  type="radio"
                  name={`togri-${s.id}-${sIdx}`}
                  checked={s.togriId === v.id}
                  disabled={qulflangan}
                  onChange={() => savolYangila(sIdx, { togriId: v.id })}
                  title="To'g'ri javob"
                />
                <span className="text-xs font-bold uppercase text-[var(--v3-xira)] w-4">{v.id}</span>
                <input
                  type="text"
                  value={v.matn}
                  onChange={(e) => variantYangila(sIdx, vIdx, e.target.value)}
                  placeholder={`${v.id.toUpperCase()} varianti`}
                  className="v3-kirish flex-1 text-xs py-1.5"
                />
              </div>
            ))}
          </div>
          {s.variantlar.some((v) => /\$|\\ce/.test(String(v.matn || ''))) && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 rounded-lg border border-[var(--v3-chiziq)] bg-black/20 p-2 text-xs text-slate-300">
              {s.variantlar.map((v) => (
                <div key={`prev-${v.id}`} className="flex items-start gap-1">
                  <span className="font-bold uppercase text-[var(--v3-xira)]">{v.id})</span>
                  <BoyitilganMatn matn={v.matn || '—'} className="[&_p]:inline space-y-0" />
                </div>
              ))}
            </div>
          )}

          <input
            type="text"
            value={s.izoh || ''}
            onChange={(e) => savolYangila(sIdx, { izoh: e.target.value })}
            placeholder="Yechim / izoh (ixtiyoriy)"
            className="v3-kirish w-full text-xs py-1.5"
          />
          {String(s.izoh || '').trim() && /\$|\\ce/.test(s.izoh) && (
            <div className="rounded-lg border border-emerald-400/20 bg-emerald-500/5 px-2.5 py-1.5 text-xs text-slate-200">
              <span className="text-xs font-bold text-emerald-300 mr-1.5">Izoh ko‘rinishi:</span>
              <BoyitilganMatn matn={s.izoh} />
            </div>
          )}
        </div>
      ))}

      {!qulflangan && (
        <button
          type="button"
          onClick={() => setSavollar((prev) => [...prev, boshSavol(prev.length + 1)])}
          className="v3-tugma w-full justify-center text-xs py-2"
        >
          <Ikon nom="qosh" olcham={14} />
          Yana savol qo‘shish
        </button>
      )}
    </div>
  )
}
