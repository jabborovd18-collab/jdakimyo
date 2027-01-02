'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import Image from 'next/image'
import Ikon from '@/components/Ikon'
import { ilovaFetch } from '@/lib/ilova-fetch'
import { OYIN_KATEGORIYALAR } from '@/games/registry'
import TgAvatar from '@/games/_sdk/TgAvatar'
import {
  TgBellashuvIkon,
  TgChaqmoqIkon,
  TgDostlarIkon,
  TgDostQoshIkon,
  TgEkranIkon,
  TgKalendarIkon,
  TgKolbaIkon,
  TgKozIkon,
  TgKubokIkon,
  TgLigaIkon,
  TgMedalIkon,
  TgNishonIkon,
  TgNusxaIkon,
  TgOlovIkon,
  TgOvozIkon,
  TgOyinIkon,
  TgProfilIkon,
  TgQidiruvIkon,
  TgQulfIkon,
  TgSovgaIkon,
  TgStorisIkon,
  TgTemaIkon,
  TgTojIkon,
  TgTopshiriqIkon,
  TgXatoIkon,
} from '@/games/_sdk/TgIkonlar'
import { useTgMiniApp } from './TgMiniAppProvider'
import css from './TgArena.module.css'

function qisqaIsm(ism = '') {
  const q = String(ism || '').trim().split(/\s+/).filter(Boolean)
  if (q.length <= 1) return q[0] || 'O‘quvchi'
  return `${q[0]} ${q[1][0]}.`
}

function mavsumQolganVaqt() {
  const now = new Date()
  const tashkentNow = new Date(now.getTime() + 5 * 3600_000)
  const y = tashkentNow.getUTCFullYear()
  const m = tashkentNow.getUTCMonth()
  const nextMonthUtc = Date.UTC(y, m + 1, 1, 0, 0, 0) - 5 * 3600_000
  const diff = Math.max(0, nextMonthUtc - now.getTime())
  const kun = Math.floor(diff / (24 * 3600_000))
  const soat = Math.floor((diff % (24 * 3600_000)) / 3600_000)
  return `${kun} kun ${soat} soat`
}

function haftaQolganVaqt() {
  const now = new Date()
  const tMs = now.getTime() + 5 * 3600_000
  const tDate = new Date(tMs)
  const y = tDate.getUTCFullYear()
  const m = tDate.getUTCMonth()
  const d = tDate.getUTCDate()
  const dushFarq = (tDate.getUTCDay() + 6) % 7
  const nextMonUtc = Date.UTC(y, m, d - dushFarq + 7, 0, 0, 0) - 5 * 3600_000
  const diff = Math.max(0, nextMonUtc - now.getTime())
  const kun = Math.floor(diff / (24 * 3600_000))
  const soat = Math.floor((diff % (24 * 3600_000)) / 3600_000)
  return `${kun} kun ${soat} soat`
}

