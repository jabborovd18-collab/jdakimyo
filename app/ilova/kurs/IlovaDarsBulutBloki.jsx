'use client'

import Ikon from '@/components/Ikon'
import uslub from './IlovaObuna.module.css'

export default function BulutliChorakBloki({ chorak, mavzuRangi, onTolovOch, sinovHuquqi, kelajak = false }) {
  const rasm = mavzuRangi === 'violet' ? 'organika-benzol' : 'molekula-emerald'
  const sinov =
    (sinovHuquqi?.kursId ? chorak.id === sinovHuquqi.kursId : chorak.slug === 'kimyo-0-dan-1-chorak') &&
    (sinovHuquqi?.mumkin || sinovHuquqi?.sabab === 'tg_ulanmagan')

  return (
    <section className={`${uslub.oyna} relative rounded-3xl my-3 p-4 space-y-3`}>
      <div className={uslub.sarlavha}>
        <div>
          <span className={`${uslub.urgu} inline-flex gap-1.5 items-center text-xs font-bold`}>
            <Ikon nom={kelajak ? 'yulduz' : 'qulf'} olcham={14} />
            {kelajak ? 'Keyingi bosqich' : 'Yopiq chorak'}
          </span>
          <h3 className="mt-1 text-lg leading-tight font-bold">{chorak.nomi}</h3>
          {chorak.tavsif && <p className="mt-2 text-sm text-slate-300">{chorak.tavsif}</p>}
        </div>
        <img src={`/ilova/kurs/rasmlar/${rasm}.png`} alt="" />
      </div>
      {!kelajak && (
        <>
          {sinov && <p className={`${uslub.urgu} text-sm font-bold`}>
            Dastlabki {sinovHuquqi.sinovDarsSoni} ta dars · {sinovHuquqi.sinovKun} kun bepul
          </p>}
          {chorak.narxSom > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
              <span>{chorak.obunaKun > 0 ? `${chorak.obunaKun} kunlik obuna` : 'Doimiy kirish'}</span>
              <strong>{Number(chorak.narxSom).toLocaleString('uz-UZ')} so‘m</strong>
            </div>
          )}
          <button type="button" onClick={() => onTolovOch?.(chorak)} className={uslub.asosiy}>
            {sinov ? 'Sinov va obuna shartlari' : 'Kursga yozilish'}
          </button>
        </>
      )}
    </section>
  )
}
