'use client'

import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import Ikon from '@/components/Ikon'
import { qachon, sana } from '@/lib/sana'
import { ilovaFetch } from '@/lib/ilova-fetch'
import { IlovaProfilPushSozlama, IlovaProfilTahrirModal, rasmniKichraytir } from './IlovaProfilModalVaTelegram'
import {
  bildirishnomaRuxsatiHolati,
  kreativSozlamaYangila,
  lokalPushObunaBormi,
  pushdanChiqish,
  pushgaUlan,
  sinovPushYubor,
  webPushQollanadimi,
} from '@/lib/ilova-push-client'

function soatDaqiqaFormat(soniya) {
  const s = Math.max(0, Number(soniya) || 0)
  const soat = Math.floor(s / 3600)
  const daq = Math.floor((s % 3600) / 60)
  return `${soat}s ${daq}d`
}

export default function IlovaProfilBolimi({
  holat,
  tema = 'dark',
  maqsadKurs = 'kimyo-0-dan',
  onTemaTanla,
  onMoslashOch,
  onElonlarOch,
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
  const [pushQollanadi, setPushQollanadi] = useState(false)
  const [pushRuxsat, setPushRuxsat] = useState('default')
  const [lokalObunaBor, setLokalObunaBor] = useState(false)
  const [pushYuklanmoqda, setPushYuklanmoqda] = useState(false)
  const [sinovYuborilmoqda, setSinovYuborilmoqda] = useState(false)
  const [kreativYoqilgan, setKreativYoqilgan] = useState(
    user?.notificationSettings?.ilovaKreativEslatma !== false,
  )
  const [testEslatmaYoqilgan, setTestEslatmaYoqilgan] = useState(
    user?.notificationSettings?.ilovaTestEslatma !== false,
  )
  const [forma, setForma] = useState({
    fullName: user.fullName || '',
    university: user.university || '',
    bio: user.bio || '',
  })

  useEffect(() => {
    setPushQollanadi(webPushQollanadimi())
    setPushRuxsat(bildirishnomaRuxsatiHolati())
    setKreativYoqilgan(user?.notificationSettings?.ilovaKreativEslatma !== false)
    setTestEslatmaYoqilgan(user?.notificationSettings?.ilovaTestEslatma !== false)
    lokalPushObunaBormi().then(setLokalObunaBor).catch(() => {})
  }, [user?.notificationSettings, user?._count?.ilovaPushObunalar])

  useEffect(() => {
    if (!tahrirModal || typeof document === 'undefined') return undefined
    const oldOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKey = (e) => {
      if (e.key === 'Escape') setTahrirModal(false)
    }
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = oldOverflow
      window.removeEventListener('keydown', onKey)
    }
  }, [tahrirModal])

  const pushObunaSoni = user?._count?.ilovaPushObunalar || 0
  const obunachimi = Boolean(holat?.obunaliRuxsat || holat?.kirishRuxsati)

  const pushYoqish = async () => {
    setPushYuklanmoqda(true)
    try {
      const res = await pushgaUlan({ sessiz: false })
      setPushRuxsat(bildirishnomaRuxsatiHolati())
      if (res.ok) {
        setLokalObunaBor(true)
        toast.success('Telefon bildirishnomalari ulandi!')
        if (onYangila) await onYangila()
      } else if (res.sabab === 'rad_etildi') {
        toast.error('Brauzer sozlamasidan bildirishnomaga ruxsat bering')
      } else {
        toast.error(res.error || 'Bildirishnomani ulab bo‘lmadi')
      }
    } finally {
      setPushYuklanmoqda(false)
    }
  }

  const pushOchirish = async () => {
    setPushYuklanmoqda(true)
    try {
      await pushdanChiqish()
      setLokalObunaBor(false)
      toast.success('Ushbu qurilmada Web Push o‘chirildi')
      if (onYangila) await onYangila()
    } finally {
      setPushYuklanmoqda(false)
    }
  }

  const kreativToggle = async () => {
    const yangi = !kreativYoqilgan
    setKreativYoqilgan(yangi)
    try {
      const res = await kreativSozlamaYangila({ ilovaKreativEslatma: yangi })
      if (res?.success) {
        toast.success(yangi ? 'Kunlik o‘quv eslatmalari yoqildi' : 'Kunlik eslatmalar o‘chirildi')
        if (onYangila) await onYangila()
      } else {
        setKreativYoqilgan(!yangi)
        toast.error(res?.error || 'Saqlanmadi')
      }
    } catch {
      setKreativYoqilgan(!yangi)
      toast.error('Tarmoq xatosi')
    }
  }

  const testEslatmaToggle = async () => {
    const yangi = !testEslatmaYoqilgan
    setTestEslatmaYoqilgan(yangi)
    try {
      const res = await kreativSozlamaYangila({ ilovaTestEslatma: yangi })
      if (res?.success) {
        toast.success(yangi ? 'Test bildirishnomalari yoqildi' : 'Test bildirishnomalari o‘chirildi')
        if (onYangila) await onYangila()
      } else {
        setTestEslatmaYoqilgan(!yangi)
        toast.error(res?.error || 'Saqlanmadi')
      }
    } catch {
      setTestEslatmaYoqilgan(!yangi)
      toast.error('Tarmoq xatosi')
    }
  }

  const sinovYubor = async () => {
    setSinovYuborilmoqda(true)
    try {
      const res = await sinovPushYubor()
      if (res.ok) {
        toast.success('Sinov xabari telefoningizga yuborildi!')
      } else {
        toast.error(res.error || 'Yuborib bo‘lmadi')
      }
    } finally {
      setSinovYuborilmoqda(false)
    }
  }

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
      {/* 1. Zamonaviy 3D Shisha Profil Hero Kartasi */}
      <section className="jda-oq-qolsin jda-shisha-hero rounded-[28px] p-5 space-y-4">
        {/* Shisha yuqori diagonal yaltirash */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-16 -left-16 h-44 w-64 rotate-12 rounded-full bg-white/[0.08] blur-2xl"
        />
        {/* Benzol / molekula bezagi */}
        <svg
          aria-hidden="true"
          viewBox="0 0 220 140"
          className="pointer-events-none absolute -right-4 -top-2 h-36 w-52 text-emerald-400/15"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
        >
          <polygon points="150,18 182,36 182,72 150,90 118,72 118,36" />
          <polygon points="182,72 210,88 210,120 182,136 154,120 154,88" />
          <circle cx="150" cy="54" r="14" strokeDasharray="4 4" />
          <circle cx="118" cy="36" r="3" fill="currentColor" />
          <circle cx="182" cy="36" r="3" fill="currentColor" />
          <circle cx="182" cy="72" r="3" fill="currentColor" />
          <line x1="92" y1="54" x2="118" y2="72" />
          <circle cx="92" cy="54" r="4" fill="currentColor" />
        </svg>

        <div className="relative z-10 flex items-start justify-between gap-3">
          <div className="flex items-center gap-3.5 min-w-0">
            <label
              className="group relative flex h-[74px] w-[74px] shrink-0 cursor-pointer items-center justify-center"
              title="Profil rasmini yuklash"
            >
              <span
                className="absolute inset-0 bg-gradient-to-br from-emerald-400 via-teal-400 to-cyan-400 shadow-[0_0_24px_rgba(16,185,129,0.45)]"
                style={{ clipPath: 'polygon(50% 2%, 94% 26%, 94% 74%, 50% 98%, 6% 74%, 6% 26%)' }}
              />
              <span
                className="relative flex h-[68px] w-[68px] items-center justify-center overflow-hidden bg-[#061816]"
                style={{ clipPath: 'polygon(50% 2%, 94% 26%, 94% 74%, 50% 98%, 6% 74%, 6% 26%)' }}
              >
                {avatarRasm ? (
                  <img src={avatarRasm} alt="Avatar" className="h-full w-full object-cover" />
                ) : (
                  <img
                    src="/ilova/kurs/rasmlar/hero-kolba.png"
                    alt="JDA Kimyo"
                    className="h-12 w-12 object-contain drop-shadow-[0_4px_12px_rgba(16,185,129,0.55)]"
                  />
                )}
              </span>
              <span className="absolute -bottom-0.5 -right-0.5 flex h-6 w-6 items-center justify-center rounded-full border border-emerald-300/40 bg-[#082620] text-emerald-300 shadow">
                <Ikon nom="kamera" olcham={12} />
              </span>
              <span className="sr-only">{avatarYuklanmoqda ? 'Yuklanmoqda' : 'Rasm yuklash'}</span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                onChange={avatarYukla}
                disabled={avatarYuklanmoqda}
                className="hidden"
              />
            </label>

            <div className="min-w-0">
              <div className="text-lg font-black text-white truncate tracking-tight">
                {user.fullName || user.username}
              </div>
              <button
                type="button"
                onClick={usernameNusxala}
                className="inline-flex items-center gap-1.5 py-0.5 text-xs text-emerald-300 font-semibold hover:underline"
              >
                <span>@{user.username}</span>
                <Ikon nom="nusxa" olcham={12} />
              </button>
              <div className="mt-0.5 flex items-start gap-1.5 text-xs text-slate-300 leading-snug">
                <Ikon nom="taqvim" olcham={12} className="shrink-0 text-emerald-400 mt-0.5" />
                <span>
                  {holat.adminmi ? 'Admin / O‘qituvchi' : 'Kurs a‘zosi'}
                  {user.createdAt ? `: ${sana(user.createdAt)} dan` : ''}
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={tahrirniOch}
            className="jda-bosish min-h-[38px] shrink-0 inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3.5 py-1.5 text-xs font-bold text-white backdrop-blur"
          >
            <Ikon nom="tahrir" olcham={13} />
            Tahrir
          </button>
        </div>

        {(user.university || user.bio) && (
          <div className="relative z-10 rounded-2xl border border-white/10 bg-black/25 px-3.5 py-2.5 space-y-1 text-xs">
            {user.university && (
              <div className="text-slate-200 font-semibold">
                O‘qish joyi: <span className="text-emerald-300">{user.university}</span>
              </div>
            )}
            {user.bio && <div className="text-slate-300 leading-relaxed">{user.bio}</div>}
          </div>
        )}

        <div className="relative z-10 grid grid-cols-3 gap-2.5 text-center">
          <div className="jda-plita rounded-2xl px-2.5 py-3 space-y-0.5">
            <div className="mx-auto flex h-6 w-6 items-center justify-center text-emerald-300 drop-shadow-[0_0_8px_rgba(16,185,129,0.6)]">
              <Ikon nom="olmos" olcham={16} />
            </div>
            <div className="text-base font-black text-emerald-300">{stat.kursXp ?? 0}</div>
            <div className="text-[11px] font-medium text-slate-300">Kurs XP</div>
          </div>
          <div className="jda-plita rounded-2xl px-2.5 py-3 space-y-0.5">
            <div className="mx-auto flex h-6 w-6 items-center justify-center text-amber-300 drop-shadow-[0_0_8px_rgba(251,191,36,0.55)]">
              <Ikon nom="kubok" olcham={16} />
            </div>
            <div className="text-base font-black text-amber-300">#{reyting?.orin || '—'}</div>
            <div className="text-[11px] font-medium text-slate-300">Kurs o‘rni</div>
          </div>
          <div className="jda-plita rounded-2xl px-2.5 py-3 space-y-0.5">
            <div className="mx-auto flex h-6 w-6 items-center justify-center text-emerald-400 drop-shadow-[0_0_8px_rgba(52,211,153,0.6)]">
              <Ikon nom="olov" olcham={16} />
            </div>
            <div className="text-base font-black text-emerald-300">{user.currentStreak || 0} kun</div>
            <div className="text-[11px] font-medium text-slate-300">Faol streak</div>
          </div>
        </div>
      </section>

      {/* 2. Tezkor mashq shisha kartochkalari */}
      <div className="grid grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={() => onMashq && onMashq('xatolar')}
          className="jda-bosish jda-glass min-h-[76px] rounded-[22px] border-rose-400/35 bg-gradient-to-br from-rose-500/20 via-rose-500/8 to-transparent p-3 text-left space-y-1.5"
        >
          <div className="flex items-center justify-between gap-1">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-rose-500/25 text-rose-300 shadow-inner">
                <Ikon nom="qayta" olcham={13} />
              </span>
              <span className="text-[11px] sm:text-xs font-extrabold text-white leading-tight">Xatolar ustida</span>
            </div>
            <span className="shrink-0 rounded-full bg-rose-500/30 px-1.5 py-0.5 text-[11px] font-black text-rose-200">
              {stat.xatoSavollarSoni || 0}
            </span>
          </div>
          <div className="text-[11px] text-slate-300 leading-snug">Xatolarni qayta yechish →</div>
        </button>

        <button
          type="button"
          onClick={() => onMashq && onMashq('saqlangan')}
          className="jda-bosish jda-glass min-h-[76px] rounded-[22px] border-amber-400/35 bg-gradient-to-br from-amber-500/20 via-amber-500/8 to-transparent p-3 text-left space-y-1.5"
        >
          <div className="flex items-center justify-between gap-1">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-amber-500/25 text-amber-300 shadow-inner">
                <Ikon nom="yulduz" olcham={13} />
              </span>
              <span className="text-[11px] sm:text-xs font-extrabold text-white leading-tight">Saqlangan</span>
            </div>
            <span className="shrink-0 rounded-full bg-amber-500/30 px-1.5 py-0.5 text-[11px] font-black text-amber-200">
              {stat.saqlanganSoni || 0}
            </span>
          </div>
          <div className="text-[11px] text-slate-300 leading-snug">Saqlangan savollar →</div>
        </button>
      </div>

      {/* 3. Kursdagi o'zlashtirish */}
      <div className="jda-glass rounded-[24px] p-4 space-y-3.5">
        <div className="flex items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-400">
              <Ikon nom="ustunGrafik" olcham={15} />
            </span>
            <span className="text-sm font-black text-white">Kursdagi o‘zlashtirish</span>
          </div>
          <span className="text-slate-400 text-[11px]">
            Sayt XP: <strong className="text-cyan-300">{user.totalPoints || 0}</strong> (Daraja {user.level || 1})
          </span>
        </div>

        <div className="space-y-1.5">
          <div className="flex justify-between text-xs text-slate-300">
            <span>Yechilgan testlar</span>
            <span className="font-extrabold text-white">
              {stat.yechilganTest || 0} / {stat.jamiTest || 0} ({testFoizProgress}%)
            </span>
          </div>
          <div className="h-2.5 w-full rounded-full bg-white/10 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-emerald-400 via-teal-400 to-cyan-400 transition-all"
              style={{ width: `${testFoizProgress}%` }}
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2 text-[11px] sm:text-xs pt-0.5">
          <div className="jda-plita rounded-xl px-2.5 py-2.5 flex items-center justify-between gap-1.5 min-w-0">
            <span className="flex items-center gap-1.5 text-slate-300 min-w-0">
              <Ikon nom="hisob" olcham={13} className="shrink-0 text-cyan-400" />
              <span className="truncate">O‘rtacha ball</span>
            </span>
            <strong className="shrink-0 text-white">{stat.ortachaFoiz || 0}%</strong>
          </div>
          <div className="jda-plita rounded-xl px-2.5 py-2.5 flex items-center justify-between gap-1.5 min-w-0">
            <span className="flex items-center gap-1.5 text-slate-300 min-w-0">
              <Ikon nom="kubok" olcham={13} className="shrink-0 text-emerald-400" />
              <span className="truncate">Eng yuqori</span>
            </span>
            <strong className="shrink-0 text-emerald-400">{stat.engYaxshiFoiz || 0}%</strong>
          </div>
          <div className="jda-plita rounded-xl px-2.5 py-2.5 flex items-center justify-between gap-1.5 min-w-0">
            <span className="flex items-center gap-1.5 text-slate-300 min-w-0">
              <Ikon nom="kolba" olcham={13} className="shrink-0 text-cyan-300" />
              <span className="truncate">Asosiy XP</span>
            </span>
            <strong className="shrink-0 text-cyan-300">+{stat.asosiyXp || 0}</strong>
          </div>
          <div className="jda-plita rounded-xl px-2.5 py-2.5 flex items-center justify-between gap-1.5 min-w-0">
            <span className="flex items-center gap-1.5 text-slate-300 min-w-0">
              <Ikon nom="chaqmoq" olcham={13} className="shrink-0 text-amber-400" />
              <span className="truncate">24s TOP-5</span>
            </span>
            <strong className="shrink-0 text-amber-300">+{stat.top5Xp || 0}</strong>
          </div>
          <div className="jda-plita rounded-xl px-2.5 py-2.5 flex items-center justify-between gap-1.5 min-w-0">
            <span className="flex items-center gap-1.5 text-slate-300 min-w-0">
              <Ikon nom="medal" olcham={13} className="shrink-0 text-emerald-400" />
              <span className="truncate">80%+ bonus</span>
            </span>
            <strong className="shrink-0 text-emerald-400">+{stat.ozlashtirishXp || 0}</strong>
          </div>
          <div className="jda-plita rounded-xl px-2.5 py-2.5 flex items-center justify-between gap-1.5 min-w-0">
            <span className="flex items-center gap-1.5 text-slate-300 min-w-0">
              <Ikon nom="atom" olcham={13} className="shrink-0 text-sky-400" />
              <span className="truncate">Duel{stat.duelGalabaSoni ? ` (${stat.duelGalabaSoni})` : ' XP'}</span>
            </span>
            <strong className="shrink-0 text-cyan-300">+{stat.duelXp || 0}</strong>
          </div>
        </div>
      </div>

      {stat.kutilayotganTop?.length > 0 && (
        <div className="rounded-[22px] border border-amber-400/30 bg-amber-400/10 p-4 space-y-2.5">
          <div className="flex items-center justify-between text-xs font-bold text-amber-200">
            <span>24 soatlik taymer ketmoqda</span>
            <span>{stat.kutilayotganTop.length} ta test</span>
          </div>
          <div className="space-y-2">
            {stat.kutilayotganTop.map((k) => (
              <div key={k.urinishId} className="rounded-xl bg-[var(--ilova-bg)] px-3 py-2 flex items-center justify-between gap-2 text-xs">
                <div className="min-w-0">
                  <div className="font-bold text-white truncate">{k.nomi}</div>
                  <div className="text-xs text-amber-200">
                    Hozir: #{k.orin || '—'} · {k.kutilayotganXp > 0 ? `+${k.kutilayotganXp} XP kutilmoqda` : 'TOP-5 dan tashqarida'}
                  </div>
                </div>
                <span className="shrink-0 font-mono text-xs font-bold text-cyan-300">
                  {soatDaqiqaFormat(k.qolganSoniya)}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 4. Mening kurslarim */}
      <div className="jda-glass rounded-[24px] p-4 space-y-2.5">
        <div className="flex items-center gap-2 text-sm font-black text-white">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-cyan-500/15 text-cyan-400">
            <Ikon nom="kitob" olcham={15} />
          </span>
          <span>Mening kurslarim</span>
        </div>
        {(stat.kurslarKesimi || holat.biriktirilganKurslar || []).map((k) => (
          <div
            key={k.id}
            className="jda-plita rounded-2xl px-3.5 py-3 flex items-center justify-between gap-2.5"
          >
            <div className="flex items-center gap-3 min-w-0">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400 border border-emerald-400/20">
                <Ikon nom="atom" olcham={18} />
              </span>
              <div className="min-w-0">
                <div className="text-xs font-extrabold text-white truncate">{k.nomi}</div>
                {k.tavsif && <div className="text-[11px] text-slate-400 truncate mt-0.5">{k.tavsif}</div>}
              </div>
            </div>
            {typeof k.jamiTest === 'number' && (
              <span className="shrink-0 rounded-full border border-emerald-400/25 bg-emerald-500/15 px-3 py-1 text-[11px] font-extrabold text-emerald-300">
                {k.yechilganTest}/{k.jamiTest} test
              </span>
            )}
          </div>
        ))}
      </div>

      {stat.oxirgiTestlar?.length > 0 && (
        <div className="jda-glass rounded-[24px] p-4 space-y-2.5">
          <div className="text-xs font-extrabold text-slate-300">Yechilgan testlar tarixi ({stat.oxirgiTestlar.length})</div>
          <div className="space-y-2">
            {stat.oxirgiTestlar.map((t) => (
              <div key={t.urinishId} className="rounded-xl border border-[var(--ilova-border)] bg-[var(--ilova-surface-2)] px-3 py-2.5 flex items-center justify-between gap-2 text-xs">
                <div className="min-w-0">
                  <div className="font-bold text-white truncate">{t.nomi}</div>
                  <div className="text-xs text-slate-400">
                    {t.ball}/{t.jamiSavollar} ({t.foiz}%) · {t.sarflanganSoniya ?? '—'}s · {qachon(t.yakunlanganVaqt)}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {t.topMukofot && (
                    <span className="rounded-lg bg-amber-400/20 px-2 py-0.5 text-xs font-bold text-amber-200">
                      #{t.topMukofot.orin} · +{t.topMukofot.xp}
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => onTestTahlil(t.testId, t.urinishId)}
                    className="min-h-[40px] rounded-xl bg-cyan-500/20 px-3 py-1 text-xs font-bold text-cyan-200"
                  >
                    Tahlil
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <IlovaProfilPushSozlama
        tema={tema}
        maqsadKurs={maqsadKurs}
        onTemaTanla={onTemaTanla}
        onMoslashOch={onMoslashOch}
        onElonlarOch={onElonlarOch}
        obunachimi={obunachimi}
        user={user}
        holat={holat}
        pushObunaSoni={pushObunaSoni}
        kreativYoqilgan={kreativYoqilgan}
        kreativToggle={kreativToggle}
        testEslatmaYoqilgan={testEslatmaYoqilgan}
        testEslatmaToggle={testEslatmaToggle}
        pushQollanadi={pushQollanadi}
        lokalObunaBor={lokalObunaBor}
        pushRuxsat={pushRuxsat}
        pushYuklanmoqda={pushYuklanmoqda}
        sinovYuborilmoqda={sinovYuborilmoqda}
        pushYoqish={pushYoqish}
        pushOchirish={pushOchirish}
        sinovYubor={sinovYubor}
        onQrSkanerOch={onQrSkanerOch}
        onOrnatish={onOrnatish}
        onKirishQayta={onKirishQayta}
        standalone={standalone}
        stat={stat}
      />

      <IlovaProfilTahrirModal
        ochiq={tahrirModal}
        onYop={() => setTahrirModal(false)}
        forma={forma}
        setForma={setForma}
        saqlanmoqda={saqlanmoqda}
        onSaqlash={profilniSaqla}
      />
    </div>
  )
}
