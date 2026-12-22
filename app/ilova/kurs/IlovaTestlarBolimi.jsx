'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { FAQAT_BEPUL } from './ilovaBepulBosqich'
import s from './IlovaTestShishasi.module.css'
import Ikon from '@/components/Ikon'
import KimyoIkon from '@/components/ilova/KimyoIkonlar'
import { sanaVaqt } from '@/lib/sana'

const FILTRLAR = [
  { id: 'hammasi', nom: 'Hammasi' },
  { id: 'ochiq', nom: 'Ochiq' },
  { id: 'ozlashtirilgan', nom: 'Tayyor' },
  { id: 'qizil', nom: 'Takrorlash' },
]

const SINF_BENTO_META = {
  '7': {
    izoh: 'Atom va asoslar',
    rasm: '/ilova/kurs/rasmlar/test-sinf-7.webp',
    w: 384,
    h: 439,
    rang: '#24ecc0',
  },
  '8': {
    izoh: 'Anorganik kimyo',
    rasm: '/ilova/kurs/rasmlar/test-sinf-8.webp',
    w: 344,
    h: 440,
    rang: '#22d3ee',
  },
  '9': {
    izoh: 'Eritma va metallar',
    rasm: '/ilova/kurs/rasmlar/test-sinf-9.webp',
    w: 401,
    h: 440,
    rang: '#a78bfa',
  },
  '10': {
    izoh: 'Organik kimyo',
    rasm: '/ilova/kurs/rasmlar/test-sinf-10.webp',
    w: 440,
    h: 399,
    rang: '#fbbf24',
  },
}

// Test ochilib-yopilganda tanlangan sinf, savol soni va oynani yo‘qotmaslik uchun foydalanuvchi kesimida xotira
const TEST_OYNA_XOTIRA = new Map()

function raqamFormatla(n) {
  return String(Math.max(0, Math.round(Number(n) || 0))).replace(/\B(?=(\d{3})+(?!\d))/g, ' ')
}

