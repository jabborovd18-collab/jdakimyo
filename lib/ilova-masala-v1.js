// lib/ilova-masala-v1.js
// JDA Kimyo v1 — Yangi avlod Daftar Tekshirgich dvigateli (eski AI tizimidan butunlay mustaqil).
// Qatlam 1: Multi-provider Vision Ko'chiruvchi (Claude Haiku / Gemini) + ixtiyoriy DeepSeek mantiqiy tekshiruv.
// Qatlam 2: 100% Deterministik Kimyo & Matematika baholovchi + 5 rangli matritsa + raqam almashish nazorati.
// Qatlam 3: Pedagogik Vositachi (mayda xatolar izohi, 1..10 namuna videosi, daftar yechimi ogohlantirishi).

export const MASALA_RANG = {
  YASHIL: 'toliq_togri',
  BINAFSHA: 'faqat_kalit',
  KULRANG: 'yechim_togri_kalit_xato',
  SARIQ: 'xato_yechilgan',
  QIZIL: 'yechilmagan',
}

/**
 * 1..10 namuna usullari uchun vaqt kodlarini ({ usulRaqami, nom, startSec, endSec }) tartiblab normallashtiradi.
 */
export function usulVaqtKodlariniNormallashtir(xom) {
  const royxat = Array.isArray(xom)
    ? xom
    : Array.isArray(xom?.usullar)
      ? xom.usullar
      : []
  const byRaqam = new Map()
  for (const q of royxat) {
    if (!q || typeof q !== 'object') continue
    const usulRaqami = Math.floor(Number(q.usulRaqami ?? q.tur ?? q.raqam) || 0)
    if (usulRaqami < 1 || usulRaqami > 20) continue
    const rawStart = Number(q.startSec ?? q.boshlanishSoniya)
    const startSec = Number.isFinite(rawStart) && rawStart >= 0 ? Math.floor(rawStart) : 0
    const rawEnd = q.endSec ?? q.tugashSoniya
    const numEnd = rawEnd !== '' && rawEnd != null ? Number(rawEnd) : null
    const endSec =
      numEnd != null && Number.isFinite(numEnd) && numEnd > startSec ? Math.floor(numEnd) : null
    const nom = String(q.nom ?? q.nomi ?? '').trim().slice(0, 160) || `${usulRaqami}-usul`
    byRaqam.set(usulRaqami, { usulRaqami, nom, startSec, endSec })
  }
  return [...byRaqam.values()].sort((a, b) => a.usulRaqami - b.usulRaqami)
}

export const RANG_META = {
  [MASALA_RANG.YASHIL]: {
    nomi: 'To‘g‘ri',
    rangNomi: 'Yashil',
    badgeClass: 'bg-emerald-500 text-slate-950 border-emerald-300',
    pillClass: 'bg-emerald-500/20 text-emerald-300 border-emerald-400/40',
  },
  [MASALA_RANG.BINAFSHA]: {
    nomi: 'Faqat kalit',
    rangNomi: 'Binafsha',
    badgeClass: 'bg-purple-500 text-white border-purple-300',
    pillClass: 'bg-purple-500/20 text-purple-200 border-purple-400/40',
  },
  [MASALA_RANG.KULRANG]: {
    nomi: 'Mayda xato',
    rangNomi: 'Kulrang',
    badgeClass: 'bg-slate-400 text-slate-950 border-slate-200',
    pillClass: 'bg-slate-400/20 text-slate-200 border-slate-300/40',
  },
  [MASALA_RANG.SARIQ]: {
    nomi: 'Xato yechilgan',
    rangNomi: 'Sariq',
    badgeClass: 'bg-amber-400 text-slate-950 border-amber-200',
    pillClass: 'bg-amber-400/20 text-amber-200 border-amber-400/40',
  },
  [MASALA_RANG.QIZIL]: {
    nomi: 'Yechilmagan',
    rangNomi: 'Qizil',
    badgeClass: 'bg-rose-500 text-white border-rose-300',
    pillClass: 'bg-rose-500/20 text-rose-200 border-rose-400/40',
  },
}

function birlikNormallashtir(xom) {
  let s = String(xom || '')
    .toLowerCase()
    .trim()
    .replace(/dm\s*\^?\s*3|дм\s*\^?\s*3/g, 'l')
    .replace(/(?:sm|cm)\s*\^?\s*3|см\s*\^?\s*3/g, 'ml')
    .replace(/litr|л\b/g, 'l')
    .replace(/gramm|gr\b|г\b/g, 'g')
    .replace(/моль/g, 'mol')
    .replace(/мл/g, 'ml')
    .replace(/kg|кг/g, 'kg')
    .replace(/foiz|проц/g, '%')
    .replace(/[()]/g, ' ')
    .trim()
  const bosh = s.match(/^(mol\/l|g\/mol|g\/l|mol|ml|mg|kg|l|g|%)\b/)
  if (bosh) return bosh[1]
  s = s.replace(/\s+/g, '')
  if (/^(?:ta|dona|atom|molekula|taatom|tamolekula)$/.test(s)) return ''
  return s
}

function formulaYokiMatnNorm(xom) {
  const supMap = {
    '⁰': '0', '¹': '1', '²': '2', '³': '3', '⁴': '4',
    '⁵': '5', '⁶': '6', '⁷': '7', '⁸': '8', '⁹': '9',
    '⁺': '+', '⁻': '-',
    '₀': '0', '₁': '1', '₂': '2', '₃': '3', '₄': '4',
    '₅': '5', '₆': '6', '₇': '7', '₈': '8', '₉': '9',
  }
  return String(xom || '')
    .replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻₀₁₂₃₄₅₆₇₈₉]/g, (ch) => supMap[ch] || ch)
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&amp;/gi, '&')
    .replace(/[−–—]/g, '-')
    .replace(/→/g, '->')
    .replace(/≤/g, '<=')
    .replace(/≥/g, '>=')
    .replace(/,/g, '.')
    .replace(/\\ce\{([^}]*)\}/gi, '$1')
    .replace(/[\^_{}$]/g, '')
    .toLowerCase()
    .replace(/\s+/g, '')
}

