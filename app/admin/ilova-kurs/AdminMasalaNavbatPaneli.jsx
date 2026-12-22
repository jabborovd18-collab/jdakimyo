'use client'

import MasalaTarixi from './MasalaTarixi'
import { useEffect, useMemo, useState } from 'react'
import { AdminBadge, AdminModal, AdminPanel } from '@/components/admin/AdminUI'

const BESH_RANG = [
  { key: 'toliq_togri', belgi: '✓', nom: 'Yashil', tugma: 'border-emerald-400/50 bg-emerald-500/20 text-emerald-200' },
  { key: 'faqat_kalit', belgi: '●', nom: 'Binafsha', tugma: 'border-indigo-400/50 bg-indigo-500/20 text-indigo-200' },
  { key: 'yechim_togri_kalit_xato', belgi: '~', nom: 'Kulrang', tugma: 'border-slate-300/50 bg-slate-300/20 text-slate-100' },
  { key: 'xato_yechilgan', belgi: '✕', nom: 'Sariq', tugma: 'border-amber-400/50 bg-amber-500/20 text-amber-200' },
  { key: 'yechilmagan', belgi: '—', nom: 'Qizil', tugma: 'border-rose-400/50 bg-rose-500/20 text-rose-200' },
]

function vaqtFormat(iso) {
  if (!iso) return '—'
  try {
    return new Date(iso).toLocaleString('uz-UZ', {
      day: '2-digit',
      month: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    })
  } catch {
    return '—'
  }
}

