'use client'

import { useEffect, useRef, useState } from 'react'
import Ikon from '@/components/Ikon'
import s from './AzolarMarkazi.module.css'

const api = '/api/admin/ilova-kurs'
const filtr = { jami: 'Barchasi', faol: 'Faol', sinov: 'Sinovda', yaqin: '7 kunda tugaydi', tugagan: 'Tugagan', nofaol: 'To‘xtatilgan' }
const kunSana = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Tashkent', day: '2-digit', month: '2-digit', year: 'numeric' })
const sana = v => v ? kunSana.format(new Date(v)).replaceAll('/', '.') : 'Cheksiz'
const ism = u => String(u.fullName || u.username || u.userId || 'Ismsiz hisob')
function holati(a, vaqt) {
  if (!a) return 'yangi'
  if (a.holat !== 'faol') return 'nofaol'
  if (a.tugashAt && Date.parse(a.tugashAt) <= vaqt) return 'tugagan'
  return a.manba === 'trial' ? 'sinov' : 'faol'
}

function useRoyxat(params) {
  const [res, setRes] = useState({})
  const [son, setSon] = useState(0)
  const key = params && new URLSearchParams(params).toString()
  useEffect(() => {
    if (!key) return
    const c = new AbortController()
    const limit = setTimeout(() => {
      c.abort()
      setRes({ key, son, xato: 'Vaqt tugadi' })
    }, 15000)
    const timer = setTimeout(async () => {
      try {
        const r = await fetch(api + '?' + key, { signal: c.signal, cache: 'no-store' })
        const data = await r.json()
        if (!r.ok) throw new Error(data.error || 'Yuklab bo‘lmadi')
        if (!c.signal.aborted) setRes({ key, son, data })
      } catch (e) {
        if (!c.signal.aborted) setRes({ key, son, xato: e.message })
      } finally { clearTimeout(limit) }
    }, 260)
    return () => { clearTimeout(limit); clearTimeout(timer); c.abort() }
  }, [key, son])
  return { ...(key && res.key === key && res.son === son ? res : {}), qayta: () => setSon(n => n + 1) }
}

function Shaxs({ u }) {
  return <span className={s.shaxs}>
    <b aria-hidden="true">{ism(u).slice(0, 1).toUpperCase()}</b>
    <span><strong>{ism(u)}</strong><small>{[u.username && '@' + u.username, u.userId && 'ID ' + u.userId].filter(Boolean).join(' · ')}</small>
      {u.telegramUlanish?.username && u.telegramUlanish.username !== u.username && <small>Telegram · @{u.telegramUlanish.username}</small>}
    </span>
  </span>
}

function Kutish({ xato, qayta }) {
  return <div className={s.info} role="status">{xato ? <>Ma’lumot olinmadi. <button onClick={qayta}>Qayta urinish</button></> : 'Yuklanmoqda…'}</div>
}

function KursTanla({ kurslar, value, onChange, filtrmi }) {
  return <select aria-label={filtrmi ? 'Kurs filtri' : 'Biriktiriladigan kurs'} value={value} onChange={e => onChange(e.target.value)}>
    <option value="">{filtrmi ? 'Barcha kurslar' : 'Kurs yoki chorakni tanlang'}</option>
    {kurslar.filter(k => filtrmi || k.faol).map(k => {
      const ota = kurslar.find(o => o.id === k.otaId)
      return <option key={k.id} value={k.id}>{ota ? ota.nomi + ' / ' : ''}{k.nomi}{!k.faol && ' (yopiq)'}</option>
    })}
  </select>
}

const muddatTogri = v => /^(0|[1-9]\d{0,3})$/.test(v) && Number(v) <= 3650

function kursNomi(k, kurslar) {
  const ota = kurslar.find(o => o.id === k.otaId)
  return ota ? ota.nomi + ' / ' + k.nomi : k.nomi
}

function yuqoriKurslar(k, kurslar) {
  const ota = []
  let id = k.otaId
  while (id && ota.length < 9 && !ota.includes(id) && id !== k.id) {
    const kurs = kurslar.find(x => x.id === id)
    if (!kurs?.faol) break
    ota.push(id)
    id = kurs.otaId
  }
  return ota
}

