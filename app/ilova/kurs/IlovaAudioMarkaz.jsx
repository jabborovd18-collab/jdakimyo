'use client'

import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import dynamic from 'next/dynamic'

const Pleyer = dynamic(() => import('./IlovaAudioBolimi'), { ssr: false })
const KitobJoy = createContext(null)

// Faqat katta pleyer ko‘rinishi bo‘limga ko‘chadi. Audio elementi doim qobiqda qoladi.
export function AudioKitobJoy({ kurs }) {
  const joy = useRef(null)
  const korsat = useContext(KitobJoy)
  const kursId = kurs?.id || null
  const kursRef = useRef(kurs)
  kursRef.current = kurs
  useEffect(() => {
    const el = joy.current
    if (!kursId) return undefined
    korsat({ kurs: kursRef.current, el })
    return () => korsat((old) => (old?.el === el ? null : old))
  }, [kursId, korsat])
  return <div ref={joy} />
}

export function AudioMarkaz({
  children,
  holat,
  tema = 'dark',
  registerBackInterceptor = null,
  onTolovOch,
  onYangila,
  onAudioOchish,
  onXpOshdi,
  onFaolBobOzgardi,
  onTinglashYangilandi,
  tashqiBobTalab = null,
  onTashqiBobBajarildi,
}) {
  const [sahifa, korsat] = useState(null)
  const [ijro, tanla] = useState(null)
  const hisobId = holat?.user?.userId || holat?.user?.id
  const ruxsat = hisobId && holat.authenticated && holat.kirishRuxsati
  const audiolar = holat?.audiolar || []
  const faol =
    ruxsat &&
    ijro?.hisobId === hisobId &&
    audiolar.some((a) => a.kursId === ijro.kurs.id && a.id === ijro.bob && !a.qulflangan)
  useEffect(() => {
    if (ijro && !faol) tanla(null)
  }, [faol, ijro])

  useEffect(() => {
    onFaolBobOzgardi?.(faol ? ijro.bob : null)
  }, [faol, ijro?.bob, onFaolBobOzgardi])

  // Boshqa kitobni ko‘rish avvalgisini uzmaydi. Ijro bosilgandagina almashadi.
  const kitoblar = faol ? [ijro.kurs] : []
  if (sahifa && ruxsat && (!faol || sahifa.kurs.id !== ijro.kurs.id)) kitoblar.push(sahifa.kurs)

  const ochishYubor = useCallback(
    (kursObj) => {
      onAudioOchish?.(kursObj)
    },
    [onAudioOchish],
  )

  return (
    <KitobJoy.Provider value={korsat}>
      {kitoblar.map((kurs) => (
        <Pleyer
          key={JSON.stringify([hisobId, kurs.id])}
          hisobId={hisobId}
          foydalanuvchiNomi={holat?.user?.username || ''}
          foydalanuvchiId={holat?.user?.userId || holat?.user?.id || ''}
          kurs={kurs}
          joy={sahifa?.kurs.id === kurs.id ? sahifa.el : null}
          faolBob={faol && ijro.kurs.id === kurs.id ? ijro.bob : null}
          onIjro={(bob) => tanla(bob ? { hisobId, kurs, bob } : null)}
          audiolar={audiolar.filter((a) => a.kursId === kurs.id)}
          sinovHuquqi={null}
          onTolovOch={onTolovOch}
          onHolatYangilandi={onYangila}
          onAudioOchish={onAudioOchish ? () => ochishYubor(kurs) : null}
          onXpOshdi={onXpOshdi}
          onTinglashYangilandi={onTinglashYangilandi}
          tema={tema}
          registerBackInterceptor={registerBackInterceptor}
          tashqiBobTalab={sahifa?.kurs.id === kurs.id ? tashqiBobTalab : null}
          onTashqiBobBajarildi={onTashqiBobBajarildi}
        />
      ))}
      {children}
    </KitobJoy.Provider>
  )
}
