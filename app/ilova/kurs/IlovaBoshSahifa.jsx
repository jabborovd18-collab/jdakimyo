'use client'

import { ArenaKarta } from './IlovaArena'
import Image from 'next/image'
import oyna from './IlovaBepul.module.css'
import uslub from './IlovaBoshSahifa.module.css'
import Ikon from '@/components/Ikon'
import KimyoIkon from '@/components/ilova/KimyoIkonlar'
import { Atom3D, DuelQilich3D, Kristall3D, Kubok3D } from '@/components/ilova/Kimyo3DRender'
import IlovaKursDaraxtBolimi from './IlovaKursDaraxtBolimi'
import { davomiylikFormat } from './useIlovaKursHolat'

export default function IlovaBoshSahifa({
  onYangila,
  sinxron,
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
  faolAudioId = null,
  onAudioDavom,
  onMasalaOch,
  onIchkiBolimOzgardi,
  registerBackInterceptor,
}) {
  if (!holat.obunaliRuxsat && !faolKursId) {
    return (
      <BepulMarkaz
        holat={holat}
        tanla={onTabTanla}
        och={setFaolKursId}
        testOch={onTestOch}
        faolAudioId={faolAudioId}
        audioDavom={onAudioDavom}
        onYangila={onYangila}
        sinxron={sinxron}
      />
    )
  }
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
  const testMaqsad = maqsadKurs === 'testlar'
  let holatYorliq = 'TANLANGAN YO‘NALISH'
  let heroSarlavha = testMaqsad ? 'Test va Duel' : maqsadTugun?.nomi || 'Kurslar'
  let heroIzoh = testMaqsad ? 'Mavzuni tanlang va bilimingizni sinang.' : 'Chorakni tanlang va darslar bilan tanishing.'
  let ctaMatn = testMaqsad ? 'Testlarga o‘tish' : 'Kursni ko‘rish'
  let ctaBosish = () => {
    if (testMaqsad) return onTabTanla('testlar')
    if (maqsadTugun?.bolalar?.length) setFaolKursId(maqsadTugun.id)
    else document.getElementById('jda-kurs-bolimi')?.scrollIntoView()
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
      {holat.obunaliRuxsat && !ichkiKursOchiq && (
        <div data-jda-markaz="" className={uslub.markaz}>
          <div className={uslub.salom}>
            <div>
              <p>Xush kelibsiz,</p>
              <h1>{holat.user?.fullName || holat.user?.username}</h1>
            </div>
            <div className={uslub.daraja}>
              <Atom3D olcham={28} />
              <span>{holat.user?.daraja || 1}-daraja<small>{holat.user?.totalPoints || 0} XP</small></span>
            </div>
          </div>
          <section className={uslub.panel} aria-labelledby="jda-bosh-dars">
            <div className={uslub.sahna}>
              <div className={uslub.matn}>
                <p className={uslub.yorliq}>{holatYorliq}</p>
                <h2 id="jda-bosh-dars">{heroSarlavha}</h2>
                <p className={uslub.izoh}>{heroIzoh}</p>
              </div>
              <img src="/ilova/kurs/rasmlar/hero-kolba.webp" alt="" width="230" height="344" className={uslub.kolba} />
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
          <ArenaKarta och={onTabTanla} />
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
          testlar={holat.testlar || []}
          masalaToplamlar={holat.masalaToplamlar || []}
          sinovHuquqi={null}
          onTolovOch={onTolovOch}
          onVideoOch={onVideoOch}
          onQollanmaOch={onQollanmaOch}
          onTestOch={onTestOch}
          onMasalaOch={onMasalaOch}
          onIchkiBolimOzgardi={onIchkiBolimOzgardi}
          registerBackInterceptor={registerBackInterceptor}
        />
      </div>

      {holat.obunaliRuxsat && !ichkiKursOchiq && raqobatBloki}
    </div>
  )
}

function BepulMarkaz({ holat, tanla, och, testOch, faolAudioId, audioDavom, onYangila, sinxron }) {
  const daraxt = holat.kursDaraxti || []
  const audio = daraxt.find(k => k.turkumTuri === 'audio')
  const kurslar = daraxt.filter(k => k.turkumTuri === 'nazariy' && k.bolalar?.length)
  const boblar = (holat.audiolar || []).filter(a => a.kursId === audio?.id && a.qulflangan === false)
  const oxirgiAudio = boblar.reduce((eng, a) => {
    if (faolAudioId && a.id === faolAudioId) return eng
    const t = a.tinglash
    if (!t || t.tinglandi || !(Number(t.oxirgiSoniya) >= 5)) return eng
    const vaqt = t.oxirgiTinglanganAt ? new Date(t.oxirgiTinglanganAt).getTime() : 1
    if (!eng || vaqt > eng.vaqt) return { audio: a, vaqt }
    return eng
  }, null)?.audio || null
  const guruhlar = ['sinf', 'abituriyent'].map(tur => {
    const testlar = (holat.testlar || []).filter(t => t.testTuri === tur)
    return { tur, jami: testlar.length, son: testlar.filter(t => t.birinchiUrinish).length }
  })
  const davom = holat.testlar?.find(t =>
    ['sinf', 'abituriyent'].includes(t.testTuri) && t.jarayondaUrinish &&
    t.haqiqiyHolat?.ochiq && !t.darsQulflangan && !t.videoQulflangan && !t.pdfQulflangan
  )
  const audioOchiq = audio && (audio.ochiq || boblar.length > 0)
  const mavjud = guruhlar.filter(g => g.jami > 0)
  const testBor = mavjud.length > 0
  function bolim(id) {
    och(id)
    window.scrollTo({ top: 0, behavior: 'instant' })
  }

  return (
    <div data-jda-markaz="" className={oyna.markaz}>
      <section className={oyna.sinov + ' jda-oq-qolsin'}>
        <div className={oyna.sahna} aria-hidden="true">
          <Image unoptimized src="/ilova/kurs/rasmlar/molekula-emerald.webp" width={160} height={150} alt="" />
          <Image unoptimized src="/ilova/kurs/rasmlar/hero-kolba.webp" width={172} height={257} alt="" />
        </div>
        <div className={oyna.matn}>
          <span className={oyna.yorliq}><Atom3D olcham={20} /> {davom ? 'Tugallanmagan test' : testBor ? 'Bepul testlar' : 'JDA Kimyo'}</span>
          <h1>{davom ? davom.nomi : testBor ? <>Bilimingizni<br />sinang</> : audioOchiq ? 'Tinglab o‘rganing' : 'Xush kelibsiz!'}</h1>
          {davom ? <>
            <button className={oyna.asosiy} onClick={() => testOch(davom.id)}>Davom ettirish <Ikon nom="play" olcham={17} /></button>
            <button onClick={() => tanla('testlar', davom.testTuri)}>Barcha testlar <Ikon nom="ong" olcham={17} /></button>
          </> : testBor ? mavjud.map(({tur}, i) => (
            <button key={tur} className={i === 0 ? oyna.asosiy : undefined} onClick={() => tanla('testlar', tur)}>
              {tur === 'sinf' ? 'Sinf testlari' : 'Abituriyent testlari'} <Ikon nom="ong" olcham={17} />
            </button>
          )) : audioOchiq ? (
            <>
              <p className={oyna.izoh}>Audio darsliklarni tinglang</p>
              <button className={oyna.asosiy} onClick={() => tanla('audio')}>Audiokitoblar <Ikon nom="ong" olcham={17} /></button>
            </>
          ) : <>
            <p className={oyna.izoh} role="status">{sinxron === 'xato' ? 'Ro‘yxatni olish uchun internetni tekshiring.' : sinxron === 'kutish' ? 'Bo‘limlar yuklanmoqda…' : 'Yangi testlar va audioboblar shu yerda paydo bo‘ladi.'}</p>
            <button className={oyna.asosiy} disabled={sinxron === 'kutish'} onClick={onYangila}>Yangilash <Ikon nom="ong" olcham={17} /></button>
          </>}
        </div>
      </section>
      <div className={oyna.juft}>
        <button className={oyna.duel} disabled={!testBor} onClick={() => tanla('duel')}>
          <span className={oyna.rasm} aria-hidden="true"><DuelQilich3D olcham={56} /></span>
          <strong>Duel {testBor && <Ikon nom="ong" olcham={16} />}</strong>
          <small>{testBor ? 'Do‘st bilan bellashing' : 'Ochiq test yo‘q'}</small>
        </button>
        {!testBor && audioOchiq ? (
          <button className={oyna.audio} disabled>
            <span className={oyna.rasm} aria-hidden="true"><Atom3D olcham={48} /></span>
            <strong>Testlar</strong>
            <small>Hali e’lon qilinmagan</small>
          </button>
        ) : <button className={oyna.audio} disabled={!audioOchiq} onClick={() => tanla('audio')}>
          <span className={oyna.rasm} aria-hidden="true">
            <span className={oyna.tolqin}>{[9,20,12,28,15,35,19,8,20,10,18,32,14,24,12,30,18,10].map((h,i) => <i key={i} style={{height:h}} />)}</span>
            <KimyoIkon nom="audio" olcham={46} />
          </span>
          <strong>Audiokitoblar {audioOchiq && <Ikon nom="ong" olcham={16} />}</strong>
          <small>{audioOchiq ? 'Kimyo audio darsliklari' : 'Tez kunda'}</small>
        </button>}
      </div>
      {oxirgiAudio && (
        <button
          type="button"
          onClick={() => (audioDavom ? audioDavom(oxirgiAudio.id) : tanla('audio'))}
          className={oyna.audioDavom}
        >
          <div className="flex items-center gap-3 min-w-0">
            <span className={oyna.audioDavomGem} aria-hidden="true">
              <Ikon nom="play" olcham={16} />
            </span>
            <div className="min-w-0">
              <div className="text-[15px] font-extrabold tracking-tight text-[var(--ilova-text)] truncate">
                {oxirgiAudio.nomi}
              </div>
              <div className="text-xs text-[var(--ilova-muted)] mt-0.5 tabular-nums">
                Davom etish{oxirgiAudio.tinglash?.foiz >= 3 ? ` · ${oxirgiAudio.tinglash.foiz}%` : ''}
              </div>
            </div>
          </div>
          <Ikon nom="ong" olcham={17} />
          {oxirgiAudio.tinglash?.foiz >= 3 && (
            <span className={oyna.audioDavomChiziq} aria-hidden="true">
              <i style={{ width: `${Math.min(100, oxirgiAudio.tinglash.foiz)}%` }} />
            </span>
          )}
        </button>
      )}
      <ArenaKarta och={tanla} />
      {!kurslar.length && guruhlar.some(g => g.jami > 0) && <section className={oyna.kurs}>
        <header><h2>Mening natijalarim</h2><span>{holat.user?.totalPoints || 0} XP</span></header>
        <p className="my-3 text-xs text-[var(--ilova-muted)]">Yechilgan testlar</p>
        {guruhlar.filter(g => g.jami > 0).map(({tur, jami, son}) => (
          <button key={tur} onClick={() => tanla('testlar', tur)}>
            {tur === 'sinf' ? <Atom3D olcham={40} /> : <Kristall3D olcham={40} />}
            <span><strong>{tur === 'sinf' ? 'Sinf' : 'Abituriyent'}</strong>
              <small>{jami ? son + ' / ' + jami + ' ta test' : 'Hali test qo‘shilmagan'}</small>
            </span>
            {jami > 0 && <progress aria-label={tur} value={son} max={jami} className={oyna.foiz} />}
            <Ikon nom="ong" olcham={17} />
          </button>
        ))}
      </section>}
      {kurslar.length > 0 && <section className={oyna.kurs}>
        <header>
          <h2>Kimyo kurslari</h2>
          <span>1 chorak <b>50 000 so‘m</b></span>
        </header>
        <div className={oyna.tarkib}>
          <span><KimyoIkon nom="video" olcham={16} /> Video darslar</span>
          <span><Ikon nom="kitob" olcham={16} /> Qo‘llanmalar</span>
          <span><KimyoIkon nom="test" olcham={16} /> Testlar</span>
        </div>
        {kurslar.map(k => {
          const videoSoni = k.bolalar.reduce((jami, ch) => jami + (Number(ch.videoSoni) || 0), 0)
          return (
          <button key={k.id} onClick={() => bolim(k.id)}>
            <Image unoptimized src={'/ilova/kurs/rasmlar/' + (k.slug?.includes('organik') ? 'organika-benzol' : 'molekula-emerald') + '.webp'} width={54} height={50} alt="" />
            <span><strong>{k.nomi}</strong><small>{k.bolalar.length} ta chorak{videoSoni > 0 && ' · ' + videoSoni + ' ta video'}</small></span>
            {!k.ochiq && !k.bolalar.some(ch => ch.ochiq) && <span aria-label="Qulflangan" role="img"><Ikon nom="qulf" olcham={16} /></span>}
            <Ikon nom="ong" olcham={17} />
          </button>
          )
        })}
      </section>}
    </div>
  )
}
