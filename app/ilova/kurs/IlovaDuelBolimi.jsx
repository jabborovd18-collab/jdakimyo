'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import toast from 'react-hot-toast'
import BoyitilganMatn from '@/components/BoyitilganMatn'
import Ikon from '@/components/Ikon'
import { qachon } from '@/lib/sana'
import { ilovaFetch } from '@/lib/ilova-fetch'

export default function IlovaDuelBolimi({
  joriyUserId,
  boshlangichDuelKod = '',
  onDuelKodIshlatildi,
  onXpQoshildi,
}) {
  const [yuklanmoqda, setYuklanmoqda] = useState(true)
  const [lobby, setLobby] = useState(null)
  const [duel, setDuel] = useState(null)
  const [kursId, setKursId] = useState('')
  const [kiritKod, setKiritKod] = useState(boshlangichDuelKod || '')
  const [amalJarayonda, setAmalJarayonda] = useState(false)
  const [mahalliySoniya, setMahalliySoniya] = useState(45)
  const [aloqaSekin, setAloqaSekin] = useState(false)
  const xpBerildiRef = useRef(new Set())
  const yuborilayotganIndeksRef = useRef(null)
  const tugashMsRef = useRef(Date.now() + 45000)
  const xpCallbackRef = useRef(onXpQoshildi)
  xpCallbackRef.current = onXpQoshildi

  const lobbyYukla = useCallback(async () => {
    try {
      const res = await ilovaFetch('/api/ilova/kurs/duel', { cache: 'no-store', timeoutMs: 12000, retry: 1 })
      const data = await res.json()
      if (res.ok && data.success) {
        setLobby(data)
        if (!kursId && data.kurslar?.[0]?.id) {
          setKursId(data.kurslar[0].id)
        }
        if (data.aktivDuel) {
          setDuel(data.aktivDuel)
          const qol = data.aktivDuel.qolganSoniya || 45
          tugashMsRef.current = Date.now() + qol * 1000
          setMahalliySoniya(qol)
        }
      }
    } catch {
      toast.error('Duel ma’lumotlarini yuklashda internet sekinlashdi')
    } finally {
      setYuklanmoqda(false)
    }
  }, [kursId])

  useEffect(() => {
    lobbyYukla()
  }, [lobbyYukla])

  // Tashqaridan ?duel=XXXX havola bilan kelganda avtomatik qo'shilish
  useEffect(() => {
    if (!boshlangichDuelKod || yuklanmoqda) return
    const kod = boshlangichDuelKod.replace(/\D/g, '')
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
        const data = await res.json()
        if (toxtadi || !res.ok || !data.duel) return
        xatoSoni = 0
        setAloqaSekin(false)
        const yangi = data.duel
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

    const timer = setInterval(sinxronla, faolDuelHolat === 'kutmoqda' ? 1600 : 1300)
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
      if (!res.ok) {
        toast.error(data.error || 'Duel ochilmadi')
        return
      }
      setDuel(data.duel)
      const qol = data.duel.qolganSoniya || 45
      tugashMsRef.current = Date.now() + qol * 1000
      setMahalliySoniya(qol)
    } catch {
      toast.error('Tarmoq xatosi')
    } finally {
      setAmalJarayonda(false)
    }
  }

  async function kodBilanQoshil(kodQiymat) {
    const toza = String(kodQiymat ?? kiritKod).replace(/\D/g, '')
    if (toza.length < 4) {
      toast.error('4 xonali kodni kiriting')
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
      if (!res.ok) {
        toast.error(data.error || 'Qo‘shilib bo‘lmadi')
        return
      }
      if (typeof navigator !== 'undefined' && navigator.vibrate) navigator.vibrate([30, 50, 30])
      setDuel(data.duel)
      const qol = data.duel.qolganSoniya || 45
      tugashMsRef.current = Date.now() + qol * 1000
      setMahalliySoniya(qol)
    } catch {
      toast.error('Tarmoq xatosi')
    } finally {
      setAmalJarayonda(false)
    }
  }

  const javobYubor = async (varId) => {
    if (!duel || duel.meningJoriyJavobim || amalJarayonda) return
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
      const data = await res.json()
      if (res.ok && data.duel) {
        if (data.duel.holat === 'yakunlandi' && !xpBerildiRef.current.has(data.duel.id)) {
          xpBerildiRef.current.add(data.duel.id)
          if (data.duel.golibUserId === joriyUserId && data.duel.berilganXp > 0 && xpCallbackRef.current) {
            xpCallbackRef.current(data.duel.berilganXp)
          }
        }
        setDuel(data.duel)
        const qol = data.duel.qolganSoniya || 45
        tugashMsRef.current = Date.now() + qol * 1000
        setMahalliySoniya(qol)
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

  const duelBekor = async () => {
    if (!duel) return
    if (duel.holat === 'jarayonda') {
      if (!window.confirm('Duelni tark etsangiz raqibingizga texnik g‘alaba yoziladi. Chiqasizmi?')) {
        return
      }
    }
    try {
      const res = await ilovaFetch('/api/ilova/kurs/duel', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ amal: 'bekor', duelId: duel.id }),
        timeoutMs: 12000,
      })
      const data = await res.json().catch(() => ({}))
      if (data?.duel?.holat === 'yakunlandi') {
        setDuel(data.duel)
      } else {
        setDuel(null)
        lobbyYukla()
      }
    } catch {
      toast.error('Internet uzildi — bekor qilib bo‘lmadi')
    }
  }

  // 1. KUTISH XONASI
  if (duel?.holat === 'kutmoqda') {
    const ulashUrl =
      typeof window !== 'undefined'
        ? `${window.location.origin}/ilova/kurs?duel=${duel.kod}`
        : `https://www.jdakimyo.uz/ilova/kurs?duel=${duel.kod}`
    const tgShare = `https://t.me/share/url?url=${encodeURIComponent(ulashUrl)}&text=${encodeURIComponent(
      `⚡ JDA Kimyo 1v1 Duelga chiq! Xona kodi: ${duel.kod}`,
    )}`
    const uzoqKutildi = (duel.kutishSoniya || 0) >= 25

    return (
      <div className="rounded-3xl border border-cyan-400/30 bg-gradient-to-br from-[#10193c] to-[#1d1136] p-5 text-center space-y-4">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-cyan-500/20 text-cyan-300 animate-pulse">
          <Ikon nom="chaqmoq" olcham={28} />
        </div>
        <div>
          <h2 className="text-lg font-extrabold text-white">
            {duel.turi === 'navbat' && !uzoqKutildi
              ? 'Kursdosh qidirilmoqda...'
              : 'Do‘stingizni duelga chaqiring!'}
          </h2>
          <p className="text-xs text-slate-300 mt-1">
            {uzoqKutildi
              ? 'Hozir navbatda bo‘sh kursdosh ko‘rinmadi — guruhga pastdagi kod yoki havolani yuboring!'
              : `${duel.kursNomi} · 5 ta savol · har savolga 45s`}
          </p>
        </div>

        <div className="rounded-2xl border border-white/15 bg-[#080d22] p-4 space-y-2">
          <div className="text-[11px] text-slate-400 uppercase tracking-wider font-bold">
            Duel xona kodi
          </div>
          <div className="font-mono text-3xl font-extrabold tracking-[0.28em] text-cyan-300">
            {duel.kod}
          </div>
          <div className="flex gap-2 pt-1">
            <button
              type="button"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(ulashUrl)
                  toast.success('Duel havolasi nusxalandi!')
                } catch {}
              }}
              className="flex-1 rounded-xl border border-white/15 bg-white/10 py-2.5 text-xs font-bold text-white"
            >
              Havolani nusxalash
            </button>
            <a
              href={tgShare}
              target="_blank"
              rel="noreferrer"
              className="flex-1 rounded-xl bg-sky-500 py-2.5 text-xs font-bold text-slate-950 inline-flex items-center justify-center gap-1"
            >
              <Ikon nom="telegram" olcham={14} />
              Telegramga ulashish
            </a>
          </div>
        </div>

        <button
          type="button"
          onClick={duelBekor}
          className="text-xs font-bold text-rose-300 underline"
        >
          Kutishni bekor qilish
        </button>
      </div>
    )
  }

  // 2. JONLI JANG EKRANI
  if (duel?.holat === 'jarayonda' && duel.joriySavol) {
    const men = duel.menBirinchimi ? duel.birinchiUser : duel.ikkinchiUser
    const raqib = duel.menBirinchimi ? duel.ikkinchiUser : duel.birinchiUser
    const menBall = duel.menBirinchimi ? duel.birinchiBall : duel.ikkinchiBall
    const raqibBall = duel.menBirinchimi ? duel.ikkinchiBall : duel.birinchiBall
    const savol = duel.joriySavol

    return (
      <div className="space-y-3.5">
        {aloqaSekin && (
          <div className="rounded-xl border border-amber-400/40 bg-amber-500/15 px-3 py-1.5 text-center text-[11px] font-semibold text-amber-200">
            Internet sekinlashdi — qayta ulanmoqda...
          </div>
        )}
        {/* VS hisob taxtasi */}
        <div className="rounded-2xl border border-cyan-400/30 bg-[#0d142c] p-3 grid grid-cols-3 items-center gap-2">
          <div className="min-w-0">
            <div className="text-xs font-extrabold text-cyan-300 truncate">
              {men?.fullName || men?.username || 'Siz'}
            </div>
            <div className="text-xl font-extrabold text-white">{menBall}</div>
            <div className="text-[10px] text-slate-400">
              {duel.meningJoriyJavobim ? 'Belgilandi ✓' : 'O‘ylamoqda...'}
            </div>
          </div>

          <div className="text-center">
            <div className="text-[10px] font-bold uppercase text-fuchsia-300">
              {duel.joriyIndeks + 1} / {duel.savolSoni}
            </div>
            <div
              className={`mt-0.5 inline-block rounded-xl px-3 py-1 font-mono text-base font-extrabold ${
                mahalliySoniya <= 10
                  ? 'bg-rose-500/25 text-rose-200 animate-pulse'
                  : 'bg-white/10 text-white'
              }`}
            >
              {mahalliySoniya}s
            </div>
          </div>

          <div className="min-w-0 text-right">
            <div className="text-xs font-extrabold text-fuchsia-300 truncate">
              {raqib?.fullName || raqib?.username || 'Raqib'}
            </div>
            <div className="text-xl font-extrabold text-white">{raqibBall}</div>
            <div className="text-[10px] text-amber-300 font-semibold inline-flex items-center justify-end gap-1">
              {duel.raqibJavobBerdi ? (
                <>
                  <span>Javob berdi</span>
                  <Ikon nom="chaqmoq" olcham={11} />
                </>
              ) : (
                'O‘ylamoqda...'
              )}
            </div>
          </div>
        </div>

        {/* Savol (duel savoli almashganda silliq GPU o'tish) */}
        <div key={duel.joriyIndeks} className="jda-silliq-ekran space-y-3">
          <div className="rounded-2xl border border-white/10 bg-[#0e1633] p-4 space-y-2.5">
            {savol.mavzuNomi && (
              <div className="text-[11px] font-semibold text-cyan-300">{savol.mavzuNomi}</div>
            )}
            <div className="text-[15px] text-white leading-relaxed">
              <BoyitilganMatn matn={savol.matn} />
            </div>
            {savol.rasmUrl && (
              <img
                src={savol.rasmUrl}
                alt="Savol rasmi"
                className="mx-auto max-h-52 rounded-xl border border-white/10 object-contain"
              />
            )}
          </div>

          {/* Variantlar */}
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
                    tanlangan
                      ? 'border-cyan-400 bg-cyan-500/20 text-white'
                      : 'border-white/10 bg-[#0d142c] text-slate-200 disabled:opacity-60'
                  }`}
                >
                  <span
                    className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-xs font-bold ${
                      tanlangan ? 'bg-cyan-400 text-slate-950' : 'bg-white/10 text-slate-300'
                    }`}
                  >
                    {harf}
                  </span>
                  <div className="flex-1 min-w-0 text-sm leading-relaxed">
                    <BoyitilganMatn matn={v.matn} />
                  </div>
                </button>
              )
            })}
          </div>
        </div>

        {duel.meningJoriyJavobim && !duel.raqibJavobBerdi && (
          <div className="text-center text-xs text-cyan-200 animate-pulse">
            Javobingiz qabul qilindi — raqib javob berishi kutilmoqda...
          </div>
        )}

        <div className="text-center pt-1">
          <button type="button" onClick={duelBekor} className="text-[11px] text-slate-400 underline">
            Dueldan chiqish (taslim bo‘lish)
          </button>
        </div>
      </div>
    )
  }

  // 3. YAKUNLANGAN DUEL NATIJASI
  if (duel?.holat === 'yakunlandi') {
    const menYutdim = duel.golibUserId === joriyUserId
    const durang = !duel.golibUserId
    const menBall = duel.menBirinchimi ? duel.birinchiBall : duel.ikkinchiBall
    const raqibBall = duel.menBirinchimi ? duel.ikkinchiBall : duel.birinchiBall
    const menSon = duel.menBirinchimi ? duel.birinchiSoniya : duel.ikkinchiSoniya
    const raqibSon = duel.menBirinchimi ? duel.ikkinchiSoniya : duel.birinchiSoniya
    const raqib = duel.menBirinchimi ? duel.ikkinchiUser : duel.birinchiUser

    return (
      <div className="space-y-4">
        <div
          className={`rounded-3xl border p-5 text-center space-y-3 ${
            menYutdim
              ? 'border-emerald-400/40 bg-gradient-to-br from-emerald-950/60 to-[#0d142c]'
              : durang
                ? 'border-amber-400/40 bg-[#0d142c]'
                : 'border-rose-400/40 bg-gradient-to-br from-rose-950/50 to-[#0d142c]'
          }`}
        >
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
                <span className="text-[11px] text-amber-200">
                  Kunlik duel XP limiti (3 ta) yoki bu raqibdan bugungi limit to‘lgan — g‘alaba tarixga yozildi!
                </span>
              )}
            </div>
          )}
          <button
            type="button"
            onClick={() => {
              setDuel(null)
              lobbyYukla()
            }}
            className="w-full rounded-xl bg-gradient-to-r from-cyan-500 to-fuchsia-500 py-3 text-xs font-extrabold text-white"
          >
            Yana duel o‘ynash
          </button>
        </div>

        {/* Tahlil */}
        {duel.tahlil?.length > 0 && (
          <div className="space-y-2.5">
            <div className="text-xs font-bold text-slate-300">Savollar tahlili</div>
            {duel.tahlil.map((t) => {
              const meningTanlov = duel.menBirinchimi ? t.birinchiTanlov : t.ikkinchiTanlov
              const togri = meningTanlov === t.togriId
              return (
                <div
                  key={t.tartib}
                  className={`rounded-2xl border p-3.5 space-y-2 text-xs ${
                    togri ? 'border-emerald-500/30 bg-emerald-500/5' : 'border-rose-500/30 bg-rose-500/5'
                  }`}
                >
                  <div className="flex justify-between font-bold">
                    <span className="text-slate-300">{t.tartib}-savol</span>
                    <span className={togri ? 'text-emerald-300' : 'text-rose-300'}>
                      {togri ? 'To‘g‘ri ✓' : 'Xato ✗'}
                    </span>
                  </div>
                  <div className="text-white text-sm">
                    <BoyitilganMatn matn={t.matn} />
                  </div>
                  {t.izoh && (
                    <div className="rounded-xl bg-white/5 px-3 py-2 text-cyan-100">
                      <BoyitilganMatn matn={t.izoh} />
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </div>
    )
  }

  // 4. ASOSIY DUEL LOBBY
  const kurslar = lobby?.kurslar || []
  const stat = lobby?.statistika || { bugungiXpSoni: 0, kunlikLimit: 3, jamiGalaba: 0 }

  return (
    <div className="space-y-4">
      <div className="rounded-3xl border border-fuchsia-400/30 bg-gradient-to-br from-[#13193e] via-[#171138] to-[#241038] p-5 space-y-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="inline-flex items-center gap-1 rounded-full bg-fuchsia-500/20 px-2.5 py-0.5 text-[10px] font-extrabold text-fuchsia-200">
              <Ikon nom="chaqmoq" olcham={12} />
              JONLI 1v1 BELLASHUV
            </div>
            <h2 className="text-xl font-extrabold text-white mt-1.5">Kimyo Dueli</h2>
            <p className="text-xs text-slate-300 mt-0.5">
              5 ta savol · har savolga 45s · g‘olibga <strong>+15 XP</strong>
            </p>
          </div>
          <div className="text-right shrink-0 rounded-2xl bg-black/30 px-3 py-2">
            <div className="text-sm font-extrabold text-amber-300">{stat.jamiGalaba}</div>
            <div className="text-[10px] text-slate-400">G‘alaba</div>
          </div>
        </div>

        <div className="flex items-center justify-between rounded-2xl bg-black/25 px-3.5 py-2 text-xs">
          <span className="text-slate-300">Bugungi XP mukofot limiti</span>
          <span className="font-bold text-cyan-300">
            {stat.bugungiXpSoni} / {stat.kunlikLimit} (+15 XP dan)
          </span>
        </div>

        {kurslar.length > 1 && (
          <select
            value={kursId}
            onChange={(e) => setKursId(e.target.value)}
            className="w-full rounded-xl border border-white/15 bg-[#080d22] px-3 py-2.5 text-[16px] text-white outline-none"
          >
            {kurslar.map((k) => (
              <option key={k.id} value={k.id}>
                {k.nomi}
              </option>
            ))}
          </select>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <button
            type="button"
            disabled={amalJarayonda || yuklanmoqda}
            onClick={() => duelBoshla('navbat')}
            className="inline-flex items-center justify-center gap-1.5 rounded-2xl bg-gradient-to-r from-cyan-500 to-fuchsia-500 py-3.5 px-4 text-xs font-extrabold text-white shadow-lg active:scale-[0.98] disabled:opacity-50"
          >
            <Ikon nom="chaqmoq" olcham={15} />
            Tasodifiy kursdosh izlash
          </button>
          <button
            type="button"
            disabled={amalJarayonda || yuklanmoqda}
            onClick={() => duelBoshla('yaratish')}
            className="rounded-2xl border border-cyan-400/35 bg-cyan-500/15 py-3.5 px-4 text-xs font-extrabold text-cyan-100 active:scale-[0.98] disabled:opacity-50"
          >
            Do‘st uchun kod yaratish
          </button>
        </div>
      </div>

      {/* Kod orqali qo'shilish */}
      <form
        onSubmit={(e) => {
          e.preventDefault()
          kodBilanQoshil(kiritKod)
        }}
        className="rounded-2xl border border-white/10 bg-[#0d142c] p-4 space-y-2.5"
      >
        <label className="block text-xs font-bold text-slate-300">
          Do‘stingiz yuborgan 4 xonali kod bilan kirish
        </label>
        <div className="flex gap-2">
          <input
            type="text"
            inputMode="numeric"
            maxLength={6}
            value={kiritKod}
            onChange={(e) => setKiritKod(e.target.value.replace(/\D/g, ''))}
            placeholder="4829"
            className="flex-1 rounded-xl border border-white/15 bg-[#080d22] px-3.5 py-2.5 font-mono text-[16px] font-bold tracking-widest text-cyan-300 outline-none focus:border-cyan-400"
          />
          <button
            type="submit"
            disabled={amalJarayonda}
            className="rounded-xl bg-white/15 hover:bg-white/20 px-4 py-2.5 text-xs font-extrabold text-white"
          >
            Qo‘shilish
          </button>
        </div>
      </form>

      {/* Oxirgi duellar tarixi */}
      {lobby?.tarix?.length > 0 && (
        <div className="rounded-2xl border border-white/10 bg-[#0d142c] p-4 space-y-2.5">
          <div className="text-xs font-bold text-slate-300">Oxirgi duellarim</div>
          <div className="space-y-2">
            {lobby.tarix.map((d) => {
              const men1 = d.birinchiUser?.id === joriyUserId
              const raqib = men1 ? d.ikkinchiUser : d.birinchiUser
              const mBall = men1 ? d.birinchiBall : d.ikkinchiBall
              const rBall = men1 ? d.ikkinchiBall : d.birinchiBall
              const yutdim = d.golibUserId === joriyUserId
              const durang = !d.golibUserId
              return (
                <div
                  key={d.id}
                  className="rounded-xl bg-white/[0.04] px-3 py-2 flex items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-bold text-white truncate">
                      vs {raqib?.fullName || raqib?.username || 'Raqib'}
                    </div>
                    <div className="text-[11px] text-slate-400">{qachon(d.yakunlanganAt)}</div>
                  </div>
                  <div className="text-right shrink-0">
                    <div
                      className={`font-extrabold ${
                        yutdim ? 'text-emerald-300' : durang ? 'text-amber-300' : 'text-rose-300'
                      }`}
                    >
                      {mBall} : {rBall} {yutdim ? '✓' : ''}
                    </div>
                    {d.berilganXp > 0 && (
                      <div className="text-[10px] font-bold text-cyan-300">+{d.berilganXp} XP</div>
                    )}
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