function formulaYokiKonfigmi(matn) {
  const s = formulaYokiMatnNorm(matn)
  if (!s) return false
  // Tengsizliklar (masalan Mg2+ < Mg, Cu2+ < Cu+ < Cu), reaksiya strelkalari yoki orbital konfiglar
  if (/[<>]|->|\[(?:he|ne|ar|kr|xe|rn)\]/i.test(s)) return true
  if (/\d[spdf]\d/i.test(s)) return true
  // Ilmiy yozuv (e.g. 2.5e3, 7.224*10^23) va birliklar bundan mustasno — faqat kimyoviy formula (Fe3O4, Ca_{3}N_{2})
  const xom = String(matn || '').trim()
  if (/^[+-]?\s*\d/.test(xom)) return false
  return /[a-z]{1,2}\d|\([a-z0-9]+\)\d/i.test(s)
}

function ketmaKetSonlarAjrat(matn) {
  const toza = String(matn || '')
    .replace(/,/g, '.')
    .replace(/[−–—]/g, '-')
  if (!toza || formulaYokiKonfigmi(toza)) return []
  // Bitta ilmiy yozuv bo'lsa ko'p sonli deb ajratmaymiz (7.224*10^23 -> bitta son)
  if (/^\s*-?\d+(?:\.\d+)?\s*(?:[*×x·•]\s*10\^?\s*[\({]?-?\d+[\)}]?|e-?\d+)/i.test(toza)) {
    return []
  }
  // Formula indekslarini (Cl2, Ca3N2, SO4, Ca2+) son sifatida ajratmaslik uchun faqat alohida turgan sonlarni olamiz
  const res = []
  const re = /(?:^|[\s,;:(=\[])(-?\d+(?:\.\d+)?)/g
  let m
  while ((m = re.exec(toza)) !== null) {
    const val = parseFloat(m[1])
    if (Number.isFinite(val)) res.push(val)
  }
  return res
}

/**
 * Javob satridan ("11.2 L", "4,48 g", "0.2 mol", "25%") asosiy son va birlikni ajratadi.
 * Formula ("Fe3O4"), elektron konfiguratsiya ("1s2 2s2") yoki ko'p sonli javoblarda son=null qaytaradi.
 */
export function kalitdanSonVaBirlik(matn) {
  const s = String(matn ?? '')
    .trim()
    .replace(/,/g, '.')
    .replace(/[−–—]/g, '-')
  if (!s) return { son: null, birlik: '', xom: '' }

  if (formulaYokiKonfigmi(s)) {
    return { son: null, birlik: '', xom: s }
  }

  // Ilmiy yozuv (masalan 2.5*10^3, 3,01·10^22, 36.12×10^{23} yoki 2.5e3)
  const sciMatch = s.match(/(-?\d+(?:\.\d+)?)\s*(?:[*×x·•]\s*10\^?\s*[\({]?(-?\d+)[\)}]?|e(-?\d+))/i)
  if (sciMatch) {
    const mantissa = parseFloat(sciMatch[1])
    const exp = parseInt(sciMatch[2] ?? sciMatch[3], 10)
    if (Number.isFinite(mantissa) && Number.isFinite(exp)) {
      const qoldiq = s.slice(sciMatch.index + sciMatch[0].length)
      return { son: mantissa * 10 ** exp, birlik: birlikNormallashtir(qoldiq), xom: s }
    }
  }

  // Oddiy kasr (masalan 1/2)
  const fracMatch = s.match(/^(-?\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)(.*)$/)
  if (fracMatch) {
    const a = parseFloat(fracMatch[1])
    const b = parseFloat(fracMatch[2])
    if (Number.isFinite(a) && Number.isFinite(b) && b !== 0) {
      return { son: a / b, birlik: birlikNormallashtir(fracMatch[3]), xom: s }
    }
  }

  // Agar satrda 2 ta va undan ko'p mustaqil son bo'lsa (masalan "4, 4, 5" yoki "16 orbital, 32 elektron"),
  // birinchisinigina asosiy son qilib olmaslik uchun null qaytaramiz — solishtirish ketmaKetSonlarAjrat da ketadi.
  const barchaSonlar = ketmaKetSonlarAjrat(s)
  if (barchaSonlar.length >= 2) {
    return { son: null, birlik: '', xom: s, kopSonli: true }
  }

  const numMatch = s.match(/^\s*(-?\d+(?:\.\d+)?)(.*)$/)
  if (!numMatch) {
    return { son: null, birlik: birlikNormallashtir(s), xom: s }
  }
  const son = parseFloat(numMatch[1])
  const birlik = birlikNormallashtir(numMatch[2])
  return { son: Number.isFinite(son) ? son : null, birlik, xom: s }
}

function bittaKalitSolishtir(tozaOq, etalon, { asosiySon = null, birlik = '', ruxsatXatoFoiz = 2 } = {}) {
  if (!tozaOq || !etalon) return { mos: false, sabab: 'javob_yoq' }

  // 1. Matn, kimyoviy formula, elektron konfiguratsiya va tengsizliklarning to'liq mosligi
  const normOq = formulaYokiMatnNorm(tozaOq)
  const normEt = formulaYokiMatnNorm(etalon)
  if (normEt && normOq === normEt) {
    return { mos: true, sabab: 'aynan_mos' }
  }

  // Agar etalon kimyoviy formula, elektron konfiguratsiya yoki tengsizlik bo'lsa — sonli kesish qilmaymiz!
  if (formulaYokiKonfigmi(etalon)) {
    return { mos: false, sabab: 'matn_farq' }
  }

  const ruxsat = Math.max(0.1, Number(ruxsatXatoFoiz) || 2)

  // 2. Ko'p sonli ketma-ket javoblar (masalan "16 orbital, 32 elektron" yoki "4, 4, 5")
  const etSonlar = ketmaKetSonlarAjrat(etalon)
  if (etSonlar.length >= 2) {
    const oqSonlar = ketmaKetSonlarAjrat(tozaOq)
    if (oqSonlar.length !== etSonlar.length) {
      return { mos: false, sabab: 'sonlar_soni_farq' }
    }
    const hammasiMos = etSonlar.every((es, idx) => {
      const diff = Math.abs(oqSonlar[idx] - es)
      const absEs = Math.abs(es)
      const ch = absEs === 0 ? 0.001 : absEs < 1 ? Math.max(absEs * (ruxsat / 100), absEs * 0.03) : Math.max(0.02, absEs * (ruxsat / 100))
      return diff <= ch
    })
    return { mos: hammasiMos, sabab: hammasiMos ? 'kop_son_mos' : 'son_farq' }
  }

  // 3. Yagona sonli va birlik mosligi
  const oq = kalitdanSonVaBirlik(tozaOq)
  const et =
    asosiySon != null && Number.isFinite(Number(asosiySon))
      ? { son: Number(asosiySon), birlik: birlikNormallashtir(birlik || '') }
      : kalitdanSonVaBirlik(etalon)

  if (oq.son === null || et.son === null) {
    return { mos: normEt !== '' && normOq === normEt, sabab: 'matn_farq' }
  }

  // Agar ikkalasida ham birlik yozilgan bo'lsa va birliklar boshqa bo'lsa (kg/g, ml/l konversiya)
  let oqSon = oq.son
  if (oq.birlik && et.birlik && oq.birlik !== et.birlik) {
    if (oq.birlik === 'ml' && et.birlik === 'l') oqSon /= 1000
    else if (oq.birlik === 'l' && et.birlik === 'ml') oqSon *= 1000
    else if (oq.birlik === 'g' && et.birlik === 'kg') oqSon /= 1000
    else if (oq.birlik === 'kg' && et.birlik === 'g') oqSon *= 1000
    else return { mos: false, sabab: 'birlik_xato' }
  }

  const diff = Math.abs(oqSon - et.son)
  const absEt = Math.abs(et.son)
  const chegara =
    absEt === 0
      ? 0.001
      : absEt < 1
        ? Math.max(absEt * (ruxsat / 100), absEt * 0.03)
        : Math.max(0.02, absEt * (ruxsat / 100))

  return {
    mos: diff <= chegara,
    sabab: diff <= chegara ? 'son_mos' : 'son_farq',
  }
}

/**
 * O'quvchi daftaridan o'qilgan javobni asosiy hamda muqobil etalon kalitlar bilan deterministik solishtiradi.
 */
export function kalitSolishtir(oqilganKalit, savol) {
  const tozaOq = String(oqilganKalit ?? '').trim()
  const etalon = String(savol?.togriKalit ?? '').trim()
  if (!tozaOq) return { mos: false, sabab: 'javob_yoq' }

  const asosiy = bittaKalitSolishtir(tozaOq, etalon, {
    asosiySon: savol?.asosiySon,
    birlik: savol?.birlik,
    ruxsatXatoFoiz: savol?.ruxsatXatoFoiz,
  })
  if (asosiy.mos) return asosiy

  const muqobillar = Array.isArray(savol?.muqobilKalitlar) ? savol.muqobilKalitlar : []
  for (const m of muqobillar) {
    const alt = String(m ?? '').trim()
    if (!alt) continue
    const nat = bittaKalitSolishtir(tozaOq, alt, {
      ruxsatXatoFoiz: savol?.ruxsatXatoFoiz,
    })
    if (nat.mos) return { mos: true, sabab: 'muqobil_mos' }
  }

  return asosiy
}

/**
 * Vision ko'chiruvchidan kelgan bitta masala yozuvini 5 rangli tizimga ko'ra baholaydi.
 */
export function bittaMasalaniBahola(transkript, savol) {
  const raqam = Number(savol.raqam)
  if (!transkript) {
    return {
      raqam,
      haqiqiyRaqam: raqam,
      rang: MASALA_RANG.QIZIL,
      oqilganYechim: null,
      oqilganKalit: null,
      raqamAlmashgan: false,
      maydaXato: null,
      tavsif: `${raqam}-masala daftar rasmlarida topilmadi.`,
    }
  }

  const yechimMatn = String(transkript.yechimQadamlari || '').trim()
  const hisobBelgisiBor = /[=+→×÷/*<>≤≥≈]|->|=>|\d\s*[:\-]\s*\d/.test(yechimMatn)
  const yechimYoqIbora = /(?:yechim\s*(?:yo[‘']?q|berilmagan)|faqat\s*(?:javob|harf))/i.test(yechimMatn)
  const yechimBor = Boolean(transkript.yechimBor && yechimMatn.length >= 8 && hisobBelgisiBor && !yechimYoqIbora)
  const oqilganNomzod =
    transkript.hisobKalit && String(transkript.hisobKalit).trim()
      ? transkript.hisobKalit
      : transkript.yakuniyKalit
  let kalitNatija = kalitSolishtir(oqilganNomzod, savol)
  if (!kalitNatija.mos && transkript.yakuniyKalit && oqilganNomzod !== transkript.yakuniyKalit) {
    kalitNatija = kalitSolishtir(transkript.yakuniyKalit, savol)
  }
  if (!kalitNatija.mos && transkript.harfJavob) {
    const harfNatija = kalitSolishtir(transkript.harfJavob, savol)
    if (harfNatija.mos) kalitNatija = harfNatija
  }
  const korsatKalit =
    [transkript.harfJavob, transkript.hisobKalit || transkript.yakuniyKalit]
      .filter((v, idx, arr) => v && String(v).trim() && arr.indexOf(v) === idx)
      .join(' · ') || null
  const yozilganRaqam = Number(transkript.yozilganRaqam) || raqam
  const raqamAlmashgan = Boolean(yozilganRaqam !== raqam)
  const maydaXato = String(transkript.maydaXato || '').trim() || null

  const almashganIzoh = raqamAlmashgan
    ? `Menimcha siz ${yozilganRaqam} va ${raqam}-masalaning raqamini adashtirgansiz — yechimingiz aynan ${raqam}-masalaga mos. `
    : ''

  if (kalitNatija.mos && yechimBor) {
    return {
      raqam,
      haqiqiyRaqam: raqam,
      rang: MASALA_RANG.YASHIL,
      oqilganYechim: String(transkript.yechimQadamlari || '').trim(),
      oqilganKalit: korsatKalit,
      raqamAlmashgan,
      maydaXato: maydaXato || (raqamAlmashgan ? almashganIzoh.trim() : null),
      tavsif: `${almashganIzoh}Yechim va javob to‘liq to‘g‘ri!`,
    }
  }

  if (kalitNatija.mos && !yechimBor) {
    return {
      raqam,
      haqiqiyRaqam: raqam,
      rang: MASALA_RANG.BINAFSHA,
      oqilganYechim: String(transkript.yechimQadamlari || '').trim() || null,
      oqilganKalit: korsatKalit,
      raqamAlmashgan,
      maydaXato: 'Yechim qadamlari ko‘rsatilmagan — faqat yakuniy javob yozilgan.',
      tavsif: `${almashganIzoh}Javobingiz to‘g‘ri, lekin hisoblash qadamlari va reaksiyalarni ham daftarga yozing.`,
    }
  }

  if (!kalitNatija.mos && yechimBor && transkript.mantiqTogri) {
    return {
      raqam,
      haqiqiyRaqam: raqam,
      rang: MASALA_RANG.KULRANG,
      oqilganYechim: String(transkript.yechimQadamlari || '').trim(),
      oqilganKalit: korsatKalit,
      raqamAlmashgan,
      maydaXato: maydaXato || 'Yechim yo‘li to‘g‘ri, ammo yakuniy hisob yoki indeks/tenglashtirishda mayda xato ketgan.',
      tavsif: `${almashganIzoh}${maydaXato || 'Yechim usuli to‘g‘ri, faqat oxirgi hisobda kichik xato bor. Reaksiya koeffitsiyentlari va indekslarni qayta tekshiring.'}`,
    }
  }

  if (yechimBor || String(korsatKalit || '').trim()) {
    return {
      raqam,
      haqiqiyRaqam: raqam,
      rang: MASALA_RANG.SARIQ,
      oqilganYechim: String(transkript.yechimQadamlari || '').trim() || null,
      oqilganKalit: korsatKalit,
      raqamAlmashgan,
      maydaXato: maydaXato || 'Yechim usulida xatolik mavjud.',
      tavsif: `${almashganIzoh}${maydaXato || 'Bu masalada boshqa usul qo‘llanilgan.'} Pastdan ${savol.usulRaqami || 1}-usul namuna videosini ko‘ring.`,
    }
  }

  return {
    raqam,
    haqiqiyRaqam: raqam,
    rang: MASALA_RANG.QIZIL,
    oqilganYechim: null,
    oqilganKalit: null,
    raqamAlmashgan: false,
    maydaXato: null,
    tavsif: `${raqam}-masala daftar rasmlarida topilmadi.`,
  }
}

/**
 * Barcha 1..N masalalar bo'yicha 5 rangli matritsa natijalarini hisoblaydi va o'tish mezonini tekshiradi.
 */
export function matritsaJamla(natijalar = [], toplam = {}) {
  const sanoq = {
    yashilSoni: 0,
    binafshaSoni: 0,
    kulrangSoni: 0,
    sariqSoni: 0,
    qizilSoni: 0,
  }
  for (const n of natijalar) {
    if (n.rang === MASALA_RANG.YASHIL) sanoq.yashilSoni += 1
    else if (n.rang === MASALA_RANG.BINAFSHA) sanoq.binafshaSoni += 1
    else if (n.rang === MASALA_RANG.KULRANG) sanoq.kulrangSoni += 1
    else if (n.rang === MASALA_RANG.SARIQ) sanoq.sariqSoni += 1
    else sanoq.qizilSoni += 1
  }

  const yashilMin = toplam.yashilMin ?? 26
  const binafshaMax = toplam.binafshaMax ?? 4
  const kulrangMax = toplam.kulrangMax ?? 0
  const sariqMax = toplam.sariqMax ?? 0
  const qizilMax = toplam.qizilMax ?? 0

  const otdi =
    sanoq.yashilSoni >= yashilMin &&
    sanoq.binafshaSoni <= binafshaMax &&
    sanoq.kulrangSoni <= kulrangMax &&
    sanoq.sariqSoni <= sariqMax &&
    sanoq.qizilSoni <= qizilMax

  return { ...sanoq, otdi }
}

/**
 * Vision ko'chiruvchidan qaytgan transkriptlarni raqam (va raqam almashgan bo'lsa haqiqiy mos masala)
 * bo'yicha savollarga bog'laydi. Oldin to'liq yashil bo'lgan masalalarni saqlab qoladi (incremental).
 */
export function transkriptniMasalalargaBogla({
  savollar = [],
  transkriptlar = [],
  oldingiNatijalar = [],
}) {
  const savolByRaqam = new Map(savollar.map((s) => [Number(s.raqam), s]))
  const oldingiMap = new Map(oldingiNatijalar.map((o) => [Number(o.raqam), o]))
  const yangiMap = new Map()

  for (const tr of Array.isArray(transkriptlar) ? transkriptlar : []) {
    if (!tr || typeof tr !== 'object') continue
    const targetRaqam = Number(tr.mosRaqam || tr.yozilganRaqam)
    if (!savolByRaqam.has(targetRaqam)) continue
    // Agar bir necha betda bir xil masala yozilsa, yechimi to'liqrog'ini olamiz
    const avval = yangiMap.get(targetRaqam)
    if (!avval || (tr.yechimBor && !avval.yechimBor)) {
      yangiMap.set(targetRaqam, tr)
    }
  }

  return savollar
    .slice()
    .sort((a, b) => Number(a.raqam) - Number(b.raqam))
    .map((savol) => {
      const r = Number(savol.raqam)
      const eski = oldingiMap.get(r)
      const yangiTr = yangiMap.get(r)

      // Oldin to'liq yashil bo'lgan masala keyingi xira/qayta yuklashda pasayib ketmaydi
      if (eski?.rang === MASALA_RANG.YASHIL) {
        if (yangiTr) {
          const yangiBah = bittaMasalaniBahola(yangiTr, savol)
          if (yangiBah.rang === MASALA_RANG.YASHIL) return yangiBah
        }
        return {
          raqam: r,
          haqiqiyRaqam: eski.haqiqiyRaqam ?? r,
          rang: eski.rang,
          oqilganYechim: eski.oqilganYechim ?? null,
          oqilganKalit: eski.oqilganKalit ?? null,
          raqamAlmashgan: Boolean(eski.raqamAlmashgan),
          maydaXato: eski.maydaXato ?? null,
          tavsif: eski.tavsif ?? null,
        }
      }

      if (yangiTr) {
        return bittaMasalaniBahola(yangiTr, savol)
      }
      if (eski && eski.rang !== MASALA_RANG.QIZIL) {
        return {
          raqam: r,
          haqiqiyRaqam: eski.haqiqiyRaqam ?? r,
          rang: eski.rang,
          oqilganYechim: eski.oqilganYechim ?? null,
          oqilganKalit: eski.oqilganKalit ?? null,
          raqamAlmashgan: Boolean(eski.raqamAlmashgan),
          maydaXato: eski.maydaXato ?? null,
          tavsif: eski.tavsif ?? null,
        }
      }
      return bittaMasalaniBahola(null, savol)
    })
}

export function koChirishPromptiniTuz(
  savollar = [],
  { uslubYoriqnomasi = '', usulVaqtKodlari = [] } = {},
) {
  const usulNomMap = new Map(
    usulVaqtKodlariniNormallashtir(usulVaqtKodlari).map((u) => [u.usulRaqami, u.nom]),
  )
  const shartlarRoyxati = savollar
    .slice()
    .sort((a, b) => Number(a.raqam) - Number(b.raqam))
    .map((s) => {
      const shart = s.shartMatn ? String(s.shartMatn).replace(/\s+/g, ' ').slice(0, 140) : '(shart PDF da)'
      const birlik = s.birlik ? ` [birlik: ${s.birlik}]` : ''
      const uNom = usulNomMap.get(Number(s.usulRaqami))
      const usulTeg = uNom ? ` [usul #${s.usulRaqami}: ${uNom}]` : ''
      return `#${s.raqam}: ${shart}${birlik}${usulTeg}`
    })
    .join('\n')

  const ustozBlok = String(uslubYoriqnomasi || '').trim()
    ? `\nSHU DARS BO‘YICHA USTOZ METODIKASI VA QABUL QILINADIGAN USULLAR:\n${String(uslubYoriqnomasi).trim().slice(0, 2500)}\n`
    : ''

  return `Sen JDA Kimyo platformasi uchun kimyo daftaridagi qo‘lyozma yechimlarni ANIQ ko‘chiruvchi tizimsan. O‘zing masala yechma — FAQAT rasmda o‘quvchi yozganini ko‘chir va haqiqiy xatolargagina qisqa eslatma ber.

JDA KIMYO STANDART METODIKASI:
- O‘quvchilar "Berilgan / Yechish / Javob" yoki qisqa proporsiya / formula qadamlari bilan ishlaydi (masalan n=m/M, n=V/22.4, elektron balans 3Ca^0 -> 3Ca^2+ + 6e-, katakcha ↑↓, [Ne] 3s^2 3p^4, Klechkovskiy (n+l), bog‘lar sanash).
- Qat’iy konstantalar: N_A = 6.02·10^23, V_m = 22.4 L/mol, Ar(Cl) = 35.5, Ar(Cu) = 64, muz kengayishi +9%. O‘quvchi shu konstantalardan foydalangan bo‘lsa xato dema!
- Nazariy/tengsizlik savollarida (masalan Mg2+ < Mg, 1s2 2s2 2p6) qisqa kimyoviy asoslash yoki formula qadamlari yozilgan bo‘lsa "yechimBor": true qil.
${ustozBlok}
QOIDALAR:
1. Sahifada chap va o‘ng ustunlar bo‘lsa, har bir ustunni yuqoridan pastga ANIQ o‘z raqami bilan o‘qi (masalan chapda 1..10, o‘ngda 11..20). FAQAT ushbu rasmda ko‘ringan masalalarni qaytar; rasmda yo‘q raqamlarni qo‘shma. Chizib tashlangan qoralamalarni e’tiborsiz qoldir.
2. O‘quvchi son yoki arifmetikani xato yozgan bo‘lsa (masalan 6,22·10^23, 1,2·16=19,6 yoki 32/102*100=20), ASLO o‘zingcha to‘g‘rilab ko‘chirma — daftarda qanday yozilgan bo‘lsa XUDDI SHUNDAY ko‘chir!
3. "harfJavob" (faqat test harfi: A/B/C/D) va "hisobKalit" (yakuniy topilgan formula, tengsizlik yoki qiymat: Fe3O4, Mg2+ < Mg, [Ne] 3s2 3p4, 19,6, 56 g Fe, 4:5 — oraliq son emas!) ni alohida ber.
4. Odatda "mosRaqam" ni "yozilganRaqam" ga teng qil. Faqat masala sharti aniq yozilgan bo‘lsa va yechim boshqa raqam shartiga tegishli ekani 100% ko‘rinsagina "mosRaqam" ni o‘zgartir.
5. "mantiqTogri": JDA Kimyo usuli va asosiy reaksiya/formula to‘g‘ri bo‘lsa true qil. "maydaXato": FAQAT haqiqiy xato (tenglashtirish, indeks, noto‘g‘ri arifmetika, noto‘g‘ri formula) bo‘lsagina O‘ZBEK TILIDA 1 jumlali qisqa eslatma yoz ($...$, \\ce{...}, \\frac{...}{...}); hisob to‘g‘ri yoki oddiy yaxlitlash bo‘lsa null qoldir!
6. Yechim qadamlari bo‘lmay faqat harf yoki bitta son yozilgan bo‘lsa (masalan "15. C"), "yechimBor": false qil va "yechimQadamlari": "" qaytar.
7. "rasmSifati": rasmda kimyo daftari yechimi ko‘rinsa "yaroqli" qil. Agar rasm daftar emas (selfi, tabiat, stol, bo‘sh devor, chat skrinshoti) bo‘lsa "daftar_emas"; juda xira/qorong‘i/o‘qib bo‘lmas bo‘lsa "xira"; umuman boshqa fan daftari bo‘lsa "boshqa_fan" qil, "masalalar": [] qoldir va "radSababi" ga 1 jumlali o‘zbekcha sabab yoz.

MASALALAR RO‘YXATI (shartlar):
${shartlarRoyxati}

FAQAT quyidagi JSON formatida javob qaytar:
{
  "rasmSifati": "yaroqli",
  "radSababi": null,
  "masalalar": [
    {
      "yozilganRaqam": 1,
      "mosRaqam": 1,
      "harfJavob": "A",
      "hisobKalit": "8 g",
      "yakuniyKalit": "8 g",
      "yechimBor": true,
      "yechimQadamlari": "H2SO4 + 2NaOH -> Na2SO4 + 2H2O; n = 0.2 mol...",
      "mantiqTogri": true,
      "maydaXato": null
    }
  ]
}`
}

async function claudeHaikuBittaBet({ rasm, prompt, apiKey, modellar }) {
  const content = [
    { type: 'image', source: { type: 'base64', media_type: rasm.mimeType, data: rasm.base64 } },
    { type: 'text', text: prompt },
  ]

  for (const model of modellar) {
    for (let urinish = 0; urinish < 2; urinish += 1) {
      const controller = new AbortController()
      const timer = setTimeout(() => controller.abort(), 75000)
      try {
        const res = await fetch('https://api.anthropic.com/v1/messages', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-api-key': apiKey,
            'anthropic-version': '2023-06-01',
          },
          signal: controller.signal,
          body: JSON.stringify({
            model,
            max_tokens: 8192,
            messages: [{ role: 'user', content }],
          }),
        })
        if (!res.ok) {
          const qaytaUrinsaBoladimi = [429, 500, 502, 503, 529].includes(res.status)
          if (qaytaUrinsaBoladimi && urinish === 0) {
            await new Promise((r) => setTimeout(r, 1200))
            continue
          }
          break
        }
        const data = await res.json().catch(() => null)
        const text = data?.content?.find((c) => c.type === 'text')?.text || ''
        const jsonMatch = text.match(/\{[\s\S]*\}/)
        if (!jsonMatch) break
        return { model, parsed: JSON.parse(jsonMatch[0]) }
      } catch {
        if (urinish === 0) {
          await new Promise((r) => setTimeout(r, 1000))
          continue
        }
        break
      } finally {
        clearTimeout(timer)
      }
    }
  }
  return null
}

async function claudeHaikuChaqir({ rasmlar = [], prompt }) {
  const apiKey = String(process.env.ANTHROPIC_API_KEY || '').trim()
  if (!apiKey || rasmlar.length === 0) return null
  const modellar = [
    process.env.ANTHROPIC_HAIKU_MODEL,
    'claude-haiku-5-5',
    'claude-haiku-4-5-20251001',
  ].filter((m, idx, arr) => m && arr.indexOf(m) === idx)

  // Har bir daftar betini parallel ravishda tekshiramiz — tezlik va aniqlik keskin oshadi
  const betNatijalar = await Promise.all(
    rasmlar.map((rasm) => claudeHaikuBittaBet({ rasm, prompt, apiKey, modellar })),
  )

  const birlashgan = []
  const radEtilganBetlar = []
  const xatoBetlar = []
  const qabulQilinganBetIndekslari = []
  let ishlatilganModel = modellar[0]

  for (let i = 0; i < betNatijalar.length; i += 1) {
    const bn = betNatijalar[i]
    if (!bn?.parsed) {
      xatoBetlar.push(i + 1)
      continue
    }
    ishlatilganModel = bn.model
    const sifat = String(bn.parsed.rasmSifati || 'yaroqli').toLowerCase()
    const betMasalalari = Array.isArray(bn.parsed.masalalar) ? bn.parsed.masalalar : []

    if (betMasalalari.length === 0 || sifat !== 'yaroqli') {
      if (betMasalalari.length === 0) {
        radEtilganBetlar.push({
          bet: i + 1,
          sifat: sifat !== 'yaroqli' ? sifat : 'bosh_bet',
          sabab:
            String(bn.parsed.radSababi || '').trim() ||
            (sifat === 'xira'
              ? 'Rasm juda xira yoki qorong‘i — yorug‘roq joyda tiniq rasmga oling.'
              : sifat === 'boshqa_fan'
                ? 'Rasmda kimyo masalalari ko‘rinmadi.'
                : 'Ushbu sahifada o‘qish mumkin bo‘lgan masala yechimlari topilmadi.'),
        })
        continue
      }
    }

    qabulQilinganBetIndekslari.push(i)
    birlashgan.push(...betMasalalari)
  }

  if (betNatijalar.every((b) => !b?.parsed)) {
    return null
  }
  return {
    provayder: 'anthropic',
    model: ishlatilganModel,
    parsed: {
      masalalar: birlashgan,
      radEtilganBetlar,
      xatoBetlar,
      qabulQilinganBetIndekslari,
    },
  }
}

async function geminiVisionChaqir({ rasmlar = [], prompt }) {
  const keys = [process.env.GEMINI_API_KEY, process.env.GEMINI_API_KEY_2].filter(Boolean)
  if (keys.length === 0) return null
  const models = [
    process.env.GEMINI_MASALA_MODEL,
    'gemini-4-hydrogen',
    'gemini-2.5-flash',
    'gemini-3-flash-preview',
  ].filter((m, idx, arr) => m && arr.indexOf(m) === idx)

  const parts = [{ text: prompt }]
  for (const r of rasmlar) {
    parts.push({ inline_data: { mime_type: r.mimeType, data: r.base64 } })
  }

  for (const model of models) {
    for (const apiKey of keys) {
      for (let urinish = 0; urinish < 2; urinish += 1) {
        const controller = new AbortController()
        const timer = setTimeout(() => controller.abort(), 45000)
        try {
          const res = await fetch(
            `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`,
            {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              signal: controller.signal,
              body: JSON.stringify({
                contents: [{ parts }],
                generationConfig: {
                  temperature: 0.1,
                  maxOutputTokens: 16384,
                  responseMimeType: 'application/json',
                },
              }),
            },
          )
          if (res.status === 503 && urinish === 0) {
            await new Promise((r) => setTimeout(r, 1200))
            continue
          }
          if (!res.ok) break
          const data = await res.json().catch(() => null)
          const candParts = data?.candidates?.[0]?.content?.parts || []
          const text = candParts
            .filter((p) => p?.text && !p.thought)
            .map((p) => p.text)
            .join('')
          const jsonMatch = text.match(/\{[\s\S]*\}/)
          if (!jsonMatch) break
          return { provayder: 'gemini', model, parsed: JSON.parse(jsonMatch[0]) }
        } catch {
          break
        } finally {
          clearTimeout(timer)
        }
      }
    }
  }
  return null
}

async function deepSeekMantiqTekshir({ masalalar = [], savollar = [], uslubYoriqnomasi = '' }) {
  const apiKey = String(process.env.DEEPSEEK_API_KEY || '').trim()
  if (!apiKey || masalalar.length === 0) return null

  const savolMap = new Map(savollar.map((s) => [Number(s.raqam), s]))
  const nomzodlar = masalalar.filter((m) => {
    const s = savolMap.get(Number(m.mosRaqam || m.yozilganRaqam))
    if (!s) return false
    const k = kalitSolishtir(m.yakuniyKalit, s)
    return m.yechimBor && !k.mos && !m.maydaXato
  })
  if (nomzodlar.length === 0) return null

  const ustozQoidasi = String(uslubYoriqnomasi || '').trim()
    ? `Ustoz metodikasi: ${String(uslubYoriqnomasi).trim().slice(0, 1200)}\n`
    : ''
  const prompt = `Sen JDA Kimyo o'qituvchisisiz. Quyidagi kaliti mos kelmagan o'quvchi yechimlarini ustoz etalon yechimi bilan solishtirib, qayerda xato ketganini (reaksiya tenglashtirilmagani, indeks, N_A=6.02·10^23, molar massa, zaryad balansi) aniqlab FAQAT JSON qaytar. Formulalarni $...$ hamda \\ce{...} / \\frac{...}{...} ko'rinishida ber:
${ustozQoidasi}${JSON.stringify(
    nomzodlar.map((m) => {
      const s = savolMap.get(Number(m.mosRaqam || m.yozilganRaqam))
      return {
        raqam: m.mosRaqam || m.yozilganRaqam,
        oquvchiYechim: m.yechimQadamlari,
        oquvchiJavob: m.yakuniyKalit,
        ustozEtaloni: s?.daftarYechimMatn ? String(s.daftarYechimMatn).slice(0, 350) : null,
      }
    }),
  )}
Format: {"izohlar": [{"raqam": 1, "mantiqTogri": true, "maydaXato": "qisqa o'zbekcha izoh"}]}`

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 14000)
  try {
    const res = await fetch('https://api.deepseek.com/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      signal: controller.signal,
      body: JSON.stringify({
        model: process.env.DEEPSEEK_MODEL || 'deepseek-chat',
        temperature: 0.1,
        max_tokens: 1200,
        response_format: { type: 'json_object' },
        messages: [{ role: 'user', content: prompt }],
      }),
    })
    if (!res.ok) return null
    const data = await res.json().catch(() => null)
    const text = data?.choices?.[0]?.message?.content || ''
    if (!text) return null
    return JSON.parse(text)
  } catch {
    return null
  } finally {
    clearTimeout(timer)
  }
}

