'use client'

import { useId } from 'react'
import Ikon from '@/components/Ikon'
import KimyoIkon from '@/components/ilova/KimyoIkonlar'

const VIEW_W = 360

function egriYol(x1, y1, x2, y2) {
  const yMid = (y1 + y2) / 2
  return `M ${x1} ${y1} C ${x1} ${yMid}, ${x2} ${yMid}, ${x2} ${y2}`
}

function BulutQatlami({ rang = 'cyan' }) {
  const uid = useId().replace(/:/g, '')
  const isViolet = rang === 'violet'
  const gBack = `bBack_${uid}`
  const gMid = `bMid_${uid}`
  const gFront = `bFront_${uid}`
  const rim = isViolet ? '#c4b5fd' : '#7dd3fc'
  const topBack = isViolet ? '#3b2478' : '#1b3464'
  const botBack = isViolet ? '#17103a' : '#0b1634'
  const topMid = isViolet ? '#4c2c96' : '#21427a'
  const botMid = isViolet ? '#130c30' : '#09122b'
  const topFront = isViolet ? '#2a185c' : '#142a52'

  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden select-none" aria-hidden="true">
      <div
        className="absolute inset-x-0 top-0 h-24 opacity-60"
        style={{
          background: isViolet
            ? 'radial-gradient(ellipse at 50% 0%, rgba(167,139,250,0.34), transparent 72%)'
            : 'radial-gradient(ellipse at 50% 0%, rgba(56,189,248,0.32), transparent 72%)',
        }}
      />

      <svg viewBox="0 0 420 180" preserveAspectRatio="none" className="jda-bulut-1 absolute -top-3 -left-8 w-[120%] h-44 opacity-95">
        <defs>
          <linearGradient id={gBack} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor={topBack} />
            <stop offset="100%" stopColor={botBack} />
          </linearGradient>
        </defs>
        <g fill={`url(#${gBack})`}>
          <circle cx="38" cy="96" r="54" />
          <circle cx="106" cy="76" r="64" />
          <circle cx="182" cy="64" r="70" />
          <circle cx="264" cy="74" r="66" />
          <circle cx="342" cy="84" r="60" />
          <circle cx="404" cy="102" r="52" />
          <rect x="0" y="96" width="420" height="90" />
        </g>
        <path
          d="M 52 54 A 64 64 0 0 1 154 32 M 136 28 A 70 70 0 0 1 236 24 M 224 30 A 66 66 0 0 1 316 42"
          fill="none"
          stroke={rim}
          strokeWidth="2.2"
          strokeLinecap="round"
          opacity="0.45"
        />
      </svg>

      <svg viewBox="0 0 420 190" preserveAspectRatio="none" className="jda-bulut-2 absolute top-7 -right-8 w-[122%] h-48 opacity-95">
        <defs>
          <linearGradient id={gMid} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor={topMid} />
            <stop offset="100%" stopColor={botMid} />
          </linearGradient>
          <linearGradient id={gFront} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor={topFront} stopOpacity="0.88" />
            <stop offset="100%" stopColor="#060a1c" stopOpacity="0.98" />
          </linearGradient>
        </defs>
        <g fill={`url(#${gMid})`}>
          <circle cx="26" cy="108" r="52" />
          <circle cx="94" cy="90" r="62" />
          <circle cx="172" cy="96" r="60" />
          <circle cx="248" cy="84" r="66" />
          <circle cx="332" cy="94" r="62" />
          <circle cx="398" cy="112" r="50" />
          <rect x="0" y="108" width="420" height="90" />
        </g>
        <path
          d="M 50 62 A 62 62 0 0 1 140 50 M 204 42 A 66 66 0 0 1 298 48"
          fill="none"
          stroke={rim}
          strokeWidth="2"
          strokeLinecap="round"
          opacity="0.38"
        />
        <g fill={`url(#${gFront})`}>
          <ellipse cx="95" cy="148" rx="110" ry="38" />
          <ellipse cx="240" cy="156" rx="125" ry="40" />
          <ellipse cx="365" cy="148" rx="95" ry="36" />
        </g>
      </svg>

      <div
        className="absolute inset-x-0 bottom-0 h-28"
        style={{ background: 'linear-gradient(to bottom, rgba(6,10,28,0) 0%, rgba(8,14,36,0.85) 58%, rgba(6,10,28,0.98) 100%)' }}
      />
    </div>
  )
}

