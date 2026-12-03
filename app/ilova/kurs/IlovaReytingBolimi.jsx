'use client'

import { useCallback, useEffect, useState } from 'react'
import Ikon from '@/components/Ikon'
import { qachon } from '@/lib/sana'
import { ilovaFetch } from '@/lib/ilova-fetch'

function soatDaqiqaFormat(soniya) {
  const s = Math.max(0, Number(soniya) || 0)
  const soat = Math.floor(s / 3600)
  const daq = Math.floor((s % 3600) / 60)
  return `${soat}s ${daq}d`
}

const ORIN_RANG = [
  'border-amber-400/50 bg-amber-400/15 text-amber-200',
  'border-slate-300/40 bg-slate-300/10 text-slate-200',
  'border-orange-400/40 bg-orange-400/15 text-orange-200',
  'border-cyan-400/30 bg-cyan-400/10 text-cyan-200',
  'border-fuchsia-400/30 bg-fuchsia-400/10 text-fuchsia-200',
]

const REYTING_KESH = 'jda_ilova_reyting_cache_v1'

export default function IlovaReytingBolimi({ joriyUserId, boshlangichMalumot = null }) {
  const [rejim, setRejim] = useState('mavzu') // mavzu | umumiy
  const [kursId, setKursId] = useState('')
  const [testId, setTestId] = useState('')
  const [malumot, setMalumot] = useState(() => {
    if (boshlangichMalumot) return boshlangichMalumot
    if (typeof window === 'undefined') return null
    try {
      const xom = localStorage.getItem(REYTING_KESH)
      return xom ? JSON.parse(xom) : null
    } catch {
      return null
    }
  })
  const [yuklanmoqda, setYuklanmoqda] = useState(!malumot)

  const yukla = useCallback(async (kId, tId) => {
    try {
      const qs = new URLSearchParams()
      if (kId) qs.set('kursId', kId)
      if (tId) qs.set('testId', tId)
      const res = await ilovaFetch(`/api/ilova/kurs/reyting?${qs.toString()}`, {
        cache: 'no-store',
        timeoutMs: 12000,
        retry: 1,
      })
      const data = await res.json().catch(() => null)
      if (res.ok && data) {
        setMalumot(data)
        if (!kId && !tId) {
          try {
            localStorage.setItem(REYTING_KESH, JSON.stringify(data))
          } catch {}
        }
      }
    } catch {
      // oflayn holatda saqlangan kesh ko'rinib turaveradi
    } finally {
      setYuklanmoqda(false)
    }
  }, [])

  useEffect(() => {
    yukla(kursId, testId)
  }, [kursId, testId, yukla])

  const kurslar = malumot?.kurslar || []
  const testlar = malumot?.testlar || []
  const tanlanganTestId = testId || malumot?.tanlanganTest?.id || ''
  const mavzu = malumot?.mavzuReyting || {}
  const umumiy = malumot?.umumiyReyting || []

  return (
    <div className="space-y-4">
      {/* Rejim tanlovi */}
      <div className="grid grid-cols-2 gap-1 rounded-2xl border border-white/10 bg-[#0d142c] p-1">
        <button
          type="button"
          onClick={() => setRejim('mavzu')}
          className={`rounded-xl py-2.5 text-xs font-bold transition-all ${
            rejim === 'mavzu'
              ? 'bg-gradient-to-r from-cyan-500 to-fuchsia-500 text-white'
              : 'text-slate-400'
          }`}
        >
          Mavzu TOP-5 (24s)
        </button>
        <button
          type="button"
          onClick={() => setRejim('umumiy')}
          className={`rounded-xl py-2.5 text-xs font-bold transition-all ${
            rejim === 'umumiy'
              ? 'bg-gradient-to-r from-cyan-500 to-fuchsia-500 text-white'
              : 'text-slate-400'
          }`}
        >
          Umumiy Kurs XP
        </button>
      </div>

      {/* Filtrlar */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {kurslar.length > 1 && (
          <select
            value={kursId}
            onChange={(e) => {
              setKursId(e.target.value)
              setTestId('')
            }}
            className="w-full rounded-xl border border-white/15 bg-[#0d142c] px-3 py-2.5 text-[16px] sm:text-xs font-semibold text-white outline-none"
          >
            <option value="">Barcha kurslarim</option>
            {kurslar.map((k) => (
              <option key={k.id} value={k.id}>
                {k.nomi}
              </option>
            ))}
          </select>
        )}

        {rejim === 'mavzu' && testlar.length > 0 && (
          <select
            value={tanlanganTestId}
            onChange={(e) => setTestId(e.target.value)}
            className="w-full rounded-xl border border-white/15 bg-[#0d142c] px-3 py-2.5 text-[16px] sm:text-xs font-semibold text-white outline-none"
          >
            {testlar.map((t) => (
              <option key={t.id} value={t.id}>
                {t.mavzuNomi} — {t.nomi}
              </option>
            ))}
          </select>
        )}
      </div>

      {yuklanmoqda ? (
        <div className="rounded-2xl border border-white/10 bg-[#0d142c] py-10 text-center text-xs text-slate-400">
          Reyting yuklanmoqda...
        </div>
      ) : rejim === 'mavzu' ? (
        <div className="space-y-3.5">
          {/* Mukofot qoidasi eslatmasi */}
          <div className="rounded-2xl border border-cyan-400/20 bg-cyan-500/10 p-3.5 text-[11px] text-cyan-100 space-y-1.5">
            <div className="flex items-center justify-between gap-2 font-bold text-cyan-200">
              <span>24 soatlik TOP-5 mukofoti</span>
              <span>Jami {mavzu.jamiIshtirokchilar || 0} ishtirokchi</span>
            </div>
            <p className="text-slate-300 leading-relaxed">
              Faqat 1-urinish kiradi. Yechgan paytingizdan roppa-rosa 24 soat o‘tgan lahzada
              qaysi o‘rinda tursangiz shunga mos bonus olasiz:
            </p>
            <div className="flex flex-wrap gap-1.5 pt-0.5 font-bold">
              <span className="rounded-lg bg-amber-400/20 px-2 py-0.5 text-amber-200">#1: +100</span>
              <span className="rounded-lg bg-slate-300/15 px-2 py-0.5 text-slate-200">#2: +80</span>
              <span className="rounded-lg bg-orange-400/20 px-2 py-0.5 text-orange-200">#3: +60</span>
              <span className="rounded-lg bg-cyan-400/20 px-2 py-0.5 text-cyan-200">#4: +40</span>
              <span className="rounded-lg bg-fuchsia-400/20 px-2 py-0.5 text-fuchsia-200">#5: +20 XP</span>
            </div>
          </div>

          {mavzu.joriyOrin && (
            <div className="rounded-2xl border border-fuchsia-400/35 bg-fuchsia-500/10 px-4 py-3 flex items-center justify-between gap-2 text-xs">
              <div>
                <div className="font-bold text-white">Sizning 1-urinishingiz: #{mavzu.joriyOrin.orin} o‘rin</div>
                <div className="text-slate-300 mt-0.5">
                  {mavzu.joriyOrin.ball}/{mavzu.joriyOrin.jamiSavollar} ({mavzu.joriyOrin.foiz}%) ·{' '}
                  {mavzu.joriyOrin.sarflanganSoniya}s
                </div>
              </div>
              <div className="text-right shrink-0">
                {mavzu.joriyOrin.olinganMukofot ? (
                  <span className="rounded-full bg-emerald-500/25 px-2.5 py-1 font-bold text-emerald-200">
                    +{mavzu.joriyOrin.olinganMukofot.xp} XP olindi
                  </span>
                ) : mavzu.joriyOrin.mukofotTekshirildi ? (
                  <span className="text-slate-400">24s kesim yopilgan</span>
                ) : (
                  <span className="text-amber-200 font-bold">
                    24s ga {soatDaqiqaFormat(mavzu.joriyOrin.qolganSoniya)}
                  </span>
                )}
              </div>
            </div>
          )}

          {!mavzu.top5 || mavzu.top5.length === 0 ? (
            <div className="rounded-2xl border border-white/10 bg-[#0d142c] py-10 text-center text-xs text-slate-400">
              Bu testni hali hech kim yakunlamagan — birinchi bo‘lib +100 XP ni ko‘zlang!
            </div>
          ) : (
            <div className="space-y-2">
              {mavzu.top5.map((row, idx) => {
                const menmi = row.userId === joriyUserId
                return (
                  <div
                    key={row.urinishId}
                    className={`rounded-2xl border p-3.5 flex items-center justify-between gap-3 ${
                      menmi
                        ? 'border-cyan-400/50 bg-cyan-500/15'
                        : 'border-white/10 bg-[#0d142c]'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border text-sm font-extrabold ${
                          ORIN_RANG[idx] || ORIN_RANG[4]
                        }`}
                      >
                        {row.orin}
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-white truncate">
                          {row.user?.fullName || row.user?.username}
                          {menmi && <span className="ml-1.5 text-[10px] text-cyan-300">(Siz)</span>}
                        </div>
                        <div className="text-[11px] text-slate-400">
                          {row.ball}/{row.jamiSavollar} ball · {row.sarflanganSoniya}s · {qachon(row.yakunlanganVaqt)}
                        </div>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-xs font-extrabold text-amber-300">
                        {row.olinganMukofot
                          ? `+${row.olinganMukofot.xp} XP ✓`
                          : `+${row.kutilayotganXp} XP`}
                      </div>
                      <div className="text-[10px] text-slate-400">
                        {row.mukofotTekshirildi
                          ? '24s yakunlangan'
                          : `${soatDaqiqaFormat(row.qolganSoniya)} qoldi`}
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          )}

          {/* Shu testdan 24 soatlik mukofot olganlar tarixi */}
          {mavzu.mukofotOlganlar?.length > 0 && (
            <div className="rounded-2xl border border-white/10 bg-[#0d142c] p-4 space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-bold text-amber-300">
                <Ikon nom="kubok" olcham={14} />
                24 soatlik bonus olgan o‘quvchilar ({mavzu.mukofotOlganlar.length})
              </div>
              <div className="space-y-1.5">
                {mavzu.mukofotOlganlar.map((m) => (
                  <div key={m.id} className="flex items-center justify-between text-xs border-t border-white/5 pt-1.5">
                    <span className="text-slate-200 truncate">
                      <strong>#{m.orin}</strong> · {m.user?.fullName || m.user?.username}
                    </span>
                    <span className="font-bold text-emerald-300 shrink-0">+{m.xp} XP</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-2">
          {umumiy.length === 0 ? (
            <div className="rounded-2xl border border-white/10 bg-[#0d142c] py-10 text-center text-xs text-slate-400">
              Hali kurs reytingi shakllanmagan.
            </div>
          ) : (
            umumiy.map((q) => {
              const menmi = q.userId === joriyUserId
              return (
                <div
                  key={q.userId}
                  className={`rounded-2xl border p-3.5 flex items-center justify-between gap-3 ${
                    menmi ? 'border-cyan-400/50 bg-cyan-500/15' : 'border-white/10 bg-[#0d142c]'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white/10 text-xs font-extrabold text-white">
                      {q.orin}
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-white truncate">
                        {q.user?.fullName || q.user?.username}
                        {menmi && <span className="ml-1 text-[10px] text-cyan-300">(Siz)</span>}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {q.yechilganTestlar} test · {q.top5Soni} ta TOP-5
                      </div>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-sm font-extrabold text-cyan-300">{q.kursXp} XP</div>
                    <div className="text-[10px] text-slate-400">Kurs XP</div>
                  </div>
                </div>
              )
            })
          )}
        </div>
      )}
    </div>
  )
}
