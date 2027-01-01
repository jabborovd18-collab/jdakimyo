import Script from 'next/script'
import TgMiniAppProvider from './TgMiniAppProvider'

export const viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  viewportFit: 'cover',
  themeColor: '#04090d',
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
          --tg-bg: #04090d;
          --tg-bg-grad:
            radial-gradient(ellipse 95% 52% at 92% 0%, rgba(16, 185, 129, 0.28), transparent 62%),
            radial-gradient(ellipse 80% 48% at 0% 44%, rgba(6, 182, 212, 0.18), transparent 62%),
            radial-gradient(ellipse 90% 56% at 82% 100%, rgba(20, 184, 166, 0.20), transparent 64%),
            #04090d;
          --tg-surface: linear-gradient(154deg, rgba(16, 52, 58, 0.72), rgba(5, 19, 26, 0.88));
          --tg-surface-solid: rgba(9, 28, 34, 0.94);
          --tg-border: rgba(154, 255, 232, 0.22);
          --tg-rim: rgba(235, 255, 250, 0.56);
          --tg-text: #f3fbfa;
          --tg-muted: #98b9bf;
          --tg-accent: #4df5c2;
          --tg-cta-fill: linear-gradient(165deg, #c6fff2 0%, #3ef0bb 50%, #0ec58f 100%);
          --tg-cta-ink: #022620;
          --tg-shadow: rgba(0, 10, 16, 0.7);
          min-height: 100dvh;
          background: var(--tg-bg-grad);
          color: var(--tg-text);
          font-family: var(--font-dm-sans), system-ui, -apple-system, sans-serif;
          overscroll-behavior-y: none;
          -webkit-tap-highlight-color: transparent;
          user-select: none;
          -webkit-user-select: none;
        }
        .tg-arena-root[data-tema="light"] {
          --tg-bg: #eaf6fa;
          --tg-bg-grad:
            radial-gradient(ellipse 90% 48% at 88% 0%, rgba(16, 185, 129, 0.24), transparent 64%),
            radial-gradient(ellipse 75% 44% at 8% 36%, rgba(56, 189, 248, 0.22), transparent 62%),
            linear-gradient(180deg, #e7f3fb 0%, #f4fafc 54%, #e8f4f7 100%);
          --tg-surface: linear-gradient(154deg, rgba(255, 255, 255, 0.92), rgba(230, 249, 245, 0.84));
          --tg-surface-solid: rgba(247, 253, 254, 0.96);
          --tg-border: rgba(13, 118, 108, 0.2);
          --tg-rim: rgba(255, 255, 255, 0.98);
          --tg-text: #082126;
          --tg-muted: #4b6872;
          --tg-accent: #047857;
          --tg-cta-fill: linear-gradient(165deg, #10b981 0%, #059669 60%, #047857 100%);
          --tg-cta-ink: #ffffff;
          --tg-shadow: rgba(12, 68, 78, 0.16);
          color-scheme: light;
        }
        .tg-arena-root .no-scrollbar::-webkit-scrollbar { display: none; }
        .tg-arena-root .no-scrollbar { -ms-overflow-style: none; scrollbar-width: none; }
      `}</style>
      <TgMiniAppProvider>{children}</TgMiniAppProvider>
    </>
  )
}
