'use client'

import { useCallback, useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { AdminBadge, AdminEmpty, AdminLoading, AdminPanel } from '@/components/admin/AdminUI'

function boshUsullarYarat(mavjud = []) {
  const list = Array.isArray(mavjud) ? mavjud : []
  const map = new Map(list.map((u) => [Number(u.usulRaqami), u]))
  const out = []
  for (let i = 1; i <= 10; i += 1) {
    const old = map.get(i)
    out.push({
      usulRaqami: i,
      nom: old?.nom || `${i}-usul`,
      startSec: old?.startSec != null ? String(old.startSec) : '',
      endSec: old?.endSec != null ? String(old.endSec) : '',
    })
  }
  return out
}

function boshRoyxatYarat(soni = 30, mavjud = []) {
  const map = new Map((mavjud || []).map((m) => [m.raqam, m]))
  const res = []
  for (let i = 1; i <= soni; i += 1) {
    const old = map.get(i)
    res.push({
      raqam: i,
      togriKalit: old?.togriKalit || '',
      muqobilMatn: Array.isArray(old?.muqobilKalitlar) ? old.muqobilKalitlar.join('; ') : '',
      usulRaqami: old?.usulRaqami || 1,
      ruxsatXatoFoiz: old?.ruxsatXatoFoiz ?? 2,
      shartMatn: old?.shartMatn || '',
      namunaMasalasi: old?.namunaMasalasi || '',
      daftarYechimRasmUrl: old?.daftarYechimRasmUrl || '',
      daftarYechimMatn: old?.daftarYechimMatn || '',
    })
  }
  return res
}

/**
 * Admin panel: v1 Masala to'plamlari, 1 ta umumiy PDF, 1..30 alohida kalit/usul/daftar yechimlari
 * va Claude Haiku vs Gemini+DeepSeek elaklash sinov maydonchasi.
 */
export default function MasalaBoshqaruviBolimi({ kurslar = [], onYangila = null }) {
  const [yuklanmoqda, setYuklanmoqda] = useState(true)
  const [toplamlar, setToplamlar] = useState([])
  const [provayderlar, setProvayderlar] = useState({ claudeHaiku: false, gemini: false, deepSeek: false })

  // Yangi to'plam formasi
  const [kursId, setKursId] = useState(kurslar[0]?.id || '')
  const [darsRaqam, setDarsRaqam] = useState('1')
  const [nomi, setNomi] = useState('')
  const [masalaSoni, setMasalaSoni] = useState('30')
  const [yashilMin, setYashilMin] = useState('26')
  const [binafshaMax, setBinafshaMax] = useState('4')
  const [majburiy, setMajburiy] = useState(true)
  const [alohidaDars, setAlohidaDars] = useState(true)
  const [pdfFayl, setPdfFayl] = useState(null)
  const [yaratmoqda, setYaratmoqda] = useState(false)

  // Tanlangan to'plam muharriri
  const [tanlanganToplam, setTanlanganToplam] = useState(null)
  const [usulVideolar, setUsulVideolar] = useState([])
  const [usullar, setUsullar] = useState(() => boshUsullarYarat([]))
  const [usullarJsonMatn, setUsullarJsonMatn] = useState('')
  const [uslubYoriqnomasi, setUslubYoriqnomasi] = useState('')
  const [usullarSaqlanmoqda, setUsullarSaqlanmoqda] = useState(false)
  const [savollar, setSavollar] = useState([])
  const [tezkorMatn, setTezkorMatn] = useState('')
  const [saqlanmoqda, setSaqlanmoqda] = useState(false)

  // Elaklash sinovi
  const [sinovFayllar, setSinovFayllar] = useState([])
  const [sinovIshlamoqda, setSinovIshlamoqda] = useState(false)
  const [sinovNatija, setSinovNatija] = useState({ gemini: null, claude: null })

  useEffect(() => {
    if (!kursId && kurslar[0]?.id) setKursId(kurslar[0].id)
  }, [kurslar, kursId])

  const yukla = useCallback(async () => {
    setYuklanmoqda(true)
    try {
      const res = await fetch('/api/admin/ilova-kurs/masala', { cache: 'no-store' })
      const data = await res.json().catch(() => ({}))
      if (res.ok && data?.success) {
        setToplamlar(data.toplamlar || [])
        if (data.provayderlar) setProvayderlar(data.provayderlar)
      }
    } catch {
      toast.error('Masala to‘plamlarini yuklab bo‘lmadi')
    } finally {
      setYuklanmoqda(false)
    }
  }, [])

  useEffect(() => {
    yukla()
  }, [yukla])

  const toplamniOch = async (id) => {
    try {
      const res = await fetch(`/api/admin/ilova-kurs/masala?toplamId=${encodeURIComponent(id)}`, {
        cache: 'no-store',
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok || !data?.toplam) {
        throw new Error(data.error || 'To‘plam topilmadi')
      }
      setTanlanganToplam(data.toplam)
      setUsulVideolar(Array.isArray(data.usulVideolar) ? data.usulVideolar : [])
      setUsullar(boshUsullarYarat(data.toplam.usulVaqtKodlari))
      setUslubYoriqnomasi(data.toplam.uslubYoriqnomasi || '')
      setUsullarJsonMatn('')
      setSavollar(boshRoyxatYarat(data.toplam.masalaSoni || 30, data.toplam.masalalar || []))
      setSinovNatija({ gemini: null, claude: null })
    } catch (e) {
      toast.error(e.message)
    }
  }

  const toplamYarat = async (e) => {
    e.preventDefault()
    if (!kursId || !nomi.trim()) {
      toast.error('Kurs va to‘plam nomini kiriting')
      return
    }
    setYaratmoqda(true)
    try {
      const fd = new FormData()
      fd.append('amal', 'toplam_yarat')
      fd.append('kursId', kursId)
      fd.append('darsRaqam', darsRaqam)
      fd.append('nomi', nomi.trim())
      fd.append('masalaSoni', masalaSoni)
      fd.append('yashilMin', yashilMin)
      fd.append('binafshaMax', binafshaMax)
      fd.append('majburiy', String(majburiy))
      fd.append('alohidaDars', String(alohidaDars))
      if (pdfFayl) fd.append('file', pdfFayl)

      const res = await fetch('/api/admin/ilova-kurs/masala', { method: 'POST', body: fd })
      const data = await res.json().catch(() => ({}))
      if (!res.ok || !data?.success) {
        throw new Error(data.error || 'Saqlashda xatolik')
      }
      toast.success('Yangi masala to‘plami yaratildi ✓')
      setNomi('')
      setPdfFayl(null)
      await yukla()
      if (data.toplam?.id) await toplamniOch(data.toplam.id)
      onYangila?.()
    } catch (err) {
      toast.error(err.message)
    } finally {
      setYaratmoqda(false)
    }
  }

  const tezkorImportQolla = () => {
    const matn = tezkorMatn.trim()
    if (!matn) return
    try {
      if (matn.startsWith('[')) {
        const arr = JSON.parse(matn)
        setSavollar((prev) =>
          prev.map((row) => {
            const top = arr.find((x) => Number(x.raqam) === row.raqam)
            return top
              ? {
                  ...row,
                  togriKalit: String(top.togriKalit ?? row.togriKalit),
                  muqobilMatn: Array.isArray(top.muqobilKalitlar)
                    ? top.muqobilKalitlar.join('; ')
                    : String(top.muqobilMatn ?? row.muqobilMatn),
                  usulRaqami: Number(top.usulRaqami) || row.usulRaqami,
                  ruxsatXatoFoiz: top.ruxsatXatoFoiz != null ? Number(top.ruxsatXatoFoiz) : row.ruxsatXatoFoiz,
                  shartMatn: top.shartMatn ?? row.shartMatn,
                  namunaMasalasi: top.namunaMasalasi ?? row.namunaMasalasi,
                  daftarYechimRasmUrl: top.daftarYechimRasmUrl ?? row.daftarYechimRasmUrl,
                  daftarYechimMatn: top.daftarYechimMatn ?? row.daftarYechimMatn,
                }
              : row
          }),
        )
        toast.success('JSON kalitlar jadvalga joylandi')
        return
      }
      const qatorlar = matn.split(/\r?\n/).filter(Boolean)
      const yangiMap = new Map()
      for (const q of qatorlar) {
        const [r, kalit, usul, muqobil, shart] = q.split('|').map((s) => (s || '').trim())
        const raq = parseInt(r, 10)
        if (raq > 0 && kalit) {
          yangiMap.set(raq, {
            kalit,
            usul: parseInt(usul || '1', 10) || 1,
            muqobil: muqobil || '',
            shart: shart || '',
          })
        }
      }
      setSavollar((prev) =>
        prev.map((row) => {
          const hit = yangiMap.get(row.raqam)
          return hit
            ? {
                ...row,
                togriKalit: hit.kalit,
                usulRaqami: hit.usul,
                ...(hit.muqobil ? { muqobilMatn: hit.muqobil } : {}),
                ...(hit.shart ? { shartMatn: hit.shart } : {}),
              }
            : row
        }),
      )
      toast.success(`${yangiMap.size} ta masala joylandi`)
    } catch {
      toast.error('Format xato: JSON array yoki "1|22.4 L|2|Shart" ko‘rinishida yozing')
    }
  }

  const usullarJsonQolla = () => {
    const raw = usullarJsonMatn.trim()
    if (!raw) return
    try {
      const parsed = JSON.parse(raw)
      const royxat = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.usullar) ? parsed.usullar : null
      if (!royxat && !parsed?.uslubYoriqnomasi) throw new Error('Massiv topilmadi')
      if (parsed?.uslubYoriqnomasi) {
        setUslubYoriqnomasi(String(parsed.uslubYoriqnomasi))
      }
      if (royxat) {
        setUsullar((prev) =>
          prev.map((row) => {
            const hit = royxat.find((x) => Number(x.usulRaqami ?? x.tur ?? x.raqam) === row.usulRaqami)
            if (!hit) return row
            return {
              ...row,
              nom: String(hit.nom ?? hit.nomi ?? row.nom).trim() || row.nom,
              startSec: hit.startSec != null ? String(Math.max(0, Math.floor(Number(hit.startSec) || 0))) : row.startSec,
              endSec: hit.endSec != null ? String(Math.max(0, Math.floor(Number(hit.endSec) || 0))) : row.endSec,
            }
          }),
        )
      }
      toast.success('Vaqt kodlari va ustoz metodikasi joylandi')
    } catch {
      toast.error('JSON formati xato: {"usullar":[...],"uslubYoriqnomasi":"..."} yoki massiv yuboring')
    }
  }

  const usullarniSaqla = async () => {
    if (!tanlanganToplam?.id) return
    const tayyor = usullar
      .filter((u) => u.startSec !== '' || u.endSec !== '' || (u.nom && u.nom !== `${u.usulRaqami}-usul`))
      .map((u) => ({
        usulRaqami: u.usulRaqami,
        nom: u.nom.trim() || `${u.usulRaqami}-usul`,
        startSec: u.startSec !== '' ? Math.max(0, Math.floor(Number(u.startSec) || 0)) : 0,
        endSec: u.endSec !== '' ? Math.floor(Number(u.endSec) || 0) : null,
      }))
    if (tayyor.length === 0 && !uslubYoriqnomasi.trim()) {
      toast.error('Kamida bitta usul vaqt kodi yoki ustoz metodikasini kiriting')
      return
    }
    setUsullarSaqlanmoqda(true)
    try {
      const res = await fetch('/api/admin/ilova-kurs/masala', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          amal: 'usullar_saqla',
          toplamId: tanlanganToplam.id,
          usullar: tayyor,
          uslubYoriqnomasi: uslubYoriqnomasi.trim(),
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok || !data?.success) throw new Error(data.error || 'Saqlanmadi')
      setUsullar(boshUsullarYarat(data.usulVaqtKodlari))
      setUslubYoriqnomasi(data.uslubYoriqnomasi || '')
      toast.success(`Vaqt kodlari va SI metodikasi saqlandi ✓`)
    } catch (e) {
      toast.error(e.message)
    } finally {
      setUsullarSaqlanmoqda(false)
    }
  }

  const savollarniSaqla = async () => {
    if (!tanlanganToplam?.id) return
    const tayyor = savollar
      .filter((s) => String(s.togriKalit || '').trim().length > 0)
      .map((s) => ({
        ...s,
        muqobilKalitlar: String(s.muqobilMatn || '')
          .split(';')
          .map((x) => x.trim())
          .filter(Boolean),
      }))
    if (tayyor.length === 0) {
      toast.error('Kamida bitta masala kalitini kiriting')
      return
    }
    setSaqlanmoqda(true)
    try {
      const res = await fetch('/api/admin/ilova-kurs/masala', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          amal: 'savollar_saqla',
          toplamId: tanlanganToplam.id,
          masalalar: tayyor,
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok || !data?.success) {
        throw new Error(data.error || 'Saqlashda xatolik')
      }
      toast.success(`${data.saqlandi} ta masala kaliti saqlandi ✓`)
      await yukla()
    } catch (e) {
      toast.error(e.message)
    } finally {
      setSaqlanmoqda(false)
    }
  }

  const yechimRasmYukla = async (raqam, file) => {
    if (!file) return
    const fd = new FormData()
    fd.append('file', file)
    try {
      const res = await fetch('/api/admin/ilova-kurs/fayl', { method: 'POST', body: fd })
      const data = await res.json().catch(() => ({}))
      if (!res.ok || !data?.url) {
        throw new Error(data.error || 'Rasm yuklanmadi')
      }
      setSavollar((prev) =>
        prev.map((row) => (row.raqam === raqam ? { ...row, daftarYechimRasmUrl: data.url } : row)),
      )
      toast.success(`${raqam}-masala daftar yechimi rasmi yuklandi`)
    } catch (e) {
      toast.error(e.message)
    }
  }

  const sinovOtkaz = async (provayder = 'gemini') => {
    if (!tanlanganToplam?.id || sinovFayllar.length === 0) {
      toast.error('Avval to‘plamni oching va namuna daftar rasmlarini tanlang')
      return
    }
    setSinovIshlamoqda(true)
    try {
      const fd = new FormData()
      fd.append('amal', 'elak_sinov')
      fd.append('toplamId', tanlanganToplam.id)
      fd.append('provayder', provayder)
      for (const f of sinovFayllar.slice(0, 6)) {
        fd.append('files', f)
      }
      const res = await fetch('/api/admin/ilova-kurs/masala', { method: 'POST', body: fd })
      const data = await res.json().catch(() => ({}))
      setSinovNatija((prev) => ({ ...prev, [provayder]: data }))
      if (data.success) {
        toast.success(`${provayder.toUpperCase()} sinovi tugadi (${data.vaqtMs} ms)`)
      } else {
        toast.error(data.xato || 'Sinov xato bilan tugadi')
      }
    } catch (e) {
      toast.error(e.message || 'Sinovda xatolik')
    } finally {
      setSinovIshlamoqda(false)
    }
  }

  const pdfAlmashtir = async (file) => {
    if (!tanlanganToplam?.id || !file) return
    const fd = new FormData()
    fd.append('amal', 'pdf_yangila')
    fd.append('toplamId', tanlanganToplam.id)
    fd.append('file', file)
    try {
      const res = await fetch('/api/admin/ilova-kurs/masala', { method: 'POST', body: fd })
      const data = await res.json().catch(() => ({}))
      if (!res.ok || !data?.success) throw new Error(data.error || 'PDF yuklanmadi')
      toast.success(`PDF yangilandi (${data.toplam?.pdfBetlar || 1} bet) ✓`)
      setTanlanganToplam((prev) => (prev ? { ...prev, pdfUrl: data.toplam?.pdfUrl, pdfBetlar: data.toplam?.pdfBetlar } : prev))
      await yukla()
    } catch (e) {
      toast.error(e.message)
    }
  }

  const alohidaDarsAlmashtir = async (toplam) => {
    const yangi = !toplam.alohidaDars
    const res = await fetch('/api/admin/ilova-kurs/masala', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ amal: 'toplam_sozla', id: toplam.id, alohidaDars: yangi }),
    })
    if (res.ok) {
      toast.success(yangi ? `${toplam.darsRaqam || ''}+ Alohida masala darsi qilindi` : 'Oddiy dars ichiga qaytarildi')
      await yukla()
      onYangila?.()
    } else {
      toast.error('Holatni yangilab bo‘lmadi')
    }
  }

  const toplamOchir = async (id) => {
    if (!confirm('Ushbu masala to‘plamini o‘chirmoqchimisiz?')) return
    const res = await fetch('/api/admin/ilova-kurs/masala', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ amal: 'ochir', id }),
    })
    if (res.ok) {
      toast.success('O‘chirildi')
      if (tanlanganToplam?.id === id) setTanlanganToplam(null)
      await yukla()
    }
  }

  if (yuklanmoqda) return <AdminLoading />

  return (
    <div className="space-y-5">
      {/* Provayder holatlari */}
      <AdminPanel>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-[var(--v3-matn)]">v1 Daftar Tekshiruv Provayderlari</h2>
            <p className="text-xs text-[var(--v3-xira)]">
              O‘quvchi oynasida provayder nomlari ko‘rinmaydi; admin panelda ikkalasini yonma-yon sinashingiz mumkin.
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

      {/* Yangi to'plam yaratish */}
      <AdminPanel>
        <h3 className="text-sm font-bold text-[var(--v3-matn)] mb-3">
          Yangi Masala To‘plami (1 ta umumiy PDF + 30 talik bank)
        </h3>
        <form onSubmit={toplamYarat} className="grid grid-cols-1 md:grid-cols-6 gap-3 items-end">
          <div className="md:col-span-2">
            <label className="block text-[11px] font-semibold text-[var(--v3-xira)] mb-1">Kurs / Chorak</label>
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
            <label className="block text-[11px] font-semibold text-[var(--v3-xira)] mb-1">Dars # (0 = umumiy)</label>
            <input
              type="number"
              min="0"
              value={darsRaqam}
              onChange={(e) => setDarsRaqam(e.target.value)}
              className="w-full rounded-xl border border-[var(--v3-chiziq)] bg-[var(--v3-yuza)] px-3 py-2 text-xs text-[var(--v3-matn)]"
            />
          </div>
          <div className="md:col-span-2">
            <label className="block text-[11px] font-semibold text-[var(--v3-xira)] mb-1">To‘plam nomi</label>
            <input
              value={nomi}
              onChange={(e) => setNomi(e.target.value)}
              placeholder="Masalan: 1-dars Gaz qonunlari (30 ta masala)"
              className="w-full rounded-xl border border-[var(--v3-chiziq)] bg-[var(--v3-yuza)] px-3 py-2 text-xs text-[var(--v3-matn)]"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-[var(--v3-xira)] mb-1">Soni / Yashil / Binafsha</label>
            <div className="grid grid-cols-3 gap-1">
              <input
                type="number"
                value={masalaSoni}
                onChange={(e) => setMasalaSoni(e.target.value)}
                title="Masala soni"
                className="rounded-lg border border-[var(--v3-chiziq)] bg-[var(--v3-yuza)] px-2 py-2 text-xs text-[var(--v3-matn)]"
              />
              <input
                type="number"
                value={yashilMin}
                onChange={(e) => setYashilMin(e.target.value)}
                title="Yashil min"
                className="rounded-lg border border-[var(--v3-chiziq)] bg-[var(--v3-yuza)] px-2 py-2 text-xs text-[var(--v3-matn)]"
              />
              <input
                type="number"
                value={binafshaMax}
                onChange={(e) => setBinafshaMax(e.target.value)}
                title="Binafsha max"
                className="rounded-lg border border-[var(--v3-chiziq)] bg-[var(--v3-yuza)] px-2 py-2 text-xs text-[var(--v3-matn)]"
              />
            </div>
          </div>

          <div className="md:col-span-4">
            <label className="block text-[11px] font-semibold text-[var(--v3-xira)] mb-1">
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
            Alohida masala darsi (masalan <span className="font-bold">18+ MASALA</span> sifatida {darsRaqam || 18}-darsdan keyin chiqadi)
          </label>
          <button type="submit" disabled={yaratmoqda} className="v3-tugma v3-tugma-asosiy text-xs py-2.5">
            {yaratmoqda ? 'Saqlanmoqda...' : 'To‘plam yaratish'}
          </button>
        </form>
      </AdminPanel>

      {/* Mavjud to'plamlar */}
      <AdminPanel>
        <h3 className="text-sm font-bold text-[var(--v3-matn)] mb-3">Mavjud To‘plamlar</h3>
        {toplamlar.length === 0 ? (
          <AdminEmpty
            ikon="kitob"
            title="Hali masala to‘plami yo‘q"
            description="Yuqoridagi forma orqali birinchi 30 talik to‘plamni yarating."
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {toplamlar.map((t) => (
              <div
                key={t.id}
                className={`rounded-xl border p-3.5 space-y-2 ${
                  tanlanganToplam?.id === t.id
                    ? 'border-[var(--v3-urgu)] bg-[var(--v3-yuza-2)]'
                    : 'border-[var(--v3-chiziq)] bg-[var(--v3-yuza)]'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-xs font-bold text-[var(--v3-matn)]">{t.nomi}</span>
                      {t.alohidaDars && (
                        <span className="rounded-md bg-amber-500/20 border border-amber-400/40 px-1.5 py-0.5 text-[10px] font-extrabold text-amber-300">
                          {t.darsRaqam > 0 ? `${t.darsRaqam}+ MASALA` : 'MASALA DARSI'}
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-[var(--v3-xira)]">
                      {t.kurs?.nomi} · {t.darsRaqam > 0 ? (t.alohidaDars ? `${t.darsRaqam}-darsdan keyin` : `${t.darsRaqam}-dars`) : 'Umumiy'}
                    </div>
                  </div>
                  <AdminBadge tone={t.pdfUrl ? 'success' : 'neutral'}>
                    {t.pdfUrl ? `${t.pdfBetlar} bet PDF` : 'PDF yo‘q'}
                  </AdminBadge>
                </div>
                <div className="text-[11px] text-[var(--v3-xira)]">
                  Kalitlar: {t._count?.masalalar || 0}/{t.masalaSoni} · Topshirganlar: {t._count?.topshiriqlar || 0}
                </div>
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => toplamniOch(t.id)}
                    className="v3-tugma v3-tugma-asosiy text-xs py-1.5 px-3"
                  >
                    Kalitlar va Sinov
                  </button>
                  <button
                    type="button"
                    onClick={() => alohidaDarsAlmashtir(t)}
                    className="rounded-lg border border-[var(--v3-chiziq)] px-2 py-1 text-[10.5px] font-semibold text-[var(--v3-xira)] hover:text-[var(--v3-matn)]"
                  >
                    {t.alohidaDars ? 'Dars ichiga olish' : '18+ Alohida qilish'}
                  </button>
                  <button
                    type="button"
                    onClick={() => toplamOchir(t.id)}
                    className="ml-auto text-xs text-rose-400 hover:underline"
                  >
                    O‘chirish
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </AdminPanel>

      {/* Tanlangan to'plam: Kalitlar + Usul + Daftar yechimi + Elaklash sinovi */}
      {tanlanganToplam && (
        <>
          <AdminPanel>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div>
                <h3 className="text-sm font-bold text-[var(--v3-matn)]">
                  {tanlanganToplam.nomi} — 1..{tanlanganToplam.masalaSoni} Kalitlar, Usul va Daftar Yechimlari
                </h3>
                <p className="text-[11px] text-[var(--v3-xira)]">
                  Har bir masala uchun alohida kalit, 1..10 namuna video usul raqami va ogohlantirishli daftar yechimini kiritib saqlang.
                </p>
                <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px]">
                  <span className="text-[var(--v3-xira)]">
                    PDF: {tanlanganToplam.pdfUrl ? `${tanlanganToplam.pdfBetlar || 1} bet yuklangan ✓` : 'Hali yuklanmagan'}
                  </span>
                  <label className="cursor-pointer rounded-lg border border-[var(--v3-chiziq)] px-2.5 py-1 text-[11px] font-semibold text-[var(--v3-matn)] hover:border-[var(--v3-urgu)]">
                    {tanlanganToplam.pdfUrl ? 'PDF ni almashtirish' : 'PDF yuklash'}
                    <input
                      type="file"
                      accept="application/pdf"
                      className="hidden"
                      onChange={(e) => pdfAlmashtir(e.target.files?.[0])}
                    />
                  </label>
                </div>
              </div>
              <button
                type="button"
                disabled={saqlanmoqda}
                onClick={savollarniSaqla}
                className="v3-tugma v3-tugma-asosiy text-xs py-2 px-4"
              >
                {saqlanmoqda ? 'Saqlanmoqda...' : 'Barcha kalitlarni saqlash ✓'}
              </button>
            </div>

            {/* 1..10 Usullar Vaqt Kodlari (bitta uzun R2 video uchun startSec/endSec) */}
            <div className="mb-4 rounded-xl border border-cyan-500/25 bg-[var(--v3-yuza)] p-3 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-bold text-[var(--v3-matn)]">
                    1..10 Usullar Vaqt Kodlari (<code>vaqt_kodlari.json</code>)
                  </div>
                  <div className="text-[11px] text-[var(--v3-xira)]">
                    Dars uchun bitta umumiy R2 video yuklang (bolim=usul, turRaqami=0 yoki 1) va har usul soniyasini kiriting.
                  </div>
                </div>
                <button
                  type="button"
                  disabled={usullarSaqlanmoqda}
                  onClick={usullarniSaqla}
                  className="v3-tugma v3-tugma-asosiy text-xs py-1.5 px-3"
                >
                  {usullarSaqlanmoqda ? 'Saqlanmoqda...' : 'Usullarni saqlash ✓'}
                </button>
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
                      className="w-16 rounded border border-[var(--v3-chiziq)] bg-transparent px-1.5 py-0.5 text-[11px] font-mono text-[var(--v3-matn)]"
                    />
                    <input
                      type="number"
                      min="0"
                      value={u.endSec}
                      onChange={(e) =>
                        setUsullar((p) => p.map((r) => (r.usulRaqami === u.usulRaqami ? { ...r, endSec: e.target.value } : r)))
                      }
                      placeholder="end"
                      className="w-16 rounded border border-[var(--v3-chiziq)] bg-transparent px-1.5 py-0.5 text-[11px] font-mono text-[var(--v3-matn)]"
                    />
                  </div>
                ))}
              </div>
              <div className="space-y-1 pt-1">
                <label className="block text-[11px] font-semibold text-cyan-300">
                  Daftar tekshiruvchi SI uchun ustoz metodikasi (<code>uslubYoriqnomasi</code>)
                </label>
                <textarea
                  rows={3}
                  value={uslubYoriqnomasi}
                  onChange={(e) => setUslubYoriqnomasi(e.target.value)}
                  placeholder="Masalan: Ushbu darsda zaryad balansi 3Ca^0 -> 3Ca^2+ + 6e- usulida yechiladi; Cl=35.5, N_A=6.02·10^23 olinadi; 1 mol H2O da 2 mol H-bog' hisoblanadi..."
                  className="w-full rounded-lg border border-[var(--v3-chiziq)] bg-transparent p-2 text-xs text-[var(--v3-matn)]"
                />
              </div>
            </div>

            {/* Tezkor import */}
            <div className="mb-4 rounded-xl border border-[var(--v3-chiziq)] bg-[var(--v3-yuza)] p-3 space-y-2">
              <div className="text-[11px] font-semibold text-[var(--v3-xira)]">
                Tezkor import (har qator: <code>raqam|kalit|usulRaqami|muqobil1; muqobil2|shart</code> yoki JSON)
              </div>
              <textarea
                rows={3}
                value={tezkorMatn}
                onChange={(e) => setTezkorMatn(e.target.value)}
                placeholder={'1|A|1|Fe3O4; 232|Temir oksid formulasini toping\n2|44 g|2|1 mol; D|1 mol CO2 massasi'}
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
                <thead className="sticky top-0 bg-[var(--v3-yuza-2)] text-[11px] text-[var(--v3-xira)]">
                  <tr>
                    <th className="py-2 px-2 text-left">#</th>
                    <th className="py-2 px-2 text-left">To‘g‘ri va Muqobil kalitlar</th>
                    <th className="py-2 px-2 text-left">Usul (1..10)</th>
                    <th className="py-2 px-2 text-left">Masala sharti / Namunasi</th>
                    <th className="py-2 px-2 text-left">Tayyor daftar yechimi (rasm / izoh)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--v3-chiziq)]">
                  {savollar.map((s) => {
                    const darsVidlar = usulVideolar.filter(
                      (v) => Number(v.darsRaqam) === Number(tanlanganToplam?.darsRaqam || 0),
                    )
                    const umumiyVid =
                      darsVidlar.find((v) => Number(v.turRaqami) === 0) ||
                      (darsVidlar.length === 1 ? darsVidlar[0] : darsVidlar.find((v) => Number(v.turRaqami) === 1))
                    const usulVid =
                      darsVidlar.find((v) => Number(v.turRaqami) === Number(s.usulRaqami)) ||
                      umumiyVid ||
                      usulVideolar.find((v) => Number(v.turRaqami) === Number(s.usulRaqami))
                    const vaqtObj = usullar.find((u) => u.usulRaqami === Number(s.usulRaqami))
                    return (
                    <tr key={s.raqam}>
                      <td className="py-2 px-2 font-bold text-[var(--v3-matn)] align-top">{s.raqam}</td>
                      <td className="py-2 px-2 space-y-1 align-top">
                        <input
                          value={s.togriKalit}
                          onChange={(e) =>
                            setSavollar((p) => p.map((r) => (r.raqam === s.raqam ? { ...r, togriKalit: e.target.value } : r)))
                          }
                          placeholder="Asosiy: 22.4 L yoki A"
                          className="w-36 rounded-lg border border-[var(--v3-chiziq)] bg-transparent px-2 py-1 text-xs text-[var(--v3-matn)]"
                        />
                        <input
                          value={s.muqobilMatn}
                          onChange={(e) =>
                            setSavollar((p) => p.map((r) => (r.raqam === s.raqam ? { ...r, muqobilMatn: e.target.value } : r)))
                          }
                          placeholder="Muqobil (; bilan): Fe3O4; 232"
                          className="w-36 rounded-lg border border-[var(--v3-chiziq)] bg-transparent px-2 py-1 text-[11px] text-[var(--v3-xira)]"
                        />
                      </td>
                      <td className="py-2 px-2 align-top space-y-1">
                        <input
                          type="number"
                          min="1"
                          max="20"
                          value={s.usulRaqami}
                          onChange={(e) =>
                            setSavollar((p) => p.map((r) => (r.raqam === s.raqam ? { ...r, usulRaqami: e.target.value } : r)))
                          }
                          className="w-16 rounded-lg border border-[var(--v3-chiziq)] bg-transparent px-2 py-1 text-xs text-[var(--v3-matn)]"
                        />
                        <div className={`text-[10px] ${usulVid ? 'text-emerald-400' : 'text-slate-400'}`}>
                          {usulVid
                            ? `✓ ${vaqtObj?.startSec !== '' ? `${vaqtObj.startSec}s · ` : ''}${usulVid.nomi.slice(0, 16)}`
                            : 'Video yo‘q'}
                        </div>
                      </td>
                      <td className="py-2 px-2 space-y-1 align-top">
                        <input
                          value={s.shartMatn}
                          onChange={(e) =>
                            setSavollar((p) => p.map((r) => (r.raqam === s.raqam ? { ...r, shartMatn: e.target.value } : r)))
                          }
                          placeholder="Masala sharti (raqam almashganda aniqlash uchun)"
                          className="w-full min-w-[200px] rounded-lg border border-[var(--v3-chiziq)] bg-transparent px-2 py-1 text-xs text-[var(--v3-matn)]"
                        />
                        <input
                          value={s.namunaMasalasi}
                          onChange={(e) =>
                            setSavollar((p) => p.map((r) => (r.raqam === s.raqam ? { ...r, namunaMasalasi: e.target.value } : r)))
                          }
                          placeholder="O‘xshash namuna matni (ixtiyoriy)"
                          className="w-full rounded-lg border border-[var(--v3-chiziq)] bg-transparent px-2 py-1 text-[11px] text-[var(--v3-xira)]"
                        />
                      </td>
                      <td className="py-2 px-2 space-y-1 align-top">
                        <div className="flex items-center gap-2">
                          <input
                            type="file"
                            accept="image/*"
                            onChange={(e) => yechimRasmYukla(s.raqam, e.target.files?.[0])}
                            className="text-[11px] max-w-[170px]"
                          />
                          {s.daftarYechimRasmUrl && (
                            <a
                              href={s.daftarYechimRasmUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="text-[11px] text-cyan-400 underline"
                            >
                              Rasm bor ✓
                            </a>
                          )}
                        </div>
                        <input
                          value={s.daftarYechimMatn}
                          onChange={(e) =>
                            setSavollar((p) => p.map((r) => (r.raqam === s.raqam ? { ...r, daftarYechimMatn: e.target.value } : r)))
                          }
                          placeholder="Yozma daftar izohi (ixtiyoriy)"
                          className="w-full min-w-[200px] rounded-lg border border-[var(--v3-chiziq)] bg-transparent px-2 py-1 text-[11px] text-[var(--v3-matn)]"
                        />
                      </td>
                    </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </AdminPanel>

          {/* Claude Haiku vs Gemini + DeepSeek Elaklash Sinov Maydonchasi */}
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
                {sinovIshlamoqda ? 'Ishlamoqda...' : 'Gemini 4 Hydrogen sinovi'}
              </button>
              <button
                type="button"
                disabled={sinovIshlamoqda || sinovFayllar.length === 0 || !provayderlar.claudeHaiku}
                onClick={() => sinovOtkaz('claude')}
                className="rounded-xl border border-amber-400/50 bg-amber-500/15 px-3.5 py-2 text-xs font-bold text-amber-300 disabled:opacity-40"
              >
                Claude Haiku 5.5 sinovi
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {[
                { key: 'gemini', title: 'Gemini 4 Hydrogen + DeepSeek' },
                { key: 'claude', title: 'Claude Haiku 5.5' },
              ].map((panel) => {
                const res = sinovNatija[panel.key]
                return (
                  <div key={panel.key} className="rounded-xl border border-[var(--v3-chiziq)] bg-[var(--v3-yuza)] p-3 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-[var(--v3-matn)]">{panel.title}</span>
                      {res?.vaqtMs && <AdminBadge tone="primary">{res.vaqtMs} ms</AdminBadge>}
                    </div>
                    {!res ? (
                      <p className="text-[11px] text-[var(--v3-xira)]">Hali sinov o‘tkazilmagan.</p>
                    ) : !res.success ? (
                      <p className="text-xs text-rose-400">{res.xato || 'Xatolik'}</p>
                    ) : (
                      <>
                        <div className="text-xs text-[var(--v3-matn)]">
                          🟢 {res.jami?.yashilSoni} · 🟣 {res.jami?.binafshaSoni} · ⚪ {res.jami?.kulrangSoni} · 🟡{' '}
                          {res.jami?.sariqSoni} · 🔴 {res.jami?.qizilSoni}
                        </div>
                        <div className="max-h-56 overflow-y-auto text-[11px] space-y-1">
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
      )}
    </div>
  )
}
