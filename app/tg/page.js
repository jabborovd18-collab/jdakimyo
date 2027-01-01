'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import Image from 'next/image'
import Ikon from '@/components/Ikon'
import { ilovaFetch } from '@/lib/ilova-fetch'
import { OYIN_KATEGORIYALAR } from '@/games/registry'
import { useTgMiniApp } from './TgMiniAppProvider'
import css from './TgArena.module.css'

function boshHarflar(ism = '') {
  const q = String(ism || '').trim().split(/\s+/).filter(Boolean)
  if (!q.length) return 'J'
  if (q.length === 1) return q[0].slice(0, 2).toUpperCase()
  return `${q[0][0]}${q[1][0]}`.toUpperCase()
}

function qisqaIsm(ism = '') {
  const q = String(ism || '').trim().split(/\s+/).filter(Boolean)
  if (q.length <= 1) return q[0] || 'O‘quvchi'
  return `${q[0]} ${q[1][0]}.`
}

function ReytingBolimi({ oyinlar, boshlangichReyting, tg }) {
  const [tanlanganOyin, setTanlanganOyin] = useState('umumiy')
  const [tur, setTur] = useState('jami')
  const [malumot, setMalumot] = useState(boshlangichReyting)
  const [yuklanmoqda, setYuklanmoqda] = useState(!boshlangichReyting)

  const yukla = useCallback(async (oyinSlug, davr) => {
    setYuklanmoqda(true)
    try {
      const res = await ilovaFetch(
        `/api/tg/reyting?oyin=${encodeURIComponent(oyinSlug)}&tur=${encodeURIComponent(davr)}&limit=20`,
        { cache: 'no-store', timeoutMs: 12000 },
      )
      if (res.ok) {
        const json = await res.json()
        if (json?.ok) setMalumot(json)
      }
    } catch {}
    setYuklanmoqda(false)
  }, [])

  useEffect(() => {
    if (tanlanganOyin === 'umumiy' && tur === 'jami' && boshlangichReyting) {
      setMalumot(boshlangichReyting)
      setYuklanmoqda(false)
      return
    }
    yukla(tanlanganOyin, tur)
  }, [tanlanganOyin, tur, boshlangichReyting, yukla])

  const birlik = tanlanganOyin === '2048' ? 'ball' : oyinlar.find((o) => o.slug === tanlanganOyin)?.reytingTuri === 'ball' ? 'ball' : 'LP'
  const royxat = malumot?.royxat || []
  const top3 = royxat.slice(0, 3)
  const qolganlar = royxat.slice(3)
  const meningOrnim = malumot?.meningOrnim || null
  const tartib = [top3[1], top3[0], top3[2]]

  return (
    <div className="flex flex-col gap-3">
      <div className={`${css.pillBar} no-scrollbar`} role="group" aria-label="Reyting o‘yini">
        <button
          type="button"
          className={css.pill}
          aria-pressed={tanlanganOyin === 'umumiy'}
          onClick={() => { tg.haptic.select(); setTanlanganOyin('umumiy') }}
        >
          Umumiy LP
        </button>
        {oyinlar.map((o) => (
          <button
            key={o.slug}
            type="button"
            className={css.pill}
            aria-pressed={tanlanganOyin === o.slug}
            onClick={() => { tg.haptic.select(); setTanlanganOyin(o.slug) }}
          >
            {o.qisqaNom || o.nomi}
          </button>
        ))}
      </div>

      {tanlanganOyin !== '2048' && (
        <div className={css.turToggle} role="group" aria-label="Reyting davri">
          <button
            type="button"
            aria-pressed={tur === 'jami'}
            onClick={() => { tg.haptic.select(); setTur('jami') }}
          >
            Barcha vaqt
          </button>
          <button
            type="button"
            aria-pressed={tur === 'mavsum'}
            onClick={() => { tg.haptic.select(); setTur('mavsum') }}
          >
            Shu oy
          </button>
        </div>
      )}

      {yuklanmoqda ? (
        <div className={css.ligaKarta} style={{ textAlign: 'center', padding: '28px 16px' }}>
          <span className={css.ligaIzoh}>Reyting yuklanmoqda…</span>
        </div>
      ) : royxat.length === 0 ? (
        <div className={css.ligaKarta} style={{ textAlign: 'center', padding: '28px 16px' }}>
          <strong>Hali natijalar yo‘q</strong>
          <span className={css.ligaIzoh}>Birinchi bo‘lib o‘ynang va 1-o‘rinni egallang!</span>
        </div>
      ) : (
        <>
          <div className={css.shohsupa}>
            {tartib.map((item, pos) => {
              const orin = pos === 0 ? 2 : pos === 1 ? 1 : 3
              if (!item) {
                return (
                  <div key={`empty-${orin}`} className={css.podiumUstun} style={{ opacity: 0.45 }}>
                    <span className={css.podiumAvatar}>#{orin}</span>
                    <span className={css.podiumIsm}>Bo‘sh</span>
                    <span className={css.podiumBall}>—</span>
                  </div>
                )
              }
              return (
                <div
                  key={`${item.user.id}-${orin}`}
                  className={`${css.podiumUstun} ${orin === 1 ? css.podium1 : ''}`}
                >
                  <span style={{ fontSize: 12, fontWeight: 900, opacity: 0.85 }}>
                    {orin === 1 ? '👑 1' : `#${orin}`}
                  </span>
                  <div className={css.podiumAvatar}>
                    {item.user.avatar ? (
                      <img src={item.user.avatar} alt="" />
                    ) : (
                      boshHarflar(item.user.fullName)
                    )}
                  </div>
                  <span className={css.podiumIsm}>{qisqaIsm(item.user.fullName)}</span>
                  <span className={css.podiumBall}>
                    {item.ball} {birlik}
                  </span>
                </div>
              )
            })}
          </div>

          {qolganlar.length > 0 && (
            <div className={css.royxat}>
              {qolganlar.map((item) => (
                <div
                  key={`${item.user.id}-${item.orin}`}
                  className={`${css.qator} ${item.menmi ? css.qatorMen : ''}`}
                >
                  <span className={css.orin}>#{item.orin}</span>
                  <div className={css.qatorAvatar}>
                    {item.user.avatar ? (
                      <img src={item.user.avatar} alt="" />
                    ) : (
                      boshHarflar(item.user.fullName)
                    )}
                  </div>
                  <span className={css.qatorIsm}>{item.user.fullName}</span>
                  <span className={css.qatorBall}>
                    {item.ball} {birlik}
                  </span>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {meningOrnim && (
        <div className={`${css.qator} ${css.qatorMen}`} style={{ marginTop: 4 }}>
          <span className={css.orin}>{meningOrnim.orin ? `#${meningOrnim.orin}` : '—'}</span>
          <div className={css.qatorAvatar}>
            {meningOrnim.user?.avatar ? (
              <img src={meningOrnim.user.avatar} alt="" />
            ) : (
              boshHarflar(meningOrnim.user?.fullName)
            )}
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div className={css.qatorIsm}>Siz ({meningOrnim.user?.fullName || 'O‘quvchi'})</div>
            {meningOrnim.adminEslatma && (
              <div style={{ fontSize: 11, color: 'var(--tg-muted)' }}>Admin umumiy jadvalga kirmaydi</div>
            )}
          </div>
          <span className={css.qatorBall}>
            {meningOrnim.ball} {birlik}
          </span>
        </div>
      )}
    </div>
  )
}

export default function TgArenaHub() {
  const router = useRouter()
  const {
    holat,
    xato,
    user,
    arenaProfil,
    oyinlar,
    qisqaHolatlar,
    boshlangichReyting,
    faolTab,
    setFaolTab,
    tema,
    temaAlmashtir,
    qaytaUrin,
    tg,
  } = useTgMiniApp()
  const [kategoriya, setKategoriya] = useState('hammasi')

  const korsatiladiganOyinlar = useMemo(() => {
    if (kategoriya === 'hammasi') return oyinlar
    return oyinlar.filter((o) => o.kategoriya === kategoriya)
  }, [oyinlar, kategoriya])

  if (holat === 'yuklanmoqda') {
    return (
      <main className={css.markazHolat}>
        <Image
          src="/ilova/kurs/icon-192.png?v=jda-original"
          width={64}
          height={64}
          alt="JDA Kimyo"
          unoptimized
          className="rounded-2xl"
        />
        <p style={{ fontSize: 14, fontWeight: 700, color: 'var(--tg-muted)' }}>
          Kimyo Arena yuklanmoqda…
        </p>
      </main>
    )
  }

  if (holat === 'telegram_kerak') {
    return (
      <main className={css.markazHolat}>
        <div className={css.markazKarta}>
          <Image
            src="/ilova/kurs/icon-192.png?v=jda-original"
            width={68}
            height={68}
            alt="JDA Kimyo"
            unoptimized
            className="rounded-2xl"
          />
          <h1 style={{ fontSize: 22, fontWeight: 900, letterSpacing: '-0.03em' }}>
            JDA Kimyo O‘yinlari
          </h1>
          <p style={{ fontSize: 13.5, lineHeight: 1.5, color: 'var(--tg-muted)' }}>
            Bu o‘yinlar markazi Telegram bot ichida parolsiz ishlaydi. O‘ynash uchun{' '}
            <strong>@jdakimyouzbot</strong> orqali oching.
          </p>
          <a
            href="https://t.me/jdakimyouzbot"
            target="_blank"
            rel="noopener noreferrer"
            className={css.asosiyBtn}
          >
            <Ikon nom="telegram" olcham={18} />
            Telegramda ochish
          </a>
        </div>
      </main>
    )
  }

  if (holat === 'xato') {
    return (
      <main className={css.markazHolat}>
        <div className={css.markazKarta}>
          <h1 style={{ fontSize: 20, fontWeight: 850 }}>Ulanib bo‘lmadi</h1>
          <p style={{ fontSize: 13.5, color: 'var(--tg-muted)' }}>{xato}</p>
          <button type="button" onClick={qaytaUrin} className={css.asosiyBtn}>
            <Ikon nom="yangilash" olcham={17} />
            Qayta urinish
          </button>
        </div>
      </main>
    )
  }

  const jamiLp = arenaProfil?.jamiLp ?? 0
  const ligaNomi = arenaProfil?.ligaNomi || 'Bronza'
  const keyingiNomi = arenaProfil?.keyingiLigaNomi
  const keyingiGacha = arenaProfil?.keyingiLigagacha ?? 0
  const progressFoiz = keyingiNomi
    ? Math.max(4, Math.min(100, Math.round((jamiLp / Math.max(1, jamiLp + keyingiGacha)) * 100)))
    : 100

  return (
    <main className={css.sahifa}>
      <header className={css.header}>
        <div className={css.profil}>
          <div className={css.avatar}>
            {user?.avatar ? <img src={user.avatar} alt="" /> : boshHarflar(user?.fullName)}
          </div>
          <div className={css.ismBlok}>
            <div className={css.ism}>{user?.fullName || 'O‘quvchi'}</div>
            <div className={css.ligaSatr}>
              {jamiLp} LP · {ligaNomi}
            </div>
          </div>
        </div>
        <button
          type="button"
          className={css.ikonBtn}
          aria-label="Do‘stni taklif qilish"
          onClick={() => {
            tg.haptic.tap()
            tg.shareDeepLink('arena', '🧪 JDA Kimyo o‘yinlarida men bilan bellash!')
          }}
        >
          <Ikon nom="ulashish" olcham={18} />
        </button>
        <button
          type="button"
          className={css.ikonBtn}
          aria-label={tema === 'light' ? 'Tungi rejim' : 'Yorug‘ rejim'}
          onClick={temaAlmashtir}
        >
          {tema === 'light' ? (
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
            </svg>
          ) : (
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="4" />
              <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
            </svg>
          )}
        </button>
      </header>

      <section className={css.ligaKarta} aria-label="Liga jarayoni">
        <div className={css.ligaTop}>
          <span>
            <strong>{jamiLp}</strong> LP · {ligaNomi} ligasi
          </span>
          <span className={css.ligaIzoh}>
            {keyingiNomi ? `${keyingiNomi}gacha ${keyingiGacha} LP` : 'Eng yuqori liga!'}
          </span>
        </div>
        <div className={css.progressTrack} aria-hidden="true">
          <div className={css.progressFill} style={{ width: `${progressFoiz}%` }} />
        </div>
      </section>

      {faolTab === 'oyinlar' ? (
        <>
          <div className={`${css.pillBar} no-scrollbar`} role="group" aria-label="O‘yin toifalari">
            {OYIN_KATEGORIYALAR.map((k) => (
              <button
                key={k.id}
                type="button"
                className={css.pill}
                aria-pressed={kategoriya === k.id}
                onClick={() => { tg.haptic.select(); setKategoriya(k.id) }}
              >
                {k.nomi}
              </button>
            ))}
          </div>

          <section className={css.grid} aria-label="O‘yinlar ro‘yxati">
            {korsatiladiganOyinlar.map((oyin) => {
              const qisqa = qisqaHolatlar?.[oyin.slug]
              const hero = Boolean(oyin.featured && kategoriya === 'hammasi')
              return (
                <button
                  key={oyin.slug}
                  type="button"
                  style={{ '--rang': oyin.rang || '#24ecc0' }}
                  className={`${css.karta} ${hero ? css.kartaHero : ''}`}
                  onClick={() => {
                    tg.haptic.tap()
                    router.push(`/tg/oyin/${encodeURIComponent(oyin.slug)}`)
                  }}
                >
                  <Image
                    unoptimized
                    src={oyin.muqova}
                    width={224}
                    height={176}
                    alt=""
                    className={css.muqova}
                  />
                  {oyin.badge && <span className={css.badge}>{oyin.badge}</span>}
                  <strong className={css.kartaNom}>{oyin.nomi}</strong>
                  <small className={css.kartaTavsif}>{oyin.tavsif}</small>
                  <span className={css.kartaFoot}>
                    <Ikon nom="play" olcham={hero ? 15 : 12} />
                    {hero ? 'O‘ynash' : qisqa?.yorliq || 'Boshlash'}
                  </span>
                </button>
              )
            })}
          </section>

          <button
            type="button"
            className={css.pwaHavola}
            onClick={() => tg.openExternal('https://www.jdakimyo.uz/ilova')}
          >
            <div style={{ textAlign: 'left' }}>
              <strong>Audio kitoblar va testlar</strong>
              <span>To‘liq kurslar — JDA Kimyo ilovasida</span>
            </div>
            <Ikon nom="tashqi" olcham={18} />
          </button>
        </>
      ) : (
        <ReytingBolimi oyinlar={oyinlar} boshlangichReyting={boshlangichReyting} tg={tg} />
      )}

      <nav className={css.nav} aria-label="Asosiy bo‘limlar">
        <button
          type="button"
          aria-current={faolTab === 'oyinlar' ? 'page' : undefined}
          onClick={() => { tg.haptic.select(); setFaolTab('oyinlar') }}
        >
          <Ikon nom="oyin" olcham={18} />
          O‘yinlar
        </button>
        <button
          type="button"
          aria-current={faolTab === 'reyting' ? 'page' : undefined}
          onClick={() => { tg.haptic.select(); setFaolTab('reyting') }}
        >
          <Ikon nom="kubok" olcham={18} />
          Reyting
        </button>
      </nav>
    </main>
  )
}
