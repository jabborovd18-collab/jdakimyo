// Faqat ko‘rinishni boshqaradi. Server o‘z ruxsatlarini mustaqil tekshiradi.
export const FAQAT_BEPUL = true

export function bepulTest(t) {
  return t.testTuri === 'sinf' || t.testTuri === 'abituriyent'
}

export function ekranHolati(holat) {
  if (!FAQAT_BEPUL || !holat?.authenticated) return holat
  const testlar = (holat.testlar || []).filter(t => bepulTest(t) && !t.darsQulflangan && !t.videoQulflangan && !t.pdfQulflangan)
  const audiolar = (holat.audiolar || []).filter(a => a.qulflangan === false)
  const ids = new Set(testlar.map(t => t.id))
  const stat = holat.kursProfilStat || {}
  return {
    ...holat,
    obunaliRuxsat: false,
    biriktirilganKurslar: [],
    faolKurslar: [],
    kursDaraxti: (holat.kursDaraxti || []).filter(k => k.turkumTuri === 'audio')
      .map(k => ({ ...k, bolalar: [], ochiq: audiolar.some(a => a.kursId === k.id) })),
    audiolar, testlar, videolar: [], qollanmalar: [], masalaToplamlar: [],
    kursProfilStat: {
      ...stat, kurslarKesimi: [],
      qizilTestlarSoni: testlar.filter(t => t.ozlashtirish?.qizil).length,
      oxirgiTestlar: (stat.oxirgiTestlar || []).filter(t => ids.has(t.testId)),
    },
  }
}
