'use client'

import { useEffect, useRef, useState } from 'react'
import iosUslub from './IlovaOrnatish.module.css'
import Image from 'next/image'
import Ikon from '@/components/Ikon'
import { ilovaKirishYoliYasa, ilovaOrnatilganManzilYasa } from '@/lib/ilova-marshrut'
import { qachon } from '@/lib/sana'

export function IlovaElonlarModali({ elonlar, onTanishdim, onYopish }) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Axborot markazi"
      onClick={onYopish}
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 p-3 sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="jda-sheet-kirish jda-scroll w-full max-w-lg max-h-[86dvh] overflow-y-auto rounded-3xl border border-[var(--ilova-border)] bg-[var(--ilova-surface)] p-5 space-y-3.5 shadow-2xl"
      >
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-extrabold text-white">Axborot markazi</h3>
            <p className="text-xs text-[var(--ilova-muted)]">{elonlar?.length || 0} ta e’lon va xabar</p>
          </div>
          <button
            type="button"
            onClick={onYopish}
            aria-label="Axborot markazini yopish"
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--ilova-border)] bg-white/5 text-sm text-slate-300 hover:bg-white/10"
          >
            ✕
          </button>
        </div>

        {!elonlar || elonlar.length === 0 ? (
          <div className="rounded-2xl border border-[var(--ilova-border)] bg-[var(--ilova-bg)] py-10 text-center text-xs text-[var(--ilova-muted)]">
            Hozircha e’lonlar yo‘q.
          </div>
        ) : (
          <div className="space-y-3">
            {elonlar.map((el) => (
              <article
                key={el.id}
                className={`rounded-2xl border p-4 space-y-2.5 ${
                  el.pin ? 'border-amber-400/40 bg-[var(--ilova-surface-2)]' : 'border-[var(--ilova-border)] bg-[var(--ilova-bg)]'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-1.5">
                    {el.pin && (
                      <span className="rounded-full bg-amber-400/20 px-2 py-0.5 font-bold text-amber-200">
                        Muhim
                      </span>
                    )}
                    <span className="rounded-full bg-cyan-500/15 px-2.5 py-0.5 font-semibold text-cyan-200">
                      {el.kursNomi}
                    </span>
                  </div>
                  <span className="text-[var(--ilova-muted)]">{qachon(el.createdAt)}</span>
                </div>
                <h4 className="text-sm font-bold text-white">{el.sarlavha}</h4>
                <p className="text-xs text-slate-200 leading-relaxed whitespace-pre-line">{el.matn}</p>
                {el.rasmUrl && /^(\/(?!\/)|https:\/\/)/i.test(String(el.rasmUrl).trim()) && (
                  <img
                    src={el.rasmUrl}
                    alt={el.sarlavha}
                    className="w-full max-h-56 rounded-xl border border-[var(--ilova-border)] object-cover"
                  />
                )}
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  {el.faylUrl && /^(\/(?!\/)|https:\/\/)/i.test(String(el.faylUrl).trim()) && (
                    <a
                      href={el.faylUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border border-[var(--ilova-border)] bg-white/10 px-3 py-2 text-xs font-bold text-white"
                    >
                      <Ikon nom="fayl" olcham={14} />
                      {el.faylNomi || 'Faylni ochish'}
                    </a>
                  )}
                  {el.havola && /^(\/(?!\/)|https:\/\/)/i.test(String(el.havola).trim()) && (
                    <a
                      href={el.havola}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl bg-cyan-500/20 border border-cyan-400/40 px-3 py-2 text-xs font-bold text-cyan-200"
                    >
                      <Ikon nom="tashqi" olcham={14} />
                      {el.havolaMatn || 'Havola'}
                    </a>
                  )}
                  <button
                    type="button"
                    disabled={el.tanishdim}
                    onClick={() => onTanishdim(el.id)}
                    className={`ml-auto min-h-[40px] inline-flex items-center gap-1 rounded-xl px-3.5 py-2 text-xs font-bold ${
                      el.tanishdim
                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/30'
                        : 'bg-white/15 text-white hover:bg-white/20'
                    }`}
                  >
                    <Ikon nom="belgi" olcham={14} />
                    {el.tanishdim ? '✓ Tanishdim' : 'Tanishdim'}
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

// Tayyor MP4 manzillari qo‘shilganda qo‘llanma faqat tanlangan qurilma uchun yuklanadi.
const ornatishVideo = { ios: '/ilova/kurs/iphone/ornatish.mp4?v=safari2', android: '/ilova/kurs/yorliq/android.mp4?v=ovoz1' }

function ilovaYoli() {
  return ilovaKirishYoliYasa(window.location.pathname, window.location.search)
}

// «Ilovani ochish» yangi PWA scope (/ilova) ichidagi bo‘lim va xavfsiz parametrlarni saqlab ochadi.
function ornatilganIlovaYoli() {
  return ilovaOrnatilganManzilYasa(window.location.pathname, window.location.search)
}

function TashqiBrauzer({ ios }) {
  const kursHavola = 'https://www.jdakimyo.uz' + ilovaYoli()
  const [nusxa, setNusxa] = useState('')
  async function nusxala() {
    try {
      await navigator.clipboard.writeText(kursHavola)
      setNusxa('tayyor')
    } catch {
      setNusxa('qolda')
    }
  }
  return (
    <div className="space-y-3">
      {!ios && (
        <a href={'intent://www.jdakimyo.uz' + ilovaYoli() + '#Intent;scheme=https;package=com.android.chrome;end'}
          className="jda-bosish flex min-h-[52px] items-center justify-center gap-2 rounded-2xl border border-emerald-100/60 bg-gradient-to-br from-emerald-200 via-emerald-300 to-teal-400 text-base font-extrabold text-[#032924] shadow-[0_6px_22px_#00e2ae22]">
          Chrome’da ochish <Ikon nom="tashqi" olcham={20} />
        </a>
      )}
      <p className="px-1 text-sm leading-5">
        {ios ? 'Menyudan «Safari’da ochish» yoki «Tashqi brauzerda ochish»ni tanlang.'
          : 'Chrome ochilmasa, menyudan «Tashqi brauzerda ochish»ni tanlang.'}
      </p>
      <button type="button" onClick={nusxala}
        className="jda-bosish flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl border border-[var(--ilova-border)] bg-emerald-400/10 text-sm font-bold">
        <Ikon nom="nusxa" olcham={18} /> Havolani nusxalash
      </button>
      <div role="status" className="text-center text-sm empty:hidden">
        {nusxa === 'tayyor' && (ios ? 'Havola nusxalandi. Uni Safari manzil satriga joylang.' : 'Havola nusxalandi. Uni Chrome manzil satriga joylang.')}
        {nusxa === 'qolda' && (
          <>
            Havolani bosib turing va nusxalang.
            <input aria-label="Kurs havolasi" readOnly value={kursHavola} onFocus={(e) => e.target.select()}
              className="mt-2 min-h-11 w-full select-all rounded-xl bg-transparent text-center" />
          </>
        )}
      </div>
    </div>
  )
}

function useOrnatishRoligi(ochiq) {
  const rolik = useRef(null)
  useEffect(() => {
    if (!ochiq) return
    const yonlama = window.matchMedia('(orientation: landscape)')
    let kadr
    const markazla = () => {
      cancelAnimationFrame(kadr)
      kadr = requestAnimationFrame(() => {
        if (!document.fullscreenElement) rolik.current?.parentElement?.scrollIntoView({ block: 'center', behavior: 'instant' })
      })
    }
    markazla()
    yonlama.addEventListener('change', markazla)
    return () => {
      cancelAnimationFrame(kadr)
      yonlama.removeEventListener('change', markazla)
    }
  }, [ochiq])
  return rolik
}

function AndroidOrnatishVideo({ video }) {
  const [ochiq, setOchiq] = useState(false)
  const rolik = useOrnatishRoligi(ochiq)
  function menyudanBoshlash() {
    const el = rolik.current
    if (!el) return
    el.currentTime = 22.08
    el.play().catch(() => {})
  }
  return (
    <details className="mt-3" onToggle={e => setOchiq(e.currentTarget.open)}>
      <summary className="cursor-pointer py-3 text-center text-sm text-emerald-200">Qanday o‘rnatiladi? · 0:57</summary>
      {ochiq && <div className={iosUslub.rolik}>
        <video ref={rolik} className="mx-auto w-full max-h-[52dvh] rounded-2xl bg-black" aria-label="Android’da o‘rnatish" controls playsInline
          preload="metadata" poster="/ilova/kurs/yorliq/android.png?v=ovoz1" src={video}>
          <track kind="captions" src="/ilova/kurs/yorliq/android-uz.vtt?v=ovoz1" srcLang="uz" label="O‘zbekcha" />
        </video>
        <button type="button" onClick={menyudanBoshlash} className="mt-2 w-full min-h-11 rounded-xl border border-emerald-300/30 bg-emerald-400/10 text-sm font-semibold text-emerald-200">
          Tugma yo‘qmi? Chrome orqali o‘rnatish · 0:22
        </button>
      </div>}
    </details>
  )
}

export function IlovaOrnatishModali({ onYopish, onOrnatish, ichki, sahifa = false, tayyor = false }) {
  const Qobiq = sahifa ? 'section' : 'dialog'
  const [eslatma, setEslatma] = useState(() => window.location.hash === '#ochish')
  const oyna = useRef(null)
  const ios = /iPhone|iPad|iPod/i.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  const manba = /Instagram/i.test(navigator.userAgent) ? 'Instagram' : /Telegram/i.test(navigator.userAgent) ? 'Telegram' : 'Ichki brauzer'
  const video = ornatishVideo[ios ? 'ios' : 'android']
  const qadamlar = ios
    ? ['Safari menyusidan «Ulashish»ni tanlang.', '«Bosh ekranga qo‘shish»ni bosing.', '«Veb-ilova sifatida ochish» chiqsa, uni yoqing va «Qo‘shish»ni bosing.']
    : ['Chrome menyusini oching. Uch nuqta yuqori o‘ng tomonda.', '«Bosh ekranga qo‘shish» yoki «Ilovani o‘rnatish»ni tanlang.', '«O‘rnatish»ni bosib tasdiqlang.']

  useEffect(() => {
    if (sahifa) return
    const el = oyna.current
    try {
      if (el && !el.open && typeof el.showModal === 'function') el.showModal()
    } catch {}
    return () => {
      try {
        if (el?.open && typeof el.close === 'function') el.close()
      } catch {}
    }
  }, [sahifa])

  if (ios && sahifa && !tayyor) return <IphoneOrnatish ichki={ichki} manba={manba} eslatma={eslatma} video={video} />

  return (
    <Qobiq
      ref={oyna}
      aria-labelledby="ornatish-nomi"
      onCancel={onYopish}
      onClick={(e) => { if (!sahifa && e.target === e.currentTarget) onYopish() }}
      className="m-auto w-[calc(100%-28px)] max-w-[420px] max-h-[90dvh] overflow-y-auto overscroll-contain rounded-[30px] bg-transparent p-0 text-[color:var(--ilova-text)] shadow-2xl backdrop:bg-[#00131c]/65 backdrop:backdrop-blur-md"
    >
      <div className="rounded-[30px] border border-[var(--ilova-border)] bg-[var(--ilova-bg)] p-3">
        <div className="jda-oq-qolsin relative overflow-hidden rounded-[23px] border border-emerald-200/25 p-5 text-white"
          style={{ background: 'radial-gradient(ellipse at top left, #135952, transparent 69%), linear-gradient(135deg, #04242b, #090f28)' }}>
          {!sahifa && <button type="button" aria-label="Yo‘riqnomani yopish" onClick={onYopish}
            className="jda-bosish absolute top-3 right-3 grid h-11 w-11 place-items-center rounded-full border border-white/20 bg-white/10">
            <Ikon nom="yopish" olcham={17} />
          </button>}
          <div className="flex items-center gap-3">
            <Image src="/ilova/kurs/icon-192.png?v=jda-original" alt="" width={60} height={60} unoptimized className="rounded-2xl border border-white/25 shadow-lg" />
            <div className="text-lg font-black">JDA Kimyo
              <div className="text-xs font-semibold text-emerald-200">{ichki ? manba : ios ? 'iPhone va iPad · Safari' : 'Android · Chrome'}</div>
            </div>
          </div>
          <h2 id="ornatish-nomi" className="mt-4 text-[22px] font-bold leading-tight">{tayyor ? 'Ilova o‘rnatildi' : ichki ? 'Tashqi brauzerda oching' : ios && /iPad/.test(navigator.userAgent) ? 'Ilovani qurilmaga o‘rnating' : 'Ilovani telefonga o‘rnating'}</h2>
          <p className="mt-2 text-sm leading-5 text-slate-200">{tayyor ? 'Bosh ekrandagi JDA Kimyo belgisini bosing.' : ichki ? 'Ilovani o‘rnatish uchun havolani ' + (ios ? 'Safari’da' : 'Chrome’da') + ' oching.' : 'JDA Kimyoni bosh ekrandan bir bosishda oching.'}</p>
        </div>
        <div className="px-2 pt-4 pb-2">
          {tayyor ? null : ichki ? <TashqiBrauzer ios={ios} /> : <>
          {(!onOrnatish || ios) && <>
          <ol className="space-y-3">
            {qadamlar.map((matn, i) => (
              <li key={matn} className="flex items-center gap-3 text-sm font-medium leading-5">
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl border border-[var(--ilova-border)] bg-emerald-400/10 font-bold text-emerald-300">{i + 1}</span>
                <span>{matn}</span>
              </li>
            ))}
          </ol>
          {ios ? <video className="mt-4 w-full max-h-[36dvh]" controls playsInline preload="none" src={video}>
            <track kind="captions" src="/ilova/kurs/iphone/uz.vtt?v=safari2" srcLang="uz" label="O‘zbekcha" />
          </video> : <AndroidOrnatishVideo video={video} />}
          </>}
          {onOrnatish && !ios && (
            <button type="button" className="jda-bosish mt-5 min-h-[50px] w-full rounded-2xl bg-gradient-to-br from-emerald-300 to-teal-400 text-sm font-extrabold text-[#032924]" onClick={onOrnatish}>
              Ilovani o‘rnatish
            </button>
          )}
          </>}
          {sahifa && !ichki && (tayyor || !onOrnatish || eslatma) && (
            <div className="mt-5 text-center">
              {!tayyor && !eslatma && <p className="text-xs mb-2">Avval o‘rnatganmisiz?</p>}
              {(tayyor || !eslatma) && <a href={ornatilganIlovaYoli() + '#ochish'} target="_blank" rel="noopener" onClick={() => { if (!tayyor) setTimeout(() => setEslatma(true), 500) }}
                className="grid min-h-12 place-items-center rounded-2xl bg-emerald-300 font-bold text-[#032924]">
                Ilovani ochish
              </a>}
              {eslatma && !tayyor && <p role="status" className="mt-3 text-sm">Ilova ochilmasa, bosh ekrandagi JDA Kimyo belgisini bosing.</p>}
            </div>
          )}
        </div>
      </div>
    </Qobiq>
  )
}

function IphoneOrnatish({ ichki, manba, eslatma, video }) {
  const [korish, setKorish] = useState(false)
  const rolik = useOrnatishRoligi(korish)
  const qadamgaOt = (soniya) => {
    if (!rolik.current) return
    rolik.current.currentTime = soniya
    rolik.current.play().catch(() => {})
  }
  const [xato, setXato] = useState(false)
  const [ochish, setOchish] = useState(eslatma)
  const ipad = /iPad/.test(navigator.userAgent) || navigator.platform === 'MacIntel'
  return (
    <section className={iosUslub.oyna + ' jda-oq-qolsin'} aria-labelledby="ornatish-nomi">
      <header>
        <Image unoptimized src="/ilova/kurs/apple-touch-icon.png" width={52} height={52} alt="" />
        <div><strong>JDA Kimyo</strong><small>{ichki ? manba : (ipad ? 'iPad' : 'iPhone') + ' · Safari'}</small></div>
      </header>
      <h1 id="ornatish-nomi">{ichki ? 'Safari’da oching' : 'Bosh ekranga qo‘shing'}</h1>
      {ichki ? <>
        <p>Havolani nusxalang, Safari manzil satriga joylang va oching.</p>
        <TashqiBrauzer ios />
      </> : <>
        <p>Keyingi safar JDA Kimyo belgisidan kirasiz.</p>
        <button className={iosUslub.korish} aria-expanded={korish} onClick={() => { setKorish(!korish); setXato(false) }}>
          <Ikon nom={korish ? 'yopish' : 'play'} olcham={19} />
          {korish ? 'Videoni yopish' : 'Videoda ko‘rish'}
        </button>
        {korish && (xato ? <p role="status">Video ochilmadi. Quyidagi uch qadamni bajaring.</p> :
          <div className={iosUslub.rolik}>
            <video ref={rolik} aria-label="Safari orqali o‘rnatish" src={video} controls playsInline autoPlay
              onError={() => setXato(true)}>
              <track kind="captions" src="/ilova/kurs/iphone/uz.vtt?v=safari2" srcLang="uz" label="O‘zbekcha" />
            </video>
            <div className={iosUslub.boblar} aria-label="Video bo‘limlari" role="group">
              <button onClick={() => qadamgaOt(7.88)}>Ulashish</button>
              <button onClick={() => qadamgaOt(31.88)}>Band yo‘qmi?</button>
              <button onClick={() => qadamgaOt(48.16)}>Tasdiqlash</button>
            </div>
          </div>)}
        <ol>
          <li><div><b>Ulashish</b><small>Поделиться · Share</small><p>Belgi ko‘rinmasa, Safari menyusini oching.</p></div>
            <span aria-hidden="true" className={iosUslub.ulash}><Ikon nom="ong" olcham={24} /></span></li>
          <li><div><b>Bosh ekranga qo‘shish</b><small>На экран «Домой» · Add to Home Screen</small></div>
            <span aria-hidden="true" className={iosUslub.plus} /></li>
          <li><div><b>Qo‘shish</b><small>Добавить · Add</small><p>«Veb-ilova sifatida ochish» chiqsa, yoqing va tasdiqlang.</p></div>
            <Ikon nom="belgi" olcham={24} /></li>
        </ol>
        <details><summary>Kerakli band ko‘rinmayaptimi?</summary>
          <p>Ulashish ro‘yxatining oxirida «Редактировать действия» (Edit Actions) ni bosing. «Bosh ekranga qo‘shish»ni qo‘shing.</p>
        </details>
        {ochish ? <p role="status">Bosh ekranga qayting va JDA Kimyo belgisini bosing.</p> :
          <a href={ornatilganIlovaYoli() + '#ochish'} target="_blank" rel="noopener" onClick={() => setTimeout(() => setOchish(true), 500)}>O‘rnatganman · Ilovani ochish</a>}
      </>}
    </section>
  )
}
