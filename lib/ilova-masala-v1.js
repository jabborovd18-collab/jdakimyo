// lib/ilova-masala-v1.js
// JDA Kimyo v1 — Yangi avlod Daftar Tekshirgich dvigateli (eski AI tizimidan butunlay mustaqil).
// Qatlam 1: Multi-provider Vision Ko'chiruvchi (Claude Haiku / Gemini) + ixtiyoriy DeepSeek mantiqiy tekshiruv.
// Qatlam 2: 100% Deterministik Kimyo & Matematika baholovchi + 5 rangli matritsa + raqam almashish nazorati.
// Qatlam 3: Pedagogik Vositachi (mayda xatolar izohi, 1..10 namuna videosi, daftar yechimi ogohlantirishi).

import {
  kimyoBirlikAjrat,
  kimyoBirlikKonvert,
  kimyoBirlikNormallashtir,
} from './lab-birlik.js'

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

const SUP_ASCII = {
  '⁰': '0', '¹': '1', '²': '2', '³': '3', '⁴': '4',
  '⁵': '5', '⁶': '6', '⁷': '7', '⁸': '8', '⁹': '9',
  '⁺': '+', '⁻': '-',
}
const SUB_ASCII = {
  '₀': '0', '₁': '1', '₂': '2', '₃': '3', '₄': '4',
  '₅': '5', '₆': '6', '₇': '7', '₈': '8', '₉': '9',
}

const ATOM_NOBLE_CORES = {
  He: '1s2',
  Ne: '1s2 2s2 2p6',
  Ar: '1s2 2s2 2p6 3s2 3p6',
  Kr: '1s2 2s2 2p6 3s2 3p6 3d10 4s2 4p6',
  Xe: '1s2 2s2 2p6 3s2 3p6 3d10 4s2 4p6 4d10 5s2 5p6',
  Rn: '1s2 2s2 2p6 3s2 3p6 3d10 4s2 4p6 4d10 4f14 5s2 5p6 5d10 6s2 6p6',
}

const KIMYO_ELEMENTLAR = new Set([
  'H','He','Li','Be','B','C','N','O','F','Ne','Na','Mg','Al','Si','P','S','Cl','Ar',
  'K','Ca','Sc','Ti','V','Cr','Mn','Fe','Co','Ni','Cu','Zn','Ga','Ge','As','Se','Br','Kr',
  'Rb','Sr','Y','Zr','Nb','Mo','Tc','Ru','Rh','Pd','Ag','Cd','In','Sn','Sb','Te','I','Xe',
  'Cs','Ba','La','Ce','Pr','Nd','Pm','Sm','Eu','Gd','Tb','Dy','Ho','Er','Tm','Yb','Lu',
  'Hf','Ta','W','Re','Os','Ir','Pt','Au','Hg','Tl','Pb','Bi','Po','At','Rn',
  'Fr','Ra','Ac','Th','Pa','U','Np','Pu','Am','Cm','Bk','Cf','Es','Fm','Md','No','Lr',
  'Rf','Db','Sg','Bh','Hs','Mt','Ds','Rg','Cn','Nh','Fl','Mc','Lv','Ts','Og',
])

function supVaSubTayyorla(xom) {
  let s = String(xom ?? '')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&amp;/gi, '&')
    .replace(/[−–—]/g, '-')
    .replace(/→|⟶/g, '->')
    .replace(/⇌|<->/g, '<=>')
    .replace(/≤/g, '<=')
    .replace(/≥/g, '>=')
    .replace(/\\ce\{([^}]*)\}/gi, '$1')
    .replace(/[$]/g, '')
    .trim()

  // 10²² yoki 10⁻³ kabi ilmiy yozuv darajalarini 10^22 ga aylantiramiz
  s = s.replace(/10([⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻]+)/g, (_, sups) => {
    const asc = sups.replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻]/g, (c) => SUP_ASCII[c] || c)
    return `10^${asc}`
  })
  // Qolgan Unicode yuqori indekslarni (masalan Fe³⁺, O²⁻, SO₄²⁻) ^{...} ga va pastki indekslarni _{...} ga o'giramiz
  s = s.replace(/([⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻]+)/g, (m) => {
    const asc = m.replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻]/g, (c) => SUP_ASCII[c] || c)
    return `^{${asc}}`
  })
  s = s.replace(/([₀₁₂₃₄₅₆₇₈₉]+)/g, (m) => {
    const asc = m.replace(/[₀₁₂₃₄₅₆₇₈₉]/g, (c) => SUB_ASCII[c] || c)
    return `_${asc}`
  })
  return s
}

function birlikNormallashtir(xom) {
  return kimyoBirlikNormallashtir(xom)
}

function zaryadniNormallashtir(qStr) {
  if (!qStr) return ''
  let q = String(qStr).replace(/[{}()\s]/g, '')
  if (!q) return ''
  if (/^[+-]$/.test(q)) return q === '+' ? '+1' : '-1'
  // +3 yoki 3+ -> +3; -2 yoki 2- -> -2
  const mPrefix = q.match(/^([+-])(\d+)$/)
  if (mPrefix) return `${mPrefix[1]}${Number(mPrefix[2])}`
  const mSuffix = q.match(/^(\d+)([+-])$/)
  if (mSuffix) return `${mSuffix[2]}${Number(mSuffix[1])}`
  return q
}

const RANG_USTUNLIGI = {
  [MASALA_RANG.YASHIL]: 5,
  [MASALA_RANG.KULRANG]: 4,
  [MASALA_RANG.BINAFSHA]: 3,
  [MASALA_RANG.SARIQ]: 2,
  [MASALA_RANG.QIZIL]: 1,
}

const KOP_ATOMLI_BIR_ZARYAD = new Set([
  'NH4', 'H3O', 'NO3', 'NO2', 'MnO4', 'ClO4', 'ClO3', 'ClO2', 'ClO',
  'HCO3', 'HSO4', 'HSO3', 'H2PO4', 'CH3COO', 'AlO2', 'SCN', 'CN', 'OH',
])

const KOP_ATOMLI_ZARYAD_RE =
  /^(Fe\(CN\)6|Cr2O7|CrO4|S2O3|C2O4|SiO3|HPO4|SO4|SO3|CO3|PO4|AsO4|BO3|MoO4|MnO4)(\d)([+-])$/

function iupacOrganikNomMi(xom) {
  const s = String(xom || '').trim()
  if (!s) return false
  if (/^\d+(?:[,.\-]\d+)*-\p{L}{3,}/iu.test(s)) return true
  return /\b[\p{L}\d,-]*(?:metan|etan|propan|butan|pentan|geksan|geptan|oktan|eten|propen|buten|etin|benzol|toluol|fenol|kislota|spirt|efir|метан|этан|пропан|бутан|пентан|гексан|бензол|кислота|спирт)\b/iu.test(
    s,
  )
}

