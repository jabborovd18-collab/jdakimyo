'use client'

import { useEffect, useRef, useState } from 'react'
import toast from 'react-hot-toast'
import uslub from './IlovaObuna.module.css'
import Ikon from '@/components/Ikon'
import { ilovaFetch } from '@/lib/ilova-fetch'
import { scrollQulfla } from '@/lib/scroll-qulf'

const MAX_CHEK_BAYT = 4 * 1024 * 1024
const MAQSAD_CHEK_BAYT = 1.5 * 1024 * 1024

async function chekRasminiSiq(fayl) {
  if (!fayl) return fayl
  const rasmmi = (fayl.type && fayl.type.startsWith('image/')) || /\.(jpe?g|png|webp|heic|heif)$/i.test(fayl.name || '')
  if (!rasmmi || /svg/i.test(fayl.type || '') || fayl.size <= MAQSAD_CHEK_BAYT) return fayl
  if (typeof document === 'undefined') return fayl
  const url = URL.createObjectURL(fayl)
  const canvas = document.createElement('canvas')
  try {
    const img = await new Promise((resolve, reject) => {
      const el = new Image()
      el.onload = () => resolve(el)
      el.onerror = () => reject(new Error('Rasmni o‘qib bo‘lmadi'))
      el.src = url
    })
    const w = img.naturalWidth || img.width || 0
    const h = img.naturalHeight || img.height || 0
    if (!w || !h) return fayl
    const maxTomon = 1600
    const nisbat = Math.max(w, h) > maxTomon ? maxTomon / Math.max(w, h) : 1
    canvas.width = Math.max(1, Math.round(w * nisbat))
    canvas.height = Math.max(1, Math.round(h * nisbat))
    const ctx = canvas.getContext('2d')
    if (!ctx) return fayl
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
    let blob = await new Promise((r) => canvas.toBlob(r, 'image/jpeg', 0.82))
    if (blob && blob.size > MAQSAD_CHEK_BAYT) {
      for (const q of [0.68, 0.54]) {
        const b = await new Promise((r) => canvas.toBlob(r, 'image/jpeg', q))
        if (b && b.size > 1024) {
          blob = b
          if (blob.size <= MAQSAD_CHEK_BAYT) break
        }
      }
    }
    if (blob && blob.size > 1024 && blob.size < fayl.size) {
      const nom = (fayl.name || 'chek.jpg').replace(/\.[^.]+$/, '') + '.jpg'
      return new File([blob], nom, { type: 'image/jpeg', lastModified: Date.now() })
    }
    return fayl
  } catch {
    return fayl
  } finally {
    canvas.width = 0
    canvas.height = 0
    URL.revokeObjectURL(url)
  }
}

function pulFormat(som) {
  return `${Number(som || 0).toLocaleString('uz-UZ')} so‘m`
}

/**
 * Yopiq kurs/chorakni ochish uchun modal:
 * 1) Yangi Telegram ulangan o'quvchiga 3 kunlik bepul sinov (1..3-darslar)
 * 2) Karta raqami + noyob dumli summa + chek skrinshotini yuklash
 */
