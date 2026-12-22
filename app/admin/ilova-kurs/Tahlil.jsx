'use client'

import { useEffect, useRef, useState } from 'react'
import s from './Tahlil.module.css'

const tabs = {
  jami: 'Jami o‘quvchi',
  bepul: 'Bepul faollar',
  faol: 'Faol a’zolik bor',
  muddat: '7 kunda tugaydi',
  shikoyat: 'Savol shikoyati',
  masala: 'Masaladan o‘tmadi',
}
const start = { q: '', kurs: '', tur: 'jami', size: 25, page: 1 }
const date = (v) => (v ? new Date(v).toLocaleDateString('uz-UZ', { timeZone: 'Asia/Tashkent' }) : '—')
const son = (v) => (v === null || v === undefined ? '—' : v)

function useData(params) {
  const [result, save] = useState({})
  const [version, refresh] = useState(0)
  const url = '/api/admin/ilova-kurs/tahlil?' + new URLSearchParams(params)
  const key = version + url
  useEffect(() => {
    const controller = new AbortController()
    const timer = setTimeout(async () => {
      try {
        const r = await fetch(url, { signal: controller.signal, cache: 'no-store' })
        const data = await r.json()
        if (!controller.signal.aborted) save(r.ok ? { key, data } : { key, error: data.error || 'Qayta urinib ko‘ring.' })
      } catch {
        if (!controller.signal.aborted) save({ key, error: 'Ma’lumot kelmadi. Ulanishni tekshiring.' })
      }
    }, params.q ? 300 : 0)
    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [key, url, params.q])
  return { ...(result.key === key ? result : {}), retry: () => refresh((v) => v + 1) }
}

function Notice({ error, retry }) {
  return error ? (
    <div role="alert">
      {error} <button onClick={retry}>Qayta urinish</button>
    </div>
  ) : (
    <p role="status">Yuklanmoqda…</p>
  )
}

function Detail({ user, kurs, close, history }) {
  const ref = useRef(null)
  const { data, error, retry } = useData({ uid: user.id, kurs })
  useEffect(() => {
    const dialog = ref.current
    if (dialog && !dialog.open) dialog.showModal()
    return () => { if (dialog?.open) dialog.close() }
  }, [])
  const groups = data && [
    [
      'Testlar',
      (data.kursUrinishlar || []).map((a) => [
        `${a.test?.nomi || 'Test'}${a.test?.testTuri === 'sinf' && a.test?.sinf ? ` (${a.test.sinf}-sinf)` : a.test?.testTuri === 'abituriyent' ? ' (Abituriyent)' : ''}`,
        a.foiz != null ? Math.round(a.foiz) + '%' : '—',
        a.yakunlanganVaqt,
      ]),
    ],
    [
      'Duellar',
      (data.duellar || []).map((d) => [
        d.kursNomi,
        `${d.hisob}${d.golibmi === true ? ' · G‘alaba' : d.golibmi === false ? ' · Mag‘lub' : ' · Durang'}`,
        d.yakunlanganAt,
      ]),
    ],
    [
      'Audiokitoblar',
      (data.audioTinglashlar || []).map((a) => [
        `${a.audio?.nomi || 'Bob'}${a.oxirgiDiktorSlug ? ` (${a.oxirgiDiktorSlug})` : ''}`,
        a.tinglandi ? 'Tinglangan' : a.oxirgiSoniya != null ? `${Math.floor(a.oxirgiSoniya / 60)} daq` : 'Boshlangan',
        a.oxirgiTinglanganAt,
      ]),
    ],
    [
      'Savol shikoyatlari',
      (data.ilovaSavolShikoyatlar || []).map((sh) => [
        sh.test?.nomi || 'Test savoli',
        sh.holat === 'yangi' ? 'Yangi' : sh.holat === 'tuzatildi' ? 'Tuzatildi' : 'Rad etildi',
        sh.createdAt,
      ]),
    ],
    [
      'A’zoliklar (Arxiv)',
      (data.kursAzoliklar || []).map((a) => [
        a.kurs?.nomi || 'Kurs',
        a.holat !== 'faol'
          ? 'Nofaol'
          : !a.tugashAt
            ? 'Muddatsiz'
            : date(a.tugashAt) + (new Date(a.tugashAt) <= new Date() ? ' tugagan' : ' gacha'),
        a.createdAt,
      ]),
    ],
    [
      'Masalalar',
      (data.masalaTopshiriqlar || []).map((a) => [
        a.toplam?.nomi || 'To‘plam',
        a.holat !== 'tekshirildi' ? 'Jarayonda' : a.otdi ? 'O‘tdi' : 'O‘tmadi',
        a.updatedAt,
      ]),
    ],
  ]
  return (
    <dialog ref={ref} className={s.detail} aria-labelledby="tahlil-nom" onCancel={close}>
      <header>
        <h2 id="tahlil-nom">{user.fullName || user.username}</h2>
        <button onClick={close}>Yopish</button>
      </header>
      <small>
        @{user.username} · ID {user.userId || '—'} · Kirish: {data?.kirishUsuli || user.kirishUsuli || '—'} · Oxirgi faollik:{' '}
        {date(data?.oxirgiFaollikAt || user.oxirgiFaollikAt)}
      </small>
      {!data ? (
        <Notice error={error} retry={retry} />
      ) : (
        <>
          <button className={s.action} onClick={() => history(user)}>
            Barcha kurslardagi masala tarixi →
          </button>
          {groups.map(([title, rows], i) => (
            <section key={title}>
              <strong>{title}</strong>
              {i === 0 && <small>Har bir faoliyat turi bo‘yicha oxirgi 5 ta yozuv</small>}
              {!rows.length && <small>Yozuv yo‘q</small>}
              {rows.map(([label, value, time], j) => (
                <div key={j}>
                  <span>
                    {label}
                    <small>{date(time)}</small>
                  </span>
                  <b>{value}</b>
                </div>
              ))}
            </section>
          ))}
        </>
      )}
    </dialog>
  )
}

export default function Tahlil({ kurslar, history, initial = start, remember }) {
  const [f, set] = useState(initial)
  const [student, open] = useState(null)
  const top = useRef(null)
  const { data, error, retry } = useData(f)
  const update = (patch) => set({ ...f, page: 1, ...patch })
  const move = (page) => {
    set({ ...f, page })
    top.current.scrollIntoView({ block: 'start' })
  }
  const pager = data?.pages > 1 && (
    <nav aria-label="Sahifalar">
      <button disabled={data.page === 1} onClick={() => move(data.page - 1)}>
        Oldingi
      </button>
      <select aria-label="Sahifa" value={data.page} onChange={(e) => move(+e.target.value)}>
        {Array.from({ length: data.pages }, (_, i) => (
          <option key={i} value={i + 1}>
            {i + 1} / {data.pages}
          </option>
        ))}
      </select>
      <button disabled={data.page === data.pages} onClick={() => move(data.page + 1)}>
        Keyingi
      </button>
    </nav>
  )
  return (
    <section className={s.panel} ref={top}>
      <header>
        <h2>O‘quvchilar va bepul bosqich faolligi</h2>
        <button onClick={retry}>Yangilash</button>
      </header>
      <div className={s.filters}>
        <input
          type="search"
          maxLength={100}
          aria-label="Qidirish"
          placeholder="Ism, login, @telegram yoki ID"
          value={f.q}
          onChange={(e) => update({ q: e.target.value })}
        />
        <select aria-label="Kurs" value={f.kurs} onChange={(e) => update({ kurs: e.target.value })}>
          <option value="">Barcha o‘quvchilar (Bepul + Kurs)</option>
          {kurslar.map((k) => (
            <option key={k.id} value={k.id}>
              {k.nomi}
            </option>
          ))}
        </select>
        <select aria-label="Sahifadagi soni" value={f.size} onChange={(e) => update({ size: +e.target.value })}>
          {[25, 50, 100].map((n) => (
            <option key={n} value={n}>
              {n} tadan
            </option>
          ))}
        </select>
      </div>
      <div className={s.stats}>
        {Object.entries(tabs).map(([k, label]) => (
          <button key={k} aria-pressed={f.tur === k} onClick={() => update({ tur: k })}>
            <strong>{data?.counts?.[k] != null ? data.counts[k].toLocaleString('uz-UZ') : '—'}</strong>
            {label}
          </button>
        ))}
      </div>
      {(f.q || f.kurs || f.tur !== 'jami') && <button onClick={() => set(start)}>Filtrlarni tozalash</button>}
      {!data ? (
        <Notice error={error} retry={retry} />
      ) : !data.rows.length ? (
        <p role="status">O‘quvchi topilmadi. Filtrlarni tekshiring.</p>
      ) : (
        <>
          <header>
            <small role="status">
              {(data.page - 1) * f.size + 1}–{(data.page - 1) * f.size + data.rows.length} / {data.counts[f.tur]} o‘quvchi
            </small>
            {pager}
          </header>
          <div className={s.list}>
            {data.rows.map((u) => (
              <button className={s.row} key={u.id} onClick={() => open(u)}>
                <span>
                  <strong>{u.fullName || u.username}</strong>
                  <small>
                    @{u.username} · ID {u.userId || '—'} · {u.kirishUsuli || '—'}
                  </small>
                </span>
                <span>
                  <b>{son(u._count?.kursUrinishlar)}</b> test
                </span>
                <span>
                  <b>{son(u.duelSoni)}</b> duel · <b>{son(u.audioSoni)}</b> audio
                </span>
                <span>
                  <small>Oxirgi faollik</small>
                  <b>{date(u.oxirgiFaollikAt)}</b>
                </span>
                <span data-warn={Boolean(u.shikoyatSoni || u._count?.masalaTopshiriqlar)}>
                  <b>{son(u.shikoyatSoni)}</b> shikoyat
                </span>
                <b className={s.arrow} aria-hidden="true">
                  →
                </b>
              </button>
            ))}
          </div>
          {pager}
        </>
      )}
      {student && (
        <Detail
          user={student}
          kurs={f.kurs}
          close={() => open(null)}
          history={(u) => {
            remember(f)
            history(u)
          }}
        />
      )}
    </section>
  )
}
