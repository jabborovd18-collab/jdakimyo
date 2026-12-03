'use client'

import { useState } from 'react'
import { AdminModal, AdminBadge } from '@/components/admin/AdminUI'
import Ikon from '@/components/Ikon'
import { toshkentDatetimeLocal } from '@/lib/sana'

const NAMUNA_JSON = `[
  {
    "savol": "Suv molekulasi ($H_2O$) dagi gibridlanish turi qanday?",
    "variantlar": ["sp3", "sp2", "sp", "sp3d"],
    "togri": "A",
    "izoh": "Kislorod atomida 2 ta bog'lovchi va 2 ta bo'linmagan elektron juft bor."
  }
]`

function boshSavol(indeks = 1) {
  return {
    id: `q${indeks}_${Date.now().toString(36).slice(-3)}`,
    matn: '',
    rasmUrl: null,
    variantlar: [
      { id: 'a', matn: '', rasmUrl: null },
      { id: 'b', matn: '', rasmUrl: null },
      { id: 'c', matn: '', rasmUrl: null },
      { id: 'd', matn: '', rasmUrl: null },
    ],
    togriId: 'a',
    izoh: '',
  }
}

export default function TestMuharrirModal({
  open,
  onClose,
  kurslar,
  videolar = [],
  tahrirTest = null,
  yuklashFayl,
  saqlanganda,
}) {
  const qulflangan = Boolean(
    tahrirTest && (tahrirTest.qulfSavollar || (tahrirTest._count?.urinishlar || 0) > 0),
  )

  const [kursId, setKursId] = useState(tahrirTest?.kursId || kurslar[0]?.id || '')
  const [nomi, setNomi] = useState(tahrirTest?.nomi || '')
  const [mavzuNomi, setMavzuNomi] = useState(tahrirTest?.mavzuNomi || '')
  const [tavsif, setTavsif] = useState(tahrirTest?.tavsif || '')
  const [vaqtDaqiqa, setVaqtDaqiqa] = useState(tahrirTest?.vaqtDaqiqa || 20)
  const [savolBankDanSoni, setSavolBankDanSoni] = useState(tahrirTest?.savolBankDanSoni || 0)
  const [holat, setHolat] = useState(tahrirTest?.holat || 'qoralama')
  const [boshlanishVaqti, setBoshlanishVaqti] = useState(
    tahrirTest?.boshlanishVaqti ? toshkentDatetimeLocal(tahrirTest.boshlanishVaqti) : '',
  )
  const [tugashVaqti, setTugashVaqti] = useState(
    tahrirTest?.tugashVaqti ? toshkentDatetimeLocal(tahrirTest.tugashVaqti) : '',
  )
  const [aralashtir, setAralashtir] = useState(tahrirTest ? tahrirTest.aralashtir : true)
  const [izohKorsat, setIzohKorsat] = useState(tahrirTest ? tahrirTest.izohKorsat : true)
  const [majburiyVideoId, setMajburiyVideoId] = useState(tahrirTest?.majburiyVideoId || '')
  const [savollar, setSavollar] = useState(() =>
    Array.isArray(tahrirTest?.savollar) && tahrirTest.savollar.length > 0
      ? tahrirTest.savollar
      : [boshSavol(1)],
  )
  const [rejim, setRejim] = useState('qolda') // qolda | json
  const [jsonMatn, setJsonMatn] = useState('')
  const [yuklanmoqda, setYuklanmoqda] = useState(false)
  const [xato, setXato] = useState('')

  const savolYangila = (idx, qism) => {
    setSavollar((prev) => prev.map((s, i) => (i === idx ? { ...s, ...qism } : s)))
  }

  const variantYangila = (sIdx, vIdx, matn) => {
    setSavollar((prev) =>
      prev.map((s, i) =>
        i === sIdx
          ? {
              ...s,
              variantlar: s.variantlar.map((v, j) => (j === vIdx ? { ...v, matn } : v)),
            }
          : s,
      ),
    )
  }

  const jsonQolla = () => {
    setXato('')
    try {
      const parsed = JSON.parse(jsonMatn)
      const list = Array.isArray(parsed) ? parsed : parsed?.savollar
      if (!Array.isArray(list) || list.length === 0) {
        setXato('JSON ichida savollar massivi topilmadi.')
        return
      }
      const norm = list.map((s, idx) => {
        const xomV = Array.isArray(s.variantlar) ? s.variantlar : s.options || []
        const variantlar = xomV.map((v, j) => {
          const harf = String.fromCharCode(97 + j)
          if (typeof v === 'string') return { id: harf, matn: v, rasmUrl: null }
          return {
            id: String(v?.id || harf).toLowerCase(),
            matn: String(v?.matn || v?.text || ''),
            rasmUrl: v?.rasmUrl || null,
          }
        })
        let togriId = 'a'
        const xomT = s.togriId ?? s.togri ?? s.togriIndeks ?? s.correct
        if (typeof xomT === 'number' && variantlar[xomT]) togriId = variantlar[xomT].id
        else if (typeof xomT === 'string') {
          const k = xomT.trim().toLowerCase()
          const harfMap = { a: 0, b: 1, c: 2, d: 3, e: 4, f: 5 }
          const byId = variantlar.find((v) => v.id === k)
          if (byId) togriId = byId.id
          else if (k in harfMap && variantlar[harfMap[k]]) togriId = variantlar[harfMap[k]].id
        }
        return {
          id: String(s.id || `q${idx + 1}`),
          matn: String(s.matn ?? s.savol ?? s.question ?? ''),
          rasmUrl: s.rasmUrl || s.rasm || null,
          variantlar,
          togriId,
          izoh: String(s.izoh ?? s.explanation ?? ''),
        }
      })
      setSavollar(norm)
      setRejim('qolda')
    } catch {
      setXato('JSON sintaksisi noto‘g‘ri. Qavslar va qo‘shtirnoqlarni tekshiring.')
    }
  }

  const jsonFaylOqi = async (e) => {
    const fayl = e.target.files?.[0]
    if (!fayl) return
    const text = await fayl.text()
    setJsonMatn(text)
    e.target.value = ''
  }

  const rasmBiriktir = async (idx, e) => {
    const fayl = e.target.files?.[0]
    e.target.value = ''
    if (!fayl) return
    setYuklanmoqda(true)
    try {
      const res = await yuklashFayl(fayl)
      if (res?.url) savolYangila(idx, { rasmUrl: res.url })
    } catch (err) {
      setXato(err.message || 'Rasm yuklanmadi')
    } finally {
      setYuklanmoqda(false)
    }
  }

  const saqlash = async (e) => {
    e.preventDefault()
    setXato('')
    setYuklanmoqda(true)
    try {
      const res = await fetch('/api/admin/ilova-kurs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          turi: 'test_saqla',
          id: tahrirTest?.id || null,
          kursId,
          nomi,
          mavzuNomi,
          tavsif,
          vaqtDaqiqa,
          savolBankDanSoni: Number(savolBankDanSoni) || 0,
          holat,
          boshlanishVaqti: boshlanishVaqti || null,
          tugashVaqti: tugashVaqti || null,
          aralashtir,
          izohKorsat,
          majburiyVideoId: majburiyVideoId || null,
          savollar,
        }),
      })
      const data = await res.json()
      if (!res.ok) {
        setXato(data.error || 'Saqlashda xatolik')
        return
      }
      saqlanganda()
    } catch {
      setXato('Tarmoq xatosi')
    } finally {
      setYuklanmoqda(false)
    }
  }

  return (
    <AdminModal
      open={open}
      onClose={onClose}
      title={tahrirTest ? 'Testni tahrirlash' : 'Yangi mavzu testi (Deploysiz)'}
      subtitle="JSON yuklash yoki qo‘lda savol kiritish — formulalar $...$ bilan ishlaydi"
      ikon="quiz"
      maxWidth="max-w-3xl"
    >
      <form onSubmit={saqlash} className="space-y-4">
        {qulflangan && (
          <div className="rounded-xl border border-amber-400/40 bg-amber-400/10 p-3 text-xs text-amber-200">
            Bu testda o‘quvchilar urinishi mavjud: tarixiy natijalarni buzmaslik uchun savollar soni
            va to‘g‘ri javob kaliti qulflangan (faqat matn/rasm/izoh imlosini tuzatish mumkin).
          </div>
        )}

        {xato && (
          <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-200">
            {xato}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-[var(--v3-xira)] mb-1">Kurs / Guruh</label>
            <select
              value={kursId}
              onChange={(e) => setKursId(e.target.value)}
              className="v3-kirish w-full text-sm"
              required
            >
              {kurslar.map((k) => (
                <option key={k.id} value={k.id}>
                  {k.nomi}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-[var(--v3-xira)] mb-1">Mavzu nomi</label>
            <input
              type="text"
              value={mavzuNomi}
              onChange={(e) => setMavzuNomi(e.target.value)}
              placeholder="Masalan: Kimyoviy bog'lanish"
              className="v3-kirish w-full text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[var(--v3-xira)] mb-1">Test nomi *</label>
            <input
              type="text"
              value={nomi}
              onChange={(e) => setNomi(e.target.value)}
              placeholder="Masalan: 3-mavzu nazorat testi"
              className="v3-kirish w-full text-sm"
              required
            />
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="block text-xs font-semibold text-[var(--v3-xira)] mb-1">Vaqt (daq)</label>
              <input
                type="number"
                min={1}
                max={240}
                value={vaqtDaqiqa}
                onChange={(e) => setVaqtDaqiqa(Number(e.target.value))}
                className="v3-kirish w-full text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[var(--v3-xira)] mb-1">Bankdan (soni)</label>
              <input
                type="number"
                min={0}
                max={200}
                value={savolBankDanSoni}
                onChange={(e) => setSavolBankDanSoni(Number(e.target.value))}
                title="0 = yuqoridagi savollar, >0 = dars savollar bankidan tasodifiy"
                className="v3-kirish w-full text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[var(--v3-xira)] mb-1">Holati</label>
              <select
                value={holat}
                onChange={(e) => setHolat(e.target.value)}
                className="v3-kirish w-full text-sm"
              >
                <option value="qoralama">Qoralama (Foydalanuvchidan yashirin)</option>
                <option value="faol">Faol (Foydalanuvchilarga ko‘rinadi)</option>
                <option value="yopiq">Yopiq (Ko‘rinadi, yechish yopiq)</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-[var(--v3-xira)] mb-1">
              Avto ochilish (ixtiyoriy, Toshkent)
            </label>
            <input
              type="datetime-local"
              value={boshlanishVaqti}
              onChange={(e) => setBoshlanishVaqti(e.target.value)}
              className="v3-kirish w-full text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[var(--v3-xira)] mb-1">
              Avto yopilish (ixtiyoriy, Toshkent)
            </label>
            <input
              type="datetime-local"
              value={tugashVaqti}
              onChange={(e) => setTugashVaqti(e.target.value)}
              className="v3-kirish w-full text-sm"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs text-[var(--v3-xira)]">
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={aralashtir}
              onChange={(e) => setAralashtir(e.target.checked)}
            />
            Savol va variantlarni aralashtirish
          </label>
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={izohKorsat}
              onChange={(e) => setIzohKorsat(e.target.checked)}
            />
            Yechilgandan keyin izohni ko‘rsatish
          </label>
        </div>

        <div>
          <label className="block text-xs font-semibold text-[var(--v3-xira)] mb-1">
            Majburiy video (ixtiyoriy — nazariy dars videolari dars raqami bo‘yicha avtomatik qulflaydi)
          </label>
          <select
            value={majburiyVideoId}
            onChange={(e) => setMajburiyVideoId(e.target.value)}
            className="v3-kirish w-full text-sm"
          >
            <option value="">Avtomatik (shu darsning nazariy videosi bo‘lsa qulflaydi)</option>
            {videolar
              .filter((v) => v.kursId === kursId)
              .map((v) => (
                <option key={v.id} value={v.id}>
                  {v.darsRaqam > 0 ? `${v.darsRaqam}-dars · ` : ''}{v.nomi} [{v.bolim}] ({v.holat})
                </option>
              ))}
          </select>
        </div>

        {!qulflangan && (
          <div className="flex items-center justify-between gap-2 border-t border-[var(--v3-chiziq)] pt-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setRejim('qolda')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                  rejim === 'qolda'
                    ? 'bg-[var(--v3-urgu)] text-[var(--v3-urgu-matn)]'
                    : 'bg-[var(--v3-yuza-2)] text-[var(--v3-xira)]'
                }`}
              >
                Qo‘lda muharrir ({savollar.length})
              </button>
              <button
                type="button"
                onClick={() => setRejim('json')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                  rejim === 'json'
                    ? 'bg-[var(--v3-urgu)] text-[var(--v3-urgu-matn)]'
                    : 'bg-[var(--v3-yuza-2)] text-[var(--v3-xira)]'
                }`}
              >
                JSON import / Yuklash
              </button>
            </div>
            <AdminBadge tone="info">{savollar.length} ta savol</AdminBadge>
          </div>
        )}

        {rejim === 'json' && !qulflangan ? (
          <div className="space-y-2.5 rounded-xl border border-[var(--v3-chiziq)] p-3 bg-[var(--v3-yuza)]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="v3-tugma text-xs py-1.5 px-3 cursor-pointer">
                <Ikon nom="fayl" olcham={14} />
                .json fayl tanlash
                <input type="file" accept=".json,application/json" onChange={jsonFaylOqi} className="hidden" />
              </label>
              <button
                type="button"
                onClick={() => setJsonMatn(NAMUNA_JSON)}
                className="text-xs text-[var(--v3-urgu)] underline"
              >
                Namuna JSON qo‘yish
              </button>
            </div>
            <textarea
              rows={8}
              value={jsonMatn}
              onChange={(e) => setJsonMatn(e.target.value)}
              placeholder={NAMUNA_JSON}
              className="v3-kirish w-full font-mono text-xs"
            />
            <button
              type="button"
              onClick={jsonQolla}
              className="v3-tugma v3-tugma-asosiy text-xs py-2 px-4"
            >
              JSON dan savollarni yuklash
            </button>
          </div>
        ) : (
          <div className="space-y-3 max-h-[45vh] overflow-y-auto pr-1">
            {savollar.map((s, sIdx) => (
              <div
                key={s.id || sIdx}
                className="rounded-xl border border-[var(--v3-chiziq)] bg-[var(--v3-yuza)] p-3 space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[var(--v3-urgu)]">{sIdx + 1}-savol</span>
                  <div className="flex items-center gap-2">
                    <label className="text-[11px] text-[var(--v3-xira)] cursor-pointer hover:text-[var(--v3-matn)] inline-flex items-center gap-1">
                      <Ikon nom="rasm" olcham={13} />
                      Rasm
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => rasmBiriktir(sIdx, e)}
                        className="hidden"
                      />
                    </label>
                    {!qulflangan && savollar.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setSavollar((prev) => prev.filter((_, i) => i !== sIdx))}
                        className="text-[11px] text-rose-300 hover:underline"
                      >
                        O‘chirish
                      </button>
                    )}
                  </div>
                </div>

                <textarea
                  rows={2}
                  value={s.matn}
                  onChange={(e) => savolYangila(sIdx, { matn: e.target.value })}
                  placeholder="Savol matni ($H_2SO_4$ kabi formulalar ishlaydi)..."
                  className="v3-kirish w-full text-xs"
                />

                {s.rasmUrl && (
                  <div className="flex items-center gap-2 text-[11px] text-emerald-300">
                    <a href={s.rasmUrl} target="_blank" rel="noreferrer" className="underline truncate max-w-xs">
                      Rasm biriktirilgan
                    </a>
                    <button
                      type="button"
                      onClick={() => savolYangila(sIdx, { rasmUrl: null })}
                      className="text-rose-300"
                    >
                      (Olib tashlash)
                    </button>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {s.variantlar.map((v, vIdx) => (
                    <div key={v.id} className="flex items-center gap-1.5">
                      <input
                        type="radio"
                        name={`togri-${s.id}-${sIdx}`}
                        checked={s.togriId === v.id}
                        disabled={qulflangan}
                        onChange={() => savolYangila(sIdx, { togriId: v.id })}
                        title="To'g'ri javob"
                      />
                      <span className="text-[11px] font-bold uppercase text-[var(--v3-xira)] w-4">
                        {v.id}
                      </span>
                      <input
                        type="text"
                        value={v.matn}
                        onChange={(e) => variantYangila(sIdx, vIdx, e.target.value)}
                        placeholder={`${v.id.toUpperCase()} varianti`}
                        className="v3-kirish flex-1 text-xs py-1.5"
                      />
                    </div>
                  ))}
                </div>

                <input
                  type="text"
                  value={s.izoh || ''}
                  onChange={(e) => savolYangila(sIdx, { izoh: e.target.value })}
                  placeholder="Yechim / izoh (ixtiyoriy)"
                  className="v3-kirish w-full text-xs py-1.5"
                />
              </div>
            ))}

            {!qulflangan && (
              <button
                type="button"
                onClick={() => setSavollar((prev) => [...prev, boshSavol(prev.length + 1)])}
                className="v3-tugma w-full justify-center text-xs py-2"
              >
                <Ikon nom="qosh" olcham={14} />
                Yana savol qo‘shish
              </button>
            )}
          </div>
        )}

        <div className="flex items-center justify-end gap-2 pt-3 border-t border-[var(--v3-chiziq)]">
          <button type="button" onClick={onClose} className="v3-tugma text-xs py-2 px-4">
            Bekor qilish
          </button>
          <button
            type="submit"
            disabled={yuklanmoqda || !kursId}
            className="v3-tugma v3-tugma-asosiy text-xs py-2 px-5 disabled:opacity-50"
          >
            {yuklanmoqda ? 'Saqlanmoqda...' : tahrirTest ? 'O‘zgarishlarni saqlash' : 'Testni saqlash'}
          </button>
        </div>
      </form>
    </AdminModal>
  )
}
