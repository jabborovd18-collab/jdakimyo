'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import Ikon from '@/components/Ikon'
import BoyitilganMatn from '@/components/BoyitilganMatn'
import { useFon } from '@/components/FonTanlagich'

const XOTIRA_KALITI = 'jda_nazorat_kimyo0dan_1chorak_v1'
const HARFLAR = ['A', 'B', 'C', 'D']

function xotiraniOqi() {
  if (typeof window === 'undefined') return null
  try {
    const xom = window.localStorage.getItem(XOTIRA_KALITI)
    if (!xom) return null
    const parsed = JSON.parse(xom)
    if (!parsed || typeof parsed.token !== 'string') return null
    return parsed
  } catch {
    return null
  }
}

function xotiragaYoz(qiymat) {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(XOTIRA_KALITI, JSON.stringify(qiymat))
  } catch {
    // Brauzer xotirasi yopiq bo'lsa ham server saqlovi ishlashda davom etadi
  }
}

function xotiraniTozala() {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.removeItem(XOTIRA_KALITI)
  } catch {
    // e'tiborsiz
  }
}

function foizMatni(foiz) {
  const son = Number(foiz) || 0
  return Number.isInteger(son) ? String(son) : son.toFixed(1).replace('.', ',')
}

function DoiraviyNatija({ ball, jami, foiz, otdi }) {
  const radius = 64
  const aylana = 2 * Math.PI * radius
  const ulush = Math.max(0, Math.min(1, jami > 0 ? ball / jami : 0))
  const siljish = aylana * (1 - ulush)
  const rang = otdi ? '#10b981' : '#ef4444'

  return (
    <div className="relative mx-auto flex h-44 w-44 items-center justify-center">
      <svg viewBox="0 0 160 160" className="h-full w-full -rotate-90" aria-hidden="true">
        <circle
          cx="80"
          cy="80"
          r={radius}
          fill="none"
          stroke="var(--v3-chiziq-2)"
          strokeWidth="12"
        />
        <circle
          cx="80"
          cy="80"
          r={radius}
          fill="none"
          stroke={rang}
          strokeWidth="12"
          strokeLinecap="round"
          strokeDasharray={aylana}
          strokeDashoffset={siljish}
          style={{ transition: 'stroke-dashoffset 0.6s ease-out' }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-2">
        <div className="text-2xl font-bold tracking-tight text-[var(--v3-matn)]">
          {ball} / {jami}
        </div>
        <div className="mt-0.5 text-sm font-semibold" style={{ color: rang }}>
          {ball} / {jami} · {foizMatni(foiz)} %
        </div>
      </div>
    </div>
  )
}

export default function NazoratTest() {
  const [fon] = useFon()

  const [yuklanmoqda, setYuklanmoqda] = useState(true)
  const [band, setBand] = useState(false)
  const [xato, setXato] = useState('')

  // 1-qadam: faqat kirish kodi (localStorage ga saqlanmaydi)
  const [kodKiritish, setKodKiritish] = useState('')
  const [tasdiqlanganKod, setTasdiqlanganKod] = useState('')
  const [testShartlari, setTestShartlari] = useState(null) // { jamiSavollar, otishMin, otishFoiz }

  // 2-qadam: ism va familiya
  const [ism, setIsm] = useState('')
  const [familiya, setFamiliya] = useState('')

  // 3-qadam: faol urinish va yakuniy natija
  const [urinish, setUrinish] = useState(null)
  const [javoblar, setJavoblar] = useState([])
  const [indeks, setIndeks] = useState(0)
  const [natija, setNatija] = useState(null)

  const [xaritaOchiq, setXaritaOchiq] = useState(false)
  const [tasdiqOchiq, setTasdiqOchiq] = useState(false)

  const sorovBandRef = useRef(false)
  const saqlashTaymerRef = useRef(null)
  const savolBoshRef = useRef(null)

  const servergaSaqla = useCallback(async (token, yangiJavoblar) => {
    if (!token || !Array.isArray(yangiJavoblar)) return
    try {
      await fetch('/api/nazorat/holat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, javoblar: yangiJavoblar }),
      })
    } catch {
      // Internet uzilgan bo'lsa localStorage saqlab turadi; keyingi harakatda qayta yuboriladi
    }
  }, [])

  // Sahifa yangilanganda boshlangan urinishning tokeni yetarli — kod qayta so'ralmaydi
  const holatniTikla = useCallback(async () => {
    const saqlangan = xotiraniOqi()
    if (!saqlangan?.token) {
      setYuklanmoqda(false)
      return
    }

    if (saqlangan.ism) setIsm(saqlangan.ism)
    if (saqlangan.familiya) setFamiliya(saqlangan.familiya)

    try {
      const res = await fetch('/api/nazorat/holat', {
        headers: { 'x-nazorat-token': saqlangan.token },
      })
      if (!res.ok) {
        if (res.status === 400 || res.status === 404) {
          xotiraniTozala()
        }
        setYuklanmoqda(false)
        return
      }

      const data = await res.json()
      if (data.holat === 'yakunlandi' && data.natija) {
        setNatija(data.natija)
        setUrinish(null)
        setIsm(data.natija.ism || saqlangan.ism || '')
        setFamiliya(data.natija.familiya || saqlangan.familiya || '')
        setYuklanmoqda(false)
        return
      }

      if (data.holat === 'jarayonda' && Array.isArray(data.savollar)) {
        const jami = data.savollar.length
        const serverJavoblar = Array.isArray(data.javoblar) ? data.javoblar : []
        const lokalJavoblar = Array.isArray(saqlangan.javoblar) ? saqlangan.javoblar : []

        let farqBor = false
        const birlashgan = Array.from({ length: jami }, (_, i) => {
          const l = lokalJavoblar[i]
          const s = serverJavoblar[i] ?? null
          if (l !== undefined && l !== null && Number.isInteger(l) && l >= 0 && l < 4) {
            if (l !== s) farqBor = true
            return l
          }
          return s
        })

        const saqlanganIndeks = Number.isInteger(saqlangan.indeks)
          ? Math.max(0, Math.min(jami - 1, saqlangan.indeks))
          : 0

        setUrinish({
          urinishId: data.urinishId,
          token: saqlangan.token,
          ism: data.ism,
          familiya: data.familiya,
          savollar: data.savollar,
        })
        setJavoblar(birlashgan)
        setIndeks(saqlanganIndeks)
        setNatija(null)

        xotiragaYoz({
          urinishId: data.urinishId,
          token: saqlangan.token,
          ism: data.ism,
          familiya: data.familiya,
          javoblar: birlashgan,
          indeks: saqlanganIndeks,
        })

        if (farqBor) {
          servergaSaqla(saqlangan.token, birlashgan)
        }
      }
    } catch {
      // Tarmoq vaqtincha yo'q bo'lsa xato chiqarmay kutamiz
    } finally {
      setYuklanmoqda(false)
    }
  }, [servergaSaqla])

  useEffect(() => {
    holatniTikla()
  }, [holatniTikla])

  // Telefon ekrani uxlab uyg'onganda saqlangan javoblarni sinxronlab qo'yish
  useEffect(() => {
    function korinishOzgardi() {
      if (document.visibilityState === 'visible' && urinish?.token) {
        const saqlangan = xotiraniOqi()
        if (saqlangan?.token === urinish.token && Array.isArray(saqlangan.javoblar)) {
          servergaSaqla(urinish.token, saqlangan.javoblar)
        }
      }
    }
    document.addEventListener('visibilitychange', korinishOzgardi)
    return () => document.removeEventListener('visibilitychange', korinishOzgardi)
  }, [urinish?.token, servergaSaqla])

  useEffect(() => {
    return () => {
      if (saqlashTaymerRef.current) clearTimeout(saqlashTaymerRef.current)
    }
  }, [])

  function indeksniOzgartir(yangiIndeks) {
    if (!urinish) return
    const cheklangan = Math.max(0, Math.min(urinish.savollar.length - 1, yangiIndeks))
    setIndeks(cheklangan)
    xotiragaYoz({
      urinishId: urinish.urinishId,
      token: urinish.token,
      ism: urinish.ism,
      familiya: urinish.familiya,
      javoblar,
      indeks: cheklangan,
    })
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' })
    }
  }

  function variantTanla(variantIndeksi) {
    if (!urinish || band) return
    const yangiJavoblar = javoblar.map((eski, k) => (k === indeks ? variantIndeksi : eski))
    setJavoblar(yangiJavoblar)
    setXato('')

    xotiragaYoz({
      urinishId: urinish.urinishId,
      token: urinish.token,
      ism: urinish.ism,
      familiya: urinish.familiya,
      javoblar: yangiJavoblar,
      indeks,
    })

    if (saqlashTaymerRef.current) clearTimeout(saqlashTaymerRef.current)
    const joriyToken = urinish.token
    saqlashTaymerRef.current = setTimeout(() => {
      servergaSaqla(joriyToken, yangiJavoblar)
    }, 350)
  }

  async function kodniTekshir(e) {
    e.preventDefault()
    if (sorovBandRef.current) return

    const tozaKod = kodKiritish.trim()
    if (!tozaKod) {
      setXato('Kirish kodi noto‘g‘ri')
      return
    }

    sorovBandRef.current = true
    setBand(true)
    setXato('')

    try {
      const res = await fetch('/api/nazorat/kod', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ kod: tozaKod }),
      })
      const data = await res.json().catch(() => null)
      if (!res.ok) {
        throw new Error(data?.error || 'Kirish kodi noto‘g‘ri')
      }

      setTasdiqlanganKod(tozaKod)
      setTestShartlari({
        jamiSavollar: data.jamiSavollar,
        otishMin: data.otishMin,
        otishFoiz: data.otishFoiz,
      })
    } catch (err) {
      setXato(err.message)
    } finally {
      sorovBandRef.current = false
      setBand(false)
    }
  }

  async function testniBoshla(e) {
    e.preventDefault()
    if (sorovBandRef.current) return

    const tozaIsm = ism.trim()
    const tozaFamiliya = familiya.trim()
    if ((tozaIsm.match(/\p{L}/gu) || []).length < 2) {
      setXato('Ismingizni to‘liq kiriting (kamida 2 ta harf).')
      return
    }
    if ((tozaFamiliya.match(/\p{L}/gu) || []).length < 2) {
      setXato('Familiyangizni to‘liq kiriting (kamida 2 ta harf).')
      return
    }

    sorovBandRef.current = true
    setBand(true)
    setXato('')

    try {
      const res = await fetch('/api/nazorat/boshlash', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kod: tasdiqlanganKod,
          ism: tozaIsm,
          familiya: tozaFamiliya,
        }),
      })
      const data = await res.json().catch(() => null)
      if (!res.ok) {
        if (res.status === 400 && data?.error === 'Kirish kodi noto‘g‘ri') {
          setTasdiqlanganKod('')
        }
        throw new Error(data?.error || 'Testni boshlab bo‘lmadi. Qayta urinib ko‘ring.')
      }

      const boshJavoblar = data.savollar.map(() => null)
      const yangiUrinish = {
        urinishId: data.urinishId,
        token: data.token,
        ism: data.ism,
        familiya: data.familiya,
        savollar: data.savollar,
      }

      setUrinish(yangiUrinish)
      setJavoblar(boshJavoblar)
      setIndeks(0)
      setNatija(null)
      setXaritaOchiq(false)
      setTasdiqOchiq(false)

      xotiragaYoz({
        urinishId: data.urinishId,
        token: data.token,
        ism: data.ism,
        familiya: data.familiya,
        javoblar: boshJavoblar,
        indeks: 0,
      })

      if (typeof window !== 'undefined') window.scrollTo(0, 0)
    } catch (err) {
      setXato(err.message)
    } finally {
      sorovBandRef.current = false
      setBand(false)
    }
  }

  async function testniYakunla() {
    if (!urinish || sorovBandRef.current) return
    sorovBandRef.current = true
    setBand(true)
    setXato('')

    if (saqlashTaymerRef.current) {
      clearTimeout(saqlashTaymerRef.current)
      saqlashTaymerRef.current = null
    }

    try {
      const res = await fetch('/api/nazorat/yakunlash', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: urinish.token, javoblar }),
      })
      const data = await res.json().catch(() => null)
      if (!res.ok) {
        throw new Error(data?.error || 'Testni yakunlashda xatolik yuz berdi.')
      }

      setTasdiqOchiq(false)
      setXaritaOchiq(false)
      setNatija(data)
      setUrinish(null)

      xotiragaYoz({
        urinishId: data.urinishId,
        token: urinish.token,
        ism: data.ism,
        familiya: data.familiya,
      })

      if (typeof window !== 'undefined') window.scrollTo(0, 0)
    } catch (err) {
      setTasdiqOchiq(false)
      setXato(err.message)
    } finally {
      sorovBandRef.current = false
      setBand(false)
    }
  }

  function qaytaTopshirishgaOtish() {
    xotiraniTozala()
    setNatija(null)
    setUrinish(null)
    setJavoblar([])
    setIndeks(0)
    setXato('')
  }

  const jami = urinish?.savollar?.length || testShartlari?.jamiSavollar || 30
  const joriySavol = urinish?.savollar?.[indeks] || null
  const belgilanganSoni = javoblar.filter((j) => j !== null).length
  const javobsizSoni = jami - belgilanganSoni
  const birinchiJavobsiz = javoblar.findIndex((j) => j === null)
  const progressFoiz = Math.round(((indeks + 1) / jami) * 100)

  const natijaJami = natija?.jami || 30
  const natijaOtishMin = natija?.otishMin ?? testShartlari?.otishMin ?? 20
  const natijaOtishFoiz =
    natija?.otishFoiz ?? Math.round((natijaOtishMin / natijaJami) * 100)

  return (
    <main
      data-fon={fon}
      className={`v3 min-h-screen overflow-x-hidden ${urinish ? 'pb-28' : 'pb-12'}`}
    >
      {/* Yuqori sarlavha */}
      <header className="v3-header">
        <div className="mx-auto flex h-14 max-w-xl items-center justify-between gap-2 px-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="v3-logo shrink-0" />
            <div className="min-w-0">
              <div className="truncate text-sm font-bold text-[var(--v3-matn)]">JDA KIMYO</div>
              <div className="truncate text-[11px] text-[var(--v3-xira)]">Kimyo 0 dan · 1-chorak</div>
            </div>
          </div>

          {urinish && (
            <button
              type="button"
              onClick={() => setXaritaOchiq(true)}
              className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-xl border border-[var(--v3-chiziq-2)] bg-[var(--v3-yuza)] px-3 py-1.5 text-xs font-semibold text-[var(--v3-matn)] transition hover:bg-[var(--v3-yuza-2)]"
            >
              <Ikon nom="panjara" olcham={15} className="text-[var(--v3-urgu)]" />
              <span>
                Xarita · {belgilanganSoni}/{jami}
              </span>
            </button>
          )}
        </div>
      </header>

      <div className="mx-auto w-full max-w-xl px-4 pt-4 space-y-4">
        {xato && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-2xl border p-3.5 text-sm"
            style={{
              borderColor: 'rgba(239, 68, 68, 0.45)',
              background: 'rgba(239, 68, 68, 0.1)',
              color: 'var(--v3-matn)',
            }}
          >
            <Ikon nom="ogohlantirish" olcham={18} className="mt-0.5 shrink-0 text-[#ef4444]" />
            <span className="min-w-0 break-words leading-snug">{xato}</span>
          </div>
        )}

        {yuklanmoqda ? (
          <section className="v3-panel-karta py-16 text-center">
            <div className="inline-flex flex-col items-center gap-3 text-[var(--v3-xira)]">
              <Ikon nom="vaqt" olcham={28} className="animate-spin text-[var(--v3-urgu)]" />
              <span className="text-sm">Yuklanmoqda…</span>
            </div>
          </section>
        ) : natija ? (
          /* ─── NATIJA EKRANI ─── */
          <section className="v3-panel-karta p-5 sm:p-6 space-y-5">
            <div className="text-center space-y-1">
              <span
                className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold"
                style={
                  natija.otdi
                    ? {
                        borderColor: 'rgba(16, 185, 129, 0.45)',
                        background: 'rgba(16, 185, 129, 0.14)',
                        color: '#10b981',
                      }
                    : {
                        borderColor: 'rgba(239, 68, 68, 0.45)',
                        background: 'rgba(239, 68, 68, 0.14)',
                        color: '#ef4444',
                      }
                }
              >
                <Ikon nom={natija.otdi ? 'tasdiq' : 'vaqt'} olcham={14} />
                <span>{natija.otdi ? '2-chorakka o‘tdingiz' : 'Sinovdan o‘tmadingiz'}</span>
              </span>
              <h1 className="pt-2 text-xl sm:text-2xl font-bold text-[var(--v3-matn)]">
                {natija.ism} {natija.familiya}
              </h1>
              <p className="text-xs text-[var(--v3-xira)]">
                Kimyo 0 dan — 1-chorak yakuniy nazorati
              </p>
            </div>

            <DoiraviyNatija
              ball={natija.ball}
              jami={natijaJami}
              foiz={natija.foiz}
              otdi={natija.otdi}
            />

            <p className="text-center text-sm font-medium text-[var(--v3-xira)]">
              To‘g‘ri javoblar:{' '}
              <strong className="text-[var(--v3-matn)]">
                {natija.ball} / {natijaJami}
              </strong>{' '}
              ({foizMatni(natija.foiz)} %)
            </p>

            {natija.otdi ? (
              <div className="space-y-4 pt-1">
                <div
                  className="rounded-2xl border p-4 text-sm leading-relaxed"
                  style={{
                    borderColor: 'rgba(16, 185, 129, 0.35)',
                    background: 'rgba(16, 185, 129, 0.08)',
                  }}
                >
                  <p className="font-semibold text-[var(--v3-matn)]">
                    Tabriklaymiz! Siz 1-chorak yakuniy nazoratidan muvaffaqiyatli o‘tdingiz.
                  </p>
                  <p className="mt-1 text-[var(--v3-xira)]">
                    Quyidagi tugma orqali 2-chorak yopiq Telegram guruhiga qo‘shiling.
                  </p>
                </div>

                {natija.tgHavola ? (
                  <a
                    href={natija.tgHavola}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex min-h-[54px] w-full items-center justify-center gap-2.5 rounded-2xl bg-[var(--v3-urgu)] px-5 py-3.5 text-base font-bold text-[var(--v3-urgu-matn)] shadow-md transition hover:opacity-95 active:scale-[0.99]"
                  >
                    <Ikon nom="telegram" olcham={20} />
                    <span>2-chorak guruhiga qo‘shilish</span>
                  </a>
                ) : (
                  <div className="rounded-2xl border border-[var(--v3-chiziq)] bg-[var(--v3-yuza)] p-3.5 text-center text-xs text-[var(--v3-xira)]">
                    Natijangiz qabul qilindi. 2-chorak guruh havolasi ustoz tomonidan faollashtirilmoqda.
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-4 pt-1">
                <div className="rounded-2xl border border-[var(--v3-chiziq)] bg-[var(--v3-yuza)] p-4 text-sm leading-relaxed space-y-1.5">
                  <p className="font-semibold text-[var(--v3-matn)]">
                    Ruhingizni tushirmang — ozgina takrorlash bilan albatta o‘tasiz!
                  </p>
                  <p className="text-[var(--v3-xira)]">
                    2-chorakka o‘tish uchun {natijaJami} tadan kamida {natijaOtishMin} ta ({natijaOtishFoiz} %) to‘g‘ri javob kerak. Quyidagi mavzularni qayta ko‘rib chiqing:
                  </p>
                </div>

                {Array.isArray(natija.takrorlashMavzulari) && natija.takrorlashMavzulari.length > 0 && (
                  <div className="space-y-2">
                    <h2 className="text-sm font-bold text-[var(--v3-matn)]">
                      Takrorlash tavsiya etiladigan mavzular ({natija.takrorlashMavzulari.length} ta)
                    </h2>
                    <ul className="space-y-2">
                      {natija.takrorlashMavzulari.map((m) => (
                        <li
                          key={`${m.mavzuRaqami}-${m.mavzu}`}
                          className="flex items-center justify-between gap-2 rounded-xl border border-[var(--v3-chiziq)] bg-[var(--v3-yuza)] px-3.5 py-2.5 text-sm"
                        >
                          <span className="min-w-0 break-words text-[var(--v3-matn)]">
                            <strong className="text-[var(--v3-urgu)]">{m.mavzuRaqami}-mavzu.</strong>{' '}
                            {m.mavzu}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                <div className="rounded-2xl border border-[var(--v3-chiziq)] bg-[var(--v3-yuza)] p-3.5 text-xs leading-relaxed text-[var(--v3-xira)] space-y-3">
                  <p>
                    {typeof natija.qolganUrinish === 'number'
                      ? natija.qolganUrinish > 0
                        ? `Bugun yana ${natija.qolganUrinish} ta urinish imkoniyatingiz bor.`
                        : 'Bugungi urinishlar tugadi — mavzularni mustahkamlab, 24 soatdan keyin qayta urinib ko‘ring.'
                      : 'Mavzularni mustahkamlab, qayta urinib ko‘rishingiz mumkin.'}
                  </p>
                  {(natija.qolganUrinish === undefined || natija.qolganUrinish > 0) && (
                    <button
                      type="button"
                      onClick={qaytaTopshirishgaOtish}
                      className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[var(--v3-urgu)] px-4 py-2.5 text-sm font-bold text-[var(--v3-urgu-matn)] transition hover:opacity-95"
                    >
                      <Ikon nom="qayta" olcham={16} />
                      <span>Qayta topshirish</span>
                    </button>
                  )}
                </div>
              </div>
            )}
          </section>
        ) : joriySavol ? (
          /* ─── SAVOL YECHISH EKRANI (BIR EKRANDA BITTA SAVOL) ─── */
          <section className="space-y-4">
            {/* Yuqori progress satri */}
            <div className="v3-panel-karta p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2 text-xs font-semibold">
                <span className="text-sm font-bold text-[var(--v3-matn)]">
                  {indeks + 1} / {jami}
                </span>
                <span className="text-[var(--v3-xira)]">
                  Belgilandi: {belgilanganSoni} / {jami}
                </span>
              </div>
              <div
                className="h-2 w-full overflow-hidden rounded-full bg-[var(--v3-yuza-2)]"
                role="progressbar"
                aria-valuenow={indeks + 1}
                aria-valuemin={1}
                aria-valuemax={jami}
                aria-label="Savollar jarayoni"
              >
                <div
                  className="h-full rounded-full bg-[var(--v3-urgu)] transition-all duration-200"
                  style={{ width: `${progressFoiz}%` }}
                />
              </div>
            </div>

            {/* Savol va 4 ta katta variant tugmasi */}
            <div className="v3-panel-karta p-4 sm:p-6 space-y-5">
              <div className="space-y-2">
                <div className="text-xs font-semibold text-[var(--v3-urgu)]">
                  {joriySavol.mavzuRaqami}-mavzu · {joriySavol.mavzu}
                </div>
                <h1
                  ref={savolBoshRef}
                  className="text-[18px] sm:text-xl font-bold leading-relaxed text-[var(--v3-matn)] break-words"
                >
                  <BoyitilganMatn matn={joriySavol.savol} />
                </h1>
              </div>

              <div role="radiogroup" aria-label="Javob variantlari" className="space-y-3">
                {joriySavol.variantlar.map((matn, vIdx) => {
                  const tanlangan = javoblar[indeks] === vIdx
                  return (
                    <button
                      key={vIdx}
                      type="button"
                      role="radio"
                      aria-checked={tanlangan}
                      disabled={band}
                      onClick={() => variantTanla(vIdx)}
                      className="flex min-h-[54px] w-full items-center gap-3 rounded-2xl border px-3.5 py-3 text-left text-[16px] leading-snug transition active:scale-[0.995] disabled:opacity-60"
                      style={
                        tanlangan
                          ? {
                              borderColor: 'var(--v3-urgu)',
                              background: 'color-mix(in srgb, var(--v3-urgu) 14%, var(--v3-yuza))',
                              boxShadow: '0 0 0 1px var(--v3-urgu)',
                            }
                          : {
                              borderColor: 'var(--v3-chiziq)',
                              background: 'var(--v3-yuza)',
                            }
                      }
                    >
                      <span
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-sm font-bold"
                        style={
                          tanlangan
                            ? {
                                background: 'var(--v3-urgu)',
                                color: 'var(--v3-urgu-matn)',
                              }
                            : {
                                background: 'var(--v3-yuza-2)',
                                color: 'var(--v3-xira)',
                                border: '1px solid var(--v3-chiziq)',
                              }
                        }
                      >
                        {HARFLAR[vIdx]}
                      </span>
                      <span className="min-w-0 flex-1 break-words font-medium text-[var(--v3-matn)]">
                        <BoyitilganMatn matn={matn} />
                      </span>
                    </button>
                  )
                })}
              </div>
            </div>
          </section>
        ) : !tasdiqlanganKod ? (
          /* ─── 1-QADAM: KIRISH KODI EKRANI ─── */
          <section className="v3-panel-karta p-5 sm:p-6 space-y-5">
            <div className="space-y-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--v3-chiziq)] bg-[var(--v3-yuza)] px-3 py-1 text-xs font-semibold text-[var(--v3-urgu)]">
                <Ikon nom="qulf" olcham={14} />
                <span>Yopiq nazorat</span>
              </span>
              <h1 className="text-xl sm:text-2xl font-bold leading-tight text-[var(--v3-matn)]">
                Kimyo 0 dan — 1-chorak yakuniy nazorati
              </h1>
              <p className="text-sm leading-relaxed text-[var(--v3-xira)]">
                Nazorat testini ochish uchun ustoz bergan kirish kodini kiriting.
              </p>
            </div>

            <form onSubmit={kodniTekshir} className="space-y-4" noValidate>
              <div className="space-y-1.5">
                <label htmlFor="nazorat-kod" className="block text-sm font-semibold text-[var(--v3-matn)]">
                  Kirish kodi
                </label>
                <input
                  id="nazorat-kod"
                  type="text"
                  required
                  maxLength={32}
                  autoComplete="off"
                  autoCapitalize="characters"
                  spellCheck={false}
                  placeholder="Kodni kiriting"
                  value={kodKiritish}
                  onChange={(e) => setKodKiritish(e.target.value)}
                  disabled={band}
                  className="min-h-[52px] w-full rounded-xl border border-[var(--v3-chiziq-2)] bg-[var(--v3-fon)] px-3.5 py-2.5 text-base font-semibold tracking-wider text-[var(--v3-matn)] placeholder:font-normal placeholder:tracking-normal placeholder:text-[var(--v3-xira)]/60 focus:border-[var(--v3-urgu)] focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={band}
                className="flex min-h-[54px] w-full items-center justify-center gap-2 rounded-2xl bg-[var(--v3-urgu)] px-5 py-3 text-base font-bold text-[var(--v3-urgu-matn)] shadow-sm transition hover:opacity-95 disabled:opacity-50"
              >
                <span>{band ? 'Tekshirilmoqda…' : 'Davom etish'}</span>
                {!band && <Ikon nom="ong" olcham={18} />}
              </button>
            </form>
          </section>
        ) : (
          /* ─── 2-QADAM: ISM VA FAMILIYA FORMASI ─── */
          <section className="v3-panel-karta p-5 sm:p-6 space-y-5">
            <div className="space-y-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--v3-chiziq)] bg-[var(--v3-yuza)] px-3 py-1 text-xs font-semibold text-[var(--v3-urgu)]">
                <Ikon nom="kolba" olcham={14} />
                <span>Yakuniy nazorat</span>
              </span>
              <h1 className="text-xl sm:text-2xl font-bold leading-tight text-[var(--v3-matn)]">
                Kimyo 0 dan — 1-chorak yakuniy nazorati
              </h1>
              <p className="text-sm leading-relaxed text-[var(--v3-xira)]">
                {testShartlari?.jamiSavollar ?? 30} ta savol · har birida bitta to‘g‘ri javob ·{' '}
                {testShartlari?.otishFoiz ?? 67} % va undan yuqori natija — 2-chorakka o‘tasiz
              </p>
            </div>

            <form onSubmit={testniBoshla} className="space-y-4" noValidate>
              <div className="space-y-1.5">
                <label htmlFor="nazorat-ism" className="block text-sm font-semibold text-[var(--v3-matn)]">
                  Ismingiz
                </label>
                <input
                  id="nazorat-ism"
                  type="text"
                  required
                  minLength={2}
                  maxLength={60}
                  autoComplete="given-name"
                  placeholder="Masalan: Diyorbek"
                  value={ism}
                  onChange={(e) => setIsm(e.target.value)}
                  disabled={band}
                  className="min-h-[50px] w-full rounded-xl border border-[var(--v3-chiziq-2)] bg-[var(--v3-fon)] px-3.5 py-2.5 text-base text-[var(--v3-matn)] placeholder:text-[var(--v3-xira)]/60 focus:border-[var(--v3-urgu)] focus:outline-none"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="nazorat-familiya" className="block text-sm font-semibold text-[var(--v3-matn)]">
                  Familiyangiz
                </label>
                <input
                  id="nazorat-familiya"
                  type="text"
                  required
                  minLength={2}
                  maxLength={60}
                  autoComplete="family-name"
                  placeholder="Masalan: Jabborov"
                  value={familiya}
                  onChange={(e) => setFamiliya(e.target.value)}
                  disabled={band}
                  className="min-h-[50px] w-full rounded-xl border border-[var(--v3-chiziq-2)] bg-[var(--v3-fon)] px-3.5 py-2.5 text-base text-[var(--v3-matn)] placeholder:text-[var(--v3-xira)]/60 focus:border-[var(--v3-urgu)] focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={band}
                className="flex min-h-[54px] w-full items-center justify-center gap-2 rounded-2xl bg-[var(--v3-urgu)] px-5 py-3 text-base font-bold text-[var(--v3-urgu-matn)] shadow-sm transition hover:opacity-95 disabled:opacity-50"
              >
                <span>{band ? 'Tayyorlanmoqda…' : 'Testni boshlash'}</span>
                {!band && <Ikon nom="ong" olcham={18} />}
              </button>
            </form>
          </section>
        )}
      </div>

      {/* ─── PASTDA DOIM KO'RINIB TURADIGAN BOSHQARUV PANELI ─── */}
      {joriySavol && (
        <div
          className="fixed inset-x-0 bottom-0 z-30 border-t border-[var(--v3-chiziq-2)] px-4 py-3 backdrop-blur-md"
          style={{
            background: 'color-mix(in srgb, var(--v3-fon-2) 92%, transparent)',
            paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))',
          }}
        >
          <div className="mx-auto grid max-w-xl grid-cols-2 gap-3">
            <button
              type="button"
              disabled={band || indeks === 0}
              onClick={() => indeksniOzgartir(indeks - 1)}
              className="flex min-h-[50px] items-center justify-center gap-1.5 rounded-xl border border-[var(--v3-chiziq-2)] bg-[var(--v3-yuza)] px-4 py-2.5 text-sm font-semibold text-[var(--v3-matn)] transition hover:bg-[var(--v3-yuza-2)] disabled:opacity-40"
            >
              <span>← Oldingi</span>
            </button>

            {indeks < jami - 1 ? (
              <button
                type="button"
                disabled={band}
                onClick={() => indeksniOzgartir(indeks + 1)}
                className="flex min-h-[50px] items-center justify-center gap-1.5 rounded-xl bg-[var(--v3-urgu)] px-4 py-2.5 text-sm font-bold text-[var(--v3-urgu-matn)] transition hover:opacity-95 disabled:opacity-50"
              >
                <span>Keyingi →</span>
              </button>
            ) : (
              <button
                type="button"
                disabled={band}
                onClick={() => setTasdiqOchiq(true)}
                className="flex min-h-[50px] items-center justify-center gap-1.5 rounded-xl bg-[var(--v3-urgu)] px-4 py-2.5 text-sm font-bold text-[var(--v3-urgu-matn)] transition hover:opacity-95 disabled:opacity-50"
              >
                <Ikon nom="tasdiq" olcham={16} />
                <span>{band ? 'Yuborilmoqda…' : 'Yakunlash'}</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* ─── SAVOLLAR XARITASI (BOTTOM SHEET MOBILDA, MARKAZDA KOMPYUTERDA) ─── */}
      {xaritaOchiq && urinish && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-xs"
          onClick={(e) => {
            if (e.target === e.currentTarget) setXaritaOchiq(false)
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Savollar xaritasi"
            className="w-full max-w-md rounded-t-3xl sm:rounded-3xl border border-[var(--v3-chiziq-2)] p-5 space-y-4 max-h-[85vh] overflow-y-auto"
            style={{ background: 'var(--v3-fon-2)' }}
          >
            <div className="mx-auto h-1.5 w-10 rounded-full bg-[var(--v3-chiziq-2)] sm:hidden" />
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-[var(--v3-matn)]">Savollar xaritasi</h2>
                <p className="text-xs text-[var(--v3-xira)]">
                  Belgilangan: {belgilanganSoni} · Bo‘sh: {javobsizSoni}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setXaritaOchiq(false)}
                aria-label="Yopish"
                className="v3-ikon-tugma"
              >
                <Ikon nom="yopish" olcham={16} />
              </button>
            </div>

            <div className="grid grid-cols-6 gap-2">
              {urinish.savollar.map((_, i) => {
                const belgilangan = javoblar[i] !== null
                const joriy = i === indeks
                return (
                  <button
                    key={i}
                    type="button"
                    onClick={() => {
                      indeksniOzgartir(i)
                      setXaritaOchiq(false)
                    }}
                    className="flex h-11 items-center justify-center rounded-xl text-sm font-bold transition"
                    style={
                      belgilangan
                        ? {
                            background: 'var(--v3-urgu)',
                            color: 'var(--v3-urgu-matn)',
                            outline: joriy ? '2px solid var(--v3-matn)' : 'none',
                            outlineOffset: '2px',
                          }
                        : {
                            background: 'var(--v3-yuza)',
                            color: 'var(--v3-matn)',
                            border: joriy
                              ? '2px solid var(--v3-urgu)'
                              : '1px solid var(--v3-chiziq-2)',
                          }
                    }
                  >
                    {i + 1}
                  </button>
                )
              })}
            </div>

            <div className="pt-2 border-t border-[var(--v3-chiziq)] flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setXaritaOchiq(false)}
                className="min-h-[46px] flex-1 rounded-xl border border-[var(--v3-chiziq-2)] bg-[var(--v3-yuza)] px-4 py-2 text-sm font-semibold text-[var(--v3-matn)]"
              >
                Davom etish
              </button>
              <button
                type="button"
                onClick={() => {
                  setXaritaOchiq(false)
                  setTasdiqOchiq(true)
                }}
                className="min-h-[46px] flex-1 rounded-xl bg-[var(--v3-urgu)] px-4 py-2 text-sm font-bold text-[var(--v3-urgu-matn)]"
              >
                Yakunlash
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ─── YAKUNLASHDAN OLDIN TASDIQLASH OYNASI ─── */}
      {tasdiqOchiq && urinish && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
          onClick={(e) => {
            if (e.target === e.currentTarget && !band) setTasdiqOchiq(false)
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Testni yakunlashni tasdiqlash"
            className="w-full max-w-sm rounded-3xl border border-[var(--v3-chiziq-2)] p-5 space-y-4"
            style={{ background: 'var(--v3-fon-2)' }}
          >
            <div className="space-y-1.5">
              <h2 className="text-lg font-bold text-[var(--v3-matn)]">Testni yakunlaysizmi?</h2>
              {javobsizSoni > 0 ? (
                <p className="text-sm leading-relaxed text-[var(--v3-xira)]">
                  <strong className="text-[#f59e0b]">{javobsizSoni} ta savolga</strong> javob bermadingiz. Baribir yakunlaysizmi?
                </p>
              ) : (
                <p className="text-sm leading-relaxed text-[var(--v3-xira)]">
                  Barcha {jami} ta savolga javob belgiladingiz. Javoblarni tekshirishga yuboramizmi?
                </p>
              )}
            </div>

            <div className="space-y-2">
              {javobsizSoni > 0 && birinchiJavobsiz !== -1 && (
                <button
                  type="button"
                  disabled={band}
                  onClick={() => {
                    setTasdiqOchiq(false)
                    indeksniOzgartir(birinchiJavobsiz)
                  }}
                  className="flex min-h-[48px] w-full items-center justify-center rounded-xl border border-[var(--v3-chiziq-2)] bg-[var(--v3-yuza)] px-4 py-2.5 text-sm font-semibold text-[var(--v3-matn)]"
                >
                  Javobsiz savolga o‘tish ({birinchiJavobsiz + 1}-savol)
                </button>
              )}

              <button
                type="button"
                disabled={band}
                onClick={testniYakunla}
                className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-xl bg-[var(--v3-urgu)] px-4 py-2.5 text-sm font-bold text-[var(--v3-urgu-matn)] disabled:opacity-50"
              >
                <Ikon nom="tasdiq" olcham={16} />
                <span>{band ? 'Tekshirilmoqda…' : 'Ha, yakunlash'}</span>
              </button>

              <button
                type="button"
                disabled={band}
                onClick={() => setTasdiqOchiq(false)}
                className="flex min-h-[46px] w-full items-center justify-center rounded-xl text-sm font-medium text-[var(--v3-xira)] hover:text-[var(--v3-matn)]"
              >
                Ortga qaytish
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  )
}
