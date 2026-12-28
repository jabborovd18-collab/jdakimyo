// lib/kimyo-matn-format.js
// Oddiy kimyoviy va matematik ifodalarni ("V = m / M", "N = 2n^2", "CO2", "Fe2+", "SO4^2-",
// "CH2=CH–CH3", "N2 + 3H2 <=> 2NH3", "3O2 = 2O3", "Na → Na⁺", "K4[Fe(CN)6]", "CnH2n+2",
// "[Ne] 3s¹", "1s2 2s2 2p6", "2p³", "sp3", "D_H2", "6,02·10^23 mol^-1", "Hδ⁺", "₈O", "CH₄")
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

const ION_BIR_HARFLI_BIR_ZARYAD = new Set(['H', 'K', 'F', 'I'])

const UZBEK_QOSHIMCHA_RE = '(?:ning|ni|ga|da|dan|lar|lari|li)'

function unicodeKimyoNorm(s) {
  return String(s || '').replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻₀₁₂₃₄₅₆₇₈₉]/g, (ch) => KATEX_SUP_SUB[ch] || ch)
}

function faqatElementlardanIboratmi(token) {
  const toza = unicodeKimyoNorm(String(token || '')).replace(/\d+|[()\[\]_·•*↑↓+-]/g, '')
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

function ionTokenCeGa(token) {
  let raw = String(token || '')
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

function gazChokmaCeNorm(str) {
  return String(str || '')
    .replace(/↑/g, ' ^')
    .replace(/↓/g, ' v')
}

// iOS Safari < 16.4 lookbehind regex literallarini parse qilolmagani uchun
// prefiks guruhi (masalan /(^|[\s(,*\n]).../g) bilan 2 bosqichli almashtirish.
// Har bir bosqichda allaqachon $...$ / $$...$$ ga o'ralgan bo'laklarga tegilmaydi
// (aks holda Al₂(SO₄)₃ -> \ce{Al2($\ce{SO4}$)3} kabi ikki marta o'ralish yuz beradi).
function prefiksAlmashtir(matn, re, fn) {
  let joriy = String(matn || '')
  for (let pass = 0; pass < 2; pass += 1) {
    const qismlar = joriy.split(/(\$\$[\s\S]+?\$\$|\$[^$\n]+?\$)/g)
    const keyingi = qismlar
      .map((q, idx) => (idx % 2 === 1 ? q : q.replace(re, fn)))
      .join('')
    if (keyingi === joriy) break
    joriy = keyingi
  }
  return joriy
}

function reaksiyaQisminiNorm(qism) {
  return prefiksAlmashtir(
    String(qism || ''),
    /(^|[\s+])(\d+\s*)?((?:[A-Z][a-z]?(?:\d|[₀₁₂₃₄₅₆₇₈₉])*|\([A-Za-z0-9₀₁₂₃₄₅₆₇₈₉()^+-]+\)(?:\d|[₀₁₂₃₄₅₆₇₈₉])*|\[[A-Za-z0-9₀₁₂₃₄₅₆₇₈₉()^+-]+\](?:\d|[₀₁₂₃₄₅₆₇₈₉])*)+(?:\^\{?[+-]?\d*[+-]?\}?|[⁰¹²³⁴⁵⁶⁷⁸⁹]*[⁺⁻]|[+-])?)([↑↓])?(?=$|\s|\+)/g,
    (full, bosh, koef, term, oq) => {
      if (!koef && full === '+') return full
      const trimTerm = term.trim()
      const kPrefix = koef || ''
      const oqQosh = oq ? (oq === '↑' ? ' ^' : ' v') : ''
      if ((/\^|[+-]$|[⁺⁻]$/.test(trimTerm)) && ionElementlariHaqiqiymi(trimTerm)) {
        return `${bosh}${kPrefix}${ionTokenCeGa(trimTerm)}${oqQosh}`
      }
      return `${bosh}${kPrefix}${unicodeKimyoNorm(trimTerm)}${oqQosh}`
    },
  )
}

function raqamsizBirikmaMi(m) {
  if (!m || m.length < 2 || /^(?:pH|pOH|kPa|MPa|atm|PhD|kJ|mol|mmol|kmol|mL|mg|kg|Mr|Ar|CM|mm|sm|cm)$/i.test(m)) {
    return false
  }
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

function reaksiyaQismiHaqiqiymi(qism) {
  const tokenlar = String(qism || '')
    .split(/\s*\+\s*/)
    .map((t) => t.trim())
    .filter(Boolean)
  if (tokenlar.length === 0) return false
  return tokenlar.some((t) => {
    const tToza = t.replace(/^\d+\s*/, '').replace(/[↑↓]$/, '')
    if (!tToza) return false
    if ((/\d|[₀₁₂₃₄₅₆₇₈₉]/.test(tToza)) && faqatElementlardanIboratmi(tToza)) return true
    if (raqamsizBirikmaMi(tToza)) return true
    if (KIMYO_ELEMENT_SET.has(tToza)) return true
    if (ionElementlariHaqiqiymi(tToza)) return true
    return false
  })
}

function ikkiTomonKimyoModdami(chap, ong) {
  const c = String(chap || '').trim().replace(/^\d+\s*/, '').replace(/[↑↓]$/, '')
  const o = String(ong || '').trim().replace(/^\d+\s*/, '').replace(/[↑↓]$/, '')
  if (!c || !o) return false
  const cKimyo = (/\d/.test(c) || raqamsizBirikmaMi(c)) && faqatElementlardanIboratmi(c)
  const oKimyo = (/\d/.test(o) || raqamsizBirikmaMi(o)) && faqatElementlardanIboratmi(o)
  return cKimyo && oKimyo
}

function funksiyaArgFormatla(arg) {
  const a = unicodeKimyoNorm(String(arg || '').trim())
  if (!a) return ''
  if (/^[A-Z]$/.test(a)) return a
  if (/^[a-z]{2,}$/.test(a)) return `\\text{${a}}`
  if (a === 'OH' || /\d/.test(a) || raqamsizBirikmaMi(a) || ionElementlariHaqiqiymi(a)) {
    return `\\ce{${a}}`
  }
  return `\\text{${a}}`
}

function atomikKasrlarniOgir(s) {
  const saqlangan = []
  const saqla = (val) => {
    const idx = saqlangan.length
    saqlangan.push(val)
    return `__JDA_ATOM_${idx}__`
  }

  let cur = s
  cur = cur.replace(/\\(?:text|ce)\{[^{}]*(?:\{[^{}]*\}[^{}]*)*\}/g, (m) => saqla(m))
  cur = cur.replace(/\b([A-Za-z]{1,2})\(([^()]+)\)/g, (m) => saqla(m))

  for (let pass = 0; pass < 4; pass += 1) {
    const next = cur
      .replace(
        /\(([^()]+)\)\s*\/\s*\(([^()]+)\)/g,
        (_, a, b) => saqla(`\\frac{${a.trim()}}{${b.trim()}}`),
      )
      .replace(
        /\(([^()]+)\)\s*\/\s*(__JDA_ATOM_\d+__|[A-Za-z0-9_.^+-]+)/g,
        (_, a, b) => saqla(`\\frac{${a.trim()}}{${b.trim()}}`),
      )
      .replace(
        /(__JDA_ATOM_\d+__|[A-Za-z0-9_.^+-]+)\s*\/\s*\(([^()]+)\)/g,
        (_, a, b) => saqla(`\\frac{${a.trim()}}{${b.trim()}}`),
      )
      .replace(
        /(__JDA_ATOM_\d+__|[A-Za-z0-9_.^+-]+)\s*\/\s*(__JDA_ATOM_\d+__|[A-Za-z0-9_.^+-]+)/g,
        (_, a, b) => saqla(`\\frac{${a.trim()}}{${b.trim()}}`),
      )
    if (next === cur) break
    cur = next
  }

  for (let i = saqlangan.length - 1; i >= 0; i -= 1) {
    cur = cur.replaceAll(`__JDA_ATOM_${i}__`, saqlangan[i])
  }
  return cur
}

function kimyoIchiniTayyorla(ifoda) {
  let s = String(ifoda || '')
    .replace(/Δ/g, '\\Delta ')
    // Unicode darajalarni tenglama ichida ^{...} ga keltiramiz (masalan: N = 2·n² -> N = 2·n^{2})
    .replace(/([A-Za-z0-9)])([⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻]+)/g, (_, base, sups) => `${base}^{${unicodeKimyoNorm(sups)}}`)
    .replace(
      new RegExp(`(-?\\d+(?:\\.\\d+)?|[A-Za-z}])\\s+(${BIRLIK_PATTERN})(?=\\s*$|\\s*[.,;:)✓*])`, 'g'),
      '$1\\,\\text{$2}',
    )

  // Funksiyali yozuvlar: E(oksid), E(asos), E(kislota), E(tuz), n(CO2), n(OH), m(A)
  s = s.replace(/\b([A-Za-z]{1,2})\(([^()]+)\)/g, (full, fn, arg) => {
    if (fn === 'ce' || fn === 'text') return full
    if (/[+\-*/·×]/.test(arg)) return full
    return `${fn}(${funksiyaArgFormatla(arg)})`
  })

  // Formula ichidagi yakka kimyoviy birikmalarni (funksiyalar va \text{} tashqarisida) \ce{...} ga o'raymiz
  s = s
    .split(/(\\(?:text|ce)\{[^{}]*(?:\{[^{}]*\}[^{}]*)*\})/g)
    .map((q) => {
      if (!q || q.startsWith('\\text{') || q.startsWith('\\ce{')) return q
      return q.replace(
        /\b((?:[A-Z][a-z]?(?:\d+)?){2,}(?:\^?\{?[+-]?\d*[+-]?\}?)?|[A-Z][a-z]?\d+(?:\^\{?[+-]?\d*[+-]?\}?|[1-9][+-])?)\b/g,
        (m) => {
          if (/^(?:L|M|V|P|T|R|C|K|N|Q|E|U|I|X|Y|Z|H|Mr|Ar|CM|pH|pOH|kJ|mol|text|Delta)$/.test(m)) return m
          if (/\d/.test(m) || /[+-]$|\^\{/.test(m) || raqamsizBirikmaMi(m)) {
            return `\\ce{${m}}`
          }
          return m
        },
      )
    })
    .join('')

  s = atomikKasrlarniOgir(s)

  s = s
    .replace(/%/g, '\\%')
    .replace(/×|\*/g, ' \\times ')
    .replace(/·/g, ' \\cdot ')
    .replace(/([A-Za-z0-9)])\^(-?\d+)/g, '$1^{$2}')

  return s
}

function qismgaQolla(matn, fn) {
  return matn
    .split(/(\$[^$\n]+?\$)/g)
    .map((b) => (!b || b.startsWith('$') ? b : fn(b)))
    .join('')
}

function orbitalTokenFormat(tok) {
  const m = String(tok || '').match(/^([1-7][spdf])(\d+|[⁰¹²³⁴⁵⁶⁷⁸⁹]+)$/)
  if (!m) return tok
  return `${m[1]}^{${unicodeKimyoNorm(m[2])}}`
}

/**
 * Matndagi allaqachon $...$ / $$...$$ ichida bo'lmagan tenglama, ion, izotop,
 * kompleks birikma, organik zanjir, elektron konfiguratsiya, ilmiy sonlar va kimyoviy formulalarni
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

      // 1. Kimyoviy reaksiya tenglamalari VA ko'p bosqichli genetik zanjirlar + Unicode zaryadli yarim-reaksiyalar
      //    (N2 + 3H2 <=> 2NH3, H2SO4 + 2NaOH -> Na2SO4 + 2H2O, Na → Na⁺, Mg → Mg²⁺, P → P2O5 → H3PO4 → ...)
      const kimyoTerm =
        '(?:(?:\\d+\\s*)?(?:[A-Z][a-z]?(?:\\d|[₀₁₂₃₄₅₆₇₈₉])*|\\([A-Za-z0-9₀₁₂₃₄₅₆₇₈₉()^+-]+\\)(?:\\d|[₀₁₂₃₄₅₆₇₈₉])*|\\[[A-Za-z0-9₀₁₂₃₄₅₆₇₈₉()^+-]+\\](?:\\d|[₀₁₂₃₄₅₆₇₈₉])*)+(?:\\^\\{?[+-]?\\d*[+-]?\\}?|[⁰¹²³⁴⁵⁶⁷⁸⁹]*[⁺⁻]|[+-])?[↑↓]?)'
      const kimyoSide = `(?:${kimyoTerm}(?:\\s*\\+\\s*${kimyoTerm})*)`
      const strelkaOp = '(?:<=>|<->|⇌|->|=>|→|⟶)'
      const reaksiyaQolip = new RegExp(
        `(${kimyoSide}(?:\\s*${strelkaOp}\\s*${kimyoSide})+)`,
        'g',
      )
      natija = natija.replace(reaksiyaQolip, (full) => {
        const qismlar = full.split(/\s*(<=>|<->|⇌|->|=>|→|⟶)\s*/)
        const moddaQismlari = qismlar.filter((_, idx) => idx % 2 === 0)
        if (!moddaQismlari.some((m) => reaksiyaQismiHaqiqiymi(m) || /^[A-Z]$/.test(m.trim()))) {
          return full
        }
        const norm = qismlar
          .map((el, idx) => {
            if (idx % 2 === 1) {
              if (el === '⇌') return '<=>'
              if (el === '→' || el === '⟶') return '->'
              return el
            }
            return reaksiyaQisminiNorm(el).trim()
          })
          .join(' ')
        return `$\\ce{${norm}}$`
      })

      // 1a. "=" belgili kimyoviy reaksiya tenglamalari ("2H2 + O2 = 2H2O", "2HgO = 2Hg + O2", "3O2 = 2O3", "Zn + 2NaOH = Na2ZnO2 + H2↑")
      //     Diqqat: bo'shliqsiz "CH2=CH2" organik qo'sh bog'dir, reaksiya emas!
      natija = qismgaQolla(natija, (b) => {
        const tengRe = new RegExp(
          `(${kimyoSide})(\\s*=\\s*)(${kimyoSide})`,
          'g',
        )
        return b.replace(tengRe, (full, chap, eqSep, ong) => {
          const plusBor = /\+/.test(chap) || /\+/.test(ong)
          if (!plusBor) {
            if (!/\s/.test(eqSep) || !ikkiTomonKimyoModdami(chap, ong)) return full
          } else {
            if (!reaksiyaQismiHaqiqiymi(chap) || !reaksiyaQismiHaqiqiymi(ong)) return full
            const bittaRaqamliYokiBirikma =
              /\d/.test(full) ||
              /[↑↓]/.test(full) ||
              chap.split('+').concat(ong.split('+')).some((t) => raqamsizBirikmaMi(t.trim().replace(/^\d+\s*/, '')))
            if (!bittaRaqamliYokiBirikma) return full
          }
          return `$\\ce{${reaksiyaQisminiNorm(chap).trim()} = ${reaksiyaQisminiNorm(ong).trim()}}$`
        })
      })

      // 1b. Organik tuzilma / bog'li formulalar (CH2=CH2, CH≡CH, CH2=CH–CH3, CH₂=CH–CH₃, C₆H₅–CH=CH₂, CH₂=CH–Cl)
      natija = qismgaQolla(natija, (b) =>
        prefiksAlmashtir(
          b,
          /(^|[\s(,*\n])((?:[A-Z][a-z]?(?:\d|[₀₁₂₃₄₅₆₇₈₉])*|\([A-Za-z0-9₀₁₂₃₄₅₆₇₈₉]+\)(?:\d|[₀₁₂₃₄₅₆₇₈₉])*)+(?:(?:=|≡|-|–)(?:[A-Z][a-z]?(?:\d|[₀₁₂₃₄₅₆₇₈₉])*|\([A-Za-z0-9₀₁₂₃₄₅₆₇₈₉]+\)(?:\d|[₀₁₂₃₄₅₆₇₈₉])*)+)+)(?=$|[\s.,;:)!?*])/g,
          (full, pre, m) => {
            const norm = unicodeKimyoNorm(m).replace(/–/g, '-')
            if (!/\d|=|≡/.test(norm) && !/(?:CH|NH|OH|CO|SH)/.test(norm)) return full
            const bolak = norm.split(/[=≡-]/)
            if (!bolak.every((p) => p && faqatElementlardanIboratmi(p))) return full
            return `${pre}$\\ce{${norm}}$`
          },
        ),
      )

      // 1c. Gomologik qator umumiy formulalari, umumiy oksid/gidroksid va polimerlar (CnH2n+2, (C6H10O5)n, M(OH)n, E2On)
      natija = qismgaQolla(natija, (b) => {
        let s = b.replace(
          /\bC([nm])H(2\1(?:[+-]\d+)?)(O\d*|OH|COOH|CHO|Cl|Br|NH2)?\b/g,
          (_, n, hExp, tail) => {
            const quyruq = tail ? `\\ce{${tail}}` : ''
            return `$\\text{C}_{${n}}\\text{H}_{${hExp}}${quyruq}$`
          },
        )
        s = prefiksAlmashtir(
          s,
          /(^|[\s(,*\n])([EM])(\d?)([A-Z][a-z]?)([nmxy])(?=$|[\s.,;:)!?*])/g,
          (full, pre, mEl, mNum, el2, sub) => {
            if (!KIMYO_ELEMENT_SET.has(el2)) return full
            return `${pre}$\\ce{${mEl}${mNum}${el2}_${sub}}$`
          },
        )
        s = prefiksAlmashtir(
          s,
          /(^|[\s(,*\n])(\([A-Za-z0-9]+\)|M\([A-Za-z0-9]+\))n(?=$|[\s.,;:)!?*])/g,
          (_, pre, body) => `${pre}$\\ce{${body}_n}$`,
        )
        return s
      })

      // 1c-2. Qisqartirilgan olijanob gazli elektron konfiguratsiyalar: "[Ne] 3s¹", "[Ar] 3d5 4s1", "[Ne] 3s² 3p⁵"
      natija = qismgaQolla(natija, (b) =>
        b.replace(
          /\[(He|Ne|Ar|Kr|Xe|Rn)\]((?:\s+[1-7][spdf](?:1[0-4]|[1-9]|[⁰¹²³⁴⁵⁶⁷⁸⁹]+))+)(?=$|[\s.,;:)!?*])/g,
          (_, gaz, tail) => {
            const orblar = tail
              .trim()
              .split(/\s+/)
              .map(orbitalTokenFormat)
              .join('\\,')
            return `$[\\text{${gaz}}]\\,${orblar}$`
          },
        ),
      )

      // 1d. Kompleks birikmalar: K3[Fe(CN)6], K4[Fe(CN)6], Na[Al(OH)4], Na2[Zn(OH)4], K3[Cr(OH)6], [Ag(NH3)2]OH
      //     Yakka [He], [Ne], [Ar] ni ushlamaydi (qavs ichida 2+ element/qavs yoki tashqarisida qo'shimcha bo'lishi shart)
      natija = qismgaQolla(natija, (b) =>
        prefiksAlmashtir(
          b,
          /(^|[\s(,*\n])((?:[A-Z][a-z]?\d*)?\[(?:[A-Z][a-z]?\d*|\([A-Za-z0-9]+\)\d*)+\](?:[A-Z][a-z]?\d*|\([A-Za-z0-9]+\)\d*)*)(?=$|[\s.,;:)!?*])/g,
          (full, pre, m) => {
            if (/^\[(?:He|Ne|Ar|Kr|Xe|Rn)\]$/.test(m)) return full
            if (!faqatElementlardanIboratmi(m)) return full
            return `${pre}$\\ce{${m}}$`
          },
        ),
      )

      // 2. Matematik / fizik / stexiometrik tenglamalar:
      //    "V = m / M", "pH = 7", "N = n^2", "N = 2n^2", "N = 2·n²",
      //    "E(asos) = Mr / n(OH)", "E(oksid) = Mr / (V · n)", "m(A) / E(B) = m(B) / E(A)", "C% = [A / (A + B)] · 100%"
      const powTail = '(?:\\^-?\\d+|[⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻]+)?'
      const mathAtom =
        `(?:[A-Za-zА-Яа-яωρνΔ][A-Za-z0-9_]*%|\\d+[A-Za-z]${powTail}|[A-Za-zА-Яа-яωρνΔ][A-Za-z0-9_]*(?:\\([A-Za-z0-9₀₁₂₃₄₅₆₇₈₉+\\-]+\\))?${powTail}|[+-]?\\d+(?:[.,]\\d+)?%?(?:\\^-?\\d+|[⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻]+)?)`
      const mathGroup = `(?:\\(${mathAtom}(?:\\s*(?:\\/|×|·|\\*|\\+|-)\\s*${mathAtom})+\\)|\\[(?:${mathAtom}|\\(${mathAtom}(?:\\s*(?:\\/|×|·|\\*|\\+|-)\\s*${mathAtom})+\\))(?:\\s*(?:\\/|×|·|\\*|\\+|-)\\s*(?:${mathAtom}|\\(${mathAtom}(?:\\s*(?:\\/|×|·|\\*|\\+|-)\\s*${mathAtom})+\\)))+\\]|${mathAtom})`
      const mathOp = '(?:\\s*(?:\\/|×|·|\\*|\\+|-)\\s*)'
      const mathSide = `(?:${mathGroup}(?:${mathOp}${mathGroup})*)`
      const tenglamaQolip = new RegExp(
        `(${mathSide}\\s*=\\s*${mathSide}(?:\\s*=\\s*${mathSide})*(?:\\s+${BIRLIK_PATTERN})?)`,
        'g',
      )

      natija = qismgaQolla(natija, (b) =>
        b.replace(tenglamaQolip, (full) => {
          if (full.includes('$') || full.includes('\\ce{')) return full
          const qavssiz = full.replace(/\([^)]*\)/g, '')
          const sozlar = qavssiz.match(/[A-Za-z]{4,}/g) || []
          const ruxsatSoz = new Set(['mol', 'mmol', 'kmol', 'atm', 'kPa', 'MPa', 'sin', 'cos', 'log', 'const'])
          if (sozlar.some((w) => !ruxsatSoz.has(w))) return full
          const latex = kimyoIchiniTayyorla(full.trim().replace(/(\d),(\d)/g, '$1.$2'))
          return `$${latex}$`
        }),
      )

      // 3. Qolgan kasrlar, ilmiy sonlar, elektron konfiguratsiya, gibridlanish, D_H2, ionlar, izotoplar va yakka formulalar
      // 3a. Kasrlar: "m / M", "22.4 / 44" ("3/3 urinish" va "10 g/mol" ga tegmaymiz)
      natija = qismgaQolla(natija, (b) =>
        b.replace(
          /\b([A-Za-z]\([A-Za-z0-9]+\)|[A-Za-z]{1,2}|[0-9]+(?:[.,][0-9]+)?)\s+\/\s+([A-Za-z]\([A-Za-z0-9]+\)|[A-Za-z]{1,2}|[0-9]+(?:[.,][0-9]+)?)\b/g,
          (_, a, c) => `$\\frac{${a}}{${c}}$`,
        ),
      )

      // 3a-2. Ilmiy yozuvdagi sonlar va darajali birliklar: "6,02 · 10^23 mol^-1", "1,66·10^-27 kg", "1,505·10^23"
      natija = qismgaQolla(natija, (b) =>
        b
          .replace(
            /\b(\d+(?:[.,]\d+)?)\s*[·×*]\s*10(?:\^\{?(-?\d+)\}?|([⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻]+))(?:\s+(mol|l|L|s|sm|cm|dm|m|kg|g)\^(-?\d+))?(?=$|[\s.,;:)!?*])/g,
            (_, mant, expAscii, expUni, unit, unitExp) => {
              const mantTex = mant.replace(',', '{,}')
              const exp = expAscii ?? unicodeKimyoNorm(expUni)
              const unitTex = unit && unitExp ? `\\,\\text{${unit}}^{${unitExp}}` : ''
              return `$${mantTex} \\cdot 10^{${exp}}${unitTex}$`
            },
          )
          .replace(
            /\b(mol|l|L|s|sm|cm|dm|m|kg|g)\^(-?\d+)\b/g,
            (_, unit, exp) => `$\\text{${unit}}^{${exp}}$`,
          ),
      )

      // 3a-3. Pastki kimyo indeksli kattaliklar: "D_H2", "D_O2", "D_CO2"
      natija = qismgaQolla(natija, (b) =>
        b.replace(
          /\b([DMnVm])_([A-Z][a-z]?\d*(?:[A-Z][a-z]?\d*)*)\b/g,
          (full, sym, sub) => {
            if (!faqatElementlardanIboratmi(sub)) return full
            return `$${sym}_{\\ce{${sub}}}$`
          },
        ),
      )

      // 3b. Elektron konfiguratsiyalar: ASCII ("1s2 2s2 2p6 3s2 3p2", "3d5 4s1") hamda Unicode ("1s² 2s² 2p⁶", "2p³", "3d⁶")
      natija = qismgaQolla(natija, (b) => {
        const s = b.replace(
          /\b([1-7][spdf](?:1[0-4]|[1-9]|[⁰¹²³⁴⁵⁶⁷⁸⁹]+)(?:\s+[1-7][spdf](?:1[0-4]|[1-9]|[⁰¹²³⁴⁵⁶⁷⁸⁹]+))+)(?=$|[\s.,;:)!?*])/g,
          (seq) => {
            const formatted = seq.trim().split(/\s+/).map(orbitalTokenFormat).join('\\,')
            return `$${formatted}$`
          },
        )
        return prefiksAlmashtir(
          s,
          /(^|[\s(,*\n])([1-7][spdf][⁰¹²³⁴⁵⁶⁷⁸⁹]+)(?=$|[\s.,;:)!?*])/g,
          (_, pre, tok) => `${pre}$${orbitalTokenFormat(tok)}$`,
        )
      })

      // 3c. Gibridlanish turlari: sp2, sp3, sp3d, sp3d2
      natija = qismgaQolla(natija, (b) =>
        b.replace(/\bsp([23])(d([2])?)?\b/g, (_, p, dPart, dExp) => {
          if (dPart) return `$sp^{${p}}d${dExp ? `^{${dExp}}` : ''}$`
          return `$sp^{${p}}$`
        }),
      )

      // 3c-2. Qisman zaryadlar (Hδ⁺, Clδ⁻) va pastki tartib raqamli elementlar (₈O, ₁₇Cl, ₆C, ₁₁Na)
      natija = qismgaQolla(natija, (b) => {
        let s = prefiksAlmashtir(
          b,
          /(^|[\s(,*\n])([A-Z][a-z]?)δ([⁺⁻+-])(?=$|[\s.,;:)!?*])/g,
          (full, pre, el, sign) => {
            if (!KIMYO_ELEMENT_SET.has(el)) return full
            const sg = sign === '⁺' ? '+' : sign === '⁻' ? '-' : sign
            return `${pre}$\\ce{${el}^{\\delta${sg}}}$`
          },
        )
        s = prefiksAlmashtir(
          s,
          /(^|[\s(,*\n])([₀₁₂₃₄₅₆₇₈₉]{1,3})([A-Z][a-z]?)(?=$|[\s.,;:)!?*])/g,
          (full, pre, zSub, el) => {
            if (!KIMYO_ELEMENT_SET.has(el)) return full
            return `${pre}$\\ce{_{${unicodeKimyoNorm(zSub)}}${el}}$`
          },
        )
        return s
      })

      // 3d. Ionlar (Fe2+, Fe^{3+}, SO4^2-, NH4+, NO3-, MnO4-, O2- vs O^{2-}, O₂⁻ vs O²⁻)
      natija = qismgaQolla(natija, (b) =>
        prefiksAlmashtir(
          b,
          /(^|[\s(,*\n])((?:[A-Z][a-z]?(?:_?\d+)?|[₀₁₂₃₄₅₆₇₈₉]+|\([A-Za-z0-9₀₁₂₃₄₅₆₇₈₉]+\)(?:_?\d+)?)+(?:\^\{?[+-]?\d*[+-]?\}?|[⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻]+|\d*[+-]))(?=$|[\s.,;:)!?*])/g,
          (full, pre, m) => {
            if (!ionElementlariHaqiqiymi(m)) return full
            const ceBody = ionTokenCeGa(m)
            return `${pre}$\\ce{${ceBody}}$`
          },
        ),
      )

      // 3e. Izotoplar: ^14C, ^{235}U, Unicode ¹²C / ⁴He / ³⁵Cl, yoki mashhur ASCII izotoplar (14C, 235U...)
      natija = qismgaQolla(natija, (b) =>
        prefiksAlmashtir(
          b,
          /(^|[\s(,*\n])(?:\^\{?(\d{1,3})\}?([A-Z][a-z]?)|([⁰¹²³⁴⁵⁶⁷⁸⁹]{1,3})([A-Z][a-z]?)|(\d{1,3}[A-Z][a-z]?))(?=$|[\s.,;:)!?*])/g,
          (full, pre, supMass, supEl, uniSup, uniEl, bareIso) => {
            if (supMass && supEl && KIMYO_ELEMENT_SET.has(supEl)) {
              return `${pre}$\\ce{^{${supMass}}${supEl}}$`
            }
            if (uniSup && uniEl && KIMYO_ELEMENT_SET.has(uniEl)) {
              return `${pre}$\\ce{^{${unicodeKimyoNorm(uniSup)}}${uniEl}}$`
            }
            if (bareIso && MASHHUR_IZOTOP_RE.test(bareIso)) {
              const mIso = bareIso.match(/^(\d+)([A-Z][a-z]?)$/)
              if (mIso) return `${pre}$\\ce{^{${mIso[1]}}${mIso[2]}}$`
            }
            return full
          },
        ),
      )

      // 3f. Kristallogidratlar va qo'sh tuzlar (CuSO₄·5H₂O, CaHPO4 · 2H2O, 2CaSO4·H2O, CaSO4·0,5H2O, Al2O3·nH2O, K2SO4·Al2(SO4)3)
      natija = qismgaQolla(natija, (b) =>
        prefiksAlmashtir(
          b,
          /(^|[\s(,*\n])((?:\d+)?(?:[A-Z][a-z]?(?:\d|[₀₁₂₃₄₅₆₇₈₉])*|\([A-Za-z0-9₀₁₂₃₄₅₆₇₈₉]+\)(?:\d|[₀₁₂₃₄₅₆₇₈₉])*)+(?:\s*[·*•]\s*(?:\d+(?:[.,]\d+)?|n)?(?:[A-Z][a-z]?(?:\d|[₀₁₂₃₄₅₆₇₈₉])*|\([A-Za-z0-9₀₁₂₃₄₅₆₇₈₉]+\)(?:\d|[₀₁₂₃₄₅₆₇₈₉])*)+)+)(?=$|[\s.,;:)!?*])/g,
          (full, pre, m) => {
            const toza = unicodeKimyoNorm(m)
              .replace(/\s*([·*•])\s*/g, '·')
              .replace(/(\d),(\d)/g, '$1.$2')
            if (!/H2O|SiO2|SO4|CO3|Cl2|NO3|PO4|Al2O3|Fe2O3/.test(toza)) return full
            return `${pre}$\\ce{${toza}}$`
          },
        ),
      )

      // 3g. Yakka kimyoviy formulalar (ASCII hamda Unicode pastki indeksli CH₄, 3H₂O, P₂O₅, H₂SO₄, gaz ↑, cho'kma ↓, qo'shimcha KNO3ning)
      const yakkaFormulaRe = new RegExp(
        `(^|[\\s(,*\\n])(\\d+)?((?:(?:[A-Z][a-z]?(?:\\d|[₀₁₂₃₄₅₆₇₈₉])*|\\([A-Za-z0-9₀₁₂₃₄₅₆₇₈₉]+\\)(?:\\d|[₀₁₂₃₄₅₆₇₈₉])*){2,}|[A-Z][a-z]?(?:\\d|[₀₁₂₃₄₅₆₇₈₉])+))([↑↓])?(${UZBEK_QOSHIMCHA_RE})?(?=$|[\\s.,;:)!?*])`,
        'g',
      )
      natija = qismgaQolla(natija, (b) =>
        prefiksAlmashtir(b, yakkaFormulaRe, (full, pre, koef = '', m, oq = '', qosh = '') => {
          if (m.includes('$') || /^(?:pH|pOH|kPa|MPa|atm|PhD|kJ|mol|mmol|kmol|mL|mg|kg)$/.test(m)) return full
          const norm = unicodeKimyoNorm(m)
          if (koef && !/\d/.test(norm) && !raqamsizBirikmaMi(norm)) return full
          if (qosh && !/\d/.test(norm)) return full
          if (/\d/.test(norm) || /\(/.test(norm) || raqamsizBirikmaMi(norm)) {
            if (!faqatElementlardanIboratmi(norm)) return full
            const ceIch = gazChokmaCeNorm(`${koef}${norm}${oq}`)
            return `${pre}$\\ce{${ceIch}}$${qosh}`
          }
          return full
        }),
      )

      // 3h. Yakka darajalar: 10^23, 10^-3, 10²²
      natija = qismgaQolla(natija, (b) =>
        b
          .replace(/\b(\d+)\^(-?\d+)\b/g, (_, base, exp) => `$${base}^{${exp}}$`)
          .replace(/\b(\d+)([⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻]+)(?=$|[^\p{L}\p{N}])/gu, (_, base, sups) => {
            return `$${base}^{${unicodeKimyoNorm(sups)}}$`
          }),
      )

      return natija
    })
    .join('')
}
