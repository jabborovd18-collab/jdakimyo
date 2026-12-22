'use client'

import { usePathname } from 'next/navigation'
import { ilovaQobiqYolimi } from '@/lib/ilova-marshrut'
import IlovaKursIlova from './kurs/IlovaKursIlova'

// /ilova va /ilova/kurs uchun yagona doimiy qobiq:
// sahifa almashganda holat (useIlovaKursHolat), navigatsiya va AudioMarkaz qayta yuklanmaydi.
// QR tasdiqlash (/ilova/kurs/qr/[token]) va noma’lum 404 yo‘llar bevosita children ko‘rinishida o‘tadi.
export default function IlovaUmumiyQobiq({ children }) {
  const pathname = usePathname()
  if (ilovaQobiqYolimi(pathname)) {
    return <IlovaKursIlova />
  }
  return children
}
