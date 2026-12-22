'use client'

import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { signIn } from 'next-auth/react'
import Ikon from '@/components/Ikon'
import QRCode from 'qrcode'
import toast from 'react-hot-toast'
import shisha from './IlovaKirishShishasi.module.css'
import { ilovaFetch } from '@/lib/ilova-fetch'
import { IlovaAuthEmailTab, IlovaAuthQrTab, IlovaAuthTelegramTab } from './IlovaAuthTelegramQr'
import { eskiKeshniTozala, useIlovaAuthPolling } from './useIlovaAuthPolling'
import {
  authXatoMatni,
  loginFormQiymatlari,
  PAROL_MAX,
  PAROL_MIN,
  parolniTekshir,
  registerMaydonNormallashtir,
} from '@/lib/auth-tekshiruv'

const AUTH_TABS = [
  { id: 'kirish', label: 'Parol' },
  { id: 'qr', label: 'QR kod' },
  { id: 'email', label: 'Pochta' },
  { id: 'royxat', label: 'Yangi hisob' },
]

function ParolMaydoni(props) {
  const [ochiq, setOchiq] = useState(false)
  return (
    <div className="relative">
      <input {...props} type={ochiq ? 'text' : 'password'}
        className="w-full min-h-12 rounded-xl border border-[var(--ilova-border)] bg-[var(--ilova-bg)] pl-3.5 pr-24 py-2.5 text-[16px] text-white outline-none focus:border-cyan-400" />
      <button type="button" aria-controls={props.id} aria-label={ochiq ? 'Parolni yashirish' : 'Parolni ko‘rsatish'}
        onClick={() => setOchiq(!ochiq)}
        className="absolute inset-y-0 right-0 min-w-20 rounded-xl px-3 text-xs font-bold text-cyan-300">
        {ochiq ? 'Yashirish' : 'Ko‘rsatish'}
      </button>
    </div>
  )
}

const kirishBoblari = [
  [0, 'Kirish usullari'], [4.16, 'Telegram'], [16, 'Parol'],
  [23.48, 'Pochta kodi'], [35.6, 'Yangi hisob'], [46.92, 'Kompyuterda QR kod'],
]

