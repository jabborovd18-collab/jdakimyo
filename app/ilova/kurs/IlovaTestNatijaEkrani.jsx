'use client'

import { useEffect, useMemo, useState } from 'react'
import BoyitilganMatn from '@/components/BoyitilganMatn'
import Ikon from '@/components/Ikon'
import s from './IlovaTestShishasi.module.css'

const DARAJA_RASMLAR = {
  alo: { src: '/ilova/kurs/rasmlar/test-natija-alo.webp', w: 301, h: 440 },
  orta: { src: '/ilova/kurs/rasmlar/test-natija-orta.webp', w: 346, h: 424 },
  past: { src: '/ilova/kurs/rasmlar/test-natija-past.webp', w: 402, h: 440 },
}

export default function IlovaTestNatijaEkrani({
  test,
  natija,
  saqlanganlar,
  savolSaqla,
  onOrqaga,
  onQaytaYech,
}) {
  const baho = natija.baho || {}
  const reyting = natija.reyting || {}
  const [filtr, setFiltr] = useState('hammasi')
  const [sakrashNishon, setSakrashNishon] = useState(null)

  useEffect(() => {
    if (!sakrashNishon) return undefined
    const raf = window.requestAnimationFrame(() => {
      document.getElementById(sakrashNishon.elId)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      setSakrashNishon(null)
    })
    return () => window.cancelAnimationFrame(raf)
  }, [sakrashNishon, filtr])

  const tahlil = useMemo(() => (Array.isArray(baho.tahlil) ? baho.tahlil : []), [baho.tahlil])
  const togriSoni = useMemo(() => tahlil.filter((i) => i.togri).length, [tahlil])
  const xatoSoni = tahlil.length - togriSoni
  const korsatiladigan = useMemo(() => {
    if (filtr === 'togri') return tahlil.filter((i) => i.togri)
    if (filtr === 'xato') return tahlil.filter((i) => !i.togri)
    return tahlil
  }, [tahlil, filtr])

  const foiz = Math.max(0, Math.min(100, Number(baho.foiz) || 0))
  const daraja = foiz >= 80 ? 'alo' : foiz >= 50 ? 'orta' : 'past'
  const hukm =
    foiz >= 90
      ? 'Ajoyib natija!'
      : foiz >= 80
        ? 'Mavzu o‘zlashtirildi'
        : foiz >= 60
          ? 'Yaxshi urinish'
          : 'Qayta urinib ko‘ring'

  const jamiSavollar = Number(baho.jamiSavollar) || tahlil.length || 0
  const ball = Number(baho.ball) || 0
  const xatoJami = Math.max(0, jamiSavollar - ball)

  const savolgaSakragich = (id) => {
    setFiltr('hammasi')
    setSakrashNishon({ elId: `jda-tahlil-${id}`, ts: Date.now() })
  }

  const xatolargaSakragich = () => {
    setFiltr('xato')
    setSakrashNishon({ elId: 'jda-tahlil-bolimi', ts: Date.now() })
  }

  const darajaRasm = DARAJA_RASMLAR[daraja]

  const [qaytaYuklanmoqda, setQaytaYuklanmoqda] = useState(false)
  const qaytaBosildi = async () => {
    if (!onQaytaYech || qaytaYuklanmoqda) return
    setQaytaYuklanmoqda(true)
    try {
      await onQaytaYech()
    } finally {
      setQaytaYuklanmoqda(false)
    }
  }

  return (
    <div className={`${s.qobiq} ${s.natijaQobiq}`}>
      {/* 1. Yuqori boshqaruv */}
      <div className={s.natijaTop}>
        <button type="button" onClick={onOrqaga} className={s.orqagaPill}>
          <Ikon nom="chap" olcham={15} />
          <span>Testlar</span>
        </button>
        {reyting.joriyOrin ? (
          <span className={s.orinBadge}>
            <Ikon nom="orin" olcham={14} />
            <span>#{reyting.joriyOrin.orin} o‘rin</span>
          </span>
        ) : test.mavzuNomi ? (
          <span className="text-xs font-bold text-[var(--ilova-muted)] truncate">{test.mavzuNomi}</span>
        ) : null}
      </div>

      {/* 2. Flagship 3D Zumrad Glass Natija Sahnasi (3D generatsion kubok/qalqon/qum-soat bilan) */}
      <section className={s.natijaSahna} data-daraja={daraja}>
        <div className={s.natijaHeroTop}>
          <div className={s.natijaSarlavhaQuti}>
            <span className={s.natijaTestNom}>{test.nomi}</span>
            <h1 className={s.natijaHukm}>{hukm}</h1>
            <div className={s.natijaBallSatr}>
              <span className={s.natijaFoizKatta}>{foiz}%</span>
              <span className={s.natijaBallKichik}>
                {ball} / {jamiSavollar}
              </span>
            </div>
            <div className={s.natijaChiziq} aria-hidden="true">
              <i style={{ width: `${foiz}%` }} />
            </div>
          </div>

          <div className={s.natijaArt} aria-hidden="true">
            <img src={darajaRasm.src} width={darajaRasm.w} height={darajaRasm.h} decoding="async" alt="" />
          </div>
        </div>

        {/* Simmetrik 3 ustunli metrika satri */}
        <div className={s.metrikaGrid}>
          <div className={s.metrikaItem}>
            <span className={`${s.metrikaSon} text-emerald-300`}>{ball}</span>
            <span className={s.metrikaNom}>To‘g‘ri</span>
          </div>
          <div className={s.metrikaItem}>
            <span className={`${s.metrikaSon} text-rose-300`}>{xatoJami}</span>
            <span className={s.metrikaNom}>Xato</span>
          </div>
          <div className={s.metrikaItem}>
            <span className={`${s.metrikaSon} ${natija.berilganXp > 0 ? 'text-amber-300' : ''}`}>
              {natija.berilganXp > 0 ? `+${natija.berilganXp}` : '0'}
            </span>
            <span className={s.metrikaNom}>
              {natija.berilganXp > 0 && natija.xpTuri === 'ozlashtirish' ? 'Bonus XP' : 'XP'}
            </span>
          </div>
        </div>

        {natija.berilganXp === 0 && (
          <p className={s.xpEslatma}>Bu urinish uchun XP berilmadi.</p>
        )}

        {/* Harakat tugmalari */}
        <div className={s.natijaAmallar}>
          {onQaytaYech && (
            <button type="button" disabled={qaytaYuklanmoqda} onClick={qaytaBosildi} className={s.ctaAsosiy}>
              <Ikon nom="qayta" olcham={16} />
              <span>
                {qaytaYuklanmoqda
                  ? 'Yuklanmoqda…'
                  : `Qayta yechish${baho.kalitYopiq ? ` (${baho.joriyKetmaKet || 0}/${baho.kerakliKetmaKet || 3})` : ''}`}
              </span>
            </button>
          )}
          {!baho.kalitYopiq && xatoSoni > 0 ? (
            <button
              type="button"
              onClick={xatolargaSakragich}
              className={`${s.ctaYordamchi} ${!onQaytaYech ? s.ctaYordamchiToliq : ''}`}
            >
              <span>Xatolar ({xatoSoni})</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onOrqaga}
              className={`${s.ctaYordamchi} ${!onQaytaYech ? s.ctaYordamchiToliq : ''}`}
            >
              <span>Testlarga</span>
            </button>
          )}
        </div>
      </section>

      {/* 3. Yagona birlashtirilgan Tahlil boshqaruvi + Savollar xaritasi */}
      {!baho.kalitYopiq && tahlil.length > 0 && (
        <section id="jda-tahlil-bolimi" className={s.tahlilPanel} aria-label="Javoblar tahlili boshqaruvi">
          <div className={s.tahlilSarlavha}>
            <h2>Javoblar tahlili</h2>
            {xatoSoni === 0 ? (
              <span className="text-xs font-extrabold text-emerald-300">Barchasi to‘g‘ri ✓</span>
            ) : (
              <span className="text-xs font-bold text-[var(--ilova-muted)]">
                {togriSoni}/{tahlil.length} to‘g‘ri
              </span>
            )}
          </div>

          <div className={s.tahlilFiltrBar} role="group" aria-label="Tahlil filtri">
            <button
              type="button"
              aria-pressed={filtr === 'hammasi'}
              onClick={() => setFiltr('hammasi')}
              className={`${s.tahlilFiltrBtn} ${filtr === 'hammasi' ? s.tahlilFiltrFaol : ''}`}
            >
              Hammasi ({tahlil.length})
            </button>
            <button
              type="button"
              aria-pressed={filtr === 'xato'}
              onClick={() => setFiltr('xato')}
              className={`${s.tahlilFiltrBtn} ${filtr === 'xato' ? s.tahlilFiltrFaol : ''}`}
            >
              Xatolar ({xatoSoni})
            </button>
            <button
              type="button"
              aria-pressed={filtr === 'togri'}
              onClick={() => setFiltr('togri')}
              className={`${s.tahlilFiltrBtn} ${filtr === 'togri' ? s.tahlilFiltrFaol : ''}`}
            >
              To‘g‘ri ({togriSoni})
            </button>
          </div>

          <div className={s.xaritaQator} aria-label="Savollar natija xaritasi">
            {tahlil.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => savolgaSakragich(item.id)}
                className={`${s.xaritaNuqta} ${item.togri ? s.xaritaTogri : s.xaritaXato}`}
                aria-label={`${item.tartib}-savol, ${item.togri ? 'to‘g‘ri' : 'xato'}`}
              >
                <span>{item.tartib}</span>
                <span>{item.togri ? '✓' : '✗'}</span>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* 4. Kalit yopiq yoki Tahlil kartalari */}
      {baho.kalitYopiq ? (
        <div className={s.kalitYopiqKarta}>
          <span className={s.kartaIkon}>
            <Ikon nom="qulf" olcham={20} className="text-amber-300" />
          </span>
          <div className="text-base font-extrabold">
            Kalitlar hozircha yopiq ({baho.joriyKetmaKet || 0} / {baho.kerakliKetmaKet || 3})
          </div>
          <div className={s.qadamNuqtalar} aria-hidden="true">
            {Array.from({ length: baho.kerakliKetmaKet || 3 }).map((_, idx) => (
              <span
                key={idx}
                className={`${s.qadamNuqta} ${idx < (baho.joriyKetmaKet || 0) ? s.qadamNuqtaFaol : ''}`}
              />
            ))}
          </div>
          <p className="text-xs text-[var(--ilova-muted)] leading-relaxed max-w-md">
            {(typeof baho.kalitMaslahat === 'string' ? baho.kalitMaslahat : baho.kalitMaslahat?.xabar) ||
              `To‘g‘ri javoblarni ochish uchun testni ketma-ket ${baho.kerakliKetmaKet || 3} marta ${baho.otishFoiz || 80}%+ bilan topshiring.`}
          </p>
          {Array.isArray(baho.kalitMaslahat?.xatoRaqamlar) && baho.kalitMaslahat.xatoRaqamlar.length > 0 && (
            <div className="flex flex-wrap justify-center gap-1.5 pt-1">
              {baho.kalitMaslahat.xatoRaqamlar.map((raqam) => (
                <span key={raqam} className={`${s.xaritaNuqta} ${s.xaritaXato}`}>
                  #{raqam}
                </span>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {korsatiladigan.map((item) => {
            const saqlangan = saqlanganlar.has(`${test.id}:${item.id}`)
            return (
              <article
                id={`jda-tahlil-${item.id}`}
                key={item.id}
                className={`${s.tahlilKarta} ${item.togri ? s.tahlilKartaTogri : s.tahlilKartaXato}`}
              >
                <div className={s.tahlilKartaBosh}>
                  <span className={s.savolRaqam}>{item.tartib}-savol</span>
                  <div className="flex items-center gap-2">
                    <span className={`${s.holatBadge} ${item.togri ? s.badgeTogri : s.badgeXato}`}>
                      {item.togri ? 'To‘g‘ri ✓' : item.tanlanganId ? 'Xato ✗' : 'Belgilanmagan'}
                    </span>
                    <button
                      type="button"
                      onClick={() => savolSaqla(item.id)}
                      className={`${s.saqlaIkonBtn} ${saqlangan ? s.saqlaIkonFaol : ''}`}
                      title={saqlangan ? 'Saqlangan' : 'Savolni saqlash'}
                      aria-label={saqlangan ? 'Saqlanganlardan olib tashlash' : 'Savolni saqlash'}
                    >
                      <Ikon nom="saqlash" olcham={16} />
                    </button>
                  </div>
                </div>

                <div className={s.tahlilSavolMatn}>
                  <BoyitilganMatn matn={item.matn} />
                </div>

                {item.rasmUrl && (
                  <img
                    src={item.rasmUrl}
                    alt="Savol rasmi"
                    onError={(e) => { e.currentTarget.style.display = 'none' }}
                    className="max-h-48 rounded-xl border border-[var(--ilova-border)] bg-[#f4faf8] p-1.5 object-contain"
                  />
                )}

                <div className="space-y-2">
                  {item.variantlar.map((v, vIdx) => {
                    const buTogri = v.id === item.togriId
                    const buTanlangan = v.id === item.tanlanganId
                    const harf = String.fromCharCode(65 + vIdx)
                    return (
                      <div
                        key={v.id}
                        className={`${s.tahlilVariant} ${
                          buTogri
                            ? s.tahlilVariantTogri
                            : buTanlangan
                              ? s.tahlilVariantXato
                              : s.tahlilVariantXira
                        }`}
                      >
                        <span className={s.variantHarf}>{harf}</span>
                        <div className="flex-1 min-w-0">
                          {v.rasmUrl && (
                            <img
                              src={v.rasmUrl}
                              alt={`${harf} variant rasmi`}
                              onError={(e) => { e.currentTarget.style.display = 'none' }}
                              className="mb-1.5 max-h-36 max-w-full rounded-lg bg-white object-contain p-1.5"
                            />
                          )}
                          <BoyitilganMatn matn={v.matn} />
                        </div>
                        {buTogri && (
                          <span className={`${s.variantTag} text-emerald-300`}>
                            {buTanlangan ? 'To‘g‘ri ✓' : 'Kalit ✓'}
                          </span>
                        )}
                        {buTanlangan && !buTogri && (
                          <span className={`${s.variantTag} text-rose-300`}>Sizning javob</span>
                        )}
                      </div>
                    )
                  })}
                </div>

                {item.izoh && (
                  <div className={s.izohQuti}>
                    <div>
                      <strong>Yechim: </strong>
                      <BoyitilganMatn matn={item.izoh} />
                    </div>
                  </div>
                )}
              </article>
            )
          })}
        </div>
      )}
    </div>
  )
}
