'use client'

import { useCallback, useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { AdminBadge, AdminEmpty, AdminLoading, AdminPanel } from '@/components/admin/AdminUI'
import AudioTahrirVaOchirModal from './AudioTahrirVaOchirModal'

function vaqtFormati(s = 0) {
  const n = Math.max(0, Math.floor(Number(s) || 0))
  return `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`
}

/**
 * Admin panelda Audio Kitoblar boblari (Vercel Blob <= 35 MB, Cloudflare R2 <= 200 MB yoki tashqi HTTPS URL) boshqaruvi.
 */
export default function AudioBoshqaruviBolimi({ kurslar = [], onYangila = null }) {
  const audioKursStandart =
    kurslar.find((k) => k.turkumTuri === 'audio' || k.slug === 'audio-kitoblar')?.id || kurslar[0]?.id || ''

  const [yuklanmoqda, setYuklanmoqda] = useState(true)
  const [audiolar, setAudiolar] = useState([])
  const [r2Tayyor, setR2Tayyor] = useState(false)

  const [kursId, setKursId] = useState(audioKursStandart)
  const [darsRaqam, setDarsRaqam] = useState('1')
  const [nomi, setNomi] = useState('')
  const [tavsif, setTavsif] = useState('')
  const [manbaUsul, setManbaUsul] = useState('blob') // blob | r2 | url
  const [audioFayl, setAudioFayl] = useState(null)
  const [audioUrl, setAudioUrl] = useState('')
  const [davomiylikSoniya, setDavomiylikSoniya] = useState('')
  const [bepul, setBepul] = useState(false)
  const [bepulFiltr, setBepulFiltr] = useState('')
  const [saqlanmoqda, setSaqlanmoqda] = useState(false)
  const [audioKursFiltr, setAudioKursFiltr] = useState('')
  const [tahrirAudio, setTahrirAudio] = useState(null)
  const [ochirAudio, setOchirAudio] = useState(null)
  const [amalJarayon, setAmalJarayon] = useState(false)

  useEffect(() => {
    if (!kursId && audioKursStandart) setKursId(audioKursStandart)
  }, [audioKursStandart, kursId])

  const yukla = useCallback(async () => {
    setYuklanmoqda(true)
    try {
      const res = await fetch('/api/admin/ilova-kurs/audio', { cache: 'no-store' })
      const data = await res.json().catch(() => ({}))
      if (res.ok && data?.success) {
        setAudiolar(data.audiolar || [])
        setR2Tayyor(Boolean(data.konfig?.r2Tayyor))
      }
    } catch {
      toast.error('Audio ro‘yxatini yuklab bo‘lmadi')
    } finally {
      setYuklanmoqda(false)
    }
  }, [])

  useEffect(() => {
    yukla()
  }, [yukla])

  const faylTanlash = (f) => {
    setAudioFayl(f || null)
    if (!f) return
    try {
      const tmpUrl = URL.createObjectURL(f)
      const a = document.createElement('audio')
      a.preload = 'metadata'
      a.src = tmpUrl
      a.onloadedmetadata = () => {
        if (Number.isFinite(a.duration) && a.duration > 0) {
          setDavomiylikSoniya(String(Math.round(a.duration)))
        }
        URL.revokeObjectURL(tmpUrl)
      }
      a.onerror = () => URL.revokeObjectURL(tmpUrl)
    } catch {}
  }

  const audioQoshish = async (e) => {
    e.preventDefault()
    if (!kursId || !nomi.trim()) {
      toast.error('Kurs va bob nomini kiriting')
      return
    }
    setSaqlanmoqda(true)
    try {
      if (manbaUsul === 'blob') {
        if (!audioFayl) throw new Error('Audio faylni tanlang')
        const fd = new FormData()
        fd.append('kursId', kursId)
        fd.append('darsRaqam', darsRaqam)
        fd.append('nomi', nomi.trim())
        fd.append('tavsif', tavsif.trim())
        if (davomiylikSoniya) fd.append('davomiylikSoniya', davomiylikSoniya)
        fd.append('bepul', bepul ? 'true' : 'false')
        fd.append('file', audioFayl)

        const res = await fetch('/api/admin/ilova-kurs/audio', { method: 'POST', body: fd })
        const data = await res.json().catch(() => ({}))
        if (!res.ok || !data?.success) throw new Error(data.error || 'Yuklashda xatolik')
      } else if (manbaUsul === 'r2') {
        if (!audioFayl) throw new Error('Audio faylni tanlang')
        const prep = await fetch('/api/admin/ilova-kurs/audio', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            amal: 'yuklash_tayyorla',
            kursId,
            darsRaqam,
            faylNomi: audioFayl.name,
            contentType: audioFayl.type || 'audio/mpeg',
            hajmBayt: audioFayl.size,
          }),
        })
        const prepData = await prep.json().catch(() => ({}))
        if (!prep.ok || !prepData?.yuklashUrl) throw new Error(prepData.error || 'R2 havolasi olinmadi')

        const putRes = await fetch(prepData.yuklashUrl, {
          method: 'PUT',
          headers: { 'Content-Type': audioFayl.type || 'audio/mpeg' },
          body: audioFayl,
        })
        if (!putRes.ok) throw new Error('R2 ga yuklashda xatolik')

        const saveRes = await fetch('/api/admin/ilova-kurs/audio', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            amal: 'yarat',
            kursId,
            darsRaqam,
            nomi: nomi.trim(),
            tavsif: tavsif.trim(),
            manbaTuri: 'r2',
            r2Kalit: prepData.r2Kalit,
            davomiylikSoniya,
            hajmBayt: audioFayl.size,
            bepul,
          }),
        })
        const saveData = await saveRes.json().catch(() => ({}))
        if (!saveRes.ok || !saveData?.success) throw new Error(saveData.error || 'Saqlashda xatolik')
      } else {
        if (!/^https?:\/\//i.test(audioUrl.trim())) throw new Error('To‘g‘ri HTTPS audio havola kiriting')
        const res = await fetch('/api/admin/ilova-kurs/audio', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            amal: 'yarat',
            kursId,
            darsRaqam,
            nomi: nomi.trim(),
            tavsif: tavsif.trim(),
            manbaTuri: 'url',
            audioUrl: audioUrl.trim(),
            davomiylikSoniya,
            bepul,
          }),
        })
        const data = await res.json().catch(() => ({}))
        if (!res.ok || !data?.success) throw new Error(data.error || 'Saqlashda xatolik')
      }

      toast.success('Audio bob qo‘shildi ✓')
      setNomi('')
      setTavsif('')
      setAudioFayl(null)
      setAudioUrl('')
      setDavomiylikSoniya('')
      setBepul(false)
      await yukla()
      onYangila?.()
    } catch (err) {
      toast.error(err.message || 'Xatolik')
    } finally {
      setSaqlanmoqda(false)
    }
  }

  const audioOchirTasdiqla = async () => {
    if (!ochirAudio) return
    setAmalJarayon(true)
    try {
      const res = await fetch('/api/admin/ilova-kurs/audio', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ amal: 'ochir', id: ochirAudio.id }),
      })
      const d = await res.json().catch(() => ({}))
      if (!res.ok) {
        toast.error(d.error || 'O‘chirishda xatolik')
        return
      }
      toast.success('O‘chirildi')
      setOchirAudio(null)
      await yukla()
    } finally {
      setAmalJarayon(false)
    }
  }

  const holatAlmashtir = async (id, joriy) => {
    const yangi = joriy === 'faol' ? 'qoralama' : 'faol'
    const res = await fetch('/api/admin/ilova-kurs/audio', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ amal: 'holat', id, holat: yangi }),
    })
    if (res.ok) await yukla()
  }

  const bepulAlmashtir = async (id, joriyBepul) => {
    const res = await fetch('/api/admin/ilova-kurs/audio', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ amal: 'bepul', id, bepul: !joriyBepul }),
    })
    if (res.ok) {
      toast.success(!joriyBepul ? 'Audiobob bepul foydalanuvchilarga ochildi' : 'Audiobob bepul ro‘yxatdan yopildi')
      await yukla()
      onYangila?.()
    }
  }

  if (yuklanmoqda) return <AdminLoading />

  return (
    <div className="space-y-5">
      <AdminPanel>
        <h3 className="text-sm font-bold text-[var(--v3-matn)] mb-3">Yangi Audio Kitob Bobi Qo‘shish</h3>
        <form onSubmit={audioQoshish} className="grid grid-cols-1 md:grid-cols-6 gap-3 items-end">
          <div className="md:col-span-2">
            <label className="block text-[11px] font-semibold text-[var(--v3-xira)] mb-1">Kurs / Bo‘lim</label>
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
            <label className="block text-[11px] font-semibold text-[var(--v3-xira)] mb-1">Bob #</label>
            <input
              type="number"
              min="0"
              value={darsRaqam}
              onChange={(e) => setDarsRaqam(e.target.value)}
              className="w-full rounded-xl border border-[var(--v3-chiziq)] bg-[var(--v3-yuza)] px-3 py-2 text-xs text-[var(--v3-matn)]"
            />
          </div>
          <div className="md:col-span-2">
            <label className="block text-[11px] font-semibold text-[var(--v3-xira)] mb-1">Bob nomi</label>
            <input
              value={nomi}
              onChange={(e) => setNomi(e.target.value)}
              placeholder="1-bob: Atom tuzilishi va davriy qonun"
              className="w-full rounded-xl border border-[var(--v3-chiziq)] bg-[var(--v3-yuza)] px-3 py-2 text-xs text-[var(--v3-matn)]"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-[var(--v3-xira)] mb-1">Davomiylik (s)</label>
            <input
              type="number"
              min="0"
              value={davomiylikSoniya}
              onChange={(e) => setDavomiylikSoniya(e.target.value)}
              placeholder="Avto"
              className="w-full rounded-xl border border-[var(--v3-chiziq)] bg-[var(--v3-yuza)] px-3 py-2 text-xs text-[var(--v3-matn)]"
            />
          </div>

          <div className="md:col-span-3">
            <label className="block text-[11px] font-semibold text-[var(--v3-xira)] mb-1">Qisqa izoh (ixtiyoriy)</label>
            <input
              value={tavsif}
              onChange={(e) => setTavsif(e.target.value)}
              placeholder="Yo‘lda tinglash uchun qisqacha nazariy tushuntirish"
              className="w-full rounded-xl border border-[var(--v3-chiziq)] bg-[var(--v3-yuza)] px-3 py-2 text-xs text-[var(--v3-matn)]"
            />
          </div>
          <div className="md:col-span-3">
            <label className="block text-[11px] font-semibold text-[var(--v3-xira)] mb-1">Yuklash usuli</label>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setManbaUsul('blob')}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold border ${manbaUsul === 'blob' ? 'border-[var(--v3-urgu)] bg-[var(--v3-yuza-2)] text-[var(--v3-matn)]' : 'border-[var(--v3-chiziq)] text-[var(--v3-xira)]'}`}
              >
                Fayl (≤35 MB)
              </button>
              <button
                type="button"
                disabled={!r2Tayyor}
                onClick={() => setManbaUsul('r2')}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold border disabled:opacity-40 ${manbaUsul === 'r2' ? 'border-[var(--v3-urgu)] bg-[var(--v3-yuza-2)] text-[var(--v3-matn)]' : 'border-[var(--v3-chiziq)] text-[var(--v3-xira)]'}`}
              >
                R2 (≤200 MB)
              </button>
              <button
                type="button"
                onClick={() => setManbaUsul('url')}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold border ${manbaUsul === 'url' ? 'border-[var(--v3-urgu)] bg-[var(--v3-yuza-2)] text-[var(--v3-matn)]' : 'border-[var(--v3-chiziq)] text-[var(--v3-xira)]'}`}
              >
                HTTPS URL
              </button>
            </div>
          </div>

          <div className="md:col-span-6">
            <label className="inline-flex items-center gap-2 text-xs text-[var(--v3-matn)] cursor-pointer">
              <input
                type="checkbox"
                checked={bepul}
                onChange={(e) => setBepul(e.target.checked)}
              />
              <span>Bepul bosqichda ochiq bob sifatida ko‘rsatish (belgilanmasa ilovada yopiq qoladi)</span>
            </label>
          </div>
          <div className="md:col-span-4">
            <label className="block text-[11px] font-semibold text-[var(--v3-xira)] mb-1">
              {manbaUsul === 'url' ? 'Audio HTTPS havolasi' : 'Audio fayl (mp3/m4a/ogg)'}
            </label>
            {manbaUsul === 'url' ? (
              <input
                value={audioUrl}
                onChange={(e) => setAudioUrl(e.target.value)}
                placeholder="https://.../dars1.mp3"
                className="w-full rounded-xl border border-[var(--v3-chiziq)] bg-[var(--v3-yuza)] px-3 py-2 text-xs text-[var(--v3-matn)]"
              />
            ) : (
              <input
                type="file"
                accept="audio/*"
                onChange={(e) => faylTanlash(e.target.files?.[0] || null)}
                className="w-full text-xs text-[var(--v3-matn)]"
              />
            )}
          </div>
          <div className="md:col-span-2">
            <button type="submit" disabled={saqlanmoqda} className="v3-tugma v3-tugma-asosiy w-full text-xs py-2.5">
              {saqlanmoqda ? 'Yuklanmoqda...' : 'Audio bobni saqlash ✓'}
            </button>
          </div>
        </form>
      </AdminPanel>

      <AdminPanel>
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div>
            <h3 className="text-sm font-bold text-[var(--v3-matn)]">Yuklangan Audio Boblar</h3>
            <p className="text-xs text-[var(--v3-xira)]">
              Bepul ochiq boblar: <strong className="text-emerald-300">{audiolar.filter((a) => a.bepul && a.holat === 'faol').length} ta</strong> / jami {audiolar.length} ta
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={bepulFiltr}
              onChange={(e) => setBepulFiltr(e.target.value)}
              aria-label="Bepul holati bo‘yicha filtrlash"
              className="rounded-xl border border-[var(--v3-chiziq)] bg-[var(--v3-yuza)] px-3 py-1.5 text-xs text-[var(--v3-matn)]"
            >
              <option value="">Barcha boblar</option>
              <option value="bepul">Faqat bepul ochiqlar</option>
              <option value="yopiq">Yopiq boblar</option>
            </select>
            <select
              value={audioKursFiltr}
              onChange={(e) => setAudioKursFiltr(e.target.value)}
              aria-label="Kurs bo‘yicha filtrlash"
              className="rounded-xl border border-[var(--v3-chiziq)] bg-[var(--v3-yuza)] px-3 py-1.5 text-xs text-[var(--v3-matn)]"
            >
              <option value="">Barcha kurslar ({audiolar.length})</option>
              {kurslar.map((k) => (
                <option key={k.id} value={k.id}>
                  {k.nomi}
                </option>
              ))}
            </select>
          </div>
        </div>
        {audiolar.filter((a) => (!audioKursFiltr || a.kursId === audioKursFiltr) && (!bepulFiltr || (bepulFiltr === 'bepul' ? a.bepul : !a.bepul))).length === 0 ? (
          <AdminEmpty
            ikon="ovoz"
            title="Mos audio boblar topilmadi"
            description="Yuqoridagi forma orqali MP3/M4A audio darslikni yuklang yoki filtrni tozalang."
          />
        ) : (
          <div className="space-y-2.5">
            {audiolar
              .filter((a) => (!audioKursFiltr || a.kursId === audioKursFiltr) && (!bepulFiltr || (bepulFiltr === 'bepul' ? a.bepul : !a.bepul)))
              .map((a) => (
                <div
                  key={a.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--v3-chiziq)] bg-[var(--v3-yuza)] p-3 text-xs"
                >
                  <div>
                    <div className="font-bold text-[var(--v3-matn)]">
                      {a.darsRaqam > 0 ? `${a.darsRaqam}-bob · ` : ''}
                      {a.nomi}
                    </div>
                    <div className="text-[11px] text-[var(--v3-xira)]">
                      {a.kurs?.nomi} · {vaqtFormati(a.davomiylikSoniya || 0)} · Manba: {a.manbaTuri.toUpperCase()} · Tinglaganlar:{' '}
                      {a._count?.tinglashlar || 0}
                      {Array.isArray(a.ovozlar) && a.ovozlar.length > 1
                        ? ` · ${a.ovozlar.length} diktor (${a.ovozlar.map((o) => o.diktorNomi).join(', ')})`
                        : ''}
                    </div>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => bepulAlmashtir(a.id, Boolean(a.bepul))}
                      title="Bepul bosqichda ko‘rsatish yoki yopish"
                    >
                      <AdminBadge tone={a.bepul ? 'primary' : 'warning'}>
                        {a.bepul ? 'Bepul ochiq' : 'Yopiq'}
                      </AdminBadge>
                    </button>
                    <button type="button" onClick={() => holatAlmashtir(a.id, a.holat)}>
                      <AdminBadge tone={a.holat === 'faol' ? 'success' : 'neutral'}>
                        {a.holat === 'faol' ? 'Faol' : 'Qoralama'}
                      </AdminBadge>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setTahrirAudio({
                          id: a.id,
                          nomi: a.nomi || '',
                          tavsif: a.tavsif || '',
                          darsRaqam: String(a.darsRaqam ?? 0),
                          davomiylikSoniya: String(a.davomiylikSoniya ?? 0),
                          bepul: Boolean(a.bepul),
                          ovozlar: Array.isArray(a.ovozlar) ? a.ovozlar : [],
                        })
                      }
                      className="text-sky-400 hover:underline"
                    >
                      Tahrir / Ovozlar
                    </button>
                    <button
                      type="button"
                      onClick={() => setOchirAudio({ id: a.id, nomi: a.nomi })}
                      className="text-rose-400 hover:underline"
                    >
                      O‘chirish
                    </button>
                  </div>
                </div>
              ))}
          </div>
        )}
      </AdminPanel>

      <AudioTahrirVaOchirModal
        tahrirAudio={tahrirAudio}
        setTahrirAudio={setTahrirAudio}
        ochirAudio={ochirAudio}
        setOchirAudio={setOchirAudio}
        amalJarayon={amalJarayon}
        setAmalJarayon={setAmalJarayon}
        yukla={yukla}
        audioOchirTasdiqla={audioOchirTasdiqla}
      />
    </div>
  )
}
