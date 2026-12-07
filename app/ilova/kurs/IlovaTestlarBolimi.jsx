'use client'

import { useMemo, useState } from 'react'
import shisha from './IlovaOquvShishasi.module.css'
import Ikon from '@/components/Ikon'
import KimyoIkon from '@/components/ilova/KimyoIkonlar'
import { sanaVaqt } from '@/lib/sana'

const FILTRLAR = [
  { id: 'hammasi', nom: 'Hammasi' },
  { id: 'ochiq', nom: 'Ochiq' },
  { id: 'ozlashtirilgan', nom: 'O‘zlashtirilgan' },
  { id: 'qizil', nom: 'Qizil holat' },
]

export default function IlovaTestlarBolimi({
  holat,
  kursFiltr,
  setKursFiltr,
  onTestOch,
  onTabTanla,
  onVideoOch,
  onQollanmaOch,
}) {
  const [holatFiltr, setHolatFiltr] = useState('hammasi')

  const kursTestlar = useMemo(
    () => (holat.testlar || []).filter((t) => !kursFiltr || t.kursId === kursFiltr),
    [holat.testlar, kursFiltr],
  )

  const xulosa = useMemo(() => {
    let ozlashtirilgan = 0
    let ochiq = 0
    let qizil = 0
    for (const t of kursTestlar) {
      if (t.ozlashtirish?.ozlashtirildi) ozlashtirilgan += 1
      if (t.ozlashtirish?.qizil) qizil += 1
      if (t.haqiqiyHolat?.ochiq && !t.darsQulflangan) ochiq += 1
    }
    const jami = kursTestlar.length
    const foiz = jami > 0 ? Math.round((ozlashtirilgan / jami) * 100) : 0
    return { jami, ozlashtirilgan, ochiq, qizil, foiz }
  }, [kursTestlar])

  const royxat = useMemo(() => {
    if (holatFiltr === 'hammasi') return kursTestlar
    if (holatFiltr === 'ozlashtirilgan') return kursTestlar.filter((t) => t.ozlashtirish?.ozlashtirildi)
    if (holatFiltr === 'qizil') return kursTestlar.filter((t) => t.ozlashtirish?.qizil)
    return kursTestlar.filter((t) => t.haqiqiyHolat?.ochiq && !t.darsQulflangan)
  }, [kursTestlar, holatFiltr])

  return (
    <div className="space-y-4">
      <section className={shisha.panel}>
        <div className={shisha.testKirish}>
          <div>
            <h2 className={shisha.sarlavha}>Mavzu testlari</h2>
            {holat.biriktirilganKurslar?.length > 1 && (
              <select
                value={kursFiltr}
                onChange={(e) => setKursFiltr(e.target.value)}
                aria-label="Kurs bo‘yicha filtrlash"
                className="mt-2 min-h-[44px] max-w-full rounded-xl border border-[var(--ilova-border)] bg-[var(--ilova-bg)] px-3 text-xs font-bold"
              >
                <option value="">Barcha kurslar</option>
                {holat.biriktirilganKurslar.map((k) => (
                  <option key={k.id} value={k.id}>
                    {k.nomi}
                  </option>
                ))}
              </select>
            )}
          </div>
          <img src="/ilova/kurs/rasmlar/hero-kolba.png" alt="" className={shisha.kolba} />
        </div>
        <div className={shisha.xulosa}>
          <div>
            <div className="text-base font-black text-emerald-300">{xulosa.ozlashtirilgan}/{xulosa.jami}</div>
            <div className="text-[11px] text-slate-300">O‘zlashtirildi</div>
          </div>
          <div>
            <div className="text-base font-black text-cyan-300">{xulosa.ochiq}</div>
            <div className="text-[11px] text-slate-300">Ochiq sinov</div>
          </div>
          <div>
            <div className={`text-base font-black ${xulosa.qizil > 0 ? 'text-rose-300' : 'text-amber-300'}`}>
              {xulosa.qizil > 0 ? xulosa.qizil : `${xulosa.foiz}%`}
            </div>
            <div className="text-[11px] text-slate-300">{xulosa.qizil > 0 ? 'Qizil holat' : 'Tayyorgarlik'}</div>
          </div>
        </div>

        <div className={shisha.chiziq}>
          <div
            className="h-full rounded-full bg-gradient-to-r from-emerald-400 via-teal-400 to-cyan-400 transition-all"
            style={{ width: `${xulosa.foiz}%` }}
          />
        </div>
      </section>

      {/* Tezkor holat filtri */}
      <div className="flex gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
        {FILTRLAR.map((f) => {
          const aktiv = holatFiltr === f.id
          if (f.id === 'qizil' && xulosa.qizil === 0) return null
          return (
            <button
              key={f.id}
              type="button"
              aria-pressed={aktiv}
              onClick={() => setHolatFiltr(f.id)}
              className={`shrink-0 min-h-[44px] rounded-full px-3.5 py-1.5 text-xs font-extrabold transition ${
                aktiv
                  ? 'jda-oq-qolsin bg-emerald-800 text-white shadow'
                  : 'border border-[var(--ilova-border)] bg-[var(--ilova-surface)] text-slate-300'
              }`}
            >
              {f.nom}
              {f.id === 'qizil' ? ` (${xulosa.qizil})` : ''}
            </button>
          )
        })}
      </div>

      {royxat.length === 0 ? (
        <div className="jda-glass rounded-[24px] py-10 px-4 text-center text-xs text-[var(--ilova-muted)]">
          {kursTestlar.length === 0 ? 'Hozircha testlar joylanmagan.' : 'Bu filtr bo‘yicha testlar topilmadi.'}
        </div>
      ) : (
        <div className={shisha.testRoyxati}>
          {royxat.map((t) => {
            const h = t.haqiqiyHolat || {}
            const birinchi = t.birinchiUrinish
            const jarayonda = t.jarayondaUrinish
            const oz = t.ozlashtirish || {}
            const qizilKarta = Boolean(oz.qizil)
            const ozlashtirilgan = Boolean(oz.ozlashtirildi)
            const qaytaBonus = Boolean(oz.qaytaBonusMumkin)
            const urinishXp = Number(t.urinishXp ?? 20)

            return (
              <div
                key={t.id}
                className={shisha.test}
                data-holat={qizilKarta ? 'qizil' : ozlashtirilgan ? 'tayyor' : h.ochiq && !t.darsQulflangan ? 'ochiq' : 'yopiq'}
              >
                <div className="flex items-start justify-between gap-2.5">
                  <div className="flex items-start gap-3 min-w-0">
                    <span
                      className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${
                        qizilKarta
                          ? 'border-rose-400/35 bg-rose-500/15 text-rose-300'
                          : ozlashtirilgan
                            ? 'border-emerald-400/30 bg-emerald-500/15 text-emerald-400'
                            : 'border-cyan-400/25 bg-cyan-500/15 text-cyan-300'
                      }`}
                    >
                      <KimyoIkon nom={qizilKarta ? 'atom' : ozlashtirilgan ? 'katalizator' : 'reaksiya'} olcham={18} />
                    </span>
                    <div className="min-w-0">
                      <div className="text-[11px] font-bold text-cyan-300 break-words">
                        {t.kurs?.nomi} · {t.mavzuNomi}
                      </div>
                      <h3 className="text-sm sm:text-base font-extrabold text-white mt-0.5 leading-snug">{t.nomi}</h3>
                    </div>
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-extrabold ${
                      qizilKarta
                        ? 'jda-oq-qolsin bg-rose-600 text-white'
                        : ozlashtirilgan
                          ? 'bg-emerald-500/20 text-emerald-300'
                          : h.ochiq
                            ? 'bg-cyan-500/15 text-cyan-300'
                            : h.holat === 'kutilmoqda'
                              ? 'bg-sky-500/20 text-sky-300'
                              : 'bg-rose-500/20 text-rose-300'
                    }`}
                  >
                    {qizilKarta
                      ? 'Qizil holat!'
                      : ozlashtirilgan
                        ? 'O‘zlashtirildi'
                        : h.ochiq
                          ? 'Ochiq'
                          : h.holat === 'kutilmoqda'
                            ? 'Kutilmoqda'
                            : h.holat === 'qoralama'
                              ? 'Yashirin (Admin)'
                              : 'Yopiq'}
                  </span>
                </div>

                <div className="flex flex-wrap gap-x-3 gap-y-1.5 text-xs">
                  <div className="flex items-center gap-1 text-slate-300">
                    <Ikon nom="quiz" olcham={13} className="text-cyan-300 shrink-0" />
                    <span className="font-bold text-white">{t.savollarSoni}</span> savol
                  </div>
                  <div className="flex items-center gap-1 text-slate-300">
                    <Ikon nom="soat" olcham={13} className="text-slate-300 shrink-0" />
                    <span className="font-bold text-white">{t.vaqtDaqiqa}</span> daqiqa
                  </div>
                  <div className="flex items-center gap-1 text-emerald-300 font-bold">
                    <Ikon nom="olmos" olcham={13} className="shrink-0" />
                    <span>{urinishXp > 0 ? `+${urinishXp} XP` : '0 XP'}</span>
                  </div>
                  <div className="flex items-center gap-1 text-amber-300 font-bold">
                    <Ikon nom="chaqmoq" olcham={13} className="shrink-0" />
                    <span className="truncate">TOP-5 +100</span>
                  </div>
                </div>

                {h.holat === 'kutilmoqda' && t.boshlanishVaqti && (
                  <div className="text-xs text-sky-300">
                    Ochilish vaqti: {sanaVaqt(t.boshlanishVaqti)}
                  </div>
                )}

                {qizilKarta && (
                  <div className="rounded-xl border border-rose-500/60 bg-rose-500/20 px-3 py-2 flex items-center gap-2 text-xs text-rose-100">
                    <KimyoIkon nom="atom" olcham={16} className="text-rose-300 shrink-0" />
                    <span>
                      <strong>{oz.urinishSoni}×</strong> past natija (eng yaxshi: {oz.engYaxshiFoiz}%). 80%+ bilan <strong>+10 XP</strong>.
                    </span>
                  </div>
                )}

                {!qizilKarta && qaytaBonus && (
                  <div className="rounded-xl border border-amber-400/35 bg-amber-500/10 px-3 py-2 flex items-center gap-2 text-xs text-amber-100">
                    <KimyoIkon nom="katalizator" olcham={15} className="text-amber-300 shrink-0" />
                    <span>
                      Eng yaxshi: <strong>{oz.engYaxshiFoiz}%</strong> · 80%+ bilan <strong>+10 XP</strong>.
                    </span>
                  </div>
                )}

                {birinchi && (
                  <div className="rounded-xl border border-[var(--ilova-border)] bg-[var(--ilova-bg)]/60 px-3 py-2 flex items-center justify-between gap-2 text-xs">
                    <div className="flex flex-wrap items-center gap-2 min-w-0">
                      <span className="text-slate-200">
                        1-urinish: <strong>{birinchi.ball}/{birinchi.jamiSavollar}</strong> ({birinchi.foiz}%)
                      </span>
                      {ozlashtirilgan && !t.kalitYopiq ? (
                        <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 text-xs font-bold text-emerald-300">
                          ✓ O‘zlashtirildi ({oz.engYaxshiFoiz}%)
                        </span>
                      ) : t.kalitYopiq && (t.urinishSoni || 0) > 0 ? (
                        <span className="rounded-full bg-cyan-500/20 px-2 py-0.5 text-xs font-bold text-cyan-200">
                          Ketma-ket: {t.joriyKetmaKet || 0}/{t.kerakliKetmaKet || 3}
                        </span>
                      ) : null}
                    </div>
                    <div className="flex items-center gap-2.5 shrink-0">
                      {t.topMukofot && (
                        <span className="font-bold text-amber-300">
                          #{t.topMukofot.orin} · +{t.topMukofot.xp} XP
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => onTestOch(t.id, birinchi.id)}
                        className="min-h-[44px] px-2.5 text-cyan-300 font-bold underline"
                      >
                        Tahlil
                      </button>
                    </div>
                  </div>
                )}

                {t.darsQulflangan ? (
                  <div className="rounded-xl border border-[var(--ilova-border)] bg-white/5 px-3 py-2 flex items-center gap-2 text-xs text-slate-300">
                    <Ikon nom="qulf" olcham={14} className="text-slate-400 shrink-0" />
                    <span>
                      {t.qulfSababi === 'sinov_chegara'
                        ? 'Sinov chegarasidan tashqarida.'
                        : 'Oldingi darsni (video, PDF, 3×80% test) yakunlang.'}
                    </span>
                  </div>
                ) : t.videoQulflangan && t.majburiyVideoProgress ? (
                  <div className="rounded-xl border border-amber-400/40 bg-amber-500/10 px-3 py-2 flex items-center gap-2 text-xs text-amber-100">
                    <KimyoIkon nom="video" olcham={16} className="text-amber-300 shrink-0" />
                    <span>
                      Avval <strong>{t.majburiyVideoProgress.nomi}</strong> videosini ko‘ring ({t.majburiyVideoProgress.foiz}%).
                    </span>
                  </div>
                ) : t.pdfQulflangan ? (
                  <div className="rounded-xl border border-amber-400/40 bg-amber-500/10 px-3 py-2 flex items-center gap-2 text-xs text-amber-100">
                    <KimyoIkon nom="daftar" olcham={16} className="text-amber-300 shrink-0" />
                    <span>Avval ushbu darsning PDF qo‘llanmasini o‘qing.</span>
                  </div>
                ) : null}

                <div className="flex items-center gap-2">
                  {t.darsQulflangan ? (
                    <button
                      type="button"
                      onClick={() => onTabTanla('markaz')}
                      className="jda-bosish flex-1 min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-[var(--ilova-border)] bg-white/5 text-slate-200 py-2.5 text-xs font-bold"
                    >
                      <Ikon nom="qulf" olcham={14} /> Dars zanjirini ko‘rish
                    </button>
                  ) : t.videoQulflangan && t.majburiyVideoProgress ? (
                    <button
                      type="button"
                      onClick={() => onVideoOch(t.majburiyVideoProgress.videoId)}
                      className="jda-bosish flex-1 min-h-[44px] rounded-xl bg-amber-400 text-slate-950 py-2.5 text-xs font-extrabold"
                    >
                      1-qadam: Videoni ko‘rish →
                    </button>
                  ) : t.pdfQulflangan ? (
                    <button
                      type="button"
                      onClick={() => {
                        const q = (holat.qollanmalar || []).find(
                          (item) => item.kursId === t.kursId && Number(item.darsRaqam) === Number(t.darsRaqam),
                        )
                        if (q) onQollanmaOch(q)
                        else onTabTanla('markaz')
                      }}
                      className="jda-bosish flex-1 min-h-[44px] rounded-xl bg-amber-400 text-slate-950 py-2.5 text-xs font-extrabold"
                    >
                      1-qadam: PDF qo‘llanmani o‘qish →
                    </button>
                  ) : (
                    (h.ochiq || holat.adminmi) && (
                      <button
                        type="button"
                        onClick={() => onTestOch(t.id)}
                        className={`jda-bosish flex-1 min-h-[44px] rounded-xl py-2.5 text-xs font-extrabold ${
                          jarayonda || !birinchi
                            ? 'jda-oq-qolsin bg-emerald-800 text-white shadow'
                            : qizilKarta
                              ? 'jda-oq-qolsin bg-rose-600 text-white'
                              : qaytaBonus
                                ? 'bg-amber-400 text-slate-950'
                                : 'border border-[var(--ilova-border)] bg-[var(--ilova-surface-2)] text-white'
                        }`}
                      >
                        {jarayonda
                          ? 'Davom ettirish →'
                          : !birinchi
                            ? `Testni boshlash (${urinishXp > 0 ? `+${urinishXp} XP` : 'Boshlash'})`
                            : qizilKarta
                              ? 'Qizildan chiqarish: 80%+ (+10 XP)'
                              : qaytaBonus
                                ? '80%+ ga ko‘tarish (+10 XP bonus)'
                                : t.kalitYopiq
                                  ? `Ketma-ket 80%+ (${t.joriyKetmaKet || 0}/${t.kerakliKetmaKet || 3})`
                                  : 'Mustahkamlash uchun qayta yechish'}
                      </button>
                    )
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
