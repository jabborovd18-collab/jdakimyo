'use client'

import Ikon from '@/components/Ikon'
import uslub from './IlovaOquvShishasi.module.css'

export default function BulutliChorakBloki({ chorak, mavzuRangi, onTolovOch, sinovHuquqi, kelajak = false }) {
  const rasm = mavzuRangi === 'violet' ? 'organika-benzol' : 'molekula-emerald'
  const sinov =
    (sinovHuquqi?.kursId ? chorak.id === sinovHuquqi.kursId : chorak.slug === 'kimyo-0-dan-1-chorak') &&
    (sinovHuquqi?.mumkin || sinovHuquqi?.sabab === 'tg_ulanmagan')

  return (
    <section className={uslub.bulut}>
      <div className={uslub.bulutBosh}>
        <div>
          <span className={uslub.bulutHolat}>
            <Ikon nom={kelajak ? 'yulduz' : 'qulf'} olcham={14} />
            {kelajak ? 'Keyingi bosqich' : 'Yopiq chorak'}
          </span>
          <h3>{chorak.nomi}</h3>
          {chorak.tavsif && <p>{chorak.tavsif}</p>}
        </div>
        <div className={uslub.bulutRasm} aria-hidden="true">
          <img src={`/ilova/kurs/rasmlar/${rasm}.webp`} loading="lazy" alt="" />
          <span><Ikon nom={kelajak ? 'yulduz' : 'qulf'} olcham={26} /></span>
        </div>
      </div>
      {!kelajak && (
        <>
          {sinov && <p className={uslub.bulutHolat}>
            {sinovHuquqi.sinovDarsSoni && sinovHuquqi.sinovKun
              ? `Dastlabki ${sinovHuquqi.sinovDarsSoni} ta dars · ${sinovHuquqi.sinovKun} kun bepul`
              : 'Bepul sinov mavjud'}
          </p>}
          {chorak.narxSom > 0 && (
            <div className={uslub.bulutNarx}>
              <span>{chorak.obunaKun > 0 ? `${chorak.obunaKun} kunlik obuna` : 'Doimiy kirish'}</span>
              <strong>{Number(chorak.narxSom).toLocaleString('uz-UZ')} so‘m</strong>
            </div>
          )}
          <button type="button" onClick={() => onTolovOch?.(chorak)}>
            {sinov ? 'Sinov va obuna shartlari' : 'Kursga yozilish'}
            <Ikon nom="ong" olcham={17} />
          </button>
        </>
      )}
    </section>
  )
}
