'use client'

import { useCallback, useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import {
  AdminBadge,
  AdminEmpty,
  AdminLoading,
  AdminModal,
  AdminPageHeader,
  AdminPanel,
  AdminStatCard,
  AdminTabs,
} from '@/components/admin/AdminUI'
import Ikon from '@/components/Ikon'
import { sanaVaqt } from '@/lib/sana'
import TestMuharrirModal from './TestMuharrirModal'
import VideoYuklashModal from './VideoYuklashModal'
import Bosqich2AdminBolimi from './Bosqich2AdminBolimi'
import MasalaBoshqaruviBolimi from './MasalaBoshqaruviBolimi'
import AudioBoshqaruviBolimi from './AudioBoshqaruviBolimi'

const TABS = [
  { id: 'kurslar', label: 'Kurslar va O‘quvchilar', ikon: 'odamlar' },
  { id: 'tolovlar', label: 'To‘lovlar va Cheklar', ikon: 'pul' },
  { id: 'qollanmalar', label: 'PDF va Savollar Banki', ikon: 'fayl' },
  { id: 'masalalar', label: 'Masalalar (v1)', ikon: 'hisob' },
  { id: 'audiolar', label: 'Audio Kitoblar', ikon: 'ovoz' },
  { id: 'testlar', label: 'Testlar (Deploysiz)', ikon: 'quiz' },
  { id: 'videolar', label: 'Videolar (R2 / Drive)', ikon: 'video' },
  { id: 'elonlar', label: 'Axborot Markazi', ikon: 'elon' },
  { id: 'sozlama', label: 'Reklama & Karta', ikon: 'sozlama' },
]

export default function IlovaKursBoshqaruvi() {
  const [tab, setTab] = useState('kurslar')
  const [yuklanmoqda, setYuklanmoqda] = useState(true)
  const [malumot, setMalumot] = useState(null)

  // Kurs formasi
  const [kursModal, setKursModal] = useState(false)
  const [kursForma, setKursForma] = useState({
    id: null,
    nomi: '',
    qisqaNomi: '',
    tavsif: '',
    rang: 'blue',
    otaId: '',
    turkumTuri: 'nazariy',
    narxSom: 150000,
    obunaKun: 30,
    ketmaKet: true,
    otishFoiz: 80,
    quizKetmaKetSoni: 3,
    faol: true,
    tartib: 0,
  })

  // O'quvchi qidirish & qo'shish
  const [tanlanganKursId, setTanlanganKursId] = useState('')
  const [qidiruvMatn, setQidiruvMatn] = useState('')
  const [qidiruvNatija, setQidiruvNatija] = useState([])
  const [qidirmoqda, setQidirmoqda] = useState(false)

  // Test modallari
  const [testModal, setTestModal] = useState(false)
  const [tahrirTest, setTahrirTest] = useState(null)
  const [testAnalitika, setTestAnalitika] = useState(null)
  const [testKursFiltr, setTestKursFiltr] = useState('')

  // Video poydevori (R2 + Google Drive)
  const [videoMalumot, setVideoMalumot] = useState({ videolar: [], konfig: {} })
  const [videoModal, setVideoModal] = useState(false)
  const [tahrirVideo, setTahrirVideo] = useState(null)
  const [videoKursFiltr, setVideoKursFiltr] = useState('')

  // E'lon modallari
  const [elonModal, setElonModal] = useState(false)
  const [elonForma, setElonForma] = useState({
    id: null,
    kursId: '',
    sarlavha: '',
    matn: '',
    turiElon: 'elon',
    rasmUrl: '',
    faylUrl: '',
    faylNomi: '',
    havola: '',
    havolaMatn: '',
    pin: false,
  })
  const [elonOquvchilar, setElonOquvchilar] = useState(null)

  // Reklama va to'lov karta sozlama formasi
  const [reklamaForma, setReklamaForma] = useState({
    reklamaSarlavha: '',
    reklamaMatn: '',
    afzalliklarMatn: '',
    tgAloqaUrl: '',
    tgAloqaMatn: '',
    tolovKartaRaqam: '',
    tolovKartaEgasi: '',
    tolovIzoh: '',
    sinovKun: 3,
    sinovDarsSoni: 3,
  })

  const yukla = useCallback(async () => {
    try {
      const [res, vidRes] = await Promise.all([
        fetch('/api/admin/ilova-kurs', { cache: 'no-store' }),
        fetch('/api/admin/ilova-kurs/video', { cache: 'no-store' }),
      ])
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Xatolik')
      setMalumot(data)
      if (vidRes.ok) {
        const vidData = await vidRes.json().catch(() => null)
        if (vidData?.success) {
          setVideoMalumot({
            videolar: vidData.videolar || [],
            konfig: vidData.konfig || {},
          })
        }
      }
      if (!tanlanganKursId && data.kurslar?.length > 0) {
        setTanlanganKursId(data.kurslar[0].id)
      }
      if (data.sozlama) {
        setReklamaForma({
          reklamaSarlavha: data.sozlama.reklamaSarlavha || '',
          reklamaMatn: data.sozlama.reklamaMatn || '',
          afzalliklarMatn: Array.isArray(data.sozlama.afzalliklar)
            ? data.sozlama.afzalliklar.join('\n')
            : '',
          tgAloqaUrl: data.sozlama.tgAloqaUrl || '',
          tgAloqaMatn: data.sozlama.tgAloqaMatn || '',
          tolovKartaRaqam: data.sozlama.tolovKartaRaqam || '',
          tolovKartaEgasi: data.sozlama.tolovKartaEgasi || '',
          tolovIzoh: data.sozlama.tolovIzoh || '',
          sinovKun: data.sozlama.sinovKun ?? 3,
          sinovDarsSoni: data.sozlama.sinovDarsSoni ?? 3,
        })
      }
    } catch (e) {
      toast.error(e.message || "Ma'lumotlarni yuklab bo'lmadi")
    } finally {
      setYuklanmoqda(false)
    }
  }, [tanlanganKursId])

  useEffect(() => {
    yukla()
  }, [yukla])

  const faylYuklash = async (file) => {
    const fd = new FormData()
    fd.append('file', file)
    const res = await fetch('/api/admin/ilova-kurs/fayl', { method: 'POST', body: fd })
    const data = await res.json()
    if (!res.ok) throw new Error(data.error || 'Yuklashda xatolik')
    return data
  }

  const postAmal = async (body, xabar) => {
    const res = await fetch('/api/admin/ilova-kurs', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
    const data = await res.json()
    if (!res.ok) {
      toast.error(data.error || 'Xatolik yuz berdi')
      return null
    }
    if (xabar) toast.success(xabar)
    await yukla()
    return data
  }

  const foydalanuvchiQidir = async (e) => {
    e?.preventDefault()
    const q = qidiruvMatn.trim()
    if (q.length < 2) {
      toast.error('Kamida 2 ta belgi yozing')
      return
    }
    setQidirmoqda(true)
    try {
      const res = await fetch(`/api/admin/ilova-kurs?qidir=${encodeURIComponent(q)}`)
      const data = await res.json()
      if (res.ok) setQidiruvNatija(data.foydalanuvchilar || [])
    } finally {
      setQidirmoqda(false)
    }
  }

  const testAnalitikaOch = async (testId) => {
    const res = await fetch(`/api/admin/ilova-kurs/test/${testId}`)
    const data = await res.json()
    if (res.ok) setTestAnalitika(data)
    else toast.error(data.error || 'Xatolik')
  }

  const elonOqilganlarniOch = async (elonId) => {
    const res = await fetch(`/api/admin/ilova-kurs?elonId=${encodeURIComponent(elonId)}`)
    const data = await res.json()
    if (res.ok) setElonOquvchilar(data)
    else toast.error(data.error || 'Xatolik')
  }

  if (yuklanmoqda) return <AdminLoading />

  const stat = malumot?.statistika || {}
  const kurslar = malumot?.kurslar || []
  const azoliklar = malumot?.azoliklar || []
  const testlar = malumot?.testlar || []
  const elonlar = malumot?.elonlar || []
  const qizilOgohlantirishlar = malumot?.qizilOgohlantirishlar || []

  const filtrAzoliklar = tanlanganKursId
    ? azoliklar.filter((a) => a.kursId === tanlanganKursId)
    : azoliklar

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="JDA Kimyo Ilova (/ilova/kurs)"
        subtitle="Yopiq kurs guruhlari, deploysiz mavzu testlari, 24 soatlik TOP-5 va Axborot markazi"
        ikon="ilova"
        badge={<AdminBadge tone="info">PWA</AdminBadge>}
        actions={
          <a
            href="/ilova/kurs"
            target="_blank"
            rel="noreferrer"
            className="v3-tugma text-xs py-2 px-3.5"
          >
            <Ikon nom="tashqi" olcham={14} />
            Ilovani ochish
          </a>
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <AdminStatCard label="Faol kurslar" value={stat.faolKurslarSoni || 0} ikon="kitob" tone="info" />
        <AdminStatCard
          label="Kurs a'zolari"
          value={stat.jamiTalabalarSoni || 0}
          sub={`${stat.tgUlanganSoni || 0} ta Telegram ulangan`}
          ikon="odamlar"
          tone="success"
        />
        <AdminStatCard
          label="1-urinishlar"
          value={stat.yechilganTestSoni || 0}
          sub={`${stat.topMukofotSoni || 0} ta 24s TOP-5 mukofoti`}
          ikon="quiz"
          tone="primary"
        />
        <AdminStatCard
          label="Berilgan XP"
          value={(stat.tarqatilganXp || 0).toLocaleString()}
          sub={stat.qizilSoni > 0 ? `${stat.qizilSoni} ta qizil ogohlantirish!` : undefined}
          ikon="kubok"
          tone="accent"
        />
      </div>

      {/* Ketma-ket 3+ marta <80% yechgan qiynalayotgan o'quvchilar ogohlantirishi */}
      {qizilOgohlantirishlar.length > 0 && (
        <AdminPanel>
          <div className="flex items-center justify-between gap-2 mb-3">
            <div className="flex items-center gap-2">
              <Ikon nom="ogohlantirish" olcham={18} className="text-rose-400" />
              <div>
                <h2 className="text-sm font-bold text-rose-300">
                  Qiynalayotgan o‘quvchilar (3+ marta 80% dan past)
                </h2>
                <p className="text-xs text-[var(--v3-xira)]">
                  Ushbu o‘quvchilarda test kartasi qizarib turibdi — 80%+ ga chiqishsa avtomatik yechiladi.
                </p>
              </div>
            </div>
            <AdminBadge tone="danger">{qizilOgohlantirishlar.length} ta holat</AdminBadge>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="text-[var(--v3-xira)] border-b border-[var(--v3-chiziq)]">
                <tr>
                  <th className="py-2 pr-3">O‘quvchi</th>
                  <th className="py-2 pr-3">Kurs / Mavzu</th>
                  <th className="py-2 pr-3">Test</th>
                  <th className="py-2 pr-3">Urinishlar</th>
                  <th className="py-2 text-right">Eng yaxshi / Oxirgi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--v3-chiziq)]">
                {qizilOgohlantirishlar.map((q) => (
                  <tr key={`${q.userId}_${q.testId}`}>
                    <td className="py-2 pr-3">
                      <div className="font-semibold text-[var(--v3-matn)]">
                        {q.fullName || q.user?.fullName || q.username || q.user?.username}
                      </div>
                      <div className="text-[11px] text-[var(--v3-xira)]">
                        @{q.username || q.user?.username}
                      </div>
                    </td>
                    <td className="py-2 pr-3 text-[var(--v3-xira)]">
                      {q.kursNomi} · {q.mavzuNomi}
                    </td>
                    <td className="py-2 pr-3 font-semibold text-[var(--v3-matn)]">{q.testNomi}</td>
                    <td className="py-2 pr-3">
                      <AdminBadge tone="danger">{q.urinishSoni} marta &lt;80%</AdminBadge>
                    </td>
                    <td className="py-2 text-right font-mono text-rose-300">
                      {q.engYaxshiFoiz}% / {q.oxirgiFoiz}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </AdminPanel>
      )}

      <AdminTabs tabs={TABS} active={tab} onChange={setTab} />

      {/* 1.5 VA 1.6 TO'LOVLAR HAMDA PDF / SAVOLLAR BANKI */}
      {(tab === 'tolovlar' || tab === 'qollanmalar') && (
        <Bosqich2AdminBolimi turi={tab} kurslar={kurslar} onYangila={yukla} />
      )}

      {/* BOSQICH 3: MASALALAR (v1) VA MODEL ELAKLASH SINOVI */}
      {tab === 'masalalar' && (
        <MasalaBoshqaruviBolimi kurslar={kurslar} onYangila={yukla} />
      )}

      {/* AUDIO KITOBLAR BOSHQARUVI */}
      {tab === 'audiolar' && (
        <AudioBoshqaruviBolimi kurslar={kurslar} onYangila={yukla} />
      )}

      {/* 1. KURSLAR VA O'QUVCHILAR */}
      {tab === 'kurslar' && (
        <div className="space-y-5">
          <AdminPanel>
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div>
                <h2 className="text-base font-bold text-[var(--v3-matn)]">Kurs / Guruhlar</h2>
                <p className="text-xs text-[var(--v3-xira)]">
                  Bitta o‘quvchi bir nechta kursga biriktirilishi mumkin.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setKursForma({
                    id: null,
                    nomi: '',
                    qisqaNomi: '',
                    tavsif: '',
                    rang: 'blue',
                    otaId: '',
                    turkumTuri: 'nazariy',
                    narxSom: 150000,
                    obunaKun: 30,
                    ketmaKet: true,
                    otishFoiz: 80,
                    quizKetmaKetSoni: 3,
                    faol: true,
                    tartib: kurslar.length,
                  })
                  setKursModal(true)
                }}
                className="v3-tugma v3-tugma-asosiy text-xs py-2 px-3.5"
              >
                <Ikon nom="qosh" olcham={14} />
                Yangi kurs
              </button>
            </div>

            {kurslar.length === 0 ? (
              <AdminEmpty
                ikon="kitob"
                title="Hali kurs yaratilmagan"
                description="O'quvchilarni qo'shish va test yuklash uchun avval kamida bitta kurs yarating."
              />
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {kurslar.map((k) => (
                  <div
                    key={k.id}
                    onClick={() => setTanlanganKursId(k.id)}
                    className={`cursor-pointer rounded-xl border p-3.5 transition-all ${
                      tanlanganKursId === k.id
                        ? 'border-[var(--v3-urgu)] bg-[var(--v3-yuza-2)]'
                        : 'border-[var(--v3-chiziq)] bg-[var(--v3-yuza)] hover:border-[var(--v3-chiziq-2)]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="font-bold text-sm text-[var(--v3-matn)]">{k.nomi}</div>
                        <div className="text-[11px] text-[var(--v3-xira)]">/{k.slug}</div>
                      </div>
                      <AdminBadge tone={k.faol ? 'success' : 'neutral'}>
                        {k.faol ? 'Faol' : 'Yopiq'}
                      </AdminBadge>
                    </div>
                    <div className="mt-3 flex items-center justify-between text-xs text-[var(--v3-xira)]">
                      <span>{k._count?.azoliklar || 0} a'zo · {k._count?.testlar || 0} test</span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation()
                          setKursForma({
                            id: k.id,
                            nomi: k.nomi,
                            qisqaNomi: k.qisqaNomi || '',
                            tavsif: k.tavsif || '',
                            rang: k.rang || 'blue',
                            otaId: k.otaId || '',
                            turkumTuri: k.turkumTuri || 'nazariy',
                            narxSom: k.narxSom ?? 150000,
                            obunaKun: k.obunaKun ?? 30,
                            ketmaKet: k.ketmaKet !== false,
                            otishFoiz: k.otishFoiz ?? 80,
                            quizKetmaKetSoni: k.quizKetmaKetSoni ?? 3,
                            faol: k.faol,
                            tartib: k.tartib || 0,
                          })
                          setKursModal(true)
                        }}
                        className="text-[var(--v3-urgu)] hover:underline"
                      >
                        Tahrir
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </AdminPanel>

          <AdminPanel>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
              <div>
                <h2 className="text-base font-bold text-[var(--v3-matn)]">O‘quvchilarni kursga biriktirish</h2>
                <p className="text-xs text-[var(--v3-xira)]">
                  Ism, username, email yoki Telegram @nomi bo‘yicha qidiring va tanlangan kursga qo‘shing.
                </p>
              </div>
              <select
                value={tanlanganKursId}
                onChange={(e) => setTanlanganKursId(e.target.value)}
                className="v3-kirish text-xs py-2"
              >
                <option value="">Barcha kurslar a'zolari</option>
                {kurslar.map((k) => (
                  <option key={k.id} value={k.id}>
                    {k.nomi}
                  </option>
                ))}
              </select>
            </div>

            <form onSubmit={foydalanuvchiQidir} className="flex gap-2 mb-4">
              <input
                type="text"
                value={qidiruvMatn}
                onChange={(e) => setQidiruvMatn(e.target.value)}
                placeholder="Username, ism-familiya, email yoki Telegram..."
                className="v3-kirish flex-1 text-sm"
              />
              <button type="submit" disabled={qidirmoqda} className="v3-tugma v3-tugma-asosiy text-xs px-4">
                <Ikon nom="qidiruv" olcham={14} />
                {qidirmoqda ? 'Qidirilmoqda...' : 'Qidirish'}
              </button>
            </form>

            {qidiruvNatija.length > 0 && (
              <div className="mb-5 rounded-xl border border-[var(--v3-chiziq)] bg-[var(--v3-yuza)] p-3 space-y-2">
                <div className="flex items-center justify-between text-xs font-semibold text-[var(--v3-xira)]">
                  <span>Qidiruv natijalari ({qidiruvNatija.length})</span>
                  <button type="button" onClick={() => setQidiruvNatija([])} className="underline">
                    Yopish
                  </button>
                </div>
                {qidiruvNatija.map((u) => {
                  const azosi = tanlanganKursId && u.kursAzoliklar?.some((a) => a.kursId === tanlanganKursId)
                  return (
                    <div key={u.id} className="flex items-center justify-between gap-2 py-1.5 border-t border-[var(--v3-chiziq)] text-xs">
                      <div className="min-w-0">
                        <div className="font-semibold text-[var(--v3-matn)] truncate">
                          {u.fullName || u.username} <span className="text-[var(--v3-xira)]">@{u.username}</span>
                        </div>
                        <div className="text-[11px] text-[var(--v3-xira)] truncate">
                          {u.email}
                          {u.telegramUlanish?.username ? ` · TG @${u.telegramUlanish.username}` : ''}
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={!tanlanganKursId}
                        onClick={() =>
                          postAmal(
                            { turi: 'azo_qosh', kursId: tanlanganKursId, userId: u.id },
                            azosi ? 'A’zolik yangilandi' : 'Kursga qo‘shildi',
                          )
                        }
                        className="v3-tugma v3-tugma-asosiy text-[11px] py-1.5 px-3 shrink-0 disabled:opacity-40"
                      >
                        {azosi ? 'Qo‘shilgan' : '+ Qo‘shish'}
                      </button>
                    </div>
                  )
                })}
              </div>
            )}

            {filtrAzoliklar.length === 0 ? (
              <AdminEmpty ikon="odam" title="Bu kursda a'zolar yo‘q" description="Yuqoridan o‘quvchi qidirib qo‘shing." />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="text-[var(--v3-xira)] border-b border-[var(--v3-chiziq)]">
                    <tr>
                      <th className="py-2 pr-3">O‘quvchi</th>
                      <th className="py-2 pr-3">Kurs</th>
                      <th className="py-2 pr-3">Telegram</th>
                      <th className="py-2 pr-3">Holat</th>
                      <th className="py-2 text-right">Amal</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--v3-chiziq)]">
                    {filtrAzoliklar.map((a) => (
                      <tr key={a.id}>
                        <td className="py-2.5 pr-3">
                          <div className="font-semibold text-[var(--v3-matn)]">
                            {a.user?.fullName || a.user?.username}
                          </div>
                          <div className="text-[11px] text-[var(--v3-xira)]">@{a.user?.username}</div>
                        </td>
                        <td className="py-2.5 pr-3 text-[var(--v3-xira)]">{a.kurs?.nomi}</td>
                        <td className="py-2.5 pr-3 text-[var(--v3-xira)]">
                          {a.user?.telegramUlanish?.username ? `@${a.user.telegramUlanish.username}` : '—'}
                        </td>
                        <td className="py-2.5 pr-3">
                          <AdminBadge tone={a.holat === 'faol' ? 'success' : 'neutral'}>
                            {a.holat}
                          </AdminBadge>
                        </td>
                        <td className="py-2.5 text-right space-x-2">
                          <button
                            type="button"
                            onClick={() =>
                              postAmal(
                                {
                                  turi: 'azo_holat',
                                  id: a.id,
                                  holat: a.holat === 'faol' ? 'nofaol' : 'faol',
                                },
                                'Holat yangilandi',
                              )
                            }
                            className="text-sky-300 hover:underline"
                          >
                            {a.holat === 'faol' ? 'To‘xtatish' : 'Faollashtirish'}
                          </button>
                          <button
                            type="button"
                            onClick={() => postAmal({ turi: 'azo_holat', id: a.id, amal: 'ochir' }, 'O‘chirildi')}
                            className="text-rose-300 hover:underline"
                          >
                            Chiqarish
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </AdminPanel>
        </div>
      )}

      {/* 2. TESTLAR (DEPLOYSIZ) */}
      {tab === 'testlar' && (() => {
        const filtrTestlar = testKursFiltr
          ? testlar.filter((t) => t.kursId === testKursFiltr)
          : testlar
        const yashirinSoni = filtrTestlar.filter((t) => t.holat === 'qoralama').length
        const ochiqSoni = filtrTestlar.filter((t) => t.holat === 'faol').length
        return (
        <AdminPanel>
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div>
              <h2 className="text-base font-bold text-[var(--v3-matn)]">Mavzu Testlari</h2>
              <p className="text-xs text-[var(--v3-xira)]">
                Yechilganda +20 XP va 24 soat o‘tgach TOP-5 gacha +100 XP beriladi.{' '}
                {filtrTestlar.length > 0 && (
                  <span>
                    (<strong className="text-emerald-300">{ochiqSoni} ta ko‘rinmoqda</strong> ·{' '}
                    <strong className="text-amber-300">{yashirinSoni} ta yashirin</strong>)
                  </span>
                )}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {kurslar.length > 0 && (
                <select
                  value={testKursFiltr}
                  onChange={(e) => setTestKursFiltr(e.target.value)}
                  className="v3-kirish text-xs py-1.5 px-2.5"
                >
                  <option value="">Barcha kurslar</option>
                  {kurslar.map((k) => (
                    <option key={k.id} value={k.id}>{k.nomi}</option>
                  ))}
                </select>
              )}
              {filtrTestlar.length > 0 && yashirinSoni > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    postAmal(
                      {
                        turi: 'testlar_ommaviy_holat',
                        kursId: testKursFiltr || null,
                        holat: 'faol',
                      },
                      'Barcha tanlangan testlar foydalanuvchilarga ko‘rsatildi',
                    )
                  }
                  className="v3-tugma text-xs py-2 px-3 bg-emerald-600/20 border-emerald-500/40 text-emerald-200 hover:bg-emerald-600/30"
                >
                  Barchasini ko‘rsatish ({filtrTestlar.length})
                </button>
              )}
              {filtrTestlar.length > 0 && yashirinSoni < filtrTestlar.length && (
                <button
                  type="button"
                  onClick={() =>
                    postAmal(
                      {
                        turi: 'testlar_ommaviy_holat',
                        kursId: testKursFiltr || null,
                        holat: 'qoralama',
                      },
                      'Tanlangan testlar foydalanuvchilardan yashirildi',
                    )
                  }
                  className="v3-tugma text-xs py-2 px-3 border-amber-500/35 text-amber-200 hover:bg-amber-500/15"
                >
                  Barchasini yashirish
                </button>
              )}
              <button
                type="button"
                disabled={kurslar.length === 0}
                onClick={() => {
                  setTahrirTest(null)
                  setTestModal(true)
                }}
                className="v3-tugma v3-tugma-asosiy text-xs py-2 px-4 disabled:opacity-40"
              >
                <Ikon nom="qosh" olcham={14} />
                Yangi test qo‘shish
              </button>
            </div>
          </div>

          {filtrTestlar.length === 0 ? (
            <AdminEmpty
              ikon="quiz"
              title="Hali testlar yo‘q"
              description="JSON fayl yuklab yoki qo‘lda yangi mavzu testi yarating."
            />
          ) : (
            <div className="space-y-2.5">
              {filtrTestlar.map((t) => {
                const hol = t.haqiqiyHolat || {}
                const qoralamami = t.holat === 'qoralama'
                const tone =
                  qoralamami
                    ? 'warning'
                    : hol.ochiq
                      ? 'success'
                      : hol.holat === 'kutilmoqda'
                        ? 'info'
                        : 'danger'
                const holatYorligi = qoralamami
                  ? 'Yashirin (Tasdiqlanmagan)'
                  : hol.ochiq
                    ? 'Ko‘rinmoqda (Ochiq)'
                    : hol.holat === 'kutilmoqda'
                      ? 'Rejada (Kutilmoqda)'
                      : 'Yopilgan'
                return (
                  <div
                    key={t.id}
                    className={`rounded-xl border p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                      qoralamami
                        ? 'border-amber-500/30 bg-amber-950/10'
                        : 'border-[var(--v3-chiziq)] bg-[var(--v3-yuza)]'
                    }`}
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-sm text-[var(--v3-matn)]">{t.nomi}</span>
                        <AdminBadge tone={tone}>{holatYorligi}</AdminBadge>
                        <AdminBadge tone="neutral">{t.kurs?.nomi}</AdminBadge>
                        {t.majburiyVideo && (
                          <AdminBadge tone="info">Video shart: {t.majburiyVideo.nomi}</AdminBadge>
                        )}
                      </div>
                      <div className="text-xs text-[var(--v3-xira)]">
                        Mavzu: <strong className="text-[var(--v3-matn)]">{t.mavzuNomi}</strong> ·{' '}
                        {t.savollarSoni} savol · {t.vaqtDaqiqa} daq ·{' '}
                        {t._count?.urinishlar || 0} ta 1-urinish · {t._count?.topMukofotlar || 0} ta TOP-5 mukofot
                      </div>
                      {(t.boshlanishVaqti || t.tugashVaqti) && (
                        <div className="text-[11px] text-[var(--v3-xira)]">
                          Jadval: {t.boshlanishVaqti ? sanaVaqt(t.boshlanishVaqti) : 'hozir'} —{' '}
                          {t.tugashVaqti ? sanaVaqt(t.tugashVaqti) : 'cheksiz'}
                        </div>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          postAmal(
                            {
                              turi: 'test_holat',
                              id: t.id,
                              holat: qoralamami ? 'faol' : 'qoralama',
                            },
                            qoralamami
                              ? 'Test tasdiqlandi va foydalanuvchilarga ko‘rsatildi'
                              : 'Test foydalanuvchilardan yashirildi',
                          )
                        }
                        className={`v3-tugma text-xs py-1.5 px-3 ${
                          qoralamami
                            ? 'bg-emerald-600/25 border-emerald-500/50 text-emerald-200 hover:bg-emerald-600/35 font-bold'
                            : 'border-amber-500/35 text-amber-200 hover:bg-amber-500/15'
                        }`}
                      >
                        {qoralamami ? 'Ko‘rsatish (Tasdiqlash)' : 'Yashirish'}
                      </button>
                      {!qoralamami && (
                        <button
                          type="button"
                          onClick={() =>
                            postAmal(
                              {
                                turi: 'test_holat',
                                id: t.id,
                                holat: t.holat === 'faol' ? 'yopiq' : 'faol',
                              },
                              'Test holati o‘zgartirildi',
                            )
                          }
                          className="v3-tugma text-xs py-1.5 px-3"
                        >
                          {t.holat === 'faol' ? 'Yopish' : 'Ochish'}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => testAnalitikaOch(t.id)}
                        className="v3-tugma text-xs py-1.5 px-3"
                      >
                        <Ikon nom="grafik" olcham={13} />
                        Natijalar
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setTahrirTest(t)
                          setTestModal(true)
                        }}
                        className="v3-tugma text-xs py-1.5 px-3"
                      >
                        Tahrir
                      </button>
                      <a
                        href={`/api/admin/ilova-kurs/test/${t.id}?format=csv`}
                        className="v3-tugma text-xs py-1.5 px-3"
                      >
                        CSV
                      </a>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </AdminPanel>
        )
      })()}

      {/* 2.5 VIDEOLAR (CLOUDFLARE R2 + 5 TB GOOGLE DRIVE) */}
      {tab === 'videolar' && (() => {
        const barchaVideolar = videoMalumot?.videolar || []
        const konfig = videoMalumot?.konfig || {}
        const filtrVideolar = videoKursFiltr
          ? barchaVideolar.filter((v) => v.kursId === videoKursFiltr)
          : barchaVideolar
        const yashirinVidSoni = filtrVideolar.filter((v) => v.holat === 'qoralama').length

        const videoPostAmal = async (body, xabar) => {
          const res = await fetch('/api/admin/ilova-kurs/video', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body),
          })
          const d = await res.json()
          if (!res.ok) {
            toast.error(d.error || 'Xatolik')
            return
          }
          if (xabar) toast.success(xabar)
          await yukla()
        }

        return (
          <AdminPanel>
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div>
                <h2 className="text-base font-bold text-[var(--v3-matn)]">
                  Dars va Masala Usuli Videolari
                </h2>
                <p className="text-xs text-[var(--v3-xira)]">
                  Cloudflare R2 (20 daqiqalik shaxsiy imzolangan havola) va 5 TB Google Drive arxiv poydevori.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {kurslar.length > 0 && (
                  <select
                    value={videoKursFiltr}
                    onChange={(e) => setVideoKursFiltr(e.target.value)}
                    className="v3-kirish text-xs py-1.5 px-2.5"
                  >
                    <option value="">Barcha kurslar</option>
                    {kurslar.map((k) => (
                      <option key={k.id} value={k.id}>{k.nomi}</option>
                    ))}
                  </select>
                )}
                {filtrVideolar.length > 0 && yashirinVidSoni > 0 && (
                  <button
                    type="button"
                    onClick={() =>
                      videoPostAmal(
                        { amal: 'ommaviy_holat', kursId: videoKursFiltr || null, holat: 'faol' },
                        'Tanlangan videolar foydalanuvchilarga ko‘rsatildi',
                      )
                    }
                    className="v3-tugma text-xs py-2 px-3 bg-emerald-600/20 border-emerald-500/40 text-emerald-200"
                  >
                    Barchasini ko‘rsatish ({filtrVideolar.length})
                  </button>
                )}
                <button
                  type="button"
                  disabled={kurslar.length === 0}
                  onClick={() => {
                    setTahrirVideo(null)
                    setVideoModal(true)
                  }}
                  className="v3-tugma v3-tugma-asosiy text-xs py-2 px-4 disabled:opacity-40"
                >
                  <Ikon nom="qosh" olcham={14} />
                  Yangi video
                </button>
              </div>
            </div>

            {/* R2 & Google Drive ulanish holati */}
            <div className="rounded-xl border border-[var(--v3-chiziq)] bg-black/20 p-3 mb-4 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                <AdminBadge tone={konfig.r2Tayyor ? 'success' : 'warning'}>
                  Cloudflare R2: {konfig.r2Tayyor ? `Ulangan (${konfig.r2Bucket})` : 'Kalit kutilmoqda'}
                </AdminBadge>
                <AdminBadge tone={konfig.driveTayyor ? 'success' : 'neutral'}>
                  Google Drive API: {konfig.driveTayyor ? 'Ulangan' : 'Ixtiyoriy havola rejimi'}
                </AdminBadge>
              </div>
              {!konfig.r2Tayyor && (
                <span className="text-[11px] text-[var(--v3-xira)]">
                  R2 uchun <code>R2_ACCOUNT_ID</code>, <code>R2_ACCESS_KEY_ID</code>, <code>R2_SECRET_ACCESS_KEY</code>, <code>R2_BUCKET</code> ni kiriting.
                </span>
              )}
            </div>

            {filtrVideolar.length === 0 ? (
              <AdminEmpty
                ikon="video"
                title="Hali videolar yuklanmagan"
                description="Masala usullari yoki dars videolarini R2 yoki Google Drive orqali qo‘shing."
              />
            ) : (
              <div className="space-y-2.5">
                {filtrVideolar.map((v) => {
                  const qoralama = v.holat === 'qoralama'
                  const badgeTone = qoralama ? 'warning' : v.holat === 'faol' ? 'success' : 'danger'
                  const badgeMatn = qoralama
                    ? 'Yashirin (Tasdiqlanmagan)'
                    : v.holat === 'faol'
                      ? 'Ko‘rinmoqda (Ochiq)'
                      : 'Yopilgan'
                  return (
                    <div
                      key={v.id}
                      className={`rounded-xl border p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                        qoralama
                          ? 'border-amber-500/30 bg-amber-950/10'
                          : 'border-[var(--v3-chiziq)] bg-[var(--v3-yuza)]'
                      }`}
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-bold text-sm text-[var(--v3-matn)]">{v.nomi}</span>
                          <AdminBadge tone={badgeTone}>{badgeMatn}</AdminBadge>
                          <AdminBadge tone="info">{v.manbaTuri === 'r2' ? 'R2' : 'Drive'}</AdminBadge>
                          {v.majburiyKorish && <AdminBadge tone="accent">Majburiy</AdminBadge>}
                          <AdminBadge tone="neutral">{v.kurs?.nomi}</AdminBadge>
                        </div>
                        <div className="text-xs text-[var(--v3-xira)]">
                          {v.darsRaqam > 0 ? `${v.darsRaqam}-dars` : 'Umumiy'} ·{' '}
                          {v.turRaqami > 0 ? `${v.turRaqami}-usul (tur)` : v.bolim}
                          {v.davomiylikSoniya ? ` · ${Math.floor(v.davomiylikSoniya / 60)}:${String(v.davomiylikSoniya % 60).padStart(2, '0')}` : ''}
                          {v.hajmBayt ? ` · ${(v.hajmBayt / 1024 / 1024).toFixed(1)} MB` : ''}
                          {` · ${v._count?.korishlar || 0} ta tugatgan`}
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            videoPostAmal(
                              { amal: 'holat', id: v.id, holat: qoralama ? 'faol' : 'qoralama' },
                              qoralama ? 'Video foydalanuvchilarga ko‘rsatildi' : 'Video yashirildi',
                            )
                          }
                          className={`v3-tugma text-xs py-1.5 px-3 ${
                            qoralama
                              ? 'bg-emerald-600/25 border-emerald-500/50 text-emerald-200 font-bold'
                              : 'border-amber-500/35 text-amber-200'
                          }`}
                        >
                          {qoralama ? 'Ko‘rsatish (Tasdiqlash)' : 'Yashirish'}
                        </button>
                        {!qoralama && (
                          <button
                            type="button"
                            onClick={() =>
                              videoPostAmal(
                                { amal: 'holat', id: v.id, holat: v.holat === 'faol' ? 'yopiq' : 'faol' },
                                'Video holati o‘zgartirildi',
                              )
                            }
                            className="v3-tugma text-xs py-1.5 px-3"
                          >
                            {v.holat === 'faol' ? 'Yopish' : 'Ochish'}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setTahrirVideo(v)
                            setVideoModal(true)
                          }}
                          className="v3-tugma text-xs py-1.5 px-3"
                        >
                          Tahrir
                        </button>
                        <button
                          type="button"
                          onClick={() => videoPostAmal({ amal: 'ochir', id: v.id }, 'Video o‘chirildi')}
                          className="v3-tugma text-xs py-1.5 px-3 text-rose-300"
                        >
                          O‘chirish
                        </button>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </AdminPanel>
        )
      })()}

      {/* 3. AXBOROT MARKAZI */}
      {tab === 'elonlar' && (
        <AdminPanel>
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div>
              <h2 className="text-base font-bold text-[var(--v3-matn)]">Axborot Markazi E'lonlari</h2>
              <p className="text-xs text-[var(--v3-xira)]">
                Hammaga yoki alohida kursga matn, rasm, PDF va havola joylash + &quot;Tanishdim&quot; nazorati.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setElonForma({
                  id: null,
                  kursId: '',
                  sarlavha: '',
                  matn: '',
                  turiElon: 'elon',
                  rasmUrl: '',
                  faylUrl: '',
                  faylNomi: '',
                  havola: '',
                  havolaMatn: '',
                  pin: false,
                })
                setElonModal(true)
              }}
              className="v3-tugma v3-tugma-asosiy text-xs py-2 px-4"
            >
              <Ikon nom="qosh" olcham={14} />
              Yangi e'lon
            </button>
          </div>

          {elonlar.length === 0 ? (
            <AdminEmpty ikon="elon" title="E'lonlar yo‘q" description="Kurs a'zolari uchun birinchi xabarni joylang." />
          ) : (
            <div className="space-y-2.5">
              {elonlar.map((el) => (
                <div
                  key={el.id}
                  className="rounded-xl border border-[var(--v3-chiziq)] bg-[var(--v3-yuza)] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      {el.pin && <AdminBadge tone="primary">PIN</AdminBadge>}
                      <AdminBadge tone="info">{el.kurs?.nomi || 'Hammaga'}</AdminBadge>
                      <span className="font-bold text-sm text-[var(--v3-matn)]">{el.sarlavha}</span>
                    </div>
                    <p className="text-xs text-[var(--v3-xira)] line-clamp-2">{el.matn}</p>
                    <div className="text-[11px] text-[var(--v3-xira)]">
                      {sanaVaqt(el.createdAt)} · {el._count?.tasdiqlar || 0} kishi &quot;Tanishdim&quot; bosgan
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => elonOqilganlarniOch(el.id)}
                      className="v3-tugma text-xs py-1.5 px-3"
                    >
                      Ko‘rganlar ({el._count?.tasdiqlar || 0})
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setElonForma({
                          id: el.id,
                          kursId: el.kursId || '',
                          sarlavha: el.sarlavha,
                          matn: el.matn,
                          turiElon: el.turi || 'elon',
                          rasmUrl: el.rasmUrl || '',
                          faylUrl: el.faylUrl || '',
                          faylNomi: el.faylNomi || '',
                          havola: el.havola || '',
                          havolaMatn: el.havolaMatn || '',
                          pin: el.pin,
                        })
                        setElonModal(true)
                      }}
                      className="v3-tugma text-xs py-1.5 px-3"
                    >
                      Tahrir
                    </button>
                    <button
                      type="button"
                      onClick={() => postAmal({ turi: 'elon_ochir', id: el.id }, "E'lon o‘chirildi")}
                      className="v3-tugma text-xs py-1.5 px-3 text-rose-300"
                    >
                      O‘chirish
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </AdminPanel>
      )}

      {/* 4. REKLAMA & SOZLAMA */}
      {tab === 'sozlama' && (
        <AdminPanel>
          <h2 className="text-base font-bold text-[var(--v3-matn)] mb-1">
            A'zo bo‘lmaganlar uchun Reklama sahifasi
          </h2>
          <p className="text-xs text-[var(--v3-xira)] mb-4">
            Kursga biriktirilmagan foydalanuvchi /ilova/kurs ga kirganda shu ma'lumotlar chiqadi.
          </p>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              postAmal(
                {
                  turi: 'sozlama_saqla',
                  reklamaSarlavha: reklamaForma.reklamaSarlavha,
                  reklamaMatn: reklamaForma.reklamaMatn,
                  afzalliklar: reklamaForma.afzalliklarMatn.split('\n').filter(Boolean),
                  tgAloqaUrl: reklamaForma.tgAloqaUrl,
                  tgAloqaMatn: reklamaForma.tgAloqaMatn,
                  tolovKartaRaqam: reklamaForma.tolovKartaRaqam,
                  tolovKartaEgasi: reklamaForma.tolovKartaEgasi,
                  tolovIzoh: reklamaForma.tolovIzoh,
                  sinovKun: Number(reklamaForma.sinovKun) || 3,
                  sinovDarsSoni: Number(reklamaForma.sinovDarsSoni) || 3,
                },
                'Reklama va to‘lov sozlamalari saqlandi',
              )
            }}
            className="space-y-3 max-w-2xl"
          >
            <div>
              <label className="block text-xs font-semibold text-[var(--v3-xira)] mb-1">Sarlavha</label>
              <input
                type="text"
                value={reklamaForma.reklamaSarlavha}
                onChange={(e) => setReklamaForma((p) => ({ ...p, reklamaSarlavha: e.target.value }))}
                className="v3-kirish w-full text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[var(--v3-xira)] mb-1">Tavsif</label>
              <textarea
                rows={3}
                value={reklamaForma.reklamaMatn}
                onChange={(e) => setReklamaForma((p) => ({ ...p, reklamaMatn: e.target.value }))}
                className="v3-kirish w-full text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[var(--v3-xira)] mb-1">
                Afzalliklar (har qator bitta punkt)
              </label>
              <textarea
                rows={4}
                value={reklamaForma.afzalliklarMatn}
                onChange={(e) => setReklamaForma((p) => ({ ...p, afzalliklarMatn: e.target.value }))}
                className="v3-kirish w-full text-sm"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[var(--v3-xira)] mb-1">
                  Admin Telegram / Aloqa havolasi
                </label>
                <input
                  type="url"
                  value={reklamaForma.tgAloqaUrl}
                  onChange={(e) => setReklamaForma((p) => ({ ...p, tgAloqaUrl: e.target.value }))}
                  placeholder="https://t.me/..."
                  className="v3-kirish w-full text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[var(--v3-xira)] mb-1">Tugma matni</label>
                <input
                  type="text"
                  value={reklamaForma.tgAloqaMatn}
                  onChange={(e) => setReklamaForma((p) => ({ ...p, tgAloqaMatn: e.target.value }))}
                  className="v3-kirish w-full text-sm"
                />
              </div>
            </div>

            <div className="pt-3 border-t border-[var(--v3-chiziq)] space-y-3">
              <div className="text-xs font-bold text-cyan-300">Karta orqali to‘lov va 3 kunlik sinov</div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[var(--v3-xira)] mb-1">Qabul qiluvchi karta raqami</label>
                  <input
                    type="text"
                    value={reklamaForma.tolovKartaRaqam}
                    onChange={(e) => setReklamaForma((p) => ({ ...p, tolovKartaRaqam: e.target.value }))}
                    placeholder="8600 0000 0000 0000"
                    className="v3-kirish w-full text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[var(--v3-xira)] mb-1">Karta egasi</label>
                  <input
                    type="text"
                    value={reklamaForma.tolovKartaEgasi}
                    onChange={(e) => setReklamaForma((p) => ({ ...p, tolovKartaEgasi: e.target.value }))}
                    placeholder="Ism Familiya"
                    className="v3-kirish w-full text-sm"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[var(--v3-xira)] mb-1">Sinov muddati (kun)</label>
                  <input
                    type="number"
                    min={1}
                    max={30}
                    value={reklamaForma.sinovKun}
                    onChange={(e) => setReklamaForma((p) => ({ ...p, sinovKun: e.target.value }))}
                    className="v3-kirish w-full text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[var(--v3-xira)] mb-1">Sinov darslari (1..N)</label>
                  <input
                    type="number"
                    min={1}
                    max={20}
                    value={reklamaForma.sinovDarsSoni}
                    onChange={(e) => setReklamaForma((p) => ({ ...p, sinovDarsSoni: e.target.value }))}
                    className="v3-kirish w-full text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[var(--v3-xira)] mb-1">To‘lov izohi</label>
                  <input
                    type="text"
                    value={reklamaForma.tolovIzoh}
                    onChange={(e) => setReklamaForma((p) => ({ ...p, tolovIzoh: e.target.value }))}
                    placeholder="Chek skrinshotini yuklang..."
                    className="v3-kirish w-full text-sm"
                  />
                </div>
              </div>
            </div>

            <button type="submit" className="v3-tugma v3-tugma-asosiy text-xs py-2.5 px-5">
              Saqlash
            </button>
          </form>
        </AdminPanel>
      )}

      {/* KURS MODALI */}
      <AdminModal
        open={kursModal}
        onClose={() => setKursModal(false)}
        title={kursForma.id ? 'Kursni tahrirlash' : 'Yangi kurs yaratish'}
        ikon="kitob"
      >
        <form
          onSubmit={async (e) => {
            e.preventDefault()
            const ok = await postAmal({ turi: 'kurs_saqla', ...kursForma }, 'Kurs saqlandi')
            if (ok) setKursModal(false)
          }}
          className="space-y-3"
        >
          <div>
            <label className="block text-xs font-semibold text-[var(--v3-xira)] mb-1">Kurs nomi *</label>
            <input
              type="text"
              required
              value={kursForma.nomi}
              onChange={(e) => setKursForma((p) => ({ ...p, nomi: e.target.value }))}
              placeholder="Masalan: Olimpiada 2026 yoki Kimyo 0 dan"
              className="v3-kirish w-full text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[var(--v3-xira)] mb-1">Tavsif</label>
            <textarea
              rows={2}
              value={kursForma.tavsif}
              onChange={(e) => setKursForma((p) => ({ ...p, tavsif: e.target.value }))}
              className="v3-kirish w-full text-sm"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[var(--v3-xira)] mb-1">Ota bo‘lim (Daraxt)</label>
              <select
                value={kursForma.otaId}
                onChange={(e) => setKursForma((p) => ({ ...p, otaId: e.target.value }))}
                className="v3-kirish w-full text-xs"
              >
                <option value="">Asosiy ildiz (ota yo‘q)</option>
                {kurslar
                  .filter((k) => k.id !== kursForma.id)
                  .map((k) => (
                    <option key={k.id} value={k.id}>{k.nomi}</option>
                  ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[var(--v3-xira)] mb-1">Turkum turi</label>
              <select
                value={kursForma.turkumTuri}
                onChange={(e) => setKursForma((p) => ({ ...p, turkumTuri: e.target.value }))}
                className="v3-kirish w-full text-xs"
              >
                <option value="nazariy">Nazariy dars (chorak)</option>
                <option value="quiz">Quiz testlar</option>
                <option value="masala">Masala darslari</option>
                <option value="elementlar">Elementlar kimyosi</option>
                <option value="reaksiyalar">Kimyoviy reaksiyalar</option>
                <option value="audio">Audio kitoblar</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div>
              <label className="block text-[11px] text-[var(--v3-xira)] mb-1">Narx (so‘m)</label>
              <input
                type="number"
                min={0}
                step={1000}
                value={kursForma.narxSom}
                onChange={(e) => setKursForma((p) => ({ ...p, narxSom: e.target.value }))}
                className="v3-kirish w-full text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] text-[var(--v3-xira)] mb-1">Obuna (kun)</label>
              <input
                type="number"
                min={0}
                value={kursForma.obunaKun}
                onChange={(e) => setKursForma((p) => ({ ...p, obunaKun: e.target.value }))}
                className="v3-kirish w-full text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] text-[var(--v3-xira)] mb-1">O‘tish (%)</label>
              <input
                type="number"
                min={50}
                max={100}
                value={kursForma.otishFoiz}
                onChange={(e) => setKursForma((p) => ({ ...p, otishFoiz: e.target.value }))}
                className="v3-kirish w-full text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] text-[var(--v3-xira)] mb-1">Quiz seriya (×)</label>
              <input
                type="number"
                min={1}
                max={10}
                value={kursForma.quizKetmaKetSoni}
                onChange={(e) => setKursForma((p) => ({ ...p, quizKetmaKetSoni: e.target.value }))}
                className="v3-kirish w-full text-xs"
              />
            </div>
          </div>
          <label className="inline-flex items-center gap-2 text-xs text-[var(--v3-xira)] mr-4">
            <input
              type="checkbox"
              checked={kursForma.ketmaKet}
              onChange={(e) => setKursForma((p) => ({ ...p, ketmaKet: e.target.checked }))}
            />
            Ketma-ket qulf (keyingi dars avvalgisi tugagach ochiladi)
          </label>
          <label className="inline-flex items-center gap-2 text-xs text-[var(--v3-xira)]">
            <input
              type="checkbox"
              checked={kursForma.faol}
              onChange={(e) => setKursForma((p) => ({ ...p, faol: e.target.checked }))}
            />
            Kurs faol (a'zolarga ochiq)
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setKursModal(false)} className="v3-tugma text-xs py-2 px-4">
              Bekor
            </button>
            <button type="submit" className="v3-tugma v3-tugma-asosiy text-xs py-2 px-4">
              Saqlash
            </button>
          </div>
        </form>
      </AdminModal>

      {/* TEST MUHARRIR MODALI */}
      {testModal && (
        <TestMuharrirModal
          open={testModal}
          onClose={() => setTestModal(false)}
          kurslar={kurslar}
          videolar={videoMalumot?.videolar || []}
          tahrirTest={tahrirTest}
          yuklashFayl={faylYuklash}
          saqlanganda={() => {
            setTestModal(false)
            toast.success('Test saqlandi')
            yukla()
          }}
        />
      )}

      {/* TEST ANALITIKASI MODALI */}
      <AdminModal
        open={Boolean(testAnalitika)}
        onClose={() => setTestAnalitika(null)}
        title={testAnalitika?.test?.nomi || 'Test natijalari'}
        subtitle="1-urinishlar reytingi va 24 soatlik TOP-5 bonuslari"
        ikon="grafik"
        maxWidth="max-w-3xl"
      >
        {testAnalitika && (
          <div className="space-y-4">
            <div className="flex justify-end">
              <a
                href={`/api/admin/ilova-kurs/test/${testAnalitika.test.id}?format=csv`}
                className="v3-tugma v3-tugma-asosiy text-xs py-1.5 px-3"
              >
                UTF-8 CSV yuklab olish
              </a>
            </div>
            <div className="max-h-60 overflow-y-auto border border-[var(--v3-chiziq)] rounded-xl p-2">
              {testAnalitika.birinchiUrinishlar?.length === 0 ? (
                <div className="text-xs text-[var(--v3-xira)] py-6 text-center">Hali yakunlangan urinish yo‘q</div>
              ) : (
                <table className="w-full text-xs text-left">
                  <thead className="text-[var(--v3-xira)] border-b border-[var(--v3-chiziq)]">
                    <tr>
                      <th className="py-1.5 px-2">#</th>
                      <th className="py-1.5 px-2">O‘quvchi</th>
                      <th className="py-1.5 px-2">Ball</th>
                      <th className="py-1.5 px-2">Vaqt</th>
                      <th className="py-1.5 px-2">24s TOP-5</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--v3-chiziq)]">
                    {testAnalitika.birinchiUrinishlar.map((u, i) => (
                      <tr key={u.id}>
                        <td className="py-1.5 px-2">{i + 1}</td>
                        <td className="py-1.5 px-2 font-medium text-[var(--v3-matn)]">
                          {u.user?.fullName || u.user?.username}
                        </td>
                        <td className="py-1.5 px-2">
                          {u.ball}/{u.jamiSavollar} ({u.foiz}%)
                        </td>
                        <td className="py-1.5 px-2">{u.sarflanganSoniya ?? '—'}s</td>
                        <td className="py-1.5 px-2">
                          {u.mukofot ? (
                            <AdminBadge tone="primary">
                              #{u.mukofot.orin} · +{u.mukofot.xp} XP
                            </AdminBadge>
                          ) : u.mukofotTekshirildi ? (
                            'TOP-5 emas'
                          ) : (
                            '24s kutilmoqda'
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>

            {testAnalitika.savolStat?.length > 0 && (
              <div>
                <h3 className="text-xs font-bold text-[var(--v3-xira)] mb-2">Savollar qiyinligi</h3>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {testAnalitika.savolStat.map((s) => (
                    <div
                      key={s.id}
                      className="rounded-lg border border-[var(--v3-chiziq)] bg-[var(--v3-yuza)] p-2 text-xs"
                    >
                      <div className="font-bold text-[var(--v3-matn)]">{s.tartib}-savol</div>
                      <div className="text-[11px] text-[var(--v3-xira)]">
                        {s.togriSoni}/{s.jamiJavob} to‘g‘ri ({s.foiz}%)
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </AdminModal>

      {/* E'LON YARATISH MODALI */}
      <AdminModal
        open={elonModal}
        onClose={() => setElonModal(false)}
        title={elonForma.id ? "E'lonni tahrirlash" : "Yangi e'lon yaratish"}
        ikon="elon"
        maxWidth="max-w-xl"
      >
        <form
          onSubmit={async (e) => {
            e.preventDefault()
            const ok = await postAmal({ turi: 'elon_saqla', ...elonForma }, "E'lon saqlandi")
            if (ok) setElonModal(false)
          }}
          className="space-y-3"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[var(--v3-xira)] mb-1">Kimga</label>
              <select
                value={elonForma.kursId}
                onChange={(e) => setElonForma((p) => ({ ...p, kursId: e.target.value }))}
                className="v3-kirish w-full text-sm"
              >
                <option value="">Hammaga (barcha kurslar)</option>
                {kurslar.map((k) => (
                  <option key={k.id} value={k.id}>
                    {k.nomi}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[var(--v3-xira)] mb-1">Turi</label>
              <select
                value={elonForma.turiElon}
                onChange={(e) => setElonForma((p) => ({ ...p, turiElon: e.target.value }))}
                className="v3-kirish w-full text-sm"
              >
                <option value="elon">E'lon</option>
                <option value="dars">Dars jadvali / Zoom</option>
                <option value="material">PDF / Material</option>
                <option value="ogohlantirish">Muhim ogohlantirish</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[var(--v3-xira)] mb-1">Sarlavha *</label>
            <input
              type="text"
              required
              value={elonForma.sarlavha}
              onChange={(e) => setElonForma((p) => ({ ...p, sarlavha: e.target.value }))}
              className="v3-kirish w-full text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[var(--v3-xira)] mb-1">Matn *</label>
            <textarea
              rows={4}
              required
              value={elonForma.matn}
              onChange={(e) => setElonForma((p) => ({ ...p, matn: e.target.value }))}
              className="v3-kirish w-full text-sm"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[var(--v3-xira)] mb-1">Rasm yuklash</label>
              <input
                type="file"
                accept="image/*"
                onChange={async (e) => {
                  const fayl = e.target.files?.[0]
                  if (!fayl) return
                  try {
                    const res = await faylYuklash(fayl)
                    setElonForma((p) => ({ ...p, rasmUrl: res.url }))
                    toast.success('Rasm yuklandi')
                  } catch (err) {
                    toast.error(err.message)
                  }
                }}
                className="text-xs text-[var(--v3-xira)]"
              />
              {elonForma.rasmUrl && (
                <div className="text-[11px] text-emerald-300 mt-1 truncate">{elonForma.rasmUrl}</div>
              )}
            </div>
            <div>
              <label className="block text-xs font-semibold text-[var(--v3-xira)] mb-1">PDF fayl yuklash</label>
              <input
                type="file"
                accept="application/pdf"
                onChange={async (e) => {
                  const fayl = e.target.files?.[0]
                  if (!fayl) return
                  try {
                    const res = await faylYuklash(fayl)
                    setElonForma((p) => ({ ...p, faylUrl: res.url, faylNomi: res.nomi }))
                    toast.success('PDF yuklandi')
                  } catch (err) {
                    toast.error(err.message)
                  }
                }}
                className="text-xs text-[var(--v3-xira)]"
              />
              {elonForma.faylNomi && (
                <div className="text-[11px] text-emerald-300 mt-1 truncate">{elonForma.faylNomi}</div>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="url"
              value={elonForma.havola}
              onChange={(e) => setElonForma((p) => ({ ...p, havola: e.target.value }))}
              placeholder="Havola (Zoom / YouTube / Telegram)"
              className="v3-kirish text-xs"
            />
            <input
              type="text"
              value={elonForma.havolaMatn}
              onChange={(e) => setElonForma((p) => ({ ...p, havolaMatn: e.target.value }))}
              placeholder="Havola tugma matni (masalan: Darsga kirish)"
              className="v3-kirish text-xs"
            />
          </div>

          <label className="inline-flex items-center gap-2 text-xs text-[var(--v3-xira)]">
            <input
              type="checkbox"
              checked={elonForma.pin}
              onChange={(e) => setElonForma((p) => ({ ...p, pin: e.target.checked }))}
            />
            Yuqoriga qadash (PIN)
          </label>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setElonModal(false)} className="v3-tugma text-xs py-2 px-4">
              Bekor
            </button>
            <button type="submit" className="v3-tugma v3-tugma-asosiy text-xs py-2 px-4">
              Joylashtirish
            </button>
          </div>
        </form>
      </AdminModal>

      {/* "TANISHDIM" BOSGANLAR MODALI */}
      <AdminModal
        open={Boolean(elonOquvchilar)}
        onClose={() => setElonOquvchilar(null)}
        title={elonOquvchilar?.elon?.sarlavha || 'E’lon nazorati'}
        subtitle={elonOquvchilar?.elon?.kursNomi}
        ikon="tasdiq"
      >
        {elonOquvchilar && (
          <div className="space-y-4 text-xs">
            <div>
              <div className="font-bold text-emerald-300 mb-1.5">
                Tanishganlar ({elonOquvchilar.tasdiqlar?.length || 0})
              </div>
              <div className="max-h-40 overflow-y-auto space-y-1">
                {elonOquvchilar.tasdiqlar?.map((t) => (
                  <div key={t.id} className="flex justify-between py-1 border-b border-[var(--v3-chiziq)]">
                    <span className="text-[var(--v3-matn)]">{t.user?.fullName || t.user?.username}</span>
                    <span className="text-[var(--v3-xira)]">{sanaVaqt(t.tanishdiAt)}</span>
                  </div>
                ))}
              </div>
            </div>
            <div>
              <div className="font-bold text-amber-300 mb-1.5">
                Hali ko‘rmaganlar ({elonOquvchilar.kormaganlar?.length || 0})
              </div>
              <div className="max-h-40 overflow-y-auto space-y-1 text-[var(--v3-xira)]">
                {elonOquvchilar.kormaganlar?.map((u) => (
                  <div key={u.id} className="py-1 border-b border-[var(--v3-chiziq)]">
                    {u.fullName || u.username} (@{u.username})
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </AdminModal>

      <VideoYuklashModal
        key={tahrirVideo?.id || (videoModal ? 'yangi-video' : 'yopiq-video')}
        open={videoModal}
        onClose={() => {
          setVideoModal(false)
          setTahrirVideo(null)
        }}
        kurslar={kurslar}
        tahrirVideo={tahrirVideo}
        konfig={videoMalumot?.konfig || {}}
        saqlanganda={yukla}
      />
    </div>
  )
}
