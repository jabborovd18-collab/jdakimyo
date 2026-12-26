'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import jsQR from 'jsqr'
import toast from 'react-hot-toast'
import Ikon from '@/components/Ikon'
import { ilovaFetch } from '@/lib/ilova-fetch'
import { scrollQulfla } from '@/lib/scroll-qulf'

const MAX_KADR_ENI = 400
const MAX_KADR_BOYI = 300
const RUXSAT_HOSTLAR = new Set([
  'jdakimyo.uz',
  'www.jdakimyo.uz',
  'localhost',
  '127.0.0.1',
])

function tokenAjrat(xomMatn) {
  const matn = String(xomMatn || '').trim()
  if (!matn) return null
  if (/^[a-f0-9]{24,128}$/i.test(matn)) return matn
  try {
    const u = matn.startsWith('/') && !matn.startsWith('//')
      ? new URL(matn, 'https://www.jdakimyo.uz')
      : new URL(matn)
    if (!['https:', 'http:'].includes(u.protocol)) return null
    const host = u.hostname.toLowerCase()
    const joriyHost = typeof window !== 'undefined' ? window.location.hostname.toLowerCase() : ''
    if (!RUXSAT_HOSTLAR.has(host) && (!joriyHost || host !== joriyHost)) return null
    const m = u.pathname.match(/^\/ilova(?:\/kurs)?\/qr\/([A-Za-z0-9_-]{10,128})\/?$/)
    return m ? m[1] : null
  } catch {
    return null
  }
}

async function kadrdanQrOqi(manba, kenglik, balandlik, canvasRef, detector) {
  if (!manba || !kenglik || !balandlik) return null
  if (detector) {
    try {
      const top = await detector.detect(manba)
      const val = top?.find((b) => typeof b?.rawValue === 'string' && b.rawValue.trim())
      if (val) return val.rawValue.trim()
    } catch {}
  }

  if (!canvasRef.current) {
    canvasRef.current = document.createElement('canvas')
  }
  const canvas = canvasRef.current
  const nisbat = Math.min(
    kenglik > MAX_KADR_ENI ? MAX_KADR_ENI / kenglik : 1,
    balandlik > MAX_KADR_BOYI ? MAX_KADR_BOYI / balandlik : 1,
  )
  const w = Math.max(1, Math.round(kenglik * nisbat))
  const h = Math.max(1, Math.round(balandlik * nisbat))
  if (canvas.width !== w) canvas.width = w
  if (canvas.height !== h) canvas.height = h

  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) return null
  ctx.drawImage(manba, 0, 0, w, h)
  const imgData = ctx.getImageData(0, 0, w, h)
  const kod = jsQR(imgData.data, w, h, { inversionAttempts: 'attemptBoth' })
  return kod?.data ? String(kod.data).trim() : null
}

function rasmYuklash(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      URL.revokeObjectURL(url)
      resolve(img)
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('Rasmni ochib bo‘lmadi'))
    }
    img.src = url
  })
}

/**
 * Ilova ichidagi jonli kamera QR skaneri (kompyuterdagi QR kodni skanerlab ulash uchun).
 */
