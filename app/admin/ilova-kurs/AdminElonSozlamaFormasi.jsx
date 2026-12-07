'use client'

import { AdminPanel } from '@/components/admin/AdminUI'

export default function AdminElonSozlamaFormasi({
  adminHuquq,
  reklamaForma,
  setReklamaForma,
  postAmal,
  yuborilmoqda,
}) {
  return (
    <AdminPanel>
      <h2 className="text-base font-bold text-[var(--v3-matn)] mb-1">
        A&apos;zo bo‘lmaganlar uchun Reklama va Obuna sozlamalari
      </h2>
      <p className="text-xs text-[var(--v3-xira)] mb-4">
        Kursga ulanmagan foydalanuvchi /ilova/kurs ga kirganda ushbu ma&apos;lumotlar ko‘rsatiladi.
      </p>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          const pay = {
            turi: 'sozlama_saqla',
            reklamaSarlavha: reklamaForma.reklamaSarlavha,
            reklamaMatn: reklamaForma.reklamaMatn,
            afzalliklar: reklamaForma.afzalliklarMatn.split('\n').filter(Boolean),
            tgAloqaUrl: reklamaForma.tgAloqaUrl,
            tgAloqaMatn: reklamaForma.tgAloqaMatn,
            sinovKun: Number(reklamaForma.sinovKun) || 3,
            sinovDarsSoni: Number(reklamaForma.sinovDarsSoni) || 3,
          }
          if (adminHuquq?.pul) {
            pay.tolovKartaRaqam = reklamaForma.tolovKartaRaqam
            pay.tolovKartaEgasi = reklamaForma.tolovKartaEgasi
            pay.tolovIzoh = reklamaForma.tolovIzoh
          }
          postAmal(pay, 'Sozlamalar saqlandi')
        }}
        className="space-y-3 max-w-2xl"
      >
        <div>
          <label className="block text-xs font-semibold text-[var(--v3-xira)] mb-1">Sarlavha</label>
          <input
            type="text"
            value={reklamaForma.reklamaSarlavha}
            onChange={(e) => setReklamaForma((p) => ({ ...p, reklamaSarlavha: e.target.value }))}
            className="v3-kirish w-full text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-[var(--v3-xira)] mb-1">Tavsif</label>
          <textarea
            rows={3}
            value={reklamaForma.reklamaMatn}
            onChange={(e) => setReklamaForma((p) => ({ ...p, reklamaMatn: e.target.value }))}
            className="v3-kirish w-full text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-[var(--v3-xira)] mb-1">
            Afzalliklar (har qator bitta punkt)
          </label>
          <textarea
            rows={4}
            value={reklamaForma.afzalliklarMatn}
            onChange={(e) => setReklamaForma((p) => ({ ...p, afzalliklarMatn: e.target.value }))}
            className="v3-kirish w-full text-sm"
          />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-[var(--v3-xira)] mb-1">Admin Telegram / Aloqa havolasi</label>
            <input
              type="url"
              value={reklamaForma.tgAloqaUrl}
              onChange={(e) => setReklamaForma((p) => ({ ...p, tgAloqaUrl: e.target.value }))}
              placeholder="https://t.me/..."
              className="v3-kirish w-full text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[var(--v3-xira)] mb-1">Tugma matni</label>
            <input
              type="text"
              value={reklamaForma.tgAloqaMatn}
              onChange={(e) => setReklamaForma((p) => ({ ...p, tgAloqaMatn: e.target.value }))}
              className="v3-kirish w-full text-sm"
            />
          </div>
        </div>

        <div className="pt-3 border-t border-[var(--v3-chiziq)] space-y-3">
          <div className="text-xs font-bold text-cyan-300">
            {adminHuquq?.pul ? 'Karta orqali to‘lov va sinov muddati' : 'Sinov muddati sozlamalari'}
          </div>
          {adminHuquq?.pul && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[var(--v3-xira)] mb-1">Qabul qiluvchi karta raqami</label>
                <input
                  type="text"
                  value={reklamaForma.tolovKartaRaqam}
                  onChange={(e) => setReklamaForma((p) => ({ ...p, tolovKartaRaqam: e.target.value }))}
                  placeholder="8600 0000 0000 0000"
                  className="v3-kirish w-full text-sm font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[var(--v3-xira)] mb-1">Karta egasi</label>
                <input
                  type="text"
                  value={reklamaForma.tolovKartaEgasi}
                  onChange={(e) => setReklamaForma((p) => ({ ...p, tolovKartaEgasi: e.target.value }))}
                  placeholder="Ism Familiya"
                  className="v3-kirish w-full text-sm"
                />
              </div>
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[var(--v3-xira)] mb-1">Sinov muddati (kun)</label>
              <input
                type="number"
                min={1}
                max={30}
                value={reklamaForma.sinovKun}
                onChange={(e) => setReklamaForma((p) => ({ ...p, sinovKun: e.target.value }))}
                className="v3-kirish w-full text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[var(--v3-xira)] mb-1">Sinov darslari (1..N)</label>
              <input
                type="number"
                min={1}
                max={20}
                value={reklamaForma.sinovDarsSoni}
                onChange={(e) => setReklamaForma((p) => ({ ...p, sinovDarsSoni: e.target.value }))}
                className="v3-kirish w-full text-sm"
              />
            </div>
            {adminHuquq?.pul && (
              <div>
                <label className="block text-xs font-semibold text-[var(--v3-xira)] mb-1">To‘lov izohi</label>
                <input
                  type="text"
                  value={reklamaForma.tolovIzoh}
                  onChange={(e) => setReklamaForma((p) => ({ ...p, tolovIzoh: e.target.value }))}
                  placeholder="Chek skrinshotini yuklang..."
                  className="v3-kirish w-full text-sm"
                />
              </div>
            )}
          </div>
        </div>

        <button type="submit" disabled={yuborilmoqda} className="v3-tugma v3-tugma-asosiy text-xs py-2.5 px-5 disabled:opacity-50">
          {yuborilmoqda ? 'Saqlanmoqda...' : 'Saqlash'}
        </button>
      </form>
    </AdminPanel>
  )
}