function KopTanlov({ kurslar, talaba, almashtir, tanlangan, tanla }) {
  const [matn, setMatn] = useState('')
  const [izla, setIzla] = useState('')
  const q = matn.trim().replace(/^@/, '')
  const top = useRoyxat(!talaba && q.length >= 2 ? { royxat: 'talaba', q } : null)
  if (!talaba) return <>
    <label>1. O‘quvchini toping
      <input type="search" placeholder="Ism, login, ID, pochta yoki @Telegram" value={matn} onChange={e => setMatn(e.target.value)} />
    </label>
    {q.length < 2 ? <small>Kamida ikki belgi yozing.</small> : !top.data ? <Kutish {...top} /> : <>
      {top.data.odamlar.map(u => <button key={u.id} className={s.qator} onClick={() => almashtir(u)}><Shaxs u={u} />Tanlash</button>)}
      {!top.data.odamlar.length && <p>Hisob topilmadi. Ism yoki ID ni tekshiring.</p>}
      {top.data.kop && <small>Dastlabki 20 ta natija. Aniqroq ism yoki ID kiriting.</small>}
    </>}
  </>
  const faol = kurslar.filter(k => k.faol)
  const royxat = faol.filter(k => kursNomi(k, kurslar).toLowerCase().includes(izla.trim().toLowerCase()))
  const vaqt = Date.now()
  return <>
    <div className={s.qator}><Shaxs u={talaba} /><button onClick={() => { setIzla(''); setMatn(''); almashtir(null) }}>Almashtirish</button></div>
    <label>2. Kurslar · {tanlangan.length} ta tanlandi
      <input type="search" placeholder="Kurs yoki chorakni topish" value={izla} onChange={e => setIzla(e.target.value)} />
    </label>
    <small>Har bir kurs muddatini alohida o‘zgartirish mumkin. 0 kun cheksiz obunani bildiradi.</small>
    {tanlangan.filter(x => !muddatTogri(x.kun)).map(x => <p key={x.id} role="alert" className={s.xavf}>{x.nom} uchun 0 dan 3650 gacha butun kun kiriting.</p>)}
    {!royxat.length && <p>Faol kurs topilmadi.</p>}
    <div className={s.kurslar}>
      {royxat.map(k => {
        const nom = kursNomi(k, kurslar)
        const ota = yuqoriKurslar(k, faol)
        const a = talaba.kursAzoliklar.find(x => x.kursId === k.id)
        const h = holati(a, vaqt)
        const bor = tanlangan.find(x => x.id === k.id)
        const qamrov = talaba.kursAzoliklar.find(x => ota.includes(x.kursId) && holati(x, vaqt) === 'faol')
        const blok = h === 'faol' ? 'A’zo · ' + sana(a.tugashAt)
          : qamrov ? 'Asosiy kurs orqali ochiq · ' + sana(qamrov.tugashAt)
          : h === 'nofaol' && (!a.tugashAt || Date.parse(a.tugashAt) > vaqt) ? 'To‘xtatilgan · ro‘yxatdan davom ettiring'
          : tanlangan.some(x => ota.includes(x.id)) ? 'Asosiy kursga kiradi'
          : tanlangan.some(x => yuqoriKurslar(x, faol).includes(k.id)) ? 'Avval tanlangan chorakni olib tashlang' : ''
        const kun = String(k.obunaKun ?? 30)
        const umumiy = faol.some(x => x.otaId === k.id)
        const belgi = h === 'sinov' ? 'Sinovdan to‘liq obunaga' : umumiy ? 'Barcha ichki bo‘limlar bilan' : h === 'tugagan' ? 'Muddati tugagan' : ''
        return <div key={k.id} className={s.kurs} data-tanlandi={Boolean(bor)}>
          <label className={s.belgi}>
            <input type="checkbox" aria-label={nom} checked={Boolean(bor)} disabled={Boolean(blok)}
              onChange={() => tanla(bor ? tanlangan.filter(x => x.id !== k.id) :
                [...tanlangan, { id: k.id, otaId: k.otaId, nom, kun, azolik: a, belgi }])} />
            <span>{nom}<small>{blok || [belgi, bor ? '' : kun === '0' ? 'Cheksiz' : kun + ' kun'].filter(Boolean).join(' · ')}</small></span>
          </label>
          {bor && <div className={s.kun}>
            <input type="number" aria-label={nom + ' muddati'} min="0" max="3650" value={bor.kun}
              onChange={e => tanla(tanlangan.map(x => x.id === k.id ? { ...x, kun: e.target.value } : x))} />
            {bor.kun === '0' ? 'cheksiz' : 'kun'}
          </div>}
        </div>
      })}
    </div>
  </>
}

