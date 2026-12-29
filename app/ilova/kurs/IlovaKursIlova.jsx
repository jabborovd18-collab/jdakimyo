'use client'

import { FAQAT_BEPUL, ekranHolati } from './ilovaBepulBosqich'
import { useMemo, useCallback, useEffect, useRef, useState } from 'react'
import dynamic from 'next/dynamic'
import { EffektKonteksti, useIlovaEffekt } from './useIlovaEffekt'
import toast, { useToasterStore } from 'react-hot-toast'
import Ikon from '@/components/Ikon'
import KimyoIkon from '@/components/ilova/KimyoIkonlar'
import IlovaKirishAnimatsiya from './IlovaKirishAnimatsiya'
import IlovaSuvBelgisi from './IlovaSuvBelgisi'
import arenaCss from './IlovaArena.module.css'
import IlovaBoshSahifa from './IlovaBoshSahifa'
import IlovaMoslashModal from './IlovaMoslashModal'
import { IlovaElonlarModali, IlovaOrnatishModali } from './IlovaModallarQobiq'
import { AudioKitobJoy, AudioMarkaz } from './IlovaAudioMarkaz'
import { useIlovaKursHolat } from './useIlovaKursHolat'
import { ilovaFetch } from '@/lib/ilova-fetch'
import { ilovaYoldanBolimOl } from '@/lib/ilova-marshrut'
import { aniqIchkiWebViewmi, qurilmaVaBrauzerAniqla } from '@/lib/ilova-brauzer-muhit'

function BolimYuklanmoqda() {
  return <div role="status" className="p-6 text-center text-sm text-[var(--ilova-muted)]">Yuklanmoqda…</div>
}

const IlovaArena = dynamic(() => import('./IlovaArena'), { ssr: false, loading: BolimYuklanmoqda })
const IlovaTestEkrani = dynamic(() => import('./IlovaTestEkrani'), { ssr: false, loading: BolimYuklanmoqda })
const IlovaReytingBolimi = dynamic(() => import('./IlovaReytingBolimi'), { ssr: false, loading: BolimYuklanmoqda })
const IlovaProfilBolimi = dynamic(() => import('./IlovaProfilBolimi'), { ssr: false, loading: BolimYuklanmoqda })
const IlovaMashqEkrani = dynamic(() => import('./IlovaMashqEkrani'), { ssr: false, loading: BolimYuklanmoqda })
const IlovaTestlarBolimi = dynamic(() => import('./IlovaTestlarBolimi'), { ssr: false, loading: BolimYuklanmoqda })
const IlovaReklamaSahifa = dynamic(() => import('./IlovaReklamaSahifa'), { ssr: false, loading: BolimYuklanmoqda })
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
  { id: 'duel', label: 'Arena', ikon: 'oyin' },
  { id: 'reyting', label: 'Reyting', ikon: 'tarozi' },
  { id: 'profil', label: 'Profil', ikon: 'profil' },
]

function TarmoqXabariNazorati() {
  const { toasts } = useToasterStore()
  useEffect(() => {
    const xatolar = toasts.filter((t) => t.visible && t.type === 'error' && t.message === 'Tarmoq xatosi')
    for (const t of xatolar.slice(1)) toast.remove(t.id)
  }, [toasts])
  return null
}