function atomlarniSana(formula) {
  const raw = String(formula || '')
    .replace(/([A-Za-z0-9)\]])\.(\d*[A-Z(\[])/g, '$1·$2')
    .trim()
  if (!raw) return null

  const gidratmi = /[·•*×]/.test(raw)
  const bogBormi = /[-=≡]/.test(raw)
  const qismlar = raw.split(/\s*[·•*×]\s*/).filter(Boolean)
  if (qismlar.length === 0) return null

  const jamiCounts = {}
  let takrorBormi = false
  let asosiyKoef = 1

  function guruhSana(f) {
    let pos = 0
    function guruhOqi(yopuvchi = null) {
      const map = {}
      while (pos < f.length) {
        const ch = f[pos]
        if (ch === ')' || ch === ']') {
          if (ch !== yopuvchi) return null
          pos += 1
          let numStr = ''
          while (pos < f.length && /\d/.test(f[pos])) {
            numStr += f[pos]
            pos += 1
          }
          const mult = numStr ? parseInt(numStr, 10) : 1
          for (const k of Object.keys(map)) map[k] *= mult
          return map
        }
        if (ch === '(' || ch === '[') {
          pos += 1
          const ichi = guruhOqi(ch === '(' ? ')' : ']')
          if (!ichi || Object.keys(ichi).length === 0) return null
          for (const [k, v] of Object.entries(ichi)) {
            if (map[k]) takrorBormi = true
            map[k] = (map[k] || 0) + v
          }
          continue
        }
        const elMatch = f.slice(pos).match(/^([A-Z][a-z]?)(\d*)/)
        if (!elMatch) return null
        const [, el, numStr] = elMatch
        if (!KIMYO_ELEMENTLAR.has(el)) return null
        pos += elMatch[0].length
        const son = numStr ? parseInt(numStr, 10) : 1
        if (map[el]) takrorBormi = true
        map[el] = (map[el] || 0) + son
      }
      if (yopuvchi !== null) return null
      return map
    }
    const counts = guruhOqi(null)
    if (!counts || pos !== f.length || Object.keys(counts).length === 0) return null
    return counts
  }

  for (let i = 0; i < qismlar.length; i += 1) {
    const tozaBolak = qismlar[i].replace(/[\s\-_=≡]/g, '')
    if (!tozaBolak) return null
    const multM = tozaBolak.match(/^(\d+)([A-Z(\[].*)$/)
    const koef = multM ? parseInt(multM[1], 10) : 1
    if (i === 0) asosiyKoef = koef
    const fPart = multM ? multM[2] : tozaBolak
    const res = guruhSana(fPart)
    if (!res) return null
    for (const [k, v] of Object.entries(res)) {
      if (jamiCounts[k]) takrorBormi = true
      jamiCounts[k] = (jamiCounts[k] || 0) + v * koef
    }
  }

  if (Object.keys(jamiCounts).length === 0) return null
  const tekis = raw.replace(/[\s\-_=≡·•*×]/g, '')
  let sinif = null
  if (gidratmi) sinif = 'gidrat'
  else if (/(?:COOH|CO2H)$/.test(tekis)) sinif = 'kislota'
  else if (/CHO$/.test(tekis)) sinif = 'aldegid'
  else if (/(?:OH|\(OH\)\d*)$/.test(tekis)) sinif = 'spirt'
  else if (/NH2$/.test(tekis)) sinif = 'amin'

  return { counts: jamiCounts, takrorBormi, bogBormi, koef: asosiyKoef, sinif }
}

function zaryadliIonTahlil(token) {
  const s = supVaSubTayyorla(token).replace(/\s+/g, '')
  if (!s) return null

  let base = s
  let charge = ''

  // 1. Aniq ^ zaryad belgisi bor (Fe^{3+}, Fe^{+3}, O^{2-}, O_2^-, SO_4^{-2})
  const explicitSup = base.match(/^(.*)\^\{?([+-]?\d*[+-]?)\}?$/)
  if (explicitSup && /^[+-]$|^[+-]\d+$|^\d+[+-]$/.test(explicitSup[2])) {
    base = explicitSup[1]
    charge = zaryadniNormallashtir(explicitSup[2])
  } else if (!base.includes('^')) {
    // 2. ^ belgisiz qisqa ion yozuvlari (NH4+, NO3-, MnO4-, SO42-, S2-, N3-, Mg2+, O2- hamda prefix: Fe+3, O-2, SO4-2)
    const mNoSup = base.match(/^([A-Za-z0-9_()\[\]]+?)(\d*)([+-])$/)
    const mPrefixNoSup = !mNoSup ? base.match(/^([A-Za-z0-9_()\[\]]+?)([+-])(\d+)$/) : null
    if (mPrefixNoSup) {
      const [, head, sign, numStr] = mPrefixNoSup
      const tozaHead = head.replace(/_/g, '')
      if (atomlarniSana(tozaHead)) {
        base = tozaHead
        charge = zaryadniNormallashtir(`${sign}${numStr}`)
      }
    } else if (mNoSup) {
      const [, head, numStr, sign] = mNoSup
      const tozaHead = head.replace(/_/g, '')
      const toliq = `${tozaHead}${numStr}`
      const mGlued = `${toliq}${sign}`.match(KOP_ATOMLI_ZARYAD_RE)
      if (mGlued) {
        base = mGlued[1]
        charge = zaryadniNormallashtir(`${mGlued[2]}${mGlued[3]}`)
      } else if (KOP_ATOMLI_BIR_ZARYAD.has(toliq)) {
        base = toliq
        charge = zaryadniNormallashtir(sign)
      } else if (tozaHead === 'O' && numStr === '2' && sign === '-') {
        // Superoksid (O2-) oksid (O^2-) bilan chalkashmasligi kerak
        base = 'O2'
        charge = zaryadniNormallashtir(sign)
      } else if (numStr && head.includes('_')) {
        base = toliq
        charge = zaryadniNormallashtir(sign)
      } else if (numStr) {
        base = tozaHead
        charge = zaryadniNormallashtir(`${numStr}${sign}`)
      } else {
        base = tozaHead
        charge = zaryadniNormallashtir(sign)
      }
    }
  }

  base = base.replace(/[_^{}]/g, '')
  const atomlar = atomlarniSana(base)
  return { base, charge, atomlar }
}

function elektronKonfigNorm(xom) {
  let s = supVaSubTayyorla(xom)
    .replace(/\[([A-Za-z]{2})\]/g, (_, noble) =>
      ATOM_NOBLE_CORES[noble] ? `${ATOM_NOBLE_CORES[noble]} ` : `[${noble}]`,
    )
    .replace(/\^\{?(\d+)\}?/g, '$1')
    .trim()
  if (!/\d[spdf]\d/i.test(s)) return null

  const orbitals = []
  const re = /(\d[spdf])(\d{1,2})(?=\s|$|\d[spdf])/gi
  let m
  while ((m = re.exec(s)) !== null) {
    orbitals.push(`${m[1].toLowerCase()}${Number(m[2])}`)
  }
  const qoldiq = s.replace(re, '').replace(/\s+/g, '')
  if (orbitals.length === 0 || qoldiq) return null
  orbitals.sort()
  return orbitals.join(' ')
}

function formulaYokiMatnNorm(xom) {
  return supVaSubTayyorla(xom).replace(/[\s]+/g, '')
}

function formulaYokiKonfigmi(matn) {
  const xom = String(matn || '').trim()
  if (!xom) return false
  if (elektronKonfigNorm(xom)) return true
  const s = supVaSubTayyorla(xom)
  // Tengsizliklar (Mg2+ < Mg), reaksiyalar (->, <=>) kimyoviy ifoda
  if (/[<>]|->|<=>/.test(s)) return true
  // IUPAC nomlari ("2-metilpropan", "2-метилпропан", "1,3-butadien") son deb ajralmasligi uchun
  if (iupacOrganikNomMi(xom)) return true
  // Stexiometrik koeffitsiyentli formula: "2H2O", "2H2 + O2 = 2H2O" (lekin "2 M", "2 L", "2 K" birlikli sonlar bundan mustasno!)
  const koefM = xom.match(/^[+-]?\d+(?:[.,]\d+)?\s*(.*)$/)
  if (koefM && /^[A-Z(]/.test(koefM[1])) {
    const ajr = kimyoBirlikAjrat(koefM[1])
    if (!ajr.birlik && (!/^[A-Z][a-z]?(?:$|[\s])/.test(koefM[1]) || /[+=]|->|<=>|[A-Z][a-z]?\d|[A-Z].*[A-Z]/.test(koefM[1]))) {
      return true
    }
    return false
  }

  const ion = zaryadliIonTahlil(xom)
  if (ion?.atomlar && (ion.charge || /[A-Z][a-z]?\d/.test(ion.base) || /[A-Z].*[A-Z]/.test(ion.base) || Object.keys(ion.atomlar.counts).some((el) => KIMYO_ELEMENTLAR.has(el)))) {
    return true
  }
  return false
}

function kimyoviyTengmi(oqStr, etStr) {
  const konfigOq = elektronKonfigNorm(oqStr)
  const konfigEt = elektronKonfigNorm(etStr)
  if (konfigOq || konfigEt) {
    return Boolean(konfigOq && konfigEt && konfigOq === konfigEt)
  }

  const sOq = supVaSubTayyorla(oqStr)
  const sEt = supVaSubTayyorla(etStr)
  if (sOq === sEt) return true

  // Tengsizlik yoki zanjir (Mg^{2+} < Mg vs Mg2+ < Mg); ion zaryadidagi "+" ("Fe^{+3}") ni reaksiya "+" i bilan adashtirmaymiz!
  const reaksiyaYokiTengsizlikMi = (txt) => /(?:<=|>=|<|>|->|<=>|=|\s\+\s)/.test(txt)
  const opSplit = /(\s*(?:<=|>=|<|>|->|<=>|=)\s*|\s+\+\s+)/
  if (reaksiyaYokiTengsizlikMi(sOq) && reaksiyaYokiTengsizlikMi(sEt)) {
    const aParts = sOq.split(opSplit).map((p) => p.trim()).filter(Boolean)
    const bParts = sEt.split(opSplit).map((p) => p.trim()).filter(Boolean)
    if (aParts.length === bParts.length && aParts.length > 1) {
      return aParts.every((p, idx) => kimyoviyTengmi(p, bParts[idx]))
    }
  }

  if (iupacOrganikNomMi(sOq) && iupacOrganikNomMi(sEt)) {
    const n1 = sOq.toLowerCase().replace(/\s+/g, ' ').trim()
    const n2 = sEt.toLowerCase().replace(/\s+/g, ' ').trim()
    return n1 === n2
  }
  if (iupacOrganikNomMi(sOq) || iupacOrganikNomMi(sEt)) {
    return false
  }

  const ionOq = zaryadliIonTahlil(oqStr)
  const ionEt = zaryadliIonTahlil(etStr)
  if (!ionOq || !ionEt) return false

  // Element harflari har doim case-sensitive! (CO != Co, HF != Hf)
  if (ionOq.charge !== ionEt.charge) return false
  if (ionOq.base === ionEt.base) return true

  // Chiziqchali yarim-strukturaviy formula va uning chiziqchasiz qisqa ko'rinishi (CH3-COOH === CH3COOH, C2H5-OH === C2H5OH, CH3-CHO === CH3CHO)
  const b1NoDash = ionOq.base.replace(/-/g, '')
  const b2NoDash = ionEt.base.replace(/-/g, '')
  if (
    ionOq.atomlar &&
    ionEt.atomlar &&
    ionOq.atomlar.koef === ionEt.atomlar.koef &&
    b1NoDash === b2NoDash
  ) {
    return true
  }

  // Brutto formula (CH3COOH === C2H4O2), C<=2 tarmoqlanmagan bir sinf (CH3-CH2-OH === C2H5OH) va gidrat dot ekvivalentligi;
  // yirik izomerlar (CH3-CH(CH3)-CH2-OH vs CH3-CH2-CH2-CH2-OH) va stexiometrik koeffitsiyentlar (2H2O vs H4O2) tenglanmaydi!
  if (ionOq.atomlar && ionEt.atomlar) {
    if (ionOq.atomlar.koef !== ionEt.atomlar.koef) return false
    const aKeys = Object.keys(ionOq.atomlar.counts).sort()
    const bKeys = Object.keys(ionEt.atomlar.counts).sort()
    if (aKeys.length === bKeys.length && aKeys.every((k, i) => k === bKeys[i] && ionOq.atomlar.counts[k] === ionEt.atomlar.counts[k])) {
      const aBrutto = !ionOq.atomlar.takrorBormi && !ionOq.atomlar.bogBormi && ionOq.atomlar.sinif !== 'gidrat'
      const bBrutto = !ionEt.atomlar.takrorBormi && !ionEt.atomlar.bogBormi && ionEt.atomlar.sinif !== 'gidrat'
      const kichikFunksionalSinif =
        ionOq.atomlar.sinif &&
        ['spirt', 'kislota', 'aldegid', 'amin'].includes(ionOq.atomlar.sinif) &&
        ionOq.atomlar.sinif === ionEt.atomlar.sinif &&
        (ionOq.atomlar.counts.C || 0) <= 2 &&
        !/\(/.test(ionOq.base) &&
        !/\(/.test(ionEt.base)
      if (ionOq.atomlar.koef === 1 && (aBrutto || bBrutto || kichikFunksionalSinif)) return true
      if (ionOq.atomlar.sinif === 'gidrat' && ionEt.atomlar.sinif === 'gidrat') {
        const g1 = ionOq.base.replace(/[*•×]/g, '·')
        const g2 = ionEt.base.replace(/[*•×]/g, '·')
        if (g1 === g2) return true
      }
    }
  }

  return false
}

function ketmaKetSonlarAjrat(matn) {
  const xom = supVaSubTayyorla(matn)
  if (!xom || formulaYokiKonfigmi(xom)) return []
  // Bitta ilmiy yozuv yoki oddiy nisbat ("6:8", "1/2") bo'lsa ko'p sonli deb ajratmaymiz
  if (/^\s*[+-]?\d+(?:[.,]\d+)?\s*(?:[*×x·•]\s*10\^[\({]?[+-]?\d+[\)}]?|e[+-]?\d+)/i.test(xom)) {
    return []
  }
  if (/^\s*[+-]?\d+(?:[.,]\d+)?\s*[/:]\s*\d+(?:[.,]\d+)?\s*$/.test(xom)) {
    return []
  }

  // "a=4,4,5" yoki "4,4,5" kabi vergulli ro'yxatlarni buzmaslik uchun
  const roYozuvmi = /(?:^|=)\s*[+-]?\d+(?:\s*,\s*[+-]?\d+){2,}\s*$/.test(xom)
  const toza = roYozuvmi
    ? xom
    : xom.replace(/(\d),(\d+)(?!\d)/g, '$1.$2')

  const res = []
  const re = /(?:^|[\s,;:(=\[])([+-]?\d+(?:\.\d+)?)/g
  let m
  while ((m = re.exec(toza)) !== null) {
    const val = parseFloat(m[1])
    if (!Number.isFinite(val)) continue
    const keyingiBosh = m.index + m[0].length
    const yorliqQismi = toza.slice(keyingiBosh, keyingiBosh + 36)
    const yorliqM = yorliqQismi.match(/^\s*(?:ta\s+)?([\p{L}%]{2,18})/iu)
    res.push({
      val,
      yorliq: yorliqM ? yorliqM[1].toLowerCase() : '',
    })
  }
  return res
}

function kalitTahlilEt(matn) {
  const rawStr = String(matn ?? '').trim()
  const xom = rawStr.replace(/,/g, '.').replace(/[−–—]/g, '-')
  if (!rawStr) return { son: null, birlik: '', modda: '', xom: '' }

  const tayyor = supVaSubTayyorla(rawStr)
  if (formulaYokiKonfigmi(rawStr)) {
    return { son: null, birlik: '', modda: '', xom }
  }

  const sonNorm = tayyor.replace(/(\d),(\d+)/g, '$1.$2')
  const qoldiqArifmetikMi = (_birlik, qoldiq) =>
    /^\s*[*×÷·/+^:]/.test(qoldiq) || /^\s*[+-]\s*\d/.test(qoldiq)

  // 1. Ilmiy yozuv (faqat aniq ^ yoki e belgisi bilan! "2 * 105" ni 2e5 qilib yubormaymiz)
  const sciMatch = sonNorm.match(
    /^\s*([+-]?\d+(?:\.\d+)?)\s*(?:[*×x·•]\s*10\s*\^\s*[\({]?\s*([+-]?\d+)\s*[\)}]?|e([+-]?\d+))(.*)$/i,
  )
  if (sciMatch) {
    const mantissa = parseFloat(sciMatch[1])
    const exp = parseInt(sciMatch[2] ?? sciMatch[3], 10)
    if (Number.isFinite(mantissa) && Number.isFinite(exp)) {
      const { birlik, qoldiq } = kimyoBirlikAjrat(sciMatch[4])
      if (qoldiqArifmetikMi(birlik, qoldiq)) {
        return { son: null, birlik: '', modda: qoldiq, xom }
      }
      return { son: mantissa * 10 ** exp, birlik, modda: qoldiq, xom }
    }
  }

  // 1b. Yakka daraja: "10^-3", "10^23"
  const barePow = sonNorm.match(/^\s*10\s*\^\s*[\({]?\s*([+-]?\d+)\s*[\)}]?(.*)$/i)
  if (barePow) {
    const exp = parseInt(barePow[1], 10)
    if (Number.isFinite(exp)) {
      const { birlik, qoldiq } = kimyoBirlikAjrat(barePow[2])
      if (qoldiqArifmetikMi(birlik, qoldiq)) {
        return { son: null, birlik: '', modda: qoldiq, xom }
      }
      return { son: 10 ** exp, birlik, modda: qoldiq, xom }
    }
  }

  // 2. Oddiy kasr yoki nisbat ("1/2", "6:8" -> 0.75)
  const fracMatch = sonNorm.match(/^\s*([+-]?\d+(?:\.\d+)?)\s*[/:]\s*(\d+(?:\.\d+)?)(.*)$/)
  if (fracMatch) {
    const a = parseFloat(fracMatch[1])
    const b = parseFloat(fracMatch[2])
    if (Number.isFinite(a) && Number.isFinite(b) && b !== 0) {
      const { birlik, qoldiq } = kimyoBirlikAjrat(fracMatch[3])
      if (qoldiqArifmetikMi(birlik, qoldiq)) {
        return { son: null, birlik: '', modda: qoldiq, xom }
      }
      return { son: a / b, birlik, modda: qoldiq, xom }
    }
  }

  // 3. Ko'p sonli ro'yxatlar ("4,4,5" yoki "16 orbital, 32 elektron")
  const barchaSonlar = ketmaKetSonlarAjrat(tayyor)
  if (barchaSonlar.length >= 2) {
    return { son: null, birlik: '', modda: '', xom, kopSonli: true }
  }

  const numMatch = sonNorm.match(/^\s*([+-]?\d+(?:\.\d+)?)(.*)$/)
  if (!numMatch) {
    const { birlik, qoldiq } = kimyoBirlikAjrat(sonNorm)
    return { son: null, birlik, modda: qoldiq, xom }
  }
  const son = parseFloat(numMatch[1])
  const { birlik, qoldiq } = kimyoBirlikAjrat(numMatch[2])
  // "2 * 105", "2·105", "2-1", "1:2:999" kabi bajarilmagan arifmetik ifodani oddiy son deb qabul qilmaymiz
  if (qoldiqArifmetikMi(birlik, qoldiq)) {
    return { son: null, birlik: '', modda: qoldiq, xom }
  }
  return { son: Number.isFinite(son) ? son : null, birlik, modda: qoldiq, xom }
}

/**
 * Javob satridan ("11.2 L", "4,48 g", "0.2 mol", "25%") asosiy son va birlikni ajratadi.
 */
export function kalitdanSonVaBirlik(matn) {
  const res = kalitTahlilEt(matn)
  return {
    son: res.son,
    birlik: res.birlik,
    xom: res.xom,
    ...(res.kopSonli ? { kopSonli: true } : {}),
  }
}

function ruxsatChegaraSon(rawVal, defaultVal = 2) {
  if (rawVal === null || rawVal === undefined || rawVal === '') return defaultVal
  const n = Number(rawVal)
  return Number.isFinite(n) ? Math.max(0, n) : defaultVal
}

function bittaKalitSolishtir(
  tozaOq,
  etalon,
  { asosiySon = null, birlik = '', ruxsatXatoFoiz = 2, elementSavolmi = false } = {},
) {
  if (!tozaOq || !etalon) return { mos: false, sabab: 'javob_yoq' }

  // 0. 1 harfli test javoblari ('b' vs 'B', 'c' vs 'C'), agar savol kimyo elementi belgisi bo'lmasa
  if (/^[a-fA-F]$/.test(tozaOq) && /^[a-fA-F]$/.test(etalon) && !elementSavolmi) {
    const ok = tozaOq.toUpperCase() === etalon.toUpperCase()
    return { mos: ok, sabab: ok ? 'aynan_mos' : 'matn_farq' }
  }

  // 1. Kimyoviy formula, ion, konfiguratsiya va tengsizliklar (element registri saqlanadi: CO != Co)
  if (formulaYokiKonfigmi(etalon) || formulaYokiKonfigmi(tozaOq)) {
    const ok = kimyoviyTengmi(tozaOq, etalon)
    return { mos: ok, sabab: ok ? 'aynan_mos' : 'matn_farq' }
  }

  const ruxsat = ruxsatChegaraSon(ruxsatXatoFoiz, 2)

  // 2. Ko'p sonli ketma-ket javoblar ("16 orbital, 32 elektron" vs "16 elektron, 32")
  const etSonlar = ketmaKetSonlarAjrat(etalon)
  if (etSonlar.length >= 2) {
    const oqSonlar = ketmaKetSonlarAjrat(tozaOq)
    if (oqSonlar.length !== etSonlar.length) {
      return { mos: false, sabab: 'sonlar_soni_farq' }
    }
    const yorliqXato = etSonlar.some(
      (es, idx) => es.yorliq && oqSonlar[idx].yorliq && es.yorliq !== oqSonlar[idx].yorliq,
    )
    if (yorliqXato) return { mos: false, sabab: 'yorliq_farq' }
    const hammasiMos = etSonlar.every((es, idx) => {
      const diff = Math.abs(oqSonlar[idx].val - es.val)
      const absEs = Math.abs(es.val)
      if (ruxsat === 0) return diff <= (absEs === 0 ? 1e-6 : absEs * 1e-6)
      const ch = absEs === 0 ? 0.001 : Math.max(absEs >= 1 ? 0.02 : 0, absEs * (ruxsat / 100))
      return diff <= ch
    })
    return { mos: hammasiMos, sabab: hammasiMos ? 'kop_son_mos' : 'son_farq' }
  }

  // 3. Yagona son, birlik va modda mosligi
  const oq = kalitTahlilEt(tozaOq)
  const etPars = kalitTahlilEt(etalon)
  const et =
    asosiySon != null && Number.isFinite(Number(asosiySon))
      ? { son: Number(asosiySon), birlik: kimyoBirlikNormallashtir(birlik || '') || etPars.birlik, modda: etPars.modda }
      : etPars

  if (oq.son === null || et.son === null) {
    // Oddiy so'zli matnlarda case-insensitive solishtirish mumkin (lekin kimyoviy formulalarda emas!)
    const s1 = formulaYokiMatnNorm(tozaOq).toLowerCase()
    const s2 = formulaYokiMatnNorm(etalon).toLowerCase()
    return { mos: s2 !== '' && s1 === s2, sabab: s1 === s2 ? 'aynan_mos' : 'matn_farq' }
  }

  // Modda tekshiruvi ("56 g" != "56 g Fe", "56 g Cu" != "56 g Fe")
  if (et.modda && (!oq.modda || !kimyoviyTengmi(oq.modda, et.modda))) {
    return { mos: false, sabab: 'modda_farq' }
  }

  // Etalonda birlik majburiy bo'lsa birliksiz javob o'tmaydi ("11.2" != "11.2 L")
  if (et.birlik && !oq.birlik) {
    return { mos: false, sabab: 'birlik_yoq' }
  }

  let oqSon = oq.son
  if (oq.birlik && et.birlik && oq.birlik !== et.birlik) {
    const aylantirilgan = kimyoBirlikKonvert(oqSon, oq.birlik, et.birlik)
    if (aylantirilgan === null) {
      return { mos: false, sabab: 'birlik_xato' }
    }
    oqSon = aylantirilgan
  }

  const diff = Math.abs(oqSon - et.son)
  const absEt = Math.abs(et.son)
  let chegara
  if (ruxsat === 0) {
    chegara = absEt === 0 ? 1e-6 : absEt * 1e-6
  } else if (et.birlik === 'ph' || et.birlik === 'poh') {
    chegara = Math.max(0.05, absEt * (ruxsat / 100))
  } else if (absEt === 0) {
    chegara = 0.001
  } else {
    chegara = Math.max(absEt >= 1 ? 0.02 : 0, absEt * (ruxsat / 100))
  }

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

  const elementSavolmi =
    savol?.turi === 'element' ||
    /(?:kimyo(?:viy)?\s*belgi|element(?:i|ni|ining)?|davriy\s*(?:sistema|jadval)|atom(?:i)?\s*belgi|tartib\s*raqam)/iu.test(
      String(savol?.shartMatn || savol?.savolSharti || ''),
    )

  const asosiy = bittaKalitSolishtir(tozaOq, etalon, {
    asosiySon: savol?.asosiySon,
    birlik: savol?.birlik,
    ruxsatXatoFoiz: savol?.ruxsatXatoFoiz,
    elementSavolmi,
  })
  if (asosiy.mos) return asosiy

  const muqobillar = Array.isArray(savol?.muqobilKalitlar) ? savol.muqobilKalitlar : []
  for (const m of muqobillar) {
    const alt = String(m ?? '').trim()
    if (!alt) continue
    const nat = bittaKalitSolishtir(tozaOq, alt, {
      ruxsatXatoFoiz: savol?.ruxsatXatoFoiz,
      elementSavolmi,
    })
    if (nat.mos) return { mos: true, sabab: 'muqobil_mos' }
  }

  return asosiy
}

const TAQIQLANGAN_TEXNIK_IBORALAR = [
  /\b(?:ai|sun[’‘ʼ']?iy\s+intellekt|agent(?:i|lar|dan|ga|ni)?|claude|haiku|sonnet|opus|anthropic|gemini|google|deepseek|openai|chatgpt|gpt(?:[-\s]?\d+)?|llm|provayder(?:i|lar|dan)?|provider|vercel|cloudflare|neondb|prisma)\b/i,
  /\bSI\s+(?:model\w*|provayder\w*|agent\w*|xizmat\w*|tomonidan|orqali|xato\w*)\b/,
  /\b(?:vision\s*model|til\s*modeli|api[_\s-]*key|secret[_\s-]*key|access[_\s-]*key|x-api-key|x-goog-api-key|authorization|bearer\s+[A-Za-z0-9._-]+|typeerror|syntaxerror|referenceerror|aborterror|econnreset|etimedout|enotfound|fetch\s*failed|status\s*code\s*\d{3}|http\s*[45]\d{2}|internal\s*server\s*error)\b/i,
  /(?:sk-ant-|sk-[A-Za-z0-9_-]{12,}|AIza[0-9A-Za-z_-]{16,}|postgres(?:ql)?:\/\/|r2:\/\/)/i,
  /\bat\s+[A-Za-z0-9_.$]+\s*\(/,
]

/**
 * Foydalanuvchiga ko'rsatiladigan xabar va izohlardan ichki model/provayder/AI/kalit/texnik
 * tafsilotlarni hamda kirill yozuvini filtrlab, toza o'zbek lotin zaxira matniga almashtiradi.
 */
export function foydalanuvchiMatniniTozala(matn, zaxira = null) {
  if (typeof matn !== 'string') return zaxira
  const toza = matn.replace(/\s+/g, ' ').trim()
  if (!toza) return zaxira
  if (/^[\[{<]/.test(toza)) return zaxira
  if (/[\u0400-\u04FF]/.test(toza)) return zaxira
  for (const re of TAQIQLANGAN_TEXNIK_IBORALAR) {
    if (re.test(toza)) return zaxira
  }
  return toza.length > 320 ? `${toza.slice(0, 317).trim()}…` : toza
}

function yechimKorilganRangniMosla(natija) {
  if (!natija || !natija.yechimKorildi || natija.rang !== MASALA_RANG.YASHIL) {
    return natija
  }
  return {
    ...natija,
    rang: MASALA_RANG.BINAFSHA,
    maydaXato: 'Tayyor daftar yechimi ochilgani sababli binafsha rangda hisoblandi.',
    tavsif:
      'Yechim va javob to‘g‘ri, biroq tayyor daftar yechimi ko‘rilgani uchun binafsha rang sifatida qayd etildi.',
  }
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
  const sayozYozuv = yechimMatn.length < 12 && !/(?:mol|→|->|=>|\\frac|[A-Z][a-z]?\d)/.test(yechimMatn)
  const yechimBor = Boolean(transkript.yechimBor && yechimMatn.length >= 10 && hisobBelgisiBor && !yechimYoqIbora && !sayozYozuv)
  const singleLetterOnly = (v) => /^[a-fA-F]$/.test(String(v || '').trim())
  const hasHisob = Boolean(transkript.hisobKalit && String(transkript.hisobKalit).trim())
  const hasYakuniy = Boolean(transkript.yakuniyKalit && String(transkript.yakuniyKalit).trim())
  const oqilganNomzod = hasHisob ? transkript.hisobKalit : transkript.yakuniyKalit
  let kalitNatija = kalitSolishtir(oqilganNomzod, savol)
  if (
    !kalitNatija.mos &&
    hasYakuniy &&
    oqilganNomzod !== transkript.yakuniyKalit &&
    !(hasHisob && singleLetterOnly(transkript.yakuniyKalit))
  ) {
    kalitNatija = kalitSolishtir(transkript.yakuniyKalit, savol)
  }
  // Hisob kalit berilgan va XATO bo'lsa, harfJavob bilan YASHIL berishga yo'l qo'ymaymiz
  if (!kalitNatija.mos && !hasHisob && !hasYakuniy && transkript.harfJavob) {
    const harfNatija = kalitSolishtir(transkript.harfJavob, savol)
    if (harfNatija.mos) kalitNatija = harfNatija
  }
  const korsatKalit =
    [transkript.harfJavob, transkript.hisobKalit || transkript.yakuniyKalit]
      .filter((v, idx, arr) => v && String(v).trim() && arr.indexOf(v) === idx)
      .join(' · ') || null
  const yozilganRaqam = Number(transkript.yozilganRaqam) || raqam
  const raqamAlmashgan = Boolean(yozilganRaqam !== raqam)
  const maydaXato = foydalanuvchiMatniniTozala(transkript.maydaXato, null)

  const almashganIzoh = raqamAlmashgan
    ? `Menimcha siz ${yozilganRaqam} va ${raqam}-masalaning raqamini adashtirgansiz — yechimingiz aynan ${raqam}-masalaga mos. `
    : ''

  if (kalitNatija.mos && yechimBor && transkript.mantiqTogri === false) {
    return {
      raqam,
      haqiqiyRaqam: raqam,
      rang: MASALA_RANG.SARIQ,
      oqilganYechim: yechimMatn,
      oqilganKalit: korsatKalit,
      raqamAlmashgan,
      maydaXato: maydaXato || 'Javob mos bo‘lsa-da, yechim qadamlarida kimyoviy xato aniqlandi.',
      tavsif: `${almashganIzoh}${maydaXato || 'Yakuniy son to‘g‘ri bo‘lgani bilan yechim mantiqida xatolik bor — qadamlarni qayta ko‘ring.'}`,
    }
  }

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

  if (kalitNatija.sabab === 'birlik_yoq') {
    return {
      raqam,
      haqiqiyRaqam: raqam,
      rang: MASALA_RANG.SARIQ,
      oqilganYechim: yechimMatn || null,
      oqilganKalit: korsatKalit,
      raqamAlmashgan,
      maydaXato: 'O‘lchov birligi yozilmagan.',
      tavsif: `${almashganIzoh}Son topilgan, lekin kimyoviy o‘lchov birligini (${savol.birlik || 'masalan g, L, mol'}) aniq yozib qo‘ying.`,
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
    const effektRang =
      n.yechimKorildi && n.rang === MASALA_RANG.YASHIL ? MASALA_RANG.BINAFSHA : n.rang
    if (effektRang === MASALA_RANG.YASHIL) sanoq.yashilSoni += 1
    else if (effektRang === MASALA_RANG.BINAFSHA) sanoq.binafshaSoni += 1
    else if (effektRang === MASALA_RANG.KULRANG) sanoq.kulrangSoni += 1
    else if (effektRang === MASALA_RANG.SARIQ) sanoq.sariqSoni += 1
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
    const savol = savolByRaqam.get(targetRaqam)
    const nomzodBah = bittaMasalaniBahola(tr, savol)
    const nomzodUstunlik = RANG_USTUNLIGI[nomzodBah.rang] || 1
    // Agar bir necha betda bir xil masala yozilsa, eng yaxshi rang / to'g'ri yechimni olamiz
    const avval = yangiMap.get(targetRaqam)
    if (!avval) {
      yangiMap.set(targetRaqam, { tr, bah: nomzodBah, ustunlik: nomzodUstunlik })
      continue
    }
    const trLen = String(tr.yechimQadamlari || '').trim().length
    const avvalLen = String(avval.tr?.yechimQadamlari || '').trim().length
    const yaxshiroq =
      nomzodUstunlik > avval.ustunlik ||
      (nomzodUstunlik === avval.ustunlik && Boolean(tr.yechimBor) && !avval.tr?.yechimBor) ||
      (nomzodUstunlik === avval.ustunlik && Boolean(tr.yechimBor) === Boolean(avval.tr?.yechimBor) && trLen > avvalLen)
    if (yaxshiroq) {
      yangiMap.set(targetRaqam, { tr, bah: nomzodBah, ustunlik: nomzodUstunlik })
    }
  }

  return savollar
    .slice()
    .sort((a, b) => Number(a.raqam) - Number(b.raqam))
    .map((savol) => {
      const r = Number(savol.raqam)
      const eski = oldingiMap.get(r)
      const yangiEntry = yangiMap.get(r)
      const yangiTr = yangiEntry?.tr || null

      // Oldin to'liq yashil bo'lgan masala (yechimi ko'rilmagan bo'lsa) keyingi xira yuklashda pasayib ketmaydi
      if (eski?.rang === MASALA_RANG.YASHIL && !eski?.yechimKorildi) {
        if (yangiEntry) {
          if (yangiEntry.bah.rang === MASALA_RANG.YASHIL) return { ...yangiEntry.bah, yechimKorildi: false }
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
          yechimKorildi: false,
        }
      }

      if (yangiEntry && (yangiEntry.bah.rang !== MASALA_RANG.QIZIL || !eski || eski.rang === MASALA_RANG.QIZIL)) {
        return yechimKorilganRangniMosla({
          ...yangiEntry.bah,
          yechimKorildi: Boolean(eski?.yechimKorildi),
        })
      }
      if (eski && eski.rang !== MASALA_RANG.QIZIL) {
        return yechimKorilganRangniMosla({
          raqam: r,
          haqiqiyRaqam: eski.haqiqiyRaqam ?? r,
          rang: eski.rang,
          oqilganYechim: eski.oqilganYechim ?? null,
          oqilganKalit: eski.oqilganKalit ?? null,
          raqamAlmashgan: Boolean(eski.raqamAlmashgan),
          maydaXato: eski.maydaXato ?? null,
          tavsif: eski.tavsif ?? null,
          yechimKorildi: Boolean(eski.yechimKorildi),
        })
      }
      return { ...bittaMasalaniBahola(null, savol), yechimKorildi: Boolean(eski?.yechimKorildi) }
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

function latexQochishlarniTikla(qiymat) {
  if (typeof qiymat === 'string') {
    return qiymat.replace(/\x0crac\{/g, '\\frac{')
  }
  if (Array.isArray(qiymat)) return qiymat.map(latexQochishlarniTikla)
  if (qiymat && typeof qiymat === 'object') {
    const out = {}
    for (const [k, v] of Object.entries(qiymat)) out[k] = latexQochishlarniTikla(v)
    return out
  }
  return qiymat
}

export function birinchiJsonObyektniAjrat(xomMatn) {
  const matn = String(xomMatn || '').trim()
  if (!matn) return null
  const tozalangan = matn.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim()
  const start = tozalangan.indexOf('{')
  if (start < 0) return null

  let chuqurlik = 0
  let satrIchida = false
  let qochish = false
  let end = -1
  for (let i = start; i < tozalangan.length; i += 1) {
    const ch = tozalangan[i]
    if (satrIchida) {
      if (qochish) {
        qochish = false
      } else if (ch === '\\') {
        qochish = true
      } else if (ch === '"') {
        satrIchida = false
      }
      continue
    }
    if (ch === '"') {
      satrIchida = true
    } else if (ch === '{') {
      chuqurlik += 1
    } else if (ch === '}') {
      chuqurlik -= 1
      if (chuqurlik === 0) {
        end = i
        break
      }
    }
  }

  const kesim = end >= start ? tozalangan.slice(start, end + 1) : tozalangan.slice(start)
  try {
    return latexQochishlarniTikla(JSON.parse(kesim))
  } catch {
    // LaTeX \ce{...}, \frac{...}, \times kabi yolg'iz teskari chiziqlarni tuzatib qayta urinamiz
    const tuzatilgan = kesim
      .replace(/\\f(?=rac\b)/g, '\\\\f')
      .replace(/\\t(?=imes\b|ext\b|o\b)/g, '\\\\t')
      .replace(/\\r(?=ightarrow\b)/g, '\\\\r')
      .replace(/\\(?!["\\/bfnrtu])/g, '\\\\')
    try {
      return latexQochishlarniTikla(JSON.parse(tuzatilgan))
    } catch {
      return null
    }
  }
}

async function claudeHaikuBittaBet({ rasm, prompt, apiKey, modellar, deadlineMs, diagnostika = [] }) {
  const content = [
    { type: 'image', source: { type: 'base64', media_type: rasm.mimeType, data: rasm.base64 } },
    { type: 'text', text: prompt },
  ]

  for (const model of modellar) {
    const fikrlashniOchir = /haiku-5|sonnet-4-5|sonnet-5|opus-4-5|opus-5/i.test(model)
    for (let urinish = 0; urinish < 2; urinish += 1) {
      const qolgan = deadlineMs - Date.now()
      if (qolgan < 2500) {
        diagnostika.push(`Anthropic (${model}): vaqt chegarasi tugadi`)
        return null
      }
      const controller = new AbortController()
      const timer = setTimeout(() => controller.abort(), Math.min(20000, qolgan))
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
            ...(fikrlashniOchir ? { thinking: { type: 'disabled' } } : {}),
            messages: [{ role: 'user', content }],
          }),
        })
        if (!res.ok) {
          diagnostika.push(`Anthropic (${model}): HTTP ${res.status}`)
          const qaytaUrinsaBoladimi = [429, 500, 502, 503, 529].includes(res.status)
          if (qaytaUrinsaBoladimi && urinish === 0) {
            await new Promise((r) => setTimeout(r, 1200))
            continue
          }
          break
        }
        const data = await res.json().catch(() => null)
        const text = (Array.isArray(data?.content) ? data.content : [])
          .filter((c) => c?.type === 'text' && typeof c.text === 'string')
          .map((c) => c.text)
          .join('\n')
        const parsed = birinchiJsonObyektniAjrat(text)
        if (!parsed) {
          diagnostika.push(`Anthropic (${model}): JSON javob ajratilmadi`)
          break
        }
        return { model, parsed }
      } catch (err) {
        diagnostika.push(`Anthropic (${model}): ${err?.name === 'AbortError' ? 'taymaut' : 'ulanish uzildi'}`)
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

async function claudeHaikuChaqir({ rasmlar = [], prompt, deadlineMs = Date.now() + 50000, diagnostika = [] }) {
  const apiKey = String(process.env.ANTHROPIC_API_KEY || '').trim()
  if (!apiKey || rasmlar.length === 0 || deadlineMs - Date.now() < 2500) return null
  const modellar = [
    process.env.ANTHROPIC_HAIKU_MODEL,
    'claude-haiku-5-5',
    'claude-haiku-4-5-20251001',
  ].filter((m, idx, arr) => m && arr.indexOf(m) === idx)

  // Har bir daftar betini parallel ravishda tekshiramiz — tezlik va aniqlik keskin oshadi
  const betNatijalar = await Promise.all(
    rasmlar.map((rasm) => claudeHaikuBittaBet({ rasm, prompt, apiKey, modellar, deadlineMs, diagnostika })),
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

    if (sifat !== 'yaroqli' || betMasalalari.length === 0) {
      radEtilganBetlar.push({
        bet: i + 1,
        sifat: sifat !== 'yaroqli' ? sifat : 'bosh_bet',
        sabab:
          foydalanuvchiMatniniTozala(bn.parsed.radSababi, null) ||
          (sifat === 'xira'
            ? 'Rasm juda xira yoki qorong‘i — yorug‘roq joyda tiniq rasmga oling.'
            : sifat === 'boshqa_fan'
              ? 'Rasmda kimyo masalalari ko‘rinmadi.'
              : 'Ushbu sahifada o‘qish mumkin bo‘lgan masala yechimlari topilmadi.'),
      })
      continue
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

async function geminiVisionChaqir({ rasmlar = [], prompt, deadlineMs = Date.now() + 50000, diagnostika = [] }) {
  const keys = [process.env.GEMINI_API_KEY, process.env.GEMINI_API_KEY_2].filter(Boolean)
  if (keys.length === 0 || deadlineMs - Date.now() < 2500) return null
  const models = [
    process.env.GEMINI_MASALA_MODEL,
    'gemini-3-flash-preview',
    'gemini-3.1-flash-lite',
    'gemini-flash-latest',
  ].filter((m, idx, arr) => m && arr.indexOf(m) === idx)

  const parts = [{ text: prompt }]
  for (const r of rasmlar) {
    parts.push({ inline_data: { mime_type: r.mimeType, data: r.base64 } })
  }

  for (const model of models) {
    // Pro bo'lmagan barcha modellar (jumladan gemini-4-hydrogen va flash) thinkingBudget: 0 bilan tez ishlaydi
    const tezFikrlashsiz = !/pro/i.test(model)
    for (const apiKey of keys) {
      for (let urinish = 0; urinish < 2; urinish += 1) {
        const qolgan = deadlineMs - Date.now()
        if (qolgan < 2500) {
          diagnostika.push(`Gemini (${model}): vaqt chegarasi tugadi`)
          return null
        }
        const controller = new AbortController()
        const timer = setTimeout(() => controller.abort(), Math.min(18000, qolgan))
        const generationConfig = {
          temperature: 0.1,
          maxOutputTokens: 16384,
          responseMimeType: 'application/json',
          ...(tezFikrlashsiz ? { thinkingConfig: { thinkingBudget: 0 } } : {}),
        }
        try {
          const res = await fetch(
            `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
            {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'x-goog-api-key': apiKey,
              },
              signal: controller.signal,
              body: JSON.stringify({
                contents: [{ parts }],
                generationConfig,
              }),
            },
          )
          if (!res.ok) {
            diagnostika.push(`Gemini (${model}): HTTP ${res.status}`)
            if ([429, 500, 502, 503].includes(res.status) && urinish === 0) {
              await new Promise((r) => setTimeout(r, 1200))
              continue
            }
            break
          }
          const data = await res.json().catch(() => null)
          const candParts = data?.candidates?.[0]?.content?.parts || []
          const text = candParts
            .filter((p) => p?.text && !p.thought)
            .map((p) => p.text)
            .join('')
          const parsed = birinchiJsonObyektniAjrat(text)
          if (!parsed) {
            diagnostika.push(`Gemini (${model}): JSON javob ajratilmadi`)
            break
          }
          return { provayder: 'gemini', model, parsed }
        } catch (err) {
          diagnostika.push(`Gemini (${model}): ${err?.name === 'AbortError' ? 'taymaut' : 'ulanish uzildi'}`)
          break
        } finally {
          clearTimeout(timer)
        }
      }
    }
  }
  return null
}

async function deepSeekMantiqTekshir({
  masalalar = [],
  savollar = [],
  uslubYoriqnomasi = '',
  deadlineMs = Date.now() + 50000,
}) {
  const apiKey = String(process.env.DEEPSEEK_API_KEY || '').trim()
  if (!apiKey || masalalar.length === 0 || deadlineMs - Date.now() < 2500) return null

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
        shartMatn: s?.shartMatn ? String(s.shartMatn).slice(0, 350) : null,
        togriKalit: s?.togriKalit || null,
        oquvchiYechim: m.yechimQadamlari,
        oquvchiJavob: m.yakuniyKalit,
        ustozEtaloni: s?.daftarYechimMatn ? String(s.daftarYechimMatn).slice(0, 350) : null,
      }
    }),
  )}
Format: {"izohlar": [{"raqam": 1, "mantiqTogri": true, "maydaXato": "qisqa o'zbekcha izoh"}]}`

  const qolgan = deadlineMs - Date.now()
  if (qolgan < 2500) return null
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), Math.min(12000, qolgan))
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
    return birinchiJsonObyektniAjrat(text)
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

  const rootSifat = String(parsed.rasmSifati || 'yaroqli').toLowerCase()
  const rootRadSababi = foydalanuvchiMatniniTozala(parsed.radSababi, null)
  if (rootSifat !== 'yaroqli') {
    return {
      ok: false,
      xatoTuri: 'notogri_rasm',
      xato:
        rootRadSababi ||
        (rootSifat === 'xira'
          ? 'Rasm juda xira yoki qorong‘i — yorug‘roq joyda tiniq rasmga oling.'
          : rootSifat === 'boshqa_fan'
            ? 'Rasmda kimyo masalalari ko‘rinmadi.'
            : 'Yuklangan rasm yaroqsiz — aniqroq daftar rasmini yuklang.'),
    }
  }

  const transkriptlar = Array.isArray(parsed.masalalar) ? parsed.masalalar : []
  const radEtilganBetlar = (Array.isArray(parsed.radEtilganBetlar) ? parsed.radEtilganBetlar : []).map((r, idx) => ({
    ...r,
    bet: Number(r?.bet) || idx + 1,
    sabab: foydalanuvchiMatniniTozala(
      r?.sabab,
      'Ushbu sahifada o‘qish mumkin bo‘lgan masala yechimlari topilmadi.',
    ),
  }))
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
        xato:
          foydalanuvchiMatniniTozala(radEtilganBetlar[0].sabab, null) ||
          'Rasmda kimyo daftari yechimlari ko‘rinmadi — faqat masala yechilgan daftarni yuklang.',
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
  deadlineMs: berilganDeadlineMs = null,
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

  const deadlineMs =
    Number.isFinite(berilganDeadlineMs) && berilganDeadlineMs > Date.now()
      ? berilganDeadlineMs
      : Date.now() + 42_000
  const prompt = koChirishPromptiniTuz(savollar, {
    uslubYoriqnomasi: toplam?.uslubYoriqnomasi || '',
    usulVaqtKodlari: toplam?.usulVaqtKodlari || [],
  })
  const normProvayder = afzalProvayder === 'claude' ? 'anthropic' : afzalProvayder
  const diagnostika = []
  if (!process.env.ANTHROPIC_API_KEY && !process.env.GEMINI_API_KEY && !process.env.GEMINI_API_KEY_2) {
    diagnostika.push('Tekshiruvchi provayder API kalitlari sozlanmagan')
  }
  let visionNat = null

  if (normProvayder === 'anthropic') {
    visionNat = qatIyProvayder
      ? await claudeHaikuChaqir({ rasmlar: b64Rasmlar, prompt, deadlineMs, diagnostika })
      : (await claudeHaikuChaqir({ rasmlar: b64Rasmlar, prompt, deadlineMs, diagnostika })) ||
        (await geminiVisionChaqir({ rasmlar: b64Rasmlar, prompt, deadlineMs, diagnostika }))
  } else if (normProvayder === 'gemini') {
    visionNat = qatIyProvayder
      ? await geminiVisionChaqir({ rasmlar: b64Rasmlar, prompt, deadlineMs, diagnostika })
      : (await geminiVisionChaqir({ rasmlar: b64Rasmlar, prompt, deadlineMs, diagnostika })) ||
        (await claudeHaikuChaqir({ rasmlar: b64Rasmlar, prompt, deadlineMs, diagnostika }))
  } else {
    visionNat =
      (await claudeHaikuChaqir({ rasmlar: b64Rasmlar, prompt, deadlineMs, diagnostika })) ||
      (await geminiVisionChaqir({ rasmlar: b64Rasmlar, prompt, deadlineMs, diagnostika }))
  }

  // Agar ko'p sahifali yuklashda Haiku ayrim betlarda uzilib qolgan bo'lsa (xatoBetlar), faqat o'sha betlarni Gemini orqali tiklaymiz
  if (
    !qatIyProvayder &&
    visionNat?.provayder === 'anthropic' &&
    Array.isArray(visionNat.parsed?.xatoBetlar) &&
    visionNat.parsed.xatoBetlar.length > 0
  ) {
    const xatoIndekslar = visionNat.parsed.xatoBetlar
      .map((betRaqam) => Number(betRaqam) - 1)
      .filter((idx) => idx >= 0 && idx < b64Rasmlar.length)
    if (xatoIndekslar.length > 0) {
      const zaxiraRasmlar = xatoIndekslar.map((idx) => b64Rasmlar[idx])
      const gmTiklash = await geminiVisionChaqir({
        rasmlar: zaxiraRasmlar,
        prompt,
        deadlineMs,
        diagnostika,
      })
      if (gmTiklash?.parsed && String(gmTiklash.parsed.rasmSifati || 'yaroqli').toLowerCase() === 'yaroqli') {
        const gmMasalalar = Array.isArray(gmTiklash.parsed.masalalar) ? gmTiklash.parsed.masalalar : []
        if (gmMasalalar.length > 0) {
          visionNat.parsed.masalalar = [...(visionNat.parsed.masalalar || []), ...gmMasalalar]
          const qabulSet = new Set([...(visionNat.parsed.qabulQilinganBetIndekslari || []), ...xatoIndekslar])
          visionNat.parsed.qabulQilinganBetIndekslari = [...qabulSet].sort((a, b) => a - b)
          visionNat.parsed.xatoBetlar = []
        }
      }
    }
  }

  const xulosa = masalaRasmTekshiruvXulosasi({
    parsed: visionNat?.parsed,
    savollar,
    betlarSoni: rasmlar.length,
  })
  if (!xulosa.ok) {
    const unikalDiag = [...new Set(diagnostika)].slice(0, 5).join(' | ')
    return {
      ok: false,
      xatoTuri: xulosa.xatoTuri,
      xato: xulosa.xato,
      texnikSabab:
        xulosa.xatoTuri === 'tarmoq'
          ? unikalDiag || 'Tekshiruvchi provayderdan yaroqli javob olinmadi'
          : null,
    }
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
        deadlineMs,
      })
    : null
  if (Array.isArray(dsNat?.izohlar)) {
    const izohMap = new Map(dsNat.izohlar.map((x) => [Number(x.raqam), x]))
    for (const tr of transkriptlar) {
      const top = izohMap.get(Number(tr.mosRaqam || tr.yozilganRaqam))
      if (top) {
        if (typeof top.mantiqTogri === 'boolean') tr.mantiqTogri = top.mantiqTogri
        const tozaIzoh = foydalanuvchiMatniniTozala(top.maydaXato, null)
        if (tozaIzoh && !tr.maydaXato) tr.maydaXato = tozaIzoh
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

