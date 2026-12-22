'use client'

import { useState } from 'react'
import uslub from './IlovaObuna.module.css'
import Ikon from '@/components/Ikon'

const MAQSADLAR = [
  {
    id: 'kimyo-0-dan',
    nomi: 'Kimyo 0 dan',
    izoh: 'Asosiy nazariya, formulalar va masala darslari',
    rasm: '/ilova/kurs/rasmlar/molekula-emerald.webp',
  },
  {
    id: 'organik-kimyo-0-dan',
    nomi: 'Organik kimyo',
    izoh: 'Uglevodorodlar, izomeriya va reaksiyalar',
    rasm: '/ilova/kurs/rasmlar/organika-benzol.webp',
  },
  {
    id: 'testlar',
    nomi: 'Test va Duel',
    izoh: 'Mavzu testlari, TOP-5 va 1v1 bellashuv',
    rasm: '/ilova/kurs/rasmlar/hero-kolba.webp',
  },
]

export default function IlovaMoslashModal({
  boshlangichTema = 'dark',
  boshlangichMaqsad = 'kimyo-0-dan',
  onTemaTanla,
  onSaqlash,
  onYopish,
}) {
  const [tanlanganTema, setTanlanganTema] = useState(boshlangichTema)
  const [tanlanganMaqsad, setTanlanganMaqsad] = useState(boshlangichMaqsad)

  const temaniTanla = (t) => {
    setTanlanganTema(t)
    onTemaTanla?.(t)
  }

  return (
    <div role="dialog" aria-modal="true" aria-labelledby="moslash-nomi" className={`${uslub.parda} fixed inset-0 z-[95] flex items-end sm:items-center justify-center p-3 sm:p-4`}>
      <div className={`${uslub.oyna} jda-sheet-kirish jda-scroll max-h-[92dvh] overflow-y-auto w-full max-w-md rounded-[28px] p-5 space-y-4`}>
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="text-xs font-extrabold uppercase tracking-wider text-emerald-400">
              Ilovani o‘zingizga moslang
            </div>
            <h2 id="moslash-nomi" className="text-lg font-extrabold text-white mt-0.5">
              Qayerdan boshlaymiz?
            </h2>
          </div>
          <button
            type="button"
            onClick={onYopish}
            aria-label="Keyinroq sozlash"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-white/10 bg-white/5 text-zinc-400 hover:text-white"
          >
            <Ikon nom="yopish" olcham={16} />
          </button>
        </div>

        {/* 1. Fon tanlash */}
        <div className="space-y-2">
          <div className="text-xs font-bold text-zinc-400">Ekran ko‘rinishi</div>
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              aria-pressed={tanlanganTema === 'light'}
              onClick={() => temaniTanla('light')}
              className={`jda-bosish rounded-2xl border p-3 text-left transition ${
                tanlanganTema === 'light'
                  ? 'border-emerald-500 ring-2 ring-emerald-500/35 bg-[#eef6fc]'
                  : 'border-white/10 bg-[#f4f9fd]'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-extrabold text-slate-900">Yorug‘</span>
                <span
                  className={`h-3.5 w-3.5 rounded-full ${
                    tanlanganTema === 'light' ? 'bg-emerald-500 ring-2 ring-emerald-300' : 'border-2 border-slate-400'
                  }`}
                />
              </div>
              <div className="text-xs text-slate-600 mt-0.5">Muzli oq · Kunduzgi</div>
            </button>

            <button
              type="button"
              aria-pressed={tanlanganTema === 'dark'}
              onClick={() => temaniTanla('dark')}
              className={`jda-bosish jda-oq-qolsin rounded-2xl border p-3 text-left transition ${
                tanlanganTema === 'dark'
                  ? 'border-emerald-400 ring-2 ring-emerald-400/35 bg-[#091219]'
                  : 'border-white/10 bg-[#0d111b]'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-extrabold text-white">Tungi</span>
                <span
                  className={`h-3.5 w-3.5 rounded-full ${
                    tanlanganTema === 'dark' ? 'bg-emerald-400 ring-2 ring-emerald-300/40' : 'border-2 border-zinc-500'
                  }`}
                />
              </div>
              <div className="text-xs text-zinc-400 mt-0.5">Zumrad · Qorong‘i</div>
            </button>
          </div>
        </div>

        {/* 2. Maqsad tanlash */}
        <div className="space-y-2">
          <div className="text-xs font-bold text-zinc-400">Yo‘nalishni tanlang</div>
          <div className="space-y-2">
            {MAQSADLAR.map((m) => {
              const faol = tanlanganMaqsad === m.id
              return (
                <button
                  key={m.id}
                  type="button"
                  aria-pressed={faol}
                  onClick={() => setTanlanganMaqsad(m.id)}
                  className={`jda-bosish w-full min-h-[56px] rounded-2xl border px-3.5 py-2.5 flex items-center gap-3 text-left transition ${
                    faol
                      ? 'border-emerald-500/60 bg-emerald-500/12'
                      : 'border-white/10 bg-white/5 hover:border-white/25'
                  }`}
                >
                  <img
                    src={m.rasm}
                    alt=""
                    className="h-10 w-10 shrink-0 object-contain"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-extrabold text-white">{m.nomi}</div>
                    <div className="text-xs text-zinc-400 leading-snug">{m.izoh}</div>
                  </div>
                  <span
                    className={`h-4 w-4 rounded-full border-2 shrink-0 ${
                      faol ? 'border-emerald-400 bg-emerald-400' : 'border-zinc-500'
                    }`}
                  />
                </button>
              )
            })}
          </div>
        </div>

        <button
          type="button"
          onClick={() => onSaqlash?.({ yangiTema: tanlanganTema, yangiMaqsad: tanlanganMaqsad })}
          className={uslub.asosiy}
        >
          {tanlanganMaqsad === 'testlar' ? 'Testlarga o‘tish' : 'Kursni ko‘rish'}
        </button>
      </div>
    </div>
  )
}
