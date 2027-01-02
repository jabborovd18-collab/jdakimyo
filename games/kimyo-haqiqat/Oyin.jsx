'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { ilovaFetch } from '@/lib/ilova-fetch'
import Ikon from '@/components/Ikon'
import {
  TgBellashuvIkon,
  TgChaqmoqIkon,
  TgStorisIkon,
  TgTasdiqIkon,
  TgTojIkon,
  TgTopshiriqIkon,
  TgXatoIkon,
  TgYurakIkon,
} from '@/games/_sdk/TgIkonlar'
import {
  HAQIQAT_JON_SONI,
  haqiqatComboMulti,
  haqiqatSavolMuddatiMs,
} from './faktlar'
import css from './KimyoHaqiqat.module.css'

const TUR_NOMI = {
  anorganik: 'Anorganik',
  organik: 'Organik',
  umumiy: 'Umumiy kimyo',
  reaksiya: 'Sifat reaksiya',
}

export default function KimyoHaqiqatOyin({
  oyin,
  tg,
  sfx,
  challengeKod = '',
  onProfilYangilandi,
  onKunlikYangilandi,
  onReytingOch,
}) {
  const [bosqich, setBosqich] = useState('bosh') // bosh | oyin | tugash
  const [rekord, setRekord] = useState({ engYuqoriBall: 0, oynalganSoni: 0, maxCombo: 0 })
  const [yuklanmoqda, setYuklanmoqda] = useState(false)
  const [xato, setXato] = useState('')
  const [chalInfo, setChalInfo] = useState(null)

  const [oyinToken, setOyinToken] = useState('')
  const [sessiyaId, setSessiyaId] = useState('')
  const [savollar, setSavollar] = useState([])
  const [indeks, setIndeks] = useState(0)
  const [jon, setJon] = useState(HAQIQAT_JON_SONI)
  const [ball, setBall] = useState(0)
  const [combo, setCombo] = useState(0)
  const [qolganMs, setQolganMs] = useState(8000)
  const [muddatMs, setMuddatMs] = useState(8000)
  const [javobHolat, setJavobHolat] = useState(null) // { togri, vaqtTugadi, togriJavob, izoh }
  const [band, setBand] = useState(false)
  const [natija, setNatija] = useState(null)
  const [chalNatija, setChalNatija] = useState(null)
  const [chalBand, setChalBand] = useState(false)
  const [storisBand, setStorisBand] = useState(false)

  const tokenRef = useRef('')
  const deadlineRef = useRef(0)
  const yakunBandRef = useRef(false)
  const javobBandRef = useRef(false)
  const timerRef = useRef(null)
  const javobBerildiRef = useRef(false)

  useEffect(() => {
    let faol = true
    ilovaFetch('/api/tg/oyin/kimyo-haqiqat', { cache: 'no-store', timeoutMs: 10_000 })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        if (faol && j?.ok && j.rekord) setRekord(j.rekord)
      })
      .catch(() => {})
    if (challengeKod) {
      ilovaFetch(`/api/tg/bellashuv?kod=${encodeURIComponent(challengeKod)}`, { cache: 'no-store', timeoutMs: 10_000 })
        .then((r) => (r.ok ? r.json() : null))
        .then((j) => {
          if (faol && j?.ok && j.bellashuv) setChalInfo(j.bellashuv)
        })
        .catch(() => {})
    }
    return () => {
      faol = false
      if (timerRef.current) clearTimeout(timerRef.current)
    }
  }, [challengeKod])

  useEffect(() => {
    tg?.setClosingConfirmation?.(bosqich === 'oyin')
    return () => { tg?.setClosingConfirmation?.(false) }
  }, [bosqich, tg])

  const raundniYakunla = useCallback(async () => {
    if (yakunBandRef.current || !tokenRef.current) return
    if (javobBandRef.current) {
      if (timerRef.current) clearTimeout(timerRef.current)
      timerRef.current = setTimeout(() => { raundniYakunla() }, 200)
      return
    }
    yakunBandRef.current = true
    if (timerRef.current) clearTimeout(timerRef.current)
    setYuklanmoqda(true)
    setXato('')
    try {
      const res = await ilovaFetch('/api/tg/oyin/kimyo-haqiqat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'yakunla', oyinToken: tokenRef.current }),
        timeoutMs: 15_000,
      })
      const json = await res.json().catch(() => null)
      if (!res.ok || !json?.ok) {
        setXato(json?.error || 'Natijani saqlab bo‘lmadi')
        setBosqich('tugash')
        return
      }
      setSessiyaId(json.sessiyaId || '')
      setNatija({
        ...json.natija,
        lpQoshildi: json.lpQoshildi || 0,
        limitgaYetdi: Boolean(json.limitgaYetdi),
      })
      if (json.bellashuvNatija) setChalNatija(json.bellashuvNatija)
      setRekord((old) => ({
        engYuqoriBall: json.natija?.engYuqoriBall ?? old.engYuqoriBall,
        oynalganSoni: (old.oynalganSoni || 0) + 1,
        maxCombo: Math.max(old.maxCombo || 0, json.natija?.maxCombo || 0),
      }))
      if (json.arenaProfil) onProfilYangilandi?.(json.arenaProfil)
      if (json.kunlik) onKunlikYangilandi?.(json.kunlik)
      if (json.natija?.yangiRekord || (json.natija?.togriSoni || 0) >= 8) {
        sfx?.galaba?.()
        tg?.haptic?.success?.()
      } else {
        sfx?.tugash?.()
      }
      setBosqich('tugash')
    } catch {
      setXato('Internet uzildi. Natija saqlanmadi.')
      setBosqich('tugash')
    } finally {
      setYuklanmoqda(false)
    }
  }, [onProfilYangilandi, onKunlikYangilandi, sfx, tg])

  const javobYubor = useCallback(async (tanlov) => {
    if (bosqich !== 'oyin' || javobBerildiRef.current || javobBandRef.current || band || !tokenRef.current) return
    const savol = savollar[indeks]
    if (!savol) return
    javobBerildiRef.current = true
    javobBandRef.current = true
    setBand(true)
    setXato('')
    try {
      const res = await ilovaFetch('/api/tg/oyin/kimyo-haqiqat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'javob',
          oyinToken: tokenRef.current,
          idx: savol.idx,
          tanlov,
        }),
        timeoutMs: 10_000,
      })
      const json = await res.json().catch(() => null)
      if (!res.ok || !json?.ok) {
        javobBandRef.current = false
        javobBerildiRef.current = false
        setBand(false)
        setXato(json?.error || 'Aloqa sekinlashdi — qayta bosing.')
        return
      }
      javobBandRef.current = false
      const eskiMulti = haqiqatComboMulti(combo)
      setBall(json.ball ?? ball)
      setJon(json.jon ?? jon)
      setCombo(json.combo ?? 0)
      setJavobHolat({
        togri: Boolean(json.togri),
        vaqtTugadi: Boolean(json.vaqtTugadi),
        togriJavob: Boolean(json.togriJavob),
        izoh: json.izoh || '',
      })
      if (json.togri) {
        if ((json.multi || 1) > eskiMulti) {
          sfx?.comboOshdi?.()
          tg?.haptic?.medium?.()
        } else {
          sfx?.togri?.(json.combo || 1)
          tg?.haptic?.tap?.()
        }
      } else {
        sfx?.xato?.()
        tg?.haptic?.error?.()
      }

      timerRef.current = setTimeout(() => {
        setJavobHolat(null)
        setBand(false)
        javobBerildiRef.current = false
        if (json.tugadimi || indeks + 1 >= savollar.length) {
          raundniYakunla()
        } else {
          const nextIdx = indeks + 1
          const nextMuddat = haqiqatSavolMuddatiMs(nextIdx)
          setIndeks(nextIdx)
          setMuddatMs(nextMuddat)
          setQolganMs(nextMuddat)
          deadlineRef.current = Date.now() + nextMuddat
        }
      }, json.togri ? 520 : 1050)
    } catch {
      javobBandRef.current = false
      javobBerildiRef.current = false
      setBand(false)
      // Vaqtinchalik tarmoq uzilishida o‘yinchi jonsiz qolmasligi uchun +3s uzaytiramiz
      deadlineRef.current = Math.max(deadlineRef.current, Date.now() + 3000)
      setQolganMs((prev) => Math.max(prev, 3000))
      setXato('Internet uzildi — qayta urinib ko‘ring.')
    }
  }, [bosqich, band, savollar, indeks, combo, ball, jon, sfx, tg, raundniYakunla])

  useEffect(() => {
    if (bosqich !== 'oyin' || javobHolat || band) return undefined
    const id = setInterval(() => {
      const qol = Math.max(0, deadlineRef.current - Date.now())
      setQolganMs(qol)
      if (qol <= 0) {
        clearInterval(id)
        javobYubor(null)
      }
    }, 80)
    return () => clearInterval(id)
  }, [bosqich, javobHolat, band, indeks, javobYubor])

  const boshla = async () => {
    if (yuklanmoqda) return
    sfx?.tugma?.()
    tg?.haptic?.tap?.()
    setYuklanmoqda(true)
    setXato('')
    yakunBandRef.current = false
    javobBerildiRef.current = false
    setNatija(null)
    setChalNatija(null)
    setJavobHolat(null)
    setJon(HAQIQAT_JON_SONI)
    setBall(0)
    setCombo(0)
    setIndeks(0)

    try {
      const res = await ilovaFetch('/api/tg/oyin/kimyo-haqiqat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'boshlash',
          ...(challengeKod && chalInfo?.oynashMumkinmi ? { challengeKod } : {}),
        }),
        timeoutMs: 12_000,
      })
      const json = await res.json().catch(() => null)
      if (!res.ok || !json?.ok || !json?.oyinToken) {
        setXato(json?.error || 'O‘yinni boshlab bo‘lmadi')
        return
      }
      const m = haqiqatSavolMuddatiMs(0)
      tokenRef.current = json.oyinToken
      setOyinToken(json.oyinToken)
      setSessiyaId(json.sessiyaId || '')
      setSavollar(Array.isArray(json.savollar) ? json.savollar : [])
      setMuddatMs(m)
      setQolganMs(m)
      deadlineRef.current = Date.now() + m
      setBosqich('oyin')
    } catch {
      setXato('Aloqa xatosi. Qayta urinib ko‘ring.')
    } finally {
      setYuklanmoqda(false)
    }
  }

  const bellashuvYarat = async () => {
    if (chalBand || !sessiyaId) return
    setChalBand(true)
    try {
      const res = await ilovaFetch('/api/tg/bellashuv', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ oyinSlug: 'kimyo-haqiqat', sessiyaId }),
        timeoutMs: 12_000,
      })
      const json = await res.json().catch(() => null)
      if (res.ok && json?.ok && json.bellashuv?.kod) {
        sfx?.mukofot?.()
        await tg?.shareDeepLink?.(
          `chal_${json.bellashuv.kod}`,
          `Kimyo Haqiqat’da ${natija?.ball ?? ball} ball to‘pladim! Aynan shu faktlarda mendan o‘ta olasanmi?`,
          { tur: 'chal', oyinSlug: 'kimyo-haqiqat', chalKod: json.bellashuv.kod },
        )
      }
    } finally {
      setChalBand(false)
    }
  }

  const storisgaJoyla = async () => {
    if (storisBand) return
    setStorisBand(true)
    setXato('')
    try {
      sfx?.tugma?.()
      tg?.haptic?.tap?.()
      const res = await tg?.shareToStory?.({
        tur: 'natija',
        oyinSlug: 'kimyo-haqiqat',
        sessiyaId,
        chalKod: chalNatija?.kod || '',
      })
      if (res?.izoh) {
        setXato(res.izoh)
      } else if (res && !res.ok && !res.band) {
        setXato(res.error || 'Storis tayyorlanmadi')
      }
    } finally {
      setStorisBand(false)
    }
  }

  // Klaviatura boshqaruvi (Kompyuter / Planshet: ← / A / N = Yolg‘on, → / D / Y = To‘g‘ri, Enter)
  const boshlaRef = useRef(boshla)
  boshlaRef.current = boshla
  const javobRef = useRef(javobYubor)
  javobRef.current = javobYubor
  useEffect(() => {
    if (typeof window === 'undefined') return undefined
    const onKey = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return
      const tag = e.target?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return
      const k = String(e.key || '').toLowerCase()
      if ((bosqich === 'bosh' || bosqich === 'tugash') && k === 'enter' && !yuklanmoqda) {
        e.preventDefault()
        boshlaRef.current?.()
        return
      }
      if (bosqich === 'oyin' && !band && !javobHolat && oyinToken) {
        if (k === 'arrowleft' || k === 'a' || k === 'n') {
          e.preventDefault()
          javobRef.current?.(false)
        } else if (k === 'arrowright' || k === 'd' || k === 'y') {
          e.preventDefault()
          javobRef.current?.(true)
        }
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [bosqich, band, javobHolat, oyinToken, yuklanmoqda])

  if (bosqich === 'bosh') {
    return (
      <div className={css.qobiq}>
        <section className={css.introKarta}>
          {chalInfo?.oynashMumkinmi && (
            <div className={css.chalBanner}>
              <TgBellashuvIkon olcham={17} />
              <span>{chalInfo.yaratuvchi?.fullName || 'Do‘stingiz'}: {chalInfo.yaratuvchiBall} ball</span>
            </div>
          )}
          <div className={css.emblemCover}>
            <img
              src={oyin?.muqova || '/ilova/arena/cover6.webp'}
              alt="Kimyo Haqiqat"
              width={108}
              height={108}
              className={css.emblemImg}
            />
          </div>
          <div>
            <h2 className={css.sarlavha}>Kimyo Haqiqat</h2>
            <p className={css.tavsif}>
              Fakt to‘g‘rimi yoki yolg‘on? Sizda 3 ta jon bor — har bosqichda taymer tezlashadi!
            </p>
          </div>
          <div className={css.statRow}>
            <div className={css.statBox}>
              <strong>{rekord.engYuqoriBall || 0}</strong>
              <span>Rekord</span>
            </div>
            <div className={css.statBox}>
              <strong>×{haqiqatComboMulti(rekord.maxCombo || 0)}</strong>
              <span>Max combo</span>
            </div>
            <div className={css.statBox}>
              <strong>{rekord.oynalganSoni || 0}</strong>
              <span>Raundlar</span>
            </div>
          </div>
          <div className={css.qoidalar}>
            <span className={css.qoidaPill}>
              <TgYurakIkon olcham={14} /> 3 ta jon
            </span>
            <span className={css.qoidaPill}>
              <TgTopshiriqIkon bajarildi olcham={14} /> 6+ to‘g‘ri = +1 LP
            </span>
          </div>
          {xato && <p role="alert" className={css.xatoMatn}>{xato}</p>}
          <button type="button" onClick={boshla} disabled={yuklanmoqda} className={css.asosiyBtn}>
            <Ikon nom="play" olcham={18} />
            {yuklanmoqda ? 'Tayyorlanmoqda…' : chalInfo?.oynashMumkinmi ? 'Bellashuvni boshlash' : 'O‘yinni boshlash'}
          </button>
        </section>
      </div>
    )
  }

  if (bosqich === 'tugash') {
    const jami = (natija?.togriSoni || 0) + (natija?.xatoSoni || 0)
    const aniqlik = jami > 0 ? Math.round(((natija?.togriSoni || 0) / jami) * 100) : 0
    return (
      <div className={css.qobiq}>
        <section className={css.introKarta}>
          {natija?.yangiRekord && (
            <span className={css.rekordBadge}>
              <TgTojIkon olcham={15} /> Yangi rekord!
            </span>
          )}
          <div className={css.emblem}>
            <TgTojIkon olcham={40} />
          </div>
          <div>
            <h2 className={css.sarlavha}>{natija?.ball ?? ball} ball</h2>
            <p className={css.tavsif}>
              {natija?.lpQoshildi > 0
                ? `+${natija.lpQoshildi} LP hisobingizga qo‘shildi`
                : natija?.limitgaYetdi
                  ? 'Bugungi takroriy LP chegarasiga yetdingiz'
                  : 'LP olish uchun kamida 6 ta to‘g‘ri javob bering'}
            </p>
          </div>
          {chalNatija && (
            <div className={css.h2hCard}>
              <strong style={{ fontSize: 13 }}>
                {chalNatija.meningNatijam === 'galaba'
                  ? `Siz g‘alaba qozondingiz! (+${natija?.bellashuvBonusLp || 2} LP)`
                  : chalNatija.meningNatijam === 'durrang'
                    ? 'Durrang!'
                    : 'Raqib ustun keldi'}
              </strong>
              <div className={css.h2hRow}>
                <div className={css.h2hPlayer}>
                  <strong>{chalNatija.raqibBall ?? natija?.ball ?? ball}</strong>
                  <span>Siz</span>
                </div>
                <span className={css.h2hVs}>VS</span>
                <div className={css.h2hPlayer}>
                  <strong>{chalNatija.yaratuvchiBall}</strong>
                  <span>{chalNatija.yaratuvchi?.fullName || 'Raqib'}</span>
                </div>
              </div>
            </div>
          )}
          {xato && <p role="alert" className={css.xatoMatn}>{xato}</p>}
          <div className={css.statRow}>
            <div className={css.statBox}>
              <strong>{natija?.togriSoni ?? 0}</strong>
              <span>To‘g‘ri</span>
            </div>
            <div className={css.statBox}>
              <strong>{aniqlik}%</strong>
              <span>Aniqlik</span>
            </div>
            <div className={css.statBox}>
              <strong>×{haqiqatComboMulti(natija?.maxCombo ?? 0)}</strong>
              <span>Max combo</span>
            </div>
          </div>
          <button type="button" onClick={boshla} disabled={yuklanmoqda} className={css.asosiyBtn}>
            <Ikon nom="yangilash" olcham={18} />
            Yana o‘ynash
          </button>
          {sessiyaId && !chalNatija && (
            <button type="button" disabled={chalBand} onClick={bellashuvYarat} className={css.ikkinchiBtn}>
              <TgBellashuvIkon olcham={17} />
              {chalBand ? 'Yaratilmoqda…' : 'Do‘st bilan bellashish'}
            </button>
          )}
          {natija && (
            <button type="button" disabled={storisBand} onClick={storisgaJoyla} className={css.ikkinchiBtn}>
              <TgStorisIkon olcham={17} />
              {storisBand ? 'Tayyorlanmoqda…' : 'Storisga joylash'}
            </button>
          )}
          {onReytingOch && (
            <button type="button" className={css.ikkinchiBtn} onClick={onReytingOch}>
              <Ikon nom="kubok" olcham={17} />
              Reytingni ko‘rish
            </button>
          )}
        </section>
      </div>
    )
  }

  const savol = savollar[indeks]
  const foiz = Math.max(0, Math.min(100, (qolganMs / Math.max(1, muddatMs)) * 100))
  const xavf = foiz <= 30
  const multi = haqiqatComboMulti(combo)

  return (
    <div className={css.qobiq}>
      <div className={css.hud}>
        <div className={css.hudPill}>
          <TgTojIkon olcham={16} />
          <span>{ball}</span>
        </div>
        <div className={css.heartsRow} aria-label={`Qolgan jonlar: ${jon}`}>
          {[0, 1, 2].map((i) => (
            <TgYurakIkon key={i} faol={i < jon} olcham={19} />
          ))}
        </div>
        <div className={`${css.hudPill} ${css.comboPill} ${multi > 1 ? css.comboAktiv : ''}`}>
          <TgChaqmoqIkon olcham={15} />
          <span>×{multi}</span>
        </div>
      </div>

      <div className={css.vaqtTrack} aria-hidden="true">
        <div className={`${css.vaqtFill} ${xavf ? css.vaqtFillXavf : ''}`} style={{ width: `${foiz}%` }} />
      </div>

      {savol && (
        <>
          <section
            className={`${css.faktKarta} ${javobHolat ? (javobHolat.togri ? css.faktKartaTogri : css.faktKartaXato) : ''}`}
          >
            <div className={css.faktMeta}>
              <span>{TUR_NOMI[savol.tur] || 'Kimyo'}</span>
              <span>{indeks + 1} / {savollar.length}</span>
            </div>
            <h2 className={css.faktMatn}>{savol.matn}</h2>
            {javobHolat && (
              <div className={css.izohBox}>
                <strong>{javobHolat.vaqtTugadi ? 'Vaqt tugadi · ' : javobHolat.togri ? 'To‘g‘ri! · ' : 'Xato · '}</strong>
                {javobHolat.izoh}
              </div>
            )}
          </section>

          {xato && <p role="alert" className={css.xatoMatn}>{xato}</p>}

          <div className={css.javobGrid}>
            <button
              type="button"
              disabled={band || Boolean(javobHolat) || !oyinToken}
              aria-busy={band && !javobHolat}
              onClick={() => javobYubor(false)}
              className={css.yolgBtn}
            >
              <TgXatoIkon olcham={20} />
              <span>Yolg‘on</span>
              <span className={css.kbdHint} aria-hidden="true">A / ←</span>
            </button>
            <button
              type="button"
              disabled={band || Boolean(javobHolat) || !oyinToken}
              aria-busy={band && !javobHolat}
              onClick={() => javobYubor(true)}
              className={css.togriBtn}
            >
              <TgTasdiqIkon olcham={20} />
              <span>To‘g‘ri</span>
              <span className={css.kbdHint} aria-hidden="true">D / →</span>
            </button>
          </div>
        </>
      )}
    </div>
  )
}
