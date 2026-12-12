'use client'

import shisha from './IlovaMasalaShishasi.module.css'
import Ikon from '@/components/Ikon'
import KimyoIkon from '@/components/ilova/KimyoIkonlar'
import { MAX_RASM_SONI } from './masalaRasmSiqish'

export function IlovaMasalaRasmYuklash({
  topshiriq,
  tekshirilmoqda,
  siqilmoqda,
  xabar,
  faylInputRef,
  faylTanlash,
  yuklashXato,
  ogohlantirishlar,
  fayllar,
  faylniOlibTashla,
  rasmlarniTekshirtir,
}) {
  const navbatdami = Boolean(tekshirilmoqda || topshiriq?.holat === 'tekshirilmoqda')
  return (
    <section
      data-ixcham={Boolean(fayllar.length || topshiriq?.holat === 'tekshirildi' || topshiriq?.holat === 'tekshirilmoqda')}
      className={shisha.daftar}
      aria-label="Yechimni yuborish"
    >
      <div className={shisha.bosh}>
        <div>
          <h3>
            {fayllar.length
              ? 'Tanlangan sahifalar'
              : navbatdami
                ? 'Daftaringiz tekshirilmoqda…'
                : topshiriq?.holat === 'tekshirildi'
                  ? 'Tekshiruv natijasi'
                  : 'Daftarni tekshirtirish'}
          </h3>
          <p aria-live="polite">{fayllar.length && !tekshirilmoqda ? `${fayllar.length} / ${MAX_RASM_SONI} ta rasm tanlandi` : xabar}</p>
        </div>
        <span className={shisha.kolba} aria-hidden="true" />
      </div>
      <input ref={faylInputRef} type="file" accept="image/*" multiple className="hidden" onChange={faylTanlash} />
      <button type="button" disabled={tekshirilmoqda || siqilmoqda || fayllar.length >= MAX_RASM_SONI}
        onClick={() => faylInputRef.current?.click()} data-birinchi={!fayllar.length && topshiriq?.holat !== 'tekshirildi' && topshiriq?.holat !== 'tekshirilmoqda'} className={shisha.tanlash}>
        <Ikon nom="kamera" olcham={20} />
        <span>{siqilmoqda ? 'Rasm tayyorlanmoqda…' : fayllar.length ? 'Sahifa qo‘shish' : topshiriq?.holat === 'tekshirildi' || topshiriq?.holat === 'tekshirilmoqda' ? 'Qo‘shimcha sahifa tanlash' : 'Daftar rasmini tanlash'}
          {!fayllar.length && topshiriq?.holat !== 'tekshirildi' && topshiriq?.holat !== 'tekshirilmoqda' && <small>Bir martada {MAX_RASM_SONI} tagacha rasm</small>}
        </span>
      </button>

      {navbatdami && (
        <div role="status" className="flex items-center gap-2.5 rounded-xl border border-cyan-400/35 bg-cyan-500/10 px-3 py-2.5 text-xs text-cyan-100 leading-relaxed">
          <span className="h-4 w-4 shrink-0 rounded-full border-2 border-cyan-300 border-t-transparent animate-spin" />
          <span>
            {tekshirilmoqda
              ? 'Daftaringiz tekshirilmoqda — bir necha soniya kuting…'
              : 'Daftaringiz qabul qilindi va tekshirilmoqda. Xulosa tayyor bo‘lishi bilan shu yerda avtomatik chiqadi.'}
          </span>
        </div>
      )}

      {yuklashXato && (
        <div role="status" className="flex items-start gap-2 rounded-xl border border-amber-400/35 bg-amber-500/10 px-3 py-2 text-xs text-amber-100 leading-relaxed">
          <Ikon nom="ogohlantirish" olcham={15} className="shrink-0 text-amber-300 mt-0.5" />
          <span>{yuklashXato}</span>
        </div>
      )}

      {ogohlantirishlar.length > 0 && (
        <div className="rounded-xl border border-amber-400/35 bg-amber-500/10 px-3 py-2 text-xs text-amber-100 space-y-1">
          {ogohlantirishlar.map((msg, idx) => (
            <div key={idx}>• {msg}</div>
          ))}
        </div>
      )}

      {fayllar.length > 0 && (
        <div className={shisha.yuborish}>
          <div className={shisha.betlar}>
            {fayllar.map((item, idx) => (
              <div
                key={item.barmoqIzi || `${item.nomi}-${idx}`}
                className={shisha.bet}
                title={item.nomi}
              >
                {item.oldKorishUrl && <img src={item.oldKorishUrl} alt={`${idx + 1}-bet`} />}
                <span>{idx + 1}-bet</span>
                <button
                  type="button"
                  disabled={tekshirilmoqda}
                  onClick={() => faylniOlibTashla(idx)}
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-slate-200 disabled:opacity-40"
                  aria-label={`${idx + 1}-betni olib tashlash`}
                >
                  <Ikon nom="yopish" olcham={14} />
                </button>
              </div>
            ))}
          </div>
          <button
            type="button"
            disabled={tekshirilmoqda || siqilmoqda}
            onClick={rasmlarniTekshirtir}
            className="jda-bosish w-full min-h-[44px] rounded-xl bg-emerald-400 py-2.5 text-xs font-extrabold text-slate-950 disabled:opacity-50"
          >
            {tekshirilmoqda ? 'Tekshirilmoqda...' : 'Tekshiruvga yuborish'}
          </button>
        </div>
      )}
    </section>
  )
}