function Oyna({ amal, azo, kurslar, kurs, yop, saqlandi }) {
  const modal = useRef(null)
  const band = useRef(false)
  const kop = amal === 'kurslar'
  const [talaba, setTalaba] = useState(null)
  const [tanlangan, tanla] = useState([])
  const yangi = !azo && !kop
  const biriktir = amal === 'ber' || kop
  const [id, setId] = useState(azo?.kursId || kurslar.find(k => k.id === kurs && k.faol)?.id || '')
  const tanlov = kurslar.find(k => k.id === id)
  const [kun, setKun] = useState(String(tanlov?.obunaKun ?? 30))
  const [izoh, setIzoh] = useState('')
  const [xabar, setXabar] = useState(false)
  const [q, setQ] = useState('')
  const [guruh, setGuruh] = useState(azo ? [{ ...azo.user, azolik: azo }] : [])
  const [tekshir, setTekshir] = useState(!biriktir)
  const [nusxa, setNusxa] = useState('')
  const [jarayon, setJarayon] = useState(0)
  const [yakun, setYakun] = useState(null)
  const top = useRoyxat(yangi && !tekshir && id && q.trim().replace(/^@/, '').length >= 2 ? { royxat: 'talaba', q } : null)
  const muddat = kun === '0' ? 'Cheksiz' : kun + ' kun'
  const davom = biriktir && azo && holati(azo, Date.now()) === 'faol'
  const nom = { kurslar: 'Bir nechta kursga yozish', ber: yangi ? 'Kursga yozish' : davom ? 'Muddatni uzaytirish' : 'Kursni ochish', ochir: 'A’zolikni o‘chirish', faol: 'Davom ettirish', nofaol: 'Kirishni to‘xtatish' }[amal]
  useEffect(() => {
    const el = modal.current
    if (el && !el.open) el.showModal()
    return () => { if (el?.open) el.close() }
  }, [])
  const bekor = () => { if (!band.current) yop() }
  async function bajar() {
    if (band.current || !tekshir || yakun) return
    band.current = true
    const natija = []
    const ishlar = kop ? tanlangan.map(k => ({ u: talaba, k })) :
      guruh.map(u => ({ u, k: { id, kun, azolik: u.azolik } }))
    let toxtat = false
    for (const { u, k } of ishlar) {
      if (toxtat) {
        natija.push({ u, kurs: k, xato: 'Yuborilmadi. Aloqa va kirish huquqini tekshiring.' })
        continue
      }
      setJarayon(natija.length + 1)
      const body = biriktir ? { turi: 'azo_qosh', userId: u.id, kursId: k.id, obunaKun: Number(k.kun),
        uzaytir: Boolean(davom), kutilgan: k.azolik?.updatedAt ?? null, izoh, xabarYuborma: !xabar }
        : { turi: 'azo_holat', id: azo.id, holat: amal, amal, kutilgan: azo.updatedAt }
      const c = new AbortController()
      const limit = setTimeout(() => c.abort(), 30000)
      try {
        const r = await fetch(api, { method: 'POST', signal: c.signal, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
        const d = await r.json()
        toxtat = [401, 403, 429].includes(r.status) || r.status >= 500
        const xato = r.status >= 500 ? 'Natija noma’lum. Qayta yuborishdan oldin ro‘yxatni tekshiring.'
          : r.ok && d.success ? '' : d.error || 'Bajarilmadi'
        natija.push({ u, kurs: k, xato, azolik: d.azolik })
      } catch {
        toxtat = true
        natija.push({ u, kurs: k, xato: 'Natija noma’lum. Qayta yuborishdan oldin ro‘yxatni tekshiring.' })
      } finally { clearTimeout(limit) }
    }
    band.current = false
    setJarayon(0)
    setYakun(natija)
    if (modal.current) {
      modal.current.querySelector('[data-ichki]').scrollTop = 0
      saqlandi()
    }
  }
  const soni = kop ? tanlangan.length : guruh.length
  const togri = kop ? talaba && soni && tanlangan.every(k => muddatTogri(k.kun)) : id && soni && muddatTogri(kun)
  return <dialog ref={modal} aria-labelledby="azo-sarlavha" className={s.modal} onCancel={e => { e.preventDefault(); bekor() }}>
    <header><h2 id="azo-sarlavha">{yakun ? 'Amal natijasi' : tekshir && biriktir ? 'Ma’lumotlarni tekshiring' : nom}</h2>
      <button aria-label="Yopish" disabled={!!jarayon} onClick={bekor}><Ikon nom="yopish" olcham={18} /></button></header>
    <div data-ichki className={s.ichki}>
      {yakun ? <>
        <strong>{yakun.length} ta amaldan {yakun.filter(n => !n.xato).length} tasi tasdiqlandi</strong>
        {kop && <Shaxs u={talaba} />}
        {yakun.map(n => <div key={kop ? n.kurs.id : n.u.id}>{kop ? <strong>{n.kurs.nom}</strong> : <Shaxs u={n.u} />}<p className={n.xato ? s.xavf : s.yaxshi}>{n.xato || (n.azolik ? 'Obuna · ' + sana(n.azolik.tugashAt) : 'Bajarildi')}</p></div>)}
      </> : tekshir ? <>
        {kop ? <>
          <Shaxs u={talaba} />
          <strong>{soni} ta kurs · {xabar ? 'Har bir kurs uchun xabar yuboriladi' : 'Xabarsiz'}</strong>
          {tanlangan.map(k => <div className={s.qator} key={k.id}>
            <span>{k.nom}<small>{k.belgi}</small></span>
            <strong>{k.kun === '0' ? 'Cheksiz' : k.kun + ' kun'}
              {k.kun !== '0' && <small>{sana(Date.now() + Number(k.kun) * 86400000)} gacha</small>}</strong>
          </div>)}
          {izoh && <p>{izoh}</p>}
        </> : <>
        <strong>{tanlov ? kursNomi(tanlov, kurslar) : azo?.kurs.nomi}</strong>
        {biriktir && <p>{muddat} · {xabar ? 'O‘quvchiga xabar yuboriladi' : 'Xabarsiz'}{izoh && ' · ' + izoh}</p>}
        {amal === 'ochir' && <p className={s.xavf}>Bu kursdagi a’zolik butunlay o‘chadi. O‘quvchining hisobi saqlanadi.</p>}
        {amal === 'nofaol' && <p>O‘quvchining shu kursga kirishi to‘xtaydi. Obuna muddati o‘zgarishsiz qoladi.</p>}
        {amal === 'faol' && <p>Avvalgi obuna muddati saqlanadi.</p>}
        {guruh.map(u => <div key={u.id} className={s.qator}><Shaxs u={u} />{biriktir && <small>
          {holati(u.azolik, Date.now()) === 'sinov' && 'Sinovdan to‘liq obunaga · '}
          {kun === '0' ? 'Cheksiz' : sana((davom ? Date.parse(azo.tugashAt) : Date.now()) + Number(kun) * 86400000) + ' gacha'}</small>}</div>)}
        </>}
      </> : <>
        {kop ? <KopTanlov kurslar={kurslar} talaba={talaba} tanlangan={tanlangan} tanla={tanla}
          almashtir={u => { setTalaba(u); tanla([]); setIzoh(''); setXabar(false) }} /> : <>
        {yangi ? <>
          {!kurslar.some(k => k.faol) && <p>Avval «Kurslar» bo‘limida kursni faollashtiring.</p>}
          <label>1. Kurs yoki chorak<KursTanla kurslar={kurslar} value={id} onChange={v => {
            setId(v); setGuruh([]); setQ(''); setKun(String(kurslar.find(k => k.id === v)?.obunaKun ?? 30))
          }} /></label>
          <label>2. O‘quvchilar {guruh.length > 0 && '· ' + guruh.length + ' ta tanlandi'}
            <input type="search" disabled={!id} placeholder="Ism, login, ID, pochta yoki @Telegram" value={q} onChange={e => setQ(e.target.value)} /></label>
          {guruh.length > 0 && <div className={s.chip}>{guruh.map(u => <button key={u.id} onClick={() => setGuruh(guruh.filter(x => x.id !== u.id))}>{ism(u)} <Ikon nom="yopish" olcham={13} /></button>)}</div>}
          {id && q.trim().replace(/^@/, '').length >= 2 ? !top.data ? <Kutish {...top} /> : <div className={s.top}>
            {top.data.odamlar.map(u => {
              const azolik = u.kursAzoliklar.find(a => a.kursId === id)
              const ota = tanlov ? yuqoriKurslar(tanlov, kurslar) : []
              const ochiq = u.kursAzoliklar.some(a => ota.includes(a.kursId) && holati(a, Date.now()) === 'faol')
              const h = holati(azolik, Date.now())
              const pauza = h === 'nofaol' && (!azolik.tugashAt || Date.parse(azolik.tugashAt) > Date.now())
              const bor = guruh.some(x => x.id === u.id)
              return <button key={u.id} className={s.qator} aria-pressed={bor} disabled={!bor && (ochiq || h === 'faol' || pauza)} onClick={() => {
                setGuruh(bor ? guruh.filter(x => x.id !== u.id) : [...guruh, { ...u, azolik }])
              }}><Shaxs u={u} /><span>{bor ? 'Tanlandi' : ochiq ? 'Asosiy kurs orqali ochiq' : pauza ? 'To‘xtatilgan' : h === 'faol' ? 'A’zo' : h === 'sinov' ? 'Sinovda · tanlash' : 'Tanlash'}</span></button>
            })}
            {!top.data.odamlar.length && <div><p>Hisob topilmadi. O‘quvchi havola orqali hisob ochgach, qayta qidiring.</p>
              <button onClick={async () => {
                const link = 'https://www.jdakimyo.uz/ilova'
                try { await navigator.clipboard.writeText(link); setNusxa('Havola nusxalandi') } catch { setNusxa(link) }
              }}>Kirish havolasini nusxalash</button>
              <small role="status">{nusxa}</small><button onClick={top.qayta}>Qayta qidirish</button></div>}
            {top.data.kop && <small>Dastlabki 20 ta natija. Aniqroq ism yoki ID kiriting.</small>}
          </div> : <small>{id ? 'Kamida ikki belgi yozing. Bir nechta o‘quvchi tanlashingiz mumkin.' : 'Avval kursni tanlang.'}</small>}
        </> : <><Shaxs u={azo.user} /><strong>{azo.kurs.nomi} · {sana(azo.tugashAt)}</strong></>}
        <div role="group" aria-label="Muddat variantlari"><strong>{yangi && '3. '}Obuna muddati</strong>
          <div className={s.chip}>{[30, 90, 180, 365, 0].map(d => <button key={d} aria-pressed={kun === String(d)} onClick={() => setKun(String(d))}>{d ? d + ' kun' : 'Cheksiz'}</button>)}</div></div>
        <label>Boshqa muddat, kun hisobida<input type="number" min="0" max="3650" value={kun} onChange={e => setKun(e.target.value)} /></label>
        <small>{kun === '0' ? 'Kurs muddatsiz ochiladi.' : davom ? 'Kunlar joriy muddat oxiriga qo‘shiladi.' : '1 dan 3650 kungacha. Muddat bugundan hisoblanadi.'}</small>
        </>}
        {(!kop || talaba) && <>
        <label>Admin izohi<input maxLength={200} value={izoh} placeholder="Ixtiyoriy" onChange={e => setIzoh(e.target.value)} /></label>
        <label className={s.belgi}><input type="checkbox" checked={xabar} onChange={e => setXabar(e.target.checked)} /> Ilova va ulangan Telegram orqali xabar berish</label>
        </>}
      </>}
    </div>
    <footer>{!yakun && <button disabled={!!jarayon} onClick={tekshir && biriktir ? () => setTekshir(false) : bekor}>{tekshir && biriktir ? 'Orqaga' : 'Bekor qilish'}</button>}
      <button className={amal === 'ochir' && !yakun ? s.ochir : s.asosiy} disabled={!!jarayon || (!tekshir && !togri)} onClick={yakun ? bekor : tekshir ? bajar : () => { setTekshir(true); modal.current.querySelector('[data-ichki]').scrollTop = 0 }}>
        {yakun ? 'Yopish' :  jarayon ? jarayon + ' / ' + soni : tekshir ? biriktir ? 'Tasdiqlash (' + soni + ')' : nom : 'Tekshirish'}
      </button></footer>
  </dialog>
}

export default function AzolarMarkazi({ kurslar, kurs, setKurs, yangila }) {
  const [q, setQ] = useState('')
  const [page, setPage] = useState(1)
  const [holat, setHolat] = useState('jami')
  const [oyna, setOyna] = useState(null)
  const r = useRoyxat({ royxat: 'azolar', kurs, holat, page, q })
  const d = r.data
  const och = (amal, azo) => setOyna({ amal, azo })
  const tozala = () => { setPage(1); setQ(''); setKurs(''); setHolat('jami') }
  return <section className={s.panel}>
    <header><div><h2>O‘quvchilar</h2><small>Kurs a’zoliklari va obuna muddatlari</small></div>
      <div className={s.chip}>
      <button className={s.asosiy} onClick={() => och('kurslar')}>Bir nechta kursga yozish</button>
      <button onClick={() => och('ber')}><Ikon nom="qosh" olcham={17} />Guruhni kursga yozish</button></div></header>
    <div className={s.asbob}>
      <input type="search" value={q} placeholder="Ism, ID, login, pochta yoki Telegram" aria-label="A’zolarni qidirish" onChange={e => { setPage(1); setQ(e.target.value) }} />
      <KursTanla kurslar={kurslar} value={kurs} onChange={v => { setKurs(v); setPage(1) }} filtrmi />
      <button onClick={r.qayta}>Yangilash</button>
    </div>
    <div className={s.chip}>{Object.entries(filtr).map(([k, n]) =>
      <button key={k} aria-pressed={holat === k} onClick={() => { setHolat(k); setPage(1) }}>{n} <b>{d?.sonlar[k] ?? '…'}</b></button>)}</div>
    {!d ? <Kutish {...r} /> : !d.azolar.length ? <div className={s.info}>A’zolik topilmadi. <button onClick={tozala}>Filtrlarni tozalash</button></div> : <>
      <div className={s.satr + ' ' + s.ustun}><span>O‘quvchi</span><span>Kurs va izoh</span><span>Holat va muddat</span><span>Amallar</span></div>
      {d.azolar.map(a => {
        const kursInfo = kurslar.find(k => k.id === a.kursId)
        const h = holati(a, Date.parse(d.hozir))
        const tugagan = a.tugashAt && Date.parse(a.tugashAt) <= Date.parse(d.hozir)
        return <article key={a.id} className={s.satr}>
          <Shaxs u={a.user} />
          <div><strong>{kursInfo ? kursNomi(kursInfo, kurslar) : a.kurs.nomi}</strong><small>{a.kurs.faol ? ({ admin: 'Admin', trial: 'Sinov', karta_chek: 'Chek' }[a.manba] || a.manba) : 'Kurs yopiq'}</small>
            {a.izoh && <details><summary>Izoh</summary>{a.izoh}</details>}</div>
          <div><b data-holat={h}>{filtr[h]}</b><small>{sana(a.tugashAt)}</small></div>
          <div className={s.amallar}>
            {a.kurs.faol && (h !== 'faol' || a.tugashAt) && (h !== 'nofaol' || tugagan) &&
              <button onClick={() => och('ber', a)}>{h === 'faol' ? 'Uzaytirish' : h === 'sinov' ? 'To‘liq ochish' : 'Ochish'}</button>}
            {!tugagan && (h !== 'nofaol' || a.kurs.faol) &&
              <button onClick={() => och(h === 'nofaol' ? 'faol' : 'nofaol', a)}>{h === 'nofaol' ? 'Davom ettirish' : 'To‘xtatish'}</button>}
            <button className={s.xavf} onClick={() => och('ochir', a)}>O‘chirish</button>
          </div>
        </article>
      })}
      <footer><small>{d.sahifa} / {d.sahifalar} sahifa</small><button disabled={d.sahifa <= 1} onClick={() => setPage(d.sahifa - 1)}>Oldingi</button>
        <button disabled={d.sahifa >= d.sahifalar} onClick={() => setPage(d.sahifa + 1)}>Keyingi</button></footer>
    </>}
    {oyna && <Oyna {...oyna} kurslar={kurslar} kurs={kurs} yop={() => setOyna(null)} saqlandi={() => { r.qayta(); yangila() }} />}
  </section>
}
