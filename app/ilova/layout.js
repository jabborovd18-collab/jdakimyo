// app/ilova/layout.js
// /ilova va /ilova/kurs umumiy qobig‘i uchun iOS Safari, Android manifest va Zumrad shisha uslublari.
import IlovaUmumiyQobiq from './IlovaUmumiyQobiq'

// Eski PWA uchun iOS Safari (apple-touch-icon, viewport-fit=cover), Android manifest va APK tezlik uslublari.

export const viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
  viewportFit: 'cover',
  themeColor: '#050608',
}

export const metadata = {
  title: 'JDA Kimyo — Kurs Ilovasi',
  description: 'Mavzulashtirilgan kimyo testlari, 24 soatlik TOP-5 reytingi va Axborot markazi.',
  manifest: '/ilova/kurs/manifest.webmanifest?v=jda-safe1',
  robots: { index: false, follow: false },
  appleWebApp: {
    capable: true,
    title: 'JDA Kimyo',
    statusBarStyle: 'black-translucent',
  },
  icons: {
    icon: [
      { url: '/ilova/kurs/icon-192.png?v=jda-original', sizes: '192x192', type: 'image/png' },
      { url: '/ilova/kurs/icon-512.png?v=jda-original', sizes: '512x512', type: 'image/png' },
    ],
    apple: [{ url: '/ilova/kurs/apple-touch-icon.png?v=jda-original', sizes: '180x180', type: 'image/png' }],
  },
}

