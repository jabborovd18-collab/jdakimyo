'use client'

import Ikon from '@/components/Ikon'
import { TgOvozIkon } from './TgIkonlar'

/**
 * Kelajakdagi barcha modulli o‘yinlar uchun tayyor 3D Emerald Glass qobiq.
 * Safe-area insets (Telegram Fullscreen va iPhone/Android notch) + ovoz tugmasi bilan.
 */
export default function GameShell({
  nomi,
  jamiLp = 0,
  ligaNomi = 'Bronza',
  fonRasm = '/ilova/arena/a8.webp',
  sfx = null,
  onOrqaga,
  onUlashish,
  oNgSlot = null,
  children,
}) {
  const btnStyle = {
    backdropFilter: 'var(--tg-glass-blur)',
    WebkitBackdropFilter: 'var(--tg-glass-blur)',
    boxShadow: 'inset 0 1px 0 var(--tg-rim)',
  }
  return (
    <div
      className="tg-game-shell flex flex-col text-[var(--tg-text)]"
      style={{
        paddingTop: 'max(8px, var(--tg-safe-top, env(safe-area-inset-top, 0px)))',
        paddingBottom: 'max(8px, var(--tg-safe-bottom, env(safe-area-inset-bottom, 0px)))',
      }}
    >
      <div
        className="tg-game-bg"
        aria-hidden="true"
        style={{ backgroundImage: `url(${fonRasm || '/ilova/arena/a8.webp'})` }}
      />
      <div className="tg-game-veil" aria-hidden="true" />
      <header className="tg-game-header px-3 py-2 shrink-0">
        <div className="tg-game-header-inner">
          <button
            type="button"
            onClick={onOrqaga}
            aria-label="Orqaga"
            style={btnStyle}
            className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl border border-[var(--tg-border)] bg-[var(--tg-surface)] active:scale-95 transition-transform"
          >
            <Ikon nom="chap" olcham={18} />
          </button>
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-base font-extrabold tracking-tight">{nomi}</h1>
            <div className="text-xs font-semibold text-[var(--tg-accent)] tabular-nums">
              {jamiLp} LP · {ligaNomi}
            </div>
          </div>
          {oNgSlot}
          {sfx && (
            <button
              type="button"
              onClick={sfx.almashtir}
              aria-label={sfx.yoqiq ? 'Ovozni o‘chirish' : 'Ovozni yoqish'}
              style={btnStyle}
              className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl border border-[var(--tg-border)] bg-[var(--tg-surface)] active:scale-95 transition-transform"
            >
              <TgOvozIkon yoqiq={sfx.yoqiq} olcham={18} />
            </button>
          )}
          {onUlashish && (
            <button
              type="button"
              onClick={onUlashish}
              aria-label="Ulashish"
              style={btnStyle}
              className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl border border-[var(--tg-border)] bg-[var(--tg-surface)] active:scale-95 transition-transform"
            >
              <Ikon nom="ulashish" olcham={17} />
            </button>
          )}
        </div>
      </header>
      <div className="relative z-10 flex-1 min-h-0 overflow-y-auto overscroll-contain">
        {children}
      </div>
    </div>
  )
}
