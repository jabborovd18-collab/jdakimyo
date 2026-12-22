'use client'

import { useState } from 'react'
import { AdminBadge, AdminEmpty, AdminModal, AdminPanel } from '@/components/admin/AdminUI'
import Ikon from '@/components/Ikon'
import { sanaVaqt } from '@/lib/sana'

export default function AdminTestlarBolimi({
  kurslar = [],
  testlar = [],
  testKursFiltr,
  setTestKursFiltr,
  postAmal,
  yuborilmoqda,
  onYangiTest,
  onTahrirTest,
  testAnalitika,
  setTestAnalitika,
  testAnalitikaOch,
  onOchirTasdiq,
}) {
  const [turFiltr, setTurFiltr] = useState('')
  const filtrTestlar = testlar.filter((t) => {
    if (testKursFiltr && t.kursId !== testKursFiltr) return false
    const tTur = t.testTuri || 'kurs'
    if (turFiltr === 'bepul') return tTur === 'sinf' || tTur === 'abituriyent'
    if (turFiltr && tTur !== turFiltr) return false
    return true
  })
  const yashirinSoni = filtrTestlar.filter((t) => t.holat === 'qoralama').length
  const ochiqSoni = filtrTestlar.filter((t) => t.holat === 'faol').length
  const bepulSoni = filtrTestlar.filter((t) => (t.testTuri === 'sinf' || t.testTuri === 'abituriyent') && t.holat === 'faol').length

  return (
    <>
      <AdminPanel>
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h2 className="text-base font-bold text-[var(--v3-matn)]">Mavzu Testlari</h2>
            <p className="text-xs text-[var(--v3-xira)]">
              Yechilganda +20 XP beriladi. Bepul bosqichda faqat «Sinf» va «Abituriyent» toifasidagi faol testlar ilovada ko‘rinadi.{' '}
              {filtrTestlar.length > 0 && (
                <span>
                  (<strong className="text-emerald-300">{ochiqSoni} ta faol</strong> ·{' '}
                  <strong className="text-cyan-300">{bepulSoni} ta bepul ochiq</strong> ·{' '}
                  <strong className="text-amber-300">{yashirinSoni} ta yashirin</strong>)
                </span>
              )}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={turFiltr}
              onChange={(e) => setTurFiltr(e.target.value)}
              aria-label="Testlarni toifa bo‘yicha filtrlash"
              className="v3-kirish text-xs py-1.5 px-2.5"
            >
              <option value="">Barcha toifalar</option>
              <option value="bepul">Barcha bepul testlar</option>
              <option value="sinf">Sinf testlari (Bepul)</option>
              <option value="abituriyent">Abituriyent testlari (Bepul)</option>
              <option value="kurs">Kurs testlari (Yopiq)</option>
            </select>
            {kurslar.length > 0 && (
              <select
                value={testKursFiltr}
                onChange={(e) => setTestKursFiltr(e.target.value)}
                aria-label="Testlarni kurs bo‘yicha filtrlash"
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
                disabled={yuborilmoqda}
                onClick={() =>
                  onOchirTasdiq({
                    sarlavhaTitle: 'Ommaviy ko‘rsatish',
                    sarlavha: `${yashirinSoni} ta qoralamani ochasizmi? Yopilgan testlar o‘zgarishsiz qoladi.`,
                    tugma: 'Ha, ko‘rsatish',
                    bajarish: () =>
                      postAmal(
                        { turi: 'testlar_ommaviy_holat', kursId: testKursFiltr || null, holat: 'faol', ids: filtrTestlar.filter(t => t.holat === 'qoralama').map(t => t.id) },
                        'Barcha tanlangan testlar foydalanuvchilarga ko‘rsatildi',
                      ),
                  })
                }
                className="v3-tugma text-xs py-2 px-3 bg-emerald-600/20 border-emerald-500/40 text-emerald-200 hover:bg-emerald-600/30 disabled:opacity-40"
              >
                Qoralamalarni ochish ({yashirinSoni})
              </button>
            )}
            {filtrTestlar.length > 0 && ochiqSoni > 0 && (
              <button
                type="button"
                disabled={yuborilmoqda}
                onClick={() =>
                  onOchirTasdiq({
                    sarlavhaTitle: 'Ommaviy yashirish',
                    sarlavha: `${ochiqSoni} ta faol testni qoralama holatiga o‘tkazasizmi? Yopilgan testlar o‘zgarishsiz qoladi.`,
                    tugma: 'Ha, yashirish',
                    bajarish: () =>
                      postAmal(
                        { turi: 'testlar_ommaviy_holat', kursId: testKursFiltr || null, holat: 'qoralama', ids: filtrTestlar.filter(t => t.holat === 'faol').map(t => t.id) },
                        'Tanlangan testlar foydalanuvchilardan yashirildi',
                      ),
                  })
                }
                className="v3-tugma text-xs py-2 px-3 border-amber-500/35 text-amber-200 hover:bg-amber-500/15 disabled:opacity-40"
              >
                Faol testlarni yashirish ({ochiqSoni})
              </button>
            )}
            <button
              type="button"
              disabled={kurslar.length === 0}
              onClick={onYangiTest}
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
              const tone = qoralamami ? 'warning' : hol.ochiq ? 'success' : hol.holat === 'kutilmoqda' ? 'info' : 'danger'
              const holatYorligi = qoralamami
                ? 'Yashirin (Qoralama)'
                : hol.ochiq
                  ? 'Ko‘rinmoqda (Ochiq)'
                  : hol.holat === 'kutilmoqda'
                    ? 'Rejada (Kutilmoqda)'
                    : 'Yopilgan'
              const ochirMumkin = (t._count?.urinishlar || 0) === 0 || qoralamami
              return (
                <div
                  key={t.id}
                  className={`rounded-xl border p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                    qoralamami ? 'border-amber-500/30 bg-amber-950/10' : 'border-[var(--v3-chiziq)] bg-[var(--v3-yuza)]'
                  }`}
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-sm text-[var(--v3-matn)]">{t.nomi}</span>
                      <AdminBadge tone={tone}>{holatYorligi}</AdminBadge>
                      {t.testTuri === 'sinf' ? (
                        <AdminBadge tone="primary">Bepul · {t.sinf ? `${t.sinf}-sinf` : 'Sinf'}</AdminBadge>
                      ) : t.testTuri === 'abituriyent' ? (
                        <AdminBadge tone="primary">Bepul · Abituriyent</AdminBadge>
                      ) : (
                        <AdminBadge tone="neutral">Kurs testi</AdminBadge>
                      )}
                      <AdminBadge tone="neutral">{t.kurs?.nomi}</AdminBadge>
                      {t.majburiyVideo && <AdminBadge tone="info">Video shart: {t.majburiyVideo.nomi}</AdminBadge>}
                    </div>
                    <div className="text-xs text-[var(--v3-xira)]">
                      Mavzu: <strong className="text-[var(--v3-matn)]">{t.mavzuNomi}</strong> ·{' '}
                      {t.savolBankDanSoni > 0 ? 'Bankdan ' + t.savolBankDanSoni : t.savollarSoni} savol · {t.vaqtDaqiqa} daq ·{' '}
                      {t._count?.urinishlar || 0} ta 1-urinish · {t._count?.topMukofotlar || 0} ta TOP-5 mukofot
                    </div>
                    {(t.boshlanishVaqti || t.tugashVaqti) && (
                      <div className="text-xs text-[var(--v3-xira)]">
                        Jadval: {t.boshlanishVaqti ? sanaVaqt(t.boshlanishVaqti) : 'hozir'} —{' '}
                        {t.tugashVaqti ? sanaVaqt(t.tugashVaqti) : 'cheksiz'}
                      </div>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={yuborilmoqda}
                      onClick={() =>
                        postAmal(
                          { turi: 'test_holat', id: t.id, holat: qoralamami ? 'faol' : 'qoralama' },
                          qoralamami ? 'Test tasdiqlandi va ko‘rsatildi' : 'Test yashirildi',
                        )
                      }
                      className={`v3-tugma text-xs py-1.5 px-3 disabled:opacity-40 ${
                        qoralamami
                          ? 'bg-emerald-600/25 border-emerald-500/50 text-emerald-200 hover:bg-emerald-600/35 font-bold'
                          : 'border-amber-500/35 text-amber-200 hover:bg-amber-500/15'
                      }`}
                    >
                      {qoralamami ? 'Ko‘rsatish' : 'Yashirish'}
                    </button>
                    {!qoralamami && (
                      <button
                        type="button"
                        disabled={yuborilmoqda}
                        onClick={() =>
                          postAmal(
                            { turi: 'test_holat', id: t.id, holat: t.holat === 'faol' ? 'yopiq' : 'faol' },
                            'Test holati o‘zgartirildi',
                          )
                        }
                        className="v3-tugma text-xs py-1.5 px-3 disabled:opacity-40"
                      >
                        {t.holat === 'faol' ? 'Yopish' : 'Ochish'}
                      </button>
                    )}
                    <button type="button" onClick={() => testAnalitikaOch(t.id)} className="v3-tugma text-xs py-1.5 px-3">
                      <Ikon nom="grafik" olcham={13} />
                      Natijalar
                    </button>
                    <button type="button" onClick={() => onTahrirTest(t)} className="v3-tugma text-xs py-1.5 px-3">
                      Tahrir
                    </button>
                    <a href={`/api/admin/ilova-kurs/test/${t.id}?format=csv`} className="v3-tugma text-xs py-1.5 px-3">
                      CSV
                    </a>
                    {ochirMumkin && (
                      <button
                        type="button"
                        disabled={yuborilmoqda}
                        onClick={() =>
                          onOchirTasdiq({
                            sarlavha: `"${t.nomi}" qoralama testini o‘chirasizmi?`,
                            bajarish: () => postAmal({ turi: 'test_ochir', id: t.id }, 'Test o‘chirildi'),
                          })
                        }
                        className="v3-tugma text-xs py-1.5 px-3 text-rose-300 border-rose-500/40 disabled:opacity-40"
                      >
                        O‘chirish
                      </button>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </AdminPanel>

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
                        <td className="py-1.5 px-2">{u.ball}/{u.jamiSavollar} ({u.foiz}%)</td>
                        <td className="py-1.5 px-2">{u.sarflanganSoniya ?? '—'}s</td>
                        <td className="py-1.5 px-2">
                          {u.mukofot ? (
                            <AdminBadge tone="primary">#{u.mukofot.orin} · +{u.mukofot.xp} XP</AdminBadge>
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
                    <div key={s.id} className="rounded-lg border border-[var(--v3-chiziq)] bg-[var(--v3-yuza)] p-2 text-xs">
                      <div className="font-bold text-[var(--v3-matn)]">{s.tartib}-savol</div>
                      <div className="text-xs text-[var(--v3-xira)]">{s.togriSoni}/{s.jamiJavob} to‘g‘ri ({s.foiz}%)</div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </AdminModal>
    </>
  )
}
