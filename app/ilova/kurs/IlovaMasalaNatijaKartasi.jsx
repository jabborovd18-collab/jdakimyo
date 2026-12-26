'use client'

import shisha from './IlovaMasalaShishasi.module.css'
import { useState, useEffect, useRef } from 'react'
import { ilovaFetch } from '@/lib/ilova-fetch'
import Ikon from '@/components/Ikon'
import BoyitilganMatn from '@/components/BoyitilganMatn'
import { RANG_STIL } from './masalaRasmSiqish'

function xavfsizRasmHavola(url) {
  const s = String(url || '').trim()
  return /^(\/(?!\/)|https:\/\/)/i.test(s) ? s : ''
}

function Etiroz({ toplam, masala, topshiriq }) {
  const [holat, setHolat] = useState(masala.etirozHolati === 'korildi' ? 'Ustoz ko‘rib chiqdi.' :
    masala.etirozHolati === 'ochiq' ? 'E’tiroz ustozga yuborildi.' : '')
  const [sabab, setSabab] = useState(0)
  const [band, setBand] = useState(false)
  async function yubor() {
    if (band) return
    setBand(true)
    try {
      const res = await ilovaFetch('/api/ilova/kurs/masala', {
        method:'POST', headers:{ 'Content-Type':'application/json' }, timeoutMs:12000,
        body:JSON.stringify({ amal:'etiroz', toplamId:toplam.id, topshiriqId:topshiriq.id,
          sorovId:topshiriq.sorovId, raqam:masala.raqam, rang:masala.rang, sabab }),
      })
      const data = await res.json().catch(() => null)
      if (res.status === 409) return setHolat('Natija yangilandi. Daftarni qayta oching.')
      if (res.status === 429) return setHolat('Bir daqiqa kutib, qayta urinib ko‘ring.')
      if (!res.ok || !data?.success) throw new Error()
      setHolat(data.holat === 'korildi' ? 'Ustoz ko‘rib chiqdi.' : 'E’tiroz ustozga yuborildi.')
    } catch { setHolat('Yuborish tasdiqlanmadi. Aloqani tekshirib, yana urinib ko‘ring.') }
    finally { setBand(false) }
  }
  return <details className={shisha.izoh}>
    <summary>Natijaga e’tiroz</summary>
    {!(holat.startsWith('Ustoz') || holat.startsWith('E’tiroz')) && <>
      <select aria-label="E’tiroz sababi" value={sabab} onChange={e=>setSabab(Number(e.target.value))}
        className="w-full rounded-xl bg-[var(--ilova-bg)] p-3 text-base sm:text-sm">
        {['Yozuv noto‘g‘ri o‘qilgan','Hisobga qo‘shilmayman','Javob kalitini tekshiring','Boshqa sabab'].map((s,i)=><option key={s} value={i}>{s}</option>)}
      </select>
      <button className={shisha.mashq} type="button" disabled={band} onClick={yubor}>{band ? 'Yuborilmoqda…' : 'Ustozga yuborish'}</button>
    </>}
    {holat && <p role="status">{holat}</p>}
  </details>
}

