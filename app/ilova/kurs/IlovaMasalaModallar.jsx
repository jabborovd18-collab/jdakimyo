'use client'

import shisha from './IlovaMasalaShishasi.module.css'
import Ikon from '@/components/Ikon'
import KimyoIkon from '@/components/ilova/KimyoIkonlar'
import { MAX_RASM_SONI, MAX_UMUMIY_YUKLASH_BAYT } from './masalaRasmSiqish'

export function IlovaMasalaRasmYuklash({
  topshiriq,
  tekshirilmoqda,
  siqilmoqda,
  jami,
  xabar,
  faylInputRef,
  faylTanlash,
  yuklashXato,
  kutish,
  internet,
  aloqa,
  yangilanmoqda,
  holatniTekshir,
  noaniq,
  ogohlantirishlar,
  fayllar,
  betniBur,
  faylniOlibTashla,
  rasmlarniTekshirtir,
}) {
  if (topshiriq?.kalitEskirgan) return (
    <section className={shisha.daftar} aria-label="Yechimni yuborish">
      <h3 className="font-bold">Javoblar yangilandi</h3>
      <p role="status" className="my-2 text-sm">Ustozdan daftaringizni qayta tekshirishni so‘rang. Oldingi natija saqlangan.</p>
      {aloqa && <p role="alert" className={shisha.ogoh}>{aloqa}</p>}
      {fayllar.length > 0 && <p className="mb-2 text-sm">{fayllar.length} ta rasm hali yuborilmadi. Oynani yopmang.</p>}
      <button type="button" className={shisha.tekshir} disabled={yangilanmoqda || !internet} onClick={holatniTekshir}>
        {!internet ? 'Internetga ulaning' : yangilanmoqda ? 'Holat olinmoqda…' : 'Holatni tekshirish'}
      </button>
    </section>
  )
  const navbatdami = Boolean(tekshirilmoqda || topshiriq?.band || topshiriq?.holat === 'tekshirilmoqda')
  const band = tekshirilmoqda || siqilmoqda || noaniq || Boolean(topshiriq?.band)
  const hajm = fayllar.reduce((sum, item) => sum + item.fayl.size, 0)
  const katta = hajm > MAX_UMUMIY_YUKLASH_BAYT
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
          <p aria-live="polite">{fayllar.length && !tekshirilmoqda ? `${fayllar.length} / ${MAX_RASM_SONI} ta rasm · ${(hajm / 1048576).toFixed(2)} / 4 MB` : xabar}</p>
        </div>
        <span className={shisha.kolba} aria-hidden="true" />
      </div>
      {jami > 0 && !fayllar.length && !navbatdami && topshiriq?.holat === 'tekshirildi' && (
        <progress aria-label="Mustaqil to‘g‘ri yechilgan masalalar" className={shisha.ulush} max={jami} value={topshiriq.yashilSoni || 0} />
      )}
      <input ref={faylInputRef} type="file" accept="image/*" multiple className="hidden" onChange={faylTanlash} />
      <button type="button" disabled={band || fayllar.length >= MAX_RASM_SONI}
        onClick={() => faylInputRef.current?.click()} data-birinchi={!fayllar.length && topshiriq?.holat !== 'tekshirildi' && topshiriq?.holat !== 'tekshirilmoqda'} className={shisha.tanlash}>
        <Ikon nom="kamera" olcham={20} />
        <span>{siqilmoqda ? 'Rasm tayyorlanmoqda…' : fayllar.length ? 'Sahifa qo‘shish' : topshiriq?.holat === 'tekshirildi' || topshiriq?.holat === 'tekshirilmoqda' ? 'Qo‘shimcha sahifa tanlash' : 'Daftar rasmini tanlash'}
          {!fayllar.length && topshiriq?.holat !== 'tekshirildi' && topshiriq?.holat !== 'tekshirilmoqda' && <small>Bir martada {MAX_RASM_SONI} tagacha rasm</small>}
        </span>
      </button>

      {navbatdami && (
        <div role="status" className="flex items-center gap-2.5 rounded-xl border border-cyan-400/35 bg-cyan-500/10 px-3 py-2.5 text-xs text-[var(--ilova-text)] leading-relaxed">
          <span className="h-4 w-4 shrink-0 rounded-full border-2 border-cyan-300 border-t-transparent animate-spin" />
          <span>
            {tekshirilmoqda
              ? 'Rasmlar yuborilmoqda. Shu oynani ochiq qoldiring.'
              : topshiriq?.ustozKorigi ? 'Ustoz ayrim yozuvlarni tekshiradi. Urinish sarflanmadi. Suratlarni qayta yuborishingiz shart emas.'
              : topshiriq?.band ? 'Tekshiruv davom etmoqda. Rasmlarni qayta yubormang.' : 'Daftar navbatga olindi. Shu sahifalarni qayta yubormang. Natijani keyinroq ham ko‘rishingiz mumkin.'}
          </span>
        </div>
      )}

      {(!internet || katta || aloqa || yuklashXato) && (
        <div role="alert" className={shisha.ogoh}>
          <Ikon nom="ogohlantirish" olcham={18} />
          <span>{!internet ? (fayllar.length ? 'Internetga ulaning. Rasmlar shu oynada turibdi. Ulanmaguncha oynani yopmang.' : 'Internetga ulanganda holatni tekshiring.')
            : katta ? 'Jami hajm 4 MB dan oshdi. Bir necha betni olib tashlang va keyin alohida yuboring.'
              : aloqa || yuklashXato}</span>
        </div>
      )}
      {!tekshirilmoqda && (noaniq || aloqa || navbatdami) && (
        <button type="button" className={shisha.tekshir} disabled={!internet || yangilanmoqda} onClick={holatniTekshir}>
          {yangilanmoqda ? 'Holat olinmoqda…' : 'Holatni tekshirish'}
        </button>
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
                {item.oldKorishUrl && <img src={item.oldKorishUrl} alt={`${item.bet}-bet`} />}
                <span>{item.bet}-bet</span>
                <button type="button" className={shisha.burish} disabled={band}
                  aria-label={`${item.bet}-betni o‘ngga burish`} onClick={() => betniBur(idx)}>Burish</button>
                <button
                  type="button"
                  disabled={band}
                  onClick={() => faylniOlibTashla(idx)}
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-slate-200 disabled:opacity-40"
                  aria-label={`${item.bet}-betni olib tashlash`}
                >
                  <Ikon nom="yopish" olcham={14} />
                </button>
              </div>
            ))}
          </div>
          <button
            type="button"
            disabled={band || katta || !internet || kutish > 0}
            onClick={rasmlarniTekshirtir}
            className="jda-bosish w-full min-h-[44px] rounded-xl bg-emerald-400 py-2.5 text-xs font-extrabold text-slate-950 disabled:opacity-50"
          >
            {tekshirilmoqda ? 'Tekshirilmoqda…' : kutish > 0 ? `${kutish} soniya kuting` : 'Tekshiruvga yuborish'}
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
              {tanlanganMasala?.rang === 'toliq_togri'
                ? 'Yashil natijangiz saqlanadi. Noldan boshlasangiz, bu yechim ko‘rilgan deb hisoblanadi.'
                : 'Yechimni ochsangiz, bu masala keyingi urinishlarda ham yashil hisoblanmaydi.'}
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
