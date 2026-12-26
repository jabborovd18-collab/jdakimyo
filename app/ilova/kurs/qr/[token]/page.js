'use client'

import { useCallback, useEffect, useState } from 'react'
import { useParams, usePathname, useRouter } from 'next/navigation'
import { useSession } from 'next-auth/react'
import toast from 'react-hot-toast'
import Ikon from '@/components/Ikon'
import { ilovaFetch } from '@/lib/ilova-fetch'
import { ilovaAsosiyManzil } from '@/lib/ilova-marshrut'
import IlovaAuthEkrani from '../../IlovaAuthEkrani'

export default function IlovaQrTasdiqSahifa() {
  const params = useParams()
  const pathname = usePathname()
  const router = useRouter()
  const qaytishManzil = ilovaAsosiyManzil(pathname)
  const { data: session, status, update } = useSession()

  const token = Array.isArray(params?.token) ? params.token[0] : params?.token || ''

  const [qrHolat, setQrHolat] = useState('yuklanmoqda') // yuklanmoqda | kutilmoqda | tasdiqlangan | xato
  const [xatoMatn, setXatoMatn] = useState('')
  const [qurilmaMatn, setQurilmaMatn] = useState('')
  const [tasdiqlanmoqda, setTasdiqlanmoqda] = useState(false)
  const [mobilBrauzermi, setMobilBrauzermi] = useState(false)

  useEffect(() => {
    if (typeof window === 'undefined' || typeof navigator === 'undefined') return
    const ua = navigator.userAgent || ''
    const mobil = /Android|iPhone|iPad|iPod|Mobile/i.test(ua) && !/Windows NT/i.test(ua)
    const standalone =
      Boolean(window.navigator.standalone) || window.matchMedia?.('(display-mode: standalone)')?.matches
    setMobilBrauzermi(Boolean(mobil && !standalone))
  }, [])

  const tekshir = useCallback(async () => {
    if (!token) {
      setQrHolat('xato')
      setXatoMatn('QR havolasi noto‘g‘ri.')
      return
    }
    try {
      const res = await ilovaFetch(`/api/ilova/kurs/auth?token=${encodeURIComponent(token)}`, {
        cache: 'no-store',
        timeoutMs: 12000,
        retry: 1,
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setQrHolat('xato')
        setXatoMatn(data.error || 'QR kod tekshirib bo‘lmadi.')
        return
      }
      if (data.holat === 'kutilmoqda') {
        setQrHolat('kutilmoqda')
        if (data.qurilma) setQurilmaMatn(data.qurilma)
      } else if (data.holat === 'tasdiqlangan' || data.holat === 'ishlatilgan') {
        setQrHolat('tasdiqlangan')
      } else {
        setQrHolat('xato')
        setXatoMatn('Bu QR kod eskirgan. Kompyuter ekranidagi QR kodni yangilang.')
      }
    } catch {
      setQrHolat('xato')
      setXatoMatn('Internet aloqasini tekshirib qayta urinib ko‘ring.')
    }
  }, [token])

  useEffect(() => {
    tekshir()
  }, [tekshir])

  const ruxsatBer = async () => {
    if (!token || tasdiqlanmoqda) return
    setTasdiqlanmoqda(true)
    try {
      const res = await ilovaFetch('/api/ilova/kurs/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ amal: 'qr_tasdiqla', token }),
        timeoutMs: 14000,
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        toast.error(data.error || 'Tasdiqlab bo‘lmadi')
        await tekshir()
        return
      }
      setQrHolat('tasdiqlangan')
      toast.success('Kirish tasdiqlandi ✓')
    } catch {
      toast.error('Tarmoq xatosi')
    } finally {
      setTasdiqlanmoqda(false)
    }
  }

  return (
    <div className="mx-auto max-w-md min-h-[100dvh] flex flex-col justify-center px-4 py-8">
      <div className="rounded-3xl border border-cyan-400/25 bg-[var(--ilova-surface)] p-6 shadow-2xl space-y-5 text-center">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-cyan-400/30 bg-cyan-500/15 text-cyan-300">
          <Ikon nom={qrHolat === 'tasdiqlangan' ? 'tasdiq' : 'doska'} olcham={28} />
        </div>

        {qrHolat === 'yuklanmoqda' || status === 'loading' ? (
          <div className="space-y-2 py-4">
            <div className="h-7 w-7 mx-auto rounded-full border-2 border-cyan-400 border-t-transparent animate-spin" />
            <p className="text-xs text-slate-300">QR so‘rov tekshirilmoqda...</p>
          </div>
        ) : qrHolat === 'tasdiqlangan' ? (
          <div className="space-y-4">
            <div>
              <h1 className="text-lg font-extrabold text-white">Kompyuter ochildi</h1>
              <p className="text-xs text-emerald-300 mt-1">
                Kompyuterga qayting. Hisobingiz o‘sha oynada ochiladi.
              </p>
            </div>
            {mobilBrauzermi ? (
              <p className="rounded-xl border border-emerald-400/25 bg-emerald-500/10 px-4 py-3 text-xs font-semibold text-emerald-200 leading-relaxed">
                Bu oynani yopishingiz va kompyuterda yoki o‘rnatilgan JDA Kimyo ilovasida davom etishingiz mumkin.
              </p>
            ) : (
              <button
                type="button"
                onClick={() => router.push(qaytishManzil)}
                className="jda-bosish w-full rounded-xl bg-[var(--ilova-accent)] py-3 text-sm font-bold text-slate-950"
              >
                Ilovaga qaytish
              </button>
            )}
          </div>
        ) : qrHolat === 'xato' ? (
          <div className="space-y-4">
            <div>
              <h1 className="text-lg font-extrabold text-white">QR kod eskirgan</h1>
              <p className="text-xs text-rose-200 mt-1">{xatoMatn}</p>
            </div>
            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={() => {
                  setQrHolat('yuklanmoqda')
                  tekshir()
                }}
                className="jda-bosish min-h-[44px] w-full rounded-xl bg-[var(--ilova-accent)] py-3 text-sm font-bold text-slate-950"
              >
                Qayta tekshirish
              </button>
              <button
                type="button"
                onClick={() => router.push(qaytishManzil)}
                className="jda-bosish min-h-[44px] w-full rounded-xl border border-[var(--ilova-border)] bg-white/10 py-3 text-sm font-bold text-white"
              >
                Ilovaga qaytish
              </button>
            </div>
          </div>
        ) : session?.user ? (
          <div className="space-y-4">
            <div>
              <h1 className="text-lg font-extrabold text-white">Kompyuterga kirish</h1>
              <p className="text-xs text-slate-300 mt-1">
                Hisobingiz:{' '}
                <span className="font-bold text-cyan-300">
                  @{session.user.username || session.user.email}
                </span>
              </p>
              {qurilmaMatn && (
                <div className="mt-2.5 inline-block rounded-xl border border-cyan-400/25 bg-cyan-500/10 px-3 py-1.5 text-xs text-cyan-200">
                  So‘rov qurilmasi: <strong>{qurilmaMatn}</strong>
                </div>
              )}
              <p className="text-xs text-slate-400 mt-2">
                Ushbu kompyuterda JDA Kimyo darslarini ko‘rishga ruxsat berasizmi?
              </p>
            </div>
            <button
              type="button"
              disabled={tasdiqlanmoqda}
              onClick={ruxsatBer}
              className="jda-bosish min-h-[44px] w-full rounded-xl bg-[var(--ilova-accent)] py-3.5 text-sm font-extrabold text-slate-950 shadow-lg disabled:opacity-50"
            >
              {tasdiqlanmoqda ? 'Tasdiqlanmoqda...' : 'Ha, kompyuterga ruxsat berish'}
            </button>
            <button
              type="button"
              onClick={() => router.push(qaytishManzil)}
              className="min-h-[44px] w-full rounded-xl border border-[var(--ilova-border)] bg-white/5 py-2.5 text-xs font-bold text-slate-300"
            >
              Bekor qilish
            </button>
          </div>
        ) : (
          <div className="space-y-3 text-left">
            <div className="text-center space-y-1">
              <h1 className="text-base font-extrabold text-white">Avval telefonda kiring</h1>
              <p className="text-xs text-slate-300">
                Avval hisobingizga kiring. Agar telefondagi JDA Kimyo ilovasiga kirgan bo‘lsangiz, yuqoridagi skanerni ochib, kompyuterdagi 6 xonali kodni kiriting.
              </p>
            </div>
            <IlovaAuthEkrani
              hideQr
              compact
              onSuccess={async () => {
                const yangi = await update()
                if (!yangi?.user) {
                  window.location.reload()
                }
              }}
            />
          </div>
        )}
      </div>
    </div>
  )
}
