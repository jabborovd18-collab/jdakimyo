'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { signIn } from 'next-auth/react'
import QRCode from 'qrcode'
import toast from 'react-hot-toast'
import Ikon from '@/components/Ikon'
import { ilovaFetch } from '@/lib/ilova-fetch'

function eskiKeshniTozala() {
  try {
    localStorage.removeItem('jda_ilova_holat_cache_v1')
    localStorage.removeItem('jda_ilova_reyting_cache_v1')
  } catch {}
}

const AUTH_TABS = [
  { id: 'kirish', label: 'Kirish' },
  { id: 'qr', label: 'QR kod' },
  { id: 'telegram', label: 'Telegram' },
  { id: 'email', label: 'Email' },
  { id: 'royxat', label: 'Yangi' },
]

export default function IlovaAuthEkrani({ onSuccess, hideQr = false, compact = false }) {
  const [tab, setTab] = useState('kirish')
  const [yuklanmoqda, setYuklanmoqda] = useState(false)
  const [xato, setXato] = useState('')

  // Kirish formasi
  const [login, setLogin] = useState('')
  const [password, setPassword] = useState('')

  // Ro'yxatdan o'tish formasi
  const [regIsm, setRegIsm] = useState('')
  const [regUser, setRegUser] = useState('')
  const [regEmail, setRegEmail] = useState('')
  const [regParol, setRegParol] = useState('')

  // Telegram holati
  const [tgToken, setTgToken] = useState('')
  const [tgUrl, setTgUrl] = useState('')
  const [tgQrUrl, setTgQrUrl] = useState('')

  // QR kod holati (kompyuterdan telefon orqali kirish)
  const [qrToken, setQrToken] = useState('')
  const [qrKod, setQrKod] = useState('')
  const [qrRasmUrl, setQrRasmUrl] = useState('')
  const [qrTugashMs, setQrTugashMs] = useState(0)
  const [qrQolganSoniya, setQrQolganSoniya] = useState(0)
  const [qrYuklanmoqda, setQrYuklanmoqda] = useState(false)
  const qrAvtoBoshlandiRef = useRef(false)

  // Email OTP holati
  const [otpEmail, setOtpEmail] = useState('')
  const [otpToken, setOtpToken] = useState('')
  const [otpKod, setOtpKod] = useState('')

  useEffect(() => {
    if (!hideQr && typeof window !== 'undefined' && window.innerWidth >= 768) {
      setTab('qr')
    }
  }, [hideQr])

  // Telegram tasdiq polling (ekran o'chiq paytda kutadi, Telegramdan qaytganda darhol tekshiradi)
  useEffect(() => {
    if (!tgToken) return undefined
    let toxtadi = false
    let sorovKetmoqda = false

    const tekshir = async () => {
      if (toxtadi || sorovKetmoqda || document.hidden) return
      sorovKetmoqda = true
      try {
        const res = await ilovaFetch(`/api/ilova/kurs/auth?token=${encodeURIComponent(tgToken)}`, {
          cache: 'no-store',
          timeoutMs: 10000,
        })
        const data = await res.json()
        if (toxtadi) return
        if (data.holat === 'tasdiqlangan') {
          clearInterval(timer)
          setYuklanmoqda(true)
          eskiKeshniTozala()
          const authRes = await signIn('ilova-kod', { token: tgToken, redirect: false })
          setYuklanmoqda(false)
          if (authRes?.ok) {
            toast.success('Telegram orqali kirdingiz!')
            setTgToken('')
            await onSuccess()
          } else {
            setXato('Sessiyani ochishda xatolik. Qayta urinib ko‘ring.')
          }
        } else if (data.holat === 'muddati_tugagan' || data.holat === 'bekor') {
          clearInterval(timer)
          setTgToken('')
          setTgUrl('')
          setXato('Telegram havolasi eskirgan. Qaytadan bosing.')
        }
      } catch {
        // tarmoq qisqa uzilsa keyingi intervalda urinib ko'radi
      } finally {
        sorovKetmoqda = false
      }
    }

    const timer = setInterval(tekshir, 2200)
    const onFocusOrVis = () => {
      if (!document.hidden) tekshir()
    }
    window.addEventListener('focus', onFocusOrVis)
    document.addEventListener('visibilitychange', onFocusOrVis)
    return () => {
      toxtadi = true
      clearInterval(timer)
      window.removeEventListener('focus', onFocusOrVis)
      document.removeEventListener('visibilitychange', onFocusOrVis)
    }
  }, [tgToken, onSuccess])

  const kirishYubor = async (e) => {
    e.preventDefault()
    setXato('')
    setYuklanmoqda(true)
    try {
      eskiKeshniTozala()
      const res = await signIn('credentials', {
        login: login.trim(),
        password,
        redirect: false,
      })
      if (!res?.ok) {
        setXato('Username/email yoki parol noto‘g‘ri.')
        return
      }
      toast.success('Xush kelibsiz!')
      await onSuccess()
    } catch {
      setXato('Kirishda xatolik yuz berdi')
    } finally {
      setYuklanmoqda(false)
    }
  }

  const royxatYubor = async (e) => {
    e.preventDefault()
    setXato('')
    setYuklanmoqda(true)
    try {
      const res = await ilovaFetch('/api/ilova/kurs/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          amal: 'royxat',
          fullName: regIsm,
          username: regUser,
          email: regEmail,
          password: regParol,
        }),
        timeoutMs: 15000,
      })
      const data = await res.json()
      if (!res.ok) {
        setXato(data.error || 'Ro‘yxatdan o‘tishda xatolik')
        return
      }
      eskiKeshniTozala()
      const authRes = await signIn('ilova-kod', { token: data.token, redirect: false })
      if (!authRes?.ok) {
        setXato('Hisob yaratildi, lekin kirishda xatolik. Kirish bo‘limidan kiring.')
        setTab('kirish')
        return
      }
      toast.success('Hisob ochildi va tizimga kirdingiz!')
      await onSuccess()
    } catch {
      setXato('Tarmoq xatosi')
    } finally {
      setYuklanmoqda(false)
    }
  }

  const tgBoshla = async () => {
    setXato('')
    setYuklanmoqda(true)
    try {
      const res = await ilovaFetch('/api/ilova/kurs/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ amal: 'tg_boshla' }),
        timeoutMs: 14000,
      })
      const data = await res.json()
      if (!res.ok) {
        setXato(data.error || 'Xatolik')
        return
      }
      setTgToken(data.token)
      setTgUrl(data.tgUrl)
      try {
        const qr = await QRCode.toDataURL(data.tgUrl, {
          width: 240,
          margin: 2,
          errorCorrectionLevel: 'M',
          color: { dark: '#070c29', light: '#ffffff' },
        })
        setTgQrUrl(qr)
      } catch {
        setTgQrUrl('')
      }
      window.open(data.tgUrl, '_blank', 'noopener,noreferrer')
    } catch {
      setXato('Tarmoq xatosi')
    } finally {
      setYuklanmoqda(false)
    }
  }

  const qrBoshla = useCallback(async () => {
    setXato('')
    setQrYuklanmoqda(true)
    setQrRasmUrl('')
    setQrToken('')
    setQrKod('')
    try {
      const res = await ilovaFetch('/api/ilova/kurs/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ amal: 'qr_boshla' }),
        timeoutMs: 14000,
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok || !data?.token) {
        setXato(data.error || 'QR kod yaratib bo‘lmadi')
        return
      }
      const manzil = `${window.location.origin}/ilova/kurs/qr/${data.token}`
      const qr = await QRCode.toDataURL(manzil, {
        width: 340,
        margin: 2,
        errorCorrectionLevel: 'M',
        color: { dark: '#070c29', light: '#ffffff' },
      })
      setQrToken(data.token)
      setQrKod(data.kod || '')
      setQrRasmUrl(qr)
      const tugash = data.tugashVaqti ? new Date(data.tugashVaqti).getTime() : Date.now() + 300000
      setQrTugashMs(tugash)
      setQrQolganSoniya(Math.max(0, Math.ceil((tugash - Date.now()) / 1000)))
    } catch {
      setXato('QR kod yaratishda tarmoq xatosi')
    } finally {
      setQrYuklanmoqda(false)
    }
  }, [])

  const qrMuddatiOtgan = !qrTugashMs || qrQolganSoniya <= 0

  useEffect(() => {
    if (tab !== 'qr') {
      qrAvtoBoshlandiRef.current = false
      return
    }
    if (!hideQr && !qrAvtoBoshlandiRef.current && !qrToken && !qrTugashMs && !qrYuklanmoqda) {
      qrAvtoBoshlandiRef.current = true
      qrBoshla()
    }
  }, [tab, hideQr, qrToken, qrTugashMs, qrYuklanmoqda, qrBoshla])

  useEffect(() => {
    if (!qrTugashMs || tab !== 'qr') return undefined
    const t = setInterval(() => {
      setQrQolganSoniya(Math.max(0, Math.ceil((qrTugashMs - Date.now()) / 1000)))
    }, 1000)
    return () => clearInterval(t)
  }, [qrTugashMs, tab])

  useEffect(() => {
    if (tab !== 'qr' || !qrToken || qrMuddatiOtgan) return undefined
    let toxtadi = false
    let sorovKetmoqda = false

    const tekshir = async () => {
      if (sorovKetmoqda || toxtadi || document.hidden) return
      sorovKetmoqda = true
      try {
        const res = await ilovaFetch(`/api/ilova/kurs/auth?token=${encodeURIComponent(qrToken)}`, {
          cache: 'no-store',
          timeoutMs: 10000,
        })
        const data = await res.json().catch(() => ({}))
        if (toxtadi) return
        if (data.holat === 'tasdiqlangan') {
          clearInterval(timer)
          setYuklanmoqda(true)
          eskiKeshniTozala()
          const authRes = await signIn('ilova-kod', { token: qrToken, redirect: false })
          setYuklanmoqda(false)
          if (authRes?.ok) {
            toast.success('Kompyuterda kirdingiz!')
            setQrToken('')
            await onSuccess()
          } else {
            setXato('Sessiya ochilmadi. Qayta urinib ko‘ring.')
          }
        } else if (data.holat === 'muddati_tugagan' || data.holat === 'bekor') {
          clearInterval(timer)
          setQrToken('')
          setQrKod('')
          setQrRasmUrl('')
          setQrQolganSoniya(0)
        }
      } catch {
        // internet qisqa uzilsa keyingi poll da tekshiradi
      } finally {
        sorovKetmoqda = false
      }
    }

    const timer = setInterval(tekshir, 2200)
    const onFocusOrVis = () => {
      if (!document.hidden) tekshir()
    }
    window.addEventListener('focus', onFocusOrVis)
    document.addEventListener('visibilitychange', onFocusOrVis)
    return () => {
      toxtadi = true
      clearInterval(timer)
      window.removeEventListener('focus', onFocusOrVis)
      document.removeEventListener('visibilitychange', onFocusOrVis)
    }
  }, [tab, qrToken, qrMuddatiOtgan, onSuccess])

  const emailKodYubor = async (e) => {
    e.preventDefault()
    setXato('')
    setYuklanmoqda(true)
    try {
      const res = await ilovaFetch('/api/ilova/kurs/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ amal: 'email_kod_yubor', email: otpEmail }),
        timeoutMs: 15000,
      })
      const data = await res.json()
      if (!res.ok) {
        setXato(data.error || 'Kod yuborilmadi')
        return
      }
      setOtpToken(data.token)
      toast.success('6 xonali kod pochtangizga yuborildi!')
    } catch {
      setXato('Tarmoq xatosi')
    } finally {
      setYuklanmoqda(false)
    }
  }

  const emailKodTekshir = async (e) => {
    e.preventDefault()
    setXato('')
    setYuklanmoqda(true)
    try {
      const res = await ilovaFetch('/api/ilova/kurs/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ amal: 'email_kod_tekshir', token: otpToken, kod: otpKod }),
        timeoutMs: 14000,
      })
      const data = await res.json()
      if (!res.ok) {
        setXato(data.error || 'Kod noto‘g‘ri')
        return
      }
      eskiKeshniTozala()
      const authRes = await signIn('ilova-kod', { token: data.token, redirect: false })
      if (!authRes?.ok) {
        setXato('Sessiya ochilmadi')
        return
      }
      toast.success('Muvaffaqiyatli kirdingiz!')
      await onSuccess()
    } catch {
      setXato('Tarmoq xatosi')
    } finally {
      setYuklanmoqda(false)
    }
  }

  const korinadiganTablar = hideQr ? AUTH_TABS.filter((t) => t.id !== 'qr') : AUTH_TABS

  return (
    <div className={compact ? 'space-y-4' : 'mx-auto max-w-md px-4 pt-6 pb-12 space-y-5'}>
      {!compact && (
        <div className="text-center space-y-2.5">
          <img
            src="/ilova/kurs/icon-192.png"
            alt="JDA Kimyo"
            className="mx-auto h-20 w-20 rounded-2xl border border-cyan-400/30 shadow-[0_0_28px_rgba(34,211,238,0.28)]"
          />
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-white">JDA Kimyo</h1>
            <p className="text-xs font-semibold text-cyan-200/90 mt-1">
              Sizdan mas’uliyat — bizdan natija
            </p>
          </div>
        </div>
      )}

      {/* Tablar */}
      <div className={`grid ${hideQr ? 'grid-cols-4' : 'grid-cols-5'} gap-1 rounded-2xl border border-white/10 bg-[#0d142c] p-1`}>
        {korinadiganTablar.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => {
              setTab(t.id)
              setXato('')
            }}
            className={`rounded-xl py-2 px-1 text-[11px] font-bold transition-all ${
              tab === t.id
                ? 'bg-gradient-to-r from-cyan-500 to-fuchsia-500 text-white shadow'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="rounded-3xl border border-white/10 bg-[#0e1633]/90 p-5 shadow-2xl space-y-4">
        {xato && (
          <div className="rounded-xl border border-rose-500/40 bg-rose-500/15 px-3.5 py-2.5 text-xs text-rose-200">
            {xato}
          </div>
        )}

        {tab === 'kirish' && (
          <form onSubmit={kirishYubor} className="space-y-3.5">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                Username yoki Email
              </label>
              <input
                type="text"
                required
                value={login}
                onChange={(e) => setLogin(e.target.value)}
                placeholder="username yoki email@..."
                autoComplete="username"
                className="w-full rounded-xl border border-white/15 bg-[#080d22] px-3.5 py-3 text-[16px] text-white outline-none focus:border-cyan-400"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">Parol</label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••"
                autoComplete="current-password"
                className="w-full rounded-xl border border-white/15 bg-[#080d22] px-3.5 py-3 text-[16px] text-white outline-none focus:border-cyan-400"
              />
            </div>
            <button
              type="submit"
              disabled={yuklanmoqda}
              className="w-full rounded-xl bg-gradient-to-r from-cyan-500 to-fuchsia-500 py-3.5 text-sm font-bold text-white shadow-lg active:scale-[0.99] disabled:opacity-50"
            >
              {yuklanmoqda ? 'Kirilmoqda...' : 'Profilga kirish'}
            </button>
            <p className="text-[11px] text-slate-400 text-center">
              Oldin saytga Google bilan kirgan bo‘lsangiz, <button type="button" onClick={() => setTab('email')} className="text-cyan-300 underline">Email kodi</button> yoki <button type="button" onClick={() => setTab('telegram')} className="text-fuchsia-300 underline">Telegram</button> orqali kiring.
            </p>
          </form>
        )}

        {tab === 'royxat' && (
          <form onSubmit={royxatYubor} className="space-y-3">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">Ism-familiya</label>
              <input
                type="text"
                required
                value={regIsm}
                onChange={(e) => setRegIsm(e.target.value)}
                placeholder="Masalan: Sardor Alimov"
                className="w-full rounded-xl border border-white/15 bg-[#080d22] px-3.5 py-2.5 text-[16px] text-white outline-none focus:border-cyan-400"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">Username (lotin harf/raqam)</label>
              <input
                type="text"
                required
                value={regUser}
                onChange={(e) => setRegUser(e.target.value)}
                placeholder="sardor_07"
                className="w-full rounded-xl border border-white/15 bg-[#080d22] px-3.5 py-2.5 text-[16px] text-white outline-none focus:border-cyan-400"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">Email</label>
              <input
                type="email"
                required
                value={regEmail}
                onChange={(e) => setRegEmail(e.target.value)}
                placeholder="ismingiz@gmail.com"
                className="w-full rounded-xl border border-white/15 bg-[#080d22] px-3.5 py-2.5 text-[16px] text-white outline-none focus:border-cyan-400"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">Parol (kamida 6 belgi)</label>
              <input
                type="password"
                required
                minLength={6}
                value={regParol}
                onChange={(e) => setRegParol(e.target.value)}
                placeholder="••••••"
                className="w-full rounded-xl border border-white/15 bg-[#080d22] px-3.5 py-2.5 text-[16px] text-white outline-none focus:border-cyan-400"
              />
            </div>
            <button
              type="submit"
              disabled={yuklanmoqda}
              className="w-full rounded-xl bg-gradient-to-r from-cyan-500 to-fuchsia-500 py-3.5 text-sm font-bold text-white shadow-lg disabled:opacity-50"
            >
              {yuklanmoqda ? 'Ochilmoqda...' : "Ro'yxatdan o'tish va kirish"}
            </button>
          </form>
        )}

        {tab === 'qr' && !hideQr && (
          <div className="space-y-3.5 text-center">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 text-sm font-extrabold text-white">
                <Ikon nom="skaner" olcham={16} className="text-cyan-300" />
                <span>Telefon orqali QR kirish</span>
              </div>
              <p className="text-[11px] text-slate-300 leading-relaxed">
                Telefon kamerasi bilan skanerlang yoki telefondagi <strong className="text-cyan-200">Profil → Kompyuterda ochish</strong> ga kodni kiriting.
              </p>
            </div>

            {qrYuklanmoqda ? (
              <div className="mx-auto flex h-48 w-48 items-center justify-center rounded-2xl border border-white/15 bg-white/5">
                <div className="h-7 w-7 rounded-full border-2 border-cyan-400 border-t-transparent animate-spin" />
              </div>
            ) : qrRasmUrl && qrQolganSoniya > 0 ? (
              <div className="space-y-3">
                <div className="mx-auto inline-block rounded-2xl bg-white p-2.5 shadow-xl">
                  <img src={qrRasmUrl} alt="Kirish QR kodi" className="h-44 w-44 block" />
                </div>
                {qrKod && (
                  <div className="rounded-xl border border-cyan-400/25 bg-cyan-500/10 px-3 py-2">
                    <div className="text-[10px] uppercase tracking-wider text-cyan-200">
                      6 xonali tezkor kod ({Math.floor(qrQolganSoniya / 60)}:{String(qrQolganSoniya % 60).padStart(2, '0')})
                    </div>
                    <div className="font-mono text-xl font-extrabold tracking-[0.28em] text-white mt-0.5">
                      {qrKod.slice(0, 3)} {qrKod.slice(3)}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="rounded-2xl border border-white/10 bg-[#080d22] p-5 space-y-3">
                <p className="text-xs text-slate-300">{xato ? 'QR kod yuklanmadi.' : 'QR kod muddati tugadi.'}</p>
                <button
                  type="button"
                  onClick={qrBoshla}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-cyan-500 px-4 py-2.5 text-xs font-extrabold text-slate-950"
                >
                  <Ikon nom="yangilash" olcham={14} /> Yangi QR kod olish
                </button>
              </div>
            )}

            {qrRasmUrl && qrQolganSoniya > 0 && (
              <button
                type="button"
                onClick={qrBoshla}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-400 hover:text-cyan-300"
              >
                <Ikon nom="yangilash" olcham={12} /> QR kodni yangilash
              </button>
            )}
          </div>
        )}

        {tab === 'telegram' && (
          <div className="space-y-4 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-sky-500/20 text-sky-300 border border-sky-400/30">
              <Ikon nom="telegram" olcham={24} />
            </div>
            <div className="space-y-1">
              <h2 className="text-base font-bold text-white">Telegram orqali 1 bosishda kirish</h2>
              <p className="text-xs text-slate-300 leading-relaxed">
                Saytdagi hisobingiz Telegramga ulangan bo‘lsa — profilingizga kiradi. Yangi bo‘lsangiz — avtomatik hisob ochiladi!
              </p>
            </div>

            {!tgUrl ? (
              <button
                type="button"
                onClick={tgBoshla}
                disabled={yuklanmoqda}
                className="w-full flex items-center justify-center gap-2 rounded-xl bg-sky-500 hover:bg-sky-400 py-3.5 text-sm font-bold text-slate-950 transition-all disabled:opacity-50"
              >
                <Ikon nom="telegram" olcham={18} />
                {yuklanmoqda ? 'Tayyorlanmoqda...' : 'Telegram botni ochish'}
              </button>
            ) : (
              <div className="space-y-3 rounded-2xl border border-sky-400/30 bg-sky-500/10 p-4">
                {tgQrUrl && (
                  <div className="mx-auto inline-block rounded-xl bg-white p-2 shadow">
                    <img src={tgQrUrl} alt="Telegram QR" className="h-32 w-32 block" />
                  </div>
                )}
                <p className="text-xs text-sky-200 font-semibold animate-pulse">
                  Telegram botda &quot;Start / Boshlash&quot; tugmasini bosing — ilova o‘zi kiradi...
                </p>
                <a
                  href={tgUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-sky-500 py-3 text-xs font-bold text-slate-950"
                >
                  Telegramni qayta ochish
                </a>
                <button
                  type="button"
                  onClick={() => {
                    setTgToken('')
                    setTgUrl('')
                    setTgQrUrl('')
                  }}
                  className="text-[11px] text-slate-400 underline"
                >
                  Bekor qilish
                </button>
              </div>
            )}
          </div>
        )}

        {tab === 'email' && (
          <div className="space-y-3.5">
            {!otpToken ? (
              <form onSubmit={emailKodYubor} className="space-y-3">
                <p className="text-xs text-slate-300">
                  Parolni eslay olmasangiz yoki saytga Google bilan kirgan bo‘lsangiz, pochtangizga 6 xonali kod yuboramiz.
                </p>
                <input
                  type="email"
                  required
                  value={otpEmail}
                  onChange={(e) => setOtpEmail(e.target.value)}
                  placeholder="Email manzilingiz"
                  className="w-full rounded-xl border border-white/15 bg-[#080d22] px-3.5 py-3 text-[16px] text-white outline-none focus:border-cyan-400"
                />
                <button
                  type="submit"
                  disabled={yuklanmoqda}
                  className="w-full rounded-xl bg-gradient-to-r from-cyan-500 to-fuchsia-500 py-3.5 text-sm font-bold text-white disabled:opacity-50"
                >
                  {yuklanmoqda ? 'Yuborilmoqda...' : '6 xonali kod yuborish'}
                </button>
              </form>
            ) : (
              <form onSubmit={emailKodTekshir} className="space-y-3">
                <p className="text-xs text-emerald-300">
                  <strong>{otpEmail}</strong> manziliga 6 xonali kod yuborildi:
                </p>
                <input
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]{6}"
                  maxLength={6}
                  required
                  value={otpKod}
                  onChange={(e) => setOtpKod(e.target.value.replace(/\D/g, ''))}
                  placeholder="123456"
                  className="w-full rounded-xl border border-cyan-400/50 bg-[#080d22] px-3.5 py-3 text-center text-[20px] font-extrabold tracking-[0.4em] text-cyan-300 outline-none"
                />
                <button
                  type="submit"
                  disabled={yuklanmoqda}
                  className="w-full rounded-xl bg-gradient-to-r from-cyan-500 to-fuchsia-500 py-3.5 text-sm font-bold text-white disabled:opacity-50"
                >
                  {yuklanmoqda ? 'Tekshirilmoqda...' : 'Tasdiqlash va kirish'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setOtpToken('')
                    setOtpKod('')
                  }}
                  className="w-full text-xs text-slate-400 underline"
                >
                  Boshqa email kiritish
                </button>
              </form>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
