'use client'

import { useEffect, useState } from 'react'
import dynamic from 'next/dynamic'
import Ikon from '@/components/Ikon'
import KimyoIkon from '@/components/ilova/KimyoIkonlar'
import { IlovaMasalaBolimRoyxati, IlovaQuizBolimRoyxati } from './IlovaKursBolimRoyxat'

function BolimYuklanmoqda() {
  return <div role="status" className="p-6 text-center text-sm text-[var(--ilova-muted)]">Yuklanmoqda…</div>
}

import { AudioKitobJoy } from './IlovaAudioMarkaz'
const IlovaDarsYolagi = dynamic(() => import('./IlovaDarsYolagi'), { ssr: false, loading: BolimYuklanmoqda })

const TURKUM_META = {
  nazariy: { rang: 'border-cyan-400/35 bg-[var(--ilova-surface)]', badge: 'text-cyan-300' },
  quiz: { rang: 'border-sky-400/35 bg-[var(--ilova-surface)]', badge: 'text-sky-300' },
  masala: { rang: 'border-amber-400/35 bg-[var(--ilova-surface)]', badge: 'text-amber-300' },
  elementlar: { rang: 'border-emerald-400/35 bg-[var(--ilova-surface)]', badge: 'text-emerald-300' },
  reaksiyalar: { rang: 'border-indigo-400/35 bg-[var(--ilova-surface)]', badge: 'text-indigo-300' },
  audio: { rang: 'border-purple-400/35 bg-[var(--ilova-surface)]', badge: 'text-purple-300' },
}

function turkumIkonNomi(ikon, turkumTuri) {
  switch (ikon || turkumTuri) {
    case 'atom':
    case 'nazariy':
      return 'atom'
    case 'benzol':
      return 'kristall'
    case 'quiz':
      return 'test'
    case 'hisob':
    case 'masala':
      return 'probirka'
    case 'jadval':
    case 'elementlar':
      return 'davriy'
    case 'reaksiya':
    case 'reaksiyalar':
      return 'kolba'
    case 'audio':
      return 'audio'
    default:
      return 'daftar'
  }
}

function tugunTop(daraxt, id) {
  for (const t of daraxt) {
    if (t.id === id) return t
    if (t.bolalar?.length) {
      const ichida = tugunTop(t.bolalar, id)
      if (ichida) return ichida
    }
  }
  return null
}

/**
 * 7 ta bosh kategoriya, ichki choraklar daraxti va ochilgan kurs ichidagi avtomatik Dars Zanjiri.
 */
