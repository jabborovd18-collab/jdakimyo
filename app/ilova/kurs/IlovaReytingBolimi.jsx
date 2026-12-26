'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import Ikon from '@/components/Ikon'
import { qachon } from '@/lib/sana'
import { ilovaFetch } from '@/lib/ilova-fetch'
import IlovaTashqiProfilModal from './IlovaTashqiProfilModal'

function soatDaqiqaFormat(soniya) {
  const s = Math.max(0, Number(soniya) || 0)
  const soat = Math.floor(s / 3600)
  const daq = Math.floor((s % 3600) / 60)
  return soat ? `${soat} soat ${daq} daq` : daq ? `${daq} daq` : `${s} soniya`
}

// Joriy o‘rin o‘zgarsa ham avval olingan mukofot o‘zgarib ko‘rinmasin.
function MukofotHolati({ natija, ixcham = false }) {
  const { olinganMukofot, mukofotTekshirildi, qolganSoniya } = natija
  const berildi = olinganMukofot?.xp > 0
  const holat = berildi ? 'Berildi' : mukofotTekshirildi ? 'Berilmadi' : qolganSoniya > 0 ? 'Kutilmoqda' : 'Tekshirilmoqda'
  const rang = berildi ? 'text-emerald-300' : mukofotTekshirildi ? (ixcham ? 'text-slate-200' : 'text-[color:var(--ilova-muted)]') : 'text-amber-300'
  return (
    <span className="inline-flex flex-col gap-0.5">
      <span className={rang}>
        {berildi ? (ixcham ? `+${olinganMukofot.xp} XP` : `${olinganMukofot.xp} XP berildi`) : holat}
      </span>
      {!ixcham && (
        <span className="text-[11px] font-medium text-[color:var(--ilova-muted)]">
          {berildi && olinganMukofot.orin
            ? `${olinganMukofot.orin}-o‘rin uchun`
            : !berildi && !mukofotTekshirildi && qolganSoniya > 0
              ? `${soatDaqiqaFormat(qolganSoniya)} qoldi`
              : null}
        </span>
      )}
    </span>
  )
}

const ORIN_RANG = [
  'border-amber-400/50 bg-amber-400/15 text-amber-200',
  'border-slate-300/40 bg-slate-300/10 text-slate-200',
  'border-orange-400/40 bg-orange-400/15 text-orange-200',
  'border-cyan-400/30 bg-cyan-400/10 text-cyan-200',
  'border-emerald-400/30 bg-emerald-400/10 text-emerald-200',
]

