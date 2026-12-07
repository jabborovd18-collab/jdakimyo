'use client'

import { createPortal } from 'react-dom'
import Link from 'next/link'
import { signOut } from 'next-auth/react'
import Ikon from '@/components/Ikon'
import { pushdanChiqish } from '@/lib/ilova-push-client'

// Sekin internet (3G) va kuchsiz telefonlarda katta rasmni 512px JPEG ga kichraytirib yuklaydi
export async function rasmniKichraytir(file, maxTomon = 512) {
  if (!file || file.size <= 350 * 1024 || file.type === 'image/gif') return file
  const imgUrl = URL.createObjectURL(file)
  try {
    const rasm = await new Promise((resolve, reject) => {
      const el = new Image()
      el.onload = () => resolve(el)
      el.onerror = reject
      el.src = imgUrl
    })
    const nisbat = Math.min(1, maxTomon / Math.max(rasm.width || 1, rasm.height || 1))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(64, Math.round((rasm.width || 256) * nisbat))
    canvas.height = Math.max(64, Math.round((rasm.height || 256) * nisbat))
    const ctx = canvas.getContext('2d')
    if (!ctx) return file
    ctx.drawImage(rasm, 0, 0, canvas.width, canvas.height)
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.84))
    return blob && blob.size < file.size ? new File([blob], 'avatar.jpg', { type: 'image/jpeg' }) : file
  } catch {
    return file
  } finally {
    URL.revokeObjectURL(imgUrl)
  }
}