export default function IlovaQrSkanerModal({ ochiq, onYopish, tema = 'dark' }) {
  const videoRef = useRef(null)
  const canvasRef = useRef(null)
  const streamRef = useRef(null)
  const timerRef = useRef(null)
  const yopishTimerRef = useRef(null)
  const detectorRef = useRef(null)
  const qulflanganRef = useRef(false)
  const startIdRef = useRef(0)
  const ochiqRef = useRef(ochiq)
  const onYopishRef = useRef(onYopish)

  ochiqRef.current = ochiq

  useEffect(() => {
    onYopishRef.current = onYopish
  }, [onYopish])

  const [kameraHolat, setKameraHolat] = useState('yuklanmoqda') // yuklanmoqda | tayyor | tasdiq_kutish | xato | tasdiqlandi
  const [xatoMatn, setXatoMatn] = useState('')
  const [kodMatn, setKodMatn] = useState('')
  const [yuborilmoqda, setYuborilmoqda] = useState(false)
  const [kutilayotganQr, setKutilayotganQr] = useState(null) // { token, qurilma }

  const kameraniToxtat = useCallback(() => {
    startIdRef.current += 1
    if (timerRef.current) {
      clearTimeout(timerRef.current)
      timerRef.current = null
    }
    if (yopishTimerRef.current) {
      clearTimeout(yopishTimerRef.current)
      yopishTimerRef.current = null
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => {
        try {
          t.stop()
        } catch {}
      })
      streamRef.current = null
    }
    if (videoRef.current) {
      try {
        videoRef.current.srcObject = null
      } catch {}
    }
  }, [])

  // YUQORI #5 (QRLjacking himoyasi): QR skanerlangach darhol tasdiqlamaymiz —
  // avval so'rovchi qurilma/IP ma'lumotini ko'rsatib, aniq tasdiq tugmasini kutamiz.
  const qrMalumotiniOlish = useCallback(
    async (token) => {
      if (qulflanganRef.current) return
      qulflanganRef.current = true
      setXatoMatn('')
      kameraniToxtat()
      if (typeof navigator !== 'undefined' && navigator.vibrate) navigator.vibrate(25)
      try {
        const res = await ilovaFetch(`/api/ilova/kurs/auth?token=${encodeURIComponent(token)}`, {
          cache: 'no-store',
          timeoutMs: 10000,
        })
        const data = await res.json().catch(() => ({}))
        if (!ochiqRef.current) return
        if (!res.ok || data.holat !== 'kutilmoqda') {
          qulflanganRef.current = false
          setKameraHolat('xato')
          setXatoMatn(
            data.holat === 'muddati_tugagan'
              ? 'Bu QR kod muddati tugagan. Kompyuterda yangisini oling.'
              : data.error || 'Bu QR kod eskirgan yoki allaqachon ishlatilgan.',
          )
          return
        }
        setKutilayotganQr({
          token,
          qurilma: data.qurilma || 'Noma’lum brauzer / kompyuter',
        })
        setKameraHolat('tasdiq_kutish')
      } catch {
        if (!ochiqRef.current) return
        qulflanganRef.current = false
        if (ochiqRef.current) {
          setKameraHolat('xato')
          setXatoMatn('Internet aloqasi uzildi — qayta urinib ko‘ring.')
        }
      }
    },
    [kameraniToxtat],
  )

  const tokenniTasdiqlash = useCallback(
    async (token) => {
      if (!token) return
      qulflanganRef.current = true
      setYuborilmoqda(true)
      setXatoMatn('')
      kameraniToxtat()
      if (typeof navigator !== 'undefined' && navigator.vibrate) navigator.vibrate([30, 40, 30])
      try {
        const res = await ilovaFetch('/api/ilova/kurs/auth', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ amal: 'qr_tasdiqla', token }),
          timeoutMs: 14000,
        })
        const data = await res.json().catch(() => ({}))
        if (!ochiqRef.current) return
        if (!res.ok) {
          qulflanganRef.current = false
          setKutilayotganQr(null)
          setKameraHolat('xato')
          setXatoMatn(data.error || 'QR kod eskirgan yoki noto‘g‘ri.')
          toast.error(data.error || 'QR tasdiqlanmadi')
          return
        }
        setKutilayotganQr(null)
        setKameraHolat('tasdiqlandi')
        toast.success('Kompyuterda darslar ochildi ✓')
        yopishTimerRef.current = setTimeout(() => {
          onYopishRef.current?.()
        }, 1500)
      } catch {
        if (!ochiqRef.current) return
        qulflanganRef.current = false
        setKutilayotganQr(null)
        setKameraHolat('xato')
        setXatoMatn('Internet aloqasi uzildi — qayta urinib ko‘ring.')
      } finally {
        if (ochiqRef.current) setYuborilmoqda(false)
      }
    },
    [kameraniToxtat],
  )

  const kameraniYoq = useCallback(async () => {
    qulflanganRef.current = false
    setKutilayotganQr(null)
    setXatoMatn('')
    setKameraHolat('yuklanmoqda')
    kameraniToxtat()
    const myStartId = ++startIdRef.current

    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setKameraHolat('xato')
      setXatoMatn('Kamera ishlamadi. Rasm tanlang yoki 6 xonali kodni kiriting.')
      return
    }

    if (!detectorRef.current && typeof window !== 'undefined' && 'BarcodeDetector' in window) {
      try {
        const formats = typeof window.BarcodeDetector.getSupportedFormats === 'function'
          ? await window.BarcodeDetector.getSupportedFormats()
          : ['qr_code']
        if (formats.includes('qr_code')) {
          detectorRef.current = new window.BarcodeDetector({ formats: ['qr_code'] })
        }
      } catch {}
    }

    try {
      let stream
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } },
          audio: false,
        })
      } catch (err) {
        if (
          myStartId !== startIdRef.current ||
          err?.name === 'NotAllowedError' ||
          err?.name === 'SecurityError' ||
          err?.name === 'PermissionDeniedError'
        ) {
          throw err
        }
        stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false })
      }
      if (myStartId !== startIdRef.current) {
        stream.getTracks().forEach((t) => {
          try {
            t.stop()
          } catch {}
        })
        return
      }
      streamRef.current = stream
      if (videoRef.current) {
        videoRef.current.srcObject = stream
        await videoRef.current.play().catch(() => {})
      }
      if (myStartId !== startIdRef.current) {
        kameraniToxtat()
        return
      }
      setKameraHolat('tayyor')

      const qadam = async () => {
        if (myStartId !== startIdRef.current || qulflanganRef.current || !streamRef.current) return
        const el = videoRef.current
        if (el && el.readyState >= 2 && el.videoWidth > 0) {
          const xom = await kadrdanQrOqi(el, el.videoWidth, el.videoHeight, canvasRef, detectorRef.current)
          if (myStartId !== startIdRef.current || qulflanganRef.current || !streamRef.current) return
          if (xom) {
            const token = tokenAjrat(xom)
            if (token) {
              qrMalumotiniOlish(token)
              return
            }
            setXatoMatn('Bu JDA Kimyo kirish QR kodi emas.')
          }
        }
        timerRef.current = setTimeout(qadam, 220)
      }
      timerRef.current = setTimeout(qadam, 250)
    } catch {
      if (myStartId !== startIdRef.current) return
      setKameraHolat('xato')
      setXatoMatn('Kameraga ruxsat berilmadi. QR rasmini tanlang yoki 6 xonali kodni kiriting.')
    }
  }, [kameraniToxtat, qrMalumotiniOlish])

  useEffect(() => {
    if (ochiq) {
      setKodMatn('')
      kameraniYoq()
      return () => kameraniToxtat()
    }
    kameraniToxtat()
    return undefined
  }, [ochiq, kameraniYoq, kameraniToxtat])

  const rasmTanlash = async (e) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setXatoMatn('')
    try {
      const img = await rasmYuklash(file)
      const xom = await kadrdanQrOqi(img, img.naturalWidth, img.naturalHeight, canvasRef, detectorRef.current)
      const token = tokenAjrat(xom)
      if (!token) {
        setXatoMatn('Rasmda yaroqli kirish QR kodi topilmadi.')
        toast.error('QR kod topilmadi')
        return
      }
      if (!ochiqRef.current || qulflanganRef.current) return
      await qrMalumotiniOlish(token)
    } catch (err) {
      setXatoMatn(err?.message || 'Rasmni o‘qib bo‘lmadi')
    }
  }

  const kodYubor = async (e) => {
    e.preventDefault()
    if (qulflanganRef.current) return
    const toza = kodMatn.replace(/\D/g, '')
    if (toza.length !== 6) {
      toast.error('6 xonali kodni to‘liq kiriting')
      return
    }
    qulflanganRef.current = true
    setYuborilmoqda(true)
    setXatoMatn('')
    try {
      const res = await ilovaFetch('/api/ilova/kurs/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ amal: 'qr_kod_tasdiqla', kod: toza }),
        timeoutMs: 14000,
      })
      const d = await res.json().catch(() => ({}))
      if (!ochiqRef.current) return
      if (!res.ok) {
        qulflanganRef.current = false
        setXatoMatn(d.error || 'Kod topilmadi')
        toast.error(d.error || 'Kod noto‘g‘ri')
        return
      }
      kameraniToxtat()
      setKameraHolat('tasdiqlandi')
      toast.success('Kompyuterda darslar ochildi ✓')
      yopishTimerRef.current = setTimeout(() => {
        onYopishRef.current?.()
      }, 1500)
    } catch {
      qulflanganRef.current = false
      if (ochiqRef.current) setXatoMatn('Tarmoq xatosi')
    } finally {
      if (ochiqRef.current) setYuborilmoqda(false)
    }
  }

  useEffect(() => {
    if (!ochiq || typeof document === 'undefined') return undefined
    const qulfOch = scrollQulfla()
    const onKey = (e) => {
      if (e.key === 'Escape' && !yuborilmoqda) onYopishRef.current?.()
    }
    window.addEventListener('keydown', onKey)
    return () => {
      qulfOch()
      window.removeEventListener('keydown', onKey)
    }
  }, [ochiq, yuborilmoqda])

  if (!ochiq || typeof document === 'undefined') return null

  return createPortal(
    <div
      data-tema={tema}
      role="dialog"
      aria-modal="true"
      aria-label="Kompyuterga QR bilan kirish"
      onClick={() => !yuborilmoqda && onYopish?.()}
      className="jda-ilova-qobiq fixed inset-0 z-[98] flex items-end sm:items-center justify-center bg-black/80 p-3 sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="jda-sheet-kirish jda-scroll w-full max-w-md max-h-[92dvh] overflow-y-auto rounded-3xl border border-[var(--ilova-border)] bg-[var(--ilova-surface)] p-5 space-y-4 shadow-2xl"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="inline-flex items-center gap-2 text-cyan-300">
            <Ikon nom="skaner" olcham={18} />
            <h3 className="text-base font-extrabold text-white">Kompyuterga QR bilan kirish</h3>
          </div>
          <button
            type="button"
            disabled={yuborilmoqda}
            onClick={onYopish}
            aria-label="Yopish"
            className="flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--ilova-border)] bg-white/10 text-xs font-bold text-slate-200"
          >
            <Ikon nom="yopish" olcham={15} />
          </button>
        </div>

        <p className="text-xs text-slate-300 leading-relaxed">
          Kamerani JDA Kimyo kirish oynasidagi QR kodga qarating. Faqat o‘z kompyuteringizdagi kirishni tasdiqlang.
        </p>

        {kameraHolat === 'tasdiqlandi' ? (
          <div className="rounded-2xl border border-emerald-400/40 bg-emerald-500/15 py-10 px-4 text-center space-y-2">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-500/20 text-emerald-300">
              <Ikon nom="tasdiq" olcham={26} />
            </div>
            <div className="text-sm font-extrabold text-white">Kompyuter ulandi!</div>
            <p className="text-xs text-emerald-200">Darslar kompyuter ekranida ochilmoqda...</p>
          </div>
        ) : kameraHolat === 'tasdiq_kutish' && kutilayotganQr ? (
          <div className="rounded-2xl border border-cyan-400/35 bg-cyan-500/10 p-5 space-y-4 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-cyan-500/20 text-cyan-300">
              <Ikon nom="skaner" olcham={24} />
            </div>
            <div className="space-y-1">
              <div className="text-sm font-extrabold text-white">Kirishni tasdiqlaysizmi?</div>
              <p className="text-xs text-slate-300">Quyidagi qurilma sizning hisobingizga kirishni so‘ramoqda:</p>
            </div>
            <div className="rounded-xl border border-[var(--ilova-border)] bg-[var(--ilova-bg)] px-3.5 py-2.5 text-xs font-bold text-cyan-200">
              {kutilayotganQr.qurilma}
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={yuborilmoqda}
                onClick={() => {
                  setKutilayotganQr(null)
                  kameraniYoq()
                }}
                className="min-h-[44px] rounded-xl border border-white/15 bg-white/10 px-3 py-2 text-xs font-bold text-slate-200 disabled:opacity-50"
              >
                Bekor qilish
              </button>
              <button
                type="button"
                disabled={yuborilmoqda}
                onClick={() => tokenniTasdiqlash(kutilayotganQr.token)}
                className="jda-bosish min-h-[44px] rounded-xl bg-emerald-500 px-3 py-2 text-xs font-extrabold text-slate-950 disabled:opacity-50"
              >
                {yuborilmoqda ? 'Ulanmoqda...' : 'Ruxsat berish'}
              </button>
            </div>
          </div>
        ) : (
          <div className="relative aspect-[4/3] w-full overflow-hidden rounded-2xl border border-cyan-400/30 bg-black flex items-center justify-center">
            <video
              ref={videoRef}
              muted
              playsInline
              className={`h-full w-full object-cover ${kameraHolat === 'tayyor' ? 'opacity-100' : 'opacity-0'}`}
            />
            {kameraHolat === 'yuklanmoqda' && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-xs text-slate-300">
                <div className="h-7 w-7 rounded-full border-2 border-cyan-400 border-t-transparent animate-spin" />
                <span>Kamera yoqilmoqda...</span>
              </div>
            )}
            {kameraHolat === 'xato' && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2.5 p-4 text-center">
                <Ikon nom="kamera" olcham={26} className="text-slate-400" />
                <p className="text-xs text-slate-300">{xatoMatn || 'Kamera ochilmadi'}</p>
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={kameraniYoq}
                    className="min-h-[44px] rounded-xl border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-bold text-white"
                  >
                    Qayta yoqish
                  </button>
                  <label className="min-h-[44px] inline-flex items-center cursor-pointer rounded-xl border border-cyan-400/35 bg-cyan-500/15 px-3 py-1.5 text-xs font-bold text-cyan-200">
                    QR rasm tanlash
                    <input type="file" accept="image/*" onChange={rasmTanlash} className="hidden" />
                  </label>
                </div>
              </div>
            )}
            {kameraHolat === 'tayyor' && (
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                <div className="h-44 w-44 rounded-2xl border-2 border-cyan-400/80 shadow-[0_0_0_9999px_rgba(6,10,28,0.45)]" />
              </div>
            )}
          </div>
        )}

        {xatoMatn && kameraHolat === 'tayyor' && (
          <div className="rounded-xl border border-amber-400/40 bg-amber-500/15 px-3 py-2 text-xs text-amber-200">
            {xatoMatn}
          </div>
        )}

        {kameraHolat !== 'tasdiqlandi' && (
          <form onSubmit={kodYubor} className="border-t border-[var(--ilova-border)] pt-3 space-y-2">
            <label className="block text-xs font-semibold text-slate-300">
              Yoki QR kod ostidagi 6 xonali kodni kiriting:
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                value={kodMatn}
                onChange={(e) => setKodMatn(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="123456"
                className="flex-1 rounded-xl border border-[var(--ilova-border)] bg-[var(--ilova-bg)] px-3.5 py-2.5 text-center font-mono text-lg font-extrabold tracking-[0.28em] text-cyan-300 outline-none focus:border-cyan-400"
              />
              <button
                type="submit"
                disabled={yuborilmoqda || kodMatn.length !== 6}
                className="jda-bosish min-h-[44px] rounded-xl bg-[var(--ilova-accent)] px-4 py-2.5 text-xs font-extrabold text-slate-950 disabled:opacity-45"
              >
                {yuborilmoqda ? '...' : 'Kirish'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>,
    document.body,
  )
}
