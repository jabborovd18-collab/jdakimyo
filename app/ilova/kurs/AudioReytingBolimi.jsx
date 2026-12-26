'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import Ikon from '@/components/Ikon'
import { ilovaFetch } from '@/lib/ilova-fetch'
import shisha from './AudioReytingShishasi.module.css'
import IlovaTashqiProfilModal from './IlovaTashqiProfilModal'

function vaqtQisqa(soniya) {
  const s = Math.max(0, Math.floor(Number(soniya) || 0))
  const soat = Math.floor(s / 3600)
  const daq = Math.floor((s % 3600) / 60)
  if (soat > 0) return `${soat} soat ${daq} daq`
  if (daq > 0) return `${daq} daq`
  return `${s} son`
}

function boshHarflar(ism = '') {
  const qismlar = String(ism || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
  if (qismlar.length === 0) return 'O'
  if (qismlar.length === 1) return qismlar[0].slice(0, 2).toUpperCase()
  return `${qismlar[0][0] || ''}${qismlar[1][0] || ''}`.toUpperCase()
}

function qisqaIsmOlish(ism = '') {
  const q = String(ism || '').trim().split(/\s+/).filter(Boolean)
  if (q.length <= 1) return q[0] || 'O‘quvchi'
  return `${q[0]} ${q[1][0]}.`
}

function ShishaToj({ olcham = 28 }) {
  return (
    <svg width={olcham} height={olcham} viewBox="0 0 36 30" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="jdaTojGrad" x1="4" y1="2" x2="32" y2="28" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFF7C2" />
          <stop offset="48%" stopColor="#FBBF24" />
          <stop offset="100%" stopColor="#D97706" />
        </linearGradient>
        <linearGradient id="jdaTojRim" x1="18" y1="2" x2="18" y2="26" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.92" />
          <stop offset="100%" stopColor="#FEF08A" stopOpacity="0.2" />
        </linearGradient>
      </defs>
      <path
        d="M5.5 23.5L3 9.5L11.8 14.8L18 4.5L24.2 14.8L33 9.5L30.5 23.5C30.3 24.8 29.2 25.8 27.8 25.8H8.2C6.8 25.8 5.7 24.8 5.5 23.5Z"
        fill="url(#jdaTojGrad)"
        stroke="url(#jdaTojRim)"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      <circle cx="18" cy="18.2" r="2.2" fill="#6EE7B7" />
    </svg>
  )
}

function ShishaAvatar({ avatar, ism, sinf }) {
  const [xato, setXato] = useState(false)
  useEffect(() => {
    setXato(false)
  }, [avatar])
  const rasmBor = Boolean(avatar) && !xato
  return (
    <div className={`${shisha.avatar} ${sinf}`}>
      {rasmBor ? (
        <img src={avatar} alt="" onError={() => setXato(true)} />
      ) : (
        <span>{boshHarflar(ism)}</span>
      )}
    </div>
  )
}

/**
 * Audio kitob tinglab XP olgan foydalanuvchilar reytingi — 3D Emerald Liquid Glass dizayni:
 * - Shohsupa (1–3 o‘rinlar)
 * - 4–10 o‘rinlar ro‘yxati (takrorlanishsiz)
 * - 11-qator: har doim ishtirokchining o‘zi (aniq o‘rni va keyingi pog‘onagacha qolgan XP bilan).
 */
export default function AudioReytingBolimi({
  yangilashKaliti = 0,
  onKitoblargaOt = null,
  registerBackInterceptor = null,
  tema = 'dark',
}) {
  const [malumot, setMalumot] = useState(null)
  const [yuklanmoqda, setYuklanmoqda] = useState(true)
  const [xato, setXato] = useState('')
  const [tashqiProfilId, setTashqiProfilId] = useState(null)
  const reqIdRef = useRef(0)
  const abortRef = useRef(null)

  const yukla = useCallback(async () => {
    abortRef.current?.abort()
    const controller = new AbortController()
    abortRef.current = controller
    const reqId = ++reqIdRef.current
    setYuklanmoqda(true)
    setXato('')
    try {
      const res = await ilovaFetch('/api/ilova/kurs/audio/reyting', { signal: controller.signal })
      const data = await res.json().catch(() => ({}))
      if (reqId !== reqIdRef.current) return
      if (!res.ok) {
        setXato(data.error || 'Reytingni yuklab bo‘lmadi')
      } else {
        setMalumot(data)
      }
    } catch (err) {
      if (err?.name === 'AbortError' || reqId !== reqIdRef.current) return
      setXato('Aloqa xatosi')
    } finally {
      if (reqId === reqIdRef.current) setYuklanmoqda(false)
    }
  }, [])

  useEffect(() => {
    yukla()
    return () => { abortRef.current?.abort() }
  }, [yukla, yangilashKaliti])

  if (yuklanmoqda && !malumot) {
    return (
      <div className={shisha.qobiq}>
        <div className={shisha.skelet} style={{ height: 268 }} />
        <div className={shisha.skelet} style={{ height: 84 }} />
      </div>
    )
  }

  if (xato && !malumot) {
    return (
      <div className={shisha.qobiq}>
        <div className={shisha.xatoKarta}>
          <p className={shisha.xatoMatn}>{xato}</p>
          <button type="button" onClick={yukla} className={shisha.boshTugma}>
            Qayta yuklash
          </button>
        </div>
      </div>
    )
  }

  const top10 = malumot?.top10 || []
  const men = malumot?.meningOrnim || null
  const jamiIshtirokchilar = Number(malumot?.jamiIshtirokchilar) || 0
  const top3 = top10.slice(0, 3)
  const qolganlar = top10.slice(3)
  const podiumTartib = [
    { orin: 2, item: top3[1] || null },
    { orin: 1, item: top3[0] || null },
    { orin: 3, item: top3[2] || null },
  ]
  const peshqadamXp = Math.max(1, Number(top10[0]?.jamiXp) || 1)

  // 11-qator uchun keyingi pog‘ona maqsadi
  let qadamMatn = ''
  let qadamFoiz = 0
  if (men && !men.adminmi && top10.length > 0) {
    if (men.orin === 1) {
      qadamMatn = 'Siz peshqadamsiz'
      qadamFoiz = 100
    } else if (men.orin && men.orin > 1 && men.oldingiXp > men.jamiXp) {
      const farq = men.oldingiXp - men.jamiXp
      qadamMatn = `${men.orin - 1}-o‘ringacha ${farq} XP`
      qadamFoiz = Math.max(8, Math.min(96, Math.round((men.jamiXp / men.oldingiXp) * 100)))
    } else if (!men.top10da && top10.length >= 10) {
      const chegara = Math.max(1, Number(top10[9]?.jamiXp) || 0)
      const farq = Math.max(1, chegara - men.jamiXp + 1)
      qadamMatn = `Top 10 gacha ${farq} XP`
      qadamFoiz = Math.max(4, Math.min(96, Math.round((men.jamiXp / chegara) * 100)))
    }
  }

  return (
    <div className={shisha.qobiq}>
      {/* 1. 3D Liquid Glass Shohsupa Sahnasi */}
      <section className={shisha.sahna} aria-label="Audio kitob shohsupasi">
        <header className={shisha.sahnaBoshi}>
          <div className={shisha.sahnaSarlavha}>
            <h2>Shohsupa</h2>
            <span>
              {jamiIshtirokchilar > 0
                ? `${jamiIshtirokchilar} tinglovchi`
                : 'Audio kitoblar reytingi'}
            </span>
          </div>
          <button
            type="button"
            onClick={yukla}
            className={shisha.yangilaBtn}
            data-yuklanmoqda={yuklanmoqda ? 'true' : 'false'}
            aria-label="Reytingni yangilash"
            title="Yangilash"
          >
            <Ikon nom="yangilash" olcham={16} />
          </button>
        </header>

        {top10.length === 0 ? (
          <div className={shisha.boshSahna}>
            <div className={shisha.boshUstunlar} aria-hidden="true">
              <div className={`${shisha.boshBlok} ${shisha.boshBlok2}`}>2</div>
              <div className={`${shisha.boshBlok} ${shisha.boshBlok1}`}>
                <span className={shisha.boshToj}>
                  <ShishaToj olcham={30} />
                </span>
                1
              </div>
              <div className={`${shisha.boshBlok} ${shisha.boshBlok3}`}>3</div>
            </div>
            <h3>Shohsupa sizni kutmoqda</h3>
            <p>
              Birinchi bobni oxirigacha tinglang va Audio XP bilan 1-o‘rinni egallang.
            </p>
            {onKitoblargaOt && (
              <button type="button" onClick={onKitoblargaOt} className={shisha.boshTugma}>
                <Ikon nom="play" olcham={15} />
                <span>Tinglashga o‘tish</span>
              </button>
            )}
          </div>
        ) : (
          <div className={shisha.podium}>
            {podiumTartib.map(({ orin, item }) => {
              const ustunTur = orin === 1 ? shisha.ustun1 : orin === 2 ? shisha.ustun2 : shisha.ustun3
              if (!item) {
                return (
                  <div
                    key={`bosh_${orin}`}
                    className={`${shisha.ustun} ${ustunTur} ${shisha.ustunBosh}`}
                    aria-hidden="true"
                  >
                    <span className={shisha.boshRaqam}>{orin}</span>
                  </div>
                )
              }

              const avatarTur = orin === 1 ? shisha.avatar1 : orin === 2 ? shisha.avatar2 : shisha.avatar3
              const nishonTur = orin === 1 ? shisha.nishon1 : orin === 2 ? shisha.nishon2 : shisha.nishon3
              const ochiladi = Boolean(item.profilId)

              return (
                <article
                  key={item.profilId || `ap_${orin}`}
                  role={ochiladi ? 'button' : undefined}
                  tabIndex={ochiladi ? 0 : undefined}
                  aria-label={ochiladi ? `${item.maxfiy ? 'Maxfiy o‘quvchi' : item.ism} profilini ochish` : undefined}
                  onClick={ochiladi ? () => setTashqiProfilId(item.profilId) : undefined}
                  onKeyDown={
                    ochiladi
                      ? (e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault()
                            setTashqiProfilId(item.profilId)
                          }
                        }
                      : undefined
                  }
                  style={ochiladi ? { cursor: 'pointer' } : undefined}
                  className={`${shisha.ustun} ${ustunTur} ${item.menmi ? shisha.ustunMen : ''}`}
                >
                  {orin === 1 && (
                    <div className={shisha.tojWrap}>
                      <ShishaToj olcham={26} />
                    </div>
                  )}
                  <div className={shisha.avatarWrap}>
                    <ShishaAvatar avatar={item.avatar} ism={item.maxfiy ? '?' : item.ism} sinf={avatarTur} />
                    <span className={`${shisha.orinNishon} ${nishonTur}`}>{orin}</span>
                  </div>
                  <div className={shisha.podiumIsm}>
                    {item.maxfiy ? 'Maxfiy' : qisqaIsmOlish(item.ism)}
                  </div>
                  <div className={shisha.podiumXp}>{item.jamiXp} XP</div>
                  <div className={shisha.podiumMeta}>
                    {item.boblarSoni} bob · {vaqtQisqa(item.tinglanganSoniya)}
                  </div>
                </article>
              )
            })}
          </div>
        )}
      </section>

      {/* 2. 4–10 O‘rinlar (dublikatsiz, toza 3D shisha ro‘yxat) */}
      {qolganlar.length > 0 && (
        <section className={shisha.royxatKarta} aria-label="4 dan 10 gacha o‘rinlar">
          {qolganlar.map((r) => {
            const ulush = Math.max(8, Math.min(100, Math.round((r.jamiXp / peshqadamXp) * 100)))
            const ochiladi = Boolean(r.profilId)
            return (
              <div
                key={r.profilId || `ar_${r.orin}`}
                role={ochiladi ? 'button' : undefined}
                tabIndex={ochiladi ? 0 : undefined}
                aria-label={ochiladi ? `${r.maxfiy ? 'Maxfiy o‘quvchi' : r.ism} profilini ochish` : undefined}
                onClick={ochiladi ? () => setTashqiProfilId(r.profilId) : undefined}
                onKeyDown={
                  ochiladi
                    ? (e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault()
                          setTashqiProfilId(r.profilId)
                        }
                      }
                    : undefined
                }
                style={ochiladi ? { cursor: 'pointer' } : undefined}
                className={`${shisha.qator} ${r.menmi ? shisha.qatorMen : ''}`}
              >
                <div className={shisha.qatorChap}>
                  <span className={shisha.orinSon}>{r.orin}</span>
                  <ShishaAvatar avatar={r.avatar} ism={r.maxfiy ? '?' : r.ism} sinf={shisha.avatarKichik} />
                  <div className={shisha.qatorMatn}>
                    <div className={shisha.qatorIsm}>
                      {r.maxfiy && <Ikon nom="qulf" olcham={12} className="inline mr-1 opacity-70" />}
                      {r.ism}
                      {r.menmi ? ' · Siz' : ''}
                    </div>
                    <div className={shisha.qatorMeta}>
                      {r.boblarSoni} bob · {vaqtQisqa(r.tinglanganSoniya)}
                    </div>
                    <div className={shisha.ulushYol} aria-hidden="true">
                      <i style={{ width: `${ulush}%` }} />
                    </div>
                  </div>
                </div>
                <div className={shisha.qatorXp}>{r.jamiXp} XP</div>
              </div>
            )
          })}
        </section>
      )}

      {/* 3. 11-QATOR: Ishtirokchining o‘zi — nechanchi o‘rinligidan qat’i nazar doim ko‘rsatiladi */}
      {men && (
        <section
          aria-label="Sizning reytingdagi o‘rningiz"
          className={shisha.meningKarta}
        >
          <div className={shisha.meningSatr}>
            <div className={shisha.meningChap}>
              <span className={shisha.meningOrin}>
                {men.orin != null ? `#${men.orin}` : '—'}
              </span>
              <div className="min-w-0">
                <div className={shisha.meningIsm}>{men.ism}</div>
                <div className={shisha.meningMeta}>
                  {men.boblarSoni} bob · {vaqtQisqa(men.tinglanganSoniya)}
                  {men.adminmi ? ' · Admin' : ''}
                </div>
              </div>
            </div>
            <div className={shisha.meningXp}>{men.jamiXp} XP</div>
          </div>

          {qadamMatn && (
            <div className={shisha.meningQadam}>
              <span>{qadamMatn}</span>
              <span className={shisha.qadamYol} aria-hidden="true">
                <i style={{ width: `${qadamFoiz}%` }} />
              </span>
            </div>
          )}
        </section>
      )}
      <IlovaTashqiProfilModal
        profilId={tashqiProfilId}
        tema={tema}
        registerBackInterceptor={registerBackInterceptor}
        onYop={() => setTashqiProfilId(null)}
      />
    </div>
  )
}
