'use client'

import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { signIn } from 'next-auth/react'
import QRCode from 'qrcode'
import toast from 'react-hot-toast'
import shisha from './IlovaKirishShishasi.module.css'
import { ilovaFetch } from '@/lib/ilova-fetch'
import { IlovaAuthEmailTab, IlovaAuthQrTab, IlovaAuthTelegramTab } from './IlovaAuthTelegramQr'
import { eskiKeshniTozala, useIlovaAuthPolling } from './useIlovaAuthPolling'

const AUTH_TABS = [
  { id: 'kirish', label: 'Parol' },
  { id: 'qr', label: 'QR kod' },
  { id: 'email', label: 'Pochta' },
  { id: 'royxat', label: 'Yangi hisob' },
]

export default function IlovaAuthEkrani({
  onSuccess,
  hideQr = false,
  compact = false,
  tema = 'dark',
  onTemaTanla,
}) {
  const maydonId = useId()
  const [tab, setTab] = useState('kirish')
  const [mobilmi, setMobilmi] = useState(false)
  const [yuklanmoqda, setYuklanmoqda] = useState(false)
  const [xato, setXato] = useState('')

  useEffect(() => {
    if (typeof window === 'undefined') return undefined
    const tekshir = () => setMobilmi(window.innerWidth < 768)
    tekshir()
    window.addEventListener('resize', tekshir)
    return () => window.removeEventListener('resize', tekshir)
  }, [])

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

  const qrMuddatiOtgan = !qrTugashMs || qrQolganSoniya <= 0

  useIlovaAuthPolling({
    tab,
    tgToken,
    setTgToken,
    setTgUrl,
    qrToken,
    setQrToken,
    setQrKod,
    setQrRasmUrl,
    setQrQolganSoniya,
    qrTugashMs,
    qrMuddatiOtgan,
    setYuklanmoqda,
    setXato,
    onSuccess,
  })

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
        setXato('Login, pochta manzili yoki parol noto‘g‘ri.')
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
    const popup = typeof window !== 'undefined' ? window.open('about:blank', '_blank') : null
    if (popup) popup.opener = null
    try {
      const res = await ilovaFetch('/api/ilova/kurs/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ amal: 'tg_boshla' }),
        timeoutMs: 14000,
      })
      const data = await res.json()
      if (!res.ok) {
        if (popup && !popup.closed) popup.close()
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
      if (popup && !popup.closed) {
        popup.opener = null
        popup.location.replace(data.tgUrl)
      } else {
        const w = window.open(data.tgUrl, '_blank')
        if (w) w.opener = null
      }
    } catch {
      if (popup && !popup.closed) popup.close()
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

  const qrYashirin = hideQr || mobilmi
  const korinadiganTablar = qrYashirin ? AUTH_TABS.filter((t) => t.id !== 'qr') : AUTH_TABS

  useEffect(() => {
    if (qrYashirin && tab === 'qr') {
      setTab('kirish')
    }
  }, [qrYashirin, tab])

  return (
    <div className={compact ? 'space-y-4' : shisha.sahifa}>
      {!compact && (
        <>
          <header className={shisha.sarlavha}>
            <div className={shisha.brend}>
              <img src="/ilova/kurs/icon-192.png" alt="" width="34" height="34" />
              JDA Kimyo
            </div>
            {onTemaTanla && (
              <div className={shisha.mavzu} aria-label="Ilova ko‘rinishi" role="group">
                {[['light', 'Yorug‘'], ['dark', 'Tungi']].map(([kalit, nom]) => (
                  <button key={kalit} type="button" aria-pressed={tema === kalit} onClick={() => onTemaTanla(kalit)}>
                    {nom}
                  </button>
                ))}
              </div>
            )}
          </header>
          <section className={shisha.taklif}>
            <div className={shisha.sahna}>
              <div>
                <h1>Kimyoni 0 dan boshlang</h1>
                <p>Video darslar, qo‘llanmalar va mavzu testlari.</p>
              </div>
              <img src="/ilova/kurs/rasmlar/hero-kolba.png" alt="" width="230" height="344" />
            </div>
            <IlovaAuthTelegramTab
              tgUrl={tgUrl}
              tgQrUrl={tgQrUrl}
              yuklanmoqda={yuklanmoqda}
              tgBoshla={tgBoshla}
              onBekor={() => { setTgToken(''); setTgUrl(''); setTgQrUrl('') }}
            />
            <p className={shisha.izoh}>Birinchi marta kirsangiz, Telegram orqali hisob ochiladi.</p>
          </section>
        </>
      )}

      <div className={compact ? 'space-y-3' : shisha.shakl}>
        {!compact && <h2 className={shisha.usullar}>Boshqa kirish usullari</h2>}
        <div className={`grid ${qrYashirin ? 'grid-cols-3' : 'grid-cols-4'} gap-1 rounded-2xl border border-[var(--ilova-border)] bg-[var(--ilova-surface)] p-1`}>
          {korinadiganTablar.map((t) => (
            <button
              key={t.id}
              type="button"
              aria-pressed={tab === t.id}
              onClick={() => {
                setTab(t.id)
                setXato('')
              }}
              className={`min-h-[44px] rounded-xl py-2 px-1 text-xs font-bold transition-all ${
                tab === t.id
                  ? 'jda-oq-qolsin bg-emerald-800 text-white shadow'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
        <div className={compact ? "jda-glass rounded-[24px] p-5 space-y-4" : shisha.maydonlar}>
        {xato && (
          <div role="alert" className="rounded-xl border border-rose-500/40 bg-rose-500/15 px-3.5 py-2.5 text-xs text-rose-200">
            {xato}
          </div>
        )}

        {tab === 'kirish' && (
          <form onSubmit={kirishYubor} className="space-y-3.5">
            <div>
              <label htmlFor={maydonId + "-login"} className="block text-xs font-semibold text-slate-300 mb-1">
                Login yoki elektron pochta
              </label>
              <input
                type="text"
                required
                id={maydonId + "-login"}
                value={login}
                onChange={(e) => setLogin(e.target.value)}
                placeholder="Login yoki pochta manzili"
                autoComplete="username"
                className="w-full min-h-[44px] rounded-xl border border-[var(--ilova-border)] bg-[var(--ilova-bg)] px-3.5 py-2.5 text-[16px] text-white outline-none focus:border-cyan-400"
              />
            </div>
            <div>
              <label htmlFor={maydonId + "-password"} className="block text-xs font-semibold text-slate-300 mb-1">Parol</label>
              <input
                type="password"
                required
                id={maydonId + "-password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••"
                autoComplete="current-password"
                className="w-full min-h-[44px] rounded-xl border border-[var(--ilova-border)] bg-[var(--ilova-bg)] px-3.5 py-2.5 text-[16px] text-white outline-none focus:border-cyan-400"
              />
            </div>
            <button
              type="submit"
              disabled={yuklanmoqda}
              className="jda-oq-qolsin w-full min-h-[44px] rounded-xl bg-emerald-800 py-3 text-sm font-bold text-white shadow-lg active:scale-[0.99] disabled:opacity-50"
            >
              {yuklanmoqda ? 'Kirilmoqda...' : 'Profilga kirish'}
            </button>
            <p className="text-xs text-slate-400 text-center">
              Google bilan kirgan bo‘lsangiz: <button type="button" onClick={() => setTab('email')} className="text-cyan-300 underline min-h-[44px] px-1">Pochta kodi</button> yoki yuqoridagi <button type="button" onClick={tgBoshla} className="text-emerald-400 underline min-h-[44px] px-1">Telegram</button> dan foydalaning
            </p>
          </form>
        )}

        {tab === 'royxat' && (
          <form onSubmit={royxatYubor} className="space-y-3">
            <div>
              <label htmlFor={maydonId + "-regIsm"} className="block text-xs font-semibold text-slate-300 mb-1">Ism-familiya</label>
              <input
                type="text"
                required
                id={maydonId + "-regIsm"}
                value={regIsm}
                onChange={(e) => setRegIsm(e.target.value)}
                placeholder="Sardor Alimov"
                className="w-full min-h-[44px] rounded-xl border border-[var(--ilova-border)] bg-[var(--ilova-bg)] px-3.5 py-2.5 text-[16px] text-white outline-none focus:border-cyan-400"
              />
            </div>
            <div>
              <label htmlFor={maydonId + "-regUser"} className="block text-xs font-semibold text-slate-300 mb-1">Login (lotin harflari va raqamlar)</label>
              <input
                type="text"
                required
                id={maydonId + "-regUser"}
                value={regUser}
                onChange={(e) => setRegUser(e.target.value)}
                placeholder="sardor_07"
                className="w-full min-h-[44px] rounded-xl border border-[var(--ilova-border)] bg-[var(--ilova-bg)] px-3.5 py-2.5 text-[16px] text-white outline-none focus:border-cyan-400"
              />
            </div>
            <div>
              <label htmlFor={maydonId + "-regEmail"} className="block text-xs font-semibold text-slate-300 mb-1">Elektron pochta</label>
              <input
                type="email"
                required
                id={maydonId + "-regEmail"}
                value={regEmail}
                onChange={(e) => setRegEmail(e.target.value)}
                placeholder="ismingiz@gmail.com"
                className="w-full min-h-[44px] rounded-xl border border-[var(--ilova-border)] bg-[var(--ilova-bg)] px-3.5 py-2.5 text-[16px] text-white outline-none focus:border-cyan-400"
              />
            </div>
            <div>
              <label htmlFor={maydonId + "-regParol"} className="block text-xs font-semibold text-slate-300 mb-1">Parol (kamida 6 belgi)</label>
              <input
                type="password"
                required
                minLength={6}
                id={maydonId + "-regParol"}
                value={regParol}
                onChange={(e) => setRegParol(e.target.value)}
                placeholder="••••••"
                autoComplete="new-password"
                className="w-full min-h-[44px] rounded-xl border border-[var(--ilova-border)] bg-[var(--ilova-bg)] px-3.5 py-2.5 text-[16px] text-white outline-none focus:border-cyan-400"
              />
            </div>
            <button
              type="submit"
              disabled={yuklanmoqda}
              className="jda-oq-qolsin w-full min-h-[44px] rounded-xl bg-emerald-800 py-3 text-sm font-bold text-white shadow-lg disabled:opacity-50"
            >
              {yuklanmoqda ? 'Ochilmoqda...' : "Ro'yxatdan o'tish va kirish"}
            </button>
          </form>
        )}

        {tab === 'qr' && (
          <IlovaAuthQrTab hideQr={hideQr} qrYuklanmoqda={qrYuklanmoqda} qrRasmUrl={qrRasmUrl} qrQolganSoniya={qrQolganSoniya} qrKod={qrKod} xato={xato} qrBoshla={qrBoshla} />
        )}
        {tab === 'email' && (
          <IlovaAuthEmailTab
            otpToken={otpToken}
            otpEmail={otpEmail}
            setOtpEmail={setOtpEmail}
            otpKod={otpKod}
            setOtpKod={setOtpKod}
            yuklanmoqda={yuklanmoqda}
            emailKodYubor={emailKodYubor}
            emailKodTekshir={emailKodTekshir}
            onQayta={() => { setOtpToken(''); setOtpKod('') }}
          />
        )}
        </div>
      </div>
    </div>
  )
}
