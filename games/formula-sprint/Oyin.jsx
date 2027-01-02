'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { ilovaFetch } from '@/lib/ilova-fetch'
import Ikon from '@/components/Ikon'
import {
  TgBellashuvIkon,
  TgChaqmoqIkon,
  TgStorisIkon,
  TgTojIkon,
  TgTopshiriqIkon,
} from '@/games/_sdk/TgIkonlar'
import { sprintComboMulti } from './savollar'
import css from './FormulaSprint.module.css'

const HARFLAR = ['A', 'B', 'C', 'D']
const TUR_NOMLARI = {
  nom: 'Formula → Nom',
  formula: 'Nom → Formula',
  oks: 'Oksidlanish',
  sinf: 'Modda sinfi',
}

export default function FormulaSprintOyin({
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
  const [qolganMs, setQolganMs] = useState(60_000)
  const [davomiylikMs, setDavomiylikMs] = useState(60_000)

  const [ball, setBall] = useState(0)
  const [combo, setCombo] = useState(0)
  const [tanlangan, setTanlangan] = useState(null) // { idx, togriIdx, togri, izoh }
  const [tekshirilmoqda, setTekshirilmoqda] = useState(false)
  const [natija, setNatija] = useState(null)
  const [chalNatija, setChalNatija] = useState(null)
  const [chalBand, setChalBand] = useState(false)
  const [storisBand, setStorisBand] = useState(false)

  const tugashMsRef = useRef(0)
  const yakunBandRef = useRef(false)
  const javobBandRef = useRef(false)
  const oyinTokenRef = useRef('')
  const keyingTimerRef = useRef(null)

  useEffect(() => {
    let faol = true
    ilovaFetch('/api/tg/oyin/formula-sprint', { cache: 'no-store', timeoutMs: 10_000 })
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (faol && json?.ok && json.rekord) setRekord(json.rekord)
      })
      .catch(() => {})
    if (challengeKod) {
      ilovaFetch(`/api/tg/bellashuv?kod=${encodeURIComponent(challengeKod)}`, { cache: 'no-store', timeoutMs: 10_000 })
        .then((r) => (r.ok ? r.json() : null))
        .then((json) => {
          if (faol && json?.ok && json.bellashuv) setChalInfo(json.bellashuv)
        })
        .catch(() => {})
    }
    return () => {
      faol = false
      if (keyingTimerRef.current) clearTimeout(keyingTimerRef.current)
    }
  }, [challengeKod])

  useEffect(() => {
    tg?.setClosingConfirmation?.(bosqich === 'oyin')
    return () => { tg?.setClosingConfirmation?.(false) }
  }, [bosqich, tg])

  const raundniYakunla = useCallback(async () => {
    if (yakunBandRef.current || !oyinTokenRef.current) return
    if (javobBandRef.current) {
      if (keyingTimerRef.current) clearTimeout(keyingTimerRef.current)
      keyingTimerRef.current = setTimeout(() => { raundniYakunla() }, 200)
      return
    }
    yakunBandRef.current = true
    if (keyingTimerRef.current) clearTimeout(keyingTimerRef.current)
    setYuklanmoqda(true)
    setXato('')
    try {
      const res = await ilovaFetch('/api/tg/oyin/formula-sprint', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'yakunla',
          oyinToken: oyinTokenRef.current,
        }),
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

  useEffect(() => {
    if (bosqich !== 'oyin') return undefined
    const id = setInterval(() => {
      const qol = Math.max(0, tugashMsRef.current - Date.now())
      setQolganMs(qol)
      if (qol <= 0) {
        clearInterval(id)
        raundniYakunla()
      }
    }, 100)
    return () => clearInterval(id)
  }, [bosqich, raundniYakunla])

  const boshla = async () => {
    if (yuklanmoqda) return
    sfx?.tugma?.()
    tg?.haptic?.tap?.()
    setYuklanmoqda(true)
    setXato('')
    yakunBandRef.current = false
    setNatija(null)
    setChalNatija(null)
    setTanlangan(null)
    setBall(0)
    setCombo(0)
    setIndeks(0)

    try {
      const res = await ilovaFetch('/api/tg/oyin/formula-sprint', {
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
        setXato(json?.error || 'Raundni boshlab bo‘lmadi')
        return
      }
      const muddat = json.davomiylikMs || 60_000
      oyinTokenRef.current = json.oyinToken
      setOyinToken(json.oyinToken)
      setSessiyaId(json.sessiyaId || '')
      setSavollar(Array.isArray(json.savollar) ? json.savollar : [])
      setDavomiylikMs(muddat)
      setQolganMs(muddat)
      tugashMsRef.current = Date.now() + muddat
      setBosqich('oyin')
    } catch {
      setXato('Aloqa xatosi. Qayta urinib ko‘ring.')
    } finally {
      setYuklanmoqda(false)
    }
  }

  const javobTanla = async (variantIdx) => {
    if (bosqich !== 'oyin' || tanlangan || tekshirilmoqda || javobBandRef.current || !oyinToken) return
    const savol = savollar[indeks]
    if (!savol) return
    javobBandRef.current = true
    setTekshirilmoqda(true)
    setXato('')

    try {
      const res = await ilovaFetch('/api/tg/oyin/formula-sprint', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'javob',
          oyinToken,
          idx: savol.idx,
          tanlov: variantIdx,
        }),
        timeoutMs: 10_000,
      })
      const json = await res.json().catch(() => null)
      if (!res.ok || !json?.ok) {
        javobBandRef.current = false
        setTekshirilmoqda(false)
        setXato(json?.error || 'Aloqa sekinlashdi — qayta bosing.')
        return
      }

      javobBandRef.current = false
      const eskiMulti = sprintComboMulti(combo)
      setTanlangan({
        idx: variantIdx,
        togriIdx: json.togriIdx,
        togri: Boolean(json.togri),
        izoh: json.izoh || '',
      })
      setBall(json.ball ?? ball)
      setCombo(json.combo ?? 0)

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

      keyingTimerRef.current = setTimeout(() => {
        setTanlangan(null)
        setTekshirilmoqda(false)
        if (indeks + 1 >= savollar.length || Date.now() >= tugashMsRef.current) {
          raundniYakunla()
        } else {
          setIndeks((i) => i + 1)
        }
      }, json.togri ? 420 : 880)
    } catch {
      javobBandRef.current = false
      setTekshirilmoqda(false)
      setXato('Internet uzildi — qayta urinib ko‘ring.')
    }
  }

  const bellashuvYarat = async () => {
    if (chalBand || !sessiyaId) return
    setChalBand(true)
    try {
      const res = await ilovaFetch('/api/tg/bellashuv', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ oyinSlug: 'formula-sprint', sessiyaId }),
        timeoutMs: 12_000,
      })
      const json = await res.json().catch(() => null)
      if (res.ok && json?.ok && json.bellashuv?.kod) {
        sfx?.mukofot?.()
        await tg?.shareDeepLink?.(
          `chal_${json.bellashuv.kod}`,
          `Formula Sprint’da ${natija?.ball ?? ball} ball to‘pladim! Aynan shu savollarda mendan o‘ta olasanmi?`,
          { tur: 'chal', oyinSlug: 'formula-sprint', chalKod: json.bellashuv.kod },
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
        oyinSlug: 'formula-sprint',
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

  // Klaviatura boshqaruvi (Kompyuter / Planshet: 1-4 yoki A-D, Enter)
  const boshlaRef = useRef(boshla)
  boshlaRef.current = boshla
  const javobRef = useRef(javobTanla)
  javobRef.current = javobTanla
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
      if (bosqich === 'oyin' && !tanlangan && !tekshirilmoqda) {
        const map = { '1': 0, a: 0, '2': 1, b: 1, '3': 2, c: 2, '4': 3, d: 3 }
        if (k in map) {
          e.preventDefault()
          javobRef.current?.(map[k])
        }
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [bosqich, tanlangan, tekshirilmoqda, yuklanmoqda])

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
              src={oyin?.muqova || '/ilova/arena/cover5.webp'}
              alt="Formula Sprint"
              width={108}
              height={108}
              className={css.emblemImg}
            />
          </div>
          <div>
            <h2 className={css.sarlavha}>Formula Sprint</h2>
            <p className={css.tavsif}>
              60 soniyada iloji boricha ko‘proq formula, valentlik va oksidlanish darajasini toping.
            </p>
          </div>
          <div className={css.statRow}>
            <div className={css.statBox}>
              <strong>{rekord.engYuqoriBall || 0}</strong>
              <span>Rekord</span>
            </div>
            <div className={css.statBox}>
              <strong>×{sprintComboMulti(rekord.maxCombo || 0)}</strong>
              <span>Max combo</span>
            </div>
            <div className={css.statBox}>
              <strong>{rekord.oynalganSoni || 0}</strong>
              <span>Raundlar</span>
            </div>
          </div>
          <div className={css.qoidalar}>
            <span className={css.qoidaPill}>
              <TgChaqmoqIkon olcham={14} /> ×2 / ×3 / ×5 combo
            </span>
            <span className={css.qoidaPill}>
              <TgTopshiriqIkon bajarildi olcham={14} /> 5+ to‘g‘ri = +1 LP
            </span>
          </div>
          {xato && <p role="alert" className={css.xatoMatn}>{xato}</p>}
          <button type="button" onClick={boshla} disabled={yuklanmoqda} className={css.asosiyBtn}>
            <Ikon nom="play" olcham={18} />
            {yuklanmoqda ? 'Tayyorlanmoqda…' : chalInfo?.oynashMumkinmi ? 'Bellashuvni boshlash' : 'Sprintni boshlash'}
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
            <TgTojIkon olcham={42} />
          </div>
          <div>
            <h2 className={css.sarlavha}>{natija?.ball ?? ball} ball</h2>
            <p className={css.tavsif}>
              {natija?.lpQoshildi > 0
                ? `+${natija.lpQoshildi} LP hisobingizga qo‘shildi`
                : natija?.limitgaYetdi
                  ? 'Bugungi takroriy LP chegarasiga yetdingiz'
                  : 'LP olish uchun kamida 5 ta to‘g‘ri javob bering'}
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
              <strong>×{sprintComboMulti(natija?.maxCombo ?? 0)}</strong>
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
  const soniya = Math.ceil(qolganMs / 1000)
  const foiz = Math.max(0, Math.min(100, (qolganMs / Math.max(1, davomiylikMs)) * 100))
  const xavf = soniya <= 10
  const multi = sprintComboMulti(combo)

  return (
    <div className={css.qobiq}>
      <div className={css.hud}>
        <div className={css.hudPill}>
          <TgTojIkon olcham={16} />
          <span>{ball}</span>
        </div>
        <div className={`${css.hudPill} ${css.hudCenter} ${xavf ? css.hudTimerXavf : ''}`}>
          <Ikon nom="vaqt" olcham={16} />
          <span>{soniya}s</span>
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
          <section className={css.savolKarta}>
            <div className={css.savolMeta}>
              <span>{TUR_NOMLARI[savol.tur] || 'Kimyo'}</span>
              <span>{indeks + 1} / {savollar.length}</span>
            </div>
            <h2 className={css.savolMatn}>{savol.savol}</h2>
          </section>

          <div className={css.variantlar}>
            {savol.variantlar.map((matn, idx) => {
              let qoshimcha = ''
              if (tanlangan) {
                if (idx === tanlangan.togriIdx) qoshimcha = css.variantTogri
                else if (idx === tanlangan.idx && !tanlangan.togri) qoshimcha = css.variantXato
              }
              return (
                <button
                  key={`${savol.id}-${idx}`}
                  type="button"
                  disabled={Boolean(tanlangan) || tekshirilmoqda}
                  aria-busy={tekshirilmoqda && !tanlangan}
                  onClick={() => javobTanla(idx)}
                  className={`${css.variant} ${qoshimcha}`}
                >
                  <span className={css.variantHarf}>{HARFLAR[idx]}</span>
                  <span style={{ flex: 1 }}>{matn}</span>
                  <span className={css.kbdHint} aria-hidden="true">{idx + 1}</span>
                </button>
              )
            })}
          </div>

          {xato && <p role="alert" className={css.xatoMatn}>{xato}</p>}

          {tanlangan?.izoh && (
            <div className={css.izohBox}>
              {tanlangan.izoh}
            </div>
          )}
        </>
      )}
    </div>
  )
}
