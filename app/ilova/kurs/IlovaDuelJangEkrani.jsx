'use client'

import BoyitilganMatn from '@/components/BoyitilganMatn'
import Ikon from '@/components/Ikon'
import IlovaKimyoVositalariModal from './IlovaKimyoVositalariModal'

export function IlovaDuelKutishEkrani({ duel, onBekor, onToast }) {
  const ulashUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/ilova/kurs?duel=${duel.kod}`
      : `https://www.jdakimyo.uz/ilova/kurs?duel=${duel.kod}`
  const tgShare = `https://t.me/share/url?url=${encodeURIComponent(ulashUrl)}&text=${encodeURIComponent(
    `JDA Kimyo 1v1 Duelga chiq! Xona kodi: ${duel.kod}`,
  )}`
  const uzoqKutildi = (duel.kutishSoniya || 0) >= 25

  return (
    <div className="rounded-3xl border border-cyan-400/30 bg-[var(--ilova-surface)] p-5 text-center space-y-4">
      <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-cyan-500/20 text-cyan-300 animate-pulse">
        <Ikon nom="chaqmoq" olcham={28} />
      </div>
      <div>
        <h2 className="text-lg font-extrabold text-white">
          {duel.turi === 'navbat' && !uzoqKutildi ? 'Kursdosh qidirilmoqda...' : 'Do‘stingizni duelga chaqiring'}
        </h2>
        <p className="text-xs text-slate-300 mt-1">
          {uzoqKutildi
            ? 'Hozir navbatda bo‘sh kursdosh ko‘rinmadi — kod yoki havolani yuboring.'
            : `${duel.kursNomi} · 5 ta savol · har savolga 45s`}
        </p>
      </div>

      <div className="rounded-2xl border border-[var(--ilova-border)] bg-[var(--ilova-bg)] p-4 space-y-2">
        <div className="text-xs text-slate-400 uppercase tracking-wider font-bold">Duel xona kodi</div>
        <div className="font-mono text-3xl font-extrabold tracking-[0.28em] text-cyan-300">{duel.kod}</div>
        <div className="flex gap-2 pt-1">
          <button
            type="button"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(ulashUrl)
                onToast('Duel havolasi nusxalandi!')
              } catch {}
            }}
            className="min-h-[44px] flex-1 rounded-xl border border-[var(--ilova-border)] bg-white/10 py-2.5 text-xs font-bold text-white"
          >
            Havolani nusxalash
          </button>
          <a
            href={tgShare}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[44px] flex-1 rounded-xl bg-sky-500 py-2.5 text-xs font-bold text-slate-950 inline-flex items-center justify-center gap-1"
          >
            <Ikon nom="telegram" olcham={14} />
            Telegramga ulashish
          </a>
        </div>
      </div>

      <button type="button" onClick={onBekor} className="min-h-[44px] px-4 text-xs font-bold text-rose-300 underline">
        Kutishni bekor qilish
      </button>
    </div>
  )
}

