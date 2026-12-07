// lib/kimyo-matn-format.js
// Oddiy kimyoviy va matematik ifodalarni ("V = m / M", "CO2", "Fe2+", "SO4^2-", "CH2=CH2", "N2 + 3H2 <=> 2NH3")
// KaTeX / mhchem ($...$) ko'rinishiga xavfsiz aylantiruvchi yordamchi.

const BIRLIK_PATTERN = '(?:mol\\/l|mmol\\/l|g\\/mol|g\\/ml|g\\/l|kJ\\/mol|J\\/mol|kg|ml|mg|mmol|kmol|mol|mm|sm|cm|kPa|MPa|atm|kJ|Pa|pH|pOH|°C|L|l|g|K|M|%)'

const KATEX_SUP_SUB = {
  '⁰': '0', '¹': '1', '²': '2', '³': '3', '⁴': '4', '⁵': '5', '⁶': '6', '⁷': '7', '⁸': '8', '⁹': '9',
  '⁺': '+', '⁻': '-',
  '₀': '0', '₁': '1', '₂': '2', '₃': '3', '₄': '4', '₅': '5', '₆': '6', '₇': '7', '₈': '8', '₉': '9',
}

const KIMYO_ELEMENT_SET = new Set([
  'H','He','Li','Be','B','C','N','O','F','Ne','Na','Mg','Al','Si','P','S','Cl','Ar',
  'K','Ca','Sc','Ti','V','Cr','Mn','Fe','Co','Ni','Cu','Zn','Ga','Ge','As','Se','Br','Kr',
  'Rb','Sr','Y','Zr','Nb','Mo','Tc','Ru','Rh','Pd','Ag','Cd','In','Sn','Sb','Te','I','Xe',
  'Cs','Ba','La','Ce','Pr','Nd','Pm','Sm','Eu','Gd','Tb','Dy','Ho','Er','Tm','Yb','Lu',
  'Hf','Ta','W','Re','Os','Ir','Pt','Au','Hg','Tl','Pb','Bi','Po','At','Rn',
  'Fr','Ra','Ac','Th','Pa','U','Np','Pu','Am','Cm','Bk','Cf','Es','Fm','Md','No','Lr',
])

const KOP_ATOMLI_BIR_ZARYAD_ION = new Set([
  'NH4', 'H3O', 'NO3', 'NO2', 'MnO4', 'ClO4', 'ClO3', 'ClO2', 'ClO',
  'HCO3', 'HSO4', 'HSO3', 'H2PO4', 'CH3COO', 'AlO2', 'SCN', 'CN', 'OH',
])

const KOP_ATOMLI_KOCH_ZARYAD_RE =
  /^(Fe\(CN\)6|Cr2O7|CrO4|S2O3|C2O4|SiO3|HPO4|SO4|SO3|CO3|PO4|AsO4|BO3|MoO4|MnO4)(\d)([+-])$/

const MASHHUR_IZOTOP_RE =
  /^(?:2H|3H|4He|6Li|7Li|10B|11B|12C|13C|14C|14N|15N|16O|17O|18O|19F|23Na|24Mg|31P|32P|35S|35Cl|37Cl|39K|40K|40Ca|56Fe|60Co|63Cu|65Cu|79Br|81Br|90Sr|127I|131I|137Cs|226Ra|235U|238U|239Pu)$/

function unicodeKimyoNorm(s) {
  return s.replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻₀₁₂₃₄₅₆₇₈₉]/g, (ch) => KATEX_SUP_SUB[ch] || ch)
}

function ionTokenCeGa(token) {
  let raw = String(token || '')
  // Unicode pastki indekslar bilan yuqori zaryadlarni alohida ushlab qolamiz (O₂⁻ vs O²⁻, NH₄⁺, SO₄²⁻)
  raw = raw.replace(/([₀₁₂₃₄₅₆₇₈₉]+)/g, (m) => unicodeKimyoNorm(m))
  raw = raw.replace(/([⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻]+)/g, (m) => `^{${unicodeKimyoNorm(m)}}`)
  raw = raw.replace(/\^\{([^}]+)\}/g, '^$1')

  if (raw.includes('^')) {
    return raw.replace(/_/g, '').replace(/\^([+-]?\d*[+-]?)/, '^{$1}')
  }

  const m = raw.replace(/_/g, '').match(/^([A-Za-z0-9()]+?)(\d*)([+-])$/)
  if (!m) return raw
  const [, head, numStr, sign] = m
  const fullHead = `${head}${numStr}`

  const mGlued = `${fullHead}${sign}`.match(KOP_ATOMLI_KOCH_ZARYAD_RE)
  if (mGlued) {
    return `${mGlued[1]}^{${mGlued[2]}${mGlued[3]}}`
  }
  if (KOP_ATOMLI_BIR_ZARYAD_ION.has(fullHead)) {
    return `${fullHead}${sign}`
  }
  if (head === 'O' && numStr === '2' && sign === '-') {
    return `O2-`
  }
  if (numStr) {
    return `${head}^{${numStr}${sign}}`
  }
  return `${head}^{${sign}}`
}

