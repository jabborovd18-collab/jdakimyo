// lib/ilova-kirish-ovoz.js
// JDA Kimyo (/ilova/kurs) kirish movshen grafikasi uchun 0 KB Web Audio API ovoz sintezatori.
// Tashqi MP3 yuklamaydi, PWA oflayn rejimida ham darhol va tiniq chalinadi.

let umumiyKontekst = null
let faolTugunlar = []

export const KIRISH_OVOZ_QADAM_MS = [0, 750, 1450, 2150]

function audioKontekstOl() {
  if (typeof window === 'undefined') return null
  const Ctx = window.AudioContext || window.webkitAudioContext
  if (!Ctx) return null
  if (!umumiyKontekst || umumiyKontekst.state === 'closed') {
    umumiyKontekst = new Ctx()
  }
  return umumiyKontekst
}

/**
 * Hozirgi AudioContext holatini tekshiradi va iloji bo'lsa uyg'otadi.
 */
export async function ovozKontekstiniUygot() {
  const ctx = audioKontekstOl()
  if (!ctx) return { mavjud: false, holat: 'yoq' }
  if (ctx.state === 'suspended') {
    try {
      await ctx.resume()
    } catch {}
  }
  return { mavjud: true, holat: ctx.state }
}

/**
 * Oldingi chalinayotgan kirish ovozlarini muloyim to'xtatadi.
 */
export function kirishOvoziniToxtat() {
  const list = faolTugunlar
  faolTugunlar = []
  for (const fn of list) {
    try {
      fn()
    } catch {}
  }
  if (umumiyKontekst && umumiyKontekst.state === 'running') {
    setTimeout(() => {
      if (umumiyKontekst && umumiyKontekst.state === 'running' && faolTugunlar.length === 0) {
        umumiyKontekst.suspend().catch(() => {})
      }
    }, 130)
  }
}

/**
 * 4.4 soniyalik futuristik laboratoriya + neon kimyo intro musiqasini sintez qiladi:
 *  - 0.00s: Sub-bass ko'tarilish (55Hz -> 110Hz) + havodor orbital whoosh
 *  - 0.45s: Iliq kvant akkord (A maj9)
 *  - 0.70s..2.95s: Kristall molekulyar qo'ng'iroqchalar + mayin echo shimmers
 */
