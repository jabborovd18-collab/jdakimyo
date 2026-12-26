'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import toast from 'react-hot-toast'
import {
  AdminBadge,
  AdminLoading,
  AdminModal,
  AdminPageHeader,
  AdminStatCard,
  AdminTabs,
} from '@/components/admin/AdminUI'
import Ikon from '@/components/Ikon'
import TestMuharrirModal from './TestMuharrirModal'
import VideoYuklashModal from './VideoYuklashModal'
import Bosqich2AdminBolimi from './Bosqich2AdminBolimi'
import MasalaBoshqaruviBolimi from './MasalaBoshqaruviBolimi'
import AudioBoshqaruviBolimi from './AudioBoshqaruviBolimi'
import BildirishnomaBoshqaruviBolimi from './BildirishnomaBoshqaruviBolimi'
import dynamic from 'next/dynamic'
import AdminKurslarBolimi from './AdminKurslarBolimi'
import AdminTestlarBolimi from './AdminTestlarBolimi'
import AdminVideolarBolimi from './AdminVideolarBolimi'
import AdminElonVaSozlama from './AdminElonVaSozlama'
import AdminSavolShikoyatlariBolimi from './AdminSavolShikoyatlariBolimi'

const Tahlil = dynamic(() => import('./Tahlil'), { loading: () => <AdminLoading /> })
const AzolarMarkazi = dynamic(() => import('./AzolarMarkazi'), { loading: () => <AdminLoading /> })
const AdminMobilFoydalanuvchilar = dynamic(() => import('./AdminMobilFoydalanuvchilar'), { loading: () => <AdminLoading /> })

const BARCHA_TAB_IDLAR = [
  'azolar', 'tahlil', 'mobil',
  'kurslar',
  'testlar',
  'shikoyatlar',
  'videolar',
  'masalalar',
  'qollanmalar',
  'audiolar',
  'elonlar',
  'bildirishnoma',
  'tolovlar',
  'sozlama',
]

