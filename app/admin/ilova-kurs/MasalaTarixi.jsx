'use client'

import { useEffect, useState } from 'react'
import { AdminPanel } from '@/components/admin/AdminUI'

const api = '/api/admin/ilova-kurs/masala'
const rang = { toliq_togri:'Yashil', faqat_kalit:'Binafsha', yechilmagan:'Qizil', xato_yechilgan:'Sariq', yechim_togri_kalit_xato:'Kulrang' }
function vaqt(v) {
  return new Date(v).toLocaleString('uz-UZ', {timeZone:'Asia/Tashkent', day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit',second:'2-digit'})
}

export default function MasalaTarixi({ tanlov, tanla, och, band }) {
  const [tur, filtr] = useState('')
  const [q, qidir] = useState('')
  const [bet, sahifa] = useState(1)
  const [data, saqla] = useState(null)
  const [xato, ogoh] = useState('')
  const [son, yangila] = useState(0)
  const [ochiq, korsat] = useState(false)
  const [tasdiq, sorash] = useState(null)
  const [yopish, kut] = useState('')
  const uid = tanlov?.id || ''
  useEffect(() => {
    if (!tanlov) return
    document.getElementById('masala-tarixi')?.scrollIntoView({block:'start'})
    korsat(true)
    filtr('')
    qidir('')
    sahifa(1)
  }, [tanlov])
  useEffect(() => {
    const c = new AbortController()
    const params = new URLSearchParams({ jurnal:'1', ishtirokchi:uid, q, tur, bet:String(bet) })
    const ol = async () => {
      if (document.hidden) return
      try {
        const res = await fetch(api + '?' + params, { cache:'no-store', signal:c.signal })
        const d = await res.json()
        if (!res.ok || !Array.isArray(d.rows)) throw new Error()
        if (c.signal.aborted) return
        if (!d.rows.length && bet > 1) { sahifa(1); return }
        saqla(d)
        ogoh('')
      } catch { if (!c.signal.aborted) ogoh('Jurnal olinmadi. Yangilashni bosing.') }
    }
    saqla(null)
    const id = setTimeout(ol, q ? 350 : 0)
    const tick = ochiq && bet === 1 ? setInterval(ol,30000) : null
    document.addEventListener('visibilitychange',ol)
    return () => { clearTimeout(id); clearInterval(tick); c.abort(); document.removeEventListener('visibilitychange',ol) }
  }, [uid,q,tur,bet,son,ochiq])
  async function yop(id) {
    kut(id)
    try {
      const res = await fetch(api, {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({amal:'etiroz_yop',id})})
      if (!res.ok || !(await res.json()).success) throw new Error()
      yangila(n=>n+1)
    } catch { ogoh('Belgi saqlanmadi. Jurnalni yangilang.') }
    finally { kut('') }
  }
  const tugma='v3-tugma min-h-11 text-xs px-3 disabled:opacity-50'
  return <div id="masala-tarixi" className="scroll-mt-20 mb-4 font-sans"><AdminPanel>
    <div className="flex flex-wrap items-center gap-2">
      <button type="button" aria-expanded={ochiq} onClick={()=>korsat(!ochiq)} className="mr-auto min-h-11 text-sm font-bold">
        {ochiq ? '▾' : '▸'} O‘quvchi faoliyati
      </button>
      <button type="button" className={tugma} onClick={()=>{korsat(true);filtr('ochiq');sahifa(1);yangila(n=>n+1)}}>
        Ochiq e’tirozlar · {data?.soni ?? '…'}
      </button>
    </div>
    {xato && <p role="alert">{xato} <button type="button" className={tugma} onClick={()=>yangila(n=>n+1)}>Yangilash</button></p>}
    {ochiq && <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        {uid ? <button type="button" className={tugma} onClick={()=>{tanla(null);sahifa(1)}}>{tanlov.nom} · Barchaga qaytish</button> :
          <input type="search" className="min-h-11 min-w-0 flex-auto rounded-xl border border-[var(--v3-chiziq)] bg-transparent px-3 text-sm" placeholder="Ism yoki foydalanuvchi nomi" aria-label="O‘quvchini izlash" value={q} onChange={e=>{qidir(e.target.value);sahifa(1)}} />}
        <select aria-label="Faoliyat turi" className="min-h-11 rounded-xl bg-[var(--v3-fon)] px-2 text-sm" value={tur} onChange={e=>{filtr(e.target.value);sahifa(1)}}>
          <option value="">Barcha qadamlar</option><option value="natija">Natijalar</option><option value="ochiq">Ochiq e’tirozlar</option>
        </select>
        <button type="button" className={tugma} onClick={()=>yangila(n=>n+1)}>Yangilash</button>
      </div>
      <p className="text-xs text-[var(--v3-xira)]">Toshkent vaqti · Yangi qadamlar yuqorida. Birinchi sahifa 30 soniyada yangilanadi.</p>
      {!data && !xato && <p>Yuklanmoqda…</p>}
      {data?.rows.length === 0 && <p>Bu tanlov bo‘yicha yozuv yo‘q.</p>}
      <ol className="max-h-[60dvh] overflow-y-auto overscroll-contain divide-y divide-[var(--v3-chiziq)]">
        {data?.rows.map(r=>{
          const m=r.meta || {}
          const nom=r.user?.fullName || r.user?.username || 'O‘quvchi'
          const shikoyat=r.amal==='masala_etiroz'
          return <li key={r.id} className="grid gap-1 py-3 pr-2 text-sm break-words">
            <div className="flex flex-wrap items-center gap-x-3 text-xs text-[var(--v3-xira)]">
              <time>{vaqt(r.createdAt)}</time>
              <span>{shikoyat ? r.holat==='ochiq' ? 'Ochiq e’tiroz' : 'Ko‘rib chiqilgan' : r.amal==='masala_natija' ? 'Tasdiqlangan' : 'Ilovadagi qadam'}</span>
            </div>
            <div className="flex flex-wrap items-baseline gap-x-2">
              <button type="button" className="font-bold text-[var(--v3-urgu)] underline" onClick={()=>tanla({id:r.userId,nom})}>{nom} @{r.user?.username}</button>
              <strong>{m.raqam ? m.raqam + '-masala · ' : ''}{r.sarlavha}</strong>
            </div>
            <p className="text-xs">{m.dars ? m.dars+'-dars · ' : ''}{m.nomi}{m.soni ? ' · '+m.soni+' ta surat' : ''}{m.bet ? ' · '+m.bet+'-bet' : ''}{m.rang ? ' · '+rang[m.rang] : ''}</p>
            {m.qaytaBetlar?.length > 0 && <p>Qayta yuboriladigan betlar · {m.qaytaBetlar.join(', ')}</p>}
            {m.baholar?.length > 0 && <details>
              <summary className="cursor-pointer py-2 font-semibold">{m.yashil}/{m.baholar.length} to‘g‘ri · {m.otdi ? 'O‘tdi' : 'Davom etmoqda'}</summary>
              <div className="flex flex-wrap gap-2">{m.baholar.map(([n,k])=><span key={n} className="rounded-lg border border-[var(--v3-chiziq)] px-2 py-1 text-xs">{n} · {rang[k]}</span>)}</div>
            </details>}
            {m.topshiriqId && <div className="flex flex-wrap gap-2">
              <button type="button" disabled={band} className={tugma} onClick={()=>och(m.topshiriqId,m.raqam,m.natijaId)}>{m.raqam ? m.raqam+'-masalani ochish' : 'Joriy daftarni ochish'}</button>
              {shikoyat && r.holat==='ochiq' && <button type="button" disabled={!!yopish || band} className={tugma} onClick={()=>{ if(tasdiq===r.id) { sorash(null); yop(r.id) } else sorash(r.id) }}>{tasdiq===r.id ? 'Yopishni tasdiqlash' : 'Ko‘rib chiqildi'}</button>}
            </div>}
          </li>
        })}
      </ol>
      {(bet>1 || data?.yana) && <div className="flex items-center gap-3">
        <button type="button" className={tugma} disabled={bet===1} onClick={()=>sahifa(bet-1)}>Oldingi</button>
        {bet}-sahifa
        <button type="button" className={tugma} disabled={!data?.yana} onClick={()=>sahifa(bet+1)}>Keyingi</button>
      </div>}
    </div>}
  </AdminPanel></div>
}
