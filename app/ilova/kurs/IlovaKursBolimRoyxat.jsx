'use client'

import Ikon from '@/components/Ikon'
import KimyoIkon from '@/components/ilova/KimyoIkonlar'

export function IlovaQuizBolimRoyxati({
  testlar = [],
  bolimKursFiltr,
  setBolimKursFiltr,
  onOrqaga,
  onTestOch,
}) {
  const ochiqTestlar = (Array.isArray(testlar) ? testlar : []).filter((t) => !t.darsQulflangan)
  const kursMap = new Map()
  for (const t of ochiqTestlar) {
    if (t.kursId && !kursMap.has(t.kursId)) {
      kursMap.set(t.kursId, t.kurs?.nomi || 'Kurs')
    }
  }
  const kursOpsiyalar = [...kursMap.entries()]
  const korinadigan = bolimKursFiltr ? ochiqTestlar.filter((t) => t.kursId === bolimKursFiltr) : ochiqTestlar

  return (
    <div className="jda-silliq-ekran space-y-3">
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onOrqaga}
          className="jda-bosish min-h-[44px] inline-flex items-center gap-1.5 rounded-xl border border-[var(--ilova-border)] bg-white/5 px-3.5 py-2 text-xs font-bold text-slate-200"
        >
          <Ikon nom="chap" olcham={14} /> Orqaga
        </button>
        <div className="text-right min-w-0">
          <h2 className="text-sm font-extrabold text-white truncate">Quiz testlar</h2>
          <div className="text-xs text-sky-300">Ochiq mavzular · {ochiqTestlar.length} ta</div>
        </div>
      </div>

      {kursOpsiyalar.length > 1 && (
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          <button
            type="button"
            onClick={() => setBolimKursFiltr('')}
            className={`jda-bosish min-h-[44px] shrink-0 rounded-full px-3.5 py-1.5 text-xs font-bold ${
              !bolimKursFiltr ? 'bg-[var(--ilova-accent)] text-slate-950' : 'border border-[var(--ilova-border)] bg-white/5 text-slate-300'
            }`}
          >
            Barchasi ({ochiqTestlar.length})
          </button>
          {kursOpsiyalar.map(([kId, kNom]) => (
            <button
              key={kId}
              type="button"
              onClick={() => setBolimKursFiltr(kId)}
              className={`jda-bosish min-h-[44px] shrink-0 rounded-full px-3.5 py-1.5 text-xs font-bold ${
                bolimKursFiltr === kId ? 'bg-[var(--ilova-accent)] text-slate-950' : 'border border-[var(--ilova-border)] bg-white/5 text-slate-300'
              }`}
            >
              {kNom}
            </button>
          ))}
        </div>
      )}

      {korinadigan.length === 0 ? (
        <div className="rounded-2xl border border-[var(--ilova-border)] bg-[var(--ilova-surface)] py-10 px-4 text-center space-y-1.5">
          <div className="text-xs font-bold text-slate-200">Hozircha ochiq mavzu testlari yo‘q</div>
          <p className="text-xs text-[var(--ilova-muted)]">Darslarni ochganingiz sari ularning testlari shu yerda chiqadi.</p>
        </div>
      ) : (
        <div className="space-y-2">
          {korinadigan.map((t) => {
            const oz = t.ozlashtirish || {}
            const urinilgan = (t.urinishSoni || 0) > 0
            const vaqtYopiq = Boolean(t.haqiqiyHolat && t.haqiqiyHolat.ochiq === false)
            const bosqich1Qulf = Boolean(t.videoQulflangan || t.pdfQulflangan || vaqtYopiq)
            const qulfMatn = t.videoQulflangan
              ? 'Avval dars videosini yakunlang'
              : t.pdfQulflangan
                ? 'Avval PDF qo‘llanmani o‘qing'
                : t.haqiqiyHolat?.holat === 'kutilmoqda'
                  ? 'Ochilish vaqti kutilmoqda'
                  : 'Test hozircha yopiq'
            return (
              <button
                key={t.id}
                type="button"
                disabled={bosqich1Qulf}
                onClick={() => onTestOch?.(t.id)}
                className={`jda-bosish min-h-[56px] w-full rounded-2xl border px-3.5 py-3 flex items-center justify-between gap-2.5 text-left ${
                  bosqich1Qulf
                    ? 'border-[var(--ilova-border)] bg-[var(--ilova-bg)]/70 opacity-60 cursor-not-allowed'
                    : oz.ozlashtirildi
                      ? 'border-emerald-400/35 bg-[var(--ilova-surface)]'
                      : 'border-[var(--ilova-border)] bg-[var(--ilova-surface)]'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                      bosqich1Qulf ? 'bg-white/10 text-slate-400' : oz.ozlashtirildi ? 'bg-emerald-500/20 text-emerald-300' : 'bg-sky-500/20 text-sky-300'
                    }`}
                  >
                    <KimyoIkon nom="atom" olcham={18} />
                  </span>
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-cyan-300 truncate">{t.kurs?.nomi || 'Kurs'}</div>
                    <div className="text-xs font-extrabold text-white truncate">{t.nomi}</div>
                    <div className="text-xs text-[var(--ilova-muted)] truncate mt-0.5">
                      {bosqich1Qulf
                        ? qulfMatn
                        : urinilgan
                          ? t.kalitYopiq
                            ? `Eng yaxshi: ${oz.engYaxshiFoiz ?? 0}% · ${t.joriyKetmaKet || 0}/${t.kerakliKetmaKet || 3}`
                            : `✓ O‘zlashtirildi · ${oz.engYaxshiFoiz ?? 0}%`
                          : `${t.savollarSoni} savol${t.vaqtDaqiqa ? ` · ${t.vaqtDaqiqa} daqiqa` : ""}`}
                    </div>
                  </div>
                </div>
                <span
                  className={`shrink-0 rounded-xl px-2.5 py-1.5 text-xs font-extrabold ${
                    bosqich1Qulf
                      ? 'bg-white/10 text-slate-400'
                      : urinilgan
                        ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-400/35'
                        : 'bg-[var(--ilova-accent)] text-slate-950'
                  }`}
                >
                  {bosqich1Qulf
                    ? t.haqiqiyHolat?.holat === 'kutilmoqda' && !t.videoQulflangan && !t.pdfQulflangan
                      ? 'Kutilmoqda'
                      : 'Yopiq'
                    : urinilgan
                      ? 'Qayta'
                      : 'Yechish →'}
                </span>
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}

export function IlovaMasalaBolimRoyxati({
  faolKursId,
  darsZanjirlari = {},
  masalaToplamlar = [],
  bolimKursFiltr,
  setBolimKursFiltr,
  onOrqaga,
  onMasalaOch,
}) {
  const toplamById = new Map((Array.isArray(masalaToplamlar) ? masalaToplamlar : []).map((m) => [m.id, m]))
  const ochiqMasalalar = []
  const korilganIds = new Set()

  for (const [kId, zanjir] of Object.entries(darsZanjirlari || {})) {
    if (!Array.isArray(zanjir)) continue
    for (const dars of zanjir) {
      if (!dars?.ochiq || !Array.isArray(dars.masalalar)) continue
      for (const m of dars.masalalar) {
        if (!m?.id || korilganIds.has(m.id)) continue
        korilganIds.add(m.id)
        const toliq = toplamById.get(m.id)
        ochiqMasalalar.push({
          id: m.id,
          kursId: toliq?.kursId || kId,
          kursNomi: toliq?.kursNomi || toliq?.kurs?.nomi || 'Kurs',
          raqamBelgi: dars.raqamBelgi || (dars.darsRaqam > 0 ? `${dars.darsRaqam}+` : '★'),
          nomi: m.nomi || toliq?.nomi || 'Masala to‘plami',
          masalaSoni: m.masalaSoni || toliq?.masalaSoni || 30,
          yashilMin: m.yashilMin ?? toliq?.yashilMin ?? 26,
          yashilSoni: m.yashilSoni ?? toliq?.topshiriq?.yashilSoni ?? 0,
          tugallandi: Boolean(m.tugallandi || toliq?.topshiriq?.otdi),
          tekshirilgan: toliq?.topshiriq?.holat === 'tekshirildi',
          tekshirilmoqda: toliq?.topshiriq?.holat === 'tekshirilmoqda',
          bosqich1Qulf: Boolean(dars.bosqich1 && !dars.bosqich1.tugadi && m.majburiy),
        })
      }
    }
  }

  for (const m of Array.isArray(masalaToplamlar) ? masalaToplamlar : []) {
    if (m.kursId === faolKursId && !korilganIds.has(m.id)) {
      korilganIds.add(m.id)
      ochiqMasalalar.push({
        id: m.id,
        kursId: m.kursId,
        kursNomi: m.kursNomi || m.kurs?.nomi || 'Masala darslari',
        raqamBelgi: m.darsRaqam > 0 ? `${m.darsRaqam}+` : '★',
        nomi: m.nomi,
        masalaSoni: m.masalaSoni || 30,
        yashilMin: m.yashilMin ?? 26,
        yashilSoni: m.topshiriq?.yashilSoni ?? 0,
        tugallandi: Boolean(m.topshiriq?.otdi),
        tekshirilgan: m.topshiriq?.holat === 'tekshirildi',
        tekshirilmoqda: m.topshiriq?.holat === 'tekshirilmoqda',
      })
    }
  }

  const kursMap = new Map()
  for (const m of ochiqMasalalar) {
    if (m.kursId && !kursMap.has(m.kursId)) kursMap.set(m.kursId, m.kursNomi)
  }
  const kursOpsiyalar = [...kursMap.entries()]
  const korinadigan = bolimKursFiltr ? ochiqMasalalar.filter((m) => m.kursId === bolimKursFiltr) : ochiqMasalalar

  return (
    <div className="jda-silliq-ekran space-y-3">
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onOrqaga}
          className="jda-bosish min-h-[44px] inline-flex items-center gap-1.5 rounded-xl border border-[var(--ilova-border)] bg-white/5 px-3.5 py-2 text-xs font-bold text-slate-200"
        >
          <Ikon nom="chap" olcham={14} /> Orqaga
        </button>
        <div className="text-right min-w-0">
          <h2 className="text-sm font-extrabold text-white truncate">Masala darslari</h2>
          <div className="text-xs text-amber-300">Ochiq to‘plamlar · {ochiqMasalalar.length} ta</div>
        </div>
      </div>

      {kursOpsiyalar.length > 1 && (
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          <button
            type="button"
            onClick={() => setBolimKursFiltr('')}
            className={`jda-bosish min-h-[44px] shrink-0 rounded-full px-3.5 py-1.5 text-xs font-bold ${
              !bolimKursFiltr ? 'bg-amber-400 text-slate-950' : 'border border-[var(--ilova-border)] bg-white/5 text-slate-300'
            }`}
          >
            Barchasi ({ochiqMasalalar.length})
          </button>
          {kursOpsiyalar.map(([kId, kNom]) => (
            <button
              key={kId}
              type="button"
              onClick={() => setBolimKursFiltr(kId)}
              className={`jda-bosish min-h-[44px] shrink-0 rounded-full px-3.5 py-1.5 text-xs font-bold ${
                bolimKursFiltr === kId ? 'bg-amber-400 text-slate-950' : 'border border-[var(--ilova-border)] bg-white/5 text-slate-300'
              }`}
            >
              {kNom}
            </button>
          ))}
        </div>
      )}

      {korinadigan.length === 0 ? (
        <div className="rounded-2xl border border-[var(--ilova-border)] bg-[var(--ilova-surface)] py-10 px-4 text-center space-y-1.5">
          <div className="text-xs font-bold text-slate-200">Hozircha ochiq masala darslari yo‘q</div>
          <p className="text-xs text-[var(--ilova-muted)]">Kurs yo‘lagida masala bosqichiga yetgach shu yerda ochiladi.</p>
        </div>
      ) : (
        <div className="space-y-2">
          {korinadigan.map((m) => (
            <button
              key={m.id}
              type="button"
              disabled={m.bosqich1Qulf}
              onClick={() => onMasalaOch?.(m.id)}
              className={`jda-bosish min-h-[56px] w-full rounded-2xl border px-3.5 py-3 flex items-center justify-between gap-2.5 text-left ${
                m.bosqich1Qulf
                  ? 'border-[var(--ilova-border)] bg-[var(--ilova-bg)]/70 opacity-60 cursor-not-allowed'
                  : m.tugallandi
                    ? 'border-emerald-400/35 bg-[var(--ilova-surface)]'
                    : 'border-amber-400/35 bg-[var(--ilova-surface)]'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span
                  className={`flex h-10 min-w-[40px] px-1.5 shrink-0 flex-col items-center justify-center rounded-xl text-xs font-black ${
                    m.bosqich1Qulf
                      ? 'bg-white/10 text-slate-400'
                      : m.tugallandi
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : 'bg-amber-500/20 text-amber-300'
                  }`}
                >
                  {m.bosqich1Qulf ? <Ikon nom="qulf" olcham={14} /> : m.raqamBelgi}
                </span>
                <div className="min-w-0">
                  <div className="text-xs font-bold text-amber-300 truncate">{m.kursNomi}</div>
                  <div className="text-xs font-extrabold text-white truncate">{m.nomi}</div>
                  <div className="text-xs text-[var(--ilova-muted)] mt-0.5">
                    {m.bosqich1Qulf
                      ? 'Avval video va PDF ni yakunlang'
                      : m.tekshirilmoqda
                        ? 'Daftaringiz tekshirilmoqda…'
                        : `${m.yashilSoni}/${m.masalaSoni} to‘g‘ri · kamida ${m.yashilMin} ta kerak`}
                  </div>
                </div>
              </div>
              <span
                className={`shrink-0 rounded-xl px-2.5 py-1.5 text-xs font-extrabold ${
                  m.bosqich1Qulf
                    ? 'bg-white/10 text-slate-400'
                    : m.tekshirilmoqda
                      ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-400/35'
                      : m.tugallandi
                        ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-400/35'
                        : 'bg-amber-400 text-slate-950'
                }`}
              >
                {m.bosqich1Qulf ? 'Yopiq' : m.tekshirilmoqda ? 'Tekshirilmoqda' : m.tugallandi || m.tekshirilgan ? 'Qayta' : 'Ochish →'}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
