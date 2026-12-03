'use client'

import { useEffect, useMemo, useState } from 'react'
import Ikon from '@/components/Ikon'
import IlovaVideoPleyer, { davomiylikFormat } from './IlovaVideoPleyer'

export default function IlovaVideolarBolimi({
  videolar = [],
  username = '',
  userId = '',
  fokusVideoId = null,
  fokusVideoQism = null,
  onTugallandi = null,
  onOrqaga,
}) {
  const [bolimFiltr, setBolimFiltr] = useState('barchasi')
  const [darsFiltr, setDarsFiltr] = useState('barchasi')
  const [ochiqVideoId, setOchiqVideoId] = useState(fokusVideoId)

  useEffect(() => {
    if (fokusVideoId) {
      setOchiqVideoId(fokusVideoId)
      setBolimFiltr('barchasi')
      setDarsFiltr('barchasi')
    }
  }, [fokusVideoId])

  const darslarRoyxati = useMemo(() => {
    const s = new Set(videolar.map((v) => v.darsRaqam).filter((n) => n > 0))
    return [...s].sort((a, b) => a - b)
  }, [videolar])

  const aktivVideo = useMemo(
    () => (ochiqVideoId ? videolar.find((v) => v.id === ochiqVideoId) || null : null),
    [videolar, ochiqVideoId],
  )

  const filtrlangan = useMemo(() => {
    return videolar.filter((v) => {
      if (bolimFiltr !== 'barchasi' && v.bolim !== bolimFiltr) return false
      if (darsFiltr !== 'barchasi' && String(v.darsRaqam) !== darsFiltr) return false
      return true
    })
  }, [videolar, bolimFiltr, darsFiltr])

  const videoniTanla = (vidId) => {
    setOchiqVideoId(vidId)
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' })
    }
  }

  return (
    <div className="mx-auto max-w-4xl space-y-4">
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

      {/* Yuqorida keng kinozal (theater) pleyer — kompyuter va telefonda birinchi bo'lib ko'rinadi */}
      {aktivVideo && (
        <div className="rounded-3xl border border-cyan-400/35 bg-[#0b122b] p-3 sm:p-4 space-y-3 shadow-[0_14px_40px_rgba(6,182,212,0.12)]">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5 text-[10.5px] font-bold">
                <span className="text-cyan-300">{aktivVideo.kursNomi}</span>
                {aktivVideo.darsRaqam > 0 && (
                  <span className="rounded-full bg-white/10 px-2 py-0.5 text-slate-200">
                    {aktivVideo.darsRaqam}-dars
                  </span>
                )}
                {aktivVideo.turRaqami > 0 && (
                  <span className="rounded-full bg-fuchsia-500/20 px-2 py-0.5 text-fuchsia-200">
                    {aktivVideo.turRaqami}-usul
                  </span>
                )}
                {aktivVideo.korish?.tugallandi ? (
                  <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 text-emerald-300">
                    Ko‘rildi ✓
                  </span>
                ) : aktivVideo.majburiyKorish || aktivVideo.bolim === 'dars' ? (
                  <span className="rounded-full bg-amber-500/20 px-2 py-0.5 text-amber-200">
                    Majburiy ({aktivVideo.korish?.foiz || 0}%)
                  </span>
                ) : null}
              </div>
              <h3 className="text-sm sm:text-base font-extrabold text-white mt-1">{aktivVideo.nomi}</h3>
            </div>
            <button
              type="button"
              onClick={() => setOchiqVideoId(null)}
              aria-label="Videoni yopish"
              className="jda-bosish shrink-0 rounded-xl border border-white/15 bg-white/5 px-2.5 py-1.5 text-xs font-bold text-slate-300 hover:text-white"
            >
              <Ikon nom="yopish" olcham={14} />
            </button>
          </div>

          <IlovaVideoPleyer
            key={aktivVideo.id}
            video={aktivVideo}
            username={username}
            userId={userId}
            avtomatikOch
            boshlanishSoniya={fokusVideoId === aktivVideo.id ? fokusVideoQism?.startSec : null}
            tugashSoniya={fokusVideoId === aktivVideo.id ? fokusVideoQism?.endSec : null}
            qismNomi={fokusVideoId === aktivVideo.id ? fokusVideoQism?.usulNomi : null}
            onTugallandi={onTugallandi}
          />

          {aktivVideo.tavsif && (
            <p className="text-xs text-slate-300 leading-relaxed">{aktivVideo.tavsif}</p>
          )}
          <div className="hidden lg:flex items-center justify-between text-[10.5px] text-slate-400 pt-0.5">
            <span>Klaviatura: Space — pauza · ← / → — 10s · F — katta ekran · M — ovoz</span>
            <span>Progress telefon va kompyuterda avtomatik saqlanadi</span>
          </div>
        </div>
      )}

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
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {filtrlangan.map((v) => {
            const ochiq = ochiqVideoId === v.id
            const vaqt = davomiylikFormat(v.davomiylikSoniya || v.korish?.jamiSoniya)
            const qolganJoy = v.korish?.maxSoniya > 3 && !v.korish?.tugallandi
            return (
              <div
                key={v.id}
                className={`rounded-2xl border p-4 space-y-3 transition-colors ${
                  ochiq
                    ? 'border-cyan-400/50 bg-[#101c3d]'
                    : 'border-white/10 bg-[#0d142c]'
                }`}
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
                      <p className="text-xs text-slate-400 mt-1 line-clamp-2 leading-relaxed">{v.tavsif}</p>
                    )}
                  </div>
                  {v.holat === 'qoralama' && (
                    <span className="shrink-0 rounded-full bg-amber-500/20 px-2 py-0.5 text-[10px] font-bold text-amber-300">
                      Yashirin (Admin)
                    </span>
                  )}
                </div>

                {qolganJoy && (
                  <div className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-emerald-400"
                      style={{ width: `${Math.max(4, v.korish.foiz || 0)}%` }}
                    />
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => videoniTanla(v.id)}
                  className={`jda-bosish w-full flex items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-extrabold ${
                    ochiq
                      ? 'bg-cyan-500 text-slate-950'
                      : 'border border-cyan-400/35 bg-cyan-500/15 text-cyan-200'
                  }`}
                >
                  <Ikon nom={ochiq ? 'video' : 'play'} olcham={14} />
                  {ochiq
                    ? 'Hozir yuqorida ochiq'
                    : qolganJoy
                      ? `Davom ettirish (${davomiylikFormat(v.korish.maxSoniya)} · ${v.korish.foiz}%)`
                      : 'Videoni ochish'}
                </button>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
