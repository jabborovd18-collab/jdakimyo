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
    <div className="jda-ilova-qobiq min-h-[100dvh] bg-[#080d22] text-slate-100">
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
            transform: none;
          }
        }
        @keyframes jdaEkranKirish {
          from {
            opacity: 0;
            transform: translate3d(0, 14px, 0) scale(0.99);
          }
          to {
            opacity: 1;
            transform: none;
          }
        }
        @keyframes jdaSheetKirish {
          from {
            opacity: 0;
            transform: translate3d(0, 20px, 0) scale(0.97);
          }
          to {
            opacity: 1;
            transform: none;
          }
        }
        @keyframes jdaKartachaKirish {
          from {
            opacity: 0;
            transform: translate3d(0, 6px, 0);
          }
          to {
            opacity: 1;
            transform: none;
          }
        }
        .jda-silliq-ekran {
          animation: jdaSahifaKirish 210ms cubic-bezier(0.22, 1, 0.36, 1) both;
        }
        .jda-ekran-kirish {
          animation: jdaEkranKirish 240ms cubic-bezier(0.22, 1, 0.36, 1) both;
          will-change: transform, opacity;
        }
        .jda-sheet-kirish {
          animation: jdaSheetKirish 250ms cubic-bezier(0.22, 1, 0.36, 1) both;
          will-change: transform, opacity;
        }
        .jda-kartacha-kirish {
          animation: jdaKartachaKirish 180ms cubic-bezier(0.22, 1, 0.36, 1) both;
        }
        .jda-scroll {
          overscroll-behavior: contain;
          -webkit-overflow-scrolling: touch;
        }
        body.jda-video-toliq {
          overflow: hidden !important;
          background: #000 !important;
        }
        body.jda-video-toliq header,
        body.jda-video-toliq nav {
          display: none !important;
        }
        body.jda-video-toliq .jda-silliq-ekran,
        body.jda-video-toliq .jda-ekran-kirish,
        body.jda-video-toliq .jda-sheet-kirish,
        body.jda-video-toliq main {
          animation: none !important;
          transform: none !important;
          filter: none !important;
          backdrop-filter: none !important;
          will-change: auto !important;
        }
        @keyframes jdaMushukNafas {
          0%, 100% { transform: translate3d(0, 0, 0); }
          50% { transform: translate3d(0, -3px, 0); }
        }
        @keyframes jdaMushukDum {
          0%, 100% { transform: rotate(0deg); }
          50% { transform: rotate(7deg); }
        }
        @keyframes jdaMushukSaklash {
          0%, 100% { transform: translate3d(0, 0, 0) scale(1); }
          40% { transform: translate3d(0, -7px, 0) scale(1.03); }
        }
        @keyframes jdaMushukKozYum {
          0%, 92%, 100% { transform: scaleY(1); }
          96% { transform: scaleY(0.08); }
        }
        .jda-mushuk-nafas {
          animation: jdaMushukNafas 3.2s ease-in-out infinite;
          transform-origin: center bottom;
        }
        .jda-mushuk-bayram {
          animation: jdaMushukSaklash 1.4s cubic-bezier(0.22, 1, 0.36, 1) infinite;
          transform-origin: center bottom;
        }
        .jda-mushuk-dum {
          animation: jdaMushukDum 2.6s ease-in-out infinite;
          transform-origin: 134px 315px;
        }
        .jda-mushuk-kozyum {
          animation: jdaMushukKozYum 4.6s ease-in-out infinite;
          transform-origin: center 164px;
        }
        .jda-bosish {
          transition: transform 160ms cubic-bezier(0.22, 1, 0.36, 1), opacity 160ms ease, border-color 160ms ease, background-color 160ms ease;
          transform: translateZ(0);
          will-change: transform;
          touch-action: manipulation;
        }
        .jda-bosish:not(:disabled):active {
          transform: scale3d(0.97, 0.97, 1);
        }
        .jda-tugma-3d {
          transition: transform 120ms cubic-bezier(0.22, 1, 0.36, 1), box-shadow 120ms ease;
          transform: translate3d(0, 0, 0);
          will-change: transform;
          touch-action: manipulation;
        }
        .jda-tugma-3d:not(:disabled):active {
          transform: translate3d(0, 4px, 0) scale3d(0.98, 0.98, 1);
        }
        @keyframes jdaBulutSuz1 {
          0%, 100% { transform: translate3d(-10px, 0, 0); }
          50% { transform: translate3d(14px, -4px, 0); }
        }
        @keyframes jdaBulutSuz2 {
          0%, 100% { transform: translate3d(12px, 0, 0); }
          50% { transform: translate3d(-14px, 3px, 0); }
        }
        @keyframes jdaStansiyaPulse {
          0%, 100% { transform: scale3d(1, 1, 1); opacity: 0.72; }
          50% { transform: scale3d(1.18, 1.18, 1); opacity: 0.16; }
        }
        @keyframes jdaQulfTebran {
          0%, 100% { transform: translate3d(0, 0, 0) rotate(0deg); }
          20% { transform: translate3d(-4px, 0, 0) rotate(-5deg); }
          40% { transform: translate3d(4px, 0, 0) rotate(5deg); }
          60% { transform: translate3d(-3px, 0, 0) rotate(-3deg); }
          80% { transform: translate3d(3px, 0, 0) rotate(3deg); }
        }
        @keyframes jdaPufakcha {
          0% { transform: translate3d(0, 6px, 0) scale(0.7); opacity: 0; }
          35% { opacity: 0.95; }
          100% { transform: translate3d(0, -18px, 0) scale(1.1); opacity: 0; }
        }
        @keyframes jdaMushukKirish {
          0% { opacity: 0; transform: translate3d(0, 14px, 0) scale3d(0.86, 0.86, 1); }
          70% { opacity: 1; transform: translate3d(0, -3px, 0) scale3d(1.03, 1.03, 1); }
          100% { opacity: 1; transform: translate3d(0, 0, 0) scale3d(1, 1, 1); }
        }
        @keyframes jdaMushukQuloq {
          0%, 88%, 100% { transform: rotate(0deg); }
          92% { transform: rotate(-6deg); }
          96% { transform: rotate(3deg); }
        }
        @keyframes jdaYaltiroq {
          0% { transform: translate3d(-130%, 0, 0) skewX(-20deg); }
          100% { transform: translate3d(230%, 0, 0) skewX(-20deg); }
        }
        @keyframes jdaYulduzLip {
          0%, 100% { opacity: 0.3; transform: scale(0.85); }
          50% { opacity: 0.95; transform: scale(1.15); }
        }
        .jda-bulut-1 {
          animation: jdaBulutSuz1 10s ease-in-out infinite;
          will-change: transform;
        }
        .jda-bulut-2 {
          animation: jdaBulutSuz2 13s ease-in-out infinite;
          will-change: transform;
        }
        .jda-yaltiroq::after {
          content: '';
          position: absolute;
          inset: 0;
          width: 45%;
          background: linear-gradient(90deg, transparent, rgba(255,255,255,0.34), transparent);
          animation: jdaYaltiroq 3.4s ease-in-out infinite;
          pointer-events: none;
        }
        .jda-yulduz-lip {
          animation: jdaYulduzLip 3.2s ease-in-out infinite;
        }
        .jda-stansiya-pulse {
          animation: jdaStansiyaPulse 2.2s cubic-bezier(0.22, 1, 0.36, 1) infinite;
          will-change: transform, opacity;
        }
        .jda-qulf-tebran {
          animation: jdaQulfTebran 380ms cubic-bezier(0.36, 0.07, 0.19, 0.97) both;
        }
        .jda-pufak-1 {
          animation: jdaPufakcha 2.1s ease-out infinite;
        }
        .jda-pufak-2 {
          animation: jdaPufakcha 2.7s ease-out 0.8s infinite;
        }
        .jda-mushuk-kirish {
          animation: jdaMushukKirish 340ms cubic-bezier(0.22, 1, 0.36, 1) both;
        }
        .jda-mushuk-quloq {
          animation: jdaMushukQuloq 5.4s ease-in-out infinite;
          transform-origin: 140px 115px;
        }
        @media (prefers-reduced-motion: reduce) {
          .jda-silliq-ekran,
          .jda-ekran-kirish,
          .jda-sheet-kirish,
          .jda-kartacha-kirish,
          .jda-mushuk-nafas,
          .jda-mushuk-bayram,
          .jda-mushuk-dum,
          .jda-mushuk-kozyum,
          .jda-bulut-1,
          .jda-bulut-2,
          .jda-stansiya-pulse,
          .jda-qulf-tebran,
          .jda-pufak-1,
          .jda-pufak-2,
          .jda-mushuk-kirish,
          .jda-mushuk-quloq {
            animation: none !important;
          }
          .jda-bosish:not(:disabled):active,
          .jda-tugma-3d:not(:disabled):active {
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
