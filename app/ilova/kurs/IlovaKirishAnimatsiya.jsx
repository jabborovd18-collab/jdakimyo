'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import Ikon from '@/components/Ikon'
import { kirishMusiqasiniChal, kirishOvoziniToxtat } from '@/lib/ilova-kirish-ovoz'

const OVOZ_PREF_KEY = 'jda_ilova_ovoz'

const ZARRACHALAR = [
  { x: '14%', y: '72%', d: '0.1s', s: 6, c: 'bg-cyan-300' },
  { x: '84%', y: '68%', d: '0.25s', s: 5, c: 'bg-fuchsia-400' },
  { x: '24%', y: '28%', d: '0.4s', s: 4, c: 'bg-sky-300' },
  { x: '78%', y: '24%', d: '0.15s', s: 6, c: 'bg-amber-300' },
  { x: '18%', y: '50%', d: '0.55s', s: 5, c: 'bg-emerald-300' },
  { x: '88%', y: '48%', d: '0.35s', s: 4, c: 'bg-cyan-200' },
]

export default function IlovaKirishAnimatsiya({ onTugadi }) {
  const [chiqmoqda, setChiqmoqda] = useState(false)
  const [ovozYoqilgan, setOvozYoqilgan] = useState(() => {
    if (typeof window === 'undefined') return true
    try {
      return localStorage.getItem(OVOZ_PREF_KEY) !== 'off'
    } catch {
      return true
    }
  })
  // 'jarayonda' | 'ijro' | 'kutmoqda' | 'ochiq'
  const [ovozHolat, setOvozHolat] = useState('jarayonda')
  const [ijroSoni, setIjroSoni] = useState(1)
  const [flagman] = useState(() => {
    if (typeof navigator === 'undefined') return false
    return (navigator.hardwareConcurrency || 4) >= 6
  })
  const yakunTimerRef = useRef(null)
  const ochishTimerRef = useRef(null)
  const tugadiRef = useRef(false)

  const yakunla = useCallback(() => {
    if (tugadiRef.current) return
    tugadiRef.current = true
    if (yakunTimerRef.current) clearTimeout(yakunTimerRef.current)
    if (ochishTimerRef.current) clearTimeout(ochishTimerRef.current)
    kirishOvoziniToxtat()
    setChiqmoqda(true)
    ochishTimerRef.current = setTimeout(() => {
      if (onTugadi) onTugadi()
    }, 480)
  }, [onTugadi])

  const taymerniRejala = useCallback(
    (ms = 4900) => {
      if (yakunTimerRef.current) clearTimeout(yakunTimerRef.current)
      yakunTimerRef.current = setTimeout(() => {
        yakunla()
      }, ms)
    },
    [yakunla],
  )

  const ovozniIshgaTushir = useCallback(
    async (foydalanuvchiBosdi = false) => {
      if (!ovozYoqilgan) {
        setOvozHolat('ochiq')
        return
      }
      const nat = await kirishMusiqasiniChal()
      if (nat.ijroEtildi) {
        setOvozHolat('ijro')
        if (foydalanuvchiBosdi) {
          setIjroSoni((c) => c + 1)
          taymerniRejala(4500)
        }
      } else {
        setOvozHolat('kutmoqda')
      }
    },
    [ovozYoqilgan, taymerniRejala],
  )

  useEffect(() => {
    // Brauzer reduced-motion so'rasa qisqaroq ushlab turamiz
    const kamHarakat =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

    ovozniIshgaTushir(false)
    taymerniRejala(kamHarakat ? 1400 : 4900)

    return () => {
      if (yakunTimerRef.current) clearTimeout(yakunTimerRef.current)
      if (ochishTimerRef.current) clearTimeout(ochishTimerRef.current)
      kirishOvoziniToxtat()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // iOS Safari / Android Chrome autoplay cheklovini ekranning istalgan joyiga tegish bilan ochish
  const ekrangaTegildi = () => {
    if (ovozYoqilgan && ovozHolat === 'kutmoqda') {
      ovozniIshgaTushir(true)
    }
  }

  const ovozTugmasiniBosish = async (e) => {
    e.stopPropagation()
    if (ovozYoqilgan && ovozHolat === 'kutmoqda') {
      await ovozniIshgaTushir(true)
      return
    }
    const yangi = !ovozYoqilgan
    setOvozYoqilgan(yangi)
    try {
      localStorage.setItem(OVOZ_PREF_KEY, yangi ? 'on' : 'off')
    } catch {}
    if (!yangi) {
      kirishOvoziniToxtat()
      setOvozHolat('ochiq')
    } else {
      const nat = await kirishMusiqasiniChal()
      setOvozHolat(nat.ijroEtildi ? 'ijro' : 'kutmoqda')
      if (nat.ijroEtildi) {
        setIjroSoni((c) => c + 1)
        taymerniRejala(4500)
      }
    }
  }

  return (
    <div
      onClick={ekrangaTegildi}
      className={`fixed inset-0 z-[100] flex flex-col items-center justify-between overflow-hidden bg-[#060a1c] px-5 pt-[max(16px,env(safe-area-inset-top))] pb-[max(24px,env(safe-area-inset-bottom))] select-none transition-all duration-500 ease-out will-change-[transform,opacity] ${
        chiqmoqda ? 'opacity-0 scale-105 pointer-events-none' : 'opacity-100 scale-100'
      }`}
      role="dialog"
      aria-label="JDA Kimyo kirish animatsiyasi"
    >
      <style>{`
        @keyframes jdaAurora {
          0%, 100% { transform: scale(1) translate3d(0,0,0); opacity: 0.65; }
          50% { transform: scale(1.18) translate3d(8px,-12px,0); opacity: 0.95; }
        }
        @keyframes jdaOrbitChizish {
          0% { stroke-dashoffset: 380; opacity: 0.1; }
          45% { opacity: 1; }
          100% { stroke-dashoffset: 0; opacity: 0.95; }
        }
        @keyframes jdaSpinSlow {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
        @keyframes jdaSpinRev {
          from { transform: rotate(360deg); }
          to { transform: rotate(0deg); }
        }
        @keyframes jdaYadroOchilish {
          0% { transform: scale(0.25); opacity: 0; filter: blur(8px); }
          55% { transform: scale(1.1); opacity: 1; filter: blur(0px); }
          100% { transform: scale(1); opacity: 1; }
        }
        @keyframes jdaTolqin {
          0% { transform: scale(0.35); opacity: 0.9; }
          100% { transform: scale(2.1); opacity: 0; }
        }
        @keyframes jdaMatnKirish {
          0% { transform: translateY(22px) scale(0.92); opacity: 0; letter-spacing: 0.28em; }
          100% { transform: translateY(0) scale(1); opacity: 1; letter-spacing: 0.06em; }
        }
        @keyframes jdaSubKirish {
          0% { transform: translateY(14px); opacity: 0; }
          100% { transform: translateY(0); opacity: 1; }
        }
        @keyframes jdaZar {
          0% { transform: translateY(18px) scale(0.4); opacity: 0; }
          40% { opacity: 0.85; }
          100% { transform: translateY(-48px) scale(1.1); opacity: 0; }
        }
        @keyframes jdaProgress {
          0% { transform: scaleX(0); }
          100% { transform: scaleX(1); }
        }
        @keyframes jdaEq {
          0%, 100% { transform: scaleY(0.28); }
          50% { transform: scaleY(1); }
        }
      `}</style>

      {/* Orqa fon neon plazma (kuchsiz telefonlar GPU sini qizdirmaydigan radial-gradient) */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div
          className="absolute -top-24 -left-20 h-80 w-80 rounded-full"
          style={{
            background: 'radial-gradient(circle, rgba(34,211,238,0.24) 0%, rgba(34,211,238,0) 70%)',
            animation: 'jdaAurora 4s ease-in-out infinite',
          }}
        />
        <div
          className="absolute -bottom-24 -right-20 h-80 w-80 rounded-full"
          style={{
            background: 'radial-gradient(circle, rgba(217,70,239,0.22) 0%, rgba(217,70,239,0) 70%)',
            animation: 'jdaAurora 4.5s ease-in-out infinite reverse',
          }}
        />
        <div
          className="absolute inset-0 opacity-[0.07]"
          style={{
            backgroundImage:
              'radial-gradient(circle at 1px 1px, rgba(103,232,249,0.9) 1px, transparent 0)',
            backgroundSize: '26px 26px',
          }}
        />
        {(flagman ? ZARRACHALAR : ZARRACHALAR.slice(0, 3)).map((z, idx) => (
          <span
            key={`${ijroSoni}_${idx}`}
            className={`absolute rounded-full ${z.c}`}
            style={{
              left: z.x,
              top: z.y,
              width: `${z.s}px`,
              height: `${z.s}px`,
              boxShadow: '0 0 12px currentColor',
              animation: `jdaZar 2.2s ease-out ${z.d} infinite`,
            }}
          />
        ))}
      </div>

      {/* Yuqori boshqaruv: Ovoz + O'tkazib yuborish */}
      <div className="relative z-10 flex w-full max-w-lg items-center justify-between gap-2 pt-2">
        <button
          type="button"
          onClick={ovozTugmasiniBosish}
          className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-bold transition-all ${
            ovozHolat === 'kutmoqda'
              ? 'border-amber-400/70 bg-amber-500/20 text-amber-200 animate-pulse'
              : ovozYoqilgan
                ? 'border-cyan-400/35 bg-cyan-500/15 text-cyan-200'
                : 'border-white/15 bg-white/5 text-slate-400'
          }`}
        >
          <Ikon nom="ovoz" olcham={14} />
          <span>
            {ovozHolat === 'kutmoqda'
              ? 'Ovozni yoqish'
              : ovozYoqilgan
                ? 'Ovoz yoqilgan'
                : 'Ovoz o‘chiq'}
          </span>
        </button>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation()
            yakunla()
          }}
          className="rounded-full border border-white/15 bg-white/10 px-3.5 py-1.5 text-[11px] font-bold text-slate-200 hover:bg-white/20"
        >
          O‘tkazib yuborish →
        </button>
      </div>

      {/* Markaziy 60fps Atom + Alanga Movshen Grafikasi */}
      <div
        key={ijroSoni}
        className="relative z-10 flex flex-col items-center justify-center text-center my-auto"
      >
        <div className="relative flex h-52 w-52 items-center justify-center">
          {/* Zarba to'lqin halqalari */}
          <span
            className="absolute inset-5 rounded-full border-2 border-cyan-400/60"
            style={{ animation: 'jdaTolqin 2.3s cubic-bezier(0.16, 1, 0.3, 1) 0.75s both' }}
          />
          <span
            className="absolute inset-8 rounded-full border border-fuchsia-400/50"
            style={{ animation: 'jdaTolqin 2.5s cubic-bezier(0.16, 1, 0.3, 1) 1.35s both' }}
          />

          {/* Aylanuvchi tashqi kvant o'lchov halqasi */}
          <svg
            viewBox="0 0 200 200"
            className="absolute inset-0 h-full w-full"
            style={{ animation: 'jdaSpinSlow 16s linear infinite' }}
          >
            <circle
              cx="100"
              cy="100"
              r="90"
              fill="none"
              stroke="rgba(34,211,238,0.22)"
              strokeWidth="1.2"
              strokeDasharray="6 10"
            />
          </svg>

          {/* 3 ta 3D qiyalikdagi atom orbitali */}
          <svg viewBox="0 0 200 200" className="relative h-48 w-48 overflow-visible">
            <defs>
              <linearGradient id="jdaOrb1" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#22d3ee" />
                <stop offset="100%" stopColor="#d946ef" />
              </linearGradient>
              <linearGradient id="jdaOrb2" x1="100%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#38bdf8" />
                <stop offset="100%" stopColor="#f472b6" />
              </linearGradient>
              <radialGradient id="jdaYadroGlow" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#22d3ee" stopOpacity="0.9" />
                <stop offset="55%" stopColor="#a855f7" stopOpacity="0.35" />
                <stop offset="100%" stopColor="#060a1c" stopOpacity="0" />
              </radialGradient>
            </defs>

            <circle cx="100" cy="100" r="56" fill="url(#jdaYadroGlow)" />

            <g transform="rotate(-28 100 100)">
              <ellipse
                cx="100"
                cy="100"
                rx="78"
                ry="28"
                fill="none"
                stroke="url(#jdaOrb1)"
                strokeWidth="2.6"
                strokeDasharray="380"
                style={{ animation: 'jdaOrbitChizish 1.35s ease-out 0.1s both' }}
              />
              <circle cx="178" cy="100" r="4.5" fill="#22d3ee">
                <animateTransform
                  attributeName="transform"
                  type="rotate"
                  from="0 100 100"
                  to="360 100 100"
                  dur="2.8s"
                  repeatCount="indefinite"
                />
              </circle>
            </g>

            <g transform="rotate(32 100 100)">
              <ellipse
                cx="100"
                cy="100"
                rx="78"
                ry="28"
                fill="none"
                stroke="url(#jdaOrb2)"
                strokeWidth="2.6"
                strokeDasharray="380"
                style={{ animation: 'jdaOrbitChizish 1.35s ease-out 0.38s both' }}
              />
              <circle cx="22" cy="100" r="4.5" fill="#f472b6">
                <animateTransform
                  attributeName="transform"
                  type="rotate"
                  from="360 100 100"
                  to="0 100 100"
                  dur="2.4s"
                  repeatCount="indefinite"
                />
              </circle>
            </g>

            <g transform="rotate(90 100 100)">
              <ellipse
                cx="100"
                cy="100"
                rx="78"
                ry="28"
                fill="none"
                stroke="url(#jdaOrb1)"
                strokeWidth="2.2"
                strokeDasharray="380"
                style={{ animation: 'jdaOrbitChizish 1.35s ease-out 0.65s both' }}
              />
            </g>
          </svg>

          {/* Markaziy yadro + JDA Kimyo alanga emblemasi */}
          <div
            className="absolute flex h-20 w-20 items-center justify-center rounded-2xl border border-cyan-300/50 bg-[#0b1332]/90 shadow-[0_0_40px_rgba(34,211,238,0.45)]"
            style={{ animation: 'jdaYadroOchilish 1.15s cubic-bezier(0.22, 1, 0.36, 1) 0.45s both' }}
          >
            <img
              src="/ilova/kurs/icon-192.png"
              alt="JDA Kimyo"
              className="h-16 w-16 rounded-xl object-contain"
            />
          </div>
        </div>

        {/* Kinetik Sarlavha */}
        <div
          className="mt-4 space-y-2"
          style={{ animation: 'jdaMatnKirish 1.05s cubic-bezier(0.16, 1, 0.3, 1) 1.15s both' }}
        >
          <div className="text-3xl font-black tracking-wider">
            <span className="bg-gradient-to-r from-cyan-200 via-white to-cyan-300 bg-clip-text text-transparent">
              JDA{' '}
            </span>
            <span className="bg-gradient-to-r from-fuchsia-300 via-pink-200 to-amber-200 bg-clip-text text-transparent">
              KIMYO
            </span>
          </div>
        </div>

        <div
          className="mt-2 flex flex-col items-center gap-2.5"
          style={{ animation: 'jdaSubKirish 0.85s ease-out 1.75s both' }}
        >
          <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.06] px-4 py-1.5 text-[11.5px] font-bold text-cyan-100 shadow-[0_0_20px_rgba(34,211,238,0.12)]">
            <Ikon nom="uchqun" olcham={13} className="text-amber-300" />
            <span>Sizdan mas’uliyat — bizdan natija</span>
          </div>

          <div
            className="text-[11px] font-semibold text-slate-300/85 tracking-wide"
            style={{ animation: 'jdaSubKirish 0.8s ease-out 2.25s both' }}
          >
            Video darslar · Sinov testlari · Masala daftari
          </div>

          {/* Mini audio-ekvalayzer */}
          <div className="flex h-5 items-end justify-center gap-1" aria-hidden="true">
            {[0.05, 0.2, 0.1, 0.3, 0.15, 0.25, 0.08].map((delay, idx) => (
              <span
                key={idx}
                className={`w-1 rounded-full origin-bottom transition-opacity ${
                  ovozYoqilgan && ovozHolat !== 'ochiq'
                    ? 'bg-gradient-to-t from-cyan-400 to-fuchsia-400 opacity-90'
                    : 'bg-slate-600 opacity-40'
                }`}
                style={{
                  height: `${10 + ((idx * 5) % 10)}px`,
                  animation:
                    ovozYoqilgan && ovozHolat !== 'ochiq'
                      ? `jdaEq 0.75s ease-in-out ${delay}s infinite`
                      : 'none',
                }}
              />
            ))}
          </div>
        </div>
      </div>

      {/* Pastki yuklanish chizig'i va eslatma */}
      <div className="relative z-10 w-full max-w-xs space-y-2 text-center">
        {ovozHolat === 'kutmoqda' && ovozYoqilgan && (
          <div className="text-[11px] font-semibold text-amber-200 animate-pulse">
            Ovozni eshitish uchun ekranga bir marta bosing
          </div>
        )}
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
          <div
            key={`bar_${ijroSoni}`}
            className="h-full w-full origin-left rounded-full bg-gradient-to-r from-cyan-400 via-sky-300 to-fuchsia-500"
            style={{ animation: 'jdaProgress 4.75s cubic-bezier(0.22, 1, 0.36, 1) both' }}
          />
        </div>
        <div className="text-[10px] font-medium text-slate-400">
          Laboratoriya muhiti tayyorlanmoqda...
        </div>
      </div>
    </div>
  )
}
