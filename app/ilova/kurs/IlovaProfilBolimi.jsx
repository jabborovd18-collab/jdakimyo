'use client'

import { useState } from 'react'
import { createPortal } from 'react-dom'
import Link from 'next/link'
import { signOut } from 'next-auth/react'
import toast from 'react-hot-toast'
import Ikon from '@/components/Ikon'
import { qachon, sana } from '@/lib/sana'
import { ilovaFetch } from '@/lib/ilova-fetch'

// Sekin internet (3G) va kuchsiz telefonlarda katta rasmni 512px JPEG ga kichraytirib yuklaydi
async function rasmniKichraytir(file, maxTomon = 512) {
  if (!file || file.size <= 350 * 1024 || file.type === 'image/gif') return file
  try {
    const imgUrl = URL.createObjectURL(file)
    const rasm = await new Promise((resolve, reject) => {
      const el = new Image()
      el.onload = () => resolve(el)
      el.onerror = reject
      el.src = imgUrl
    })
    URL.revokeObjectURL(imgUrl)
    const nisbat = Math.min(1, maxTomon / Math.max(rasm.width || 1, rasm.height || 1))
    const w = Math.max(64, Math.round((rasm.width || 256) * nisbat))
    const h = Math.max(64, Math.round((rasm.height || 256) * nisbat))
    const canvas = document.createElement('canvas')
    canvas.width = w
    canvas.height = h
    const ctx = canvas.getContext('2d')
    if (!ctx) return file
    ctx.drawImage(rasm, 0, 0, w, h)
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.84))
    if (!blob || blob.size >= file.size) return file
    return new File([blob], 'avatar.jpg', { type: 'image/jpeg' })
  } catch {
    return file
  }
}

function soatDaqiqaFormat(soniya) {
  const s = Math.max(0, Number(soniya) || 0)
  const soat = Math.floor(s / 3600)
  const daq = Math.floor((s % 3600) / 60)
  return `${soat}s ${daq}d`
}