const ION_BIR_HARFLI_BIR_ZARYAD = new Set(['H', 'K', 'F', 'I'])

function ionElementlariHaqiqiymi(token) {
  const s = unicodeKimyoNorm(String(token || ''))
  if (/^[A-Z](?:\^\{?[+-]\}?|[+-])$/.test(s) && !ION_BIR_HARFLI_BIR_ZARYAD.has(s[0])) {
    return false
  }
  const toza = s
    .replace(/\^\{?[+-]?\d*[+-]?\}?$/, '')
    .replace(/[+-]\d*$/, '')
    .replace(/\d+|[()_]/g, '')
  if (!toza) return false
  let pos = 0
  let soni = 0
  while (pos < toza.length) {
    const em = toza.slice(pos).match(/^([A-Z][a-z]?)/)
    if (!em || !KIMYO_ELEMENT_SET.has(em[1])) return false
    pos += em[1].length
    soni += 1
  }
  return soni > 0 && pos === toza.length
}

function reaksiyaQisminiNorm(qism) {
  return String(qism || '').replace(
    /(^|(?<=[\s+]))(\d+\s*)?((?:[A-Z][a-z]?\d*|\([A-Za-z0-9()^+-]+\)\d*)+(?:\^\{?[+-]?\d*[+-]?\}?|[+-])?)(?=$|\s|\+)/g,
    (full, bosh, koef, term) => {
      if (!koef && full === '+') return full
      const trimTerm = term.trim()
      const kPrefix = koef || ''
      if ((/\^|[+-]$/.test(trimTerm)) && ionElementlariHaqiqiymi(trimTerm)) {
        return `${bosh}${kPrefix}${ionTokenCeGa(trimTerm)}`
      }
      return `${bosh}${kPrefix}${trimTerm}`
    },
  )
}

function raqamsizBirikmaMi(m) {
  if (!m || m.length < 2 || /^(?:pH|pOH|kPa|MPa|atm|PhD|kJ|mol|mmol|kmol|mL|mg|kg)$/i.test(m)) return false
  // Kamida 2 ta kimyo elementi bo'lishi va hech bo'lmasa bitta kichik harf (NaCl, HCl, NaOH, KOH, CaO) bo'lishi shart
  if (!/[a-z]/.test(m)) return false
  let pos = 0
  let qism = 0
  while (pos < m.length) {
    const em = m.slice(pos).match(/^([A-Z][a-z]?)/)
    if (!em || !KIMYO_ELEMENT_SET.has(em[1])) return false
    pos += em[1].length
    qism += 1
  }
  return qism >= 2 && pos === m.length
}

