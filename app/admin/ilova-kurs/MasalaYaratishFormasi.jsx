'use client'

import { AdminBadge, AdminEmpty, AdminPanel } from '@/components/admin/AdminUI'

export function csvQatorBol(qator) {
  const chiqish = []
  let joriy = ''
  let qavsIchi = false
  for (let i = 0; i < qator.length; i += 1) {
    const ch = qator[i]
    if (ch === '"') {
      if (qavsIchi && qator[i + 1] === '"') {
        joriy += '"'
        i += 1
      } else {
        qavsIchi = !qavsIchi
      }
    } else if (ch === ',' && !qavsIchi) {
      chiqish.push(joriy.trim())
      joriy = ''
    } else {
      joriy += ch
    }
  }
  chiqish.push(joriy.trim())
  return chiqish
}

export default function MasalaYaratishFormasi({
  provayderlar,
  kurslar,
  kursId,
  setKursId,
  darsRaqam,
  setDarsRaqam,
  nomi,
  setNomi,
  masalaSoni,
  setMasalaSoni,
  yashilMin,
  setYashilMin,
  binafshaMax,
  setBinafshaMax,
  majburiy,
  setMajburiy,
  alohidaDars,
  setAlohidaDars,
  setPdfFayl,
  yaratmoqda,
  toplamYarat,
  toplamlar,
  tanlanganToplam,
  toplamniOch,
  alohidaDarsAlmashtir,
  setOchirModal,
}) {
  return (
    <>
      <AdminPanel>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-[var(--v3-matn)]">Daftar Tekshiruv Provayderlari</h2>
            <p className="text-xs text-[var(--v3-xira)]">
              O‘quvchi oynasida provayder nomlari ko‘rinmaydi; admin panelda ikkalasini solishtirish mumkin.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <AdminBadge tone={provayderlar.claudeHaiku ? 'success' : 'warning'}>
              Claude Haiku: {provayderlar.claudeHaiku ? 'Tayyor ✓' : 'ANTHROPIC_API_KEY kutilmoqda'}
            </AdminBadge>
            <AdminBadge tone={provayderlar.gemini ? 'success' : 'danger'}>
              Gemini Vision: {provayderlar.gemini ? 'Faol ✓' : 'Kalit yo‘q'}
            </AdminBadge>
            <AdminBadge tone={provayderlar.deepSeek ? 'success' : 'neutral'}>
              DeepSeek Mantiq: {provayderlar.deepSeek ? 'Faol ✓' : 'O‘chiq'}
            </AdminBadge>
          </div>
        </div>
      </AdminPanel>

      <AdminPanel>
        <h3 className="text-sm font-bold text-[var(--v3-matn)] mb-3">
          Yangi Masala To‘plami (1 ta umumiy PDF + kalitlar banki)
        </h3>
        <form onSubmit={toplamYarat} className="grid grid-cols-1 md:grid-cols-6 gap-3 items-end">
          <div className="md:col-span-2">
            <label className="block text-xs font-semibold text-[var(--v3-xira)] mb-1">Kurs / Chorak</label>
            <select
              value={kursId}
              onChange={(e) => setKursId(e.target.value)}
              className="w-full rounded-xl border border-[var(--v3-chiziq)] bg-[var(--v3-yuza)] px-3 py-2 text-xs text-[var(--v3-matn)]"
            >
              {kurslar.map((k) => (
                <option key={k.id} value={k.id}>{k.nomi}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-[var(--v3-xira)] mb-1">Dars # (0 = umumiy)</label>
            <input
              type="number"
              min="0"
              value={darsRaqam}
              onChange={(e) => setDarsRaqam(e.target.value)}
              className="w-full rounded-xl border border-[var(--v3-chiziq)] bg-[var(--v3-yuza)] px-3 py-2 text-xs text-[var(--v3-matn)]"
            />
          </div>
          <div className="md:col-span-2">
            <label className="block text-xs font-semibold text-[var(--v3-xira)] mb-1">To‘plam nomi</label>
            <input
              value={nomi}
              onChange={(e) => setNomi(e.target.value)}
              placeholder="Masalan: 1-dars Gaz qonunlari (30 ta masala)"
              className="w-full rounded-xl border border-[var(--v3-chiziq)] bg-[var(--v3-yuza)] px-3 py-2 text-xs text-[var(--v3-matn)]"
            />
          </div>
          <div>
            <div className="grid grid-cols-3 gap-1">
              <div>
                <label className="block text-xs font-semibold text-[var(--v3-xira)] mb-1">Soni</label>
                <input
                  type="number"
                  value={masalaSoni}
                  onChange={(e) => setMasalaSoni(e.target.value)}
                  className="w-full rounded-lg border border-[var(--v3-chiziq)] bg-[var(--v3-yuza)] px-2 py-2 text-xs text-[var(--v3-matn)]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[var(--v3-xira)] mb-1">Yashil≥</label>
                <input
                  type="number"
                  value={yashilMin}
                  onChange={(e) => setYashilMin(e.target.value)}
                  className="w-full rounded-lg border border-[var(--v3-chiziq)] bg-[var(--v3-yuza)] px-2 py-2 text-xs text-[var(--v3-matn)]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[var(--v3-xira)] mb-1">Binafsha≤</label>
                <input
                  type="number"
                  min={0}
                  value={binafshaMax}
                  onChange={(e) => setBinafshaMax(e.target.value)}
                  className="w-full rounded-lg border border-[var(--v3-chiziq)] bg-[var(--v3-yuza)] px-2 py-2 text-xs text-[var(--v3-matn)]"
                />
              </div>
            </div>
          </div>

          <div className="md:col-span-4">
            <label className="block text-xs font-semibold text-[var(--v3-xira)] mb-1">
              1 ta Umumiy Masalalar PDF fayli (ixtiyoriy, 25 MB gacha)
            </label>
            <input
              type="file"
              accept="application/pdf"
              onChange={(e) => setPdfFayl(e.target.files?.[0] || null)}
              className="w-full text-xs text-[var(--v3-matn)]"
            />
          </div>
          <label className="md:col-span-2 flex items-center gap-2 text-xs text-[var(--v3-matn)]">
            <input type="checkbox" checked={majburiy} onChange={(e) => setMajburiy(e.target.checked)} />
            Keyingi darsga majburiy
          </label>
          <label className="md:col-span-3 flex items-center gap-2 text-xs text-amber-200">
            <input type="checkbox" checked={alohidaDars} onChange={(e) => setAlohidaDars(e.target.checked)} />
            Alohida masala darsi ({darsRaqam || 18}+ MASALA sifatida)
          </label>
          <button type="submit" disabled={yaratmoqda} className="v3-tugma v3-tugma-asosiy text-xs py-2.5 disabled:opacity-50">
            {yaratmoqda ? 'Saqlanmoqda...' : 'To‘plam yaratish'}
          </button>
        </form>
      </AdminPanel>

      <AdminPanel>
        <h3 className="text-sm font-bold text-[var(--v3-matn)] mb-3">Mavjud To‘plamlar</h3>
        {toplamlar.length === 0 ? (
          <AdminEmpty ikon="kitob" title="Hali masala to‘plami yo‘q" description="Yuqoridagi forma orqali birinchi to‘plamni yarating." />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {toplamlar.map((t) => (
              <div
                key={t.id}
                className={`rounded-xl border p-3.5 space-y-2 ${
                  tanlanganToplam?.id === t.id ? 'border-[var(--v3-urgu)] bg-[var(--v3-yuza-2)]' : 'border-[var(--v3-chiziq)] bg-[var(--v3-yuza)]'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-xs font-bold text-[var(--v3-matn)]">{t.nomi}</span>
                      {t.alohidaDars && (
                        <span className="rounded-md bg-amber-500/20 border border-amber-400/40 px-1.5 py-0.5 text-xs font-extrabold text-amber-300">
                          {t.darsRaqam > 0 ? `${t.darsRaqam}+ MASALA` : 'MASALA DARSI'}
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-[var(--v3-xira)]">
                      {t.kurs?.nomi} · {t.darsRaqam > 0 ? (t.alohidaDars ? `${t.darsRaqam}-darsdan keyin` : `${t.darsRaqam}-dars`) : 'Umumiy'}
                    </div>
                  </div>
                  <AdminBadge tone={t.pdfUrl ? 'success' : 'neutral'}>{t.pdfUrl ? `${t.pdfBetlar} bet PDF` : 'PDF yo‘q'}</AdminBadge>
                </div>
                <div className="text-xs text-[var(--v3-xira)]">
                  Kalitlar: {t._count?.masalalar || 0}/{t.masalaSoni} · Topshirganlar: {t._count?.topshiriqlar || 0}
                </div>
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button type="button" onClick={() => toplamniOch(t.id)} className="v3-tugma v3-tugma-asosiy text-xs py-1.5 px-3">
                    Kalitlar va Sinov
                  </button>
                  <button
                    type="button"
                    onClick={() => alohidaDarsAlmashtir(t)}
                    className="rounded-lg border border-[var(--v3-chiziq)] px-2 py-1 text-xs font-semibold text-[var(--v3-xira)] hover:text-[var(--v3-matn)]"
                  >
                    {t.alohidaDars ? 'Dars ichiga olish' : 'Alohida qilish'}
                  </button>
                  <button type="button" onClick={() => setOchirModal(t)} className="ml-auto text-xs text-rose-400 hover:underline">
                    O‘chirish
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </AdminPanel>
    </>
  )
}
