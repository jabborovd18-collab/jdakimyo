'use client'

import { useState } from 'react'
import { AdminModal, AdminBadge } from '@/components/admin/AdminUI'
import Ikon from '@/components/Ikon'
import { toshkentDatetimeLocal } from '@/lib/sana'
import TestSavollarRoyxatMuharrir from './TestSavollarRoyxatMuharrir'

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

  const quizStandartId = kurslar.find((k) => k.slug === 'quiz-testlar' || k.turkumTuri === 'quiz')?.id || kurslar[0]?.id || ''
  const [testTuri, setTestTuri] = useState(tahrirTest?.testTuri || 'kurs')
  const [sinf, setSinf] = useState(tahrirTest?.sinf || 7)
  const [kursId, setKursId] = useState(tahrirTest?.kursId || kurslar[0]?.id || '')
  const [darsRaqam, setDarsRaqam] = useState(tahrirTest?.darsRaqam ?? 0)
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
      : (tahrirTest?.savolBankDanSoni || 0) > 0
        ? []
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
        let togriId = null
        const xomT = s.togriId ?? s.togri ?? s.togriIndeks ?? s.correct
        if (typeof xomT === 'number' && variantlar[xomT]) togriId = variantlar[xomT].id
        else if (typeof xomT === 'string') {
          const k = xomT.trim().toLowerCase()
          const harfMap = { a: 0, b: 1, c: 2, d: 3, e: 4, f: 5 }
          const byId = variantlar.find((v) => v.id === k)
          if (byId) togriId = byId.id
          else if (k in harfMap && variantlar[harfMap[k]]) togriId = variantlar[harfMap[k]].id
        }
        if (!togriId) {
          throw new Error(`${idx + 1}-savolda to‘g‘ri javob ("togri": "A".."D") noto‘g‘ri yoki yo‘q.`)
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
    } catch (e) {
      setXato(e?.message || 'JSON sintaksisi noto‘g‘ri. Qavslar va qo‘shtirnoqlarni tekshiring.')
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
          testTuri,
          sinf: testTuri === 'sinf' ? Number(sinf) || 7 : null,
          darsRaqam: testTuri === 'kurs' ? Number(darsRaqam) || 0 : 0,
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
          majburiyVideoId: testTuri === 'kurs' ? majburiyVideoId || null : null,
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
      title={tahrirTest ? 'Testni tahrirlash' : 'Yangi mavzu testi'}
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
            <label className="block text-xs font-semibold text-[var(--v3-xira)] mb-1">Test toifasi (Ruxsat turi)</label>
            <select
              value={testTuri}
              onChange={(e) => {
                const yangiTur = e.target.value
                setTestTuri(yangiTur)
                if (yangiTur !== 'kurs') {
                  setMajburiyVideoId('')
                  setDarsRaqam(0)
                  if (!qulflangan && quizStandartId) setKursId(quizStandartId)
                }
              }}
              className="v3-kirish w-full text-sm"
            >
              <option value="kurs">Kurs testi (Pullik kurs darsiga bog‘langan)</option>
              <option value="sinf">Sinf testi (Bepul bosqichda ochiq)</option>
              <option value="abituriyent">Abituriyent testi (Bepul bosqichda ochiq)</option>
            </select>
          </div>
          {testTuri === 'sinf' ? (
            <div>
              <label className="block text-xs font-semibold text-[var(--v3-xira)] mb-1">Sinf raqami *</label>
              <select
                value={sinf}
                onChange={(e) => setSinf(Number(e.target.value))}
                className="v3-kirish w-full text-sm"
                required
              >
                {[7, 8, 9, 10, 11, 5, 6].map((s) => (
                  <option key={s} value={s}>
                    {s}-sinf kimyo testi
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <div>
              <label className="block text-xs font-semibold text-[var(--v3-xira)] mb-1">Kurs / Guruh</label>
              <select
                value={kursId}
                disabled={qulflangan}
                onChange={(e) => {
                  const yangiKurs = e.target.value
                  setKursId(yangiKurs)
                  if (majburiyVideoId && !videolar.some((v) => v.id === majburiyVideoId && v.kursId === yangiKurs)) {
                    setMajburiyVideoId('')
                  }
                }}
                className="v3-kirish w-full text-sm disabled:opacity-60"
                required
              >
                {kurslar.map((k) => (
                  <option key={k.id} value={k.id}>
                    {k.nomi}
                  </option>
                ))}
              </select>
            </div>
          )}
          {testTuri === 'sinf' && (
            <div>
              <label className="block text-xs font-semibold text-[var(--v3-xira)] mb-1">Saqlash bo‘limi</label>
              <select
                value={kursId}
                disabled={qulflangan}
                onChange={(e) => setKursId(e.target.value)}
                className="v3-kirish w-full text-sm disabled:opacity-60"
                required
              >
                {kurslar.map((k) => (
                  <option key={k.id} value={k.id}>
                    {k.nomi}
                  </option>
                ))}
              </select>
            </div>
          )}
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
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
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
              <label className="block text-xs font-semibold text-[var(--v3-xira)] mb-1">Bankdan olinadigan savollar</label>
              <input
                type="number"
                min={0}
                max={200}
                disabled={qulflangan}
                value={savolBankDanSoni}
                onChange={(e) => {
                  const val = Number(e.target.value)
                  setSavolBankDanSoni(val)
                  if (val > 0 && savollar.length === 1 && !String(savollar[0]?.matn || '').trim()) {
                    setSavollar([])
                  }
                }}
                title="0 bo‘lsa, qo‘lda kiritilgan savollar ishlatiladi"
                className="v3-kirish w-full text-sm disabled:opacity-60"
              />
              <p className="mt-1 text-xs text-[var(--v3-xira)]">{savolBankDanSoni > 0 ? 'Tanlangan dars bankida kamida ' + savolBankDanSoni + ' ta faol savol bo‘lishi kerak.' : 'Qo‘lda yoki JSON orqali kiritilgan savollar ishlatiladi.'}</p>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[var(--v3-xira)] mb-1">Dars №</label>
              <input
                type="number"
                min={0}
                max={999}
                value={darsRaqam}
                onChange={(e) => setDarsRaqam(Number(e.target.value))}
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

        {testTuri === 'kurs' ? (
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
        ) : (
          <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-200">
            Bepul {testTuri === 'sinf' ? `${sinf}-sinf` : 'abituriyent'} testi barcha ro‘yxatdan o‘tgan foydalanuvchilarga video va dars qulfisiz ochiladi hamda Duel va Reyting bo‘limlarida qatnashadi.
          </div>
        )}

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
          <TestSavollarRoyxatMuharrir
            savollar={savollar}
            setSavollar={setSavollar}
            qulflangan={qulflangan}
            savolYangila={savolYangila}
            variantYangila={variantYangila}
            rasmBiriktir={rasmBiriktir}
            boshSavol={boshSavol}
          />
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