export function IlovaProfilPushSozlama({
  tema = 'dark',
  maqsadKurs = 'kimyo-0-dan',
  onTemaTanla,
  onMoslashOch,
  onElonlarOch,
  obunachimi,
  user,
  holat,
  pushObunaSoni,
  kreativYoqilgan,
  kreativToggle,
  testEslatmaYoqilgan = true,
  testEslatmaToggle,
  pushQollanadi,
  lokalObunaBor,
  pushRuxsat,
  pushYuklanmoqda,
  sinovYuborilmoqda,
  pushYoqish,
  pushOchirish,
  sinovYubor,
  onQrSkanerOch,
  onOrnatish,
  onKirishQayta,
  standalone,
  stat,
}) {
  const kurslarRoyxat = stat?.kurslarKesimi || holat?.biriktirilganKurslar || []
  const faolKurs =
    kurslarRoyxat.find((k) => String(k.slug || '').startsWith(maqsadKurs)) || kurslarRoyxat[0] || null

  return (
    <div className="space-y-2.5">
      {/* 1. Kurs holati kartasi */}
      {faolKurs && (
        <button
          type="button"
          onClick={() => onMoslashOch?.()}
          className="jda-bosish jda-glass w-full rounded-[22px] px-4 py-3.5 flex items-center justify-between gap-3 text-left"
        >
          <div className="flex items-center gap-3 min-w-0">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400 border border-emerald-400/20">
              <Ikon nom="kolba" olcham={18} />
            </span>
            <div className="min-w-0">
              <div className="text-[11px] font-semibold text-slate-400">Kurs holati</div>
              <div className="text-xs font-extrabold text-white truncate">{faolKurs.nomi}</div>
              {faolKurs.tavsif && (
                <div className="text-[11px] text-slate-400 truncate mt-0.5">{faolKurs.tavsif}</div>
              )}
            </div>
          </div>
          {typeof faolKurs.jamiTest === 'number' && (
            <span className="shrink-0 rounded-full border border-emerald-400/25 bg-emerald-500/15 px-2.5 py-1 text-[11px] font-extrabold text-emerald-300">
              {faolKurs.yechilganTest}/{faolKurs.jamiTest} test
            </span>
          )}
        </button>
      )}

      {/* 2. Ilova ko'rinishi (ixcham inline segmented pill) */}
      {onTemaTanla && (
        <div className="jda-glass rounded-[22px] px-4 py-3 flex items-center justify-between gap-2.5">
          <div className="flex items-center gap-3 min-w-0">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-cyan-500/15 text-cyan-300">
              <Ikon nom="palitra" olcham={18} />
            </span>
            <div className="min-w-0">
              <div className="text-xs font-extrabold text-white">Ilova ko‘rinishi (Fon)</div>
              <div className="text-[11px] text-slate-400 leading-snug">Kunduzgi va tungi fonni almashtiring</div>
            </div>
          </div>
          <div className="shrink-0 inline-flex rounded-full border border-[var(--ilova-border)] bg-[var(--ilova-bg)] p-0.5">
            <button
              type="button"
              onClick={() => onTemaTanla('light')}
              className={`min-h-[34px] rounded-full px-2.5 py-1 text-[11px] font-extrabold transition ${
                tema === 'light'
                  ? 'jda-oq-qolsin bg-emerald-500 text-white shadow'
                  : 'text-slate-400'
              }`}
            >
              ☀ Yorug‘
            </button>
            <button
              type="button"
              onClick={() => onTemaTanla('dark')}
              className={`min-h-[34px] rounded-full px-2.5 py-1 text-[11px] font-extrabold transition ${
                tema === 'dark'
                  ? 'jda-oq-qolsin bg-emerald-500 text-slate-950 shadow'
                  : 'text-slate-400'
              }`}
            >
              ☾ Tungi
            </button>
          </div>
        </div>
      )}

      {/* 3. Kompyuterda ochish (QR skaner) */}
      <button
        type="button"
        onClick={() => onQrSkanerOch?.()}
        className="jda-bosish jda-glass w-full min-h-[56px] rounded-[22px] border-cyan-400/35 px-4 py-3 text-left flex items-center justify-between gap-3"
      >
        <div className="flex items-center gap-3 min-w-0">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-cyan-500/15 text-cyan-300">
            <Ikon nom="skaner" olcham={18} />
          </span>
          <div className="min-w-0">
            <div className="text-xs font-extrabold text-white">Kompyuterda ochish (QR skaner)</div>
            <div className="text-[11px] text-slate-400 leading-snug mt-0.5">
              Saytdagi QR kodni telefon ilovasi bilan skanerlab ochish
            </div>
          </div>
        </div>
        <div className="flex items-center gap-1.5 shrink-0 text-cyan-300">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-cyan-400/25 bg-cyan-500/10">
            <Ikon nom="skaner" olcham={15} />
          </span>
          <Ikon nom="ong" olcham={14} className="text-slate-400" />
        </div>
      </button>

      {/* 4. Axborot markazi e'lonlari */}
      <button
        type="button"
        onClick={() => onElonlarOch?.()}
        className="jda-bosish jda-glass w-full min-h-[52px] rounded-[22px] px-4 py-3 flex items-center justify-between gap-2 text-left text-xs"
      >
        <div className="flex items-center gap-3 min-w-0">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400">
            <Ikon nom="elon" olcham={16} />
          </span>
          <span className="font-bold text-white truncate">Axborot markazi e&apos;lonlari</span>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <span className="font-extrabold text-emerald-400">
            {stat.elonTanishilgan || 0} / {stat.elonJami || 0} tanishilgan
          </span>
          <Ikon nom="ong" olcham={14} className="text-slate-400" />
        </div>
      </button>

      {/* 5. Telegram hisob */}
      <div className="jda-glass rounded-[22px] px-4 py-3 flex items-center justify-between gap-2.5 text-xs">
        <div className="flex items-center gap-3 min-w-0">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-sky-500/15 text-sky-400">
            <Ikon nom="telegram" olcham={17} />
          </span>
          <div className="min-w-0">
            <div className="font-bold text-white">Telegram hisob</div>
            <div className="text-[11px] text-slate-400 leading-snug">
              Hisobingizni ulab, yangilik va e&apos;lonlarni oling
            </div>
          </div>
        </div>
        {user.telegramUlanish?.username ? (
          <span className="shrink-0 rounded-full bg-sky-500/15 px-2.5 py-1 font-bold text-sky-300">
            @{user.telegramUlanish.username} ✓
          </span>
        ) : user.telegramUlanish ? (
          <span className="shrink-0 rounded-full bg-emerald-500/15 px-2.5 py-1 font-bold text-emerald-400">
            Ulangan ✓
          </span>
        ) : (
          <Link
            href="/profil/telegram"
            className="shrink-0 rounded-full border border-cyan-400/35 bg-cyan-500/15 px-3 py-1.5 font-extrabold text-cyan-300 inline-flex items-center"
          >
            Ulash →
          </Link>
        )}
      </div>

      {/* 6. Telefonga bildirishnomalar va eslatmalar bloki */}
      {obunachimi && (
        <div className="jda-glass rounded-[24px] border-cyan-400/30 p-4 space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-3 min-w-0">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-cyan-500/15 text-cyan-300">
                <Ikon nom="qongiroq" olcham={18} />
              </span>
              <div className="min-w-0">
                <div className="text-xs font-extrabold text-white">Telefonga bildirishnomalar</div>
                <div className="text-[11px] text-slate-400">Kundalik o‘quv eslatmalari (obunachilar uchun)</div>
              </div>
            </div>
            <span
              className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                pushObunaSoni > 0 || user.telegramUlanish?.xabarlar
                  ? 'bg-emerald-500/20 text-emerald-300'
                  : 'bg-white/10 text-slate-300'
              }`}
            >
              {pushObunaSoni > 0 ? `Push (${pushObunaSoni})` : user.telegramUlanish?.xabarlar ? 'Telegram' : 'Ulanmagan'}
            </span>
          </div>

          <div className="jda-plita divide-y divide-[var(--ilova-border)] rounded-2xl overflow-hidden">
            <div className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs">
              <div className="flex items-center gap-2.5 min-w-0">
                <Ikon nom="taqvim" olcham={15} className="shrink-0 text-emerald-400" />
                <div className="min-w-0">
                  <div className="text-slate-100 font-bold">Kunlik o‘quv eslatmalari</div>
                  <div className="text-[11px] text-slate-400 leading-snug">Har kuni o‘qish eslatmasini olish</div>
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={kreativYoqilgan}
                onClick={kreativToggle}
                className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border transition-colors ${
                  kreativYoqilgan ? 'border-emerald-400 bg-emerald-500' : 'border-[var(--ilova-border)] bg-slate-500/35'
                }`}
              >
                <span className="sr-only">Kunlik o‘quv eslatmalari</span>
                <span
                  className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
                    kreativYoqilgan ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>

            {testEslatmaToggle && (
              <div className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs">
                <div className="flex items-center gap-2.5 min-w-0">
                  <Ikon nom="kolba" olcham={15} className="shrink-0 text-cyan-400" />
                  <div className="min-w-0">
                    <div className="text-slate-100 font-bold">Test haqida bildirishnoma</div>
                    <div className="text-[11px] text-slate-400 leading-snug">Yangi testlar va muhim sinovlar haqida xabar</div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={testEslatmaToggle}
                  className={`min-h-[34px] shrink-0 rounded-full px-3 py-1 text-[11px] font-extrabold transition-colors ${
                    testEslatmaYoqilgan
                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/35'
                      : 'bg-white/10 text-slate-400 border border-[var(--ilova-border)]'
                  }`}
                >
                  {testEslatmaYoqilgan ? 'Yoqilgan' : 'O‘chirilgan'}
                </button>
              </div>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            {pushQollanadi && holat?.pushSozlangan !== false && (
              lokalObunaBor && pushObunaSoni > 0 && pushRuxsat === 'granted' ? (
                <button
                  type="button"
                  onClick={pushOchirish}
                  disabled={pushYuklanmoqda}
                  className="flex-1 min-h-[42px] rounded-xl border border-[var(--ilova-border)] bg-white/5 px-3 py-2 text-xs font-bold text-slate-200 disabled:opacity-50"
                >
                  {pushYuklanmoqda ? '...' : 'Ushbu qurilmani uzish'}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={pushYoqish}
                  disabled={pushYuklanmoqda}
                  className="jda-bosish jda-oq-qolsin flex-1 min-h-[42px] rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 px-3 py-2 text-xs font-extrabold text-white disabled:opacity-50"
                >
                  {pushYuklanmoqda ? 'Ulanmoqda...' : 'Telefonga Pushni yoqish'}
                </button>
              )
            )}
            <button
              type="button"
              onClick={sinovYubor}
              disabled={sinovYuborilmoqda || (!pushObunaSoni && !user.telegramUlanish?.xabarlar)}
              className="min-h-[42px] rounded-xl border border-cyan-400/35 bg-cyan-500/15 px-3.5 py-2 text-xs font-bold text-cyan-200 disabled:text-cyan-200/75 disabled:opacity-70"
            >
              {sinovYuborilmoqda ? 'Yuborilmoqda...' : 'Sinab ko‘rish'}
            </button>
          </div>

          {holat?.pushSozlangan === false && (
            <div className="text-[11px] text-slate-400">
              Kunlik eslatmalar Telegram botingiz orqali yuboriladi.
            </div>
          )}
          {pushRuxsat === 'denied' && (
            <div className="text-[11px] text-rose-300">
              Brauzerda bildirishnoma taqiqlangan. Sayt sozlamasidan ruxsat bering yoki Telegram botdan foydalaning.
            </div>
          )}
          {!pushQollanadi && (
            <div className="text-[11px] text-amber-200/90">
              iPhone Safari’da avval «Bosh ekranga qo‘shish» qiling; Telegram ulangan bo‘lsa xabar botga boradi.
            </div>
          )}
        </div>
      )}

      {!standalone && (
        <button
          type="button"
          onClick={onOrnatish}
          className="jda-bosish jda-glass w-full min-h-[52px] rounded-[22px] border-cyan-400/30 px-4 py-3 text-left text-xs font-bold text-cyan-200 flex items-center justify-between gap-2"
        >
          <div className="flex items-center gap-3 min-w-0">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-cyan-500/15 text-cyan-300">
              <Ikon nom="ilova" olcham={16} />
            </span>
            <span className="leading-snug">Telefonga ilova qilib o‘rnatish (iPhone / Android)</span>
          </div>
          <Ikon nom="ong" olcham={14} className="shrink-0 text-slate-400" />
        </button>
      )}

      {onKirishQayta && (
        <button
          type="button"
          onClick={onKirishQayta}
          className="jda-bosish jda-glass w-full min-h-[52px] rounded-[22px] px-4 py-3 text-left text-xs font-bold text-white flex items-center justify-between gap-2"
        >
          <div className="flex items-center gap-3 min-w-0">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400">
              <Ikon nom="play" olcham={15} />
            </span>
            <span className="truncate">Kirish animatsiyasini (ovoz bilan) ko‘rish</span>
          </div>
          <Ikon nom="ong" olcham={14} className="shrink-0 text-slate-400" />
        </button>
      )}

      <Link
        href="/"
        className="jda-bosish jda-glass min-h-[52px] flex items-center justify-between gap-2 rounded-[22px] px-4 py-3 text-xs font-bold text-slate-200"
      >
        <div className="flex items-center gap-3 min-w-0">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-cyan-500/15 text-cyan-300">
            <Ikon nom="tashqi" olcham={15} />
          </span>
          <span className="truncate">Asosiy jdakimyo.uz saytiga o‘tish</span>
        </div>
        <Ikon nom="ong" olcham={14} className="shrink-0 text-slate-400" />
      </Link>

      <button
        type="button"
        onClick={async () => {
          await pushdanChiqish().catch(() => {})
          try {
            for (let i = localStorage.length - 1; i >= 0; i -= 1) {
              const k = localStorage.key(i)
              if (
                k &&
                (k.startsWith('jda_ilova_holat_cache_') ||
                  k.startsWith('jda_ilova_reyting_cache_') ||
                  k.startsWith('jda_ilova_test_') ||
                  k === 'jda_ilova_uid_v1')
              ) {
                localStorage.removeItem(k)
              }
            }
          } catch {}
          signOut({ callbackUrl: '/ilova/kurs' })
        }}
        className="jda-bosish w-full min-h-[50px] rounded-[22px] border border-rose-500/35 bg-rose-500/15 px-4 py-3 text-xs font-extrabold text-rose-200 flex items-center justify-center gap-2"
      >
        <Ikon nom="chiqish" olcham={15} />
        <span>Hisobdan chiqish</span>
      </button>
    </div>
  )
}

