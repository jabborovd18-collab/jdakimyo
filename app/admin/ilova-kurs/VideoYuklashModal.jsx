'use client'

import { useState } from 'react'
import toast from 'react-hot-toast'
import { AdminModal, AdminBadge } from '@/components/admin/AdminUI'
import Ikon from '@/components/Ikon'

export default function VideoYuklashModal({
  open,
  onClose,
  kurslar = [],
  tahrirVideo = null,
  konfig = {},
  saqlanganda,
}) {
  const [kursId, setKursId] = useState(tahrirVideo?.kursId || kurslar[0]?.id || '')
  const [bolim, setBolim] = useState(tahrirVideo?.bolim || 'usul')
  const [darsRaqam, setDarsRaqam] = useState(tahrirVideo?.darsRaqam ?? 18)
  const [turRaqami, setTurRaqami] = useState(tahrirVideo?.turRaqami ?? 1)
  const [nomi, setNomi] = useState(tahrirVideo?.nomi || '')
  const [tavsif, setTavsif] = useState(tahrirVideo?.tavsif || '')
  const [holat, setHolat] = useState(tahrirVideo?.holat || 'qoralama')
  const [majburiyKorish, setMajburiyKorish] = useState(Boolean(tahrirVideo?.majburiyKorish))
  const [tartib, setTartib] = useState(tahrirVideo?.tartib || 0)

  const [manbaTuri, setManbaTuri] = useState(tahrirVideo?.manbaTuri || (konfig?.r2Tayyor ? 'r2' : 'gdrive'))
  const [r2Kalit, setR2Kalit] = useState(tahrirVideo?.r2Kalit || '')
  const [driveHavola, setDriveHavola] = useState(tahrirVideo?.driveFileId || '')
  const [hajmBayt, setHajmBayt] = useState(tahrirVideo?.hajmBayt || null)
  const [davomiylikSoniya, setDavomiylikSoniya] = useState(tahrirVideo?.davomiylikSoniya || null)

  const [yuklashFoiz, setYuklashFoiz] = useState(0)
  const [yuklanmoqda, setYuklanmoqda] = useState(false)
  const [driveRoyxat, setDriveRoyxat] = useState([])
  const [driveQidirmoqda, setDriveQidirmoqda] = useState(false)
  const [saqlanmoqda, setSaqlanmoqda] = useState(false)

  const videoMuddatiniAniqlash = (file) =>
    new Promise((resolve) => {
      try {
        const el = document.createElement('video')
        el.preload = 'metadata'
        const url = URL.createObjectURL(file)
        el.onloadedmetadata = () => {
          const sec = Number.isFinite(el.duration) ? Math.round(el.duration) : null
          URL.revokeObjectURL(url)
          resolve(sec)
        }
        el.onerror = () => {
          URL.revokeObjectURL(url)
          resolve(null)
        }
        el.src = url
      } catch {
        resolve(null)
      }
    })

  const r2FaylTanlandi = async (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    if (file.size <= 0 || file.size > 500 * 1024 * 1024) {
      toast.error('Video hajmi 500 MB dan oshmasligi kerak.')
      e.target.value = ''
      return
    }
    const ext = file.name.toLowerCase().split('.').pop()
    const aniqlanganMime =
      file.type || (ext === 'webm' ? 'video/webm' : ext === 'mov' ? 'video/quicktime' : 'video/mp4')
    setYuklanmoqda(true)
    setYuklashFoiz(0)
    try {
      const sec = await videoMuddatiniAniqlash(file)
      if (sec) setDavomiylikSoniya(sec)
      setHajmBayt(file.size)
      if (!nomi.trim()) {
        setNomi(file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' '))
      }

      const prepRes = await fetch('/api/admin/ilova-kurs/video', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          amal: 'yuklash_tayyorla',
          kursId,
          darsRaqam,
          turRaqami,
          faylNomi: file.name,
          contentType: aniqlanganMime,
          hajmBayt: file.size,
        }),
      })
      const prep = await prepRes.json()
      if (!prepRes.ok) {
        toast.error(prep.error || 'R2 yuklash ruxsati olinmadi')
        return
      }

      await new Promise((resolve, reject) => {
        const xhr = new XMLHttpRequest()
        xhr.open('PUT', prep.url, true)
        xhr.setRequestHeader('Content-Type', aniqlanganMime)
        xhr.upload.onprogress = (ev) => {
          if (ev.lengthComputable) {
            setYuklashFoiz(Math.round((ev.loaded / ev.total) * 100))
          }
        }
        xhr.onload = () => {
          if (xhr.status >= 200 && xhr.status < 300) resolve(true)
          else reject(new Error(`R2 yuklash xatosi (${xhr.status}) — bucket CORS sozlanganini tekshiring`))
        }
        xhr.onerror = () => reject(new Error('R2 bilan tarmoq aloqasi uzildi (CORS yoki internet)'))
        xhr.send(file)
      })

      setR2Kalit(prep.kalit)
      setManbaTuri('r2')
      setYuklashFoiz(100)
      toast.success('Video to‘g‘ridan-to‘g‘ri Cloudflare R2 ga yuklandi!')
    } catch (err) {
      toast.error(err?.message || 'Yuklashda xatolik')
    } finally {
      setYuklanmoqda(false)
      e.target.value = ''
    }
  }

  const drivePapkaOlish = async () => {
    setDriveQidirmoqda(true)
    try {
      const res = await fetch('/api/admin/ilova-kurs/video?drive=1')
      const data = await res.json()
      if (!res.ok || !data.ok) {
        toast.error(data.error || 'Google Drive ro‘yxati olinmadi')
        return
      }
      setDriveRoyxat(data.fayllar || [])
    } finally {
      setDriveQidirmoqda(false)
    }
  }

  const driveDanR2ga = async (overrideId = null) => {
    const havola = overrideId || driveHavola
    if (!havola.trim()) {
      toast.error('Google Drive fayl havolasi yoki ID sini kiriting')
      return
    }
    setYuklanmoqda(true)
    try {
      const res = await fetch('/api/admin/ilova-kurs/video', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          amal: 'drive_dan_tort',
          kursId,
          darsRaqam,
          turRaqami,
          driveHavola: havola,
        }),
      })
      const data = await res.json()
      if (!res.ok) {
        toast.error(data.error || 'Drive dan R2 ga ko‘chirishda xatolik')
        return
      }
      setR2Kalit(data.kalit)
      setDriveHavola(data.driveFileId)
      setManbaTuri('r2')
      if (data.hajmBayt) setHajmBayt(data.hajmBayt)
      if (data.davomiylikSoniya) setDavomiylikSoniya(data.davomiylikSoniya)
      if (!nomi.trim() && data.tavsiyaNomi) setNomi(data.tavsiyaNomi)
      toast.success('Video Drive dan R2 ga ko‘chirildi!')
    } finally {
      setYuklanmoqda(false)
    }
  }

  const saqlash = async (e) => {
    e.preventDefault()
    setSaqlanmoqda(true)
    try {
      const res = await fetch('/api/admin/ilova-kurs/video', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          amal: 'saqla',
          id: tahrirVideo?.id || null,
          kursId,
          bolim,
          darsRaqam,
          turRaqami,
          nomi,
          tavsif,
          manbaTuri,
          r2Kalit: r2Kalit || null,
          driveHavola: driveHavola || null,
          hajmBayt,
          davomiylikSoniya,
          holat,
          majburiyKorish,
          tartib,
        }),
      })
      const data = await res.json()
      if (!res.ok) {
        toast.error(data.error || 'Saqlashda xatolik')
        return
      }
      toast.success('Video saqlandi')
      saqlanganda?.()
      onClose()
    } finally {
      setSaqlanmoqda(false)
    }
  }

  return (
    <AdminModal
      open={open}
      onClose={onClose}
      title={tahrirVideo ? 'Videoni tahrirlash' : 'Yangi video qo‘shish'}
      maxWidth="max-w-2xl"
    >
      <form onSubmit={saqlash} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-[var(--v3-xira)] mb-1">Kurs</label>
            <select
              value={kursId}
              onChange={(e) => setKursId(e.target.value)}
              className="v3-kirish w-full text-sm"
            >
              {kurslar.map((k) => (
                <option key={k.id} value={k.id}>
                  {k.nomi}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-[var(--v3-xira)] mb-1">Bo‘lim</label>
            <select
              value={bolim}
              onChange={(e) => {
                const v = e.target.value
                setBolim(v)
                if (v === 'dars') setMajburiyKorish(true)
              }}
              className="v3-kirish w-full text-sm"
            >
              <option value="usul">Masala usuli videosi</option>
              <option value="dars">Nazariy dars videosi (testni qulflaydi)</option>
              <option value="masala">Masala tahlili</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div>
            <label className="block text-xs font-semibold text-[var(--v3-xira)] mb-1">Dars raqami</label>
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
            <label className="block text-xs font-semibold text-[var(--v3-xira)] mb-1">Usul (tur) №</label>
            <input
              type="number"
              min={0}
              max={999}
              value={turRaqami}
              onChange={(e) => setTurRaqami(Number(e.target.value))}
              className="v3-kirish w-full text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[var(--v3-xira)] mb-1">Tartib</label>
            <input
              type="number"
              value={tartib}
              onChange={(e) => setTartib(Number(e.target.value))}
              className="v3-kirish w-full text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[var(--v3-xira)] mb-1">Holat</label>
            <select
              value={holat}
              onChange={(e) => setHolat(e.target.value)}
              className="v3-kirish w-full text-sm"
            >
              <option value="qoralama">Qoralama (Yashirin)</option>
              <option value="faol">Faol (Ko‘rinadi)</option>
              <option value="yopiq">Yopiq</option>
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-[var(--v3-xira)] mb-1">Video nomi</label>
          <input
            required
            value={nomi}
            onChange={(e) => setNomi(e.target.value)}
            placeholder="Masalan: 3-usul — Elektron formula yozish"
            className="v3-kirish w-full text-sm"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-[var(--v3-xira)] mb-1">Qisqa tavsif / qoida</label>
          <textarea
            rows={2}
            value={tavsif}
            onChange={(e) => setTavsif(e.target.value)}
            placeholder="O'quvchiga video tagida ko'rinadigan qisqa eslatma..."
            className="v3-kirish w-full text-sm"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
          <label className="inline-flex items-center gap-2 text-xs text-[var(--v3-xira)] cursor-pointer">
            <input
              type="checkbox"
              checked={bolim === 'dars' ? true : majburiyKorish}
              disabled={bolim === 'dars'}
              onChange={(e) => setMajburiyKorish(e.target.checked)}
            />
            <span>
              <strong className="text-[var(--v3-matn)]">Oxirigacha ko‘rish majburiy</strong> (
              {bolim === 'dars'
                ? 'nazariy video — dars testi avtomatik qulflanadi'
                : 'oldinga surish taqiqlanadi'}
              )
            </span>
          </label>
          <div>
            <label className="block text-[11px] font-semibold text-[var(--v3-xira)] mb-1">
              Davomiyligi (daqiqa — Drive nazariy video uchun tavsiya)
            </label>
            <input
              type="number"
              min={0}
              max={600}
              step={0.5}
              value={davomiylikSoniya ? Number((davomiylikSoniya / 60).toFixed(1)) : ''}
              onChange={(e) => {
                const val = Number(e.target.value)
                setDavomiylikSoniya(val > 0 ? Math.round(val * 60) : null)
              }}
              placeholder="Masalan: 15 (bo‘sh bo‘lsa 3 daq)"
              className="v3-kirish w-full text-xs"
            />
          </div>
        </div>

        {/* Manba turi tanlovi: Cloudflare R2 vs Google Drive */}
        <div className="rounded-xl border border-[var(--v3-chiziq)] bg-black/20 p-3.5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold text-[var(--v3-matn)]">Video manbasi</span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setManbaTuri('r2')}
                className={`rounded-lg px-2.5 py-1 text-xs font-bold ${
                  manbaTuri === 'r2' ? 'bg-cyan-500 text-slate-950' : 'bg-white/10 text-slate-300'
                }`}
              >
                Cloudflare R2 (Tavsiya)
              </button>
              <button
                type="button"
                onClick={() => setManbaTuri('gdrive')}
                className={`rounded-lg px-2.5 py-1 text-xs font-bold ${
                  manbaTuri === 'gdrive' ? 'bg-amber-400 text-slate-950' : 'bg-white/10 text-slate-300'
                }`}
              >
                Google Drive (Preview)
              </button>
            </div>
          </div>

          {manbaTuri === 'r2' && (
            <div className="space-y-2.5">
              {!konfig?.r2Tayyor && (
                <div className="rounded-lg border border-amber-500/35 bg-amber-500/10 px-3 py-2 text-[11px] text-amber-200">
                  Hozircha <code>R2_ACCOUNT_ID / R2_ACCESS_KEY_ID / R2_SECRET_ACCESS_KEY</code> .env ga kiritilmagan.
                  Kiritilgunicha «Google Drive (Preview)» rejimidan foydalanishingiz mumkin.
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2">
                <label className="v3-tugma text-xs py-1.5 px-3 cursor-pointer">
                  <Ikon nom="qosh" olcham={14} />
                  {yuklanmoqda ? `Yuklanmoqda (${yuklashFoiz}%)` : 'Kompyuterdan R2 ga yuklash'}
                  <input
                    type="file"
                    accept="video/mp4,video/webm,video/quicktime"
                    disabled={yuklanmoqda || !konfig?.r2Tayyor}
                    onChange={r2FaylTanlandi}
                    className="hidden"
                  />
                </label>
                {r2Kalit && <AdminBadge tone="success">R2 ga yuklangan</AdminBadge>}
              </div>

              {yuklanmoqda && yuklashFoiz > 0 && (
                <div className="h-2 w-full rounded-full bg-white/10 overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-cyan-400 to-fuchsia-400 transition-all"
                    style={{ width: `${yuklashFoiz}%` }}
                  />
                </div>
              )}

              {r2Kalit && (
                <div className="text-[11px] font-mono text-cyan-300 break-all">{r2Kalit}</div>
              )}
            </div>
          )}

          {/* 5 TB Google Drive arxiv / import bo'limi */}
          <div className="space-y-2 pt-2 border-t border-white/10">
            <label className="block text-[11px] font-semibold text-[var(--v3-xira)]">
              5 TB Google Drive havolasi yoki File ID {manbaTuri === 'r2' ? '(ixtiyoriy arxiv / R2 ga tortish)' : '(majburiy)'}
            </label>
            <div className="flex flex-wrap items-center gap-2">
              <input
                value={driveHavola}
                onChange={(e) => setDriveHavola(e.target.value)}
                placeholder="https://drive.google.com/file/d/.../view yoki File ID"
                className="v3-kirish flex-1 min-w-[200px] text-xs font-mono"
              />
              {konfig?.driveTayyor && (
                <button
                  type="button"
                  onClick={drivePapkaOlish}
                  disabled={driveQidirmoqda}
                  className="v3-tugma text-xs py-1.5 px-3"
                >
                  {driveQidirmoqda ? 'Olinmoqda...' : 'Drive papkani ko‘rish'}
                </button>
              )}
              {manbaTuri === 'r2' && konfig?.r2Tayyor && konfig?.driveTayyor && (
                <button
                  type="button"
                  disabled={yuklanmoqda}
                  onClick={() => driveDanR2ga()}
                  className="v3-tugma text-xs py-1.5 px-3 border-cyan-500/40 text-cyan-200"
                >
                  Drive → R2 ga ko‘chirish
                </button>
              )}
            </div>

            {driveRoyxat.length > 0 && (
              <div className="max-h-40 overflow-y-auto rounded-lg border border-white/10 bg-[#070b1a] divide-y divide-white/5">
                {driveRoyxat.map((f) => (
                  <div key={f.id} className="px-2.5 py-1.5 flex items-center justify-between gap-2 text-xs">
                    <div className="min-w-0">
                      <div className="truncate text-[var(--v3-matn)] font-medium">{f.nomi}</div>
                      <div className="text-[10px] text-[var(--v3-xira)]">
                        {(f.hajmBayt / 1024 / 1024).toFixed(1)} MB
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setDriveHavola(f.id)
                          if (!nomi.trim()) setNomi(f.nomi.replace(/\.[^.]+$/, ''))
                          if (f.davomiylikSoniya) setDavomiylikSoniya(f.davomiylikSoniya)
                          setHajmBayt(f.hajmBayt)
                        }}
                        className="v3-tugma text-[11px] py-1 px-2"
                      >
                        Tanlash
                      </button>
                      {konfig?.r2Tayyor && (
                        <button
                          type="button"
                          onClick={() => driveDanR2ga(f.id)}
                          className="v3-tugma text-[11px] py-1 px-2 text-cyan-200"
                        >
                          R2 ga
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className="v3-tugma text-xs py-2 px-4">
            Bekor qilish
          </button>
          <button
            type="submit"
            disabled={saqlanmoqda || yuklanmoqda}
            className="v3-tugma v3-tugma-asosiy text-xs py-2 px-5 disabled:opacity-40"
          >
            {saqlanmoqda ? 'Saqlanmoqda...' : 'Saqlash'}
          </button>
        </div>
      </form>
    </AdminModal>
  )
}