export function IlovaMasalaOgohModal({
  ogohlantirishRaqam,
  tanlanganMasala,
  yechimOchilmoqda,
  onVideoOch,
  onYechimOch,
  onYopish,
}) {
  if (ogohlantirishRaqam == null) return null
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Daftar yechimi ogohlantirishi"
      onClick={() => !yechimOchilmoqda && onYopish()}
      className="fixed inset-0 z-[95] flex items-center justify-center bg-black/80 p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="jda-sheet-kirish jda-scroll w-full max-w-sm max-h-[90dvh] overflow-y-auto rounded-2xl border border-amber-400/40 bg-[var(--ilova-bg)] p-4 space-y-3 shadow-2xl"
      >
        <div className="flex items-start gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-amber-500/20 text-amber-300 border border-amber-400/35">
            <KimyoIkon nom="daftar" olcham={22} />
          </span>
          <div className="min-w-0">
            <h3 className="text-sm font-black text-amber-300">Ogohlantirish</h3>
            <p className="text-xs leading-relaxed text-slate-200 mt-1">
              Avval <span className="font-bold text-cyan-300">{tanlanganMasala?.usulRaqami}-usul videosini</span> ko‘ring.{' '}
              <span className="font-bold text-white">{ogohlantirishRaqam}-masala</span> yechimi faqat so‘nggi chora.
            </p>
          </div>
        </div>
        <div className="flex flex-col gap-2 pt-1">
          {tanlanganMasala?.namunaVideo?.id && onVideoOch && (
            <button
              type="button"
              onClick={() => {
                const nv = tanlanganMasala.namunaVideo
                onYopish()
                onVideoOch(nv.id, {
                  startSec: nv.startSec ?? null,
                  endSec: nv.endSec ?? null,
                  usulNomi: nv.usulNomi || `${tanlanganMasala.usulRaqami}-usul`,
                  usulRaqami: tanlanganMasala.usulRaqami,
                })
              }}
              className="jda-bosish min-h-[44px] inline-flex items-center justify-center gap-1.5 w-full rounded-xl border border-cyan-400/40 bg-cyan-500/15 py-2 text-xs font-extrabold text-cyan-200"
            >
              <Ikon nom="play" olcham={14} /> Avval namuna videosini ko‘raman
            </button>
          )}
          <button
            type="button"
            disabled={yechimOchilmoqda}
            onClick={() => onYechimOch(ogohlantirishRaqam)}
            className="jda-bosish min-h-[44px] w-full rounded-xl bg-amber-400 py-2 text-xs font-extrabold text-slate-950 disabled:opacity-50"
          >
            {yechimOchilmoqda ? 'Ochilmoqda...' : 'Ha, daftar yechimini ko‘rish'}
          </button>
          <button
            type="button"
            disabled={yechimOchilmoqda}
            onClick={onYopish}
            className="jda-bosish min-h-[44px] w-full rounded-xl border border-[var(--ilova-border)] bg-white/5 py-2 text-xs font-bold text-slate-300"
          >
            Bekor qilish
          </button>
        </div>
      </div>
    </div>
  )
}

export function IlovaMasalaQaytaModal({ ochiq, qaytaBoshlanmoqda, onTasdiq, onYopish }) {
  if (!ochiq) return null
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Qayta yechishni tasdiqlash"
      onClick={() => !qaytaBoshlanmoqda && onYopish()}
      className="fixed inset-0 z-[95] flex items-center justify-center bg-black/80 p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="jda-sheet-kirish w-full max-w-sm rounded-2xl border border-amber-400/40 bg-[var(--ilova-bg)] p-4 space-y-3 shadow-2xl"
      >
        <div className="flex items-start gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-amber-500/20 text-amber-300 border border-amber-400/35">
            <KimyoIkon nom="probirka" olcham={22} />
          </span>
          <div className="min-w-0">
            <h3 className="text-sm font-black text-amber-300">Qayta yechishni boshlaysizmi?</h3>
            <p className="text-xs leading-relaxed text-slate-200 mt-1">
              Oldingi urinish tozalanib 0 dan boshlanadi — yangi topshirgan daftaringiz shu mavzuning dars natijasini yangilaydi.
            </p>
          </div>
        </div>
        <div className="flex flex-col gap-2 pt-1">
          <button
            type="button"
            disabled={qaytaBoshlanmoqda}
            onClick={onTasdiq}
            className="jda-bosish min-h-[44px] w-full rounded-xl bg-amber-400 py-2.5 text-xs font-extrabold text-slate-950 disabled:opacity-50"
          >
            {qaytaBoshlanmoqda ? 'Tayyorlanmoqda...' : 'Ha, 0 dan qayta yechish'}
          </button>
          <button
            type="button"
            disabled={qaytaBoshlanmoqda}
            onClick={onYopish}
            className="jda-bosish min-h-[44px] w-full rounded-xl border border-[var(--ilova-border)] bg-white/5 py-2 text-xs font-bold text-slate-300"
          >
            Bekor qilish
          </button>
        </div>
      </div>
    </div>
  )
}