function KirishVideo() {
  const dialog = useRef(null)
  const video = useRef(null)
  const [ochiq, setOchiq] = useState(false)
  const [bob, setBob] = useState(0)
  const [xato, setXato] = useState(false)
  return <>
    <button type="button" className={shisha.videoTugma} aria-haspopup="dialog"
      onClick={() => {
        setXato(false); setBob(0); setOchiq(true)
        try {
          if (dialog.current && !dialog.current.open && typeof dialog.current.showModal === 'function') {
            dialog.current.showModal()
          }
        } catch {}
      }}>
      <Ikon nom="play" olcham={17} /> Hisobga qanday kiraman?
    </button>
    <dialog ref={dialog} className={shisha.videoOyna} aria-label="Hisobga kirish bo‘yicha video"
      onClose={() => setOchiq(false)} onClick={e => { if (e.target === e.currentTarget) dialog.current.close() }}>
      <div>
        <header>
          <strong>Hisobga kirish</strong>
          <button type="button" aria-label="Videoni yopish" onClick={() => dialog.current.close()}>
            <Ikon nom="yopish" olcham={20} />
          </button>
        </header>
        {ochiq && (xato ? <p role="status">Video ochilmadi. Oynani yopib, qayta urinib ko‘ring.</p> : <>
          <video ref={video} controls playsInline autoPlay aria-label="Kirish usullari" src="/ilova/kurs/kirish/kirish.mp4?v=ovoz1"
            onError={() => setXato(true)}
            onTimeUpdate={e => setBob(kirishBoblari.filter(([t]) => t <= e.currentTarget.currentTime).at(-1)?.[0] ?? 0)}>
            <track kind="captions" src="/ilova/kurs/kirish/uz.vtt?v=ovoz1" srcLang="uz" label="O‘zbekcha" />
          </video>
          <select aria-label="Video bo‘limi" value={bob} onChange={e => {
            const t = Number(e.target.value)
            setBob(t)
            video.current.currentTime = t
            video.current.play().catch(() => {})
          }}>
            {kirishBoblari.map(([t, nom]) => <option key={t} value={t}>{nom}</option>)}
          </select>
        </>)}
      </div>
    </dialog>
  </>
}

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
  const [regParolTasdiq, setRegParolTasdiq] = useState('')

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
  const qrSorovRef = useRef(false)

  // Email OTP holati
  const [otpEmail, setOtpEmail] = useState('')
  const [otpToken, setOtpToken] = useState('')
  const [otpKod, setOtpKod] = useState('')

  const qrMuddatiOtgan = !qrTugashMs || qrQolganSoniya <= 0

  useIlovaAuthPolling({
    tab,
    tgToken,
    setTgToken,
    setTgUrl,
    setTgQrUrl,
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
    if (yuklanmoqda) return
    setXato('')
    setYuklanmoqda(true)
    try {
      const dom = new FormData(e.currentTarget)
      const { login: qLogin, password: qPassword } = loginFormQiymatlari({ login, password }, dom)
      if (!qLogin || !qPassword) {
        setXato('Login (yoki email) va parolni kiriting.')
        return
      }
      eskiKeshniTozala()
      const res = await signIn('credentials', {
        login: qLogin,
        password: qPassword,
        redirect: false,
      })
      if (!res?.ok) {
        setXato(authXatoMatni(res?.error || 'CredentialsSignin', { kontekst: 'kirish' }))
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
    if (yuklanmoqda) return
    setXato('')
    const parolTek = parolniTekshir(regParol)
    if (!parolTek.ok) {
      setXato(parolTek.xato)
      return
    }
    if (regParol !== regParolTasdiq) {
      setXato('Parollar mos kelmadi.')
      return
    }
    setYuklanmoqda(true)
    try {
      const tozaUser = registerMaydonNormallashtir('username', regUser)
      const tozaEmail = registerMaydonNormallashtir('email', regEmail).toLowerCase()
      const res = await ilovaFetch('/api/ilova/kurs/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          amal: 'royxat',
          fullName: regIsm.trim(),
          username: tozaUser,
          email: tozaEmail,
          password: regParol,
        }),
        timeoutMs: 15000,
      })
      const data = await res.json().catch(() => ({}))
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
      toast.success(
        data.tasdiqYuborildi
          ? 'Hisob ochildi! Tasdiqlash kodi pochtangizga yuborildi.'
          : 'Hisob ochildi va tizimga kirdingiz!',
        { duration: 4500 },
      )
      await onSuccess()
    } catch {
      setXato('Tarmoq xatosi')
    } finally {
      setYuklanmoqda(false)
    }
  }

  const tgBoshla = async () => {
    if (yuklanmoqda) return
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
      const data = await res.json().catch(() => ({}))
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
    if (qrSorovRef.current) return
    qrSorovRef.current = true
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
      const manzil = `${window.location.origin}/ilova/qr/${data.token}`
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
      qrSorovRef.current = false
      setQrYuklanmoqda(false)
    }
  }, [])

  const emailKodYubor = async (e) => {
    e.preventDefault()
    if (yuklanmoqda) return
    setXato('')
    setYuklanmoqda(true)
    try {
      const res = await ilovaFetch('/api/ilova/kurs/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ amal: 'email_kod_yubor', email: otpEmail.trim().toLowerCase() }),
        timeoutMs: 15000,
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setXato(data.error || 'Kod yuborilmadi')
        return
      }
      setOtpToken(data.token)
      toast.success(data.xabar || '6 xonali kod pochtangizga yuborildi!')
    } catch {
      setXato('Tarmoq xatosi')
    } finally {
      setYuklanmoqda(false)
    }
  }

  const emailKodTekshir = async (e) => {
    e.preventDefault()
    if (yuklanmoqda) return
    setXato('')
    setYuklanmoqda(true)
    try {
      const res = await ilovaFetch('/api/ilova/kurs/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ amal: 'email_kod_tekshir', token: otpToken, kod: otpKod }),
        timeoutMs: 14000,
      })
      const data = await res.json().catch(() => ({}))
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
      toast.success(data.parolYangilandi ? data.xabar : 'Muvaffaqiyatli kirdingiz!', {
        duration: data.parolYangilandi ? 6000 : 3500,
      })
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
              <img src="/ilova/kurs/icon-192.png?v=jda-original" alt="" width="34" height="34" />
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
                <h1>Kimyoni birga o‘rganamiz</h1>
                <p>Bepul testlar, duel va tanlangan audioboblar.</p>
              </div>
              <img src="/ilova/kurs/rasmlar/hero-kolba.webp" alt="" width="230" height="344" />
            </div>
            <IlovaAuthTelegramTab
              tgUrl={tgUrl}
              tgQrUrl={tgQrUrl}
              yuklanmoqda={yuklanmoqda}
              tgBoshla={tgBoshla}
              onBekor={() => { setTgToken(''); setTgUrl(''); setTgQrUrl('') }}
            />
            <p className={shisha.izoh}>Birinchi marta kirsangiz, Telegram orqali hisob ochiladi.</p>
            <KirishVideo />
          </section>
        </>
      )}

      {compact && (
        <IlovaAuthTelegramTab
          tgUrl={tgUrl}
          tgQrUrl={tgQrUrl}
          yuklanmoqda={yuklanmoqda}
          tgBoshla={tgBoshla}
          onBekor={() => { setTgToken(''); setTgUrl(''); setTgQrUrl('') }}
        />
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
                if (t.id === 'qr' && !qrToken && !qrYuklanmoqda) {
                  qrBoshla()
                }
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
                name="login"
                required
                id={maydonId + "-login"}
                value={login}
                onChange={(e) => setLogin(e.target.value)}
                placeholder="Login yoki pochta manzili"
                autoComplete="username"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                className="w-full min-h-[44px] rounded-xl border border-[var(--ilova-border)] bg-[var(--ilova-bg)] px-3.5 py-2.5 text-[16px] text-white outline-none focus:border-cyan-400"
              />
            </div>
            <div>
              <label htmlFor={maydonId + "-password"} className="block text-xs font-semibold text-slate-300 mb-1">Parol</label>
              <ParolMaydoni key="current-password"
                name="password"
                required
                id={maydonId + "-password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                autoComplete="current-password"
              />
            </div>
            <button
              type="submit"
              disabled={yuklanmoqda}
              className="jda-oq-qolsin w-full min-h-[44px] rounded-xl bg-emerald-800 py-3 text-sm font-bold text-white shadow-lg active:scale-[0.99] disabled:opacity-50"
            >
              {yuklanmoqda ? 'Kirilmoqda...' : 'Profilga kirish'}
            </button>
            <button type="button" className="block w-full min-h-11 text-sm font-semibold text-[var(--ilova-text)] underline underline-offset-4"
              onClick={() => {
                setXato('')
                if (!otpToken && login.includes('@')) setOtpEmail(login.trim())
                setTab('email')
              }}>
              Parol esdan chiqdimi?
            </button>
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
              <label htmlFor={maydonId + "-regUser"} className="block text-xs font-semibold text-slate-300 mb-1">Login (kichik lotin harflari va raqamlar)</label>
              <input
                type="text"
                name="username"
                required
                id={maydonId + "-regUser"}
                value={regUser}
                onChange={(e) => setRegUser(registerMaydonNormallashtir('username', e.target.value))}
                placeholder="sardor_07"
                autoComplete="username"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                maxLength={30}
                className="w-full min-h-[44px] rounded-xl border border-[var(--ilova-border)] bg-[var(--ilova-bg)] px-3.5 py-2.5 text-[16px] text-white outline-none focus:border-cyan-400"
              />
            </div>
            <div>
              <label htmlFor={maydonId + "-regEmail"} className="block text-xs font-semibold text-slate-300 mb-1">Elektron pochta</label>
              <input
                type="email"
                name="email"
                required
                id={maydonId + "-regEmail"}
                value={regEmail}
                onChange={(e) => setRegEmail(registerMaydonNormallashtir('email', e.target.value))}
                placeholder="ismingiz@gmail.com"
                autoComplete="email"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                maxLength={254}
                className="w-full min-h-[44px] rounded-xl border border-[var(--ilova-border)] bg-[var(--ilova-bg)] px-3.5 py-2.5 text-[16px] text-white outline-none focus:border-cyan-400"
              />
            </div>
            <div>
              <label htmlFor={maydonId + "-regParol"} className="block text-xs font-semibold text-slate-300 mb-1">Parol (kamida {PAROL_MIN} belgi)</label>
              <ParolMaydoni key="new-password"
                name="password"
                required
                minLength={PAROL_MIN}
                maxLength={PAROL_MAX}
                id={maydonId + "-regParol"}
                value={regParol}
                onChange={(e) => setRegParol(e.target.value)}
                placeholder="••••••••"
                autoComplete="new-password"
              />
            </div>
            <div>
              <label htmlFor={maydonId + "-regParolTasdiq"} className="block text-xs font-semibold text-slate-300 mb-1">Parolni tasdiqlang</label>
              <ParolMaydoni key="confirm-password"
                name="confirmPassword"
                required
                minLength={PAROL_MIN}
                maxLength={PAROL_MAX}
                id={maydonId + "-regParolTasdiq"}
                value={regParolTasdiq}
                onChange={(e) => setRegParolTasdiq(e.target.value)}
                placeholder="••••••••"
                autoComplete="new-password"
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
