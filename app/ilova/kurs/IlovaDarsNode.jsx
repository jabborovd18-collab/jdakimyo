'use client'

import Ikon from '@/components/Ikon'
import KimyoIkon from '@/components/ilova/KimyoIkonlar'

function UchYulduzcha() {
  return (
    <svg viewBox="0 0 60 20" className="pointer-events-none absolute -top-3.5 left-1/2 -translate-x-1/2 w-14 h-5" aria-hidden="true">
      <path d="M 10 15 L 12 10 L 14 15 L 19 16 L 15 19 L 16 20 L 12 18 L 8 20 L 9 19 L 5 16 Z" fill="#fbbf24" transform="scale(0.75) translate(5, 2)" />
      <path d="M 30 1 L 32.8 7 L 39 7.8 L 34.4 12 L 35.6 18 L 30 15 L 24.4 18 L 25.6 12 L 21 7.8 L 27.2 7 Z" fill="#fde047" stroke="#92400e" strokeWidth="1" />
      <path d="M 50 15 L 52 10 L 54 15 L 59 16 L 55 19 L 56 20 L 52 18 L 48 20 L 49 19 L 45 16 Z" fill="#fbbf24" transform="scale(0.75) translate(16, 2)" />
    </svg>
  )
}

export default function IlovaDarsNode({
  dars,
  xFoiz,
  y,
  masalaBoss,
  joriy,
  tebranyapti,
  raqamBelgi,
  isOrganika,
  chapda,
  hammasiTugadi,
  yordamchiMatn,
  onYordamchiBos,
  onStansiyaBos,
  joriyRef,
}) {
  let tugmaStil = 'border-[var(--ilova-border)] bg-[var(--ilova-surface-2)] text-slate-400 shadow-[0_4px_0_rgba(15,23,42,0.18)]'
  if (dars.tugallandi) {
    tugmaStil = 'border-emerald-200/75 bg-emerald-400 text-slate-950 shadow-[0_5px_0_#065f46]'
  } else if (dars.ochiq && masalaBoss) {
    tugmaStil = 'border-amber-100/90 bg-amber-400 text-slate-950 shadow-[0_6px_0_#92400e]'
  } else if (dars.ochiq) {
    tugmaStil = isOrganika
      ? 'jda-oq-qolsin border-indigo-200/80 bg-indigo-500 text-white shadow-[0_5px_0_#312e81]'
      : 'border-cyan-200/80 bg-cyan-400 text-slate-950 shadow-[0_5px_0_#0e7490]'
  }

  return (
    <div
      ref={joriy ? joriyRef : undefined}
      className="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center"
      style={{ left: `${xFoiz}%`, top: `${y}px` }}
    >
      <div className={`relative ${tebranyapti ? 'jda-qulf-tebran' : ''}`}>
        {joriy && (
          <button
            type="button"
            onClick={onYordamchiBos}
            aria-label="O‘quv ko‘rsatmasini almashtirish"
            className={`jda-bosish min-h-[44px] absolute top-1/2 -translate-y-1/2 z-10 flex items-center gap-1.5 rounded-full border px-2.5 py-1.5 text-xs font-extrabold shadow-lg whitespace-nowrap ${
              masalaBoss
                ? 'border-amber-300/60 bg-amber-300 text-slate-950'
                : isOrganika
                  ? 'border-indigo-300/60 bg-indigo-300 text-slate-950'
                  : 'border-cyan-300/60 bg-cyan-300 text-slate-950'
            } ${chapda ? '-left-[126px] sm:-left-[144px]' : '-right-[126px] sm:-right-[144px]'}`}
          >
            <KimyoIkon
              nom={hammasiTugadi ? 'kristall' : masalaBoss ? 'probirka' : 'kolba'}
              olcham={15}
              duoton={false}
            />
            <span>{yordamchiMatn}</span>
          </button>
        )}
        {dars.tugallandi && <UchYulduzcha />}
        {joriy && (
          <span
            className={`jda-stansiya-pulse pointer-events-none absolute -inset-3 rounded-full border-2 ${
              masalaBoss ? 'border-amber-300' : isOrganika ? 'border-indigo-300' : 'border-cyan-300'
            }`}
          />
        )}
        <button
          type="button"
          onClick={onStansiyaBos}
          aria-label={dars.nomi}
          className={`jda-tugma-3d relative flex flex-col items-center justify-center border-2 font-black ${
            masalaBoss ? 'h-[72px] w-[72px] rounded-2xl' : 'h-[62px] w-[62px] rounded-full'
          } ${tugmaStil}`}
        >
          {!dars.ochiq ? (
            <Ikon nom="qulf" olcham={20} className="text-slate-400" />
          ) : dars.tugallandi ? (
            <Ikon nom="belgi" olcham={24} className="text-slate-950" />
          ) : (
            <>
              <span className={masalaBoss ? 'text-base leading-none' : 'text-lg leading-none'}>{raqamBelgi}</span>
              {masalaBoss && <span className="text-xs font-black tracking-tight mt-0.5 opacity-90">Masala</span>}
            </>
          )}

          {dars.tugallandi && (
            <span className="absolute -bottom-1.5 -right-1.5 flex h-6 min-w-[24px] items-center justify-center rounded-full border border-emerald-950 bg-amber-400 px-1.5 text-xs font-black text-slate-950 shadow">
              {raqamBelgi}
            </span>
          )}
        </button>
      </div>

      <div
        className={`mt-2.5 max-w-[164px] rounded-xl border px-2.5 py-1.5 text-xs font-bold text-center leading-[1.28] line-clamp-2 ${
          !dars.ochiq
            ? 'border-white/5 bg-[var(--ilova-bg)]/95 text-slate-500'
            : masalaBoss
              ? 'jda-oq-qolsin border-amber-400/40 bg-amber-950/90 text-amber-100'
              : dars.tugallandi
                ? 'jda-oq-qolsin border-emerald-400/35 bg-emerald-950/85 text-emerald-100'
                : 'border-[var(--ilova-border)] bg-[var(--ilova-surface)]/95 text-white shadow'
        }`}
      >
        {dars.nomi}
      </div>
    </div>
  )
}