/**
 * Vision javobidan noto'g'ri rasm, xira bet, boshqa mavzu yoki uzilgan sahifalarni
 * deterministik tekshirib ajratadi.
 */
export function masalaRasmTekshiruvXulosasi({ parsed, savollar = [], betlarSoni = 1 }) {
  if (!parsed || typeof parsed !== 'object') {
    return {
      ok: false,
      xatoTuri: 'tarmoq',
      xato: 'Daftar rasmini o‘qib bo‘lmadi — internetni tekshirib, yorug‘roq joyda qayta yuboring.',
    }
  }

  const transkriptlar = Array.isArray(parsed.masalalar) ? parsed.masalalar : []
  const radEtilganBetlar = Array.isArray(parsed.radEtilganBetlar) ? parsed.radEtilganBetlar : []
  const xatoBetlar = Array.isArray(parsed.xatoBetlar) ? parsed.xatoBetlar : []
  const qabulQilinganBetIndekslari = Array.isArray(parsed.qabulQilinganBetIndekslari)
    ? parsed.qabulQilinganBetIndekslari
    : transkriptlar.length > 0
      ? Array.from({ length: betlarSoni }, (_, i) => i)
      : []

  if (transkriptlar.length === 0) {
    if (radEtilganBetlar.length > 0) {
      return {
        ok: false,
        xatoTuri: 'notogri_rasm',
        xato: radEtilganBetlar[0].sabab || 'Rasmda kimyo daftari yechimlari ko‘rinmadi — faqat masala yechilgan daftarni yuklang.',
      }
    }
    if (xatoBetlar.length >= betlarSoni) {
      return {
        ok: false,
        xatoTuri: 'tarmoq',
        xato: 'Internet sekinligi yoki aloqa uzilishi sababli rasmni o‘qib bo‘lmadi. Qayta urinib ko‘ring.',
      }
    }
    return {
      ok: false,
      xatoTuri: 'notogri_rasm',
      xato: 'Rasmda masala yechimlari topilmadi — raqamlari va yozuvi aniq ko‘rinadigan daftar sahifasini yuklang.',
    }
  }

  const savolRaqamlar = new Set(savollar.map((s) => Number(s.raqam)))
  const mosKelganlar = transkriptlar.filter((tr) =>
    tr && savolRaqamlar.has(Number(tr.mosRaqam || tr.yozilganRaqam)),
  )

  if (mosKelganlar.length === 0) {
    const namunaRaqam = transkriptlar
      .slice(0, 3)
      .map((t) => `#${t.mosRaqam || t.yozilganRaqam}`)
      .filter(Boolean)
      .join(', ')
    const minR = savollar.length > 0 ? Math.min(...savollar.map((s) => Number(s.raqam))) : 1
    const maxR = savollar.length > 0 ? Math.max(...savollar.map((s) => Number(s.raqam))) : 30
    return {
      ok: false,
      xatoTuri: 'boshqa_toplam',
      xato: `Yuklangan daftardagi masalalar (${namunaRaqam || 'boshqa raqamlar'}) ushbu to‘plam (#${minR}–#${maxR}) ga mos kelmadi. To‘g‘ri dars/to‘plamga yuklaganingizni tekshiring.`,
    }
  }

  const ogohlantirishlar = []
  for (const r of radEtilganBetlar) {
    ogohlantirishlar.push(`${r.bet}-bet rad etildi: ${r.sabab}`)
  }
  if (xatoBetlar.length > 0) {
    ogohlantirishlar.push(`${xatoBetlar.join(', ')}-bet aloqa sababli o‘qilmadi — faqat qolgan sahifalar saqlandi.`)
  }

  return {
    ok: true,
    transkriptlar,
    qabulQilinganBetIndekslari,
    ogohlantirishlar,
    radEtilganBetlar,
    xatoBetlar,
  }
}