export default function IlovaLayout({ children }) {
  return (
    <div className="jda-ilova-qobiq min-h-[100dvh] bg-[var(--ilova-bg)] text-[var(--ilova-text)]" data-tema="dark">
      <style>{`
        :root,
        .jda-ilova-qobiq,
        .jda-ilova-qobiq[data-tema="dark"] {
          --ilova-bg: #04090d;
          --ilova-bg-grad: radial-gradient(880px 460px at 86% -60px, rgba(16, 185, 129, 0.24), transparent 62%),
            radial-gradient(700px 420px at 8% 38%, rgba(6, 182, 212, 0.16), transparent 60%),
            radial-gradient(640px 420px at 88% 82%, rgba(20, 184, 166, 0.18), transparent 60%), #04090d;
          --ilova-surface: rgba(12, 30, 35, 0.44);
          --ilova-surface-soft: rgba(18, 42, 46, 0.48);
          --ilova-surface-2: rgba(8, 20, 26, 0.42);
          --ilova-header-bg: rgba(5, 14, 18, 0.62);
          --ilova-nav-bg: rgba(8, 22, 26, 0.68);
          --ilova-border: rgba(110, 231, 183, 0.18);
          --ilova-text: #f4f7fb;
          --ilova-muted: #9eb3c4;
          --ilova-primary: #10b981;
          --ilova-accent: #10b981;
          --ilova-primary-hover: #059669;
          --ilova-success: #10b981;
          --ilova-warning: #f59e0b;
          --ilova-danger: #f43f5e;
          --ilova-shadow: 0 18px 40px -20px rgba(0, 0, 0, 0.82);
          --ilova-path-halo: rgba(2, 6, 23, 0.88);
          --v3-fon: rgba(12, 30, 35, 0.56);
          --v3-chiziq: rgba(110, 231, 183, 0.18);
          --v3-urgu: #10b981;
          --v3-matn: #f4f7fb;
        }
        .jda-ilova-qobiq[data-tema="light"] {
          --ilova-bg: #e7f3fb;
          --ilova-bg-grad: radial-gradient(860px 420px at 84% -50px, rgba(16, 185, 129, 0.22), transparent 64%),
            radial-gradient(720px 380px at 10% 24%, rgba(56, 189, 248, 0.22), transparent 62%),
            linear-gradient(180deg, #e7f3fb 0%, #f4f9ff 52%, #e6f2fa 100%);
          --ilova-surface: rgba(255, 255, 255, 0.60);
          --ilova-surface-soft: rgba(244, 251, 255, 0.72);
          --ilova-surface-2: rgba(255, 255, 255, 0.52);
          --ilova-header-bg: rgba(255, 255, 255, 0.64);
          --ilova-nav-bg: rgba(255, 255, 255, 0.72);
          --ilova-border: rgba(16, 185, 129, 0.20);
          --ilova-text: #0f172a;
          --ilova-muted: #52627a;
          --ilova-primary: #059669;
          --ilova-accent: #059669;
          --ilova-primary-hover: #047857;
          --ilova-success: #059669;
          --ilova-warning: #d97706;
          --ilova-danger: #e11d48;
          --ilova-shadow: 0 14px 34px -16px rgba(15, 35, 66, 0.16);
          --ilova-path-halo: rgba(16, 185, 129, 0.14);
          --v3-fon: rgba(255, 255, 255, 0.72);
          --v3-chiziq: rgba(15, 23, 42, 0.10);
          --v3-urgu: #059669;
          --v3-matn: #0f172a;
          color-scheme: light;
        }
        .jda-ilova-fon {
          background: var(--ilova-bg-grad);
          color: var(--ilova-text);
          transition: background 240ms ease, color 200ms ease;
        }
        .jda-glass {
          background: linear-gradient(148deg, rgba(22, 62, 60, 0.72) 0%, rgba(10, 26, 36, 0.80) 56%, rgba(6, 16, 26, 0.86) 100%);
          border: 1px solid rgba(167, 243, 208, 0.24);
          box-shadow:
            inset 0 1px 0 0 rgba(255, 255, 255, 0.26),
            inset 0 -1px 0 0 rgba(0, 0, 0, 0.36),
            0 12px 26px -14px rgba(0, 0, 0, 0.78);
          backdrop-filter: blur(10px) saturate(135%);
          -webkit-backdrop-filter: blur(10px) saturate(135%);
        }
        .jda-ilova-qobiq[data-tema="light"] .jda-glass {
          background: linear-gradient(148deg, rgba(255, 255, 255, 0.88) 0%, rgba(235, 248, 255, 0.80) 100%);
          border: 1px solid rgba(255, 255, 255, 0.94);
          box-shadow:
            inset 0 1px 0 0 rgba(255, 255, 255, 0.98),
            0 10px 24px -14px rgba(14, 52, 74, 0.16);
        }
        .jda-shisha-hero {
          position: relative;
          overflow: hidden;
          background:
            radial-gradient(260px 180px at 18% 12%, rgba(16, 185, 129, 0.38), transparent 66%),
            radial-gradient(240px 180px at 88% 85%, rgba(6, 182, 212, 0.24), transparent 66%),
            linear-gradient(142deg, rgba(14, 54, 48, 0.82) 0%, rgba(10, 28, 36, 0.86) 54%, rgba(6, 16, 26, 0.90) 100%);
          border: 1px solid rgba(167, 243, 208, 0.34);
          box-shadow:
            inset 0 1px 0 0 rgba(255, 255, 255, 0.32),
            0 16px 34px -16px rgba(0, 0, 0, 0.82);
          backdrop-filter: blur(12px) saturate(140%);
          -webkit-backdrop-filter: blur(12px) saturate(140%);
        }
        .jda-plita {
          background: linear-gradient(158deg, rgba(24, 58, 60, 0.62) 0%, rgba(12, 30, 36, 0.72) 55%, rgba(6, 16, 24, 0.78) 100%);
          border: 1px solid rgba(255, 255, 255, 0.18);
          box-shadow:
            inset 0 1px 0 0 rgba(255, 255, 255, 0.22),
            0 8px 18px -12px rgba(0, 0, 0, 0.65);
          backdrop-filter: blur(8px);
          -webkit-backdrop-filter: blur(8px);
        }
        .jda-ilova-qobiq[data-tema="light"] .jda-plita {
          background: linear-gradient(160deg, rgba(255, 255, 255, 0.92) 0%, rgba(235, 245, 252, 0.82) 100%);
          border: 1px solid rgba(15, 23, 42, 0.08);
          box-shadow:
            inset 0 1px 0 0 rgba(255, 255, 255, 0.96),
            0 8px 18px -12px rgba(14, 52, 74, 0.14);
        }
        .jda-glass-yumshoq {
          background: var(--ilova-surface-2);
          border: 1px solid var(--ilova-border);
          backdrop-filter: blur(8px);
          -webkit-backdrop-filter: blur(8px);
        }
        /* Light Frost moslashuv — ichki komponentlar ham o'qishli qolishi uchun */
        .jda-ilova-qobiq[data-tema="light"] [class~="text-white"]:not(.jda-oq-qolsin):not(.jda-oq-qolsin *) {
          color: #0f172a;
        }
        .jda-ilova-qobiq[data-tema="light"] [class*="bg-[var(--ilova-accent)]"],
        .jda-ilova-qobiq[data-tema="light"] [class*="bg-[var(--ilova-accent)]"] * {
          color: #ffffff;
        }
        .jda-ilova-qobiq[data-tema="light"] [class~="text-zinc-200"]:not(.jda-oq-qolsin):not(.jda-oq-qolsin *),
        .jda-ilova-qobiq[data-tema="light"] [class~="text-slate-100"]:not(.jda-oq-qolsin):not(.jda-oq-qolsin *),
        .jda-ilova-qobiq[data-tema="light"] [class~="text-slate-200"]:not(.jda-oq-qolsin):not(.jda-oq-qolsin *),
        .jda-ilova-qobiq[data-tema="light"] [class~="text-slate-300"]:not(.jda-oq-qolsin):not(.jda-oq-qolsin *) {
          color: #1e293b;
        }
        .jda-ilova-qobiq[data-tema="light"] [class~="text-zinc-400"]:not(.jda-oq-qolsin):not(.jda-oq-qolsin *),
        .jda-ilova-qobiq[data-tema="light"] [class~="text-zinc-500"]:not(.jda-oq-qolsin):not(.jda-oq-qolsin *),
        .jda-ilova-qobiq[data-tema="light"] [class~="text-slate-400"]:not(.jda-oq-qolsin):not(.jda-oq-qolsin *),
        .jda-ilova-qobiq[data-tema="light"] [class~="text-slate-500"]:not(.jda-oq-qolsin):not(.jda-oq-qolsin *) {
          color: #52627a;
        }
        .jda-ilova-qobiq[data-tema="light"] [class~="text-emerald-100"]:not(.jda-oq-qolsin):not(.jda-oq-qolsin *),
        .jda-ilova-qobiq[data-tema="light"] [class~="text-emerald-200"]:not(.jda-oq-qolsin):not(.jda-oq-qolsin *),
        .jda-ilova-qobiq[data-tema="light"] [class~="text-emerald-300"]:not(.jda-oq-qolsin):not(.jda-oq-qolsin *),
        .jda-ilova-qobiq[data-tema="light"] [class~="text-emerald-400"]:not(.jda-oq-qolsin):not(.jda-oq-qolsin *) {
          color: #047857;
        }
        .jda-ilova-qobiq[data-tema="light"] [class~="text-rose-100"]:not(.jda-oq-qolsin):not(.jda-oq-qolsin *),
        .jda-ilova-qobiq[data-tema="light"] [class~="text-rose-200"]:not(.jda-oq-qolsin):not(.jda-oq-qolsin *),
        .jda-ilova-qobiq[data-tema="light"] [class~="text-rose-300"]:not(.jda-oq-qolsin):not(.jda-oq-qolsin *),
        .jda-ilova-qobiq[data-tema="light"] [class~="text-rose-400"]:not(.jda-oq-qolsin):not(.jda-oq-qolsin *) {
          color: #be123c;
        }
        .jda-ilova-qobiq[data-tema="light"] [class~="text-cyan-100"]:not(.jda-oq-qolsin):not(.jda-oq-qolsin *),
        .jda-ilova-qobiq[data-tema="light"] [class~="text-cyan-200"]:not(.jda-oq-qolsin):not(.jda-oq-qolsin *),
        .jda-ilova-qobiq[data-tema="light"] [class~="text-cyan-300"]:not(.jda-oq-qolsin):not(.jda-oq-qolsin *),
        .jda-ilova-qobiq[data-tema="light"] [class~="text-cyan-400"]:not(.jda-oq-qolsin):not(.jda-oq-qolsin *),
        .jda-ilova-qobiq[data-tema="light"] [class~="text-sky-100"]:not(.jda-oq-qolsin):not(.jda-oq-qolsin *),
        .jda-ilova-qobiq[data-tema="light"] [class~="text-sky-200"]:not(.jda-oq-qolsin):not(.jda-oq-qolsin *),
        .jda-ilova-qobiq[data-tema="light"] [class~="text-sky-300"]:not(.jda-oq-qolsin):not(.jda-oq-qolsin *),
        .jda-ilova-qobiq[data-tema="light"] [class~="text-sky-400"]:not(.jda-oq-qolsin):not(.jda-oq-qolsin *) {
          color: #0369a1;
        }
        .jda-ilova-qobiq[data-tema="light"] [class~="text-amber-100"]:not(.jda-oq-qolsin):not(.jda-oq-qolsin *),
        .jda-ilova-qobiq[data-tema="light"] [class~="text-amber-200"]:not(.jda-oq-qolsin):not(.jda-oq-qolsin *),
        .jda-ilova-qobiq[data-tema="light"] [class~="text-amber-300"]:not(.jda-oq-qolsin):not(.jda-oq-qolsin *),
        .jda-ilova-qobiq[data-tema="light"] [class~="text-amber-400"]:not(.jda-oq-qolsin):not(.jda-oq-qolsin *),
        .jda-ilova-qobiq[data-tema="light"] [class~="text-orange-200"]:not(.jda-oq-qolsin):not(.jda-oq-qolsin *) {
          color: #b45309;
        }
        .jda-ilova-qobiq[data-tema="light"] [class~="text-indigo-100"]:not(.jda-oq-qolsin):not(.jda-oq-qolsin *),
        .jda-ilova-qobiq[data-tema="light"] [class~="text-indigo-200"]:not(.jda-oq-qolsin):not(.jda-oq-qolsin *),
        .jda-ilova-qobiq[data-tema="light"] [class~="text-indigo-300"]:not(.jda-oq-qolsin):not(.jda-oq-qolsin *),
        .jda-ilova-qobiq[data-tema="light"] [class~="text-indigo-400"]:not(.jda-oq-qolsin):not(.jda-oq-qolsin *),
        .jda-ilova-qobiq[data-tema="light"] [class~="text-violet-200"]:not(.jda-oq-qolsin):not(.jda-oq-qolsin *),
        .jda-ilova-qobiq[data-tema="light"] [class~="text-violet-300"]:not(.jda-oq-qolsin):not(.jda-oq-qolsin *),
        .jda-ilova-qobiq[data-tema="light"] [class~="text-purple-300"]:not(.jda-oq-qolsin):not(.jda-oq-qolsin *),
        .jda-ilova-qobiq[data-tema="light"] [class~="text-purple-400"]:not(.jda-oq-qolsin):not(.jda-oq-qolsin *) {
          color: #5b21b6;
        }
        .jda-ilova-qobiq[data-tema="light"] [class*="bg-[#11131a]"]:not(.jda-oq-qolsin):not(.jda-oq-qolsin *),
        .jda-ilova-qobiq[data-tema="light"] [class*="bg-[#171a24]"]:not(.jda-oq-qolsin):not(.jda-oq-qolsin *),
        .jda-ilova-qobiq[data-tema="light"] [class*="bg-[#12151e]"]:not(.jda-oq-qolsin):not(.jda-oq-qolsin *),
        .jda-ilova-qobiq[data-tema="light"] [class*="bg-[#151822]"]:not(.jda-oq-qolsin):not(.jda-oq-qolsin *),
        .jda-ilova-qobiq[data-tema="light"] [class*="bg-[#090b10]"]:not(.jda-oq-qolsin):not(.jda-oq-qolsin *),
        .jda-ilova-qobiq[data-tema="light"] [class*="bg-[#0a0c12]"]:not(.jda-oq-qolsin):not(.jda-oq-qolsin *),
        .jda-ilova-qobiq[data-tema="light"] [class*="bg-[#0d1018]"]:not(.jda-oq-qolsin):not(.jda-oq-qolsin *),
        .jda-ilova-qobiq[data-tema="light"] [class*="bg-[#050608]"]:not(.jda-oq-qolsin):not(.jda-oq-qolsin *),
        .jda-ilova-qobiq[data-tema="light"] [class*="bg-slate-900"]:not(.jda-oq-qolsin):not(.jda-oq-qolsin *) {
          background-color: rgba(255, 255, 255, 0.90);
        }
        .jda-ilova-qobiq[data-tema="light"] [class*="bg-slate-700/45"]:not(.jda-oq-qolsin):not(.jda-oq-qolsin *),
        .jda-ilova-qobiq[data-tema="light"] [class*="bg-slate-700/60"]:not(.jda-oq-qolsin):not(.jda-oq-qolsin *) {
          background-color: rgba(15, 23, 42, 0.08);
        }
        .jda-ilova-qobiq[data-tema="light"] [class*="bg-white/5"]:not(.jda-oq-qolsin):not(.jda-oq-qolsin *),
        .jda-ilova-qobiq[data-tema="light"] [class*="bg-white/[0.04]"]:not(.jda-oq-qolsin):not(.jda-oq-qolsin *),
        .jda-ilova-qobiq[data-tema="light"] [class*="bg-white/[0.03]"]:not(.jda-oq-qolsin):not(.jda-oq-qolsin *) {
          background-color: rgba(15, 23, 42, 0.04);
        }
        .jda-ilova-qobiq[data-tema="light"] [class*="border-white/"]:not(.jda-oq-qolsin):not(.jda-oq-qolsin *) {
          border-color: rgba(15, 23, 42, 0.09);
        }
        .jda-ilova-qobiq[data-tema="light"] [class*="bg-white/10"]:not(.jda-oq-qolsin):not(.jda-oq-qolsin *) {
          background-color: rgba(15, 23, 42, 0.07);
        }
        .jda-ilova-qobiq {
          font-family: var(--font-dm-sans), system-ui, sans-serif;
          overscroll-behavior-y: contain;
          -webkit-overflow-scrolling: touch;
          -webkit-tap-highlight-color: transparent;
          touch-action: manipulation;
          user-select: none;
          -webkit-user-select: none;
          -webkit-touch-callout: none;
        }
        .jda-ilova-qobiq h1,
        .jda-ilova-qobiq h2,
        .jda-ilova-qobiq h3,
        .jda-ilova-qobiq h4 {
          font-family: var(--font-syne), var(--font-dm-sans), system-ui, sans-serif;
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
        }
        .jda-sheet-kirish {
          animation: jdaSheetKirish 250ms cubic-bezier(0.22, 1, 0.36, 1) both;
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
          touch-action: manipulation;
        }
        .jda-bosish:not(:disabled):active {
          transform: scale3d(0.97, 0.97, 1);
        }
        .jda-tugma-3d {
          transition: transform 120ms cubic-bezier(0.22, 1, 0.36, 1), box-shadow 120ms ease;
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
        }
        .jda-bulut-2 {
          animation: jdaBulutSuz2 13s ease-in-out infinite;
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
        .jda-yengil-fon {
          background:
            radial-gradient(ellipse 90% 52% at 94% 8%, #10b98140, transparent),
            radial-gradient(ellipse 80% 48% at 0% 43%, #06b6d42b, transparent),
            radial-gradient(ellipse 90% 60% at 75% 94%, #14b8a629, transparent);
        }
        .jda-ilova-fon[data-effekt="yengil"] {
          --ilova-header-bg: rgba(5, 20, 23, 0.96);
          --ilova-nav-bg: rgba(7, 25, 29, 0.97);
        }
        .jda-ilova-fon[data-effekt="yengil"][data-tema="light"] {
          --ilova-header-bg: rgba(241, 252, 252, 0.97);
          --ilova-nav-bg: rgba(249, 253, 255, 0.98);
        }
        /* Mobil sensorli qurilmalarda (iPhone + Android) 60 FPS skroll uchun barcha backdrop-filter ni o‘chiramiz */
        @media (pointer: coarse) {
          .jda-ilova-fon {
            --ilova-header-bg: rgba(5, 20, 23, 0.95);
            --ilova-nav-bg: rgba(7, 25, 29, 0.96);
          }
          .jda-ilova-fon[data-tema="light"] {
            --ilova-header-bg: rgba(241, 252, 252, 0.96);
            --ilova-nav-bg: rgba(249, 253, 255, 0.97);
          }
          .jda-ilova-qobiq,
          .jda-ilova-qobiq * {
            -webkit-backdrop-filter: none !important;
            backdrop-filter: none !important;
          }
        }
        [data-effekt="yengil"],
        [data-effekt="yengil"] * {
          -webkit-backdrop-filter: none !important;
          backdrop-filter: none !important;
        }
        [data-effekt="yengil"] :is(.jda-glass, .jda-plita, .jda-shisha-hero) {
          box-shadow: inset 0 1px 0 #ffffff3d, 0 5px 12px -8px #02161977;
        }
        [data-effekt="yengil"] :is(.jda-silliq-ekran, .jda-ekran-kirish, .jda-sheet-kirish, .jda-kartacha-kirish) {
          animation: none;
          will-change: auto;
        }
        [data-effekt="yengil"] :is(.jda-mushuk-nafas, .jda-mushuk-bayram, .jda-mushuk-dum, .jda-mushuk-kozyum, .jda-mushuk-quloq, .jda-bulut-1, .jda-bulut-2, .jda-stansiya-pulse, .jda-yulduz-lip, .jda-pufak-1, .jda-pufak-2) {
          animation: none;
        }
        [data-effekt="yengil"] .jda-yaltiroq::after { display: none; }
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
              /* Asosiy sahifa — shisha qirralarining yorug‘lik qatlamlari */
        .jda-ilova-fon[data-markaz="true"] > .jda-markaz-foni {
          --asos: #03151e;
          --suv: #006559;
          --nur: #29f8ce63;
          --qirra: #bafff797;
          --soya: #000915ab;
          --aks: #2588ce4d;
          overflow:hidden;
          background:
            radial-gradient(ellipse 105% 60% at 103% 0%,var(--suv),transparent 85%),
            radial-gradient(ellipse 72% 52% at -8% 62%,var(--suv),transparent),
            radial-gradient(ellipse at 100% 100%,var(--aks),transparent 56%),
            var(--asos);
        }
        .jda-ilova-fon[data-tema="light"][data-markaz="true"] > .jda-markaz-foni {
          --asos:#f2fbfb;
          --suv:#80dccc;
          --nur:#ffffff96;
          --qirra:#fff;
          --soya:#07848142;
          --aks:#94bde9a3;
        }
        .jda-ilova-fon[data-markaz="true"] > .jda-markaz-foni > div { display:none; }
        .jda-ilova-fon[data-markaz="true"] > .jda-markaz-foni::before,
        .jda-ilova-fon[data-markaz="true"] > .jda-markaz-foni::after {
          content:"";
          position:absolute;
          width:135%;
          height:75%;
          left:-28%;
          top:-21%;
          transform:rotate(-32deg);
          border-radius:49%;
          border-bottom:1px solid var(--qirra);
          background:linear-gradient(175deg,transparent 58%,var(--soya) 82%,var(--nur) 99%,var(--qirra));
          box-shadow:inset 0 -4px 8px var(--nur),0 10px 24px var(--soya);
        }
        .jda-ilova-fon[data-markaz="true"] > .jda-markaz-foni::after {
          top:53%;left:4%;width:155%;height:70%;transform:rotate(150deg);
        }
        .jda-ilova-fon[data-effekt="yengil"][data-markaz="true"] > .jda-markaz-foni::before,
        .jda-ilova-fon[data-effekt="yengil"][data-markaz="true"] > .jda-markaz-foni::after {
          box-shadow:inset 0 -3px 5px var(--nur);
        }
      `}</style>
      <script
        // eslint-disable-next-line react/no-danger
        dangerouslySetInnerHTML={{
          __html: `(function(){if(window.__jdaBipInit)return;window.__jdaBipInit=true;window.__jdaBip=null;window.__jdaInstalled=false;window.addEventListener('beforeinstallprompt',function(e){e.preventDefault();window.__jdaBip=e;window.dispatchEvent(new Event('jda-bip'));});window.addEventListener('appinstalled',function(){window.__jdaBip=null;window.__jdaInstalled=true;window.dispatchEvent(new Event('jda-installed'));});})();`,
        }}
      />
      <IlovaUmumiyQobiq>{children}</IlovaUmumiyQobiq>
    </div>
  )
}
