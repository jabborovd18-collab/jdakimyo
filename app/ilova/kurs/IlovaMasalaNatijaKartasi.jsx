'use client'

import shisha from './IlovaMasalaShishasi.module.css'
import { useState } from 'react'
import Ikon from '@/components/Ikon'
import BoyitilganMatn from '@/components/BoyitilganMatn'
import { kimyoMatnniLatexga } from '@/lib/kimyo-matn-format'
import { RANG_STIL } from './masalaRasmSiqish'

function xavfsizRasmHavola(url) {
  const s = String(url || '').trim()
  return /^(\/(?!\/)|https:\/\/)/i.test(s) ? s : ''
}

export default function IlovaMasalaNatijaKartasi({
  toplam,
  topshiriq,
  masalalar,
  tanlanganRaqam,
  tanlanganMasala,
  qolganXatolar,
  filtrlanganXatolar,
  joriyXatoIndeksi,
  xaritaOchiq,
  setXaritaOchiq,
  xatoRangiFiltr,
  setXatoRangiFiltr,
  masalaniTanla,
  namunaKorsat,
  setNamunaKorsat,
  yechimRasmXato,
  setYechimRasmXato,
  yechimRasmUrindi,
  setYechimRasmUrindi,
  setQaytaModal,
  setOgohlantirishRaqam,
  onVideoOch,
  belgi,
}) {
  const [yashirinYechim, setYashirinYechim] = useState(null)
  const yechimKorinyapti = tanlanganMasala?.yechimKorildi && yashirinYechim !== tanlanganRaqam
  const videoBor = Boolean(tanlanganMasala?.namunaVideo?.id && onVideoOch)
  const yechimMavjud = Boolean(tanlanganMasala?.daftarYechimiBor)
  const yechimOchilishiMumkin = yechimMavjud && (
    tanlanganMasala.yechimKorildi ||
    tanlanganMasala.daftarYechimMatn ||
    tanlanganMasala.daftarYechimRasmUrl ||
    (topshiriq?.holat === 'tekshirildi' && tanlanganMasala.rang !== 'yechilmagan')
  )
  let yechimYozuvi = 'Daftar yechimi (so‘nggi chora)'
  if (!yechimMavjud) yechimYozuvi = 'Daftar yechimi biriktirilmagan'
  else if (!yechimOchilishiMumkin) yechimYozuvi = 'Avval shu masalani ishlab, tekshirtiring'
  else if (tanlanganMasala.yechimKorildi) yechimYozuvi = yechimKorinyapti ? 'Yechimni yashirish' : 'Yechimni ko‘rsatish'

  const holatSoni = [
    { key: 'toliq_togri', val: topshiriq?.yashilSoni ?? 0 },
    { key: 'faqat_kalit', val: topshiriq?.binafshaSoni ?? 0 },
    { key: 'yechim_togri_kalit_xato', val: topshiriq?.kulrangSoni ?? 0 },
    { key: 'xato_yechilgan', val: topshiriq?.sariqSoni ?? 0 },
    { key: 'yechilmagan', val: topshiriq?.qizilSoni ?? masalalar.length },
  ]
  const xavfsizYechimRasm = xavfsizRasmHavola(tanlanganMasala?.daftarYechimRasmUrl)

  return (
    <>
      <div className={`${shisha.panel} rounded-2xl border border-[var(--ilova-border)] bg-[var(--ilova-surface)] overflow-hidden`}>
        <button
          type="button"
          aria-expanded={xaritaOchiq}
          onClick={() => setXaritaOchiq((v) => !v)}
          className="jda-bosish w-full min-h-[44px] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-left hover:bg-white/[0.03] transition"
        >
          <div className="flex items-center gap-2 min-w-0">
            <Ikon nom="jadval" olcham={15} className="text-cyan-300 shrink-0" />
            <span className="text-xs font-extrabold text-white">Masalalar xaritasi</span>
            <span className="text-xs text-[var(--ilova-muted)]">
              ({topshiriq?.yashilSoni ?? 0}/{toplam?.masalaSoni || masalalar.length})
            </span>
          </div>

          <div className="flex items-center gap-2">
            <span className="rounded-lg border border-[var(--ilova-border)] bg-white/5 px-2.5 py-1 text-xs font-bold text-cyan-200">
              {xaritaOchiq ? 'Yig‘ish ▴' : 'Ochish ▾'}
            </span>
          </div>
        </button>

        {xaritaOchiq && (
          <div className="border-t border-[var(--ilova-border)] p-3 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--ilova-muted)]">
              <span>Tahlil uchun masalani tanlang</span>
              <span>O‘tish: ≥ {toplam?.yashilMin ?? 26} ✓, ≤ {toplam?.binafshaMax ?? 4} ●</span>
            </div>
            <div className="grid grid-cols-5 gap-1.5 text-center">
              {holatSoni.map((item) => {
                const st = RANG_STIL[item.key]
                return (
                  <div key={item.key} className="rounded-xl border border-[var(--ilova-border)] bg-white/[0.03] px-1 py-1.5">
                    <div className="flex items-center justify-center gap-1 text-xs font-extrabold text-white">
                      <span className={`h-2 w-2 rounded-full ${st.nuqta}`} />
                      <span>{st.belgi}</span>
                      <span>{item.val}</span>
                    </div>
                    <div className="text-xs text-[var(--ilova-muted)] mt-0.5 truncate">{st.qisqa}</div>
                  </div>
                )
              })}
            </div>
            <div className="grid grid-cols-5 sm:grid-cols-6 gap-1.5">
              {masalalar.map((m) => {
                const st = RANG_STIL[m.rang] || RANG_STIL.yechilmagan
                const tanlangan = m.raqam === tanlanganRaqam
                return (
                  <button
                    key={m.raqam}
                    type="button"
                    onClick={() => masalaniTanla(m.raqam, { xaritaniYop: true })}
                    aria-label={`${m.raqam}-masala (${st.nomi})`}
                    className={`jda-bosish relative min-h-[44px] flex items-center justify-center gap-1 rounded-xl border py-2 text-xs font-extrabold transition ${
                      tanlangan ? st.aktiv : st.katak
                    }`}
                  >
                    <span>{m.raqam}</span>
                    <span aria-hidden="true" className="opacity-85">{st.belgi}</span>
                    {m.raqamAlmashgan && (
                      <span className="absolute -top-1 -right-1 rounded-full bg-cyan-400 px-1 text-xs font-black text-slate-950">
                        ⇄
                      </span>
                    )}
                  </button>
                )
              })}
            </div>
          </div>
        )}
      </div>

      {topshiriq?.holat === 'tekshirilmoqda' ? (
        <div className="rounded-2xl border border-cyan-400/35 bg-cyan-500/10 px-3.5 py-2.5 text-xs text-cyan-100">
          Daftaringiz tekshirilmoqda — tekshiruv yakunlanishi bilan barcha masalalar bo‘yicha xulosa shu yerda ochiladi.
        </div>
      ) : topshiriq?.holat !== 'tekshirildi' ? (
        <div className="rounded-2xl border border-dashed border-[var(--ilova-border)] bg-[var(--ilova-surface)]/80 px-3.5 py-2.5 text-xs text-slate-300">
          Daftar rasmini yuklang — tekshiruv tugagach qolgan xatolar tahlili shu yerda chiqadi.
        </div>
      ) : qolganXatolar.length === 0 ? (
        <div className="rounded-2xl border border-emerald-400/35 bg-emerald-500/10 p-4 text-center space-y-2.5">
          <div className="text-sm font-extrabold text-emerald-200">Barcha masalalar to‘g‘ri ✓</div>
          <p className="text-xs text-slate-300">
            Xatolar qolmadi — istalgan masalani ko‘rish uchun «Masalalar xaritasi» ni oching yoki 0 dan qayta yeching.
          </p>
          <button
            type="button"
            onClick={() => setQaytaModal(true)}
            className="jda-bosish min-h-[44px] inline-flex items-center gap-1.5 rounded-xl border border-amber-400/40 bg-amber-500/15 px-3.5 py-2 text-xs font-extrabold text-amber-200"
          >
            <Ikon nom="qayta" olcham={14} /> Qayta yechish (natija yangilanadi)
          </button>
        </div>
      ) : (
        <div className={`${shisha.panel} rounded-2xl border border-[var(--ilova-border)] bg-[var(--ilova-surface)] p-3 space-y-2.5`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs font-extrabold text-white">
              Qayta ko‘rib chiqing <span className="text-amber-300">({qolganXatolar.length} ta)</span>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={!filtrlanganXatolar.length || (filtrlanganXatolar.length === 1 && joriyXatoIndeksi === 0)}
                onClick={() => {
                  const prevIdx = joriyXatoIndeksi > 0 ? joriyXatoIndeksi - 1 : filtrlanganXatolar.length - 1
                  const nishon = filtrlanganXatolar[prevIdx]
                  if (nishon) masalaniTanla(nishon.raqam)
                }}
                className="jda-bosish min-h-[44px] rounded-lg border border-[var(--ilova-border)] bg-white/5 px-3 py-1.5 text-xs font-bold text-slate-200 disabled:opacity-40"
              >
                ← Oldingi
              </button>
              <span className="text-xs font-bold text-[var(--ilova-muted)] tabular-nums px-1">
                {joriyXatoIndeksi >= 0 ? `${joriyXatoIndeksi + 1}/${filtrlanganXatolar.length}` : '—'}
              </span>
              <button
                type="button"
                disabled={!filtrlanganXatolar.length || (filtrlanganXatolar.length === 1 && joriyXatoIndeksi === 0)}
                onClick={() => {
                  const nextIdx =
                    joriyXatoIndeksi >= 0 && joriyXatoIndeksi + 1 < filtrlanganXatolar.length ? joriyXatoIndeksi + 1 : 0
                  const nishon = filtrlanganXatolar[nextIdx]
                  if (nishon) masalaniTanla(nishon.raqam)
                }}
                className="jda-bosish min-h-[44px] rounded-lg border border-[var(--ilova-border)] bg-white/5 px-3 py-1.5 text-xs font-bold text-slate-200 disabled:opacity-40"
              >
                Keyingi →
              </button>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => {
                setXatoRangiFiltr('barchasi')
                if (qolganXatolar[0] && qolganXatolar.every((m) => m.raqam !== tanlanganRaqam)) {
                  masalaniTanla(qolganXatolar[0].raqam)
                }
              }}
              className={`min-h-[44px] rounded-full px-3 py-1 text-xs font-bold transition ${
                xatoRangiFiltr === 'barchasi'
                  ? 'bg-cyan-400 text-slate-950'
                  : 'border border-[var(--ilova-border)] bg-white/5 text-slate-300'
              }`}
            >
              Barchasi ({qolganXatolar.length})
            </button>
            {['yechim_togri_kalit_xato', 'xato_yechilgan', 'faqat_kalit', 'yechilmagan'].map((k) => {
              const soni = qolganXatolar.filter((m) => m.rang === k).length
              if (soni === 0) return null
              const st = RANG_STIL[k]
              const faol = xatoRangiFiltr === k
              return (
                <button
                  key={k}
                  type="button"
                  onClick={() => {
                    setXatoRangiFiltr(k)
                    const birinchi = qolganXatolar.find((m) => m.rang === k)
                    if (birinchi) masalaniTanla(birinchi.raqam)
                  }}
                  className={`min-h-[44px] inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold transition ${
                    faol ? 'bg-white text-slate-950' : 'border border-[var(--ilova-border)] bg-white/5 text-slate-300'
                  }`}
                >
                  <span className={`h-2 w-2 rounded-full ${st.nuqta}`} />
                  <span>{st.belgi} {st.qisqa} ({soni})</span>
                </button>
              )
            })}
          </div>
        </div>
      )}

      {tanlanganMasala && (
        <div
          key={`masala-${tanlanganMasala.raqam}`}
          className={`${shisha.panel} jda-kartacha-kirish rounded-2xl border border-[var(--ilova-border)] bg-[var(--ilova-surface)] p-3.5 space-y-3`}
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-base font-black text-white">{tanlanganMasala.raqam}-masala</span>
                {(() => {
                  const st = RANG_STIL[tanlanganMasala.rang] || RANG_STIL.yechilmagan
                  return (
                    <span className={`rounded-full border px-2.5 py-0.5 text-xs font-bold ${st.badge}`}>
                      {st.belgi} {st.nomi}
                    </span>
                  )
                })()}
              </div>
              {tanlanganMasala.raqamAlmashgan && (
                <p className="text-xs text-cyan-300 mt-1">
                  Raqami biroz almashgan bo‘lsa ham, to‘g‘ri masala sifatida qabul qilindi ✓
                </p>
              )}
            </div>
            <span className="shrink-0 rounded-lg border border-[var(--ilova-border)] bg-white/5 px-2.5 py-1 text-xs font-bold text-slate-300">
              {tanlanganMasala.usulRaqami}-usul
            </span>
          </div>

          {tanlanganMasala.oqilganYechim && (
            <div className="rounded-xl border border-[var(--ilova-border)] bg-[var(--ilova-surface-2)] px-3 py-2 text-xs [--v3-urgu:#67e8f9] [--v3-matn:var(--ilova-text)] [--v3-fon:var(--ilova-bg)] [--v3-chiziq:rgba(255,255,255,0.12)]">
              <div className="text-xs font-bold uppercase tracking-wider text-[var(--ilova-muted)] mb-1">
                Daftaringizdan o‘qilgan yechim:
              </div>
              <BoyitilganMatn matn={kimyoMatnniLatexga(tanlanganMasala.oqilganYechim)} />
            </div>
          )}

          {tanlanganMasala.oqilganKalit && (
            <div className="rounded-xl border border-[var(--ilova-border)] bg-white/[0.03] px-3 py-2 text-xs [--v3-urgu:#67e8f9] [--v3-matn:var(--ilova-text)] [--v3-fon:var(--ilova-bg)] [--v3-chiziq:rgba(255,255,255,0.12)]">
              <span className="text-[var(--ilova-muted)]">Javob: </span>
              <span className="font-bold text-white inline-block">
                <BoyitilganMatn
                  matn={kimyoMatnniLatexga(tanlanganMasala.oqilganKalit)}
                  className="inline-block [&_p]:inline space-y-0"
                />
              </span>
            </div>
          )}

          {tanlanganMasala.maydaXato && (
            <div className="rounded-xl border border-amber-400/35 bg-amber-500/10 px-3 py-2 text-xs text-amber-100 [--v3-urgu:#fde68a] [--v3-matn:var(--ilova-text)] [--v3-fon:var(--ilova-bg)] [--v3-chiziq:rgba(251,191,36,0.25)]">
              <span className="font-extrabold">Eslatma: </span>
              <BoyitilganMatn
                matn={kimyoMatnniLatexga(tanlanganMasala.maydaXato)}
                className="inline [&_p]:inline space-y-0"
              />
            </div>
          )}

          {tanlanganMasala.tavsif && (
            <div className="text-xs leading-relaxed text-slate-300 [--v3-urgu:#67e8f9] [--v3-matn:var(--ilova-text)] [--v3-fon:var(--ilova-bg)] [--v3-chiziq:rgba(255,255,255,0.12)]">
              <BoyitilganMatn matn={kimyoMatnniLatexga(tanlanganMasala.tavsif)} />
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
            <button
              type="button"
              disabled={!videoBor && !tanlanganMasala.namunaMasalasi}
              onClick={() => {
                const nv = tanlanganMasala.namunaVideo
                if (nv?.id && onVideoOch) {
                  onVideoOch(nv.id, {
                    startSec: nv.startSec ?? null,
                    endSec: nv.endSec ?? null,
                    usulNomi: nv.usulNomi || `${tanlanganMasala.usulRaqami}-usul`,
                    usulRaqami: tanlanganMasala.usulRaqami,
                  })
                } else if (tanlanganMasala.namunaMasalasi) {
                  setNamunaKorsat((v) => !v)
                }
              }}
              className="jda-bosish min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-cyan-400/40 bg-cyan-500/15 px-3 py-2.5 text-xs font-extrabold text-cyan-200"
            >
              <Ikon nom={videoBor ? "play" : "kitob"} olcham={14} />{' '}
              {!videoBor ? (tanlanganMasala.namunaMasalasi ? (namunaKorsat ? 'Namunani yashirish' : 'Namunani ko‘rish') : 'Namuna biriktirilmagan') : tanlanganMasala.namunaVideo?.startSec != null
                ? `${tanlanganMasala.usulRaqami}-usul videosi (${Math.floor(tanlanganMasala.namunaVideo.startSec / 60)}:${String(Math.floor(tanlanganMasala.namunaVideo.startSec % 60)).padStart(2, '0')})`
                : `${tanlanganMasala.usulRaqami}-usul namuna videosi`}
            </button>

            {videoBor && tanlanganMasala.namunaMasalasi && (
              <button
                type="button"
                aria-expanded={namunaKorsat}
                onClick={() => setNamunaKorsat((ochiq) => !ochiq)}
                className="jda-bosish min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl border border-cyan-400/35 bg-cyan-500/10 text-xs font-bold text-cyan-200"
              >
                <Ikon nom="kitob" olcham={14} />
                {namunaKorsat ? 'Namunani yashirish' : 'Namunani ko‘rish'}
              </button>
            )}
            <button
              type="button"
              disabled={!yechimOchilishiMumkin}
              onClick={() => {
                if (!yechimOchilishiMumkin) return
                if (tanlanganMasala.yechimKorildi) setYashirinYechim(yechimKorinyapti ? tanlanganRaqam : null)
                else {
                  setYashirinYechim(null)
                  setOgohlantirishRaqam(tanlanganMasala.raqam)
                }
              }}
              className="jda-bosish min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-amber-400/40 bg-amber-500/15 px-3 py-2.5 text-xs font-extrabold text-amber-200 disabled:opacity-40"
            >
              <Ikon nom="kitob" olcham={14} />
              {yechimYozuvi}
            </button>
          </div>

          {namunaKorsat && tanlanganMasala.namunaMasalasi && (
            <div className="rounded-xl border border-cyan-400/30 bg-cyan-500/10 p-3 text-xs text-slate-100 [--v3-urgu:#67e8f9] [--v3-matn:var(--ilova-text)] [--v3-fon:var(--ilova-bg)] [--v3-chiziq:rgba(34,211,238,0.25)]">
              <div className="font-extrabold text-cyan-200 mb-1">
                O‘xshash namuna ({tanlanganMasala.usulRaqami}-usul):
              </div>
              <BoyitilganMatn matn={kimyoMatnniLatexga(tanlanganMasala.namunaMasalasi)} />
            </div>
          )}

          {yechimKorinyapti && (
            <div className="rounded-xl border border-emerald-400/30 bg-emerald-500/10 p-3 space-y-2 [--v3-urgu:#6ee7b7] [--v3-matn:var(--ilova-text)] [--v3-fon:var(--ilova-bg)] [--v3-chiziq:rgba(52,211,153,0.25)]">
              <div className="text-xs font-extrabold text-emerald-200">
                {tanlanganMasala.raqam}-masalaning tayyor daftar yechimi
              </div>
              {tanlanganMasala.daftarYechimMatn && (
                <div className="text-xs text-slate-100 leading-relaxed">
                  <BoyitilganMatn matn={kimyoMatnniLatexga(tanlanganMasala.daftarYechimMatn)} />
                </div>
              )}
              {xavfsizYechimRasm && (
                <div
                  onContextMenu={(e) => e.preventDefault()}
                  className="relative overflow-hidden rounded-xl border border-white/15 bg-black/40"
                >
                  {yechimRasmXato ? (
                    <div className="p-4 text-center space-y-2">
                      <p className="text-xs text-amber-100">
                        Daftar yechimi rasmini yuklab bo‘lmadi (internet sekin bo‘lishi mumkin).
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setYechimRasmXato(false)
                          setYechimRasmUrindi((c) => c + 1)
                        }}
                        className="min-h-[44px] rounded-lg bg-white/15 px-3 py-1.5 text-xs font-bold text-white"
                      >
                        Rasmni qayta yuklash
                      </button>
                    </div>
                  ) : (
                    <>
                      <img
                        key={`${tanlanganMasala.raqam}-${yechimRasmUrindi}`}
                        src={xavfsizYechimRasm}
                        alt={`${tanlanganMasala.raqam}-masala daftar yechimi`}
                        onError={() => setYechimRasmXato(true)}
                        className="w-full h-auto block select-none pointer-events-none"
                      />
                      <div className="pointer-events-none absolute inset-0 flex items-end justify-end p-2 opacity-20">
                        <span className="font-mono text-xs font-bold text-white">{belgi}</span>
                      </div>
                    </>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </>
  )
}
