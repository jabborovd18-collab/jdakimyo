'use client'

import { useEffect, useRef, useState } from 'react'
import toast from 'react-hot-toast'

/**
 * Kontentni bosib turib nusxalashdan (long-press / copy / contextmenu / print) himoya qiladi
 * va ekran yuqorisidan ko'rinmas shaxsiy dinamik suv belgisi (@username · #ID) chizadi.
 */
export default function IlovaSuvBelgisi({
  username = '',
  userId = '',
  faolBlurHimoya = false,
}) {
  const [yashirildi, setYashirildi] = useState(false)
  const oxirgiOgohMs = useRef(0)
  const qalqonTimerRef = useRef(null)
  const korinishTimerRef = useRef(null)

  useEffect(() => {
    const ogohBer = () => {
      const hozir = Date.now()
      if (hozir - oxirgiOgohMs.current > 3500) {
        oxirgiOgohMs.current = hozir
        toast('Nusxalash himoyalangan', { id: 'jda-copy-lock', duration: 1600 })
      }
    }

    const qalqonniYoq = (muddatMs = 2600) => {
      setYashirildi(true)
      try {
        Promise.resolve(navigator.clipboard?.writeText?.('')).catch(() => {})
      } catch {}
      if (qalqonTimerRef.current) clearTimeout(qalqonTimerRef.current)
      qalqonTimerRef.current = setTimeout(() => setYashirildi(false), muddatMs)
    }

    const inputmi = (target) => {
      const tag = target?.tagName
      return tag === 'INPUT' || tag === 'TEXTAREA' || target?.isContentEditable
    }

    const bloklash = (e) => {
      if (inputmi(e.target)) return
      e.preventDefault()
      if (e.type === 'copy' || e.type === 'cut') ogohBer()
    }

    const klaviaturaBlok = (e) => {
      if (e.key === 'PrintScreen' || e.code === 'PrintScreen') {
        qalqonniYoq(2600)
        return
      }
      const ctrl = e.ctrlKey || e.metaKey
      if (ctrl && ['c', 'u', 's', 'p', 'x'].includes(String(e.key || '').toLowerCase())) {
        if (!inputmi(e.target)) {
          e.preventDefault()
          ogohBer()
        }
      }
      // Mac screenshot kombinatsiyasi (Cmd+Shift+3/4/5)
      if (e.metaKey && e.shiftKey && ['3', '4', '5'].includes(String(e.key || ''))) {
        qalqonniYoq(2600)
      }
    }

    const printScreenUp = (e) => {
      if (e.key === 'PrintScreen' || e.code === 'PrintScreen') {
        qalqonniYoq(2600)
      }
    }

    const korinishOzgardi = () => {
      if (!faolBlurHimoya) return
      if (korinishTimerRef.current) clearTimeout(korinishTimerRef.current)
      if (document.hidden) {
        setYashirildi(true)
      } else {
        korinishTimerRef.current = setTimeout(() => setYashirildi(false), 250)
      }
    }

    if (!faolBlurHimoya) setYashirildi(false)

    document.addEventListener('copy', bloklash, true)
    document.addEventListener('cut', bloklash, true)
    document.addEventListener('contextmenu', bloklash, true)
    document.addEventListener('selectstart', bloklash, true)
    document.addEventListener('dragstart', bloklash, true)
    window.addEventListener('keydown', klaviaturaBlok, true)
    window.addEventListener('keyup', printScreenUp, true)
    document.addEventListener('visibilitychange', korinishOzgardi)

    return () => {
      if (qalqonTimerRef.current) clearTimeout(qalqonTimerRef.current)
      if (korinishTimerRef.current) clearTimeout(korinishTimerRef.current)
      document.removeEventListener('copy', bloklash, true)
      document.removeEventListener('cut', bloklash, true)
      document.removeEventListener('contextmenu', bloklash, true)
      document.removeEventListener('selectstart', bloklash, true)
      document.removeEventListener('dragstart', bloklash, true)
      window.removeEventListener('keydown', klaviaturaBlok, true)
      window.removeEventListener('keyup', printScreenUp, true)
      document.removeEventListener('visibilitychange', korinishOzgardi)
    }
  }, [faolBlurHimoya])

  const belgi = username ? `@${username}${userId ? ` · #${userId}` : ''}` : 'JDA KIMYO'

  return (
    <>
      {/* Dinamik shaxsiy suv belgisi (ko'zga xalaqit bermaydi, rasmga olinsa egasi ko'rinadi) */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-20 overflow-hidden select-none opacity-[0.022]"
      >
        <div
          className="grid grid-cols-2 gap-24 py-14"
          style={{ transform: 'rotate(-24deg) scale(1.2)' }}
        >
          {Array.from({ length: 6 }).map((_, i) => (
          <div
            key={i}
            className="text-center font-mono text-xs font-semibold tracking-wider text-cyan-200 whitespace-nowrap"
          >
            <div>{belgi}</div>
            {i % 2 === 0 && (
              <div className="text-xs tracking-widest opacity-80 mt-0.5">
                JDA KIMYO · NAZORAT
              </div>
            )}
          </div>
          ))}
        </div>
      </div>

      {/* PrintScreen / Fon rejimida xiralashtirish qalqoni */}
      {yashirildi && (
        <div className="jda-oq-qolsin fixed inset-0 z-[110] flex flex-col items-center justify-center bg-[#060a1c]/95 backdrop-blur-xl p-6 text-center select-none">
          <div className="text-base font-extrabold text-white">Ekran himoyalangan</div>
          <p className="text-xs text-slate-300 mt-1.5 max-w-xs">
            Test savollarini nusxalash va tarqatish taqiqlangan.
          </p>
          <button
            type="button"
            onClick={() => setYashirildi(false)}
            className="mt-4 min-h-[44px] rounded-xl bg-cyan-500 px-4 py-2 text-xs font-extrabold text-slate-950"
          >
            Davom etish
          </button>
        </div>
      )}
    </>
  )
}
