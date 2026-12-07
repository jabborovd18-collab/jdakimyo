// lib/kimyo-vosita-baza.js
// Barcha 118 element ma'lumotlari, molyar massa (Mr) hisoblagich hamda
// new Function()/eval() siz xavfsiz rekursiv ilmiy kalkulyator dvigateli.

// [z, sym, nomUz, ar, maktabAr, davr, guruh, blok, toifa, oksidlanish]
// Lanthanid (57..71) va Aktinid (89..103): davr=8/9 bilan alohida f-qatorga joylashtiriladi (guruh 3..17)
const XOM_118 = [
  [1,'H','Vodorod',1.008,1,1,1,'s','Metallmas','-1, +1'],
  [2,'He','Geliy',4.0026,4,1,18,'p','Inert gaz','0'],
  [3,'Li','Litiy',6.94,7,2,1,'s','Ishqoriy metall','+1'],
  [4,'Be','Berilliy',9.0122,9,2,2,'s','Ishqoriy-yer metalli','+2'],
  [5,'B','Bor',10.81,11,2,13,'p','Yarimo‘tkazgich','+3'],
  [6,'C','Uglerod',12.011,12,2,14,'p','Metallmas','-4, +2, +4'],
  [7,'N','Azot',14.007,14,2,15,'p','Metallmas','-3..+5'],
  [8,'O','Kislorod',15.999,16,2,16,'p','Metallmas','-2, -1'],
  [9,'F','Ftor',18.998,19,2,17,'p','Galogen','-1'],
  [10,'Ne','Neon',20.18,20,2,18,'p','Inert gaz','0'],
  [11,'Na','Natriy',22.99,23,3,1,'s','Ishqoriy metall','+1'],
  [12,'Mg','Magniy',24.305,24,3,2,'s','Ishqoriy-yer metalli','+2'],
  [13,'Al','Alyuminiy',26.982,27,3,13,'p','Amfoter metall','+3'],
  [14,'Si','Kremniy',28.085,28,3,14,'p','Yarimo‘tkazgich','-4, +4'],
  [15,'P','Fosfor',30.974,31,3,15,'p','Metallmas','-3, +3, +5'],
  [16,'S','Oltingugurt',32.06,32,3,16,'p','Metallmas','-2, +4, +6'],
  [17,'Cl','Xlor',35.45,35.5,3,17,'p','Galogen','-1, +1..+7'],
  [18,'Ar','Argon',39.948,40,3,18,'p','Inert gaz','0'],
  [19,'K','Kaliy',39.098,39,4,1,'s','Ishqoriy metall','+1'],
  [20,'Ca','Kalsiy',40.078,40,4,2,'s','Ishqoriy-yer metalli','+2'],
  [21,'Sc','Skandiy',44.956,45,4,3,'d','O‘tish metalli','+3'],
  [22,'Ti','Titan',47.867,48,4,4,'d','O‘tish metalli','+2, +3, +4'],
  [23,'V','Vanadiy',50.942,51,4,5,'d','O‘tish metalli','+2..+5'],
  [24,'Cr','Xrom',51.996,52,4,6,'d','O‘tish metalli','+2, +3, +6'],
  [25,'Mn','Marganets',54.938,55,4,7,'d','O‘tish metalli','+2, +4, +7'],
  [26,'Fe','Temir',55.845,56,4,8,'d','O‘tish metalli','+2, +3, +6'],
  [27,'Co','Kobalt',58.933,59,4,9,'d','O‘tish metalli','+2, +3'],
  [28,'Ni','Nikel',58.693,59,4,10,'d','O‘tish metalli','+2, +3'],
  [29,'Cu','Mis',63.546,64,4,11,'d','O‘tish metalli','+1, +2'],
  [30,'Zn','Rux',65.38,65,4,12,'d','O‘tish metalli','+2'],
  [31,'Ga','Galliy',69.723,70,4,13,'p','Metall','+3'],
  [32,'Ge','Germaniy',72.63,73,4,14,'p','Yarimo‘tkazgich','+2, +4'],
  [33,'As','Mishyak',74.922,75,4,15,'p','Yarimo‘tkazgich','-3, +3, +5'],
  [34,'Se','Selen',78.971,79,4,16,'p','Metallmas','-2, +4, +6'],
  [35,'Br','Brom',79.904,80,4,17,'p','Galogen','-1, +1..+7'],
  [36,'Kr','Kripton',83.798,84,4,18,'p','Inert gaz','0, +2'],
  [37,'Rb','Rubidiy',85.468,85.5,5,1,'s','Ishqoriy metall','+1'],
  [38,'Sr','Stronsiy',87.62,88,5,2,'s','Ishqoriy-yer metalli','+2'],
  [39,'Y','Ittriy',88.906,89,5,3,'d','O‘tish metalli','+3'],
  [40,'Zr','Sirkoniy',91.224,91,5,4,'d','O‘tish metalli','+4'],
  [41,'Nb','Niobiy',92.906,93,5,5,'d','O‘tish metalli','+5'],
  [42,'Mo','Molibden',95.95,96,5,6,'d','O‘tish metalli','+4, +6'],
  [43,'Tc','Texnetsiy',98,98,5,7,'d','O‘tish metalli','+4, +7'],
  [44,'Ru','Ruteniy',101.07,101,5,8,'d','O‘tish metalli','+3, +4, +8'],
  [45,'Rh','Rodiy',102.91,103,5,9,'d','O‘tish metalli','+3'],
  [46,'Pd','Palladiy',106.42,106,5,10,'d','O‘tish metalli','+2, +4'],
  [47,'Ag','Kumush',107.87,108,5,11,'d','O‘tish metalli','+1'],
  [48,'Cd','Kadmiy',112.41,112,5,12,'d','O‘tish metalli','+2'],
  [49,'In','Indiy',114.82,115,5,13,'p','Metall','+3'],
  [50,'Sn','Qalay',118.71,119,5,14,'p','Amfoter metall','+2, +4'],
  [51,'Sb','Surma',121.76,122,5,15,'p','Yarimo‘tkazgich','-3, +3, +5'],
  [52,'Te','Tellur',127.6,128,5,16,'p','Yarimo‘tkazgich','-2, +4, +6'],
  [53,'I','Yod',126.9,127,5,17,'p','Galogen','-1, +1..+7'],
  [54,'Xe','Ksenon',131.29,131,5,18,'p','Inert gaz','0, +2..+8'],
  [55,'Cs','Seziy',132.91,133,6,1,'s','Ishqoriy metall','+1'],
  [56,'Ba','Bariy',137.33,137,6,2,'s','Ishqoriy-yer metalli','+2'],
  [57,'La','Lantan',138.91,139,8,3,'f','Lantanoid','+3'],
  [58,'Ce','Seriy',140.12,140,8,4,'f','Lantanoid','+3, +4'],
  [59,'Pr','Prazeodim',140.91,141,8,5,'f','Lantanoid','+3'],
  [60,'Nd','Neodim',144.24,144,8,6,'f','Lantanoid','+3'],
  [61,'Pm','Prometiy',145,145,8,7,'f','Lantanoid','+3'],
  [62,'Sm','Samariy',150.36,150,8,8,'f','Lantanoid','+2, +3'],
  [63,'Eu','Yevropiy',151.96,152,8,9,'f','Lantanoid','+2, +3'],
  [64,'Gd','Gadoliniy',157.25,157,8,10,'f','Lantanoid','+3'],
  [65,'Tb','Terbiy',158.93,159,8,11,'f','Lantanoid','+3'],
  [66,'Dy','Disproziy',162.5,162.5,8,12,'f','Lantanoid','+3'],
  [67,'Ho','Golmiy',164.93,165,8,13,'f','Lantanoid','+3'],
  [68,'Er','Erbiy',167.26,167,8,14,'f','Lantanoid','+3'],
  [69,'Tm','Tuliy',168.93,169,8,15,'f','Lantanoid','+3'],
  [70,'Yb','Itterbiy',173.05,173,8,16,'f','Lantanoid','+2, +3'],
  [71,'Lu','Lyutetsiy',174.97,175,8,17,'f','Lantanoid','+3'],
  [72,'Hf','Gafniy',178.49,178.5,6,4,'d','O‘tish metalli','+4'],
  [73,'Ta','Tantal',180.95,181,6,5,'d','O‘tish metalli','+5'],
  [74,'W','Volfram',183.84,184,6,6,'d','O‘tish metalli','+4, +6'],
  [75,'Re','Reniy',186.21,186,6,7,'d','O‘tish metalli','+4, +7'],
  [76,'Os','Osmiy',190.23,190,6,8,'d','O‘tish metalli','+4, +8'],
  [77,'Ir','Iridiy',192.22,192,6,9,'d','O‘tish metalli','+3, +4'],
  [78,'Pt','Platina',195.08,195,6,10,'d','O‘tish metalli','+2, +4'],
  [79,'Au','Oltin',196.97,197,6,11,'d','O‘tish metalli','+1, +3'],
  [80,'Hg','Simob',200.59,201,6,12,'d','O‘tish metalli','+1, +2'],
  [81,'Tl','Talliy',204.38,204,6,13,'p','Metall','+1, +3'],
  [82,'Pb','Qo‘rg‘oshin',207.2,207,6,14,'p','Amfoter metall','+2, +4'],
  [83,'Bi','Vismut',208.98,209,6,15,'p','Metall','+3, +5'],
  [84,'Po','Poloniy',209,209,6,16,'p','Metalloid','+2, +4'],
  [85,'At','Astat',210,210,6,17,'p','Galogen','-1, +1..+7'],
  [86,'Rn','Radon',222,222,6,18,'p','Inert gaz','0'],
  [87,'Fr','Fransiy',223,223,7,1,'s','Ishqoriy metall','+1'],
  [88,'Ra','Radiy',226,226,7,2,'s','Ishqoriy-yer metalli','+2'],
  [89,'Ac','Aktiniy',227,227,9,3,'f','Aktinoid','+3'],
  [90,'Th','Toriy',232.04,232,9,4,'f','Aktinoid','+4'],
  [91,'Pa','Protaktiniy',231.04,231,9,5,'f','Aktinoid','+5'],
  [92,'U','Uran',238.03,238,9,6,'f','Aktinoid','+4, +6'],
  [93,'Np','Neptuniy',237,237,9,7,'f','Aktinoid','+3..+7'],
  [94,'Pu','Plutoniy',244,244,9,8,'f','Aktinoid','+3..+6'],
  [95,'Am','Ameritsiy',243,243,9,9,'f','Aktinoid','+3'],
  [96,'Cm','Kyuriy',247,247,9,10,'f','Aktinoid','+3'],
  [97,'Bk','Berkliy',247,247,9,11,'f','Aktinoid','+3, +4'],
  [98,'Cf','Kaliforniy',251,251,9,12,'f','Aktinoid','+3'],
  [99,'Es','Eynshteyniy',252,252,9,13,'f','Aktinoid','+3'],
  [100,'Fm','Fermiy',257,257,9,14,'f','Aktinoid','+3'],
  [101,'Md','Mendeleviy',258,258,9,15,'f','Aktinoid','+3'],
  [102,'No','Nobeliy',259,259,9,16,'f','Aktinoid','+2, +3'],
  [103,'Lr','Lourensiy',266,266,9,17,'f','Aktinoid','+3'],
  [104,'Rf','Rezerfordiy',267,267,7,4,'d','O‘tish metalli','+4'],
  [105,'Db','Dubniy',268,268,7,5,'d','O‘tish metalli','+5'],
  [106,'Sg','Siborgiy',269,269,7,6,'d','O‘tish metalli','+6'],
  [107,'Bh','Boriy',270,270,7,7,'d','O‘tish metalli','+7'],
  [108,'Hs','Xassiy',277,277,7,8,'d','O‘tish metalli','+8'],
  [109,'Mt','Meytneriy',278,278,7,9,'d','O‘tish metalli','—'],
  [110,'Ds','Darmshtadtiy',281,281,7,10,'d','O‘tish metalli','—'],
  [111,'Rg','Rentgeniy',282,282,7,11,'d','O‘tish metalli','—'],
  [112,'Cn','Kopernitsiy',285,285,7,12,'d','O‘tish metalli','+2'],
  [113,'Nh','Nixoniy',286,286,7,13,'p','Metall','+1'],
  [114,'Fl','Fleroviy',289,289,7,14,'p','Metall','+2'],
  [115,'Mc','Moskoviy',290,290,7,15,'p','Metall','+1, +3'],
  [116,'Lv','Livermoriy',293,293,7,16,'p','Metall','+2'],
  [117,'Ts','Tennessin',294,294,7,17,'p','Galogen','-1, +1'],
  [118,'Og','Oganesson',294,294,7,18,'p','Inert gaz','0'],
]

