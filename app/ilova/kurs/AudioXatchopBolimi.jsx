'use client'

import { useMemo, useState } from 'react'
import Ikon from '@/components/Ikon'
import { proporsionalSoniya } from '@/lib/ilova-audio'
import shisha from './AudioXatchopShishasi.module.css'

function vaqtFormat(soniya) {
  const s = Math.max(0, Math.floor(Number(soniya) || 0))
  const m = Math.floor(s / 60)
  const q = s % 60
  return `${String(m).padStart(2, '0')}:${String(q).padStart(2, '0')}`
}

function ShishaXatchopIkon() {
  return (
    <svg width="34" height="34" viewBox="0 0 36 36" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="jdaXatGrad" x1="8" y1="4" x2="28" y2="32" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#B8FFF1" />
          <stop offset="50%" stopColor="#34E8B5" />
          <stop offset="100%" stopColor="#0C8C72" />
        </linearGradient>
        <linearGradient id="jdaXatRim" x1="18" y1="4" x2="18" y2="32" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.92" />
          <stop offset="100%" stopColor="#A7FFEB" stopOpacity="0.22" />
        </linearGradient>
      </defs>
      <path
        d="M9.5 7.5C9.5 5.84 10.84 4.5 12.5 4.5H23.5C25.16 4.5 26.5 5.84 26.5 7.5V30.2C26.5 31.1 25.48 31.62 24.75 31.08L18 26.05L11.25 31.08C10.52 31.62 9.5 31.1 9.5 30.2V7.5Z"
        fill="url(#jdaXatGrad)"
        stroke="url(#jdaXatRim)"
        strokeWidth="1.3"
        strokeLinejoin="round"
      />
      <circle cx="18" cy="14" r="2.6" fill="#FFFFFF" fillOpacity="0.88" />
    </svg>
  )
}

/**
 * Audio kitoblardagi «Belgilangan nuqtalar» (Xatcho‘p) — 3D Emerald Liquid Glass dizayni.
 * - To‘liq bo‘limda (barchaKorinish=true): boblar bo‘yicha 3D shisha kartalarga chiroyli guruhlanadi, har bobning 3D muqovasi bilan.
 * - Pleyer ichida (barchaKorinish=false): ixcham, toza shisha ro‘yxat.
 */
