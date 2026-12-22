'use client'

import { useState } from 'react'
import {
  AdminBadge,
  AdminEmpty,
  AdminPanel,
} from '@/components/admin/AdminUI'
import Ikon from '@/components/Ikon'
import AdminKursModal from './AdminKursModal'

export default function AdminKurslarBolimi({
  kurslar = [],
  azolarniOch,
  qizilOgohlantirishlar = [],
  adminHuquq = {},
  tanlanganKursId,
  setTanlanganKursId,
  postAmal,
  yuborilmoqda,
  onOchirTasdiq,
}) {
  const [kursModal, setKursModal] = useState(false)
  const [qizilOchiq, setQizilOchiq] = useState(false)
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

  return (
    <div className="space-y-5">
      {qizilOgohlantirishlar.length > 0 && (
        <AdminPanel>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Ikon nom="ogohlantirish" olcham={18} className="text-rose-400" />
              <div>
                <h2 className="text-sm font-bold text-rose-300">
                  Qiynalayotgan o‘quvchilar (3+ marta 80% dan past)
                </h2>
                <p className="text-xs text-[var(--v3-xira)]">
                  80%+ natija qayd etilganda ogohlantirish avtomatik yechiladi.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <AdminBadge tone="danger">{qizilOgohlantirishlar.length} ta holat</AdminBadge>
              <button
                type="button"
                onClick={() => setQizilOchiq((v) => !v)}
                className="v3-tugma text-xs py-1.5 px-3"
              >
                {qizilOchiq ? 'Yopish ▴' : 'Ro‘yxatni ko‘rish ▾'}
              </button>
            </div>
          </div>

          {qizilOchiq && (
            <div className="mt-3 pt-3 border-t border-[var(--v3-chiziq)] overflow-x-auto">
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
                        <div className="text-xs text-[var(--v3-xira)]">@{q.username || q.user?.username}</div>
                      </td>
                      <td className="py-2 pr-3 text-[var(--v3-xira)]">{q.kursNomi} · {q.mavzuNomi}</td>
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
          )}
        </AdminPanel>
      )}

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
            description="O‘quvchilarni qo‘shish va test yuklash uchun avval kamida bitta kurs yarating."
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
                  <div className="min-w-0">
                    <div className="font-bold text-sm text-[var(--v3-matn)] truncate">{k.nomi}</div>
                    <div className="text-xs text-[var(--v3-xira)] truncate">/{k.slug}</div>
                  </div>
                  <AdminBadge tone={k.faol ? 'success' : 'neutral'}>
                    {k.faol ? 'Faol' : 'Yopiq'}
                  </AdminBadge>
                </div>
                <div className="mt-3 flex items-center justify-between gap-2 text-xs text-[var(--v3-xira)]">
                  {adminHuquq.foydalanuvchilar ? (
                    <button type="button" className="min-h-11 font-bold text-[var(--v3-urgu)]"
                      onClick={(e) => { e.stopPropagation(); azolarniOch(k.id) }}>O‘quvchilar →</button>
                  ) : <span>{k._count?.testlar || 0} test</span>}
                  <div className="flex items-center gap-2.5">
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
                    {adminHuquq?.pul && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation()
                          onOchirTasdiq({
                            sarlavha: `"${k.nomi}" kursini butunlay o‘chirasizmi?`,
                            bajarish: () => postAmal({ turi: 'kurs_ochir', id: k.id }, 'Kurs o‘chirildi'),
                          })
                        }}
                        className="text-rose-300 hover:underline"
                      >
                        O‘chirish
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </AdminPanel>

      <AdminKursModal
        open={kursModal}
        onClose={() => setKursModal(false)}
        kursForma={kursForma}
        setKursForma={setKursForma}
        kurslar={kurslar}
        adminHuquq={adminHuquq}
        postAmal={postAmal}
        yuborilmoqda={yuborilmoqda}
      />
    </div>
  )
}
