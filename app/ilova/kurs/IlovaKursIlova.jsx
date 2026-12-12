'use client'

import { useCallback, useEffect, useState } from 'react'
import dynamic from 'next/dynamic'
import Ikon from '@/components/Ikon'
import KimyoIkon from '@/components/ilova/KimyoIkonlar'
import IlovaReklamaSahifa from './IlovaReklamaSahifa'
import IlovaTestEkrani from './IlovaTestEkrani'
import IlovaReytingBolimi from './IlovaReytingBolimi'
import IlovaProfilBolimi from './IlovaProfilBolimi'
import IlovaMashqEkrani from './IlovaMashqEkrani'
import IlovaKirishAnimatsiya from './IlovaKirishAnimatsiya'
import IlovaSuvBelgisi from './IlovaSuvBelgisi'
import IlovaBoshSahifa from './IlovaBoshSahifa'
import IlovaTestlarBolimi from './IlovaTestlarBolimi'
import IlovaMoslashModal from './IlovaMoslashModal'
import { IlovaElonlarModali, IlovaOrnatishModali } from './IlovaModallarQobiq'
import { useIlovaKursHolat } from './useIlovaKursHolat'

const IlovaAuthEkrani = dynamic(() => import('./IlovaAuthEkrani'), { ssr: false })
const IlovaDuelBolimi = dynamic(() => import('./IlovaDuelBolimi'), { ssr: false })
const IlovaVideolarBolimi = dynamic(() => import('./IlovaVideolarBolimi'), { ssr: false })
const IlovaTolovModal = dynamic(() => import('./IlovaTolovModal'), { ssr: false })
const IlovaQollanmaPleyer = dynamic(() => import('./IlovaQollanmaPleyer'), { ssr: false })
const IlovaMasalaBolimi = dynamic(() => import('./IlovaMasalaBolimi'), { ssr: false })
const IlovaQrSkanerModal = dynamic(() => import('./IlovaQrSkanerModal'), { ssr: false })

const NAV = [
  { id: 'markaz', label: 'Asosiy', ikon: 'kolba' },
  { id: 'testlar', label: 'Testlar', ikon: 'atom' },
  { id: 'duel', label: 'Duel', ikon: 'duel' },
  { id: 'reyting', label: 'Reyting', ikon: 'tarozi' },
  { id: 'profil', label: 'Profil', ikon: 'profil' },
]

