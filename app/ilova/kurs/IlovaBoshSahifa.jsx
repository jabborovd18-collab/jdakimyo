'use client'

import uslub from './IlovaBoshSahifa.module.css'
import Ikon from '@/components/Ikon'
import KimyoIkon from '@/components/ilova/KimyoIkonlar'
import { Atom3D, DuelQilich3D, Kristall3D, Kubok3D } from '@/components/ilova/Kimyo3DRender'
import IlovaKursDaraxtBolimi from './IlovaKursDaraxtBolimi'
import { davomiylikFormat } from './useIlovaKursHolat'

export default function IlovaBoshSahifa({
  holat,
  tema = 'dark',
  maqsadKurs = 'kimyo-0-dan',
  ichkiKursOchiq,
  faolKursId,
  setFaolKursId,
  pushTaklifKorinadi,
  pushYoqilmoqda,
  onPushYoqish,
  onPushYopish,
  onTabTanla,
  onVideoOch,
  onVideolarSahifaOch,
  onTolovOch,
  onQollanmaOch,
  onTestOch,
  onMasalaOch,
  onHolatYangilandi,
  onIchkiBolimOzgardi,
  registerBackInterceptor,
}) {
  const qizilSoni = holat.kursProfilStat?.qizilTestlarSoni || 0
  const qaytaSoni = holat.kursProfilStat?.qaytaYechishSoni || 0
  const pushMumkin =
    pushTaklifKorinadi && holat?.obunaliRuxsat && holat?.pushSozlangan !== false

  const jamiTestlar = Array.isArray(holat.testlar) ? holat.testlar.length : 0
  const ozlashganlar = Array.isArray(holat.testlar)
    ? holat.testlar.filter((t) => t.ozlashtirish?.ozlashtirildi).length
    : 0
  const asosiyFoiz =
    holat.oxirgiFaolVideo?.korish?.foiz > 0
      ? Math.min(100, Math.round(holat.oxirgiFaolVideo.korish.foiz))
      : jamiTestlar > 0
        ? Math.round((ozlashganlar / jamiTestlar) * 100)
        : 0

  const kimyo0 = (holat.kursDaraxti || []).find((k) => k.slug === 'kimyo-0-dan') || (holat.kursDaraxti || [])[0]
  const organika = (holat.kursDaraxti || []).find((k) => k.slug === 'organik-kimyo-0-dan')
  const maqsadTugun = maqsadKurs === 'organik-kimyo-0-dan' && organika ? organika : kimyo0
  const birinchiChorak = kimyo0?.bolalar?.find((k) => k.slug === 'kimyo-0-dan-1-chorak')
  const testMaqsad = maqsadKurs === 'testlar'
  const sinov = !testMaqsad && maqsadTugun === kimyo0 && birinchiChorak && holat.sinovHuquqi
  const taklif = sinov?.mumkin || sinov?.sabab === 'tg_ulanmagan'
  let holatYorliq = taklif ? 'BEPUL SINOV' : 'TANLANGAN YO‘NALISH'
  let heroSarlavha = testMaqsad ? 'Test va Duel' : maqsadTugun?.nomi || 'Kurslar'
  let heroIzoh = testMaqsad ? 'Mavzuni tanlang va bilimingizni sinang.' : 'Chorakni tanlang va darslar bilan tanishing.'
  let ctaMatn = testMaqsad ? 'Testlarga o‘tish' : 'Kursni ko‘rish'
  let ctaBosish = () => {
    if (testMaqsad) return onTabTanla('testlar')
    if (maqsadTugun?.bolalar?.length) setFaolKursId(maqsadTugun.id)
    else document.getElementById('jda-kurs-bolimi')?.scrollIntoView()
  }
  if (taklif) {
    heroIzoh = `1-chorakning dastlabki ${sinov.sinovDarsSoni} ta darsini ${sinov.sinovKun} kun bepul sinab ko‘ring.`
    ctaMatn = 'Sinov shartlarini ko‘rish'
    ctaBosish = () => onTolovOch?.(birinchiChorak)
  }
  let videoProgressFoiz = null

  if (qizilSoni > 0) {
    holatYorliq = `${qizilSoni} TA QIZIL MAVZU`
    heroSarlavha = `${qizilSoni} ta mavzuni takrorlang`
    heroIzoh = 'Xatolarni ko‘rib chiqing va testni qayta yeching.'
    ctaMatn = 'Qizil mavzularni tuzatish'
    ctaBosish = () => onTabTanla('testlar')
  } else if (holat.oxirgiFaolVideo) {
    const vid = holat.oxirgiFaolVideo
    holatYorliq = 'HOZIRGI DARS'
    heroSarlavha = vid.nomi
    heroIzoh = `${vid.kursNomi}${vid.korish?.maxSoniya > 0 ? ` · ${davomiylikFormat(vid.korish.maxSoniya)}` : ''}`
    videoProgressFoiz = Math.max(0, Math.min(100, vid.korish?.foiz || 0))
    ctaMatn = `Darsni davom ettirish (${vid.korish?.foiz || 0}%)`
    ctaBosish = () => onVideoOch(vid.id)
  } else if (qaytaSoni > 0) {
    holatYorliq = `TAKRORLASH · ${qaytaSoni} TA MAVZU`
    heroSarlavha = 'Bilimingizni mustahkamlang'
    heroIzoh = 'Har bir mavzu uchun o‘zlashtirish shartini tekshiring.'
    ctaMatn = 'Mavzularga o‘tish'
    ctaBosish = () => onTabTanla('testlar')
  }

  const tezkorAmallar = [
    {
      id: 'mavzular',
      nom: 'Mavzular',
      render: () => <Atom3D olcham={30} />,
      bosish: () => {
        if (typeof document !== 'undefined') {
          document.getElementById('jda-kurs-bolimi')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
        }
      },
    },
    {
      id: 'testlar',
      nom: 'Testlar',
      render: () => <Kristall3D olcham={28} />,
      bosish: () => onTabTanla('testlar'),
    },
    {
      id: 'duel',
      nom: 'Duel',
      render: () => <DuelQilich3D olcham={28} />,
      bosish: () => onTabTanla('duel'),
    },
    {
      id: 'reyting',
      nom: 'Reyting',
      render: () => <Kubok3D olcham={28} />,
      bosish: () => onTabTanla('reyting'),
    },
  ]

  const raqobatBloki = (
    <section className="space-y-2.5">
      <div className="flex items-center justify-between px-0.5">
        <div className="flex items-center gap-1.5">
          <span className="h-3.5 w-1 rounded-full bg-emerald-400" />
          <h2 className="text-sm font-black tracking-tight text-white">Raqobat</h2>
        </div>
        <button
          type="button"
          onClick={() => onTabTanla('reyting')}
          className="text-xs font-bold text-emerald-400 hover:underline min-h-[44px]"
        >
          Barchasi →
        </button>
      </div>

      <div className="space-y-2.5">
        <button
          type="button"
          onClick={() => onTabTanla('reyting')}
          className="jda-bosish jda-glass w-full rounded-[22px] px-4 py-3.5 flex items-center justify-between gap-3 text-left"
        >
          <div className="flex items-center gap-3.5 min-w-0">
            <Kubok3D olcham={46} className="shrink-0" />
            <div className="min-w-0">
              <div className="text-sm sm:text-base font-extrabold text-white">24 soatlik TOP-5</div>
              <div className="text-xs text-zinc-400 leading-snug mt-0.5">
                Birinchi urinishda 60% yoki undan yuqori natija bilan reytingga kiring.
              </div>
            </div>
          </div>
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[var(--ilova-border)] bg-[var(--ilova-surface-2)] text-zinc-400">
            <Ikon nom="ong" olcham={14} />
          </span>
        </button>

        <button
          type="button"
          onClick={() => onTabTanla('duel')}
          className="jda-bosish jda-glass w-full rounded-[22px] px-4 py-3.5 flex items-center justify-between gap-3 text-left"
        >
          <div className="flex items-center gap-3.5 min-w-0">
            <DuelQilich3D olcham={46} className="shrink-0" />
            <div className="min-w-0">
              <div className="text-sm sm:text-base font-extrabold text-white">Do‘stlar bilan duel</div>
              <div className="text-xs text-zinc-400 leading-snug mt-0.5">
                G‘alaba uchun 15 XP olish mumkin. Kunlik limit bor.
              </div>
            </div>
          </div>
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[var(--ilova-border)] bg-[var(--ilova-surface-2)] text-zinc-400">
            <Ikon nom="ong" olcham={14} />
          </span>
        </button>
      </div>
    </section>
  )

  return (
    <div className={ichkiKursOchiq ? undefined : uslub.sahifa}>
      {!ichkiKursOchiq && (
        <div className={uslub.markaz}>
          <div className={uslub.salom}>
            <div>
              <p>Xush kelibsiz,</p>
              <h1>{holat.user?.fullName || holat.user?.username}</h1>
            </div>
            <div className={uslub.daraja}>
              <Atom3D olcham={28} />
              <span>{holat.user?.level || 1}-daraja<small>{holat.user?.totalPoints || 0} XP</small></span>
            </div>
          </div>
          <section className={uslub.panel} aria-labelledby="jda-bosh-dars">
            <div className={uslub.sahna}>
              <div className={uslub.matn}>
                <p className={uslub.yorliq}>{holatYorliq}</p>
                <h2 id="jda-bosh-dars">{heroSarlavha}</h2>
                <p className={uslub.izoh}>{heroIzoh}</p>
              </div>
              <img src="/ilova/kurs/rasmlar/hero-kolba.png" alt="" width="230" height="344" className={uslub.kolba} />
            </div>
            <div className={uslub.amallar}>
              <button type="button" onClick={ctaBosish} className={uslub.boshlash}>
                <Ikon nom="play" olcham={15} />{ctaMatn}
              </button>
              {(holat.videolar?.length > 0 || holat.adminmi) && (
                <button type="button" onClick={onVideolarSahifaOch} className={uslub.videolar}>
                  <KimyoIkon nom="video" olcham={15} /> Videolar
                </button>
              )}
            </div>
            {holat.obunaliRuxsat && <div className={uslub.olchov} aria-label="O‘zlashtirish">
              <b>{videoProgressFoiz ?? asosiyFoiz}%</b>
              <div><span style={{ width: `${videoProgressFoiz ?? asosiyFoiz}%` }} /></div>
            </div>}
          </section>
          <div className={uslub.tezkor}>
            {tezkorAmallar.map((t) => (
              <button type="button" key={t.id} onClick={t.bosish}>
                {t.render()}<span>{t.nom}</span>
              </button>
            ))}
          </div>
          {holat.obunaliRuxsat && <dl className={uslub.raqamlar}>
            <div><dt>Kurs XP</dt><dd>{holat.meningKursReyting?.kursXp || 0}</dd></div>
            <div><dt>O‘zlashtirish</dt><dd>{videoProgressFoiz ?? asosiyFoiz}%</dd></div>
            <div><dt>Kurs o‘rni</dt><dd>{holat.meningKursReyting?.orin ? `#${holat.meningKursReyting.orin}` : '—'}</dd></div>
          </dl>}
          {pushMumkin && (
            <div className="jda-glass rounded-2xl px-3.5 py-2.5 flex items-center justify-between gap-2.5">
              <div className="min-w-0">
                <div className="text-xs font-bold text-white">Dars eslatmalarini yoqish</div>
                <div className="text-xs text-zinc-400">Yangi test va muddat xabarnomalari</div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={onPushYoqish}
                  disabled={pushYoqilmoqda}
                  className="jda-bosish jda-oq-qolsin min-h-[44px] rounded-full bg-emerald-500 px-3.5 py-1.5 text-xs font-extrabold text-white disabled:opacity-50"
                >
                  {pushYoqilmoqda ? '...' : 'Yoqish'}
                </button>
                <button
                  type="button"
                  onClick={onPushYopish}
                  aria-label="Eslatma taklifini yopish"
                  className="flex h-11 w-11 items-center justify-center rounded-full bg-white/5 text-zinc-400 hover:text-white"
                >
                  <Ikon nom="yopish" olcham={14} />
                </button>
              </div>
            </div>
          )}

        </div>
      )}

      {/* Asosiy kurslar va bo'limlar */}
      <div id="jda-kurs-bolimi" className={uslub.kurslar}>
        <IlovaKursDaraxtBolimi
          kursDaraxti={holat.kursDaraxti || []}
          maqsadKurs={maqsadKurs}
          faolKursId={faolKursId}
          setFaolKursId={setFaolKursId}
          tema={tema}
          darsZanjirlari={holat.darsZanjirlari || {}}
          qollanmalar={holat.qollanmalar || []}
          audiolar={holat.audiolar || []}
          testlar={holat.testlar || []}
          masalaToplamlar={holat.masalaToplamlar || []}
          sinovHuquqi={holat.sinovHuquqi || null}
          onTolovOch={onTolovOch}
          onVideoOch={onVideoOch}
          onQollanmaOch={onQollanmaOch}
          onTestOch={onTestOch}
          onMasalaOch={onMasalaOch}
          onHolatYangilandi={onHolatYangilandi}
          onIchkiBolimOzgardi={onIchkiBolimOzgardi}
          registerBackInterceptor={registerBackInterceptor}
        />
      </div>

      {!ichkiKursOchiq && raqobatBloki}
    </div>
  )
}
