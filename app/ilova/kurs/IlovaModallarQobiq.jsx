'use client'

import Ikon from '@/components/Ikon'
import { qachon } from '@/lib/sana'

export function IlovaElonlarModali({ elonlar, onTanishdim, onYopish }) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Axborot markazi"
      onClick={onYopish}
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 p-3 sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="jda-sheet-kirish jda-scroll w-full max-w-lg max-h-[86dvh] overflow-y-auto rounded-3xl border border-[var(--ilova-border)] bg-[var(--ilova-surface)] p-5 space-y-3.5 shadow-2xl"
      >
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-extrabold text-white">Axborot markazi</h3>
            <p className="text-xs text-[var(--ilova-muted)]">{elonlar?.length || 0} ta e’lon va xabar</p>
          </div>
          <button
            type="button"
            onClick={onYopish}
            aria-label="Axborot markazini yopish"
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--ilova-border)] bg-white/5 text-sm text-slate-300 hover:bg-white/10"
          >
            ✕
          </button>
        </div>

        {!elonlar || elonlar.length === 0 ? (
          <div className="rounded-2xl border border-[var(--ilova-border)] bg-[var(--ilova-bg)] py-10 text-center text-xs text-[var(--ilova-muted)]">
            Hozircha e’lonlar yo‘q.
          </div>
        ) : (
          <div className="space-y-3">
            {elonlar.map((el) => (
              <article
                key={el.id}
                className={`rounded-2xl border p-4 space-y-2.5 ${
                  el.pin ? 'border-amber-400/40 bg-[var(--ilova-surface-2)]' : 'border-[var(--ilova-border)] bg-[var(--ilova-bg)]'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-1.5">
                    {el.pin && (
                      <span className="rounded-full bg-amber-400/20 px-2 py-0.5 font-bold text-amber-200">
                        Muhim
                      </span>
                    )}
                    <span className="rounded-full bg-cyan-500/15 px-2.5 py-0.5 font-semibold text-cyan-200">
                      {el.kursNomi}
                    </span>
                  </div>
                  <span className="text-[var(--ilova-muted)]">{qachon(el.createdAt)}</span>
                </div>
                <h4 className="text-sm font-bold text-white">{el.sarlavha}</h4>
                <p className="text-xs text-slate-200 leading-relaxed whitespace-pre-line">{el.matn}</p>
                {el.rasmUrl && /^(\/(?!\/)|https:\/\/)/i.test(String(el.rasmUrl).trim()) && (
                  <img
                    src={el.rasmUrl}
                    alt={el.sarlavha}
                    className="w-full max-h-56 rounded-xl border border-[var(--ilova-border)] object-cover"
                  />
                )}
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  {el.faylUrl && /^(\/(?!\/)|https:\/\/)/i.test(String(el.faylUrl).trim()) && (
                    <a
                      href={el.faylUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border border-[var(--ilova-border)] bg-white/10 px-3 py-2 text-xs font-bold text-white"
                    >
                      <Ikon nom="fayl" olcham={14} />
                      {el.faylNomi || 'Faylni ochish'}
                    </a>
                  )}
                  {el.havola && /^(\/(?!\/)|https:\/\/)/i.test(String(el.havola).trim()) && (
                    <a
                      href={el.havola}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl bg-cyan-500/20 border border-cyan-400/40 px-3 py-2 text-xs font-bold text-cyan-200"
                    >
                      <Ikon nom="tashqi" olcham={14} />
                      {el.havolaMatn || 'Havola'}
                    </a>
                  )}
                  <button
                    type="button"
                    disabled={el.tanishdim}
                    onClick={() => onTanishdim(el.id)}
                    className={`ml-auto min-h-[40px] inline-flex items-center gap-1 rounded-xl px-3.5 py-2 text-xs font-bold ${
                      el.tanishdim
                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/30'
                        : 'bg-white/15 text-white hover:bg-white/20'
                    }`}
                  >
                    <Ikon nom="belgi" olcham={14} />
                    {el.tanishdim ? '✓ Tanishdim' : 'Tanishdim'}
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

export function IlovaOrnatishModali({ onYopish }) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Ilova qilib o‘rnatish"
      onClick={onYopish}
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="jda-sheet-kirish w-full max-w-md rounded-3xl border border-[var(--ilova-border)] bg-[var(--ilova-surface)] p-5 space-y-3"
      >
        <div className="flex items-center justify-between">
          <h3 className="text-base font-extrabold text-white">Ilova qilib o‘rnatish</h3>
          <button
            type="button"
            onClick={onYopish}
            aria-label="O‘rnatish yo‘riqnomasini yopish"
            className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/5 text-slate-300 hover:bg-white/10"
          >
            ✕
          </button>
        </div>
        <div className="space-y-2.5 text-xs text-slate-200 leading-relaxed">
          <div className="rounded-xl bg-white/5 p-3">
            <div className="font-bold text-cyan-300 mb-1">iPhone (Safari)</div>
            <p>1. Pastki paneldagi <strong>Ulashish (Share)</strong> tugmasini bosing.</p>
            <p>2. Pastga tushib <strong>&quot;Bosh ekranga qo‘shish&quot; (Add to Home Screen)</strong> ni tanlang.</p>
          </div>
          <div className="rounded-xl bg-white/5 p-3">
            <div className="font-bold text-emerald-300 mb-1">Android (Chrome)</div>
            <p>1. Yuqori o‘ng burchakdagi <strong>⋮ menyu</strong> ni bosing.</p>
            <p>2. <strong>&quot;Ilovani o‘rnatish&quot; / &quot;Add to Home screen&quot;</strong> ni bosing.</p>
          </div>
        </div>
      </div>
    </div>
  )
}
