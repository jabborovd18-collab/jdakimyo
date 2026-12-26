'use client'

import { useContext, useEffect, useState } from 'react'
import { EffektKonteksti } from './useIlovaEffekt'
import { createPortal } from 'react-dom'
import Link from 'next/link'
import { signOut } from 'next-auth/react'
import { ilovaAsosiyManzil } from '@/lib/ilova-marshrut'
import Ikon from '@/components/Ikon'
import TelegramUlash from '@/components/TelegramUlash'
import shisha from './ProfilShisha.module.css'
import { pushdanChiqish } from '@/lib/ilova-push-client'
import { chiqishVaKeshTozala } from '@/lib/profil-kesh'
import { oflaynHammasiniTozala } from '@/lib/ilova-audio-kesh'
import { scrollQulfla } from '@/lib/scroll-qulf'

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

function EffektTanlash() {
  const effekt = useContext(EffektKonteksti)
  if (!effekt) return null
  const { tanlov, tanla, yengil } = effekt
  return (
    <fieldset className="min-w-0 py-3">
      <legend className="pt-3 text-sm font-bold">Shisha effektlari</legend>
      <div className="grid grid-cols-3 gap-1 rounded-2xl border border-[var(--ilova-border)] bg-[var(--ilova-bg)] p-1">
        {[['avto', 'Avtomatik'], ['yengil', 'Yengil'], ['toliq', 'To‘liq']].map(([id, nom]) => (
          <button key={id} type="button" aria-pressed={tanlov === id} onClick={() => tanla(id)}
            className={`jda-bosish min-h-11 rounded-xl text-xs font-bold ${tanlov === id ? 'bg-emerald-300 text-[#032924] shadow-sm' : 'text-[var(--ilova-text)]'}`}>
            {nom}
          </button>
        ))}
      </div>
      <p aria-live="polite" className={shisha.izoh}>
        {tanlov === 'avto'
          ? (yengil ? 'Qurilmangiz uchun yengil rejim tanlandi.' : 'Qurilmangiz uchun to‘liq rejim tanlandi.')
          : yengil ? 'Fon va animatsiyalar soddalashtiriladi.' : 'Shisha akslari va yorug‘lik effektlari to‘liq ko‘rinadi.'}
      </p>
    </fieldset>
  )
}

