'use client'

import { useEffect, useMemo, useState } from 'react'
import Ikon from '@/components/Ikon'
import IlovaVideoPleyer, { davomiylikFormat } from './IlovaVideoPleyer'

export default function IlovaVideolarBolimi({
  videolar = [],
  username = '',
  userId = '',
  fokusVideoId = null,
  onTugallandi = null,
  onOrqaga,
}) {
  const [bolimFiltr, setBolimFiltr] = useState('barchasi')
  const [darsFiltr, setDarsFiltr] = useState('barchasi')
  const [ochiqVideoId, setOchiqVideoId] = useState(fokusVideoId)

  useEffect(() => {
    if (fokusVideoId) setOchiqVideoId(fokusVideoId)
  }, [fokusVideoId])

  const darslarRoyxati = useMemo(() => {
    const s = new Set(videolar.map((v) => v.darsRaqam).filter((n) => n > 0))
    return [...s].sort((a, b) => a - b)
  }, [videolar])

  const filtrlangan = useMemo(() => {
    return videolar.filter((v) => {
      if (bolimFiltr !== 'barchasi' && v.bolim !== bolimFiltr) return false
      if (darsFiltr !== 'barchasi' && String(v.darsRaqam) !== darsFiltr) return false
      return true
    })
  }, [videolar, bolimFiltr, darsFiltr])

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onOrqaga}
          className="jda-bosish inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs font-bold text-slate-200"
        >
          <Ikon nom="chap" olcham={14} />
          Markazga
        </button>
        <div className="text-right">
          <h2 className="text-sm font-extrabold text-white">Video Kutubxona</h2>
          <p className="text-[11px] text-slate-400">{filtrlangan.length} ta video</p>
        </div>
      </div>

      {/* Tur va dars filtrlari */}
      <div className="flex flex-wrap items-center gap-2">
        {[
          { id: 'barchasi', label: 'Barchasi' },
          { id: 'usul', label: 'Masala usullari' },
          { id: 'dars', label: 'Dars videolari' },
        ].map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={() => setBolimFiltr(f.id)}
            className={`jda-bosish rounded-full px-3 py-1.5 text-xs font-bold ${
              bolimFiltr === f.id
                ? 'bg-cyan-500 text-slate-950'
                : 'border border-white/10 bg-[#0d142c] text-slate-300'
            }`}
          >
            {f.label}
          </button>
        ))}

        {darslarRoyxati.length > 0 && (
          <select
            value={darsFiltr}
            onChange={(e) => setDarsFiltr(e.target.value)}
            className="ml-auto rounded-xl border border-white/15 bg-[#0d142c] px-2.5 py-1.5 text-xs text-slate-200 outline-none"
          >
            <option value="barchasi">Barcha darslar</option>
            {darslarRoyxati.map((d) => (
              <option key={d} value={String(d)}>
                {d}-dars
              </option>
            ))}
          </select>
        )}
      </div>

      {filtrlangan.length === 0 ? (
        <div className="rounded-2xl border border-white/10 bg-[#0d142c] py-10 px-4 text-center space-y-1.5">
          <div className="text-xs font-bold text-slate-300">Hozircha tasdiqlangan videolar yo‘q</div>
          <p className="text-[11px] text-slate-500">
            Ustoz video yuklab tasdiqlagach shu yerda chiqadi.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtrlangan.map((v) => {
            const ochiq = ochiqVideoId === v.id
            const vaqt = davomiylikFormat(v.davomiylikSoniya || v.korish?.jamiSoniya)
            return (
              <div
                key={v.id}
                className="rounded-2xl border border-white/10 bg-[#0d142c] p-4 space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5 text-[10.5px] font-bold">
                      <span className="text-cyan-300">{v.kursNomi}</span>
                      {v.darsRaqam > 0 && (
                        <span className="rounded-full bg-white/10 px-2 py-0.5 text-slate-200">
                          {v.darsRaqam}-dars
                        </span>
                      )}
                      {v.turRaqami > 0 && (
                        <span className="rounded-full bg-fuchsia-500/20 px-2 py-0.5 text-fuchsia-200">
                          {v.turRaqami}-usul
                        </span>
                      )}
                      {v.bolim === 'dars' && (
                        <span className="rounded-full bg-cyan-500/20 px-2 py-0.5 text-cyan-200">
                          Nazariy dars
                        </span>
                      )}
                      {vaqt && <span className="text-slate-400 font-mono">{vaqt}</span>}
                      {v.korish?.tugallandi ? (
                        <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 text-emerald-300">
                          Ko‘rildi ✓
                        </span>
                      ) : v.majburiyKorish || v.bolim === 'dars' ? (
                        <span className="rounded-full bg-amber-500/20 px-2 py-0.5 text-amber-200">
                          Majburiy ({v.korish?.foiz || 0}%)
                        </span>
                      ) : null}
                    </div>
                    <h3 className="text-sm font-extrabold text-white mt-1">{v.nomi}</h3>
                    {v.tavsif && (
                      <p className="text-xs text-slate-300 mt-1 leading-relaxed">{v.tavsif}</p>
                    )}
                  </div>
                  {v.holat === 'qoralama' && (
                    <span className="shrink-0 rounded-full bg-amber-500/20 px-2 py-0.5 text-[10px] font-bold text-amber-300">
                      Yashirin (Admin)
                    </span>
                  )}
                </div>

                {ochiq ? (
                  <IlovaVideoPleyer
                    video={v}
                    username={username}
                    userId={userId}
                    avtomatikOch
                    onTugallandi={onTugallandi}
                  />
                ) : (
                  <button
                    type="button"
                    onClick={() => setOchiqVideoId(v.id)}
                    className="jda-bosish w-full flex items-center justify-center gap-2 rounded-xl border border-cyan-400/35 bg-cyan-500/15 py-2.5 text-xs font-extrabold text-cyan-200"
                  >
                    <Ikon nom="play" olcham={14} />
                    {v.korish?.maxSoniya > 5 && !v.korish?.tugallandi
                      ? `Davom ettirish (${v.korish.foiz}%)`
                      : 'Videoni ochish'}
                  </button>
                )}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
