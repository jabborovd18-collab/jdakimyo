'use client'

import { useState } from 'react'
import toast from 'react-hot-toast'
import { AdminBadge, AdminEmpty, AdminPanel } from '@/components/admin/AdminUI'
import Ikon from '@/components/Ikon'

export default function AdminVideolarBolimi({
  kurslar = [],
  videoMalumot = { videolar: [], konfig: {} },
  videoKursFiltr,
  setVideoKursFiltr,
  yukla,
  onYangiVideo,
  onTahrirVideo,
  onOchirTasdiq,
}) {
  const [ishlamoqda, setIshlamoqda] = useState(false)
  const barchaVideolar = videoMalumot?.videolar || []
  const konfig = videoMalumot?.konfig || {}
  const filtrVideolar = videoKursFiltr ? barchaVideolar.filter((v) => v.kursId === videoKursFiltr) : barchaVideolar
  const yashirinVidSoni = filtrVideolar.filter((v) => v.holat === 'qoralama').length

  const videoPostAmal = async (body, xabar) => {
    setIshlamoqda(true)
    try {
      const res = await fetch('/api/admin/ilova-kurs/video', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      const d = await res.json().catch(() => ({}))
      if (!res.ok) {
        toast.error(d.error || 'Xatolik')
        return
      }
      if (xabar) toast.success(xabar)
      await yukla()
    } finally {
      setIshlamoqda(false)
    }
  }

  return (
    <AdminPanel>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div>
          <h2 className="text-base font-bold text-[var(--v3-matn)]">Dars va Masala Usuli Videolari</h2>
          <p className="text-xs text-[var(--v3-xira)]">
            Cloudflare R2 shaxsiy oqim va Google Drive arxiv videolari boshqaruvi.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {kurslar.length > 0 && (
            <select
              value={videoKursFiltr}
              onChange={(e) => setVideoKursFiltr(e.target.value)}
              aria-label="Videolarni kurs bo‘yicha filtrlash"
              className="v3-kirish text-xs py-1.5 px-2.5"
            >
              <option value="">Barcha kurslar</option>
              {kurslar.map((k) => (
                <option key={k.id} value={k.id}>{k.nomi}</option>
              ))}
            </select>
          )}
          {filtrVideolar.length > 0 && yashirinVidSoni > 0 && (
            <button
              type="button"
              disabled={ishlamoqda}
              onClick={() =>
                onOchirTasdiq({
                  sarlavha: `Tanlangan ${filtrVideolar.length} ta videoni barcha a’zolarga ko‘rsatasizmi?`,
                  tugma: 'Ha, ko‘rsatish',
                  bajarish: () =>
                    videoPostAmal(
                      { amal: 'ommaviy_holat', kursId: videoKursFiltr || null, holat: 'faol' },
                      'Tanlangan videolar foydalanuvchilarga ko‘rsatildi',
                    ),
                })
              }
              className="v3-tugma text-xs py-2 px-3 bg-emerald-600/20 border-emerald-500/40 text-emerald-200 disabled:opacity-40"
            >
              Barchasini ko‘rsatish ({filtrVideolar.length})
            </button>
          )}
          <button
            type="button"
            disabled={kurslar.length === 0}
            onClick={onYangiVideo}
            className="v3-tugma v3-tugma-asosiy text-xs py-2 px-4 disabled:opacity-40"
          >
            <Ikon nom="qosh" olcham={14} />
            Yangi video
          </button>
        </div>
      </div>

      <div className="rounded-xl border border-[var(--v3-chiziq)] bg-black/20 p-3 mb-4 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <AdminBadge tone={konfig.r2Tayyor ? 'success' : 'warning'}>
            Cloudflare R2: {konfig.r2Tayyor ? `Ulangan (${konfig.r2Bucket})` : 'Kalit kutilmoqda'}
          </AdminBadge>
          <AdminBadge tone={konfig.driveTayyor ? 'success' : 'neutral'}>
            Google Drive API: {konfig.driveTayyor ? 'Ulangan' : 'Ixtiyoriy havola rejimi'}
          </AdminBadge>
        </div>
        {!konfig.r2Tayyor && (
          <span className="text-xs text-[var(--v3-xira)]">
            R2 uchun <code>R2_ACCOUNT_ID</code>, <code>R2_ACCESS_KEY_ID</code>, <code>R2_SECRET_ACCESS_KEY</code>, <code>R2_BUCKET</code> ni kiriting.
          </span>
        )}
      </div>

      {filtrVideolar.length === 0 ? (
        <AdminEmpty
          ikon="video"
          title="Hali videolar yuklanmagan"
          description="Masala usullari yoki dars videolarini R2 yoki Google Drive orqali qo‘shing."
        />
      ) : (
        <div className="space-y-2.5">
          {filtrVideolar.map((v) => {
            const qoralama = v.holat === 'qoralama'
            const badgeTone = qoralama ? 'warning' : v.holat === 'faol' ? 'success' : 'danger'
            const badgeMatn = qoralama ? 'Yashirin (Qoralama)' : v.holat === 'faol' ? 'Ko‘rinmoqda (Ochiq)' : 'Yopilgan'
            return (
              <div
                key={v.id}
                className={`rounded-xl border p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                  qoralama ? 'border-amber-500/30 bg-amber-950/10' : 'border-[var(--v3-chiziq)] bg-[var(--v3-yuza)]'
                }`}
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-sm text-[var(--v3-matn)]">{v.nomi}</span>
                    <AdminBadge tone={badgeTone}>{badgeMatn}</AdminBadge>
                    <AdminBadge tone="info">{v.manbaTuri === 'r2' ? 'R2' : 'Drive'}</AdminBadge>
                    {v.majburiyKorish && <AdminBadge tone="accent">Majburiy</AdminBadge>}
                    <AdminBadge tone="neutral">{v.kurs?.nomi}</AdminBadge>
                  </div>
                  <div className="text-xs text-[var(--v3-xira)]">
                    {v.darsRaqam > 0 ? `${v.darsRaqam}-dars` : 'Umumiy'} ·{' '}
                    {v.turRaqami > 0 ? `${v.turRaqami}-usul (tur)` : v.bolim}
                    {v.davomiylikSoniya ? ` · ${Math.floor(v.davomiylikSoniya / 60)}:${String(v.davomiylikSoniya % 60).padStart(2, '0')}` : ''}
                    {v.hajmBayt ? ` · ${(v.hajmBayt / 1024 / 1024).toFixed(1)} MB` : ''}
                    {` · ${v._count?.korishlar || 0} ta tugatgan`}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={ishlamoqda}
                    onClick={() =>
                      videoPostAmal(
                        { amal: 'holat', id: v.id, holat: qoralama ? 'faol' : 'qoralama' },
                        qoralama ? 'Video ko‘rsatildi' : 'Video yashirildi',
                      )
                    }
                    className={`v3-tugma text-xs py-1.5 px-3 disabled:opacity-40 ${
                      qoralama
                        ? 'bg-emerald-600/25 border-emerald-500/50 text-emerald-200 font-bold'
                        : 'border-amber-500/35 text-amber-200'
                    }`}
                  >
                    {qoralama ? 'Ko‘rsatish' : 'Yashirish'}
                  </button>
                  {!qoralama && (
                    <button
                      type="button"
                      disabled={ishlamoqda}
                      onClick={() =>
                        videoPostAmal(
                          { amal: 'holat', id: v.id, holat: v.holat === 'faol' ? 'yopiq' : 'faol' },
                          'Video holati o‘zgartirildi',
                        )
                      }
                      className="v3-tugma text-xs py-1.5 px-3 disabled:opacity-40"
                    >
                      {v.holat === 'faol' ? 'Yopish' : 'Ochish'}
                    </button>
                  )}
                  <button type="button" onClick={() => onTahrirVideo(v)} className="v3-tugma text-xs py-1.5 px-3">
                    Tahrir
                  </button>
                  <button
                    type="button"
                    disabled={ishlamoqda}
                    onClick={() =>
                      onOchirTasdiq({
                        sarlavha: `"${v.nomi}" videosini o‘chirasizmi?`,
                        bajarish: () => videoPostAmal({ amal: 'ochir', id: v.id }, 'Video o‘chirildi'),
                      })
                    }
                    className="v3-tugma text-xs py-1.5 px-3 text-rose-300 disabled:opacity-40"
                  >
                    O‘chirish
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </AdminPanel>
  )
}
