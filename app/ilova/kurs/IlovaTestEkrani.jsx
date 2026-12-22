'use client'

import { useEffect, useRef, useState } from 'react'
import toast from 'react-hot-toast'
import BoyitilganMatn from '@/components/BoyitilganMatn'
import IlovaSavolShikoyati from './IlovaSavolShikoyati'
import shisha from './IlovaQuizShishasi.module.css'
import Ikon from '@/components/Ikon'
import { ilovaFetch } from '@/lib/ilova-fetch'
import { scrollQulfla } from '@/lib/scroll-qulf'
import IlovaKimyoVositalariModal from './IlovaKimyoVositalariModal'
import IlovaTestNatijaEkrani from './IlovaTestNatijaEkrani'

// Urinish davomida, jumladan sahifa qayta ochilganda ham manzara o‘zgarmaydi.
function testManzarasi(id) {
  let indeks = 0
  for (const belgi of String(id)) indeks = (indeks * 31 + belgi.charCodeAt(0)) % 5
  return indeks
}

function vaqtFormatla(soniya) {
  const s = Math.max(0, Number(soniya) || 0)
  const daq = Math.floor(s / 60)
  const qol = s % 60
  return `${String(daq).padStart(2, '0')}:${String(qol).padStart(2, '0')}`
}