/**
 * Daftar rasmlarini v1 4-qatlamli algoritm bilan tekshiradi:
 * 1) Claude Haiku (agar ANTHROPIC_API_KEY bo'lsa) yoki Gemini Vision qo'lyozmani o'qiydi
 * 2) Deterministik kod 5 rangli matritsani baholaydi
 */
export async function daftarRasmlariniTekshir({
  rasmlar = [], // [{ buffer, mimeType }]
  savollar = [],
  toplam = {},
  oldingiNatijalar = [],
  afzalProvayder = 'auto', // auto | anthropic | claude | gemini
  qatIyProvayder = false,
}) {
  if (!Array.isArray(rasmlar) || rasmlar.length === 0) {
    return { ok: false, xato: 'Kamida bitta daftar rasmini yuklang.' }
  }
  if (!Array.isArray(savollar) || savollar.length === 0) {
    return { ok: false, xato: 'Bu to‘plamga hali masala kalitlari kiritilmagan.' }
  }

  const b64Rasmlar = rasmlar.map((r) => ({
    mimeType: r.mimeType || 'image/jpeg',
    base64: Buffer.isBuffer(r.buffer) ? r.buffer.toString('base64') : String(r.base64 || ''),
  }))

  const prompt = koChirishPromptiniTuz(savollar, {
    uslubYoriqnomasi: toplam?.uslubYoriqnomasi || '',
    usulVaqtKodlari: toplam?.usulVaqtKodlari || [],
  })
  const normProvayder = afzalProvayder === 'claude' ? 'anthropic' : afzalProvayder
  let visionNat = null

  if (normProvayder === 'anthropic') {
    visionNat = qatIyProvayder
      ? await claudeHaikuChaqir({ rasmlar: b64Rasmlar, prompt })
      : (await claudeHaikuChaqir({ rasmlar: b64Rasmlar, prompt })) || (await geminiVisionChaqir({ rasmlar: b64Rasmlar, prompt }))
  } else if (normProvayder === 'gemini') {
    visionNat = qatIyProvayder
      ? await geminiVisionChaqir({ rasmlar: b64Rasmlar, prompt })
      : (await geminiVisionChaqir({ rasmlar: b64Rasmlar, prompt })) || (await claudeHaikuChaqir({ rasmlar: b64Rasmlar, prompt }))
  } else {
    visionNat = (await claudeHaikuChaqir({ rasmlar: b64Rasmlar, prompt })) || (await geminiVisionChaqir({ rasmlar: b64Rasmlar, prompt }))
  }

  const xulosa = masalaRasmTekshiruvXulosasi({
    parsed: visionNat?.parsed,
    savollar,
    betlarSoni: rasmlar.length,
  })
  if (!xulosa.ok) {
    return { ok: false, xatoTuri: xulosa.xatoTuri, xato: xulosa.xato }
  }

  const transkriptlar = xulosa.transkriptlar

  // Faqat Haiku ishlamagan fallback holatlarda (yoki DEEPSEEK_FALLBACK=true bo‘lsa) DeepSeek yordamchi izoh qo‘shadi
  const deepSeekKerak =
    visionNat.provayder !== 'anthropic' || String(process.env.DEEPSEEK_FALLBACK || '').toLowerCase() === 'true'
  const dsNat = deepSeekKerak
    ? await deepSeekMantiqTekshir({
        masalalar: transkriptlar,
        savollar,
        uslubYoriqnomasi: toplam?.uslubYoriqnomasi || '',
      })
    : null
  if (Array.isArray(dsNat?.izohlar)) {
    const izohMap = new Map(dsNat.izohlar.map((x) => [Number(x.raqam), x]))
    for (const tr of transkriptlar) {
      const top = izohMap.get(Number(tr.mosRaqam || tr.yozilganRaqam))
      if (top) {
        if (typeof top.mantiqTogri === 'boolean') tr.mantiqTogri = top.mantiqTogri
        if (top.maydaXato && !tr.maydaXato) tr.maydaXato = top.maydaXato
      }
    }
  }

  const natijalar = transkriptniMasalalargaBogla({
    savollar,
    transkriptlar,
    oldingiNatijalar,
  })
  const jami = matritsaJamla(natijalar, toplam)

  return {
    ok: true,
    natijalar,
    jami,
    qabulQilinganBetIndekslari: xulosa.qabulQilinganBetIndekslari,
    ogohlantirishlar: xulosa.ogohlantirishlar,
    providerMeta: {
      versiya: 'v1',
      visionProvayder: visionNat.provayder,
      visionModel: visionNat.model,
      betlarSoni: rasmlar.length,
      qabulQilinganBetlarSoni: xulosa.qabulQilinganBetIndekslari.length,
      radEtilganBetlar: xulosa.radEtilganBetlar,
      xatoBetlar: xulosa.xatoBetlar,
      oqilganMasalalarSoni: transkriptlar.length,
      deepSeekIshlatildi: Boolean(dsNat),
      tekshirilganVaqt: new Date().toISOString(),
    },
  }
}

