'use client'

import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import toast from 'react-hot-toast'
import Ikon from '@/components/Ikon'
import IlovaMaskot from './IlovaMaskot'

const VIEW_W = 360
const STEP_H = 128
const TOP_PAD = 64
const X_PATTERN = [180, 244, 274, 238, 180, 120, 86, 122]

const MUSHUK_SOZLARI = [
  'Shu yerdasan!',
  'Oldinga, kimyogar!',
  'Qadam-baqadam!',
  '80%+ oson!',
  'Seriyangni uzma!',
]

function tugunX(index) {
  return X_PATTERN[index % X_PATTERN.length]
}

function tugunY(index) {
  return TOP_PAD + index * STEP_H
}

function egriYol(x1, y1, x2, y2) {
  const yMid = (y1 + y2) / 2
  return `M ${x1} ${y1} C ${x1} ${yMid}, ${x2} ${yMid}, ${x2} ${y2}`
}

function qolganKun(tugashAt) {
  if (!tugashAt) return null
  const ms = new Date(tugashAt).getTime() - Date.now()
  if (ms <= 0) return 'Muddati tugagan'
  const soat = Math.floor(ms / 3600000)
  const kun = Math.floor(soat / 24)
  if (kun > 0) return `${kun} kun ${soat % 24}s`
  return `${soat} soat`
}

/**
 * 3 ta kichik oltin yulduzcha — tugallangan stansiyalar tepasida (sof SVG, 0 emoji).
 */
function UchYulduzcha() {
  return (
    <svg viewBox="0 0 60 20" className="pointer-events-none absolute -top-3.5 left-1/2 -translate-x-1/2 w-14 h-5 drop-shadow-[0_2px_6px_rgba(251,191,36,0.55)]">
      <path d="M 10 15 L 12 10 L 14 15 L 19 16 L 15 19 L 16 20 L 12 18 L 8 20 L 9 19 L 5 16 Z" fill="#fbbf24" transform="scale(0.75) translate(5, 2)" />
      <path d="M 30 1 L 32.8 7 L 39 7.8 L 34.4 12 L 35.6 18 L 30 15 L 24.4 18 L 25.6 12 L 21 7.8 L 27.2 7 Z" fill="#fde047" stroke="#92400e" strokeWidth="1" />
      <path d="M 50 15 L 52 10 L 54 15 L 59 16 L 55 19 L 56 20 L 52 18 L 48 20 L 49 19 L 45 16 Z" fill="#fbbf24" transform="scale(0.75) translate(16, 2)" />
    </svg>
  )
}

/**
 * Yo'lak chetlaridagi yumshoq kimyo dunyosi bezaklari (topografik halqa, benzol, atom, yulduzlar).
 */
function EkspeditsiyaDekor({ svgH, isOrganika }) {
  const accent = isOrganika ? '#a855f7' : '#22d3ee'
  const accentSoft = isOrganika ? 'rgba(168,85,247,0.16)' : 'rgba(34,211,238,0.15)'
  const bezakSoni = Math.max(2, Math.floor(svgH / 230))

  return (
    <svg
      viewBox={`0 0 ${VIEW_W} ${svgH}`}
      className="pointer-events-none absolute inset-0 h-full w-full select-none"
      aria-hidden="true"
    >
      {/* Topografik xarita konturlari */}
      {Array.from({ length: bezakSoni }, (_, idx) => {
        const chapda = idx % 2 === 0
        const cx = chapda ? 46 : VIEW_W - 46
        const cy = 110 + idx * 225
        return (
          <g key={`topo-${idx}`} opacity="0.55">
            <ellipse cx={cx} cy={cy} rx="52" ry="28" fill="none" stroke={accentSoft} strokeWidth="1.2" strokeDasharray="4 6" />
            <ellipse cx={cx} cy={cy} rx="32" ry="17" fill="none" stroke={accentSoft} strokeWidth="1" />
            {isOrganika ? (
              /* Benzol halqasi */
              <g transform={`translate(${cx}, ${cy}) rotate(${chapda ? -14 : 18})`} opacity="0.55">
                <polygon
                  points="0,-16 14,-8 14,8 0,16 -14,8 -14,-8"
                  fill="none"
                  stroke={accent}
                  strokeWidth="1.4"
                />
                <circle cx="0" cy="0" r="8" fill="none" stroke={accent} strokeWidth="1.1" strokeDasharray="3 2" />
              </g>
            ) : (
              /* Kichik atom orbitali */
              <g transform={`translate(${cx}, ${cy})`} opacity="0.55">
                <ellipse cx="0" cy="0" rx="16" ry="6.5" fill="none" stroke={accent} strokeWidth="1.2" transform="rotate(32)" />
                <ellipse cx="0" cy="0" rx="16" ry="6.5" fill="none" stroke={accent} strokeWidth="1.2" transform="rotate(-32)" />
                <circle cx="0" cy="0" r="3" fill={accent} />
              </g>
            )}
          </g>
        )
      })}

      {/* Lipillovchi mayda yulduzlar */}
      {[
        [28, 42],
        [332, 74],
        [34, 240],
        [326, 310],
        [26, 460],
        [330, 520],
      ]
        .filter(([, y]) => y < svgH - 20)
        .map(([sx, sy], i) => (
          <path
            key={`star-${i}`}
            d={`M ${sx} ${sy - 5} L ${sx + 1.5} ${sy - 1.5} L ${sx + 5} ${sy} L ${sx + 1.5} ${sy + 1.5} L ${sx} ${sy + 5} L ${sx - 1.5} ${sy + 1.5} L ${sx - 5} ${sy} L ${sx - 1.5} ${sy - 1.5} Z`}
            fill={i % 2 === 0 ? '#fbbf24' : accent}
            className="jda-yulduz-lip"
            style={{ animationDelay: `${i * 0.55}s`, transformOrigin: `${sx}px ${sy}px` }}
          />
        ))}
    </svg>
  )
}