export default function IlovaTestEkrani({
  dastlabkiMalumot,
  saqlanganKalitlar = [],
  orqagaRef,
  onOrqaga,
  onYakunlandi,
  onQaytaYech = null,
  onShikoyatYubor,
}) {
  const { test, urinish, savollar = [], boshlangichNatija = null } = dastlabkiMalumot
  const storageKey = `jda_ilova_test_${urinish.id}`

  const [indeks, setIndeks] = useState(0)
  const [saqlanganlar, setSaqlanganlar] = useState(() => new Set(saqlanganKalitlar))
  const [javoblar, setJavoblar] = useState(() => {
    if (boshlangichNatija) return urinish.javoblar || {}
    try {
      const saqlangan = localStorage.getItem(storageKey)
      const asos = localStorage.getItem(storageKey + '_asos')
      if (saqlangan && asos) {
        const old = JSON.parse(asos)
        const server = urinish.javoblar || {}
        const birXil = Object.keys(old).length === Object.keys(server).length &&
          Object.keys(old).every(k => old[k] === server[k])
        if (!birXil) return server
      }
      if (saqlangan) {
        return { ...(urinish.javoblar || {}), ...JSON.parse(saqlangan) }
      }
    } catch {}
    return urinish.javoblar || {}
  })
  const [qolganSoniya, setQolganSoniya] = useState(urinish.qolganSoniya ?? (test.vaqtDaqiqa || 20) * 60)
  const [yuborilmoqda, setYuborilmoqda] = useState(false)
  const [natija, setNatija] = useState(boshlangichNatija)
  const [rasmXatolari, setRasmXatolari] = useState({})
  const rasmHolati = (url, xato) => setRasmXatolari((old) => ({ ...old, [url]: xato }))
  const [kengRasm, setKengRasm] = useState(null)
  const [vositaOchiq, setVositaOchiq] = useState(false)
  const faolSavolRef = useRef(null)
  useEffect(() => {
    faolSavolRef.current?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }, [indeks])
  const [chiqishBand, setChiqishBand] = useState(false)
  const [tasdiqModal, setTasdiqModal] = useState(null) // 'chiqish' | 'yakunlash' | null
  const [avtoYakunXato, setAvtoYakunXato] = useState('')
  const avtoRetryTimerRef = useRef(null)
  const avtoRetrySoniRef = useRef(0)
  useEffect(() => {
    if (typeof document === 'undefined' || (!tasdiqModal && !kengRasm)) return undefined
    const qulfOch = scrollQulfla()
    const onKey = (e) => {
      if (e.key !== 'Escape') return
      if (kengRasm) setKengRasm(null)
      else if (tasdiqModal && !chiqishBand) setTasdiqModal(null)
    }
    window.addEventListener('keydown', onKey)
    return () => {
      qulfOch()
      window.removeEventListener('keydown', onKey)
    }
  }, [tasdiqModal, kengRasm, chiqishBand])

  const yakunChaqirildi = useRef(false)
  const yuborilmoqdaRef = useRef(false)
  const autoSaveTimerRef = useRef(null)
  const saveXatoSoniRef = useRef(0)
  const oxirgiSaqlanganJsonRef = useRef(JSON.stringify(urinish.javoblar || {}))
  const navbat = useRef(Promise.resolve())
  const tirik = useRef(true)
  useEffect(() => {
    tirik.current = true
    return () => {
      tirik.current = false
      if (avtoRetryTimerRef.current) clearTimeout(avtoRetryTimerRef.current)
    }
  }, [])
  useEffect(() => {
    if (!orqagaRef || natija) return
    orqagaRef.current = () => {
      if (kengRasm) setKengRasm(null)
      else if (vositaOchiq) setVositaOchiq(false)
      else if (!chiqishBand && !yuborilmoqda) setTasdiqModal(tasdiqModal ? null : 'chiqish')
      return true
    }
    return () => { orqagaRef.current = null }
  }, [orqagaRef, natija, kengRasm, vositaOchiq, chiqishBand, yuborilmoqda, tasdiqModal])
  const tugashDeadlineRef = useRef(
    Date.now() + (urinish.qolganSoniya ?? (test.vaqtDaqiqa || 20) * 60) * 1000,
  )
  const javobRef = useRef(javoblar)
  javobRef.current = javoblar

  const servergaSaqla = (keepalive = false) => {
    // Har yozuv avvalgisining javobini kutadi. Orada tanlov o‘zgarsa eng yangi nusxani olamiz.
    const yoz = async () => {
      if (!tirik.current || yuborilmoqdaRef.current || yakunChaqirildi.current) return false
      const joriyJson = JSON.stringify(javobRef.current)
      if (joriyJson === oxirgiSaqlanganJsonRef.current) return true
      try {
        const r = await ilovaFetch('/api/ilova/kurs/test', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ amal: 'saqlash', urinishId: urinish.id, javoblar: javobRef.current,
            avvalgiJavoblar: JSON.parse(oxirgiSaqlanganJsonRef.current) }),
          timeoutMs: keepalive ? 5000 : 12000,
          keepalive,
        })
        if (r.status === 401) {
          toast.error('Sessiya tugadi — qayta kiring.', { id: 'test-auth-401' })
          return false
        }
        if (r.status === 409) {
          // Boshqa oynadagi yangiroq nusxani o‘chirib yubormaymiz.
          toast.error('Urinish o‘zgardi. Testni qayta oching.', { id: 'test-nusxa' })
          return false
        }
        const data = await r.json().catch(() => null)
        // Server muddat tugagani yoki boshqa tab sababli urinishni avtomatik yakunlagan bo'lsa,
        // darhol natija ekraniga o'tamiz (qayta-qayta "Saqlanmadi" xatosini aylanmaslik uchun).
        if (r.ok && data?.yakunlandi && data?.baho) {
          yakunChaqirildi.current = true
          try {
            localStorage.removeItem(storageKey)
            localStorage.removeItem(storageKey + '_asos')
          } catch {}
          if (tirik.current) {
            setNatija(data)
            if (onYakunlandi) onYakunlandi(data.berilganXp || 0)
          }
          return true
        }
        if (!r.ok || data?.success !== true) throw new Error('Saqlanmadi')
        oxirgiSaqlanganJsonRef.current = joriyJson
        if (tirik.current && !yuborilmoqdaRef.current) {
          try { localStorage.setItem(storageKey + '_asos', joriyJson) } catch {}
        }
        saveXatoSoniRef.current = 0
        return true
      } catch {
        if (!keepalive && tirik.current && !yuborilmoqdaRef.current && saveXatoSoniRef.current < 4) {
          const kutishMs = 1500 * 2 ** saveXatoSoniRef.current++
          clearTimeout(autoSaveTimerRef.current)
          autoSaveTimerRef.current = setTimeout(() => {
            if (navigator.onLine !== false) servergaSaqla()
          }, kutishMs)
        }
        return false
      }
    }
    navbat.current = navbat.current.then(yoz, yoz)
    return navbat.current
  }

  const savolSaqla = async (savolId) => {
    const kalit = `${test.id}:${savolId}`
    const old = saqlanganlar.has(kalit)
    setSaqlanganlar((prev) => {
      const next = new Set(prev)
      if (old) next.delete(kalit)
      else next.add(kalit)
      return next
    })
    if (typeof navigator !== 'undefined' && navigator.vibrate) navigator.vibrate(8)
    try {
      const res = await ilovaFetch('/api/ilova/kurs/mashq', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ amal: 'belgila', testId: test.id, savolId }),
        timeoutMs: 10000,
      })
      if (!res.ok) throw new Error('err')
    } catch {
      setSaqlanganlar((prev) => {
        const next = new Set(prev)
        if (old) next.add(kalit)
        else next.delete(kalit)
        return next
      })
    }
  }

  // Haqiqiy soat (wall-clock) bo'yicha aniq taymer — kuchsiz telefon yoki ekran o'chganda adashmaydi
  useEffect(() => {
    if (natija) return undefined
    const yangila = () => {
      const qol = Math.max(0, Math.ceil((tugashDeadlineRef.current - Date.now()) / 1000))
      setQolganSoniya(qol)
      if (qol <= 0 && !yakunChaqirildi.current) {
        yakunChaqirildi.current = true
        yakunlashAmal(true)
      }
    }
    const timer = setInterval(yangila, 1000)
    const onVisible = () => {
      if (document.hidden) {
        if (autoSaveTimerRef.current) {
          clearTimeout(autoSaveTimerRef.current)
          autoSaveTimerRef.current = null
        }
        servergaSaqla(true)
      } else {
        yangila()
      }
    }
    const onPageHide = () => {
      if (autoSaveTimerRef.current) {
        clearTimeout(autoSaveTimerRef.current)
        autoSaveTimerRef.current = null
      }
      servergaSaqla(true)
    }
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener('pagehide', onPageHide)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener('pagehide', onPageHide)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [natija])

  useEffect(() => {
    if (natija) return undefined
    const joriyJson = JSON.stringify(javoblar)
    try {
      localStorage.setItem(storageKey, joriyJson)
      localStorage.setItem(storageKey + '_asos', oxirgiSaqlanganJsonRef.current)
    } catch {}
    if (joriyJson === oxirgiSaqlanganJsonRef.current) return undefined
    autoSaveTimerRef.current = setTimeout(() => { servergaSaqla(false) }, 1100)
    return () => { if (autoSaveTimerRef.current) clearTimeout(autoSaveTimerRef.current) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [javoblar, natija, storageKey, urinish.id])

  useEffect(() => {
    if (natija || typeof window === 'undefined') return undefined
    const onOnline = () => {
      saveXatoSoniRef.current = 0
      if (yakunChaqirildi.current && avtoYakunXato) {
        yakunlashAmal(true)
      } else {
        servergaSaqla(false)
      }
    }
    window.addEventListener('online', onOnline)
    return () => window.removeEventListener('online', onOnline)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [natija, urinish.id, avtoYakunXato])

  async function yakunlashAmal(avto = false) {
    if (yuborilmoqdaRef.current || yuborilmoqda) return
    yuborilmoqdaRef.current = true
    if (autoSaveTimerRef.current) {
      clearTimeout(autoSaveTimerRef.current)
      autoSaveTimerRef.current = null
    }
    if (avtoRetryTimerRef.current) {
      clearTimeout(avtoRetryTimerRef.current)
      avtoRetryTimerRef.current = null
    }
    setAvtoYakunXato('')
    setYuborilmoqda(true)
    try {
      const res = await ilovaFetch('/api/ilova/kurs/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          amal: 'yakunlash',
          urinishId: urinish.id,
          javoblar: javobRef.current,
        }),
        timeoutMs: 18000,
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        const xabar =
          res.status === 401
            ? 'Sessiya tugadi — qayta kiring.'
            : data.error || 'Yakunlashda xatolik'
        toast.error(xabar, { id: 'test-yakun-xato' })
        if (avto) {
          // 00:00 da har 1s da cheksiz bo'ron bo'lmasligi uchun yakunChaqirildi true qoladi
          if (tirik.current) setAvtoYakunXato(xabar)
          if (res.status >= 500 && avtoRetrySoniRef.current < 2 && tirik.current) {
            const kutish = 3500 * 2 ** avtoRetrySoniRef.current++
            avtoRetryTimerRef.current = setTimeout(() => {
              if (tirik.current && navigator.onLine !== false) yakunlashAmal(true)
            }, kutish)
          }
        } else if (tugashDeadlineRef.current > Date.now()) {
          yakunChaqirildi.current = false
        }
        return
      }
      yakunChaqirildi.current = true
      try {
        localStorage.removeItem(storageKey)
        localStorage.removeItem(storageKey + '_asos')
      } catch {}
      setNatija(data)
      if (avto) toast('Vaqt tugadi — test avtomatik yakunlandi!')
      else toast.success('Test yakunlandi')
      if (onYakunlandi) onYakunlandi(data.berilganXp || 0)
    } catch {
      const xabar = 'Internet uzildi — natija yuborilmadi.'
      toast.error(xabar, { id: 'test-yakun-xato' })
      if (avto) {
        if (tirik.current) setAvtoYakunXato(xabar)
        if (avtoRetrySoniRef.current < 2 && tirik.current) {
          const kutish = 3500 * 2 ** avtoRetrySoniRef.current++
          avtoRetryTimerRef.current = setTimeout(() => {
            if (tirik.current && navigator.onLine !== false) yakunlashAmal(true)
          }, kutish)
        }
      } else if (tugashDeadlineRef.current > Date.now()) {
        yakunChaqirildi.current = false
      }
    } finally {
      yuborilmoqdaRef.current = false
      setYuborilmoqda(false)
    }
  }

  // NATIJA VA TAHLIL EKRANI
  if (natija) {
    return (
      <IlovaTestNatijaEkrani
        test={test}
        natija={natija}
        saqlanganlar={saqlanganlar}
        savolSaqla={savolSaqla}
        onOrqaga={onOrqaga}
        onQaytaYech={onQaytaYech}
      />
    )
  }

  // TEST YECHISH REJIMI
  if (!savollar.length) {
    return (
      <div className={`${shisha.ekran} items-center justify-center text-center`}>
        <div className={`${shisha.savol} w-full max-w-md text-center`}>
          <div className="text-base font-extrabold">Test savollari topilmadi</div>
          <p className="text-xs text-[var(--ilova-muted)]">
            Bu testga hali savollar biriktirilmagan yoki vaqtincha bo‘sh.
          </p>
          <button type="button" onClick={onOrqaga} className={shisha.keyingi}>
            Testlarga qaytish
          </button>
        </div>
      </div>
    )
  }

  const manzara = testManzarasi(urinish.id)
  const savol = savollar[indeks]
  const belgilanganSoni = Object.keys(javoblar).filter((k) => Boolean(javoblar[k])).length
  const xavfliVaqt = qolganSoniya <= 120

  return (
    <div className={shisha.ekran} data-manzara={manzara}>
      {/* Tepada boshqaruv + taymer */}
      <div className={shisha.boshqaruv}>
        <button
          type="button"
          onClick={() => setTasdiqModal('chiqish')}
          className={shisha.hudPill}
        >
          <Ikon nom="chap" olcham={15} />
          <span>Orqaga</span>
        </button>

        <button
          type="button"
          onClick={() => setVositaOchiq(true)}
          title="Mendeleyev jadvali, eruvchanlik va kalkulyator"
          className={`${shisha.hudPill} ${shisha.hudVosita}`}
        >
          <Ikon nom="jadval" olcham={15} />
          <span>Vositalar</span>
        </button>

        <div className={`${shisha.hudTaymer} ${xavfliVaqt ? shisha.hudTaymerXavf : ''}`}>
          <Ikon nom="vaqt" olcham={16} />
          <span>{vaqtFormatla(qolganSoniya)}</span>
        </div>
      </div>
      <IlovaKimyoVositalariModal ochiq={vositaOchiq} onYop={() => setVositaOchiq(false)} />

      {avtoYakunXato && (
        <div role="alert" className="rounded-2xl border border-rose-400/40 bg-rose-500/15 px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs text-rose-100">
          <span className="font-semibold">{avtoYakunXato}</span>
          <button
            type="button"
            disabled={yuborilmoqda}
            onClick={() => {
              avtoRetrySoniRef.current = 0
              yakunlashAmal(true)
            }}
            className="shrink-0 rounded-xl bg-rose-500/30 px-3 py-1.5 font-extrabold text-white"
          >
            {yuborilmoqda ? 'Yuborilmoqda...' : 'Qayta yuborish'}
          </button>
        </div>
      )}

      {/* Savollar navigatori */}
      <div className={shisha.satr}>
        <h1>{test.nomi}</h1>
        <span>{belgilanganSoni} / {savollar.length} belgilandi</span>
        <div className={shisha.jarayon} aria-hidden="true">
          <i style={{ width: `${(100 * belgilanganSoni) / savollar.length}%` }} />
        </div>
      </div>
      <div className={shisha.raqamlar + ' no-scrollbar'} role="group" aria-label="Savollar">
        {savollar.map((s, idx) => {
          const joriy = idx === indeks
          const belgi = Boolean(javoblar[s.id])
          return (
            <button
              key={s.id}
              ref={joriy ? faolSavolRef : null}
              data-belgi={belgi}
              aria-current={joriy ? 'step' : undefined}
              aria-label={`${idx + 1}-savol, ${belgi ? 'belgilangan' : 'belgilanmagan'}`}
              type="button"
              onClick={() => setIndeks(idx)}
            >
              {idx + 1}
            </button>
          )
        })}
      </div>

      {/* Savol kartasi */}
      {savol && (
        <div key={savol.id} className="jda-silliq-ekran flex-1 py-2 space-y-3.5">
          <div className={shisha.savol}>
            <div className={shisha.amallar}>
              <div className={shisha.tartib}>
                <span>{savol.tartib ?? indeks + 1}-savol</span>
                <span className="opacity-65">/ {savollar.length}</span>
              </div>
              <div className="ml-auto flex items-center gap-1.5 flex-wrap">
                <IlovaSavolShikoyati key={savol.id} testId={test.id} urinishId={urinish.id} savolId={savol.id} onYubor={onShikoyatYubor} />
                <button
                  type="button"
                  aria-pressed={saqlanganlar.has(test.id + ':' + savol.id)}
                  onClick={() => savolSaqla(savol.id)}
                  aria-label={saqlanganlar.has(test.id + ':' + savol.id) ? 'Saqlanganlardan olib tashlash' : 'Savolni saqlash'}
                  className={shisha.saqla}
                >
                  <Ikon nom="saqlash" olcham={15} />
                  <span>{saqlanganlar.has(`${test.id}:${savol.id}`) ? 'Saqlandi' : 'Saqlash'}</span>
                </button>
              </div>
            </div>
            <div className={shisha.savolMatn}>
              <BoyitilganMatn matn={savol.matn} />
            </div>
            {savol.rasmUrl && (rasmXatolari[savol.rasmUrl] ? (
              <button type="button" onClick={() => rasmHolati(savol.rasmUrl, false)} className="min-h-[44px] rounded-xl border border-[var(--ilova-border)] p-3 text-sm">Rasm yuklanmadi. Qayta urinish</button>
            ) : (
              <button type="button" onClick={() => setKengRasm({ url: savol.rasmUrl, nom: 'Savol rasmi' })} className="block w-full">
                <img
                  src={savol.rasmUrl}
                  onError={() => rasmHolati(savol.rasmUrl, true)}
                  alt="Savol rasmi"
                  className={shisha.rasm}
                />
                <span className="block pt-1.5 text-xs text-[var(--ilova-muted)]">Kattalashtirish uchun bosing</span>
              </button>
            ))}
          </div>

          <div className={shisha.javoblar} data-rasmli={savol.variantlar.every((v) => v.rasmUrl && !v.matn)}>
            {savol.variantlar.map((v, vIdx) => {
              const harf = String.fromCharCode(65 + vIdx)
              const tanlangan = javoblar[savol.id] === v.id
              return (
                <div key={v.id} className={shisha.javob} data-tanlangan={tanlangan}>
                  <button
                    aria-pressed={tanlangan}
                    type="button"
                    onClick={() => {
                      if (typeof navigator !== 'undefined' && navigator.vibrate) navigator.vibrate(8)
                      setJavoblar((prev) => ({ ...prev, [savol.id]: v.id }))
                    }}
                    className={shisha.variant}
                  >
                    <span>{harf}</span>
                    <div className="flex-1 min-w-0">
                      {v.rasmUrl && rasmXatolari[v.rasmUrl] && <span className="text-xs">Rasm yuklanmadi</span>}
                      {v.rasmUrl && !rasmXatolari[v.rasmUrl] && <img onError={() => rasmHolati(v.rasmUrl, true)} src={v.rasmUrl} alt={`${harf} variant rasmi`} className={shisha.variantRasmi} />}
                      <BoyitilganMatn matn={v.matn} />
                    </div>
                    {tanlangan && !v.rasmUrl && (
                      <span className={shisha.tanlov} aria-hidden="true">
                        <Ikon nom="belgi" olcham={16} />
                      </span>
                    )}
                  </button>
                  {v.rasmUrl && (
                    <button
                      type="button"
                      className={shisha.kattalashtir}
                      aria-label={rasmXatolari[v.rasmUrl] ? `${harf} variant rasmini qayta yuklash` : `${harf} variant rasmini kattalashtirish`}
                      onClick={() => rasmXatolari[v.rasmUrl] ? rasmHolati(v.rasmUrl, false) : setKengRasm({ url: v.rasmUrl, nom: `${harf} variant rasmi` })}
                    >
                      {rasmXatolari[v.rasmUrl] ? 'Qayta urinish' : 'Kattalashtirish'}
                    </button>
                  )}
                </div>
              )
            })}
          </div>
        </div>
      )}

      {manzara === 4 && <div className={shisha.film} aria-hidden="true"><span>Breaking Bad</span></div>}

      {/* Pastki tugmalar */}
      <div className={shisha.pastki}>
        <button
          type="button"
          disabled={indeks === 0}
          onClick={() => setIndeks((i) => Math.max(0, i - 1))}
          className={shisha.oldingiBtn}
        >
          <Ikon nom="chap" olcham={15} />
          <span>Oldingi</span>
        </button>

        {indeks < savollar.length - 1 ? (
          <button
            type="button"
            onClick={() => setIndeks((i) => Math.min(savollar.length - 1, i + 1))}
            className={shisha.keyingi}
          >
            <span>Keyingi savol</span>
            <Ikon nom="ong" olcham={17} />
          </button>
        ) : (
          <button
            type="button"
            disabled={yuborilmoqda}
            onClick={() => {
              if (belgilanganSoni < savollar.length) {
                setTasdiqModal('yakunlash')
                return
              }
              yakunlashAmal(false)
            }}
            className={shisha.keyingi}
          >
            <span>{yuborilmoqda ? 'Tekshirilmoqda...' : 'Testni yakunlash'}</span>
          </button>
        )}
      </div>

      {tasdiqModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Test tasdig‘i"
          onClick={() => !chiqishBand && setTasdiqModal(null)}
          className={shisha.modalParda}
        >
          <div onClick={(e) => e.stopPropagation()} className={shisha.modalQuti}>
            <div className="text-base font-extrabold">
              {tasdiqModal === 'saqlanmadi' ? 'Saqlash tasdiqlanmadi' : tasdiqModal === 'chiqish' ? 'Testdan chiqasizmi?' : 'Testni yakunlaysizmi?'}
            </div>
            <p className="text-xs text-[var(--ilova-muted)] leading-relaxed">
              {tasdiqModal === 'saqlanmadi' ? 'Oxirgi javoblar serverga yetmagan bo‘lishi mumkin. Testga qayting yoki saqlashni kutmay chiqing.' : tasdiqModal === 'chiqish'
                ? 'Vaqt hisoblanishda davom etadi. Internet uzilgan bo‘lsa, oxirgi javoblaringiz serverga yetib bormasligi mumkin.'
                : `${savollar.length - belgilanganSoni} ta savol hali belgilanmagan. Baribir yakunlaysizmi?`}
            </p>
            {tasdiqModal === 'yakunlash' && belgilanganSoni < savollar.length && (
              <button
                type="button"
                className={shisha.keyingi}
                onClick={() => {
                  const idx = savollar.findIndex((s) => !javoblar[s.id])
                  if (idx >= 0) setIndeks(idx)
                  setTasdiqModal(null)
                }}
              >
                Javobsiz savolga o‘tish
              </button>
            )}
            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={() => !chiqishBand && setTasdiqModal(null)}
                className={`${shisha.oldingiBtn} flex-1`}
              >
                Bekor
              </button>
              <button
                type="button"
                disabled={chiqishBand}
                onClick={async () => {
                  if (tasdiqModal === 'saqlanmadi') return onOrqaga()
                  const amal = tasdiqModal
                  setTasdiqModal(null)
                  if (amal === 'chiqish') {
                    if (autoSaveTimerRef.current) {
                      clearTimeout(autoSaveTimerRef.current)
                      autoSaveTimerRef.current = null
                    }
                    setChiqishBand(true)
                    setTasdiqModal('chiqish')
                    const saqlandi = await servergaSaqla(true)
                    if (!tirik.current) return
                    setChiqishBand(false)
                    if (yakunChaqirildi.current || yuborilmoqdaRef.current) return
                    if (saqlandi) onOrqaga()
                    else setTasdiqModal('saqlanmadi')
                  } else {
                    yakunlashAmal(false)
                  }
                }}
                className={
                  tasdiqModal === 'yakunlash'
                    ? `${shisha.keyingi} flex-1`
                    : `${shisha.xavfBtn} jda-oq-qolsin flex-1`
                }
              >
                {chiqishBand ? 'Saqlanmoqda…' : tasdiqModal === 'saqlanmadi' ? 'Baribir chiqish' : tasdiqModal === 'chiqish' ? 'Ha, chiqish' : 'Ha, yakunlash'}
              </button>
            </div>
          </div>
        </div>
      )}

      {kengRasm && (
        <dialog
          ref={(oyna) => { if (oyna && !oyna.open) { try { oyna.showModal() } catch {} } }}
          aria-label={kengRasm.nom}
          className={shisha.kattaRasm}
          onCancel={() => setKengRasm(null)}
          onClick={(e) => { if (e.target === e.currentTarget) setKengRasm(null) }}
        >
          <button type="button" onClick={() => setKengRasm(null)}>Yopish</button>
          <img src={kengRasm.url} alt={kengRasm.nom} />
        </dialog>
      )}
    </div>
  )
}
