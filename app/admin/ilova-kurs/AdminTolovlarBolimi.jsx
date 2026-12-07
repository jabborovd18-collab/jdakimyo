'use client'

import { useState } from 'react'
import { AdminBadge, AdminEmpty, AdminModal, AdminPanel } from '@/components/admin/AdminUI'
import { sanaVaqt } from '@/lib/sana'

export default function AdminTolovlarBolimi({ tolovlar, amalJarayon, yukla, tolovQaror }) {
  const [radModal, setRadModal] = useState(null)
  const [tasdiqModal, setTasdiqModal] = useState(null)
  const [radIzoh, setRadIzoh] = useState('')

  return (
    <AdminPanel>
      <div className="flex items-center justify-between gap-2 mb-4">
        <div>
          <h2 className="text-base font-bold text-[var(--v3-matn)]">Karta to‘lovlari va Cheklar</h2>
          <p className="text-xs text-[var(--v3-xira)]">
            O‘quvchilar yuklagan cheklar Telegram botingizga ham keladi; shu yerdan ham tasdiqlashingiz mumkin.
          </p>
        </div>
        <button type="button" onClick={yukla} disabled={amalJarayon} className="v3-tugma text-xs py-1.5 px-3 disabled:opacity-40">
          Yangilash
        </button>
      </div>

      {tolovlar.length === 0 ? (
        <AdminEmpty ikon="tanga" title="Hali to‘lovlar yo‘q" description="O‘quvchilar chek yuklagach shu yerda ko‘rinadi." />
      ) : (
        <div className="space-y-3">
          {tolovlar.map((t) => {
            const tahlil = t.aiTahlil && typeof t.aiTahlil === 'object' ? t.aiTahlil : null
            return (
              <div
                key={t.id}
                className="rounded-xl border border-[var(--v3-chiziq)] bg-[var(--v3-yuza)] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-sm text-[var(--v3-matn)]">
                      {t.user?.fullName || t.user?.username} (@{t.user?.username})
                    </span>
                    <AdminBadge tone={t.holat === 'tasdiqlandi' ? 'success' : t.holat === 'kutilmoqda' ? 'warning' : 'danger'}>
                      {t.holat}
                    </AdminBadge>
                  </div>
                  <div className="text-xs text-[var(--v3-xira)]">
                    {t.kurs?.nomi} · Noyob summa:{' '}
                    <strong className="text-cyan-300">{Number(t.noyobSumma).toLocaleString('uz-UZ')} so‘m</strong>{' '}
                    · <span className="font-mono">{t.tranzaksiyaId}</span> · {sanaVaqt(t.createdAt)}
                  </div>
                  {tahlil && (
                    <div className="text-xs text-amber-200">
                      Chek tahlili: {tahlil.aniqlanganSumma ? `${Number(tahlil.aniqlanganSumma).toLocaleString('uz-UZ')} so‘m` : 'o‘qilmadi'}{' '}
                      {tahlil.summaMos ? '✓ mos' : '⚠ tekshiring'} {tahlil.qisqaIzoh ? `— ${tahlil.qisqaIzoh}` : ''}
                    </div>
                  )}
                  {t.chekRasmUrl && (
                    <a href={t.chekRasmUrl} target="_blank" rel="noopener noreferrer" className="inline-block text-xs text-cyan-300 underline">
                      Chek rasmini ko‘rish ↗
                    </a>
                  )}
                </div>

                {t.holat === 'kutilmoqda' && (
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={amalJarayon}
                      onClick={() => setTasdiqModal(t)}
                      className="v3-tugma v3-tugma-asosiy text-xs py-1.5 px-3 disabled:opacity-40"
                    >
                      Tasdiqlash
                    </button>
                    <button
                      type="button"
                      disabled={amalJarayon}
                      onClick={() => {
                        setRadIzoh('')
                        setRadModal({ tolovId: t.id, nom: t.user?.fullName || t.user?.username || '' })
                      }}
                      className="v3-tugma text-xs py-1.5 px-3 text-rose-300 border-rose-500/40 disabled:opacity-40"
                    >
                      Rad
                    </button>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}

      <AdminModal open={Boolean(tasdiqModal)} onClose={() => setTasdiqModal(null)} title="To‘lovni tasdiqlash" maxWidth="max-w-sm">
        {tasdiqModal && (
          <div className="space-y-4 text-xs">
            <p className="text-[var(--v3-matn-2)]">
              <strong className="text-[var(--v3-matn)]">{tasdiqModal.user?.fullName || tasdiqModal.user?.username}</strong> uchun{' '}
              <strong>{Number(tasdiqModal.noyobSumma).toLocaleString('uz-UZ')} so‘m</strong> to‘lovni tasdiqlab obunani ochasizmi?
            </p>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setTasdiqModal(null)} className="v3-tugma text-xs py-1.5 px-3">Bekor</button>
              <button
                type="button"
                disabled={amalJarayon}
                onClick={async () => {
                  const id = tasdiqModal.id
                  setTasdiqModal(null)
                  await tolovQaror(id, 'tasdiqlash')
                }}
                className="v3-tugma v3-tugma-asosiy text-xs py-1.5 px-3 disabled:opacity-40"
              >
                Ha, tasdiqlash
              </button>
            </div>
          </div>
        )}
      </AdminModal>

      <AdminModal open={Boolean(radModal)} onClose={() => setRadModal(null)} title={radModal ? `To‘lovni rad etish (${radModal.nom})` : 'To‘lovni rad etish'} maxWidth="max-w-md">
        <div className="space-y-3">
          <label className="block text-xs font-semibold text-[var(--v3-xira)]">Rad etish sababi (o‘quvchiga yuboriladi)</label>
          <textarea
            rows={3}
            value={radIzoh}
            onChange={(e) => setRadIzoh(e.target.value)}
            placeholder="Masalan: chek summasi mos kelmadi..."
            className="v3-kirish w-full text-xs"
          />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setRadModal(null)} className="v3-tugma text-xs py-1.5 px-3">Bekor</button>
            <button
              type="button"
              disabled={amalJarayon}
              onClick={async () => {
                const ok = await tolovQaror(radModal.tolovId, 'rad', radIzoh)
                if (ok) {
                  setRadModal(null)
                  setRadIzoh('')
                }
              }}
              className="v3-tugma text-xs py-1.5 px-3 bg-rose-500/20 text-rose-200 border-rose-500/40 disabled:opacity-40"
            >
              Rad etishni tasdiqlash
            </button>
          </div>
        </div>
      </AdminModal>
    </AdminPanel>
  )
}
