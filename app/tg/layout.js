import Script from 'next/script'
import TgMiniAppProvider from './TgMiniAppProvider'

export const viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  viewportFit: 'cover',
  themeColor: '#041319',
}

export const metadata = {
  title: 'JDA Kimyo — O‘yinlar Arenasi',
  description: 'Telegram Mini App: kimyo o‘yinlari, ligalar va reyting.',
  robots: { index: false, follow: false },
}

export default function TgLayout({ children }) {
  return (
    <>
      <Script src="https://telegram.org/js/telegram-web-app.js" strategy="beforeInteractive" />
      <style>{`
        :root {
          --tg-safe-top: env(safe-area-inset-top, 0px);
          --tg-safe-bottom: env(safe-area-inset-bottom, 0px);
        }
        .tg-arena-root,
        .tg-arena-root[data-tema="dark"] {
          --tg-bg: #041319;
          --tg-bg-grad:
            radial-gradient(ellipse 95% 52% at 92% 0%, rgba(16, 185, 129, 0.28), transparent 62%),
            radial-gradient(ellipse 80% 48% at 0% 44%, rgba(6, 182, 212, 0.18), transparent 62%),
            radial-gradient(ellipse 90% 56% at 82% 100%, rgba(20, 184, 166, 0.20), transparent 64%),
            #041319;
          --tg-scene-veil:
            radial-gradient(ellipse 95% 48% at 92% 0%, rgba(16, 185, 129, 0.22), transparent 60%),
            linear-gradient(180deg, rgba(2, 16, 23, 0.74) 0%, rgba(3, 22, 31, 0.50) 46%, rgba(2, 15, 22, 0.72) 100%);
          --tg-game-veil:
            radial-gradient(ellipse 85% 45% at 50% 0%, rgba(16, 185, 129, 0.16), transparent 62%),
            linear-gradient(180deg, rgba(2, 15, 22, 0.70) 0%, rgba(3, 20, 29, 0.42) 48%, rgba(2, 13, 20, 0.62) 100%);
          --tg-bg-filter: none;
          --tg-glass-blur: blur(12px) saturate(135%);
          --tg-surface: linear-gradient(154deg, rgba(11, 46, 56, 0.66), rgba(4, 21, 30, 0.80));
          --tg-surface-solid: rgba(6, 26, 35, 0.84);
          --tg-border: rgba(170, 255, 240, 0.20);
          --tg-rim: rgba(235, 255, 252, 0.36);
          --tg-text: #f3fbfa;
          --tg-muted: #b5d6da;
          --tg-accent: #4df5c2;
          --tg-cta-fill: linear-gradient(165deg, #c6fff2 0%, #3ef0bb 50%, #0ec58f 100%);
          --tg-cta-ink: #022620;
          --tg-shadow: rgba(0, 10, 16, 0.7);
          position: relative;
          min-height: 100dvh;
          background: var(--tg-bg);
          color: var(--tg-text);
          font-family: var(--font-dm-sans), system-ui, -apple-system, sans-serif;
          overscroll-behavior-y: none;
          -webkit-tap-highlight-color: transparent;
          user-select: none;
          -webkit-user-select: none;
        }
        .tg-arena-root[data-tema="light"] {
          --tg-bg: #e7f6fa;
          --tg-bg-grad:
            radial-gradient(ellipse 90% 48% at 88% 0%, rgba(16, 185, 129, 0.24), transparent 64%),
            radial-gradient(ellipse 75% 44% at 8% 36%, rgba(56, 189, 248, 0.22), transparent 62%),
            linear-gradient(180deg, #e7f3fb 0%, #f4fafc 54%, #e8f4f7 100%);
          --tg-scene-veil:
            linear-gradient(180deg, rgba(235, 250, 252, 0.80) 0%, rgba(228, 248, 246, 0.58) 48%, rgba(225, 246, 250, 0.74) 100%);
          --tg-game-veil:
            linear-gradient(180deg, rgba(238, 251, 253, 0.80) 0%, rgba(230, 248, 247, 0.58) 50%, rgba(226, 246, 250, 0.70) 100%);
          --tg-bg-filter: brightness(1.16) saturate(0.96);
          --tg-surface: linear-gradient(154deg, rgba(255, 255, 255, 0.78), rgba(232, 251, 248, 0.68));
          --tg-surface-solid: rgba(246, 253, 254, 0.86);
          --tg-border: rgba(13, 118, 108, 0.16);
          --tg-rim: rgba(255, 255, 255, 0.90);
          --tg-text: #052229;
          --tg-muted: #33555f;
          --tg-accent: #047857;
          --tg-cta-fill: linear-gradient(165deg, #10b981 0%, #059669 60%, #047857 100%);
          --tg-cta-ink: #ffffff;
          --tg-shadow: rgba(8, 56, 68, 0.20);
          color-scheme: light;
        }
        .tg-scene-bg {
          position: fixed;
          inset: 0;
          z-index: 0;
          pointer-events: none;
          background: url(/ilova/arena/a8.webp) center 30% / cover no-repeat;
          filter: var(--tg-bg-filter);
          transform: translateZ(0);
        }
        .tg-scene-veil {
          position: fixed;
          inset: 0;
          z-index: 0;
          pointer-events: none;
          background: var(--tg-scene-veil);
        }
        .tg-scene-content {
          position: relative;
          z-index: 1;
          min-height: 100dvh;
        }
        .tg-game-shell {
          position: fixed;
          inset: 0;
          z-index: 30;
          overflow: hidden;
          background: var(--tg-bg);
        }
        .tg-game-bg {
          position: absolute;
          inset: 0;
          z-index: 0;
          background-size: cover;
          background-position: center;
          background-repeat: no-repeat;
          filter: var(--tg-bg-filter);
          pointer-events: none;
          transform: translateZ(0);
        }
        .tg-game-veil {
          position: absolute;
          inset: 0;
          z-index: 0;
          pointer-events: none;
          background: var(--tg-game-veil);
        }
        .tg-game-header {
          position: relative;
          z-index: 10;
          border-bottom: 1px solid var(--tg-border);
          background: var(--tg-surface-solid);
          backdrop-filter: var(--tg-glass-blur);
          -webkit-backdrop-filter: var(--tg-glass-blur);
          box-shadow: inset 0 -1px 0 rgba(255, 255, 255, 0.08);
        }
        .tg-game-header-inner {
          width: 100%;
          max-width: 520px;
          margin: 0 auto;
          display: flex;
          align-items: center;
          gap: 8px;
        }
        @media (min-width: 720px) {
          .tg-game-header-inner {
            max-width: 720px;
          }
        }
        .tg-arena-root .no-scrollbar::-webkit-scrollbar { display: none; }
        .tg-arena-root .no-scrollbar { -ms-overflow-style: none; scrollbar-width: none; }
      `}</style>
      <TgMiniAppProvider>{children}</TgMiniAppProvider>
    </>
  )
}
