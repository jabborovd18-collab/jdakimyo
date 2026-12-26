'use client'
// app/ilova/kurs/IlovaKimyoVositalariModal.jsx
// 118 elementli haqiqiy Mendeleyev jadvali, Mr hisoblagich, Eruvchanlik jadvali va CSP-xavfsiz Ilmiy kalkulyator.
import { useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import Ikon from '@/components/Ikon'
import { scrollQulfla } from '@/lib/scroll-qulf'
import {
  BARCHA_ELEMENTLAR,
  ERUVCHANLIK_ANIONLAR,
  ERUVCHANLIK_JADVALI,
  molyarMassaHisobla,
  xavfsizIlmiyHisobla,
} from '@/lib/kimyo-vosita-baza'

const HOLAT_RANG = {
  E: 'bg-emerald-500/20 text-emerald-200 border-emerald-500/35',
  O: 'bg-amber-500/20 text-amber-200 border-amber-500/35',
  Y: 'bg-rose-500/20 text-rose-200 border-rose-500/35',
  B: 'bg-sky-500/20 text-sky-200 border-sky-500/35',
  '—': 'bg-slate-700/45 text-slate-300 border-slate-500/30',
}

const BLOK_RANG = {
  s: 'border-sky-500/35 bg-sky-500/10 hover:bg-sky-500/20 text-sky-100',
  p: 'border-emerald-500/35 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-100',
  d: 'border-amber-500/35 bg-amber-500/10 hover:bg-amber-500/20 text-amber-100',
  f: 'border-indigo-500/35 bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-100',
}

export default function IlovaKimyoVositalariModal({ ochiq, onYop, boshlangichTab = 'jadval' }) {
  const [tab, setTab] = useState(boshlangichTab)
  const [qidiruv, setQidiruv] = useState('')
  const [tanlangan, setTanlangan] = useState(BARCHA_ELEMENTLAR[0])
  const [ifoda, setIfoda] = useState('')
  const [natija, setNatija] = useState('')
  const [formula, setFormula] = useState('CuSO4·5H2O')

  useEffect(() => {
    setTab(boshlangichTab)
  }, [boshlangichTab])

  useEffect(() => {
    if (!ochiq) return
    const qulfOch = scrollQulfla()
    const onKey = (e) => {
      if (e.key === 'Escape') onYop?.()
    }
    window.addEventListener('keydown', onKey)
    return () => {
      qulfOch()
      window.removeEventListener('keydown', onKey)
    }
  }, [ochiq, onYop])

  const filtrlangan = useMemo(() => {
    const q = qidiruv.trim().toLowerCase()
    if (!q) return BARCHA_ELEMENTLAR
    return BARCHA_ELEMENTLAR.filter(
      (el) =>
        String(el.z) === q ||
        el.sym.toLowerCase().includes(q) ||
        el.nomUz.toLowerCase().includes(q),
    )
  }, [qidiruv])

  const mrNatija = useMemo(() => molyarMassaHisobla(formula), [formula])

  if (!ochiq || typeof document === 'undefined') return null
  const faolTema = document.documentElement?.dataset?.tema || document.querySelector('[data-tema]')?.getAttribute('data-tema') || 'dark'

  return createPortal(
    <div
      data-tema={faolTema}
      className="jda-ilova-qobiq fixed inset-0 z-[100] flex items-end sm:items-center justify-center bg-slate-950/80 p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Kimyo ma’lumotnomasi"
      onClick={(e) => {
        if (e.target === e.currentTarget) onYop?.()
      }}
    >
      <div className="w-full max-w-4xl max-h-[92vh] flex flex-col rounded-t-3xl sm:rounded-3xl border border-[var(--ilova-border,rgba(148,163,184,0.22))] bg-[var(--ilova-surface,#0d1528)] text-[var(--ilova-text,#f1f5f9)] shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-4 py-3.5 border-b border-[var(--ilova-border,rgba(148,163,184,0.18))]">
          <div className="flex items-center gap-2.5">
            <Ikon nom="kolba" olcham={20} className="text-[var(--ilova-primary,#0ea5e9)]" />
            <h3 className="text-base font-bold tracking-tight">Kimyo ma’lumotnomasi</h3>
          </div>
          <button
            type="button"
            onClick={onYop}
            aria-label="Yopish"
            className="min-w-[44px] min-h-[44px] rounded-xl bg-white/5 hover:bg-white/10 flex items-center justify-center text-slate-200"
          >
            <Ikon nom="yopish" olcham={18} />
          </button>
        </div>

        <div className="grid grid-cols-4 gap-1.5 p-2.5 border-b border-[var(--ilova-border,rgba(148,163,184,0.18))] bg-[var(--ilova-bg,#090f1e)]">
          {[
            { id: 'jadval', label: '118 Element', ikon: 'jadval' },
            { id: 'mr', label: 'Molyar Mr', ikon: 'atom' },
            { id: 'eruvchanlik', label: 'Eruvchanlik', ikon: 'tomchi' },
            { id: 'kalkulyator', label: 'Kalkulyator', ikon: 'hisob' },
          ].map(({ id, label, ikon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`min-h-[44px] flex items-center justify-center gap-1.5 px-2 py-2 rounded-xl text-xs font-bold transition-colors ${
                tab === id
                  ? 'bg-[var(--ilova-primary,#0ea5e9)] text-slate-950'
                  : 'text-slate-300 hover:bg-white/5'
              }`}
            >
              <Ikon nom={ikon} olcham={15} />
              <span className="truncate">{label}</span>
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto p-3.5 sm:p-4 space-y-3">
          {tab === 'jadval' && (
            <>
              <div className="flex flex-col sm:flex-row gap-2.5">
                <div className="relative flex-1">
                  <Ikon nom="qidiruv" olcham={16} className="text-slate-300 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={qidiruv}
                    onChange={(e) => setQidiruv(e.target.value)}
                    placeholder="Belgi, nom yoki Z raqami (Sn, 74, Uran)..."
                    className="w-full min-h-[44px] pl-9 pr-3 py-2 rounded-xl bg-[var(--ilova-bg,#090f1e)] border border-[var(--ilova-border,rgba(148,163,184,0.22))] text-base text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-[var(--ilova-primary,#0ea5e9)]"
                  />
                </div>
                {tanlangan && (
                  <div className="rounded-xl border border-[var(--ilova-border,rgba(148,163,184,0.22))] bg-[var(--ilova-surface-soft,#131e36)] px-3 py-2 flex items-center justify-between gap-3 sm:min-w-[290px]">
                    <div>
                      <div className="text-xs text-slate-300">
                        Z={tanlangan.z} · {tanlangan.toifa}
                      </div>
                      <div className="text-sm font-bold text-white">
                        {tanlangan.sym} — {tanlangan.nomUz}
                      </div>
                      <div className="text-xs text-slate-300">
                        Oksidlanish: {tanlangan.oksidlanish}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-xs text-slate-300">Ar (maktab / IUPAC)</div>
                      <div className="text-sm font-bold text-amber-300">
                        {tanlangan.maktabAr} / {tanlangan.ar}
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Desktop uchun haqiqiy 18 ustunli davriy tizim */}
              {!qidiruv.trim() && (
                <div className="hidden md:block overflow-x-auto pb-1">
                  <div
                    className="grid gap-1 min-w-[760px]"
                    style={{ gridTemplateColumns: 'repeat(18, minmax(0, 1fr))' }}
                  >
                    {BARCHA_ELEMENTLAR.map((el) => (
                      <button
                        key={el.z}
                        type="button"
                        onClick={() => setTanlangan(el)}
                        style={{
                          gridRowStart: el.davr <= 7 ? el.davr : el.davr + 1,
                          gridColumnStart: el.guruh,
                        }}
                        className={`p-1 rounded-lg border text-left transition-colors ${
                          BLOK_RANG[el.blok] || ''
                        } ${tanlangan?.z === el.z ? 'ring-2 ring-sky-400' : ''}`}
                      >
                        <div className="text-xs leading-tight opacity-85">{el.z}</div>
                        <div className="text-xs font-extrabold leading-tight">{el.sym}</div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Mobil va qidiruv uchun ixcham kartalar */}
              <div className={`grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2 ${!qidiruv.trim() ? 'md:hidden' : ''}`}>
                {filtrlangan.map((el) => (
                  <button
                    key={el.z}
                    type="button"
                    onClick={() => setTanlangan(el)}
                    className="min-h-[44px] text-left rounded-xl border border-[var(--ilova-border,rgba(148,163,184,0.22))] bg-[var(--ilova-surface-soft,#131e36)] px-3 py-2 flex items-center justify-between gap-2 hover:border-sky-400/50"
                  >
                    <div>
                      <div className="flex items-baseline gap-1.5">
                        <span className="text-xs font-semibold text-slate-300">{el.z}</span>
                        <span className="text-sm font-bold text-sky-300">{el.sym}</span>
                      </div>
                      <p className="text-xs text-slate-300 truncate max-w-[110px]">{el.nomUz}</p>
                    </div>
                    <span className="text-xs font-bold text-amber-300">{el.maktabAr}</span>
                  </button>
                ))}
              </div>

              <p className="text-xs text-slate-300">
                Doimiylar: Nₐ = 6.02·10²³ mol⁻¹ · Vₘ (n.sh.) = 22.4 L/mol · R = 8.314 J/(mol·K) · Jami: {BARCHA_ELEMENTLAR.length} ta element.
              </p>
            </>
          )}

          {tab === 'mr' && (
            <div className="space-y-3">
              <div>
                <label htmlFor="mr-formula-input" className="block text-xs font-bold text-slate-300 mb-1.5">
                  Kimyoviy formula kiriting (qavslar va kristallogidratlar bilan)
                </label>
                <input
                  id="mr-formula-input"
                  type="text"
                  value={formula}
                  onChange={(e) => setFormula(e.target.value)}
                  placeholder="Masalan: Ca3(PO4)2 yoki CuSO4·5H2O"
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-[var(--ilova-bg,#090f1e)] border border-[var(--ilova-border,rgba(148,163,184,0.25))] text-base text-white focus:outline-none focus:border-[var(--ilova-primary,#0ea5e9)]"
                />
              </div>
              <div className="flex flex-wrap gap-2">
                {['H2SO4', 'Ca3(PO4)2', 'CuSO4·5H2O', 'Al2(SO4)3', 'KMnO4', 'CH3COOH'].map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setFormula(f)}
                    className="min-h-[44px] px-3 py-1.5 rounded-lg bg-[var(--ilova-surface-soft,#131e36)] border border-[var(--ilova-border,rgba(148,163,184,0.22))] text-xs font-semibold text-slate-200 hover:border-sky-400/50"
                  >
                    {f}
                  </button>
                ))}
              </div>
              {mrNatija.ok ? (
                <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-4 space-y-2.5">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <div>
                      <div className="text-xs text-slate-300">Molyar massa (maktab yaxlit Ar):</div>
                      <div className="text-2xl font-extrabold text-emerald-300">{mrNatija.mrMaktab} g/mol</div>
                    </div>
                    <div className="text-right">
                      <div className="text-xs text-slate-300">Aniq IUPAC:</div>
                      <div className="text-sm font-bold text-slate-200">{mrNatija.mrIupac} g/mol</div>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2 pt-1">
                    {mrNatija.tarkib.map((t) => (
                      <span
                        key={t.sym}
                        className="px-2.5 py-1 rounded-lg bg-[var(--ilova-bg,#090f1e)] border border-[var(--ilova-border,rgba(148,163,184,0.2))] text-xs text-slate-200"
                      >
                        {t.sym} ({t.nomUz}): {t.soni} × {t.ar} = {Number((t.soni * t.ar).toFixed(2))}
                      </span>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 p-3 text-xs text-rose-200">
                  {mrNatija.xato}
                </div>
              )}
            </div>
          )}

          {tab === 'eruvchanlik' && (
            <div className="space-y-3">
              <div className="flex flex-wrap gap-2 text-xs font-bold">
                <span className="px-2.5 py-1 rounded bg-emerald-500/20 text-emerald-200">E — Yaxshi eriydi</span>
                <span className="px-2.5 py-1 rounded bg-amber-500/20 text-amber-200">O — Oz eriydi</span>
                <span className="px-2.5 py-1 rounded bg-rose-500/20 text-rose-200">Y — Yomon / Cho‘kma</span>
                <span className="px-2.5 py-1 rounded bg-sky-500/20 text-sky-200">B — Uchuvchan / Kuchsiz</span>
                <span className="px-2.5 py-1 rounded bg-slate-700/45 text-slate-200">— — Mavjud emas / Gidroliz</span>
              </div>
              <div className="overflow-x-auto rounded-xl border border-[var(--ilova-border,rgba(148,163,184,0.22))]">
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr className="bg-[var(--ilova-bg,#090f1e)]">
                      <th className="p-2 text-left font-bold text-slate-200 sticky left-0 bg-[var(--ilova-bg,#090f1e)]">
                        Kation \ Anion
                      </th>
                      {ERUVCHANLIK_ANIONLAR.map((a) => (
                        <th key={a} className="p-2 text-center font-bold text-sky-300 whitespace-nowrap">
                          {a}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {ERUVCHANLIK_JADVALI.map(([kat, qiymatlar]) => (
                      <tr key={kat} className="border-t border-[var(--ilova-border,rgba(148,163,184,0.16))]">
                        <td className="p-2 font-bold text-slate-100 whitespace-nowrap sticky left-0 bg-[var(--ilova-surface,#0d1528)]">
                          {kat}
                        </td>
                        {qiymatlar.map((v, idx) => (
                          <td key={idx} className="p-1.5 text-center">
                            <span className={`inline-block w-7 py-0.5 rounded border text-xs font-bold ${HOLAT_RANG[v]}`}>
                              {v}
                            </span>
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === 'kalkulyator' && (
            <div className="space-y-3 max-w-md mx-auto">
              <div className="rounded-2xl bg-[var(--ilova-bg,#090f1e)] border border-[var(--ilova-border,rgba(148,163,184,0.22))] p-3.5 text-right">
                <input
                  type="text"
                  value={ifoda}
                  onChange={(e) => setIfoda(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') setNatija(xavfsizIlmiyHisobla(ifoda))
                  }}
                  placeholder="Masalan: -log(1e-3) + √(144)"
                  className="w-full bg-transparent text-right text-base text-white focus:outline-none"
                />
                <div className="mt-1 min-h-[28px] text-xl font-bold text-sky-300">
                  {natija ? `= ${natija}` : ''}
                </div>
              </div>
              <div className="grid grid-cols-5 gap-1.5">
                {[
                  ['log(', 'log('],
                  ['ln(', 'ln('],
                  ['√(', '√('],
                  ['10^', '10^('],
                  ['x^y', '^'],
                  ['7', '7'], ['8', '8'], ['9', '9'], ['÷', '/'], ['⌫', 'BK'],
                  ['4', '4'], ['5', '5'], ['6', '6'], ['×', '*'], ['C', 'CLR'],
                  ['1', '1'], ['2', '2'], ['3', '3'], ['-', '-'], ['(', '('],
                  ['0', '0'], ['.', '.'], ['e', 'e'], ['+', '+'], [')', ')'],
                ].map(([label, val]) => (
                  <button
                    key={label}
                    type="button"
                    onClick={() => {
                      if (val === 'CLR') {
                        setIfoda('')
                        setNatija('')
                      } else if (val === 'BK') {
                        setIfoda((s) => s.slice(0, -1))
                      } else {
                        setIfoda((s) => `${s}${val}`)
                      }
                    }}
                    className={`min-h-[44px] rounded-xl text-sm font-bold border transition-colors ${
                      val === 'CLR' || val === 'BK'
                        ? 'bg-rose-500/20 text-rose-200 border-rose-500/35'
                        : 'bg-[var(--ilova-surface-soft,#131e36)] text-slate-100 border-[var(--ilova-border,rgba(148,163,184,0.22))] hover:border-sky-400/50'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setNatija(xavfsizIlmiyHisobla(ifoda))}
                className="w-full min-h-[44px] rounded-xl bg-[var(--ilova-primary,#0ea5e9)] text-slate-950 text-base font-bold"
              >
                Hisoblash (=)
              </button>
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body,
  )
}
