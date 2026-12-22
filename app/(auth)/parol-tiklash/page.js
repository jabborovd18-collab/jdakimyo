// app/(auth)/parol-tiklash/page.js
"use client"

import { Suspense, useEffect, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import toast from 'react-hot-toast'
import Ikon from '@/components/Ikon'
import AuthQobiq, { AuthXatoQutisi, AuthYuklanmoqda } from '@/components/AuthQobiq'
import { emailniTekshir, PAROL_MAX, PAROL_MIN, parolniTekshir } from '@/lib/auth-tekshiruv'

function ParolTiklashForma() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [bosqich, setBosqich] = useState('email') // 'email' | 'kod' | 'tayyor'
  const [email, setEmail] = useState('')
  const [kod, setKod] = useState('')
  const [yangiParol, setYangiParol] = useState('')
  const [tasdiqParol, setTasdiqParol] = useState('')
  const [parolKorsat, setParolKorsat] = useState(false)
  const [band, setBand] = useState(false)
  const [kutish, setKutish] = useState(0)
  const [xato, setXato] = useState('')
  const [xabar, setXabar] = useState('')

  useEffect(() => {
    const qEmail = searchParams?.get('email')
    if (qEmail && !email) {
      setEmail(qEmail.trim())
    }
  }, [searchParams, email])

  useEffect(() => {
    if (kutish <= 0) return undefined
    const t = setTimeout(() => setKutish((k) => Math.max(0, k - 1)), 1000)
    return () => clearTimeout(t)
  }, [kutish])

  const kodYubor = async (e) => {
    if (e) e.preventDefault()
    if (band) return
    setXato('')
    const emailTek = emailniTekshir(email)
    if (!emailTek.ok) {
      setXato(emailTek.xato)
      return
    }
    setBand(true)
    try {
      const res = await fetch('/api/auth/parol-tiklash', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ amal: 'kod_yubor', email: emailTek.email }),
      })
      const data = await res.json().catch(() => null)
      if (!res.ok) {
        throw new Error(data?.error || 'Kod yuborib bo‘lmadi.')
      }
      setEmail(emailTek.email)
      setXabar(data?.message || 'Agar ushbu email tizimda mavjud bo‘lsa, 6 xonali kod yuborildi.')
      setBosqich('kod')
      setKutish(60)
      toast.success('Tasdiqlash kodi yuborildi')
    } catch (err) {
      setXato(err.message || 'Kod yuborishda xatolik yuz berdi.')
    } finally {
      setBand(false)
    }
  }

  const parolniYangila = async (e) => {
    e.preventDefault()
    if (band) return
    setXato('')
    if (!/^\d{6}$/.test(kod.trim())) {
      setXato('Pochtangizga kelgan 6 xonali kodni kiriting.')
      return
    }
    const parolTek = parolniTekshir(yangiParol)
    if (!parolTek.ok) {
      setXato(parolTek.xato)
      return
    }
    if (yangiParol !== tasdiqParol) {
      setXato('Yangi parollar mos kelmadi.')
      return
    }

    setBand(true)
    try {
      const res = await fetch('/api/auth/parol-tiklash', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          amal: 'tikla',
          email: email.trim().toLowerCase(),
          kod: kod.trim(),
          yangiParol,
        }),
      })
      const data = await res.json().catch(() => null)
      if (!res.ok) {
        throw new Error(data?.error || 'Parolni yangilab bo‘lmadi.')
      }
      setBosqich('tayyor')
      toast.success('Parol muvaffaqiyatli yangilandi!', { duration: 4000 })
      setTimeout(() => router.push('/login'), 1600)
    } catch (err) {
      setXato(err.message || 'Parolni yangilashda xatolik yuz berdi.')
    } finally {
      setBand(false)
    }
  }

  return (
    <AuthQobiq
      sarlavha="Parolni tiklash"
      izoh="Email manzilingizga yuboriladigan 6 xonali kod orqali yangi parol o‘rnating"
    >
      <AuthXatoQutisi xato={xato} />

      {bosqich === 'email' && (
        <form onSubmit={kodYubor} className="space-y-4">
          <div>
            <label htmlFor="reset-email" className="v3-yorliq">Elektron pochta</label>
            <input
              id="reset-email"
              type="email"
              value={email}
              onChange={(e) => {
                if (xato) setXato('')
                setEmail(e.target.value)
              }}
              placeholder="diyorbek@gmail.com"
              autoComplete="email"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              required
              className="v3-kiritish py-3 text-sm"
            />
            <p className="text-[11px] text-[var(--v3-xira)] mt-1.5 leading-snug">
              Google orqali ochilgan hisoblar uchun ham birinchi parolni shu yerdan o‘rnatish mumkin.
            </p>
          </div>

          <button
            type="submit"
            disabled={band}
            className="v3-tugma v3-tugma-asosiy w-full min-h-[46px] justify-center text-sm font-bold disabled:opacity-50"
          >
            <span>{band ? 'Yuborilmoqda...' : 'Tasdiqlash kodini yuborish'}</span>
            {!band && <Ikon nom="ong" olcham={16} />}
          </button>
        </form>
      )}

      {bosqich === 'kod' && (
        <form onSubmit={parolniYangila} className="space-y-4">
          {xabar && (
            <div className="p-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 text-xs text-emerald-300 leading-relaxed">
              {xabar}
            </div>
          )}

          <div>
            <label htmlFor="reset-code" className="v3-yorliq">6 xonali kod</label>
            <input
              id="reset-code"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              value={kod}
              onChange={(e) => {
                if (xato) setXato('')
                setKod(e.target.value.replace(/\D/g, '').slice(0, 6))
              }}
              placeholder="000000"
              required
              className="v3-kiritish py-3 text-center font-mono text-lg tracking-[0.35em] font-bold"
            />
          </div>

          <div>
            <label htmlFor="reset-pass" className="v3-yorliq">Yangi parol</label>
            <div className="relative">
              <input
                id="reset-pass"
                type={parolKorsat ? 'text' : 'password'}
                value={yangiParol}
                onChange={(e) => {
                  if (xato) setXato('')
                  setYangiParol(e.target.value)
                }}
                placeholder={`Kamida ${PAROL_MIN} ta belgi`}
                autoComplete="new-password"
                minLength={PAROL_MIN}
                maxLength={PAROL_MAX}
                required
                className="v3-kiritish py-3 pr-12 text-sm"
              />
              <button
                type="button"
                onClick={() => setParolKorsat((v) => !v)}
                aria-label={parolKorsat ? 'Parolni yashirish' : 'Parolni ko‘rsatish'}
                className="absolute right-2 top-1/2 -translate-y-1/2 p-2 rounded-lg text-[var(--v3-xira)] hover:text-[var(--v3-matn)]"
              >
                <Ikon nom={parolKorsat ? 'kuzatuvYopiq' : 'kuzatuv'} olcham={18} />
              </button>
            </div>
          </div>

          <div>
            <label htmlFor="reset-pass2" className="v3-yorliq">Yangi parolni tasdiqlang</label>
            <input
              id="reset-pass2"
              type={parolKorsat ? 'text' : 'password'}
              value={tasdiqParol}
              onChange={(e) => {
                if (xato) setXato('')
                setTasdiqParol(e.target.value)
              }}
              placeholder="••••••••"
              autoComplete="new-password"
              maxLength={PAROL_MAX}
              required
              className="v3-kiritish py-3 text-sm"
            />
          </div>

          <button
            type="submit"
            disabled={band}
            className="v3-tugma v3-tugma-asosiy w-full min-h-[46px] justify-center text-sm font-bold disabled:opacity-50"
          >
            <span>{band ? 'Saqlanmoqda...' : 'Parolni yangilash'}</span>
          </button>

          <div className="flex items-center justify-between text-xs text-[var(--v3-xira)] pt-1">
            <button
              type="button"
              onClick={() => {
                setBosqich('email')
                setKod('')
                setXato('')
              }}
              className="hover:underline"
            >
              Emailni o‘zgartirish
            </button>
            <button
              type="button"
              disabled={band || kutish > 0}
              onClick={() => kodYubor(null)}
              className="text-[var(--v3-urgu)] hover:underline disabled:opacity-50"
            >
              {kutish > 0 ? `Qayta yuborish (${kutish}s)` : 'Kodni qayta yuborish'}
            </button>
          </div>
        </form>
      )}

      {bosqich === 'tayyor' && (
        <div className="text-center space-y-4 py-3">
          <div className="w-12 h-12 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 flex items-center justify-center mx-auto">
            <Ikon nom="tasdiq" olcham={24} />
          </div>
          <p className="text-sm font-bold text-[var(--v3-matn)]">
            Parolingiz muvaffaqiyatli yangilandi!
          </p>
          <p className="text-xs text-[var(--v3-xira)]">
            Kirish sahifasiga yo‘naltirilmoqda...
          </p>
          <Link href="/login" className="v3-tugma v3-tugma-asosiy inline-flex text-xs font-bold py-2 px-5">
            Kirish sahifasiga o‘tish
          </Link>
        </div>
      )}

      <div className="mt-6 text-center text-xs sm:text-sm text-[var(--v3-xira)]">
        Parolingiz esingizdami?{' '}
        <Link href="/login" className="text-[var(--v3-urgu)] hover:underline font-bold">
          Kirish
        </Link>
      </div>
    </AuthQobiq>
  )
}

export default function ParolTiklashPage() {
  return (
    <Suspense fallback={<AuthYuklanmoqda matn="Sahifa yuklanmoqda..." />}>
      <ParolTiklashForma />
    </Suspense>
  )
}
