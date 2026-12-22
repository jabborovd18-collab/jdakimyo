'use client'

import { AdminLoading, AdminModal } from '@/components/admin/AdminUI'
import AdminMasalaNavbatPaneli from './AdminMasalaNavbatPaneli'
import MasalaToplamMuharrir from './MasalaToplamMuharrir'
import MasalaYaratishFormasi from './MasalaYaratishFormasi'
import { useMasalaBoshqaruv } from './useMasalaBoshqaruv'

export default function MasalaBoshqaruviBolimi({ kurslar = [], onYangila = null, boshlangich = null }) {
  const m = useMasalaBoshqaruv({ kurslar, onYangila })
  if (m.yuklanmoqda) return <AdminLoading />

  return (
    <div className="space-y-5">
      <AdminMasalaNavbatPaneli boshlangich={boshlangich}
        sahifa={m.sahifa} setSahifa={m.setSahifa} yanaBor={m.yanaBor} navbatXato={m.navbatXato}
        navbatTopshiriqlar={m.navbatTopshiriqlar}
        kutilayotganSoni={m.kutilayotganSoni}
        navbatFiltr={m.navbatFiltr}
        setNavbatFiltr={m.setNavbatFiltr}
        navbatYangila={m.navbatYangila}
        ochiqTopshiriq={m.ochiqTopshiriq}
        topshiriqniOch={m.topshiriqniOch}
        setOchiqTopshiriq={m.setOchiqTopshiriq}
        qaytaTekshir={m.qaytaTekshir}
        qoldaBaholaSaqla={m.qoldaBaholaSaqla}
        amalIshlamoqda={m.amalIshlamoqda}
      />

      <MasalaYaratishFormasi
        provayderlar={m.provayderlar}
        kurslar={kurslar}
        kursId={m.kursId}
        setKursId={m.setKursId}
        darsRaqam={m.darsRaqam}
        setDarsRaqam={m.setDarsRaqam}
        nomi={m.nomi}
        setNomi={m.setNomi}
        masalaSoni={m.masalaSoni}
        setMasalaSoni={m.setMasalaSoni}
        yashilMin={m.yashilMin}
        setYashilMin={m.setYashilMin}
        binafshaMax={m.binafshaMax}
        setBinafshaMax={m.setBinafshaMax}
        majburiy={m.majburiy}
        setMajburiy={m.setMajburiy}
        alohidaDars={m.alohidaDars}
        setAlohidaDars={m.setAlohidaDars}
        setPdfFayl={m.setPdfFayl}
        yaratmoqda={m.yaratmoqda}
        toplamYarat={m.toplamYarat}
        toplamlar={m.toplamlar}
        tanlanganToplam={m.tanlanganToplam}
        toplamniOch={m.toplamniOch}
        alohidaDarsAlmashtir={m.alohidaDarsAlmashtir}
        setOchirModal={m.setOchirModal}
      />

      {m.tanlanganToplam && (
        <MasalaToplamMuharrir
          key={m.tanlanganToplam.id}
          tanlanganToplam={m.tanlanganToplam}
          setTanlanganToplam={m.setTanlanganToplam}
          usulVideolar={m.usulVideolar}
          usullar={m.usullar}
          setUsullar={m.setUsullar}
          usullarJsonMatn={m.usullarJsonMatn}
          setUsullarJsonMatn={m.setUsullarJsonMatn}
          uslubYoriqnomasi={m.uslubYoriqnomasi}
          setUslubYoriqnomasi={m.setUslubYoriqnomasi}
          usullarSaqlanmoqda={m.usullarSaqlanmoqda}
          usullarniSaqla={m.usullarniSaqla}
          usullarniTozala={m.usullarniTozala}
          usullarJsonQolla={m.usullarJsonQolla}
          savollar={m.savollar}
          setSavollar={m.setSavollar}
          saqlanmoqda={m.saqlanmoqda}
          savollarniSaqla={m.savollarniSaqla}
          saqlanmaganOzg={m.saqlanmaganOzg}
          setSaqlanmaganOzg={m.setSaqlanmaganOzg}
          tezkorMatn={m.tezkorMatn}
          setTezkorMatn={m.setTezkorMatn}
          tezkorImportQolla={m.tezkorImportQolla}
          pdfAlmashtir={m.pdfAlmashtir}
          pdfOchir={m.pdfOchir}
          yechimRasmYukla={m.yechimRasmYukla}
          toplamSozlamaSaqla={m.toplamSozlamaSaqla}
          provayderlar={m.provayderlar}
          sinovFayllar={m.sinovFayllar}
          setSinovFayllar={m.setSinovFayllar}
          sinovIshlamoqda={m.sinovIshlamoqda}
          sinovOtkaz={m.sinovOtkaz}
          sinovNatija={m.sinovNatija}
        />
      )}

      <AdminModal
        open={Boolean(m.ochirModal || m.tasdiqModal)}
        onClose={() => {
          m.setOchirModal(null)
          m.setTasdiqModal(null)
        }}
        title={m.ochirModal ? 'To‘plamni o‘chirish' : 'Tasdiqlash'}
        ikon="ogohlantirish"
        maxWidth="max-w-sm"
      >
        {(m.ochirModal || m.tasdiqModal) && (
          <div className="space-y-4">
            <p className="text-xs text-[var(--v3-matn)]">
              {m.ochirModal ? `"${m.ochirModal.nomi}" masala to‘plamini butunlay o‘chirasizmi?` : m.tasdiqModal.sarlavha}
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  m.setOchirModal(null)
                  m.setTasdiqModal(null)
                }}
                className="v3-tugma text-xs py-2 px-3"
              >
                Bekor
              </button>
              <button
                type="button"
                onClick={async () => {
                  if (m.ochirModal) {
                    const id = m.ochirModal.id
                    m.setOchirModal(null)
                    await m.toplamOchirTasdiqla(id)
                  } else if (m.tasdiqModal) {
                    const fn = m.tasdiqModal.bajarish
                    m.setTasdiqModal(null)
                    await fn?.()
                  }
                }}
                className="v3-tugma text-xs py-2 px-3 bg-rose-500/20 text-rose-200 border-rose-500/40"
              >
                {m.ochirModal ? 'Ha, o‘chirish' : m.tasdiqModal.tugma || 'Ha'}
              </button>
            </div>
          </div>
        )}
      </AdminModal>
    </div>
  )
}