export default function AdminMasalaNavbatPaneli({
  boshlangich = null,
  sahifa = 1, setSahifa, yanaBor, navbatXato,
  navbatTopshiriqlar = [],
  kutilayotganSoni = 0,
  navbatFiltr = 'tekshirilmoqda',
  setNavbatFiltr,
  navbatYangila,
  ochiqTopshiriq = null,
  topshiriqniOch,
  setOchiqTopshiriq,
  qaytaTekshir,
  qoldaBaholaSaqla,
  amalIshlamoqda = false,
}) {
  const [tanlov, tanla] = useState(boshlangich)
  const nishon = ochiqTopshiriq?.nishon
  useEffect(() => {
    if (!nishon) return
    const frame = requestAnimationFrame(() => document.getElementById('masala-qator-' + nishon)?.scrollIntoView({ block: 'center' }))
    return () => cancelAnimationFrame(frame)
  }, [nishon])
  const [faqatFarq, setFaqatFarq] = useState(false)
  const [aktivBetIdx, setAktivBetIdx] = useState(0)
  const [baholarMap, setBaholarMap] = useState({})

  // Modal yangi topshiriqqa ochilganda yoki yangilanganda dastlabki baholarni yuklaymiz
  const modalId = ochiqTopshiriq?.id || null
  useEffect(() => {
    if (!modalId) {
      setBaholarMap({})
      setAktivBetIdx(0)
      return
    }
    setFaqatFarq(Boolean(Object.keys(ochiqTopshiriq?.farqlar || {}).length && (!nishon || ochiqTopshiriq.farqlar[nishon])))
    const map = {}
    for (const n of ochiqTopshiriq?.natijalar || []) {
      map[n.raqam] = {
        rang: n.rang || 'yechilmagan',
        maydaXato: n.maydaXato || '',
        yechimKorildi: Boolean(n.yechimKorildi),
        oqilganKalit: n.oqilganKalit || '',
      }
    }
    for (const [n, taklif] of Object.entries(ochiqTopshiriq?.taklif || {})) {
      map[n] = {...map[n], ...taklif}
    }
    setBaholarMap(map)
    setAktivBetIdx(0)
  }, [modalId, ochiqTopshiriq?.updatedAt, ochiqTopshiriq?.natijalar, ochiqTopshiriq?.taklif, ochiqTopshiriq?.farqlar, nishon])

  const farqlar = ochiqTopshiriq?.farqlar || {}
  const qolgan = Object.keys(farqlar).filter(n=>!baholarMap[n]?.korildi)
  const savolSatrlar = useMemo(() => {
    if (!ochiqTopshiriq?.toplam) return []
    const savollar = Array.isArray(ochiqTopshiriq.toplam.masalalar) ? ochiqTopshiriq.toplam.masalalar : []
    if (savollar.length > 0) {
      return savollar.map((s) => ({
        raqam: Number(s.raqam),
        togriKalit: s.togriKalit || '',
        shartMatn: s.shartMatn || '',
      }))
    }
    const soni = Math.max(1, Number(ochiqTopshiriq.toplam.masalaSoni) || 30)
    return Array.from({ length: soni }, (_, i) => ({
      raqam: i + 1,
      togriKalit: '',
      shartMatn: '',
    }))
  }, [ochiqTopshiriq])

  const jonliHisob = useMemo(() => {
    const h = { yashil: 0, binafsha: 0, kulrang: 0, sariq: 0, qizil: 0 }
    for (const s of savolSatrlar) {
      const b = baholarMap[s.raqam]
      const xom = b?.rang || 'yechilmagan'
      const rang = b?.yechimKorildi && xom === 'toliq_togri' ? 'faqat_kalit' : xom
      if (rang === 'toliq_togri') h.yashil += 1
      else if (rang === 'faqat_kalit') h.binafsha += 1
      else if (rang === 'yechim_togri_kalit_xato') h.kulrang += 1
      else if (rang === 'xato_yechilgan') h.sariq += 1
      else h.qizil += 1
    }
    const t = ochiqTopshiriq?.toplam || {}
    const otdi =
      h.yashil >= (t.yashilMin ?? 26) &&
      h.binafsha <= (t.binafshaMax ?? 4) &&
      h.kulrang <= (t.kulrangMax ?? 0) &&
      h.sariq <= (t.sariqMax ?? 0) &&
      h.qizil <= (t.qizilMax ?? 0)
    return { ...h, otdi }
  }, [savolSatrlar, baholarMap, ochiqTopshiriq])

  const barchasiniBelgilash = (faqatQizilmi = false) => {
    setBaholarMap((prev) => {
      const next = { ...prev }
      for (const s of savolSatrlar) {
        const joriy = next[s.raqam] || { rang: 'yechilmagan', maydaXato: '', yechimKorildi: false }
        if (farqlar[s.raqam]) continue
        if (faqatQizilmi && joriy.rang !== 'yechilmagan') continue
        next[s.raqam] = {
          ...joriy,
          rang: joriy.yechimKorildi ? 'faqat_kalit' : 'toliq_togri',
        }
      }
      return next
    })
  }

  const rasmlar = ochiqTopshiriq?.korishRasmlar || []
  const joriyRasm = rasmlar[aktivBetIdx] || rasmlar[0] || null

  return (
    <>
      <MasalaTarixi tanlov={tanlov} tanla={tanla} och={topshiriqniOch} band={amalIshlamoqda} />
      <AdminPanel>
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-bold text-[var(--v3-matn)]">
                O‘quvchi Daftarlari va Tekshiruv Navbati
              </h3>
              <AdminBadge tone={kutilayotganSoni > 0 ? 'warning' : 'success'}>
                {kutilayotganSoni > 0 ? `${kutilayotganSoni} ta tekshirilmoqda` : 'Navbat toza ✓'}
              </AdminBadge>
            </div>
            <p className="text-xs text-[var(--v3-xira)]">
              Avtomatik tekshiruv to‘xtab qolgan daftarlarni xato sababi bilan ko‘rish, qayta tekshirtirish yoki qo‘lda baholash.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { id: 'tekshirilmoqda', nom: `Tekshirilmoqda (${kutilayotganSoni})` },
              { id: 'tekshirildi', nom: 'Tekshirilganlar' },
              { id: 'barchasi', nom: 'Barchasi' },
            ].map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setNavbatFiltr(f.id)}
                className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
                  navbatFiltr === f.id
                    ? 'border-cyan-400/60 bg-cyan-500/20 text-cyan-200'
                    : 'border-[var(--v3-chiziq)] text-[var(--v3-xira)] hover:text-[var(--v3-matn)]'
                }`}
              >
                {f.nom}
              </button>
            ))}
            <button
              type="button"
              onClick={navbatYangila}
              className="v3-tugma text-xs py-1.5 px-3"
            >
              Yangilash
            </button>
          </div>
        </div>

        {(yanaBor || sahifa > 1) && <nav aria-label="Daftar sahifalari" className="flex items-center justify-center gap-3 py-2 text-sm">
          <button type="button" className="v3-tugma min-h-11 disabled:opacity-40" disabled={sahifa <= 1 || amalIshlamoqda} onClick={() => setSahifa(sahifa - 1)}>Oldingi</button>
          <span>{sahifa}-sahifa</span>
          <button type="button" className="v3-tugma min-h-11 disabled:opacity-40" disabled={!yanaBor || amalIshlamoqda} onClick={() => setSahifa(sahifa + 1)}>Keyingi</button>
        </nav>}
        {navbatXato ? <p role="alert">Daftarlarni olib bo‘lmadi. «Yangilash»ni bosing.</p> : navbatTopshiriqlar.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[var(--v3-chiziq)] py-5 text-center text-xs text-[var(--v3-xira)]">
            {navbatFiltr === 'tekshirilmoqda'
              ? 'Hozircha navbatda kutib turgan o‘quvchi daftari yo‘q.'
              : 'Topshiriqlar topilmadi.'}
          </div>
        ) : (
          <div className="space-y-2 max-h-96 overflow-y-auto">
            {navbatTopshiriqlar.map((t) => {
              const talabaNom = t.user?.fullName || (t.user?.username ? `@${t.user.username}` : t.user?.email || t.userId)
              const navbatdami = t.holat === 'tekshirilmoqda'
              return (
                <div
                  key={t.id}
                  className={`rounded-xl border p-3 flex flex-wrap items-center justify-between gap-3 ${
                    navbatdami
                      ? 'border-amber-400/40 bg-amber-500/[0.07]'
                      : 'border-[var(--v3-chiziq)] bg-[var(--v3-yuza)]'
                  }`}
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-bold text-[var(--v3-matn)]">{talabaNom}</span>
                      {t.user?.username && (
                        <span className="text-xs text-[var(--v3-xira)]">@{t.user.username}</span>
                      )}
                      {t.noaniqRaqamlar?.length > 0 && <AdminBadge tone="warning">Yozuvni tekshiring · {t.noaniqRaqamlar.join(', ')}</AdminBadge>}
                      {t.qaytaKorish && <AdminBadge tone="warning">Kalit yangilangan · qayta tekshiring</AdminBadge>}
                      {t.versiyasiz && <AdminBadge tone="neutral">Eski kalit · birlikni tekshiring</AdminBadge>}
                      <AdminBadge tone={navbatdami ? 'warning' : t.otdi ? 'success' : 'neutral'}>
                        {navbatdami ? 'Tekshirilmoqda' : t.otdi ? `O‘tdi (${t.yashilSoni} ✓)` : `Tekshirildi (${t.yashilSoni} ✓)`}
                      </AdminBadge>
                      <span className="text-xs text-[var(--v3-xira)]">
                        {t.rasmSoni} bet · {vaqtFormat(t.navbatVaqt || t.updatedAt)}
                      </span>
                    </div>
                    <div className="text-xs text-cyan-300">
                      {t.toplam?.kurs?.nomi} — {t.toplam?.nomi}
                    </div>
                    {t.navbatSababi && (
                      <div className="text-xs text-amber-200">
                        Texnik sabab: <span className="font-mono">{t.navbatSababi}</span>
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button type="button" className="v3-tugma min-h-11 text-xs" onClick={() => {
                      tanla({ id:t.userId, nom:talabaNom })
                      document.getElementById('masala-tarixi')?.scrollIntoView({block:'start'})
                    }}>Faoliyat tarixi</button>
                    <button
                      type="button"
                      disabled={amalIshlamoqda}
                      onClick={() => qaytaTekshir(t.id, 'auto')}
                      className="rounded-lg border border-cyan-400/45 bg-cyan-500/15 px-3 py-1.5 text-xs font-bold text-cyan-200 disabled:opacity-50"
                    >
                      Qayta tekshirtirish
                    </button>
                    <button
                      type="button"
                      disabled={amalIshlamoqda}
                      onClick={() => topshiriqniOch(t.id)}
                      className="v3-tugma v3-tugma-asosiy text-xs py-1.5 px-3 disabled:opacity-50"
                    >
                      Qo‘lda tekshirish
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </AdminPanel>

      <AdminModal
        open={Boolean(ochiqTopshiriq)}
        onClose={() => {
          if (!amalIshlamoqda) {
            setOchiqTopshiriq(null)
          }
        }}
        title={
          ochiqTopshiriq
            ? `${ochiqTopshiriq.user?.fullName || ochiqTopshiriq.user?.username || 'O‘quvchi'} — ${ochiqTopshiriq.toplam?.nomi || 'Daftar'}`
            : 'Daftarni tekshirish'
        }
        ikon="hisob"
        maxWidth="max-w-5xl"
      >
        {ochiqTopshiriq && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* Chap: O'quvchi daftari rasmlari va AI qayta tekshiruv */}
            <div className="lg:col-span-5 space-y-3">
              {ochiqTopshiriq.arxivQisqargan && <p role="status">Faqat oxirgi 20 ta surat saqlangan. Oldingi baholarni ham tekshiring.</p>}
              {ochiqTopshiriq.navbatSababi && (
                <div className="rounded-xl border border-amber-400/40 bg-amber-500/10 p-2.5 text-xs text-amber-200 space-y-1">
                  <div className="font-bold">To‘xtab qolish sababi:</div>
                  <div className="font-mono break-words">{ochiqTopshiriq.navbatSababi}</div>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  disabled={amalIshlamoqda}
                  onClick={() => qaytaTekshir(ochiqTopshiriq.id, 'auto')}
                  className="rounded-lg border border-cyan-400/50 bg-cyan-500/15 px-2.5 py-1.5 text-xs font-bold text-cyan-200 disabled:opacity-50"
                >
                  {amalIshlamoqda ? 'Ishlamoqda...' : 'Avto qayta tekshirish'}
                </button>
                <button
                  type="button"
                  disabled={amalIshlamoqda || Object.keys(farqlar).length > 0}
                  onClick={() => qaytaTekshir(ochiqTopshiriq.id, 'anthropic')}
                  className="rounded-lg border border-[var(--v3-chiziq)] px-2.5 py-1.5 text-xs font-semibold text-[var(--v3-matn)] disabled:opacity-50"
                >
                  Claude Haiku
                </button>
                <button
                  type="button"
                  disabled={amalIshlamoqda || Object.keys(farqlar).length > 0}
                  onClick={() => qaytaTekshir(ochiqTopshiriq.id, 'gemini')}
                  className="rounded-lg border border-[var(--v3-chiziq)] px-2.5 py-1.5 text-xs font-semibold text-[var(--v3-matn)] disabled:opacity-50"
                >
                  Gemini Vision
                </button>
              </div>

              {rasmlar.length === 0 ? (
                <div className="rounded-xl border border-dashed border-[var(--v3-chiziq)] p-6 text-center text-xs text-[var(--v3-xira)]">
                  Daftar rasmlari topilmadi.
                </div>
              ) : (
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <div className="flex flex-wrap gap-1">
                      {rasmlar.map((_, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => setAktivBetIdx(idx)}
                          className={`rounded-lg border px-2.5 py-1 text-xs font-bold ${
                            aktivBetIdx === idx
                              ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200'
                              : 'border-[var(--v3-chiziq)] text-[var(--v3-xira)]'
                          }`}
                        >
                          {idx + 1}-bet
                        </button>
                      ))}
                    </div>
                    {joriyRasm && !joriyRasm.startsWith('data:') && (
                      <a
                        href={joriyRasm}
                        target="_blank"
                        rel="noreferrer"
                        className="text-xs text-cyan-300 underline"
                      >
                        Kattalashtirish ↗
                      </a>
                    )}
                  </div>
                  {joriyRasm && (
                    <div className="rounded-xl border border-[var(--v3-chiziq)] bg-black/40 p-1.5 max-h-[440px] overflow-auto">
                      <img
                        id="daftar-joriy-rasm" src={joriyRasm}
                        alt="O‘quvchi daftari"
                        className="w-full h-auto rounded-lg object-contain bg-white"
                      />
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* O'ng: 1..N masalalarni qo'lda 5 rangda baholash */}
            <div className="lg:col-span-7 space-y-3">
              <div className="rounded-xl border border-[var(--v3-chiziq)] bg-[var(--v3-yuza)] p-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex flex-wrap items-center gap-2 font-bold">
                  {qolgan.length ? <AdminBadge tone="warning">Ustoz ko‘rigi · {qolgan.length} ta masala</AdminBadge> : <>
                  <span className="text-emerald-300">✓ {jonliHisob.yashil}</span>
                  <span className="text-indigo-300">● {jonliHisob.binafsha}</span>
                  <span className="text-slate-200">~ {jonliHisob.kulrang}</span>
                  <span className="text-amber-300">✕ {jonliHisob.sariq}</span>
                  <span className="text-rose-300">— {jonliHisob.qizil}</span>
                  <AdminBadge tone={jonliHisob.otdi ? 'success' : 'warning'}>
                    {jonliHisob.otdi ? 'O‘TDI ✓' : 'O‘TISH MEZONIGA YETMADI'}
                  </AdminBadge></>}
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {qolgan.length > 0 && <button type="button" className="min-h-11 rounded-lg border border-cyan-400/40 px-3 font-bold"
                    onClick={()=>document.getElementById('masala-qator-'+qolgan[0])?.scrollIntoView({block:'center'})}>
                    Baholash · {qolgan[0]}-masala
                  </button>}
                  {Object.keys(farqlar).length > 0 && <button type="button" aria-pressed={faqatFarq}
                    onClick={()=>setFaqatFarq(v=>!v)} className="min-h-11 rounded-lg border border-amber-400/40 px-3 text-xs font-bold">
                    {faqatFarq ? 'Barchasini ko‘rish' : 'Faqat farqlar · '+Object.keys(farqlar).length}
                  </button>}
                  {!faqatFarq && <>
                  <button
                    type="button"
                    onClick={() => barchasiniBelgilash(true)}
                    className="rounded-lg border border-emerald-400/40 bg-emerald-500/15 px-2.5 py-1 text-xs font-bold text-emerald-200"
                  >
                    Qizillarni ✓ Yashil
                  </button>
                  <button
                    type="button"
                    onClick={() => barchasiniBelgilash(false)}
                    className="rounded-lg border border-emerald-400/40 px-2.5 py-1 text-xs font-semibold text-emerald-200"
                  >
                    Barchasi ✓ Yashil
                  </button>
                  </>}
                </div>
              </div>

              {nishon && <p role="status" className="text-sm font-bold">
                {nishon}-masala · {!savolSatrlar.some(s => s.raqam === nishon) ? 'Hozirgi to‘plamda bu raqam yo‘q.' :
                  ochiqTopshiriq.natijaId && !ochiqTopshiriq.natijalar?.some(n => n.id === ochiqTopshiriq.natijaId)
                    ? 'E’tirozdan keyin natija yangilangan. Hozirgi bahoni tekshiring.' : 'Joriy natija'}
              </p>}
              <div className="max-h-[380px] overflow-y-auto space-y-1.5 pr-1">
                {savolSatrlar.filter(s=>!faqatFarq || farqlar[s.raqam]).map((s) => {
                  const bet = ochiqTopshiriq.oxirgiBetlar?.[s.raqam]
                  const farq = farqlar[s.raqam]
                  const joriy = baholarMap[s.raqam] || {
                    rang: 'yechilmagan',
                    maydaXato: '',
                    yechimKorildi: false,
                    oqilganKalit: '',
                  }
                  return (
                    <div
                      key={s.raqam}
                      id={'masala-qator-' + s.raqam}
                      style={nishon === s.raqam ? { boxShadow: 'inset 0 0 0 2px var(--v3-urgu)' } : undefined}
                      className="rounded-xl border border-[var(--v3-chiziq)] bg-[var(--v3-yuza)] px-2.5 py-2 space-y-1.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="text-xs">
                          <strong className="text-[var(--v3-matn)]">#{s.raqam}</strong>
                          {ochiqTopshiriq.noaniqRaqamlar?.includes(s.raqam) && <AdminBadge tone="warning">Yozuv noaniq</AdminBadge>}
                          {Number.isInteger(bet) && bet > 0 && bet <= rasmlar.length && (
                            <button type="button" className="ml-2 min-h-11 px-2 font-bold underline"
                              onClick={() => {
                                setAktivBetIdx(bet - 1)
                                document.getElementById('daftar-joriy-rasm')?.scrollIntoView({block:'nearest'})
                              }}>Oxirgi yuborish · {bet}-bet</button>
                          )}
                          {farq && (
                            <div className="mt-2 grid min-w-0 gap-1 [overflow-wrap:anywhere] rounded-xl border border-amber-300/30 bg-amber-500/5 p-3 text-sm break-words">
                              <strong>{joriy.korildi ? 'Baho tanlandi' : 'Suratni tekshirib, baho tanlang'}</strong>
                              <div><b>Claude</b> · {farq.claude || 'O‘qilmadi'}</div>
                              <div><b>Gemini</b> · {farq.gemini || 'O‘qilmadi'}</div>
                              {farq.qayta && <div><b>Qayta o‘qish</b> · {farq.qayta}</div>}
                            </div>
                          )}
                          {s.togriKalit && (
                            <span className="ml-2 text-cyan-300">Kalit: {s.togriKalit}</span>
                          )}
                          {!farq && joriy.oqilganKalit && (
                            <span className="ml-2 text-[var(--v3-xira)]">
                              (O‘qilgan: {joriy.oqilganKalit})
                            </span>
                          )}
                          {joriy.yechimKorildi && (
                            <span className="ml-2 text-indigo-300 font-semibold">[Yechim ko‘rilgan]</span>
                          )}
                        </div>
                        <div className="flex items-center gap-1">
                          {BESH_RANG.map((r) => {
                            const tanlangan = (!farq || joriy.korildi === true) && joriy.rang === r.key
                            return (
                              <button
                                key={r.key}
                                type="button"
                                title={r.nom}
                                aria-label={s.raqam+'-masala · '+r.nom}
                                aria-pressed={tanlangan}
                                onClick={() =>
                                  setBaholarMap((p) => ({
                                    ...p,
                                    [s.raqam]: { ...joriy, maydaXato: !joriy.korildi && !joriy.izohTahrir && joriy.rang !== r.key ? '' : joriy.maydaXato, rang: r.key, korildi:true },
                                  }))
                                }
                                className={`h-11 min-w-[44px] rounded-lg border px-1.5 text-xs font-extrabold transition ${
                                  tanlangan
                                    ? `${r.tugma} ring-2 ring-white/60`
                                    : 'border-[var(--v3-chiziq)] text-[var(--v3-xira)] hover:text-[var(--v3-matn)]'
                                }`}
                              >
                                {r.belgi}
                              </button>
                            )
                          })}
                        </div>
                      </div>
                      <input
                        value={joriy.maydaXato || ''}
                        onChange={(e) =>
                          setBaholarMap((p) => ({
                            ...p,
                            [s.raqam]: { ...joriy, izohTahrir:true, maydaXato: e.target.value },
                          }))
                        }
                        placeholder="O‘quvchi uchun qisqa izoh (ixtiyoriy)"
                        className="w-full rounded-lg border border-[var(--v3-chiziq)] bg-transparent px-2 py-1 text-xs text-[var(--v3-matn)]"
                      />
                    </div>
                  )
                })}
              </div>

              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  disabled={amalIshlamoqda}
                  onClick={() => {
                    setOchiqTopshiriq(null)
                  }}
                  className="v3-tugma text-xs py-2 px-3.5"
                >
                  Yopish
                </button>
                <button
                  type="button"
                  disabled={amalIshlamoqda || qolgan.length > 0}
                  onClick={() => {
                    const baholar = savolSatrlar.map((s) => ({
                      raqam: s.raqam,
                      korildi: Boolean(baholarMap[s.raqam]?.korildi),
                      rang: baholarMap[s.raqam]?.rang || 'yechilmagan',
                      maydaXato: baholarMap[s.raqam]?.maydaXato || null,
                    }))
                    qoldaBaholaSaqla(ochiqTopshiriq.id, baholar)
                  }}
                  className="v3-tugma v3-tugma-asosiy text-xs py-2 px-4 disabled:opacity-50"
                >
                  {amalIshlamoqda ? 'Saqlanmoqda...' : qolgan.length ? 'Tekshirish qoldi · '+qolgan.length : 'Tasdiqlash va saqlash'}
                </button>
              </div>
            </div>
          </div>
        )}
      </AdminModal>
    </>
  )
}
