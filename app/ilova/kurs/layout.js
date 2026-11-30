// app/ilova/kurs/layout.js
// /ilova/kurs PWA uchun iOS Safari (apple-touch-icon, viewport-fit=cover), Android manifest va APK tezlik uslublari.

export const viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
  viewportFit: 'cover',
  themeColor: '#080d22',
}

export const metadata = {
  title: 'JDA Kimyo — Kurs Ilovasi',
  description: 'Mavzulashtirilgan kimyo testlari, 24 soatlik TOP-5 reytingi va Axborot markazi.',
  manifest: '/ilova/kurs/manifest.webmanifest',
  robots: { index: false, follow: false },
  appleWebApp: {
    capable: true,
    title: 'JDA Kimyo',
    statusBarStyle: 'black-translucent',
  },
  icons: {
    icon: [
      { url: '/ilova/kurs/icon-192.png', sizes: '192x192', type: 'image/png' },
      { url: '/ilova/kurs/icon-512.png', sizes: '512x512', type: 'image/png' },
    ],
    apple: [{ url: '/ilova/kurs/apple-touch-icon.png', sizes: '180x180', type: 'image/png' }],
  },
}

export default function IlovaKursLayout({ children }) {
  return (
    <div className="jda-ilova-qobiq min-h-screen bg-[#080d22] text-slate-100">
      <style>{`
        .jda-ilova-qobiq {
          overscroll-behavior-y: contain;
          -webkit-overflow-scrolling: touch;
          -webkit-tap-highlight-color: transparent;
          touch-action: manipulation;
          user-select: none;
          -webkit-user-select: none;
          -webkit-touch-callout: none;
        }
        .jda-ilova-qobiq input,
        .jda-ilova-qobiq textarea {
          user-select: text;
          -webkit-user-select: text;
          -webkit-touch-callout: default;
        }
        .jda-ilova-qobiq img {
          -webkit-user-drag: none;
          user-drag: none;
        }
        .jda-ilova-qobiq button,
        .jda-ilova-qobiq a {
          touch-action: manipulation;
          -webkit-tap-highlight-color: transparent;
        }
        @keyframes jdaSahifaKirish {
          from {
            opacity: 0;
            transform: translate3d(0, 8px, 0);
          }
          to {
            opacity: 1;
            transform: translate3d(0, 0, 0);
          }
        }
        .jda-silliq-ekran {
          animation: jdaSahifaKirish 190ms cubic-bezier(0.22, 1, 0.36, 1) both;
          will-change: transform, opacity;
        }
        .jda-bosish {
          transition: transform 140ms cubic-bezier(0.22, 1, 0.36, 1), border-color 140ms ease, background-color 140ms ease;
          transform: translateZ(0);
        }
        .jda-bosish:active {
          transform: scale3d(0.975, 0.975, 1);
        }
        @media (prefers-reduced-motion: reduce) {
          .jda-silliq-ekran {
            animation: none !important;
          }
          .jda-bosish:active {
            transform: none !important;
          }
        }
        @media print {
          .jda-ilova-qobiq {
            display: none !important;
          }
        }
        .no-scrollbar::-webkit-scrollbar { display: none; }
        .no-scrollbar { -ms-overflow-style: none; scrollbar-width: none; }
      `}</style>
      {children}
    </div>
  )
}
