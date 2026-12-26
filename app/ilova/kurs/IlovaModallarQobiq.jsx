'use client'

import { useEffect, useRef, useState } from 'react'
import iosUslub from './IlovaOrnatish.module.css'
import Image from 'next/image'
import Ikon from '@/components/Ikon'
import { ilovaKirishYoliYasa, ilovaYoldanBolimOl } from '@/lib/ilova-marshrut'
import { matnniNusxala, qurilmaVaBrauzerAniqla, tashqiBrauzerIntentYasa } from '@/lib/ilova-brauzer-muhit'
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
            className="flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--ilova-border)] bg-white/5 text-sm text-slate-300 hover:bg-white/10"
          >
            <Ikon nom="yopish" olcham={16} />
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
                      className="min-h-[44px] inline-flex items-center gap-1.5 rounded-xl border border-[var(--ilova-border)] bg-white/10 px-3 py-2 text-xs font-bold text-white"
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
                      className="min-h-[44px] inline-flex items-center gap-1.5 rounded-xl bg-cyan-500/20 border border-cyan-400/40 px-3 py-2 text-xs font-bold text-cyan-200"
                    >
                      <Ikon nom="tashqi" olcham={14} />
                      {el.havolaMatn || 'Havola'}
                    </a>
                  )}
                  <button
                    type="button"
                    disabled={el.tanishdim}
                    onClick={() => onTanishdim(el.id)}
                    className={`ml-auto min-h-[44px] inline-flex items-center gap-1 rounded-xl px-3.5 py-2 text-xs font-bold ${
                      el.tanishdim
                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/30'
                        : 'bg-white/15 text-white hover:bg-white/20'
                    }`}
                  >
                    <Ikon nom="belgi" olcham={14} />
                    {el.tanishdim ? 'Tanishdim' : 'Tanishdim'}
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
const ornatishVideo = { ios: '/ilova/kurs/iphone/ornatish.mp4?v=safari2', android: '/ilova/kurs/yorliq/android.mp4?v=ovoz2' }

function ilovaYoli() {
  return ilovaKirishYoliYasa(window.location.pathname, window.location.search)
}

function DuelKodiEslatma() {
  const [nusxa, setNusxa] = useState(false)
  const duelKod = typeof window !== 'undefined'
    ? ilovaYoldanBolimOl(window.location.pathname, window.location.search).duelKod
    : ''
  if (!duelKod) return null
  const nusxala = async () => {
    const ok = await matnniNusxala(duelKod)
    if (ok) {
      setNusxa(true)
      setTimeout(() => setNusxa(false), 2500)
    }
  }
  return (
    <div className="mb-3 rounded-2xl border border-cyan-300/35 bg-cyan-500/10 p-3 text-center space-y-2">
      <p className="text-xs font-semibold text-cyan-100 leading-5">
        Ilova allaqachon o‘rnatilgan bo‘lsa, bosh ekrandan JDA Kimyo’ni ochib shu duel kodini kiriting:
      </p>
      <div className="flex items-center justify-center gap-2">
        <span className="font-mono text-lg font-extrabold tracking-[0.2em] text-white">{duelKod}</span>
        <button
          type="button"
          onClick={nusxala}
          className="jda-bosish inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-cyan-200/35 bg-cyan-400/20 px-3 text-xs font-bold text-cyan-100"
        >
          <Ikon nom={nusxa ? 'belgi' : 'nusxa'} olcham={15} />
          {nusxa ? 'Nusxalandi' : 'Nusxalash'}
        </button>
      </div>
    </div>
  )
}

