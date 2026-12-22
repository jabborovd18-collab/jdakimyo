'use client'

import { useRef, useState } from 'react'
import shisha from './IlovaQuizShishasi.module.css'
import Ikon from '@/components/Ikon'

const sabablar = [
  ['matn', 'Savol matni tushunarsiz yoki xato'],
  ['javob_yoq', 'To‘g‘ri javob variantlarda yo‘q'],
  ['bir_nechta', 'Bir nechta javob to‘g‘ri ko‘rinadi'],
  ['rasm', 'Rasm ochilmadi yoki savolga mos emas'],
  ['formula', 'Formula yoki o‘lchov birligi xato'],
]

export default function IlovaSavolShikoyati({ testId, urinishId, savolId, onYubor }) {
  const oyna = useRef(null)
  const [sabab, setSabab] = useState('')
  const [izoh, setIzoh] = useState('')
  const [holat, setHolat] = useState('')
  const yubor = async (e) => {
    e.preventDefault()
    if (!onYubor || !sabab || holat === 'kutish') return
    setHolat('kutish')
    try {
      await onYubor({ testId, urinishId, savolId, sabab, izoh: izoh.trim() })
      setHolat('yuborildi')
      oyna.current?.close()
    } catch { setHolat('xato') }
  }
  return (
    <>
      <button type="button" onClick={() => { if (oyna.current && !oyna.current.open) oyna.current.showModal() }} aria-haspopup="dialog" aria-label={holat === 'yuborildi' ? 'Xabar yuborildi' : 'Savoldan shikoyat'} className={shisha.shikoyat + " inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-2 text-xs font-semibold text-[var(--ilova-text)]"}>
        <Ikon nom="bayroq" olcham={16} />{holat === 'yuborildi' ? 'Yuborildi' : 'Shikoyat'}
      </button>
      <dialog ref={oyna} aria-label="Savoldan shikoyat" className={shisha.xabar + " fixed inset-0 m-auto w-[calc(100%-2rem)] max-w-sm max-h-[88dvh] overflow-y-auto rounded-3xl border border-[var(--ilova-border)] bg-[var(--ilova-bg)] p-5 text-[var(--ilova-text)] shadow-2xl backdrop:bg-black/70"}>
        <form onSubmit={yubor} className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-lg font-extrabold">Savoldan shikoyat</h2>
            <button type="button" aria-label="Yopish" onClick={() => oyna.current.close()} className="grid h-11 w-11 place-items-center rounded-full border border-[var(--ilova-border)]"><Ikon nom="yopish" olcham={16} /></button>
          </div>
          <fieldset disabled={holat === 'kutish' || holat === 'yuborildi'}>
            <legend className="mb-2 text-sm font-bold">Qanday xato topdingiz?</legend>
            {sabablar.map(([id, nom]) => (
              <label key={id} className="flex min-h-[44px] items-center gap-3 border-b border-[var(--ilova-border)] py-2 text-sm">
                <input required type="radio" name="sabab" value={id} checked={sabab === id} onChange={() => setSabab(id)} className="accent-emerald-600" />{nom}
              </label>
            ))}
          </fieldset>
          <label className="block text-xs font-semibold">Izoh (ixtiyoriy) · {izoh.length}/600
            <textarea maxLength={600} value={izoh} onChange={(e) => setIzoh(e.target.value)} disabled={holat === 'kutish' || holat === 'yuborildi'} rows={2} className="mt-1 block w-full rounded-xl border border-[var(--ilova-border)] bg-[var(--ilova-surface)] p-2 text-base" />
          </label>
          <p role="status" className="text-xs text-[var(--ilova-muted)]">{!onYubor ? 'Xabar yuborish tez orada ochiladi.' : holat === 'xato' ? 'Yuborilmadi. Qayta urinib ko‘ring.' : holat === 'yuborildi' ? 'Xabaringiz yuborildi.' : ''}</p>
          <button type="submit" disabled={!onYubor || !sabab || holat === 'kutish' || holat === 'yuborildi'} className="jda-oq-qolsin min-h-[44px] w-full rounded-xl bg-emerald-800 text-sm font-bold text-white disabled:opacity-50">{holat === 'kutish' ? 'Yuborilmoqda…' : 'Yuborish'}</button>
        </form>
      </dialog>
    </>
  )
}