export default function IlovaProfilBolimi({
  holat,
  onYangila,
  onTestTahlil,
  onMashq,
  onOrnatish,
  onKirishQayta,
  onQrSkanerOch,
  standalone,
}) {
  const user = holat?.user || {}
  const stat = holat?.kursProfilStat || {}
  const reyting = holat?.meningKursReyting || null

  const [tahrirModal, setTahrirModal] = useState(false)
  const [saqlanmoqda, setSaqlanmoqda] = useState(false)
  const [avatarYuklanmoqda, setAvatarYuklanmoqda] = useState(false)
  const [mahalliyAvatar, setMahalliyAvatar] = useState(null)
  const [forma, setForma] = useState({
    fullName: user.fullName || '',
    university: user.university || '',
    bio: user.bio || '',
  })

  const avatarRasm = mahalliyAvatar || user.avatar || null

  const avatarYukla = async (e) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setAvatarYuklanmoqda(true)
    try {
      const tayyorFayl = await rasmniKichraytir(file)
      const fd = new FormData()
      fd.append('file', tayyorFayl)
      const res = await ilovaFetch('/api/avatar/upload', { method: 'POST', body: fd, timeoutMs: 25000 })
      const data = await res.json()
      if (!res.ok) {
        toast.error(data.error || 'Rasm yuklanmadi')
        return
      }
      setMahalliyAvatar(data.avatarUrl || data.url || null)
      toast.success('Profil rasmi yangilandi!')
      if (onYangila) await onYangila()
    } catch {
      toast.error('Rasm yuklashda tarmoq xatosi')
    } finally {
      setAvatarYuklanmoqda(false)
    }
  }

  const tahrirniOch = () => {
    setForma({
      fullName: user.fullName || '',
      university: user.university || '',
      bio: user.bio || '',
    })
    setTahrirModal(true)
  }

  const profilniSaqla = async (e) => {
    e.preventDefault()
    setSaqlanmoqda(true)
    try {
      const res = await ilovaFetch('/api/ilova/kurs/profil', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(forma),
        timeoutMs: 15000,
      })
      const data = await res.json()
      if (!res.ok) {
        toast.error(data.error || 'Saqlashda xatolik')
        return
      }
      toast.success('Kurs profili yangilandi')
      setTahrirModal(false)
      if (onYangila) await onYangila()
    } catch {
      toast.error('Tarmoq xatosi')
    } finally {
      setSaqlanmoqda(false)
    }
  }

  const usernameNusxala = async () => {
    try {
      await navigator.clipboard.writeText(`@${user.username}`)
      toast.success(`@${user.username} nusxalandi`)
    } catch {
      toast.error('Nusxalab bo‘lmadi')
    }
  }

  const testFoizProgress =
    stat.jamiTest > 0 ? Math.min(100, Math.round((stat.yechilganTest / stat.jamiTest) * 100)) : 0

  return (
    <div className="space-y-4">
      {/* 1. Kurs o'quvchisi kartasi */}
      <div className="rounded-3xl border border-cyan-400/20 bg-gradient-to-br from-[#10193b] to-[#171031] p-5 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3.5 min-w-0">
            <label
              className="relative flex h-14 w-14 shrink-0 cursor-pointer items-center justify-center rounded-2xl bg-gradient-to-br from-cyan-500 to-fuchsia-500 text-xl font-extrabold text-white shadow-lg overflow-hidden"
              title="Profil rasmini yuklash"
            >
              {avatarRasm ? (
                <img src={avatarRasm} alt="Avatar" className="h-full w-full object-cover" />
              ) : (
                (user.fullName || user.username || 'J').slice(0, 1).toUpperCase()
              )}
              <span className="absolute bottom-0 inset-x-0 bg-black/60 py-0.5 text-center text-[9px] font-bold text-white">
                {avatarYuklanmoqda ? '...' : 'Rasm'}
              </span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                onChange={avatarYukla}
                disabled={avatarYuklanmoqda}
                className="hidden"
              />
            </label>
            <div className="min-w-0">
              <div className="text-lg font-extrabold text-white truncate">
                {user.fullName || user.username}
              </div>
              <button
                type="button"
                onClick={usernameNusxala}
                className="inline-flex items-center gap-1 text-xs text-cyan-300 font-semibold hover:underline"
              >
                <span>@{user.username}</span>
                <Ikon nom="nusxa" olcham={11} />
              </button>
              <div className="text-[11px] text-slate-400 mt-0.5">
                {holat.adminmi ? 'Admin / O‘qituvchi' : 'Kurs o‘quvchisi'}
                {user.createdAt ? ` · ${sana(user.createdAt)} dan` : ''}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={tahrirniOch}
            className="shrink-0 inline-flex items-center gap-1 rounded-xl border border-white/15 bg-white/10 px-3 py-1.5 text-[11px] font-bold text-white"
          >
            <Ikon nom="tahrir" olcham={12} />
            Tahrir
          </button>
        </div>

        {(user.university || user.bio) && (
          <div className="rounded-2xl border border-white/10 bg-black/25 px-3.5 py-2.5 space-y-1 text-xs">
            {user.university && (
              <div className="text-slate-200 font-semibold">
                O‘qish joyi: <span className="text-cyan-200">{user.university}</span>
              </div>
            )}
            {user.bio && <div className="text-slate-300 leading-relaxed">{user.bio}</div>}
          </div>
        )}

        {/* Asosiy 3 ko'rsatkich */}
        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="rounded-2xl bg-black/25 p-3">
            <div className="text-base font-extrabold text-cyan-300">{stat.kursXp ?? 0}</div>
            <div className="text-[10px] text-slate-400">Kurs XP</div>
          </div>
          <div className="rounded-2xl bg-black/25 p-3">
            <div className="text-base font-extrabold text-fuchsia-300">
              #{reyting?.orin || '—'}
            </div>
            <div className="text-[10px] text-slate-400">Kurs o‘rni</div>
          </div>
          <div className="rounded-2xl bg-black/25 p-3">
            <div className="text-base font-extrabold text-emerald-300">
              {user.currentStreak || 0} kun
            </div>
            <div className="text-[10px] text-slate-400">Faol streak</div>
          </div>
        </div>
      </div>

      {/* 1.5 Xatolar ustida ishlash va Saqlangan savollar */}
      <div className="grid grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={() => onMashq && onMashq('xatolar')}
          className="rounded-2xl border border-rose-400/25 bg-rose-500/10 p-3.5 text-left transition-transform active:scale-[0.98]"
        >
          <div className="flex items-center justify-between gap-1">
            <span className="text-xs font-extrabold text-rose-200">Xatolar ustida</span>
            <span className="rounded-full bg-rose-500/25 px-2 py-0.5 text-[11px] font-bold text-rose-100">
              {stat.xatoSavollarSoni || 0}
            </span>
          </div>
          <div className="mt-1 text-[11px] text-slate-300">Xato savollarni qayta yechish →</div>
        </button>

        <button
          type="button"
          onClick={() => onMashq && onMashq('saqlangan')}
          className="rounded-2xl border border-amber-400/25 bg-amber-500/10 p-3.5 text-left transition-transform active:scale-[0.98]"
        >
          <div className="flex items-center justify-between gap-1">
            <span className="text-xs font-extrabold text-amber-200">★ Saqlangan</span>
            <span className="rounded-full bg-amber-500/25 px-2 py-0.5 text-[11px] font-bold text-amber-100">
              {stat.saqlanganSoni || 0}
            </span>
          </div>
          <div className="mt-1 text-[11px] text-slate-300">Belgilangan savollar mashqi →</div>
        </button>
      </div>

      {/* 2. Kurs XP tarkibi & O'zlashtirish */}
      <div className="rounded-2xl border border-white/10 bg-[#0d142c] p-4 space-y-3">
        <div className="flex items-center justify-between text-xs">
          <span className="font-bold text-white">Kursdagi o‘zlashtirish</span>
          <span className="text-slate-400">
            Sayt XP: <strong className="text-cyan-300">{user.totalPoints || 0}</strong> (Daraja{' '}
            {user.level || 1})
          </span>
        </div>

        {/* Progress bar */}
        <div className="space-y-1">
          <div className="flex justify-between text-[11px] text-slate-300">
            <span>Yechilgan testlar</span>
            <span className="font-bold text-white">
              {stat.yechilganTest || 0} / {stat.jamiTest || 0} ({testFoizProgress}%)
            </span>
          </div>
          <div className="h-2 w-full rounded-full bg-white/10 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-cyan-500 to-fuchsia-500 transition-all"
              style={{ width: `${testFoizProgress}%` }}
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2 text-xs pt-1">
          <div className="rounded-xl bg-white/[0.04] px-3 py-2 flex items-center justify-between">
            <span className="text-slate-400">O‘rtacha ball</span>
            <strong className="text-white">{stat.ortachaFoiz || 0}%</strong>
          </div>
          <div className="rounded-xl bg-white/[0.04] px-3 py-2 flex items-center justify-between">
            <span className="text-slate-400">Eng yuqori</span>
            <strong className="text-emerald-300">{stat.engYaxshiFoiz || 0}%</strong>
          </div>
          <div className="rounded-xl bg-white/[0.04] px-3 py-2 flex items-center justify-between">
            <span className="text-slate-400">Test (+20) XP</span>
            <strong className="text-cyan-300">+{stat.asosiyXp || 0}</strong>
          </div>
          <div className="rounded-xl bg-white/[0.04] px-3 py-2 flex items-center justify-between">
            <span className="text-slate-400">24s TOP-5 XP</span>
            <strong className="text-amber-300">+{stat.top5Xp || 0}</strong>
          </div>
          <div className="rounded-xl bg-white/[0.04] px-3 py-2 flex items-center justify-between">
            <span className="text-slate-400">80%+ bonus XP</span>
            <strong className="text-emerald-300">+{stat.ozlashtirishXp || 0}</strong>
          </div>
          <div className="rounded-xl bg-white/[0.04] px-3 py-2 flex items-center justify-between">
            <span className="text-slate-400">Duel ({stat.duelGalabaSoni || 0} g‘alaba)</span>
            <strong className="text-fuchsia-300">+{stat.duelXp || 0}</strong>
          </div>
        </div>
      </div>

      {/* 3. Hozir 24 soatlik taymeri ketayotgan testlar */}
      {stat.kutilayotganTop?.length > 0 && (
        <div className="rounded-2xl border border-amber-400/30 bg-amber-400/10 p-4 space-y-2.5">
          <div className="flex items-center justify-between text-xs font-bold text-amber-200">
            <span>24 soatlik taymer ketmoqda</span>
            <span>{stat.kutilayotganTop.length} ta test</span>
          </div>
          <div className="space-y-2">
            {stat.kutilayotganTop.map((k) => (
              <div
                key={k.urinishId}
                className="rounded-xl bg-black/25 px-3 py-2 flex items-center justify-between gap-2 text-xs"
              >
                <div className="min-w-0">
                  <div className="font-bold text-white truncate">{k.nomi}</div>
                  <div className="text-[11px] text-amber-200">
                    Hozir: #{k.orin || '—'} ·{' '}
                    {k.kutilayotganXp > 0 ? `+${k.kutilayotganXp} XP kutilmoqda` : 'TOP-5 dan tashqarida'}
                  </div>
                </div>
                <span className="shrink-0 font-mono text-[11px] font-bold text-cyan-300">
                  {soatDaqiqaFormat(k.qolganSoniya)}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 4. Mening kurslarim (har bir kurs kesimida progress) */}
      <div className="rounded-2xl border border-white/10 bg-[#0d142c] p-4 space-y-2.5">
        <div className="text-xs font-bold text-slate-300">Mening kurslarim</div>
        {(stat.kurslarKesimi || holat.biriktirilganKurslar || []).map((k) => (
          <div
            key={k.id}
            className="rounded-xl border border-white/5 bg-white/[0.04] px-3.5 py-2.5 flex items-center justify-between gap-2"
          >
            <div className="min-w-0">
              <div className="text-xs font-bold text-white truncate">{k.nomi}</div>
              {k.tavsif && <div className="text-[11px] text-slate-400 truncate">{k.tavsif}</div>}
            </div>
            {typeof k.jamiTest === 'number' && (
              <span className="shrink-0 rounded-lg bg-cyan-500/15 px-2.5 py-1 text-[11px] font-bold text-cyan-200">
                {k.yechilganTest}/{k.jamiTest} test
              </span>
            )}
          </div>
        ))}
      </div>

      {/* 5. Oxirgi yechilgan testlar tarixi (Tahlilga tezkor o'tish bilan) */}
      {stat.oxirgiTestlar?.length > 0 && (
        <div className="rounded-2xl border border-white/10 bg-[#0d142c] p-4 space-y-2.5">
          <div className="text-xs font-bold text-slate-300">
            Yechilgan testlar tarixi ({stat.oxirgiTestlar.length})
          </div>
          <div className="space-y-2">
            {stat.oxirgiTestlar.map((t) => (
              <div
                key={t.urinishId}
                className="rounded-xl bg-white/[0.04] px-3 py-2.5 flex items-center justify-between gap-2 text-xs"
              >
                <div className="min-w-0">
                  <div className="font-bold text-white truncate">{t.nomi}</div>
                  <div className="text-[11px] text-slate-400">
                    {t.ball}/{t.jamiSavollar} ({t.foiz}%) · {t.sarflanganSoniya ?? '—'}s ·{' '}
                    {qachon(t.yakunlanganVaqt)}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {t.topMukofot && (
                    <span className="rounded-lg bg-amber-400/20 px-2 py-0.5 text-[10px] font-bold text-amber-200">
                      #{t.topMukofot.orin} · +{t.topMukofot.xp}
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => onTestTahlil(t.testId, t.urinishId)}
                    className="rounded-lg bg-cyan-500/20 px-2.5 py-1 text-[11px] font-bold text-cyan-200"
                  >
                    Tahlil
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 6. Kurs sozlamalari va chiqish */}
      <div className="space-y-2">
        <button
          type="button"
          onClick={() => onQrSkanerOch?.()}
          className="jda-bosish w-full rounded-2xl border border-cyan-400/35 bg-gradient-to-r from-cyan-500/15 to-sky-500/10 px-4 py-3 text-left text-xs font-bold text-cyan-200 flex items-center justify-between"
        >
          <div>
            <div>Kompyuterda ochish (QR skaner)</div>
            <div className="text-[10.5px] font-normal text-slate-300 mt-0.5">
              Saytdagi QR kodni telefon ilovasi bilan skanerlab ochish
            </div>
          </div>
          <Ikon nom="skaner" olcham={18} className="shrink-0 text-cyan-300" />
        </button>

        <div className="rounded-2xl border border-white/10 bg-[#0d142c] px-4 py-3 flex items-center justify-between text-xs">
          <span className="text-slate-300">Axborot markazi e'lonlari</span>
          <span className="font-bold text-emerald-300">
            {stat.elonTanishilgan || 0} / {stat.elonJami || 0} tanishilgan
          </span>
        </div>

        <div className="rounded-2xl border border-white/10 bg-[#0d142c] px-4 py-3 flex items-center justify-between text-xs">
          <span className="text-slate-300">Telegram hisob</span>
          {user.telegramUlanish?.username ? (
            <span className="font-bold text-sky-300">@{user.telegramUlanish.username} ✓</span>
          ) : (
            <Link href="/profil/telegram" className="font-bold text-cyan-300 underline">
              Ulash →
            </Link>
          )}
        </div>

        {!standalone && (
          <button
            type="button"
            onClick={onOrnatish}
            className="w-full rounded-2xl border border-cyan-400/30 bg-cyan-500/10 px-4 py-3 text-left text-xs font-bold text-cyan-200 flex items-center justify-between"
          >
            <span>Telefonga ilova qilib o‘rnatish (iPhone / Android)</span>
            <Ikon nom="ilova" olcham={16} />
          </button>
        )}

        {onKirishQayta && (
          <button
            type="button"
            onClick={onKirishQayta}
            className="w-full rounded-2xl border border-fuchsia-400/30 bg-fuchsia-500/10 px-4 py-3 text-left text-xs font-bold text-fuchsia-200 flex items-center justify-between"
          >
            <span>Kirish animatsiyasini (ovoz bilan) ko‘rish</span>
            <Ikon nom="play" olcham={15} />
          </button>
        )}

        <Link
          href="/"
          className="block w-full rounded-2xl border border-white/10 bg-[#0d142c] px-4 py-3 text-xs font-bold text-slate-200"
        >
          Asosiy jdakimyo.uz saytiga o‘tish →
        </Link>

        <button
          type="button"
          onClick={() => {
            try {
              localStorage.removeItem('jda_ilova_holat_cache_v1')
              localStorage.removeItem('jda_ilova_reyting_cache_v1')
            } catch {}
            signOut({ callbackUrl: '/ilova/kurs' })
          }}
          className="w-full rounded-2xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs font-bold text-rose-200"
        >
          Hisobdan chiqish
        </button>
      </div>

      {/* Profilni tahrirlash modali */}
      {tahrirModal &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            onClick={() => setTahrirModal(false)}
            className="fixed inset-0 z-[95] flex items-end sm:items-center justify-center bg-black/75 p-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md rounded-3xl border border-cyan-400/30 bg-[#0d142c] p-5 space-y-3"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-base font-extrabold text-white">Kurs profilini tahrirlash</h3>
                <button type="button" onClick={() => setTahrirModal(false)} className="text-slate-400">
                  ✕
                </button>
              </div>
              <form onSubmit={profilniSaqla} className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Ism-familiya *</label>
                  <input
                    type="text"
                    required
                    minLength={2}
                    maxLength={80}
                    value={forma.fullName}
                    onChange={(e) => setForma((p) => ({ ...p, fullName: e.target.value }))}
                    className="w-full rounded-xl border border-white/15 bg-[#080d22] px-3.5 py-2.5 text-[16px] text-white outline-none focus:border-cyan-400"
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
                    className="w-full rounded-xl border border-white/15 bg-[#080d22] px-3.5 py-2.5 text-[16px] text-white outline-none focus:border-cyan-400"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Kursdagi maqsad (ixtiyoriy)
                  </label>
                  <textarea
                    rows={2}
                    maxLength={240}
                    value={forma.bio}
                    onChange={(e) => setForma((p) => ({ ...p, bio: e.target.value }))}
                    placeholder="Masalan: Milliy sertifikatda A+ olish"
                    className="w-full rounded-xl border border-white/15 bg-[#080d22] px-3.5 py-2.5 text-[16px] text-white outline-none focus:border-cyan-400"
                  />
                </div>
                <div className="flex gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setTahrirModal(false)}
                    className="flex-1 rounded-xl border border-white/15 bg-white/5 py-3 text-xs font-bold text-slate-200"
                  >
                    Bekor
                  </button>
                  <button
                    type="submit"
                    disabled={saqlanmoqda}
                    className="flex-1 rounded-xl bg-gradient-to-r from-cyan-500 to-fuchsia-500 py-3 text-xs font-extrabold text-white disabled:opacity-50"
                  >
                    {saqlanmoqda ? 'Saqlanmoqda...' : 'Saqlash'}
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body,
        )}
    </div>
  )
}
