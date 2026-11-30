'use client'

import { useCallback, useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import Ikon from '@/components/Ikon'
import { sanaVaqt, qachon } from '@/lib/sana'
import { ilovaFetch } from '@/lib/ilova-fetch'
import IlovaAuthEkrani from './IlovaAuthEkrani'
import IlovaReklamaSahifa from './IlovaReklamaSahifa'
import IlovaTestEkrani from './IlovaTestEkrani'
import IlovaReytingBolimi from './IlovaReytingBolimi'
import IlovaProfilBolimi from './IlovaProfilBolimi'
import IlovaMashqEkrani from './IlovaMashqEkrani'
import IlovaDuelBolimi from './IlovaDuelBolimi'
import IlovaKirishAnimatsiya from './IlovaKirishAnimatsiya'
import IlovaSuvBelgisi from './IlovaSuvBelgisi'
import IlovaVideolarBolimi from './IlovaVideolarBolimi'

const HOLAT_KESH = 'jda_ilova_holat_cache_v1'
const REYTING_KESH = 'jda_ilova_reyting_cache_v1'
const KIRISH_SESSIYA = 'jda_ilova_kirish_v1'

const NAV = [
  { id: 'markaz', label: 'Markaz', ikon: 'elon' },
  { id: 'testlar', label: 'Testlar', ikon: 'quiz' },
  { id: 'duel', label: 'Duel', ikon: 'chaqmoq' },
  { id: 'reyting', label: 'Reyting', ikon: 'kubok' },
  { id: 'profil', label: 'Profil', ikon: 'odam' },
]

export default function IlovaKursIlova() {
  const [yuklanmoqda, setYuklanmoqda] = useState(true)
  const [holat, setHolat] = useState(null)
  const [reytingKesh, setReytingKesh] = useState(null)
  const [tab, setTab] = useState('markaz')
  const [kursFiltr, setKursFiltr] = useState('')
  const [aktivTest, setAktivTest] = useState(null)
  const [aktivMashq, setAktivMashq] = useState(null)
  const [aktivVideolar, setAktivVideolar] = useState(false)
  const [fokusVideoId, setFokusVideoId] = useState(null)
  const [duelKod, setDuelKod] = useState('')
  const [ornatishModal, setOrnatishModal] = useState(false)
  const [deferredPrompt, setDeferredPrompt] = useState(null)
  const [ichkiBrauzer, setIchkiBrauzer] = useState(false)
  const [iosSafari, setIosSafari] = useState(false)
  const [standalone, setStandalone] = useState(false)
  const [kirishKorinmoqda, setKirishKorinmoqda] = useState(false)
  const [oflayn, setOflayn] = useState(false)

  // Har bir yangi sessiyada (ilovaga kirishda) bir marta movshen grafikali kirishni ko'rsatish
  useEffect(() => {
    try {
      if (!sessionStorage.getItem(KIRISH_SESSIYA)) {
        sessionStorage.setItem(KIRISH_SESSIYA, '1')
        setKirishKorinmoqda(true)
      }
    } catch {
      setKirishKorinmoqda(true)
    }
  }, [])

  // Keshdan 0ms da ochish (Stale-While-Revalidate)
  useEffect(() => {
    try {
      const saqlangan = localStorage.getItem(HOLAT_KESH)
      if (saqlangan) {
        const parsed = JSON.parse(saqlangan)
        if (parsed?.authenticated) {
          setHolat(parsed)
          setYuklanmoqda(false)
        }
      }
      const rSaq = localStorage.getItem(REYTING_KESH)
      if (rSaq) setReytingKesh(JSON.parse(rSaq))
    } catch {}
  }, [])

  const yukla = useCallback(async () => {
    try {
      const res = await ilovaFetch('/api/ilova/kurs/holat', {
        cache: 'no-store',
        timeoutMs: 20000,
        retry: 1,
      })
      const data = await res.json()
      if (res.ok) {
        setHolat(data)
        try {
          if (data.authenticated) {
            // Umumiylashgan keshda email/shaxsiy PII ni saqlamaymiz (shared qurilma xavfsizligi)
            const { user: _u, ...qolgan } = data
            const tozaUser = _u
              ? {
                  id: _u.id,
                  userId: _u.userId,
                  username: _u.username,
                  fullName: _u.fullName,
                  avatar: _u.avatar,
                  role: _u.role,
                  totalPoints: _u.totalPoints,
                  experience: _u.experience,
                  level: _u.level,
                  currentStreak: _u.currentStreak,
                  university: _u.university,
                  bio: _u.bio,
                  createdAt: _u.createdAt,
                  telegramUlanish: _u.telegramUlanish,
                }
              : null
            localStorage.setItem(HOLAT_KESH, JSON.stringify({ ...qolgan, user: tozaUser }))
          } else {
            localStorage.removeItem(HOLAT_KESH)
            localStorage.removeItem(REYTING_KESH)
          }
        } catch {}
        if (data.authenticated && data.kirishRuxsati) {
          // Reytingni fonda oldindan yuklab qo'yamiz (0ms almashish uchun)
          ilovaFetch('/api/ilova/kurs/reyting', { cache: 'no-store', timeoutMs: 12000 })
            .then((r) => (r.ok ? r.json() : null))
            .then((rd) => {
              if (rd?.success) {
                setReytingKesh(rd)
                try {
                  localStorage.setItem(REYTING_KESH, JSON.stringify(rd))
                } catch {}
              }
            })
            .catch(() => {})
        }
      }
    } catch {
      if (!holat) toast.error('Internet sekin yoki serverga ulanib bo‘lmadi')
    } finally {
      setYuklanmoqda(false)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    yukla()
  }, [yukla])

  // Tarmoq uzilib qaytganda avtomatik xabar berish va ma'lumotlarni yangilash
  useEffect(() => {
    if (typeof window === 'undefined') return undefined
    setOflayn(navigator.onLine === false)
    const onOffline = () => setOflayn(true)
    const onOnline = () => {
      setOflayn(false)
      yukla()
    }
    window.addEventListener('offline', onOffline)
    window.addEventListener('online', onOnline)
    return () => {
      window.removeEventListener('offline', onOffline)
      window.removeEventListener('online', onOnline)
    }
  }, [yukla])

  // PWA Service Worker + iOS/Telegram brauzer aniqlash + ?duel=XXXX havola
  useEffect(() => {
    if (typeof window === 'undefined') return undefined
    try {
      const sp = new URLSearchParams(window.location.search)
      const dKod = (sp.get('duel') || '').replace(/\D/g, '')
      if (dKod.length >= 4) {
        setDuelKod(dKod)
        setTab('duel')
        sp.delete('duel')
        const qolganQidir = sp.toString()
        const yangiUrl = `${window.location.pathname}${qolganQidir ? `?${qolganQidir}` : ''}`
        window.history.replaceState({}, '', yangiUrl)
      }
    } catch {}
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/ilova-sw.js', { scope: '/ilova/kurs/' }).catch(() => {})
    }
    const ua = navigator.userAgent || ''
    const tgYokiIg = /Telegram|Instagram|FBAN|FBAV|WebView/i.test(ua)
    setIchkiBrauzer(tgYokiIg)

    const isIos = /iPhone|iPad|iPod/i.test(ua)
    const isStandalone =
      Boolean(window.navigator.standalone) ||
      window.matchMedia('(display-mode: standalone)').matches
    setIosSafari(isIos && !isStandalone)
    setStandalone(isStandalone)

    const handler = (e) => {
      e.preventDefault()
      setDeferredPrompt(e)
    }
    window.addEventListener('beforeinstallprompt', handler)
    return () => window.removeEventListener('beforeinstallprompt', handler)
  }, [])

  const elonTanishdim = async (elonId) => {
    if (typeof navigator !== 'undefined' && navigator.vibrate) navigator.vibrate(10)
    // Optimistik darhol belgilash (kutishsiz)
    setHolat((prev) =>
      prev?.elonlar
        ? {
            ...prev,
            elonlar: prev.elonlar.map((e) => (e.id === elonId ? { ...e, tanishdim: true } : e)),
          }
        : prev,
    )
    try {
      const res = await ilovaFetch('/api/ilova/kurs/elon/tasdiq', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ elonId }),
        timeoutMs: 12000,
      })
      if (res.ok) {
        toast.success('Tanishildi!')
      }
      yukla()
    } catch {
      toast.error('Internet uzildi — qayta urinib ko‘ring')
      yukla()
    }
  }

  const testniOch = async (testId, tahlilUrinishId = null) => {
    try {
      const res = await ilovaFetch('/api/ilova/kurs/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          tahlilUrinishId ? { amal: 'tahlil', urinishId: tahlilUrinishId } : { amal: 'boshlash', testId },
        ),
        timeoutMs: 15000,
      })
      const data = await res.json()
      if (!res.ok) {
        toast.error(data.error || 'Testni ochib bo‘lmadi')
        return
      }
      if (tahlilUrinishId || data.avtoYakunlandi) {
        const testObj = holat?.testlar?.find((t) => t.id === testId) || { id: testId, nomi: 'Test', mavzuNomi: '' }
        setAktivTest({
          test: testObj,
          urinish: data.urinish,
          savollar: [],
          boshlangichNatija: data,
        })
        if (data.avtoYakunlandi) yukla()
        return
      }
      setAktivTest(data)
    } catch {
      toast.error('Tarmoq xatosi')
    }
  }

  const ornatishBosildi = async () => {
    if (deferredPrompt) {
      deferredPrompt.prompt()
      await deferredPrompt.userChoice
      setDeferredPrompt(null)
    } else {
      setOrnatishModal(true)
    }
  }

  return (
    <div className="min-h-screen bg-[#080d22] text-slate-100">
      {kirishKorinmoqda && (
        <IlovaKirishAnimatsiya onTugadi={() => setKirishKorinmoqda(false)} />
      )}

      {holat?.authenticated && holat?.kirishRuxsati && (
        <IlovaSuvBelgisi
          username={holat.user?.username || ''}
          userId={holat.user?.userId || ''}
          faolBlurHimoya={Boolean(aktivTest || aktivMashq || aktivVideolar)}
        />
      )}

      {oflayn && (
        <div className="bg-rose-500/25 border-b border-rose-400/40 px-4 py-2 text-[11px] font-semibold text-rose-100 text-center">
          Internet aloqasi uzildi — yechilgan javoblaringiz telefonda xavfsiz saqlanmoqda.
        </div>
      )}

      {/* Telegram/Instagram ichki brauzer ogohlantirishi */}
      {ichkiBrauzer && (
        <div className="bg-amber-500/20 border-b border-amber-400/30 px-4 py-2 text-[11px] text-amber-100 flex items-center justify-between gap-2">
          <span>
            Ilovani telefonga o‘rnatish va qulay ishlash uchun o‘ng yuqoridan{' '}
            <strong>Safari / Chrome da oching</strong>.
          </span>
          <button type="button" onClick={() => setIchkiBrauzer(false)} className="font-bold px-2">
            ✕
          </button>
        </div>
      )}

      {yuklanmoqda && !holat ? (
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
          <div className="h-28 rounded-2xl bg-white/5" />
        </div>
      ) : !holat?.authenticated ? (
        <IlovaAuthEkrani onSuccess={yukla} />
      ) : !holat?.kirishRuxsati ? (
        <IlovaReklamaSahifa
          user={holat.user}
          sozlama={holat.sozlama}
          faolKurslar={holat.faolKurslar}
          onYangila={yukla}
        />
      ) : aktivMashq ? (
        <IlovaMashqEkrani
          turi={aktivMashq}
          onOrqaga={() => setAktivMashq(null)}
          onYangila={yukla}
        />
      ) : aktivTest ? (
        <IlovaTestEkrani
          dastlabkiMalumot={aktivTest}
          saqlanganKalitlar={holat.kursProfilStat?.saqlanganKalitlar || []}
          onOrqaga={() => {
            setAktivTest(null)
            yukla()
          }}
          onYakunlandi={(xp = 0) => {
            if (xp > 0) {
              setHolat((prev) =>
                prev?.user
                  ? {
                      ...prev,
                      user: {
                        ...prev.user,
                        totalPoints: (prev.user.totalPoints || 0) + xp,
                        experience: (prev.user.experience || 0) + xp,
                      },
                    }
                  : prev,
              )
            }
            yukla()
          }}
        />
      ) : (
        <>
          {/* Tepada ixcham header */}
          <header className="sticky top-0 z-30 border-b border-white/10 bg-[#080d22]/90 backdrop-blur-md">
            <div className="mx-auto max-w-lg px-4 py-3 flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setKirishKorinmoqda(true)}
                title="Kirish animatsiyasini qayta ko‘rish"
                className="flex items-center gap-2.5 min-w-0 text-left"
              >
                <img src="/ilova/kurs/icon-192.png" alt="JDA Kimyo" className="h-9 w-9 rounded-xl shrink-0" />
                <div className="min-w-0">
                  <div className="text-sm font-extrabold text-white truncate">JDA Kimyo</div>
                  <div className="text-[11px] text-cyan-300 font-semibold truncate">
                    {holat.user?.totalPoints || 0} XP · Daraja {holat.user?.level || 1}
                  </div>
                </div>
              </button>

              {!standalone && (iosSafari || deferredPrompt) && (
                <button
                  type="button"
                  onClick={ornatishBosildi}
                  className="shrink-0 rounded-xl border border-cyan-400/40 bg-cyan-500/15 px-3 py-1.5 text-[11px] font-bold text-cyan-200"
                >
                  O‘rnatish
                </button>
              )}
            </div>
          </header>

          {/* Asosiy kontent (120Hz silliq almashish) */}
          <main key={`${tab}-${aktivVideolar ? 'v' : ''}`} className="jda-silliq-ekran mx-auto max-w-lg px-4 pt-4 pb-28 space-y-4">
            {/* 1. AXBOROT MARKAZI */}
            {tab === 'markaz' && aktivVideolar && (
              <IlovaVideolarBolimi
                videolar={holat.videolar || []}
                username={holat.user?.username || ''}
                userId={holat.user?.userId || ''}
                fokusVideoId={fokusVideoId}
                onTugallandi={() => yukla()}
                onOrqaga={() => {
                  setAktivVideolar(false)
                  setFokusVideoId(null)
                }}
              />
            )}

            {tab === 'markaz' && !aktivVideolar && (
              <div className="space-y-4">
                {/* Qisqa dashboard karta */}
                <div className="rounded-3xl border border-cyan-400/25 bg-gradient-to-br from-[#101b3f] to-[#1d1136] p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <div className="text-xs text-slate-300">Salom,</div>
                      <div className="text-lg font-extrabold text-white">
                        {holat.user?.fullName || holat.user?.username}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setTab('testlar')}
                      className="rounded-xl bg-gradient-to-r from-cyan-500 to-fuchsia-500 px-3.5 py-2 text-xs font-bold text-white shadow"
                    >
                      Testlarga o‘tish →
                    </button>
                  </div>
                  <div className="grid grid-cols-3 gap-2 text-center">
                    <div className="rounded-2xl bg-black/25 p-2.5">
                      <div className="text-base font-extrabold text-cyan-300">
                        {holat.meningKursReyting?.kursXp || 0}
                      </div>
                      <div className="text-[10px] text-slate-400">Kurs XP</div>
                    </div>
                    <div className="rounded-2xl bg-black/25 p-2.5">
                      <div className="text-base font-extrabold text-amber-300">
                        {holat.testlar?.filter((t) => !t.birinchiUrinish && t.haqiqiyHolat?.ochiq).length || 0}
                      </div>
                      <div className="text-[10px] text-slate-400">Yangi testlar</div>
                    </div>
                    <div className="rounded-2xl bg-black/25 p-2.5">
                      <div className="text-base font-extrabold text-fuchsia-300">
                        #{holat.meningKursReyting?.orin || '—'}
                      </div>
                      <div className="text-[10px] text-slate-400">Kurs o‘rni</div>
                    </div>
                  </div>
                </div>

                {/* Qizil mavzular ogohlantirishi yoki qayta yechishga undash */}
                {(holat.kursProfilStat?.qizilTestlarSoni || 0) > 0 ? (
                  <div className="rounded-2xl border-2 border-rose-500/70 bg-rose-950/45 p-3.5 flex items-center justify-between gap-3 shadow-[0_0_24px_rgba(244,63,94,0.16)]">
                    <div className="flex items-start gap-2.5 min-w-0">
                      <Ikon nom="ogohlantirish" olcham={18} className="text-rose-400 shrink-0 mt-0.5" />
                      <div className="min-w-0">
                        <div className="text-xs font-extrabold text-rose-200">
                          Diqqat: {holat.kursProfilStat.qizilTestlarSoni} ta mavzu o‘zlashtirilmagan!
                        </div>
                        <div className="text-[11px] text-rose-100/85 mt-0.5">
                          3+ marta 80% dan past yechilgan. Qayta yechib 80%+ oling (+10 XP).
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setTab('testlar')}
                      className="shrink-0 rounded-xl bg-rose-500 px-3 py-2 text-xs font-extrabold text-white"
                    >
                      Tuzatish
                    </button>
                  </div>
                ) : (holat.kursProfilStat?.qaytaYechishSoni || 0) > 0 ? (
                  <div className="rounded-2xl border border-amber-400/35 bg-amber-500/10 p-3.5 flex items-center justify-between gap-3">
                    <div className="flex items-start gap-2.5 min-w-0">
                      <Ikon nom="qayta" olcham={17} className="text-amber-300 shrink-0 mt-0.5" />
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-amber-200">
                          {holat.kursProfilStat.qaytaYechishSoni} ta mavzuda +10 XP bonus kutmoqda
                        </div>
                        <div className="text-[11px] text-slate-300 mt-0.5">
                          Mavzuni qayta yechib 80%+ ga yetkazing va mustahkamlang!
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setTab('testlar')}
                      className="shrink-0 rounded-xl bg-amber-400/20 border border-amber-400/40 px-3 py-2 text-xs font-bold text-amber-200"
                    >
                      Ochish
                    </button>
                  </div>
                ) : null}

                {/* Video Kutubxona (Dars va Masala Usuli videolari) */}
                {(holat.videolar?.length > 0 || holat.adminmi) && (
                  <button
                    type="button"
                    onClick={() => setAktivVideolar(true)}
                    className="jda-bosish w-full rounded-2xl border border-cyan-400/25 bg-[#0d142c] px-4 py-3 flex items-center justify-between gap-3 text-left"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-cyan-500/15 text-cyan-300">
                        <Ikon nom="video" olcham={20} />
                      </span>
                      <div className="min-w-0">
                        <div className="text-xs font-extrabold text-white">Video Kutubxona</div>
                        <div className="text-[11px] text-slate-400 truncate">
                          {(holat.videolar || []).length > 0
                            ? `${holat.videolar.length} ta dars va usul videosi tayyor`
                            : 'Hali tasdiqlangan videolar yo‘q (Admin)'}
                        </div>
                      </div>
                    </div>
                    <span className="shrink-0 rounded-lg bg-cyan-500/20 px-2.5 py-1 text-[11px] font-bold text-cyan-200">
                      Ochish →
                    </span>
                  </button>
                )}

                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-extrabold text-white">Axborot markazi</h2>
                  <span className="text-[11px] text-slate-400">{holat.elonlar?.length || 0} ta xabar</span>
                </div>

                {!holat.elonlar || holat.elonlar.length === 0 ? (
                  <div className="rounded-2xl border border-white/10 bg-[#0d142c] py-10 text-center text-xs text-slate-400">
                    Hozircha e'lonlar yo‘q.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {holat.elonlar.map((el) => (
                      <article
                        key={el.id}
                        className={`rounded-2xl border p-4 space-y-3 ${
                          el.pin
                            ? 'border-amber-400/40 bg-[#121936]'
                            : 'border-white/10 bg-[#0d142c]'
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                          <div className="flex items-center gap-1.5">
                            {el.pin && (
                              <span className="rounded-full bg-amber-400/20 px-2 py-0.5 font-bold text-amber-200">
                                Muhim
                              </span>
                            )}
                            <span className="rounded-full bg-cyan-500/15 px-2.5 py-0.5 font-semibold text-cyan-200">
                              {el.kursNomi}
                            </span>
                          </div>
                          <span className="text-slate-400">{qachon(el.createdAt)}</span>
                        </div>

                        <h3 className="text-base font-bold text-white">{el.sarlavha}</h3>
                        <p className="text-xs text-slate-200 leading-relaxed whitespace-pre-line">{el.matn}</p>

                        {el.rasmUrl && (
                          <img
                            src={el.rasmUrl}
                            alt={el.sarlavha}
                            className="w-full max-h-64 rounded-xl border border-white/10 object-cover"
                          />
                        )}

                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          {el.faylUrl && (
                            <a
                              href={el.faylUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-3 py-2 text-xs font-bold text-white"
                            >
                              <Ikon nom="fayl" olcham={14} />
                              {el.faylNomi || 'PDF faylni ochish'}
                            </a>
                          )}
                          {el.havola && (
                            <a
                              href={el.havola}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1.5 rounded-xl bg-cyan-500/20 border border-cyan-400/40 px-3 py-2 text-xs font-bold text-cyan-200"
                            >
                              <Ikon nom="tashqi" olcham={14} />
                              {el.havolaMatn || 'Havolani ochish'}
                            </a>
                          )}
                          <button
                            type="button"
                            disabled={el.tanishdim}
                            onClick={() => elonTanishdim(el.id)}
                            className={`ml-auto inline-flex items-center gap-1 rounded-xl px-3 py-2 text-xs font-bold ${
                              el.tanishdim
                                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/30'
                                : 'bg-white/15 text-white hover:bg-white/20'
                            }`}
                          >
                            <Ikon nom="belgi" olcham={14} />
                            {el.tanishdim ? 'Tanishdim ✓' : 'Tanishdim'}
                          </button>
                        </div>
                      </article>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* 2. TESTLAR */}
            {tab === 'testlar' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-base font-extrabold text-white">Mavzu testlari</h2>
                  {holat.biriktirilganKurslar?.length > 1 && (
                    <select
                      value={kursFiltr}
                      onChange={(e) => setKursFiltr(e.target.value)}
                      className="rounded-xl border border-white/15 bg-[#0d142c] px-2.5 py-1.5 text-[16px] sm:text-xs text-white"
                    >
                      <option value="">Barcha kurslar</option>
                      {holat.biriktirilganKurslar.map((k) => (
                        <option key={k.id} value={k.id}>
                          {k.nomi}
                        </option>
                      ))}
                    </select>
                  )}
                </div>

                {(() => {
                  const royxat = (holat.testlar || []).filter(
                    (t) => !kursFiltr || t.kursId === kursFiltr,
                  )
                  if (royxat.length === 0) {
                    return (
                      <div className="rounded-2xl border border-white/10 bg-[#0d142c] py-10 text-center text-xs text-slate-400">
                        Hozircha testlar joylanmagan.
                      </div>
                    )
                  }
                  return (
                    <div className="space-y-3">
                      {royxat.map((t) => {
                        const h = t.haqiqiyHolat || {}
                        const birinchi = t.birinchiUrinish
                        const jarayonda = t.jarayondaUrinish
                        const oz = t.ozlashtirish || {}
                        const qizilKarta = Boolean(oz.qizil)
                        const ozlashtirilgan = Boolean(oz.ozlashtirildi)
                        const qaytaBonus = Boolean(oz.qaytaBonusMumkin)
                        return (
                          <div
                            key={t.id}
                            className={`rounded-2xl p-4 space-y-3 transition-colors ${
                              qizilKarta
                                ? 'border-2 border-rose-500/80 bg-gradient-to-br from-rose-950/60 via-[#1a0d1e] to-[#0d142c] shadow-[0_0_24px_rgba(244,63,94,0.2)]'
                                : ozlashtirilgan
                                  ? 'border border-emerald-400/30 bg-[#0d142c]'
                                  : 'border border-white/10 bg-[#0d142c]'
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <div className="text-[11px] font-semibold text-cyan-300">
                                  {t.kurs?.nomi} · {t.mavzuNomi}
                                </div>
                                <h3 className="text-base font-bold text-white mt-0.5">{t.nomi}</h3>
                              </div>
                              <span
                                className={`shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                                  qizilKarta
                                    ? 'bg-rose-500 text-white'
                                    : h.ochiq
                                      ? 'bg-emerald-500/20 text-emerald-300'
                                      : h.holat === 'kutilmoqda'
                                        ? 'bg-sky-500/20 text-sky-300'
                                        : 'bg-rose-500/20 text-rose-300'
                                }`}
                              >
                                {qizilKarta
                                  ? 'Qizil holat!'
                                  : h.ochiq
                                    ? 'Ochiq'
                                    : h.holat === 'kutilmoqda'
                                      ? 'Kutilmoqda'
                                      : h.holat === 'qoralama'
                                        ? 'Yashirin (Admin)'
                                        : 'Yopiq'}
                              </span>
                            </div>

                            <div className="flex flex-wrap gap-2 text-[11px] text-slate-300">
                              <span>{t.savollarSoni} savol</span>
                              <span>·</span>
                              <span>{t.vaqtDaqiqa} daqiqa</span>
                              <span>·</span>
                              <span className="text-emerald-300 font-semibold">+{t.urinishXp || 20} XP</span>
                              <span>·</span>
                              <span className="text-amber-300 font-semibold">24s TOP-5 +100 XP</span>
                            </div>

                            {h.holat === 'kutilmoqda' && t.boshlanishVaqti && (
                              <div className="text-[11px] text-sky-300">
                                Ochilish vaqti: {sanaVaqt(t.boshlanishVaqti)}
                              </div>
                            )}

                            {/* Ketma-ket 3+ marta <80% QIZIL OGOHLANTIRISH */}
                            {qizilKarta && (
                              <div className="rounded-xl border border-rose-500/60 bg-rose-500/20 px-3 py-2 flex items-start gap-2 text-xs text-rose-100">
                                <Ikon nom="ogohlantirish" olcham={16} className="text-rose-300 shrink-0 mt-0.5" />
                                <div>
                                  <strong className="text-white">Diqqat: mavzu o‘zlashtirilmagan!</strong>{' '}
                                  Ketma-ket <strong>{oz.urinishSoni} marta</strong> 80% dan past natija (eng yaxshi:{' '}
                                  {oz.engYaxshiFoiz}%). Qizildan chiqish va <strong>+10 XP</strong> olish uchun 80%+ ga
                                  yeching!
                                </div>
                              </div>
                            )}

                            {/* 1..2 marta <80% bo'lganda qayta yechishga undash */}
                            {!qizilKarta && qaytaBonus && (
                              <div className="rounded-xl border border-amber-400/35 bg-amber-500/10 px-3 py-2 flex items-center gap-2 text-[11px] text-amber-100">
                                <Ikon nom="qayta" olcham={14} className="text-amber-300 shrink-0" />
                                <span>
                                  Eng yaxshi natija: <strong>{oz.engYaxshiFoiz}%</strong>. Qayta yechib{' '}
                                  <strong>80%+</strong> ga chiqsangiz <strong>+10 XP o‘zlashtirish bonusi</strong>{' '}
                                  olasiz!
                                </span>
                              </div>
                            )}

                            {birinchi && (
                              <div className="rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 flex items-center justify-between gap-2 text-xs">
                                <div className="flex flex-wrap items-center gap-2 min-w-0">
                                  <span className="text-slate-200">
                                    1-urinish: <strong>{birinchi.ball}/{birinchi.jamiSavollar}</strong> ({birinchi.foiz}%)
                                  </span>
                                  {ozlashtirilgan && (
                                    <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                                      O‘zlashtirildi ✓ ({oz.engYaxshiFoiz}%)
                                    </span>
                                  )}
                                </div>
                                <div className="flex items-center gap-2.5 shrink-0">
                                  {t.topMukofot && (
                                    <span className="font-bold text-amber-300">
                                      #{t.topMukofot.orin} · +{t.topMukofot.xp} XP
                                    </span>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => testniOch(t.id, birinchi.id)}
                                    className="text-cyan-300 font-bold underline"
                                  >
                                    Tahlil
                                  </button>
                                </div>
                              </div>
                            )}

                            {t.videoQulflangan && t.majburiyVideoProgress && (
                              <div className="rounded-xl border border-amber-400/40 bg-amber-500/10 px-3 py-2 flex items-start gap-2 text-[11px] text-amber-100">
                                <Ikon nom="qulf" olcham={15} className="text-amber-300 shrink-0 mt-0.5" />
                                <div>
                                  Testni ochish uchun avval{' '}
                                  <strong className="text-white">{t.majburiyVideoProgress.nomi}</strong>{' '}
                                  {t.majburiyVideoProgress.bolim === 'dars' || t.majburiyVideoProgress.avtomatikNazariy
                                    ? 'nazariy videosini'
                                    : 'videosini'}{' '}
                                  oxirigacha ko‘ring ({t.majburiyVideoProgress.foiz}%).
                                </div>
                              </div>
                            )}

                            <div className="flex items-center gap-2">
                              {t.videoQulflangan && t.majburiyVideoProgress ? (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setFokusVideoId(t.majburiyVideoProgress.videoId)
                                    setAktivVideolar(true)
                                    setTab('markaz')
                                    window.scrollTo({ top: 0, behavior: 'instant' })
                                  }}
                                  className="jda-bosish flex-1 rounded-xl bg-amber-400 text-slate-950 py-2.5 text-xs font-extrabold shadow"
                                >
                                  1-qadam: Videoni ko‘rish →
                                </button>
                              ) : (h.ochiq || holat.adminmi) && (
                                <button
                                  type="button"
                                  onClick={() => testniOch(t.id)}
                                  className={`flex-1 rounded-xl py-2.5 text-xs font-extrabold shadow ${
                                    jarayonda || !birinchi
                                      ? 'bg-gradient-to-r from-cyan-500 to-fuchsia-500 text-white'
                                      : qizilKarta
                                        ? 'bg-gradient-to-r from-rose-500 to-amber-500 text-white'
                                        : qaytaBonus
                                          ? 'bg-gradient-to-r from-amber-400 to-cyan-400 text-slate-950'
                                          : 'border border-white/15 bg-white/10 text-slate-100'
                                  }`}
                                >
                                  {jarayonda
                                    ? 'Davom ettirish →'
                                    : !birinchi
                                      ? 'Testni boshlash (+20 XP)'
                                      : qizilKarta
                                        ? 'Qizildan chiqarish: 80%+ (+10 XP)'
                                        : qaytaBonus
                                          ? '80%+ ga ko‘tarish (+10 XP bonus)'
                                          : 'Mustahkamlash uchun qayta yechish'}
                                </button>
                              )}
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  )
                })()}
              </div>
            )}

            {/* 2.5 JONLI 1v1 DUEL */}
            {tab === 'duel' && (
              <IlovaDuelBolimi
                joriyUserId={holat.user?.id}
                boshlangichDuelKod={duelKod}
                onDuelKodIshlatildi={() => setDuelKod('')}
                onXpQoshildi={(xp) => {
                  if (xp > 0) {
                    setHolat((prev) =>
                      prev?.user
                        ? {
                            ...prev,
                            user: {
                              ...prev.user,
                              totalPoints: (prev.user.totalPoints || 0) + xp,
                              experience: (prev.user.experience || 0) + xp,
                            },
                          }
                        : prev,
                    )
                  }
                  yukla()
                }}
              />
            )}

            {/* 3. REYTING */}
            {tab === 'reyting' && (
              <IlovaReytingBolimi
                joriyUserId={holat.user?.id}
                boshlangichMalumot={reytingKesh}
              />
            )}

            {/* 4. PROFIL */}
            {tab === 'profil' && (
              <IlovaProfilBolimi
                holat={holat}
                onYangila={yukla}
                onTestTahlil={(testId, urinishId) => testniOch(testId, urinishId)}
                onMashq={(turi) => setAktivMashq(turi)}
                onOrnatish={ornatishBosildi}
                onKirishQayta={() => setKirishKorinmoqda(true)}
                standalone={standalone}
              />
            )}
          </main>

          {/* Pastki Bottom Navigation (iPhone safe-area bilan) */}
          <nav
            className="fixed bottom-0 inset-x-0 z-40 border-t border-white/10 bg-[#0a1026]/95 backdrop-blur-lg"
            style={{ paddingBottom: 'max(8px, env(safe-area-inset-bottom))' }}
          >
            <div className="mx-auto max-w-lg grid grid-cols-5 px-1.5 pt-1.5">
              {NAV.map((item) => {
                const aktiv = tab === item.id
                const qizilNuqta =
                  item.id === 'testlar' && (holat.kursProfilStat?.qizilTestlarSoni || 0) > 0
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setAktivVideolar(false)
                      if (tab !== item.id) {
                        if (typeof navigator !== 'undefined' && navigator.vibrate) navigator.vibrate(6)
                        setTab(item.id)
                        window.scrollTo({ top: 0, behavior: 'instant' })
                      }
                    }}
                    className={`jda-bosish relative flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-xl ${
                      aktiv ? 'text-cyan-300' : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <span className="relative">
                      <Ikon nom={item.ikon} olcham={20} />
                      {qizilNuqta && (
                        <span className="absolute -top-0.5 -right-1.5 h-2.5 w-2.5 rounded-full bg-rose-500 ring-2 ring-[#0a1026]" />
                      )}
                    </span>
                    <span className={`text-[10.5px] ${aktiv ? 'font-extrabold' : 'font-medium'}`}>
                      {item.label}
                    </span>
                  </button>
                )
              })}
            </div>
          </nav>
        </>
      )}

      {/* iPhone / Android O'rnatish yo'riqnomasi modali */}
      {ornatishModal && (
        <div
          onClick={() => setOrnatishModal(false)}
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-3xl border border-cyan-400/30 bg-[#0d142c] p-5 space-y-3"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-white">Ilova qilib o‘rnatish</h3>
              <button type="button" onClick={() => setOrnatishModal(false)} className="text-slate-400">
                ✕
              </button>
            </div>
            <div className="space-y-2.5 text-xs text-slate-200 leading-relaxed">
              <div className="rounded-xl bg-white/5 p-3">
                <div className="font-bold text-cyan-300 mb-1">iPhone (Safari)</div>
                <p>1. Pastki paneldagi <strong>Ulashish (Share ⬆️)</strong> tugmasini bosing.</p>
                <p>2. Pastga tushib <strong>&quot;Bosh ekranga qo‘shish&quot; (Add to Home Screen)</strong> ni tanlang.</p>
              </div>
              <div className="rounded-xl bg-white/5 p-3">
                <div className="font-bold text-fuchsia-300 mb-1">Android (Chrome)</div>
                <p>1. Yuqori o‘ng burchakdagi <strong>⋮ menyu</strong> ni bosing.</p>
                <p>2. <strong>&quot;Ilovani o‘rnatish&quot; / &quot;Add to Home screen&quot;</strong> ni bosing.</p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
