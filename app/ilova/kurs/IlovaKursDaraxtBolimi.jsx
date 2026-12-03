'use client'

import { useEffect, useState } from 'react'
import Ikon from '@/components/Ikon'
import IlovaAudioBolimi from './IlovaAudioBolimi'
import IlovaDarsYolagi from './IlovaDarsYolagi'

const TURKUM_META = {
  nazariy: { rang: 'from-cyan-500/20 to-sky-500/10 border-cyan-400/30', badge: 'text-cyan-300', belgi: 'atom' },
  quiz: { rang: 'from-fuchsia-500/20 to-pink-500/10 border-fuchsia-400/30', badge: 'text-fuchsia-300', belgi: 'quiz' },
  masala: { rang: 'from-amber-500/20 to-orange-500/10 border-amber-400/30', badge: 'text-amber-300', belgi: 'hisob' },
  elementlar: { rang: 'from-emerald-500/20 to-teal-500/10 border-emerald-400/30', badge: 'text-emerald-300', belgi: 'jadval' },
  reaksiyalar: { rang: 'from-sky-500/20 to-indigo-500/10 border-sky-400/30', badge: 'text-sky-300', belgi: 'reaksiya' },
  audio: { rang: 'from-purple-500/20 to-violet-500/10 border-purple-400/30', badge: 'text-purple-300', belgi: 'audio' },
}

function turkumIkonNomi(ikon, turkumTuri) {
  switch (ikon || turkumTuri) {
    case 'atom':
    case 'nazariy':
      return 'atom'
    case 'benzol':
      return 'kristall'
    case 'quiz':
      return 'quiz'
    case 'hisob':
    case 'masala':
      return 'hisob'
    case 'jadval':
    case 'elementlar':
      return 'jadval'
    case 'reaksiya':
    case 'reaksiyalar':
      return 'kolba'
    case 'audio':
      return 'ovoz'
    default:
      return 'kitob'
  }
}

function tugunTop(daraxt, id) {
  for (const t of daraxt) {
    if (t.id === id) return t
    if (t.bolalar?.length) {
      const ichida = tugunTop(t.bolalar, id)
      if (ichida) return ichida
    }
  }
  return null
}

/**
 * 7 ta bosh kategoriya, ichki choraklar daraxti va ochilgan kurs ichidagi avtomatik Dars Zanjiri.
 */