export default function IlovaKursIlova() {
  const [rejim, setRejim] = useState(null)
  const [taklif, setTaklif] = useState(null)
  const [tayyor, setTayyor] = useState(false)
  const [ornatilmoqda, setOrnatilmoqda] = useState(false)
  const [taklifKutilmoqda, setTaklifKutilmoqda] = useState(false)
  useEffect(() => {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/ilova-sw.js', { scope: '/ilova' }).catch(() => {})
    }
    const ua = navigator.userAgent || ''
    const kichikSensor =
      !/Windows NT/i.test(ua) &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(pointer: coarse)').matches &&
      window.matchMedia('(hover: none)').matches &&
      Math.min(window.screen?.width || 9999, window.screen?.height || 9999) <= 1368
    const mobil =
      /Android|iPhone|iPad|iPod|Mobile|HarmonyOS/i.test(ua) ||
      Boolean(navigator.userAgentData?.mobile) ||
      (navigator.maxTouchPoints > 1 && navigator.platform === 'MacIntel') ||
      kichikSensor
    const rawStandalone =
      Boolean(navigator.standalone) ||
      window.matchMedia('(display-mode: standalone)').matches ||
      window.matchMedia('(display-mode: fullscreen)').matches
    const standalone = rawStandalone && !aniqIchkiWebViewmi()
    // Telefonda sayt/brauzer orqali ilovaga kirish taqiqlangan:
    // faqat o‘rnatilgan ilova (standalone) yoki kompyuter brauzeri ichkariga kiradi.
    if (!mobil || standalone) {
      setRejim('ilova')
      return
    }
    const muhit = qurilmaVaBrauzerAniqla({ standalone })
    setRejim(muhit.ichki ? 'ichki' : 'mobil')
    let kutishTimer = null
    if (window.__jdaBip) {
      setTaklif(window.__jdaBip)
    } else if (
      !muhit.ichki &&
      !muhit.ios &&
      ['chrome', 'edge', 'samsung', 'opera'].includes(muhit.brauzer) &&
      !window.__jdaInstalled
    ) {
      setTaklifKutilmoqda(true)
      kutishTimer = setTimeout(() => setTaklifKutilmoqda(false), 1400)
    }
    if (window.__jdaInstalled) setTayyor(true)
    const taklifOl = (e) => {
      e.preventDefault()
      window.__jdaBip = e
      if (kutishTimer) {
        clearTimeout(kutishTimer)
        kutishTimer = null
      }
      setTaklifKutilmoqda(false)
      setTaklif(e)
    }
    const ertaTaklif = () => {
      if (window.__jdaBip) {
        if (kutishTimer) {
          clearTimeout(kutishTimer)
          kutishTimer = null
        }
        setTaklifKutilmoqda(false)
        setTaklif(window.__jdaBip)
      }
    }
    const tugadi = () => {
      window.__jdaBip = null
      window.__jdaInstalled = true
      if (kutishTimer) {
        clearTimeout(kutishTimer)
        kutishTimer = null
      }
      setTaklifKutilmoqda(false)
      setOrnatilmoqda(false)
      setTayyor(true)
      setTaklif(null)
    }
    window.addEventListener('beforeinstallprompt', taklifOl)
    window.addEventListener('jda-bip', ertaTaklif)
    window.addEventListener('appinstalled', tugadi)
    window.addEventListener('jda-installed', tugadi)
    return () => {
      if (kutishTimer) clearTimeout(kutishTimer)
      window.removeEventListener('beforeinstallprompt', taklifOl)
      window.removeEventListener('jda-bip', ertaTaklif)
      window.removeEventListener('appinstalled', tugadi)
      window.removeEventListener('jda-installed', tugadi)
    }
  }, [])
  useEffect(() => {
    if (!ornatilmoqda || tayyor) return undefined
    const timer = setTimeout(() => {
      setOrnatilmoqda(false)
      setTayyor(true)
    }, 20000)
    return () => clearTimeout(timer)
  }, [ornatilmoqda, tayyor])
  if (!rejim) {
    return (
      <main data-tema="dark" className="jda-ilova-qobiq jda-ilova-fon grid min-h-[100dvh] place-items-center py-6">
        <div role="status" className="flex flex-col items-center gap-3 text-center">
          <img
            src="/ilova/kurs/icon-192.png?v=jda-original"
            alt="JDA Kimyo"
            width={56}
            height={56}
            className="h-14 w-14 rounded-2xl border border-emerald-200/25 shadow-lg"
          />
          <p className="text-sm font-semibold text-emerald-100/90">Yuklanmoqda…</p>
        </div>
      </main>
    )
  }
  if (rejim === 'ilova') return <KursIchida />
  return (
    <main data-tema="dark" className="jda-ilova-qobiq jda-ilova-fon grid min-h-[100dvh] place-items-center py-6">
      <IlovaOrnatishModali
        sahifa
        tayyor={tayyor}
        ornatilmoqda={ornatilmoqda}
        taklifKutilmoqda={taklifKutilmoqda}
        ichki={rejim === 'ichki'}
        onOrnatish={taklif ? async () => {
          const hodisa = taklif
          setTaklif(null)
          window.__jdaBip = null
          try {
            await hodisa.prompt()
            const tanlov = await hodisa.userChoice
            if (tanlov?.outcome === 'accepted') setOrnatilmoqda(true)
          } catch {
            /* Qo‘lda o‘rnatish qadamlari qoladi. */
          }
        } : null}
      />
    </main>
  )
}