/**
 * Hajmli, ko'p qatlamli tumanli SVG bulutlar ("Fog of War") — 0 KB tashqi rasm, 60 fps.
 */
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
      {/* Yulduzli bulut usti nuri */}
      <div
        className="absolute inset-x-0 top-0 h-24 opacity-60"
        style={{
          background: isViolet
            ? 'radial-gradient(ellipse at 50% 0%, rgba(167,139,250,0.34), transparent 72%)'
            : 'radial-gradient(ellipse at 50% 0%, rgba(56,189,248,0.32), transparent 72%)',
        }}
      />

      {/* 1-qatlam: orqa hajmli bulut gumbazlari */}
      <svg
        viewBox="0 0 420 180"
        preserveAspectRatio="none"
        className="jda-bulut-1 absolute -top-3 -left-8 w-[120%] h-44 opacity-95"
      >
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
        {/* Bulut qirralaridagi oy nuri chizig'i */}
        <path
          d="M 52 54 A 64 64 0 0 1 154 32 M 136 28 A 70 70 0 0 1 236 24 M 224 30 A 66 66 0 0 1 316 42"
          fill="none"
          stroke={rim}
          strokeWidth="2.2"
          strokeLinecap="round"
          opacity="0.45"
        />
      </svg>

      {/* 2-qatlam: qarama-qarshi suzuvchi o'rta tuman bulutlari */}
      <svg
        viewBox="0 0 420 190"
        preserveAspectRatio="none"
        className="jda-bulut-2 absolute top-7 -right-8 w-[122%] h-48 opacity-95"
      >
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
        {/* Oldingi yumshoq pastki tuman */}
        <g fill={`url(#${gFront})`}>
          <ellipse cx="95" cy="148" rx="110" ry="38" />
          <ellipse cx="240" cy="156" rx="125" ry="40" />
          <ellipse cx="365" cy="148" rx="95" ry="36" />
        </g>
      </svg>

      {/* Pastki silliq parda */}
      <div
        className="absolute inset-x-0 bottom-0 h-28"
        style={{
          background:
            'linear-gradient(to bottom, rgba(6,10,28,0) 0%, rgba(8,14,36,0.85) 58%, rgba(6,10,28,0.98) 100%)',
        }}
      />
    </div>
  )
}

/**
 * Yopiq chorak / keyingi bob uchun Jumanji bulutli to'siq bloki.
 */
