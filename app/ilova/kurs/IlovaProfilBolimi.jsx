'use client'

import { FAQAT_BEPUL } from './ilovaBepulBosqich'
import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import Ikon from '@/components/Ikon'
import KimyoIkon from '@/components/ilova/KimyoIkonlar'
import shisha from './ProfilShisha.module.css'
import { qachon, sana } from '@/lib/sana'
import { ilovaFetch } from '@/lib/ilova-fetch'
import { scrollQulfla } from '@/lib/scroll-qulf'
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

const tekshiruvSana = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Tashkent', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })

function soatDaqiqaFormat(soniya) {
  const s = Math.max(0, Number(soniya) || 0)
  const soat = Math.floor(s / 3600)
  const daq = Math.floor((s % 3600) / 60)
  return soat ? `${soat} soat ${daq} daq` : daq ? `${daq} daq` : `${s} soniya`
}

export default function IlovaProfilBolimi({
  holat,
  tema = 'dark',
  maqsadKurs = 'kimyo-0-dan',
  onTemaTanla,
  onMoslashOch,
  onElonlarOch,
  onYangila,
  onMaxfiylikYangilandi,
  testlarga,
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
  const arenaProfil = holat?.arenaProfil || null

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
  const [reytingOchiq, setReytingOchiq] = useState((holat?.maxfiylik?.reyting || 'hamma') === 'hamma')
  const [tashqiProfilOchiq, setTashqiProfilOchiq] = useState((holat?.maxfiylik?.profil || 'hamma') === 'hamma')
  const [maxfiylikSaqlanmoqda, setMaxfiylikSaqlanmoqda] = useState(false)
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
    setReytingOchiq((holat?.maxfiylik?.reyting || 'hamma') === 'hamma')
    setTashqiProfilOchiq((holat?.maxfiylik?.profil || 'hamma') === 'hamma')
    lokalPushObunaBormi().then(setLokalObunaBor).catch(() => {})
  }, [user?.notificationSettings, user?._count?.ilovaPushObunalar, holat?.maxfiylik])

  const maxfiylikAlmashtir = async (maydon, yangiOchiq) => {
    if (maxfiylikSaqlanmoqda) return
    setMaxfiylikSaqlanmoqda(true)
    const oldR = reytingOchiq
    const oldP = tashqiProfilOchiq
    if (maydon === 'reyting') setReytingOchiq(yangiOchiq)
    else setTashqiProfilOchiq(yangiOchiq)
    try {
      const res = await ilovaFetch('/api/ilova/kurs/profil', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ [maydon]: yangiOchiq ? 'hamma' : 'hech-kim' }),
        timeoutMs: 12000,
      })
      const data = await res.json().catch(() => null)
      if (!res.ok || !data?.success) {
        setReytingOchiq(oldR)
        setTashqiProfilOchiq(oldP)
        toast.error(data?.error || 'Saqlab bo‘lmadi')
        return
      }
      if (data.maxfiylik) {
        setReytingOchiq(data.maxfiylik.reyting === 'hamma')
        setTashqiProfilOchiq(data.maxfiylik.profil === 'hamma')
        onMaxfiylikYangilandi?.(data.maxfiylik)
      }
      toast.success(
        maydon === 'reyting'
          ? (yangiOchiq ? 'Reytingda ismingiz ochiq ko‘rinadi' : 'Reytingda «Maxfiy o‘quvchi» bo‘lib ko‘rinasiz')
          : (yangiOchiq ? 'Tashqi profil kartangiz ochildi' : 'Tashqi profil kartangiz qulflandi'),
      )
      if (!onMaxfiylikYangilandi && onYangila) await onYangila()
    } catch {
      setReytingOchiq(oldR)
      setTashqiProfilOchiq(oldP)
      toast.error('Tarmoq xatosi')
    } finally {
      setMaxfiylikSaqlanmoqda(false)
    }
  }

  useEffect(() => {
    if (!tahrirModal || typeof document === 'undefined') return undefined
    const qulfOch = scrollQulfla()
    const onKey = (e) => {
      if (e.key === 'Escape') setTahrirModal(false)
    }
    window.addEventListener('keydown', onKey)
    return () => {
      qulfOch()
      window.removeEventListener('keydown', onKey)
    }
  }, [tahrirModal])

  const pushObunaSoni = user?._count?.ilovaPushObunalar || 0
  const obunachimi = Boolean(holat?.bildirishnomaRuxsati ?? holat?.obunaliRuxsat)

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
      toast.success('Profil yangilandi')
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


  return (
    <div className="space-y-4">
      {/* 1. Zamonaviy 3D Shisha Profil Hero Kartasi */}
      <section className={`jda-oq-qolsin jda-shisha-hero rounded-[28px] p-5 space-y-4 ${shisha.profil}`}>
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

        <div className="relative z-10 grid grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-3">
          <div className="contents">
            <label
              className="group relative self-center flex h-[74px] w-[74px] shrink-0 cursor-pointer items-center justify-center"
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
                    src="/ilova/kurs/rasmlar/hero-kolba.webp"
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

            <div className="min-w-0 max-sm:col-span-full max-sm:row-start-2">
              <div className="text-lg font-black text-white [overflow-wrap:anywhere] tracking-tight">
                {user.fullName || user.ism || user.username || 'O‘quvchi'}
              </div>
              {user.username && <button
                type="button"
                onClick={usernameNusxala}
                className="inline-flex max-w-full min-h-[44px] items-center gap-1.5 text-xs text-emerald-300 font-semibold hover:underline"
              >
                <span className="truncate">@{user.username}</span>
                <Ikon nom="nusxa" olcham={12} />
              </button>}
              <div className="mt-0.5 flex items-start gap-1.5 text-xs text-slate-300 leading-snug">
                <Ikon nom="taqvim" olcham={12} className="shrink-0 text-emerald-400 mt-0.5" />
                <span>
                  {holat.adminmi ? 'Admin / O‘qituvchi' : 'Ro‘yxatdan o‘tgan'}
                  {user.createdAt ? ` · ${sana(user.createdAt)}` : ''}
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={tahrirniOch}
            className="col-start-3 row-start-1 max-sm:self-center jda-bosish min-h-[44px] shrink-0 inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3.5 py-1.5 text-xs font-bold text-white backdrop-blur"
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

        <div className="relative z-10 grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-center">
          <div className={shisha.stat}>
            <div className="mx-auto flex h-6 w-6 items-center justify-center text-emerald-300 drop-shadow-[0_0_8px_rgba(16,185,129,0.6)]">
              <Ikon nom="olmos" olcham={16} />
            </div>
            <div className="text-base font-black text-emerald-300">{FAQAT_BEPUL ? user.totalPoints || 0 : stat.kursXp ?? 0}</div>
            <div className="text-[11px] font-medium text-slate-300">{FAQAT_BEPUL ? 'Jami XP' : 'Kurs XP'}</div>
          </div>
          <div className={shisha.stat}>
            <div className="mx-auto flex h-6 w-6 items-center justify-center text-cyan-300 drop-shadow-[0_0_8px_rgba(34,211,238,0.6)]">
              <Ikon nom="oyin" olcham={16} />
            </div>
            <div className="text-base font-black text-cyan-300">{arenaProfil?.jamiLp ?? 0} LP</div>
            <div className="text-[11px] font-medium text-slate-300">Arena · {arenaProfil?.ligaNomi || 'Bronza'}</div>
          </div>
          <div className={shisha.stat}>
            <div className="mx-auto flex h-6 w-6 items-center justify-center text-amber-300 drop-shadow-[0_0_8px_rgba(251,191,36,0.55)]">
              <Ikon nom="kubok" olcham={16} />
            </div>
            <div className="text-base font-black text-amber-300">{FAQAT_BEPUL ? user.daraja || 1 : reyting?.orin ? '#' + reyting.orin : '—'}</div>
            <div className="text-[11px] font-medium text-slate-300">{FAQAT_BEPUL ? 'Daraja' : 'Kurs o‘rni'}</div>
          </div>
          <div className={shisha.stat}>
            <div className="mx-auto flex h-6 w-6 items-center justify-center text-emerald-400 drop-shadow-[0_0_8px_rgba(52,211,153,0.6)]">
              <Ikon nom="olov" olcham={16} />
            </div>
            <div className="text-base font-black text-emerald-300">{user.currentStreak || 0} kun</div>
            <div className="text-[11px] font-medium text-slate-300">Ketma-ket</div>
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
              {FAQAT_BEPUL ? <Ikon nom="ong" olcham={14} /> : stat.xatoSavollarSoni || 0}
            </span>
          </div>
          <div className="text-[11px] text-slate-300 leading-snug">Savollarni takrorlash</div>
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
              {FAQAT_BEPUL ? <Ikon nom="ong" olcham={14} /> : stat.saqlanganSoni || 0}
            </span>
          </div>
          <div className="text-[11px] text-slate-300 leading-snug">Belgilangan savollar</div>
        </button>
      </div>

      {FAQAT_BEPUL ? (
        <section className={'jda-glass ' + shisha.natija}>
          <h3><Ikon nom="ustunGrafik" olcham={19} /> Test natijalari</h3>
          {['sinf', 'abituriyent'].map(tur => {
            const testlar = holat.testlar.filter(t => t.testTuri === tur)
            const son = testlar.filter(t => t.birinchiUrinish).length
            return testlar.length > 0 && (
              <div key={tur} className="flex items-center justify-between gap-3 text-sm">
                <span>{tur === 'sinf' ? 'Sinf' : 'Abituriyent'} testlari</span>
                <strong>{son} / {testlar.length} yechildi</strong>
              </div>
            )
          })}
          {!holat.testlar.length && <p>Test yechsangiz, natijangiz shu yerda ko‘rinadi.</p>}
          <button type="button" onClick={testlarga} className="min-h-11 rounded-xl bg-emerald-400/15 px-4 text-sm font-bold text-emerald-300">Testlarga o‘tish</button>
        </section>
      ) : <>
      <section className={'jda-glass ' + shisha.natija}>
        <h3><Ikon nom="ustunGrafik" olcham={19} /> Test natijalari</h3>
        {stat.jamiTest > 0 ? <>
          {[
            ['Yechilgan', stat.yechilganTest],
            ['O‘zlashtirilgan', stat.ozlashtirilganTest ?? holat.testlar?.filter(t => t.ozlashtirish?.ozlashtirildi).length],
          ].map(([nom, son]) => {
            const foiz = Math.min(100, Math.round(((son || 0) / stat.jamiTest) * 100))
            return <div key={nom} className={shisha.progress}>
              <div><span>{nom}</span><strong>{son || 0} / {stat.jamiTest}</strong><b>{foiz}%</b></div>
              <div className={shisha.yol}><div style={{ width: foiz + '%' }} /></div>
            </div>
          })}
          <div className={shisha.baholar}>
            <div><span>O‘rtacha natija</span><strong>{stat.yechilganTest && stat.ortachaFoiz != null ? stat.ortachaFoiz + '%' : '—'}</strong><small>Birinchi urinishlar</small></div>
            <div><span>Eng yuqori natija</span><strong>{stat.yechilganTest && stat.engYaxshiFoiz != null ? stat.engYaxshiFoiz + '%' : '—'}</strong><small>Barcha urinishlar</small></div>
          </div>
          <p>Faol testlar hisobga olinadi. O‘zlashtirish uchun kursdagi o‘tish shartlarini bajarish kerak.</p>
        </> : <p>{stat.jamiTest === 0 ? 'Hozir faol testlar yo‘q.' : 'Test statistikasi hozircha mavjud emas.'}</p>}
      </section>

      <section className={'jda-glass ' + shisha.natija}>
        <h3><Ikon nom="chaqmoq" olcham={18} /> Kurs XP <b>{stat.kursXp ?? '—'} XP</b></h3>
        <div className={shisha.manbalar}>
          {[
            ['kolba', 'Birinchi urinish', stat.asosiyXp],
            ['medal', '80%+ bonus', stat.ozlashtirishXp],
            ['kubok', 'TOP-5 mukofoti', stat.top5Xp],
            ['duel', stat.duelGalabaSoni ? `Duel · ${stat.duelGalabaSoni} ta g‘alaba` : 'Duel', stat.duelXp],
          ].map(([ikon, nom, xp]) => (
            <div key={ikon}>
              {ikon === 'duel' ? <KimyoIkon nom="duel" olcham={16} /> : <Ikon nom={ikon} olcham={16} />}
              <span>{nom}</span><strong>{xp == null ? '—' : '+' + xp}</strong></div>
          ))}
        </div>
        <p>Saytdagi jami XP <strong>{user.totalPoints ?? '—'}</strong> · {user.daraja || 1}-daraja</p>
      </section>

      {stat.kutilayotganTop?.length > 0 && (
        <div className="rounded-[22px] border border-amber-400/30 bg-amber-400/10 p-4 space-y-2.5">
          <div className="flex items-center justify-between text-xs font-bold text-amber-200">
            <span>TOP-5 tekshiruvi</span>
            <span>{stat.kutilayotganTop.length} ta test</span>
          </div>
          <div className="space-y-2">
            {stat.kutilayotganTop.map((k) => (
              <div key={k.urinishId} className="rounded-xl bg-[var(--ilova-bg)] px-3 py-2 flex items-center justify-between gap-2 text-xs">
                <div className="min-w-0">
                  <div className="font-bold text-white truncate">{k.nomi}</div>
                  <div className="text-xs text-amber-200">
                    Toshkent vaqti bilan
                  </div>
                </div>
                <span className="shrink-0 font-mono text-xs font-bold text-cyan-300">
                  {k.tekshiruvVaqti ? tekshiruvSana.format(new Date(k.tekshiruvVaqti)) : soatDaqiqaFormat(k.qolganSoniya)}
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
            {k.jamiTest > 0 && (
              <span className="shrink-0 rounded-full border border-emerald-400/25 bg-emerald-500/15 px-3 py-1 text-[11px] font-extrabold text-emerald-300">
                {k.yechilganTest}/{k.jamiTest} test
              </span>
            )}
          </div>
        ))}
      </div>

      </>}
      {stat.oxirgiTestlar?.length > 0 && (
        <div className="jda-glass rounded-[24px] p-4 space-y-2.5">
          <div className="text-xs font-extrabold text-slate-300">So‘nggi testlar · birinchi urinishlar</div>
          <div className="space-y-2">
            {stat.oxirgiTestlar.map((t) => (
              <div key={t.urinishId} className="rounded-xl border border-[var(--ilova-border)] bg-[var(--ilova-surface-2)] px-3 py-2.5 flex items-center justify-between gap-2 text-xs">
                <div className="min-w-0">
                  <div className="font-bold text-white truncate">{t.nomi}</div>
                  <div className="text-xs text-slate-400 truncate">{FAQAT_BEPUL ? t.mavzuNomi : t.kursNomi}</div>
                  <div className="text-xs text-slate-400">
                    {t.ball}/{t.jamiSavollar} ({t.foiz ?? '—'}%) · {t.sarflanganSoniya ?? '—'} soniya · {qachon(t.yakunlanganVaqt)}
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

      <section className="jda-glass rounded-[24px] p-4 space-y-2.5">
        <div className="flex items-center gap-2 text-sm font-black">
          <span className={`flex h-7 w-7 items-center justify-center rounded-lg ${
            tema === 'light' ? 'bg-emerald-500/15 text-emerald-700' : 'bg-emerald-500/15 text-emerald-400'
          }`}>
            <Ikon nom="qulf" olcham={15} />
          </span>
          <span>Maxfiylik va reyting</span>
        </div>
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-[var(--ilova-border)] bg-[var(--ilova-surface-2)] px-3.5 py-2.5 text-xs">
          <div className="min-w-0">
            <div className="font-bold">Reytingda ko‘rinish</div>
            <div className="text-[11px] text-[var(--ilova-muted)]">
              {reytingOchiq ? 'Ochiq · Top reytinglarda ismingiz ko‘rinadi' : 'Qulflangan · «Maxfiy o‘quvchi» bo‘lib chiqasiz'}
            </div>
          </div>
          <button
            type="button"
            disabled={maxfiylikSaqlanmoqda}
            aria-pressed={reytingOchiq}
            onClick={() => maxfiylikAlmashtir('reyting', !reytingOchiq)}
            className={`min-h-10 shrink-0 rounded-xl px-3 text-xs font-extrabold border transition ${
              reytingOchiq
                ? (tema === 'light'
                    ? 'border-emerald-600/35 bg-emerald-100 text-emerald-800'
                    : 'border-emerald-400/40 bg-emerald-400/20 text-emerald-300')
                : (tema === 'light'
                    ? 'border-amber-600/35 bg-amber-100 text-amber-900'
                    : 'border-amber-400/40 bg-amber-400/15 text-amber-300')
            }`}
          >
            {reytingOchiq ? 'Ochiq' : 'Qulflangan'}
          </button>
        </div>
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-[var(--ilova-border)] bg-[var(--ilova-surface-2)] px-3.5 py-2.5 text-xs">
          <div className="min-w-0">
            <div className="font-bold">Tashqi profil kartasi</div>
            <div className="text-[11px] text-[var(--ilova-muted)]">
              {!reytingOchiq
                ? 'Reyting qulflangani uchun karta ham yashirin'
                : tashqiProfilOchiq
                  ? 'Ochiq · Reytingda bosilganda yutuqlaringiz ko‘rinadi'
                  : 'Qulflangan · Begonalar kartangizni ocha olmaydi'}
            </div>
          </div>
          <button
            type="button"
            disabled={maxfiylikSaqlanmoqda || !reytingOchiq}
            aria-pressed={reytingOchiq && tashqiProfilOchiq}
            onClick={() => maxfiylikAlmashtir('profil', !tashqiProfilOchiq)}
            className={`min-h-10 shrink-0 rounded-xl px-3 text-xs font-extrabold border transition ${
              !reytingOchiq
                ? (tema === 'light'
                    ? 'border-slate-300 bg-slate-100 text-slate-500 opacity-70 cursor-not-allowed'
                    : 'border-white/15 bg-white/5 text-slate-400 opacity-70 cursor-not-allowed')
                : tashqiProfilOchiq
                  ? (tema === 'light'
                      ? 'border-emerald-600/35 bg-emerald-100 text-emerald-800'
                      : 'border-emerald-400/40 bg-emerald-400/20 text-emerald-300')
                  : (tema === 'light'
                      ? 'border-amber-600/35 bg-amber-100 text-amber-900'
                      : 'border-amber-400/40 bg-amber-400/15 text-amber-300')
            }`}
          >
            {!reytingOchiq ? 'Yashirin' : tashqiProfilOchiq ? 'Ochiq' : 'Qulflangan'}
          </button>
        </div>
      </section>

      <IlovaProfilPushSozlama
        tema={tema}
        maqsadKurs={maqsadKurs}
        onTemaTanla={onTemaTanla}
        onMoslashOch={onMoslashOch}
        onElonlarOch={onElonlarOch}
        onYangila={onYangila}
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
        tema={tema}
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
