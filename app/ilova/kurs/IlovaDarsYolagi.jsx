'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import toast from 'react-hot-toast'
import shisha from './IlovaOquvShishasi.module.css'
import Ikon from '@/components/Ikon'
import KimyoIkon from '@/components/ilova/KimyoIkonlar'
import { Kristall3D, Masala3D } from '@/components/ilova/Kimyo3DRender'
import BulutliChorakBloki from './IlovaDarsBulutBloki'
import IlovaDarsSheet from './IlovaDarsSheet'

function ProgressHalqa({ foiz = 0 }) {
  const r = 22
  const c = 2 * Math.PI * r
  const cl = Math.max(0, Math.min(100, foiz))
  const offset = c - (cl / 100) * c
  return (
    <div className="relative flex h-14 w-14 shrink-0 items-center justify-center">
      <svg className="h-14 w-14 -rotate-90" viewBox="0 0 56 56" aria-hidden="true">
        <circle cx="28" cy="28" r={r} fill="none" stroke="var(--ilova-border)" strokeWidth="4.5" />
        <circle
          cx="28"
          cy="28"
          r={r}
          fill="none"
          stroke="url(#halqaGrad)"
          strokeWidth="4.5"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={offset}
        />
        <defs>
          <linearGradient id="halqaGrad" x1="0" y1="0" x2="56" y2="56" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#10b981" />
            <stop offset="100%" stopColor="#22d3ee" />
          </linearGradient>
        </defs>
      </svg>
      <span className="absolute text-xs font-black text-white tabular-nums">{cl}%</span>
    </div>
  )
}

function qolganKun(tugashAt) {
  if (!tugashAt) return null
  const ms = new Date(tugashAt).getTime() - Date.now()
  if (ms <= 0) return 'Muddati tugagan'
  const soat = Math.floor(ms / 3600000)
  const kun = Math.floor(soat / 24)
  if (kun > 0) return `${kun} kun ${soat % 24}s`
  return `${soat} soat`
}