function BulutliChorakBloki({ chorak, mavzuRangi = 'cyan', onTolovOch, kelajak = false }) {
  const isViolet = mavzuRangi === 'violet'
  const roadColor = isViolet ? 'rgba(196,181,253,0.45)' : 'rgba(125,211,252,0.45)'

  return (
    <div className="relative rounded-3xl border border-white/12 bg-[#070d22] overflow-hidden my-3 shadow-xl">
      {/* Bulutlar ichiga kirib yo'qoluvchi sirli yo'lak konturi */}
      <div className="relative h-56 opacity-45 pointer-events-none select-none">
        <svg viewBox={`0 0 ${VIEW_W} 230`} className="mx-auto w-full max-w-[360px] h-full">
          <path
            d={egriYol(180, 0, 246, 94)}
            fill="none"
            stroke={roadColor}
            strokeWidth="6"
            strokeDasharray="7 9"
            strokeLinecap="round"
          />
          <path
            d={egriYol(246, 94, 128, 192)}
            fill="none"
            stroke="rgba(148,163,184,0.28)"
            strokeWidth="6"
            strokeDasharray="7 10"
            strokeLinecap="round"
          />
          <circle cx="180" cy="24" r="14" fill="#0f172a" stroke={roadColor} strokeWidth="2.5" />
          <circle cx="246" cy="94" r="22" fill="#0f172a" stroke="rgba(148,163,184,0.38)" strokeWidth="3" />
          <circle cx="128" cy="184" r="18" fill="#0f172a" stroke="rgba(148,163,184,0.28)" strokeWidth="2.5" />
        </svg>
      </div>

      {/* Hajmli suzuvchi bulutlar */}
      <BulutQatlami rang={mavzuRangi} />

      {/* Bulutlar orasidan chiqib turgan Portal kartasi */}
      <div className="relative z-10 -mt-32 px-3.5 pb-4 pt-1">
        <div
          className={`mx-auto max-w-md rounded-2xl border backdrop-blur-md p-4 shadow-2xl space-y-3 ${
            kelajak
              ? 'border-white/15 bg-[#0b132b]/88'
              : isViolet
                ? 'border-violet-400/45 bg-[#120d2c]/90 shadow-violet-950/60'
                : 'border-cyan-400/45 bg-[#0a1430]/90 shadow-cyan-950/60'
          }`}
        >
          <div className="flex items-center gap-3">
            <IlovaMaskot holat={kelajak ? 'uyqu' : 'qulf'} olcham={74} />
            <div className="min-w-0 flex-1">
              <div
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider ${
                  kelajak
                    ? 'bg-white/10 text-slate-300'
                    : isViolet
                      ? 'bg-violet-500/20 text-violet-200 border border-violet-400/35'
                      : 'bg-cyan-500/20 text-cyan-200 border border-cyan-400/35'
                }`}
              >
                <Ikon nom={kelajak ? 'yulduz' : 'qulf'} olcham={10} />
                {kelajak ? 'Bulutlar ortida' : 'Yopiq chorak'}
              </div>
              <h3 className="text-[15px] font-black text-white mt-1 leading-snug">
                {chorak.nomi}
              </h3>
              {chorak.tavsif && (
                <p className="text-[11.5px] text-slate-300 mt-1 leading-relaxed line-clamp-2">
                  {chorak.tavsif}
                </p>
              )}
            </div>
          </div>

          {!kelajak && (
            <div className="pt-2.5 border-t border-white/10 space-y-2.5">
              {chorak.qisqaNomi && (
                <div className="flex items-center justify-between text-[11px] text-slate-300">
                  <span>{chorak.qisqaNomi}</span>
                  <span className="font-bold text-emerald-300">30 kunlik kirish</span>
                </div>
              )}
              <button
                type="button"
                onClick={() => onTolovOch?.(chorak)}
                className={`jda-bosish jda-yaltiroq relative overflow-hidden w-full rounded-xl py-2.5 px-4 text-xs font-black text-slate-950 shadow-lg flex items-center justify-center gap-2 ${
                  isViolet
                    ? 'bg-gradient-to-r from-violet-400 via-fuchsia-300 to-cyan-300 shadow-violet-500/25'
                    : 'bg-gradient-to-r from-cyan-400 via-teal-300 to-emerald-400 shadow-cyan-500/25'
                }`}
              >
                <Ikon nom="ochiq" olcham={14} />
                <span>
                  Bulutlarni ochish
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

/**
 * Jumanji / Kimyo Ekspeditsiyasi uslubidagi 60 fps o'yin-yo'lak (S-egri xarita + hajmli bulutlar + Bottom Sheet).
 */
export default function IlovaDarsYolagi({
  sarlavhaKurs,
  choraklar = [],
  darsZanjirlari = {},
  qollanmalar = [],
  onOrqaga,
  onTolovOch,
  onVideoOch,
  onQollanmaOch,
  onTestOch,
  onMasalaOch,
}) {
  const [korinish, setKorinish] = useState('yolak') // yolak | royxat
  const [tanlangan, setTanlangan] = useState(null) // { chorak, dars }
  const [tebranKalit, setTebranKalit] = useState(null)
  const [mushukGapIdx, setMushukGapIdx] = useState(0)

  const joriyRef = useRef(null)
  const chorakRefs = useRef({})
  const skrollQilindiRef = useRef(false)

  const isOrganika =
    sarlavhaKurs?.ikon === 'benzol' ||
    /organik/i.test(String(sarlavhaKurs?.slug || sarlavhaKurs?.nomi || ''))
  const mavzuRangi = isOrganika ? 'violet' : 'cyan'

  const qollanmaById = useMemo(
    () => new Map(qollanmalar.map((q) => [q.id, q])),
    [qollanmalar],
  )

  const chorakBloklar = useMemo(() => {
    return choraklar.map((ch) => {
      const zanjir = Array.isArray(darsZanjirlari[ch.id]) ? darsZanjirlari[ch.id] : []
      const tugaganSoni = zanjir.filter((d) => d.tugallandi).length
      return {
        chorak: ch,
        zanjir,
        tugaganSoni,
        jamiSoni: zanjir.length,
      }
    })
  }, [choraklar, darsZanjirlari])

  const joriyStansiya = useMemo(() => {
    for (const b of chorakBloklar) {
      if (!b.chorak.ochiq) continue
      const topildi = b.zanjir.find((d) => d.ochiq && !d.tugallandi)
      if (topildi) return { chorakId: b.chorak.id, kalit: topildi.kalit, idx: b.zanjir.indexOf(topildi) }
    }
    for (let i = chorakBloklar.length - 1; i >= 0; i -= 1) {
      const b = chorakBloklar[i]
      if (b.chorak.ochiq && b.zanjir.length > 0) {
        return { chorakId: b.chorak.id, kalit: b.zanjir[b.zanjir.length - 1].kalit, idx: b.zanjir.length - 1 }
      }
    }
    return null
  }, [chorakBloklar])

  // Faqat 4-stansiyadan pastda bo'lsagina avtomatik skroll qilamiz — shunda 1-bob sarlavhasi hech qachon yashirinmaydi!
  useEffect(() => {
    if (korinish !== 'yolak' || skrollQilindiRef.current) return
    if (joriyRef.current && (joriyStansiya?.idx ?? 0) >= 4) {
      skrollQilindiRef.current = true
      const timer = setTimeout(() => {
        joriyRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      }, 200)
      return () => clearTimeout(timer)
    }
  }, [korinish, joriyStansiya])

  const stansiyaniBos = (chorak, dars) => {
    if (!dars.ochiq) {
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        navigator.vibrate(25)
      }
      setTebranKalit(`${chorak.id}:${dars.kalit}`)
      setTimeout(() => setTebranKalit(null), 420)
      if (dars.qulfSababi === 'sinov_chegara') {
        toast('Bu dars to‘liq obunada ochiladi')
        onTolovOch?.(chorak)
      } else {
        toast('Avval oldingi darsni yakunlab keling!')
      }
      return
    }
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(12)
    }
    setTanlangan({ chorak, dars })
  }

  const keyingiChorakRaqam = choraklar.length + 1
  const kelajakChorak = {
    id: `kelajak-${sarlavhaKurs?.slug || 'kurs'}`,
    nomi: isOrganika
      ? `Organik kimyo — ${keyingiChorakRaqam}-chorak`
      : `Kimyo 0 dan — ${keyingiChorakRaqam}-chorak`,
    tavsif: isOrganika
      ? 'Alkinlar, aromatik birikmalar, spirtlar va kislorodli organik birikmalar — tez kunda!'
      : 'Kimyoviy reaksiyalar, eritmalar, elektrolitik dissotsiatsiya va muvozanat — tez kunda!',
  }

  return (
    <div className="jda-silliq-ekran space-y-3.5">
      {/* Yuqori tezkor panel */}
      <div className="sticky top-14 z-20 -mx-1 px-1 py-1.5 backdrop-blur-md bg-[#060a1c]/88 rounded-2xl border border-white/10 shadow-lg">
        <div className="flex items-center justify-between gap-2 px-2">
          <button
            type="button"
            onClick={onOrqaga}
            className="jda-bosish inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-2.5 py-1.5 text-xs font-bold text-slate-200"
          >
            <Ikon nom="chap" olcham={14} /> Orqaga
          </button>

          <div className="min-w-0 flex-1 text-center">
            <h2 className="text-xs sm:text-sm font-black text-white truncate">
              {sarlavhaKurs?.nomi || 'Kurs yo‘lagi'}
            </h2>
          </div>

          <div className="inline-flex rounded-xl border border-white/12 bg-black/35 p-0.5 text-[10.5px] font-extrabold shrink-0">
            <button
              type="button"
              onClick={() => setKorinish('yolak')}
              className={`rounded-lg px-2 py-1 transition ${
                korinish === 'yolak'
                  ? isOrganika
                    ? 'bg-violet-500 text-white'
                    : 'bg-cyan-500 text-slate-950'
                  : 'text-slate-400'
              }`}
            >
              Yo‘lak
            </button>
            <button
              type="button"
              onClick={() => setKorinish('royxat')}
              className={`rounded-lg px-2 py-1 transition ${
                korinish === 'royxat'
                  ? isOrganika
                    ? 'bg-violet-500 text-white'
                    : 'bg-cyan-500 text-slate-950'
                  : 'text-slate-400'
              }`}
            >
              Ro‘yxat
            </button>
          </div>
        </div>

        {/* Choraklar tezkor sakrash chiplari */}
        {chorakBloklar.length > 1 && (
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar px-2 pt-2">
            {chorakBloklar.map((b, idx) => (
              <button
                key={b.chorak.id}
                type="button"
                onClick={() => {
                  const el = chorakRefs.current[b.chorak.id]
                  if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' })
                }}
                className={`jda-bosish shrink-0 inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10.5px] font-bold ${
                  b.chorak.ochiq
                    ? isOrganika
                      ? 'border-violet-400/40 bg-violet-500/15 text-violet-100'
                      : 'border-cyan-400/40 bg-cyan-500/15 text-cyan-100'
                    : 'border-white/10 bg-white/5 text-slate-400'
                }`}
              >
                <Ikon nom={b.chorak.ochiq ? 'ochiq' : 'qulf'} olcham={10} />
                <span>{idx + 1}-chorak</span>
                {b.chorak.ochiq && b.jamiSoni > 0 && (
                  <span className="text-[9.5px] opacity-80">
                    {b.tugaganSoni}/{b.jamiSoni}
                  </span>
                )}
              </button>
            ))}
            <span className="shrink-0 inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/[0.03] px-2.5 py-1 text-[10.5px] font-semibold text-slate-500">
              <Ikon nom="qulf" olcham={10} />
              <span>{keyingiChorakRaqam}-chorak</span>
            </span>
          </div>
        )}
      </div>

      {/* HAR BIR CHORAK UCHUN UZLUKZIZ SARGUZASHT YO'LAGI */}
      <div className="space-y-4">
        {chorakBloklar.map(({ chorak, zanjir, tugaganSoni, jamiSoni }, chorakIdx) => {
          if (!chorak.ochiq) {
            return (
              <div
                key={chorak.id}
                ref={(el) => {
                  chorakRefs.current[chorak.id] = el
                }}
                className="scroll-mt-32"
              >
                <BulutliChorakBloki
                  chorak={chorak}
                  mavzuRangi={mavzuRangi}
                  onTolovOch={onTolovOch}
                />
              </div>
            )
          }

          const foiz = jamiSoni > 0 ? Math.round((tugaganSoni / jamiSoni) * 100) : 0
          const hammasiTugadi = jamiSoni > 0 && tugaganSoni === jamiSoni
          const svgH = Math.max(220, TOP_PAD * 2 + 24 + Math.max(0, zanjir.length - 1) * STEP_H)

          return (
            <section
              key={chorak.id}
              ref={(el) => {
                chorakRefs.current[chorak.id] = el
              }}
              className={`scroll-mt-32 relative rounded-3xl border overflow-hidden ${
                isOrganika
                  ? 'border-violet-400/25 bg-gradient-to-b from-[#130d2e] via-[#0a0f26] to-[#080c20]'
                  : 'border-cyan-400/25 bg-gradient-to-b from-[#0b1838] via-[#091129] to-[#070b1e]'
              }`}
            >
              {/* Chorak bosqich sarlavhasi (Bob darvozasi) */}
              <div
                className={`px-4 py-3.5 border-b border-white/10 ${
                  isOrganika
                    ? 'bg-gradient-to-r from-violet-500/22 via-fuchsia-500/10 to-transparent'
                    : 'bg-gradient-to-r from-cyan-500/22 via-emerald-500/10 to-transparent'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div
                      className={`text-[10px] font-black uppercase tracking-widest ${
                        isOrganika ? 'text-violet-300' : 'text-cyan-300'
                      }`}
                    >
                      {chorakBloklar.length > 1 ? `${chorakIdx + 1}-bob · Ekspeditsiya` : 'O‘quv yo‘lagi'}
                    </div>
                    <h3 className="text-sm sm:text-base font-black text-white truncate mt-0.5">
                      {chorak.nomi}
                    </h3>
                  </div>
                  <div className="shrink-0 text-right">
                    <div className="text-xs font-black text-emerald-300 tabular-nums">
                      {tugaganSoni}/{jamiSoni}
                    </div>
                    <div className="text-[10px] text-slate-400">{foiz}% tayyor</div>
                  </div>
                </div>

                {/* Progress chizig'i */}
                <div className="mt-2.5 h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${
                      isOrganika
                        ? 'bg-gradient-to-r from-violet-400 to-emerald-400'
                        : 'bg-gradient-to-r from-cyan-400 to-emerald-400'
                    }`}
                    style={{ width: `${Math.max(foiz, jamiSoni > 0 ? 5 : 0)}%` }}
                  />
                </div>

                {chorak.sinovmi && (
                  <div className="mt-2.5 rounded-xl border border-amber-400/35 bg-amber-500/12 px-3 py-2 flex items-center justify-between gap-2">
                    <span className="text-[11px] text-amber-100">
                      Sinov: <strong>1–{chorak.sinovDarsChegarasi || 3}-darslar</strong> ochiq
                      {chorak.obunaTugashAt ? ` · ${qolganKun(chorak.obunaTugashAt)}` : ''}
                    </span>
                    <button
                      type="button"
                      onClick={() => onTolovOch?.(chorak)}
                      className="jda-bosish shrink-0 rounded-lg bg-amber-400 px-2.5 py-1 text-[10.5px] font-extrabold text-slate-950"
                    >
                      To‘liq ochish
                    </button>
                  </div>
                )}
              </div>

              {zanjir.length === 0 ? (
                <div className="relative px-4 py-8 text-center space-y-2.5">
                  <IlovaMaskot holat="sayohat" olcham={78} kirishAnim className="justify-center" />
                  <div className="text-xs font-extrabold text-white">
                    Bu chorak yo‘lagi hozir yuklanmoqda
                  </div>
                  <p className="text-[11px] text-slate-400 max-w-xs mx-auto">
                    Ustoz dars video, PDF va 40 talik test banklarini ulashi bilan stansiyalar shu yerda yonadi.
                  </p>
                </div>
              ) : korinish === 'yolak' ? (
                /* === 60 FPS JUMANJI S-EGRI YO'LAK === */
                <div className="relative mx-auto w-full max-w-[390px] overflow-x-clip px-2 py-3">
                  {/* Fon yorug'lik auralari */}
                  <div
                    className="pointer-events-none absolute inset-0 opacity-35"
                    style={{
                      backgroundImage:
                        'radial-gradient(circle at 18% 14%, rgba(34,211,238,0.22) 0, transparent 38%), radial-gradient(circle at 84% 52%, rgba(168,85,247,0.2) 0, transparent 42%), radial-gradient(circle at 26% 88%, rgba(16,185,129,0.2) 0, transparent 38%)',
                    }}
                  />

                  <div className="relative mx-auto w-full" style={{ height: `${svgH}px`, maxWidth: `${VIEW_W}px` }}>
                    {/* Kimyo dunyosi topografik bezaklari */}
                    <EkspeditsiyaDekor svgH={svgH} isOrganika={isOrganika} />

                    {/* Egri-bugri 3D SVG yo'l chiziqlari */}
                    <svg
                      viewBox={`0 0 ${VIEW_W} ${svgH}`}
                      className="pointer-events-none absolute inset-0 h-full w-full"
                      preserveAspectRatio="none"
                    >
                      {zanjir.map((dars, idx) => {
                        if (idx >= zanjir.length - 1) return null
                        const keyingi = zanjir[idx + 1]
                        const dPath = egriYol(
                          tugunX(idx),
                          tugunY(idx),
                          tugunX(idx + 1),
                          tugunY(idx + 1),
                        )
                        const yonibTurgan = dars.tugallandi && keyingi.ochiq
                        const faolIz = dars.ochiq && keyingi.ochiq
                        return (
                          <g key={`path-${dars.kalit}`}>
                            {/* Pastki chuqur 3D iz */}
                            <path
                              d={dPath}
                              fill="none"
                              stroke="rgba(2,6,23,0.9)"
                              strokeWidth="16"
                              strokeLinecap="round"
                            />
                            {yonibTurgan && (
                              <path
                                d={dPath}
                                fill="none"
                                stroke={isOrganika ? 'rgba(167,139,250,0.32)' : 'rgba(52,211,153,0.32)'}
                                strokeWidth="14"
                                strokeLinecap="round"
                              />
                            )}
                            <path
                              d={dPath}
                              fill="none"
                              stroke={
                                yonibTurgan
                                  ? '#10b981'
                                  : faolIz
                                    ? isOrganika
                                      ? '#a855f7'
                                      : '#22d3ee'
                                    : 'rgba(148,163,184,0.28)'
                              }
                              strokeWidth={yonibTurgan ? '6.5' : '5'}
                              strokeDasharray={yonibTurgan ? undefined : '8 10'}
                              strokeLinecap="round"
                            />
                            {/* Yonib turgan yo'l ichidagi nozik oq yaltiroq ip */}
                            {yonibTurgan && (
                              <path
                                d={dPath}
                                fill="none"
                                stroke="rgba(255,255,255,0.45)"
                                strokeWidth="1.6"
                                strokeDasharray="6 14"
                                strokeLinecap="round"
                              />
                            )}
                          </g>
                        )
                      })}
                    </svg>

                    {/* Stansiya tugmalari */}
                    {zanjir.map((dars, idx) => {
                      const x = tugunX(idx)
                      const y = tugunY(idx)
                      const xFoiz = (x / VIEW_W) * 100
                      const masalaBoss = Boolean(dars.masalaDarsmi)
                      const joriy =
                        joriyStansiya?.chorakId === chorak.id && joriyStansiya?.kalit === dars.kalit
                      const tebranyapti = tebranKalit === `${chorak.id}:${dars.kalit}`
                      const raqamBelgi =
                        dars.raqamBelgi ||
                        (masalaBoss && dars.darsRaqam > 0 ? `${dars.darsRaqam}+` : dars.darsRaqam || '★')
                      const mushukChapda = x >= VIEW_W / 2

                      let tugmaStil =
                        'border-white/15 bg-gradient-to-b from-[#182447] to-[#0c132a] text-slate-400 shadow-[0_6px_0_#040714]'
                      if (dars.tugallandi) {
                        tugmaStil =
                          'border-emerald-200/75 bg-gradient-to-b from-emerald-300 via-emerald-400 to-emerald-600 text-slate-950 shadow-[0_6px_0_#065f46,0_12px_26px_rgba(16,185,129,0.4)]'
                      } else if (dars.ochiq && masalaBoss) {
                        tugmaStil =
                          'border-amber-100/90 bg-gradient-to-b from-amber-200 via-amber-400 to-orange-500 text-slate-950 shadow-[0_7px_0_#92400e,0_14px_30px_rgba(245,158,11,0.48)]'
                      } else if (dars.ochiq) {
                        tugmaStil = isOrganika
                          ? 'border-violet-200/80 bg-gradient-to-b from-violet-300 via-violet-500 to-purple-700 text-white shadow-[0_6px_0_#4c1d95,0_12px_26px_rgba(139,92,246,0.42)]'
                          : 'border-cyan-200/80 bg-gradient-to-b from-cyan-300 via-cyan-500 to-sky-700 text-slate-950 shadow-[0_6px_0_#0e7490,0_12px_26px_rgba(6,182,212,0.42)]'
                      }

                      const mushukHolati = hammasiTugadi
                        ? 'qirol'
                        : masalaBoss
                          ? 'boss'
                          : 'sayohat'

                      return (
                        <div
                          key={dars.kalit}
                          ref={joriy ? joriyRef : undefined}
                          className="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center"
                          style={{ left: `${xFoiz}%`, top: `${y}px` }}
                        >
                          {/* Asosiy 3D stansiya tugmasi + yonida interaktiv Tungi Mushuk */}
                          <div className={`relative ${tebranyapti ? 'jda-qulf-tebran' : ''}`}>
                            {joriy && (
                              <button
                                type="button"
                                onClick={() => {
                                  setMushukGapIdx((c) => (c + 1) % MUSHUK_SOZLARI.length)
                                  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
                                    navigator.vibrate(10)
                                  }
                                }}
                                aria-label="Tungi Mushuk bilan gaplashish"
                                className={`jda-bosish absolute top-1/2 -translate-y-1/2 z-10 flex flex-col items-center focus:outline-none ${
                                  mushukChapda ? '-left-[92px]' : '-right-[92px]'
                                }`}
                              >
                                <span
                                  className={`mb-0.5 rounded-full px-2 py-0.5 text-[9px] font-black shadow-lg whitespace-nowrap ${
                                    masalaBoss
                                      ? 'bg-gradient-to-r from-amber-300 to-orange-400 text-slate-950'
                                      : isOrganika
                                        ? 'bg-gradient-to-r from-violet-300 to-fuchsia-300 text-slate-950'
                                        : 'bg-gradient-to-r from-cyan-300 to-emerald-300 text-slate-950'
                                  }`}
                                >
                                  {masalaBoss && mushukGapIdx === 0 ? 'Boss sinov!' : MUSHUK_SOZLARI[mushukGapIdx]}
                                </span>
                                <IlovaMaskot holat={mushukHolati} olcham={68} kirishAnim />
                              </button>
                            )}
                            {dars.tugallandi && <UchYulduzcha />}

                            {joriy && (
                              <span
                                className={`jda-stansiya-pulse pointer-events-none absolute -inset-3 rounded-full border-2 ${
                                  masalaBoss
                                    ? 'border-amber-300'
                                    : isOrganika
                                      ? 'border-violet-300'
                                      : 'border-cyan-300'
                                }`}
                              />
                            )}
                            <button
                              type="button"
                              onClick={() => stansiyaniBos(chorak, dars)}
                              aria-label={dars.nomi}
                              className={`jda-tugma-3d relative flex flex-col items-center justify-center border-2 font-black ${
                                masalaBoss ? 'h-[72px] w-[72px] rounded-2xl' : 'h-[62px] w-[62px] rounded-full'
                              } ${tugmaStil}`}
                            >
                              {!dars.ochiq ? (
                                <Ikon nom="qulf" olcham={20} className="text-slate-400" />
                              ) : dars.tugallandi ? (
                                <Ikon nom="belgi" olcham={24} className="text-slate-950" />
                              ) : (
                                <>
                                  <span className={masalaBoss ? 'text-base leading-none' : 'text-lg leading-none'}>
                                    {raqamBelgi}
                                  </span>
                                  {masalaBoss && (
                                    <span className="text-[8px] font-black uppercase tracking-wider mt-0.5 opacity-90">
                                      MASALA
                                    </span>
                                  )}
                                </>
                              )}

                              {dars.tugallandi && (
                                <span className="absolute -bottom-1.5 -right-1.5 flex h-5 min-w-[20px] items-center justify-center rounded-full border border-emerald-950 bg-amber-400 px-1 text-[9.5px] font-black text-slate-950 shadow">
                                  {raqamBelgi}
                                </span>
                              )}
                            </button>
                          </div>

                          {/* 2 qatorli aniq o'qiladigan stansiya nomi */}
                          <div
                            className={`mt-2.5 max-w-[164px] rounded-xl border px-2.5 py-1.5 text-[10.5px] font-bold text-center leading-[1.28] line-clamp-2 backdrop-blur-sm ${
                              !dars.ochiq
                                ? 'border-white/5 bg-[#070c1f]/85 text-slate-500'
                                : masalaBoss
                                  ? 'border-amber-400/40 bg-amber-950/80 text-amber-100'
                                  : dars.tugallandi
                                    ? 'border-emerald-400/35 bg-emerald-950/75 text-emerald-100'
                                    : 'border-white/15 bg-[#0b132b]/92 text-white shadow'
                            }`}
                          >
                            {dars.nomi}
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </div>
              ) : (
                /* === IXCHAM RO'YXAT KO'RINISHI === */
                <div className="p-3 space-y-2">
                  {zanjir.map((dars) => {
                    const masalaBoss = Boolean(dars.masalaDarsmi)
                    const raqamBelgi =
                      dars.raqamBelgi ||
                      (masalaBoss && dars.darsRaqam > 0 ? `${dars.darsRaqam}+` : dars.darsRaqam || '★')
                    return (
                      <button
                        key={dars.kalit}
                        type="button"
                        onClick={() => stansiyaniBos(chorak, dars)}
                        className={`jda-bosish w-full rounded-2xl border px-3.5 py-3 flex items-center justify-between gap-2.5 text-left ${
                          !dars.ochiq
                            ? 'border-white/10 bg-[#0b1124]/60 opacity-75'
                            : dars.tugallandi
                              ? 'border-emerald-400/35 bg-emerald-500/10'
                              : masalaBoss
                                ? 'border-amber-400/40 bg-amber-500/10'
                                : 'border-white/15 bg-white/[0.04]'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-xs font-black ${
                              !dars.ochiq
                                ? 'bg-white/10 text-slate-400'
                                : dars.tugallandi
                                  ? 'bg-emerald-500/25 text-emerald-300'
                                  : masalaBoss
                                    ? 'bg-amber-500/25 text-amber-200'
                                    : 'bg-cyan-500/20 text-cyan-200'
                            }`}
                          >
                            {!dars.ochiq ? <Ikon nom="qulf" olcham={14} /> : raqamBelgi}
                          </span>
                          <div className="min-w-0">
                            <div className="text-xs font-extrabold text-white truncate">{dars.nomi}</div>
                            <div className="text-[10.5px] text-slate-400 truncate">
                              {!dars.ochiq
                                ? dars.qulfSababi === 'sinov_chegara'
                                  ? 'To‘liq obunada ochiladi'
                                  : 'Oldingi darsdan keyin'
                                : dars.tugallandi
                                  ? 'O‘zlashtirildi ✓'
                                  : masalaBoss
                                    ? `${dars.masalalar?.[0]?.masalaSoni || 30} ta masala · Video va daftar`
                                    : !dars.bosqich1.tugadi
                                      ? '1-bosqich: Video va PDF'
                                      : '2-bosqich: Quiz (3× 80%+)'}
                            </div>
                          </div>
                        </div>
                        <Ikon nom="ong" olcham={14} className="text-slate-400 shrink-0" />
                      </button>
                    )
                  })}
                </div>
              )}
            </section>
          )
        })}

        {/* Pastki cheksiz ufq: Keyingi chorak bulutlar ortida */}
        <BulutliChorakBloki chorak={kelajakChorak} mavzuRangi={mavzuRangi} kelajak />
      </div>

      {/* === 0 MS BOTTOM SHEET (createPortal -> document.body: skrolldan qat'i nazar doim ekran pastida!) === */}
      {tanlangan &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            onClick={() => setTanlangan(null)}
            className="fixed inset-0 z-[95] flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="jda-sheet-kirish jda-scroll w-full sm:max-w-md max-h-[86dvh] overflow-y-auto rounded-t-3xl sm:rounded-3xl border border-cyan-400/30 bg-[#0b132b] p-4 sm:p-5 space-y-3 shadow-2xl"
              style={{ paddingBottom: 'max(1.25rem, env(safe-area-inset-bottom))' }}
            >
              <div className="mx-auto h-1 w-10 rounded-full bg-white/20 sm:hidden" />

              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-[10.5px] font-extrabold uppercase tracking-wider text-cyan-300">
                    {tanlangan.chorak.nomi}
                  </div>
                  <h3 className="text-base font-black text-white mt-0.5">{tanlangan.dars.nomi}</h3>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    {tanlangan.dars.tugallandi
                      ? 'Bu stansiya to‘liq o‘zlashtirilgan ✓'
                      : tanlangan.dars.masalaDarsmi
                        ? 'Namuna videosini ko‘rib, daftarga yechib yuklang'
                        : !tanlangan.dars.bosqich1.tugadi
                          ? '1-bosqich: Avval video va PDF qo‘llanmani yakunlang'
                          : '2-bosqich: Endi test yoki masalalarni topshiring'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setTanlangan(null)}
                  aria-label="Yopish"
                  className="jda-bosish flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/5 text-slate-300"
                >
                  <Ikon nom="yopish" olcham={15} />
                </button>
              </div>

              <div className="space-y-2 pt-1">
                {tanlangan.dars.videolar.map((v) => (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => {
                      setTanlangan(null)
                      onVideoOch?.(v.id)
                    }}
                    className="jda-bosish w-full flex items-center justify-between gap-2 rounded-2xl border border-white/12 bg-white/[0.04] px-3.5 py-3 text-left"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-cyan-500/20 text-cyan-300">
                        <Ikon nom="video" olcham={16} />
                      </span>
                      <div className="min-w-0">
                        <div className="text-xs font-extrabold text-white truncate">{v.nomi}</div>
                        <div className="text-[10.5px] text-slate-400">Dars videosi</div>
                      </div>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2.5 py-1 text-[10.5px] font-extrabold ${
                        v.tugallandi ? 'bg-emerald-500/20 text-emerald-300' : 'bg-cyan-500/20 text-cyan-200'
                      }`}
                    >
                      {v.tugallandi ? 'Ko‘rildi ✓' : `${v.foiz}%`}
                    </span>
                  </button>
                ))}

                {tanlangan.dars.qollanmalar.map((q) => {
                  const qFull = qollanmaById.get(q.id) || q
                  return (
                    <button
                      key={q.id}
                      type="button"
                      onClick={() => {
                        setTanlangan(null)
                        onQollanmaOch?.(qFull)
                      }}
                      className="jda-bosish w-full flex items-center justify-between gap-2 rounded-2xl border border-white/12 bg-white/[0.04] px-3.5 py-3 text-left"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-500/20 text-amber-300">
                          <Ikon nom="kitob" olcham={16} />
                        </span>
                        <div className="min-w-0">
                          <div className="text-xs font-extrabold text-white truncate">{q.nomi}</div>
                          <div className="text-[10.5px] text-slate-400">Qo‘llanma · {q.betlarSoni} bet</div>
                        </div>
                      </div>
                      <span
                        className={`shrink-0 rounded-full px-2.5 py-1 text-[10.5px] font-extrabold ${
                          q.tugallandi ? 'bg-emerald-500/20 text-emerald-300' : 'bg-amber-500/20 text-amber-200'
                        }`}
                      >
                        {q.tugallandi ? 'O‘qildi ✓' : 'O‘qish →'}
                      </span>
                    </button>
                  )
                })}

                {tanlangan.dars.testlar.map((t) => {
                  const bosqich1Qulf = !tanlangan.dars.bosqich1.tugadi
                  return (
                    <button
                      key={t.id}
                      type="button"
                      disabled={bosqich1Qulf}
                      onClick={() => {
                        setTanlangan(null)
                        onTestOch?.(t.id)
                      }}
                      className={`jda-bosish w-full flex items-center justify-between gap-2 rounded-2xl border px-3.5 py-3 text-left ${
                        bosqich1Qulf
                          ? 'border-white/10 bg-black/25 opacity-55 cursor-not-allowed'
                          : t.tugallandi
                            ? 'border-emerald-400/35 bg-emerald-500/12'
                            : 'border-fuchsia-400/40 bg-fuchsia-500/12'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                            bosqich1Qulf ? 'bg-white/10 text-slate-400' : 'bg-fuchsia-500/25 text-fuchsia-200'
                          }`}
                        >
                          <Ikon nom={bosqich1Qulf ? 'qulf' : 'quiz'} olcham={16} />
                        </span>
                        <div className="min-w-0">
                          <div className="text-xs font-extrabold text-white truncate">{t.nomi}</div>
                          <div className="text-[10.5px] text-slate-300">
                            {bosqich1Qulf
                              ? 'Avval video va PDF ni yakunlang'
                              : `Ketma-ket ${t.otishFoiz}%+: ${t.maxKetmaKet}/${t.kerakliSoni}`}
                          </div>
                        </div>
                      </div>
                      <span
                        className={`shrink-0 rounded-full px-2.5 py-1 text-[10.5px] font-extrabold ${
                          t.tugallandi ? 'bg-emerald-500/20 text-emerald-300' : 'bg-fuchsia-500/25 text-fuchsia-100'
                        }`}
                      >
                        {t.tugallandi ? 'O‘tdi ✓' : 'Yechish →'}
                      </span>
                    </button>
                  )
                })}

                {Array.isArray(tanlangan.dars.masalalar) &&
                  tanlangan.dars.masalalar.map((m) => {
                    const bosqich1Qulf = !tanlangan.dars.bosqich1.tugadi && m.majburiy
                    return (
                      <button
                        key={m.id}
                        type="button"
                        disabled={bosqich1Qulf}
                        onClick={() => {
                          setTanlangan(null)
                          onMasalaOch?.(m.id)
                        }}
                        className={`jda-bosish w-full flex items-center justify-between gap-2 rounded-2xl border px-3.5 py-3 text-left ${
                          bosqich1Qulf
                            ? 'border-white/10 bg-black/25 opacity-55 cursor-not-allowed'
                            : m.tugallandi
                              ? 'border-emerald-400/35 bg-emerald-500/12'
                              : 'border-amber-400/40 bg-amber-500/12'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                              bosqich1Qulf ? 'bg-white/10 text-slate-400' : 'bg-amber-500/25 text-amber-200'
                            }`}
                          >
                            <Ikon nom={bosqich1Qulf ? 'qulf' : 'hisob'} olcham={16} />
                          </span>
                          <div className="min-w-0">
                            <div className="text-xs font-extrabold text-white truncate">{m.nomi}</div>
                            <div className="text-[10.5px] text-slate-300">
                              {bosqich1Qulf
                                ? 'Avval video va PDF ni yakunlang'
                                : `${m.yashilSoni}/${m.masalaSoni} yashil (o‘tish: ${m.yashilMin}+)`}
                            </div>
                          </div>
                        </div>
                        <span
                          className={`shrink-0 rounded-full px-2.5 py-1 text-[10.5px] font-extrabold ${
                            m.tugallandi ? 'bg-emerald-500/20 text-emerald-300' : 'bg-amber-400 text-slate-950'
                          }`}
                        >
                          {m.tugallandi ? 'Topshirildi ✓' : 'Ochish →'}
                        </span>
                      </button>
                    )
                  })}
              </div>
            </div>
          </div>,
          document.body,
        )}
    </div>
  )
}
