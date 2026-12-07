'use client'

import { useState } from 'react'
import toast from 'react-hot-toast'
import { AdminBadge, AdminPanel } from '@/components/admin/AdminUI'

export default function MasalaToplamMuharrir({
  tanlanganToplam,
  setTanlanganToplam,
  usulVideolar = [],
  usullar = [],
  setUsullar,
  usullarJsonMatn,
  setUsullarJsonMatn,
  uslubYoriqnomasi,
  setUslubYoriqnomasi,
  usullarSaqlanmoqda,
  usullarniSaqla,
  usullarniTozala,
  usullarJsonQolla,
  savollar = [],
  setSavollar,
  saqlanmoqda,
  savollarniSaqla,
  saqlanmaganOzg,
  setSaqlanmaganOzg,
  tezkorMatn,
  setTezkorMatn,
  tezkorImportQolla,
  pdfAlmashtir,
  pdfOchir,
  yechimRasmYukla,
  toplamSozlamaSaqla,
  provayderlar = {},
  sinovFayllar = [],
  setSinovFayllar,
  sinovIshlamoqda,
  sinovOtkaz,
  sinovNatija = {},
}) {
  const [toplamNomi, setToplamNomi] = useState(tanlanganToplam?.nomi || '')
  const [tMasalaSoni, setTMasalaSoni] = useState(String(tanlanganToplam?.masalaSoni || 30))
  const [tYashilMin, setTYashilMin] = useState(String(tanlanganToplam?.yashilMin ?? 26))
  const [tBinafshaMax, setTBinafshaMax] = useState(String(tanlanganToplam?.binafshaMax ?? 4))
  const [tMajburiy, setTMajburiy] = useState(Boolean(tanlanganToplam?.majburiy))
  const [sozSaqlanmoqda, setSozSaqlanmoqda] = useState(false)

  return (
    <>
      <AdminPanel>
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-bold text-[var(--v3-matn)]">
                {tanlanganToplam.nomi} — 1..{tanlanganToplam.masalaSoni} Kalitlar, Usul va Daftar Yechimlari
              </h3>
              {saqlanmaganOzg && (
                <AdminBadge tone="warning">Saqlanmagan o‘zgarishlar bor</AdminBadge>
              )}
            </div>
            <p className="text-xs text-[var(--v3-xira)]">
              Har bir masala uchun kalit, ruxsat etilgan xatolik (%), usul va daftar yechimini kiriting.
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
              <span className="text-[var(--v3-xira)]">
                PDF: {tanlanganToplam.pdfUrl ? `${tanlanganToplam.pdfBetlar || 1} bet yuklangan ✓` : 'Hali yuklanmagan'}
              </span>
              <label className="cursor-pointer rounded-lg border border-[var(--v3-chiziq)] px-2.5 py-1 text-xs font-semibold text-[var(--v3-matn)] hover:border-[var(--v3-urgu)]">
                {tanlanganToplam.pdfUrl ? 'PDF ni almashtirish' : 'PDF yuklash'}
                <input
                  type="file"
                  accept="application/pdf"
                  className="hidden"
                  onChange={(e) => pdfAlmashtir(e.target.files?.[0])}
                />
              </label>
              {tanlanganToplam.pdfUrl && (
                <button
                  type="button"
                  onClick={pdfOchir}
                  className="rounded-lg border border-rose-500/40 px-2.5 py-1 text-xs font-semibold text-rose-300 hover:bg-rose-500/15"
                >
                  PDF ni o‘chirish
                </button>
              )}
            </div>
          </div>
          <button
            type="button"
            disabled={saqlanmoqda}
            onClick={savollarniSaqla}
            className="v3-tugma v3-tugma-asosiy text-xs py-2 px-4 disabled:opacity-50"
          >
            {saqlanmoqda ? 'Saqlanmoqda...' : 'Barcha kalitlarni saqlash ✓'}
          </button>
        </div>

        {/* To'plam asosiy sozlamalarini tahrirlash (D-10) */}
        <form
          onSubmit={async (e) => {
            e.preventDefault()
            setSozSaqlanmoqda(true)
            try {
              const yangi = await toplamSozlamaSaqla({
                id: tanlanganToplam.id,
                nomi: toplamNomi.trim(),
                masalaSoni: Number(tMasalaSoni) || 30,
                yashilMin: Number(tYashilMin) || 26,
                binafshaMax: tBinafshaMax === '' ? 4 : Math.max(0, Number(tBinafshaMax) || 0),
                majburiy: tMajburiy,
              })
              if (yangi) setTanlanganToplam((p) => (p ? { ...p, ...yangi } : p))
            } finally {
              setSozSaqlanmoqda(false)
            }
          }}
          className="mb-4 rounded-xl border border-[var(--v3-chiziq)] bg-[var(--v3-yuza)] p-3 grid grid-cols-1 sm:grid-cols-6 gap-2.5 items-end"
        >
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-[var(--v3-xira)] mb-1">To‘plam nomi</label>
            <input
              value={toplamNomi}
              onChange={(e) => setToplamNomi(e.target.value)}
              required
              className="v3-kirish w-full text-xs py-1.5"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[var(--v3-xira)] mb-1">Masala soni</label>
            <input
              type="number"
              min={1}
              max={100}
              value={tMasalaSoni}
              onChange={(e) => setTMasalaSoni(e.target.value)}
              className="v3-kirish w-full text-xs py-1.5"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[var(--v3-xira)] mb-1">Yashil min</label>
            <input
              type="number"
              min={1}
              max={100}
              value={tYashilMin}
              onChange={(e) => setTYashilMin(e.target.value)}
              className="v3-kirish w-full text-xs py-1.5"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[var(--v3-xira)] mb-1">Binafsha max</label>
            <input
              type="number"
              min={0}
              max={100}
              value={tBinafshaMax}
              onChange={(e) => setTBinafshaMax(e.target.value)}
              className="v3-kirish w-full text-xs py-1.5"
            />
          </div>
          <div className="flex items-center justify-between gap-2">
            <label className="inline-flex items-center gap-1.5 text-xs text-[var(--v3-matn)] cursor-pointer">
              <input type="checkbox" checked={tMajburiy} onChange={(e) => setTMajburiy(e.target.checked)} />
              Majburiy
            </label>
            <button type="submit" disabled={sozSaqlanmoqda} className="v3-tugma text-xs py-1.5 px-3 disabled:opacity-50">
              {sozSaqlanmoqda ? '...' : 'Saqlash'}
            </button>
          </div>
        </form>

        {/* 1..10 Usullar Vaqt Kodlari */}
        <div className="mb-4 rounded-xl border border-cyan-500/25 bg-[var(--v3-yuza)] p-3 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-xs font-bold text-[var(--v3-matn)]">1..10 Usullar Vaqt Kodlari</div>
              <div className="text-xs text-[var(--v3-xira)]">
                Video usul vaqt-kodlari (startSec / endSec) hamda SI tekshiruv metodikasi.
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={usullarSaqlanmoqda}
                onClick={usullarniTozala}
                className="v3-tugma text-xs py-1.5 px-3 text-rose-300 border-rose-500/40 disabled:opacity-50"
              >
                Tozalash
              </button>
              <button
                type="button"
                disabled={usullarSaqlanmoqda}
                onClick={usullarniSaqla}
                className="v3-tugma v3-tugma-asosiy text-xs py-1.5 px-3 disabled:opacity-50"
              >
                {usullarSaqlanmoqda ? 'Saqlanmoqda...' : 'Usullarni saqlash ✓'}
              </button>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-2">
            <textarea
              rows={2}
              value={usullarJsonMatn}
              onChange={(e) => setUsullarJsonMatn(e.target.value)}
              placeholder='[{"usulRaqami":1,"nom":"Kation radiusi","startSec":45,"endSec":210}]'
              className="flex-1 rounded-lg border border-[var(--v3-chiziq)] bg-transparent p-2 text-xs font-mono text-[var(--v3-matn)]"
            />
            <button
              type="button"
              onClick={usullarJsonQolla}
              className="shrink-0 rounded-lg border border-[var(--v3-chiziq)] px-3 py-1.5 text-xs font-semibold text-[var(--v3-matn)]"
            >
              JSON dan joylash
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-1.5 max-h-56 overflow-y-auto">
            {usullar.map((u) => (
              <div key={u.usulRaqami} className="flex items-center gap-1.5 rounded-lg border border-[var(--v3-chiziq)] px-2 py-1 text-xs">
                <span className="font-bold text-cyan-300 w-6">#{u.usulRaqami}</span>
                <input
                  value={u.nom}
                  onChange={(e) =>
                    setUsullar((p) => p.map((r) => (r.usulRaqami === u.usulRaqami ? { ...r, nom: e.target.value } : r)))
                  }
                  placeholder="Usul nomi"
                  className="flex-1 min-w-0 bg-transparent text-xs text-[var(--v3-matn)] outline-none"
                />
                <input
                  type="number"
                  min="0"
                  value={u.startSec}
                  onChange={(e) =>
                    setUsullar((p) => p.map((r) => (r.usulRaqami === u.usulRaqami ? { ...r, startSec: e.target.value } : r)))
                  }
                  placeholder="start"
                  className="w-16 rounded border border-[var(--v3-chiziq)] bg-transparent px-1.5 py-0.5 text-xs font-mono text-[var(--v3-matn)]"
                />
                <input
                  type="number"
                  min="0"
                  value={u.endSec}
                  onChange={(e) =>
                    setUsullar((p) => p.map((r) => (r.usulRaqami === u.usulRaqami ? { ...r, endSec: e.target.value } : r)))
                  }
                  placeholder="end"
                  className="w-16 rounded border border-[var(--v3-chiziq)] bg-transparent px-1.5 py-0.5 text-xs font-mono text-[var(--v3-matn)]"
                />
              </div>
            ))}
          </div>

          <div className="space-y-1 pt-1">
            <label className="block text-xs font-semibold text-cyan-300">
              Daftar tekshiruvchi SI uchun ustoz metodikasi (<code>uslubYoriqnomasi</code>)
            </label>
            <textarea
              rows={3}
              value={uslubYoriqnomasi}
              onChange={(e) => setUslubYoriqnomasi(e.target.value)}
              placeholder="Masalan: Zaryad balansi usulida yechiladi; Cl=35.5, N_A=6.02·10^23..."
              className="w-full rounded-lg border border-[var(--v3-chiziq)] bg-transparent p-2 text-xs text-[var(--v3-matn)]"
            />
          </div>
        </div>

        {/* Tezkor import (;; / Tab / JSON — kimyoviy Zn|Zn2+ yozuvini buzmaydi) */}
        <div className="mb-4 rounded-xl border border-[var(--v3-chiziq)] bg-[var(--v3-yuza)] p-3 space-y-2">
          <div className="text-xs font-semibold text-[var(--v3-xira)]">
            Tezkor import (har qator Tab, <code>;;</code> yoki <code>|</code>: <code>raqam;;kalit;;usul;;muqobil1; muqobil2;;shart</code> yoki JSON)
          </div>
          <textarea
            rows={3}
            value={tezkorMatn}
            onChange={(e) => setTezkorMatn(e.target.value)}
            placeholder={'1;;A;;1;;Fe3O4; 232;;Temir oksid formulasini toping\n2;;44 g;;2;;1 mol; D;;1 mol CO2 massasi'}
            className="w-full rounded-lg border border-[var(--v3-chiziq)] bg-transparent p-2 text-xs font-mono text-[var(--v3-matn)]"
          />
          <button
            type="button"
            onClick={tezkorImportQolla}
            className="rounded-lg border border-[var(--v3-chiziq)] px-3 py-1.5 text-xs font-semibold text-[var(--v3-matn)]"
          >
            Jadvalga joylash
          </button>
        </div>

        <div className="overflow-x-auto max-h-[520px] overflow-y-auto">
          <table className="w-full text-xs">
            <thead className="sticky top-0 bg-[var(--v3-yuza-2)] text-xs text-[var(--v3-xira)]">
              <tr>
                <th className="py-2 px-2 text-left">#</th>
                <th className="py-2 px-2 text-left">To‘g‘ri va Muqobil kalitlar</th>
                <th className="py-2 px-2 text-left">Usul / Xato (±%)</th>
                <th className="py-2 px-2 text-left">Masala sharti / Namunasi</th>
                <th className="py-2 px-2 text-left">Tayyor daftar yechimi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--v3-chiziq)]">
              {savollar.map((s) => {
                const darsVidlar = usulVideolar.filter((v) => Number(v.darsRaqam) === Number(tanlanganToplam?.darsRaqam || 0))
                const umumiyVid =
                  darsVidlar.find((v) => Number(v.turRaqami) === 0) ||
                  (darsVidlar.length === 1 ? darsVidlar[0] : darsVidlar.find((v) => Number(v.turRaqami) === 1))
                const usulVid =
                  darsVidlar.find((v) => Number(v.turRaqami) === Number(s.usulRaqami)) ||
                  umumiyVid ||
                  usulVideolar.find((v) => Number(v.turRaqami) === Number(s.usulRaqami))
                const vaqtObj = usullar.find((u) => u.usulRaqami === Number(s.usulRaqami))
                const yangilaRow = (qism) => {
                  setSaqlanmaganOzg(true)
                  setSavollar((p) => p.map((r) => (r.raqam === s.raqam ? { ...r, ...qism } : r)))
                }
                return (
                  <tr key={s.raqam}>
                    <td className="py-2 px-2 font-bold text-[var(--v3-matn)] align-top">{s.raqam}</td>
                    <td className="py-2 px-2 space-y-1 align-top">
                      <input
                        value={s.togriKalit}
                        onChange={(e) => yangilaRow({ togriKalit: e.target.value })}
                        placeholder="Asosiy: 22.4 L yoki A"
                        className="w-36 rounded-lg border border-[var(--v3-chiziq)] bg-transparent px-2 py-1 text-xs text-[var(--v3-matn)]"
                      />
                      <input
                        value={s.muqobilMatn}
                        onChange={(e) => yangilaRow({ muqobilMatn: e.target.value })}
                        placeholder="Muqobil (; bilan): Fe3O4; 232"
                        className="w-36 rounded-lg border border-[var(--v3-chiziq)] bg-transparent px-2 py-1 text-xs text-[var(--v3-xira)]"
                      />
                    </td>
                    <td className="py-2 px-2 align-top space-y-1">
                      <div className="flex items-center gap-1">
                        <input
                          type="number"
                          min="1"
                          max="20"
                          title="Usul raqami"
                          value={s.usulRaqami}
                          onChange={(e) => yangilaRow({ usulRaqami: e.target.value })}
                          className="w-14 rounded-lg border border-[var(--v3-chiziq)] bg-transparent px-2 py-1 text-xs text-[var(--v3-matn)]"
                        />
                        <input
                          type="number"
                          min="0"
                          max="25"
                          step="0.5"
                          title="Ruxsat etilgan son xatolik (%)"
                          value={s.ruxsatXatoFoiz ?? 2}
                          onChange={(e) => yangilaRow({ ruxsatXatoFoiz: e.target.value })}
                          className="w-14 rounded-lg border border-[var(--v3-chiziq)] bg-transparent px-2 py-1 text-xs text-cyan-300"
                        />
                      </div>
                      <div className={`text-xs ${usulVid ? 'text-emerald-400' : 'text-slate-400'}`}>
                        {usulVid
                          ? `✓ ${vaqtObj?.startSec !== '' ? `${vaqtObj.startSec}s · ` : ''}${usulVid.nomi.slice(0, 16)}`
                          : 'Video yo‘q'}
                      </div>
                    </td>
                    <td className="py-2 px-2 space-y-1 align-top">
                      <input
                        value={s.shartMatn}
                        onChange={(e) => yangilaRow({ shartMatn: e.target.value })}
                        placeholder="Masala sharti"
                        className="w-full min-w-[200px] rounded-lg border border-[var(--v3-chiziq)] bg-transparent px-2 py-1 text-xs text-[var(--v3-matn)]"
                      />
                      <input
                        value={s.namunaMasalasi}
                        onChange={(e) => yangilaRow({ namunaMasalasi: e.target.value })}
                        placeholder="O‘xshash namuna matni (ixtiyoriy)"
                        className="w-full rounded-lg border border-[var(--v3-chiziq)] bg-transparent px-2 py-1 text-xs text-[var(--v3-xira)]"
                      />
                    </td>
                    <td className="py-2 px-2 space-y-1 align-top">
                      <div className="flex items-center gap-2">
                        <input
                          type="file"
                          accept="image/*"
                          onChange={(e) => yechimRasmYukla(s.raqam, e.target.files?.[0])}
                          className="text-xs max-w-[170px]"
                        />
                        {s.daftarYechimRasmUrl && (
                          <div className="flex items-center gap-1.5">
                            <a href={s.daftarYechimRasmUrl} target="_blank" rel="noreferrer" className="text-xs text-cyan-400 underline">
                              Rasm ✓
                            </a>
                            <button
                              type="button"
                              onClick={() => {
                                yangilaRow({ daftarYechimRasmUrl: '' })
                                toast('Rasm olib tashlandi — saqlashni bosing')
                              }}
                              aria-label="Yechim rasmini olib tashlash"
                              className="text-xs text-rose-300 hover:underline"
                            >
                              ×
                            </button>
                          </div>
                        )}
                      </div>
                      <input
                        value={s.daftarYechimMatn}
                        onChange={(e) => yangilaRow({ daftarYechimMatn: e.target.value })}
                        placeholder="Yozma daftar izohi (ixtiyoriy)"
                        className="w-full min-w-[200px] rounded-lg border border-[var(--v3-chiziq)] bg-transparent px-2 py-1 text-xs text-[var(--v3-matn)]"
                      />
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </AdminPanel>

      <AdminPanel>
        <h3 className="text-sm font-bold text-[var(--v3-matn)] mb-2">
          Model Elaklash Sinovi (Claude Haiku vs Gemini + DeepSeek)
        </h3>
        <p className="text-xs text-[var(--v3-xira)] mb-3">
          Haqiqiy o‘quvchi daftari suratlarini yuklab, ikkala dvigatel aniqligi va tezligini solishtiring.
        </p>
        <div className="flex flex-wrap items-center gap-3 mb-4">
          <input
            type="file"
            accept="image/*"
            multiple
            onChange={(e) => setSinovFayllar(Array.from(e.target.files || []).slice(0, 6))}
            className="text-xs text-[var(--v3-matn)]"
          />
          <button
            type="button"
            disabled={sinovIshlamoqda || sinovFayllar.length === 0}
            onClick={() => sinovOtkaz('gemini')}
            className="v3-tugma v3-tugma-asosiy text-xs py-2 px-3.5 disabled:opacity-50"
          >
            {sinovIshlamoqda ? 'Ishlamoqda...' : 'Gemini 2.5 Flash sinovi'}
          </button>
          <button
            type="button"
            disabled={sinovIshlamoqda || sinovFayllar.length === 0 || !provayderlar.claudeHaiku}
            onClick={() => sinovOtkaz('claude')}
            className="rounded-xl border border-amber-400/50 bg-amber-500/15 px-3.5 py-2 text-xs font-bold text-amber-300 disabled:opacity-40"
          >
            Claude Haiku 4.5 sinovi
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[
            { key: 'gemini', title: 'Gemini 2.5 Flash + DeepSeek' },
            { key: 'claude', title: 'Claude Haiku 4.5' },
          ].map((panel) => {
            const res = sinovNatija[panel.key]
            return (
              <div key={panel.key} className="rounded-xl border border-[var(--v3-chiziq)] bg-[var(--v3-yuza)] p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[var(--v3-matn)]">{panel.title}</span>
                  {res?.vaqtMs && <AdminBadge tone="primary">{res.vaqtMs} ms</AdminBadge>}
                </div>
                {!res ? (
                  <p className="text-xs text-[var(--v3-xira)]">Hali sinov o‘tkazilmagan.</p>
                ) : !res.success ? (
                  <p className="text-xs text-rose-400">{res.xato || 'Xatolik'}</p>
                ) : (
                  <>
                    <div className="text-xs text-[var(--v3-matn)]">
                      ✓ {res.jami?.yashilSoni} · ● {res.jami?.binafshaSoni} · ~ {res.jami?.kulrangSoni} · ✕{' '}
                      {res.jami?.sariqSoni} · — {res.jami?.qizilSoni}
                    </div>
                    <div className="max-h-56 overflow-y-auto text-xs space-y-1">
                      {(res.natijalar || [])
                        .filter((n) => n.oqilganKalit || n.oqilganYechim)
                        .map((n) => (
                          <div key={n.raqam} className="rounded-lg border border-[var(--v3-chiziq)] px-2 py-1">
                            <strong>#{n.raqam}</strong> [{n.rang}] — kalit: <code>{n.oqilganKalit || '—'}</code>
                            {n.maydaXato && <span className="text-amber-300"> · {n.maydaXato}</span>}
                          </div>
                        ))}
                    </div>
                  </>
                )}
              </div>
            )
          })}
        </div>
      </AdminPanel>
    </>
  )
}