function PodiumTasma({ royxat, turi, joriyUserId, bepul, onProfilOch }) {
  if (!Array.isArray(royxat) || royxat.length === 0) return null
  const top3 = royxat.slice(0, 3)
  // Vizual tartib: 2-o'rin (chap), 1-o'rin (markaziy baland), 3-o'rin (o'ng)
  const tartib = [top3[1] || null, top3[0], top3[2] || null]

  return (
    <section className="jda-oq-qolsin jda-shisha-hero rounded-[28px] p-4 sm:p-5 space-y-3">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-14 -left-14 h-40 w-60 rotate-12 rounded-full bg-white/[0.08] blur-2xl"
      />
      <div className="relative z-10 flex items-center justify-between text-xs">
        <div className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/35 bg-amber-400/15 px-2.5 py-0.5 text-[11px] font-extrabold text-amber-200">
          <Ikon nom="kubok" olcham={12} />
          SHOHSUPA
        </div>
        <span className="text-[11px] text-slate-300 font-semibold">
          {turi === 'mavzu' ? 'Ball va vaqt bo‘yicha' : 'Umumiy Kurs XP'}
        </span>
      </div>

      <div className="relative z-10 grid grid-cols-3 items-end gap-2 pt-1">
        {tartib.map((item, pos) => {
          const orin = pos === 1 ? 1 : pos === 0 ? 2 : 3
          if (!item) {
            return (
              <div
                key={`bosh_${orin}`}
                className="bg-[#042327]/90 rounded-2xl border border-white/25 border-dashed px-2 py-5 text-center text-[11px] text-slate-400"
              >
                #{orin} bo‘sh
              </div>
            )
          }
          const menmi = Boolean(item.menmi || (joriyUserId && item.userId === joriyUserId))
          const profilId = item.profilId || item.user?.profilId || null
          const maxfiy = Boolean(item.maxfiy || item.user?.maxfiy)
          const ochiladi = Boolean(profilId && onProfilOch)
          const birinchi = orin === 1
          const ism = item.user?.fullName || item.user?.username || 'O‘quvchi'
          const qisqaIsm = maxfiy ? 'Maxfiy' : ism.split(' ')[0]

          const sinf = `relative w-full rounded-2xl border border-emerald-200/25 bg-[#042327]/95 shadow-inner px-1 text-center transition ${
            birinchi
              ? 'border-amber-400/50 bg-gradient-to-b from-amber-400/20 via-amber-500/8 to-transparent py-4 shadow-[0_12px_30px_-12px_rgba(245,158,11,0.55)]'
              : orin === 2
                ? 'py-3'
                : 'py-2.5'
          } ${menmi ? 'ring-2 ring-emerald-400/70' : ''} ${ochiladi ? 'cursor-pointer hover:border-emerald-300/60 active:scale-[0.98]' : ''}`

          const ichki = (
            <>
              <div
                className={`mx-auto flex h-9 w-9 items-center justify-center text-xs font-black ${
                  birinchi
                    ? 'bg-gradient-to-br from-amber-300 to-amber-500 text-slate-950 shadow-[0_0_16px_rgba(251,191,36,0.5)]'
                    : orin === 2
                      ? 'bg-slate-200 text-slate-900'
                      : 'bg-orange-400 text-slate-950'
                }`}
                style={{ clipPath: 'polygon(50% 2%, 94% 26%, 94% 74%, 50% 98%, 6% 74%, 6% 26%)' }}
              >
                #{orin}
              </div>
              <div className="mt-1.5 flex items-center justify-center gap-1 text-xs font-extrabold text-white">
                {maxfiy && <Ikon nom="qulf" olcham={11} className="shrink-0 text-slate-400" />}
                <span className="truncate">
                  {qisqaIsm}
                  {menmi ? ' (Siz)' : ''}
                </span>
              </div>
              {turi === 'mavzu' ? (
                <>
                  <div className="text-[11px] font-bold text-emerald-300 mt-0.5">
                    {item.ball}/{item.jamiSavollar}{item.sarflanganSoniya != null ? ` · ${item.sarflanganSoniya}s` : ''}
                  </div>
                  <div className="mt-1 text-[11px] font-bold">
                    {!bepul && <MukofotHolati natija={item} ixcham />}
                  </div>
                </>
              ) : (
                <>
                  <div className="text-xs font-black text-cyan-300 mt-0.5">{item.kursXp} XP</div>
                  <div className="text-[10px] text-slate-300">{item.yechilganTestlar} test</div>
                </>
              )}
            </>
          )

          const kalit = item.urinishId || profilId || `p_${orin}`
          return ochiladi ? (
            <button
              key={kalit}
              type="button"
              onClick={() => onProfilOch(profilId)}
              aria-label={`${maxfiy ? 'Maxfiy o‘quvchi' : ism} profilini ochish`}
              className={sinf}
            >
              {ichki}
            </button>
          ) : (
            <div key={kalit} className={sinf}>
              {ichki}
            </div>
          )
        })}
      </div>
    </section>
  )
}