function MiniProfilModal({ targetId, previewBegona = false, onYop, tg, sfx, dostlarYangila, onDostOzgardi }) {
  const [yuklanmoqda, setYuklanmoqda] = useState(true)
  const [xato, setXato] = useState('')
  const [profil, setProfil] = useState(null)
  const [dostBand, setDostBand] = useState(false)
  const [dostXato, setDostXato] = useState('')

  useEffect(() => {
    if (!targetId) return undefined
    let faol = true
    setYuklanmoqda(true)
    setXato('')
    setDostXato('')
    setProfil(null)
    const qs = previewBegona ? '?korinish=begona' : ''
    ilovaFetch(`/api/tg/profil/${encodeURIComponent(targetId)}${qs}`, { cache: 'no-store', timeoutMs: 10_000 })
      .then(async (r) => {
        const j = await r.json().catch(() => null)
        if (!faol) return
        if (!r.ok || !j?.ok) setXato(j?.error || 'Profilni ochib bo‘lmadi')
        else setProfil(j.profil)
      })
      .catch(() => { if (faol) setXato('Internet xatosi') })
      .finally(() => { if (faol) setYuklanmoqda(false) })
    return () => { faol = false }
  }, [targetId, previewBegona])

  const dostAmal = async (action) => {
    if (!profil || dostBand) return
    setDostBand(true)
    setDostXato('')
    sfx?.tugma()
    tg.haptic.select()
    try {
      const payload =
        action === 'yubor' || action === 'ochir'
          ? { action, targetUserId: profil.userId }
          : { action, sorovId: profil.dostSorovId }
      const res = await ilovaFetch('/api/tg/dostlar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        timeoutMs: 10_000,
      })
      const json = await res.json().catch(() => null)
      if (!res.ok || !json?.ok) {
        setDostXato(json?.error || 'Amal bajarilmadi')
        sfx?.xato()
        tg.haptic.error()
        return
      }
      dostlarYangila?.(json)
      setProfil((old) =>
        old
          ? {
              ...old,
              dostHolat: json.holat || old.dostHolat,
              dostSorovId: json.sorovId ?? null,
            }
          : old,
      )
      onDostOzgardi?.()
      if (action === 'qabul' || json.avtoQabul) {
        sfx?.mukofot()
        tg.haptic.success()
      } else {
        tg.haptic.tap()
      }
    } catch {
      setDostXato('Internet xatosi')
      sfx?.xato()
    } finally {
      setDostBand(false)
    }
  }

  useEffect(() => {
    if (!targetId) return undefined
    return tg.setBackButton(onYop)
  }, [targetId, tg, onYop])

  if (!targetId) return null

  const ligaKod = profil?.arenaProfil?.ligaKod || 'bronza'
  const r = profil?.rekordlar || {}
  const oyinSatrlar = [
    { nom: '2048', qiymat: r['2048'] ? `${r['2048']} ball` : '—' },
    { nom: 'Sprint', qiymat: r['formula-sprint'] ? `${r['formula-sprint']} ball` : '—' },
    { nom: 'Haqiqat', qiymat: r['kimyo-haqiqat'] ? `${r['kimyo-haqiqat']} ball` : '—' },
    { nom: 'Pazl', qiymat: r.pazl ? `${r.pazl} LP` : '—' },
    { nom: 'RedOX', qiymat: r.redox ? `${r.redox} LP` : '—' },
    { nom: 'Krossvord', qiymat: r.krossvord ? `${r.krossvord} LP` : '—' },
    { nom: 'Sirli element', qiymat: r['sirli-element'] ? `${r['sirli-element']} LP` : '—' },
  ]

  return (
    <div className={css.modalBackdrop} role="dialog" aria-modal="true" aria-label="O‘yinchi profili" onClick={onYop}>
      <div className={css.modalSheet} data-liga={ligaKod} onClick={(e) => e.stopPropagation()}>
        <div className={css.modalHead}>
          {profil ? (
            <TgAvatar src={profil.avatar} ism={profil.fullName} className={css.modalAvatar} />
          ) : (
            <div className={css.modalAvatar} style={{ opacity: 0.45 }} aria-hidden="true" />
          )}
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 18, fontWeight: 900, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {profil?.fullName || (yuklanmoqda ? 'Yuklanmoqda…' : 'O‘yinchi')}
            </div>
            {profil?.arenaProfil && (
              <div className={css.modalMetaPills}>
                <span className={css.metaPill}>
                  <TgLigaIkon kod={ligaKod} olcham={15} />
                  {profil.arenaProfil.ligaNomi}
                </span>
                {profil.umumiyOrin && (
                  <span className={css.metaPill}>#{profil.umumiyOrin} o‘rin</span>
                )}
              </div>
            )}
          </div>
          <button type="button" className={css.ikonBtn} aria-label="Yopish" onClick={onYop}>
            <TgXatoIkon olcham={18} />
          </button>
        </div>

        {yuklanmoqda ? (
          <p className={css.ligaIzoh} style={{ textAlign: 'center', padding: '18px 0' }}>Yuklanmoqda…</p>
        ) : xato ? (
          <p className={css.ligaIzoh} style={{ textAlign: 'center', padding: '18px 0' }}>{xato}</p>
        ) : profil?.yopiqKorinish ? (
          <div className={css.hiddenNote} style={{ flexDirection: 'column', padding: '20px 14px' }}>
            <TgQulfIkon yopiq olcham={26} className="text-[var(--tg-accent)]" />
            <strong style={{ color: 'var(--tg-text)', fontSize: 14 }}>Profil boshqalarga yopiq</strong>
            <span>{profil.sabab}</span>
          </div>
        ) : profil ? (
          <>
            {previewBegona && (
              <div className={css.seasonPill} style={{ width: '100%' }}>
                <TgKozIkon olcham={14} />
                <span>Boshqalar sizni aynan shunday ko‘radi</span>
              </div>
            )}
            {!previewBegona && profil.dostHolat && profil.dostHolat !== 'ozim' && profil.dostHolat !== 'bloklangan' && (
              <div style={{ display: 'grid', gap: 6 }}>
                <div className={css.modalFriendBar}>
                  {profil.dostHolat === 'yoq' && (
                    <button
                      type="button"
                      disabled={dostBand}
                      className={`${css.friendActionBtn} ${css.friendActionPrimary}`}
                      onClick={() => dostAmal('yubor')}
                    >
                      <TgDostQoshIkon olcham={17} />
                      {dostBand ? 'Yuborilmoqda…' : 'Do‘st qo‘shish'}
                    </button>
                  )}
                  {profil.dostHolat === 'yuborilgan' && (
                    <button
                      type="button"
                      disabled={dostBand}
                      className={css.friendActionBtn}
                      onClick={() => dostAmal('bekor')}
                    >
                      {dostBand ? 'Kuting…' : 'So‘rov yuborildi · Bekor qilish'}
                    </button>
                  )}
                  {profil.dostHolat === 'kelgan' && (
                    <>
                      <button
                        type="button"
                        disabled={dostBand}
                        className={`${css.friendActionBtn} ${css.friendActionPrimary}`}
                        onClick={() => dostAmal('qabul')}
                      >
                        Qabul qilish
                      </button>
                      <button
                        type="button"
                        disabled={dostBand}
                        className={`${css.friendActionBtn} ${css.friendActionDanger}`}
                        onClick={() => dostAmal('rad')}
                      >
                        Rad etish
                      </button>
                    </>
                  )}
                  {profil.dostHolat === 'dost' && (
                    <>
                      <button type="button" disabled className={`${css.friendActionBtn} ${css.questTagDone}`} style={{ opacity: 1 }}>
                        <TgDostlarIkon olcham={16} />
                        Do‘stingiz
                      </button>
                      <button
                        type="button"
                        disabled={dostBand}
                        className={`${css.friendActionBtn} ${css.friendActionDanger}`}
                        onClick={() => dostAmal('ochir')}
                      >
                        {dostBand ? '…' : 'O‘chirish'}
                      </button>
                    </>
                  )}
                </div>
                {dostXato && <span className={css.ligaIzoh} style={{ textAlign: 'center' }}>{dostXato}</span>}
              </div>
            )}
            <div className={css.modalStats}>
              <div className={css.modalStatBox}>
                <strong>{profil.arenaProfil?.jamiLp || 0}</strong>
                <span>Jami LP</span>
              </div>
              <div className={css.modalStatBox}>
                <strong>{profil.oyinlarYashirin ? '—' : `+${profil.haftalikLp || 0}`}</strong>
                <span>Haftalik</span>
              </div>
              <div className={css.modalStatBox}>
                <strong>
                  <TgOlovIkon faol={!profil.oyinlarYashirin && (profil.streak || 0) > 0} olcham={16} />
                  {profil.oyinlarYashirin ? '—' : (profil.streak || 0)}
                </strong>
                <span>{profil.oyinlarYashirin ? 'Yashirin' : `Olov (rek ${profil.engUzunStreak || 0})`}</span>
              </div>
            </div>

            {profil.oyinlarYashirin ? (
              <div className={css.hiddenNote}>
                <TgQulfIkon yopiq olcham={16} />
                <span>O‘yin rekordlari yashirilgan</span>
              </div>
            ) : (
              <div style={{ display: 'grid', gap: 7 }}>
                <div className={css.questHead}>
                  <span className={css.questTitle} style={{ fontSize: 13 }}>
                    <TgOyinIkon olcham={16} className="text-[var(--tg-accent)]" />
                    O‘yinlar natijalari
                  </span>
                  <span className={css.ligaIzoh}>{profil.jamiOyinSoni || 0} ta o‘yin</span>
                </div>
                <div className={css.profilOyinGrid}>
                  {oyinSatrlar.map((s) => (
                    <div key={s.nom} className={css.profilOyinChip}>
                      <span>{s.nom}</span>
                      <strong>{s.qiymat}</strong>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {profil.yutuqlarYashirin ? (
              <div className={css.hiddenNote}>
                <TgQulfIkon yopiq olcham={16} />
                <span>Yutuq nishonlari yashirilgan</span>
              </div>
            ) : (
              <div style={{ display: 'grid', gap: 7 }}>
                <div className={css.questHead}>
                  <span className={css.questTitle} style={{ fontSize: 13 }}>
                    <TgKubokIkon olcham={16} className="text-[var(--tg-accent)]" />
                    Yutuq nishonlari
                  </span>
                  <span className={css.questCount}>
                    {profil.yutuqlar?.length || 0} / {profil.jamiYutuqSoni || 6}
                  </span>
                </div>
                {profil.yutuqlar?.length > 0 ? (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                    {profil.yutuqlar.map((y) => (
                      <span
                        key={y.kod}
                        className={css.questTagDone}
                        style={{ display: 'inline-flex', alignItems: 'center', gap: 5, padding: '4px 9px', borderRadius: 999, fontSize: 11.5, fontWeight: 750, border: '1px solid rgba(52,245,197,0.4)' }}
                      >
                        <TgNishonIkon kod={y.kod} ochiq olcham={16} />
                        {y.nomi}
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className={css.ligaIzoh}>Hali yutuq nishoni ochilmagan.</p>
                )}
              </div>
            )}
          </>
        ) : null}
      </div>
    </div>
  )
}

function ReytingBolimi({ oyinlar, boshlangichReyting, dostlarSoni = 0, tg, sfx, onProfilOch, onDostQoshishgaOt }) {
  const [tanlanganOyin, setTanlanganOyin] = useState('umumiy')
  const [tur, setTur] = useState('jami') // jami | haftalik | mavsum
  const [doira, setDoira] = useState('barcha') // barcha | dostlar
  const [malumot, setMalumot] = useState(boshlangichReyting)
  const [yuklanmoqda, setYuklanmoqda] = useState(!boshlangichReyting)
  const reqSeqRef = useRef(0)
  const abortRef = useRef(null)
  const keshRef = useRef(new Map())

  const yukla = useCallback(async (oyinSlug, davr, scope) => {
    const kalit = `${oyinSlug}:${davr}:${scope}`
    const kesh = keshRef.current.get(kalit)
    if (kesh && Date.now() - kesh.vaqt < 30_000) {
      setMalumot(kesh.data)
      setYuklanmoqda(false)
      return
    }
    const seq = ++reqSeqRef.current
    if (abortRef.current) abortRef.current.abort()
    const ctrl = new AbortController()
    abortRef.current = ctrl
    setYuklanmoqda(true)
    try {
      const res = await ilovaFetch(
        `/api/tg/reyting?oyin=${encodeURIComponent(oyinSlug)}&tur=${encodeURIComponent(davr)}&doira=${encodeURIComponent(scope)}&limit=20`,
        { cache: 'no-store', timeoutMs: 12000, signal: ctrl.signal },
      )
      if (seq !== reqSeqRef.current) return
      if (res.ok) {
        const json = await res.json()
        if (seq === reqSeqRef.current && json?.ok) {
          keshRef.current.set(kalit, { vaqt: Date.now(), data: json })
          setMalumot(json)
        }
      }
    } catch {}
    if (seq === reqSeqRef.current) setYuklanmoqda(false)
  }, [])

  useEffect(() => {
    if (tanlanganOyin === 'umumiy' && tur === 'jami' && doira === 'barcha' && boshlangichReyting) {
      keshRef.current.set('umumiy:jami:barcha', { vaqt: Date.now(), data: boshlangichReyting })
      setMalumot(boshlangichReyting)
      setYuklanmoqda(false)
      return undefined
    }
    yukla(tanlanganOyin, tur, doira)
    return () => { abortRef.current?.abort() }
  }, [tanlanganOyin, tur, doira, boshlangichReyting, yukla])

  const birlik =
    malumot?.birlik ||
    (tanlanganOyin === '2048' ||
    oyinlar.find((o) => o.slug === tanlanganOyin)?.reytingTuri === 'ball'
      ? 'ball'
      : 'LP')
  const royxat = malumot?.royxat || []
  const top3 = royxat.slice(0, 3)
  const qolganlar = royxat.slice(3)
  const meningOrnim = malumot?.meningOrnim || null
  const tartib = [top3[1], top3[0], top3[2]]

  const profilBos = (item) => {
    if (!item?.user?.profilOchiq || !item?.user?.userId) return
    sfx.tugma()
    tg.haptic.select()
    onProfilOch(item.user.userId)
  }

  return (
    <div className="flex flex-col gap-3">
      <div className={css.scopeToggle} role="group" aria-label="Reyting doirasi">
        <button
          type="button"
          aria-pressed={doira === 'barcha'}
          onClick={() => { sfx.tugma(); tg.haptic.select(); setDoira('barcha') }}
        >
          <TgKubokIkon olcham={15} />
          Barcha
        </button>
        <button
          type="button"
          aria-pressed={doira === 'dostlar'}
          onClick={() => { sfx.tugma(); tg.haptic.select(); setDoira('dostlar') }}
        >
          <TgDostlarIkon olcham={15} />
          Do‘stlar{dostlarSoni > 0 ? ` (${dostlarSoni})` : ''}
        </button>
      </div>

      <div className={`${css.pillBar} no-scrollbar`} role="group" aria-label="Reyting o‘yini">
        <button
          type="button"
          className={css.pill}
          aria-pressed={tanlanganOyin === 'umumiy'}
          onClick={() => { sfx.tugma(); tg.haptic.select(); setTanlanganOyin('umumiy') }}
        >
          Umumiy LP
        </button>
        {oyinlar.map((o) => (
          <button
            key={o.slug}
            type="button"
            className={css.pill}
            aria-pressed={tanlanganOyin === o.slug}
            onClick={() => { sfx.tugma(); tg.haptic.select(); setTanlanganOyin(o.slug) }}
          >
            {o.qisqaNom || o.nomi}
          </button>
        ))}
      </div>

      <div className={css.turToggle3} role="group" aria-label="Reyting davri">
        <button
          type="button"
          aria-pressed={tur === 'jami'}
          onClick={() => { sfx.tugma(); tg.haptic.select(); setTur('jami') }}
        >
          Umumiy
        </button>
        <button
          type="button"
          aria-pressed={tur === 'haftalik'}
          onClick={() => { sfx.tugma(); tg.haptic.select(); setTur('haftalik') }}
        >
          Haftalik
        </button>
        <button
          type="button"
          aria-pressed={tur === 'mavsum'}
          onClick={() => { sfx.tugma(); tg.haptic.select(); setTur('mavsum') }}
        >
          Oylik
        </button>
      </div>

      {tur === 'haftalik' && (
        <div className={css.seasonPill}>
          <TgKalendarIkon olcham={14} />
          <span>Hafta yakunigacha: {haftaQolganVaqt()}</span>
        </div>
      )}

      {tur === 'mavsum' && (
        <div className={css.seasonPill}>
          <TgKalendarIkon olcham={14} />
          <span>Oy yakunigacha: {mavsumQolganVaqt()}</span>
        </div>
      )}

      {yuklanmoqda ? (
        <div className={css.ligaKarta} style={{ textAlign: 'center', padding: '28px 16px' }}>
          <span className={css.ligaIzoh}>Reyting yuklanmoqda…</span>
        </div>
      ) : doira === 'dostlar' && (malumot?.dostSoni ?? dostlarSoni) === 0 ? (
        <div className={css.ligaKarta} style={{ textAlign: 'center', padding: '24px 16px', justifyItems: 'center', gap: 10 }}>
          <TgDostlarIkon olcham={30} className="text-[var(--tg-accent)]" />
          <strong>Hali do‘stlaringiz yo‘q</strong>
          <span className={css.ligaIzoh}>Do‘stlaringizni qo‘shing va birga reytingda bellashing!</span>
          <button
            type="button"
            className={css.asosiyBtn}
            style={{ maxWidth: 220, minHeight: 44 }}
            onClick={() => { sfx.tugma(); tg.haptic.tap(); onDostQoshishgaOt?.() }}
          >
            <TgDostQoshIkon olcham={17} />
            Do‘st qo‘shish
          </button>
        </div>
      ) : royxat.length === 0 ? (
        <div className={css.ligaKarta} style={{ textAlign: 'center', padding: '28px 16px', justifyItems: 'center' }}>
          <TgKubokIkon olcham={30} className="text-[var(--tg-accent)]" />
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
                <button
                  key={`${item.user.userId || item.orin}-${orin}`}
                  type="button"
                  disabled={!item.user.profilOchiq || !item.user.userId}
                  onClick={() => profilBos(item)}
                  className={`${css.podiumUstun} ${orin === 1 ? css.podium1 : ''}`}
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3, fontSize: 12, fontWeight: 900 }}>
                    {orin === 1 ? <TgTojIkon olcham={20} /> : <TgMedalIkon orin={orin} olcham={18} />}
                  </span>
                  <TgAvatar src={item.user.avatar} ism={item.user.fullName} className={css.podiumAvatar} />
                  <span className={css.podiumIsm}>{qisqaIsm(item.user.fullName)}</span>
                  <span className={css.podiumBall}>
                    {item.ball} {birlik}
                  </span>
                </button>
              )
            })}
          </div>

          {qolganlar.length > 0 && (
            <div className={css.royxat}>
              {qolganlar.map((item) => (
                <button
                  key={`${item.user.userId || item.orin}-${item.orin}`}
                  type="button"
                  disabled={!item.user.profilOchiq || !item.user.userId}
                  onClick={() => profilBos(item)}
                  className={`${css.qator} ${css.qatorBtn} ${item.menmi ? css.qatorMen : ''}`}
                >
                  <span className={css.orin}>#{item.orin}</span>
                  <TgAvatar src={item.user.avatar} ism={item.user.fullName} className={css.qatorAvatar} />
                  <span className={css.qatorIsm}>{item.user.fullName}</span>
                  {tanlanganOyin === 'umumiy' && item.ligaKod && (
                    <TgLigaIkon kod={item.ligaKod} olcham={18} />
                  )}
                  <span className={css.qatorBall}>
                    {item.ball} {birlik}
                  </span>
                </button>
              ))}
            </div>
          )}
        </>
      )}

      {!yuklanmoqda && meningOrnim && (
        <div className={`${css.qator} ${css.qatorMen}`} style={{ marginTop: 2 }}>
          <span className={css.orin}>{meningOrnim.orin ? `#${meningOrnim.orin}` : '—'}</span>
          <TgAvatar src={meningOrnim.user?.avatar} ism={meningOrnim.user?.fullName} className={css.qatorAvatar} />
          <div style={{ flex: 1, minWidth: 0 }}>
            <div className={css.qatorIsm}>Siz ({meningOrnim.user?.fullName || 'O‘quvchi'})</div>
            {meningOrnim.adminEslatma ? (
              <div className={css.orinFarqBadge}>Admin umumiy jadvalga kirmaydi</div>
            ) : meningOrnim.orin === 1 ? (
              <div className={css.orinFarqBadge} style={{ color: 'var(--tg-accent)' }}>1-o‘rindasiz!</div>
            ) : meningOrnim.keyingiOrinFarq ? (
              <div className={css.orinFarqBadge}>
                Yuqoriga chiqish uchun +{meningOrnim.keyingiOrinFarq} {birlik}
              </div>
            ) : null}
          </div>
          <span className={css.qatorBall}>
            {meningOrnim.ball} {birlik}
          </span>
        </div>
      )}
    </div>
  )
}

const MAXFIYLIK_DARAJALAR = [
  { id: 'hamma', nom: 'Hamma' },
  { id: 'dostlar', nom: 'Do‘stlar' },
  { id: 'hech-kim', nom: 'Yopiq' },
]

const MAXFIYLIK_ELEMENTLAR = [
  {
    kalit: 'reyting',
    nom: 'Reytingda ko‘rinish',
    izohlar: {
      hamma: 'Ismingiz barcha o‘quvchilarga ko‘rinadi',
      dostlar: 'Faqat do‘stlaringiz ko‘radi, qolganlarga maxfiy',
      'hech-kim': 'Reytingda «Maxfiy o‘quvchi» bo‘lib ko‘rinasiz',
    },
  },
  {
    kalit: 'profil',
    nom: 'Profil oynasi',
    izohlar: {
      hamma: 'Istalgan o‘quvchi profilingizni ocha oladi',
      dostlar: 'Faqat do‘stlaringiz profilingizni ocha oladi',
      'hech-kim': 'Profilingiz boshqalardan to‘liq yopiq',
    },
  },
  {
    kalit: 'oyinNatijalar',
    nom: 'O‘yin rekordlari va olov',
    izohlar: {
      hamma: '7 ta o‘yin natijasi va olov hammaga ochiq',
      dostlar: 'Natijalar va olov faqat do‘stlaringizga ko‘rinadi',
      'hech-kim': 'Barcha natijalar va olov seriyasi yashirin',
    },
  },
  {
    kalit: 'yutuqlar',
    nom: 'Yutuq nishonlari',
    izohlar: {
      hamma: 'Ochilgan nishonlar hammaga ko‘rinadi',
      dostlar: 'Nishonlar faqat do‘stlaringizga ko‘rinadi',
      'hech-kim': 'Yutuq nishonlari ro‘yxati yashirin',
    },
  },
]

function ProfilBolimi({
  user,
  arenaProfil,
  boshlangichReyting,
  kunlik,
  yutuqlar,
  referal,
  bellashuvlar,
  dostlar,
  dostlarYangila,
  maxfiylik,
  maxfiylikYangila,
  yangila,
  tg,
  sfx,
  onPreviewOch,
  onProfilOch,
}) {
  const [nusxalandi, setNusxalandi] = useState(false)
  const [saqlashHolat, setSaqlashHolat] = useState('')
  const [bandKalit, setBandKalit] = useState('')
  const [qidiruv, setQidiruv] = useState('')
  const [qidiruvNatija, setQidiruvNatija] = useState([])
  const [qidirmoqda, setQidirmoqda] = useState(false)
  const [dostBandId, setDostBandId] = useState('')
  const [dostXato, setDostXato] = useState('')
  const [ulashishBand, setUlashishBand] = useState(false)
  const [storisBand, setStorisBand] = useState(false)
  const [storisXato, setStorisXato] = useState('')
  const botNom = (process.env.NEXT_PUBLIC_TELEGRAM_BOT_USERNAME || 'jdakimyouzbot').replace(/^@/, '')
  const refHavola = referal?.refKod ? `https://t.me/${botNom}?start=ref_${referal.refKod}` : `https://t.me/${botNom}`

  const joriyMaxf = maxfiylik || {
    reyting: 'hamma',
    profil: 'hamma',
    oyinNatijalar: 'hamma',
    yutuqlar: 'hamma',
  }

  useEffect(() => {
    const q = qidiruv.trim()
    if (q.length < 2) {
      setQidiruvNatija([])
      setQidirmoqda(false)
      return undefined
    }
    let faol = true
    const timer = setTimeout(async () => {
      setQidirmoqda(true)
      try {
        const res = await ilovaFetch(`/api/tg/dostlar?q=${encodeURIComponent(q)}`, { cache: 'no-store', timeoutMs: 10_000 })
        const json = await res.json().catch(() => null)
        if (!faol) return
        if (res.ok && json?.ok) setQidiruvNatija(Array.isArray(json.natijalar) ? json.natijalar : [])
      } catch {}
      if (faol) setQidirmoqda(false)
    }, 350)
    return () => {
      faol = false
      clearTimeout(timer)
    }
  }, [qidiruv])

  const dostAmal = async (action, params, bandKalitNomi) => {
    if (dostBandId) return
    setDostBandId(bandKalitNomi)
    setDostXato('')
    sfx.tugma()
    tg.haptic.select()
    try {
      const res = await ilovaFetch('/api/tg/dostlar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, ...params }),
        timeoutMs: 10_000,
      })
      const json = await res.json().catch(() => null)
      if (!res.ok || !json?.ok) {
        setDostXato(json?.error || 'Amal bajarilmadi')
        sfx.xato()
        tg.haptic.error()
        return
      }
      dostlarYangila(json)
      if (params.targetUserId) {
        setQidiruvNatija((prev) =>
          prev.map((item) =>
            item.userId === params.targetUserId
              ? { ...item, dostHolat: json.holat || item.dostHolat, sorovId: json.sorovId ?? null }
              : item,
          ),
        )
      }
      if (params.sorovId) {
        setQidiruvNatija((prev) =>
          prev.map((item) =>
            item.sorovId === params.sorovId
              ? { ...item, dostHolat: json.holat || 'yoq', sorovId: null }
              : item,
          ),
        )
      }
      if (action === 'qabul' || json.avtoQabul) {
        sfx.mukofot()
        tg.haptic.success()
      } else {
        tg.haptic.tap()
      }
    } catch {
      setDostXato('Internet xatosi')
      sfx.xato()
    } finally {
      setDostBandId('')
    }
  }

  const maxfiylikTanla = async (kalit, yangiQiymat) => {
    if (bandKalit) return
    const eskiQiymat = joriyMaxf[kalit] || 'hamma'
    if (eskiQiymat === yangiQiymat) return
    sfx.tugma()
    tg.haptic.select()
    const oldingi = { ...joriyMaxf }
    const optimistik = { ...joriyMaxf, [kalit]: yangiQiymat }
    maxfiylikYangila(optimistik)
    setBandKalit(kalit)
    setSaqlashHolat('Saqlanmoqda…')
    try {
      const res = await ilovaFetch('/api/tg/maxfiylik', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ [kalit]: yangiQiymat }),
        timeoutMs: 10_000,
      })
      const json = await res.json().catch(() => null)
      if (!res.ok || !json?.ok) {
        maxfiylikYangila(oldingi)
        setSaqlashHolat('Saqlab bo‘lmadi')
        sfx.xato()
        return
      }
      if (json.sozlama) maxfiylikYangila(json.sozlama)
      setSaqlashHolat('Saqlandi')
      if (kalit === 'reyting' || kalit === 'profil') yangila()
      setTimeout(() => setSaqlashHolat(''), 2000)
    } catch {
      maxfiylikYangila(oldingi)
      setSaqlashHolat('Internet xatosi')
      sfx.xato()
    } finally {
      setBandKalit('')
    }
  }

  const nusxala = async () => {
    sfx.tugma()
    tg.haptic.tap()
    try {
      await navigator.clipboard.writeText(refHavola)
      setNusxalandi(true)
      setTimeout(() => setNusxalandi(false), 2200)
    } catch {}
  }

  const streak = kunlik?.streak || { joriy: 0, engUzun: 0, haftalikQadam: 0 }
  const ochiqSoni = (yutuqlar || []).filter((y) => y.ochiq).length
  const jamiYutuq = (yutuqlar || []).length || 6
  const ligaKod = arenaProfil?.ligaKod || 'bronza'
  const ligaNomi = arenaProfil?.ligaNomi || 'Bronza'
  const jamiLp = arenaProfil?.jamiLp ?? 0
  const meningOrin = boshlangichReyting?.meningOrnim?.orin || null

  return (
    <div className="flex flex-col gap-3">
      {/* Shaxsiy Profil Hero */}
      <section className={css.profilHero} data-liga={ligaKod} aria-label="Mening profilim">
        <div className={css.profilHeroTop}>
          <TgAvatar src={user?.avatar} ism={user?.fullName} className={css.profilHeroAvatar} />
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 18, fontWeight: 900, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {user?.fullName || 'O‘quvchi'}
            </div>
            <div className={css.modalMetaPills}>
              <span className={css.metaPill}>
                <TgLigaIkon kod={ligaKod} olcham={15} />
                {ligaNomi}
              </span>
              {user?.username && (
                <span className={css.ligaIzoh} style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  @{user.username}
                </span>
              )}
            </div>
          </div>
        </div>

        <div className={css.profilKpiGrid}>
          <div className={css.refBox}>
            <strong>{jamiLp}</strong>
            <span>Jami LP</span>
          </div>
          <div className={css.refBox}>
            <strong>{meningOrin ? `#${meningOrin}` : '—'}</strong>
            <span>O‘rin</span>
          </div>
          <div className={css.refBox}>
            <strong>{ochiqSoni}/{jamiYutuq}</strong>
            <span>Yutuqlar</span>
          </div>
        </div>

        <div style={{ display: 'grid', gap: 8 }}>
          {user?.userId && (
            <button
              type="button"
              className={css.previewBtn}
              onClick={() => { sfx.tugma(); tg.haptic.select(); onPreviewOch(user.userId) }}
            >
              <TgKozIkon olcham={16} className="text-[var(--tg-accent)]" />
              Boshqalarga qanday ko‘rinadi
            </button>
          )}
          <button
            type="button"
            disabled={storisBand}
            className={css.previewBtn}
            onClick={async () => {
              if (storisBand) return
              setStorisBand(true)
              setStorisXato('')
              try {
                sfx.tugma()
                tg.haptic.tap()
                const res = await tg.shareToStory?.({ tur: 'profil' })
                if (res?.izoh) {
                  setStorisXato(res.izoh)
                  setTimeout(() => setStorisXato(''), 5500)
                } else if (res && !res.ok && !res.band) {
                  setStorisXato(res.error || 'Storis tayyorlanmadi')
                  setTimeout(() => setStorisXato(''), 3000)
                }
              } finally {
                setStorisBand(false)
              }
            }}
          >
            <TgStorisIkon olcham={16} className="text-[var(--tg-accent)]" />
            {storisBand ? 'Tayyorlanmoqda…' : 'Natijamni storisga joylash'}
          </button>
          {storisXato && (
            <p role="alert" className={css.ligaIzoh} style={{ textAlign: 'center', color: '#fb7185' }}>
              {storisXato}
            </p>
          )}
        </div>
      </section>

      {/* Do‘stlar */}
      <section className={css.kartaBase} aria-label="Do‘stlar">
        <div className={css.questHead}>
          <span className={css.questTitle}>
            <TgDostlarIkon olcham={18} className="text-[var(--tg-accent)]" />
            Do‘stlar
          </span>
          <span className={css.questCount}>{dostlar?.dostlar?.length || 0}</span>
        </div>

        {/* Kelgan so‘rovlar */}
        {dostlar?.kelganSorovlar?.length > 0 && (
          <div className={css.friendList}>
            <span className={css.friendSubLabel}>Kelgan so‘rovlar ({dostlar.kelganSorovlar.length})</span>
            {dostlar.kelganSorovlar.map((s) => (
              <div key={s.sorovId} className={`${css.friendRow} ${css.friendRowHighlight}`}>
                <TgAvatar src={s.avatar} ism={s.fullName} className={css.friendAvatar} />
                <div className={css.friendInfo}>
                  <span className={css.friendName}>{s.fullName}</span>
                  <span className={css.friendMeta}>
                    <TgLigaIkon kod={s.ligaKod} olcham={14} />
                    {s.jamiLp} LP
                  </span>
                </div>
                <div className={css.friendActions}>
                  <button
                    type="button"
                    disabled={Boolean(dostBandId)}
                    className={`${css.friendActionBtn} ${css.friendActionPrimary}`}
                    onClick={() => dostAmal('qabul', { sorovId: s.sorovId }, `acc:${s.sorovId}`)}
                  >
                    Qabul
                  </button>
                  <button
                    type="button"
                    disabled={Boolean(dostBandId)}
                    className={`${css.friendActionBtn} ${css.friendActionDanger}`}
                    aria-label="Rad etish"
                    onClick={() => dostAmal('rad', { sorovId: s.sorovId }, `rej:${s.sorovId}`)}
                  >
                    <TgXatoIkon olcham={15} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Qidiruv */}
        <div className={css.friendSearchRow}>
          <TgQidiruvIkon olcham={17} className="text-[var(--tg-muted)] shrink-0" />
          <input
            type="search"
            value={qidiruv}
            onChange={(e) => setQidiruv(e.target.value)}
            placeholder="Ism, @username yoki ID…"
            aria-label="Do‘st qidirish"
            className={css.friendInput}
          />
          {qidiruv && (
            <button
              type="button"
              aria-label="Tozalash"
              onClick={() => { setQidiruv(''); setQidiruvNatija([]) }}
              style={{ color: 'var(--tg-muted)', padding: 4 }}
            >
              <TgXatoIkon olcham={15} />
            </button>
          )}
        </div>

        {dostXato && <span className={css.ligaIzoh} style={{ color: '#fb7185' }}>{dostXato}</span>}

        {qidiruv.trim().length >= 2 && (
          <div className={css.friendList}>
            {qidirmoqda ? (
              <span className={css.ligaIzoh}>Qidirilmoqda…</span>
            ) : qidiruvNatija.length === 0 ? (
              <span className={css.ligaIzoh}>Mos o‘quvchi topilmadi.</span>
            ) : (
              qidiruvNatija.map((u) => (
                <div key={u.userId} className={css.friendRow}>
                  <button
                    type="button"
                    className={css.friendInfoBtn}
                    onClick={() => { sfx.tugma(); tg.haptic.select(); onProfilOch?.(u.userId) }}
                  >
                    <TgAvatar src={u.avatar} ism={u.fullName} className={css.friendAvatar} />
                    <div className={css.friendInfo}>
                      <span className={css.friendName}>{u.fullName}</span>
                      <span className={css.friendMeta}>
                        <TgLigaIkon kod={u.ligaKod} olcham={14} />
                        {u.jamiLp} LP{u.username ? ` · @${u.username}` : ''}
                      </span>
                    </div>
                  </button>
                  <div className={css.friendActions}>
                    {u.dostHolat === 'dost' ? (
                      <span className={`${css.questTag} ${css.questTagDone}`}>Do‘st</span>
                    ) : u.dostHolat === 'yuborilgan' ? (
                      <span className={css.questTag}>Kutilmoqda</span>
                    ) : u.dostHolat === 'kelgan' && u.sorovId ? (
                      <button
                        type="button"
                        disabled={Boolean(dostBandId)}
                        className={`${css.friendActionBtn} ${css.friendActionPrimary}`}
                        onClick={() => dostAmal('qabul', { sorovId: u.sorovId }, `qacc:${u.userId}`)}
                      >
                        Qabul
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={Boolean(dostBandId)}
                        className={`${css.friendActionBtn} ${css.friendActionPrimary}`}
                        onClick={() => dostAmal('yubor', { targetUserId: u.userId }, `add:${u.userId}`)}
                      >
                        <TgDostQoshIkon olcham={15} />
                        Qo‘shish
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* Do‘stlar ro‘yxati */}
        {dostlar?.dostlar?.length > 0 ? (
          <div className={css.friendList}>
            {dostlar.dostlar.map((d) => (
              <div key={d.userId} className={css.friendRow}>
                <button
                  type="button"
                  className={css.friendInfoBtn}
                  onClick={() => { sfx.tugma(); tg.haptic.select(); onProfilOch?.(d.userId) }}
                >
                  <TgAvatar src={d.avatar} ism={d.fullName} className={css.friendAvatar} />
                  <div className={css.friendInfo}>
                    <span className={css.friendName}>{d.fullName}</span>
                    <span className={css.friendMeta}>
                      <TgLigaIkon kod={d.ligaKod} olcham={14} />
                      {d.ligaNomi}{d.streak > 0 ? ` · ${d.streak}k olov` : ''}
                    </span>
                  </div>
                </button>
                <span className={css.qatorBall}>{d.jamiLp} LP</span>
              </div>
            ))}
          </div>
        ) : (
          <p className={css.ligaIzoh}>
            Hali do‘stlaringiz yo‘q. Yuqoridan ism yoki ID bo‘yicha qidirib qo‘shing.
          </p>
        )}

        {/* Yuborilgan so‘rovlar */}
        {dostlar?.yuborilganSorovlar?.length > 0 && (
          <div className={css.friendList}>
            <span className={css.friendSubLabel}>Yuborilgan so‘rovlar ({dostlar.yuborilganSorovlar.length})</span>
            {dostlar.yuborilganSorovlar.map((s) => (
              <div key={s.sorovId} className={css.friendRow}>
                <TgAvatar src={s.avatar} ism={s.fullName} className={css.friendAvatar} />
                <div className={css.friendInfo}>
                  <span className={css.friendName}>{s.fullName}</span>
                  <span className={css.friendMeta}>Javob kutilmoqda</span>
                </div>
                <button
                  type="button"
                  disabled={Boolean(dostBandId)}
                  className={css.friendActionBtn}
                  onClick={() => dostAmal('bekor', { sorovId: s.sorovId }, `can:${s.sorovId}`)}
                >
                  Bekor
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Maxfiylik sozlamalari (3 daraja: Hamma | Do‘stlar | Yopiq) */}
      <section className={css.kartaBase} aria-label="Maxfiylik sozlamalari">
        <div className={css.questHead}>
          <span className={css.questTitle}>
            <TgQulfIkon yopiq={Object.values(joriyMaxf).some((v) => v !== 'hamma')} olcham={18} className="text-[var(--tg-accent)]" />
            Maxfiylik sozlamalari
          </span>
          <span className={css.ligaIzoh}>{saqlashHolat || '3 daraja'}</span>
        </div>
        <div className={css.privacyList}>
          {MAXFIYLIK_ELEMENTLAR.map((el) => {
            const tanlov = joriyMaxf[el.kalit] || 'hamma'
            return (
              <div key={el.kalit} className={css.privacyRowCol}>
                <div className={css.privacyText}>
                  <strong>{el.nom}</strong>
                  <span>{el.izohlar[tanlov] || el.izohlar.hamma}</span>
                </div>
                <div className={css.privacySeg} role="group" aria-label={el.nom}>
                  {MAXFIYLIK_DARAJALAR.map((d) => (
                    <button
                      key={d.id}
                      type="button"
                      aria-pressed={tanlov === d.id}
                      disabled={Boolean(bandKalit)}
                      onClick={() => maxfiylikTanla(el.kalit, d.id)}
                      className={css.privacySegBtn}
                    >
                      {d.nom}
                    </button>
                  ))}
                </div>
              </div>
            )
          })}
        </div>
      </section>

      {/* 7-kunlik Streak */}
      <section className={css.kartaBase} aria-label="Kunlik olov zanjiri">
        <div className={css.questHead}>
          <span className={css.questTitle}>
            <TgOlovIkon faol={streak.joriy > 0} olcham={19} />
            {streak.joriy} kunlik olov
          </span>
          <span className={css.ligaIzoh}>Rekord: {streak.engUzun} kun</span>
        </div>
        <div className={css.streakGrid}>
          {[1, 2, 3, 4, 5, 6, 7].map((kun) => {
            const bajarildi = kun <= streak.haftalikQadam
            return (
              <div key={kun} className={`${css.streakDay} ${bajarildi ? css.streakDayDone : ''}`}>
                {kun === 7 ? <TgSovgaIkon olcham={18} /> : <TgOlovIkon faol={bajarildi} olcham={17} />}
                <span>{kun === 7 ? '+5' : `${kun}k`}</span>
              </div>
            )
          })}
        </div>
      </section>

      {/* Halol Referal */}
      <section className={css.kartaBase} aria-label="Do‘stni taklif qilish">
        <div className={css.questHead}>
          <span className={css.questTitle}>
            <TgDostlarIkon olcham={19} className="text-[var(--tg-accent)]" />
            Do‘stni taklif qilish
          </span>
          <span className={css.questCount}>+{referal?.bonusLp || 3} LP</span>
        </div>
        <p className={css.ligaIzoh} style={{ lineHeight: 1.4 }}>
          Yangi do‘stingiz 1 ta o‘yinni yakunlasa, ikkalangizga ham +{referal?.bonusLp || 3} LP beriladi.
        </p>
        <div className={css.refStats}>
          <div className={css.refBox}>
            <strong>{referal?.tasdiqlanganSoni || 0}</strong>
            <span>Tasdiqlangan</span>
          </div>
          <div className={css.refBox}>
            <strong>{referal?.kutilayotganSoni || 0}</strong>
            <span>Kutilmoqda</span>
          </div>
          <div className={css.refBox}>
            <strong>+{referal?.jamiBonusLp || 0}</strong>
            <span>Bonus LP</span>
          </div>
        </div>
        <div className={css.refBtnRow}>
          <button
            type="button"
            disabled={ulashishBand}
            className={css.asosiyBtn}
            onClick={async () => {
              if (ulashishBand) return
              setUlashishBand(true)
              try {
                sfx.tugma()
                tg.haptic.tap()
                await tg.shareDeepLink(
                  `ref_${referal?.refKod || user?.userId || ''}`,
                  'JDA Kimyo o‘yinlar arenasiga kir! Birinchi o‘yiningni yakunla va ikkalamiz +3 LP olaylik.',
                  { tur: 'ref' },
                )
              } finally {
                setUlashishBand(false)
              }
            }}
          >
            <Ikon nom="ulashish" olcham={17} />
            {ulashishBand ? 'Tayyorlanmoqda…' : 'Taklif yuborish'}
          </button>
          <button type="button" onClick={nusxala} className={css.nusxaBtn} aria-label="Havolani nusxalash">
            <TgNusxaIkon nusxalandi={nusxalandi} olcham={17} />
          </button>
        </div>
      </section>

      {/* Oxirgi bellashuvlar */}
      {bellashuvlar?.length > 0 && (
        <section className={css.kartaBase} aria-label="Oxirgi bellashuvlar">
          <div className={css.questHead}>
            <span className={css.questTitle}>
              <TgBellashuvIkon olcham={18} className="text-[var(--tg-accent)]" />
              Oxirgi bellashuvlar
            </span>
            <span className={css.questCount}>{bellashuvlar.length}</span>
          </div>
          <div className={css.questList}>
            {bellashuvlar.map((b) => {
              const oyinNom = b.oyinSlug === 'kimyo-haqiqat' ? 'Kimyo Haqiqat' : 'Formula Sprint'
              const meningBall = b.ozimnikimi ? b.yaratuvchiBall : (b.raqibBall ?? 0)
              const raqibObj = b.ozimnikimi ? b.raqib : b.yaratuvchi
              const raqibBall = b.ozimnikimi ? b.raqibBall : b.yaratuvchiBall
              const badgeClass =
                b.meningNatijam === 'galaba'
                  ? css.chalBadgeWin
                  : b.meningNatijam === 'maglubiyat'
                    ? css.chalBadgeLose
                    : ''
              const holatMatn =
                b.meningNatijam === 'galaba'
                  ? 'G‘alaba'
                  : b.meningNatijam === 'maglubiyat'
                    ? 'Mag‘lubiyat'
                    : b.meningNatijam === 'durrang'
                      ? 'Durrang'
                      : b.holat === 'muddati_otdi'
                        ? 'Muddati o‘tdi'
                        : 'Kutilmoqda'
              return (
                <div key={b.kod} className={css.chalItem}>
                  <div style={{ minWidth: 0 }}>
                    <div className={css.questName}>{oyinNom}</div>
                    <div className={css.ligaIzoh}>
                      {raqibObj
                        ? `${meningBall} — ${raqibBall} (${qisqaIsm(raqibObj.fullName)})`
                        : `${meningBall} ball · Raqib kutilmoqda`}
                    </div>
                  </div>
                  <span className={`${css.chalBadge} ${badgeClass}`}>{holatMatn}</span>
                </div>
              )
            })}
          </div>
        </section>
      )}

      {/* Yutuq nishonlari */}
      <section className={css.kartaBase} aria-label="Yutuq nishonlari">
        <div className={css.questHead}>
          <span className={css.questTitle}>
            <TgKubokIkon olcham={18} className="text-[var(--tg-accent)]" />
            Yutuq nishonlari
          </span>
          <span className={css.questCount}>{ochiqSoni} / {jamiYutuq}</span>
        </div>
        <div className={css.achGrid}>
          {(yutuqlar || []).map((y) => {
            const foiz = Math.max(0, Math.min(100, Math.round((y.joriy / Math.max(1, y.maqsad)) * 100)))
            return (
              <div key={y.kod} className={`${css.achCard} ${y.ochiq ? css.achCardOpen : ''}`}>
                <div className={css.achTop}>
                  <TgNishonIkon kod={y.kod} ochiq={y.ochiq} olcham={34} />
                  <div style={{ minWidth: 0 }}>
                    <div className={css.achName}>{y.nomi}</div>
                    <div className={css.achSub}>{y.izoh}</div>
                  </div>
                </div>
                <div className={css.progressTrack} aria-hidden="true">
                  <div className={css.progressFill} style={{ width: `${foiz}%` }} />
                </div>
              </div>
            )
          })}
        </div>
      </section>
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
    kunlik,
    yutuqlar,
    referal,
    bellashuvlar,
    dostlar,
    maxfiylik,
    onlayn,
    faolTab,
    setFaolTab,
    tema,
    temaAlmashtir,
    qaytaUrin,
    yangila,
    profilYangila,
    kunlikYangila,
    maxfiylikYangila,
    dostlarYangila,
    tg,
    sfx,
  } = useTgMiniApp()
  const [kategoriya, setKategoriya] = useState('hammasi')
  const [claimBand, setClaimBand] = useState('')
  const [hubUlashishBand, setHubUlashishBand] = useState(false)
  const [hubStorisBand, setHubStorisBand] = useState(false)
  const [hubXato, setHubXato] = useState('')
  const [modalState, setModalState] = useState({ id: '', previewBegona: false })
  const modalUserId = modalState.id

  useEffect(() => {
    if (holat !== 'tayyor' || modalUserId) return undefined
    if (faolTab !== 'oyinlar') {
      return tg.setBackButton(() => {
        sfx.tugma()
        setFaolTab('oyinlar')
      })
    }
    return tg.setBackButton(null)
  }, [holat, faolTab, modalUserId, tg, sfx, setFaolTab])

  const korsatiladiganOyinlar = useMemo(() => {
    if (kategoriya === 'hammasi') return oyinlar
    return oyinlar.filter((o) => o.kategoriya === kategoriya)
  }, [oyinlar, kategoriya])

  const topshiriqOlish = async (topshiriqId) => {
    if (claimBand) return
    setClaimBand(topshiriqId)
    try {
      const res = await ilovaFetch('/api/tg/quest', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ topshiriqId }),
        timeoutMs: 12_000,
      })
      const json = await res.json().catch(() => null)
      if (res.ok && json?.ok) {
        if (json.arenaProfil) profilYangila(json.arenaProfil)
        if (json.kunlik) kunlikYangila(json.kunlik)
        sfx.mukofot()
        tg.haptic.success()
      } else {
        sfx.xato()
        tg.haptic.error()
      }
    } catch {
      sfx.xato()
    } finally {
      setClaimBand('')
    }
  }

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
  const ligaKod = arenaProfil?.ligaKod || 'bronza'
  const ligaNomi = arenaProfil?.ligaNomi || 'Bronza'
  const keyingiNomi = arenaProfil?.keyingiLigaNomi
  const keyingiGacha = arenaProfil?.keyingiLigagacha ?? 0
  const progressFoiz = keyingiNomi
    ? Math.max(4, Math.min(100, Math.round((jamiLp / Math.max(1, jamiLp + keyingiGacha)) * 100)))
    : 100
  const streakJoriy = kunlik?.streak?.joriy || 0

  return (
    <main className={css.sahifa}>
      {!onlayn && (
        <div className={css.offlineBar} role="status">
          <span>Internet aloqasi uzilgan</span>
          <button type="button" onClick={yangila} style={{ textDecoration: 'underline', fontWeight: 850 }}>
            Yangilash
          </button>
        </div>
      )}

      <header className={css.header}>
        <button
          type="button"
          className={css.profil}
          onClick={() => { sfx.tugma(); tg.haptic.select(); setFaolTab('profil') }}
        >
          <TgAvatar src={user?.avatar} ism={user?.fullName} className={css.avatar} />
          <div className={css.ismBlok}>
            <div className={css.ism}>{user?.fullName || 'O‘quvchi'}</div>
            <div className={css.ligaSatr}>
              {jamiLp} LP · {ligaNomi}
            </div>
          </div>
        </button>

        <div className={css.headerActions}>
          <button
            type="button"
            className={`${css.streakChip} ${streakJoriy > 0 ? css.streakChipFaol : ''}`}
            aria-label={`Olov seriyasi: ${streakJoriy} kun`}
            onClick={() => { sfx.tugma(); tg.haptic.select(); setFaolTab('profil') }}
          >
            <TgOlovIkon faol={streakJoriy > 0} olcham={17} />
            <span>{streakJoriy}</span>
          </button>
          <button
            type="button"
            className={css.ikonBtn}
            aria-label={sfx.yoqiq ? 'Ovozni o‘chirish' : 'Ovozni yoqish'}
            onClick={() => { sfx.almashtir(); tg.haptic.select() }}
          >
            <TgOvozIkon yoqiq={sfx.yoqiq} olcham={18} />
          </button>
          {tg.canFullscreen && !['ios', 'android'].includes(String(tg.platform || '').toLowerCase()) && (
            <button
              type="button"
              className={css.ikonBtn}
              aria-label={tg.isFullscreen ? 'Kichik oynaga qaytish' : 'To‘liq ekran'}
              onClick={() => { sfx.tugma(); tg.toggleFullscreen?.() }}
            >
              <TgEkranIkon toliq={tg.isFullscreen} olcham={18} />
            </button>
          )}
          <button
            type="button"
            className={css.ikonBtn}
            aria-label={tema === 'light' ? 'Tungi rejim' : 'Yorug‘ rejim'}
            onClick={temaAlmashtir}
          >
            <TgTemaIkon yorug={tema === 'light'} olcham={18} />
          </button>
        </div>
      </header>

      {faolTab !== 'profil' && (
        <section className={css.ligaKarta} aria-label="Liga jarayoni">
          <div className={css.ligaTop}>
            <span className={css.ligaRow}>
              <TgLigaIkon kod={ligaKod} olcham={24} />
              <span>
                <strong>{jamiLp}</strong> LP · {ligaNomi}
              </span>
            </span>
            <span className={css.ligaIzoh}>
              {keyingiNomi ? `${keyingiNomi}gacha ${keyingiGacha} LP` : 'Eng yuqori liga'}
            </span>
          </div>
          <div className={css.progressTrack} aria-hidden="true">
            <div className={css.progressFill} style={{ width: `${progressFoiz}%` }} />
          </div>
        </section>
      )}

      {faolTab === 'oyinlar' ? (
        <>
          {kunlik?.topshiriqlar?.length > 0 && (
            <section className={css.kartaBase} aria-label="Kunlik topshiriqlar">
              <div className={css.questHead}>
                <span className={css.questTitle}>
                  <TgChaqmoqIkon olcham={17} className="text-[var(--tg-accent)]" />
                  Kunlik topshiriqlar
                </span>
                <span className={css.questCount}>
                  {kunlik.bajarilganSoni}/{kunlik.topshiriqlar.length}
                </span>
              </div>
              <div className={css.questList}>
                {kunlik.topshiriqlar.map((t) => {
                  const p = Math.max(0, Math.min(100, Math.round((t.joriy / Math.max(1, t.maqsad)) * 100)))
                  return (
                    <div key={t.id} className={css.questItem}>
                      <div className={css.questIkonWrap}>
                        <TgTopshiriqIkon tur={t.id} bajarildi={t.bajarildi} olcham={18} />
                      </div>
                      <div className={css.questBody}>
                        <div className={css.questName}>{t.sarlavha}</div>
                        <div className={css.questSub}>
                          <span>{t.izoh}</span>
                          <span>{t.joriy}/{t.maqsad}</span>
                        </div>
                        <div className={css.progressTrack} style={{ height: 5 }} aria-hidden="true">
                          <div className={css.progressFill} style={{ width: `${p}%` }} />
                        </div>
                      </div>
                      {t.olingan ? (
                        <span className={`${css.questTag} ${css.questTagDone}`}>Olindi</span>
                      ) : t.bajarildi ? (
                        <button
                          type="button"
                          disabled={Boolean(claimBand)}
                          onClick={() => topshiriqOlish(t.id)}
                          className={css.questClaimBtn}
                        >
                          {claimBand === t.id ? '...' : `+${t.mukofotLp} LP`}
                        </button>
                      ) : (
                        <span className={css.questTag}>+{t.mukofotLp} LP</span>
                      )}
                    </div>
                  )
                })}
              </div>
            </section>
          )}

          <div className={`${css.pillBar} no-scrollbar`} role="group" aria-label="O‘yin toifalari">
            {OYIN_KATEGORIYALAR.map((k) => (
              <button
                key={k.id}
                type="button"
                className={css.pill}
                aria-pressed={kategoriya === k.id}
                onClick={() => { sfx.tugma(); tg.haptic.select(); setKategoriya(k.id) }}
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
                    sfx.tugma()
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
                    priority={hero}
                    loading={hero ? 'eager' : 'lazy'}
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

          <div style={{ display: 'grid', gridTemplateColumns: '1fr auto', gap: 8 }}>
            <button
              type="button"
              disabled={hubUlashishBand}
              className={css.pwaHavola}
              style={{ marginTop: 0 }}
              onClick={async () => {
                if (hubUlashishBand) return
                setHubUlashishBand(true)
                setHubXato('')
                try {
                  sfx.tugma()
                  tg.haptic.tap()
                  const res = await tg.shareDeepLink('arena', 'JDA Kimyo o‘yinlar arenasida men bilan bellash!', {
                    tur: 'arena',
                  })
                  if (res && !res.ok && !res.band) {
                    setHubXato('Ulashishda xatolik yuz berdi')
                    setTimeout(() => setHubXato(''), 3000)
                  }
                } finally {
                  setHubUlashishBand(false)
                }
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                <TgBellashuvIkon olcham={20} className="text-[var(--tg-accent)] shrink-0" />
                <div style={{ minWidth: 0 }}>
                  <strong style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {hubUlashishBand ? 'Tayyorlanmoqda…' : 'Do‘stni chaqirish'}
                  </strong>
                  <span>Rasmli karta bilan</span>
                </div>
              </div>
              <Ikon nom="ulashish" olcham={17} />
            </button>
            <button
              type="button"
              disabled={hubStorisBand}
              className={css.pwaHavola}
              style={{ marginTop: 0, paddingLeft: 14, paddingRight: 14 }}
              aria-label="Natijamni storisga joylash"
              onClick={async () => {
                if (hubStorisBand) return
                setHubStorisBand(true)
                setHubXato('')
                try {
                  sfx.tugma()
                  tg.haptic.tap()
                  const res = await tg.shareToStory?.({ tur: 'profil' })
                  if (res?.izoh) {
                    setHubXato(res.izoh)
                    setTimeout(() => setHubXato(''), 5500)
                  } else if (res && !res.ok && !res.band) {
                    setHubXato(res.error || 'Storis tayyorlanmadi')
                    setTimeout(() => setHubXato(''), 3000)
                  }
                } finally {
                  setHubStorisBand(false)
                }
              }}
            >
              <TgStorisIkon olcham={20} className="text-[var(--tg-accent)]" />
              <strong style={{ fontSize: 13 }}>{hubStorisBand ? '…' : 'Storis'}</strong>
            </button>
          </div>
          {hubXato && (
            <p role="alert" className={css.ligaIzoh} style={{ textAlign: 'center', color: '#fb7185' }}>
              {hubXato}
            </p>
          )}

          <button
            type="button"
            className={css.pwaHavola}
            onClick={() => tg.openExternal('https://www.jdakimyo.uz/ilova')}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <TgKolbaIkon olcham={22} className="text-[var(--tg-accent)] shrink-0" />
              <div>
                <strong>Audio kitoblar va testlar</strong>
                <span>To‘liq kurslar — JDA Kimyo ilovasida</span>
              </div>
            </div>
            <Ikon nom="tashqi" olcham={18} />
          </button>
        </>
      ) : faolTab === 'reyting' ? (
        <ReytingBolimi
          oyinlar={oyinlar}
          boshlangichReyting={boshlangichReyting}
          dostlarSoni={dostlar?.dostlar?.length || 0}
          tg={tg}
          sfx={sfx}
          onProfilOch={(id) => setModalState({ id, previewBegona: false })}
          onDostQoshishgaOt={() => setFaolTab('profil')}
        />
      ) : (
        <ProfilBolimi
          user={user}
          arenaProfil={arenaProfil}
          boshlangichReyting={boshlangichReyting}
          kunlik={kunlik}
          yutuqlar={yutuqlar}
          referal={referal}
          bellashuvlar={bellashuvlar}
          dostlar={dostlar}
          dostlarYangila={dostlarYangila}
          maxfiylik={maxfiylik}
          maxfiylikYangila={maxfiylikYangila}
          yangila={yangila}
          tg={tg}
          sfx={sfx}
          onPreviewOch={(id) => setModalState({ id, previewBegona: true })}
          onProfilOch={(id) => setModalState({ id, previewBegona: false })}
        />
      )}

      <nav className={css.nav} aria-label="Asosiy bo‘limlar">
        <button
          type="button"
          aria-current={faolTab === 'oyinlar' ? 'page' : undefined}
          onClick={() => { sfx.tugma(); tg.haptic.select(); setFaolTab('oyinlar') }}
        >
          <TgOyinIkon olcham={20} />
          <span>O‘yinlar</span>
        </button>
        <button
          type="button"
          aria-current={faolTab === 'reyting' ? 'page' : undefined}
          onClick={() => { sfx.tugma(); tg.haptic.select(); setFaolTab('reyting') }}
        >
          <TgKubokIkon olcham={20} />
          <span>Reyting</span>
        </button>
        <button
          type="button"
          aria-current={faolTab === 'profil' ? 'page' : undefined}
          onClick={() => { sfx.tugma(); tg.haptic.select(); setFaolTab('profil') }}
        >
          <span className={css.navBtnInner}>
            <TgProfilIkon olcham={20} />
            {dostlar?.kelganSorovlar?.length > 0 && (
              <span className={css.navBadge} aria-label={`${dostlar.kelganSorovlar.length} ta yangi so‘rov`}>
                {dostlar.kelganSorovlar.length > 9 ? '9+' : dostlar.kelganSorovlar.length}
              </span>
            )}
          </span>
          <span>Profil</span>
        </button>
      </nav>

      <MiniProfilModal
        targetId={modalState.id}
        previewBegona={modalState.previewBegona}
        onYop={() => setModalState({ id: '', previewBegona: false })}
        tg={tg}
        sfx={sfx}
        dostlarYangila={dostlarYangila}
        onDostOzgardi={yangila}
      />
    </main>
  )
}