export function IlovaProfilTahrirModal({ ochiq, onYop, forma, setForma, saqlanmoqda, onSaqlash }) {
  if (!ochiq || typeof document === 'undefined') return null
  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Kurs profilini tahrirlash"
      onClick={onYop}
      className="fixed inset-0 z-[95] flex items-end sm:items-center justify-center bg-black/80 p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-3xl border border-[var(--ilova-border)] bg-[var(--ilova-surface)] p-5 space-y-3"
      >
        <div className="flex items-center justify-between">
          <h3 className="text-base font-extrabold text-white">Kurs profilini tahrirlash</h3>
          <button
            type="button"
            onClick={onYop}
            aria-label="Yopish"
            className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/5 text-slate-300"
          >
            ✕
          </button>
        </div>
        <form onSubmit={onSaqlash} className="space-y-3">
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1">Ism-familiya *</label>
            <input
              type="text"
              required
              minLength={2}
              maxLength={80}
              value={forma.fullName}
              onChange={(e) => setForma((p) => ({ ...p, fullName: e.target.value }))}
              className="w-full min-h-[44px] rounded-xl border border-[var(--ilova-border)] bg-[var(--ilova-bg)] px-3.5 py-2.5 text-[16px] text-white outline-none focus:border-cyan-400"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1">
              O‘qish joyi / Maktab / Sinf (ixtiyoriy)
            </label>
            <input
              type="text"
              maxLength={120}
              value={forma.university}
              onChange={(e) => setForma((p) => ({ ...p, university: e.target.value }))}
              placeholder="Masalan: 15-maktab, 10-sinf"
              className="w-full min-h-[44px] rounded-xl border border-[var(--ilova-border)] bg-[var(--ilova-bg)] px-3.5 py-2.5 text-[16px] text-white outline-none focus:border-cyan-400"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1">Kursdagi maqsad (ixtiyoriy)</label>
            <textarea
              rows={2}
              maxLength={240}
              value={forma.bio}
              onChange={(e) => setForma((p) => ({ ...p, bio: e.target.value }))}
              placeholder="Masalan: Milliy sertifikatda A+ olish"
              className="w-full rounded-xl border border-[var(--ilova-border)] bg-[var(--ilova-bg)] px-3.5 py-2.5 text-[16px] text-white outline-none focus:border-cyan-400"
            />
          </div>
          <div className="flex gap-2 pt-1">
            <button
              type="button"
              onClick={onYop}
              className="min-h-[44px] flex-1 rounded-xl border border-[var(--ilova-border)] bg-white/5 py-3 text-xs font-bold text-slate-200"
            >
              Bekor
            </button>
            <button
              type="submit"
              disabled={saqlanmoqda}
              className="min-h-[44px] flex-1 rounded-xl bg-[var(--ilova-accent)] py-3 text-xs font-extrabold text-slate-950 disabled:opacity-50"
            >
              {saqlanmoqda ? 'Saqlanmoqda...' : 'Saqlash'}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body,
  )
}