export async function kirishMusiqasiniChal({ kechikish = 0 } = {}) {
  const { mavjud } = await ovozKontekstiniUygot()
  const ctx = audioKontekstOl()
  if (!mavjud || !ctx || ctx.state !== 'running') {
    return { ijroEtildi: false, holat: ctx?.state || 'yoq' }
  }

  kirishOvoziniToxtat()

  try {
    const t0 = ctx.currentTime + Math.max(0, Number(kechikish) || 0)

    const master = ctx.createGain()
    master.gain.setValueAtTime(0.0001, t0)
    master.gain.linearRampToValueAtTime(0.8, t0 + 0.06)
    master.gain.setValueAtTime(0.8, t0 + 3.4)
    master.gain.exponentialRampToValueAtTime(0.001, t0 + 4.4)
    master.connect(ctx.destination)

    // Yengil shaffof echo (delay + feedback)
    const delay = ctx.createDelay(0.5)
    delay.delayTime.setValueAtTime(0.19, t0)
    const feedback = ctx.createGain()
    feedback.gain.setValueAtTime(0.24, t0)
    const echoFilter = ctx.createBiquadFilter()
    echoFilter.type = 'lowpass'
    echoFilter.frequency.setValueAtTime(2800, t0)

    delay.connect(feedback)
    feedback.connect(echoFilter)
    echoFilter.connect(delay)
    delay.connect(master)

    // 1. Sub-bass energiya ko'tarilishi (55Hz -> 110Hz)
    const subOsc = ctx.createOscillator()
    const subGain = ctx.createGain()
    subOsc.type = 'sine'
    subOsc.frequency.setValueAtTime(55, t0)
    subOsc.frequency.exponentialRampToValueAtTime(110, t0 + 0.72)
    subGain.gain.setValueAtTime(0.001, t0)
    subGain.gain.linearRampToValueAtTime(0.24, t0 + 0.18)
    subGain.gain.exponentialRampToValueAtTime(0.001, t0 + 1.05)
    subOsc.connect(subGain)
    subGain.connect(master)
    subOsc.start(t0)
    subOsc.stop(t0 + 1.1)

    // 2. Orbital whoosh (filtrlangan oq shovqin)
    const bufLen = Math.floor(ctx.sampleRate * 0.9)
    const noiseBuf = ctx.createBuffer(1, bufLen, ctx.sampleRate)
    const ch = noiseBuf.getChannelData(0)
    for (let i = 0; i < bufLen; i += 1) {
      ch[i] = Math.random() * 2 - 1
    }
    const noiseSrc = ctx.createBufferSource()
    noiseSrc.buffer = noiseBuf
    const band = ctx.createBiquadFilter()
    band.type = 'bandpass'
    band.Q.setValueAtTime(2.6, t0)
    band.frequency.setValueAtTime(260, t0)
    band.frequency.exponentialRampToValueAtTime(2600, t0 + 0.55)
    band.frequency.exponentialRampToValueAtTime(750, t0 + 0.85)
    const noiseGain = ctx.createGain()
    noiseGain.gain.setValueAtTime(0.001, t0)
    noiseGain.gain.linearRampToValueAtTime(0.11, t0 + 0.32)
    noiseGain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.86)
    noiseSrc.connect(band)
    band.connect(noiseGain)
    noiseGain.connect(master)
    noiseSrc.start(t0)
    noiseSrc.stop(t0 + 0.88)

    // 3. Iliq futuristik sintez akkordi (A maj9)
    const akkord = [220, 329.63, 493.88, 554.37]
    const padFilter = ctx.createBiquadFilter()
    padFilter.type = 'lowpass'
    padFilter.frequency.setValueAtTime(600, t0 + 0.35)
    padFilter.frequency.exponentialRampToValueAtTime(3400, t0 + 1.15)
    padFilter.connect(master)
    padFilter.connect(delay)

    const oscRoyxat = [subOsc, noiseSrc]
    for (const freq of akkord) {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'triangle'
      osc.frequency.setValueAtTime(freq, t0 + 0.42)
      gain.gain.setValueAtTime(0.0005, t0 + 0.42)
      gain.gain.linearRampToValueAtTime(0.055, t0 + 0.85)
      gain.gain.exponentialRampToValueAtTime(0.0008, t0 + 3.65)
      osc.connect(gain)
      gain.connect(padFilter)
      osc.start(t0 + 0.42)
      osc.stop(t0 + 3.72)
      oscRoyxat.push(osc)
    }

    // 4. JDA Kimyo imzo kristall notalari (C#5 -> E5 -> A5 -> E6 -> A6 mayin aks-sado)
    const kristallar = [
      { freq: 554.37, vaqt: 0.25, davom: 0.35, hajm: 0.11 },
      { freq: 659.25, vaqt: 0.45, davom: 0.4, hajm: 0.12 },
      { freq: 880.0, vaqt: 0.65, davom: 0.45, hajm: 0.135 },
      { freq: 1318.51, vaqt: 0.85, davom: 0.3, hajm: 0.08 },
    ]
    for (const k of kristallar) {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'sine'
      osc.frequency.setValueAtTime(k.freq, t0 + k.vaqt)
      gain.gain.setValueAtTime(0.0005, t0 + k.vaqt)
      gain.gain.linearRampToValueAtTime(k.hajm, t0 + k.vaqt + 0.015)
      gain.gain.exponentialRampToValueAtTime(0.0005, t0 + k.vaqt + k.davom)
      osc.connect(gain)
      gain.connect(master)
      gain.connect(delay)
      osc.start(t0 + k.vaqt)
      osc.stop(t0 + k.vaqt + k.davom + 0.03)
      oscRoyxat.push(osc)
    }

    faolTugunlar.push(() => {
      try {
        master.gain.cancelScheduledValues(ctx.currentTime)
        master.gain.setValueAtTime(Math.max(0.0001, master.gain.value), ctx.currentTime)
        master.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.08)
      } catch {}
      for (const o of oscRoyxat) {
        try {
          o.stop(ctx.currentTime + 0.1)
        } catch {}
      }
    })

    return { ijroEtildi: true, holat: ctx.state }
  } catch {
    return { ijroEtildi: false, holat: 'xato' }
  }
}
