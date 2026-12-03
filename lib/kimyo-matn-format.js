// lib/kimyo-matn-format.js
// Oddiy kimyoviy va matematik ifodalarni ("V = m / M", "CO2", "n(H2SO4) = 0.2 mol", "H2 + Cl2 -> 2HCl")
// KaTeX / mhchem ($...$) ko'rinishiga xavfsiz aylantiruvchi yordamchi.

const BIRLIK_PATTERN = '(?:mol\\/l|g\\/mol|g\\/l|kg|ml|mg|mol|mm|sm|cm|L|l|g|%)'

function kimyoIchiniTayyorla(ifoda) {
  return (
    ifoda
      // Formula ichidagi kimyoviy birikmalarni (masalan CO2, H2SO4, Ca(OH)2, O2) \ce{...} ga o'raymiz
      .replace(/(\([A-Za-z0-9()]+\)|(?:[A-Z][a-z]?(?:\d+)?){2,}|[A-Z][a-z]?\d+)/g, (m) => {
        if (/^(?:L|M|V|P|T|R|C|K|N|Q|E|U|I|X|Y|Z)$/.test(m)) return m
        if (/\d/.test(m) || (/[A-Z].*[A-Z]/.test(m) && !/^mol$/i.test(m))) {
          return `\\ce{${m}}`
        }
        return m
      })
      // Kasr ko'rinishidagi A / B ni \frac{A}{B} ga aylantiramiz
      .replace(
        /(\\(?:ce|text)\{[^{}]+\}|[A-Za-z0-9_().]+)\s*\/\s*(\\(?:ce|text)\{[^{}]+\}|[A-Za-z0-9_().]+)/g,
        (_, a, b) => `\\frac{${a.trim()}}{${b.trim()}}`,
      )
      .replace(/×|\*/g, ' \\times ')
      .replace(/·/g, ' \\cdot ')
      // Oxiridagi o'lchov birligini chiroyli \text{...} ga o'raymiz
      .replace(new RegExp(`(\\d|[A-Za-z}])\\s+(${BIRLIK_PATTERN})(?=\\s*$|\\s*[.,;:)✓])`, 'g'), '$1\\,\\text{$2}')
      .replace(/10\^(-?\d+)/g, '10^{$1}')
  )
}

/**
 * Matndagi allaqachon $...$ / $$...$$ ichida bo'lmagan tenglama va kimyoviy formulalarni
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

      // 1. Kimyoviy reaksiya tenglamalari: A + B -> C + D
      natija = natija.replace(
        /((?:\d*\s*(?:[A-Z][a-z]?\d*|\([A-Za-z0-9]+\)\d*)+(?:\s*\+\s*)?)+)\s*(?:->|=>|→|⟶)\s*((?:\d*\s*(?:[A-Z][a-z]?\d*|\([A-Za-z0-9]+\)\d*)+(?:\s*\+\s*)?)+)/g,
        (full, chap, ong) => `$\\ce{${chap.trim()} -> ${ong.trim()}}$`,
      )

      // 2. Matematik / fizik / stexiometrik tenglamalar: "V = m / M", "n(CO2) = 1.43 mol", "V = 1.43 × 22.4 = 31.9 L"
      // Avval tenglik belgisi bilan bog'langan formulalarni tutamiz (faqat o'zbekcha oddiy so'zlarsiz qism)
      const token = '(?:[A-Za-zА-Яа-яωρνΔ][A-Za-z0-9_()]*|\\d+(?:[.,]\\d+)?)'
      const op = '(?:\\s*(?:=|\\/|×|·|\\*|\\+|-)\\s*)'
      const tenglamaQolip = new RegExp(
        `(${token}(?:\\([A-Za-z0-9+\\-]+\\))?\\s*=\\s*${token}(?:${op}${token})*(?:\\s+${BIRLIK_PATTERN})?)`,
        'g',
      )

      natija = natija.replace(tenglamaQolip, (full) => {
        if (full.includes('$') || full.includes('\\ce{')) return full
        const latex = kimyoIchiniTayyorla(full.trim().replace(/,/g, '.'))
        return `$${latex}$`
      })

      // 3. Tengliksiz yakka kasrlar: "m / M", "22.4 / 44" (faqat ikkala tomon ham qisqa matematik belgi/son bo'lsa)
      const qisqaBolak = natija.split(/(\$[^$\n]+?\$)/g)
      natija = qisqaBolak
        .map((b) => {
          if (!b || b.startsWith('$')) return b
          return b
            .replace(
              /\b([A-Za-z]\([A-Za-z0-9]+\)|[A-Za-z]{1,2}|[0-9]+(?:[.,][0-9]+)?)\s+\/\s+([A-Za-z]\([A-Za-z0-9]+\)|[A-Za-z]{1,2}|[0-9]+(?:[.,][0-9]+)?)\b/g,
              (m, a, c) => `$\\frac{${a}}{${c}}$`,
            )
            // 4. Qolgan yakka kimyoviy formulalar: CO2, H2SO4, O2, NH3, Ca(OH)2
            .replace(
              /\b((?:[A-Z][a-z]?\d+|\([A-Za-z0-9]+\)\d+)(?:[A-Z][a-z]?\d*|\([A-Za-z0-9]+\)\d*)*|[A-Z][a-z]?\d+(?:[A-Z][a-z]?\d*)+)\b/g,
              (m) => {
                if (m.includes('$')) return m
                return `$\\ce{${m}}$`
              },
            )
            // 5. Yakka darajalar: 10^23, 10^-3
            .replace(/\b(\d+)\^(-?\d+)\b/g, (_, base, exp) => `$${base}^{${exp}}$`)
        })
        .join('')

      return natija
    })
    .join('')
}
