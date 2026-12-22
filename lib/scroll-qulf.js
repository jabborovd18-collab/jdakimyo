// lib/scroll-qulf.js
// Ko'p qavatli (nested) modallar bir vaqtda ochilib-yopilganda document.body.style.overflow
// doimiy "hidden" holatda qolib ketmasligi uchun reference-counted scroll qulfi.

let faolSoni = 0
let aslOverflow = ''

export function scrollQulfla() {
  if (typeof document === 'undefined' || !document.body) {
    return () => {}
  }
  let yopildi = false
  if (faolSoni === 0) {
    aslOverflow = document.body.style.overflow || ''
    document.body.style.overflow = 'hidden'
  }
  faolSoni += 1

  return () => {
    if (yopildi) return
    yopildi = true
    faolSoni = Math.max(0, faolSoni - 1)
    if (faolSoni === 0 && typeof document !== 'undefined' && document.body) {
      document.body.style.overflow = aslOverflow
      aslOverflow = ''
    }
  }
}

export function _scrollQulfHolati() {
  return { faolSoni, aslOverflow }
}
