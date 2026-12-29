'use client'

import { signOut } from 'next-auth/react'
import { ilovaAsosiyManzil } from '@/lib/ilova-marshrut'
import { chiqishVaKeshTozala } from '@/lib/profil-kesh'
import { pushdanChiqish } from '@/lib/ilova-push-client'
import toast from 'react-hot-toast'
import Ikon from '@/components/Ikon'

export default function IlovaReklamaSahifa({ user, sozlama, faolKurslar = [], onYangila }) {
  const afzalliklar = Array.isArray(sozlama?.afzalliklar) && sozlama.afzalliklar.length > 0
    ? sozlama.afzalliklar
    : [
        'Mavzu testlaridan XP (sayt reytingiga ham qo‘shiladi)',
        'Birinchi urinishda kamida 60% bilan TOP-5 uchun bellashing',
        'Dars jadvali, PDF va tezkor xabarlar uchun yopiq Axborot markazi',
      ]

  const usernameNusxala = async () => {
    try {
      await navigator.clipboard.writeText(`@${user.username}`)
      toast.success(`@${user.username} nusxalandi`)
    } catch {
      toast.error('Nusxalab bo‘lmadi')
    }
  }

  return (
    <div className="relative z-10 mx-auto max-w-lg px-4 pt-6 pb-16 space-y-5">
      {/* Yuqori brend va status */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <img
            src="/ilova/kurs/icon-192.png?v=jda-original"
            alt="JDA Kimyo"
            className="h-10 w-10 rounded-xl border border-cyan-400/30"
          />
          <div>
            <div className="text-sm font-extrabold text-white">JDA Kimyo</div>
            <div className="text-xs text-slate-400">@{user?.username}</div>
          </div>
        </div>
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
                    k === 'jda_ilova_holat_cache_v1' ||
                    k === 'jda_ilova_reyting_cache_v1' ||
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
          className="min-h-[44px] rounded-xl border border-[var(--ilova-border)] bg-white/5 px-3.5 py-2 text-xs text-slate-300 hover:bg-white/10"
        >
          Chiqish
        </button>
      </div>

      {/* Asosiy reklama kartasi */}
      <div className="rounded-3xl border border-[var(--ilova-border)] bg-[var(--ilova-surface)] p-5 shadow-2xl space-y-4">
        <div className="inline-flex items-center gap-1.5 rounded-full border border-indigo-400/35 bg-indigo-500/15 px-3 py-1 text-xs font-bold text-indigo-200">
          <Ikon nom="uchqun" olcham={13} />
          Yopiq kurs ilovasi
        </div>
        <h1 className="text-2xl font-extrabold leading-tight text-white">
          {sozlama?.reklamaSarlavha || 'JDA Kimyo — Yopiq Kurs Ilovasi'}
        </h1>
        <p className="text-sm text-slate-300 leading-relaxed">
          {sozlama?.reklamaMatn}
        </p>

        <div className="space-y-2.5 pt-1">
          {afzalliklar.map((matn, idx) => (
            <div key={idx} className="flex items-start gap-2.5 text-xs text-slate-200">
              <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-cyan-500/20 text-cyan-300">
                <Ikon nom="belgi" olcham={12} />
              </span>
              <span className="leading-relaxed">{matn}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Mavjud kurslar preview */}
      {faolKurslar.length > 0 && (
        <div className="rounded-2xl border border-[var(--ilova-border)] bg-[var(--ilova-surface)] p-4 space-y-2.5">
          <div className="text-xs font-bold uppercase tracking-wider text-slate-400">
            Mavjud yo‘nalishlar
          </div>
          <div className="space-y-2">
            {faolKurslar.map((k) => (
              <div
                key={k.id}
                className="rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-2.5"
              >
                <div className="text-sm font-bold text-white">{k.nomi}</div>
                {k.tavsif && <div className="text-xs text-slate-400 mt-0.5">{k.tavsif}</div>}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Qo'shilish yo'riqnomasi */}
      <div className="rounded-2xl border border-amber-400/25 bg-amber-400/10 p-4 space-y-3">
        <div className="text-xs font-semibold text-amber-200 leading-relaxed">
          Siz hali birorta faol kurs guruhiga biriktirilmagansiz. Admin sizni guruhga qo‘shishi uchun
          quyidagi username ni yuboring:
        </div>
        <div className="flex items-center justify-between gap-2 rounded-xl border border-[var(--ilova-border)] bg-[var(--ilova-surface-2)] px-3.5 py-2.5">
          <span className="font-mono text-sm font-bold text-cyan-300">@{user?.username}</span>
          <button
            type="button"
            onClick={usernameNusxala}
            className="min-h-[44px] inline-flex items-center gap-1 rounded-lg bg-white/10 px-3 py-1.5 text-xs font-semibold text-white"
          >
            <Ikon nom="nusxa" olcham={13} />
            Nusxalash
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {sozlama?.tgAloqaUrl && /^(?:https?:\/\/|tg:\/\/)/i.test(sozlama.tgAloqaUrl) && (
            <a
              href={sozlama.tgAloqaUrl}
              target="_blank"
              rel="noreferrer"
              className="min-h-[44px] flex items-center justify-center gap-2 rounded-xl bg-[var(--ilova-accent)] py-3 px-4 text-xs font-bold text-slate-950 text-center"
            >
              <Ikon nom="telegram" olcham={16} />
              {sozlama?.tgAloqaMatn || "Kursga qo'shilish"}
            </a>
          )}
          <button
            type="button"
            onClick={onYangila}
            className="min-h-[44px] flex items-center justify-center gap-2 rounded-xl border border-[var(--ilova-border)] bg-white/10 py-3 px-4 text-xs font-bold text-white"
          >
            <Ikon nom="yangilash" olcham={15} />
            Holatni tekshirish
          </button>
        </div>
      </div>
    </div>
  )
}