function BurchakKorsatkich({ ios, manbaTur }) {
  const pastda = ios && manbaTur === 'telegram'
  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none fixed right-3 z-40 flex items-center gap-1.5 rounded-full border border-emerald-200/60 bg-[#052924]/95 px-3 py-1.5 text-xs font-extrabold text-emerald-100 shadow-[0_8px_24px_rgba(0,0,0,0.45)] animate-bounce ${
        pastda ? 'bottom-[max(1rem,env(safe-area-inset-bottom))]' : 'top-[max(0.75rem,env(safe-area-inset-top))]'
      }`}
    >
      <span>{pastda ? 'Pastki o‘ngdagi Safari belgisini bosing ↘' : 'Yuqori o‘ngdagi ⋯ / ⋮ ni bosing ↗'}</span>
    </div>
  )
}

function TashqiBrauzer({ ios, manba = '', manbaTur = '' }) {
  const yol = ilovaYoli()
  const kursHavola = 'https://www.jdakimyo.uz' + yol
  const intentHavola = tashqiBrauzerIntentYasa(yol)
  const [nusxa, setNusxa] = useState('')
  const [tugmaTasdiq, setTugmaTasdiq] = useState(false)
  const taymerRef = useRef(null)
  useEffect(() => () => { if (taymerRef.current) clearTimeout(taymerRef.current) }, [])
  const instagramAndroid = !ios && manbaTur === 'instagram'
  async function nusxala() {
    const ok = await matnniNusxala(kursHavola)
    setNusxa(ok ? 'tayyor' : 'qolda')
    if (ok) {
      setTugmaTasdiq(true)
      if (taymerRef.current) clearTimeout(taymerRef.current)
      taymerRef.current = setTimeout(() => setTugmaTasdiq(false), 3000)
    }
  }
  const iosYoriq = manbaTur === 'instagram'
    ? 'Yuqori o‘ngdagi uch nuqta (⋯) → «Tashqi brauzerda ochish / Открыть во внешнем браузере / Open in external browser» ni bosing — yoki havolani nusxalab Safari’ga joylang.'
    : manbaTur === 'telegram'
      ? 'Pastki o‘ngdagi Safari (kompas) belgisini bosing — yoki havolani nusxalab Safari manzil satriga joylang.'
      : 'Menyudan «Safari’da ochish»ni tanlang — yoki havolani nusxalab Safari manzil satriga joylang.'

  return (
    <div className="space-y-3">
      {ios ? (
        <>
          <p className="px-1 text-sm leading-5">{iosYoriq}</p>
          <button type="button" onClick={nusxala}
            className="jda-bosish flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl border border-emerald-100/60 bg-gradient-to-br from-emerald-200 via-emerald-300 to-teal-400 text-base font-extrabold text-[#032924] shadow-[0_6px_22px_#00e2ae22]">
            <Ikon nom={tugmaTasdiq ? 'belgi' : 'nusxa'} olcham={18} />
            {tugmaTasdiq ? 'Havola nusxalandi!' : 'Havolani nusxalash'}
          </button>
        </>
      ) : instagramAndroid ? (
        <>
          <ol className="space-y-2 px-1 text-sm leading-5">
            <li className="flex items-start gap-2.5">
              <span className="grid h-6 w-6 shrink-0 place-items-center rounded-lg border border-emerald-300/35 bg-emerald-400/15 text-xs font-bold text-emerald-200">1</span>
              <span>Yuqori o‘ng burchakdagi <strong>uch nuqta (⋯ / ⋮)</strong> ni bosing.</span>
            </li>
            <li className="flex items-start gap-2.5">
              <span className="grid h-6 w-6 shrink-0 place-items-center rounded-lg border border-emerald-300/35 bg-emerald-400/15 text-xs font-bold text-emerald-200">2</span>
              <span><strong>«Tashqi brauzerda ochish»</strong> (Открыть во внешнем браузере · Open in external browser) ni tanlang.</span>
            </li>
          </ol>
          <button type="button" onClick={nusxala}
            className="jda-bosish flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl border border-emerald-100/60 bg-gradient-to-br from-emerald-200 via-emerald-300 to-teal-400 text-base font-extrabold text-[#032924] shadow-[0_6px_22px_#00e2ae22]">
            <Ikon nom={tugmaTasdiq ? 'belgi' : 'nusxa'} olcham={18} />
            {tugmaTasdiq ? 'Havola nusxalandi!' : 'Havolani nusxalash'}
          </button>
          <a href={intentHavola}
            className="jda-bosish flex min-h-[48px] items-center justify-center gap-2 rounded-2xl border border-[var(--ilova-border)] bg-emerald-400/10 text-sm font-bold">
            Chrome’da ochib ko‘rish <Ikon nom="tashqi" olcham={18} />
          </a>
        </>
      ) : (
        <>
          <a href={intentHavola}
            className="jda-bosish flex min-h-[52px] items-center justify-center gap-2 rounded-2xl border border-emerald-100/60 bg-gradient-to-br from-emerald-200 via-emerald-300 to-teal-400 text-base font-extrabold text-[#032924] shadow-[0_6px_22px_#00e2ae22]">
            Chrome’da ochish <Ikon nom="tashqi" olcham={20} />
          </a>
          <p className="px-1 text-sm leading-5">
            {manba ? `${manba}’dan Chrome ochilmasa, ` : 'Chrome ochilmasa, '}
            yuqori o‘ng burchakdagi uch nuqta (⋮) → «Brauzerda ochish / Открыть в Chrome / Open in Chrome» ni tanlang.
          </p>
          <button type="button" onClick={nusxala}
            className="jda-bosish flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl border border-[var(--ilova-border)] bg-emerald-400/10 text-sm font-bold">
            <Ikon nom={tugmaTasdiq ? 'belgi' : 'nusxa'} olcham={18} />
            {tugmaTasdiq ? 'Havola nusxalandi!' : 'Havolani nusxalash'}
          </button>
        </>
      )}
      <div role="status" className="text-center text-sm empty:hidden">
        {nusxa === 'tayyor' && (ios ? 'Havola nusxalandi. Uni Safari manzil satriga joylang.' : 'Havola nusxalandi. Uni Chrome manzil satriga joylang.')}
        {nusxa === 'qolda' && (
          <>
            Havolani bosib turing va nusxalang.
            <input aria-label="Kurs havolasi" readOnly value={kursHavola} onFocus={(e) => e.target.select()}
              className="mt-2 min-h-11 w-full select-all rounded-xl border border-emerald-300/35 bg-black/35 px-3 py-2 text-center text-[16px] text-white" />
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
  const [xato, setXato] = useState(false)
  const rolik = useOrnatishRoligi(ochiq)
  function menyudanBoshlash() {
    const el = rolik.current
    if (!el) return
    el.currentTime = 28.2
    el.play().catch(() => {})
  }
  return (
    <details className="mt-3" onToggle={e => { setOchiq(e.currentTarget.open); if (e.currentTarget.open) setXato(false) }}>
      <summary className="cursor-pointer py-3 text-center text-sm text-emerald-200">Qanday o‘rnatiladi? · 1:07</summary>
      {ochiq && (xato ? (
        <p role="status" className="rounded-xl border border-emerald-300/25 bg-black/25 p-3 text-center text-sm text-slate-200">
          Video ochilmadi. Yuqoridagi uch qadamni bajaring.
        </p>
      ) : <div className={iosUslub.rolik}>
        <video ref={rolik} className="mx-auto w-full max-h-[52dvh] rounded-2xl bg-black" aria-label="Android’da o‘rnatish" controls playsInline
          preload="metadata" poster="/ilova/kurs/yorliq/android.png?v=ovoz2" src={video} onError={() => setXato(true)}>
          <track kind="captions" src="/ilova/kurs/yorliq/android-uz.vtt?v=ovoz2" srcLang="uz" label="O‘zbekcha" />
        </video>
        <button type="button" onClick={menyudanBoshlash} className="mt-2 w-full min-h-11 rounded-xl border border-emerald-300/30 bg-emerald-400/10 text-sm font-semibold text-emerald-200">
          Tugma yo‘qmi? Chrome orqali o‘rnatish · 0:28
        </button>
      </div>)}
    </details>
  )
}

function androidQadamlar(brauzer) {
  if (brauzer === 'samsung') {
    return [
      'Pastki o‘ng burchakdagi uch chiziq (≡) menyusini bosing.',
      '«Sahifani qo‘shish / Добавить страницу» → «Bosh ekran / Главный экран»ni tanlang.',
      '«Qo‘shish»ni bosib tasdiqlang.',
    ]
  }
  if (brauzer === 'yandex') {
    return [
      'Pastki o‘ng burchakdagi uch nuqta (⋮) menyusini bosing.',
      '«Bosh ekranga qo‘shish / Добавить на главный экран»ni tanlang.',
      '«Qo‘shish»ni bosib tasdiqlang.',
    ]
  }
  if (brauzer === 'firefox') {
    return [
      'Menyudagi uch nuqta (⋮) tugmasini bosing.',
      '«O‘rnatish / Установить / Install» bandini tanlang.',
      '«Qo‘shish»ni bosib tasdiqlang.',
    ]
  }
  return [
    'Chrome menyusini oching. Uch nuqta yuqori o‘ng tomonda.',
    '«Bosh ekranga qo‘shish» yoki «Ilovani o‘rnatish»ni tanlang.',
    '«O‘rnatish»ni bosib tasdiqlang.',
  ]
}

export function IlovaOrnatishModali({ onYopish, onOrnatish, ichki, sahifa = false, tayyor = false, ornatilmoqda = false, taklifKutilmoqda = false }) {
  const Qobiq = sahifa ? 'section' : 'dialog'
  const oyna = useRef(null)
  const muhit = qurilmaVaBrauzerAniqla()
  const { ios, ipad, brauzer, brauzerNomi } = muhit
  const manba = muhit.manba || 'Ichki brauzer'
  const manbaTur = muhit.manbaTur || 'webview'
  const video = ornatishVideo[ios ? 'ios' : 'android']
  const androidChromeTavsiya = !ios && !ichki && (brauzer === 'miui' || brauzer === 'huawei')
  const [androidNusxa, setAndroidNusxa] = useState('')
  const qadamlar = ios
    ? ['Safari menyusidan «Ulashish»ni tanlang.', '«Bosh ekranga qo‘shish»ni bosing.', '«Veb-ilova sifatida ochish» chiqsa, uni yoqing va «Qo‘shish»ni bosing.']
    : androidQadamlar(brauzer)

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

  if (ios && sahifa && !tayyor && !ornatilmoqda) {
    return <IphoneOrnatish sahifa={sahifa} ichki={ichki} manba={manba} manbaTur={manbaTur} brauzer={brauzer} brauzerNomi={brauzerNomi} ipad={ipad} video={video} />
  }

  return (
    <>
      {sahifa && ichki && !tayyor && !ornatilmoqda && (
        <BurchakKorsatkich ios={ios} manbaTur={manbaTur} />
      )}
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
              <div className="text-xs font-semibold text-emerald-200">{ichki ? manba : ios ? (ipad ? 'iPad' : 'iPhone') + ' · ' + brauzerNomi : 'Android · ' + brauzerNomi}</div>
            </div>
          </div>
          <h2 id="ornatish-nomi" className="mt-4 text-[22px] font-bold leading-tight">{tayyor ? 'Ilova o‘rnatildi' : ornatilmoqda ? 'Ilova o‘rnatilmoqda…' : ichki ? 'Tashqi brauzerda oching' : ios && ipad ? 'Ilovani qurilmaga o‘rnating' : 'Ilovani telefonga o‘rnating'}</h2>
          <p className="mt-2 text-sm leading-5 text-slate-200">{tayyor ? 'Bosh ekrandagi JDA Kimyo belgisini bosing.' : ornatilmoqda ? '5–15 soniya kuting. O‘rnatish tugagach, bosh ekranda JDA Kimyo belgisi paydo bo‘ladi.' : ichki ? 'Ilovani o‘rnatish uchun havolani ' + (ios ? 'Safari’da' : 'Chrome’da') + ' oching.' : 'JDA Kimyoni bosh ekrandan bir bosishda oching.'}</p>
        </div>
        <div className="px-2 pt-4 pb-2">
          {tayyor ? (
            <div role="status" className="rounded-2xl border border-emerald-400/35 bg-emerald-400/10 p-4 text-center space-y-1.5">
              <p className="text-sm font-bold text-emerald-200">O‘rnatish yakunlandi</p>
              <p className="text-xs leading-5 text-slate-200">
                Brauzerni yopib, telefoningiz bosh ekranidagi <strong>JDA Kimyo</strong> belgisidan kiring.
              </p>
            </div>
          ) : ornatilmoqda ? (
            <div role="status" className="rounded-2xl border border-emerald-400/35 bg-emerald-400/10 p-5 text-center space-y-3">
              <div className="mx-auto h-8 w-8 rounded-full border-2 border-emerald-300 border-t-transparent animate-spin" aria-hidden="true" />
              <p className="text-sm font-bold text-emerald-200">Ilova o‘rnatilmoqda…</p>
              <p className="text-xs leading-5 text-slate-200">
                5–15 soniya kuting. O‘rnatish tugagach, bosh ekranda <strong>JDA Kimyo</strong> belgisi paydo bo‘ladi.
              </p>
            </div>
          ) : <>
          {sahifa && <DuelKodiEslatma />}
          {ichki ? <TashqiBrauzer ios={ios} manba={manba} manbaTur={manbaTur} /> : <>
          {androidChromeTavsiya && (
            <div className="mb-3 rounded-2xl border border-amber-300/35 bg-amber-500/10 p-3 space-y-2.5 text-sm leading-5">
              <p className="text-amber-100">
                {brauzerNomi}’da ilova to‘liq o‘rnatilmasligi mumkin. Eng yaxshi usul — havolani Chrome’da ochish.
              </p>
              <a href={tashqiBrauzerIntentYasa(ilovaYoli())}
                className="jda-bosish flex min-h-[46px] items-center justify-center gap-2 rounded-xl border border-emerald-100/50 bg-gradient-to-br from-emerald-200 via-emerald-300 to-teal-400 text-sm font-extrabold text-[#032924]">
                Chrome’da ochish <Ikon nom="tashqi" olcham={18} />
              </a>
              <button type="button" onClick={async () => {
                const ok = await matnniNusxala('https://www.jdakimyo.uz' + ilovaYoli())
                setAndroidNusxa(ok ? 'Havola nusxalandi. Uni Chrome’da oching.' : 'Havolani Chrome manzil satriga ko‘chirib oching.')
              }}
                className="jda-bosish flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-[var(--ilova-border)] bg-white/5 text-xs font-bold">
                <Ikon nom="nusxa" olcham={15} /> Havolani nusxalash
              </button>
              {androidNusxa && <p role="status" className="text-center text-xs text-emerald-200">{androidNusxa}</p>}
            </div>
          )}
          {taklifKutilmoqda && !onOrnatish && !ios ? (
            <div role="status" className="my-2 flex min-h-[56px] w-full items-center justify-center gap-2 rounded-2xl border border-emerald-300/35 bg-emerald-400/15 text-sm font-bold text-emerald-100 animate-pulse">
              <div className="h-4 w-4 rounded-full border-2 border-emerald-200 border-t-transparent animate-spin" aria-hidden="true" />
              O‘rnatish tayyorlanmoqda…
            </div>
          ) : onOrnatish && !ios ? (
            <>
              <button type="button" className="jda-bosish mt-2 min-h-[56px] w-full rounded-2xl border border-emerald-100/60 bg-gradient-to-br from-emerald-200 via-emerald-300 to-teal-400 text-base font-extrabold text-[#032924] shadow-[0_8px_24px_#00e2ae28]" onClick={onOrnatish}>
                Ilovani o‘rnatish
              </button>
              <p className="mt-2 px-1 text-center text-xs text-emerald-200/90">
                Bepul · 1 soniyada bosh ekranga qo‘shiladi · Telefonda joy egallamaydi
              </p>
              <AndroidOrnatishVideo video={video} />
            </>
          ) : (
            <>
              <ol className="space-y-3">
                {qadamlar.map((matn, i) => (
                  <li key={matn} className="flex items-center gap-3 text-sm font-medium leading-5">
                    <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl border border-[var(--ilova-border)] bg-emerald-400/10 font-bold text-emerald-300">{i + 1}</span>
                    <span>{matn}</span>
                  </li>
                ))}
              </ol>
              {ios ? <video className="mt-4 w-full max-h-[36dvh]" controls playsInline preload="metadata" src={video}>
                <track kind="captions" src="/ilova/kurs/iphone/uz.vtt?v=safari2" srcLang="uz" label="O‘zbekcha" />
              </video> : <AndroidOrnatishVideo video={video} />}
            </>
          )}
          {sahifa && (
            <p role="status" className="mt-4 px-2 text-center text-xs leading-5 text-slate-300">
              Telefonda ilova faqat o‘rnatilgan holatda ishlaydi. O‘rnatilgach, bosh ekrandagi JDA Kimyo belgisidan kiring.
            </p>
          )}
          </>}
          </>}
        </div>
      </div>
      </Qobiq>
    </>
  )
}

function IphoneOrnatish({ sahifa = false, ichki, manba, manbaTur, brauzer, brauzerNomi, ipad, video }) {
  const [korish, setKorish] = useState(false)
  const [nusxa, setNusxa] = useState('')
  const [tugmaTasdiq, setTugmaTasdiq] = useState(false)
  const taymerRef = useRef(null)
  useEffect(() => () => { if (taymerRef.current) clearTimeout(taymerRef.current) }, [])
  const rolik = useOrnatishRoligi(korish)
  useEffect(() => {
    if (!korish) return
    rolik.current?.play().catch(() => {})
  }, [korish, rolik])
  const qadamgaOt = (soniya) => {
    if (!rolik.current) return
    rolik.current.currentTime = soniya
    rolik.current.play().catch(() => {})
  }
  const [xato, setXato] = useState(false)
  const safariEmas = !ichki && brauzer !== 'safari'
  return (
    <>
      {sahifa && ichki && <BurchakKorsatkich ios manbaTur={manbaTur} />}
      <section className={iosUslub.oyna + ' jda-oq-qolsin'} aria-labelledby="ornatish-nomi">
        <header>
          <Image unoptimized src="/ilova/kurs/apple-touch-icon.png" width={52} height={52} alt="" />
          <div><strong>JDA Kimyo</strong><small>{ichki ? manba : (ipad ? 'iPad' : 'iPhone') + ' · ' + brauzerNomi}</small></div>
        </header>
        <h1 id="ornatish-nomi">{ichki ? 'Safari’da oching' : 'Bosh ekranga qo‘shing'}</h1>
        <DuelKodiEslatma />
        {ichki ? (
          <TashqiBrauzer ios manba={manba} manbaTur={manbaTur} />
        ) : <>
          {safariEmas ? (
            <div className="mb-3 rounded-2xl border border-amber-300/35 bg-amber-500/10 p-3 space-y-2.5 text-sm leading-5">
              <p className="mb-0 text-amber-100">
                Eng qulay va barqaror usul — havolani Safari’da ochib o‘rnatish. Yoki yuqori manzil satridagi Ulashish belgisidan «Bosh ekranga qo‘shish»ni tanlang.
              </p>
              <button type="button" onClick={async () => {
                const ok = await matnniNusxala('https://www.jdakimyo.uz' + ilovaYoli())
                setNusxa(ok ? 'Havola nusxalandi. Uni Safari manzil satriga joylang.' : 'Havolani nusxalab Safari’da oching.')
                if (ok) {
                  setTugmaTasdiq(true)
                  if (taymerRef.current) clearTimeout(taymerRef.current)
                  taymerRef.current = setTimeout(() => setTugmaTasdiq(false), 3000)
                }
              }}
                className="jda-bosish flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border border-emerald-100/60 bg-gradient-to-br from-emerald-200 via-emerald-300 to-teal-400 text-sm font-extrabold text-[#032924]">
                <Ikon nom={tugmaTasdiq ? 'belgi' : 'nusxa'} olcham={16} />
                {tugmaTasdiq ? 'Havola nusxalandi!' : 'Havolani nusxalash (Safari uchun)'}
              </button>
              {nusxa && <p role="status" className="mb-0 text-center text-xs text-emerald-200">{nusxa}</p>}
            </div>
          ) : (
          <p className="rounded-xl border border-cyan-300/25 bg-cyan-500/10 p-2.5 text-xs leading-5 text-cyan-100">
            Telegram’dan kirgan bo‘lsangiz va «Bosh ekranga qo‘shish» chiqmasa, avval pastki o‘ngdagi Safari (kompas) belgisini bosib Safari’da oching.
          </p>
        )}
        <p>Keyingi safar JDA Kimyo belgisidan kirasiz.</p>
        <button className={iosUslub.korish} aria-expanded={korish} onClick={() => { setKorish(!korish); setXato(false) }}>
          <Ikon nom={korish ? 'yopish' : 'play'} olcham={19} />
          {korish ? 'Videoni yopish' : 'Videoda ko‘rish'}
        </button>
        {korish && (xato ? <p role="status">Video ochilmadi. Quyidagi uch qadamni bajaring.</p> :
          <div className={iosUslub.rolik}>
            <video ref={rolik} aria-label="Safari orqali o‘rnatish" src={video} controls playsInline preload="metadata"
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
        <p role="status">Telefonda ilova faqat o‘rnatilgan holatda ishlaydi. Bosh ekranga qo‘shgach, JDA Kimyo belgisidan kiring.</p>
      </>}
      </section>
    </>
  )
}
