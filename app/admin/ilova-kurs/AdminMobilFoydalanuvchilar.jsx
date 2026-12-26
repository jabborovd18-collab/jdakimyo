'use client'

import { useCallback, useEffect, useState } from 'react'
import { AdminBadge, AdminLoading, AdminStatCard } from '@/components/admin/AdminUI'
import Ikon from '@/components/Ikon'

const FILTRLAR = [
  { id: 'barchasi', label: 'Barchasi' },
  { id: 'mobil_jami', label: 'Mobil jami' },
  { id: 'android_app', label: 'Android ilova' },
  { id: 'android_pwa', label: 'Android PWA' },
  { id: 'ios_pwa', label: 'iOS PWA' },
  { id: 'mobile_web', label: 'Mobil brauzer' },
  { id: 'desktop_web', label: 'Kompyuter' },
  { id: 'push', label: 'Push faol' },
  { id: 'qr', label: 'QR orqali' },
]

function sanaFormat(v) {
  if (!v) return '—'
  try {
    return new Date(v).toLocaleString('uz-UZ', {
      timeZone: 'Asia/Tashkent',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    })
  } catch {
    return '—'
  }
}

export default function AdminMobilFoydalanuvchilar() {
  const [platforma, setPlatforma] = useState('barchasi')
  const [q, setQ] = useState('')
  const [page, setPage] = useState(1)
  const [data, setData] = useState(null)
  const [yuklanmoqda, setYuklanmoqda] = useState(true)
  const [xato, setXato] = useState('')

  const yukla = useCallback(async () => {
    setYuklanmoqda(true)
    setXato('')
    try {
      const sp = new URLSearchParams({
        platforma,
        page: String(page),
        size: '25',
        ...(q.trim() ? { q: q.trim() } : {}),
      })
      const res = await fetch(`/api/admin/ilova-kurs/qurilmalar?${sp}`, { cache: 'no-store' })
      const d = await res.json()
      if (!res.ok) throw new Error(d.error || 'Ma’lumot olinmadi')
      setData(d)
    } catch (e) {
      setXato(e.message || 'Xatolik yuz berdi')
    } finally {
      setYuklanmoqda(false)
    }
  }, [platforma, page, q])

  useEffect(() => {
    const t = setTimeout(yukla, q ? 280 : 0)
    return () => clearTimeout(t)
  }, [yukla, q])

  const stats = data?.stats || {}
  const rows = data?.rows || []

  return (
    <div className="space-y-4">
      {data && !data.qurilmaJadvalTayyor && (
        <div className="rounded-xl border border-amber-400/35 bg-amber-500/10 px-4 py-3 text-xs text-amber-100 leading-relaxed">
          <b>Eslatma:</b> <code>IlovaQurilma</code> jadvali bazada hali yaratilmagan (migratsiya kutilmoqda). Hozircha
          Push obunalari va QR/kirish kodlari asosida taxminiy ro‘yxat ko‘rsatilmoqda.
        </div>
      )}

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <AdminStatCard label="Android ilova" value={stats.android_app || 0} ikon="ilova" tone="success" />
        <AdminStatCard
          label="PWA (Android + iOS)"
          value={(stats.android_pwa || 0) + (stats.ios_pwa || 0)}
          sub={`Android: ${stats.android_pwa || 0} · iOS: ${stats.ios_pwa || 0}`}
          ikon="ilova"
          tone="info"
        />
        <AdminStatCard label="Push ulangan" value={stats.push || 0} ikon="qongiroq" tone="primary" />
        <AdminStatCard
          label="Jami mobil"
          value={stats.mobil_jami || 0}
          sub={`QR orqali: ${stats.qr || 0}`}
          ikon="odamlar"
          tone="accent"
        />
      </div>

      <div className="v3-karta p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1.5">
            {FILTRLAR.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => {
                  setPlatforma(f.id)
                  setPage(1)
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                  platforma === f.id
                    ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-100'
                    : 'bg-white/5 border-white/10 text-[var(--v3-xira)] hover:text-[var(--v3-matn)]'
                }`}
              >
                {f.label}
                {typeof stats[f.id] === 'number' && f.id !== 'barchasi' ? ` (${stats[f.id]})` : ''}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <input
              type="search"
              value={q}
              onChange={(e) => {
                setQ(e.target.value)
                setPage(1)
              }}
              placeholder="Ism, @username yoki qurilma..."
              className="v3-kiritish text-xs py-1.5 px-3 w-56"
            />
            <button type="button" onClick={yukla} className="v3-tugma text-xs py-1.5 px-3" title="Yangilash">
              <Ikon nom="yangilash" olcham={14} />
            </button>
          </div>
        </div>

        {xato && (
          <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
            {xato}
          </div>
        )}

        {yuklanmoqda && !data ? (
          <AdminLoading />
        ) : rows.length === 0 ? (
          <div className="py-10 text-center text-xs text-[var(--v3-xira)]">
            Tanlangan filtr bo‘yicha foydalanuvchi topilmadi.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-white/10 text-left text-[var(--v3-xira)]">
                  <th className="py-2 pr-3 font-medium">Foydalanuvchi</th>
                  <th className="py-2 pr-3 font-medium">Platforma</th>
                  <th className="py-2 pr-3 font-medium">Qurilma</th>
                  <th className="py-2 pr-3 font-medium">Push / QR</th>
                  <th className="py-2 pr-3 font-medium">Kirish</th>
                  <th className="py-2 font-medium">Oxirgi faollik</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {rows.map((r) => (
                  <tr key={r.id} className="hover:bg-white/[0.03]">
                    <td className="py-2.5 pr-3">
                      <div className="font-semibold text-[var(--v3-matn)]">
                        {r.fullName || r.username}
                        {r.isBanned && <span className="ml-1.5 text-[10px] text-rose-300">(Bloklangan)</span>}
                      </div>
                      <div className="text-[11px] text-[var(--v3-xira)]">
                        @{r.username}
                        {r.telegramUsername ? ` · TG @${r.telegramUsername}` : ''}
                      </div>
                    </td>
                    <td className="py-2.5 pr-3">
                      <div className="flex flex-wrap gap-1">
                        {r.platformaYorliqlar?.length > 0 ? (
                          r.platformaYorliqlar.map((p) => (
                            <AdminBadge key={p} tone={p.includes('Android') || p.includes('iOS') ? 'success' : 'info'}>
                              {p}
                            </AdminBadge>
                          ))
                        ) : (
                          <span className="text-[var(--v3-xira)]">Aniqlanmagan</span>
                        )}
                      </div>
                    </td>
                    <td className="py-2.5 pr-3 text-[var(--v3-xira)]">
                      {r.qurilmalar?.length ? r.qurilmalar.join(', ') : '—'}
                    </td>
                    <td className="py-2.5 pr-3">
                      <div className="flex gap-1.5">
                        {r.pushFaol && <AdminBadge tone="primary">Push</AdminBadge>}
                        {r.qrKirish && <AdminBadge tone="accent">QR</AdminBadge>}
                        {!r.pushFaol && !r.qrKirish && <span className="text-[var(--v3-xira)]">—</span>}
                      </div>
                    </td>
                    <td className="py-2.5 pr-3 text-[var(--v3-matn)]">{r.kirishSoni || '—'}</td>
                    <td className="py-2.5 text-[var(--v3-xira)] whitespace-nowrap">{sanaFormat(r.oxirgiKirishAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {data && data.pages > 1 && (
          <div className="flex items-center justify-between pt-2 text-xs text-[var(--v3-xira)]">
            <span>
              Jami: {data.total} ta · Sahifa {data.page} / {data.pages}
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="v3-tugma text-xs py-1 px-2.5 disabled:opacity-40"
              >
                Oldingi
              </button>
              <button
                type="button"
                disabled={page >= data.pages}
                onClick={() => setPage((p) => Math.min(data.pages, p + 1))}
                className="v3-tugma text-xs py-1 px-2.5 disabled:opacity-40"
              >
                Keyingi
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
