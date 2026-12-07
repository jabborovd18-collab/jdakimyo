'use client'

import BoyitilganMatn from '@/components/BoyitilganMatn'
import Ikon from '@/components/Ikon'

export default function IlovaTestNatijaEkrani({ test, natija, saqlanganlar, savolSaqla, onOrqaga, onQaytaYech }) {
  const baho = natija.baho || {}
  const reyting = natija.reyting || {}

  return (
    <div className="mx-auto max-w-lg px-4 pt-4 pb-20 space-y-4">
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onOrqaga}
          className="min-h-[44px] inline-flex items-center gap-1.5 rounded-xl border border-[var(--ilova-border)] bg-white/5 px-3 py-2 text-xs font-bold text-white"
        >
          <Ikon nom="chap" olcham={15} />
          Testlarga qaytish
        </button>
        <span className="text-xs font-semibold text-slate-400 truncate">{test.mavzuNomi}</span>
      </div>

      <div className="rounded-3xl border border-[var(--ilova-border)] bg-[var(--ilova-surface)] p-5 text-center space-y-3">
        <div className="text-xs font-bold uppercase tracking-wider text-cyan-300">{test.nomi}</div>
        <div className="text-4xl font-extrabold text-white">
          {baho.ball} <span className="text-xl text-slate-400">/ {baho.jamiSavollar}</span>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-2 text-xs">
          <span className="rounded-full bg-cyan-500/20 px-3 py-1 font-bold text-cyan-200">{baho.foiz}% aniqlik</span>
          {natija.berilganXp > 0 && (
            <span className="rounded-full bg-emerald-500/20 px-3 py-1 font-bold text-emerald-200">
              +{natija.berilganXp} XP {natija.xpTuri === 'ozlashtirish' ? '(80%+ bonusi)' : 'qo‘shildi'}
            </span>
          )}
          {reyting.joriyOrin && (
            <span className="rounded-full bg-amber-500/20 px-3 py-1 font-bold text-amber-200">
              Joriy o‘rin: #{reyting.joriyOrin.orin}
            </span>
          )}
        </div>
        {(baho.foiz ?? 0) < 80 && (
          <div className="rounded-2xl border border-amber-400/35 bg-amber-500/15 px-3.5 py-2 text-xs text-amber-100">
            Mavzuni <strong>80%+</strong> ga yetkazib qayta yechsangiz, bir martalik <strong>+10 XP</strong> beriladi.
          </div>
        )}
        <p className="text-xs text-slate-300 leading-relaxed">
          1-urinishdan 24 soat o‘tgach TOP-5 o‘rningizga qarab +100 XP gacha bonus avtomatik beriladi.
        </p>
        {onQaytaYech && (
          <div className="pt-1">
            <button
              type="button"
              onClick={onQaytaYech}
              className="jda-bosish w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--ilova-accent)] px-4 py-2.5 text-xs font-extrabold text-slate-950"
            >
              <Ikon nom="qayta" olcham={15} />
              Qayta yechish ({baho.kalitYopiq ? `${baho.joriyKetmaKet || 0}/${baho.kerakliKetmaKet || 3}` : 'Mustahkamlash'})
            </button>
          </div>
        )}
      </div>

      <div className="space-y-3">
        <h3 className="text-sm font-bold text-white">Javoblar tahlili</h3>
        {baho.kalitYopiq ? (
          <div className="rounded-2xl border border-amber-400/40 bg-amber-500/10 p-4 space-y-2 text-center">
            <div className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-amber-400/20 text-amber-300 mx-auto">
              <Ikon nom="qulf" olcham={20} />
            </div>
            <div className="text-sm font-extrabold text-white">
              Kalitlar hozircha yopiq ({baho.joriyKetmaKet || 0} / {baho.kerakliKetmaKet || 3})
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              {(typeof baho.kalitMaslahat === 'string' ? baho.kalitMaslahat : baho.kalitMaslahat?.xabar) ||
                `To‘g‘ri javoblarni ochish uchun testni ketma-ket ${baho.kerakliKetmaKet || 3} marta ${baho.otishFoiz || 80}%+ bilan topshiring.`}
            </p>
            {Array.isArray(baho.kalitMaslahat?.xatoRaqamlar) && baho.kalitMaslahat.xatoRaqamlar.length > 0 && (
              <div className="flex flex-wrap justify-center gap-1.5 pt-1">
                {baho.kalitMaslahat.xatoRaqamlar.map((raqam) => (
                  <span key={raqam} className="rounded-lg border border-amber-400/35 bg-amber-500/15 px-2 py-0.5 text-xs font-bold text-amber-200">
                    #{raqam}
                  </span>
                ))}
              </div>
            )}
          </div>
        ) : (
          (baho.tahlil || []).map((item) => (
            <div
              key={item.id}
              className={`rounded-2xl border p-4 space-y-2.5 ${
                item.togri ? 'border-emerald-500/30 bg-emerald-500/5' : 'border-rose-500/30 bg-rose-500/5'
              }`}
            >
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-bold text-slate-300">{item.tartib}-savol</span>
                <div className="flex items-center gap-2">
                  <span className={`font-bold ${item.togri ? 'text-emerald-300' : 'text-rose-300'}`}>
                    {item.togri ? 'To‘g‘ri ✓' : item.tanlanganId ? 'Xato ✗' : 'Belgilanmagan'}
                  </span>
                  <button
                    type="button"
                    onClick={() => savolSaqla(item.id)}
                    className={`min-h-[44px] min-w-[44px] rounded-lg border px-2 py-0.5 text-xs ${
                      saqlanganlar.has(`${test.id}:${item.id}`)
                        ? 'border-amber-400/50 bg-amber-400/20 text-amber-200'
                        : 'border-[var(--ilova-border)] bg-white/5 text-slate-400'
                    }`}
                    title="Savolni saqlash"
                  >
                    {saqlanganlar.has(`${test.id}:${item.id}`) ? '★' : '☆'}
                  </button>
                </div>
              </div>
              <div className="text-sm text-white leading-relaxed">
                <BoyitilganMatn matn={item.matn} />
              </div>
              {item.rasmUrl && (
                <img src={item.rasmUrl} alt="Savol rasmi" className="max-h-48 rounded-xl border border-[var(--ilova-border)] object-contain" />
              )}
              <div className="space-y-1.5 text-xs">
                {item.variantlar.map((v, vIdx) => {
                  const buTogri = v.id === item.togriId
                  const buTanlangan = v.id === item.tanlanganId
                  const harf = String.fromCharCode(65 + vIdx)
                  return (
                    <div
                      key={v.id}
                      className={`rounded-xl border px-3 py-2 flex items-start gap-2 ${
                        buTogri
                          ? 'border-emerald-400/50 bg-emerald-500/15 text-emerald-100'
                          : buTanlangan
                            ? 'border-rose-400/50 bg-rose-500/15 text-rose-100'
                            : 'border-[var(--ilova-border)] bg-white/[0.02] text-slate-300'
                      }`}
                    >
                      <span className="font-bold uppercase shrink-0">{harf})</span>
                      <div className="flex-1 min-w-0">
                        {v.rasmUrl && <img src={v.rasmUrl} alt={`${harf} variant rasmi`} className="max-h-36 max-w-full rounded-lg bg-white object-contain p-1.5" />}
                    <BoyitilganMatn matn={v.matn} />
                      </div>
                    </div>
                  )
                })}
              </div>
              {item.izoh && (
                <div className="rounded-xl bg-white/5 px-3 py-2 text-xs text-cyan-100">
                  <strong className="text-cyan-300">Izoh: </strong>
                  <BoyitilganMatn matn={item.izoh} />
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  )
}