export default function IlovaKursDaraxtBolimi({
  kursDaraxti = [],
  darsZanjirlari = {},
  qollanmalar = [],
  audiolar = [],
  testlar = [],
  masalaToplamlar = [],
  sinovHuquqi = null,
  onTolovOch,
  onVideoOch,
  onQollanmaOch,
  onTestOch,
  onMasalaOch,
  onHolatYangilandi,
  onIchkiBolimOzgardi,
}) {
  const [yoLIds, setYoLIds] = useState([]) // tanlangan kategoriya/chorak ID stack'i (yangi prop bilan doim sinxron!)
  const [faolKursId, setFaolKursId] = useState(null) // ichki dars zanjiri ochilgan kurs ID
  const [bolimKursFiltr, setBolimKursFiltr] = useState('')

  const oxirgiOta = yoLIds.length > 0 ? tugunTop(kursDaraxti, yoLIds[yoLIds.length - 1]) : null
  const faolKurs = faolKursId ? tugunTop(kursDaraxti, faolKursId) : null
  const joriyTugunlar = oxirgiOta ? oxirgiOta.bolalar || [] : kursDaraxti
  const ichkiOchiqmi = Boolean(faolKurs || oxirgiOta)

  useEffect(() => {
    onIchkiBolimOzgardi?.(ichkiOchiqmi)
    return () => onIchkiBolimOzgardi?.(false)
  }, [ichkiOchiqmi, onIchkiBolimOzgardi])

  const tugunniBosish = (tugun) => {
    // "Kimyo 0 dan" (Anorganika/Umumiy) va "Organik kimyo 0 dan" choraklari uzluksiz Jumanji yo'lagida ochiladi!
    if (Array.isArray(tugun.bolalar) && tugun.bolalar.length > 0) {
      if (tugun.turkumTuri === 'nazariy') {
        setFaolKursId(tugun.id)
        if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'instant' })
        return
      }
      setYoLIds((prev) => [...prev, tugun.id])
      if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'instant' })
      return
    }
    if (!tugun.ochiq) {
      onTolovOch?.(tugun)
      return
    }
    setBolimKursFiltr('')
    setFaolKursId(tugun.id)
    if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'instant' })
  }

  // Ochilgan kurs yoki ko'p-chorakli ekspeditsiya (Jumanji yo'lagi + Audio + Quiz + Masala)
  if (faolKurs) {
    if (faolKurs.turkumTuri === 'quiz') {
      const ochiqTestlar = (Array.isArray(testlar) ? testlar : []).filter((t) => !t.darsQulflangan)
      const kursMap = new Map()
      for (const t of ochiqTestlar) {
        if (t.kursId && !kursMap.has(t.kursId)) {
          kursMap.set(t.kursId, t.kurs?.nomi || 'Kurs')
        }
      }
      const kursOpsiyalar = [...kursMap.entries()]
      const korinadigan = bolimKursFiltr
        ? ochiqTestlar.filter((t) => t.kursId === bolimKursFiltr)
        : ochiqTestlar

      return (
        <div key={`quiz-${faolKurs.id}`} className="jda-silliq-ekran space-y-3">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setFaolKursId(null)}
              className="jda-bosish inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs font-bold text-slate-200"
            >
              <Ikon nom="chap" olcham={14} /> Orqaga
            </button>
            <div className="text-right min-w-0">
              <h2 className="text-sm font-extrabold text-white truncate">Quiz testlar</h2>
              <div className="text-[10.5px] text-fuchsia-300">
                Faqat ochiq mavzular · {ochiqTestlar.length} ta test
              </div>
            </div>
          </div>

          {kursOpsiyalar.length > 1 && (
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              <button
                type="button"
                onClick={() => setBolimKursFiltr('')}
                className={`jda-bosish shrink-0 rounded-full px-3 py-1 text-[11px] font-bold ${
                  !bolimKursFiltr
                    ? 'bg-fuchsia-500 text-white'
                    : 'border border-white/12 bg-white/5 text-slate-300'
                }`}
              >
                Barchasi ({ochiqTestlar.length})
              </button>
              {kursOpsiyalar.map(([kId, kNom]) => (
                <button
                  key={kId}
                  type="button"
                  onClick={() => setBolimKursFiltr(kId)}
                  className={`jda-bosish shrink-0 rounded-full px-3 py-1 text-[11px] font-bold ${
                    bolimKursFiltr === kId
                      ? 'bg-fuchsia-500 text-white'
                      : 'border border-white/12 bg-white/5 text-slate-300'
                  }`}
                >
                  {kNom}
                </button>
              ))}
            </div>
          )}

          {korinadigan.length === 0 ? (
            <div className="rounded-2xl border border-white/10 bg-[#0d142c] py-10 px-4 text-center space-y-1.5">
              <div className="text-xs font-bold text-slate-200">Hozircha ochiq mavzu testlari yo‘q</div>
              <p className="text-[11px] text-slate-400">
                Kurs yo‘lagida darslarni ochganingiz sari ularning testlari qayta ishlash uchun shu qatorda chiqadi.
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {korinadigan.map((t) => {
                const oz = t.ozlashtirish || {}
                const urinilgan = (t.urinishSoni || 0) > 0
                const vaqtYopiq = Boolean(t.haqiqiyHolat && t.haqiqiyHolat.ochiq === false)
                const bosqich1Qulf = Boolean(t.videoQulflangan || t.pdfQulflangan || vaqtYopiq)
                const qulfMatn = t.videoQulflangan
                  ? 'Avval dars videosini yakunlang'
                  : t.pdfQulflangan
                    ? 'Avval PDF qo‘llanmani o‘qib chiqing'
                    : t.haqiqiyHolat?.holat === 'kutilmoqda'
                      ? 'Test ochilish vaqti kutilmoqda'
                      : 'Bu test hozircha yopiq'
                return (
                  <button
                    key={t.id}
                    type="button"
                    disabled={bosqich1Qulf}
                    onClick={() => onTestOch?.(t.id)}
                    className={`jda-bosish w-full rounded-2xl border px-3.5 py-3 flex items-center justify-between gap-2.5 text-left ${
                      bosqich1Qulf
                        ? 'border-white/10 bg-[#0b1124]/60 opacity-60 cursor-not-allowed'
                        : oz.ozlashtirildi
                          ? 'border-emerald-400/35 bg-[#0d182d]'
                          : 'border-fuchsia-400/30 bg-[#12112b]'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                          bosqich1Qulf
                            ? 'bg-white/10 text-slate-400'
                            : oz.ozlashtirildi
                              ? 'bg-emerald-500/20 text-emerald-300'
                              : 'bg-fuchsia-500/20 text-fuchsia-300'
                        }`}
                      >
                        <Ikon nom={bosqich1Qulf ? 'qulf' : 'quiz'} olcham={16} />
                      </span>
                      <div className="min-w-0">
                        <div className="text-[10px] font-bold text-cyan-300 truncate">
                          {t.kurs?.nomi || 'Kurs'}
                        </div>
                        <div className="text-xs font-extrabold text-white truncate">{t.nomi}</div>
                        <div className="text-[10.5px] text-slate-400 truncate mt-0.5">
                          {bosqich1Qulf
                            ? qulfMatn
                            : urinilgan
                              ? `Eng yaxshi: ${oz.engYaxshiFoiz ?? 0}% · ${t.urinishSoni} urinish`
                              : `${t.savollarSoni} savol · +${t.urinishXp || 20} XP`}
                        </div>
                      </div>
                    </div>
                    <span
                      className={`shrink-0 rounded-xl px-2.5 py-1.5 text-[10.5px] font-extrabold ${
                        bosqich1Qulf
                          ? 'bg-white/10 text-slate-400'
                          : urinilgan
                            ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-400/35'
                            : 'bg-fuchsia-500 text-white'
                      }`}
                    >
                      {bosqich1Qulf
                        ? t.haqiqiyHolat?.holat === 'kutilmoqda' && !t.videoQulflangan && !t.pdfQulflangan
                          ? 'Kutilmoqda'
                          : 'Yopiq'
                        : urinilgan
                          ? 'Qayta ishlash'
                          : 'Yechish →'}
                    </span>
                  </button>
                )
              })}
            </div>
          )}
        </div>
      )
    }

    if (faolKurs.turkumTuri === 'masala') {
      const toplamById = new Map((Array.isArray(masalaToplamlar) ? masalaToplamlar : []).map((m) => [m.id, m]))
      const ochiqMasalalar = []
      const korilganIds = new Set()

      for (const [kId, zanjir] of Object.entries(darsZanjirlari || {})) {
        if (!Array.isArray(zanjir)) continue
        for (const dars of zanjir) {
          if (!dars?.ochiq || !Array.isArray(dars.masalalar)) continue
          for (const m of dars.masalalar) {
            if (!m?.id || korilganIds.has(m.id)) continue
            korilganIds.add(m.id)
            const toliq = toplamById.get(m.id)
            ochiqMasalalar.push({
              id: m.id,
              kursId: toliq?.kursId || kId,
              kursNomi: toliq?.kursNomi || toliq?.kurs?.nomi || 'Kurs',
              darsRaqam: dars.darsRaqam || toliq?.darsRaqam || 0,
              raqamBelgi: dars.raqamBelgi || (dars.darsRaqam > 0 ? `${dars.darsRaqam}+` : '★'),
              nomi: m.nomi || toliq?.nomi || 'Masala to‘plami',
              masalaSoni: m.masalaSoni || toliq?.masalaSoni || 30,
              yashilMin: m.yashilMin ?? toliq?.yashilMin ?? 26,
              yashilSoni: m.yashilSoni ?? toliq?.topshiriq?.yashilSoni ?? 0,
              tugallandi: Boolean(m.tugallandi || toliq?.topshiriq?.otdi),
              tekshirilgan: toliq?.topshiriq?.holat === 'tekshirildi',
              bosqich1Qulf: Boolean(dars.bosqich1 && !dars.bosqich1.tugadi && m.majburiy),
            })
          }
        }
      }

      for (const m of Array.isArray(masalaToplamlar) ? masalaToplamlar : []) {
        if (m.kursId === faolKurs.id && !korilganIds.has(m.id)) {
          korilganIds.add(m.id)
          ochiqMasalalar.push({
            id: m.id,
            kursId: m.kursId,
            kursNomi: m.kursNomi || m.kurs?.nomi || 'Masala darslari',
            darsRaqam: m.darsRaqam || 0,
            raqamBelgi: m.darsRaqam > 0 ? `${m.darsRaqam}+` : '★',
            nomi: m.nomi,
            masalaSoni: m.masalaSoni || 30,
            yashilMin: m.yashilMin ?? 26,
            yashilSoni: m.topshiriq?.yashilSoni ?? 0,
            tugallandi: Boolean(m.topshiriq?.otdi),
            tekshirilgan: m.topshiriq?.holat === 'tekshirildi',
          })
        }
      }

      const kursMap = new Map()
      for (const m of ochiqMasalalar) {
        if (m.kursId && !kursMap.has(m.kursId)) kursMap.set(m.kursId, m.kursNomi)
      }
      const kursOpsiyalar = [...kursMap.entries()]
      const korinadigan = bolimKursFiltr
        ? ochiqMasalalar.filter((m) => m.kursId === bolimKursFiltr)
        : ochiqMasalalar

      return (
        <div key={`masala-${faolKurs.id}`} className="jda-silliq-ekran space-y-3">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setFaolKursId(null)}
              className="jda-bosish inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs font-bold text-slate-200"
            >
              <Ikon nom="chap" olcham={14} /> Orqaga
            </button>
            <div className="text-right min-w-0">
              <h2 className="text-sm font-extrabold text-white truncate">Masala darslari</h2>
              <div className="text-[10.5px] text-amber-300">
                Ochiq masalalar · {ochiqMasalalar.length} ta to‘plam
              </div>
            </div>
          </div>

          {kursOpsiyalar.length > 1 && (
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              <button
                type="button"
                onClick={() => setBolimKursFiltr('')}
                className={`jda-bosish shrink-0 rounded-full px-3 py-1 text-[11px] font-bold ${
                  !bolimKursFiltr
                    ? 'bg-amber-400 text-slate-950'
                    : 'border border-white/12 bg-white/5 text-slate-300'
                }`}
              >
                Barchasi ({ochiqMasalalar.length})
              </button>
              {kursOpsiyalar.map(([kId, kNom]) => (
                <button
                  key={kId}
                  type="button"
                  onClick={() => setBolimKursFiltr(kId)}
                  className={`jda-bosish shrink-0 rounded-full px-3 py-1 text-[11px] font-bold ${
                    bolimKursFiltr === kId
                      ? 'bg-amber-400 text-slate-950'
                      : 'border border-white/12 bg-white/5 text-slate-300'
                  }`}
                >
                  {kNom}
                </button>
              ))}
            </div>
          )}

          {korinadigan.length === 0 ? (
            <div className="rounded-2xl border border-white/10 bg-[#0d142c] py-10 px-4 text-center space-y-1.5">
              <div className="text-xs font-bold text-slate-200">Hozircha ochiq masala darslari yo‘q</div>
              <p className="text-[11px] text-slate-400">
                Kurs yo‘lagida masala bosqichiga yetganingizda ular shu yerda qayta yechish uchun doim ochiq turadi.
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {korinadigan.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  disabled={m.bosqich1Qulf}
                  onClick={() => onMasalaOch?.(m.id)}
                  className={`jda-bosish w-full rounded-2xl border px-3.5 py-3 flex items-center justify-between gap-2.5 text-left ${
                    m.bosqich1Qulf
                      ? 'border-white/10 bg-[#0b1124]/60 opacity-60 cursor-not-allowed'
                      : m.tugallandi
                        ? 'border-emerald-400/35 bg-[#0d182d]'
                        : 'border-amber-400/35 bg-[#1b1414]'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className={`flex h-10 min-w-[40px] px-1.5 shrink-0 flex-col items-center justify-center rounded-xl text-xs font-black ${
                        m.bosqich1Qulf
                          ? 'bg-white/10 text-slate-400'
                          : m.tugallandi
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : 'bg-amber-500/20 text-amber-300'
                      }`}
                    >
                      {m.bosqich1Qulf ? <Ikon nom="qulf" olcham={14} /> : m.raqamBelgi}
                    </span>
                    <div className="min-w-0">
                      <div className="text-[10px] font-bold text-amber-300 truncate">{m.kursNomi}</div>
                      <div className="text-xs font-extrabold text-white truncate">{m.nomi}</div>
                      <div className="text-[10.5px] text-slate-300 mt-0.5">
                        {m.bosqich1Qulf
                          ? 'Avval shu dars videosi va PDF ini yakunlang'
                          : `${m.yashilSoni}/${m.masalaSoni} yashil · o‘tish: ${m.yashilMin}+`}
                      </div>
                    </div>
                  </div>
                  <span
                    className={`shrink-0 rounded-xl px-2.5 py-1.5 text-[10.5px] font-extrabold ${
                      m.bosqich1Qulf
                        ? 'bg-white/10 text-slate-400'
                        : m.tugallandi
                          ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-400/35'
                          : 'bg-amber-400 text-slate-950'
                    }`}
                  >
                    {m.bosqich1Qulf ? 'Yopiq' : m.tugallandi || m.tekshirilgan ? 'Qayta / Ko‘rish' : 'Ochish →'}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      )
    }

    if (faolKurs.turkumTuri === 'audio') {
      return (
        <div key={`kurs-${faolKurs.id}`} className="jda-silliq-ekran space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setFaolKursId(null)}
              className="jda-bosish inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs font-bold text-slate-200"
            >
              <Ikon nom="chap" olcham={14} /> Orqaga
            </button>
            <div className="text-right min-w-0">
              <h2 className="text-sm font-extrabold text-white truncate">{faolKurs.nomi}</h2>
              <div className="text-[10.5px] text-purple-300">Audio darsliklar</div>
            </div>
          </div>
          <IlovaAudioBolimi
            kurs={faolKurs}
            audiolar={audiolar.filter((a) => a.kursId === faolKurs.id)}
            sinovHuquqi={sinovHuquqi}
            onTolovOch={onTolovOch}
            onHolatYangilandi={onHolatYangilandi}
          />
        </div>
      )
    }

    const choraklar =
      Array.isArray(faolKurs.bolalar) && faolKurs.bolalar.length > 0
        ? faolKurs.bolalar
        : [faolKurs]

    return (
      <IlovaDarsYolagi
        key={`yolak-${faolKurs.id}`}
        sarlavhaKurs={faolKurs}
        choraklar={choraklar}
        darsZanjirlari={darsZanjirlari}
        qollanmalar={qollanmalar}
        onOrqaga={() => setFaolKursId(null)}
        onTolovOch={onTolovOch}
        onVideoOch={onVideoOch}
        onQollanmaOch={onQollanmaOch}
        onTestOch={onTestOch}
        onMasalaOch={onMasalaOch}
      />
    )
  }

  return (
    <div key={yoLIds.join('/') || 'root'} className="jda-silliq-ekran space-y-3">
      <div className="flex items-center justify-between gap-2">
        {oxirgiOta ? (
          <button
            type="button"
            onClick={() => setYoLIds((prev) => prev.slice(0, -1))}
            className="jda-bosish inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-bold text-slate-200"
          >
            <Ikon nom="chap" olcham={13} /> {oxirgiOta.nomi}
          </button>
        ) : (
          <h2 className="text-sm font-extrabold text-white">Bo‘limlar</h2>
        )}
        <span className="text-[11px] text-slate-400">
          {oxirgiOta ? `${joriyTugunlar.length} ta bo‘lim` : '7 ta yo‘nalish'}
        </span>
      </div>

      {/* 3 kunlik sinov banneri (faqat yangilar uchun, hali sinov olinmagan bo'lsa) */}
      {!oxirgiOta && sinovHuquqi?.mumkin && (
        <button
          type="button"
          onClick={() => {
            const kimyo0 = kursDaraxti.find((k) => k.slug === 'kimyo-0-dan')
            const birinchiChorak = kimyo0?.bolalar?.[0] || kimyo0
            if (birinchiChorak) onTolovOch?.(birinchiChorak)
          }}
          className="jda-bosish w-full rounded-2xl border border-emerald-400/35 bg-gradient-to-r from-emerald-500/15 to-cyan-500/10 px-4 py-3 flex items-center justify-between gap-3 text-left"
        >
          <div className="min-w-0">
            <div className="inline-flex items-center gap-1.5 text-xs font-extrabold text-emerald-200">
              <Ikon nom="sovga" olcham={14} className="text-emerald-300 shrink-0" />
              <span>{sinovHuquqi.sinovKun || 3} kunlik bepul sinov</span>
            </div>
            <div className="text-[11px] text-slate-300 mt-0.5">
              1–{sinovHuquqi.sinovDarsSoni || 3}-darslar bepul ochiladi
            </div>
          </div>
          <span className="shrink-0 rounded-xl bg-emerald-500 px-3 py-1.5 text-[11px] font-extrabold text-slate-950">
            Boshlash
          </span>
        </button>
      )}

      {/* Minimalistik kartalar */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 lg:gap-3">
        {joriyTugunlar.map((tugun) => {
          const meta = TURKUM_META[tugun.turkumTuri] || TURKUM_META.nazariy
          const ochiq = Boolean(tugun.ochiq || tugun.qismanOchiq)
          const sinov = Boolean(tugun.sinovmi || tugun.qismanSinov)
          const narxMatn =
            tugun.bolalar?.length > 0
              ? `${tugun.bolalar.length} ta bo‘lim`
              : tugun.narxSom > 0
                ? `${Number(tugun.narxSom).toLocaleString('uz-UZ')} so‘m`
                : 'Kurs'

          return (
            <button
              key={tugun.id}
              type="button"
              onClick={() => tugunniBosish(tugun)}
              className={`jda-bosish w-full rounded-2xl border bg-gradient-to-r ${meta.rang} px-4 py-3.5 flex items-center justify-between gap-3 text-left`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#080d22]/80 border border-white/10 ${meta.badge}`}>
                  <Ikon nom={turkumIkonNomi(tugun.ikon, tugun.turkumTuri)} olcham={20} />
                </span>
                <div className="min-w-0">
                  <div className="text-sm font-extrabold text-white truncate">{tugun.nomi}</div>
                  <div className="text-[11px] text-slate-300 truncate mt-0.5">
                    {tugun.qisqaNomi || narxMatn}
                    {tugun.testSoni > 0 ? ` · ${tugun.testSoni} test` : ''}
                    {tugun.videoSoni > 0 ? ` · ${tugun.videoSoni} video` : ''}
                  </div>
                </div>
              </div>

              <span
                className={`shrink-0 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10.5px] font-extrabold ${
                  sinov
                    ? 'bg-amber-500/20 text-amber-200 border border-amber-400/30'
                    : ochiq
                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/30'
                      : 'bg-black/35 text-slate-300 border border-white/10'
                }`}
              >
                {sinov ? (
                  <>
                    <Ikon nom="vaqt" olcham={11} /> Sinov
                  </>
                ) : ochiq ? (
                  tugun.bolalar?.length > 0 ? (
                    <>
                      Kirish <Ikon nom="ong" olcham={11} />
                    </>
                  ) : (
                    <>
                      <Ikon nom="ochiq" olcham={11} /> Ochiq
                    </>
                  )
                ) : tugun.bolalar?.length > 0 ? (
                  <>
                    Ochish <Ikon nom="ong" olcham={11} />
                  </>
                ) : (
                  <>
                    <Ikon nom="qulf" olcham={11} /> Yopiq
                  </>
                )}
              </span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