export default function IlovaTestlarBolimi({
  holat,
  boshlangichTur,
  kursFiltr,
  setKursFiltr,
  registerBackInterceptor,
  onTestOch,
  onTabTanla,
  onVideoOch,
  onQollanmaOch,
}) {
  const xotiraKalit = String(holat.user?.id || holat.user?.userId || 'mehmon')
  const saqlanganHolat = TEST_OYNA_XOTIRA.get(xotiraKalit) || null

  const faolSorov = useRef(false)
  const [xato, setXato] = useState(null)
  const [ochilmoqda, setOchilmoqda] = useState(null)
  const [tanlanganSoni, setTanlanganSoni] = useState(() => saqlanganHolat?.tanlanganSoni || 10)
  const [korinish, setKorinish] = useState(() => {
    if (kursFiltr || boshlangichTur) return 'ishchi'
    return saqlanganHolat?.korinish === 'ishchi' ? 'ishchi' : 'bosh'
  }) // 'bosh' | 'ishchi'
  const qaytaTugma = useRef(null)

  useEffect(() => {
    if (kursFiltr || boshlangichTur) setKorinish('ishchi')
  }, [kursFiltr, boshlangichTur])

  useEffect(() => {
    if (xato) qaytaTugma.current?.scrollIntoView({ block: 'nearest', behavior: 'instant' })
  }, [xato])

  // Ishchi oynadan telefon/brauzer Back tugmasi bosilsa, Test bosh oynasiga qaytish
  useEffect(() => {
    if (!registerBackInterceptor || korinish !== 'ishchi') return undefined
    return registerBackInterceptor(() => {
      setKorinish('bosh')
      setXato(null)
      if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'instant' })
      return true
    })
  }, [registerBackInterceptor, korinish])

  async function testOch(id, urinishId, savolSoni = null) {
    if (faolSorov.current) return
    faolSorov.current = true
    setOchilmoqda(id)
    try {
      setXato(null)
      const matn = await onTestOch(id, urinishId, savolSoni)
      if (matn) setXato({ id, matn })
    } finally {
      faolSorov.current = false
      setOchilmoqda(null)
    }
  }

  const [tanlanganFiltr, setHolatFiltr] = useState(() => saqlanganHolat?.tanlanganFiltr || 'hammasi')

  const abituriyentBor = useMemo(
    () => (holat.testlar || []).some((t) => t.testTuri === 'abituriyent'),
    [holat.testlar],
  )
  const kursTestlarBor = useMemo(
    () => !FAQAT_BEPUL && (holat.testlar || []).some((t) => (t.testTuri || 'kurs') === 'kurs'),
    [holat.testlar],
  )

  const [tur, setTur] = useState(() => {
    const testlar = holat.testlar || []
    if (boshlangichTur && (boshlangichTur !== 'abituriyent' || testlar.some((t) => t.testTuri === 'abituriyent'))) {
      return boshlangichTur
    }
    if (saqlanganHolat?.tur) return saqlanganHolat.tur
    if (!FAQAT_BEPUL && holat.obunaliRuxsat) return 'kurs'
    return !testlar.some((t) => t.testTuri === 'sinf') && testlar.some((t) => t.testTuri === 'abituriyent')
      ? 'abituriyent'
      : 'sinf'
  })

  const turlar = { sinf: 'Sinf testlari' }
  if (abituriyentBor) turlar.abituriyent = 'Abituriyent'
  if (!FAQAT_BEPUL) turlar.kurs = 'Kurs testlari'
  const faolTur = turlar[tur] ? tur : 'sinf'

  const [sinf, setSinf] = useState(() => saqlanganHolat?.sinf || '')

  useEffect(() => {
    TEST_OYNA_XOTIRA.set(xotiraKalit, {
      korinish,
      tur: faolTur,
      sinf,
      tanlanganSoni,
      tanlanganFiltr,
    })
  }, [xotiraKalit, korinish, faolTur, sinf, tanlanganSoni, tanlanganFiltr])
  const sinflar = useMemo(
    () =>
      Array.from(
        new Set(
          (holat.testlar || [])
            .filter((t) => t.testTuri === 'sinf' && t.sinf)
            .map((t) => String(t.sinf)),
        ),
      ).sort((a, b) => Number(a) - Number(b)),
    [holat.testlar],
  )

  // Test Bosh Oynasi uchun umumiy ko‘rsatkichlar
  const hubStat = useMemo(() => {
    const barcha = holat.testlar || []
    const sinfTestlar = barcha.filter((t) => t.testTuri === 'sinf')
    const abitTestlar = barcha.filter((t) => t.testTuri === 'abituriyent')
    const kurslar = !FAQAT_BEPUL ? barcha.filter((t) => (t.testTuri || 'kurs') === 'kurs') : []

    let sinfOzlash = 0
    let sinfQizil = 0
    let sinfBaza = 0
    for (const t of sinfTestlar) {
      if (t.ozlashtirish?.ozlashtirildi) sinfOzlash += 1
      if (t.ozlashtirish?.qizil) sinfQizil += 1
      sinfBaza += Number(t.bankSavollarSoni) || Number(t.savollarSoni) || 0
    }

    const sinfKartalar = sinflar.map((raqam) => {
      const ro = sinfTestlar.filter((t) => String(t.sinf) === raqam)
      const ozlash = ro.filter((t) => t.ozlashtirish?.ozlashtirildi).length
      const foiz = ro.length > 0 ? Math.round((ozlash / ro.length) * 100) : 0
      const meta = SINF_BENTO_META[raqam] || {
        izoh: `${raqam}-sinf mavzulari`,
        rasm: '/ilova/kurs/rasmlar/test-hub-sinf.webp',
        w: 363,
        h: 404,
        rang: '#24ecc0',
      }
      return { raqam, jami: ro.length, ozlash, foiz, ...meta }
    })

    const jarayondaTest = barcha.find(
      (t) =>
        (t.testTuri === 'sinf' || t.testTuri === 'abituriyent' || (!FAQAT_BEPUL && (t.testTuri || 'kurs') === 'kurs')) &&
        t.jarayondaUrinish &&
        t.haqiqiyHolat?.ochiq &&
        !t.darsQulflangan,
    )

    return {
      sinfJami: sinfTestlar.length,
      sinfOzlash,
      sinfFoiz: sinfTestlar.length > 0 ? Math.round((sinfOzlash / sinfTestlar.length) * 100) : 0,
      sinfQizil,
      sinfBaza,
      sinfKartalar,
      abitJami: abitTestlar.length,
      kursJami: kurslar.length,
      jarayondaTest,
    }
  }, [holat.testlar, sinflar])

  const ishchiOynagaOt = ({ yangiTur = 'sinf', yangiSinf = '', yangiFiltr = 'hammasi' } = {}) => {
    setTur(yangiTur)
    setSinf(yangiSinf)
    setHolatFiltr(yangiFiltr)
    setXato(null)
    setKorinish('ishchi')
    if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'instant' })
  }

  const kursTestlar = useMemo(
    () =>
      (holat.testlar || []).filter(
        (t) =>
          (t.testTuri || 'kurs') === faolTur &&
          (faolTur !== 'sinf' || !sinflar.includes(sinf) || String(t.sinf) === sinf) &&
          (faolTur !== 'kurs' || !kursFiltr || t.kursId === kursFiltr),
      ),
    [holat.testlar, kursFiltr, faolTur, sinf, sinflar],
  )

  const xulosa = useMemo(() => {
    let ozlashtirilgan = 0
    let ochiq = 0
    let qizil = 0
    for (const t of kursTestlar) {
      if (t.ozlashtirish?.ozlashtirildi) ozlashtirilgan += 1
      if (t.ozlashtirish?.qizil) qizil += 1
      if (t.haqiqiyHolat?.ochiq && !t.darsQulflangan) ochiq += 1
    }
    const jami = kursTestlar.length
    const foiz = jami > 0 ? Math.round((ozlashtirilgan / jami) * 100) : 0
    return { jami, ozlashtirilgan, ochiq, qizil, foiz }
  }, [kursTestlar])

  const umumiyTanlovlar = useMemo(() => {
    const set = new Set()
    for (const t of kursTestlar) {
      const tan = Array.isArray(t.dinamikTanlovlar) ? t.dinamikTanlovlar : []
      if ((t.testTuri === 'sinf' || t.testTuri === 'abituriyent') && tan.length > 1) {
        for (const n of tan) set.add(n)
      }
    }
    return Array.from(set).sort((a, b) => a - b)
  }, [kursTestlar])

  const holatFiltr = tanlanganFiltr === 'qizil' && !xulosa.qizil ? 'hammasi' : tanlanganFiltr
  const royxat = useMemo(() => {
    if (holatFiltr === 'hammasi') return kursTestlar
    if (holatFiltr === 'ozlashtirilgan') return kursTestlar.filter((t) => t.ozlashtirish?.ozlashtirildi)
    if (holatFiltr === 'qizil') return kursTestlar.filter((t) => t.ozlashtirish?.qizil)
    return kursTestlar.filter((t) => t.haqiqiyHolat?.ochiq && !t.darsQulflangan)
  }, [kursTestlar, holatFiltr])

  // ══════════════════════════════════════════════════════════════
  // 1-BOSQICH: ALOHIDA TEST BOSH OYNASI (HUB — kengaytirishga tayyor)
  // ══════════════════════════════════════════════════════════════
  if (korinish === 'bosh') {
    const bazaYorliq = hubStat.sinfBaza > 0 ? `${raqamFormatla(hubStat.sinfBaza)} savol` : `${hubStat.sinfJami} turkum`
    const barchaBosh = hubStat.sinfJami === 0 && !abituriyentBor && !kursTestlarBor

    return (
      <section className={s.qobiq} aria-label="Testlar bosh oynasi">
        <div className={s.hubBosh}>
          <h1 className={s.hubSarlavha}>Testlar</h1>
          {!barchaBosh && (
            <span className={s.hubPill}>
              <Ikon nom="quiz" olcham={14} />
              <span>{bazaYorliq}</span>
            </span>
          )}
        </div>

        {/* Tugallanmagan test bo‘lsa — 1 bosishda davom ettirish */}
        {hubStat.jarayondaTest && (
          <div className="space-y-2">
            <button
              type="button"
              disabled={Boolean(ochilmoqda)}
              ref={xato?.id === hubStat.jarayondaTest.id ? qaytaTugma : null}
              onClick={() => testOch(hubStat.jarayondaTest.id, null, null)}
              className={s.hubTezkor}
            >
              <span className={s.kartaIkon}>
                <Ikon nom="play" olcham={18} />
              </span>
              <span className={s.hubTezkorMatn}>
                <strong>{hubStat.jarayondaTest.nomi}</strong>
                <small>
                  {ochilmoqda === hubStat.jarayondaTest.id
                    ? 'Ochilmoqda…'
                    : 'Tugallanmagan urinish · Davom ettirish'}
                </small>
              </span>
              <Ikon nom="ong" olcham={18} className="shrink-0 text-emerald-300" />
            </button>
            {xato?.id === hubStat.jarayondaTest.id && (
              <p role="alert" className={s.xatoBlok} style={{ margin: 0 }}>
                <Ikon nom="ogohlantirish" olcham={16} className="shrink-0" />
                <span>{xato.matn}</span>
              </p>
            )}
          </div>
        )}

        {barchaBosh ? (
          <section className={s.boshHolat}>
            <p className="font-bold text-[var(--ilova-text)]">Hozircha testlar e’lon qilinmagan</p>
            <p className="mt-1">Yangi testlar qo‘shilishi bilan shu yerda ko‘rinadi.</p>
            <button type="button" className={`${s.ikkinchiGem} mt-3`} onClick={() => onTabTanla('markaz')}>
              Asosiyga qaytish
            </button>
          </section>
        ) : (
          <>
            {/* Asosiy 3D Zumrad Glass Flagship karta: Bepul Sinf testlari */}
            {hubStat.sinfJami > 0 && (
              <button
                type="button"
                className={s.hubFlagship}
                onClick={() => ishchiOynagaOt({ yangiTur: 'sinf', yangiSinf: '' })}
              >
                <div className={s.hubFlagshipArt} aria-hidden="true">
                  <img
                    src="/ilova/kurs/rasmlar/test-hub-sinf.webp"
                    width={363}
                    height={404}
                    decoding="async"
                    alt=""
                  />
                </div>
                <div className={s.hubFlagshipMatn}>
                  <span className={s.hubEyebrow}>Bepul baza · 7–10-sinf</span>
                  <h2>Sinf testlari</h2>
                  <p>
                    {hubStat.sinfOzlash}/{hubStat.sinfJami} o‘zlashtirildi · {hubStat.sinfFoiz}%
                  </p>
                </div>
                <div className={s.hubFlagshipPast}>
                  <span className={s.hubFlagshipCta}>
                    <span>Testlarni ochish</span>
                    <Ikon nom="ong" olcham={16} />
                  </span>
                </div>
              </button>
            )}

            {/* 2×2 Generatsion 3D rasmli sinf bento kartalari */}
            {hubStat.sinfKartalar.length > 0 && (
              <>
                <div className={s.hubBolimNomi}>
                  <span>Sinflar bo‘yicha</span>
                  <span>{hubStat.sinfJami} ta turkum</span>
                </div>
                <div className={s.sinfBento}>
                  {hubStat.sinfKartalar.map((k) => (
                    <button
                      key={k.raqam}
                      type="button"
                      style={{ '--rang': k.rang }}
                      className={s.sinfKarta}
                      onClick={() => ishchiOynagaOt({ yangiTur: 'sinf', yangiSinf: k.raqam })}
                    >
                      <Ikon nom="ong" olcham={17} className={s.sinfKartaStrelka} />
                      <span className={s.sinfKartaRasm} aria-hidden="true">
                        <img src={k.rasm} width={k.w} height={k.h} decoding="async" alt="" />
                      </span>
                      <span className={s.sinfKartaMatn}>
                        <strong>{k.raqam}-sinf</strong>
                        <small>{k.izoh}</small>
                      </span>
                      <span className={s.sinfKartaPast}>
                        <span className={s.sinfKartaChiziq} aria-hidden="true">
                          <i style={{ width: `${k.foiz}%` }} />
                        </span>
                        <span>
                          {k.ozlash}/{k.jami}
                        </span>
                      </span>
                    </button>
                  ))}
                </div>
              </>
            )}

            {/* Kelajakda kengaytiriladigan test bo‘limlari (bazada mavjud bo‘lganda avtomatik chiqadi) */}
            {abituriyentBor && (
              <button
                type="button"
                className={s.hubTezkor}
                onClick={() => ishchiOynagaOt({ yangiTur: 'abituriyent', yangiSinf: '' })}
              >
                <span className={s.kartaIkon}>
                  <KimyoIkon nom="katalizator" olcham={22} />
                </span>
                <span className={s.hubTezkorMatn}>
                  <strong>Abituriyent testlari</strong>
                  <small>{hubStat.abitJami} ta chuqurlashtirilgan test</small>
                </span>
                <Ikon nom="ong" olcham={18} className="shrink-0 text-emerald-300" />
              </button>
            )}

            {kursTestlarBor && (
              <button
                type="button"
                className={s.hubTezkor}
                onClick={() => ishchiOynagaOt({ yangiTur: 'kurs', yangiSinf: '' })}
              >
                <span className={s.kartaIkon}>
                  <Ikon nom="kitob" olcham={20} />
                </span>
                <span className={s.hubTezkorMatn}>
                  <strong>Kurs testlari</strong>
                  <small>{hubStat.kursJami} ta mavzu testi</small>
                </span>
                <Ikon nom="ong" olcham={18} className="shrink-0 text-emerald-300" />
              </button>
            )}

            {/* Takrorlash kerak bo‘lgan mavzularga tezkor o‘tish */}
            {hubStat.sinfQizil > 0 && (
              <button
                type="button"
                className={`${s.hubTezkor} ${s.hubTezkorQizil}`}
                onClick={() => ishchiOynagaOt({ yangiTur: 'sinf', yangiSinf: '', yangiFiltr: 'qizil' })}
              >
                <span className={`${s.kartaIkon} ${s.kartaIkonQizil}`}>
                  <KimyoIkon nom="atom" olcham={20} />
                </span>
                <span className={s.hubTezkorMatn}>
                  <strong>Takrorlash kerak</strong>
                  <small>{hubStat.sinfQizil} ta mavzuda xatolarni mustahkamlang</small>
                </span>
                <Ikon nom="ong" olcham={18} className="shrink-0 text-rose-300" />
              </button>
            )}
          </>
        )}
      </section>
    )
  }

  // ══════════════════════════════════════════════════════════════
  // 2-BOSQICH: ISHCHI OYNA (Toza katalog, filtrlar va test kartalari)
  // ══════════════════════════════════════════════════════════════
  const sarlavhaMatni =
    faolTur === 'abituriyent'
      ? 'Abituriyent testlari'
      : faolTur === 'sinf' && sinflar.includes(sinf)
        ? `${sinf}-sinf kimyo`
        : turlar[faolTur]

  const birNechtaTur = Object.keys(turlar).length > 1

  return (
    <div className={s.qobiq}>
      {/* 1. Bo‘lim tanlagich — faqat 2+ tur mavjud bo‘lganda ko‘rinadi */}
      {birNechtaTur && (
        <div className={s.turBar} role="group" aria-label="Test turi">
          {Object.entries(turlar).map(([id, nom]) => (
            <button
              key={id}
              type="button"
              aria-pressed={faolTur === id}
              className={`${s.turBtn} ${faolTur === id ? s.turBtnFaol : ''}`}
              onClick={() => {
                setTur(id)
                setSinf('')
                setKursFiltr('')
                setHolatFiltr('hammasi')
                setXato(null)
              }}
            >
              {nom}
            </button>
          ))}
        </div>
      )}

      {!FAQAT_BEPUL && faolTur === 'kurs' && !holat.obunaliRuxsat ? (
        <section className={s.qulfPanel}>
          <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-emerald-300">
            <Ikon nom="qulf" olcham={14} />
            <span>Kurs testlari</span>
          </div>
          <p className={s.boshMeta}>Testlar tegishli chorak bilan ochiladi. Har bir chorak 50 000 so‘m.</p>
          <button type="button" className={s.boshlashGem} onClick={() => onTabTanla('markaz')}>
            Kurslarni ko‘rish
          </button>
        </section>
      ) : !kursTestlar.length && faolTur !== 'kurs' ? (
        <section className={s.boshHolat}>
          <p className="font-bold text-[var(--ilova-text)]">{turlar[faolTur]}</p>
          <p className="mt-1">Bu bo‘limda hali test e’lon qilinmagan.</p>
          <button type="button" className={`${s.ikkinchiGem} mt-3`} onClick={() => setKorinish('bosh')}>
            Testlar bosh oynasiga qaytish
          </button>
        </section>
      ) : (
        <>
          {/* 2. Qutisiz ixcham sarlavha + Bosh oynaga qaytish + savollar soni + progress chizig‘i */}
          <header className={s.boshSatr}>
            <div className={s.boshUst}>
              <div className={s.ishchiBoshChap}>
                <button
                  type="button"
                  onClick={() => {
                    setKorinish('bosh')
                    setXato(null)
                    if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'instant' })
                  }}
                  aria-label="Testlar bosh oynasiga qaytish"
                  title="Testlar bosh oynasi"
                  className={s.hubOrqagaBtn}
                >
                  <Ikon nom="chap" olcham={17} />
                </button>
                <div className="min-w-0">
                  <h1 className={s.boshSarlavha}>{sarlavhaMatni}</h1>
                  <div className={s.boshMeta}>
                    <strong>{xulosa.ozlashtirilgan}/{xulosa.jami}</strong> o‘zlashtirildi · {xulosa.foiz}%
                    {xulosa.qizil > 0 && (
                      <>
                        {' · '}
                        <span className={s.boshQizil}>{xulosa.qizil} takror</span>
                      </>
                    )}
                  </div>
                </div>
              </div>

              {umumiyTanlovlar.length > 1 && (
                <div className={s.sonGuruh} role="group" aria-label="Savollar soni" title="Savollar soni">
                  {umumiyTanlovlar.map((son) => {
                    const faol = tanlanganSoni === son
                    return (
                      <button
                        key={son}
                        type="button"
                        aria-pressed={faol}
                        onClick={() => setTanlanganSoni(son)}
                        className={`${s.sonPill} ${faol ? s.sonPillFaol : ''}`}
                      >
                        {son}
                      </button>
                    )
                  })}
                </div>
              )}
            </div>

            <div className={s.boshChiziq} aria-hidden="true">
              <i style={{ width: `${xulosa.foiz}%` }} />
            </div>
          </header>

          {/* 3. Sinf tanlagich */}
          {faolTur === 'sinf' && sinflar.length > 1 && (
            <div className={s.sinfBar} role="group" aria-label="Sinfni tanlang">
              <button
                type="button"
                aria-pressed={!sinflar.includes(sinf)}
                onClick={() => {
                  setSinf('')
                  setHolatFiltr('hammasi')
                }}
                className={`${s.sinfBtn} ${!sinflar.includes(sinf) ? s.sinfBtnFaol : ''}`}
              >
                Barchasi
              </button>
              {sinflar.map((raqam) => {
                const faol = sinf === raqam
                return (
                  <button
                    key={raqam}
                    type="button"
                    aria-pressed={faol}
                    onClick={() => {
                      setSinf(raqam)
                      setHolatFiltr('hammasi')
                    }}
                    className={`${s.sinfBtn} ${faol ? s.sinfBtnFaol : ''}`}
                  >
                    {raqam}-sinf
                  </button>
                )
              })}
            </div>
          )}

          {faolTur === 'kurs' && holat.biriktirilganKurslar?.length > 1 && (
            <select
              value={kursFiltr}
              onChange={(e) => {
                setKursFiltr(e.target.value)
                setHolatFiltr('hammasi')
              }}
              aria-label="Kurs bo‘yicha filtrlash"
              className={s.kursSelect}
            >
              <option value="">Barcha kurslar</option>
              {holat.biriktirilganKurslar.map((k) => (
                <option key={k.id} value={k.id}>
                  {k.nomi}
                </option>
              ))}
            </select>
          )}

          {/* 4. Keng, nafas oladigan holat filtrlari */}
          <div className={s.filtrSatr} role="group" aria-label="Holat filtri">
            {FILTRLAR.map((f) => {
              const aktiv = holatFiltr === f.id
              if (f.id === 'qizil' && xulosa.qizil === 0) return null
              return (
                <button
                  key={f.id}
                  type="button"
                  aria-pressed={aktiv}
                  onClick={() => setHolatFiltr(f.id)}
                  className={`${s.filtrTab} ${aktiv ? s.filtrTabFaol : ''}`}
                >
                  {f.nom}
                  {f.id === 'qizil' ? ` (${xulosa.qizil})` : ''}
                </button>
              )
            })}
          </div>

          {/* 5. To‘liq kenglikdagi 3D Zumrad Glass test kartalari */}
          {royxat.length === 0 ? (
            <div className={s.boshHolat}>
              <p>{kursTestlar.length === 0 ? 'Hozircha bu yerda test yo‘q.' : 'Bu filtr bo‘yicha test topilmadi.'}</p>
              {(kursFiltr || sinf || holatFiltr !== 'hammasi') && (
                <button
                  type="button"
                  className={`${s.tahlilBtn} mt-3`}
                  onClick={() => {
                    setKursFiltr('')
                    setSinf('')
                    setHolatFiltr('hammasi')
                  }}
                >
                  Barcha testlarni ko‘rish
                </button>
              )}
            </div>
          ) : (
            <div className={s.testRoyxat}>
              {royxat.map((t) => {
                const h = t.haqiqiyHolat || {}
                const birinchi = t.birinchiUrinish
                const jarayonda = t.jarayondaUrinish
                const oz = t.ozlashtirish || {}
                const qizilKarta = Boolean(oz.qizil)
                const ozlashtirilgan = Boolean(oz.ozlashtirildi)
                const qaytaBonus = Boolean(oz.qaytaBonusMumkin && oz.engYaxshiFoiz != null && oz.engYaxshiFoiz < 80)
                const urinishXp = Number(t.urinishXp ?? (faolTur === 'kurs' ? 20 : 0))
                const tanlovlar = Array.isArray(t.dinamikTanlovlar) ? t.dinamikTanlovlar : []
                const dinamikmi = (t.testTuri === 'sinf' || t.testTuri === 'abituriyent') && tanlovlar.length > 0
                const faolSoni =
                  jarayonda?.jamiSavollar ||
                  (dinamikmi ? (tanlovlar.includes(tanlanganSoni) ? tanlanganSoni : tanlovlar[0]) : t.savollarSoni)
                const bazaSoni = Number(t.bankSavollarSoni) || Number(t.savollarSoni) || 0
                const faolVaqt =
                  jarayonda?.jamiSavollar && dinamikmi && ((t.savolBankDanSoni || 0) > 0 || bazaSoni >= 10)
                    ? jarayonda.jamiSavollar
                    : dinamikmi && ((t.savolBankDanSoni || 0) > 0 || bazaSoni >= 10)
                      ? faolSoni
                      : t.vaqtDaqiqa

                const yopiqmi = !h.ochiq && !holat.adminmi
                const holatKalit = qizilKarta
                  ? 'qizil'
                  : ozlashtirilgan
                    ? 'tayyor'
                    : h.ochiq && !t.darsQulflangan
                      ? 'ochiq'
                      : 'yopiq'

                const metaSatr = [
                  faolTur === 'sinf' && t.sinf ? `${t.sinf}-sinf` : t.kurs?.nomi,
                  t.mavzuNomi?.replaceAll('_', ' '),
                ]
                  .filter((v) => v && v !== t.nomi)
                  .join(' · ')

                const qulfMatni = t.darsQulflangan
                  ? t.qulfSababi === 'sinov_chegara'
                    ? 'Sinov chegarasidan tashqarida'
                    : 'Oldingi darsni yakunlang'
                  : t.videoQulflangan && t.majburiyVideoProgress
                    ? `Avval video: ${t.majburiyVideoProgress.nomi} (${t.majburiyVideoProgress.foiz}%)`
                    : t.pdfQulflangan
                      ? 'Avval PDF qo‘llanmani o‘qing'
                      : h.holat === 'kutilmoqda' && t.boshlanishVaqti
                        ? `Ochiladi: ${sanaVaqt(t.boshlanishVaqti)}`
                        : h.holat === 'qoralama'
                          ? 'Yashirin (Admin)'
                          : yopiqmi
                            ? 'Test yopiq'
                            : null

                return (
                  <article key={t.id} className={s.testKarta} data-holat={holatKalit}>
                    <div className={s.kartaUst}>
                      <span
                        className={`${s.kartaIkon} ${
                          qizilKarta
                            ? s.kartaIkonQizil
                            : ozlashtirilgan
                              ? s.kartaIkonTayyor
                              : t.darsQulflangan || yopiqmi
                                ? s.kartaIkonYopiq
                                : ''
                        }`}
                      >
                        {t.darsQulflangan || yopiqmi ? (
                          <Ikon nom="qulf" olcham={18} />
                        ) : (
                          <KimyoIkon
                            nom={qizilKarta ? 'atom' : ozlashtirilgan ? 'katalizator' : 'test'}
                            olcham={22}
                          />
                        )}
                      </span>

                      <div className={s.kartaBoshMatn}>
                        <div className={s.kartaMetaSatr}>
                          <span className={s.kartaMeta}>{metaSatr || `${faolSoni} savol`}</span>
                          {qizilKarta ? (
                            <span className={`${s.holatChip} ${s.holatChipQizil}`}>{oz.engYaxshiFoiz}% · Takror</span>
                          ) : ozlashtirilgan && !t.kalitYopiq ? (
                            <span className={`${s.holatChip} ${s.holatChipTayyor}`}>✓ {oz.engYaxshiFoiz}%</span>
                          ) : t.kalitYopiq && (t.urinishSoni || 0) > 0 ? (
                            <span className={`${s.holatChip} ${s.holatChipTayyor}`}>
                              {t.joriyKetmaKet || 0}/{t.kerakliKetmaKet || 3}
                            </span>
                          ) : null}
                        </div>
                        <h3 className={s.kartaNomi}>{t.nomi}</h3>
                      </div>
                    </div>

                    <div className={s.kartaAmalSatr}>
                      <div className={s.kartaInfo}>
                        {qulfMatni ? (
                          <span>{qulfMatni}</span>
                        ) : birinchi ? (
                          <>
                            <span>
                              <strong>{birinchi.ball}/{birinchi.jamiSavollar}</strong> ({birinchi.foiz}%)
                            </span>
                            <span>· {faolSoni} savol</span>
                            {!FAQAT_BEPUL && qaytaBonus && (
                              <span className="text-amber-300 font-bold">· +10 XP</span>
                            )}
                            {!FAQAT_BEPUL && t.topMukofot && (
                              <span className="text-amber-300 font-bold">· #{t.topMukofot.orin}</span>
                            )}
                          </>
                        ) : (
                          <>
                            <span>
                              <strong>{faolSoni}</strong> savol{dinamikmi && bazaSoni > faolSoni ? ` / ${bazaSoni}` : ''}
                            </span>
                            <span>· {faolVaqt} daq</span>
                            {!oz.urinishSoni && !ozlashtirilgan && urinishXp > 0 && (
                              <span className={s.xpBelgi}>+{urinishXp} XP</span>
                            )}
                          </>
                        )}
                      </div>

                      <div className={s.kartaTugmalar}>
                        {birinchi && !qulfMatni && (
                          <button
                            type="button"
                            disabled={Boolean(ochilmoqda)}
                            onClick={() => testOch(t.id, birinchi.id)}
                            className={s.tahlilBtn}
                          >
                            Tahlil
                          </button>
                        )}

                        {t.darsQulflangan ? (
                          <button type="button" onClick={() => onTabTanla('markaz')} className={s.ikkinchiGem}>
                            <Ikon nom="qulf" olcham={14} />
                            <span>Zanjir</span>
                          </button>
                        ) : t.videoQulflangan && t.majburiyVideoProgress ? (
                          <button
                            type="button"
                            onClick={() => onVideoOch(t.majburiyVideoProgress.videoId)}
                            className={s.oltinGem}
                          >
                            <span>Video</span>
                            <Ikon nom="ong" olcham={15} />
                          </button>
                        ) : t.pdfQulflangan ? (
                          <button
                            type="button"
                            onClick={() => {
                              const q = (holat.qollanmalar || []).find(
                                (item) =>
                                  item.kursId === t.kursId && Number(item.darsRaqam) === Number(t.darsRaqam),
                              )
                              if (q) onQollanmaOch(q)
                              else onTabTanla('markaz')
                            }}
                            className={s.oltinGem}
                          >
                            <span>PDF</span>
                            <Ikon nom="ong" olcham={15} />
                          </button>
                        ) : (
                          (h.ochiq || holat.adminmi) && (
                            <button
                              type="button"
                              disabled={Boolean(ochilmoqda)}
                              ref={xato?.id === t.id ? qaytaTugma : null}
                              onClick={() => testOch(t.id, null, dinamikmi ? faolSoni : null)}
                              className={
                                jarayonda || !birinchi
                                  ? s.boshlashGem
                                  : qizilKarta
                                    ? `${s.qizilGem} jda-oq-qolsin`
                                    : qaytaBonus
                                      ? s.oltinGem
                                      : s.ikkinchiGem
                              }
                            >
                              <span>
                                {ochilmoqda === t.id
                                  ? '…'
                                  : xato?.id === t.id
                                    ? 'Qayta'
                                    : jarayonda
                                      ? 'Davom'
                                      : !birinchi
                                        ? 'Boshlash'
                                        : qizilKarta
                                          ? 'Takror'
                                          : 'Qayta'}
                              </span>
                              {ochilmoqda !== t.id && <Ikon nom="ong" olcham={15} />}
                            </button>
                          )
                        )}
                      </div>
                    </div>

                    {xato?.id === t.id && (
                      <p role="alert" className={s.xatoBlok}>
                        <Ikon nom="ogohlantirish" olcham={16} className="shrink-0" />
                        <span>{xato.matn}</span>
                      </p>
                    )}
                  </article>
                )
              })}
            </div>
          )}
        </>
      )}
    </div>
  )
}
