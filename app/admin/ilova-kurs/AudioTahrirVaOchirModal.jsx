'use client'

import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { AdminBadge, AdminModal } from '@/components/admin/AdminUI'

export default function AudioTahrirVaOchirModal({
  tahrirAudio,
  setTahrirAudio,
  ochirAudio,
  setOchirAudio,
  amalJarayon,
  setAmalJarayon,
  yukla,
  audioOchirTasdiqla,
}) {
  const [diktorNomi, setDiktorNomi] = useState('')
  const [diktorSlug, setDiktorSlug] = useState('')
  const [diktorTavsif, setDiktorTavsif] = useState('')
  const [diktorUrl, setDiktorUrl] = useState('')
  const [diktorR2, setDiktorR2] = useState('')
  const [diktorFayl, setDiktorFayl] = useState(null)
  const [diktorDavomiylik, setDiktorDavomiylik] = useState('')
  const [diktorManba, setDiktorManba] = useState('fayl')
  const [diktorStandart, setDiktorStandart] = useState(false)
  const [pdfFayl, setPdfFayl] = useState(null)
  const [pdfBetlar, setPdfBetlar] = useState('1')

  useEffect(() => {
    setDiktorNomi('')
    setDiktorSlug('')
    setDiktorTavsif('')
    setDiktorUrl('')
    setDiktorR2('')
    setDiktorFayl(null)
    setDiktorDavomiylik('')
    setDiktorManba('fayl')
    setDiktorStandart(false)
    setPdfFayl(null)
    setPdfBetlar(String(tahrirAudio?.pdfBetlar || 1))
  }, [tahrirAudio?.id, tahrirAudio?.pdfBetlar])

  const audioDavomiylikOlcha = (file) =>
    new Promise((resolve) => {
      try {
        const objUrl = URL.createObjectURL(file)
        const a = new Audio()
        a.preload = 'metadata'
        a.onloadedmetadata = () => {
          const d = Number.isFinite(a.duration) && a.duration > 0 ? Math.round(a.duration) : null
          URL.revokeObjectURL(objUrl)
          resolve(d)
        }
        a.onerror = () => {
          URL.revokeObjectURL(objUrl)
          resolve(null)
        }
        a.src = objUrl
      } catch {
        resolve(null)
      }
    })

  const ovozQosh = async (e) => {
    e.preventDefault()
    if (!tahrirAudio?.id || !diktorNomi.trim()) {
      toast.error('Diktor nomini kiriting')
      return
    }
    setAmalJarayon(true)
    try {
      let yakuniyManba = diktorManba
      let yakuniyR2 = diktorR2.trim()
      let yakuniyDavom = Number(diktorDavomiylik) > 0 ? Math.floor(Number(diktorDavomiylik)) : undefined
      let yakuniyHajm = undefined

      if (diktorManba === 'fayl') {
        if (!diktorFayl) {
          toast.error('Audio fayl tanlang')
          return
        }
        const preRes = await fetch('/api/admin/ilova-kurs/audio', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            amal: 'presign',
            kursId: tahrirAudio.kursId,
            faylNomi: diktorFayl.name,
            contentType: diktorFayl.type || 'audio/mpeg',
            hajmBayt: diktorFayl.size,
          }),
        })
        const preData = await preRes.json().catch(() => ({}))
        if (!preRes.ok || !preData.yuklashUrl) {
          toast.error(preData.error || 'R2 yuklash havolasi olinmadi')
          return
        }
        const putRes = await fetch(preData.yuklashUrl, {
          method: 'PUT',
          headers: { 'Content-Type': diktorFayl.type || 'audio/mpeg' },
          body: diktorFayl,
        })
        if (!putRes.ok) {
          toast.error('Audio faylni R2 ga yuklab bo‘lmadi')
          return
        }
        yakuniyManba = 'r2'
        yakuniyR2 = preData.r2Kalit
        yakuniyHajm = diktorFayl.size
        if (!yakuniyDavom) {
          const olchangan = await audioDavomiylikOlcha(diktorFayl)
          if (olchangan) yakuniyDavom = olchangan
        }
      }

      const res = await fetch('/api/admin/ilova-kurs/audio', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          amal: 'ovoz_saqla',
          audioId: tahrirAudio.id,
          diktorNomi: diktorNomi.trim(),
          diktorSlug: diktorSlug.trim() || undefined,
          diktorTavsif: diktorTavsif.trim() || undefined,
          manbaTuri: yakuniyManba,
          ...(yakuniyManba === 'r2' ? { r2Kalit: yakuniyR2 } : { audioUrl: diktorUrl.trim() }),
          ...(yakuniyDavom ? { davomiylikSoniya: yakuniyDavom } : {}),
          ...(yakuniyHajm ? { hajmBayt: yakuniyHajm } : {}),
          standart: diktorStandart,
        }),
      })
      const d = await res.json().catch(() => ({}))
      if (!res.ok) {
        toast.error(d.error || 'Diktor ovozini saqlab bo‘lmadi')
        return
      }
      toast.success('Diktor ovozi saqlandi')
      setDiktorNomi('')
      setDiktorSlug('')
      setDiktorTavsif('')
      setDiktorUrl('')
      setDiktorR2('')
      setDiktorFayl(null)
      setDiktorDavomiylik('')
      setDiktorStandart(false)
      if (d.ovoz) {
        const mavjud = (tahrirAudio.ovozlar || []).filter((o) => o.diktorSlug !== d.ovoz.diktorSlug)
        setTahrirAudio({ ...tahrirAudio, ovozlar: [...mavjud, d.ovoz] })
      }
      await yukla()
    } finally {
      setAmalJarayon(false)
    }
  }

  const pdfYukla = async (e) => {
    e.preventDefault()
    if (!tahrirAudio?.id || !pdfFayl) {
      toast.error('PDF fayl tanlang')
      return
    }
    setAmalJarayon(true)
    try {
      const preRes = await fetch('/api/admin/ilova-kurs/audio', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          amal: 'pdf_presign',
          audioId: tahrirAudio.id,
          hajmBayt: pdfFayl.size,
        }),
      })
      const pre = await preRes.json().catch(() => ({}))
      if (!preRes.ok || !pre.yuklashUrl) {
        toast.error(pre.error || 'PDF yuklash havolasi olinmadi')
        return
      }
      const putRes = await fetch(pre.yuklashUrl, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/pdf' },
        body: pdfFayl,
      })
      if (!putRes.ok) {
        toast.error('PDF faylni R2 ga yuklab bo‘lmadi')
        return
      }
      const saveRes = await fetch('/api/admin/ilova-kurs/audio', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          amal: 'pdf_saqla',
          audioId: tahrirAudio.id,
          pdfKalit: pre.pdfKalit,
          pdfBetlar: Math.max(1, Number(pdfBetlar) || 1),
        }),
      })
      const saved = await saveRes.json().catch(() => ({}))
      if (!saveRes.ok) {
        toast.error(saved.error || 'PDF saqlanmadi')
        return
      }
      toast.success('Bob PDF matni biriktirildi ✓')
      setPdfFayl(null)
      setTahrirAudio({ ...tahrirAudio, pdfKalit: pre.pdfKalit, pdfBetlar: Math.max(1, Number(pdfBetlar) || 1) })
      await yukla()
    } finally {
      setAmalJarayon(false)
    }
  }

  const pdfOchir = async () => {
    if (!tahrirAudio?.id) return
    setAmalJarayon(true)
    try {
      const res = await fetch('/api/admin/ilova-kurs/audio', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ amal: 'pdf_ochir', audioId: tahrirAudio.id }),
      })
      if (!res.ok) {
        toast.error('PDF o‘chirilmadi')
        return
      }
      toast.success('Bob PDF matni o‘chirildi')
      setTahrirAudio({ ...tahrirAudio, pdfKalit: null, pdfBetlar: 0 })
      await yukla()
    } finally {
      setAmalJarayon(false)
    }
  }

  const ovozOchir = async (ovozId) => {
    setAmalJarayon(true)
    try {
      const res = await fetch('/api/admin/ilova-kurs/audio', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ amal: 'ovoz_ochir', ovozId }),
      })
      const d = await res.json().catch(() => ({}))
      if (!res.ok) {
        toast.error(d.error || 'Diktor ovozini o‘chirib bo‘lmadi')
        return
      }
      toast.success('Diktor ovozi o‘chirildi')
      setTahrirAudio({
        ...tahrirAudio,
        ovozlar: (tahrirAudio.ovozlar || []).filter((o) => o.id !== ovozId),
      })
      await yukla()
    } finally {
      setAmalJarayon(false)
    }
  }

  return (
    <>
      <AdminModal open={Boolean(tahrirAudio)} onClose={() => setTahrirAudio(null)} title="Audio bob va diktor ovozlari" maxWidth="max-w-lg">
        {tahrirAudio && (
          <div className="space-y-4 text-xs">
            <form
              onSubmit={async (e) => {
                e.preventDefault()
                setAmalJarayon(true)
                try {
                  const res = await fetch('/api/admin/ilova-kurs/audio', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                      amal: 'tahrir',
                      id: tahrirAudio.id,
                      nomi: tahrirAudio.nomi,
                      darsRaqam: Number(tahrirAudio.darsRaqam) || 0,
                      davomiylikSoniya:
                        tahrirAudio.davomiylikSoniya === ''
                          ? null
                          : Math.max(0, Number(tahrirAudio.davomiylikSoniya) || 0),
                      tavsif: tahrirAudio.tavsif,
                      bepul: Boolean(tahrirAudio.bepul),
                    }),
                  })
                  const d = await res.json().catch(() => ({}))
                  if (!res.ok) {
                    toast.error(d.error || 'Yangilashda xatolik')
                    return
                  }
                  toast.success('Audio bob yangilandi')
                  setTahrirAudio(null)
                  await yukla()
                } finally {
                  setAmalJarayon(false)
                }
              }}
              className="space-y-3"
            >
              <div>
                <label className="block text-xs font-semibold text-[var(--v3-xira)] mb-1">Bob nomi</label>
                <input
                  type="text"
                  required
                  value={tahrirAudio.nomi}
                  onChange={(e) => setTahrirAudio({ ...tahrirAudio, nomi: e.target.value })}
                  className="v3-kirish w-full text-xs"
                />
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-semibold text-[var(--v3-xira)] mb-1">Bob №</label>
                  <input
                    type="number"
                    min="0"
                    value={tahrirAudio.darsRaqam}
                    onChange={(e) => setTahrirAudio({ ...tahrirAudio, darsRaqam: e.target.value })}
                    className="v3-kirish w-full text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[var(--v3-xira)] mb-1">Davomiylik (s)</label>
                  <input
                    type="number"
                    min="0"
                    value={tahrirAudio.davomiylikSoniya}
                    onChange={(e) => setTahrirAudio({ ...tahrirAudio, davomiylikSoniya: e.target.value })}
                    className="v3-kirish w-full text-xs"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[var(--v3-xira)] mb-1">Qisqa izoh</label>
                <textarea
                  rows={2}
                  value={tahrirAudio.tavsif}
                  onChange={(e) => setTahrirAudio({ ...tahrirAudio, tavsif: e.target.value })}
                  className="v3-kirish w-full text-xs"
                />
              </div>
              <label className="inline-flex items-center gap-2 cursor-pointer text-[var(--v3-matn)]">
                <input
                  type="checkbox"
                  checked={Boolean(tahrirAudio.bepul)}
                  onChange={(e) => setTahrirAudio({ ...tahrirAudio, bepul: e.target.checked })}
                />
                <span>Bepul bosqichda ochiq bob sifatida ruxsat berish</span>
              </label>
              <div className="flex justify-end gap-2 pt-1">
                <button type="button" onClick={() => setTahrirAudio(null)} className="v3-tugma text-xs py-1.5 px-3">Bekor</button>
                <button type="submit" disabled={amalJarayon} className="v3-tugma v3-tugma-asosiy text-xs py-1.5 px-4 disabled:opacity-50">
                  {amalJarayon ? 'Saqlanmoqda...' : 'Bobni saqlash'}
                </button>
              </div>
            </form>

            <div className="border-t border-[var(--v3-chiziq)] pt-3 space-y-2.5">
              <div className="font-bold text-[var(--v3-matn)]">Diktor ovozlari ({tahrirAudio.ovozlar?.length || 0})</div>
              {Array.isArray(tahrirAudio.ovozlar) && tahrirAudio.ovozlar.length > 0 && (
                <div className="space-y-1.5">
                  {tahrirAudio.ovozlar.map((o) => (
                    <div key={o.id || o.diktorSlug} className="flex items-center justify-between gap-2 rounded-lg border border-[var(--v3-chiziq)] bg-[var(--v3-yuza)] px-2.5 py-1.5">
                      <div className="min-w-0">
                        <div className="font-semibold text-[var(--v3-matn)] flex items-center gap-1.5">
                          <span>{o.diktorNomi}</span>
                          <span className="text-[var(--v3-xira)]">({o.diktorSlug})</span>
                          {o.standart && <AdminBadge tone="success">Asosiy</AdminBadge>}
                        </div>
                        {o.diktorTavsif && <div className="text-[11px] text-[var(--v3-xira)]">{o.diktorTavsif}</div>}
                      </div>
                      {o.id && (
                        <button
                          type="button"
                          disabled={amalJarayon}
                          onClick={() => ovozOchir(o.id)}
                          className="text-rose-400 hover:underline shrink-0"
                        >
                          O‘chirish
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}

              <form onSubmit={ovozQosh} className="rounded-xl border border-[var(--v3-chiziq)] bg-[var(--v3-yuza)] p-2.5 space-y-2">
                <div className="font-semibold text-[var(--v3-xira)]">Qo‘shimcha diktor ovozini biriktirish</div>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={diktorNomi}
                    onChange={(e) => setDiktorNomi(e.target.value)}
                    placeholder="Diktor nomi (masalan: Sardor)"
                    className="v3-kirish text-xs"
                  />
                  <input
                    type="text"
                    value={diktorSlug}
                    onChange={(e) => setDiktorSlug(e.target.value)}
                    placeholder="Slug (ixtiyoriy: sardor)"
                    className="v3-kirish text-xs"
                  />
                </div>
                <input
                  type="text"
                  value={diktorTavsif}
                  onChange={(e) => setDiktorTavsif(e.target.value)}
                  placeholder="Ovoz tavsifi (ixtiyoriy: Sokin ovoz)"
                  className="v3-kirish w-full text-xs"
                />
                <div className="flex items-center gap-2">
                  <select
                    value={diktorManba}
                    onChange={(e) => setDiktorManba(e.target.value)}
                    className="v3-kirish text-xs"
                  >
                    <option value="fayl">Fayl yuklash (R2)</option>
                    <option value="r2">R2 kaliti</option>
                    <option value="url">HTTPS URL</option>
                  </select>
                  {diktorManba === 'fayl' ? (
                    <input
                      type="file"
                      accept="audio/*"
                      onChange={async (e) => {
                        const f = e.target.files?.[0] || null
                        setDiktorFayl(f)
                        if (f) {
                          const d = await audioDavomiylikOlcha(f)
                          if (d) setDiktorDavomiylik(String(d))
                        }
                      }}
                      className="v3-kirish flex-1 text-xs"
                    />
                  ) : diktorManba === 'r2' ? (
                    <input
                      type="text"
                      value={diktorR2}
                      onChange={(e) => setDiktorR2(e.target.value)}
                      placeholder="ilova-kurs/audiolar/..."
                      className="v3-kirish flex-1 text-xs"
                    />
                  ) : (
                    <input
                      type="url"
                      value={diktorUrl}
                      onChange={(e) => setDiktorUrl(e.target.value)}
                      placeholder="https://.../ovoz.mp3"
                      className="v3-kirish flex-1 text-xs"
                    />
                  )}
                </div>
                <input
                  type="number"
                  min="0"
                  value={diktorDavomiylik}
                  onChange={(e) => setDiktorDavomiylik(e.target.value)}
                  placeholder="Davomiylik (soniya, faylda avtomatik o‘lchanadi)"
                  className="v3-kirish w-full text-xs"
                />
                <div className="flex items-center justify-between gap-2">
                  <label className="inline-flex items-center gap-1.5 cursor-pointer text-[var(--v3-xira)]">
                    <input
                      type="checkbox"
                      checked={diktorStandart}
                      onChange={(e) => setDiktorStandart(e.target.checked)}
                    />
                    <span>Asosiy ovoz qilish</span>
                  </label>
                  <button type="submit" disabled={amalJarayon} className="v3-tugma text-xs py-1 px-3">
                    Ovoz qo‘shish
                  </button>
                </div>
              </form>

              {/* Bob matni (Himoyalangan PDF) biriktirish */}
              <form onSubmit={pdfYukla} className="rounded-xl border border-[var(--v3-chiziq)] bg-[var(--v3-yuza)] p-2.5 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-[var(--v3-matn)]">📄 Bob matni (Himoyalangan PDF)</span>
                  {tahrirAudio.pdfKalit && (
                    <button
                      type="button"
                      disabled={amalJarayon}
                      onClick={pdfOchir}
                      className="text-rose-400 hover:underline text-[11px]"
                    >
                      PDF ni o‘chirish
                    </button>
                  )}
                </div>
                {tahrirAudio.pdfKalit && (
                  <div className="text-[11px] text-emerald-400">
                    Biriktirilgan ({tahrirAudio.pdfBetlar || 1} bet)
                  </div>
                )}
                <div className="flex items-center gap-2">
                  <input
                    type="file"
                    accept="application/pdf"
                    onChange={(e) => setPdfFayl(e.target.files?.[0] || null)}
                    className="v3-kirish flex-1 text-xs"
                  />
                  <input
                    type="number"
                    min="1"
                    max="500"
                    value={pdfBetlar}
                    onChange={(e) => setPdfBetlar(e.target.value)}
                    placeholder="Bet"
                    className="v3-kirish w-16 text-xs"
                    title="Betlar soni"
                  />
                  <button type="submit" disabled={amalJarayon || !pdfFayl} className="v3-tugma text-xs py-1 px-3 disabled:opacity-50">
                    Yuklash
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </AdminModal>

      <AdminModal open={Boolean(ochirAudio)} onClose={() => setOchirAudio(null)} title="Audio bobni o‘chirish" maxWidth="max-w-sm">
        <div className="space-y-3 text-xs">
          <p className="text-[var(--v3-matn-2)]">
            <strong className="text-[var(--v3-matn)]">{ochirAudio?.nomi}</strong> audio bobini o‘chirmoqchimisiz?
          </p>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setOchirAudio(null)} className="v3-tugma text-xs py-1.5 px-3">Bekor</button>
            <button
              type="button"
              disabled={amalJarayon}
              onClick={audioOchirTasdiqla}
              className="v3-tugma text-xs py-1.5 px-3 bg-rose-500/20 text-rose-200 border-rose-500/40 disabled:opacity-50"
            >
              {amalJarayon ? 'O‘chirilmoqda...' : 'Ha, o‘chirish'}
            </button>
          </div>
        </div>
      </AdminModal>
    </>
  )
}