export default function IlovaKursDaraxtBolimi({
  kursDaraxti = [],
  faolKursId,
  setFaolKursId,
  maqsadKurs = 'kimyo-0-dan',
  tema = 'dark',
  darsZanjirlari = {},
  qollanmalar = [],
  testlar = [],
  masalaToplamlar = [],
  sinovHuquqi = null,
  onTolovOch,
  onVideoOch,
  onQollanmaOch,
  onTestOch,
  onMasalaOch,
  onIchkiBolimOzgardi,
  registerBackInterceptor,
}) {
  const [yoLIds, setYoLIds] = useState([])
  const [bolimKursFiltr, setBolimKursFiltr] = useState('')

  const oxirgiOta = yoLIds.length > 0 ? tugunTop(kursDaraxti, yoLIds[yoLIds.length - 1]) : null
  const faolKurs = faolKursId ? tugunTop(kursDaraxti, faolKursId) : null
  const joriyTugunlar = oxirgiOta ? oxirgiOta.bolalar || [] : kursDaraxti
  const ichkiOchiqmi = Boolean(faolKurs || oxirgiOta)

  useEffect(() => {
    onIchkiBolimOzgardi?.(ichkiOchiqmi)
    return () => onIchkiBolimOzgardi?.(false)
  }, [ichkiOchiqmi, onIchkiBolimOzgardi])

  useEffect(() => {
    if (!registerBackInterceptor || !ichkiOchiqmi) return undefined
    return registerBackInterceptor(() => {
      if (faolKursId) {
        setFaolKursId(null)
        return true
      }
      if (yoLIds.length > 0) {
        setYoLIds((prev) => prev.slice(0, -1))
        return true
      }
      return false
    }, { tarixsiz: true })
  }, [registerBackInterceptor, ichkiOchiqmi, faolKursId, yoLIds.length, setFaolKursId])

  const tugunniBosish = (tugun) => {
    if (Array.isArray(tugun.bolalar) && tugun.bolalar.length > 0) {
      if (tugun.turkumTuri === 'nazariy') {
        setFaolKursId(tugun.id)
        if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'instant' })
        return
      }
      setYoLIds((prev) => [...prev, tugun.id])
      if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'instant' })
      return
    }
    if (!tugun.ochiq) {
      onTolovOch?.(tugun)
      return
    }
    setBolimKursFiltr('')
    setFaolKursId(tugun.id)
    if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'instant' })
  }

  if (faolKurs) {
    if (faolKurs.turkumTuri === 'quiz') {
      return (
        <IlovaQuizBolimRoyxati
          key={`quiz-${faolKurs.id}`}
          testlar={testlar}
          bolimKursFiltr={bolimKursFiltr}
          setBolimKursFiltr={setBolimKursFiltr}
          onOrqaga={() => setFaolKursId(null)}
          onTestOch={onTestOch}
        />
      )
    }

    if (faolKurs.turkumTuri === 'masala') {
      return (
        <IlovaMasalaBolimRoyxati
          key={`masala-${faolKurs.id}`}
          faolKursId={faolKurs.id}
          darsZanjirlari={darsZanjirlari}
          masalaToplamlar={masalaToplamlar}
          bolimKursFiltr={bolimKursFiltr}
          setBolimKursFiltr={setBolimKursFiltr}
          onOrqaga={() => setFaolKursId(null)}
          onMasalaOch={onMasalaOch}
        />
      )
    }

    if (faolKurs.turkumTuri === 'audio') {
      return (
        <div key={`kurs-${faolKurs.id}`} className="jda-silliq-ekran space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setFaolKursId(null)}
              className="jda-bosish min-h-[44px] inline-flex items-center gap-1.5 rounded-xl border border-[var(--ilova-border)] bg-white/5 px-3.5 py-2 text-xs font-bold text-slate-200"
            >
              <Ikon nom="chap" olcham={14} /> Orqaga
            </button>
            <div className="text-right min-w-0">
              <h2 className="text-sm font-extrabold text-white break-words">{faolKurs.nomi}</h2>
              <div className="text-xs text-purple-300">Audio darsliklar</div>
            </div>
          </div>
          <AudioKitobJoy kurs={faolKurs} />
        </div>
      )
    }

    const choraklar = Array.isArray(faolKurs.bolalar) && faolKurs.bolalar.length > 0 ? faolKurs.bolalar : [faolKurs]
    return (
      <IlovaDarsYolagi
        tema={tema}
        key={`yolak-${faolKurs.id}`}
        sarlavhaKurs={faolKurs}
        choraklar={choraklar}
        sinovHuquqi={sinovHuquqi}
        darsZanjirlari={darsZanjirlari}
        qollanmalar={qollanmalar}
        onOrqaga={() => setFaolKursId(null)}
        onTolovOch={onTolovOch}
        onVideoOch={onVideoOch}
        onQollanmaOch={onQollanmaOch}
        onTestOch={onTestOch}
        onMasalaOch={onMasalaOch}
        registerBackInterceptor={registerBackInterceptor}
      />
    )
  }

  const bentoKartami = !oxirgiOta
  const asosiyKurslar = bentoKartami
    ? [...joriyTugunlar.filter((t) => t.turkumTuri === 'nazariy')].sort((a, b) => {
        if (a.slug === maqsadKurs && b.slug !== maqsadKurs) return -1
        if (b.slug === maqsadKurs && a.slug !== maqsadKurs) return 1
        return 0
      })
    : []
  const mustaqilKartalar = bentoKartami ? joriyTugunlar.filter((t) => t.turkumTuri !== 'nazariy') : []

  const holatYorligi = (tugun) => {
    const ochiq = Boolean(tugun.ochiq || tugun.qismanOchiq)
    const sinov = Boolean(tugun.sinovmi || tugun.qismanSinov)
    if (sinov) return { matn: 'Sinov', rang: 'text-amber-300', nuqta: 'bg-amber-400' }
    if (ochiq) return { matn: tugun.bolalar?.length > 0 ? 'Kirish →' : 'Ochiq', rang: 'text-emerald-400', nuqta: 'bg-emerald-400' }
    return { matn: 'Yopiq', rang: 'text-zinc-400', nuqta: 'bg-zinc-600' }
  }

  return (
    <div key={yoLIds.join('/') || 'root'} className="jda-silliq-ekran space-y-4">
      {oxirgiOta && (
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setYoLIds((prev) => prev.slice(0, -1))}
            className="jda-bosish min-h-[44px] inline-flex items-center gap-1.5 rounded-xl border border-[var(--ilova-border)] bg-[var(--ilova-surface)] px-3.5 py-2 text-xs font-bold text-zinc-200"
          >
            <Ikon nom="chap" olcham={13} /> {oxirgiOta.nomi}
          </button>
          <span className="text-xs text-zinc-400">{joriyTugunlar.length} ta bo‘lim</span>
        </div>
      )}

      {bentoKartami ? (
        <div className="space-y-4">
          {asosiyKurslar.length > 0 && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between px-0.5">
                <h2 className="text-xs font-extrabold uppercase tracking-wider text-zinc-400">
                  Asosiy kurslaringiz
                </h2>
              </div>
              <div className="space-y-2.5">
                {asosiyKurslar.map((tugun) => {
                  const st = holatYorligi(tugun)
                  const organikaMi = tugun.slug === 'organik-kimyo-0-dan'
                  const rasmManba = organikaMi
                    ? '/ilova/kurs/rasmlar/organika-benzol.webp'
                    : '/ilova/kurs/rasmlar/molekula-emerald.webp'
                  const pastkiIzoh =
                    tugun.bolalar?.length > 0
                      ? `${tugun.bolalar.length} ta chorak · Nazariya, masala, test`
                      : tugun.qisqaNomi || 'Darslar'
                  const ochiqMi = Boolean(tugun.ochiq || tugun.qismanOchiq || tugun.sinovmi || tugun.qismanSinov)
                  return (
                    <button
                      key={tugun.id}
                      type="button"
                      onClick={() => tugunniBosish(tugun)}
                      className="jda-bosish flex w-full items-center gap-3 rounded-2xl border border-[var(--ilova-border)] bg-[var(--ilova-surface)] px-3 py-3 text-left shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]"
                    >
                      <img src={rasmManba} alt="" width="54" height="54" className="h-14 w-14 shrink-0 object-contain" />
                      <div className="min-w-0 flex-1">
                        <div className="text-base font-extrabold leading-tight text-white">{tugun.nomi}</div>
                        <div className="mt-1 text-xs leading-snug text-zinc-400">{pastkiIzoh}</div>
                        {st.matn !== 'Kirish →' && <span className={`text-xs font-semibold ${st.rang}`}>{st.matn}</span>}
                      </div>
                      <span
                        className={`relative z-10 flex h-9 w-9 shrink-0 items-center justify-center rounded-full border ${
                          ochiqMi
                            ? 'jda-oq-qolsin border-emerald-400/40 bg-emerald-500 text-slate-950 shadow'
                            : 'border-[var(--ilova-border)] bg-[var(--ilova-surface-2)] text-zinc-400'
                        }`}
                      >
                        <Ikon nom={ochiqMi ? 'ong' : 'qulf'} olcham={15} />
                      </span>
                    </button>
                  )
                })}
              </div>
            </div>
          )}

          {mustaqilKartalar.length > 0 && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between px-0.5">
                <h2 className="text-xs font-extrabold uppercase tracking-wider text-zinc-400">
                  Mashqlar va qo‘llanmalar
                </h2>
                <span className="text-xs text-zinc-500">{mustaqilKartalar.length} ta bo‘lim</span>
              </div>
              <div className="grid grid-cols-12 gap-2.5">
                {mustaqilKartalar.map((tugun, idx) => {
                  const st = holatYorligi(tugun)
                  const oxirgiToq =
                    mustaqilKartalar.length % 2 === 1 && idx === mustaqilKartalar.length - 1
                  const rangLabel =
                    tugun.turkumTuri === 'quiz'
                      ? 'text-sky-400'
                      : tugun.turkumTuri === 'masala'
                        ? 'text-amber-400'
                        : tugun.turkumTuri === 'elementlar'
                          ? 'text-emerald-400'
                          : tugun.turkumTuri === 'audio'
                            ? 'text-purple-400'
                            : 'text-indigo-400'
                  const ochiqMi = Boolean(tugun.ochiq || tugun.qismanOchiq || tugun.sinovmi || tugun.qismanSinov)
                  const hisobMatn =
                    tugun.testSoni > 0
                      ? `${tugun.testSoni} ta`
                      : tugun.videoSoni > 0
                        ? `${tugun.videoSoni} ta`
                        : tugun.narxSom > 0 && !ochiqMi
                          ? `${Number(tugun.narxSom).toLocaleString('uz-UZ')} so‘m`
                          : st.matn

                  return (
                    <button
                      key={tugun.id}
                      type="button"
                      onClick={() => tugunniBosish(tugun)}
                      className={`jda-bosish jda-glass ${
                        oxirgiToq
                          ? 'col-span-12 flex items-center justify-between gap-3 px-4 py-3.5'
                          : 'col-span-6 flex flex-col justify-between min-h-[108px] p-3.5'
                      } text-left rounded-[22px] transition`}
                    >
                      {oxirgiToq ? (
                        <>
                          <div className="flex items-center gap-3 min-w-0">
                            <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--ilova-surface-2)] border border-[var(--ilova-border)] ${rangLabel}`}>
                              <KimyoIkon nom={turkumIkonNomi(tugun.ikon, tugun.turkumTuri)} olcham={18} duoton />
                            </span>
                            <div className="min-w-0">
                              <div className="text-xs font-extrabold text-white truncate">{tugun.nomi}</div>
                              <div className="text-xs text-zinc-400 truncate">
                                {tugun.qisqaNomi || 'Mustaqil bo‘lim'}
                              </div>
                            </div>
                          </div>
                          <span className={`shrink-0 text-xs font-bold ${st.rang}`}>
                            {tugun.bolalar?.length ? 'Bo‘limlarni ko‘rish' : ochiqMi ? 'Kirish' : 'Obuna shartlari'}
                          </span>
                        </>
                      ) : (
                        <>
                          <div className="flex items-center justify-between gap-2">
                            <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--ilova-surface-2)] border border-[var(--ilova-border)] ${rangLabel}`}>
                              <KimyoIkon nom={turkumIkonNomi(tugun.ikon, tugun.turkumTuri)} olcham={18} duoton />
                            </span>
                            <span className={`text-xs font-bold ${st.rang}`}>
                              {!ochiqMi && <Ikon nom="qulf" olcham={12} />}
                              {hisobMatn}
                            </span>
                          </div>
                          <div className="space-y-0.5 pt-2">
                            <div className="text-sm font-extrabold text-white leading-snug">{tugun.nomi}</div>
                            <div className="text-xs text-zinc-400 truncate">
                              {tugun.qisqaNomi || (ochiqMi ? 'Kirish →' : 'Obuna bilan')}
                            </div>
                          </div>
                        </>
                      )}
                    </button>
                  )
                })}
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 lg:gap-3">
          {joriyTugunlar.map((tugun) => {
            const meta = TURKUM_META[tugun.turkumTuri] || TURKUM_META.nazariy
            const ochiq = Boolean(tugun.ochiq || tugun.qismanOchiq)
            const sinov = Boolean(tugun.sinovmi || tugun.qismanSinov)
            const narxMatn =
              tugun.bolalar?.length > 0
                ? `${tugun.bolalar.length} ta bo‘lim`
                : tugun.narxSom > 0
                  ? `${Number(tugun.narxSom).toLocaleString('uz-UZ')} so‘m`
                  : 'Kurs'

            return (
              <button
                key={tugun.id}
                type="button"
                onClick={() => tugunniBosish(tugun)}
                className="jda-bosish min-h-[56px] w-full rounded-[22px] border border-[var(--ilova-border)] bg-[var(--ilova-surface)] px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:border-white/25"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#171a24] border border-white/10 ${meta.badge}`}>
                    <KimyoIkon nom={turkumIkonNomi(tugun.ikon, tugun.turkumTuri)} olcham={22} />
                  </span>
                  <div className="min-w-0">
                    <div className="text-sm font-extrabold text-white break-words">{tugun.nomi}</div>
                    <div className="text-xs text-zinc-400 truncate mt-0.5">
                      {tugun.qisqaNomi || narxMatn}
                      {tugun.testSoni > 0 ? ` · ${tugun.testSoni} test` : ''}
                      {tugun.videoSoni > 0 ? ` · ${tugun.videoSoni} video` : ''}
                    </div>
                  </div>
                </div>

                <span
                  className={`shrink-0 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-extrabold ${
                    sinov
                      ? 'bg-amber-500/15 text-amber-300 border border-amber-400/30'
                      : ochiq
                        ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-400/30'
                        : 'bg-white/5 text-zinc-400 border border-white/10'
                  }`}
                >
                  {sinov ? (
                    <>
                      <Ikon nom="vaqt" olcham={12} /> Sinov
                    </>
                  ) : ochiq ? (
                    tugun.bolalar?.length > 0 ? (
                      <>
                        Kirish <Ikon nom="ong" olcham={12} />
                      </>
                    ) : (
                      <>✓ Ochiq</>
                    )
                  ) : tugun.bolalar?.length > 0 ? (
                    <>
                      Ochish <Ikon nom="ong" olcham={12} />
                    </>
                  ) : (
                    <>
                      <Ikon nom="qulf" olcham={12} /> Yopiq
                    </>
                  )}
                </span>
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}