export default function BulutliChorakBloki({ chorak, mavzuRangi = 'cyan', onTolovOch, kelajak = false }) {
  const isViolet = mavzuRangi === 'violet'
  const roadColor = isViolet ? 'rgba(196,181,253,0.45)' : 'rgba(125,211,252,0.45)'

  return (
    <div className="relative rounded-3xl border border-[var(--ilova-border)] bg-[var(--ilova-surface)] overflow-hidden my-3 shadow-xl">
      <div className="relative h-52 opacity-45 pointer-events-none select-none">
        <svg viewBox={`0 0 ${VIEW_W} 230`} className="mx-auto w-full max-w-[360px] h-full">
          <path d={egriYol(180, 0, 246, 94)} fill="none" stroke={roadColor} strokeWidth="6" strokeDasharray="7 9" strokeLinecap="round" />
          <path d={egriYol(246, 94, 128, 192)} fill="none" stroke="rgba(148,163,184,0.28)" strokeWidth="6" strokeDasharray="7 10" strokeLinecap="round" />
          <circle cx="180" cy="24" r="14" fill="#0f172a" stroke={roadColor} strokeWidth="2.5" />
          <circle cx="246" cy="94" r="22" fill="#0f172a" stroke="rgba(148,163,184,0.38)" strokeWidth="3" />
          <circle cx="128" cy="184" r="18" fill="#0f172a" stroke="rgba(148,163,184,0.28)" strokeWidth="2.5" />
        </svg>
      </div>

      <BulutQatlami rang={mavzuRangi} />

      <div className="relative z-10 -mt-32 px-3.5 pb-4 pt-1">
        <div
          className={`mx-auto max-w-md rounded-2xl border p-4 shadow-2xl space-y-3 ${
            kelajak
              ? 'border-[var(--ilova-border)] bg-[var(--ilova-surface)]/95'
              : isViolet
                ? 'border-indigo-400/45 bg-[var(--ilova-surface)]/95'
                : 'border-cyan-400/45 bg-[var(--ilova-surface)]/95'
          }`}
        >
          <div className="flex items-center gap-3">
            <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-[var(--ilova-border)] bg-[var(--ilova-surface-2)] text-[var(--ilova-accent)]">
              <KimyoIkon nom={kelajak ? 'davriy' : 'kristall'} olcham={28} />
            </span>
            <div className="min-w-0 flex-1">
              <div
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-extrabold tracking-wide ${
                  kelajak
                    ? 'bg-white/10 text-slate-300'
                    : isViolet
                      ? 'bg-indigo-500/20 text-indigo-200 border border-indigo-400/35'
                      : 'bg-cyan-500/20 text-cyan-200 border border-cyan-400/35'
                }`}
              >
                <Ikon nom={kelajak ? 'yulduz' : 'qulf'} olcham={12} />
                {kelajak ? 'Keyingi bosqich' : 'Yopiq modul'}
              </div>
              <h3 className="text-[15px] font-black text-white mt-1 leading-snug">{chorak.nomi}</h3>
              {chorak.tavsif && (
                <p className="text-xs text-slate-300 mt-1 leading-relaxed line-clamp-2">{chorak.tavsif}</p>
              )}
            </div>
          </div>

          {!kelajak && (
            <div className="pt-2.5 border-t border-[var(--ilova-border)] space-y-2.5">
              {chorak.qisqaNomi && (
                <div className="flex items-center justify-between text-xs text-slate-300">
                  <span>{chorak.qisqaNomi}</span>
                  <span className="font-bold text-emerald-300">{chorak.obunaKun || 30} kunlik kirish</span>
                </div>
              )}
              <button
                type="button"
                onClick={() => onTolovOch?.(chorak)}
                className={`jda-bosish w-full min-h-[44px] rounded-xl py-2.5 px-4 text-xs font-black flex items-center justify-center gap-2 ${
                  isViolet ? 'bg-indigo-400 text-slate-950' : 'bg-[var(--ilova-accent)] text-slate-950'
                }`}
              >
                <Ikon nom="ochiq" olcham={14} />
                <span>
                  Modulni ochish
                  {chorak.narxSom > 0 ? ` · ${Number(chorak.narxSom).toLocaleString('uz-UZ')} so‘m` : ''}
                </span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
