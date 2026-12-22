'use client'

import { useEffect, useMemo, useState } from 'react'
import dynamic from 'next/dynamic'
import Ikon from '@/components/Ikon'

const IlovaVideoPleyer = dynamic(() => import('./IlovaVideoPleyer'), { ssr: false })

const kursKaliti = (v) => v.kursId || v.kursNomi || 'kurs'
const raqam = (n) => Number(n) > 0 ? Number(n) : Infinity

function davomiylikFormat(soniya) {
  const s = Math.max(0, Math.floor(Number(soniya) || 0))
  if (!s) return ''
  const soat = Math.floor(s / 3600)
  const min = Math.floor((s % 3600) / 60)
  const qolgan = s % 60
  if (soat > 0) return `${soat}:${String(min).padStart(2, '0')}:${String(qolgan).padStart(2, '0')}`
  return `${min}:${String(qolgan).padStart(2, '0')}`
}

export default function IlovaVideolarBolimi({
  videolar = [],
  username = '',
  userId = '',
  fokusVideoId = null,
  fokusVideoQism = null,
  onTugallandi = null,
  onOrqaga,
  masalagaQaytish = false,
  darsgaQaytish = false,
}) {
  const [kursTanlov, setKursTanlov] = useState(null)
  const [bolimFiltr, setBolimFiltr] = useState('barchasi')
  const [darsFiltr, setDarsFiltr] = useState('barchasi')
  const [ochiqVideoId, setOchiqVideoId] = useState(fokusVideoId)

  useEffect(() => {
    if (fokusVideoId) {
      setOchiqVideoId(fokusVideoId)
      setKursTanlov(null)
      setBolimFiltr('barchasi')
      setDarsFiltr('barchasi')
    }
  }, [fokusVideoId])

  const kurslar = useMemo(() => {
    const nomlar = new Map()
    for (const v of videolar) nomlar.set(kursKaliti(v), v.kursNomi || 'Kurs')
    return [...nomlar].sort((a, b) => a[1].localeCompare(b[1], 'uz', { numeric: true }))
  }, [videolar])
  const fokus = videolar.find((v) => v.id === fokusVideoId)
  const kurs = kurslar.some(([id]) => id === kursTanlov) ? kursTanlov
    : fokus ? kursKaliti(fokus) : kurslar[0]?.[0]
  const ketmaKet = useMemo(() => videolar.filter((v) => kursKaliti(v) === kurs)
    .sort((a, b) => raqam(a.darsRaqam) - raqam(b.darsRaqam)
      || Number(b.bolim === 'dars') - Number(a.bolim === 'dars')
      || raqam(a.turRaqami) - raqam(b.turRaqami)), [videolar, kurs])

  const darslarRoyxati = useMemo(() => {
    const s = new Set(ketmaKet.map((v) => v.darsRaqam).filter((n) => n > 0))
    return [...s].sort((a, b) => a - b)
  }, [ketmaKet])

  const aktivVideo = useMemo(
    () => (ochiqVideoId ? videolar.find((v) => v.id === ochiqVideoId) || null : null),
    [videolar, ochiqVideoId],
  )

  const filtrlangan = useMemo(() => {
    return ketmaKet.filter((v) => {
      if (bolimFiltr !== 'barchasi' && v.bolim !== bolimFiltr) return false
      if (darsFiltr !== 'barchasi' && String(v.darsRaqam) !== darsFiltr) return false
      return true
    })
  }, [ketmaKet, bolimFiltr, darsFiltr])

  const navbat = aktivVideo && filtrlangan.includes(aktivVideo) ? filtrlangan : ketmaKet
  const joy = navbat.findIndex((v) => v.id === ochiqVideoId)
  const yonVideo = (qadam) => {
    const v = navbat[joy + qadam]
    if (!v) return
    if (navbat === ketmaKet) {
      setDarsFiltr('barchasi')
      setBolimFiltr('barchasi')
    }
    videoniTanla(v.id)
  }

  const videoniTanla = (vidId) => {
    setOchiqVideoId(vidId)
    if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onOrqaga}
          className="jda-bosish min-h-[44px] inline-flex items-center gap-1.5 rounded-xl border border-[var(--ilova-border)] bg-white/5 px-3.5 py-2 text-xs font-bold text-slate-200"
        >
          <Ikon nom="chap" olcham={14} />
          {masalagaQaytish ? 'Masalaga qaytish' : darsgaQaytish ? 'Darslarga qaytish' : 'Asosiyga'}
        </button>
        <div className="text-right">
          <h2 className="text-sm font-extrabold text-white">Video darslar</h2>
          <p className="text-xs text-[var(--ilova-muted)]">{filtrlangan.length} ta video</p>
        </div>
      </div>

      {kurslar.length > 1 && (
        <label className="block text-xs font-semibold text-[var(--ilova-muted)]">
          Kurs va chorak
          <select value={kurs} onChange={(e) => {
            setKursTanlov(e.target.value)
            setOchiqVideoId(null)
            setBolimFiltr('barchasi')
            setDarsFiltr('barchasi')
          }} className="mt-1.5 block min-h-12 w-full truncate rounded-2xl border border-[var(--ilova-border)] bg-[var(--ilova-bg)] px-3 text-base font-bold text-[var(--ilova-text)]">
            {kurslar.map(([id, nom]) => <option key={id} value={id}>{nom}</option>)}
          </select>
        </label>
      )}

      {aktivVideo && (
        <div className="rounded-3xl border border-[var(--ilova-border)] bg-[var(--ilova-surface)] p-3 sm:p-4 space-y-3 shadow-xl">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5 text-xs font-bold">
                <span className="text-cyan-300">{aktivVideo.kursNomi}</span>
                {aktivVideo.darsRaqam > 0 && (
                  <span className="rounded-full bg-white/10 px-2 py-0.5 text-slate-200">
                    {aktivVideo.darsRaqam}-dars
                  </span>
                )}
                {aktivVideo.turRaqami > 0 && (
                  <span className="rounded-full bg-indigo-500/25 px-2 py-0.5 text-indigo-200">
                    {aktivVideo.turRaqami}-usul
                  </span>
                )}
                {aktivVideo.korish?.tugallandi ? (
                  <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 text-emerald-300">
                    Ko‘rildi
                  </span>
                ) : aktivVideo.majburiyKorish || aktivVideo.bolim === 'dars' ? (
                  <span className="rounded-full bg-amber-500/20 px-2 py-0.5 text-amber-200">
                    Majburiy ({aktivVideo.korish?.foiz || 0}%)
                  </span>
                ) : null}
              </div>
              <h3 className="text-lg leading-tight [overflow-wrap:anywhere] font-extrabold text-white mt-1">{aktivVideo.nomi}</h3>
            </div>
            <button
              type="button"
              onClick={() => setOchiqVideoId(null)}
              aria-label="Videoni yopish"
              className="jda-bosish flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[var(--ilova-border)] bg-white/5 text-slate-300 hover:text-white"
            >
              <Ikon nom="yopish" olcham={15} />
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

          {joy >= 0 && navbat.length > 1 && (
            <nav aria-label="Kursdagi videolar" className="flex items-center gap-2 text-xs font-bold">
              <button type="button" disabled={!joy} onClick={() => yonVideo(-1)}
                className="jda-bosish flex min-h-11 flex-1 items-center justify-center gap-1 rounded-xl border border-[var(--ilova-border)] disabled:opacity-40">
                <Ikon nom="chap" olcham={15} /> Oldingi
              </button>
              <span className="tabular-nums">{joy + 1} / {navbat.length}</span>
              <button type="button" disabled={joy === navbat.length - 1} onClick={() => yonVideo(1)}
                className="jda-bosish flex min-h-11 flex-1 items-center justify-center gap-1 rounded-xl bg-emerald-300 text-[#032924] disabled:opacity-40">
                Keyingi <Ikon nom="ong" olcham={15} />
              </button>
            </nav>
          )}
          {aktivVideo.tavsif && <p className="text-xs text-slate-300 leading-relaxed">{aktivVideo.tavsif}</p>}
          <div className="hidden lg:flex items-center justify-between text-xs text-[var(--ilova-muted)] pt-0.5">
            <span>Bo‘sh joy — ijro yoki pauza · ← / → — 10 soniya · F — katta ekran · M — ovoz</span>
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        {[
          { id: 'barchasi', label: 'Barchasi' },
          { id: 'dars', label: 'Dars videolari' },
          { id: 'usul', label: 'Masala usullari' },
        ].map((f) => (
          <button
            key={f.id}
            type="button"
            aria-pressed={bolimFiltr === f.id}
            onClick={() => setBolimFiltr(f.id)}
            className={`jda-bosish min-h-[44px] rounded-full px-3.5 py-1.5 text-xs font-bold ${
              bolimFiltr === f.id
                ? 'bg-[var(--ilova-accent)] text-slate-950'
                : 'border border-[var(--ilova-border)] bg-[var(--ilova-surface)] text-slate-300'
            }`}
          >
            {f.label}
          </button>
        ))}

        {darslarRoyxati.length > 0 && (
          <select
            value={darsFiltr}
            onChange={(e) => setDarsFiltr(e.target.value)}
            aria-label="Dars bo‘yicha filtrlash"
            className="ml-auto min-h-[44px] rounded-xl border border-[var(--ilova-border)] bg-[var(--ilova-surface)] px-3 py-1.5 text-base sm:text-xs text-slate-200 outline-none"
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
        <div className="rounded-2xl border border-[var(--ilova-border)] bg-[var(--ilova-surface)] py-10 px-4 text-center space-y-1.5">
          <div className="text-xs font-bold text-slate-300">{videolar.length ? 'Filtrga mos video topilmadi' : 'Hozircha video darslar yo‘q'}</div>
          <p className="text-xs text-[var(--ilova-muted)]">
            {videolar.length ? 'Boshqa dars yoki video turini tanlang.' : 'Yangi video darslar shu yerda ko‘rinadi.'}
          </p>
          {videolar.length > 0 && (
            <button type="button" className="min-h-[44px] rounded-xl border border-[var(--ilova-border)] px-4 text-sm font-bold text-[var(--ilova-accent)]" onClick={() => { setBolimFiltr('barchasi'); setDarsFiltr('barchasi') }}>
              Barcha videolarni ko‘rish
            </button>
          )}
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
                    ? 'border-cyan-400/50 bg-[var(--ilova-surface-2)]'
                    : 'border-[var(--ilova-border)] bg-[var(--ilova-surface)]'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5 text-xs font-bold">
                      <span className="text-cyan-300">{v.kursNomi}</span>
                      {v.darsRaqam > 0 && (
                        <span className="rounded-full bg-white/10 px-2 py-0.5 text-slate-200">
                          {v.darsRaqam}-dars
                        </span>
                      )}
                      {v.turRaqami > 0 && (
                        <span className="rounded-full bg-indigo-500/20 px-2 py-0.5 text-indigo-200">
                          {v.turRaqami}-usul
                        </span>
                      )}
                      {v.bolim === 'dars' && (
                        <span className="rounded-full bg-cyan-500/20 px-2 py-0.5 text-cyan-200">
                          Nazariy dars
                        </span>
                      )}
                      {vaqt && <span className="text-[var(--ilova-muted)] font-mono">{vaqt}</span>}
                      {v.korish?.tugallandi ? (
                        <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 text-emerald-300">
                          Ko‘rildi
                        </span>
                      ) : v.majburiyKorish || v.bolim === 'dars' ? (
                        <span className="rounded-full bg-amber-500/20 px-2 py-0.5 text-amber-200">
                          Majburiy ({v.korish?.foiz || 0}%)
                        </span>
                      ) : null}
                    </div>
                    <h3 className="text-sm font-extrabold text-white mt-1 [overflow-wrap:anywhere]">{v.nomi}</h3>
                    {v.tavsif && (
                      <p className="text-xs text-[var(--ilova-muted)] mt-1 line-clamp-2 leading-relaxed">{v.tavsif}</p>
                    )}
                  </div>
                  {v.holat === 'qoralama' && (
                    <span className="shrink-0 rounded-full bg-amber-500/20 px-2 py-0.5 text-xs font-bold text-amber-300">
                      Yashirin (Admin)
                    </span>
                  )}
                </div>

                {qolganJoy && (
                  <div className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-emerald-400"
                      style={{ width: `${Math.max(4, v.korish.foiz || 0)}%` }}
                    />
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => videoniTanla(v.id)}
                  className={`jda-bosish w-full min-h-[44px] flex items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-extrabold ${
                    ochiq
                      ? 'bg-[var(--ilova-accent)] text-slate-950'
                      : 'border border-cyan-400/35 bg-cyan-500/15 text-cyan-200'
                  }`}
                >
                  <Ikon nom={ochiq ? 'video' : 'play'} olcham={14} />
                  {ochiq
                    ? 'Pleyerga qaytish'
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