export default function IlovaDarsYolagi({
  sarlavhaKurs,
  choraklar = [],
  darsZanjirlari = {},
  qollanmalar = [],
  onOrqaga,
  onTolovOch,
  onVideoOch,
  onQollanmaOch,
  onTestOch,
  onMasalaOch,
  registerBackInterceptor,
}) {
  const [korinish, setKorinish] = useState('yolak')
  const [tanlangan, setTanlangan] = useState(null)
  const [tebranKalit, setTebranKalit] = useState(null)

  const joriyRef = useRef(null)
  const chorakRefs = useRef({})
  const skrollQilindiRef = useRef(false)
  const tanlanganRef = useRef(null)
  tanlanganRef.current = tanlangan

  // J-10: Bottom Sheet ochiq bo'lsa apparat Back tugmasi avval Sheet'ni yopadi
  useEffect(() => {
    if (!registerBackInterceptor) return undefined
    return registerBackInterceptor(() => {
      if (tanlanganRef.current) {
        setTanlangan(null)
        return true
      }
      onOrqaga?.()
      return true
    })
  }, [registerBackInterceptor, onOrqaga])

  const isOrganika =
    sarlavhaKurs?.ikon === 'benzol' ||
    /organik/i.test(String(sarlavhaKurs?.slug || sarlavhaKurs?.nomi || ''))
  const mavzuRangi = isOrganika ? 'violet' : 'cyan'

  const qollanmaById = useMemo(() => new Map(qollanmalar.map((q) => [q.id, q])), [qollanmalar])

  const chorakBloklar = useMemo(() => {
    return choraklar.map((ch) => {
      const zanjir = Array.isArray(darsZanjirlari[ch.id]) ? darsZanjirlari[ch.id] : []
      const majburiyZanjir = zanjir.filter((d) => !d.ixtiyoriy)
      const hisobZanjir = majburiyZanjir.length > 0 ? majburiyZanjir : zanjir
      return {
        chorak: ch,
        zanjir,
        tugaganSoni: hisobZanjir.filter((d) => d.tugallandi).length,
        jamiSoni: hisobZanjir.length,
      }
    })
  }, [choraklar, darsZanjirlari])

  const joriyStansiya = useMemo(() => {
    for (const b of chorakBloklar) {
      if (!b.chorak.ochiq) continue
      const topildi =
        b.zanjir.find((d) => !d.ixtiyoriy && d.ochiq && !d.tugallandi) ||
        b.zanjir.find((d) => d.ochiq && !d.tugallandi)
      if (topildi) return { chorakId: b.chorak.id, kalit: topildi.kalit, idx: b.zanjir.indexOf(topildi) }
    }
    for (let i = chorakBloklar.length - 1; i >= 0; i -= 1) {
      const b = chorakBloklar[i]
      if (b.chorak.ochiq && b.zanjir.length > 0) {
        return { chorakId: b.chorak.id, kalit: b.zanjir[b.zanjir.length - 1].kalit, idx: b.zanjir.length - 1 }
      }
    }
    return null
  }, [chorakBloklar])

  useEffect(() => {
    if (korinish !== 'yolak' || skrollQilindiRef.current) return undefined
    if (joriyRef.current && (joriyStansiya?.idx ?? 0) >= 4) {
      skrollQilindiRef.current = true
      const timer = setTimeout(() => joriyRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 200)
      return () => clearTimeout(timer)
    }
    return undefined
  }, [korinish, joriyStansiya])

  const stansiyaniBos = (chorak, dars) => {
    if (!dars.ochiq) {
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') navigator.vibrate(25)
      setTebranKalit(`${chorak.id}:${dars.kalit}`)
      setTimeout(() => setTebranKalit(null), 420)
      if (dars.qulfSababi === 'sinov_chegara') {
        toast('Bu dars to‘liq obunada ochiladi')
        onTolovOch?.(chorak)
      } else {
        toast('Avval oldingi darsni yakunlab keling!')
      }
      return
    }
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') navigator.vibrate(12)
    setTanlangan({ chorak, dars })
  }

  const keyingiChorakRaqam = choraklar.length + 1
  const kelajakChorak = {
    id: `kelajak-${sarlavhaKurs?.slug || 'kurs'}`,
    nomi: isOrganika ? `Organik kimyo — ${keyingiChorakRaqam}-chorak` : `Kimyo 0 dan — ${keyingiChorakRaqam}-chorak`,
    tavsif: isOrganika
      ? 'Alkinlar, aromatik birikmalar, spirtlar va kislorodli organik birikmalar — tez kunda!'
      : 'Kimyoviy reaksiyalar, eritmalar, elektrolitik dissotsiatsiya va muvozanat — tez kunda!',
  }

  const jamiKursDars = chorakBloklar.reduce((s, b) => s + b.jamiSoni, 0)
  const jamiKursTugagan = chorakBloklar.reduce((s, b) => s + b.tugaganSoni, 0)
  const jamiKursFoiz = jamiKursDars > 0 ? Math.round((jamiKursTugagan / jamiKursDars) * 100) : 0

  return (
    <div className={`jda-silliq-ekran ${shisha.yonalish}`}>
      <div className={shisha.boshqaruv}>
        <div className={shisha.yolakKirish}>
          <button type="button" onClick={onOrqaga} aria-label="Orqaga" className={shisha.orqaga}>
            <Ikon nom="chap" olcham={18} />
          </button>
          <div className="min-w-0">
            <h2 className={shisha.sarlavha}>{sarlavhaKurs?.nomi || 'Kurs yo‘lagi'}</h2>
            <p className="mt-1 text-xs text-[var(--ilova-muted)]">
              {jamiKursDars > 0 ? `${jamiKursDars} ta dars · ` : ''}{choraklar.length} ta bo‘lim
            </p>
          </div>
          <ProgressHalqa foiz={jamiKursFoiz} />
        </div>
        <div className={shisha.korinishlar}>
          {[
            ['yolak', 'Mavzular yo‘lagi'],
            ['royxat', 'Ro‘yxat'],
            ['malumot', 'Ma’lumot'],
          ].map(([kalit, nom]) => (
            <button key={kalit} type="button" aria-pressed={korinish === kalit} onClick={() => setKorinish(kalit)}>
              {nom}
            </button>
          ))}
        </div>

        {chorakBloklar.length > 1 && (
          <div className="flex min-w-0 items-center gap-1.5 overflow-x-auto no-scrollbar">
            {chorakBloklar.map((b, idx) => (
              <button
                key={b.chorak.id}
                type="button"
                onClick={() => chorakRefs.current[b.chorak.id]?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
                className={`jda-bosish min-h-[44px] shrink-0 inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold ${
                  b.chorak.ochiq
                    ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-300'
                    : 'border-[var(--ilova-border)] bg-white/5 text-slate-400'
                }`}
              >
                <Ikon nom={b.chorak.ochiq ? 'ochiq' : 'qulf'} olcham={12} />
                <span>{idx + 1}-chorak</span>
                {b.chorak.ochiq && b.jamiSoni > 0 && (
                  <span className="text-xs opacity-80">
                    {b.tugaganSoni}/{b.jamiSoni}
                  </span>
                )}
              </button>
            ))}
            <span className="shrink-0 inline-flex items-center gap-1 rounded-full border border-[var(--ilova-border)] bg-white/[0.03] px-3 py-1 text-xs font-semibold text-slate-500">
              <Ikon nom="qulf" olcham={12} />
              <span>{keyingiChorakRaqam}-chorak</span>
            </span>
          </div>
        )}
      </div>

      {korinish === 'malumot' ? (
        <div className="jda-glass rounded-[24px] p-4 space-y-3">
          <div className="text-sm font-black text-white">Kurs qoidalari va zanjiri</div>
          <div className="space-y-2 text-xs text-zinc-400 leading-relaxed">
            <div className="rounded-xl border border-[var(--ilova-border)] bg-[var(--ilova-surface-2)] p-3">
              <strong className="text-emerald-400">1. Video + PDF qo‘llanma:</strong> Har bir mavzu videosini to‘liq ko‘rish va qo‘llanmani o‘qish bilan test ochiladi.
            </div>
            <div className="rounded-xl border border-[var(--ilova-border)] bg-[var(--ilova-surface-2)] p-3">
              <strong className="text-sky-400">2. 80%+ nazorat testi:</strong> 40 talik bankdan 20 ta savol tushadi. Ketma-ket 3 marta &lt;80% bo‘lsa mavzu qizaradi va qayta o‘zlashtirish talab etiladi.
            </div>
            <div className="rounded-xl border border-[var(--ilova-border)] bg-[var(--ilova-surface-2)] p-3">
              <strong className="text-amber-400">3. Masala bosqichlari:</strong> Qalam-qog‘ozda daftarga yechib rasm yuklanadi; har bir xato masala uchun video vaqt kodi ochiladi.
            </div>
          </div>
        </div>
      ) : (
      <div className={shisha.xarita}>
        {chorakBloklar.map(({ chorak, zanjir, tugaganSoni, jamiSoni }) => {
          if (!chorak.ochiq) {
            return (
              <div
                key={chorak.id}
                ref={(el) => {
                  chorakRefs.current[chorak.id] = el
                }}
                className="scroll-mt-36"
              >
                <BulutliChorakBloki chorak={chorak} mavzuRangi={mavzuRangi} onTolovOch={onTolovOch} />
              </div>
            )
          }

          const foiz = jamiSoni > 0 ? Math.round((tugaganSoni / jamiSoni) * 100) : 0

          return (
            <section
              key={chorak.id}
              ref={(el) => {
                chorakRefs.current[chorak.id] = el
              }}
              className={shisha.chorak}
            >
              <div className={shisha.chorakBoshi}>
                <div className="flex items-baseline justify-between gap-3">
                  <h3 className="min-w-0 text-base font-extrabold">{chorak.nomi}</h3>
                  <span className="shrink-0 text-xs text-[var(--ilova-muted)]">{tugaganSoni}/{jamiSoni} dars</span>
                </div>
                <progress aria-label={`${chorak.nomi} bo‘yicha o‘zlashtirish`} value={foiz} max="100" />
                {chorak.sinovmi && (
                  <div className="mt-2.5 rounded-xl border border-amber-400/35 bg-amber-500/12 px-3 py-2 flex items-center justify-between gap-2">
                    <span className="text-xs text-amber-100">
                      Sinov: <strong>1–{chorak.sinovDarsChegarasi || 3}-darslar</strong> ochiq
                      {chorak.obunaTugashAt ? ` · ${qolganKun(chorak.obunaTugashAt)}` : ''}
                    </span>
                    <button
                      type="button"
                      onClick={() => onTolovOch?.(chorak)}
                      className="jda-bosish shrink-0 min-h-[44px] rounded-lg bg-amber-400 px-3 py-1.5 text-xs font-extrabold text-slate-950"
                    >
                      To‘liq ochish
                    </button>
                  </div>
                )}
              </div>

              {zanjir.length === 0 ? (
                <div className="relative px-4 py-8 text-center space-y-2.5">
                  <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-[var(--ilova-border)] bg-[var(--ilova-surface-2)] text-cyan-300">
                    <KimyoIkon nom="kolba" olcham={28} />
                  </span>
                  <div className="text-xs font-extrabold text-white">Bu chorak yo‘lagi hozir yuklanmoqda</div>
                  <p className="text-xs text-[var(--ilova-muted)] max-w-xs mx-auto">
                    Ustoz dars video, PDF va testlarni ulashi bilan bo‘limlar shu yerda ochiladi.
                  </p>
                </div>
              ) : korinish === 'yolak' ? (
                <div className={shisha.stansiyalar}>
                  {zanjir.map((dars, idx) => {
                    const masalaBoss = Boolean(dars.masalaDarsmi)
                    const ixtiyoriyDars = Boolean(dars.ixtiyoriy)
                    const joriy = joriyStansiya?.chorakId === chorak.id && joriyStansiya?.kalit === dars.kalit
                    const tebranyapti = tebranKalit === `${chorak.id}:${dars.kalit}`
                    const raqamBelgi = dars.raqamBelgi || (masalaBoss && dars.darsRaqam > 0 ? `${dars.darsRaqam}+` : dars.darsRaqam || '★')
                    const holati = !dars.ochiq ? 'yopiq' : dars.tugallandi ? 'tayyor' : joriy ? 'joriy' : 'ochiq'
                    const molekula = isOrganika ? 'organika-benzol.png' : 'molekula-emerald.png'

                    const bosqichHolat = !dars.ochiq
                      ? dars.qulfSababi === 'sinov_chegara'
                        ? 'To‘liq obunada ochiladi'
                        : 'Oldingi dars yakunlansa ochiladi'
                      : dars.tugallandi
                        ? ixtiyoriyDars
                          ? 'O‘zlashtirildi · Ixtiyoriy kuchaytirilgan to‘plam'
                          : 'O‘zlashtirildi · Video, PDF va Test'
                        : masalaBoss
                          ? ixtiyoriyDars
                            ? `${dars.masalalar?.[0]?.masalaSoni || 30} ta kuchaytirilgan masala · Ixtiyoriy`
                            : `${dars.masalalar?.[0]?.masalaSoni || 30} ta masala · Video va daftar`
                          : !dars.bosqich1?.tugadi
                            ? '1-bosqich · Video va PDF qo‘llanma'
                            : '2-bosqich · Quiz testi (80%+)'

                    return (
                      <div
                        key={dars.kalit}
                        ref={joriy ? joriyRef : undefined}
                        className={shisha.stansiya}
                        data-holat={holati}
                      >
                        <span className={shisha.tugun} aria-hidden="true">
                          <Ikon nom={!dars.ochiq ? 'qulf' : dars.tugallandi ? 'belgi' : 'play'} olcham={14} />
                        </span>
                        <button
                          type="button"
                          onClick={() => stansiyaniBos(chorak, dars)}
                          className={`${shisha.dars} ${tebranyapti ? 'jda-qulf-tebran' : ''}`}
                          data-holat={holati}
                          aria-current={holati === 'joriy' ? 'step' : undefined}
                        >
                          <span className={shisha.darsMatni}>
                            <span className={shisha.darsRaqam}>
                              {masalaBoss ? `${raqamBelgi} Masala` : `${raqamBelgi}-dars`}
                              {ixtiyoriyDars && <span className="text-violet-300"> · Ixtiyoriy · Maxsus</span>}
                              {holati === 'joriy' && ' · Hozirgi'}
                            </span>
                            <strong>{dars.nomi}</strong>
                            <small>{bosqichHolat}</small>
                          </span>
                          <span className={shisha.darsRasm} aria-hidden="true">
                            {masalaBoss ? <Masala3D olcham={58} /> : holati === 'joriy' || idx % 3 === 0 ? (
                              <img src={`/ilova/kurs/rasmlar/${molekula}`} alt="" width="72" height="72" />
                            ) : idx % 3 === 1 ? <Kristall3D olcham={58} /> : (
                              <img src="/ilova/kurs/rasmlar/hero-kolba.png" alt="" width="48" height="68" />
                            )}
                          </span>
                        </button>
                      </div>
                    )
                  })}
                </div>
              ) : (
                <div className="p-3 space-y-2">
                  {zanjir.map((dars) => {
                    const masalaBoss = Boolean(dars.masalaDarsmi)
                    const ixtiyoriyDars = Boolean(dars.ixtiyoriy)
                    const raqamBelgi = dars.raqamBelgi || (masalaBoss && dars.darsRaqam > 0 ? `${dars.darsRaqam}+` : dars.darsRaqam || '★')
                    return (
                      <button
                        key={dars.kalit}
                        type="button"
                        onClick={() => stansiyaniBos(chorak, dars)}
                        className={`jda-bosish w-full min-h-[56px] rounded-2xl border px-3.5 py-3 flex items-center justify-between gap-2.5 text-left ${
                          !dars.ochiq
                            ? 'border-[var(--ilova-border)] bg-[var(--ilova-bg)]/60 '
                            : dars.tugallandi
                              ? 'border-emerald-400/35 bg-emerald-500/10'
                              : ixtiyoriyDars
                                ? 'border-violet-400/35 bg-violet-500/10'
                                : masalaBoss
                                  ? 'border-amber-400/40 bg-amber-500/10'
                                  : 'border-[var(--ilova-border)] bg-white/[0.04]'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-xs font-black ${
                              !dars.ochiq
                                ? 'bg-white/10 text-slate-400'
                                : dars.tugallandi
                                  ? 'bg-emerald-500/25 text-emerald-300'
                                  : ixtiyoriyDars
                                    ? 'bg-violet-500/25 text-violet-200'
                                    : masalaBoss
                                      ? 'bg-amber-500/25 text-amber-200'
                                      : 'bg-cyan-500/20 text-cyan-200'
                            }`}
                          >
                            {!dars.ochiq ? <Ikon nom="qulf" olcham={14} /> : raqamBelgi}
                          </span>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span className="text-xs font-extrabold text-white break-words">{dars.nomi}</span>
                              {ixtiyoriyDars && (
                                <span className="shrink-0 rounded-full bg-violet-500/20 px-1.5 py-0.5 text-[10px] font-bold text-violet-200">
                                  Ixtiyoriy
                                </span>
                              )}
                            </div>
                            <div className="text-xs text-[var(--ilova-muted)]">
                              {!dars.ochiq
                                ? dars.qulfSababi === 'sinov_chegara'
                                  ? 'To‘liq obunada ochiladi'
                                  : 'Oldingi darsdan keyin'
                                : dars.tugallandi
                                  ? '✓ O‘zlashtirildi'
                                  : masalaBoss
                                    ? ixtiyoriyDars
                                      ? `${dars.masalalar?.[0]?.masalaSoni || 30} ta masala · Ixtiyoriy (to‘smaydi)`
                                      : `${dars.masalalar?.[0]?.masalaSoni || 30} ta masala · Video va daftar`
                                    : !dars.bosqich1.tugadi
                                      ? '1-bosqich: Video va PDF'
                                      : '2-bosqich: Quiz (3× 80%+)'}
                            </div>
                          </div>
                        </div>
                        <Ikon nom="ong" olcham={14} className="text-slate-400 shrink-0" />
                      </button>
                    )
                  })}
                </div>
              )}
            </section>
          )
        })}

        <BulutliChorakBloki chorak={kelajakChorak} mavzuRangi={mavzuRangi} kelajak />
      </div>
      )}

      <IlovaDarsSheet
        tanlangan={tanlangan}
        qollanmaById={qollanmaById}
        onYopish={() => setTanlangan(null)}
        onVideoOch={onVideoOch}
        onQollanmaOch={onQollanmaOch}
        onTestOch={onTestOch}
        onMasalaOch={onMasalaOch}
      />
    </div>
  )
}