export function IlovaProfilPushSozlama({
  tema = 'dark',
  maqsadKurs = 'kimyo-0-dan',
  onMoslashOch,
  onYangila,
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
  onOrnatish,
  onKirishQayta,
  standalone,
  stat,
}) {
  const [chiqmoqda, setChiqmoqda] = useState(false)
  const [tgModalOchiq, setTgModalOchiq] = useState(false)
  useEffect(() => {
    if (!tgModalOchiq || typeof document === 'undefined') return undefined
    const qulfOch = scrollQulfla()
    const onKey = (e) => {
      if (e.key === 'Escape') {
        setTgModalOchiq(false)
        onYangila?.()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => {
      qulfOch()
      window.removeEventListener('keydown', onKey)
    }
  }, [tgModalOchiq, onYangila])
  const tgModalYop = () => {
    setTgModalOchiq(false)
    onYangila?.()
  }
  const kurslarRoyxat = stat?.kurslarKesimi || holat?.biriktirilganKurslar || []
  const faolKurs =
    kurslarRoyxat.find((k) => String(k.slug || '').startsWith(maqsadKurs)) || kurslarRoyxat[0] || null

  return (
    <div className="space-y-2.5">
      <h3 className="px-1 text-sm font-extrabold">Hisob va sozlamalar</h3>
      <div className="jda-glass rounded-[22px] px-4 py-3 flex items-center justify-between gap-2.5 text-xs">
        <div className="flex items-center gap-3 min-w-0">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-sky-500/15 text-sky-400">
            <Ikon nom="telegram" olcham={17} />
          </span>
          <div className="min-w-0">
            <div className="font-bold text-white">Telegram hisobi</div>
            <div className="text-[11px] text-slate-400 leading-snug">
              {user.telegramUlanish ? 'Hisob ulangan' : 'Yangilik va e’lonlarni oling'}
            </div>
          </div>
        </div>
        {user.telegramUlanish ? (
          <Link
            href="/profil/telegram?qaytish=ilova"
            onClick={(e) => { e.preventDefault(); setTgModalOchiq(true) }}
            className="min-h-[36px] max-w-[52%] [overflow-wrap:anywhere] inline-flex items-center gap-1 rounded-full bg-sky-500/15 px-3 py-1 font-bold text-sky-300 hover:bg-sky-500/25 transition-colors"
            title="Telegram ulanishini boshqarish yoki uzish"
          >
            <span>
              {user.telegramUlanish.username ? `@${user.telegramUlanish.username}` : 'Ulangan'}
            </span>
            <Ikon nom="ong" olcham={12} className="shrink-0 opacity-75" />
          </Link>
        ) : (
          <Link
            href="/profil/telegram?qaytish=ilova"
            onClick={(e) => { e.preventDefault(); setTgModalOchiq(true) }}
            className="min-h-[44px] shrink-0 rounded-full border border-cyan-400/35 bg-cyan-500/15 px-3 py-1.5 font-extrabold text-cyan-300 inline-flex items-center"
          >
            Ulash
          </Link>
        )}
      </div>

      {tgModalOchiq && typeof document !== 'undefined' && createPortal(
        <div
          data-tema={tema}
          role="dialog"
          aria-modal="true"
          aria-label="Telegramni ulash"
          onClick={tgModalYop}
          style={{
            '--v3-fon': 'var(--ilova-surface)',
            '--v3-fon-2': 'var(--ilova-surface-2)',
            '--v3-chiziq': 'var(--ilova-border)',
            '--v3-matn': 'var(--ilova-text)',
            '--v3-xira': 'var(--ilova-muted)',
            '--v3-urgu': 'var(--ilova-accent)',
          }}
          className={`jda-ilova-qobiq fixed inset-0 z-[95] flex items-end sm:items-center justify-center ${shisha.fon}`}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`w-full max-w-md max-h-[88dvh] overflow-y-auto space-y-4 ${shisha.oyna}`}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Ikon nom="telegram" olcham={20} className="text-[#24A1DE]" />
                <h3 className="text-lg font-extrabold">Telegramni ulash</h3>
              </div>
              <button
                type="button"
                onClick={tgModalYop}
                aria-label="Yopish"
                className="jda-bosish flex min-h-11 w-11 items-center justify-center"
              >
                <Ikon nom="yopish" olcham={18} />
              </button>
            </div>
            <p className="text-xs text-[var(--ilova-muted)] leading-relaxed">
              Botda «Boshlash»ni bosing. So‘ng shu oynaga qayting va ulanishni tekshiring.
            </p>
            <TelegramUlash mustaqil ilovaQaytish />
          </div>
        </div>,
        document.body,
      )}

      <details className={`jda-glass rounded-[24px] ${shisha.sozlama}`}>
        <summary>
          <span className={shisha.belgi}><Ikon nom="sozlama" olcham={19} /></span>
          <span className="flex-1">
            Sozlamalar
            <span className={shisha.izoh}>{obunachimi ? 'Bildirishnomalar va ilova' : 'Ilova sozlamalari'}</span>
          </span>
          <Ikon nom="past" olcham={16} />
        </summary>
        <div className={shisha.qatorlar}>
          <EffektTanlash />
          {faolKurs && (
            <button type="button" onClick={() => onMoslashOch?.()} className={shisha.qator}>
              <Ikon nom="kolba" olcham={18} />
              <span className="flex-1">
                Yo‘nalishni tanlash
                <span className={shisha.izoh}>{faolKurs.nomi}</span>
              </span>
              <Ikon nom="ong" olcham={14} />
            </button>
          )}
          {obunachimi && (
            <div className="py-4 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-3 min-w-0">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-cyan-500/15 text-cyan-300">
                    <Ikon nom="qongiroq" olcham={18} />
                  </span>
                  <div className="min-w-0">
                    <div className="text-xs font-extrabold text-white">Bildirishnomalar</div>
                    <div className="text-[11px] text-slate-400">O‘quv eslatmalari</div>
                  </div>
                </div>
                <span
                  className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                    pushObunaSoni > 0 || user.telegramUlanish?.xabarlar
                      ? 'bg-emerald-500/20 text-emerald-300'
                      : 'bg-white/10 text-slate-300'
                  }`}
                >
                  {pushObunaSoni > 0 ? `Qurilma (${pushObunaSoni})` : user.telegramUlanish?.xabarlar ? 'Telegram' : 'Ulanmagan'}
                </span>
              </div>

              <div className="jda-plita divide-y divide-[var(--ilova-border)] rounded-2xl overflow-hidden">
                <div className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Ikon nom="taqvim" olcham={15} className="shrink-0 text-emerald-400" />
                    <div className="min-w-0">
                      <div className="text-[color:var(--ilova-text)] font-bold">Kunlik o‘quv eslatmalari</div>
                      <div className="text-[11px] text-slate-400 leading-snug">Har kuni o‘qish eslatmasini olish</div>
                    </div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={kreativYoqilgan}
                    onClick={kreativToggle}
                    className="inline-flex h-12 w-12 shrink-0 items-center rounded-full"
                  >
                    <span className={`inline-flex h-7 w-full items-center rounded-full border transition-colors ${
                      kreativYoqilgan ? 'border-emerald-400 bg-emerald-500' : 'border-[var(--ilova-border)] bg-slate-500/35'
                    }`}
                  >
                    <span className="sr-only">Kunlik o‘quv eslatmalari</span>
                    <span
                      className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
                        kreativYoqilgan ? 'translate-x-6' : 'translate-x-1'
                      }`}
                    />
                    </span>
                  </button>
                </div>

                {testEslatmaToggle && (
                  <div className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Ikon nom="kolba" olcham={15} className="shrink-0 text-cyan-400" />
                      <div className="min-w-0">
                        <div className="text-[color:var(--ilova-text)] font-bold">Test haqida bildirishnoma</div>
                        <div className="text-[11px] text-slate-400 leading-snug">Yangi testlar va muhim sinovlar haqida xabar</div>
                      </div>
                    </div>
                    <button
                      type="button"
                      aria-pressed={testEslatmaYoqilgan}
                      onClick={testEslatmaToggle}
                      className={`min-h-[44px] shrink-0 rounded-full px-3 py-1 text-[11px] font-extrabold transition-colors ${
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
                      className="flex-1 min-h-[44px] rounded-xl border border-[var(--ilova-border)] bg-white/5 px-3 py-2 text-xs font-bold text-slate-200 disabled:opacity-50"
                    >
                      {pushYuklanmoqda ? '...' : 'Ushbu qurilmani uzish'}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={pushYoqish}
                      disabled={pushYuklanmoqda}
                      className="jda-bosish jda-oq-qolsin flex-1 min-h-[44px] rounded-xl bg-gradient-to-r from-emerald-800 to-teal-800 px-3 py-2 text-xs font-extrabold text-white disabled:opacity-50"
                    >
                      {pushYuklanmoqda ? 'Ulanmoqda...' : 'Telefonga xabar olish'}
                    </button>
                  )
                )}
                {(holat?.bildirishnomaKanallari?.sinovYuborishMumkin ??
                  (pushObunaSoni > 0 || Boolean(user.telegramUlanish?.xabarlar))) && (
                  <button
                    type="button"
                    onClick={sinovYubor}
                    disabled={sinovYuborilmoqda}
                    className="min-h-[44px] text-xs font-bold underline underline-offset-4 disabled:opacity-60"
                  >
                    {sinovYuborilmoqda ? 'Yuborilmoqda...' : 'Sinov xabari yuborish'}
                  </button>
                )}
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
              className={shisha.qator}
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-cyan-500/15 text-cyan-300">
                  <Ikon nom="ilova" olcham={16} />
                </span>
                <span className="leading-snug">Ilovani o‘rnatish</span>
              </div>
              <Ikon nom="ong" olcham={14} className="ml-auto shrink-0 text-slate-400" />
            </button>
          )}

          {onKirishQayta && (
            <button
              type="button"
              onClick={onKirishQayta}
              className={shisha.qator}
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400">
                  <Ikon nom="play" olcham={15} />
                </span>
                <span className="text-left">Kirish animatsiyasi (ovozli)</span>
              </div>
              <Ikon nom="ong" olcham={14} className="ml-auto shrink-0 text-slate-400" />
            </button>
          )}
        </div>
      </details>

      <div className={shisha.yordam}>
        <span>Yordam va havolalar</span>
        <Link href="/" className={shisha.qator}>
          <Ikon nom="tashqi" olcham={16} />
          JDA Kimyo asosiy sayti
        </Link>
        {stat?.elonJami > 0 && (
          <span className={shisha.izoh}>O‘qilgan e’lonlar — {stat.elonTanishilgan || 0} / {stat.elonJami}</span>
        )}
      </div>
      <button
        type="button"
        disabled={chiqmoqda}
        onClick={async () => {
          if (chiqmoqda) return
          setChiqmoqda(true)
          await pushdanChiqish().catch(() => {})
          try {
            const hisobId = localStorage.getItem('jda_ilova_uid_v1') || ''
            if (hisobId) await oflaynHammasiniTozala(hisobId).catch(() => {})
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
          chiqishVaKeshTozala(signOut, {
            callbackUrl:
              typeof window !== 'undefined' ? ilovaAsosiyManzil(window.location.pathname) : '/ilova',
          })
        }}
        className="jda-bosish w-full min-h-[50px] rounded-[22px] border border-rose-500/35 bg-rose-500/15 px-4 py-3 text-xs font-extrabold text-rose-200 flex items-center justify-center gap-2"
      >
        <Ikon nom="chiqish" olcham={15} />
        <span>Hisobdan chiqish</span>
      </button>
    </div>
  )
}

export function IlovaProfilTahrirModal({ tema, ochiq, onYop, forma, setForma, saqlanmoqda, onSaqlash }) {
  if (!ochiq || typeof document === 'undefined') return null
  return createPortal(
    <div
      data-tema={tema}
      role="dialog"
      aria-modal="true"
      aria-label="Profilni tahrirlash"
      onClick={onYop}
      className={`jda-ilova-qobiq fixed inset-0 z-[95] flex items-end sm:items-center justify-center ${shisha.fon}`}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`space-y-4 ${shisha.oyna}`}
      >
        <div className="flex items-center justify-between">
          <h3 className="text-xl font-extrabold">Profilni tahrirlash</h3>
          <button
            type="button"
            onClick={onYop}
            aria-label="Yopish"
            className="jda-bosish flex w-12 items-center justify-center"
          >
            <Ikon nom="yopish" olcham={18} />
          </button>
        </div>
        <form onSubmit={onSaqlash} className="space-y-3">
          <div>
            <label htmlFor="profil-fullName">Ism va familiya</label>
            <input
              type="text"
              required
              minLength={2}
              maxLength={80}
              id="profil-fullName"
              value={forma.fullName}
              onChange={(e) => setForma((p) => ({ ...p, fullName: e.target.value }))}
            />
          </div>
          <div>
            <label htmlFor="profil-university">
              O‘qish joyi <span>(ixtiyoriy)</span>
            </label>
            <input
              type="text"
              maxLength={120}
              id="profil-university"
              value={forma.university}
              onChange={(e) => setForma((p) => ({ ...p, university: e.target.value }))}
              placeholder="Masalan: 15-maktab, 10-sinf"
            />
          </div>
          <div>
            <label htmlFor="profil-bio">O‘quv maqsadingiz <span>(ixtiyoriy)</span></label>
            <textarea
              rows={2}
              maxLength={240}
              id="profil-bio"
              value={forma.bio}
              onChange={(e) => setForma((p) => ({ ...p, bio: e.target.value }))}
              placeholder="Masalan: Milliy sertifikatda A+ olish"
            />
          </div>
          <div className="flex gap-2 pt-1">
            <button
              type="button"
              onClick={onYop}
              className="jda-bosish flex-1 text-sm font-bold disabled:opacity-50"
            >
              Bekor qilish
            </button>
            <button
              type="submit"
              disabled={saqlanmoqda}
              className="jda-bosish flex-1 text-sm font-bold disabled:opacity-50"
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
