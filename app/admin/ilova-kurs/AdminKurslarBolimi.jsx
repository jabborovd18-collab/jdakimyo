'use client'

import { useState } from 'react'
import {
  AdminBadge,
  AdminEmpty,
  AdminPagination,
  AdminPanel,
} from '@/components/admin/AdminUI'
import Ikon from '@/components/Ikon'
import { sanaVaqt } from '@/lib/sana'
import AdminKursModal from './AdminKursModal'

export default function AdminKurslarBolimi({
  kurslar = [],
  azoliklar = [],
  azolikSahifa = { page: 1, limit: 50, jami: 0 },
  qizilOgohlantirishlar = [],
  adminHuquq = {},
  tanlanganKursId,
  setTanlanganKursId,
  azoQidir,
  setAzoQidir,
  azoKursFiltr = '',
  setAzoKursFiltr,
  onAzoSahifaOzgardi,
  qidiruvMatn,
  setQidiruvMatn,
  qidiruvNatija = [],
  qidirmoqda,
  foydalanuvchiQidir,
  setQidiruvNatija,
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

  const filtrAzoliklar = azoliklar
  const jamiSahifa = Math.max(1, Math.ceil((azolikSahifa?.jami || 0) / (azolikSahifa?.limit || 50)))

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
                  <span>{k._count?.azoliklar || 0} a&apos;zo · {k._count?.testlar || 0} test</span>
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

      {adminHuquq?.foydalanuvchilar !== false && (
        <AdminPanel>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
            <div>
              <h2 className="text-base font-bold text-[var(--v3-matn)]">O‘quvchilarni kursga biriktirish</h2>
              <p className="text-xs text-[var(--v3-xira)]">
                Ism, username, email yoki Telegram bo‘yicha qidiring va kursga qo‘shing.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div>
                <label className="block text-[11px] font-semibold text-[var(--v3-xira)] mb-0.5">Qo‘shish uchun kurs</label>
                <select
                  value={tanlanganKursId}
                  onChange={(e) => setTanlanganKursId(e.target.value)}
                  aria-label="Qo‘shish uchun kursni tanlash"
                  className="v3-kirish text-xs py-2"
                >
                  {kurslar.map((k) => (
                    <option key={k.id} value={k.id}>{k.nomi}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[var(--v3-xira)] mb-0.5">A’zolar kursi</label>
                <select
                  value={azoKursFiltr}
                  onChange={(e) => {
                    const v = e.target.value
                    setAzoKursFiltr?.(v)
                    onAzoSahifaOzgardi(1, azoQidir, v)
                  }}
                  aria-label="A’zolarni kurs bo‘yicha filtrlash"
                  className="v3-kirish text-xs py-2"
                >
                  <option value="">Barcha kurslar a&apos;zolari</option>
                  {kurslar.map((k) => (
                    <option key={k.id} value={k.id}>{k.nomi}</option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-4">
            <form onSubmit={foydalanuvchiQidir} className="flex gap-2">
              <input
                type="text"
                value={qidiruvMatn}
                onChange={(e) => setQidiruvMatn(e.target.value)}
                placeholder="Yangi o‘quvchi qo‘shish (username/email/TG)..."
                className="v3-kirish flex-1 text-xs"
              />
              <button type="submit" disabled={qidirmoqda} className="v3-tugma v3-tugma-asosiy text-xs px-3.5">
                <Ikon nom="qidiruv" olcham={14} />
                {qidirmoqda ? '...' : 'Qidirish'}
              </button>
            </form>

            <form
              onSubmit={(e) => {
                e.preventDefault()
                onAzoSahifaOzgardi(1, azoQidir, azoKursFiltr)
              }}
              className="flex gap-2"
            >
              <input
                type="text"
                value={azoQidir}
                onChange={(e) => setAzoQidir(e.target.value)}
                placeholder="Mavjud a’zolar ichidan filtr..."
                className="v3-kirish flex-1 text-xs"
              />
              <button type="submit" className="v3-tugma text-xs px-3.5">
                Filtrlash
              </button>
            </form>
          </div>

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
                      <div className="text-xs text-[var(--v3-xira)] truncate">
                        {u.email}
                        {u.telegramUlanish?.username ? ` · TG @${u.telegramUlanish.username}` : ''}
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={!tanlanganKursId || yuborilmoqda}
                      onClick={() =>
                        postAmal(
                          { turi: 'azo_qosh', kursId: tanlanganKursId, userId: u.id },
                          azosi ? 'A’zolik yangilandi' : 'Kursga qo‘shildi',
                        )
                      }
                      className="v3-tugma v3-tugma-asosiy text-xs py-1.5 px-3 shrink-0 disabled:opacity-40"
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
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="text-[var(--v3-xira)] border-b border-[var(--v3-chiziq)]">
                    <tr>
                      <th className="py-2 pr-3">O‘quvchi</th>
                      <th className="py-2 pr-3">Kurs</th>
                      <th className="py-2 pr-3">Manba / Muddat</th>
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
                          <div className="text-xs text-[var(--v3-xira)]">
                            @{a.user?.username}
                            {a.user?.telegramUlanish?.username ? ` · TG @${a.user.telegramUlanish.username}` : ''}
                          </div>
                        </td>
                        <td className="py-2.5 pr-3 text-[var(--v3-xira)]">{a.kurs?.nomi}</td>
                        <td className="py-2.5 pr-3">
                          <div className="flex flex-col gap-1">
                            <AdminBadge tone="info">{a.manba || 'admin'}</AdminBadge>
                            <span className="text-xs text-[var(--v3-xira)]">
                              {a.tugashAt ? `Tugaydi: ${sanaVaqt(a.tugashAt)}` : 'Cheksiz'}
                            </span>
                          </div>
                        </td>
                        <td className="py-2.5 pr-3">
                          <AdminBadge tone={a.holat === 'faol' ? 'success' : 'neutral'}>{a.holat}</AdminBadge>
                        </td>
                        <td className="py-2.5 text-right space-x-2">
                          <button
                            type="button"
                            disabled={yuborilmoqda}
                            onClick={() =>
                              postAmal(
                                { turi: 'azo_holat', id: a.id, holat: a.holat === 'faol' ? 'nofaol' : 'faol' },
                                'Holat yangilandi',
                              )
                            }
                            className="text-sky-300 hover:underline disabled:opacity-40"
                          >
                            {a.holat === 'faol' ? 'To‘xtatish' : 'Faollashtirish'}
                          </button>
                          <button
                            type="button"
                            disabled={yuborilmoqda}
                            onClick={() =>
                              onOchirTasdiq({
                                sarlavha: "Ushbu o‘quvchini kursdan chiqarasizmi?",
                                bajarish: () => postAmal({ turi: 'azo_holat', id: a.id, amal: 'ochir' }, 'O‘chirildi'),
                              })
                            }
                            className="text-rose-300 hover:underline disabled:opacity-40"
                          >
                            Chiqarish
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <AdminPagination
                page={azolikSahifa?.page || 1}
                totalPages={jamiSahifa}
                total={azolikSahifa?.jami || 0}
                onPageChange={(p) => onAzoSahifaOzgardi(p, azoQidir, azoKursFiltr)}
              />
            </>
          )}
        </AdminPanel>
      )}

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