export default function IlovaKursBoshqaruvi() {
  const [tanlovT, tanlaT] = useState(null)
  const [filtrT, eslaT] = useState()
  const [tab, setTabState] = useState('kurslar')
  const [yuklanmoqda, setYuklanmoqda] = useState(true)
  const [yuborilmoqda, setYuborilmoqda] = useState(false)
  const [malumot, setMalumot] = useState(null)

  const [tanlanganKursId, setTanlanganKursId] = useState('')
  const [azoKurs, setAzoKurs] = useState('')

  const [testModal, setTestModal] = useState(false)
  const [tahrirTest, setTahrirTest] = useState(null)
  const [testAnalitika, setTestAnalitika] = useState(null)
  const [testKursFiltr, setTestKursFiltr] = useState('')

  const [videoMalumot, setVideoMalumot] = useState({ videolar: [], konfig: {} })
  const [videoModal, setVideoModal] = useState(false)
  const [tahrirVideo, setTahrirVideo] = useState(null)
  const [videoKursFiltr, setVideoKursFiltr] = useState('')

  const [elonOquvchilar, setElonOquvchilar] = useState(null)
  const [tasdiqOchirModal, setTasdiqOchirModal] = useState(null)
  const formaYuklandiRef = useRef(false)
  const tanlanganKursRef = useRef(tanlanganKursId)
  tanlanganKursRef.current = tanlanganKursId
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

  const setTab = useCallback((yangiTab) => {
    if (!BARCHA_TAB_IDLAR.includes(yangiTab)) return
    if (yangiTab !== 'masalalar') tanlaT(null)
    setTabState(yangiTab)
    if (typeof window !== 'undefined') {
      try {
        const u = new URL(window.location.href)
        u.searchParams.set('tab', yangiTab)
        window.history.replaceState(window.history.state, '', `${u.pathname}${u.search}`)
      } catch {}
    }
  }, [])

  useEffect(() => {
    if (typeof window === 'undefined') return
    try {
      const sp = new URLSearchParams(window.location.search)
      const qTab = sp.get('tab')
      if (qTab && BARCHA_TAB_IDLAR.includes(qTab)) setTabState(qTab)
    } catch {}
  }, [])

  const yukla = useCallback(async () => {
    try {
      const [res, vidRes] = await Promise.all([
        fetch('/api/admin/ilova-kurs?ixcham=1', { cache: 'no-store' }),
        fetch('/api/admin/ilova-kurs/video', { cache: 'no-store' }).catch(() => null),
      ])
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Xatolik')
      setMalumot(data)
      if (vidRes?.ok) {
        const vidData = await vidRes.json().catch(() => null)
        if (vidData?.success) {
          setVideoMalumot({ videolar: vidData.videolar || [], konfig: vidData.konfig || {} })
        }
      }
      if (!tanlanganKursRef.current && data.kurslar?.length > 0) setTanlanganKursId(data.kurslar[0].id)
      if (data.sozlama && !formaYuklandiRef.current) {
        formaYuklandiRef.current = true
        setReklamaForma({
          reklamaSarlavha: data.sozlama.reklamaSarlavha || '',
          reklamaMatn: data.sozlama.reklamaMatn || '',
          afzalliklarMatn: Array.isArray(data.sozlama.afzalliklar) ? data.sozlama.afzalliklar.join('\n') : '',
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
  }, [])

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
    if (yuborilmoqda) return null
    setYuborilmoqda(true)
    try {
      const res = await fetch('/api/admin/ilova-kurs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      const data = await res.json()
      if (!res.ok) {
        if (res.status === 409 && body?.turi === 'test_ochir' && !body?.tasdiqOchirish) {
          setTasdiqOchirModal({
            sarlavhaTitle: 'Urinishlari bor testni o‘chirish',
            sarlavha: `${data.error || 'Bu testda urinishlar mavjud.'} Baribir butunlay o‘chirasizmi?`,
            tugma: 'Ha, butunlay o‘chirish',
            bajarish: () => postAmal({ ...body, tasdiqOchirish: true }, xabar),
          })
          return null
        }
        toast.error(data.error || 'Xatolik yuz berdi')
        return null
      }
      if (xabar) toast.success(xabar)
      await yukla()
      return data
    } finally {
      setYuborilmoqda(false)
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

  const adminHuquq = useMemo(() => malumot?.adminHuquq || {}, [malumot?.adminHuquq])
  const kurslar = useMemo(() => malumot?.kurslar || [], [malumot?.kurslar])
  const testlar = useMemo(() => malumot?.testlar || [], [malumot?.testlar])
  const elonlar = useMemo(() => malumot?.elonlar || [], [malumot?.elonlar])

  const stat = malumot?.statistika || {}
  const kutilayotganTolovlar = stat.kutilayotganTolovlarSoni || 0
  const yangiShikoyatlar = stat.yangiShikoyatlarSoni || 0
  const kutilayotganMasalalar = stat.kutilayotganMasalalarSoni || 0

  const tabGuruhlar = useMemo(() => {
    const tarkib = [
      { id: 'kurslar', label: 'Kurslar', ikon: 'kitob', count: kurslar.length },
      ...(adminHuquq.foydalanuvchilar ? [{ id: 'azolar', label: 'O‘quvchilar', ikon: 'odamlar' }, { id: 'tahlil', label: 'Tahlil', ikon: 'hisob' }, { id: 'mobil', label: 'Mobil ilova', ikon: 'ilova' }] : []),
      { id: 'testlar', label: 'Testlar', ikon: 'quiz', count: testlar.length },
      {
        id: 'shikoyatlar',
        label: 'Savol shikoyatlari',
        ikon: 'bayroq',
        count: yangiShikoyatlar || undefined,
      },
      { id: 'videolar', label: 'Videolar', ikon: 'video', count: (videoMalumot?.videolar || []).length },
      { id: 'masalalar', label: 'Masalalar', ikon: 'hisob', count: kutilayotganMasalalar || undefined },
      { id: 'qollanmalar', label: 'PDF va Savollar', ikon: 'fayl' },
      { id: 'audiolar', label: 'Audio Kitoblar', ikon: 'ovoz' },
    ]
    const boshqaruv = [
      { id: 'elonlar', label: 'Axborot Markazi', ikon: 'elon', count: elonlar.length },
      ...(adminHuquq?.bildirishnoma !== false
        ? [{ id: 'bildirishnoma', label: 'Push Xabarlar', ikon: 'qongiroq' }]
        : []),
      ...(adminHuquq?.pul
        ? [{ id: 'tolovlar', label: 'To‘lovlar', ikon: 'tanga', count: kutilayotganTolovlar || undefined }]
        : []),
      ...(adminHuquq?.sozlamalar || adminHuquq?.pul
        ? [{ id: 'sozlama', label: 'Sozlamalar', ikon: 'sozlama' }]
        : []),
    ]
    return { tarkib, boshqaruv, barchasi: [...tarkib, ...boshqaruv] }
  }, [kurslar.length, testlar.length, yangiShikoyatlar, kutilayotganMasalalar, videoMalumot?.videolar, elonlar.length, adminHuquq, kutilayotganTolovlar])

  useEffect(() => {
    if (!yuklanmoqda && tabGuruhlar.barchasi.length > 0 && !tabGuruhlar.barchasi.some((t) => t.id === tab)) {
      setTabState(tabGuruhlar.barchasi[0].id)
    }
  }, [yuklanmoqda, tabGuruhlar.barchasi, tab])

  if (yuklanmoqda) return <AdminLoading />

  const qizilOgohlantirishlar = malumot?.qizilOgohlantirishlar || []

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Kurs boshqaruvi"
        subtitle="JDA Kimyo · O‘quvchilar, darslar va obunalar"
        ikon="ilova"
        badge={<AdminBadge tone="info">PWA</AdminBadge>}
        actions={
          <a href="/ilova" target="_blank" rel="noreferrer" className="v3-tugma text-xs py-2 px-3.5">
            <Ikon nom="tashqi" olcham={14} />
            Ilovani ochish
          </a>
        }
      />

      {tab !== 'azolar' && tab !== 'tahlil' && <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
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
          sub={stat.qizilSoni > 0 ? `${stat.qizilSoni} ta ogohlantirish` : undefined}
          ikon="kubok"
          tone="accent"
        />
      </div>}

      <div className="space-y-2">
        <div className="text-xs font-semibold text-[var(--v3-xira)]">Kurs va o‘quv materiallari</div>
        <AdminTabs tabs={tabGuruhlar.tarkib} active={tab} onChange={setTab} />
        <div className="text-xs font-semibold text-[var(--v3-xira)] pt-1">Aloqa, to‘lovlar va sozlamalar</div>
        <AdminTabs tabs={tabGuruhlar.boshqaruv} active={tab} onChange={setTab} />
      </div>

      {(tab === 'tolovlar' || tab === 'qollanmalar') && (
        <Bosqich2AdminBolimi turi={tab} kurslar={kurslar} onYangila={() => yukla()} />
      )}
      {tab === 'tahlil' && adminHuquq.foydalanuvchilar && (
        <Tahlil kurslar={kurslar} initial={filtrT} remember={eslaT} history={u => {
          tanlaT({ id: u.id, nom: u.fullName || u.username })
          setTab('masalalar')
        }} />
      )}
      {tab === 'masalalar' && <MasalaBoshqaruviBolimi boshlangich={tanlovT} kurslar={kurslar} onYangila={() => yukla()} />}
      {tab === 'audiolar' && <AudioBoshqaruviBolimi kurslar={kurslar} onYangila={() => yukla()} />}
      {tab === 'bildirishnoma' && <BildirishnomaBoshqaruviBolimi />}

      {tab === 'azolar' && adminHuquq.foydalanuvchilar && (
        <AzolarMarkazi kurslar={kurslar} kurs={azoKurs} setKurs={setAzoKurs} yangila={yukla} />
      )}
      {tab === 'mobil' && adminHuquq.foydalanuvchilar && <AdminMobilFoydalanuvchilar />}
      {tab === 'kurslar' && (
        <AdminKurslarBolimi
          kurslar={kurslar}
          azolarniOch={(id) => { setAzoKurs(id); setTab('azolar'); window.scrollTo(0, 0) }}
          qizilOgohlantirishlar={qizilOgohlantirishlar}
          adminHuquq={adminHuquq}
          tanlanganKursId={tanlanganKursId}
          setTanlanganKursId={setTanlanganKursId}
          postAmal={postAmal}
          yuborilmoqda={yuborilmoqda}
          onOchirTasdiq={setTasdiqOchirModal}
        />
      )}

      {tab === 'testlar' && (
        <AdminTestlarBolimi
          kurslar={kurslar}
          testlar={testlar}
          testKursFiltr={testKursFiltr}
          setTestKursFiltr={setTestKursFiltr}
          postAmal={postAmal}
          yuborilmoqda={yuborilmoqda}
          onYangiTest={() => {
            setTahrirTest(null)
            setTestModal(true)
          }}
          onTahrirTest={(t) => {
            setTahrirTest(t)
            setTestModal(true)
          }}
          testAnalitika={testAnalitika}
          setTestAnalitika={setTestAnalitika}
          testAnalitikaOch={testAnalitikaOch}
          onOchirTasdiq={setTasdiqOchirModal}
        />
      )}

      {tab === 'shikoyatlar' && (
        <AdminSavolShikoyatlariBolimi
          kurslar={kurslar}
          onTestTahrirOch={(tId) => {
            const topilgan = testlar.find((t) => t.id === tId)
            if (!topilgan) {
              toast.error('Test topilmadi')
              return
            }
            setTahrirTest(topilgan)
            setTestModal(true)
          }}
          onOchirTasdiq={setTasdiqOchirModal}
          onYangila={() => yukla()}
        />
      )}

      {tab === 'videolar' && (
        <AdminVideolarBolimi
          kurslar={kurslar}
          videoMalumot={videoMalumot}
          videoKursFiltr={videoKursFiltr}
          setVideoKursFiltr={setVideoKursFiltr}
          yukla={yukla}
          onYangiVideo={() => {
            setTahrirVideo(null)
            setVideoModal(true)
          }}
          onTahrirVideo={(v) => {
            setTahrirVideo(v)
            setVideoModal(true)
          }}
          onOchirTasdiq={setTasdiqOchirModal}
        />
      )}

      {(tab === 'elonlar' || tab === 'sozlama') && (
        <AdminElonVaSozlama
          rejim={tab}
          kurslar={kurslar}
          elonlar={elonlar}
          adminHuquq={adminHuquq}
          reklamaForma={reklamaForma}
          setReklamaForma={setReklamaForma}
          faylYuklash={faylYuklash}
          postAmal={postAmal}
          yuborilmoqda={yuborilmoqda}
          elonOquvchilar={elonOquvchilar}
          setElonOquvchilar={setElonOquvchilar}
          elonOqilganlarniOch={elonOqilganlarniOch}
          onOchirTasdiq={setTasdiqOchirModal}
        />
      )}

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

      <AdminModal
        open={Boolean(tasdiqOchirModal)}
        onClose={() => setTasdiqOchirModal(null)}
        title={tasdiqOchirModal?.sarlavhaTitle || 'Tasdiqlash'}
        ikon="ogohlantirish"
        maxWidth="max-w-sm"
      >
        {tasdiqOchirModal && (
          <div className="space-y-4">
            <p className="text-xs text-[var(--v3-matn)] leading-relaxed">{tasdiqOchirModal.sarlavha}</p>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setTasdiqOchirModal(null)} className="v3-tugma text-xs py-2 px-3.5">
                Bekor
              </button>
              <button
                type="button"
                onClick={async () => {
                  const fn = tasdiqOchirModal.bajarish
                  setTasdiqOchirModal(null)
                  await fn?.()
                }}
                className="v3-tugma text-xs py-2 px-3.5 bg-rose-500/20 text-rose-200 border-rose-500/40"
              >
                {tasdiqOchirModal.tugma || 'Ha, o‘chirish'}
              </button>
            </div>
          </div>
        )}
      </AdminModal>
    </div>
  )
}