export default function IlovaKursIlova() {
  const s = useIlovaKursHolat()
  const { holat } = s

  const [ovozBilan, setOvozBilan] = useState(false)
  const { setKirishKorinmoqda } = s
  const kirishTugadi = useCallback(() => {
    setKirishKorinmoqda(false)
    setOvozBilan(false)
  }, [setKirishKorinmoqda])
  const [faolKursId, setFaolKursId] = useState(null)
  const [tanlov, setTanlov] = useState(null)
  const [avvalgiHisob] = useState(() => {
    try {
      return window.localStorage.getItem('jda_ilova_uid_v1')
    } catch {
      return null
    }
  })
  const hisob = holat?.user?.id || holat?.user?.userId
  const kalit = hisob && `jda_ilova_yonalish_${hisob}`
  const eskiMaqsad = hisob && String(holat.user.userId || hisob) === avvalgiHisob ? s.maqsadKurs : 'kimyo-0-dan'
  const maqsadKurs = tanlov && tanlov.kalit === kalit ? tanlov.maqsad : eskiMaqsad
  const { setMoslashOchiq } = s

  useEffect(() => {
    if (!kalit) return
    try {
      const maqsad = localStorage.getItem(kalit)
      if (maqsad) setTanlov({ kalit, maqsad })
      else if (!holat.obunaliRuxsat) setMoslashOchiq(true)
    } catch {}
  }, [kalit, holat?.obunaliRuxsat, setMoslashOchiq])

  const videoniOch = (vidId, qism = null) => {
    s.setFokusVideoId(vidId)
    s.setFokusVideoQism(qism)
    s.setTab('markaz')
    s.setAktivVideolar(true)
    if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'instant' })
  }

  const tabniTanla = (yangiTab) => {
    s.setAktivVideolar(false)
    s.setQaytishMasalaToplamId(null)
    if (yangiTab !== 'markaz') setFaolKursId(null)
    if (s.tab !== yangiTab) {
      if (typeof navigator !== 'undefined' && navigator.vibrate) navigator.vibrate(6)
      s.setTab(yangiTab)
      if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'instant' })
    }
  }

  const moslashniYakunla = ({ yangiTema, yangiMaqsad } = {}) => {
    const maqsad = yangiMaqsad || maqsadKurs
    if (kalit) {
      setTanlov({ kalit, maqsad })
      try {
        localStorage.setItem(kalit, maqsad)
      } catch {}
    }
    s.moslashniSaqla({ yangiTema })
    if (!yangiMaqsad) return
    tabniTanla(maqsad === 'testlar' ? 'testlar' : 'markaz')
    const kurs = holat.kursDaraxti?.find((k) => k.slug === maqsad)
    setFaolKursId(kurs?.bolalar?.length ? kurs.id : null)
  }

  // Tarixiy mukofot qayta ko‘rsatilganda balansga ikkinchi marta qo‘shilmasin.
  const xpYangila = () => s.yukla()

  return (
    <div
      className="jda-ilova-qobiq jda-ilova-fon relative min-h-[100dvh]"
      data-tema={s.tema}
    >
      {/* Tirik shisha muhiti: skroll paytida kartochkalar ostidan nur berib turadigan 3D yorug'lik sferalari va lenta */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 overflow-hidden z-0">
        <div className="absolute -top-24 -right-12 h-80 w-80 rounded-full bg-emerald-400/35 blur-[88px]" />
        <div className="absolute top-[28%] -left-24 h-72 w-72 rounded-full bg-cyan-400/28 blur-[86px]" />
        <div className="absolute top-[52%] -right-20 h-64 w-64 rounded-full bg-teal-400/24 blur-[88px]" />
        <div className="absolute -bottom-16 left-6 h-72 w-72 rounded-full bg-emerald-500/26 blur-[94px]" />
        <div className="absolute top-[36%] left-[12%] h-44 w-[90%] -rotate-12 rounded-full bg-gradient-to-r from-emerald-400/20 via-cyan-400/18 to-teal-300/20 blur-[68px]" />
      </div>
      {s.kirishKorinmoqda && (
        <IlovaKirishAnimatsiya ovozBilan={ovozBilan} onTugadi={kirishTugadi} />
      )}

      {holat?.authenticated && holat?.kirishRuxsati && (
        <IlovaSuvBelgisi
          username={holat.user?.username || ''}
          userId={holat.user?.userId || ''}
          faolBlurHimoya={Boolean(s.aktivTest || s.aktivMashq)}
        />
      )}

      {s.oflayn && (
        <div className="bg-rose-500/25 border-b border-rose-400/40 px-4 py-2 text-xs font-semibold text-rose-100 text-center">
          Internet aloqasi uzildi — yechilgan javoblaringiz telefonda xavfsiz saqlanmoqda.
        </div>
      )}

      {s.ichkiBrauzer && (
        <div className="bg-amber-500/20 border-b border-amber-400/30 px-4 py-2 text-xs text-amber-100 flex items-center justify-between gap-2">
          <span>
            Ilovani telefonga o‘rnatish va qulay ishlash uchun o‘ng yuqoridan{' '}
            <strong>Safari / Chrome da oching</strong>.
          </span>
          <button
            type="button"
            onClick={() => s.setIchkiBrauzer(false)}
            aria-label="Ogohlantirishni yopish"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg font-bold"
          >
            ✕
          </button>
        </div>
      )}

      {s.yuklanmoqda && !holat ? (
        <div className="mx-auto max-w-lg px-4 pt-6 space-y-4 animate-pulse">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-white/10" />
            <div className="space-y-1.5 flex-1">
              <div className="h-4 w-28 rounded bg-white/10" />
              <div className="h-3 w-20 rounded bg-white/5" />
            </div>
          </div>
          <div className="h-36 rounded-3xl bg-white/10" />
          <div className="h-28 rounded-2xl bg-white/5" />
        </div>
      ) : !holat?.authenticated ? (
        <IlovaAuthEkrani onSuccess={s.yukla} tema={s.tema} onTemaTanla={s.temaTanla} />
      ) : !holat?.kirishRuxsati ? (
        <IlovaReklamaSahifa
          user={holat.user}
          sozlama={holat.sozlama}
          faolKurslar={holat.faolKurslar}
          onYangila={s.yukla}
        />
      ) : s.aktivMashq ? (
        <IlovaMashqEkrani
          turi={s.aktivMashq}
          onOrqaga={() => s.setAktivMashq(null)}
          onYangila={s.yukla}
        />
      ) : s.aktivTest ? (
        <IlovaTestEkrani
          key={s.aktivTest.urinish?.id || s.aktivTest.test?.id || 'test'}
          dastlabkiMalumot={s.aktivTest}
          saqlanganKalitlar={holat.kursProfilStat?.saqlanganKalitlar || []}
          onOrqaga={() => {
            s.setAktivTest(null)
            s.yukla()
          }}
          onYakunlandi={xpYangila}
          onQaytaYech={() => s.testniOch(s.aktivTest.test.id)}
          onShikoyatYubor={s.savolShikoyatYubor}
        />
      ) : (
        <>
          <header className="sticky top-0 z-30 border-b border-[var(--ilova-border)] bg-[var(--ilova-header-bg)] backdrop-blur-xl">
            <div className="mx-auto max-w-lg md:max-w-3xl lg:max-w-5xl px-4 py-2.5 flex items-center justify-between gap-2.5">
              <button
                type="button"
                onClick={() => {
                  s.setAktivVideolar(false)
                  setFaolKursId(null)
                  s.setIchkiKursOchiq(false)
                  s.setTab('markaz')
                }}
                title="Bosh sahifaga qaytish"
                className="flex min-h-[44px] items-center gap-2.5 min-w-0 text-left"
              >
                <img src="/ilova/kurs/icon-192.png" alt="JDA Kimyo" className="h-9 w-9 rounded-xl shrink-0 border border-[var(--ilova-border)] shadow-sm" />
                <div className="min-w-0">
                  <div className="text-sm font-extrabold tracking-tight text-white truncate">JDA Kimyo</div>
                  <div className="text-xs text-emerald-400 font-semibold truncate">
                    {holat.user?.totalPoints || 0} XP · {holat.user?.level || 1}-daraja
                  </div>
                </div>
              </button>

              <nav className="hidden lg:flex items-center gap-1 rounded-2xl border border-[var(--ilova-border)] bg-[var(--ilova-surface)] p-1">
                {NAV.map((item) => {
                  const aktiv = s.tab === item.id
                  const qizilNuqta = item.id === 'testlar' && (holat.kursProfilStat?.qizilTestlarSoni || 0) > 0
                  return (
                    <button
                      key={`top-${item.id}`}
                      type="button"
                      onClick={() => tabniTanla(item.id)}
                      className={`jda-bosish relative min-h-[40px] inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs transition-colors ${
                        aktiv
                          ? 'jda-oq-qolsin bg-gradient-to-r from-emerald-500 to-teal-500 text-white font-extrabold shadow-sm'
                          : 'text-zinc-400 hover:text-white font-semibold'
                      }`}
                    >
                      <KimyoIkon nom={item.ikon} olcham={16} duoton={aktiv} />
                      <span>{item.label}</span>
                      {qizilNuqta && <span className="h-2 w-2 rounded-full bg-rose-500" />}
                    </button>
                  )
                })}
              </nav>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={s.temaAlmashtir}
                  aria-label={s.tema === 'light' ? 'Tungi fonga o‘tish' : 'Kunduzgi fonga o‘tish'}
                  title={s.tema === 'light' ? 'Tungi fon (Obsidian)' : 'Kunduzgi fon (Light Frost)'}
                  className="jda-bosish flex h-11 w-11 items-center justify-center rounded-full border border-[var(--ilova-border)] bg-[var(--ilova-surface)] text-zinc-200 hover:border-emerald-400/40"
                >
                  {s.tema === 'light' ? (
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
                    </svg>
                  ) : (
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <circle cx="12" cy="12" r="4" />
                      <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
                    </svg>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => s.setQrSkanerModal(true)}
                  aria-label="Kompyuterga QR skaner"
                  title="Kompyuterdagi QR kodni skanerlash"
                  className="jda-bosish flex h-11 w-11 items-center justify-center rounded-full border border-[var(--ilova-border)] bg-[var(--ilova-surface)] text-zinc-200 hover:border-emerald-400/40"
                >
                  <Ikon nom="skaner" olcham={18} />
                </button>
                <button
                  type="button"
                  onClick={() => s.setElonModal(true)}
                  aria-label="Bildirishnomalar va e'lonlar"
                  className="jda-bosish relative flex h-11 w-11 items-center justify-center rounded-full border border-[var(--ilova-border)] bg-[var(--ilova-surface)] text-zinc-200 hover:border-emerald-400/40"
                >
                  <Ikon nom="qongiroq" olcham={18} />
                  {(holat.oqilmaganElonlarSoni || 0) > 0 && (
                    <span className="jda-oq-qolsin absolute -top-0.5 -right-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-500 px-1 text-xs font-extrabold text-white ring-2 ring-[var(--ilova-bg)]">
                      {holat.oqilmaganElonlarSoni}
                    </span>
                  )}
                </button>
                {!s.standalone && (s.iosSafari || s.deferredPrompt) && (
                  <button
                    type="button"
                    onClick={s.ornatishBosildi}
                    className="min-h-[44px] shrink-0 rounded-full border border-emerald-500/35 bg-emerald-500/15 px-3 py-1.5 text-xs font-bold text-emerald-300"
                  >
                    O‘rnatish
                  </button>
                )}
              </div>
            </div>
          </header>

          <main className="relative z-10 jda-silliq-ekran mx-auto max-w-lg md:max-w-3xl lg:max-w-5xl px-4 pt-4 pb-32 lg:pb-12 space-y-5">
            {s.tab === 'markaz' && s.aktivVideolar && (
              <IlovaVideolarBolimi
                darsgaQaytish={Boolean(faolKursId)}
                videolar={holat.videolar || []}
                username={holat.user?.username || ''}
                userId={holat.user?.userId || ''}
                fokusVideoId={s.fokusVideoId}
                fokusVideoQism={s.fokusVideoQism}
                masalagaQaytish={Boolean(s.qaytishMasalaToplamId)}
                onTugallandi={s.yukla}
                onOrqaga={() => {
                  s.setAktivVideolar(false)
                  s.setFokusVideoId(null)
                  s.setFokusVideoQism(null)
                  s.yukla()
                  if (s.qaytishMasalaToplamId) {
                    s.setAktivMasalaToplamId(s.qaytishMasalaToplamId)
                    s.setQaytishMasalaToplamId(null)
                  }
                }}
              />
            )}

            {s.tab === 'markaz' && !s.aktivVideolar && (
              <IlovaBoshSahifa
                holat={holat}
                tema={s.tema}
                maqsadKurs={maqsadKurs}
                ichkiKursOchiq={s.ichkiKursOchiq}
                faolKursId={faolKursId}
                setFaolKursId={setFaolKursId}
                pushTaklifKorinadi={s.pushTaklifKorinadi}
                pushYoqilmoqda={s.pushYoqilmoqda}
                onPushYoqish={s.pushTaklifniYoqish}
                onPushYopish={s.pushTaklifniYopish}
                onTabTanla={tabniTanla}
                onVideoOch={videoniOch}
                onVideolarSahifaOch={() => s.setAktivVideolar(true)}
                onTolovOch={(k) => s.setTolovKurs(k)}
                onQollanmaOch={(q) => s.setAktivQollanma(q)}
                onTestOch={(tId) => s.testniOch(tId)}
                onMasalaOch={(toplamId) => s.setAktivMasalaToplamId(toplamId)}
                onHolatYangilandi={s.yukla}
                onIchkiBolimOzgardi={s.setIchkiKursOchiq}
                registerBackInterceptor={s.registerBackInterceptor}
              />
            )}

            {s.tab === 'testlar' && (
              <IlovaTestlarBolimi
                holat={holat}
                kursFiltr={s.kursFiltr}
                setKursFiltr={s.setKursFiltr}
                onTestOch={s.testniOch}
                onTabTanla={tabniTanla}
                onVideoOch={videoniOch}
                onQollanmaOch={(q) => s.setAktivQollanma(q)}
              />
            )}

            {s.tab === 'duel' && (
              <IlovaDuelBolimi
                joriyUserId={holat.user?.id}
                boshlangichDuelKod={s.duelKod}
                onDuelKodIshlatildi={() => s.setDuelKod('')}
                onXpQoshildi={xpYangila}
              />
            )}

            {s.tab === 'reyting' && (
              <IlovaReytingBolimi
                joriyUserId={holat.user?.id}
                boshlangichMalumot={s.reytingKesh}
              />
            )}

            {s.tab === 'profil' && (
              <IlovaProfilBolimi
                holat={holat}
                tema={s.tema}
                maqsadKurs={maqsadKurs}
                onTemaTanla={s.temaTanla}
                onMoslashOch={() => s.setMoslashOchiq(true)}
                onElonlarOch={() => s.setElonModal(true)}
                onYangila={s.yukla}
                onTestTahlil={(testId, urinishId) => s.testniOch(testId, urinishId)}
                onMashq={(turi) => s.setAktivMashq(turi)}
                onOrnatish={s.ornatishBosildi}
                onKirishQayta={() => {
                  setOvozBilan(true)
                  s.setKirishKorinmoqda(true)
                }}
                onQrSkanerOch={() => s.setQrSkanerModal(true)}
                standalone={s.standalone}
              />
            )}
          </main>

          <nav
            className="lg:hidden fixed bottom-2 inset-x-2 z-40 rounded-[26px] border border-[var(--ilova-border)] bg-[var(--ilova-nav-bg)] backdrop-blur-xl shadow-[0_14px_34px_-12px_rgba(0,0,0,0.45)]"
            style={{ paddingBottom: 'max(6px, env(safe-area-inset-bottom))' }}
          >
            <div className="mx-auto max-w-lg grid grid-cols-5 gap-1 px-1.5 pt-1.5">
              {NAV.map((item) => {
                const aktiv = s.tab === item.id
                const qizilNuqta = item.id === 'testlar' && (holat.kursProfilStat?.qizilTestlarSoni || 0) > 0
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => tabniTanla(item.id)}
                    className={`jda-bosish relative min-h-[48px] flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-[18px] transition-colors ${
                      aktiv
                        ? 'bg-emerald-500/18 text-emerald-400'
                        : 'text-zinc-500 hover:text-zinc-200'
                    }`}
                  >
                    <span className="relative">
                      <KimyoIkon nom={item.ikon} olcham={20} duoton={aktiv} />
                      {qizilNuqta && (
                        <span className="absolute -top-0.5 -right-1.5 h-2.5 w-2.5 rounded-full bg-rose-500 ring-2 ring-[var(--ilova-bg)]" />
                      )}
                    </span>
                    <span className={`text-xs ${aktiv ? 'font-extrabold' : 'font-medium'}`}>{item.label}</span>
                  </button>
                )
              })}
            </div>
          </nav>
        </>
      )}

      {s.elonModal && (
        <IlovaElonlarModali
          elonlar={holat?.elonlar}
          onTanishdim={s.elonTanishdim}
          onYopish={() => s.setElonModal(false)}
        />
      )}

      {s.tolovKurs && (
        <IlovaTolovModal
          kurs={s.tolovKurs}
          sinovHuquqi={holat?.sinovHuquqi || null}
          onYopish={() => s.setTolovKurs(null)}
          onKursOch={(id) => {
            const ota = holat.kursDaraxti?.find((k) => k.bolalar?.some((b) => b.id === id))
            s.setTolovKurs(null)
            tabniTanla('markaz')
            const kurs = holat.kursDaraxti?.find((k) => k.id === id) || ota?.bolalar.find((k) => k.id === id)
            setFaolKursId(ota?.turkumTuri === 'nazariy' ? ota.id : kurs?.ochiq ? kurs.id : null)
            window.scrollTo(0, 0)
          }}
          ochiq={holat.kursDaraxti?.some((k) =>
            [k, ...(k.bolalar || [])].some((b) => b.id === s.tolovKurs.id && b.ochiq && !b.sinovmi)
          )}
          onYangila={s.yukla}
        />
      )}

      {s.aktivQollanma && (
        <IlovaQollanmaPleyer
          qollanma={s.aktivQollanma}
          username={holat?.user?.username || ''}
          userId={holat?.user?.userId || ''}
          onTugallandi={s.yukla}
          onYopish={() => s.setAktivQollanma(null)}
        />
      )}

      {(s.aktivMasalaToplamId || s.qaytishMasalaToplamId) && (
        <IlovaMasalaBolimi
          key={s.aktivMasalaToplamId || s.qaytishMasalaToplamId}
          toplamId={s.aktivMasalaToplamId || s.qaytishMasalaToplamId}
          videoOchiq={!s.aktivMasalaToplamId}
          username={holat?.user?.username || ''}
          userId={holat?.user?.userId || ''}
          onYopish={() => s.setAktivMasalaToplamId(null)}
          onVideoOch={(vidId, qism = null) => {
            s.setQaytishMasalaToplamId(s.aktivMasalaToplamId)
            s.setAktivMasalaToplamId(null)
            videoniOch(vidId, qism)
          }}
          onHolatYangilandi={s.yukla}
        />
      )}

      {s.ornatishModal && <IlovaOrnatishModali onYopish={() => s.setOrnatishModal(false)} />}

      {s.moslashOchiq && holat?.authenticated && holat?.kirishRuxsati && !s.kirishKorinmoqda && (
        <IlovaMoslashModal
          boshlangichTema={s.tema}
          boshlangichMaqsad={maqsadKurs}
          onTemaTanla={s.temaTanla}
          onSaqlash={moslashniYakunla}
          onYopish={() => moslashniYakunla()}
        />
      )}

      <IlovaQrSkanerModal ochiq={s.qrSkanerModal} onYopish={() => s.setQrSkanerModal(false)} />
    </div>
  )
}
