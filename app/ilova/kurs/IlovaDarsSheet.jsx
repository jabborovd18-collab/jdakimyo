'use client'

import { useEffect } from 'react'
import { createPortal } from 'react-dom'
import Ikon from '@/components/Ikon'
import KimyoIkon from '@/components/ilova/KimyoIkonlar'

export default function IlovaDarsSheet({
  tema = 'dark',
  tanlangan,
  qollanmaById,
  onYopish,
  onVideoOch,
  onQollanmaOch,
  onTestOch,
  onMasalaOch,
}) {
  useEffect(() => {
    if (!tanlangan || typeof document === 'undefined') return undefined
    const oldOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKey = (e) => {
      if (e.key === 'Escape') onYopish?.()
    }
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = oldOverflow
      window.removeEventListener('keydown', onKey)
    }
  }, [tanlangan, onYopish])

  if (!tanlangan || typeof document === 'undefined') return null

  const { dars } = tanlangan
  const videoKerak = dars.videolar.some((v) => !v.tugallandi)
  const pdfKerak = dars.qollanmalar.some((q) => !q.tugallandi)
  const tayyorgarlik = videoKerak && pdfKerak
    ? 'Videoni ko‘ring va qo‘llanmani o‘qing'
    : videoKerak ? 'Videoni oxirigacha ko‘ring' : pdfKerak ? 'Qo‘llanmani o‘qing' : 'Birinchi bosqichni yakunlang'
  const materialBor = dars.videolar.length || dars.qollanmalar.length || dars.testlar.length || dars.masalalar?.length

  return createPortal(
    <div
      data-tema={tema}
      role="dialog"
      aria-modal="true"
      aria-label={tanlangan.dars.nomi}
      onClick={onYopish}
      className="jda-ilova-qobiq fixed inset-0 z-[95] flex items-end sm:items-center justify-center bg-[#011219]/60 backdrop-blur-md p-3 sm:p-4 text-[color:var(--ilova-text)]"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="jda-sheet-kirish jda-scroll w-full sm:max-w-md max-h-[86dvh] overflow-y-auto rounded-[28px] overscroll-contain border border-[var(--ilova-border)] bg-[var(--ilova-surface)] p-4 sm:p-5 space-y-3 shadow-2xl"
        style={{ backgroundImage: 'linear-gradient(145deg, color-mix(in srgb, var(--ilova-accent) 16%, var(--ilova-bg)), var(--ilova-bg) 55%)', paddingBottom: 'max(1.25rem, env(safe-area-inset-bottom))' }}
      >
        <div className="mx-auto h-1 w-10 rounded-full bg-[var(--ilova-border)] sm:hidden" />

        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="text-xs font-extrabold uppercase tracking-wider text-cyan-300">
              {tanlangan.chorak.nomi}{dars.darsRaqam > 0 && ' · ' + dars.darsRaqam + '-dars'}
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-xl leading-tight font-black text-white mt-1 [overflow-wrap:anywhere]">{tanlangan.dars.nomi}</h3>
              {tanlangan.dars.ixtiyoriy && (
                <span className="mt-0.5 inline-flex items-center rounded-full bg-violet-500/20 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-violet-200">
                  Ixtiyoriy · Kuchaytirilgan
                </span>
              )}
            </div>
            <p className="text-xs text-[var(--ilova-muted)] mt-0.5">
              {!materialBor ? 'Bu darsga hali material qo‘shilmagan' : tanlangan.dars.tugallandi
                ? 'Bu dars to‘liq o‘zlashtirilgan'
                : tanlangan.dars.ixtiyoriy
                  ? 'Ishlash ixtiyoriy — keyingi darslarga o‘tishni to‘smaydi'
                  : tanlangan.dars.masalaDarsmi
                    ? 'Namuna videosini ko‘rib, daftarga yechib yuklang'
                    : !tanlangan.dars.bosqich1.tugadi
                      ? tayyorgarlik
                      : 'Keyingi topshiriqni tanlang'}
            </p>
          </div>
          <button
            type="button"
            onClick={onYopish}
            aria-label="Yopish"
            className="jda-bosish flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[var(--ilova-border)] bg-white/5 text-slate-300 hover:text-white"
          >
            <Ikon nom="yopish" olcham={16} />
          </button>
        </div>

        <div className="space-y-2 pt-1">
          {tanlangan.dars.videolar.map((v) => (
            <button
              key={v.id}
              type="button"
              onClick={() => {
                onYopish?.()
                onVideoOch?.(v.id)
              }}
              className="jda-bosish jda-plita w-full min-h-[64px] flex items-center justify-between gap-2 rounded-2xl border border-[var(--ilova-border)] bg-white/[0.04] px-3.5 py-3 text-left"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-cyan-500/20 text-cyan-300">
                    <KimyoIkon nom="video" olcham={18} />
                  </span>
                <div className="min-w-0">
                  <div className="text-sm leading-snug font-extrabold text-white break-words">{v.nomi}</div>
                  <div className="text-xs text-[var(--ilova-muted)]">{v.foiz > 0 && !v.tugallandi ? 'Dars videosi · ' + v.foiz + '%' : 'Dars videosi'}</div>
                </div>
              </div>
              <span
                className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-extrabold ${
                  v.tugallandi ? 'bg-emerald-500/20 text-emerald-300' : 'bg-cyan-500/20 text-cyan-200'
                }`}
              >
                {v.tugallandi ? 'Ko‘rildi' : v.foiz > 0 ? 'Davom etish' : 'Ko‘rish'}
              </span>
            </button>
          ))}

          {tanlangan.dars.qollanmalar.map((q) => {
            const qFull = qollanmaById.get(q.id) || q
            return (
              <button
                key={q.id}
                type="button"
                onClick={() => {
                  onYopish?.()
                  onQollanmaOch?.(qFull)
                }}
                className="jda-bosish w-full min-h-[56px] flex items-center justify-between gap-2 rounded-2xl border border-[var(--ilova-border)] bg-white/[0.04] px-3.5 py-3 text-left"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-500/20 text-amber-300">
                    <KimyoIkon nom="daftar" olcham={18} />
                  </span>
                  <div className="min-w-0">
                    <div className="text-sm leading-snug font-extrabold text-white break-words">{q.nomi}</div>
                    <div className="text-xs text-[var(--ilova-muted)]">Qo‘llanma{q.betlarSoni > 0 && ' · ' + q.betlarSoni + ' bet'}</div>
                  </div>
                </div>
                <span
                  className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-extrabold ${
                    q.tugallandi ? 'bg-emerald-500/20 text-emerald-300' : 'bg-amber-500/20 text-amber-200'
                  }`}
                >
                  {q.tugallandi ? 'O‘qildi' : 'O‘qish'}
                </span>
              </button>
            )
          })}

          {tanlangan.dars.testlar.map((t) => {
            const bosqich1Qulf = !tanlangan.dars.bosqich1.tugadi
            return (
              <button
                key={t.id}
                type="button"
                disabled={bosqich1Qulf}
                onClick={() => {
                  onYopish?.()
                  onTestOch?.(t.id)
                }}
                className={`jda-bosish w-full min-h-[56px] flex items-center justify-between gap-2 rounded-2xl border px-3.5 py-3 text-left ${
                  bosqich1Qulf
                    ? 'border-[var(--ilova-border)] bg-[var(--ilova-surface-soft)] cursor-not-allowed'
                    : t.tugallandi
                      ? 'border-emerald-400/35 bg-emerald-500/12'
                      : 'border-indigo-400/40 bg-indigo-500/12'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                        bosqich1Qulf ? 'bg-white/10 text-slate-400' : 'bg-indigo-500/25 text-indigo-200'
                      }`}
                    >
                      <KimyoIkon nom="atom" olcham={18} />
                    </span>
                  <div className="min-w-0">
                    <div className="text-sm leading-snug font-extrabold text-white break-words">{t.nomi}</div>
                    <div className="text-xs text-slate-300">
                      {bosqich1Qulf
                        ? tayyorgarlik
                        : `Ketma-ket ${t.otishFoiz}%+: ${t.maxKetmaKet}/${t.kerakliSoni}`}
                    </div>
                  </div>
                </div>
                <span
                  className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-extrabold ${
                    t.tugallandi ? 'bg-emerald-500/20 text-emerald-300' : 'bg-indigo-500/25 text-indigo-100'
                  }`}
                >
                  {bosqich1Qulf ? 'Qulflangan' : t.tugallandi ? 'O‘tildi' : 'Yechish'}
                </span>
              </button>
            )
          })}

          {Array.isArray(tanlangan.dars.masalalar) &&
            tanlangan.dars.masalalar.map((m) => {
              const bosqich1Qulf = !tanlangan.dars.bosqich1.tugadi && m.majburiy
              return (
                <button
                  key={m.id}
                  type="button"
                  disabled={bosqich1Qulf}
                  onClick={() => {
                    onYopish?.()
                    onMasalaOch?.(m.id)
                  }}
                  className={`jda-bosish w-full min-h-[56px] flex items-center justify-between gap-2 rounded-2xl border px-3.5 py-3 text-left ${
                    bosqich1Qulf
                      ? 'border-[var(--ilova-border)] bg-[var(--ilova-surface-soft)] cursor-not-allowed'
                      : m.tekshirilmoqda
                        ? 'border-cyan-400/35 bg-cyan-500/12'
                        : m.tugallandi
                          ? 'border-emerald-400/35 bg-emerald-500/12'
                          : 'border-amber-400/40 bg-amber-500/12'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                        bosqich1Qulf
                          ? 'bg-white/10 text-slate-400'
                          : m.tekshirilmoqda
                            ? 'bg-cyan-500/25 text-cyan-200'
                            : 'bg-amber-500/25 text-amber-200'
                      }`}
                    >
                      <KimyoIkon nom="probirka" olcham={18} />
                    </span>
                    <div className="min-w-0">
                      <div className="text-sm leading-snug font-extrabold text-white break-words">{m.nomi}</div>
                      <div className="text-xs text-slate-300">
                        {bosqich1Qulf
                          ? tayyorgarlik
                          : m.tekshirilmoqda
                            ? 'Daftaringiz tekshirilmoqda…'
                            : `${m.yashilSoni}/${m.masalaSoni} yashil (o‘tish: ${m.yashilMin}+)`}
                      </div>
                    </div>
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-extrabold ${
                      m.tekshirilmoqda
                        ? 'bg-cyan-500/20 text-cyan-200'
                        : m.tugallandi
                          ? 'bg-emerald-500/20 text-emerald-300'
                          : 'bg-amber-400 text-slate-950'
                    }`}
                  >
                    {bosqich1Qulf ? 'Qulflangan' : m.tekshirilmoqda ? 'Tekshirilmoqda' : m.tugallandi ? 'Topshirildi' : 'Ochish'}
                  </span>
                </button>
              )
            })}
        </div>
      </div>
    </div>,
    document.body,
  )
}
