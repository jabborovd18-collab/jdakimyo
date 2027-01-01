'use client'

import Ikon from '@/components/Ikon'

/**
 * Kelajakdagi barcha modulli o‘yinlar uchun tayyor 3D Emerald Glass qobiq.
 * Safe-area insets (Telegram Fullscreen va iPhone/Android notch) bilan avtomatik ishlaydi.
 */
export default function GameShell({
  nomi,
  jamiLp = 0,
  ligaNomi = 'Bronza',
  onOrqaga,
  onUlashish,
  oNgSlot = null,
  children,
}) {
  return (
    <div
      className="fixed inset-0 flex flex-col bg-[var(--tg-bg)] text-[var(--tg-text)]"
      style={{
        paddingTop: 'max(8px, var(--tg-safe-top, env(safe-area-inset-top, 0px)))',
        paddingBottom: 'max(8px, var(--tg-safe-bottom, env(safe-area-inset-bottom, 0px)))',
      }}
    >
      <header className="flex items-center gap-2 px-3 pb-2 border-b border-[var(--tg-border)] shrink-0">
        <button
          type="button"
          onClick={onOrqaga}
          aria-label="Orqaga"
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
        {onUlashish && (
          <button
            type="button"
            onClick={onUlashish}
            aria-label="Ulashish"
            className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl border border-[var(--tg-border)] bg-[var(--tg-surface)] active:scale-95 transition-transform"
          >
            <Ikon nom="ulashish" olcham={17} />
          </button>
        )}
      </header>
      <div className="relative flex-1 min-h-0 overflow-y-auto overscroll-contain">
        {children}
      </div>
    </div>
  )
}
