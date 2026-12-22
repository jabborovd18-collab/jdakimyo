// components/TelegramUlash.jsx
"use client"

import { useState, useEffect } from 'react'

import toast from 'react-hot-toast'
import Ikon from './Ikon'

export default function TelegramUlash({ mustaqil = false, ilovaQaytish = false }) {
  const [holat, setHolat] = useState(null)
  const [yuklanmoqda, setYuklanmoqda] = useState(true)
  const [kod, setKod] = useState(null)
  const [band, setBand] = useState(false)
  const [botKod, setBotKod] = useState('')
  const [tasdiqKutilmoqda, setTasdiqKutilmoqda] = useState(null)
  const [uzishTasdiqOchiq, setUzishTasdiqOchiq] = useState(false)

  const [xabar, setXabar] = useState('')
  useEffect(() => { holatniOl() }, [])

  // Foydalanuvchi Telegramda «Boshlash»ni bosib ilovaga qaytganda holat avtomatik yangilanadi
  useEffect(() => {
    if (!kod || holat?.ulangan) return undefined
    const qaytgandaTekshir = () => {
      if (!document.hidden) holatniOl(false)
    }
    window.addEventListener('focus', qaytgandaTekshir)
    document.addEventListener('visibilitychange', qaytgandaTekshir)
    return () => {
      window.removeEventListener('focus', qaytgandaTekshir)
      document.removeEventListener('visibilitychange', qaytgandaTekshir)
    }
  }, [kod, holat?.ulangan])

  async function botKodniYubor(e, tasdiqlandi = false) {
    e?.preventDefault()
    const toza = (tasdiqlandi && tasdiqKutilmoqda?.kod ? tasdiqKutilmoqda.kod : botKod).trim().toUpperCase()
    if (!toza) return
    setBand(true)
    try {
      const res = await fetch('/api/telegram/ulash', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ kod: toza, tasdiqlandi }),
      })
      const data = await res.json()
      if (!res.ok) {
        if (tasdiqlandi) setTasdiqKutilmoqda(null)
        return toast.error(data.error || 'Ulanmadi')
      }
      if (data.tasdiqKerak) {
        setTasdiqKutilmoqda({
          kod: toza,
          tgUsername: data.tgUsername || null,
          maskChatId: data.maskChatId || '***',
        })
        return
      }
      toast.success(data.message || 'Telegram muvaffaqiyatli ulandi!')
      setBotKod('')
      setTasdiqKutilmoqda(null)
      setKod(null)
      await holatniOl()
    } catch {
      toast.error('Tarmoq xatosi')
    } finally {
      setBand(false)
    }
  }

  async function holatniOl(tekshir = false) {
    setXabar('')
    if (tekshir) setBand(true)
    try {
      const res = await fetch('/api/telegram/ulash', { cache: 'no-store' })
      const data = await res.json()
      if (!res.ok) {
        setXabar(res.status === 401 ? 'Hisobga qayta kiring.' : 'Ulanishni tekshirib bo‘lmadi.')
        return
      }
      setHolat(data)
      if (tekshir && !data.ulangan) setXabar('Hali ulanmagan. Botda «Boshlash»ni bosib, qayta tekshiring.')
    } catch {
      setXabar('Internetni tekshirib, qayta urinib ko‘ring.')
    } finally {
      if (tekshir) setBand(false)
      setYuklanmoqda(false)
    }
  }

  async function kodOl() {
    setBand(true)
    try {
      const res = await fetch('/api/telegram/ulash', { method: 'POST' })
      const data = await res.json()
      if (!res.ok) return toast.error(data.error || 'Kod olinmadi')
      setKod(data)
    } catch {
      toast.error('Tarmoq xatosi')
    } finally {
      setBand(false)
    }
  }

  async function uzish() {
    if (holat?.faqatTelegramHisob && !uzishTasdiqOchiq) {
      setUzishTasdiqOchiq(true)
      return
    }
    setBand(true)
    try {
      const res = await fetch('/api/telegram/ulash', { method: 'DELETE' })
      const data = await res.json()
      if (!res.ok) return toast.error(data.error || 'Uzilmadi')
      toast.success('Telegram uzildi')
      setKod(null)
      setUzishTasdiqOchiq(false)
      await holatniOl()
    } catch {
      toast.error('Tarmoq xatosi')
    } finally {
      setBand(false)
    }
  }

  if (yuklanmoqda) {
    return mustaqil ? (
      <div className="py-6 text-center text-xs text-[var(--v3-xira)] flex items-center justify-center gap-2">
        <Ikon nom="vaqt" olcham={16} className="animate-spin" />
        <span>Telegram holati yuklanmoqda...</span>
      </div>
    ) : null
  }

  if (!holat && (xabar || band) && ilovaQaytish) return (
    <div role="status" className="text-sm">
      {band ? 'Tekshirilmoqda…' : xabar}
      <button type="button" disabled={band} onClick={() => holatniOl(true)} className="v3-tugma mt-3 min-h-11 w-full">Qayta tekshirish</button>
    </div>
  )

  if (!holat?.ishlaydi) {
    if (!mustaqil) return null
    return (
      <div className="text-xs text-[var(--v3-xira)]">
        {holat
          ? 'Telegram boti hali sozlanmagan. Keyinroq urinib ko\'ring.'
          : 'Bu sahifa uchun tizimga kirishingiz kerak.'}
      </div>
    )
  }

  return (
    <div className={mustaqil ? '' : 'pt-4 border-t border-[var(--v3-chiziq)] space-y-3'}>
      {!mustaqil && (
        <div className="v3-nishon flex items-center gap-1.5 text-[#24A1DE]">
          <Ikon nom="telegram" olcham={14} />
          <span>Telegram Integratsiyasi</span>
        </div>
      )}

      {holat.ulangan ? (
        <div className="p-4 rounded-xl border border-emerald-500/30 bg-emerald-500/10 flex items-center justify-between gap-3 flex-wrap">
          <div>
            <div className="text-xs font-bold text-emerald-500 flex items-center gap-1.5">
              <Ikon nom="tasdiq" olcham={14} />
              <span>Telegram hisobiga ulangan</span>
            </div>
            <div className="text-[11px] text-[var(--v3-xira)] mt-1 font-mono">
              {holat.ulanish?.username ? `@${holat.ulanish.username}` : 'Ulangan akkaunt'}
              {' · '}
              Xabarlar: {holat.ulanish?.xabarlar ? 'faol' : "o'chirilgan"}
            </div>
          </div>

            <button
              type="button"
              onClick={uzish}
              disabled={band}
              className="v3-tugma text-xs py-1.5 px-3 text-red-500 hover:border-red-500/30 font-bold"
            >
              Uzish
            </button>
          {holat.faqatTelegramHisob && (
            <div className="w-full rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-500 space-y-2">
              <p className="leading-relaxed">
                Bu hisob faqat Telegram orqali ochilgan va parol o‘rnatilmagan. Telegramni uzishdan oldin
                Sozlamalarda email va parol o‘rnatishni tavsiya qilamiz — aks holda saytga parol bilan kira olmaysiz.
              </p>
              {uzishTasdiqOchiq && (
                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    type="button"
                    onClick={uzish}
                    disabled={band}
                    className="v3-tugma text-xs py-1.5 px-3 text-red-500 border-red-500/40 font-bold"
                  >
                    Baribir uzish
                  </button>
                  <button
                    type="button"
                    onClick={() => setUzishTasdiqOchiq(false)}
                    disabled={band}
                    className="v3-tugma text-xs py-1.5 px-3"
                  >
                    Bekor qilish
                  </button>
                </div>
              )}
            </div>
          )}
          {ilovaQaytish && <p className="w-full text-sm">Endi «Profilga qaytish»ni bosing.</p>}
        </div>
      ) : kod ? (
        <div className="p-4 rounded-xl border border-[var(--v3-chiziq)] bg-[var(--v3-fon-2)] space-y-3">
          <p className="text-xs text-[var(--v3-xira)]">
            Telegramni oching va botda «Boshlash»ni bosing.
          </p>

          <a
            href={kod.havola}
            target="_blank"
            rel="noopener noreferrer"
            className="v3-tugma v3-tugma-asosiy text-xs py-2 px-4 font-bold inline-flex items-center gap-1.5"
          >
            <Ikon nom="telegram" olcham={14} />
            <span>Telegramda ochish</span>
          </a>

          <div className="pt-2 border-t border-[var(--v3-chiziq)] text-xs text-[var(--v3-xira)]">
            <span>Yoki botga quyidagi kodni yozing:</span>
            <div className="font-mono text-base font-bold text-[var(--v3-urgu)] tracking-widest mt-1">
              {kod.kod}
            </div>
          </div>

          <button
            type="button"
            onClick={() => holatniOl(true)}
            disabled={band}
            className="min-h-11 text-sm text-[var(--v3-urgu)] hover:underline font-semibold"
          >
            {band ? 'Tekshirilmoqda…' : 'Ulanishni tekshirish'}
          </button>
          {xabar && <p role="status" className="text-sm">{xabar}</p>}
        </div>
      ) : (
        <div className="p-4 rounded-xl border border-[var(--v3-chiziq)] bg-[var(--v3-fon-2)] space-y-4">
          <p className="text-xs text-[var(--v3-xira)] leading-relaxed">
            Botdan kod olgan bo‘lsangiz, uni kiriting. Kod bo‘lmasa, «Havola olish»ni bosing.
          </p>

          <form onSubmit={botKodniYubor} className="space-y-2">
            <div className="text-xs font-bold text-[var(--v3-matn)]">
              Botdan olingan kod bilan ulash:
            </div>
            <div className="text-[11px] text-[var(--v3-xira)]">
              {holat.bot ? (
                <>
                  <a
                    href={`https://t.me/${holat.bot}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[#24A1DE] font-semibold hover:underline"
                  >
                    @{holat.bot}
                  </a>
                  {' '}ga <code className="font-mono bg-[var(--v3-yuza)] px-1 rounded">/kod</code> deb yozing va kelgan kodni kiriting:
                </>
              ) : (
                <>Botga <code className="font-mono bg-[var(--v3-yuza)] px-1 rounded">/kod</code> deb yozing.</>
              )}
            </div>
            <div className="flex gap-2">
              <input
                value={botKod}
                onChange={(e) => {
                  setBotKod(e.target.value.toUpperCase())
                  if (tasdiqKutilmoqda) setTasdiqKutilmoqda(null)
                }}
                placeholder="KOD12345"
                maxLength={10}
                className="v3-kiritish py-1.5 text-xs font-mono tracking-widest uppercase flex-1"
              />
              <button
                type="submit"
                disabled={band || !botKod.trim()}
                className="v3-tugma v3-tugma-asosiy text-xs py-1.5 px-4 font-bold shrink-0 disabled:opacity-40"
              >
                Tekshirish
              </button>
            </div>
            <p className="text-[11px] text-[var(--v3-xira)]">
              Faqat o‘zingiz botdan olgan kodni kiriting — begona odam yuborgan kodni hech qachon kiritmang.
            </p>
            {tasdiqKutilmoqda && (
              <div className="mt-2 rounded-xl border border-amber-500/35 bg-amber-500/10 p-3 space-y-2.5 text-xs">
                <div className="font-bold text-amber-500">
                  Ushbu Telegram hisobi profilingizga ulanadi:
                </div>
                <div className="font-mono font-bold text-[var(--v3-matn)]">
                  {tasdiqKutilmoqda.tgUsername ? `@${tasdiqKutilmoqda.tgUsername}` : 'Username yo‘q'}
                  {' · '}ID: {tasdiqKutilmoqda.maskChatId}
                </div>
                <p className="text-[11px] text-[var(--v3-xira)]">
                  Agar bu sizning Telegramingiz bo‘lmasa, darhol «Bekor qilish»ni bosing.
                </p>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => botKodniYubor(null, true)}
                    disabled={band}
                    className="v3-tugma v3-tugma-asosiy text-xs py-1.5 px-3.5 font-bold"
                  >
                    Ha, bu mening Telegramim — Ulash
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setTasdiqKutilmoqda(null)
                      setBotKod('')
                    }}
                    disabled={band}
                    className="v3-tugma text-xs py-1.5 px-3"
                  >
                    Bekor qilish
                  </button>
                </div>
              </div>
            )}
          </form>

          <div className="pt-3 border-t border-[var(--v3-chiziq)] flex items-center justify-between">
            <span className="text-[11px] text-[var(--v3-xira)]">Yoki to{"'"}g{"'"}ridan-to{"'"}g{"'"}ri havola orqali:</span>
            <button
              type="button"
              onClick={kodOl}
              disabled={band}
              className="v3-tugma text-xs py-1 px-3"
            >
              {band ? '...' : 'Havola olish'}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
