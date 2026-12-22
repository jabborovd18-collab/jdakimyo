'use client'

import { useEffect } from 'react'

export default function IlovaXatoChegarasi({ error, reset }) {
  useEffect(() => {
    if (error) console.error('[IlovaErrorBoundary]', error)
  }, [error])

  const chunkXato =
    error?.name === 'ChunkLoadError' ||
    /Loading chunk|ChunkLoadError|Failed to fetch dynamically imported module/i.test(
      String(error?.message || ''),
    )

  return (
    <main
      data-tema="dark"
      className="jda-ilova-qobiq jda-ilova-fon grid min-h-[100dvh] place-items-center px-5 py-10 text-center"
    >
      <div className="jda-glass w-full max-w-md rounded-3xl p-6 text-white">
        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-500/20 text-xl font-black text-rose-300">
          !
        </div>
        <h1 className="text-lg font-extrabold tracking-tight">
          {chunkXato ? 'Ilova yangilandi' : 'Kutilmagan xatolik yuz berdi'}
        </h1>
        <p className="mt-2 text-sm leading-6 text-slate-300">
          {chunkXato
            ? 'Yangi versiya chiqdi. Sahifani yangilab davom eting.'
            : 'Bo‘limni ochishda uzilish bo‘ldi. Qayta urinib ko‘ring yoki sahifani yangilang.'}
        </p>
        <div className="mt-5 flex flex-col gap-2.5 sm:flex-row">
          {!chunkXato && typeof reset === 'function' && (
            <button
              type="button"
              onClick={() => reset()}
              className="min-h-12 flex-1 rounded-2xl bg-emerald-500 px-4 text-sm font-bold text-slate-950"
            >
              Qayta urinish
            </button>
          )}
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="min-h-12 flex-1 rounded-2xl border border-white/15 bg-white/10 px-4 text-sm font-bold text-white"
          >
            Sahifani yangilash
          </button>
        </div>
      </div>
    </main>
  )
}