export default function IlovaMasalaNatijaKartasi({
  toplam,
  topshiriq,
  masalalar,
  tanlanganRaqam,
  tanlanganMasala,
  qayd,
  xaritaOchiq,
  setXaritaOchiq,
  masalaniTanla,
  namunaKorsat,
  setNamunaKorsat,
  yechimRasmXato,
  setYechimRasmXato,
  yechimRasmUrindi,
  setYechimRasmUrindi,
  band,
  setOgohlantirishRaqam,
  onVideoOch,
  belgi,
}) {
  const [yashirinYechim, setYashirinYechim] = useState(null)
  const yechimKorinyapti = tanlanganMasala?.yechimKorildi && yashirinYechim !== tanlanganRaqam
  const videoBor = Boolean(tanlanganMasala?.namunaVideo?.id && onVideoOch)
  const yechimMavjud = Boolean(tanlanganMasala?.daftarYechimiBor)
  const yechimOchilishiMumkin = yechimMavjud && (
    tanlanganMasala.yechimKorildi ||
    tanlanganMasala.daftarYechimMatn ||
    tanlanganMasala.daftarYechimRasmUrl ||
    (topshiriq?.holat === 'tekshirildi' && (tanlanganMasala.rang === 'toliq_togri' || tanlanganMasala.urinishSoni >= 3))
  )
  let yechimYozuvi = 'Tayyor yechimni ochish'
  if (!yechimMavjud) yechimYozuvi = 'Daftar yechimi biriktirilmagan'
  else if (!yechimOchilishiMumkin) yechimYozuvi = 'Avval shu masalani ishlab, tekshirtiring'
  else if (tanlanganMasala.yechimKorildi) yechimYozuvi = yechimKorinyapti ? 'Yechimni yashirish' : 'Yechimni ko‘rsatish'
  const [filtr, setFiltr] = useState('hamma')
  const [yol, setYol] = useState(null)
  const [bet, setBet] = useState(0)
  const dialog = useRef(null)
  const xato = m => ['xato_yechilgan', 'yechim_togri_kalit_xato'].includes(m.rang)
  const guruh = m => xato(m) ? 'xato' : m.rang === 'yechilmagan' ? 'qolgan' : m.rang === 'faqat_kalit' ? 'binafsha' : 'hamma'
  const tanla = k => k === 'hamma' ? masalalar : masalalar.filter(m => guruh(m) === k)
  const tur = tanlanganMasala ? guruh(tanlanganMasala) : 'hamma'
  const yonalish = yol === 'hamma' ? 'hamma' : tur
  const navbat = tanla(yonalish)
  const indeks = navbat.findIndex(m => m.raqam === tanlanganRaqam)
  const royxat = tanla(filtr)
  const start = Math.min(bet, Math.max(0, Math.ceil(royxat.length / 20) - 1)) * 20
  const nomlar = { hamma: 'Barchasi', xato: 'Xatolar', qolgan: 'Qolgan', binafsha: 'Binafsha' }
  const boshqa = tanlanganMasala?.usulRaqami && masalalar.find(m => m.raqam !== tanlanganRaqam && m.usulRaqami === tanlanganMasala?.usulRaqami && m.rang !== 'toliq_togri' && !m.yechimKorildi)
  const urinish = tanlanganMasala?.urinishSoni ?? (tur === 'qolgan' ? 0 : 1)
  const namuna = (urinish >= 3 || tanlanganMasala?.yechimKorildi || tur === 'hamma') && (videoBor || tanlanganMasala?.namunaMasalasi)
  useEffect(() => {
    const el = dialog.current
    if (!el) return
    if (xaritaOchiq) {
      if (!el.open) el.showModal()
    } else if (el.open) {
      el.close()
    }
  }, [xaritaOchiq])
  const xavfsizYechimRasm = xavfsizRasmHavola(tanlanganMasala?.daftarYechimRasmUrl)
  return (
    <>
      <div className={shisha.boshqar}>
        <button type="button" aria-label="Oldingi masala" disabled={navbat.length < 2} onClick={() => masalaniTanla(navbat[(indeks + navbat.length - 1) % navbat.length].raqam)}>←</button>
        <button type="button" aria-haspopup="dialog" onClick={() => {
          const ochish = yol === tur ? tur : 'hamma'
          setFiltr(ochish)
          setBet(Math.max(0, Math.floor(tanla(ochish).indexOf(tanlanganMasala) / 20)))
          qayd('xarita')
          setXaritaOchiq(true)
        }}>
          <strong>Masalalar xaritasi</strong>
          <small>{nomlar[yonalish]} · {indeks + 1}/{navbat.length}</small>
        </button>
        <button type="button" aria-label="Keyingi masala" disabled={navbat.length < 2} onClick={() => masalaniTanla(navbat[(indeks + 1) % navbat.length].raqam)}>→</button>
      </div>
      <dialog ref={dialog} aria-label="Masalalar xaritasi" className={shisha.xarita} onCancel={() => setXaritaOchiq(false)}>
        {xaritaOchiq && <>
          <div className="flex items-center justify-between">
            <strong>Masalalar xaritasi</strong>
            <button type="button" aria-label="Xaritani yopish" onClick={() => setXaritaOchiq(false)}>×</button>
          </div>
          <details>
            <summary onClick={e => { if (!e.currentTarget.parentElement.open) qayd('ranglar') }}>Ranglar ma’nosi</summary>
            {Object.entries(RANG_STIL).map(([k, st]) => <p key={k} className="py-1">
              <span className={'mr-2 inline-block size-3 rounded-full ' + st.nuqta} />
              <strong>{st.qisqa}</strong> · {k === 'faqat_kalit' ? 'Faqat javob yoki yordam bilan' : k === 'yechilmagan' ? 'Hali tekshirilmagan' : st.nomi}
            </p>)}
            <p className="mt-2">O‘tish uchun kamida {toplam?.yashilMin ?? 26} ta yashil kerak. Qolgan ranglar bo‘yicha ruxsat etilgan sonlar quyida.</p>
            <p>Binafsha ≤ {toplam?.binafshaMax ?? 4} · Kulrang ≤ {toplam?.kulrangMax ?? 0} · Sariq ≤ {toplam?.sariqMax ?? 0} · Qizil ≤ {toplam?.qizilMax ?? 0}</p>
          </details>
          <div className="grid grid-cols-2 gap-1">
            {Object.entries(nomlar).map(([k, nom]) => <button key={k} type="button" disabled={!tanla(k).length} aria-pressed={filtr === k} onClick={() => {setFiltr(k); setBet(0)}}>{nom} ({tanla(k).length})</button>)}
          </div>
          {royxat.length > 20 && <div className="flex flex-wrap gap-1 my-2">
            {Array.from({length: Math.ceil(royxat.length / 20)}, (_, i) => <button className="grow" type="button" key={i} aria-pressed={start === i * 20} onClick={() => setBet(i)}>{royxat[i * 20].raqam}–{royxat[Math.min(royxat.length, i * 20 + 20) - 1].raqam}</button>)}
          </div>}
          <div className="grid grid-cols-5 gap-1.5 mt-2">
            {royxat.slice(start, start + 20).map(m => {
              const st = RANG_STIL[m.rang] || RANG_STIL.yechilmagan
              const nom = m.rang === 'faqat_kalit' && m.yechimKorildi ? 'Yordam bilan' : st.nomi
              return <button type="button" key={m.raqam} aria-label={m.raqam + '-masala (' + nom + ')'} aria-current={m.raqam === tanlanganRaqam} className={st.katak} onClick={() => { setYol(filtr); masalaniTanla(m.raqam, { xaritaniYop: true }) }}>{m.raqam} {st.belgi}</button>
            })}
          </div>
        </>}
      </dialog>
      {tanlanganMasala && (
        <div
          key={`masala-${tanlanganMasala.raqam}`}
          className={`${shisha.panel} jda-kartacha-kirish rounded-2xl border border-[var(--ilova-border)] bg-[var(--ilova-surface)] p-3.5 space-y-3`}
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-base font-black text-white">{tanlanganMasala.raqam}-masala</span>
                {(() => {
                  const st = RANG_STIL[tanlanganMasala.rang] || RANG_STIL.yechilmagan
                  return (
                    <span className={`rounded-full border px-2.5 py-0.5 text-xs font-bold ${st.badge} ${shisha.baho}`}>
                      {st.belgi} {tanlanganMasala.yechimKorildi && tanlanganMasala.rang === 'faqat_kalit' ? 'Yechim ko‘rilgan' : st.nomi}
                    </span>
                  )
                })()}
              </div>
              {tanlanganMasala.raqamAlmashgan && (
                <p className="text-xs text-cyan-300 mt-1">
                  Daftardagi raqam to‘plamdagi raqamga mos kelmadi. Masala shartini tekshiring.
                </p>
              )}
            </div>
            <span className="shrink-0 rounded-lg border border-[var(--ilova-border)] bg-white/5 px-2.5 py-1 text-xs font-bold text-slate-300">
              {tanlanganMasala.usulRaqami}-usul
            </span>
          </div>

          {tanlanganMasala.maydaXato && <div className={shisha.qadam}><BoyitilganMatn matn={tanlanganMasala.maydaXato} /></div>}
          {(tanlanganMasala.oqilganYechim || tanlanganMasala.oqilganKalit || (tanlanganMasala.tavsif && tur !== 'qolgan')) && <details className={shisha.izoh}>
            <summary onClick={e => { if (!e.currentTarget.parentElement.open) qayd('tafsilot', tanlanganRaqam) }}>Tekshiruv tafsilotlari</summary>
          {tanlanganMasala.oqilganYechim && (
            <div className="rounded-xl border border-[var(--ilova-border)] bg-[var(--ilova-surface-2)] px-3 py-2 text-xs [--v3-urgu:#67e8f9] [--v3-matn:var(--ilova-text)] [--v3-fon:var(--ilova-bg)] [--v3-chiziq:rgba(255,255,255,0.12)]">
              <div className="text-xs font-bold uppercase tracking-wider text-[var(--ilova-muted)] mb-1">
                Daftaringizdan o‘qilgan yechim:
              </div>
              <BoyitilganMatn matn={tanlanganMasala.oqilganYechim} />
            </div>
          )}

          {tanlanganMasala.oqilganKalit && (
            <div className="rounded-xl border border-[var(--ilova-border)] bg-white/[0.03] px-3 py-2 text-xs [--v3-urgu:#67e8f9] [--v3-matn:var(--ilova-text)] [--v3-fon:var(--ilova-bg)] [--v3-chiziq:rgba(255,255,255,0.12)]">
              <span className="text-[var(--ilova-muted)]">Javob: </span>
              <span className="font-bold text-white inline-block">
                <BoyitilganMatn
                  matn={tanlanganMasala.oqilganKalit}
                  className="inline-block [&_p]:inline space-y-0"
                />
              </span>
            </div>
          )}

          {tanlanganMasala.tavsif && tanlanganMasala.tavsif !== tanlanganMasala.maydaXato && (
            <div className="text-xs leading-relaxed text-slate-300 [--v3-urgu:#67e8f9] [--v3-matn:var(--ilova-text)] [--v3-fon:var(--ilova-bg)] [--v3-chiziq:rgba(255,255,255,0.12)]">
              <BoyitilganMatn matn={tanlanganMasala.tavsif} />
            </div>
          )}

          {tur !== 'qolgan' && <Etiroz key={[topshiriq?.sorovId,tanlanganRaqam,tanlanganMasala.etirozHolati].join('-')} topshiriq={topshiriq} toplam={toplam} masala={tanlanganMasala} />}
          </details>}
          {tur !== 'qolgan' && (tur !== 'hamma' || namuna || yechimMavjud) && <details className={shisha.izoh}>
            <summary onClick={e => { if (!e.currentTarget.parentElement.open) qayd('yordam', tanlanganRaqam) }}>{tur === 'hamma' ? 'Yechimni solishtirish' : 'Yordam olish'}</summary>
            {urinish < 2 && tur !== 'hamma' && !tanlanganMasala.yechimKorildi && <p>Hisobni tekshirib, tuzatilgan betni yuboring. Ikkinchi urinishdan so‘ng maslahat ochiladi.</p>}
            {(urinish >= 2 || tanlanganMasala.yechimKorildi) && <>
          {topshiriq?.holat === 'tekshirildi' && tanlanganMasala.rang !== 'toliq_togri' && (
            <p className={shisha.qadam}>
              <strong>Keyingi qadam</strong>
              {tanlanganMasala.yechimKorildi
                ? 'Yechimni yashirib, masalani mustaqil ishlab ko‘ring. Yechim ko‘rilgani haqidagi belgi saqlanadi.'
                : ({
                    yechilmagan: 'Masala raqamini aniq yozing. Yechim tushgan betni tanlab yuboring.',
                    faqat_kalit: 'Formulani, sonlarni qanday qo‘yganingizni va hisobni yozib, yangi surat yuboring.',
                    yechim_togri_kalit_xato: 'Oxirgi hisobni, vergul o‘rnini va o‘lchov birligini tekshirib, javobni qayta yozing.',
                    xato_yechilgan: 'Daftaringizni o‘qilgan yozuv bilan solishtiring. Formula va hisobni tekshirib, tuzatilgan betni yuboring.',
                  })[tanlanganMasala.rang]}
            </p>
          )}
            </>}
            {urinish === 2 && !tanlanganMasala.yechimKorildi && tur !== 'hamma' && (videoBor || tanlanganMasala.namunaMasalasi || yechimMavjud) && <p>Uchinchi urinishdan so‘ng qo‘shimcha yordam ochiladi.</p>}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
            {namuna && <>
            <button
              type="button"
              disabled={!videoBor && !tanlanganMasala.namunaMasalasi}
              onClick={() => {
                const nv = tanlanganMasala.namunaVideo
                if (nv?.id && onVideoOch) {
                  qayd('video', tanlanganRaqam)
                  onVideoOch(nv.id, {
                    startSec: nv.startSec ?? null,
                    endSec: nv.endSec ?? null,
                    usulNomi: nv.usulNomi || `${tanlanganMasala.usulRaqami}-usul`,
                    usulRaqami: tanlanganMasala.usulRaqami,
                  })
                } else if (tanlanganMasala.namunaMasalasi) {
                  if (!namunaKorsat) qayd('namuna', tanlanganRaqam)
                  setNamunaKorsat((v) => !v)
                }
              }}
              className="jda-bosish min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-cyan-400/40 bg-cyan-500/15 px-3 py-2.5 text-xs font-extrabold text-cyan-200"
            >
              <Ikon nom={videoBor ? "play" : "kitob"} olcham={14} />{' '}
              {!videoBor ? (tanlanganMasala.namunaMasalasi ? (namunaKorsat ? 'Namunani yashirish' : 'Namunani ko‘rish') : 'Namuna biriktirilmagan') : tanlanganMasala.namunaVideo?.startSec != null
                ? `${tanlanganMasala.usulRaqami}-usul videosi (${Math.floor(tanlanganMasala.namunaVideo.startSec / 60)}:${String(Math.floor(tanlanganMasala.namunaVideo.startSec % 60)).padStart(2, '0')})`
                : `${tanlanganMasala.usulRaqami}-usul namuna videosi`}
            </button>

            {videoBor && tanlanganMasala.namunaMasalasi && (
              <button
                type="button"
                aria-expanded={namunaKorsat}
                onClick={() => { if (!namunaKorsat) qayd('namuna', tanlanganRaqam); setNamunaKorsat(!namunaKorsat) }}
                className="jda-bosish min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl border border-cyan-400/35 bg-cyan-500/10 text-xs font-bold text-cyan-200"
              >
                <Ikon nom="kitob" olcham={14} />
                {namunaKorsat ? 'Namunani yashirish' : 'Namunani ko‘rish'}
              </button>
            )}
            </>}
            {yechimOchilishiMumkin && (
            <button
              type="button"
              disabled={!yechimOchilishiMumkin || (band && !tanlanganMasala.yechimKorildi)}
              onClick={() => {
                if (!yechimOchilishiMumkin) return
                if (tanlanganMasala.yechimKorildi) setYashirinYechim(yechimKorinyapti ? tanlanganRaqam : null)
                else {
                  setYashirinYechim(null)
                  setOgohlantirishRaqam(tanlanganMasala.raqam)
                }
              }}
              className="jda-bosish min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-amber-400/40 bg-amber-500/15 px-3 py-2.5 text-xs font-extrabold text-amber-200 disabled:opacity-40"
            >
              <Ikon nom="kitob" olcham={14} />
              {yechimYozuvi}
            </button>
            )}
          </div>

          {namuna && namunaKorsat && tanlanganMasala.namunaMasalasi && (
            <div className="rounded-xl border border-cyan-400/30 bg-cyan-500/10 p-3 text-xs text-slate-100 [--v3-urgu:#67e8f9] [--v3-matn:var(--ilova-text)] [--v3-fon:var(--ilova-bg)] [--v3-chiziq:rgba(34,211,238,0.25)]">
              <div className="font-extrabold text-cyan-200 mb-1">
                O‘xshash namuna ({tanlanganMasala.usulRaqami}-usul):
              </div>
              <BoyitilganMatn matn={tanlanganMasala.namunaMasalasi} />
            </div>
          )}

          {yechimKorinyapti && (
            <div className="rounded-xl border border-emerald-400/30 bg-emerald-500/10 p-3 space-y-2 [--v3-urgu:#6ee7b7] [--v3-matn:var(--ilova-text)] [--v3-fon:var(--ilova-bg)] [--v3-chiziq:rgba(52,211,153,0.25)]">
              <div className="text-xs font-extrabold text-emerald-200">
                {tanlanganMasala.raqam}-masalaning tayyor daftar yechimi
              </div>
              {tanlanganMasala.daftarYechimMatn && (
                <div className="text-xs text-slate-100 leading-relaxed">
                  <BoyitilganMatn matn={tanlanganMasala.daftarYechimMatn} />
                </div>
              )}
              {xavfsizYechimRasm && (
                <div
                  onContextMenu={(e) => e.preventDefault()}
                  className="relative overflow-hidden rounded-xl border border-white/15 bg-black/40"
                >
                  {yechimRasmXato ? (
                    <div className="p-4 text-center space-y-2">
                      <p className="text-xs text-amber-100">
                        Daftar yechimi rasmini yuklab bo‘lmadi (internet sekin bo‘lishi mumkin).
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setYechimRasmXato(false)
                          setYechimRasmUrindi((c) => c + 1)
                        }}
                        className="min-h-[44px] rounded-lg bg-white/15 px-3 py-1.5 text-xs font-bold text-white"
                      >
                        Rasmni qayta yuklash
                      </button>
                    </div>
                  ) : (
                    <>
                      <img
                        key={`${tanlanganMasala.raqam}-${yechimRasmUrindi}`}
                        src={xavfsizYechimRasm}
                        alt={`${tanlanganMasala.raqam}-masala daftar yechimi`}
                        onError={() => setYechimRasmXato(true)}
                        className="w-full h-auto block select-none pointer-events-none"
                      />
                      <div className="pointer-events-none absolute inset-0 flex items-end justify-end p-2 opacity-20">
                        <span className="font-mono text-xs font-bold text-white">{belgi}</span>
                      </div>
                    </>
                  )}
                </div>
              )}
            </div>
          )}
          </details>}
          {tanlanganMasala.yechimKorildi && tur !== 'qolgan' && boshqa && <button type="button" className={shisha.mashq} onClick={() => { setYol(null); masalaniTanla(boshqa.raqam) }}>Mustaqil mashq · {boshqa.raqam}-masala →</button>}
        </div>
      )}
    </>
  )
}