export function IlovaDuelJangEkrani({
  duel,
  aloqaSekin,
  mahalliySoniya,
  vositaOchiq,
  setVositaOchiq,
  taslimModal,
  setTaslimModal,
  javobYubor,
  duelBekor,
}) {
  const men = duel.menBirinchimi ? duel.birinchiUser : duel.ikkinchiUser
  const raqib = duel.menBirinchimi ? duel.ikkinchiUser : duel.birinchiUser
  const menBall = duel.menBirinchimi ? duel.birinchiBall : duel.ikkinchiBall
  const raqibBall = duel.menBirinchimi ? duel.ikkinchiBall : duel.birinchiBall
  const savol = duel.joriySavol

  return (
    <div className="space-y-3.5">
      {aloqaSekin && (
        <div className="rounded-xl border border-amber-400/40 bg-amber-500/15 px-3 py-1.5 text-center text-xs font-semibold text-amber-200">
          Internet sekinlashdi — qayta ulanmoqda...
        </div>
      )}

      <div className="jda-oq-qolsin rounded-[26px] border border-emerald-400/30 bg-gradient-to-br from-[#072721] via-[#0a1d24] to-[#081219] p-4 grid grid-cols-3 items-center gap-2 shadow-lg">
        <div className="min-w-0">
          <div className="text-xs font-extrabold text-emerald-300 truncate">{men?.fullName || men?.username || 'Siz'}</div>
          <div className="text-2xl font-black text-white">{menBall}</div>
          <div className="text-[11px] text-slate-300">{duel.meningJoriyJavobim ? 'Belgilandi ✓' : 'O‘ylamoqda...'}</div>
        </div>

        <div className="text-center">
          <div className="text-[11px] font-bold uppercase text-cyan-200">{duel.joriyIndeks + 1} / {duel.savolSoni}</div>
          <div className={`mt-1 inline-block rounded-2xl px-3.5 py-1 font-mono text-base font-black ${mahalliySoniya <= 10 ? 'bg-rose-500/30 text-rose-200 animate-pulse' : 'bg-white/10 text-white'}`}>
            {mahalliySoniya}s
          </div>
          <div>
            <button
              type="button"
              onClick={() => setVositaOchiq(true)}
              className="mt-1.5 min-h-[38px] rounded-xl border border-cyan-400/35 bg-cyan-500/15 px-3 py-1 text-xs font-bold text-cyan-200"
            >
              Jadval
            </button>
          </div>
        </div>

        <div className="min-w-0 text-right">
          <div className="text-xs font-extrabold text-amber-300 truncate">{raqib?.fullName || raqib?.username || 'Raqib'}</div>
          <div className="text-2xl font-black text-white">{raqibBall}</div>
          <div className="text-[11px] text-amber-300 font-semibold inline-flex items-center justify-end gap-1">
            {duel.raqibJavobBerdi ? <><span>Javob berdi</span><Ikon nom="chaqmoq" olcham={12} /></> : 'O‘ylamoqda...'}
          </div>
        </div>
      </div>

      <div key={duel.joriyIndeks} className="jda-silliq-ekran space-y-3">
        <div className="rounded-2xl border border-[var(--ilova-border)] bg-[var(--ilova-surface)] p-4 space-y-2.5">
          {savol.mavzuNomi && <div className="text-xs font-semibold text-cyan-300">{savol.mavzuNomi}</div>}
          <div className="text-[15px] text-white leading-relaxed"><BoyitilganMatn matn={savol.matn} /></div>
          {savol.rasmUrl && (
            <img src={savol.rasmUrl} alt="Savol rasmi" className="mx-auto max-h-52 rounded-xl border border-[var(--ilova-border)] object-contain" />
          )}
        </div>

        <div className="space-y-2">
          {savol.variantlar.map((v, vIdx) => {
            const harf = String.fromCharCode(65 + vIdx)
            const tanlangan = duel.meningJoriyJavobim === v.id
            return (
              <button
                key={v.id}
                type="button"
                disabled={Boolean(duel.meningJoriyJavobim)}
                onClick={() => javobYubor(v.id)}
                className={`jda-bosish w-full text-left rounded-2xl border p-3.5 min-h-[52px] flex items-start gap-3 ${
                  tanlangan ? 'border-cyan-400 bg-cyan-500/20 text-white' : 'border-[var(--ilova-border)] bg-[var(--ilova-surface)] text-slate-200 disabled:opacity-60'
                }`}
              >
                <span className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-xs font-bold ${tanlangan ? 'bg-cyan-400 text-slate-950' : 'bg-white/10 text-slate-300'}`}>
                  {harf}
                </span>
                <div className="flex-1 min-w-0 text-sm leading-relaxed"><BoyitilganMatn matn={v.matn} /></div>
              </button>
            )
          })}
        </div>
      </div>

      {duel.meningJoriyJavobim && !duel.raqibJavobBerdi && (
        <div className="text-center text-xs text-cyan-200 animate-pulse">
          Javobingiz qabul qilindi — raqib kutilmoqda...
        </div>
      )}

      <div className="text-center pt-1">
        <button type="button" onClick={() => duelBekor(false)} className="min-h-[44px] px-4 text-xs text-slate-400 underline">
          Dueldan chiqish (taslim bo‘lish)
        </button>
      </div>

      {taslimModal && (
        <div role="dialog" aria-modal="true" aria-label="Dueldan chiqish tasdig‘i" onClick={() => setTaslimModal(false)} className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
          <div onClick={(e) => e.stopPropagation()} className="w-full max-w-sm rounded-2xl border border-rose-400/35 bg-[var(--ilova-surface)] p-5 space-y-4 shadow-2xl">
            <div className="space-y-1">
              <h3 className="text-sm font-extrabold text-white">Duelni tark etasizmi?</h3>
              <p className="text-xs text-slate-300 leading-relaxed">Hozir chiqsangiz raqibingizga texnik g‘alaba yoziladi.</p>
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={() => setTaslimModal(false)} className="min-h-[44px] flex-1 rounded-xl border border-[var(--ilova-border)] bg-white/5 py-2.5 text-xs font-bold text-slate-200">
                Qolish
              </button>
              <button type="button" onClick={() => duelBekor(true)} className="min-h-[44px] flex-1 rounded-xl bg-rose-500 py-2.5 text-xs font-extrabold text-white">
                Ha, chiqish
              </button>
            </div>
          </div>
        </div>
      )}

      <IlovaKimyoVositalariModal ochiq={vositaOchiq} onYop={() => setVositaOchiq(false)} />
    </div>
  )
}

export function IlovaDuelNatijaEkrani({ duel, joriyUserId, onQaytaOynash }) {
  const menYutdim = duel.golibUserId === joriyUserId
  const durang = !duel.golibUserId
  const menBall = duel.menBirinchimi ? duel.birinchiBall : duel.ikkinchiBall
  const raqibBall = duel.menBirinchimi ? duel.ikkinchiBall : duel.birinchiBall
  const menSon = duel.menBirinchimi ? duel.birinchiSoniya : duel.ikkinchiSoniya
  const raqibSon = duel.menBirinchimi ? duel.ikkinchiSoniya : duel.birinchiSoniya
  const raqib = duel.menBirinchimi ? duel.ikkinchiUser : duel.birinchiUser

  return (
    <div className="space-y-4">
      <div className={`rounded-3xl border p-5 text-center space-y-3 bg-[var(--ilova-surface)] ${menYutdim ? 'border-emerald-400/40' : durang ? 'border-amber-400/40' : 'border-rose-400/40'}`}>
        <div className="inline-flex items-center justify-center gap-1.5 text-2xl font-extrabold text-white">
          {menYutdim && <Ikon nom="chaqmoq" olcham={22} className="text-emerald-300" />}
          <span>{menYutdim ? 'G‘ALABA!' : durang ? 'DURANG!' : 'MAG‘LUBIYAT'}</span>
        </div>
        <div className="text-3xl font-extrabold text-cyan-300">
          {menBall} <span className="text-slate-400 text-lg">:</span> {raqibBall}
        </div>
        <div className="text-xs text-slate-300">
          Siz: {menSon}s · {raqib?.fullName || raqib?.username || 'Raqib'}: {raqibSon}s
        </div>
        {menYutdim && (
          <div>
            {duel.berilganXp > 0 ? (
              <span className="inline-block rounded-full bg-emerald-500/25 px-3.5 py-1 text-xs font-extrabold text-emerald-200">
                +{duel.berilganXp} XP qo‘shildi!
              </span>
            ) : (
              <span className="text-xs text-amber-200">Kunlik XP limiti to‘lgan — g‘alaba tarixga yozildi.</span>
            )}
          </div>
        )}
        <button
          type="button"
          onClick={onQaytaOynash}
          className="jda-bosish jda-oq-qolsin w-full min-h-[46px] rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-500 py-3 text-xs font-extrabold text-white shadow"
        >
          Yana duel o‘ynash
        </button>
      </div>

      {duel.tahlil?.length > 0 && (
        <div className="space-y-2.5">
          <div className="text-xs font-bold text-slate-300">Savollar tahlili</div>
          {duel.tahlil.map((t) => {
            const meningTanlov = duel.menBirinchimi ? t.birinchiTanlov : t.ikkinchiTanlov
            const togri = meningTanlov === t.togriId
            return (
              <div key={t.tartib} className={`rounded-2xl border p-3.5 space-y-2 text-xs ${togri ? 'border-emerald-500/30 bg-emerald-500/5' : 'border-rose-500/30 bg-rose-500/5'}`}>
                <div className="flex justify-between font-bold">
                  <span className="text-slate-300">{t.tartib}-savol</span>
                  <span className={togri ? 'text-emerald-300' : 'text-rose-300'}>{togri ? 'To‘g‘ri ✓' : 'Xato ✗'}</span>
                </div>
                <div className="text-white text-sm"><BoyitilganMatn matn={t.matn} /></div>
                {t.izoh && <div className="rounded-xl bg-white/5 px-3 py-2 text-cyan-100"><BoyitilganMatn matn={t.izoh} /></div>}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