function kimyoIchiniTayyorla(ifoda) {
  let s = ifoda
    .replace(/Δ/g, '\\Delta ')
    .replace(
      new RegExp(`(-?\\d+(?:\\.\\d+)?|[A-Za-z}])\\s+(${BIRLIK_PATTERN})(?=\\s*$|\\s*[.,;:)✓*])`, 'g'),
      '$1\\,\\text{$2}',
    )
    // Formula ichidagi kimyoviy birikmalarni va ionlarni \ce{...} ga o'raymiz
    .replace(
      /(\([A-Za-z0-9()^+\-]+\)(?:\d+)?(?:[A-Za-z0-9^+\-]+)*|(?:[A-Z][a-z]?(?:\d+)?){2,}(?:\^?\{?[+-]?\d*[+-]?\}?)?|[A-Z][a-z]?\d*(?:\^\{?[+-]?\d*[+-]?\}?|[1-9][+-]))/g,
      (m) => {
        if (/^(?:L|M|V|P|T|R|C|K|N|Q|E|U|I|X|Y|Z|H|pH|pOH|kJ|mol|text|Delta)$/.test(m)) return m
        if (/\d/.test(m) || /[+-]$|\^\{/.test(m) || raqamsizBirikmaMi(m) || (/[A-Z].*[A-Z]/.test(m) && /\(/.test(m))) {
          return `\\ce{${m}}`
        }
        return m
      },
    )

  // \text{kJ/mol} kabi birlik ichidagi "/" ni kasrga aylantirmasdan qismlarga ajratamiz
  s = s
    .split(/(\\text\{[^{}]+\})/g)
    .map((q) => {
      if (!q || q.startsWith('\\text{')) return q
      return q.replace(
        /(\\ce\{[^{}]+\}|[A-Za-z0-9_().]+)\s*\/\s*(\\ce\{[^{}]+\}|[A-Za-z0-9_().]+)/g,
        (_, a, b) => `\\frac{${a.trim()}}{${b.trim()}}`,
      )
    })
    .join('')

  return s
    .replace(/×|\*/g, ' \\times ')
    .replace(/·/g, ' \\cdot ')
    .replace(/10\^(-?\d+)/g, '10^{$1}')
}

/**
 * Matndagi allaqachon $...$ / $$...$$ ichida bo'lmagan tenglama, ion, izotop va kimyoviy formulalarni
 * KaTeX / mhchem ($...$) formatiga keltiradi.
 */
export function kimyoMatnniLatexga(matn = '') {
  const kirish = String(matn ?? '')
  if (!kirish.trim()) return ''

  const bolaklar = kirish.split(/(\$\$[\s\S]*?\$\$|\$[^$\n]+?\$)/g)

  return bolaklar
    .map((qism) => {
      if (!qism) return ''
      if (qism.startsWith('$')) return qism

      let natija = qism

      // 1. Kimyoviy reaksiya tenglamalari (strelkali <=>, ⇌, ->, => hamda '=' bilan: 2H2 + O2 = 2H2O)
      const kimyoTerm = '(?:(?:\\d+\\s*)?(?:[A-Z][a-z]?\\d*|\\([A-Za-z0-9()^+-]+\\)\\d*)+(?:\\^\\{?[+-]?\\d*[+-]?\\}?|[+-])?)'
      const reaksiyaQolip = new RegExp(
        `((?:${kimyoTerm}(?:\\s*\\+\\s*)?)+)\\s*(<=>|<->|⇌|->|=>|→|⟶)\\s*((?:${kimyoTerm}(?:\\s*\\+\\s*)?)+)`,
        'g',
      )
      natija = natija.replace(reaksiyaQolip, (_, chap, strelka, ong) => {
        const mhStrelka = strelka === '⇌' ? '<=>' : strelka
        return `$\\ce{${reaksiyaQisminiNorm(chap).trim()} ${mhStrelka} ${reaksiyaQisminiNorm(ong).trim()}}$`
      })

      // 1a. "=" belgili kimyoviy reaksiya tenglamalari ("2H2 + O2 = 2H2O", "CaCO3 = CaO + CO2")
      const qism1a = natija.split(/(\$[^$\n]+?\$)/g)
      natija = qism1a
        .map((b) => {
          if (!b || b.startsWith('$')) return b
          const tengKimyoTerm = '(?:(?:\\d+\\s*)?(?:[A-Z][a-z]?\\d*|\\([A-Za-z0-9()^+-]+\\)\\d*)+(?:\\^\\{?[+-]?\\d*[+-]?\\}?|[+-])?)'
          const tengRe = new RegExp(
            `((?:${tengKimyoTerm}\\s*\\+\\s*)+${tengKimyoTerm}|[A-Z][a-z]?\\d+(?:[A-Z][a-z]?\\d*)+)\\s*=\\s*((?:${tengKimyoTerm}(?:\\s*\\+\\s*)?)+)`,
            'g',
          )
          return b.replace(tengRe, (full, chap, ong) => {
            if (!/\+/.test(chap) && !/\+/.test(ong)) return full
            return `$\\ce{${reaksiyaQisminiNorm(chap).trim()} = ${reaksiyaQisminiNorm(ong).trim()}}$`
          })
        })
        .join('')

      // 1b. Organik tuzilma / bog'li formulalar (CH2=CH2, CH≡CH, CH3-CH2-OH) tenglama bilan adashmasligi uchun
      const qism1b = natija.split(/(\$[^$\n]+?\$)/g)
      natija = qism1b
        .map((b) => {
          if (!b || b.startsWith('$')) return b
          return b.replace(
            /\b((?:[A-Z][a-z]?\d*)+(?:\([A-Za-z0-9]+\)\d*)?(?:(?:=|≡|-)(?:[A-Z][a-z]?\d*|\([A-Za-z0-9]+\)\d*)+)+)\b/g,
            (m) => {
              // Odatdagi so'z-defis birikmalar (A-B emas, haqiqiy uglevodorod/kimyo formula) ni ajratamiz
              if (!/\d|=|≡/.test(m) && !/(?:CH|NH|OH|CO|SH)/.test(m)) return m
              return `$\\ce{${m}}$`
            },
          )
        })
        .join('')

      // 2. Matematik / fizik / stexiometrik tenglamalar: "V = m / M", "pH = 7", "ΔH = -180 kJ/mol", "n(CO2) = 1.43 mol"
      const token = '(?:[A-Za-zА-Яа-яωρνΔ][A-Za-z0-9_()^+-]*|[+-]?\\d+(?:[.,]\\d+)?)'
      const op = '(?:\\s*(?:=|\\/|×|·|\\*|\\+|-)\\s*)'
      const tenglamaQolip = new RegExp(
        `(${token}(?:\\([A-Za-z0-9+\\-]+\\))?\\s*=\\s*${token}(?:${op}${token})*(?:\\s+${BIRLIK_PATTERN})?)`,
        'g',
      )

      const qism2 = natija.split(/(\$[^$\n]+?\$)/g)
      natija = qism2
        .map((b) => {
          if (!b || b.startsWith('$')) return b
          return b.replace(tenglamaQolip, (full) => {
            if (full.includes('$') || full.includes('\\ce{')) return full
            const latex = kimyoIchiniTayyorla(full.trim().replace(/,/g, '.'))
            return `$${latex}$`
          })
        })
        .join('')

      // 3. Qolgan kasrlar, ionlar, izotoplar va yakka kimyoviy formulalar
      const qisqaBolak = natija.split(/(\$[^$\n]+?\$)/g)
      natija = qisqaBolak
        .map((b) => {
          if (!b || b.startsWith('$')) return b
          return b
            // Kasrlar: "m / M", "22.4 / 44" ("3/3 urinish" va "10 g/mol" ga tegmaymiz)
            .replace(
              /\b([A-Za-z]\([A-Za-z0-9]+\)|[A-Za-z]{1,2}|[0-9]+(?:[.,][0-9]+)?)\s+\/\s+([A-Za-z]\([A-Za-z0-9]+\)|[A-Za-z]{1,2}|[0-9]+(?:[.,][0-9]+)?)\b/g,
              (_, a, c) => `$\\frac{${a}}{${c}}$`,
            )
            // Ionlar (Fe2+, Fe^{3+}, SO4^2-, NH4+, NO3-, MnO4-, O2- vs O^{2-}, O₂⁻ vs O²⁻)
            .replace(
              /(?:^|(?<=[\s(,*\n]))((?:[A-Z][a-z]?(?:_?\d+)?|[₀₁₂₃₄₅₆₇₈₉]+|\([A-Za-z0-9₀₁₂₃₄₅₆₇₈₉]+\)(?:_?\d+)?)+(?:\^\{?[+-]?\d*[+-]?\}?|[⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻]+|\d*[+-]))(?=$|[\s.,;:)!?*])/g,
              (full, m) => {
                if (!ionElementlariHaqiqiymi(m)) return full
                const ceBody = ionTokenCeGa(m)
                return `$\\ce{${ceBody}}$`
              },
            )
            // Izotoplar: ^14C, ^{235}U, yoki faqat aniq mashhur izotoplar (14C, 235U, 13C, 15N...) — "10L", "100Pa", "300K", "4Na" ga aslo tegmaydi!
            .replace(
              /(?:^|(?<=[\s(,*\n]))(?:\^\{?(\d{1,3})\}?([A-Z][a-z]?)|(\d{1,3}[A-Z][a-z]?))(?=$|[\s.,;:)!?*])/g,
              (full, supMass, supEl, bareIso) => {
                if (supMass && supEl && KIMYO_ELEMENT_SET.has(supEl)) {
                  return `$\\ce{^{${supMass}}${supEl}}$`
                }
                if (bareIso && MASHHUR_IZOTOP_RE.test(bareIso)) {
                  const mIso = bareIso.match(/^(\d+)([A-Z][a-z]?)$/)
                  if (mIso) return `$\\ce{^{${mIso[1]}}${mIso[2]}}$`
                }
                return full
              },
            )
            // Yakka kimyoviy formulalar va kristallogidratlar: CO2, H2SO4, Ca(OH)2, CuSO4·5H2O, CuSO4*5H2O
            .replace(
              /(?:^|(?<=[\s(,*\n]))((?:(?:[A-Z][a-z]?\d*|\([A-Za-z0-9]+\)\d*){2,}|[A-Z][a-z]?\d+)(?:[·*•]\d*(?:[A-Z][a-z]?\d*|\([A-Za-z0-9]+\)\d*)+)*)(?=$|[\s.,;:)!?*])/g,
              (m) => {
                if (m.includes('$') || /^(?:pH|pOH|kPa|MPa|atm|PhD|kJ|mol|mmol|kmol|mL|mg|kg)$/.test(m)) return m
                if (/\d/.test(m) || /\(/.test(m) || raqamsizBirikmaMi(m)) {
                  return `$\\ce{${m}}$`
                }
                return m
              },
            )
            // Yakka darajalar: 10^23, 10^-3, 10²²
            .replace(/\b(\d+)\^(-?\d+)\b/g, (_, base, exp) => `$${base}^{${exp}}$`)
            .replace(/\b(\d+)([⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻]+)(?=$|[^\p{L}\p{N}])/gu, (_, base, sups) => {
              return `$${base}^{${unicodeKimyoNorm(sups)}}$`
            })
        })
        .join('')

      return natija
    })
    .join('')
}
