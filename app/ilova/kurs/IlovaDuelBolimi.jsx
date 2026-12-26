'use client'

import { bepulTest, FAQAT_BEPUL } from './ilovaBepulBosqich'
import { useCallback, useEffect, useRef, useState } from 'react'
import toast from 'react-hot-toast'
import Ikon from '@/components/Ikon'
import KimyoIkon from '@/components/ilova/KimyoIkonlar'
import { qachon } from '@/lib/sana'
import { ilovaFetch } from '@/lib/ilova-fetch'
import { scrollQulfla } from '@/lib/scroll-qulf'
import { IlovaDuelJangEkrani, IlovaDuelKutishEkrani, IlovaDuelNatijaEkrani } from './IlovaDuelJangEkrani'

export default function IlovaDuelBolimi({
  testBor = false,
  joriyUserId,
  boshlangichDuelKod = '',
  onDuelKodIshlatildi,
  testlarga,
  onXpQoshildi,
  orqaga,
}) {
  const [yuklanmoqda, setYuklanmoqda] = useState(true)
  const [lobbyXato, setLobbyXato] = useState(false)
  const [lobby, setLobby] = useState(null)
  const [duel, setDuel] = useState(null)
  const [kursId, setKursId] = useState('')
  const [kiritKod, setKiritKod] = useState(boshlangichDuelKod || '')
  const [amalJarayonda, setAmalJarayonda] = useState(false)
  const [mahalliySoniya, setMahalliySoniya] = useState(45)
  const [aloqaSekin, setAloqaSekin] = useState(false)
  const [taslimModal, setTaslimModal] = useState(false)
  const [vositaOchiq, setVositaOchiq] = useState(false)
  const kursIdRef = useRef(kursId)
  kursIdRef.current = kursId
  const duelRef = useRef(duel)
  duelRef.current = duel
  const bekorBandRef = useRef(false)
  const tirikRef = useRef(true)
  useEffect(() => {
    tirikRef.current = true
    return () => { tirikRef.current = false }
  }, [])
  const xpBerildiRef = useRef(new Set())
  const yuborilayotganIndeksRef = useRef(null)
  const tugashMsRef = useRef(Date.now() + 45000)
  const xpCallbackRef = useRef(onXpQoshildi)
  xpCallbackRef.current = onXpQoshildi

  const lobbyYukla = useCallback(async () => {
    setLobbyXato(false)
    setYuklanmoqda(true)
    try {
      const res = await ilovaFetch('/api/ilova/kurs/duel', { cache: 'no-store', timeoutMs: 12000, retry: 1 })
      const data = await res.json()
      if (!tirikRef.current) return
      if (res.ok && data.success) {
        if (FAQAT_BEPUL) {
          data.kurslar = (data.kurslar || []).filter(bepulTest)
          const mos = d => data.kurslar.some(k => k.id === d.kursId) || bepulTest(d)
          data.tarix = (data.tarix || []).filter(mos)
          if (data.aktivDuel && !mos(data.aktivDuel)) data.aktivDuel = null
        }
        setLobby(data)
        if (!data.kurslar?.some(k => k.id === kursIdRef.current) && data.kurslar?.[0]?.id) {
          setKursId(data.kurslar[0].id)
        }
        if (data.aktivDuel) {
          setDuel(data.aktivDuel)
          const qol = data.aktivDuel.qolganSoniya ?? 45
          tugashMsRef.current = Date.now() + qol * 1000
          setMahalliySoniya(qol)
        }
      } else setLobbyXato(true)
    } catch {
      if (tirikRef.current) setLobbyXato(true)
    } finally {
      if (tirikRef.current) setYuklanmoqda(false)
    }
  }, [])

  useEffect(() => {
    lobbyYukla()
  }, [lobbyYukla])

  // Tashqaridan ?duel=XXXX havola bilan kelganda avtomatik qo'shilish
  useEffect(() => {
    if (!boshlangichDuelKod || yuklanmoqda || (FAQAT_BEPUL && !lobby?.kurslar?.length)) return
    const kod = boshlangichDuelKod.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 6)
    if (onDuelKodIshlatildi) onDuelKodIshlatildi()
    if (kod.length >= 4) {
      kodBilanQoshil(kod)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [boshlangichDuelKod, yuklanmoqda])

  // Faol duel (kutmoqda / jarayonda) bo'lganda 1.3s da jonli sinxronlash
  const faolDuelId = duel?.id || null
  const faolDuelHolat = duel?.holat || null

  useEffect(() => {
    if (!faolDuelId || (faolDuelHolat !== 'kutmoqda' && faolDuelHolat !== 'jarayonda')) {
      return undefined
    }
    let toxtadi = false
    let sorovKetmoqda = false
    let xatoSoni = 0

    const sinxronla = async () => {
      if (sorovKetmoqda || toxtadi || document.hidden) return
      sorovKetmoqda = true
      try {
        const res = await ilovaFetch(`/api/ilova/kurs/duel?id=${encodeURIComponent(faolDuelId)}`, {
          cache: 'no-store',
          timeoutMs: 9500,
        })
        if (toxtadi) return
        if (res.status === 401) {
          toxtadi = true
          toast.error('Sessiya tugadi — qayta kiring.', { id: 'duel-auth-401' })
          return
        }
        const data = await res.json().catch(() => null)
        if (!res.ok || !data?.duel) {
          xatoSoni += 1
          if (xatoSoni >= 2) setAloqaSekin(true)
          return
        }
        xatoSoni = 0
        setAloqaSekin(false)
        const yangi = data.duel
        const eski = duelRef.current
        const eskirganPoll =
          eski &&
          eski.id === yangi.id &&
          ((eski.holat === 'yakunlandi' && yangi.holat !== 'yakunlandi') ||
            (eski.holat === 'jarayonda' &&
              yangi.holat === 'jarayonda' &&
              yangi.joriyIndeks < eski.joriyIndeks))
        if (eskirganPoll) return

        if (faolDuelHolat === 'kutmoqda' && yangi.holat === 'jarayonda') {
          if (typeof navigator !== 'undefined' && navigator.vibrate) navigator.vibrate([30, 50, 30])
          toast.success('Raqib topildi! Duel boshlandi!')
        }
        if (yangi.holat === 'yakunlandi' && !xpBerildiRef.current.has(yangi.id)) {
          xpBerildiRef.current.add(yangi.id)
          if (yangi.golibUserId === joriyUserId && yangi.berilganXp > 0 && xpCallbackRef.current) {
            xpCallbackRef.current(yangi.berilganXp)
          }
        }
        setDuel((prev) => {
          if (!prev || prev.id !== yangi.id) return yangi
          if (prev.holat === 'yakunlandi' && yangi.holat !== 'yakunlandi') return prev
          if (
            prev.holat === 'jarayonda' &&
            yangi.holat === 'jarayonda' &&
            yangi.joriyIndeks < prev.joriyIndeks
          ) {
            return prev
          }
          if (
            yuborilayotganIndeksRef.current === yangi.joriyIndeks &&
            prev.joriyIndeks === yangi.joriyIndeks &&
            prev.meningJoriyJavobim &&
            !yangi.meningJoriyJavobim
          ) {
            return { ...yangi, meningJoriyJavobim: prev.meningJoriyJavobim }
          }
          return yangi
        })
        if (yangi.holat === 'jarayonda') {
          tugashMsRef.current = Date.now() + (yangi.qolganSoniya || 0) * 1000
          setMahalliySoniya(yangi.qolganSoniya)
        }
      } catch {
        xatoSoni += 1
        if (xatoSoni >= 2) setAloqaSekin(true)
      } finally {
        sorovKetmoqda = false
      }
    }

    const timer = setInterval(sinxronla, faolDuelHolat === 'kutmoqda' ? 2500 : 2000)
    const onVisible = () => {
      if (!document.hidden) sinxronla()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      toxtadi = true
      clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [faolDuelId, faolDuelHolat, joriyUserId])

  // Haqiqiy vaqt bo'yicha silliq sekundomer
  useEffect(() => {
    if (duel?.holat !== 'jarayonda') return undefined
    const t = setInterval(() => {
      setMahalliySoniya(Math.max(0, Math.ceil((tugashMsRef.current - Date.now()) / 1000)))
    }, 500)
    return () => clearInterval(t)
  }, [duel?.holat, duel?.joriyIndeks])

  useEffect(() => {
    if (!orqaga || (duel?.holat !== 'jarayonda' && duel?.holat !== 'kutmoqda')) return undefined
    return orqaga(() => {
      if (vositaOchiq) {
        setVositaOchiq(false)
        return true
      }
      if (taslimModal) {
        setTaslimModal(false)
        return true
      }
      const d = duelRef.current
      if (d?.holat === 'jarayonda') {
        setTaslimModal(true)
        return true
      }
      if (d?.holat === 'kutmoqda' && !bekorBandRef.current) {
        bekorBandRef.current = true
        Promise.resolve(duelBekor(false)).finally(() => {
          bekorBandRef.current = false
        })
        return true
      }
      return false
    })
  }, [orqaga, duel?.id, duel?.holat, vositaOchiq, taslimModal])

  useEffect(() => {
    if (!taslimModal || typeof document === 'undefined') return undefined
    const qulfOch = scrollQulfla()
    const onKey = (e) => {
      if (e.key === 'Escape') setTaslimModal(false)
    }
    window.addEventListener('keydown', onKey)
    return () => {
      qulfOch()
      window.removeEventListener('keydown', onKey)
    }
  }, [taslimModal])

  const duelBoshla = async (amal) => {
    setAmalJarayonda(true)
    try {
      const res = await ilovaFetch('/api/ilova/kurs/duel', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ amal, kursId: kursId || lobby?.kurslar?.[0]?.id }),
        timeoutMs: 14000,
      })
      const data = await res.json()
      if (!tirikRef.current) return
      if (!res.ok) {
        toast.error(data.error || 'Duel ochilmadi')
        return
      }
      if (FAQAT_BEPUL && !lobby?.kurslar?.some(k => k.id === data.duel?.kursId)) {
        toast.error('Bu duel ochiq testlarga tegishli emas.')
        return
      }
      setDuel(data.duel)
      const qol = data.duel.qolganSoniya ?? 45
      tugashMsRef.current = Date.now() + qol * 1000
      setMahalliySoniya(qol)
    } catch {
      if (tirikRef.current) toast.error('Aloqani tekshiring va qayta urinib ko‘ring.')
    } finally {
      if (tirikRef.current) setAmalJarayonda(false)
    }
  }

  async function kodBilanQoshil(kodQiymat) {
    const toza = String(kodQiymat ?? kiritKod).replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 6)
    if (toza.length < 4) {
      toast.error('Duel kodini to‘liq kiriting (6 ta belgi)')
      return
    }
    setAmalJarayonda(true)
    try {
      const res = await ilovaFetch('/api/ilova/kurs/duel', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ amal: 'qoshilish', kod: toza }),
        timeoutMs: 14000,
      })
      const data = await res.json()
      if (!tirikRef.current) return
      if (!res.ok) {
        toast.error(data.error || 'Qo‘shilib bo‘lmadi')
        return
      }
      if (typeof navigator !== 'undefined' && navigator.vibrate) navigator.vibrate([30, 50, 30])
      if (FAQAT_BEPUL && !lobby?.kurslar?.some(k => k.id === data.duel?.kursId)) {
        toast.error('Bu duel ochiq testlarga tegishli emas.')
        return
      }
      setDuel(data.duel)
      const qol = data.duel.qolganSoniya ?? 45
      tugashMsRef.current = Date.now() + qol * 1000
      setMahalliySoniya(qol)
    } catch {
      if (tirikRef.current) toast.error('Aloqani tekshiring va qayta urinib ko‘ring.')
    } finally {
      if (tirikRef.current) setAmalJarayonda(false)
    }
  }

  const javobYubor = async (varId) => {
    if (!duel || duel.meningJoriyJavobim || amalJarayonda || Date.now() >= tugashMsRef.current) return
    const yuborIndeks = duel.joriyIndeks
    yuborilayotganIndeksRef.current = yuborIndeks
    if (typeof navigator !== 'undefined' && navigator.vibrate) navigator.vibrate(10)
    // Optimistik ko'rsatish
    setDuel((prev) => (prev ? { ...prev, meningJoriyJavobim: varId } : prev))
    try {
      const res = await ilovaFetch('/api/ilova/kurs/duel', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          amal: 'javob',
          duelId: duel.id,
          indeks: yuborIndeks,
          varId,
        }),
        timeoutMs: 14000,
      })
      const data = await res.json().catch(() => null)
      if (!tirikRef.current) return
      if (res.ok && data?.duel) {
        const yangi = data.duel
        const eski = duelRef.current
        const eskirganJavob =
          eski &&
          eski.id === yangi.id &&
          ((eski.holat === 'yakunlandi' && yangi.holat !== 'yakunlandi') ||
            (eski.holat === 'jarayonda' &&
              yangi.holat === 'jarayonda' &&
              yangi.joriyIndeks < eski.joriyIndeks))
        if (!eskirganJavob) {
          if (yangi.holat === 'yakunlandi' && !xpBerildiRef.current.has(yangi.id)) {
            xpBerildiRef.current.add(yangi.id)
            if (yangi.golibUserId === joriyUserId && yangi.berilganXp > 0 && xpCallbackRef.current) {
              xpCallbackRef.current(yangi.berilganXp)
            }
          }
          setDuel(yangi)
          if (yangi.holat === 'jarayonda') {
            const qol = yangi.qolganSoniya ?? 45
            tugashMsRef.current = Date.now() + qol * 1000
            setMahalliySoniya(qol)
          }
        }
      } else {
        setDuel((prev) =>
          prev && prev.joriyIndeks === yuborIndeks ? { ...prev, meningJoriyJavobim: null } : prev,
        )
        toast.error(data?.error || 'Javob saqlanmadi, qayta bosing')
      }
    } catch {
      setDuel((prev) =>
        prev && prev.joriyIndeks === yuborIndeks ? { ...prev, meningJoriyJavobim: null } : prev,
      )
      toast.error('Javob yuborishda uzilish — qayta bosing')
    } finally {
      if (yuborilayotganIndeksRef.current === yuborIndeks) {
        yuborilayotganIndeksRef.current = null
      }
    }
  }

  const duelBekor = async (tasdiqlangan = false) => {
    const joriyDuel = duelRef.current
    if (!joriyDuel) return
    if (joriyDuel.holat === 'jarayonda' && !tasdiqlangan) {
      setTaslimModal(true)
      return
    }
    setTaslimModal(false)
    try {
      const res = await ilovaFetch('/api/ilova/kurs/duel', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ amal: 'bekor', duelId: joriyDuel.id }),
        timeoutMs: 12000,
      })
      const data = await res.json().catch(() => ({}))
      if (!tirikRef.current) return
      if (data?.duel?.holat === 'yakunlandi') {
        setDuel(data.duel)
      } else {
        setDuel(null)
        lobbyYukla()
      }
    } catch {
      if (tirikRef.current) toast.error('Internet uzildi — bekor qilib bo‘lmadi')
    }
  }

  // 1. KUTISH XONASI
  if (duel?.holat === 'kutmoqda') {
    return <IlovaDuelKutishEkrani duel={duel} onBekor={() => duelBekor(false)} onToast={(m) => toast.success(m)} />
  }

  // 2. JONLI JANG EKRANI
  if (duel?.holat === 'jarayonda' && duel.joriySavol) {
    return (
      <IlovaDuelJangEkrani
        duel={duel}
        aloqaSekin={aloqaSekin}
        mahalliySoniya={mahalliySoniya}
        vositaOchiq={vositaOchiq}
        setVositaOchiq={setVositaOchiq}
        taslimModal={taslimModal}
        setTaslimModal={setTaslimModal}
        javobYubor={javobYubor}
        duelBekor={duelBekor}
      />
    )
  }

  // 3. YAKUNLANGAN DUEL NATIJASI
  if (duel?.holat === 'yakunlandi') {
    return (
      <IlovaDuelNatijaEkrani
        duel={duel}
        joriyUserId={joriyUserId}
        onQaytaOynash={() => {
          setDuel(null)
          lobbyYukla()
        }}
      />
    )
  }

  if (yuklanmoqda || lobbyXato) return (
    <section className="jda-glass rounded-[24px] p-6 text-center text-white" role="status">
      <h2 className="text-lg font-bold">Kimyo dueli</h2>
      <p className="mt-2 text-sm text-slate-300">{yuklanmoqda ? 'Duel ma’lumotlari yuklanmoqda…' : 'Duel ma’lumotlarini yuklab bo‘lmadi.'}</p>
      {!yuklanmoqda && (
        <button type="button" onClick={lobbyYukla} className="mt-4 min-h-11 rounded-xl bg-emerald-400/15 px-5 text-sm font-bold text-emerald-300">Qayta urinish</button>
      )}
    </section>
  )

  // 4. ASOSIY DUEL LOBBY
  const kurslar = lobby?.kurslar || []
  if (FAQAT_BEPUL && !kurslar.length) return (
    <section className="jda-glass space-y-4 rounded-[26px] p-6">
      <KimyoIkon nom="duel" olcham={36} />
      <h2 className="text-xl font-extrabold">Kimyo dueli</h2>
      <p className="text-sm text-[var(--ilova-muted)]">Hozircha bellashuv uchun ochiq test yo‘q.</p>
      <div className="flex flex-wrap gap-2">
        {testBor && <button type="button" className="min-h-12 grow rounded-2xl bg-emerald-300 px-4 font-bold text-[#032521]" onClick={testlarga}>Testlarga o‘tish</button>}
        <button type="button" className="min-h-12 grow rounded-2xl border border-[var(--ilova-border)] bg-[var(--ilova-surface)] px-4 font-semibold" onClick={lobbyYukla}>Yangilash</button>
      </div>
    </section>
  )
  const stat = lobby?.statistika || { bugungiXpSoni: 0, kunlikLimit: 3, jamiGalaba: 0 }

  const limitFoiz =
    stat.kunlikLimit > 0 ? Math.min(100, Math.round((stat.bugungiXpSoni / stat.kunlikLimit) * 100)) : 0

  return (
    <div className="space-y-4">
      {/* 3D Shisha Arena Hero Kartasi */}
      <section className="jda-oq-qolsin jda-shisha-hero rounded-[28px] p-5 space-y-4 text-white"
        style={{background: 'radial-gradient(ellipse at 15% 0%, #136457, transparent 54%), radial-gradient(ellipse at 96% 22%, #41346d, transparent 43%), linear-gradient(145deg,#06191e,#092937)'}}>
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-14 -left-14 h-40 w-60 rotate-12 rounded-full bg-white/[0.08] blur-2xl"
        />

        <div className="relative z-10 flex items-start justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full border border-cyan-400/35 bg-cyan-500/20 px-3 py-0.5 text-[11px] font-extrabold text-cyan-200 shadow-inner">
              <KimyoIkon nom="duel" olcham={13} />
              JONLI DUEL · 1 × 1
            </div>
            <h2 className="text-xl font-black text-white mt-2">Kimyo dueli</h2>
            <p className="text-xs text-slate-300 mt-0.5">
              10 ta savol · har biriga 45 soniya
            </p>
          </div>
          <div className="shrink-0 rounded-2xl border border-amber-400/35 bg-[#041d23]/90 px-3.5 py-2 text-center">
            <div className="flex items-center justify-center gap-1 text-base font-black text-amber-300">
              <Ikon nom="kubok" olcham={15} />
              {stat.jamiGalaba}
            </div>
            <div className="text-[11px] font-semibold text-slate-300">G‘alaba</div>
          </div>
        </div>

        {!FAQAT_BEPUL && <div className="relative z-10 rounded-2xl border border-emerald-300/25 bg-[#041d23]/90 shadow-inner px-3.5 py-2.5 space-y-1.5 text-xs">
          <div className="flex items-center justify-between">
            <span className="text-slate-300">Bugungi mukofotlar</span>
            <span className="font-extrabold text-emerald-300">
              {stat.bugungiXpSoni} / {stat.kunlikLimit}
            </span>
          </div>
          <div className="h-1.5 w-full rounded-full bg-white/15 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-cyan-400 transition-all"
              style={{ width: `${limitFoiz}%` }}
            />
          </div>
          <p className="text-slate-200 leading-relaxed">
            {stat.bugungiXpSoni >= stat.kunlikLimit
              ? 'Bugungi mukofotlar limiti tugadi. Yana o‘ynashingiz mumkin.'
              : 'G‘alaba uchun 15 XP olish mumkin. Bir raqibdan kuniga faqat bir marta.'}
          </p>
        </div>}

        <div aria-hidden="true" className="relative flex items-center justify-center gap-3 h-24 bg-[radial-gradient(ellipse_29%_30%_at_30%_70%,#00ffb543,transparent),radial-gradient(ellipse_29%_30%_at_70%_70%,#bc77ff54,transparent)]">
          <img alt="" src="/ilova/kurs/rasmlar/hero-kolba.webp" className="h-full w-20 rotate-[-12deg] object-contain drop-shadow-[0_0_9px_#07ffbb55]" />
          <span className="text-2xl font-black italic text-white">VS</span>
          <img alt="" src="/ilova/kurs/rasmlar/hero-kolba.webp" className="h-full w-20 rotate-12 object-contain hue-rotate-[128deg] drop-shadow-[0_0_9px_#00ffaa55]" />
        </div>
        {kurslar.length > 0 && <p className="relative z-10 text-sm font-bold text-white">Duel uchun testlar{kurslar.length === 1 ? ' · ' + kurslar[0].nomi : ''}</p>}
        {!yuklanmoqda && lobby && !kurslar.length && <p role="status">Hozircha duel uchun ochiq testlar yo‘q.</p>}
        {kurslar.length > 1 && (
          <select
            value={kursId}
            onChange={(e) => setKursId(e.target.value)}
            aria-label="Duel uchun testlar"
            className="jda-oq-qolsin relative z-10 w-full min-h-[44px] rounded-2xl border border-white/15 bg-[#041d23]/90 px-3.5 py-2.5 text-[16px] sm:text-xs font-bold text-white outline-none"
          >
            {kurslar.map((k) => (
              <option key={k.id} value={k.id} className="jda-oq-qolsin bg-slate-900 text-white">
                {k.nomi}
              </option>
            ))}
          </select>
        )}

        <div className="relative z-10 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <button
            type="button"
            disabled={amalJarayonda || yuklanmoqda || !kurslar.length}
            onClick={() => duelBoshla('navbat')}
            className="jda-bosish min-h-[48px] inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-br from-emerald-100 via-emerald-300 to-teal-400 py-3 px-4 text-sm font-extrabold text-[#032924] shadow-[inset_0_1px_1px_white,0_5px_18px_#00ffc329] disabled:opacity-50"
          >
            <Ikon nom="chaqmoq" olcham={15} />
            Tasodifiy raqib izlash
          </button>
          <button
            type="button"
            disabled={amalJarayonda || yuklanmoqda || !kurslar.length}
            onClick={() => duelBoshla('yaratish')}
            className="jda-bosish min-h-[48px] inline-flex items-center justify-center gap-2 rounded-2xl border border-cyan-400/35 bg-cyan-500/15 py-3 px-4 text-xs font-extrabold text-cyan-100 disabled:opacity-50"
          >
            <Ikon nom="ulashish" olcham={15} />
            Do‘st uchun kod yaratish
          </button>
        </div>
      </section>

      <form
        onSubmit={(e) => {
          e.preventDefault()
          kodBilanQoshil(kiritKod)
        }}
        className="jda-glass rounded-[24px] p-4 space-y-2.5"
      >
        <label htmlFor="jda-duel-kod" className="block text-sm font-extrabold text-slate-300">
          Do‘stingiz yuborgan duel kodi
        </label>
        <div className="flex gap-2">
          <input
            type="text"
            maxLength={6}
            value={kiritKod}
            onChange={(e) => setKiritKod(e.target.value.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 6))}
            id="jda-duel-kod" autoCapitalize="characters" spellCheck={false} placeholder="A7K9M2"
            className="min-w-0 flex-1 min-h-[46px] rounded-2xl border border-[var(--ilova-border)] bg-[var(--ilova-bg)] px-4 py-2 font-mono text-[16px] font-black uppercase tracking-widest text-cyan-300 outline-none focus:border-emerald-400"
          />
          <button
            type="submit"
            disabled={amalJarayonda}
            className="jda-bosish jda-oq-qolsin shrink-0 min-h-[46px] rounded-2xl bg-gradient-to-r from-emerald-800 to-teal-700 px-5 py-2.5 text-xs font-extrabold text-white shadow"
          >
            Qo‘shilish
          </button>
        </div>
      </form>

      {lobby?.tarix?.length > 0 && (
        <div className="rounded-[24px] border border-[var(--ilova-border)] bg-[var(--ilova-surface)] p-4 space-y-2.5">
          <div className="flex items-center gap-2 text-xs font-extrabold text-white">
            <Ikon nom="kubok" olcham={14} className="text-emerald-400" />
            Oxirgi duellarim
          </div>
          <div className="space-y-2">
            {lobby.tarix.map((d) => {
              const men1 = typeof d.menBirinchimi === 'boolean' ? d.menBirinchimi : d.birinchiUser?.id === joriyUserId
              const raqib = men1 ? d.ikkinchiUser : d.birinchiUser
              const mBall = men1 ? d.birinchiBall : d.ikkinchiBall
              const rBall = men1 ? d.ikkinchiBall : d.birinchiBall
              const yutdim = d.golibUserId === joriyUserId
              const durang = !d.golibUserId
              return (
                <div
                  key={d.id}
                  className="rounded-2xl border border-[var(--ilova-border)] bg-[var(--ilova-surface-2)] px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-bold text-white truncate">
                      vs {raqib?.fullName || raqib?.username || 'Raqib'}
                    </div>
                    <div className="text-[11px] text-slate-400">{qachon(d.yakunlanganAt)}</div>
                  </div>
                  <div className="text-right shrink-0 flex items-center gap-2">
                    {d.berilganXp > 0 && (
                      <span className="rounded-full bg-cyan-500/15 px-2 py-0.5 text-[11px] font-bold text-cyan-300">
                        +{d.berilganXp} XP
                      </span>
                    )}
                    <span
                      className={`rounded-full px-2.5 py-0.5 font-extrabold ${
                        yutdim
                          ? 'bg-emerald-500/20 text-emerald-300'
                          : durang
                            ? 'bg-amber-500/20 text-amber-300'
                            : 'bg-rose-500/20 text-rose-300'
                      }`}
                    >
                      {mBall} : {rBall} {yutdim ? '✓' : ''}
                    </span>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}