export default function IlovaReytingBolimi({
  joriyUserId,
  tema = 'dark',
  bepulTestlar,
  testlarga,
  boshlangichMalumot = null,
  registerBackInterceptor = null,
}) {
  const [rejim, setRejim] = useState('mavzu') // mavzu | umumiy
  const [kursId, setKursId] = useState('')
  const [testId, setTestId] = useState('')
  const [malumot, setMalumot] = useState(boshlangichMalumot)
  const [yuklanmoqda, setYuklanmoqda] = useState(!malumot)
  const [xatoMatn, setXatoMatn] = useState('')
  const [tashqiProfilId, setTashqiProfilId] = useState(null)
  const reqIdRef = useRef(0)

  const yukla = useCallback(async (kId, tId, signal) => {
    const reqId = ++reqIdRef.current
    setXatoMatn('')
    try {
      const qs = new URLSearchParams()
      if (kId) qs.set('kursId', kId)
      if (tId) qs.set('testId', tId)
      const res = await ilovaFetch(`/api/ilova/kurs/reyting?${qs.toString()}`, {
        cache: 'no-store',
        timeoutMs: 12000,
        retry: 1,
        signal,
      })
      const data = await res.json().catch(() => null)
      if (reqId !== reqIdRef.current) return
      if (res.ok && data?.success) {
        setMalumot(data)
      } else {
        setXatoMatn(data?.error || 'Reytingni yuklab bo‘lmadi.')
      }
    } catch (e) {
      if (e?.name === 'AbortError' || reqId !== reqIdRef.current) return
      setXatoMatn('Internet uzildi yoki server javob bermadi.')
    } finally {
      if (reqId === reqIdRef.current) setYuklanmoqda(false)
    }
  }, [])

  const tanlov = bepulTestlar
    ? bepulTestlar.find(t => t.id === testId)?.id || bepulTestlar[0]?.id || ''
    : testId
  const sorovKerak = !bepulTestlar || Boolean(tanlov)
  useEffect(() => {
    if (!sorovKerak) return
    const controller = new AbortController()
    yukla(kursId, tanlov, controller.signal)
    return () => controller.abort()
  }, [kursId, tanlov, sorovKerak, yukla])

  if (bepulTestlar) {
    const natija = malumot?.tanlanganTest?.id === tanlov ? malumot.mavzuReyting : null
    const kutmoqda = Boolean(tanlov && (yuklanmoqda || (!xatoMatn && malumot?.tanlanganTest?.id !== tanlov)))
    const joriyOrin = natija?.joriyOrin || null
    const jamiKishi = Number(natija?.jamiIshtirokchilar) || 0
    return (
      <div className="space-y-4">
        <section className="jda-glass space-y-3 rounded-[24px] p-5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-xl font-extrabold"><Ikon nom="kubok" olcham={24} /> Test reytingi</h2>
            {jamiKishi > 0 && <span className="text-xs font-bold text-slate-300">{jamiKishi} kishi</span>}
          </div>
          {tanlov && <select className="min-h-12 w-full rounded-xl border border-[var(--ilova-border)] bg-[var(--ilova-bg)] px-3 text-[16px] sm:text-sm"
            aria-label="Reyting uchun test" value={tanlov} onChange={e => { setYuklanmoqda(true); setTestId(e.target.value) }}>
            {bepulTestlar.map(t => <option key={t.id} value={t.id}>
              {t.testTuri === 'abituriyent' ? 'Abituriyent' : t.sinf ? t.sinf + '-sinf' : 'Sinf'} · {t.nomi}
            </option>)}
          </select>}
        </section>
        {kutmoqda ? <p role="status" className="jda-glass rounded-[24px] p-5 text-center text-sm text-[var(--ilova-muted)]">Reyting yuklanmoqda…</p>
          : tanlov && xatoMatn ? <button type="button" className="jda-glass min-h-12 w-full rounded-2xl" onClick={() => { setYuklanmoqda(true); yukla('', tanlov) }}>Reytingni qayta yuklash</button>
          : natija?.top5?.length ? <>
            <PodiumTasma bepul royxat={natija.top5} turi="mavzu" joriyUserId={joriyUserId} onProfilOch={setTashqiProfilId} />
            {natija.top5.map((q, i) => {
              const menmi = Boolean(q.menmi || (joriyUserId && q.userId === joriyUserId))
              const profilId = q.profilId || q.user?.profilId || null
              const maxfiy = Boolean(q.maxfiy || q.user?.maxfiy)
              const ism = menmi ? 'Siz' : q.user?.fullName || q.user?.username || 'Ishtirokchi'
              const ichki = (
                <>
                  <b>#{q.orin || i + 1}</b>
                  <span className="min-w-0 flex-1 flex items-center gap-1.5 truncate text-left">
                    {maxfiy && <Ikon nom="qulf" olcham={13} className="shrink-0 opacity-65" />}
                    <span className="truncate">{ism}</span>
                  </span>
                  <span className="text-xs text-[var(--ilova-muted)] shrink-0">{q.ball}/{q.jamiSavollar}</span>
                  <b>{q.foiz}%</b>
                  {profilId && <Ikon nom="ong" olcham={14} className="shrink-0 opacity-50" />}
                </>
              )
              const kalit = q.urinishId || profilId || `b_${i}`
              return profilId ? (
                <button
                  key={kalit}
                  type="button"
                  onClick={() => setTashqiProfilId(profilId)}
                  className="jda-glass w-full flex items-center gap-3 rounded-2xl p-4 text-sm transition hover:border-emerald-300/45 active:scale-[0.99]"
                >
                  {ichki}
                </button>
              ) : (
                <div key={kalit} className="jda-glass flex items-center gap-3 rounded-2xl p-4 text-sm">
                  {ichki}
                </div>
              )
            })}
            {joriyOrin && joriyOrin.orin > 5 && (
              <div className="jda-glass flex items-center justify-between gap-3 rounded-2xl border-emerald-400/40 bg-emerald-500/10 p-4 text-sm">
                <span>Sizning o‘rningiz: <strong className="text-emerald-300">#{joriyOrin.orin}</strong>{jamiKishi > 0 ? ` / ${jamiKishi}` : ''}</span>
                <span className="font-bold text-white shrink-0">{joriyOrin.ball}/{joriyOrin.jamiSavollar} · {joriyOrin.foiz}%</span>
              </div>
            )}
          </> : <section className="jda-glass rounded-[24px] p-5 text-center">
            <p>{tanlov ? 'Bu testda hozircha natijalar yo‘q.' : 'Testlar e’lon qilingach, reyting shu yerda ko‘rinadi.'}</p>
            <button type="button" onClick={testlarga} className="mt-4 min-h-12 rounded-2xl bg-emerald-300 px-6 font-bold text-[#032521]">Testlarga o‘tish</button>
          </section>}
        <IlovaTashqiProfilModal
          profilId={tashqiProfilId}
          tema={tema}
          registerBackInterceptor={registerBackInterceptor}
          onYop={() => setTashqiProfilId(null)}
        />
      </div>
    )
  }
  const kurslar = malumot?.kurslar || []
  const testlar = malumot?.testlar || []
  const tanlanganTestId = testId || malumot?.tanlanganTest?.id || ''
  const mavzu = malumot?.mavzuReyting || {}
  const umumiy = malumot?.umumiyReyting || []

  return (
    <div className="space-y-4">
      {/* Rejim tanlovi */}
      <div className="jda-glass rounded-[22px] grid grid-cols-2 gap-1 p-1">
        <button
          type="button"
          aria-pressed={rejim === 'mavzu'}
          onClick={() => setRejim('mavzu')}
          className={`min-h-[44px] rounded-2xl py-2.5 text-xs font-extrabold transition-all flex items-center justify-center gap-1.5 ${
            rejim === 'mavzu'
              ? 'jda-oq-qolsin bg-gradient-to-r from-emerald-800 to-teal-700 text-white shadow'
              : 'text-slate-400'
          }`}
        >
          <Ikon nom="chaqmoq" olcham={14} />
          Mavzu TOP-5
        </button>
        <button
          type="button"
          aria-pressed={rejim === 'umumiy'}
          onClick={() => setRejim('umumiy')}
          className={`min-h-[44px] rounded-2xl py-2.5 text-xs font-extrabold transition-all flex items-center justify-center gap-1.5 ${
            rejim === 'umumiy'
              ? 'jda-oq-qolsin bg-gradient-to-r from-emerald-800 to-teal-700 text-white shadow'
              : 'text-slate-400'
          }`}
        >
          <Ikon nom="kubok" olcham={14} />
          Umumiy Kurs XP
        </button>
      </div>

      {/* Filtrlar */}
      {(kurslar.length > 1 || (rejim === 'mavzu' && testlar.length > 0)) && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {kurslar.length > 1 && (
            <select
              aria-label="Reyting kursi"
              value={kursId}
              onChange={(e) => {
                setYuklanmoqda(true)
                setKursId(e.target.value)
                setTestId('')
              }}
              className="w-full min-h-[44px] rounded-2xl border border-[var(--ilova-border)] bg-[var(--ilova-surface)] px-3.5 py-2.5 text-[16px] sm:text-xs font-semibold text-white outline-none"
            >
              <option value="">Barcha kurslarim</option>
              {kurslar.map((k) => (
                <option key={k.id} value={k.id}>
                  {k.nomi}
                </option>
              ))}
            </select>
          )}

          {rejim === 'mavzu' && !xatoMatn && !yuklanmoqda && testlar.length > 0 && (
            <select
              aria-label="Reyting mavzusi"
              value={tanlanganTestId}
              onChange={(e) => { setYuklanmoqda(true); setTestId(e.target.value) }}
              className="w-full min-h-[44px] rounded-2xl border border-[var(--ilova-border)] bg-[var(--ilova-surface)] px-3.5 py-2.5 text-[16px] sm:text-xs font-semibold text-white outline-none"
            >
              {testlar.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.mavzuNomi} — {t.nomi}
                </option>
              ))}
            </select>
          )}
        </div>
      )}

      {xatoMatn ? (
        <div className="rounded-[22px] border border-rose-400/40 bg-rose-500/10 p-6 text-center space-y-2.5">
          <p role="alert" className="text-sm font-bold text-rose-300">{xatoMatn}</p>
          <button
            type="button"
            onClick={() => {
              setYuklanmoqda(true)
              yukla(kursId, testId)
            }}
            className="min-h-11 rounded-xl bg-emerald-400/15 px-4 py-2 text-sm font-bold text-emerald-300"
          >
            Qayta urinish
          </button>
        </div>
      ) : yuklanmoqda ? (
        <div className="rounded-[22px] border border-[var(--ilova-border)] bg-[var(--ilova-surface)] py-10 text-center text-xs text-slate-400">
          Reyting yuklanmoqda...
        </div>
      ) : rejim === 'mavzu' ? (
        <div className="space-y-3.5">
          {mavzu.top5?.length > 0 && <PodiumTasma royxat={mavzu.top5} turi="mavzu" joriyUserId={joriyUserId} onProfilOch={setTashqiProfilId} />}

          {/* Mukofot qoidasi eslatmasi */}
          <div className="jda-glass rounded-[22px] border-cyan-400/25 p-3.5 text-xs space-y-2">
            <div className="flex items-center justify-between gap-2 font-bold text-cyan-300">
              <span className="flex items-center gap-1.5">
                <Ikon nom="vaqt" olcham={14} />
                24 soatlik TOP-5 mukofoti
              </span>
              <span className="text-slate-300">{mavzu.jamiIshtirokchilar || 0} kishi</span>
            </div>
            <p className="text-slate-400 leading-relaxed text-[11px]">
              Birinchi urinishda kamida 60% oling. Natija 24 soatdan keyin tekshiriladi. Joriy o‘rin bonusni kafolatlamaydi.
            </p>
            <div className="flex flex-wrap gap-1.5 font-extrabold text-[11px]">
              <span className="rounded-full bg-amber-400/20 px-2.5 py-0.5 text-amber-300">#1 · +100</span>
              <span className="rounded-full bg-slate-300/15 px-2.5 py-0.5 text-slate-200">#2 · +80</span>
              <span className="rounded-full bg-amber-400/20 px-2.5 py-0.5 text-amber-300">#3 · +60</span>
              <span className="rounded-full bg-cyan-400/20 px-2.5 py-0.5 text-cyan-300">#4 · +40</span>
              <span className="rounded-full bg-emerald-400/20 px-2.5 py-0.5 text-emerald-300">#5 · +20 XP</span>
            </div>
          </div>

          {mavzu.joriyOrin && (
            <div className="rounded-[22px] border border-emerald-400/35 bg-emerald-500/10 px-4 py-3 flex items-center justify-between gap-2 text-xs">
              <div>
                <div className="font-extrabold text-white">Hozir {mavzu.joriyOrin.orin}-o‘rindasiz</div>
                <div className="text-slate-300 mt-0.5">
                  {mavzu.joriyOrin.ball}/{mavzu.joriyOrin.jamiSavollar} ({mavzu.joriyOrin.foiz}%)
                  {mavzu.joriyOrin.sarflanganSoniya != null ? ` · ${mavzu.joriyOrin.sarflanganSoniya}s` : ''}
                </div>
              </div>
              <div className="text-right shrink-0">
                <MukofotHolati natija={mavzu.joriyOrin} />
              </div>
            </div>
          )}

          {!mavzu.top5 || mavzu.top5.length === 0 ? (
            <div className="jda-glass rounded-[22px] py-10 text-center text-xs text-slate-400">
              Hozircha reytingga kirgan natija yo‘q.
            </div>
          ) : (
            <div className="space-y-2">
              {mavzu.top5.map((row, idx) => {
                const menmi = Boolean(row.menmi || (joriyUserId && row.userId === joriyUserId))
                const profilId = row.profilId || row.user?.profilId || null
                const maxfiy = Boolean(row.maxfiy || row.user?.maxfiy)
                const qatorSinf = `jda-glass w-full rounded-[22px] p-3.5 flex items-center justify-between gap-3 text-left ${
                  menmi ? 'border-emerald-400/55 ring-1 ring-emerald-400/35' : ''
                } ${profilId ? 'transition hover:border-emerald-300/45 active:scale-[0.99]' : ''}`
                const qatorIchki = (
                  <>
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border text-sm font-extrabold ${
                          ORIN_RANG[idx] || ORIN_RANG[4]
                        }`}
                      >
                        {row.orin}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 text-sm font-bold text-white">
                          {maxfiy && <Ikon nom="qulf" olcham={12} className="shrink-0 text-slate-400" />}
                          <span className="truncate">
                            {row.user?.fullName || row.user?.username}
                            {menmi && <span className="ml-1.5 text-xs text-emerald-300">(Siz)</span>}
                          </span>
                        </div>
                        <div className="text-xs text-slate-400">
                          {row.ball}/{row.jamiSavollar} ball
                          {row.sarflanganSoniya != null ? ` · ${row.sarflanganSoniya}s` : ''} · {qachon(row.yakunlanganVaqt)}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0 text-right">
                      <div className="text-xs font-bold"><MukofotHolati natija={row} /></div>
                      {profilId && <Ikon nom="ong" olcham={14} className="opacity-50" />}
                    </div>
                  </>
                )
                const kalit = row.urinishId || profilId || `m_${idx}`
                return profilId ? (
                  <button
                    key={kalit}
                    type="button"
                    onClick={() => setTashqiProfilId(profilId)}
                    className={qatorSinf}
                  >
                    {qatorIchki}
                  </button>
                ) : (
                  <div key={kalit} className={qatorSinf}>
                    {qatorIchki}
                  </div>
                )
              })}
            </div>
          )}

          {mavzu.mukofotOlganlar?.length > 0 && (
            <div className="rounded-[22px] border border-[var(--ilova-border)] bg-[var(--ilova-surface)] p-4 space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-bold text-amber-300">
                <Ikon nom="kubok" olcham={14} />
                24 soatlik bonus olgan o‘quvchilar ({mavzu.mukofotOlganlar.length})
              </div>
              <div className="space-y-1.5">
                {mavzu.mukofotOlganlar.map((m) => {
                  const profilId = m.profilId || m.user?.profilId || null
                  const maxfiy = Boolean(m.maxfiy || m.user?.maxfiy)
                  const satr = (
                    <>
                      <span className="flex items-center gap-1.5 text-slate-200 truncate">
                        <strong>#{m.orin}</strong>
                        <span>·</span>
                        {maxfiy && <Ikon nom="qulf" olcham={11} className="shrink-0 text-slate-400" />}
                        <span className="truncate">{m.user?.fullName || m.user?.username}</span>
                      </span>
                      <span className="inline-flex items-center gap-1 font-bold text-emerald-300 shrink-0">
                        +{m.xp} XP
                        {profilId && <Ikon nom="ong" olcham={12} className="opacity-55" />}
                      </span>
                    </>
                  )
                  return profilId ? (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setTashqiProfilId(profilId)}
                      className="w-full flex items-center justify-between gap-2 text-xs border-t border-[var(--ilova-border)] pt-1.5 text-left hover:text-white"
                    >
                      {satr}
                    </button>
                  ) : (
                    <div key={m.id} className="flex items-center justify-between gap-2 text-xs border-t border-[var(--ilova-border)] pt-1.5">
                      {satr}
                    </div>
                  )
                })}
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {umumiy.length > 0 && <PodiumTasma royxat={umumiy} turi="umumiy" joriyUserId={joriyUserId} onProfilOch={setTashqiProfilId} />}
          {umumiy.length === 0 ? (
            <div className="jda-glass rounded-[22px] py-10 text-center text-xs text-slate-400">
              Hali kurs reytingi shakllanmagan.
            </div>
          ) : (
            <div className="space-y-2">
              {umumiy.map((q, idx) => {
                const menmi = Boolean(q.menmi || (joriyUserId && q.userId === joriyUserId))
                const profilId = q.profilId || q.user?.profilId || null
                const maxfiy = Boolean(q.maxfiy || q.user?.maxfiy)
                const qatorSinf = `jda-glass w-full rounded-[22px] p-3.5 flex items-center justify-between gap-3 text-left ${
                  menmi ? 'border-emerald-400/50 ring-1 ring-emerald-400/30' : ''
                } ${profilId ? 'transition hover:border-emerald-300/45 active:scale-[0.99]' : ''}`
                const qatorIchki = (
                  <>
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border text-xs font-extrabold ${
                          q.orin <= 5 ? ORIN_RANG[q.orin - 1] : 'border-[var(--ilova-border)] bg-[var(--ilova-surface-2)] text-white'
                        }`}
                      >
                        {q.orin}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 text-sm font-bold text-white">
                          {maxfiy && <Ikon nom="qulf" olcham={12} className="shrink-0 text-slate-400" />}
                          <span className="truncate">
                            {q.user?.fullName || q.user?.username}
                            {menmi && <span className="ml-1 text-xs text-emerald-300">(Siz)</span>}
                          </span>
                        </div>
                        <div className="text-xs text-slate-400">
                          {q.yechilganTestlar} test · {q.top5Soni} ta TOP-5
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 text-right shrink-0">
                      <div>
                        <div className="text-sm font-extrabold text-cyan-300">{q.kursXp} XP</div>
                        <div className="text-[11px] text-slate-400">Kurs XP</div>
                      </div>
                      {profilId && <Ikon nom="ong" olcham={14} className="opacity-50" />}
                    </div>
                  </>
                )
                const kalit = profilId || `u_${q.orin}_${idx}`
                return profilId ? (
                  <button
                    key={kalit}
                    type="button"
                    onClick={() => setTashqiProfilId(profilId)}
                    className={qatorSinf}
                  >
                    {qatorIchki}
                  </button>
                ) : (
                  <div key={kalit} className={qatorSinf}>
                    {qatorIchki}
                  </div>
                )
              })}
            </div>
          )}
        </div>
      )}
      <IlovaTashqiProfilModal
        profilId={tashqiProfilId}
        tema={tema}
        registerBackInterceptor={registerBackInterceptor}
        onYop={() => setTashqiProfilId(null)}
      />
    </div>
  )
}
