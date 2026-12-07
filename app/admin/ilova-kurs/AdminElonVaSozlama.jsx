'use client'

import { useState } from 'react'
import toast from 'react-hot-toast'
import { AdminBadge, AdminEmpty, AdminModal, AdminPanel } from '@/components/admin/AdminUI'
import Ikon from '@/components/Ikon'
import { sanaVaqt } from '@/lib/sana'
import AdminElonSozlamaFormasi from './AdminElonSozlamaFormasi'

export default function AdminElonVaSozlama({
  rejim, // 'elonlar' | 'sozlama'
  kurslar = [],
  elonlar = [],
  adminHuquq = {},
  reklamaForma,
  setReklamaForma,
  faylYuklash,
  postAmal,
  yuborilmoqda,
  elonOquvchilar,
  setElonOquvchilar,
  elonOqilganlarniOch,
  onOchirTasdiq,
}) {
  const [elonModal, setElonModal] = useState(false)
  const [faylYuklanmoqda, setFaylYuklanmoqda] = useState(false)
  const [elonForma, setElonForma] = useState({
    id: null,
    kursId: '',
    sarlavha: '',
    matn: '',
    turiElon: 'elon',
    rasmUrl: '',
    faylUrl: '',
    faylNomi: '',
    havola: '',
    havolaMatn: '',
    pin: false,
  })

  if (rejim === 'sozlama') {
    return (
      <AdminElonSozlamaFormasi
        adminHuquq={adminHuquq}
        reklamaForma={reklamaForma}
        setReklamaForma={setReklamaForma}
        postAmal={postAmal}
        yuborilmoqda={yuborilmoqda}
      />
    )
  }

  return (
    <>
      <AdminPanel>
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h2 className="text-base font-bold text-[var(--v3-matn)]">Axborot Markazi E&apos;lonlari</h2>
            <p className="text-xs text-[var(--v3-xira)]">
              Hammaga yoki alohida kursga matn, rasm, PDF va havola joylash + &quot;Tanishdim&quot; nazorati.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setElonForma({
                id: null,
                kursId: '',
                sarlavha: '',
                matn: '',
                turiElon: 'elon',
                rasmUrl: '',
                faylUrl: '',
                faylNomi: '',
                havola: '',
                havolaMatn: '',
                pin: false,
              })
              setElonModal(true)
            }}
            className="v3-tugma v3-tugma-asosiy text-xs py-2 px-4"
          >
            <Ikon nom="qosh" olcham={14} />
            Yangi e&apos;lon
          </button>
        </div>

        {elonlar.length === 0 ? (
          <AdminEmpty ikon="elon" title="E'lonlar yo‘q" description="Kurs a'zolari uchun birinchi xabarni joylang." />
        ) : (
          <div className="space-y-2.5">
            {elonlar.map((el) => (
              <div
                key={el.id}
                className="rounded-xl border border-[var(--v3-chiziq)] bg-[var(--v3-yuza)] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    {el.pin && <AdminBadge tone="primary">PIN</AdminBadge>}
                    <AdminBadge tone="info">{el.kurs?.nomi || 'Hammaga'}</AdminBadge>
                    <span className="font-bold text-sm text-[var(--v3-matn)]">{el.sarlavha}</span>
                  </div>
                  <p className="text-xs text-[var(--v3-xira)] line-clamp-2">{el.matn}</p>
                  <div className="text-xs text-[var(--v3-xira)]">
                    {sanaVaqt(el.createdAt)} · {el._count?.tasdiqlar || 0} kishi &quot;Tanishdim&quot; bosgan
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {adminHuquq?.foydalanuvchilar !== false && (
                    <button type="button" onClick={() => elonOqilganlarniOch(el.id)} className="v3-tugma text-xs py-1.5 px-3">
                      Ko‘rganlar ({el._count?.tasdiqlar || 0})
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setElonForma({
                        id: el.id,
                        kursId: el.kursId || '',
                        sarlavha: el.sarlavha,
                        matn: el.matn,
                        turiElon: el.turi || 'elon',
                        rasmUrl: el.rasmUrl || '',
                        faylUrl: el.faylUrl || '',
                        faylNomi: el.faylNomi || '',
                        havola: el.havola || '',
                        havolaMatn: el.havolaMatn || '',
                        pin: el.pin,
                      })
                      setElonModal(true)
                    }}
                    className="v3-tugma text-xs py-1.5 px-3"
                  >
                    Tahrir
                  </button>
                  <button
                    type="button"
                    disabled={yuborilmoqda}
                    onClick={() =>
                      onOchirTasdiq({
                        sarlavha: `"${el.sarlavha}" e’lonini o‘chirasizmi?`,
                        bajarish: () => postAmal({ turi: 'elon_ochir', id: el.id }, "E'lon o‘chirildi"),
                      })
                    }
                    className="v3-tugma text-xs py-1.5 px-3 text-rose-300 disabled:opacity-40"
                  >
                    O‘chirish
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </AdminPanel>

      <AdminModal
        open={elonModal}
        onClose={() => setElonModal(false)}
        title={elonForma.id ? "E'lonni tahrirlash" : "Yangi e'lon yaratish"}
        ikon="elon"
        maxWidth="max-w-xl"
      >
        <form
          onSubmit={async (e) => {
            e.preventDefault()
            const ok = await postAmal({ turi: 'elon_saqla', ...elonForma }, "E'lon saqlandi")
            if (ok) setElonModal(false)
          }}
          className="space-y-3"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[var(--v3-xira)] mb-1">Kimga</label>
              <select
                value={elonForma.kursId}
                onChange={(e) => setElonForma((p) => ({ ...p, kursId: e.target.value }))}
                className="v3-kirish w-full text-sm"
              >
                <option value="">Hammaga (barcha kurslar)</option>
                {kurslar.map((k) => (
                  <option key={k.id} value={k.id}>{k.nomi}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[var(--v3-xira)] mb-1">Turi</label>
              <select
                value={elonForma.turiElon}
                onChange={(e) => setElonForma((p) => ({ ...p, turiElon: e.target.value }))}
                className="v3-kirish w-full text-sm"
              >
                <option value="elon">E&apos;lon</option>
                <option value="dars">Dars jadvali / Zoom</option>
                <option value="material">PDF / Material</option>
                <option value="ogohlantirish">Muhim ogohlantirish</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[var(--v3-xira)] mb-1">Sarlavha *</label>
            <input
              type="text"
              required
              value={elonForma.sarlavha}
              onChange={(e) => setElonForma((p) => ({ ...p, sarlavha: e.target.value }))}
              className="v3-kirish w-full text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[var(--v3-xira)] mb-1">Matn *</label>
            <textarea
              rows={4}
              required
              value={elonForma.matn}
              onChange={(e) => setElonForma((p) => ({ ...p, matn: e.target.value }))}
              className="v3-kirish w-full text-sm"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[var(--v3-xira)] mb-1">Rasm yuklash</label>
              <input
                type="file"
                accept="image/*"
                disabled={faylYuklanmoqda}
                onChange={async (e) => {
                  const fayl = e.target.files?.[0]
                  if (!fayl) return
                  setFaylYuklanmoqda(true)
                  try {
                    const res = await faylYuklash(fayl)
                    setElonForma((p) => ({ ...p, rasmUrl: res.url }))
                    toast.success('Rasm yuklandi')
                  } catch (err) {
                    toast.error(err.message)
                  } finally {
                    setFaylYuklanmoqda(false)
                  }
                }}
                className="text-xs text-[var(--v3-xira)]"
              />
              {elonForma.rasmUrl && (
                <div className="flex items-center gap-2 text-xs text-emerald-300 mt-1">
                  <span className="truncate flex-1">{elonForma.rasmUrl}</span>
                  <button
                    type="button"
                    onClick={() => setElonForma((p) => ({ ...p, rasmUrl: '' }))}
                    className="text-rose-300 hover:underline shrink-0"
                  >
                    O‘chirish ×
                  </button>
                </div>
              )}
            </div>
            <div>
              <label className="block text-xs font-semibold text-[var(--v3-xira)] mb-1">PDF fayl yuklash</label>
              <input
                type="file"
                accept="application/pdf"
                disabled={faylYuklanmoqda}
                onChange={async (e) => {
                  const fayl = e.target.files?.[0]
                  if (!fayl) return
                  setFaylYuklanmoqda(true)
                  try {
                    const res = await faylYuklash(fayl)
                    setElonForma((p) => ({ ...p, faylUrl: res.url, faylNomi: res.nomi }))
                    toast.success('PDF yuklandi')
                  } catch (err) {
                    toast.error(err.message)
                  } finally {
                    setFaylYuklanmoqda(false)
                  }
                }}
                className="text-xs text-[var(--v3-xira)]"
              />
              {(elonForma.faylUrl || elonForma.faylNomi) && (
                <div className="flex items-center gap-2 text-xs text-emerald-300 mt-1">
                  <span className="truncate flex-1">{elonForma.faylNomi || elonForma.faylUrl}</span>
                  <button
                    type="button"
                    onClick={() => setElonForma((p) => ({ ...p, faylUrl: '', faylNomi: '' }))}
                    className="text-rose-300 hover:underline shrink-0"
                  >
                    O‘chirish ×
                  </button>
                </div>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[var(--v3-xira)] mb-1">Havola URL</label>
              <input
                type="url"
                value={elonForma.havola}
                onChange={(e) => setElonForma((p) => ({ ...p, havola: e.target.value }))}
                placeholder="Havola (Zoom / YouTube / Telegram)"
                className="v3-kirish w-full text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[var(--v3-xira)] mb-1">Havola tugma matni</label>
              <input
                type="text"
                value={elonForma.havolaMatn}
                onChange={(e) => setElonForma((p) => ({ ...p, havolaMatn: e.target.value }))}
                placeholder="Havola tugma matni (masalan: Darsga kirish)"
                className="v3-kirish w-full text-xs"
              />
            </div>
          </div>

          <label className="inline-flex items-center gap-2 text-xs text-[var(--v3-xira)]">
            <input
              type="checkbox"
              checked={elonForma.pin}
              onChange={(e) => setElonForma((p) => ({ ...p, pin: e.target.checked }))}
            />
            Yuqoriga qadash (PIN)
          </label>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setElonModal(false)} className="v3-tugma text-xs py-2 px-4">
              Bekor
            </button>
            <button
              type="submit"
              disabled={yuborilmoqda || faylYuklanmoqda}
              className="v3-tugma v3-tugma-asosiy text-xs py-2 px-4 disabled:opacity-50"
            >
              {yuborilmoqda ? 'Saqlanmoqda...' : 'Joylashtirish'}
            </button>
          </div>
        </form>
      </AdminModal>

      <AdminModal
        open={Boolean(elonOquvchilar)}
        onClose={() => setElonOquvchilar(null)}
        title={elonOquvchilar?.elon?.sarlavha || 'E’lon nazorati'}
        subtitle={elonOquvchilar?.elon?.kursNomi}
        ikon="tasdiq"
      >
        {elonOquvchilar && (
          <div className="space-y-4 text-xs">
            <div>
              <div className="font-bold text-emerald-300 mb-1.5">
                Tanishganlar ({elonOquvchilar.tasdiqlar?.length || 0})
              </div>
              <div className="max-h-40 overflow-y-auto space-y-1">
                {elonOquvchilar.tasdiqlar?.map((t) => (
                  <div key={t.id} className="flex justify-between py-1 border-b border-[var(--v3-chiziq)]">
                    <span className="text-[var(--v3-matn)]">{t.user?.fullName || t.user?.username}</span>
                    <span className="text-[var(--v3-xira)]">{sanaVaqt(t.tanishdiAt)}</span>
                  </div>
                ))}
              </div>
            </div>
            <div>
              <div className="font-bold text-amber-300 mb-1.5">
                Hali ko‘rmaganlar ({elonOquvchilar.kormaganlar?.length || 0})
              </div>
              <div className="max-h-40 overflow-y-auto space-y-1 text-[var(--v3-xira)]">
                {elonOquvchilar.kormaganlar?.map((u) => (
                  <div key={u.id} className="py-1 border-b border-[var(--v3-chiziq)]">
                    {u.fullName || u.username} (@{u.username})
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </AdminModal>
    </>
  )
}