export const BARCHA_ELEMENTLAR = XOM_118.map(
  ([z, sym, nomUz, ar, maktabAr, davr, guruh, blok, toifa, oksidlanish]) => ({
    z, sym, nomUz, ar, maktabAr, davr, guruh, blok, toifa, oksidlanish,
  }),
)

const ELEMENT_BY_SYM = new Map(BARCHA_ELEMENTLAR.map((el) => [el.sym, el]))

const SUB_TO_ASCII = {
  '₀': '0', '₁': '1', '₂': '2', '₃': '3', '₄': '4',
  '₅': '5', '₆': '6', '₇': '7', '₈': '8', '₉': '9',
}

/**
 * Kimyoviy formula (qavsli hamda kristallogidrat: Ca3(PO4)2, CuSO4·5H2O, [Ag(NH3)2]Cl)
 * uchun maktab (yaxlitlangan) hamda aniq IUPAC molyar massasini hisoblaydi.
 */
export function molyarMassaHisobla(formula) {
  const raw = String(formula || '')
    .replace(/[₀₁₂₃₄₅₆₇₈₉]/g, (c) => SUB_TO_ASCII[c] || c)
    .replace(/([A-Za-z0-9)\]])\.(\d*[A-Z(\[])/g, '$1·$2')
    .trim()
  if (!raw || raw.length > 100) return { ok: false, xato: 'Formula kiriting (masalan: Ca3(PO4)2).' }

  const qismlar = raw.split(/\s*[·•*×]\s*/).filter(Boolean)
  if (qismlar.length === 0) return { ok: false, xato: 'Noto‘g‘ri formula.' }

  const jamiCounts = {}

  for (const bolak of qismlar) {
    const clean = bolak.replace(/\s+/g, '')
    const multM = clean.match(/^(\d+)([A-Z(\[].*)$/)
    const koef = multM ? parseInt(multM[1], 10) : 1
    const str = multM ? multM[2] : clean
    let pos = 0

    function parseGroup(expectedClose = null) {
      const counts = {}
      while (pos < str.length) {
        const ch = str[pos]
        if (ch === ')' || ch === ']') {
          if (ch !== expectedClose) return null
          pos += 1
          let num = ''
          while (pos < str.length && /\d/.test(str[pos])) {
            num += str[pos]
            pos += 1
          }
          const m = num ? parseInt(num, 10) : 1
          for (const k of Object.keys(counts)) counts[k] *= m
          return counts
        }
        if (ch === '(' || ch === '[') {
          pos += 1
          const inner = parseGroup(ch === '(' ? ')' : ']')
          if (!inner || Object.keys(inner).length === 0) return null
          for (const [k, v] of Object.entries(inner)) {
            counts[k] = (counts[k] || 0) + v
          }
          continue
        }
        const m = str.slice(pos).match(/^([A-Z][a-z]?)(\d*)/)
        if (!m || !ELEMENT_BY_SYM.has(m[1])) return null
        pos += m[0].length
        const n = m[2] ? parseInt(m[2], 10) : 1
        counts[m[1]] = (counts[m[1]] || 0) + n
      }
      if (expectedClose !== null) return null
      return counts
    }

    const part = parseGroup(null)
    if (!part || pos !== str.length || Object.keys(part).length === 0) {
      return { ok: false, xato: `Tanib bo‘lmagan belgi: "${bolak}"` }
    }
    for (const [k, v] of Object.entries(part)) {
      jamiCounts[k] = (jamiCounts[k] || 0) + v * koef
    }
  }

  let mrMaktab = 0
  let mrIupac = 0
  const tarkib = []
  for (const [sym, soni] of Object.entries(jamiCounts)) {
    const el = ELEMENT_BY_SYM.get(sym)
    mrMaktab += el.maktabAr * soni
    mrIupac += el.ar * soni
    tarkib.push({ sym, nomUz: el.nomUz, soni, ar: el.maktabAr })
  }

  return {
    ok: true,
    mrMaktab: Number(mrMaktab.toFixed(2)),
    mrIupac: Number(mrIupac.toFixed(3)),
    tarkib,
  }
}

/**
 * new Function() va eval() siz CSP-xavfsiz rekursiv ilmiy matematik kalkulyator.
 * Qo'llaydi: +, -, *, /, ^, (...), log(10-lik), ln, sqrt/√, exp, pi, e-yozuv (6.02e23).
 */
export function xavfsizIlmiyHisobla(ifoda) {
  const src = String(ifoda || '')
    .replace(/,/g, '.')
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/√/g, 'sqrt')
    .replace(/π/gi, 'pi')
    .trim()
  if (!src) return ''
  if (src.length > 120) return 'Ifoda juda uzun'

  const tokens = []
  let i = 0
  while (i < src.length) {
    const ch = src[i]
    if (/\s/.test(ch)) {
      i += 1
      continue
    }
    if (/\d|\./.test(ch)) {
      const m = src.slice(i).match(/^(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?/)
      if (!m) return 'Xato son'
      tokens.push({ t: 'num', v: Number(m[0]) })
      i += m[0].length
      continue
    }
    if (/[a-zA-Z]/.test(ch)) {
      const m = src.slice(i).match(/^[a-zA-Z]+/)
      const word = m[0].toLowerCase()
      if (word === 'pi') tokens.push({ t: 'num', v: Math.PI })
      else if (word === 'log' || word === 'ln' || word === 'sqrt' || word === 'exp') {
        tokens.push({ t: 'fn', v: word })
      } else {
        return `Noma'lum funksiya: ${m[0]}`
      }
      i += m[0].length
      continue
    }
    if ('+-*/^()'.includes(ch)) {
      tokens.push({ t: ch, v: ch })
      i += 1
      continue
    }
    return 'Xato belgi'
  }

  let pos = 0
  const peek = () => tokens[pos]
  const consume = () => tokens[pos++]

  function parseExpr() {
    let val = parseTerm()
    while (peek() && (peek().t === '+' || peek().t === '-')) {
      const op = consume().t
      const rhs = parseTerm()
      val = op === '+' ? val + rhs : val - rhs
    }
    return val
  }

  function parseTerm() {
    let val = parseUnary()
    while (peek() && (peek().t === '*' || peek().t === '/')) {
      const op = consume().t
      const rhs = parseUnary()
      if (op === '/' && rhs === 0) throw new Error('zero_div')
      val = op === '*' ? val * rhs : val / rhs
    }
    return val
  }

  function parseUnary() {
    if (peek() && peek().t === '-') {
      consume()
      return -parseUnary()
    }
    if (peek() && peek().t === '+') {
      consume()
      return parseUnary()
    }
    return parsePower()
  }

  function parsePower() {
    const base = parsePrimary()
    if (peek() && peek().t === '^') {
      consume()
      const exp = parseUnary()
      return Math.pow(base, exp)
    }
    return base
  }

  function parsePrimary() {
    const tok = peek()
    if (!tok) throw new Error('eof')
    if (tok.t === 'num') {
      consume()
      return tok.v
    }
    if (tok.t === 'fn') {
      const fn = consume().v
      if (!peek() || peek().t !== '(') throw new Error('paren')
      consume()
      const arg = parseExpr()
      if (!peek() || peek().t !== ')') throw new Error('paren')
      consume()
      if (fn === 'log') return Math.log10(arg)
      if (fn === 'ln') return Math.log(arg)
      if (fn === 'sqrt') return Math.sqrt(arg)
      if (fn === 'exp') return Math.exp(arg)
    }
    if (tok.t === '(') {
      consume()
      const val = parseExpr()
      if (!peek() || peek().t !== ')') throw new Error('paren')
      consume()
      return val
    }
    throw new Error('syntax')
  }

  try {
    const out = parseExpr()
    if (pos !== tokens.length || typeof out !== 'number' || !Number.isFinite(out)) {
      return 'Xato ifoda'
    }
    return Number(out.toPrecision(10)).toString()
  } catch (err) {
    return err?.message === 'zero_div' ? '0 ga bo‘linmaydi' : 'Xato'
  }
}

export const ERUVCHANLIK_ANIONLAR = [
  'OH⁻', 'F⁻', 'Cl⁻', 'Br⁻', 'I⁻', 'NO₃⁻', 'SO₄²⁻', 'SO₃²⁻', 'CO₃²⁻', 'SiO₃²⁻', 'PO₄³⁻', 'CH₃COO⁻', 'S²⁻',
]

export const ERUVCHANLIK_JADVALI = [
  ['H⁺', ['E', 'E', 'E', 'E', 'E', 'E', 'E', 'B', 'B', 'Y', 'E', 'E', 'B']],
  ['Li⁺', ['E', 'O', 'E', 'E', 'E', 'E', 'E', 'E', 'O', 'Y', 'Y', 'E', 'E']],
  ['Na⁺ / K⁺ / NH₄⁺', ['E', 'E', 'E', 'E', 'E', 'E', 'E', 'E', 'E', 'E', 'E', 'E', 'E']],
  ['Ca²⁺', ['O', 'Y', 'E', 'E', 'E', 'E', 'O', 'Y', 'Y', 'Y', 'Y', 'E', 'B']],
  ['Ba²⁺', ['E', 'O', 'E', 'E', 'E', 'E', 'Y', 'Y', 'Y', 'Y', 'Y', 'E', 'E']],
  ['Mg²⁺', ['Y', 'Y', 'E', 'E', 'E', 'E', 'E', 'O', 'Y', 'Y', 'Y', 'E', 'B']],
  ['Al³⁺', ['Y', 'O', 'E', 'E', 'E', 'E', 'E', '—', '—', '—', 'Y', 'O', '—']],
  ['Fe²⁺', ['Y', 'O', 'E', 'E', 'E', 'E', 'E', 'Y', 'Y', 'Y', 'Y', 'E', 'Y']],
  ['Fe³⁺', ['Y', 'O', 'E', 'E', '—', 'E', 'E', '—', '—', '—', 'Y', 'B', '—']],
  ['Cu²⁺', ['Y', 'O', 'E', 'E', '—', 'E', 'E', '—', 'Y', 'Y', 'Y', 'E', 'Y']],
  ['Zn²⁺', ['Y', 'O', 'E', 'E', 'E', 'E', 'E', 'Y', 'Y', 'Y', 'Y', 'E', 'Y']],
  ['Ag⁺', ['—', 'E', 'Y', 'Y', 'Y', 'E', 'O', 'Y', 'Y', 'Y', 'Y', 'O', 'Y']],
  ['Pb²⁺', ['Y', 'Y', 'O', 'O', 'Y', 'E', 'Y', 'Y', 'Y', 'Y', 'Y', 'E', 'Y']],
]
