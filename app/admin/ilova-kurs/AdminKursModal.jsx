'use client'

import { AdminModal } from '@/components/admin/AdminUI'

export default function AdminKursModal({
  open,
  onClose,
  kursForma,
  setKursForma,
  kurslar,
  adminHuquq,
  postAmal,
  yuborilmoqda,
}) {
  return (
    <AdminModal
      open={open}
      onClose={onClose}
      title={kursForma.id ? 'Kursni tahrirlash' : 'Yangi kurs yaratish'}
      ikon="kitob"
    >
      <form
        onSubmit={async (e) => {
          e.preventDefault()
          const pay = { ...kursForma }
          if (!adminHuquq?.pul) {
            delete pay.narxSom
            delete pay.obunaKun
          }
          const ok = await postAmal({ turi: 'kurs_saqla', ...pay }, 'Kurs saqlandi')
          if (ok) onClose()
        }}
        className="space-y-3"
      >
        <div>
          <label className="block text-xs font-semibold text-[var(--v3-xira)] mb-1">Kurs nomi *</label>
          <input
            type="text"
            required
            value={kursForma.nomi}
            onChange={(e) => setKursForma((p) => ({ ...p, nomi: e.target.value }))}
            placeholder="Masalan: Olimpiada 2026 yoki Kimyo 0 dan"
            className="v3-kirish w-full text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-[var(--v3-xira)] mb-1">Tavsif</label>
          <textarea
            rows={2}
            value={kursForma.tavsif}
            onChange={(e) => setKursForma((p) => ({ ...p, tavsif: e.target.value }))}
            className="v3-kirish w-full text-sm"
          />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-[var(--v3-xira)] mb-1">Ota bo‘lim (Daraxt)</label>
            <select
              value={kursForma.otaId}
              onChange={(e) => setKursForma((p) => ({ ...p, otaId: e.target.value }))}
              className="v3-kirish w-full text-xs"
            >
              <option value="">Asosiy ildiz (ota yo‘q)</option>
              {kurslar
                .filter((k) => k.id !== kursForma.id)
                .map((k) => (
                  <option key={k.id} value={k.id}>{k.nomi}</option>
                ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-[var(--v3-xira)] mb-1">Turkum turi</label>
            <select
              value={kursForma.turkumTuri}
              onChange={(e) => setKursForma((p) => ({ ...p, turkumTuri: e.target.value }))}
              className="v3-kirish w-full text-xs"
            >
              <option value="nazariy">Nazariy dars (chorak)</option>
              <option value="quiz">Quiz testlar</option>
              <option value="masala">Masala darslari</option>
              <option value="elementlar">Elementlar kimyosi</option>
              <option value="reaksiyalar">Kimyoviy reaksiyalar</option>
              <option value="audio">Audio kitoblar</option>
            </select>
          </div>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {adminHuquq?.pul && (
            <>
              <div>
                <label className="block text-xs text-[var(--v3-xira)] mb-1">Narx (so‘m)</label>
                <input
                  type="number"
                  min={0}
                  step={1000}
                  value={kursForma.narxSom}
                  onChange={(e) => setKursForma((p) => ({ ...p, narxSom: e.target.value }))}
                  className="v3-kirish w-full text-xs"
                />
              </div>
              <div>
                <label className="block text-xs text-[var(--v3-xira)] mb-1">Obuna (kun)</label>
                <input
                  type="number"
                  min={0}
                  value={kursForma.obunaKun}
                  onChange={(e) => setKursForma((p) => ({ ...p, obunaKun: e.target.value }))}
                  className="v3-kirish w-full text-xs"
                />
              </div>
            </>
          )}
          <div>
            <label className="block text-xs text-[var(--v3-xira)] mb-1">O‘tish (%)</label>
            <input
              type="number"
              min={50}
              max={100}
              value={kursForma.otishFoiz}
              onChange={(e) => setKursForma((p) => ({ ...p, otishFoiz: e.target.value }))}
              className="v3-kirish w-full text-xs"
            />
          </div>
          <div>
            <label className="block text-xs text-[var(--v3-xira)] mb-1">Quiz seriya (×)</label>
            <input
              type="number"
              min={1}
              max={10}
              value={kursForma.quizKetmaKetSoni}
              onChange={(e) => setKursForma((p) => ({ ...p, quizKetmaKetSoni: e.target.value }))}
              className="v3-kirish w-full text-xs"
            />
          </div>
        </div>
        <label className="inline-flex items-center gap-2 text-xs text-[var(--v3-xira)] mr-4">
          <input
            type="checkbox"
            checked={kursForma.ketmaKet}
            onChange={(e) => setKursForma((p) => ({ ...p, ketmaKet: e.target.checked }))}
          />
          Ketma-ket qulf (keyingi dars avvalgisi tugagach ochiladi)
        </label>
        <label className="inline-flex items-center gap-2 text-xs text-[var(--v3-xira)]">
          <input
            type="checkbox"
            checked={kursForma.faol}
            onChange={(e) => setKursForma((p) => ({ ...p, faol: e.target.checked }))}
          />
          Kurs faol (a&apos;zolarga ochiq)
        </label>
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className="v3-tugma text-xs py-2 px-4">
            Bekor
          </button>
          <button type="submit" disabled={yuborilmoqda} className="v3-tugma v3-tugma-asosiy text-xs py-2 px-4 disabled:opacity-50">
            {yuborilmoqda ? 'Saqlanmoqda...' : 'Saqlash'}
          </button>
        </div>
      </form>
    </AdminModal>
  )
}
