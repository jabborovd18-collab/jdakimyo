'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import toast from 'react-hot-toast'
import { csvQatorBol } from './MasalaYaratishFormasi'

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

export function useMasalaBoshqaruv({ kurslar, onYangila }) {
  const [yuklanmoqda, setYuklanmoqda] = useState(true)
  const [toplamlar, setToplamlar] = useState([])
  const [provayderlar, setProvayderlar] = useState({ claudeHaiku: false, gemini: false, deepSeek: false })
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

  const [tanlanganToplam, setTanlanganToplam] = useState(null)
  const [usulVideolar, setUsulVideolar] = useState([])
  const [usullar, setUsullar] = useState(() => boshUsullarYarat([]))
  const [usullarJsonMatn, setUsullarJsonMatn] = useState('')
  const [uslubYoriqnomasi, setUslubYoriqnomasi] = useState('')
  const [usullarSaqlanmoqda, setUsullarSaqlanmoqda] = useState(false)
  const [savollar, setSavollar] = useState([])
  const [tezkorMatn, setTezkorMatn] = useState('')
  const [saqlanmoqda, setSaqlanmoqda] = useState(false)
  const [saqlanmaganOzg, setSaqlanmaganOzg] = useState(false)
  const [sinovFayllar, setSinovFayllar] = useState([])
  const [sinovIshlamoqda, setSinovIshlamoqda] = useState(false)
  const [sinovNatija, setSinovNatija] = useState({ gemini: null, claude: null })
  const [navbatTopshiriqlar, setNavbatTopshiriqlar] = useState([])
  const [kutilayotganSoni, setKutilayotganSoni] = useState(0)
  const [sahifa, setSahifa] = useState(1)
  const [yanaBor, setYanaBor] = useState(false)
  const [navbatXato, setNavbatXato] = useState(false)
  const navbatSorov = useRef(0)
  const [navbatFiltr, filtrniTanla] = useState('tekshirilmoqda')
  const [ochiqTopshiriq, setOchiqTopshiriq] = useState(null)
  const [amalIshlamoqda, setAmalIshlamoqda] = useState(false)
  const [ochirModal, setOchirModal] = useState(null)
  const [tasdiqModal, setTasdiqModal] = useState(null)

  useEffect(() => { if (!kursId && kurslar[0]?.id) setKursId(kurslar[0].id) }, [kurslar, kursId])
  useEffect(() => {
    if (!saqlanmaganOzg || typeof window === 'undefined') return undefined
    const onUnload = (e) => { e.preventDefault(); e.returnValue = '' }
    window.addEventListener('beforeunload', onUnload)
    return () => window.removeEventListener('beforeunload', onUnload)
  }, [saqlanmaganOzg])

  const yukla = useCallback(async (filtr = navbatFiltr, fonmi = false) => {
    const tartib = ++navbatSorov.current
    if (!fonmi) setYuklanmoqda(true)
    try {
      const res = await fetch(`/api/admin/ilova-kurs/masala?sahifa=${sahifa}&holatFiltr=${encodeURIComponent(filtr)}`, { cache: 'no-store' })
      const data = await res.json().catch(() => ({}))
      if (tartib !== navbatSorov.current) return
      if (!res.ok || !data?.success) throw new Error()
      setNavbatXato(false)
      setYanaBor(Boolean(data.yanaBor))
      if (sahifa > 1 && !data.navbatTopshiriqlar?.length) {
        setSahifa(1)
        return
      }
      if (data.success) {
        setToplamlar(data.toplamlar || [])
        setNavbatTopshiriqlar(data.navbatTopshiriqlar || [])
        setKutilayotganSoni(Number(data.kutilayotganSoni) || 0)
        if (data.provayderlar) setProvayderlar(data.provayderlar)
      }
    } catch {
      if (tartib !== navbatSorov.current) return
      setNavbatXato(true)
      setYanaBor(false)
      setNavbatTopshiriqlar([])
      toast.error('Daftarlar olinmadi. «Yangilash»ni bosing.')
    } finally {
      if (tartib === navbatSorov.current) setYuklanmoqda(false)
    }
  }, [navbatFiltr, sahifa])

  useEffect(() => { yukla(navbatFiltr) }, [yukla, navbatFiltr])

  const toplamniOchHaqiqiy = async (id) => {
    try {
      const res = await fetch(`/api/admin/ilova-kurs/masala?toplamId=${encodeURIComponent(id)}`, { cache: 'no-store' })
      const data = await res.json().catch(() => ({}))
      if (!res.ok || !data?.toplam) throw new Error(data.error || 'To‘plam topilmadi')
      setTanlanganToplam(data.toplam)
      setUsulVideolar(Array.isArray(data.usulVideolar) ? data.usulVideolar : [])
      setUsullar(boshUsullarYarat(data.toplam.usulVaqtKodlari))
      setUslubYoriqnomasi(data.toplam.uslubYoriqnomasi || '')
      setUsullarJsonMatn('')
      setSavollar(boshRoyxatYarat(data.toplam.masalaSoni || 30, data.toplam.masalalar || []))
      setSinovNatija({ gemini: null, claude: null })
      setSaqlanmaganOzg(false)
    } catch (e) {
      toast.error(e.message)
    }
  }

  const toplamniOch = async (id) => {
    if (saqlanmaganOzg && tanlanganToplam && tanlanganToplam.id !== id) {
      setTasdiqModal({
        sarlavha: 'Saqlanmagan o‘zgarishlarni tashlab boshqa to‘plamga o‘tasizmi?',
        tugma: 'Ha, almashtirish',
        bajarish: () => toplamniOchHaqiqiy(id),
      })
      return
    }
    await toplamniOchHaqiqiy(id)
  }

  const toplamYarat = async (e) => {
    e.preventDefault()
    if (!kursId || !nomi.trim()) return toast.error('Kurs va to‘plam nomini kiriting')
    setYaratmoqda(true)
    try {
      const fd = new FormData()
      fd.append('amal', 'toplam_yarat')
      fd.append('kursId', kursId); fd.append('darsRaqam', darsRaqam); fd.append('nomi', nomi.trim())
      fd.append('masalaSoni', masalaSoni); fd.append('yashilMin', yashilMin); fd.append('binafshaMax', binafshaMax)
      fd.append('majburiy', String(majburiy)); fd.append('alohidaDars', String(alohidaDars))
      if (pdfFayl) fd.append('file', pdfFayl)
      const res = await fetch('/api/admin/ilova-kurs/masala', { method: 'POST', body: fd })
      const data = await res.json().catch(() => ({}))
      if (!res.ok || !data?.success) throw new Error(data.error || 'Saqlashda xatolik')
      toast.success('Yangi masala to‘plami yaratildi ✓')
      setNomi(''); setPdfFayl(null)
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
        setSavollar((prev) => prev.map((row) => {
          const top = arr.find((x) => Number(x.raqam) === row.raqam)
          return top ? {
            ...row,
            togriKalit: String(top.togriKalit ?? row.togriKalit),
            muqobilMatn: Array.isArray(top.muqobilKalitlar) ? top.muqobilKalitlar.join('; ') : String(top.muqobilMatn ?? row.muqobilMatn),
            usulRaqami: Number(top.usulRaqami) || row.usulRaqami,
            ruxsatXatoFoiz: top.ruxsatXatoFoiz != null ? Number(top.ruxsatXatoFoiz) : row.ruxsatXatoFoiz,
            shartMatn: top.shartMatn ?? row.shartMatn,
            namunaMasalasi: top.namunaMasalasi ?? row.namunaMasalasi,
            daftarYechimRasmUrl: top.daftarYechimRasmUrl ?? row.daftarYechimRasmUrl,
            daftarYechimMatn: top.daftarYechimMatn ?? row.daftarYechimMatn,
          } : row
        }))
        setSaqlanmaganOzg(true); toast.success('JSON kalitlar jadvalga joylandi'); return
      }
      const qatorlar = matn.split(/\r?\n/).filter(Boolean)
      const yangiMap = new Map()
      for (const q of qatorlar) {
        const bolaklar = q.includes('\t') ? q.split('\t').map((s) => s.trim()) : q.includes(';;') ? q.split(';;').map((s) => s.trim()) : q.includes('|') ? q.split('|').map((s) => (s || '').trim()) : csvQatorBol(q)
        const [r, kalit, usul, muqobil, shart] = bolaklar
        const raq = parseInt(r, 10)
        if (raq > 0 && kalit) yangiMap.set(raq, { kalit, usul: parseInt(usul || '1', 10) || 1, muqobil: muqobil || '', shart: shart || '' })
      }
      setSavollar((prev) => prev.map((row) => {
        const hit = yangiMap.get(row.raqam)
        return hit ? { ...row, togriKalit: hit.kalit, usulRaqami: hit.usul, ...(hit.muqobil ? { muqobilMatn: hit.muqobil } : {}), ...(hit.shart ? { shartMatn: hit.shart } : {}) } : row
      }))
      setSaqlanmaganOzg(true); toast.success(`${yangiMap.size} ta masala joylandi`)
    } catch {
      toast.error('Format xato: JSON array yoki "1;;22.4 L;;2;;Shart" ko‘rinishida yozing')
    }
  }

  const usullarJsonQolla = () => {
    const raw = usullarJsonMatn.trim(); if (!raw) return
    try {
      const parsed = JSON.parse(raw)
      const royxat = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.usullar) ? parsed.usullar : null
      if (!royxat && !parsed?.uslubYoriqnomasi) throw new Error('Massiv topilmadi')
      if (parsed?.uslubYoriqnomasi) setUslubYoriqnomasi(String(parsed.uslubYoriqnomasi))
      if (royxat) {
        setUsullar((prev) => prev.map((row) => {
          const hit = royxat.find((x) => Number(x.usulRaqami ?? x.tur ?? x.raqam) === row.usulRaqami)
          if (!hit) return row
          return {
            ...row,
            nom: String(hit.nom ?? hit.nomi ?? row.nom).trim() || row.nom,
            startSec: hit.startSec != null ? String(Math.max(0, Math.floor(Number(hit.startSec) || 0))) : row.startSec,
            endSec: hit.endSec != null ? String(Math.max(0, Math.floor(Number(hit.endSec) || 0))) : row.endSec,
          }
        }))
      }
      toast.success('Vaqt kodlari va ustoz metodikasi joylandi')
    } catch { toast.error('JSON formati xato') }
  }

  const usullarniSaqla = async () => {
    if (!tanlanganToplam?.id) return
    const tayyor = usullar.filter((u) => u.startSec !== '' || u.endSec !== '' || (u.nom && u.nom !== `${u.usulRaqami}-usul`)).map((u) => ({
      usulRaqami: u.usulRaqami,
      nom: u.nom.trim() || `${u.usulRaqami}-usul`,
      startSec: u.startSec !== '' ? Math.max(0, Math.floor(Number(u.startSec) || 0)) : 0,
      endSec: u.endSec !== '' ? Math.floor(Number(u.endSec) || 0) : null,
    }))
    if (tayyor.length === 0 && !uslubYoriqnomasi.trim()) return toast.error('Kamida bitta usul vaqt kodi yoki ustoz metodikasini kiriting')
    setUsullarSaqlanmoqda(true)
    try {
      const res = await fetch('/api/admin/ilova-kurs/masala', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ amal: 'usullar_saqla', toplamId: tanlanganToplam.id, usullar: tayyor, uslubYoriqnomasi: uslubYoriqnomasi.trim() }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok || !data?.success) throw new Error(data.error || 'Saqlanmadi')
      setUsullar(boshUsullarYarat(data.usulVaqtKodlari)); setUslubYoriqnomasi(data.uslubYoriqnomasi || '')
      toast.success('Vaqt kodlari va SI metodikasi saqlandi ✓')
    } catch (e) { toast.error(e.message) } finally { setUsullarSaqlanmoqda(false) }
  }

  const usullarniTozala = () => {
    if (!tanlanganToplam?.id) return
    setTasdiqModal({
      sarlavha: 'Barcha usul vaqt-kodlari va SI metodikasini tozalaysizmi?',
      tugma: 'Ha, tozalash',
      bajarish: async () => {
        setUsullarSaqlanmoqda(true)
        try {
          const res = await fetch('/api/admin/ilova-kurs/masala', {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ amal: 'usullar_saqla', toplamId: tanlanganToplam.id, usullar: [], uslubYoriqnomasi: '' }),
          })
          if (res.ok) { setUsullar(boshUsullarYarat([])); setUslubYoriqnomasi(''); toast.success('Usul vaqt kodlari tozalandi') }
        } finally { setUsullarSaqlanmoqda(false) }
      },
    })
  }

  const savollarniYuborHaqiqiy = async (tayyor, ochirish = []) => {
    setSaqlanmoqda(true)
    try {
      const res = await fetch('/api/admin/ilova-kurs/masala', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ amal: 'savollar_saqla', toplamId: tanlanganToplam.id, tahrir: tanlanganToplam.tahrir, masalalar: tayyor, ochirish }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok || !data?.success) throw new Error(data.error || 'Saqlashda xatolik')
      setTanlanganToplam(old => old?.id === tanlanganToplam.id ? { ...old, masalalar: tayyor, tahrir: data.tahrir } : old)
      setSaqlanmaganOzg(false); toast.success(tayyor.length ? `${data.saqlandi} ta masala kaliti saqlandi ✓` : 'Barcha kalitlar tozalandi ✓')
      await yukla()
    } catch (e) { toast.error(e.message) } finally { setSaqlanmoqda(false) }
  }

  const savollarniSaqla = async () => {
    if (!tanlanganToplam?.id) return
    const tayyor = savollar.filter((s) => String(s.togriKalit || '').trim().length > 0).map((s) => ({
      ...s, muqobilKalitlar: String(s.muqobilMatn || '').split(';').map((x) => x.trim()).filter(Boolean),
    }))
    const qoladi = new Set(tayyor.map(m => m.raqam))
    const ochirish = (tanlanganToplam.masalalar || []).map(m => m.raqam).filter(n => !qoladi.has(n))
    if (ochirish.length) {
      setTasdiqModal({
        sarlavha: ochirish.length + ' ta masala kaliti va biriktirilgan yechimlar o‘chadi. Raqamlar ' + ochirish.join(', ') + '. Davom etasizmi?',
        tugma: 'O‘chirish va saqlash', bajarish: () => savollarniYuborHaqiqiy(tayyor, ochirish),
      })
      return
    }
    if (!tayyor.length) return toast.error('Kamida bitta javob kiriting.')
    await savollarniYuborHaqiqiy(tayyor)
  }

  const yechimRasmYukla = async (raqam, file) => {
    if (!file) return
    const fd = new FormData(); fd.append('file', file)
    try {
      const res = await fetch('/api/admin/ilova-kurs/fayl', { method: 'POST', body: fd })
      const data = await res.json().catch(() => ({}))
      if (!res.ok || !data?.url) throw new Error(data.error || 'Rasm yuklanmadi')
      setSaqlanmaganOzg(true); setSavollar((prev) => prev.map((row) => (row.raqam === raqam ? { ...row, daftarYechimRasmUrl: data.url } : row)))
      toast.success(`${raqam}-masala daftar yechimi rasmi yuklandi — saqlashni bosing`)
    } catch (e) { toast.error(e.message) }
  }

  const sinovOtkaz = async (provayder = 'gemini') => {
    if (!tanlanganToplam?.id || sinovFayllar.length === 0) return toast.error('Avval to‘plamni oching va namuna daftar rasmlarini tanlang')
    setSinovIshlamoqda(true)
    try {
      const fd = new FormData(); fd.append('amal', 'elak_sinov'); fd.append('toplamId', tanlanganToplam.id); fd.append('provayder', provayder)
      for (const f of sinovFayllar.slice(0, 6)) fd.append('files', f)
      const res = await fetch('/api/admin/ilova-kurs/masala', { method: 'POST', body: fd })
      const data = await res.json().catch(() => ({}))
      setSinovNatija((prev) => ({ ...prev, [provayder]: data }))
      if (data.success) toast.success(`${provayder.toUpperCase()} sinovi tugadi (${data.vaqtMs} ms)`)
      else toast.error(data.xato || 'Sinov xato bilan tugadi')
    } catch (e) { toast.error(e.message || 'Sinovda xatolik') } finally { setSinovIshlamoqda(false) }
  }

  const pdfAlmashtir = async (file) => {
    if (!tanlanganToplam?.id || !file) return
    const fd = new FormData(); fd.append('amal', 'pdf_yangila'); fd.append('toplamId', tanlanganToplam.id); fd.append('file', file)
    try {
      const res = await fetch('/api/admin/ilova-kurs/masala', { method: 'POST', body: fd })
      const data = await res.json().catch(() => ({}))
      if (!res.ok || !data?.success) throw new Error(data.error || 'PDF yuklanmadi')
      toast.success(`PDF yangilandi (${data.toplam?.pdfBetlar || 1} bet) ✓`)
      setTanlanganToplam((prev) => (prev ? { ...prev, pdfUrl: data.toplam?.pdfUrl, pdfBetlar: data.toplam?.pdfBetlar } : prev))
      await yukla()
    } catch (e) { toast.error(e.message) }
  }

  const pdfOchir = () => {
    if (!tanlanganToplam?.id) return
    setTasdiqModal({
      sarlavha: 'To‘plam PDF faylini o‘chirasizmi?', tugma: 'Ha, o‘chirish',
      bajarish: async () => {
        const res = await fetch('/api/admin/ilova-kurs/masala', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ amal: 'pdf_ochir', toplamId: tanlanganToplam.id }) })
        if (res.ok) { toast.success('To‘plam PDF o‘chirildi'); setTanlanganToplam((p) => (p ? { ...p, pdfUrl: null, pdfBetlar: 1 } : p)); await yukla() }
      },
    })
  }

  const toplamSozlamaSaqla = async (payload) => {
    const res = await fetch('/api/admin/ilova-kurs/masala', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ amal: 'toplam_sozla', ...payload }) })
    const data = await res.json().catch(() => ({}))
    if (res.ok && data?.success) { toast.success('To‘plam sozlamalari saqlandi ✓'); await yukla(); onYangila?.(); return data.toplam }
    toast.error(data.error || 'Saqlanmadi'); return null
  }

  const alohidaDarsAlmashtir = async (toplam) => { await toplamSozlamaSaqla({ id: toplam.id, alohidaDars: !toplam.alohidaDars }) }
  const toplamOchirTasdiqla = async (id) => {
    const res = await fetch('/api/admin/ilova-kurs/masala', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ amal: 'ochir', id }) })
    if (res.ok) { toast.success('O‘chirildi'); if (tanlanganToplam?.id === id) { setTanlanganToplam(null); setSaqlanmaganOzg(false) } await yukla() }
  }

  const topshiriqniOch = async (topshiriqId, nishon = null, natijaId = null) => {
    setAmalIshlamoqda(true)
    try {
      const res = await fetch(`/api/admin/ilova-kurs/masala?topshiriqId=${encodeURIComponent(topshiriqId)}`, { cache: 'no-store' })
      const data = await res.json().catch(() => ({}))
      if (!res.ok || !data?.topshiriq) throw new Error(data.error || 'Topshiriq yuklanmadi')
      setOchiqTopshiriq({ ...data.topshiriq, nishon, natijaId })
    } catch (e) {
      toast.error(e.message)
    } finally {
      setAmalIshlamoqda(false)
    }
  }

  const qaytaTekshir = async (topshiriqId, provayder = 'auto') => {
    setAmalIshlamoqda(true)
    try {
      const res = await fetch('/api/admin/ilova-kurs/masala', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ amal: 'topshiriq_qayta_tekshir', topshiriqId, provayder }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok || !data?.success) {
        await yukla(navbatFiltr, true)
        if (ochiqTopshiriq?.id === topshiriqId) await topshiriqniOch(topshiriqId)
        throw new Error(data.error || 'Qayta tekshiruv xato bilan tugadi')
      }
      toast.success(`Qayta tekshirildi ✓ (${data.jami?.yashilSoni || 0} ta yashil)`)
      setOchiqTopshiriq(null)
      await yukla(navbatFiltr, true)
      onYangila?.()
    } catch (e) {
      toast.error(e.message)
    } finally {
      setAmalIshlamoqda(false)
    }
  }

  const qoldaBaholaSaqla = async (topshiriqId, baholar) => {
    setAmalIshlamoqda(true)
    try {
      const res = await fetch('/api/admin/ilova-kurs/masala', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ amal: 'topshiriq_qolda_bahola', topshiriqId, baholar,
          korilganVaqt: ochiqTopshiriq?.updatedAt, kalitVersiyasi: ochiqTopshiriq?.kalitVersiyasi }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok || !data?.success) throw new Error(data.error || 'Saqlashda xatolik')
      toast.success(`Qo‘lda baholandi va tasdiqlandi ✓ (${data.jami?.yashilSoni || 0} ta yashil)`)
      setOchiqTopshiriq(null)
      await yukla(navbatFiltr, true)
      onYangila?.()
    } catch (e) {
      toast.error(e.message)
    } finally {
      setAmalIshlamoqda(false)
    }
  }

  return {
    yuklanmoqda, toplamlar, provayderlar, kursId, setKursId, darsRaqam, setDarsRaqam, nomi, setNomi,
    masalaSoni, setMasalaSoni, yashilMin, setYashilMin, binafshaMax, setBinafshaMax, majburiy, setMajburiy,
    alohidaDars, setAlohidaDars, setPdfFayl, yaratmoqda, tanlanganToplam, setTanlanganToplam,
    usulVideolar, usullar, setUsullar, usullarJsonMatn, setUsullarJsonMatn, uslubYoriqnomasi, setUslubYoriqnomasi,
    usullarSaqlanmoqda, savollar, setSavollar, tezkorMatn, setTezkorMatn, saqlanmoqda, saqlanmaganOzg, setSaqlanmaganOzg,
    sinovFayllar, setSinovFayllar, sinovIshlamoqda, sinovNatija, ochirModal, setOchirModal, tasdiqModal, setTasdiqModal,
    sahifa, setSahifa, yanaBor, navbatXato, navbatTopshiriqlar, kutilayotganSoni, navbatFiltr,
    setNavbatFiltr: f => { setSahifa(1); filtrniTanla(f) }, ochiqTopshiriq, setOchiqTopshiriq,
    amalIshlamoqda, topshiriqniOch, qaytaTekshir, qoldaBaholaSaqla, navbatYangila: () => yukla(navbatFiltr, true),
    toplamniOch, toplamYarat, tezkorImportQolla, usullarJsonQolla, usullarniSaqla, usullarniTozala,
    savollarniSaqla, yechimRasmYukla, sinovOtkaz, pdfAlmashtir, pdfOchir, toplamSozlamaSaqla,
    alohidaDarsAlmashtir, toplamOchirTasdiqla,
  }
}
