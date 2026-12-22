'use client'

import { createContext, useEffect, useState } from 'react'

export const EffektKonteksti = createContext(null)
const kalit = 'jda_ilova_effekt_v1'

export function useIlovaEffekt() {
  const [tanlov, setTanlov] = useState('avto')
  const [sust, setSust] = useState(false)
  const [tayyor, setTayyor] = useState(false)

  useEffect(() => {
    try {
      const oldingi = localStorage.getItem(kalit)
      if (oldingi === 'yengil' || oldingi === 'toliq') setTanlov(oldingi)
    } catch { /* Xotira yopiq bo‘lsa, tanlov joriy oynada ishlaydi. */ }
    const xotira = navigator.deviceMemory
    const yadro = navigator.hardwareConcurrency
    setSust(Boolean((xotira > 0 && xotira <= 4) || (yadro > 0 && yadro <= 4)))
    setTayyor(true)
  }, [])

  // Dastlabki bir necha skroll paytidagina kadrlarni kuzatamiz.
  // Ikki marta sezilarli qotish kuzatilsa, joriy seansni yengillashtiramiz.
  useEffect(() => {
    if (!tayyor || tanlov !== 'avto' || sust) return
    let kadr = 0
    let oxirgi = 0
    let skroll = 0
    let jami = 0
    let kech = 0
    let sinov = 0
    let sekin = 0
    function olcha(vaqt) {
      kadr = 0
      if (document.hidden || vaqt - skroll > 160) {
        oxirgi = 0
        return
      }
      if (oxirgi) {
        jami++
        if (vaqt - oxirgi > 38) kech++
      }
      oxirgi = vaqt
      if (jami === 12) {
        if (kech >= 5) sekin++
        sinov++
        jami = kech = 0
        if (sekin >= 2 || sinov >= 5) {
          window.removeEventListener('scroll', boshla)
          if (sekin >= 2) setSust(true)
          return
        }
      }
      kadr = requestAnimationFrame(olcha)
    }
    function boshla() {
      const hozir = performance.now()
      if (hozir - skroll > 180) oxirgi = 0
      skroll = hozir
      if (!kadr) kadr = requestAnimationFrame(olcha)
    }
    window.addEventListener('scroll', boshla, { passive: true })
    return () => {
      window.removeEventListener('scroll', boshla)
      cancelAnimationFrame(kadr)
    }
  }, [tayyor, tanlov, sust])

  function tanla(qiymat) {
    setTanlov(qiymat)
    try {
      localStorage.setItem(kalit, qiymat)
    } catch { /* Tanlov joriy oynada qoladi. */ }
  }

  const yengil = tanlov === 'avto' ? !tayyor || sust : tanlov === 'yengil'
  return { tanlov, tanla, yengil }
}