export default function AudioXatchopBolimi({
  xatchoplar = [],
  yuklanmoqda = false,
  joriyAudioId = '',
  joriyJamiSoniya = 0,
  barchaKorinish = false,
  muqovaMap = null,
  onKitoblargaOt = null,
  onOtishtir,
  onTahrirla,
  onOchir,
}) {
  const [tahrirId, setTahrirId] = useState('')
  const [tahrirMatn, setTahrirMatn] = useState('')
  const [saqlanmoqdaId, setSaqlanmoqdaId] = useState('')

  const korsatiladigan = useMemo(
    () => (barchaKorinish ? xatchoplar : xatchoplar.filter((x) => x.audioId === joriyAudioId)),
    [barchaKorinish, xatchoplar, joriyAudioId],
  )

  const bobGuruhlari = useMemo(() => {
    if (!barchaKorinish) return []
    const m = new Map()
    for (const x of korsatiladigan) {
      const k = x.audioId || 'boshqa'
      if (!m.has(k)) {
        m.set(k, {
          audioId: x.audioId,
          darsRaqam: x.darsRaqam,
          audioNomi: x.audioNomi || 'Audio bob',
          muqovaUrl: muqovaMap?.get(x.audioId) || '/ilova/kurs/rasmlar/molekula-emerald.webp',
          nuqtalar: [],
        })
      }
      m.get(k).nuqtalar.push(x)
    }
    return [...m.values()]
  }, [barchaKorinish, korsatiladigan, muqovaMap])

  const saqlaTahrir = async (id) => {
    setSaqlanmoqdaId(id)
    try {
      await onTahrirla?.(id, tahrirMatn)
      setTahrirId('')
      setTahrirMatn('')
    } finally {
      setSaqlanmoqdaId('')
    }
  }

  if (yuklanmoqda && korsatiladigan.length === 0) {
    return (
      <div className={`${shisha.qobiq} ${!barchaKorinish ? shisha.ixchamQobiq : ''}`}>
        <div className={shisha.skelet} />
      </div>
    )
  }

  if (korsatiladigan.length === 0) {
    if (!barchaKorinish) return null
    return (
      <div className={shisha.qobiq}>
        <section className={shisha.boshSahna} aria-label="Belgilangan nuqtalar">
          <div className={shisha.boshNishon}>
            <ShishaXatchopIkon />
          </div>
          <h3>Belgilangan nuqtalar yo‘q</h3>
          <p>
            Tinglash vaqtida kerakli daqiqani saqlab qo‘ying — keyin bir bosishda aynan o‘sha joyga qaytasiz.
          </p>
          {onKitoblargaOt && (
            <button type="button" onClick={onKitoblargaOt} className={shisha.boshTugma}>
              <Ikon nom="play" olcham={15} />
              <span>Tinglashga o‘tish</span>
            </button>
          )}
        </section>
      </div>
    )
  }

  const qatorChiz = (x, ixcham = false) => {
    const joriyBobmi = x.audioId === joriyAudioId
    const maqsadSoniya =
      joriyBobmi && x.ulush > 0 && joriyJamiSoniya > 0
        ? proporsionalSoniya(Math.round(x.ulush * 1000), 1000, joriyJamiSoniya)
        : x.soniya
    const foiz = Math.max(2, Math.min(98, Math.round((Number(x.ulush) || 0) * 100)))
    const tahrirda = tahrirId === x.id
    const eslatmaBor = Boolean(String(x.eslatma || '').trim())

    return (
      <div key={x.id} className={`${shisha.qator} ${ixcham ? shisha.ixchamQator : ''}`}>
        <div className={shisha.qatorIch}>
          <button
            type="button"
            onClick={() => onOtishtir?.(x, maqsadSoniya)}
            className={shisha.otishBtn}
          >
            <span className={shisha.vaqtPill}>
              <Ikon nom="play" olcham={11} />
              <span>{vaqtFormat(maqsadSoniya)}</span>
            </span>
            <div className={shisha.matnBlok}>
              <div className={`${shisha.eslatma} ${!eslatmaBor ? shisha.eslatmaBosh : ''}`}>
                {eslatmaBor ? x.eslatma : 'Belgilangan nuqta'}
              </div>
              {Number(x.ulush) > 0 && (
                <div className={shisha.nuqtaYol} aria-hidden="true">
                  <i style={{ width: `${foiz}%` }} />
                  <b style={{ left: `${foiz}%` }} />
                </div>
              )}
            </div>
          </button>

          <div className={shisha.amallar}>
            <button
              type="button"
              onClick={() => {
                if (tahrirda) {
                  setTahrirId('')
                } else {
                  setTahrirId(x.id)
                  setTahrirMatn(x.eslatma || '')
                }
              }}
              title="Eslatma yozish"
              aria-label="Eslatma yozish"
              className={shisha.ikonBtn}
            >
              <Ikon nom="qalam" olcham={14} />
            </button>
            <button
              type="button"
              onClick={() => onOchir?.(x.id)}
              title="O‘chirish"
              aria-label="O‘chirish"
              className={`${shisha.ikonBtn} ${shisha.ikonOchir}`}
            >
              <Ikon nom="yopish" olcham={14} />
            </button>
          </div>
        </div>

        {tahrirda && (
          <div className={shisha.tahrirSatr}>
            <input
              type="text"
              value={tahrirMatn}
              onChange={(e) => setTahrirMatn(e.target.value)}
              maxLength={180}
              placeholder="Masalan: Mendeleyev qonuni ta’rifi"
              className={shisha.tahrirInput}
              onKeyDown={(e) => {
                if (e.key === 'Enter') saqlaTahrir(x.id)
                if (e.key === 'Escape') setTahrirId('')
              }}
              autoFocus
            />
            <button
              type="button"
              disabled={saqlanmoqdaId === x.id}
              onClick={() => saqlaTahrir(x.id)}
              className={shisha.saqlaBtn}
            >
              {saqlanmoqdaId === x.id ? '...' : 'Saqlash'}
            </button>
          </div>
        )}
      </div>
    )
  }

  if (!barchaKorinish) {
    return (
      <div className={`${shisha.qobiq} ${shisha.ixchamQobiq}`}>
        <div className={`${shisha.royxat} ${shisha.ixchamRoyxat}`}>
          {korsatiladigan.map((x) => qatorChiz(x, true))}
        </div>
      </div>
    )
  }

  return (
    <div className={shisha.qobiq}>
      {bobGuruhlari.map((g) => (
        <section key={g.audioId || g.audioNomi} className={shisha.guruhKarta}>
          <header className={shisha.guruhBoshi}>
            <span className={shisha.guruhMuqova} aria-hidden="true">
              <img src={g.muqovaUrl} alt="" width="44" height="44" />
            </span>
            <div className={shisha.guruhSarlavha}>
              <h3>{g.audioNomi}</h3>
              <span>
                {g.darsRaqam ? `${g.darsRaqam}-bob · ` : ''}
                {g.nuqtalar.length} ta nuqta
              </span>
            </div>
          </header>
          <div className={shisha.royxat}>{g.nuqtalar.map((x) => qatorChiz(x, false))}</div>
        </section>
      ))}
    </div>
  )
}