export default function IlovaTolovModal({
  kurs,
  sinovHuquqi = null,
  login,
  aloqa,
  onYopish,
  onKursOch,
  ochiq,
  onYangila,
}) {
  const [amal, setAmal] = useState('')
  const [sinovNatija, setSinovNatija] = useState(null)
  const [karta, setKarta] = useState(null)
  const adminUrl = [karta?.tgAloqaUrl, aloqa].find((url) =>
    typeof url === 'string' && /^(https:\/\/(t\.me|telegram\.me)\/[^\s]+|tg:\/\/resolve\?domain=[a-z0-9_]+)$/i.test(url)
  )
  const [tarix, setTarix] = useState('yuklanmoqda')
  const [urinish, setUrinish] = useState(0)
  const yuklanmoqda = Boolean(amal)
  const sinovKursi = sinovHuquqi?.kursId
    ? kurs?.id === sinovHuquqi.kursId
    : kurs?.slug === 'kimyo-0-dan-1-chorak'
  const bepul = sinovKursi && sinovHuquqi?.mumkin
  const telegramKerak = sinovKursi && sinovHuquqi?.sabab === 'tg_ulanmagan'
  const [tekshirildi, setTekshirildi] = useState(false)

  const holatniTekshir = async () => {
    setAmal('tekshiruv')
    try {
      await onYangila?.()
      if (telegramKerak && !kutish && !adminOrqali) {
        setTekshirildi(true)
      } else {
        setYuborildiXabar('')
        setTolovMalumot(null)
        setJoriyTolov(null)
        setOxirgiTolovlar([])
        setTarix('yuklanmoqda')
        setUrinish((n) => n + 1)
      }
    } finally {
      setAmal('')
    }
  }
  const [tolovMalumot, setTolovMalumot] = useState(null) // { tolov, karta }
  const [joriyTolov, setJoriyTolov] = useState(null)
  const [faylYuklanmoqda, setFaylYuklanmoqda] = useState(false)
  const [yuborildiXabar, setYuborildiXabar] = useState('')
  const [oxirgiTolovlar, setOxirgiTolovlar] = useState([])
  const inFlightRef = useRef(false)

  useEffect(() => {
    let bekor = false
    const manzil = kurs?.id
      ? `/api/ilova/kurs/tolov?kursId=${encodeURIComponent(kurs.id)}`
      : '/api/ilova/kurs/tolov'
    ilovaFetch(manzil, { cache: 'no-store', timeoutMs: 12000, retry: 1 })
      .then((r) => r.json())
      .then((d) => {
        if (!d?.success) throw new Error()
        if (!bekor) {
          setTarix('tayyor')
          setKarta(d.karta || {})
          setJoriyTolov(d.joriyTolov || null)
          setOxirgiTolovlar(d.tolovlar || [])
        }
      })
      .catch(() => {
        if (!bekor) setTarix('xato')
      })
    return () => {
      bekor = true
    }
  }, [kurs?.id, urinish])

  const sinovniYoq = async () => {
    if (inFlightRef.current) return
    inFlightRef.current = true
    setAmal('sinov')
    try {
      const res = await ilovaFetch('/api/ilova/kurs/sinov', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ kursId: kurs?.id || null }),
        timeoutMs: 15000,
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        toast.error(data.error || 'Sinovni yoqib bo‘lmadi')
        return
      }
      setSinovNatija(data)
      await Promise.resolve(onYangila?.()).catch(() => {})
    } catch {
      toast.error('Serverga ulanib bo‘lmadi')
    } finally {
      inFlightRef.current = false
      setAmal('')
    }
  }

  const tolovniBoshla = async () => {
    if (!kurs?.id || inFlightRef.current) return
    inFlightRef.current = true
    setAmal('tolov')
    setYuborildiXabar('')
    try {
      const res = await ilovaFetch('/api/ilova/kurs/tolov', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ kursId: kurs.id }),
        timeoutMs: 15000,
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        toast.error(data.error || 'To‘lovni boshlab bo‘lmadi')
        return
      }
      if (!data.tolov?.id || !data.karta?.tolovKartaRaqam || !data.tolov.noyobSumma) {
        toast.error('To‘lov ma’lumotlari to‘liq kelmadi. Qayta urinib ko‘ring.')
        return
      }
      setTolovMalumot({ tolov: data.tolov, karta: data.karta })
    } catch {
      toast.error('Serverga ulanib bo‘lmadi')
    } finally {
      inFlightRef.current = false
      setAmal('')
    }
  }

  const chekYukla = async (e) => {
    const rawFile = e.target.files?.[0]
    if (!rawFile || !tolovMalumot?.tolov?.id || inFlightRef.current) return
    inFlightRef.current = true
    setFaylYuklanmoqda(true)
    try {
      const file = await chekRasminiSiq(rawFile)
      if (file.size > MAX_CHEK_BAYT) {
        toast.error('Chek fayli 4 MB dan katta. Kichikroq rasm yoki skrinshot yuklang.')
        return
      }
      const fd = new FormData()
      fd.append('tolovId', tolovMalumot.tolov.id)
      fd.append('file', file)
      const res = await ilovaFetch('/api/ilova/kurs/tolov', { method: 'POST', body: fd, timeoutMs: 35000 })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        toast.error(data.error || 'Chekni yuklab bo‘lmadi')
        return
      }
      setYuborildiXabar(data.xabar || 'Chek tekshiruvga yuborildi!')
      toast.success('Chek yuborildi ✓')
      await Promise.resolve(onYangila?.()).catch(() => {})
    } catch {
      toast.error('Chek yuklashda xatolik')
    } finally {
      inFlightRef.current = false
      setFaylYuklanmoqda(false)
      e.target.value = ''
    }
  }

  const nusxaOl = async (matn, nom) => {
    try {
      await navigator.clipboard.writeText(String(matn))
      toast.success(`${nom} nusxalandi`)
    } catch {
      toast.error('Nusxalab bo‘lmadi')
    }
  }

  useEffect(() => {
    if (typeof document === 'undefined') return undefined
    const qulfOch = scrollQulfla()
    const onKey = (e) => {
      if (e.key === 'Escape' && !faylYuklanmoqda && !yuklanmoqda) onYopish?.()
    }
    window.addEventListener('keydown', onKey)
    return () => {
      qulfOch()
      window.removeEventListener('keydown', onKey)
    }
  }, [onYopish, faylYuklanmoqda, yuklanmoqda])

  const narx = Math.max(0, Number(kurs?.narxSom) || 0)
  const adminOrqali = tarix === 'tayyor' && narx > 0 && !String(karta?.tolovKartaRaqam || '').trim()
  const shuKursKutilmoqda =
    (joriyTolov?.kursId === kurs?.id &&
    joriyTolov?.holat === 'kutilmoqda' &&
    (joriyTolov?.chekYuklangan || joriyTolov?.chekRasmUrl)
      ? joriyTolov
      : null) ||
    oxirgiTolovlar.find(
      (t) => t.kursId === kurs?.id && t.holat === 'kutilmoqda' && (t.chekYuklangan || t.chekRasmUrl),
    )

  const oxirgi = (joriyTolov?.kursId === kurs?.id ? joriyTolov : null) || oxirgiTolovlar.find((t) => t.kursId === kurs?.id)
  const kutish = yuborildiXabar || (shuKursKutilmoqda && !tolovMalumot)
  const yopish = faylYuklanmoqda || yuklanmoqda ? undefined : onYopish
  const rasm = kurs?.slug?.includes('organik') ? 'organika-benzol' : 'hero-kolba'

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={kurs?.nomi || 'Kurs obunasi'}
      onClick={yopish}
      className={`${uslub.parda} fixed inset-0 z-[95] flex items-end sm:items-center justify-center p-3 sm:p-4`}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`${uslub.oyna} jda-sheet-kirish jda-scroll w-full max-w-md max-h-[92dvh] overflow-y-auto rounded-[28px] p-4 sm:p-5 space-y-4`}
      >
        <div className={uslub.sarlavha}>
          <div className="min-w-0">
            <span className={`${uslub.urgu} text-xs font-bold`}>
              {ochiq || sinovNatija ? 'Kurs ochildi' : kutish ? 'To‘lov holati' : adminOrqali ? 'Kursni faollashtirish' : 'Kursga yozilish'}
            </span>
            <h3 className="text-xl leading-tight font-extrabold mt-1.5">{sinovNatija?.kursNomi || kurs?.nomi}</h3>
          </div>
          <img src={`/ilova/kurs/rasmlar/${rasm}.webp`} alt="" />
          <button
            type="button"
            onClick={yopish}
            disabled={!yopish}
            aria-label="Yopish"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[var(--ilova-border)] bg-white/5 text-sm text-slate-300"
          >
            <Ikon nom="yopish" olcham={16} />
          </button>
        </div>

        {ochiq || sinovNatija ? (
          <div role="status" className="space-y-4">
            <p>{sinovNatija ? `1–${sinovNatija.sinovDarsChegarasi}-darslar ochildi.` : 'Obunangiz tasdiqlandi.'}</p>
            <button className={uslub.asosiy} disabled={yuklanmoqda} onClick={() => onKursOch(sinovNatija?.kursId || kurs.id)}>
              {yuklanmoqda ? 'Yangilanmoqda…' : 'Darslarga o‘tish'}
            </button>
          </div>
        ) : <>
          {!kutish && !tolovMalumot && bepul && (
            <div className={`${uslub.plita} rounded-2xl p-4 space-y-3`}>
              <h4 className={`${uslub.urgu} font-bold`}>{sinovHuquqi.sinovKun} kun bepul</h4>
              <p className="text-sm">Dastlabki {sinovHuquqi.sinovDarsSoni} ta dars ochiladi. Sinovdan bir marta foydalanish mumkin.</p>
              <button
                type="button"
                disabled={yuklanmoqda}
                onClick={sinovniYoq}
                className={uslub.asosiy}
              >
                {amal === 'sinov' ? 'Ochilmoqda…' : 'Bepul sinovni boshlash'}
              </button>
            </div>
          )}

          {!kutish && !tolovMalumot && telegramKerak && (
            <div className={`${uslub.plita} rounded-2xl p-4 space-y-3`}>
              <h4 className={`${uslub.urgu} font-bold`}>{sinovHuquqi.sinovKun} kunlik bepul sinov</h4>
              <p className="text-sm">Dastlabki {sinovHuquqi.sinovDarsSoni} ta darsni sinash uchun Telegramni ulang. So‘ng shu oynaga qaytib, sinovni boshlang.</p>
              <a href="/profil/telegram?qaytish=ilova" target="_blank" rel="noopener noreferrer" className={uslub.asosiy}>
                <Ikon nom="telegram" olcham={18} /> Telegramni ulash
              </a>
              {!adminOrqali && <button className={uslub.ikkinchi} disabled={yuklanmoqda} onClick={holatniTekshir}>
                {amal === 'tekshiruv' ? 'Tekshirilmoqda…' : 'Ulanishni tekshirish'}
              </button>}
              {tekshirildi && !yuklanmoqda && <p role="status" className="text-sm">Ulanish hali tasdiqlanmadi. Telegramdagi ulash bosqichlarini yakunlab, yana tekshiring.</p>}
            </div>
          )}

          {oxirgi?.holat === 'rad_etildi' && !kutish && !tolovMalumot && (
            <p role="status" className="text-sm">
              {oxirgi.oquvchiSabab || 'Oxirgi chek tasdiqlanmadi. To‘lov ma’lumotlarini tekshiring.'}
            </p>
          )}
          {/* To‘lov va chek */}
          {yuborildiXabar ? (
            <div className="rounded-2xl border border-emerald-400/40 bg-emerald-500/15 p-4 text-center space-y-2">
              <div className="inline-flex items-center justify-center gap-1.5 text-sm font-extrabold text-emerald-200">
                <Ikon nom="tasdiq" olcham={17} className="text-emerald-300" />
                <span>{yuborildiXabar}</span>
              </div>
              <p className="text-xs text-slate-200">
                Tasdiqlangach ilovada xabar keladi.
              </p>
            </div>
          ) : shuKursKutilmoqda && !tolovMalumot ? (
            <div className="rounded-2xl border border-amber-400/35 bg-amber-500/10 p-3.5 space-y-1.5">
              <div className="inline-flex items-center gap-1.5 text-xs font-extrabold text-amber-200">
                <Ikon nom="vaqt" olcham={14} className="text-amber-300" />
                <span>Chekingiz ko‘rib chiqilmoqda</span>
              </div>
              <p className="text-xs text-slate-200">
                Summa: <strong>{pulFormat(shuKursKutilmoqda.noyobSumma)}</strong> · Kod:{' '}
                <span className="font-mono">{shuKursKutilmoqda.tranzaksiyaId}</span>
              </p>
            </div>
          ) : tolovMalumot ? (
            <div className={`${uslub.plita} rounded-2xl p-4 space-y-3`}>
              <div className="font-bold text-white">Karta orqali o‘tkazma</div>
              <p className="text-sm leading-relaxed">
                Ko‘rsatilgan summani <strong>aynan shu miqdorda</strong> o‘tkazing. So‘ng chek rasmini yuklang.
              </p>

              <div className="space-y-2">
                <div className={`${uslub.qator} flex items-center justify-between gap-2 rounded-xl border border-[var(--ilova-border)] bg-white/5 px-3 py-2`}>
                  <div>
                    <div className="text-xs text-slate-400">Karta raqami</div>
                    <div className="font-mono text-sm font-extrabold text-white">
                      {tolovMalumot.karta.tolovKartaRaqam}
                    </div>
                    {tolovMalumot.karta.tolovKartaEgasi && (
                      <div className="text-xs text-slate-300">{tolovMalumot.karta.tolovKartaEgasi}</div>
                    )}
                  </div>
                  <button
                    type="button"
                    aria-label="Karta raqamini nusxalash"
                    onClick={() => nusxaOl(tolovMalumot.karta.tolovKartaRaqam, 'Karta raqami')}
                    className="min-h-[44px] rounded-lg bg-white/10 px-3 py-1.5 text-xs font-bold text-cyan-200"
                  >
                    Nusxa
                  </button>
                </div>

                <div className={`${uslub.qator} flex items-center justify-between gap-2 rounded-xl border border-cyan-400/30 bg-cyan-500/10 px-3 py-2`}>
                  <div>
                    <div className="text-xs text-cyan-200">Aniq o‘tkazma summasi</div>
                    <div className="font-mono text-xl font-extrabold text-[var(--ilova-text)]">
                      {pulFormat(tolovMalumot.tolov.noyobSumma)}
                    </div>
                  </div>
                  <button
                    type="button"
                    aria-label="Summani nusxalash"
                    onClick={() => nusxaOl(tolovMalumot.tolov.noyobSumma, 'Summa')}
                    className="min-h-[44px] rounded-lg bg-cyan-500/20 px-3 py-1.5 text-xs font-bold text-cyan-200"
                  >
                    Nusxa
                  </button>
                </div>
              </div>

              {tolovMalumot.karta.tolovIzoh && (
                <p className="text-xs text-slate-400">{tolovMalumot.karta.tolovIzoh}</p>
              )}

              <label className={`${uslub.asosiy} cursor-pointer focus-within:ring-2`}>
                <Ikon nom="ilova" olcham={14} />
                <span>{faylYuklanmoqda ? 'Chek yuborilmoqda...' : 'Chek skrinshotini yuklash'}</span>
                <input
                  type="file"
                  accept="image/*"
                  disabled={faylYuklanmoqda}
                  onChange={chekYukla}
                  className="sr-only"
                />
              </label>
            </div>
          ) : tarix !== 'tayyor' ? (
            tarix === 'xato' ? (
              <button className={uslub.ikkinchi} onClick={() => {
                setTarix('yuklanmoqda')
                setUrinish((n) => n + 1)
              }}>Qayta tekshirish</button>
            ) : <p role="status" className="text-sm">Kurs holati tekshirilmoqda…</p>
          ) : adminOrqali ? (
            <div className={uslub.plita + ' rounded-2xl p-4 space-y-3'}>
              <div className="flex flex-wrap justify-between gap-2 text-sm">
                <span>{kurs.obunaKun > 0 ? kurs.obunaKun + ' kunlik obuna' : 'Doimiy obuna'}</span>
                <strong>{pulFormat(narx)}</strong>
              </div>
              {adminUrl ? (
                <>
                  <p className="text-sm">Telegramda adminga kurs nomi{login ? ' va loginingizni' : 'ni'} yuboring. Admin tasdiqlagach, darslar ochiladi.</p>
                  {login && (
                    <button type="button" className={uslub.ikkinchi}
                      onClick={() => nusxaOl('Assalomu alaykum! «' + kurs.nomi + '» kursini faollashtirmoqchiman. Loginim — ' + login, 'Xabar')}>
                      <Ikon nom="nusxa" olcham={17} /> Xabarni nusxalash
                    </button>
                  )}
                  <a className={bepul || telegramKerak ? uslub.ikkinchi : uslub.asosiy}
                    href={adminUrl} target="_blank" rel="noopener noreferrer">
                    <Ikon nom="telegram" olcham={18} /> Adminga yozish
                  </a>
                </>
              ) : <p className="text-sm">Admin bilan bog‘lanish manzili hozircha mavjud emas. Keyinroq qayta tekshiring.</p>}
              <button className={uslub.ikkinchi} disabled={yuklanmoqda} onClick={holatniTekshir}>
                {yuklanmoqda ? 'Tekshirilmoqda…' : 'Kurs holatini tekshirish'}
              </button>
            </div>
          ) : narx <= 0 ? (
            <div className="rounded-2xl border border-[var(--ilova-border)] bg-[var(--ilova-bg)] p-4 text-center text-xs text-slate-300">
              Narxni ko‘rish uchun kurs ichidan chorakni tanlang.
            </div>
          ) : (
            <div className={`${uslub.plita} rounded-2xl p-4 space-y-3`}>
              <div className="flex flex-wrap gap-2 items-center justify-between">
                <span className="text-xs font-bold text-slate-300">Obuna narxi</span>
                <span className="text-xl font-extrabold text-[var(--ilova-text)]">{pulFormat(narx)}</span>
              </div>
              <div className="text-sm text-slate-300">
                Muddat: {kurs?.obunaKun > 0 ? `${kurs.obunaKun} kun` : 'Doimiy'}
              </div>
              <button
                type="button"
                disabled={yuklanmoqda}
                onClick={tolovniBoshla}
                className={bepul || telegramKerak ? uslub.ikkinchi : uslub.asosiy}
              >
                {amal === 'tolov' ? 'Tayyorlanmoqda...' : 'To‘lov ma’lumotlarini ko‘rish'}
              </button>
            </div>
          )}
          {kutish && (
            <button className={uslub.ikkinchi} disabled={yuklanmoqda} onClick={holatniTekshir}>
              {yuklanmoqda ? 'Tekshirilmoqda…' : 'Holatni tekshirish'}
            </button>
          )}
        </>}
      </div>
    </div>
  )
}