function KursIchida() {
  const s = useIlovaKursHolat()
  const effekt = useIlovaEffekt()
  const holat = useMemo(() => ekranHolati(s.holat), [s.holat])
  const [tashqiAudioTalab, setTashqiAudioTalab] = useState(null)
  const [faolAudioBobId, setFaolAudioBobId] = useState(null)
  const boshlashBand = useRef(false)
  const audioTinglashPatch = useCallback(
    (audioId, yangiTinglash) => {
      if (!audioId || !yangiTinglash) return
      s.patchHolat((prev) => {
        if (!prev || !Array.isArray(prev.audiolar)) return prev
        let ozgardi = false
        const audiolar = prev.audiolar.map((a) => {
          if (a.id !== audioId) return a
          ozgardi = true
          return { ...a, tinglash: { ...(a.tinglash || {}), ...yangiTinglash } }
        })
        return ozgardi ? { ...prev, audiolar } : prev
      })
    },
    [s.patchHolat],
  )
  async function testBoshlash(testId, kartada = false, savolSoni = null) {
    if (FAQAT_BEPUL && !holat?.testlar?.some(t => t.id === testId)) return
    if (boshlashBand.current) return
    boshlashBand.current = true
    const xato = matn => {
      if (kartada) return matn
      toast.error(matn, { id: 'kurs-test-ochish' })
    }
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 25000)
    try {
      const tana = { amal: 'boshlash', testId }
      if (Number.isInteger(savolSoni) && savolSoni > 0) tana.savolSoni = savolSoni
      const res = await ilovaFetch('/api/ilova/kurs/test', {
        method: 'POST', signal: controller.signal, timeoutMs: 25000,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(tana),
      })
      const data = await res.json().catch(err => {
        if (err.name === 'SyntaxError') return null
        throw err
      })
      if (res.status === 401 || res.redirected) return xato('Hisobga qayta kiring va testni oching.')
      if (res.status === 429) return xato('So‘rovlar ko‘payib ketdi. Biroz kutib, qayta urining.')
      if (res.status >= 500) return xato('Server testni ocha olmadi. Birozdan so‘ng qayta urining.')
      if (!res.ok) return xato(typeof data?.error === 'string' ? data.error : 'Testni ochib bo‘lmadi. Sahifani yangilang.')
      if (!data?.urinish?.id || data.test?.id !== testId) return xato('Test ma’lumotlari to‘liq kelmadi. Qayta urining.')
      if (data.avtoYakunlandi) {
        s.setAktivTest({ test: data.test, urinish: data.urinish, savollar: [], boshlangichNatija: data })
        s.yukla()
      } else if (!Array.isArray(data.savollar) || !data.savollar.length) {
        return xato('Savollar yuklanmadi. Ustozga xabar bering.')
      } else {
        s.setAktivTest(data)
      }
    } catch {
      return xato(controller.signal.aborted ? 'Server javobi kechikdi. Testni qayta oching.' :
        'Aloqa uzildi. Internetni tekshirib, qayta urining.')
    } finally {
      clearTimeout(timer)
      boshlashBand.current = false
    }
  }

  // Savollar va formulalar kodini test ochilishidan oldin tayyorlaymiz.
  useEffect(() => {
    if (s.tab === 'testlar') import('./IlovaTestEkrani').catch(() => {})
  }, [s.tab])

  const [ovozBilan, setOvozBilan] = useState(false)
  const { setKirishKorinmoqda, setOrnatishModal } = s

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
  const telegramTasdiq = s.sinxron === 'tayyor' && holat?.user?.telegramUlanish
  const hisob = holat?.user?.id || holat?.user?.userId
  const kalit = hisob && `jda_ilova_yonalish_${hisob}`
  const eskiMaqsad = hisob && String(holat.user.userId || hisob) === avvalgiHisob ? s.maqsadKurs : 'kimyo-0-dan'
  const maqsadKurs = tanlov && tanlov.kalit === kalit ? tanlov.maqsad : eskiMaqsad
  const [profilTanlovi, setProfilTanlovi] = useState(false)
  const { setMoslashOchiq } = s
  const [qaytish, setQaytish] = useState('')
  useEffect(() => {
    const sp = new URLSearchParams(window.location.search)
    const { bolim, duelKod: dKod } = ilovaYoldanBolimOl(window.location.pathname, window.location.search)
    if (dKod || bolim === 'duel') return
    const profil = bolim === 'profil'
    const telegram = sp.get('tg') === 'profil' || /Telegram/i.test(navigator.userAgent) || /^https:\/\/(?:t\.me|web\.telegram\.org)\//i.test(document.referrer)
    if (!profil && sp.get('tg') !== 'kirish') return
    setQaytish(profil ? (telegram ? 'profil' : 'oddiy') : 'kirish')
    setKirishKorinmoqda(false)
    setMoslashOchiq(false)
  }, [setKirishKorinmoqda, setMoslashOchiq])

  useEffect(() => {
    if (!kalit) return
    try {
      const maqsad = localStorage.getItem(kalit)
      if (maqsad) setTanlov({ kalit, maqsad })
    } catch {}
  }, [kalit])

  const videoniOch = (vidId, qism = null) => {
    s.setFokusVideoId(vidId)
    s.setFokusVideoQism(qism)
    s.setTab('markaz')
    s.setAktivVideolar(true)
    if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'instant' })
  }

  const [testTuri, setTestTuri] = useState(null)
  const [oyinlar, setOyinlar] = useState(false)
  useEffect(() => {
    if (s.duelKod || s.tab !== 'duel') setOyinlar(false)
  }, [s.duelKod, s.tab])
  const tabniTanla = (yangiTab, tur) => {
    if (yangiTab === 'duel') setOyinlar(tur === 'oyinlar')
    if (yangiTab === 'testlar') {
      setTestTuri(tur || null)
      if (tur) s.setKursFiltr('')
    }
    s.setAktivVideolar(false)
    s.setQaytishMasalaToplamId(null)
    if (yangiTab !== 'markaz') setFaolKursId(null)
    if (s.tab !== yangiTab) {
      if (qaytish) setQaytish('')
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
      className="jda-ilova-qobiq jda-ilova-fon relative isolate min-h-[100dvh]"
      data-tema={s.tema}
      data-markaz={
        holat?.authenticated &&
        holat?.kirishRuxsati &&
        !s.aktivTest &&
        !s.aktivMashq &&
        s.tab === 'markaz' &&
        (FAQAT_BEPUL || !s.aktivVideolar)
          ? 'true'
          : 'false'
      }
      data-effekt={effekt.yengil ? 'yengil' : 'toliq'}
    >
      {/* Yengil GPU-xavfsiz radial gradient fon (94px blur o‘rniga 60 FPS silliq kompozit) */}
      <div aria-hidden="true" className="jda-yengil-fon jda-markaz-foni pointer-events-none fixed inset-0 -z-10" />
      <TarmoqXabariNazorati />
      {s.kirishKorinmoqda && !s.ornatishModal && (
        <IlovaKirishAnimatsiya ovozBilan={ovozBilan} onTugadi={kirishTugadi} />
      )}

      {holat?.authenticated && holat?.kirishRuxsati && (
        <IlovaSuvBelgisi
          username={holat.user?.username || ''}
          userId={holat.user?.userId || ''}
          faolBlurHimoya={Boolean(s.aktivTest || s.aktivMashq)}
        />
      )}

      <AudioMarkaz
        holat={holat}
        tema={s.tema}
        registerBackInterceptor={s.registerBackInterceptor}
        onTolovOch={s.setTolovKurs}
        onYangila={s.yukla}
        onAudioOchish={s.aktivTest || s.aktivMashq ? null : () => tabniTanla('audio')}
        onXpOshdi={xpYangila}
        onFaolBobOzgardi={setFaolAudioBobId}
        onTinglashYangilandi={audioTinglashPatch}
        tashqiBobTalab={tashqiAudioTalab}
        onTashqiBobBajarildi={() => setTashqiAudioTalab(null)}
      >
      {s.oflayn && (
        <div className="relative z-10 bg-rose-500/25 border-b border-rose-400/40 px-4 py-2 text-xs font-semibold text-rose-100 text-center">
          Internet aloqasi uzildi. Natijani yuborish uchun qayta ulaning.
        </div>
      )}

      {s.ichkiBrauzer && !qaytish && !s.ornatishModal && (
        <div className="relative z-10 bg-amber-500/20 border-b border-amber-400/30 px-4 py-2 text-xs text-amber-100 flex items-center justify-between gap-2">
          <span>
            Ilovani telefonga o‘rnatish va qulay ishlash uchun o‘ng yuqoridan{' '}
            <strong>Safari / Chrome da oching</strong>.
          </span>
          <button
            type="button"
            onClick={() => s.setIchkiBrauzer(false)}
            aria-label="Ogohlantirishni yopish"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg font-bold"
          >
            <Ikon nom="yopish" olcham={18} />
          </button>
        </div>
      )}

      {s.yuklanmoqda && !holat ? (
        <div className="relative z-10 mx-auto max-w-lg px-4 pt-6 space-y-4 animate-pulse">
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
      ) : !holat ? (
        <main className="relative z-10 mx-auto max-w-md px-5 pt-24 text-center text-white">
          <p role="status">Hisob holatini tekshirib bo‘lmadi. Qayta urinib ko‘ring.</p>
          <button type="button" className="mt-4 min-h-12 rounded-xl bg-emerald-400/15 px-5 font-bold text-emerald-300" onClick={() => window.location.reload()}>Qayta tekshirish</button>
        </main>
      ) : !holat?.authenticated && qaytish && qaytish !== 'oddiy' ? (
        <main className="relative z-10 mx-auto flex min-h-[90dvh] max-w-md items-center px-5">
          <div className="jda-glass w-full rounded-[28px] p-6 text-white">
            <span className="inline-flex items-center gap-2 text-sm font-bold text-cyan-300"><Ikon nom="telegram" olcham={20} /> JDA Kimyo</span>
            <h1 className="mt-4 text-2xl font-bold">Avvalgi oynaga qayting</h1>
            <p className="mt-3 text-sm leading-6 text-slate-300">
              {qaytish === 'profil' ? 'Telegramni ulagan bo‘lsangiz, JDA Kimyo ilovasida Profilni oching.' : 'Kirishni boshlagan JDA Kimyo oynasida tasdiqni kuting.'}
            </p>
            <p className="mt-3 text-sm leading-6 text-slate-300">Ochiq ilovalar ro‘yxatidan JDA Kimyo yoki avvalgi brauzer oynasini tanlang. Qayta kirish shart emas.</p>
            <button type="button" className="mt-5 min-h-12 w-full rounded-2xl border border-cyan-400/35 px-3 text-sm font-bold text-cyan-300" onClick={() => setQaytish('')}>Shu oynada hisobga kirish</button>
          </div>
        </main>
      ) : !holat?.authenticated ? (
        <IlovaAuthEkrani onSuccess={s.yukla} tema={s.tema} onTemaTanla={s.temaTanla} />
      ) : !holat?.kirishRuxsati && FAQAT_BEPUL ? (
        <main className="relative z-10 p-8 text-center"><p>Hisobingizga kirishni tekshiring.</p><button className="min-h-12" onClick={() => s.yukla()}>Qayta tekshirish</button></main>
      ) : !holat?.kirishRuxsati ? (
        <IlovaReklamaSahifa
          user={holat.user}
          sozlama={holat.sozlama}
          faolKurslar={holat.faolKurslar}
          onYangila={s.yukla}
        />
      ) : s.aktivMashq ? (
        <IlovaMashqEkrani
          bepulTestlar={FAQAT_BEPUL ? holat.testlar : null}
          turi={s.aktivMashq}
          onOrqaga={() => s.setAktivMashq(null)}
          onYangila={s.yukla}
        />
      ) : s.aktivTest ? (
        <IlovaTestEkrani
          orqagaRef={s.testOrqaga}
          key={s.aktivTest.urinish?.id || s.aktivTest.test?.id || 'test'}
          dastlabkiMalumot={s.aktivTest}
          saqlanganKalitlar={holat.kursProfilStat?.saqlanganKalitlar || []}
          onOrqaga={() => {
            s.setAktivTest(null)
            s.yukla()
          }}
          onYakunlandi={xpYangila}
          onQaytaYech={() =>
            testBoshlash(
              s.aktivTest.test.id,
              false,
              s.aktivTest.urinish?.jamiSavollar || s.aktivTest.savollar?.length || null,
            )
          }
          onShikoyatYubor={s.savolShikoyatYubor}
        />
      ) : (
        <>
          <header className="sticky top-0 z-30 border-b border-[var(--ilova-border)] bg-[var(--ilova-header-bg)] backdrop-blur-xl pt-[env(safe-area-inset-top)]">
            <div className="mx-auto max-w-lg md:max-w-3xl lg:max-w-5xl px-4 py-2.5 flex items-center justify-between gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setFaolKursId(null)
                  s.setIchkiKursOchiq(false)
                  tabniTanla('markaz')
                }}
                title="Bosh sahifaga qaytish"
                className="flex min-h-[44px] items-center gap-2.5 min-w-0 text-left"
              >
                <img src="/ilova/kurs/icon-192.png?v=jda-original" alt="JDA Kimyo" className="h-9 w-9 rounded-xl shrink-0 border border-[var(--ilova-border)] shadow-sm" />
                <div className="min-w-0">
                  <div className="text-sm font-extrabold tracking-tight text-white truncate">JDA Kimyo</div>
                  <div className="text-xs text-emerald-400 font-semibold truncate">
                    {holat.user?.totalPoints || 0} XP<span className="max-[359px]:hidden"> · {holat.user?.daraja || 1}-daraja</span>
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
                      aria-current={aktiv ? 'page' : undefined}
                      onClick={() => tabniTanla(item.id, item.id === 'duel' ? 'oyinlar' : undefined)}
                      className={`jda-bosish relative min-h-[44px] inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs transition-colors ${
                        aktiv
                          ? 'jda-oq-qolsin bg-gradient-to-r from-emerald-800 to-teal-700 text-white font-extrabold shadow-sm'
                          : 'text-zinc-400 hover:text-white font-semibold'
                      }`}
                    >
                      {item.id === 'duel' ? <Ikon nom="arena" olcham={16} /> : <KimyoIkon nom={item.ikon} olcham={16} duoton={aktiv} />}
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
            {s.tab === 'markaz' && !FAQAT_BEPUL && s.aktivVideolar && (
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

            {s.tab === 'markaz' && (FAQAT_BEPUL || !s.aktivVideolar) && (
              <IlovaBoshSahifa
                onYangila={s.yukla}
                sinxron={s.sinxron}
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
                onTestOch={(tId) => testBoshlash(tId)}
                faolAudioId={faolAudioBobId}
                onAudioDavom={(audioId) => {
                  setTashqiAudioTalab({ audioId, ts: Date.now() })
                  tabniTanla('audio')
                }}
                onMasalaOch={(toplamId) => s.setAktivMasalaToplamId(toplamId)}
                onIchkiBolimOzgardi={s.setIchkiKursOchiq}
                registerBackInterceptor={s.registerBackInterceptor}
              />
            )}

            {s.tab === 'testlar' && (
              <IlovaTestlarBolimi
                boshlangichTur={testTuri}
                holat={holat}
                kursFiltr={s.kursFiltr}
                setKursFiltr={s.setKursFiltr}
                registerBackInterceptor={s.registerBackInterceptor}
                onTestOch={(id, urinishId, savolSoni) =>
                  urinishId ? s.testniOch(id, urinishId) : testBoshlash(id, true, savolSoni)
                }
                onTabTanla={tabniTanla}
                onVideoOch={videoniOch}
                onQollanmaOch={(q) => s.setAktivQollanma(q)}
              />
            )}

            {s.tab === 'duel' && (
              <IlovaArena
                bolim={oyinlar && !s.duelKod}
                tanla={setOyinlar}
                hisob={hisob}
                tema={s.tema}
                orqaga={s.registerBackInterceptor}
                onOyinOchiq={s.setArenaOyinOchiq}
                arenaProfil={holat.arenaProfil}
                onArenaProfilYangilandi={(yangi) => {
                  if (!yangi) return
                  s.patchHolat((prev) => (prev ? { ...prev, arenaProfil: yangi } : prev))
                }}
              >
                <IlovaDuelBolimi
                  testBor={Boolean(holat.testlar?.length)}
                  testlarga={() => tabniTanla('testlar')}
                  joriyUserId={holat.user?.id}
                  boshlangichDuelKod={s.duelKod}
                  onDuelKodIshlatildi={() => s.setDuelKod('')}
                  onXpQoshildi={xpYangila}
                  orqaga={s.registerBackInterceptor}
                />
              </IlovaArena>
            )}

            {s.tab === 'reyting' && (
              <IlovaReytingBolimi key={hisob}
                joriyUserId={holat.user?.id}
                tema={s.tema}
                boshlangichMalumot={FAQAT_BEPUL ? null : s.reytingKesh}
                bepulTestlar={FAQAT_BEPUL ? holat.testlar : null}
                testlarga={() => tabniTanla('testlar')}
                registerBackInterceptor={s.registerBackInterceptor}
              />
            )}

            {s.tab === 'audio' && (() => {
              const audioKurs = (holat.kursDaraxti || []).find((k) => k.turkumTuri === 'audio') || null
              const ochiqBoblar = (holat.audiolar || []).filter(
                (a) => (!audioKurs || a.kursId === audioKurs.id) && a.qulflangan === false,
              )
              const audioTayyor = Boolean(audioKurs && (audioKurs.ochiq || ochiqBoblar.length > 0))
              return (
                <div className="jda-silliq-ekran space-y-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => tabniTanla('markaz')}
                      className="jda-bosish min-h-[44px] inline-flex items-center gap-1.5 rounded-xl border border-[var(--ilova-border)] bg-[var(--ilova-surface)] px-3.5 py-2 text-xs font-bold text-[var(--ilova-text)]"
                    >
                      <Ikon nom="chap" olcham={14} /> Orqaga
                    </button>
                    <h1 className="text-base font-extrabold tracking-tight text-[var(--ilova-text)] text-right truncate">
                      {audioKurs?.nomi || 'Audio kitoblar'}
                    </h1>
                  </div>
                  {audioTayyor ? (
                    <AudioKitobJoy kurs={audioKurs} />
                  ) : (
                    <section className="jda-glass rounded-[26px] p-6 text-center space-y-3">
                      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-purple-400/30 bg-purple-500/15 text-purple-300">
                        <KimyoIkon nom="audio" olcham={24} />
                      </div>
                      <h2 className="text-base font-extrabold text-white">Audio kitoblar</h2>
                      <p className="text-sm text-[var(--ilova-muted)]">Ochiq audioboblar hali e’lon qilinmagan.</p>
                      <button
                        type="button"
                        onClick={() => tabniTanla('markaz')}
                        className="jda-bosish min-h-[48px] w-full rounded-2xl border border-[var(--ilova-border)] bg-[var(--ilova-surface)] text-sm font-bold text-[var(--ilova-text)]"
                      >
                        Asosiyga qaytish
                      </button>
                    </section>
                  )}
                </div>
              )
            })()}

            {s.tab === 'profil' && (
              <EffektKonteksti.Provider value={effekt}>
              {qaytish === 'profil' && !s.oflayn && (
                <div role="status" className="jda-glass flex items-center gap-3 rounded-[22px] p-4 text-sm text-white">
                  <span className="text-cyan-300"><Ikon nom="telegram" olcham={22} /></span>
                  <div>
                    <strong>{telegramTasdiq ? 'Telegram ulangan' : 'Telegram holati'}</strong>
                    {!telegramTasdiq && <p className="mt-1 text-xs leading-5 text-slate-300">{s.sinxron === 'kutish' ? 'Tekshirilmoqda…' : s.sinxron === 'xato' ? 'Ulanishni tekshirib bo‘lmadi.' : 'Ulanish hali ko‘rinmadi. Botda «Boshlash»ni bosib, holatni yangilang.'}</p>}
                  </div>
                  {!telegramTasdiq && <button type="button" className="ml-auto min-h-11 rounded-xl bg-emerald-400/15 px-3 font-bold text-emerald-300" disabled={s.sinxron === 'kutish'} onClick={s.yukla}>Yangilash</button>}
                </div>
              )}
              <IlovaProfilBolimi
                holat={holat}
                tema={s.tema}
                maqsadKurs={maqsadKurs}
                onTemaTanla={s.temaTanla}
                testlarga={() => tabniTanla('testlar')}
                onMoslashOch={() => { setProfilTanlovi(true); s.setMoslashOchiq(true) }}
                onElonlarOch={() => s.setElonModal(true)}
                onYangila={s.yukla}
                onMaxfiylikYangilandi={(yangi) => {
                  if (!yangi) return
                  s.patchHolat((prev) => (prev ? { ...prev, maxfiylik: yangi } : prev))
                  s.setReytingKesh?.(null)
                }}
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
              </EffektKonteksti.Provider>
            )}
          </main>

          <nav
            className={arenaCss.pastkiOyna + " lg:hidden fixed bottom-2 inset-x-2 z-40 rounded-[26px]"}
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
                    aria-current={aktiv ? 'page' : undefined}
                    onClick={() => tabniTanla(item.id, item.id === 'duel' ? 'oyinlar' : undefined)}
                    className={`jda-bosish relative min-h-[48px] flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-[18px] transition-colors ${
                      aktiv
                        ? 'bg-emerald-500/18 text-emerald-400'
                        : 'text-[var(--ilova-muted)] hover:text-[var(--ilova-text)]'
                    }`}
                  >
                    <span className="relative">
                      {item.id === 'duel' ? <Ikon nom="arena" olcham={22} /> : <KimyoIkon nom={item.ikon} olcham={22} duoton={aktiv} />}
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

      {!FAQAT_BEPUL && s.tolovKurs && (
        <IlovaTolovModal
          key={s.tolovKurs.id}
          login={holat?.user?.username}
          aloqa={holat?.sozlama?.tgAloqaUrl}
          kurs={s.tolovKurs}
          sinovHuquqi={null}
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

      {!FAQAT_BEPUL && s.aktivQollanma && (
        <IlovaQollanmaPleyer
          qollanma={s.aktivQollanma}
          username={holat?.user?.username || ''}
          userId={holat?.user?.userId || ''}
          onTugallandi={s.yukla}
          onYopish={() => s.setAktivQollanma(null)}
        />
      )}

      {!FAQAT_BEPUL && (s.aktivMasalaToplamId || s.qaytishMasalaToplamId) && (
        <IlovaMasalaBolimi
          orqagaRef={s.masalaOrqaga}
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

      {s.ornatishModal && (
        <IlovaOrnatishModali
          ichki={s.ichkiBrauzer}
          onOrnatish={s.deferredPrompt ? s.ornatishBosildi : null}
          onYopish={() => setOrnatishModal(false)}
        />
      )}

      {!FAQAT_BEPUL && s.moslashOchiq && (profilTanlovi || holat?.obunaliRuxsat) && holat?.authenticated && holat?.kirishRuxsati && !s.kirishKorinmoqda && !s.ornatishModal && (
        <IlovaMoslashModal
          boshlangichTema={s.tema}
          boshlangichMaqsad={maqsadKurs}
          onTemaTanla={s.temaTanla}
          onSaqlash={moslashniYakunla}
          onYopish={() => moslashniYakunla()}
        />
      )}

      </AudioMarkaz>
      {s.qrSkanerModal && (
        <IlovaQrSkanerModal ochiq tema={s.tema} onYopish={() => s.setQrSkanerModal(false)} />
      )}
    </div>
  )
}
